# LUNAA 3.0 · Sensores, Clima & Consola Arcade (24 Juegos + Online 2–4P)

PWA de diseño **monocromático editorial** con 4 temas (`Oscuro`, `Claro`, `Papel / E-Ink` y `Alto Contraste`), navegación dinámica, **catálogo de 24 juegos** (incluyendo motores pseudo-3D y multijugador online P2P de 2 a 4 jugadores), meteorología en vivo y telemetría de sensores con IA local.

## Juegos Destacados 3D & Multijugador Online (`games-3d.js` + `multiplayer.js`)
1. **Luna Kart 3D (Online 2–4P)**: Carreras pseudo-3D estilo Mario Kart con curvas, colinas, derrape con mini-turbo, paneles boost, cajas de ítems `?` (`TURBO`, `ESCUDO`, `CAPARAZÓN`), velocímetro, minimapa y rivales humanos en línea o bots.
2. **Cyber Arena 4P (Online 2–4P)**: Combate táctico de mechs para 2 a 4 jugadores en línea (o bots) con disparos que rebotan en muros y marcador en vivo.
3. **Tunnel Rush 3D**: Túnel 3D en perspectiva a alta velocidad con anillos giratorios y control por teclado o giroscopio.
4. **Tower Siege**: Tower Defense táctico con 3 torres (`Cañón`, `Láser`, `Hielo`), oleadas y jefes.

## Multijugador Online sin servidor propio (`multiplayer.js`)
- Usa **WebRTC P2P (PeerJS)** para jugar por internet entre 2, 3 o 4 personas que entren a la página (con **Sala Pública** automática o **Salas Privadas** por código y enlace `?sala=XXXX`), más sincronización instantánea entre pestañas locales vía `BroadcastChannel`.

## Otros 20 Clásicos incluidos (`games-action.js`, `games-arcade.js`, `games-puzzle.js`)
Luna Bros · Snake Neo · Space Invaders · Asteroids Vector · Breakout DX · Flappy Luna · Dino Horizon · Pong AI · Tetris Mono · Pac-Maze · Frog Crossing · Lunar Lander · Missile Defense · Dodge Storm · 2048 Mono · Buscaminas · Conecta 4 IA · Memoria Matrix · Othello IA · Reflejo Cronos.
