# LUNAA 3.0 · Sensores, Clima & Consola Arcade (24 Juegos + Online 2–4P)

PWA de diseño **monocromático editorial** con 4 temas (`Oscuro`, `Claro`, `Papel / E-Ink` y `Alto Contraste`), navegación dinámica, **catálogo de 24 juegos** (incluyendo motores pseudo-3D y multijugador online P2P de 2 a 4 jugadores), meteorología en vivo y telemetría de sensores con IA local.

## Juegos Destacados 3D con Three.js WebGL & Multijugador Online (`games-three.js` + `multiplayer.js`)
1. **Luna Kart 3D WebGL (Online 2–4P)**: Motor 3D real en Three.js con iluminación direccional, sombras en tiempo real, circuito spline con colinas, modelos 3D de karts con ruedas giratorias, cajas de ítems `?` (`TURBO`, `ESCUDO`, `CAPARAZÓN`), cámara chase dinámica con FOV turbo y rivales humanos online.
2. **Cyber Arena 3D WebGL (Online 2–4P)**: Arena arquitectónica 3D con sombras, mechs 3D articulados, proyectiles luminosos y combate de 2 a 4 jugadores en línea.
3. **Tunnel Rush 3D WebGL**: Túnel arquitectónico 3D con niebla atmosférica, anillos giratorios y control por teclado o giroscopio.
4. **Tower Siege**: Tower Defense táctico con 3 torres (`Cañón`, `Láser`, `Hielo`), oleadas y jefes.

## Multijugador Online sin servidor propio (`multiplayer.js`)
- Usa **WebRTC P2P (PeerJS)** para jugar por internet entre 2, 3 o 4 personas (con **Sala Pública** automática o **Salas Privadas** por código y enlace `?sala=XXXX`), más sincronización entre pestañas locales vía `BroadcastChannel`.
- El **Anfitrión (Host)** elige el juego de la sala desde el selector o el catálogo y al pulsar **Iniciar Partida (Todos)** (o **Iniciar**) se lanza una cuenta regresiva sincronizada `3 · 2 · 1 · ¡YA!` para todos los jugadores.

## Otros 20 Clásicos incluidos (`games-action.js`, `games-arcade.js`, `games-puzzle.js`)
Luna Bros · Snake Neo · Space Invaders · Asteroids Vector · Breakout DX · Flappy Luna · Dino Horizon · Pong AI · Tetris Mono · Pac-Maze · Frog Crossing · Lunar Lander · Missile Defense · Dodge Storm · 2048 Mono · Buscaminas · Conecta 4 IA · Memoria Matrix · Othello IA · Reflejo Cronos.
