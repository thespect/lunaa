// LUNAA Arcade — Catálogo de 24 Juegos Monocromáticos (3D, Carreras, Online 2-4P & Clásicos)
import { sfx, loadHi } from './games-sfx.js';
import { LunaKart3DGame, CyberArena4PGame, TunnelRush3DGame, TowerSiegeGame } from './games-3d.js';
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
  { num: '01', id: 'kart', title: 'Luna Kart 3D', genre: 'Carreras', online: true, desc: 'Carreras pseudo-3D estilo Mario Kart con curvas, colinas, derrape, ítems (?) y 2-4P Online.', help: '← → girar y derrapar · ↓ frenar · Espacio / ACCIÓN lanza Turbo, Escudo o Caparazón.', ctor: LunaKart3DGame },
  { num: '02', id: 'arena', title: 'Cyber Arena 4P', genre: 'Online 2-4P', online: true, desc: 'Combate táctico de mechs para 2 a 4 jugadores online (o bots) con disparos de rebote.', help: 'WASD mover · Click / Espacio disparar · Conecta en Sala Pública o Privada para 2-4P.', ctor: CyberArena4PGame },
  { num: '03', id: 'tunnel', title: 'Tunnel Rush 3D', genre: 'Carreras', online: false, desc: 'Túnel 3D en perspectiva a alta velocidad con anillos giratorios y control por giroscopio.', help: '← → (o inclina tu móvil) para rotar el túnel y cruzar los huecos.', ctor: TunnelRush3DGame },
  { num: '04', id: 'tower', title: 'Tower Siege', genre: 'Estrategia', online: false, desc: 'Tower Defense táctico con 3 tipos de torres (Cañón, Láser, Hielo), oleadas y jefes.', help: 'Click en el mapa para construir · Teclas 1 / 2 / 3 (o ACCIÓN) cambian de torre.', ctor: TowerSiegeGame },
  { num: '05', id: 'mario', title: 'Luna Bros', genre: 'Acción', online: false, desc: 'Plataformas estilo Mario Bros con bloques ?, monedas, tuberías y enemigos.', help: 'Flechas/WASD para correr · Espacio/↑ para saltar. Aplasta enemigos y llega a la bandera.', ctor: LunaBrosGame },
  { num: '06', id: 'snake', title: 'Snake Neo', genre: 'Arcade', online: false, desc: 'Serpiente con fruta bonus, obstáculos progresivos y control por giroscopio.', help: 'Flechas/WASD o D-Pad para girar. Opcional: activa control por sensores.', ctor: SnakeNeoGame },
  { num: '07', id: 'invaders', title: 'Space Invaders', genre: 'Acción', online: false, desc: 'Oleadas alienígenas, escudos destructibles y nave UFO.', help: '← → mover nave · Espacio / ACCIÓN para disparar.', ctor: SpaceInvadersGame },
  { num: '08', id: 'asteroids', title: 'Asteroids Vector', genre: 'Acción', online: false, desc: 'Nave vectorial 360° con inercia y asteroides divisibles.', help: '← → girar · ↑ impulsar · Espacio disparar.', ctor: AsteroidsGame },
  { num: '09', id: 'breakout', title: 'Breakout DX', genre: 'Arcade', online: false, desc: 'Rompe-bloques blindados con power-ups de ancho y multi-bola.', help: '← → o mueve el cursor/dedo sobre el Canvas.', ctor: BreakoutGame },
  { num: '10', id: 'flappy', title: 'Flappy Luna', genre: 'Reflejos', online: false, desc: 'Vuelo preciso entre tuberías con medallas progresivas.', help: 'Espacio / ↑ / Click o tap en el Canvas para impulsarte.', ctor: FlappyLunaGame },
  { num: '11', id: 'dino', title: 'Dino Horizon', genre: 'Reflejos', online: false, desc: 'Runner infinito con cactus, pterodáctilos y agachado.', help: 'Espacio / ↑ saltar · ↓ agacharse para esquivar aves.', ctor: DinoHorizonGame },
  { num: '12', id: 'pong', title: 'Pong AI', genre: 'Arcade', online: false, desc: 'Tenis de mesa clásico contra una IA adaptativa a 7 puntos.', help: '↑ ↓ o desliza el cursor/dedo verticalmente en el Canvas.', ctor: PongAIGame },
  { num: '13', id: 'tetris', title: 'Tetris Mono', genre: 'Puzzle', online: false, desc: '7 tetrominós con pieza fantasma, vista previa y caída rápida.', help: '← → mover · ↑ rotar · ↓ bajar · Espacio soltar al instante.', ctor: TetrisMonoGame },
  { num: '14', id: 'pacman', title: 'Pac-Maze', genre: 'Arcade', online: false, desc: 'Laberinto con 3 fantasmas inteligentes y esferas de poder.', help: 'Flechas / WASD o D-Pad para recorrer el laberinto.', ctor: PacMazeGame },
  { num: '15', id: 'frogger', title: 'Frog Crossing', genre: 'Arcade', online: false, desc: 'Cruza carriles de tráfico y salta sobre troncos en el río.', help: 'Flechas / WASD o D-Pad para saltar hacia las 5 metas.', ctor: FrogCrossingGame },
  { num: '16', id: 'lander', title: 'Lunar Lander', genre: 'Acción', online: false, desc: 'Simulador de alunizaje con gravedad, inercia y combustible.', help: '← → inclinar módulo · ↑ / Espacio propulsor · Aterriza suave en PAD.', ctor: LunarLanderGame },
  { num: '17', id: 'missile', title: 'Missile Defense', genre: 'Acción', online: false, desc: 'Defiende 4 ciudades detonando interceptores en el cielo.', help: 'Click / tap en el cielo (o Flechas + Espacio) para interceptar misiles.', ctor: MissileDefenseGame },
  { num: '18', id: 'dodge', title: 'Dodge Storm', genre: 'Reflejos', online: false, desc: 'Arena bullet-hell con núcleos de energía y dash invulnerable.', help: 'Flechas/WASD esquivar proyectiles · Espacio = Dash invulnerable.', ctor: DodgeStormGame },
  { num: '19', id: 'g2048', title: '2048 Mono', genre: 'Puzzle', online: false, desc: 'Combina fichas numéricas deslizables hasta alcanzar 2048.', help: 'Flechas / WASD o D-Pad para deslizar el tablero.', ctor: Game2048 },
  { num: '20', id: 'minesweeper', title: 'Buscaminas', genre: 'Puzzle', online: false, desc: 'Tablero 12×9 con primer toque seguro y modo bandera.', help: 'Click abre casilla · Click derecho o botón ACCIÓN alterna modo Bandera.', ctor: MinesweeperGame },
  { num: '21', id: 'connect4', title: 'Conecta 4 IA', genre: 'Estrategia', online: false, desc: 'Tablero 7×6 contra una IA que bloquea y busca victoria.', help: 'Click en una columna o ← → + Espacio para soltar ficha.', ctor: Connect4Game },
  { num: '22', id: 'memory', title: 'Memoria Matrix', genre: 'Puzzle', online: false, desc: 'Secuencias visuales y tonales en matriz 4×4 progresiva.', help: 'Pulsa Iniciar y repite la secuencia haciendo click/tap en cada celda.', ctor: MemoryMatrixGame },
  { num: '23', id: 'othello', title: 'Othello IA', genre: 'Estrategia', online: false, desc: 'Reversi 8×8 con guía de jugadas legales e IA posicional.', help: 'Haz click/tap en los puntos marcados para rodear y voltear fichas.', ctor: OthelloGame },
  { num: '24', id: 'reflex', title: 'Reflejo Cronos', genre: 'Reflejos', online: false, desc: 'Entrenador de puntería y tiempo de reacción en milisegundos.', help: 'Pulsa Iniciar y acierta los objetivos concéntricos antes que desaparezcan.', ctor: ReflexCronosGame }
];

export { sfx, loadHi };

export class ArcadeManager {
  constructor(canvas, onHud, online) {
    this.canvas = canvas;
    this.canvas.width = 640;
    this.canvas.height = 360;
    this.onHud = onHud;
    this.online = online;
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

  select(id) {
    const meta = GAME_CATALOG.find(g => g.id === id) || GAME_CATALOG[0];
    if (this.current) this.current.stop();
    this.activeMeta = meta;
    if (!this.instances[meta.id]) {
      this.instances[meta.id] = new meta.ctor(this.canvas, this.onHud, this.online);
    } else {
      this.instances[meta.id].draw();
      this.instances[meta.id].hud();
    }
    return meta;
  }

  start() { this.current.start(); }
  pause() { this.current.togglePause(); }
  reset() { this.current.stop(); this.current.reset(true); }
  redraw() { this.current?.draw(); }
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

    this.canvas.addEventListener('contextmenu', e => e.preventDefault());
  }
}
