// LUNAA Edge AI & Copilot Engine
// Combina inferencia local en tiempo real (Edge AI en el navegador) + soporte opcional BYOK (Gemini / OpenAI)

export class MotionAI {
  constructor() {
    this.window = [];
    this.maxWindow = 32;
    this.steps = 0;
    this.lastStepTs = 0;
    this.peakG = 0;
    this.impacts = 0;
    this.lastImpactTs = 0;
    this.emaGravity = 9.81;
  }

  reset() {
    this.window = [];
    this.steps = 0;
    this.lastStepTs = 0;
    this.peakG = 0;
    this.impacts = 0;
    this.lastImpactTs = 0;
  }

  pushSample(x, y, z, hasGravity = true) {
    const now = Date.now();
    const mag = Math.hypot(x || 0, y || 0, z || 0);
    const gForce = hasGravity ? mag / 9.80665 : Math.hypot(x || 0, y || 0, (z || 0) + 9.80665) / 9.80665;

    if (hasGravity) {
      this.emaGravity = this.emaGravity * 0.92 + mag * 0.08;
    }
    const linearMag = hasGravity ? Math.abs(mag - this.emaGravity) : mag;

    if (gForce > this.peakG) this.peakG = gForce;

    this.window.push({ x, y, z, mag, linearMag, gForce, ts: now });
    if (this.window.length > this.maxWindow) this.window.shift();

    // Detector adaptativo de pasos (Edge AI)
    if (linearMag > 1.65 && linearMag < 9.5 && now - this.lastStepTs > 320) {
      this.steps += 1;
      this.lastStepTs = now;
    }

    // Detector de impacto / caída
    let impactAlert = false;
    if ((gForce > 2.35 || linearMag > 13.5) && now - this.lastImpactTs > 1500) {
      this.impacts += 1;
      this.lastImpactTs = now;
      impactAlert = true;
    }

    return { ...this.classify(), gForce, linearMag, peakG: this.peakG, steps: this.steps, impacts: this.impacts, impactAlert };
  }

  classify() {
    if (this.window.length < 4) {
      return {
        label: 'Calibrando IA…',
        emoji: '🧠',
        confidence: 45,
        summary: 'Recopilando muestras cinemáticas para inferencia de actividad.',
        alert: false
      };
    }

    const lin = this.window.map(s => s.linearMag);
    const mean = lin.reduce((a, b) => a + b, 0) / lin.length;
    const variance = lin.reduce((a, b) => a + (b - mean) ** 2, 0) / lin.length;
    const std = Math.sqrt(variance);
    const maxLin = Math.max(...lin);
    const maxG = Math.max(...this.window.map(s => s.gForce));

    if (maxG > 2.35 || maxLin > 12.5) {
      return {
        label: 'Impacto / Agitación intensa',
        emoji: '⚡',
        confidence: Math.min(99, Math.round(82 + maxG * 4)),
        summary: `Pico de fuerza detectado (${maxG.toFixed(2)} G). Posible sacudida fuerte o caída.`,
        alert: true
      };
    }

    if (mean < 0.22 && std < 0.18) {
      return {
        label: 'Reposo absoluto',
        emoji: '🧘',
        confidence: Math.min(98, Math.round(92 - mean * 20)),
        summary: 'El dispositivo está inmóvil sobre una superficie estable.',
        alert: false
      };
    }

    if (mean < 0.85 && std < 0.65) {
      return {
        label: 'En mano / Lectura',
        emoji: '📱',
        confidence: Math.min(95, Math.round(78 + (1 - Math.abs(mean - 0.45)) * 14)),
        summary: 'Micro-movimientos típicos de sostener el equipo o escribir.',
        alert: false
      };
    }

    if (mean >= 0.85 && mean < 2.2 && std < 1.25) {
      return {
        label: 'Vibración / Vehículo',
        emoji: '🚗',
        confidence: 83,
        summary: 'Patrón continuo de vibración moderada compatible con desplazamiento en vehículo.',
        alert: false
      };
    }

    if (mean >= 1.4 && mean < 4.5) {
      return {
        label: 'Caminando',
        emoji: '🚶',
        confidence: Math.min(96, Math.round(80 + std * 7)),
        summary: `Ritmo periódico detectado. Pasos estimados en sesión: ${this.steps}.`,
        alert: false
      };
    }

    return {
      label: 'Corriendo / Actividad alta',
      emoji: '🏃',
      confidence: Math.min(97, Math.round(84 + Math.min(12, mean))),
      summary: `Alta energía cinética (${maxG.toFixed(2)} G pico). Ritmo compatible con trote o carrera.`,
      alert: false
    };
  }
}

export function haversineMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function analyzeGeoAI(geo) {
  if (geo.lat == null || geo.lon == null) {
    return 'Activa la geolocalización o el rastreo en vivo para que la IA analice tu posición, precisión y velocidad.';
  }
  const hemiNS = geo.lat >= 0 ? 'Hemisferio Norte' : 'Hemisferio Sur';
  const hemiEW = geo.lon >= 0 ? 'Este' : 'Oeste';
  const approxTz = Math.round(geo.lon / 15);
  const tzStr = `UTC${approxTz >= 0 ? '+' : ''}${approxTz}`;

  let accQuality = 'Aproximada (red/Wi-Fi)';
  if (geo.accuracy <= 15) accQuality = 'Excelente (señal GPS alta)';
  else if (geo.accuracy <= 50) accQuality = 'Buena (GPS/híbrida)';
  else if (geo.accuracy <= 150) accQuality = 'Moderada (triangulación)';

  const kmh = geo.speed != null ? geo.speed * 3.6 : 0;
  let speedNote = 'Estacionario';
  if (kmh > 35) speedNote = `Vehículo rápido (${kmh.toFixed(1)} km/h)`;
  else if (kmh > 10) speedNote = `Bicicleta / Tránsito urbano (${kmh.toFixed(1)} km/h)`;
  else if (kmh > 2) speedNote = `Desplazamiento a pie (${kmh.toFixed(1)} km/h)`;

  const placeTxt = geo.place ? ` Zona estimada: ${geo.place}.` : '';
  const distTxt = geo.distance > 1 ? ` Distancia recorrida: ${geo.distance >= 1000 ? (geo.distance / 1000).toFixed(2) + ' km' : Math.round(geo.distance) + ' m'}.` : '';

  return `IA Geoespacial: ${hemiNS} (${hemiEW}, huso solar ~${tzStr}). Precisión ${accQuality} (±${Math.round(geo.accuracy)} m). Estado: ${speedNote}.${placeTxt}${distTxt}`;
}

export function analyzeDiagnosticsAI(diag) {
  let score = 0;
  const tips = [];

  if (diag.secure) score += 25;
  else tips.push('Publica en HTTPS o usa localhost para desbloquear sensores nativos.');

  if (diag.geo) score += 20;
  else tips.push('Tu navegador no expone Geolocation API.');

  if (diag.motion) score += 20;
  else tips.push('DeviceMotionEvent no disponible; usa un móvil o el Simulador IA.');

  if (diag.orientation) score += 15;
  else tips.push('Giroscopio/Brújula (DeviceOrientation) no expuesto por este navegador.');

  if (diag.sw) score += 10;
  if (diag.online) score += 10;
  else tips.push('Estás sin conexión: la PWA y la IA local siguen operando en modo offline.');

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  if (isIOS) {
    tips.push('iOS detectado: toca "Iniciar sensores" manualmente para aprobar el diálogo nativo de Safari.');
  }

  let verdict = 'Óptimo para pruebas completas de telemetría IA.';
  if (score < 50) verdict = 'Capacidades limitadas en este entorno; se recomienda probar en móvil HTTPS.';
  else if (score < 85) verdict = 'Entorno funcional; algunos sensores avanzados pueden requerir móvil.';

  return { score, verdict, tips };
}

export function generateAcademicReport(state) {
  const now = new Date();
  const ua = navigator.userAgent;
  const geo = state.geo;
  const mot = state.motion;
  const ori = state.orientation;
  const diag = state.diag;
  const aiDiag = analyzeDiagnosticsAI(diag);

  const w = state.weather;
  return [
    '# REPORTE DE LABORATORIO PWA · LUNAA',
    `Fecha y hora: ${now.toLocaleString('es-MX')}`,
    `Plataforma / Navegador: ${ua}`,
    `Contexto seguro (HTTPS/localhost): ${diag.secure ? 'Sí' : 'No'} | Índice de preparación: ${aiDiag.score}/100`,
    '',
    '## 1. Meteorología',
    w ? `- Lugar: ${w.place} (${w.condition})` : '- Sin datos meteorológicos cargados.',
    w ? `- Temperatura: ${w.temp}°C (sensación ${w.feelsLike}°C) | Humedad: ${w.humidity}% | Viento: ${w.windSpeed} km/h | Presión: ${w.pressure} hPa` : '',
    '',
    '## 2. Geolocalización',
    `- Estado: ${geo.status}`,
    `- Latitud: ${geo.lat != null ? geo.lat.toFixed(6) : 'No registrada'}`,
    `- Longitud: ${geo.lon != null ? geo.lon.toFixed(6) : 'No registrada'}`,
    `- Precisión: ${geo.accuracy != null ? Math.round(geo.accuracy) + ' m' : '—'}`,
    `- Ubicación aproximada: ${geo.place || 'No resuelta'}`,
    `- Distancia recorrida: ${Math.round(geo.distance || 0)} m`,
    '',
    '## 2. Acelerómetro e Inferencia IA de Actividad',
    `- Origen de datos: ${mot.source}`,
    `- Última lectura: X=${fmt(mot.x)} | Y=${fmt(mot.y)} | Z=${fmt(mot.z)} m/s²`,
    `- Fuerza G actual / Pico: ${fmt(mot.gForce)} G / ${fmt(mot.peakG)} G`,
    `- Actividad clasificada por IA: ${mot.activity.label} (${mot.activity.confidence}% confianza)`,
    `- Pasos estimados: ${mot.steps} | Impactos detectados: ${mot.impacts}`,
    '',
    '## 3. Giroscopio y Orientación',
    `- Brújula (Alpha): ${ori.alpha != null ? ori.alpha.toFixed(1) + '°' : '—'}`,
    `- Inclinación frontal (Beta): ${ori.beta != null ? ori.beta.toFixed(1) + '°' : '—'}`,
    `- Inclinación lateral (Gamma): ${ori.gamma != null ? ori.gamma.toFixed(1) + '°' : '—'}`,
    '',
    '## 4. Telemetría del Dispositivo y Sesión',
    `- Batería: ${state.device.battery}`,
    `- Red: ${state.device.network}`,
    `- Muestras grabadas en sesión: ${state.recording.samples.length}`,
    '',
    '## 5. Conclusión generada por LUNAA IA',
    `- ${aiDiag.verdict}`,
    `- ${analyzeGeoAI(geo)}`,
    `- ${mot.activity.summary}`
  ].join('\n');
}

function fmt(n) {
  return typeof n === 'number' && !Number.isNaN(n) ? n.toFixed(2) : '—';
}

// LUNAA AI Copilot: Local Edge NLP + Optional Gemini / OpenAI BYOK
export async function askLunaAI(question, state, config) {
  const provider = config?.provider || 'local';
  const apiKey = (config?.apiKey || '').trim();

  if (provider === 'gemini' && apiKey) {
    try {
      const reply = await callGeminiAPI(question, state, apiKey);
      return { text: reply, engine: 'Gemini API' };
    } catch (err) {
      return {
        text: `No se pudo contactar a Gemini API (${err.message}). Respondo con el motor local LUNAA:\n\n${localAIResponse(question, state)}`,
        engine: 'Edge AI Local (Fallback)'
      };
    }
  }

  if (provider === 'openai' && apiKey) {
    try {
      const reply = await callOpenAIAPI(question, state, apiKey);
      return { text: reply, engine: 'OpenAI API' };
    } catch (err) {
      return {
        text: `No se pudo contactar a OpenAI API (${err.message}). Respondo con el motor local LUNAA:\n\n${localAIResponse(question, state)}`,
        engine: 'Edge AI Local (Fallback)'
      };
    }
  }

  // Pequeña latencia natural para feedback visual
  await new Promise(r => setTimeout(r, 240));
  return { text: localAIResponse(question, state), engine: 'LUNAA Edge AI' };
}

function buildTelemetryPrompt(question, state) {
  return `Eres LUNAA AI, un copiloto experto en sensores móviles, física cinemática, geolocalización y diagnóstico PWA. Responde en español, de forma clara, técnica pero amigable y concisa.

Telemetría en vivo del usuario:
- Ubicación: lat=${state.geo.lat}, lon=${state.geo.lon}, precisión=${state.geo.accuracy}m, lugar=${state.geo.place || 'desconocido'}, distancia=${Math.round(state.geo.distance || 0)}m
- Acelerómetro: X=${fmt(state.motion.x)}, Y=${fmt(state.motion.y)}, Z=${fmt(state.motion.z)} m/s², G=${fmt(state.motion.gForce)}, Pico=${fmt(state.motion.peakG)}G, Actividad IA=${state.motion.activity.label} (${state.motion.activity.confidence}%), Pasos=${state.motion.steps}, Origen=${state.motion.source}
- Giroscopio: Alpha=${fmt(state.orientation.alpha)}°, Beta=${fmt(state.orientation.beta)}°, Gamma=${fmt(state.orientation.gamma)}°
- Diagnóstico: HTTPS=${state.diag.secure}, Geo=${state.diag.geo}, Motion=${state.diag.motion}, Batería=${state.device.battery}, Red=${state.device.network}
- Muestras grabadas: ${state.recording.samples.length}

Pregunta del usuario: ${question}`;
}

async function callGeminiAPI(question, state, apiKey) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: buildTelemetryPrompt(question, state) }] }]
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('Respuesta vacía');
  return text.trim();
}

async function callOpenAIAPI(question, state, apiKey) {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: 'Eres LUNAA AI, copiloto experto en sensores PWA, geolocalización y física. Responde en español de forma concisa y útil.' },
        { role: 'user', content: buildTelemetryPrompt(question, state) }
      ]
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  if (!text) throw new Error('Respuesta vacía');
  return text.trim();
}

function localAIResponse(question, state) {
  const q = question.toLowerCase();

  if (/clima|tiempo|meteo|lluvia|temp|viento|humedad|calor|frio|frío/.test(q)) {
    const w = state.weather;
    if (!w) return 'Aún no hay datos meteorológicos cargados. Abre la sección Clima y busca una ciudad o usa tu GPS.';
    return `Datos meteorológicos en ${w.place}:\n• Condición: ${w.condition}\n• Temperatura: ${w.temp}°C (sensación ${w.feelsLike}°C)\n• Humedad: ${w.humidity}% | Presión: ${w.pressure} hPa\n• Viento: ${w.windSpeed} km/h | Precipitación: ${w.precipitation} mm`;
  }

  if (/reporte|informe|evidencia|practica|práctica|resumen/.test(q)) {
    return 'Aquí tienes un resumen ejecutivo generado por IA:\n\n' + generateAcademicReport(state);
  }

  if (/ubicaci|gps|lat|lon|donde|dónde|mapa|coordenada/.test(q)) {
    if (state.geo.lat == null) {
      return 'Aún no tengo coordenadas GPS. Presiona "Obtener ubicación" o "Rastreo en vivo" en la tarjeta de Geolocalización y te daré el análisis geoespacial completo.';
    }
    return `${analyzeGeoAI(state.geo)}\nCoordenadas exactas: ${state.geo.lat.toFixed(6)}, ${state.geo.lon.toFixed(6)}.`;
  }

  if (/movim|acel|paso|caida|caída|fuerza|actividad|corriendo|caminando|sensor/.test(q)) {
    const m = state.motion;
    return `Análisis Cinemático IA (${m.source}):\n• Actividad detectada: ${m.activity.emoji} ${m.activity.label} (${m.activity.confidence}% de confianza)\n• Vector actual: X=${fmt(m.x)}, Y=${fmt(m.y)}, Z=${fmt(m.z)} m/s²\n• Fuerza G actual: ${fmt(m.gForce)} G | Pico máximo: ${fmt(m.peakG)} G\n• Pasos estimados: ${m.steps} | Alertas de impacto: ${m.impacts}\n• Conclusión: ${m.activity.summary}`;
  }

  if (/giro|brujula|brújula|orienta|norte|grados|inclin/.test(q)) {
    const o = state.orientation;
    if (o.alpha == null && o.beta == null) {
      return 'Todavía no hay lecturas del giroscopio/brújula. Activa "Iniciar sensores" o prueba un escenario en el Simulador IA.';
    }
    return `Telemetría de Orientación:\n• Rumbo magnético (Alpha): ${fmt(o.alpha)}° (${degToCardinal(o.alpha)})\n• Cabeceo / Pitch (Beta): ${fmt(o.beta)}°\n• Alabeo / Roll (Gamma): ${fmt(o.gamma)}°`;
  }

  if (/diagnost|error|permiso|https|ios|iphone|funciona|bateria|batería|red/.test(q)) {
    const d = analyzeDiagnosticsAI(state.diag);
    const tips = d.tips.length ? '\nRecomendaciones:\n• ' + d.tips.join('\n• ') : '\n¡Todo está listo sin advertencias!';
    return `Diagnóstico Inteligente IA: ${d.score}/100.\n${d.verdict}\nBatería: ${state.device.battery} | Red: ${state.device.network}.${tips}`;
  }

  if (/gravedad|9\.8|fisica|física|m\/s/.test(q)) {
    return 'En reposo sobre la Tierra, el acelerómetro con gravedad mide ~9.81 m/s² (1.00 G) a lo largo del eje alineado con el suelo. LUNAA AI aplica un filtro pasa-altas exponencial para separar la gravedad del movimiento lineal real y así clasificar tu actividad y contar pasos.';
  }

  // Respuesta panorámica por defecto
  const d = analyzeDiagnosticsAI(state.diag);
  return `Estado general leído por LUNAA IA:\n• Sistema: ${d.score}/100 (${state.diag.secure ? 'Contexto seguro' : 'Requiere HTTPS'})\n• Actividad IA: ${state.motion.activity.emoji} ${state.motion.activity.label} (${state.motion.activity.confidence}%)\n• GPS: ${state.geo.lat != null ? `${state.geo.lat.toFixed(4)}, ${state.geo.lon.toFixed(4)}` : 'Pendiente'}\n• Batería / Red: ${state.device.battery} · ${state.device.network}\n\nPuedes preguntarme por tu ubicación, movimiento, brújula, diagnóstico o pedirme "genera mi reporte".`;
}

export function degToCardinal(deg) {
  if (deg == null || Number.isNaN(deg)) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
  return dirs[Math.round(((deg % 360) / 45)) % 8];
}
