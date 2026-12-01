import {
  MotionAI,
  haversineMeters,
  analyzeGeoAI,
  analyzeDiagnosticsAI,
  generateAcademicReport,
  askLunaAI,
  degToCardinal
} from './ai-engine.js';

const $ = id => document.getElementById(id);

const motionAI = new MotionAI();

const state = {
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
    activity: { label: 'Esperando telemetría', emoji: '🧠', confidence: 0, summary: 'Activa sensores o simulación.', alert: false }
  },
  orientation: {
    alpha: null,
    beta: null,
    gamma: null
  },
  diag: {
    secure: window.isSecureContext,
    geo: 'geolocation' in navigator,
    motion: 'DeviceMotionEvent' in window,
    orientation: 'DeviceOrientationEvent' in window,
    sw: 'serviceWorker' in navigator,
    online: navigator.onLine
  },
  device: {
    battery: 'No disponible',
    network: navigator.onLine ? 'En línea' : 'Sin conexión',
    hw: `${navigator.hardwareConcurrency || '?'} cores / ${navigator.deviceMemory || '?'} GB`
  },
  recording: {
    active: false,
    samples: []
  },
  sim: {
    timer: null,
    mode: null,
    t: 0
  },
  aiConfig: loadAIConfig(),
  wakeLock: null
};

// ===== Utilidades UI =====
let toastTimer = null;
function toast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}

function loadAIConfig() {
  try {
    return JSON.parse(localStorage.getItem('lunaa_ai_config') || '{"provider":"local","apiKey":""}');
  } catch {
    return { provider: 'local', apiKey: '' };
  }
}

function saveAIConfig(cfg) {
  state.aiConfig = cfg;
  try {
    localStorage.setItem('lunaa_ai_config', JSON.stringify(cfg));
  } catch {}
  updateAIBadge();
}

function updateAIBadge() {
  const map = { local: 'Edge AI Local', gemini: 'Gemini API', openai: 'OpenAI API' };
  const active = state.aiConfig.provider !== 'local' && state.aiConfig.apiKey ? map[state.aiConfig.provider] : 'Edge AI Local';
  $('aiEngineBadge').textContent = active;
}

function updateGlobalBanner() {
  const act = state.motion.activity;
  const parts = [];
  if (state.motion.listening || state.sim.mode) {
    parts.push(`${act.emoji} ${act.label} (${act.confidence}%) · ${state.motion.steps} pasos`);
  } else {
    parts.push('Sensores listos para iniciar');
  }
  if (state.geo.lat != null) {
    parts.push(`GPS ±${Math.round(state.geo.accuracy)}m${state.geo.place ? ' · ' + state.geo.place : ''}`);
  }
  if (state.recording.active) {
    parts.push(`⏺ Grabando (${state.recording.samples.length} muestras)`);
  }
  $('globalAiBanner').textContent = parts.join('  |  ');
}

// ===== Osciloscopio 60fps Canvas =====
const canvas = $('motionCanvas');
const ctx = canvas.getContext('2d');
const plotHistory = [];
const MAX_POINTS = 120;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.max(300, Math.floor(rect.width * dpr));
  canvas.height = Math.floor(190 * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function drawOscilloscope() {
  const w = canvas.getBoundingClientRect().width || 300;
  const h = 190;
  ctx.clearRect(0, 0, w, h);

  // Rejilla sutil
  ctx.strokeStyle = 'rgba(130, 170, 255, 0.1)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    const y = (h / 4) * i;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  // Línea cero
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
  ctx.beginPath();
  ctx.moveTo(0, h / 2);
  ctx.lineTo(w, h / 2);
  ctx.stroke();

  if (plotHistory.length > 1) {
    const series = [
      { key: 'x', color: '#00f5d4' },
      { key: 'y', color: '#a78bfa' },
      { key: 'z', color: '#ff4d94' }
    ];
    const scale = h / 42; // ±21 m/s² visibles
    for (const s of series) {
      ctx.save();
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.shadowColor = s.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      plotHistory.forEach((pt, idx) => {
        const px = (idx / (MAX_POINTS - 1)) * w;
        const py = Math.max(6, Math.min(h - 6, h / 2 - (pt[s.key] || 0) * scale));
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.fillStyle = 'rgba(143, 163, 199, 0.65)';
    ctx.font = '12px JetBrains Mono, monospace';
    ctx.fillText('ESPERANDO SEÑAL CINEMÁTICA…', 14, h / 2 - 6);
  }

  requestAnimationFrame(drawOscilloscope);
}

// ===== Procesamiento de Movimiento & IA =====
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

  $('actEmoji').textContent = res.emoji;
  $('actLabel').textContent = res.label;
  $('actSummary').textContent = res.summary;
  $('actConf').textContent = `${res.confidence}%`;
  $('actConfBar').style.width = `${res.confidence}%`;

  const orb = $('aiOrb');
  if (res.alert) {
    orb.classList.add('alert');
    if (res.impactAlert) {
      toast(`⚡ Alerta IA: Impacto detectado (${res.gForce.toFixed(2)} G)`);
      if ('vibrate' in navigator) navigator.vibrate([120, 60, 120]);
    }
  } else {
    orb.classList.remove('alert');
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

  if (alpha != null) {
    $('compassNeedle').style.transform = `rotate(${-alpha}deg)`;
  }
  const pitchOffset = Math.max(-28, Math.min(28, (beta || 0) * 0.45));
  const rollAngle = Math.max(-60, Math.min(60, gamma || 0));
  $('horizonBall').style.transform = `translateY(${pitchOffset}px) rotate(${rollAngle}deg)`;

  let posture = 'Horizontal / plano';
  if (Math.abs(beta || 0) > 65) posture = 'Vertical (modo lectura/cámara)';
  else if (Math.abs(beta || 0) > 25) posture = 'Inclinado en mano';
  $('gyroAiInsight').innerHTML = `<strong>✦ IA de Orientación:</strong> Apuntando al <strong>${card}</strong> (${alpha != null ? Math.round(alpha) + '°' : '—'}). Postura estimada: <strong>${posture}</strong>.`;
}

// ===== Sensores Reales (Motion + Orientation) =====
let motionTimeout = null;

function onDeviceMotion(e) {
  const a = e.accelerationIncludingGravity || e.acceleration;
  if (!a || [a.x, a.y, a.z].every(v => v == null)) return;
  state.motion.received = true;
  const hasGrav = Boolean(e.accelerationIncludingGravity);
  ingestMotion(a.x, a.y, a.z, hasGrav ? 'Sensor real (+G)' : 'Sensor real (lineal)', hasGrav);
  $('motionStatus').textContent = 'Lecturas reales de movimiento en curso.';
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
    $('motionStatus').textContent = 'Se requiere HTTPS o localhost para acceder a sensores físicos.';
    return;
  }
  if (!('DeviceMotionEvent' in window)) {
    $('motionStatus').textContent = 'DeviceMotionEvent no disponible en este navegador.';
    return;
  }
  try {
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      const p = await DeviceMotionEvent.requestPermission();
      if (p !== 'granted') {
        $('motionStatus').textContent = 'Permiso de movimiento no concedido.';
        return;
      }
    }
    if (typeof DeviceOrientationEvent !== 'undefined' && typeof DeviceOrientationEvent.requestPermission === 'function') {
      try { await DeviceOrientationEvent.requestPermission(); } catch {}
    }
    state.motion.received = false;
    state.motion.listening = true;
    $('start').disabled = true;
    $('stop').disabled = false;
    $('motionStatus').textContent = 'Esperando señal de sensores…';
    $('motionPill').textContent = 'CONECTANDO';
    $('motionPill').className = 'pill warn';

    window.addEventListener('devicemotion', onDeviceMotion);
    window.addEventListener('deviceorientation', onDeviceOrientation);

    motionTimeout = setTimeout(() => {
      if (!state.motion.received && state.motion.listening) {
        $('motionStatus').textContent = 'No llegan eventos físicos. Prueba en móvil HTTPS o usa el Simulador IA abajo.';
      }
    }, 5500);
  } catch (err) {
    $('motionStatus').textContent = 'Error al activar sensores: ' + err.message;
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
  toast('Picos y contador de pasos reiniciados.');
});

// ===== Simulador IA de Escenarios =====
function stopSimulation() {
  if (state.sim.timer) {
    clearInterval(state.sim.timer);
    state.sim.timer = null;
  }
  state.sim.mode = null;
  $('stopSim').disabled = true;
  $('simPill').textContent = 'OFF';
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
  $('simPill').className = 'pill warn';
  $('motionPill').textContent = 'SIMULADO';
  $('motionPill').className = 'pill warn';
  $('gyroPill').textContent = 'SIMULADO';
  $('gyroPill').className = 'pill warn';
  $('motionStatus').textContent = `Simulación IA activa (${mode}). Modo visual/demostrativo; no representa sensor físico.`;

  state.sim.timer = setInterval(() => {
    state.sim.t += 0.16;
    const t = state.sim.t;
    let x = 0, y = 0, z = 9.81;
    let alpha = (t * 18) % 360, beta = 15, gamma = 0;

    if (mode === 'rest') {
      x = (Math.random() - 0.5) * 0.08;
      y = (Math.random() - 0.5) * 0.08;
      z = 9.81 + (Math.random() - 0.5) * 0.06;
      alpha = 12 + Math.sin(t * 0.2) * 2;
      beta = 2;
      gamma = 1;
    } else if (mode === 'walk') {
      x = Math.sin(t * 2.2) * 1.6 + (Math.random() - 0.5) * 0.4;
      y = Math.cos(t * 2.2) * 1.9 + (Math.random() - 0.5) * 0.4;
      z = 9.81 + Math.sin(t * 4.4) * 2.6;
      beta = 38 + Math.sin(t * 2.2) * 8;
      gamma = Math.cos(t * 2.2) * 10;
    } else if (mode === 'run') {
      x = Math.sin(t * 4.2) * 4.2 + (Math.random() - 0.5) * 1.1;
      y = Math.cos(t * 4.2) * 4.8 + (Math.random() - 0.5) * 1.1;
      z = 9.81 + Math.sin(t * 8.4) * 6.5;
      beta = 55 + Math.sin(t * 4.2) * 16;
      gamma = Math.cos(t * 4.2) * 18;
    } else if (mode === 'car') {
      x = Math.sin(t * 1.1) * 0.9 + (Math.random() - 0.5) * 0.7;
      y = Math.cos(t * 0.7) * 1.1 + (Math.random() - 0.5) * 0.6;
      z = 9.81 + (Math.random() - 0.5) * 1.5;
      alpha = (90 + Math.sin(t * 0.4) * 25 + 360) % 360;
      beta = 65 + Math.sin(t) * 2;
      gamma = Math.sin(t * 0.8) * 6;
    } else if (mode === 'impact') {
      const spike = Math.sin(t * 3) > 0.82 ? 18 : 1.2;
      x = (Math.random() - 0.5) * spike * 1.8;
      y = (Math.random() - 0.5) * spike * 1.8;
      z = 9.81 + (Math.random() - 0.5) * spike * 2.1;
      beta = (Math.random() - 0.5) * 90;
      gamma = (Math.random() - 0.5) * 80;
    }

    ingestMotion(x, y, z, 'SIMULADO (IA Demo)', true);
    ingestOrientation(alpha, beta, gamma);
  }, 85);
}

document.querySelectorAll('.sim-btn').forEach(btn => {
  btn.addEventListener('click', () => startSimulation(btn.dataset.mode));
});
$('stopSim').addEventListener('click', stopSimulation);

// ===== Geolocalización + Rastreo + Mapa + Reverse Geocoding =====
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
      $('geoAiInsight').innerHTML = `<strong>✦ ${analyzeGeoAI(state.geo)}</strong>`;
      updateGlobalBanner();
    }
  } catch {}
}

function updateMapPreview(lat, lon) {
  if (!navigator.onLine) {
    $('mapPreview').innerHTML = `<div class="map-placeholder">Modo offline · Coordenadas fijadas en ${lat.toFixed(5)}, ${lon.toFixed(5)}</div>`;
    return;
  }
  const d = 0.008;
  const bbox = `${lon - d},${lat - d},${lon + d},${lat + d}`;
  const src = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${lat},${lon}`;
  $('mapPreview').innerHTML = `<iframe title="Mapa de ubicación" loading="lazy" src="${src}"></iframe>`;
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

  $('locStatus').textContent = 'Ubicación recibida. Procesada localmente con LUNAA IA.';
  $('geoPill').textContent = state.geo.watchId != null ? 'RASTREANDO' : 'FIJADA';
  $('geoPill').className = 'pill live';
  $('copyLoc').disabled = false;
  $('openMaps').disabled = false;

  $('geoAiInsight').innerHTML = `<strong>✦ ${analyzeGeoAI(state.geo)}</strong>`;
  updateMapPreview(lat, lon);
  reverseGeocode(lat, lon);
  updateGlobalBanner();
}

function handleGeoError(e) {
  const msg = 'Error ' + e.code + ': ' + ({ 1: 'permiso denegado', 2: 'ubicación no disponible', 3: 'tiempo agotado' }[e.code] || e.message);
  state.geo.status = msg;
  $('locStatus').textContent = msg;
  $('geoPill').textContent = 'ERROR';
  $('geoPill').className = 'pill danger';
}

$('loc').addEventListener('click', () => {
  if (!navigator.geolocation) {
    $('locStatus').textContent = 'Este navegador no ofrece Geolocation API.';
    return;
  }
  $('locStatus').textContent = 'Solicitando permiso y ubicación…';
  $('geoPill').textContent = 'BUSCANDO';
  $('geoPill').className = 'pill warn';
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
    toast('Rastreo GPS detenido.');
    return;
  }
  $('locStatus').textContent = 'Iniciando rastreo continuo GPS…';
  $('watchLoc').textContent = 'Detener rastreo';
  state.geo.watchId = navigator.geolocation.watchPosition(handlePosition, handleGeoError, { enableHighAccuracy: true, maximumAge: 2000 });
});

$('copyLoc').addEventListener('click', async () => {
  if (state.geo.lat == null) return;
  const txt = `${state.geo.lat.toFixed(6)}, ${state.geo.lon.toFixed(6)}`;
  await navigator.clipboard?.writeText(txt).catch(() => {});
  toast(`Coordenadas copiadas: ${txt}`);
});

$('openMaps').addEventListener('click', () => {
  if (state.geo.lat == null) return;
  window.open(`https://www.google.com/maps?q=${state.geo.lat},${state.geo.lon}`, '_blank', 'noopener');
});

// ===== Vibración Háptica =====
$('btnVibrate').addEventListener('click', () => {
  if ('vibrate' in navigator) {
    navigator.vibrate([80, 50, 140]);
    toast('Vibración háptica ejecutada.');
  } else {
    toast('Este dispositivo/navegador no soporta Vibration API.');
  }
});

// ===== Copiloto LUNAA AI =====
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
  $('chatStatusPill').textContent = 'PENSANDO…';
  $('chatStatusPill').className = 'pill warn';

  const thinking = appendChat('Analizando telemetría en vivo…', 'ai');
  const reply = await askLunaAI(q, state, state.aiConfig);
  thinking.textContent = reply.text;
  $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
  $('chatStatusPill').textContent = reply.engine;
  $('chatStatusPill').className = 'pill ai';
}

$('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  sendChat($('chatInput').value);
});

document.querySelectorAll('.chip').forEach(ch => {
  ch.addEventListener('click', () => sendChat(ch.dataset.q));
});

// Reconocimiento de voz (Web Speech API)
$('btnVoiceIn').addEventListener('click', () => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) {
    toast('Reconocimiento de voz no disponible en este navegador.');
    return;
  }
  const rec = new SR();
  rec.lang = 'es-MX';
  rec.interimResults = false;
  toast('🎙️ Escuchando… habla ahora');
  rec.onresult = ev => {
    const transcript = ev.results?.[0]?.[0]?.transcript;
    if (transcript) sendChat(transcript);
  };
  rec.onerror = () => toast('No se pudo capturar audio.');
  rec.start();
});

// Síntesis de voz IA
$('btnSpeak').addEventListener('click', () => {
  if (!('speechSynthesis' in window)) {
    toast('Síntesis de voz no soportada en este navegador.');
    return;
  }
  window.speechSynthesis.cancel();
  const d = analyzeDiagnosticsAI(state.diag);
  const summary = `Resumen de LUNAA I A. Preparación del sistema ${d.score} por ciento. Actividad detectada: ${state.motion.activity.label}. Pasos registrados: ${state.motion.steps}. ${state.geo.lat != null ? `Ubicación fijada con precisión de ${Math.round(state.geo.accuracy)} metros.` : 'Ubicación aún no solicitada.'}`;
  const utter = new SpeechSynthesisUtterance(summary);
  utter.lang = 'es-MX';
  utter.rate = 1.04;
  window.speechSynthesis.speak(utter);
  toast('🔊 Reproduciendo diagnóstico con Voz IA…');
});

// ===== Diagnóstico y Telemetría de Dispositivo =====
function renderDiagnostics() {
  state.diag.online = navigator.onLine;
  $('secure').textContent = state.diag.secure ? 'Sí' : 'No';
  $('geoSupport').textContent = state.diag.geo ? 'Disponible' : 'No';
  $('motionSupport').textContent = state.diag.motion ? 'Disponible' : 'No';
  $('oriSupport').textContent = state.diag.orientation ? 'Disponible' : 'No';
  $('hwInfo').textContent = state.device.hw;
  $('onlinePill').textContent = state.diag.online ? 'ONLINE' : 'OFFLINE';
  $('onlinePill').className = state.diag.online ? 'pill live' : 'pill warn';

  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  if (conn) {
    state.device.network = `${(conn.effectiveType || 'net').toUpperCase()} ${conn.downlink ? conn.downlink + ' Mbps' : ''}`.trim();
  } else {
    state.device.network = state.diag.online ? 'En línea' : 'Offline';
  }
  $('netInfo').textContent = state.device.network;

  const res = analyzeDiagnosticsAI(state.diag);
  $('diagScoreCircle').style.setProperty('--score', res.score);
  $('diagScoreText').textContent = `${res.score}%`;
  $('diagVerdict').textContent = res.verdict;
  $('diagTips').innerHTML = res.tips.length
    ? `<strong>✦ Consejos IA:</strong> ${res.tips.join(' ')}`
    : '<strong>✦ IA:</strong> Todos los subsistemas críticos están listos.';
}

if ('getBattery' in navigator) {
  navigator.getBattery().then(bat => {
    const updateBat = () => {
      state.device.battery = `${Math.round(bat.level * 100)}%${bat.charging ? ' ⚡' : ''}`;
      $('batteryInfo').textContent = state.device.battery;
    };
    updateBat();
    bat.addEventListener('levelchange', updateBat);
    bat.addEventListener('chargingchange', updateBat);
  }).catch(() => { $('batteryInfo').textContent = 'Restringida'; });
} else {
  $('batteryInfo').textContent = 'No expuesta';
}

window.addEventListener('online', renderDiagnostics);
window.addEventListener('offline', renderDiagnostics);

// ===== Grabador de Sesión y Exportación =====
$('btnRec').addEventListener('click', () => {
  state.recording.active = !state.recording.active;
  if (state.recording.active) {
    state.recording.samples = [];
    $('btnRec').textContent = '⏹ Detener grabación';
    $('recPill').className = 'pill danger';
    $('recPill').textContent = 'Grabando…';
    toast('Grabación de telemetría iniciada.');
  } else {
    $('btnRec').textContent = '⏺ Grabar sesión';
    $('recPill').className = 'pill live';
    toast(`Sesión detenida: ${state.recording.samples.length} muestras guardadas.`);
  }
  updateGlobalBanner();
});

$('btnGenReport').addEventListener('click', () => {
  const report = generateAcademicReport(state);
  $('reportBox').textContent = report;
  toast('✨ Reporte académico IA generado.');
});

$('btnCopyReport').addEventListener('click', async () => {
  const txt = $('reportBox').textContent;
  await navigator.clipboard?.writeText(txt).catch(() => {});
  toast('Reporte copiado al portapapeles.');
});

function downloadFile(filename, content, type) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

$('btnExportJson').addEventListener('click', () => {
  const payload = {
    generatedAt: new Date().toISOString(),
    geo: state.geo,
    motion: state.motion,
    orientation: state.orientation,
    device: state.device,
    samples: state.recording.samples
  };
  downloadFile(`lunaa-telemetria-${Date.now()}.json`, JSON.stringify(payload, null, 2), 'application/json');
  toast('Exportado en formato JSON.');
});

$('btnExportCsv').addEventListener('click', () => {
  const rows = state.recording.samples;
  if (!rows.length) {
    toast('Graba algunas muestras primero para exportar CSV.');
    return;
  }
  const header = 'timestamp,x,y,z,g_force,activity,lat,lon,alpha\n';
  const body = rows.map(r => `${r.ts},${r.x},${r.y},${r.z},${r.g},"${r.activity}",${r.lat ?? ''},${r.lon ?? ''},${r.alpha ?? ''}`).join('\n');
  downloadFile(`lunaa-sesion-${Date.now()}.csv`, header + body, 'text/csv');
  toast(`CSV exportado (${rows.length} filas).`);
});

// ===== Wake Lock, Tema y Modal IA =====
$('btnWakeLock').addEventListener('click', async () => {
  if (!('wakeLock' in navigator)) {
    toast('Screen Wake Lock no soportado en este navegador.');
    return;
  }
  if (state.wakeLock) {
    await state.wakeLock.release();
    state.wakeLock = null;
    $('btnWakeLock').textContent = '☀️ Pantalla';
    toast('Wake Lock desactivado.');
    return;
  }
  try {
    state.wakeLock = await navigator.wakeLock.request('screen');
    $('btnWakeLock').textContent = '☀️ Activa';
    toast('Pantalla bloqueada encendida para pruebas.');
  } catch {
    toast('No se pudo activar Wake Lock.');
  }
});

$('btnTheme').addEventListener('click', () => {
  const html = document.documentElement;
  const next = html.dataset.theme === 'dark' ? 'light' : 'dark';
  html.dataset.theme = next;
  localStorage.setItem('lunaa_theme', next);
});

const savedTheme = localStorage.getItem('lunaa_theme');
if (savedTheme) document.documentElement.dataset.theme = savedTheme;

// Modal Configuración IA
const aiModal = $('aiModal');
const aiProvider = $('aiProvider');
const aiApiKey = $('aiApiKey');
const apiKeyGroup = $('apiKeyGroup');

function toggleKeyField() {
  apiKeyGroup.style.display = aiProvider.value === 'local' ? 'none' : 'block';
}
aiProvider.addEventListener('change', toggleKeyField);

$('btnConfigAI').addEventListener('click', () => {
  aiProvider.value = state.aiConfig.provider || 'local';
  aiApiKey.value = state.aiConfig.apiKey || '';
  toggleKeyField();
  aiModal.classList.add('open');
});

$('btnCloseModal').addEventListener('click', () => aiModal.classList.remove('open'));
aiModal.addEventListener('click', e => {
  if (e.target === aiModal) aiModal.classList.remove('open');
});

$('btnSaveAI').addEventListener('click', () => {
  saveAIConfig({ provider: aiProvider.value, apiKey: aiApiKey.value.trim() });
  aiModal.classList.remove('open');
  toast('Configuración de motor IA guardada.');
});

// ===== Inicialización =====
window.addEventListener('resize', resizeCanvas);
resizeCanvas();
requestAnimationFrame(drawOscilloscope);
renderDiagnostics();
updateAIBadge();
updateGlobalBanner();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
