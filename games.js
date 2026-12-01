// LUNAA Arcade — Catálogo de 20 Juegos Monocromáticos + Gestor de Consola
import { sfx, loadHi } from './games-sfx.js';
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
  { num: '01', id: 'mario', title: 'Luna Bros', genre: 'Acción', desc: 'Plataformas con bloques ?, monedas, tuberías y enemigos.', help: 'Flechas/WASD para correr · Espacio/↑ para saltar. Aplasta enemigos y llega a la bandera.', pad: 'action', ctor: LunaBrosGame },
  { num: '02', id: 'snake', title: 'Snake Neo', genre: 'Arcade', desc: 'Serpiente clásica con fruta bonus, obstáculos y giroscopio.', help: 'Flechas/WASD o D-Pad para girar. Opcional: activa control por sensores.', pad: 'dpad', ctor: SnakeNeoGame },
  { num: '03', id: 'invaders', title: 'Space Invaders', genre: 'Acción', desc: 'Oleadas alienígenas, escudos destructibles y nave UFO.', help: '← → mover nave · Espacio / ACCIÓN para disparar.', pad: 'action', ctor: SpaceInvadersGame },
  { num: '04', id: 'asteroids', title: 'Asteroids Vector', genre: 'Acción', desc: 'Nave vectorial 360° con inercia y asteroides divisibles.', help: '← → girar · ↑ impulsar · Espacio disparar.', pad: 'dpad', ctor: AsteroidsGame },
  { num: '05', id: 'breakout', title: 'Breakout DX', genre: 'Arcade', desc: 'Rompe-bloques blindados con power-ups de ancho y multi-bola.', help: '← → o mueve el cursor/dedo sobre el Canvas.', pad: 'action', ctor: BreakoutGame },
  { num: '06', id: 'flappy', title: 'Flappy Luna', genre: 'Reflejos', desc: 'Vuelo preciso entre tuberías con medallas progresivas.', help: 'Espacio / ↑ / Click o tap en el Canvas para impulsarte.', pad: 'action', ctor: FlappyLunaGame },
  { num: '07', id: 'dino', title: 'Dino Horizon', genre: 'Reflejos', desc: 'Runner infinito con cactus, pterodáctilos y agachado.', help: 'Espacio / ↑ saltar · ↓ agacharse para esquivar aves.', pad: 'dpad', ctor: DinoHorizonGame },
  { num: '08', id: 'pong', title: 'Pong AI', genre: 'Arcade', desc: 'Tenis de mesa clásico contra una IA adaptativa a 7 puntos.', help: '↑ ↓ o desliza el cursor/dedo verticalmente en el Canvas.', pad: 'dpad', ctor: PongAIGame },
  { num: '09', id: 'tetris', title: 'Tetris Mono', genre: 'Puzzle', desc: '7 tetrominós con pieza fantasma, vista previa y caída rápida.', help: '← → mover · ↑ rotar · ↓ bajar · Espacio soltar al instante.', pad: 'dpad', ctor: TetrisMonoGame },
  { num: '10', id: 'pacman', title: 'Pac-Maze', genre: 'Arcade', desc: 'Laberinto con 3 fantasmas inteligentes y esferas de poder.', help: 'Flechas / WASD o D-Pad para recorrer el laberinto.', pad: 'dpad', ctor: PacMazeGame },
  { num: '11', id: 'frogger', title: 'Frog Crossing', genre: 'Arcade', desc: 'Cruza carriles de tráfico y salta sobre troncos en el río.', help: 'Flechas / WASD o D-Pad para saltar hacia las 5 metas.', pad: 'dpad', ctor: FrogCrossingGame },
  { num: '12', id: 'lander', title: 'Lunar Lander', genre: 'Acción', desc: 'Simulador de alunizaje con gravedad, inercia y combustible.', help: '← → inclinar módulo · ↑ / Espacio propulsor · Aterriza suave en PAD.', pad: 'action', ctor: LunarLanderGame },
  { num: '13', id: 'missile', title: 'Missile Defense', genre: 'Acción', desc: 'Defiende 4 ciudades detonando interceptores en el cielo.', help: 'Click / tap en el cielo (o Flechas + Espacio) para interceptar misiles.', pad: 'pointer', ctor: MissileDefenseGame },
  { num: '14', id: 'dodge', title: 'Dodge Storm', genre: 'Reflejos', desc: 'Arena bullet-hell con núcleos de energía y dash invulnerable.', help: 'Flechas/WASD esquivar proyectiles · Espacio = Dash invulnerable.', pad: 'dpad', ctor: DodgeStormGame },
  { num: '15', id: 'g2048', title: '2048 Mono', genre: 'Puzzle', desc: 'Combina fichas numéricas deslizables hasta alcanzar 2048.', help: 'Flechas / WASD o D-Pad para deslizar el tablero.', pad: 'dpad', ctor: Game2048 },
  { num: '16', id: 'minesweeper', title: 'Buscaminas', genre: 'Puzzle', desc: 'Tablero 12×9 con primer toque seguro y modo bandera.', help: 'Click abre casilla · Click derecho o botón ACCIÓN alterna modo Bandera.', pad: 'pointer', ctor: MinesweeperGame },
  { num: '17', id: 'connect4', title: 'Conecta 4 IA', genre: 'Estrategia', desc: 'Tablero 7×6 contra una IA que bloquea y busca victoria.', help: 'Click en una columna o ← → + Espacio para soltar ficha.', pad: 'action', ctor: Connect4Game },
  { num: '18', id: 'memory', title: 'Memoria Matrix', genre: 'Puzzle', desc: 'Secuencias visuales y tonales en matriz 4×4 progresiva.', help: 'Pulsa Iniciar y repite la secuencia haciendo click/tap en cada celda.', pad: 'pointer', ctor: MemoryMatrixGame },
  { num: '19', id: 'othello', title: 'Othello IA', genre: 'Estrategia', desc: 'Reversi 8×8 con guía de jugadas legales e IA posicional.', help: 'Haz click/tap en los puntos marcados para rodear y voltear fichas.', pad: 'pointer', ctor: OthelloGame },
  { num: '20', id: 'reflex', title: 'Reflejo Cronos', genre: 'Reflejos', desc: 'Entrenador de puntería y tiempo de reacción en milisegundos.', help: 'Pulsa Iniciar y acierta los objetivos concéntricos antes que desaparezcan.', pad: 'pointer', ctor: ReflexCronosGame }
];

export { sfx, loadHi };

export class ArcadeManager {
  constructor(canvas, onHud) {
    this.canvas = canvas;
    this.canvas.width = 640;
    this.canvas.height = 360;
    this.onHud = onHud;
    this.instances = {};
    this.activeMeta = GAME_CATALOG[0];
    this.sensorControl = false;
    this.bindEvents();
    this.select('mario');
  }

  get current() {
    return this.instances[this.activeMeta.id];
  }

  select(id) {
    const meta = GAME_CATALOG.find(g => g.id === id) || GAME_CATALOG[0];
    if (this.current) this.current.stop();
    this.activeMeta = meta;
    if (!this.instances[meta.id]) {
      this.instances[meta.id] = new meta.ctor(this.canvas, this.onHud);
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
