// LUNAA Arcade — Catálogo de 27 Juegos (6 Juegos Three.js WebGL 3D + Online 2-4P + 21 Clásicos)
import { sfx, loadHi } from './games-sfx.js';
import {
  ThreeKartGame, ThreeArenaGame, ThreeTunnelGame,
  ThreeSkyWingGame, ThreeMotoCycleGame, ThreeMarbleGame
} from './games-three.js';
import { TowerSiegeGame } from './games-3d.js';
import {
  LunaBrosGame, SnakeNeoGame, SpaceInvadersGame, AsteroidsGame,
  BreakoutGame, FlappyLunaGame, DinoHorizonGame
} from './games-action.js';
import {
  PongAIGame, TetrisMonoGame, PacMazeGame, FrogCrossingGame,
  LunarLanderGame, MissileDefenseGame, DodgeStormGame
} from './games-arcade.js';
import {
  Game2048, MinesweeperGame, Connect4Game, MemoryMatrixGame,
  OthelloGame, ReflexCronosGame
} from './games-puzzle.js';

export const GAME_CATALOG = [
  { num: '01', id: 'kart', title: 'Luna Kart 3D', genre: 'Carreras', online: true, is3D: true, desc: 'Kart F1 esculpido en Three.js WebGL, circuito con colinas, minimapa real, cajas ? visibles y 2-4P.', help: '← → girar y derrapar · ↓ frenar · Espacio / ACCIÓN lanza Turbo, Escudo, Caparazón o Rayo.', ctor: ThreeKartGame },
  { num: '02', id: 'arena', title: 'Cyber Arena 3D', genre: 'Online 2-4P', online: true, is3D: true, desc: 'Mechs 3D articulados en arena arquitectónica con radar minimapa, sombras y combate 2-4P Online.', help: 'WASD / Flechas mover · Espacio / Click disparar · Configura jugadores y tiempo arriba.', ctor: ThreeArenaGame },
  { num: '03', id: 'skywing', title: 'Sky Wing 3D', genre: '3D WebGL', online: false, is3D: true, desc: 'Pilota un Jet 3D esculpido con alas delta atravesando aros flotantes y disparando láseres.', help: 'Flechas / WASD volar · Espacio / ACCIÓN disparar láseres.', ctor: ThreeSkyWingGame },
  { num: '04', id: 'moto', title: 'Moto Neon 3D', genre: 'Carreras', online: true, is3D: true, desc: 'Moto de luz 3D estilo Tron dejando estelas sólidas en una arena futurista monocromática.', help: '← → girar 90° en la arena · Evita las paredes y tu propia estela.', ctor: ThreeMotoCycleGame },
  { num: '05', id: 'tunnel', title: 'Tunnel Rush 3D', genre: 'Carreras', online: false, is3D: true, desc: 'Jet 3D dentro de un túnel octagonal con niebla atmosférica, anillos giratorios y giroscopio.', help: '← → (o inclina tu móvil) para rotar el túnel y esquivar las barras 3D.', ctor: ThreeTunnelGame },
  { num: '06', id: 'marble', title: 'Marble Orbit 3D', genre: '3D WebGL', online: false, is3D: true, desc: 'Esfera metálica PBR rodando sobre plataformas suspendidas con gravedad, gemas y salto.', help: 'Flechas / WASD (o giroscopio) rodar · Espacio saltar · Recoge las 6 gemas.', ctor: ThreeMarbleGame },
  { num: '07', id: 'tower', title: 'Tower Siege', genre: 'Estrategia', online: false, is3D: false, desc: 'Tower Defense táctico con 3 tipos de torres (Cañón, Láser, Hielo), oleadas y jefes.', help: 'Click en el mapa para construir · Teclas 1 / 2 / 3 (o ACCIÓN) cambian de torre.', ctor: TowerSiegeGame },
  { num: '08', id: 'mario', title: 'Luna Bros', genre: 'Acción', online: false, is3D: false, desc: 'Plataformas estilo Mario Bros con bloques ?, monedas, tuberías y enemigos.', help: 'Flechas/WASD para correr · Espacio/↑ para saltar. Aplasta enemigos y llega a la bandera.', ctor: LunaBrosGame },
  { num: '09', id: 'snake', title: 'Snake Neo', genre: 'Arcade', online: false, is3D: false, desc: 'Serpiente con fruta bonus, obstáculos progresivos y control por giroscopio.', help: 'Flechas/WASD o D-Pad para girar. Opcional: activa control por sensores.', ctor: SnakeNeoGame },
  { num: '10', id: 'invaders', title: 'Space Invaders', genre: 'Acción', online: false, is3D: false, desc: 'Oleadas alienígenas, escudos destructibles y nave UFO.', help: '← → mover nave · Espacio / ACCIÓN para disparar.', ctor: SpaceInvadersGame },
  { num: '11', id: 'asteroids', title: 'Asteroids Vector', genre: 'Acción', online: false, is3D: false, desc: 'Nave vectorial 360° con inercia y asteroides divisibles.', help: '← → girar · ↑ impulsar · Espacio disparar.', ctor: AsteroidsGame },
  { num: '12', id: 'breakout', title: 'Breakout DX', genre: 'Arcade', online: false, is3D: false, desc: 'Rompe-bloques blindados con power-ups de ancho y multi-bola.', help: '← → o mueve el cursor/dedo sobre el Canvas.', ctor: BreakoutGame },
  { num: '13', id: 'flappy', title: 'Flappy Luna', genre: 'Reflejos', online: false, is3D: false, desc: 'Vuelo preciso entre tuberías con medallas progresivas.', help: 'Espacio / ↑ / Click o tap en el Canvas para impulsarte.', ctor: FlappyLunaGame },
  { num: '14', id: 'dino', title: 'Dino Horizon', genre: 'Reflejos', online: false, is3D: false, desc: 'Runner infinito con cactus, pterodáctilos y agachado.', help: 'Espacio / ↑ saltar · ↓ agacharse para esquivar aves.', ctor: DinoHorizonGame },
  { num: '15', id: 'pong', title: 'Pong AI', genre: 'Arcade', online: false, is3D: false, desc: 'Tenis de mesa clásico contra una IA adaptativa a 7 puntos.', help: '↑ ↓ o desliza el cursor/dedo verticalmente en el Canvas.', ctor: PongAIGame },
  { num: '16', id: 'tetris', title: 'Tetris Mono', genre: 'Puzzle', online: false, is3D: false, desc: '7 tetrominós con pieza fantasma, vista previa y caída rápida.', help: '← → mover · ↑ rotar · ↓ bajar · Espacio soltar al instante.', ctor: TetrisMonoGame },
  { num: '17', id: 'pacman', title: 'Pac-Maze', genre: 'Arcade', online: false, is3D: false, desc: 'Laberinto con 3 fantasmas inteligentes y esferas de poder.', help: 'Flechas / WASD o D-Pad para recorrer el laberinto.', ctor: PacMazeGame },
  { num: '18', id: 'frogger', title: 'Frog Crossing', genre: 'Arcade', online: false, is3D: false, desc: 'Cruza carriles de tráfico y salta sobre troncos en el río.', help: 'Flechas / WASD o D-Pad para saltar hacia las 5 metas.', ctor: FrogCrossingGame },
  { num: '19', id: 'lander', title: 'Lunar Lander', genre: 'Acción', online: false, is3D: false, desc: 'Simulador de alunizaje con gravedad, inercia y combustible.', help: '← → inclinar módulo · ↑ / Espacio propulsor · Aterriza suave en PAD.', ctor: LunarLanderGame },
  { num: '20', id: 'missile', title: 'Missile Defense', genre: 'Acción', online: false, is3D: false, desc: 'Defiende 4 ciudades detonando interceptores en el cielo.', help: 'Click / tap en el cielo (o Flechas + Espacio) para interceptar misiles.', ctor: MissileDefenseGame },
  { num: '21', id: 'dodge', title: 'Dodge Storm', genre: 'Reflejos', online: false, is3D: false, desc: 'Arena bullet-hell con núcleos de energía y dash invulnerable.', help: 'Flechas/WASD esquivar proyectiles · Espacio = Dash invulnerable.', ctor: DodgeStormGame },
  { num: '22', id: 'g2048', title: '2048 Mono', genre: 'Puzzle', online: false, is3D: false, desc: 'Combina fichas numéricas deslizables hasta alcanzar 2048.', help: 'Flechas / WASD o D-Pad para deslizar el tablero.', ctor: Game2048 },
  { num: '23', id: 'minesweeper', title: 'Buscaminas', genre: 'Puzzle', online: false, is3D: false, desc: 'Tablero 12×9 con primer toque seguro y modo bandera.', help: 'Click abre casilla · Click derecho o botón ACCIÓN alterna modo Bandera.', ctor: MinesweeperGame },
  { num: '24', id: 'connect4', title: 'Conecta 4 IA', genre: 'Estrategia', online: false, is3D: false, desc: 'Tablero 7×6 contra una IA que bloquea y busca victoria.', help: 'Click en una columna o ← → + Espacio para soltar ficha.', ctor: Connect4Game },
  { num: '25', id: 'memory', title: 'Memoria Matrix', genre: 'Puzzle', online: false, is3D: false, desc: 'Secuencias visuales y tonales en matriz 4×4 progresiva.', help: 'Pulsa Iniciar y repite la secuencia haciendo click/tap en cada celda.', ctor: MemoryMatrixGame },
  { num: '26', id: 'othello', title: 'Othello IA', genre: 'Estrategia', online: false, is3D: false, desc: 'Reversi 8×8 con guía de jugadas legales e IA posicional.', help: 'Haz click/tap en los puntos marcados para rodear y voltear fichas.', ctor: OthelloGame },
  { num: '27', id: 'reflex', title: 'Reflejo Cronos', genre: 'Reflejos', online: false, is3D: false, desc: 'Entrenador de puntería y tiempo de reacción en milisegundos.', help: 'Pulsa Iniciar y acierta los objetivos concéntricos antes que desaparezcan.', ctor: ReflexCronosGame }
];

export { sfx, loadHi };

export class ArcadeManager {
  constructor(canvas, webglContainer, webglHud, onHud, online, matchConfig) {
    this.canvas = canvas;
    this.webglContainer = webglContainer;
    this.webglHud = webglHud;
    this.canvas.width = 640;
    this.canvas.height = 360;
    this.onHud = onHud;
    this.online = online;
    this.matchConfig = matchConfig || { players: 4, laps: 3, timeLimit: 0 };
    this.instances = {};
    this.activeMeta = GAME_CATALOG[0];
    this.sensorControl = false;

    if (this.online) {
      this.online.onGameEvent = ev => this.current?.onOnlineEvent?.(ev);
    }

    this.bindEvents();
    this.select('kart');
  }

  get current() {
    return this.instances[this.activeMeta.id];
  }

  setMatchConfig(cfg) {
    this.matchConfig = { ...this.matchConfig, ...cfg };
    Object.values(this.instances).forEach(inst => inst.setConfig?.(this.matchConfig));
  }

  select(id) {
    const meta = GAME_CATALOG.find(g => g.id === id) || GAME_CATALOG[0];
    if (this.current) this.current.stop();

    if (this.activeMeta?.is3D && this.activeMeta.id !== meta.id && this.instances[this.activeMeta.id]) {
      this.instances[this.activeMeta.id].dispose?.();
      delete this.instances[this.activeMeta.id];
    }

    this.activeMeta = meta;
    this.canvas.style.display = meta.is3D ? 'none' : 'block';
    this.webglContainer.style.display = meta.is3D ? 'block' : 'none';
    this.webglHud.style.display = meta.is3D ? 'block' : 'none';

    if (!this.instances[meta.id]) {
      const target = meta.is3D ? { container: this.webglContainer, hudCanvas: this.webglHud } : this.canvas;
      this.instances[meta.id] = new meta.ctor(target, this.onHud, this.online, this.matchConfig);
    } else {
      this.instances[meta.id].setConfig?.(this.matchConfig);
      this.instances[meta.id].draw();
      this.instances[meta.id].hud();
    }
    return meta;
  }

  start() { this.current?.start(); }
  pause() { this.current?.togglePause(); }
  reset() { this.current?.stop(); this.current?.reset(true); }
  redraw() {
    if (this.current?.is3D) this.current.applyTheme?.();
    else this.current?.draw();
  }
  resize() { this.current?.resize?.(); }
  action(act, down) { this.current?.onAction(act, down); }

  applyOrientation(beta, gamma) {
    if (this.sensorControl) this.current?.applySensor(beta, gamma, 0);
  }

  applyShakeJump(gForce) {
    if (this.sensorControl) this.current?.applySensor(0, 0, gForce);
  }

  toCanvasCoords(ev) {
    const rect = this.canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * this.canvas.width,
      y: ((ev.clientY - rect.top) / rect.height) * this.canvas.height
    };
  }

  bindEvents() {
    window.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.current?.running) {
        e.preventDefault();
      }
      this.current?.onKey(k, true);
    });

    window.addEventListener('keyup', e => {
      this.current?.onKey(e.key.toLowerCase(), false);
    });

    this.canvas.addEventListener('pointerdown', e => {
      const { x, y } = this.toCanvasCoords(e);
      this.current?.onPointer(x, y, 'down', e.button);
    });

    this.canvas.addEventListener('pointermove', e => {
      const { x, y } = this.toCanvasCoords(e);
      this.current?.onPointer(x, y, 'move', e.button);
    });

    this.webglContainer.addEventListener('pointerdown', () => {
      this.current?.onPointer(0, 0, 'down', 0);
    });

    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('resize', () => this.resize());
  }
}
