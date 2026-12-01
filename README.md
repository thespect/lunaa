# LUNAA 3.0 · Sensores, Clima & Consola Arcade (27 Juegos · 6 en Three.js 3D WebGL · Online 2–4P)

PWA de diseño **monocromático editorial** con 4 temas (`Oscuro`, `Claro`, `Papel / E-Ink` y `Alto Contraste`), navegación dinámica, **catálogo de 27 juegos** (incluyendo 6 juegos 3D en Three.js WebGL con modelos esculpidos PBR, minimapa, ítems visibles y configuración de partida), multijugador online P2P de 2 a 4 jugadores, meteorología en vivo y telemetría de sensores con IA local.

## 6 Juegos 3D WebGL en Three.js (`games-three.js` + `games-three-models.js`)
1. **Luna Kart 3D (Online 2–4P)**: Kart F1 esculpido con `ExtrudeGeometry` biselada, rines cromados, halo, visor, escapes y turbo; circuito con colinas, 8 cajas `?` 3D rotatorias con textura visible, ítems en HUD (`TURBO`, `ESCUDO`, `CAPARAZÓN`, `RAYO`), minimapa real del circuito, velocímetro y configuración de jugadores/vueltas/tiempo.
2. **Cyber Arena 3D (Online 2–4P)**: Mechs 3D articulados en arena con sombras, radar minimapa y combate de 2 a 4 jugadores.
3. **Sky Wing 3D**: Jet 3D con fuselaje `LatheGeometry` y alas delta atravesando aros flotantes y disparando láseres.
4. **Moto Neon 3D (Online 2–4P)**: Moto de luz 3D estilo Tron dejando estelas sólidas en una arena futurista.
5. **Tunnel Rush 3D**: Jet 3D en túnel octagonal con niebla atmosférica y anillos giratorios.
6. **Marble Orbit 3D**: Esfera metálica PBR con física, salto y gemas sobre plataformas suspendidas.

## Configuración de Partida y Salas Online 2–4P (`multiplayer.js`)
- Configura **Jugadores (2–4)**, **Vueltas (1–7)** y **Tiempo límite (Sin límite / 60s–180s)** sincronizados automáticamente desde el Anfitrión hacia todos los jugadores de la sala, con inicio simultáneo `3 · 2 · 1 · ¡YA!`.
