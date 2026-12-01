import {
  MotionAI,
  haversineMeters,
  analyzeGeoAI,
  analyzeDiagnosticsAI,
  generateAcademicReport,
  askLunaAI,
  degToCardinal
} from './ai-engine.js';
import { ArcadeManager, GAME_CATALOG, sfx, loadHi } from './games.js';
import { OnlineManager } from './multiplayer.js';
import { fetchWeather, searchCity, weatherSVG, drawHourlyChart } from './weather.js';

const $ = id => document.getElementById(id);
const motionAI = new MotionAI();

const state = {
  weather: null,
  geo: {
    lat: null,
    lon: null,
    accuracy: null,
    speed: null,
    altitude: null,
    distance: 0,
    place: '',
    status: 'Aún no se ha solicitado.',
    watchId: null
  },
  motion: {
    x: null,
    y: null,
    z: null,
    gForce: null,
    peakG: 0,
    steps: 0,
    impacts: 0,
    source: 'Inactivo',
    listening: false,
    received: false,
    activity: { label: 'Esperando telemetría', emoji: '', confidence: 0, summary: 'Activa sensores o simulación.', alert: false }
  },
  orientation: { alpha: null, beta: null, gamma: null },
  diag: {
    secure: window.isSecureContext,
    geo: 'geolocation' in navigator,
    motion: 'DeviceMotionEvent' in window,
    orientation: 'DeviceOrientationEvent' in window,
    sw: 'serviceWorker' in navigator,
    online: navigator.onLine
  },
  device: {
    battery: 'N/D',
    network: navigator.onLine ? 'Online' : 'Offline',
    hw: `${navigator.hardwareConcurrency || '?'} cores / ${navigator.deviceMemory || '?'} GB`
  },
  recording: { active: false, samples: [] },
  sim: { timer: null, mode: null, t: 0 },
  aiConfig: loadAIConfig(),
  wakeLock: null
};

// ===== Toast & Config =====
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}

function loadAIConfig() {
  try { return JSON.parse(localStorage.getItem('lunaa_ai_config') || '{"provider":"local","apiKey":""}'); }
  catch { return { provider: 'local', apiKey: '' }; }
}

function saveAIConfig(cfg) {
  state.aiConfig = cfg;
  try { localStorage.setItem('lunaa_ai_config', JSON.stringify(cfg)); } catch {}
  updateAIBadge();
}

function updateAIBadge() {
  const map = { local: 'Edge AI Local', gemini: 'Gemini API', openai: 'OpenAI API' };
  const active = state.aiConfig.provider !== 'local' && state.aiConfig.apiKey ? map[state.aiConfig.provider] : 'Edge AI Local';
  $('aiEngineBadge').textContent = active;
}

function updateGlobalBanner() {
  const parts = [];
  if (state.weather) {
    parts.push(`${Math.round(state.weather.temp)}°C ${state.weather.condition} (${state.weather.place.split(',')[0]})`);
  }
  if (state.motion.listening || state.sim.mode) {
    parts.push(`${state.motion.activity.label} (${state.motion.activity.confidence}%) · ${state.motion.steps} pasos`);
  } else {
    parts.push('Sensores en espera');
  }
  if (state.recording.active) {
    parts.push(`REC ${state.recording.samples.length}`);
  }
  $('globalAiBanner').textContent = parts.join('  /  ');
}

// ===== Temas Monocromáticos (Oscuro, Claro, Papel, Contraste) =====
const themeButtons = document.querySelectorAll('[data-set-theme]');
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  const metaColor = { dark: '#0b0b0b', light: '#f5f5f3', paper: '#ebe5d8', contrast: '#000000' }[theme] || '#0b0b0b';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', metaColor);
  themeButtons.forEach(b => b.classList.toggle('active', b.dataset.setTheme === theme));
  try { localStorage.setItem('lunaa_theme', theme); } catch {}
  arcade?.redraw();
  if (state.weather?.hourly) drawHourlyChart($('weatherCanvas'), state.weather.hourly);
}

themeButtons.forEach(btn => btn.addEventListener('click', () => applyTheme(btn.dataset.setTheme)));

// ===== Navegación Dinámica por Pestañas =====
const tabButtons = document.querySelectorAll('.tab-btn');
const cards = document.querySelectorAll('.dashboard .card');

tabButtons.forEach(btn => {
  btn.addEventListener('click', () => {
    const target = btn.dataset.tab;
    tabButtons.forEach(b => b.classList.toggle('active', b === btn));
    cards.forEach(c => {
      const secs = (c.dataset.section || '').split(' ');
      const show = target === 'all' || secs.includes(target);
      c.classList.toggle('hidden-tab', !show);
    });
    resizeCanvas();
    if (state.weather?.hourly) drawHourlyChart($('weatherCanvas'), state.weather.hourly);
  });
});

// ===== Multijugador Online P2P (2-4 Jugadores) + Configuración de Partida =====
let arcade = null;
const matchConfig = { players: 4, laps: 3, timeLimit: 0 };

function readMatchConfigUI() {
  matchConfig.players = Number($('cfgPlayers').value) || 4;
  matchConfig.laps = Number($('cfgLaps').value) || 3;
  matchConfig.timeLimit = Number($('cfgTime').value) || 0;
  return { ...matchConfig };
}

function applyMatchConfigUI(cfg) {
  if (!cfg) return;
  if (cfg.players != null) { matchConfig.players = Number(cfg.players); $('cfgPlayers').value = String(matchConfig.players); }
  if (cfg.laps != null) { matchConfig.laps = Number(cfg.laps); $('cfgLaps').value = String(matchConfig.laps); }
  if (cfg.timeLimit != null) { matchConfig.timeLimit = Number(cfg.timeLimit); $('cfgTime').value = String(matchConfig.timeLimit); }
  arcade?.setMatchConfig(matchConfig);
}

['cfgPlayers', 'cfgLaps', 'cfgTime'].forEach(id => {
  $(id).addEventListener('change', () => {
    const cfg = readMatchConfigUI();
    arcade?.setMatchConfig(cfg);
    if (online.connected && online.isHost) online.setRoomConfig(cfg);
  });
});

function runSyncedCountdown(gameId, cfg) {
  if (cfg) applyMatchConfigUI(cfg);
  const meta = arcade.select(gameId);
  $('gameHelp').innerHTML = `<strong>${meta.title}:</strong> ${meta.help}`;
  $('onlineGameSelect').value = meta.id;
  renderCatalog();
  arcade.reset();

  const overlay = $('gameCountdown');
  const steps = ['3', '2', '1', '¡YA!'];
  overlay.classList.add('show');
  steps.forEach((txt, idx) => {
    setTimeout(() => {
      overlay.textContent = txt;
      if (idx < 3) sfx.step(); else sfx.clear();
      if (idx === steps.length - 1) {
        arcade.start();
        setTimeout(() => overlay.classList.remove('show'), 450);
      }
    }, idx * 750);
  });
}

const online = new OnlineManager(info => {
  const pill = $('onlineStatusPill');
  pill.textContent = info.connected ? `${info.status} (${info.players.length}/4)` : info.status;
  pill.className = info.connected ? 'pill live' : 'pill';
  $('btnOnlineCopy').disabled = !info.connected || !info.roomCode;
  $('btnOnlineLeave').disabled = !info.connected;

  const hostBar = $('onlineHostBar');
  hostBar.classList.toggle('visible', info.connected);
  $('onlineGameSelect').disabled = !info.isHost;
  $('btnOnlineStartAll').disabled = !info.isHost;
  $('onlineGameSelect').value = info.roomGame || 'kart';
  $('onlineHostHint').textContent = info.isHost
    ? 'Eres el anfitrión: elige cualquier juego y pulsa «Iniciar Partida (Todos)».'
    : 'Esperando a que el anfitrión elija juego e inicie la partida para todos…';

  const slotsEl = $('onlineSlots');
  const html = [0, 1, 2, 3].map(slot => {
    const p = info.players.find(x => x.slot === slot);
    if (p) {
      const tag = slot === 0 ? 'HOST' : 'LISTO';
      const me = p.slot === info.mySlot ? ' (TÚ)' : '';
      return `<div class="slot-box filled"><span>P${slot + 1} · ${p.name}${me}</span><span>${tag}</span></div>`;
    }
    return `<div class="slot-box"><span>P${slot + 1}</span><span>Libre</span></div>`;
  }).join('');
  slotsEl.innerHTML = html;
});

online.onRoomGame = gameId => {
  if (!arcade) return;
  const meta = arcade.select(gameId);
  $('gameHelp').innerHTML = `<strong>${meta.title}:</strong> ${meta.help}`;
  $('onlineGameSelect').value = meta.id;
  renderCatalog();
  toast(`El anfitrión seleccionó: ${meta.title}`);
};

online.onRoomConfig = cfg => {
  applyMatchConfigUI(cfg);
};

online.onMatchStart = msg => {
  if (!arcade) return;
  toast('¡El anfitrión inició la partida para todos!');
  runSyncedCountdown(msg.gameId, msg.config);
};

// Poblar selector de juego de la sala
$('onlineGameSelect').innerHTML = GAME_CATALOG.map(g =>
  `<option value="${g.id}">#${g.num} ${g.title}${g.online ? ' (2-4P)' : ''}${g.is3D ? ' [3D]' : ''}</option>`
).join('');

$('onlineGameSelect').addEventListener('change', e => {
  const id = e.target.value;
  const meta = arcade.select(id);
  $('gameHelp').innerHTML = `<strong>${meta.title}:</strong> ${meta.help}`;
  renderCatalog();
  if (online.connected && online.isHost) online.setRoomGame(id);
});

$('btnOnlineStartAll').addEventListener('click', () => {
  if (online.connected && online.isHost) {
    online.startMatchForAll($('onlineGameSelect').value, readMatchConfigUI());
  }
});

$('onlineNick').value = online.myName;
$('onlineNick').addEventListener('change', e => online.setName(e.target.value));
$('btnOnlinePublic').addEventListener('click', () => { online.setName($('onlineNick').value); online.joinPublic(); toast('Conectando a Sala Pública (2-4P)…'); });
$('btnOnlineCreate').addEventListener('click', () => { online.setName($('onlineNick').value); online.createPrivate(); });
$('btnOnlineJoin').addEventListener('click', () => { online.setName($('onlineNick').value); online.joinPrivate($('onlineCode').value); });
$('btnOnlineLeave').addEventListener('click', () => { online.disconnect(); toast('Saliste de la sala online.'); });
$('btnOnlineCopy').addEventListener('click', async () => {
  if (!online.roomCode) return;
  const url = `${location.origin}${location.pathname}?sala=${encodeURIComponent(online.roomCode)}`;
  await navigator.clipboard?.writeText(url).catch(() => {});
  toast(`Enlace copiado (Sala ${online.roomCode})`);
});

// Auto-unirse si viene ?sala=XXXX en la URL
const urlSala = new URLSearchParams(location.search).get('sala');
if (urlSala) {
  if (urlSala.toUpperCase() === 'PUBLICA') online.joinPublic();
  else { $('onlineCode').value = urlSala.toUpperCase(); online.joinPrivate(urlSala); }
}

// ===== Arcade (Catálogo de 24 Juegos · Three.js 3D + 2D) =====
let activeGenre = 'all';
let searchTerm = '';

arcade = new ArcadeManager($('gameCanvas'), $('webglContainer'), $('webglHud'), hud => {
  $('gameTitlePill').textContent = hud.title;
  $('gameScore').textContent = String(hud.score);
  $('gameHigh').textContent = String(hud.high);
  $('gameMeta').textContent = hud.meta;
  const hiEl = document.querySelector(`[data-hi-id="${hud.id}"]`);
  if (hiEl) hiEl.textContent = `RÉCORD ${hud.high}`;
}, online, matchConfig);

function renderCatalog() {
  const grid = $('catalogGrid');
  const q = searchTerm.toLowerCase();
  const list = GAME_CATALOG.filter(g => {
    const matchGenre = activeGenre === 'all'
      || (activeGenre === 'online' ? g.online : activeGenre === '3d' ? g.is3D : g.genre === activeGenre);
    const matchText = !q || g.title.toLowerCase().includes(q) || g.desc.toLowerCase().includes(q) || g.genre.toLowerCase().includes(q);
    return matchGenre && matchText;
  });

  grid.innerHTML = list.map(g => `
    <button type="button" class="cart-card ${arcade.activeMeta.id === g.id ? 'active' : ''}" data-game-id="${g.id}">
      <div class="cart-top"><span>#${g.num}${g.is3D ? ' · 3D' : ''}</span><span>${g.online ? '<span class="tag-online">2-4P ONLINE</span>' : g.genre.toUpperCase()}</span></div>
      <div class="cart-title">${g.title}</div>
      <div class="cart-desc">${g.desc}</div>
      <div class="cart-hi" data-hi-id="${g.id}">RÉCORD ${loadHi(g.id)}</div>
    </button>
  `).join('');

  grid.querySelectorAll('.cart-card').forEach(card => {
    card.addEventListener('click', () => {
      const meta = arcade.select(card.dataset.gameId);
      $('gameHelp').innerHTML = `<strong>${meta.title}:</strong> ${meta.help}`;
      $('onlineGameSelect').value = meta.id;
      if (online.connected && online.isHost) online.setRoomGame(meta.id);
      renderCatalog();
      const view = meta.is3D ? $('webglContainer') : $('gameCanvas');
      view.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });
}

document.querySelectorAll('#catalogFilters button').forEach(btn => {
  btn.addEventListener('click', () => {
    activeGenre = btn.dataset.genre;
    document.querySelectorAll('#catalogFilters button').forEach(b => {
      b.className = b === btn ? 'small' : 'secondary small';
    });
    renderCatalog();
  });
});

$('catalogSearch').addEventListener('input', e => {
  searchTerm = e.target.value.trim();
  renderCatalog();
});

$('btnGameSfx').textContent = `Audio: ${sfx.enabled ? 'ON' : 'OFF'}`;
$('btnGameSfx').addEventListener('click', () => {
  sfx.enabled = !sfx.enabled;
  try { localStorage.setItem('lunaa_sfx', sfx.enabled ? 'on' : 'off'); } catch {}
  $('btnGameSfx').textContent = `Audio: ${sfx.enabled ? 'ON' : 'OFF'}`;
  if (sfx.enabled) sfx.coin();
});

$('btnGameStart').addEventListener('click', () => {
  if (online.connected && online.isHost) online.startMatchForAll(arcade.activeMeta.id, readMatchConfigUI());
  else arcade.start();
});
$('btnGamePause').addEventListener('click', () => arcade.pause());
$('btnGameReset').addEventListener('click', () => arcade.reset());

$('btnGameSensor').addEventListener('click', () => {
  arcade.sensorControl = !arcade.sensorControl;
  $('btnGameSensor').textContent = `Control por sensores: ${arcade.sensorControl ? 'ON' : 'OFF'}`;
  toast(arcade.sensorControl ? 'Control por sensores activado.' : 'Control por sensores desactivado.');
});

// Controles táctiles universales
function bindHold(el, act) {
  el.addEventListener('pointerdown', e => { e.preventDefault(); arcade.action(act, true); });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => el.addEventListener(ev, () => arcade.action(act, false)));
}
bindHold($('padUp'), 'up');
bindHold($('padDown'), 'down');
bindHold($('padLeft'), 'left');
bindHold($('padRight'), 'right');
bindHold($('padAction'), 'action');

renderCatalog();

// ===== Meteorología (Open-Meteo) =====
async function loadWeather(lat, lon, label) {
  $('weatherPill').textContent = 'ACTUALIZANDO';
  $('weatherPill').className = 'pill';
  try {
    const w = await fetchWeather(lat, lon, label);
    state.weather = w;
    $('weatherIconWrap').innerHTML = weatherSVG(w.icon);
    $('wTemp').textContent = `${Math.round(w.temp)}°C`;
    $('wCond').textContent = w.condition;
    $('wPlace').textContent = w.place;
    $('wUpdated').textContent = `Actualizado ${w.updatedAt}`;
    $('wFeels').textContent = `${Math.round(w.feelsLike)}°C`;
    $('wHum').textContent = `${w.humidity}%`;
    $('wWind').textContent = `${Math.round(w.windSpeed)} km/h ${degToCardinal(w.windDir)}`;
    $('wPress').textContent = `${Math.round(w.pressure)} hPa`;
    $('wPrecip').textContent = `${w.precipitation} mm`;
    $('weatherPill').textContent = 'EN VIVO';
    $('weatherPill').className = 'pill live';

    drawHourlyChart($('weatherCanvas'), w.hourly);

    $('forecastGrid').innerHTML = w.daily.map(d => `
      <div class="forecast-day">
        <div class="f-name">${d.day}</div>
        <div class="f-temp">${d.max}° / ${d.min}°</div>
        <div class="f-desc">${d.desc}</div>
      </div>
    `).join('');

    updateGlobalBanner();
  } catch (err) {
    $('weatherPill').textContent = 'OFFLINE';
    $('wCond').textContent = 'No se pudo consultar el clima (sin conexión).';
  }
}

$('weatherForm').addEventListener('submit', async e => {
  e.preventDefault();
  const q = $('cityInput').value.trim();
  if (!q) return;
  try {
    $('weatherPill').textContent = 'BUSCANDO';
    const city = await searchCity(q);
    await loadWeather(city.lat, city.lon, city.name);
    toast(`Clima actualizado: ${city.name}`);
  } catch (err) {
    toast(err.message || 'No se encontró la ciudad.');
    $('weatherPill').textContent = 'ERROR';
  }
});

$('btnWeatherGps').addEventListener('click', () => {
  if (state.geo.lat != null) {
    loadWeather(state.geo.lat, state.geo.lon, state.geo.place || 'Tu ubicación GPS');
  } else {
    $('loc').click();
  }
});

// ===== Osciloscopio Monocromático 60fps =====
const canvas = $('motionCanvas');
const ctx = canvas.getContext('2d');
const plotHistory = [];
const MAX_POINTS = 120;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(260, Math.floor(rect.width * dpr));
  canvas.height = Math.floor(175 * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawOscilloscope() {
  const rect = canvas.getBoundingClientRect();
  const w = rect.width || 300;
  const h = 175;
  const s = getComputedStyle(document.documentElement);
  const bg = s.getPropertyValue('--canvas-bg').trim() || '#080808';
  const grid = s.getPropertyValue('--canvas-grid').trim() || 'rgba(255,255,255,0.08)';
  const l1 = s.getPropertyValue('--line-1').trim() || '#ffffff';
  const l2 = s.getPropertyValue('--line-2').trim() || '#a8a8a8';
  const l3 = s.getPropertyValue('--line-3').trim() || '#666666';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  ctx.setLineDash([]);
  for (let i = 1; i < 4; i++) {
    const y = (h / 4) * i;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  if (plotHistory.length > 1) {
    const series = [
      { key: 'x', color: l1, dash: [] },
      { key: 'y', color: l2, dash: [6, 4] },
      { key: 'z', color: l3, dash: [2, 3] }
    ];
    const scale = h / 42;
    for (const ser of series) {
      ctx.strokeStyle = ser.color;
      ctx.lineWidth = ser.key === 'x' ? 2 : 1.5;
      ctx.setLineDash(ser.dash);
      ctx.beginPath();
      plotHistory.forEach((pt, idx) => {
        const px = (idx / (MAX_POINTS - 1)) * w;
        const py = Math.max(6, Math.min(h - 6, h / 2 - (pt[ser.key] || 0) * scale));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }
    ctx.setLineDash([]);
  } else {
    ctx.fillStyle = l3;
    ctx.font = '11.5px IBM Plex Mono, monospace';
    ctx.fillText('ESPERANDO SEÑAL CINEMÁTICA…', 12, h / 2 - 6);
  }
  requestAnimationFrame(drawOscilloscope);
}

// ===== Procesamiento de Movimiento y Orientación =====
function ingestMotion(x, y, z, origin, hasGravity = true) {
  state.motion.x = x;
  state.motion.y = y;
  state.motion.z = z;
  state.motion.source = origin;

  const res = motionAI.pushSample(x, y, z, hasGravity);
  state.motion.gForce = res.gForce;
  state.motion.peakG = res.peakG;
  state.motion.steps = res.steps;
  state.motion.impacts = res.impacts;
  state.motion.activity = res;

  $('x').textContent = x != null ? x.toFixed(2) : '—';
  $('y').textContent = y != null ? y.toFixed(2) : '—';
  $('z').textContent = z != null ? z.toFixed(2) : '—';
  $('gForce').textContent = `${res.gForce.toFixed(2)} G`;
  $('peakG').textContent = `${res.peakG.toFixed(2)} G`;
  $('steps').textContent = String(res.steps);
  $('impacts').textContent = String(res.impacts);
  $('source').textContent = origin;

  $('actLabel').textContent = res.label;
  $('actSummary').textContent = res.summary;
  $('actConf').textContent = `${res.confidence}%`;
  $('actConfBar').style.width = `${res.confidence}%`;

  arcade.applyShakeJump(res.gForce);

  const mark = $('aiOrb');
  if (res.alert) {
    mark.classList.add('alert');
    if (res.impactAlert) {
      toast(`Alerta de impacto: ${res.gForce.toFixed(2)} G`);
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
    }
  } else {
    mark.classList.remove('alert');
  }

  plotHistory.push({ x: x || 0, y: y || 0, z: z || 0 });
  if (plotHistory.length > MAX_POINTS) plotHistory.shift();

  if (state.recording.active) {
    state.recording.samples.push({
      ts: new Date().toISOString(),
      x: Number((x || 0).toFixed(3)),
      y: Number((y || 0).toFixed(3)),
      z: Number((z || 0).toFixed(3)),
      g: Number(res.gForce.toFixed(3)),
      activity: res.label,
      lat: state.geo.lat,
      lon: state.geo.lon,
      alpha: state.orientation.alpha
    });
    $('recPill').textContent = `${state.recording.samples.length} muestras`;
  }

  updateGlobalBanner();
}

function ingestOrientation(alpha, beta, gamma) {
  state.orientation.alpha = alpha;
  state.orientation.beta = beta;
  state.orientation.gamma = gamma;

  $('alpha').textContent = alpha != null ? `${alpha.toFixed(1)}°` : '—';
  $('beta').textContent = beta != null ? `${beta.toFixed(1)}°` : '—';
  $('gamma').textContent = gamma != null ? `${gamma.toFixed(1)}°` : '—';
  const card = degToCardinal(alpha);
  $('cardinal').textContent = card;

  if (alpha != null) $('compassNeedle').style.transform = `rotate(${-alpha}deg)`;
  const pitchOffset = Math.max(-26, Math.min(26, (beta || 0) * 0.42));
  const rollAngle = Math.max(-60, Math.min(60, gamma || 0));
  $('horizonBall').style.transform = `translateY(${pitchOffset}px) rotate(${rollAngle}deg)`;

  arcade.applyOrientation(beta || 0, gamma || 0);

  let posture = 'Horizontal';
  if (Math.abs(beta || 0) > 65) posture = 'Vertical';
  else if (Math.abs(beta || 0) > 25) posture = 'Inclinado';
  $('gyroAiInsight').textContent = `Rumbo ${card} (${alpha != null ? Math.round(alpha) + '°' : '—'}) · Postura: ${posture}.`;
}

// ===== Sensores Reales =====
let motionTimeout = null;

function onDeviceMotion(e) {
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a || [a.x, a.y, a.z].every(v => v == null)) return;
  state.motion.received = true;
  const hasGrav = Boolean(e.accelerationIncludingGravity);
  ingestMotion(a.x, a.y, a.z, hasGrav ? 'Real (+G)' : 'Real (lineal)', hasGrav);
  $('motionStatus').textContent = 'Lecturas reales en curso.';
  $('motionPill').textContent = 'EN VIVO';
  $('motionPill').className = 'pill live';
}

function onDeviceOrientation(e) {
  if (e.alpha == null && e.beta == null && e.gamma == null) return;
  ingestOrientation(e.alpha, e.beta, e.gamma);
  $('gyroPill').textContent = 'EN VIVO';
  $('gyroPill').className = 'pill live';
}

function stopSensors() {
  window.removeEventListener('devicemotion', onDeviceMotion);
  window.removeEventListener('deviceorientation', onDeviceOrientation);
  clearTimeout(motionTimeout);
  state.motion.listening = false;
  $('stop').disabled = true;
  $('start').disabled = false;
  if (!state.sim.mode) {
    $('motionPill').textContent = 'DETENIDO';
    $('motionPill').className = 'pill';
    $('gyroPill').textContent = 'INACTIVO';
    $('gyroPill').className = 'pill';
    if (state.motion.received) $('motionStatus').textContent = 'Sensores detenidos.';
  }
  updateGlobalBanner();
}

$('start').addEventListener('click', async () => {
  stopSimulation();
  if (!window.isSecureContext) {
    $('motionStatus').textContent = 'Se requiere HTTPS o localhost para sensores físicos.';
    return;
  }
  if (!('DeviceMotionEvent' in window)) {
    $('motionStatus').textContent = 'DeviceMotionEvent no disponible en este navegador.';
    return;
  }
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const p = await DeviceMotionEvent.requestPermission();
      if (p !== 'granted') { $('motionStatus').textContent = 'Permiso denegado.'; return; }
    }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { await DeviceOrientationEvent.requestPermission(); } catch {}
    }
    state.motion.received = false;
    state.motion.listening = true;
    $('start').disabled = true;
    $('stop').disabled = false;
    $('motionStatus').textContent = 'Esperando señal…';
    $('motionPill').textContent = 'CONECTANDO';
    window.addEventListener('devicemotion', onDeviceMotion);
    window.addEventListener('deviceorientation', onDeviceOrientation);
    motionTimeout = setTimeout(() => {
      if (!state.motion.received && state.motion.listening) {
        $('motionStatus').textContent = 'Sin eventos físicos. Prueba en móvil HTTPS o usa el simulador.';
      }
    }, 5500);
  } catch (err) {
    $('motionStatus').textContent = 'Error: ' + err.message;
    stopSensors();
  }
});

$('stop').addEventListener('click', stopSensors);

$('resetMotion').addEventListener('click', () => {
  motionAI.reset();
  plotHistory.length = 0;
  state.motion.peakG = 0;
  state.motion.steps = 0;
  state.motion.impacts = 0;
  $('peakG').textContent = '0.00 G';
  $('steps').textContent = '0';
  $('impacts').textContent = '0';
  toast('Picos y pasos reiniciados.');
});

// ===== Simulador de Escenarios =====
function stopSimulation() {
  if (state.sim.timer) clearInterval(state.sim.timer);
  state.sim.timer = null;
  state.sim.mode = null;
  $('stopSim').disabled = true;
  $('simPill').textContent = 'SIM OFF';
  $('simPill').className = 'pill';
  $('aiOrb').classList.remove('alert');
  updateGlobalBanner();
}

function startSimulation(mode) {
  stopSensors();
  stopSimulation();
  state.sim.mode = mode;
  state.sim.t = 0;
  $('stopSim').disabled = false;
  $('simPill').textContent = `SIM: ${mode.toUpperCase()}`;
  $('simPill').className = 'pill live';
  $('motionPill').textContent = 'SIMULADO';
  $('gyroPill').textContent = 'SIMULADO';
  $('motionStatus').textContent = `Simulación activa (${mode}). Modo demostrativo, no sensor físico.`;

  state.sim.timer = setInterval(() => {
    state.sim.t += 0.16;
    const t = state.sim.t;
    let x = 0, y = 0, z = 9.81;
    let alpha = (t * 18) % 360, beta = 15, gamma = 0;

    if (mode === 'rest') {
      x = (Math.random() - 0.5) * 0.08;
      y = (Math.random() - 0.5) * 0.08;
      z = 9.81 + (Math.random() - 0.5) * 0.06;
      alpha = 12 + Math.sin(t * 0.2) * 2; beta = 2; gamma = 1;
    } else if (mode === 'walk') {
      x = Math.sin(t * 2.2) * 1.6 + (Math.random() - 0.5) * 0.4;
      y = Math.cos(t * 2.2) * 1.9 + (Math.random() - 0.5) * 0.4;
      z = 9.81 + Math.sin(t * 4.4) * 2.6;
      beta = 38 + Math.sin(t * 2.2) * 8; gamma = Math.cos(t * 2.2) * 10;
    } else if (mode === 'run') {
      x = Math.sin(t * 4.2) * 4.2 + (Math.random() - 0.5) * 1.1;
      y = Math.cos(t * 4.2) * 4.8 + (Math.random() - 0.5) * 1.1;
      z = 9.81 + Math.sin(t * 8.4) * 6.5;
      beta = 55 + Math.sin(t * 4.2) * 16; gamma = Math.cos(t * 4.2) * 18;
    } else if (mode === 'car') {
      x = Math.sin(t * 1.1) * 0.9 + (Math.random() - 0.5) * 0.7;
      y = Math.cos(t * 0.7) * 1.1 + (Math.random() - 0.5) * 0.6;
      z = 9.81 + (Math.random() - 0.5) * 1.5;
      alpha = (90 + Math.sin(t * 0.4) * 25 + 360) % 360; beta = 65; gamma = Math.sin(t * 0.8) * 6;
    } else if (mode === 'impact') {
      const spike = Math.sin(t * 3) > 0.82 ? 18 : 1.2;
      x = (Math.random() - 0.5) * spike * 1.8;
      y = (Math.random() - 0.5) * spike * 1.8;
      z = 9.81 + (Math.random() - 0.5) * spike * 2.1;
      beta = (Math.random() - 0.5) * 90; gamma = (Math.random() - 0.5) * 80;
    }

    ingestMotion(x, y, z, 'SIMULADO', true);
    ingestOrientation(alpha, beta, gamma);
  }, 85);
}

document.querySelectorAll('.sim-btn').forEach(btn => btn.addEventListener('click', () => startSimulation(btn.dataset.mode)));
$('stopSim').addEventListener('click', stopSimulation);

// ===== Geolocalización =====
let lastReverseTs = 0;

async function reverseGeocode(lat, lon) {
  if (!navigator.onLine || Date.now() - lastReverseTs < 15000) return;
  lastReverseTs = Date.now();
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lon}&zoom=14`);
    if (!res.ok) return;
    const data = await res.json();
    const addr = data.address || {};
    const label = [addr.suburb || addr.neighbourhood || addr.town || addr.city, addr.state, addr.country].filter(Boolean).join(', ');
    if (label) {
      state.geo.place = label;
      $('geoAiInsight').textContent = analyzeGeoAI(state.geo);
      loadWeather(lat, lon, label);
    }
  } catch {}
}

function updateMapPreview(lat, lon) {
  if (!navigator.onLine) {
    $('mapPreview').innerHTML = `<div class="map-placeholder">Offline · ${lat.toFixed(5)}, ${lon.toFixed(5)}</div>`;
    return;
  }
  const d = 0.008;
  const bbox = `${lon - d},${lat - d},${lon + d},${lat + d}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
  $('mapPreview').innerHTML = `<iframe title="Mapa" loading="lazy" src="${src}"></iframe>`;
}

function handlePosition(p) {
  const { latitude: lat, longitude: lon, accuracy, speed, altitude } = p.coords;
  if (state.geo.lat != null && state.geo.lon != null) {
    const delta = haversineMeters(state.geo.lat, state.geo.lon, lat, lon);
    if (delta > 1.5 && delta < 5000) state.geo.distance += delta;
  }
  state.geo.lat = lat;
  state.geo.lon = lon;
  state.geo.accuracy = accuracy;
  state.geo.speed = speed;
  state.geo.altitude = altitude;
  state.geo.status = 'Ubicación recibida localmente.';

  $('lat').textContent = lat.toFixed(6);
  $('lon').textContent = lon.toFixed(6);
  $('accuracy').textContent = `${Math.round(accuracy)} m`;
  $('speed').textContent = speed != null ? `${(speed * 3.6).toFixed(1)} km/h` : '0.0 km/h';
  $('altitude').textContent = altitude != null ? `${Math.round(altitude)} m` : '—';
  $('distance').textContent = state.geo.distance >= 1000 ? `${(state.geo.distance / 1000).toFixed(2)} km` : `${Math.round(state.geo.distance)} m`;

  $('locStatus').textContent = 'Ubicación recibida y procesada localmente.';
  $('geoPill').textContent = state.geo.watchId != null ? 'RASTREANDO' : 'FIJADA';
  $('geoPill').className = 'pill live';
  $('copyLoc').disabled = false;
  $('openMaps').disabled = false;

  $('geoAiInsight').textContent = analyzeGeoAI(state.geo);
  updateMapPreview(lat, lon);
  loadWeather(lat, lon, state.geo.place || 'Ubicación GPS');
  reverseGeocode(lat, lon);
  updateGlobalBanner();
}

function handleGeoError(e) {
  const msg = 'Error ' + e.code + ': ' + ({ 1: 'permiso denegado', 2: 'no disponible', 3: 'tiempo agotado' }[e.code] || e.message);
  state.geo.status = msg;
  $('locStatus').textContent = msg;
  $('geoPill').textContent = 'ERROR';
  $('geoPill').className = 'pill';
}

$('loc').addEventListener('click', () => {
  if (!navigator.geolocation) { $('locStatus').textContent = 'Geolocation API no disponible.'; return; }
  $('locStatus').textContent = 'Solicitando permiso y ubicación…';
  $('geoPill').textContent = 'BUSCANDO';
  navigator.geolocation.getCurrentPosition(handlePosition, handleGeoError, { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
});

$('watchLoc').addEventListener('click', () => {
  if (!navigator.geolocation) return;
  if (state.geo.watchId != null) {
    navigator.geolocation.clearWatch(state.geo.watchId);
    state.geo.watchId = null;
    $('watchLoc').textContent = 'Rastreo en vivo';
    $('geoPill').textContent = 'PAUSADO';
    $('geoPill').className = 'pill';
    return;
  }
  $('watchLoc').textContent = 'Detener rastreo';
  state.geo.watchId = navigator.geolocation.watchPosition(handlePosition, handleGeoError, { enableHighAccuracy: true, maximumAge: 2000 });
});

$('copyLoc').addEventListener('click', async () => {
  if (state.geo.lat == null) return;
  const txt = `${state.geo.lat.toFixed(6)}, ${state.geo.lon.toFixed(6)}`;
  await navigator.clipboard?.writeText(txt).catch(() => {});
  toast(`Copiado: ${txt}`);
});

$('openMaps').addEventListener('click', () => {
  if (state.geo.lat != null) window.open(`https://www.google.com/maps?q=${state.geo.lat},${state.geo.lon}`, '_blank', 'noopener');
});

$('btnVibrate').addEventListener('click', () => {
  if ('vibrate' in navigator) { navigator.vibrate([80, 50, 120]); toast('Vibración ejecutada.'); }
  else toast('Vibration API no soportada.');
});

// ===== Asistente IA =====
function appendChat(text, role) {
  const box = $('chatMessages');
  const div = document.createElement('div');
  div.className = `msg ${role}`;
  div.textContent = text;
  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
  return div;
}

async function sendChat(question) {
  const q = question.trim();
  if (!q) return;
  appendChat(q, 'user');
  $('chatInput').value = '';
  const thinking = appendChat('Procesando…', 'ai');
  const reply = await askLunaAI(q, state, state.aiConfig);
  thinking.textContent = reply.text;
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
  $('aiEngineBadge').textContent = reply.engine;
}

$('chatForm').addEventListener('submit', e => { e.preventDefault(); sendChat($('chatInput').value); });
document.querySelectorAll('.chip').forEach(ch => ch.addEventListener('click', () => sendChat(ch.dataset.q)));

$('btnVoiceIn').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast('Reconocimiento de voz no disponible.'); return; }
  const rec = new SR();
  rec.lang = 'es-MX';
  toast('Escuchando…');
  rec.onresult = ev => { const t = ev.results?.[0]?.[0]?.transcript; if (t) sendChat(t); };
  rec.onerror = () => toast('No se pudo capturar audio.');
  rec.start();
});

$('btnSpeak').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) { toast('Síntesis de voz no soportada.'); return; }
  window.speechSynthesis.cancel();
  const wTxt = state.weather ? `Temperatura actual ${Math.round(state.weather.temp)} grados, ${state.weather.condition}.` : '';
  const summary = `Resumen LUNAA. ${wTxt} Actividad: ${state.motion.activity.label}. Pasos: ${state.motion.steps}.`;
  const utter = new SpeechSynthesisUtterance(summary);
  utter.lang = 'es-MX';
  window.speechSynthesis.speak(utter);
  toast('Reproduciendo resumen por voz.');
});

// ===== Diagnóstico & Evidencias =====
function renderDiagnostics() {
  state.diag.online = navigator.onLine;
  $('secure').textContent = state.diag.secure ? 'Sí' : 'No';
  $('geoSupport').textContent = state.diag.geo ? 'OK' : 'No';
  $('motionSupport').textContent = state.diag.motion ? 'OK' : 'No';
  $('oriSupport').textContent = state.diag.orientation ? 'OK' : 'No';
  $('hwInfo').textContent = state.device.hw;
  $('onlinePill').textContent = state.diag.online ? 'ONLINE' : 'OFFLINE';
  $('onlinePill').className = state.diag.online ? 'pill live' : 'pill';

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  state.device.network = conn ? `${(conn.effectiveType || 'net').toUpperCase()}` : (state.diag.online ? 'Online' : 'Offline');
  $('netInfo').textContent = state.device.network;

  const res = analyzeDiagnosticsAI(state.diag);
  $('diagScoreCircle').style.setProperty('--score', res.score);
  $('diagScoreText').textContent = `${res.score}%`;
  $('diagVerdict').textContent = res.verdict;
  $('diagTips').textContent = res.tips.length ? res.tips.join(' ') : 'Todos los subsistemas listos.';
}

if ('getBattery' in navigator) {
  navigator.getBattery().then(bat => {
    const upd = () => { state.device.battery = `${Math.round(bat.level * 100)}%${bat.charging ? ' +' : ''}`; $('batteryInfo').textContent = state.device.battery; };
    upd();
    bat.addEventListener('levelchange', upd);
    bat.addEventListener('chargingchange', upd);
  }).catch(() => { $('batteryInfo').textContent = 'N/D'; });
} else {
  $('batteryInfo').textContent = 'N/D';
}

window.addEventListener('online', renderDiagnostics);
window.addEventListener('offline', renderDiagnostics);

$('btnRec').addEventListener('click', () => {
  state.recording.active = !state.recording.active;
  if (state.recording.active) {
    state.recording.samples = [];
    $('btnRec').textContent = 'Detener grabación';
    $('recPill').className = 'pill live';
    $('recPill').textContent = 'REC';
    toast('Grabación iniciada.');
  } else {
    $('btnRec').textContent = 'Grabar sesión';
    $('recPill').className = 'pill';
    toast(`Guardadas ${state.recording.samples.length} muestras.`);
  }
  updateGlobalBanner();
});

$('btnGenReport').addEventListener('click', () => {
  $('reportBox').textContent = generateAcademicReport(state);
  toast('Reporte compilado.');
});

$('btnCopyReport').addEventListener('click', async () => {
  await navigator.clipboard?.writeText($('reportBox').textContent).catch(() => {});
  toast('Reporte copiado.');
});

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

$('btnExportJson').addEventListener('click', () => {
  downloadFile(`lunaa-${Date.now()}.json`, JSON.stringify({
    generatedAt: new Date().toISOString(),
    weather: state.weather,
    geo: state.geo,
    motion: state.motion,
    orientation: state.orientation,
    samples: state.recording.samples
  }, null, 2), 'application/json');
});

$('btnExportCsv').addEventListener('click', () => {
  const rows = state.recording.samples;
  if (!rows.length) { toast('Graba muestras primero.'); return; }
  const header = 'timestamp,x,y,z,g_force,activity,lat,lon,alpha\n';
  const body = rows.map(r => `${r.ts},${r.x},${r.y},${r.z},${r.g},"${r.activity}",${r.lat ?? ''},${r.lon ?? ''},${r.alpha ?? ''}`).join('\n');
  downloadFile(`lunaa-${Date.now()}.csv`, header + body, 'text/csv');
});

// ===== Wake Lock & Modal IA =====
$('btnWakeLock').addEventListener('click', async () => {
  if (!('wakeLock' in navigator)) { toast('Wake Lock no soportado.'); return; }
  if (state.wakeLock) {
    await state.wakeLock.release();
    state.wakeLock = null;
    $('btnWakeLock').textContent = 'Pantalla';
    return;
  }
  try {
    state.wakeLock = await navigator.wakeLock.request('screen');
    $('btnWakeLock').textContent = 'Pantalla ON';
    toast('Pantalla activa.');
  } catch { toast('No se pudo activar Wake Lock.'); }
});

const aiModal = $('aiModal');
const aiProvider = $('aiProvider');
const aiApiKey = $('aiApiKey');
const apiKeyGroup = $('apiKeyGroup');

const toggleKeyField = () => { apiKeyGroup.style.display = aiProvider.value === 'local' ? 'none' : 'block'; };
aiProvider.addEventListener('change', toggleKeyField);

$('btnConfigAI').addEventListener('click', () => {
  aiProvider.value = state.aiConfig.provider || 'local';
  aiApiKey.value = state.aiConfig.apiKey || '';
  toggleKeyField();
  aiModal.classList.add('open');
});
$('btnCloseModal').addEventListener('click', () => aiModal.classList.remove('open'));
aiModal.addEventListener('click', e => { if (e.target === aiModal) aiModal.classList.remove('open'); });
$('btnSaveAI').addEventListener('click', () => {
  saveAIConfig({ provider: aiProvider.value, apiKey: aiApiKey.value.trim() });
  aiModal.classList.remove('open');
  toast('Motor IA guardado.');
});

// ===== Inicialización =====
const savedTheme = localStorage.getItem('lunaa_theme') || 'dark';
applyTheme(savedTheme);
window.addEventListener('resize', () => {
  resizeCanvas();
  if (state.weather?.hourly) drawHourlyChart($('weatherCanvas'), state.weather.hourly);
});
resizeCanvas();
requestAnimationFrame(drawOscilloscope);
renderDiagnostics();
updateAIBadge();
updateGlobalBanner();

// Cargar clima inicial (CDMX por defecto hasta que el usuario busque ciudad o active GPS)
loadWeather(19.4326, -99.1332, 'Ciudad de México, MX');

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
