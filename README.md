# LUNAA 3.0 · Sensores, Clima & Consola Arcade (20 Juegos)

PWA de diseño **monocromático editorial** con 4 temas (`Oscuro`, `Claro`, `Papel / E-Ink` y `Alto Contraste`), navegación dinámica por secciones, **catálogo de 20 juegos retro en Canvas** con audio Web Audio sintetizado, meteorología en tiempo real y telemetría de sensores con IA local.

## Catálogo de 20 Juegos (`games.js`)
1. **Luna Bros** (Plataformas estilo Mario Bros)
2. **Snake Neo** (Fruta bonus, obstáculos y giroscopio)
3. **Space Invaders** (Oleadas, escudos destructibles y UFO)
4. **Asteroids Vector** (Física vectorial 360° y asteroides divisibles)
5. **Breakout DX** (Bloques blindados y power-ups)
6. **Flappy Luna** (Vuelo preciso con medallas)
7. **Dino Horizon** (Runner infinito con agachado y aves)
8. **Pong AI** (Partido contra IA adaptativa)
9. **Tetris Mono** (7 piezas, ghost piece y caída rápida)
10. **Pac-Maze** (Laberinto con 3 fantasmas y power-pellets)
11. **Frog Crossing** (Tráfico y troncos en río)
12. **Lunar Lander** (Alunizaje con gravedad, inercia y combustible)
13. **Missile Defense** (Interceptores antiaéreos por click/tap)
14. **Dodge Storm** (Bullet-hell con dash invulnerable)
15. **2048 Mono** (Puzzle deslizante 4×4)
16. **Buscaminas** (Tablero 12×9 con modo bandera)
17. **Conecta 4 IA** (Tablero 7×6 contra IA táctica)
18. **Memoria Matrix** (Secuencia visual y tonal 4×4)
19. **Othello IA** (Reversi 8×8 contra IA posicional)
20. **Reflejo Cronos** (Entrenador de puntería y reacción en ms)

## Otros módulos
- **Meteorología (`weather.js`)**: datos en vivo vía Open-Meteo, búsqueda de ciudad o GPS, gráfica horaria 12 h y pronóstico de 5 días.
- **Sensores & Osciloscopio (`app.js`)**: geolocalización + mapa, acelerómetro con osciloscopio 60fps, giroscopio/brújula y simulador.
- **IA Local & Evidencias (`ai-engine.js`)**: clasificador de actividad, asistente consultable (con opción BYOK Gemini/OpenAI), grabador y exportación JSON/CSV/Reporte.
