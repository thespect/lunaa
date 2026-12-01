// LUNAA Meteorología — Datos en tiempo real vía Open-Meteo (sin API Key)

export function decodeWMO(code, isDay = 1) {
  if (code === 0) return { label: isDay ? 'Despejado' : 'Noche despejada', icon: isDay ? 'sun' : 'moon' };
  if ([1, 2].includes(code)) return { label: 'Parcialmente nublado', icon: 'partly' };
  if (code === 3) return { label: 'Nublado', icon: 'cloud' };
  if ([45, 48].includes(code)) return { label: 'Niebla / bruma', icon: 'fog' };
  if ([51, 53, 55, 56, 57].includes(code)) return { label: 'Llovizna', icon: 'rain' };
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return { label: 'Lluvia', icon: 'rain' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { label: 'Nieve', icon: 'snow' };
  if ([95, 96, 99].includes(code)) return { label: 'Tormenta eléctrica', icon: 'storm' };
  return { label: 'Variable', icon: 'cloud' };
}

export function weatherSVG(icon) {
  const shapes = {
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5Z"/>',
    partly: '<path d="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M17 17H7a4 4 0 0 1-.5-7.97A5 5 0 0 1 16 9a3.5 3.5 0 0 1 1 8Z"/>',
    cloud: '<path d="M17.5 19H7a4.5 4.5 0 0 1-.4-8.98A5.5 5.5 0 0 1 17.3 9.2 4 4 0 0 1 17.5 19Z"/>',
    fog: '<path d="M4 10h16M3 14h18M5 18h14M6 6h12"/>',
    rain: '<path d="M17.5 15H7a4 4 0 0 1-.4-7.98A5 5 0 0 1 16.5 7.5 3.5 3.5 0 0 1 17.5 15Z"/><path d="M8 18l-1 3M12 18l-1 3M16 18l-1 3"/>',
    snow: '<path d="M17.5 15H7a4 4 0 0 1-.4-7.98A5 5 0 0 1 16.5 7.5 3.5 3.5 0 0 1 17.5 15Z"/><circle cx="8" cy="19" r="1"/><circle cx="12" cy="20" r="1"/><circle cx="16" cy="19" r="1"/>',
    storm: '<path d="M17.5 14H7a4 4 0 0 1-.4-7.98A5 5 0 0 1 16.5 6.5 3.5 3.5 0 0 1 17.5 14Z"/><path d="M13 14l-2 4h3l-2 4"/>'
  };
  return `<svg class="weather-svg" viewBox="0 0 24 24" aria-hidden="true">${shapes[icon] || shapes.cloud}</svg>`;
}

export async function searchCity(query) {
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=1&language=es&format=json`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Error consultando ciudad');
  const data = await res.json();
  const r = data?.results?.[0];
  if (!r) throw new Error('Ciudad no encontrada');
  return {
    lat: r.latitude,
    lon: r.longitude,
    name: [r.name, r.admin1, r.country].filter(Boolean).join(', ')
  };
}

export async function fetchWeather(lat, lon, placeLabel = '') {
  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m',
    hourly: 'temperature_2m,precipitation_probability',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    timezone: 'auto',
    forecast_days: '5'
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params.toString()}`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();

  const cur = data.current || {};
  const decoded = decodeWMO(cur.weather_code, cur.is_day);

  // Próximas 12 horas a partir de la hora actual
  const nowIso = (cur.time || '').slice(0, 13);
  const times = data.hourly?.time || [];
  let startIdx = times.findIndex(t => t.slice(0, 13) >= nowIso);
  if (startIdx < 0) startIdx = 0;

  const hourly = [];
  for (let i = startIdx; i < Math.min(times.length, startIdx + 12); i++) {
    hourly.push({
      hour: times[i].slice(11, 16),
      temp: data.hourly.temperature_2m[i],
      rainProb: data.hourly.precipitation_probability?.[i] ?? 0
    });
  }

  const daily = (data.daily?.time || []).map((dateStr, idx) => {
    const dt = new Date(dateStr + 'T12:00:00');
    const dayName = dt.toLocaleDateString('es-MX', { weekday: 'short' }).replace('.', '');
    const code = data.daily.weather_code[idx];
    return {
      day: idx === 0 ? 'Hoy' : dayName,
      max: Math.round(data.daily.temperature_2m_max[idx]),
      min: Math.round(data.daily.temperature_2m_min[idx]),
      desc: decodeWMO(code, 1).label
    };
  });

  return {
    place: placeLabel || `${lat.toFixed(2)}, ${lon.toFixed(2)}`,
    timezone: data.timezone || '',
    temp: cur.temperature_2m,
    feelsLike: cur.apparent_temperature,
    humidity: cur.relative_humidity_2m,
    windSpeed: cur.wind_speed_10m,
    windDir: cur.wind_direction_10m,
    pressure: cur.surface_pressure,
    precipitation: cur.precipitation,
    isDay: cur.is_day,
    condition: decoded.label,
    icon: decoded.icon,
    hourly,
    daily,
    updatedAt: new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })
  };
}

export function drawHourlyChart(canvas, hourly) {
  if (!canvas || !hourly?.length) return;
  const ctx = canvas.getContext('2d');
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(260, rect.width || 300);
  const h = 125;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const s = getComputedStyle(document.documentElement);
  const bg = s.getPropertyValue('--canvas-bg').trim() || '#080808';
  const ink = s.getPropertyValue('--ink').trim() || '#ffffff';
  const muted = s.getPropertyValue('--text-muted').trim() || '#888888';
  const grid = s.getPropertyValue('--canvas-grid').trim() || 'rgba(255,255,255,0.08)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const temps = hourly.map(p => p.temp);
  const minT = Math.min(...temps) - 1;
  const maxT = Math.max(...temps) + 1;
  const range = Math.max(2, maxT - minT);

  const padX = 24;
  const padTop = 22;
  const padBottom = 24;
  const chartH = h - padTop - padBottom;
  const stepX = (w - padX * 2) / Math.max(1, hourly.length - 1);

  // Líneas horizontales
  ctx.strokeStyle = grid;
  ctx.lineWidth = 1;
  for (let i = 0; i <= 2; i++) {
    const y = padTop + (chartH / 2) * i;
    ctx.beginPath();
    ctx.moveTo(padX, y);
    ctx.lineTo(w - padX, y);
    ctx.stroke();
  }

  // Curva de temperatura
  ctx.strokeStyle = ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  const pts = hourly.map((p, i) => {
    const x = padX + i * stepX;
    const y = padTop + chartH - ((p.temp - minT) / range) * chartH;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
    return { x, y, ...p };
  });
  ctx.stroke();

  // Puntos y etiquetas
  ctx.font = '10px IBM Plex Mono, monospace';
  ctx.textAlign = 'center';
  pts.forEach((pt, i) => {
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2);
    ctx.fill();

    if (i % 2 === 0 || i === pts.length - 1) {
      ctx.fillStyle = ink;
      ctx.fillText(`${Math.round(pt.temp)}°`, pt.x, pt.y - 7);
      ctx.fillStyle = muted;
      ctx.fillText(pt.hour, pt.x, h - 7);
    }
  });
  ctx.textAlign = 'left';
}
