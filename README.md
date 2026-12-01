# LUNAA 3.0 · Sensores, Clima & Arcade

PWA de diseño **monocromático editorial** con 4 temas (`Oscuro`, `Claro`, `Papel / E-Ink` y `Alto Contraste`), navegación dinámica por secciones, juegos retro en Canvas, meteorología en tiempo real y telemetría de sensores con IA local.

## Módulos incluidos
- **Arcade Monocromático (`games.js`)**:
  - **Luna Bros**: juego de plataformas estilo Mario Bros con bloques `?`, monedas, tuberías, enemigos patrullando, niveles progresivos, controles por teclado/táctil y salto opcional agitando el dispositivo.
  - **Snake**: clásico monocromático con récord guardado y control opcional inclinando el teléfono (giroscopio).
- **Meteorología en Tiempo Real (`weather.js`)**: temperatura, sensación térmica, humedad, viento, presión, precipitación, gráfica horaria de 12 h en Canvas y pronóstico de 5 días vía Open-Meteo (búsqueda por ciudad o GPS automático).
- **Sensores & Osciloscopio (`app.js`)**: geolocalización + rastreo continuo + mapa en escala de grises, acelerómetro con osciloscopio 60fps, giroscopio/brújula con horizonte artificial y simulador de escenarios.
- **IA Local & Evidencias (`ai-engine.js`)**: clasificador de actividad, asistente consultable con contexto de clima y sensores (con opción BYOK para Gemini u OpenAI), grabador de sesión y exportación a JSON/CSV/Reporte.
