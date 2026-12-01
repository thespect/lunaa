// LUNAA Arcade — Juegos 8 a 14 (Arcade Clásico, Física & Supervivencia)
import { getPalette, sfx, ParticlePool, drawOverlay, saveHi, loadHi, rectOverlap } from './games-sfx.js';

const W = 640, H = 360;

class BaseArc {
  constructor(id, title, canvas, onHud) {
    this.id = id; this.title = title; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.onHud = onHud; this.running = false; this.paused = false; this.gameOver = false;
    this.score = 0; this.high = loadHi(id); this.raf = null; this.fx = new ParticlePool(); this.keys = {};
  }
  hud(meta = '') {
    this.high = saveHi(this.id, this.score);
    this.onHud({ id: this.id, title: this.title, score: this.score, high: this.high, meta });
  }
  start() { if (this.gameOver) this.reset(true); this.running = true; this.paused = false; cancelAnimationFrame(this.raf); this.loop(); }
  togglePause() { if (!this.running) return this.start(); this.paused = !this.paused; if (!this.paused) this.loop(); else this.draw(); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  onKey(k, down) { this.keys[k] = down; }
  onAction(act, down) { this.keys[act] = down; }
  onPointer() {}
  applySensor() {}
  loop() {
    if (!this.running || this.paused) return;
    this.update(); this.fx.update(); this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }
}

// ============================================================================
// 08. PONG AI
// ============================================================================
export class PongAIGame extends BaseArc {
  constructor(canvas, onHud) { super('pong', 'PONG AI', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.aiScore = 0; this.gameOver = false;
    this.p1 = { x: 24, y: H / 2 - 36, w: 10, h: 72 };
    this.p2 = { x: W - 34, y: H / 2 - 36, w: 10, h: 72 };
    this.trail = [];
    this.serve(1);
    this.hud('TÚ 0 - 0 IA'); this.draw();
  }
  serve(dir) {
    this.ball = { x: W / 2, y: H / 2, vx: dir * 4.8, vy: (Math.random() - 0.5) * 4.5, r: 6 };
  }
  onPointer(x, y) { this.p1.y = Math.max(8, Math.min(H - this.p1.h - 8, y - this.p1.h / 2)); }
  update() {
    if (this.keys.arrowup || this.keys.w || this.keys.up) this.p1.y = Math.max(8, this.p1.y - 6.5);
    if (this.keys.arrowdown || this.keys.s || this.keys.down) this.p1.y = Math.min(H - this.p1.h - 8, this.p1.y + 6.5);
    const target = this.ball.y - this.p2.h / 2;
    const aiSpd = 3.8 + Math.min(2.2, this.score * 0.25);
    if (this.p2.y < target - 4) this.p2.y += aiSpd;
    else if (this.p2.y > target + 4) this.p2.y -= aiSpd;
    this.p2.y = Math.max(8, Math.min(H - this.p2.h - 8, this.p2.y));

    const b = this.ball;
    this.trail.push({ x: b.x, y: b.y }); if (this.trail.length > 10) this.trail.shift();
    b.x += b.vx; b.y += b.vy;
    if (b.y - b.r < 0 || b.y + b.r > H) { b.vy *= -1; sfx.step(); }
    if (b.vx < 0 && b.x - b.r <= this.p1.x + this.p1.w && b.x > this.p1.x && b.y >= this.p1.y && b.y <= this.p1.y + this.p1.h) {
      b.vx = Math.min(10, -b.vx * 1.06); b.vy = ((b.y - (this.p1.y + this.p1.h / 2)) / 36) * 6; sfx.jump();
    }
    if (b.vx > 0 && b.x + b.r >= this.p2.x && b.x < this.p2.x + this.p2.w && b.y >= this.p2.y && b.y <= this.p2.y + this.p2.h) {
      b.vx = Math.max(-10, -b.vx * 1.05); b.vy = ((b.y - (this.p2.y + this.p2.h / 2)) / 36) * 6; sfx.step();
    }
    if (b.x < -10) {
      this.aiScore++; sfx.hit();
      if (this.aiScore >= 7) { this.gameOver = true; this.running = false; sfx.over(); }
      else this.serve(1);
      this.hud(`TÚ ${this.score} - ${this.aiScore} IA`);
    } else if (b.x > W + 10) {
      this.score++; sfx.coin(); this.serve(-1);
      this.hud(`TÚ ${this.score} - ${this.aiScore} IA`);
    }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.grid; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = pal.muted; ctx.font = 'bold 28px IBM Plex Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText(String(this.score), W / 2 - 48, 46); ctx.fillText(String(this.aiScore), W / 2 + 48, 46); ctx.textAlign = 'left';
    ctx.fillStyle = pal.ink;
    ctx.fillRect(this.p1.x, this.p1.y, this.p1.w, this.p1.h);
    ctx.fillRect(this.p2.x, this.p2.y, this.p2.w, this.p2.h);
    this.trail.forEach((t, i) => { ctx.globalAlpha = (i + 1) / 18; ctx.beginPath(); ctx.arc(t.x, t.y, 4, 0, Math.PI * 2); ctx.fill(); });
    ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, this.ball.r, 0, Math.PI * 2); ctx.fill();
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'IA GANA (7)' : this.paused ? 'PAUSA' : 'PONG AI', '↑ ↓ o mueve el cursor · Partido contra IA');
  }
}

// ============================================================================
// 09. TETRIS MONO (7 piezas + Ghost + Hard Drop)
// ============================================================================
const SHAPES = [
  [[1,1,1,1]],
  [[1,1],[1,1]],
  [[0,1,0],[1,1,1]],
  [[1,0,0],[1,1,1]],
  [[0,0,1],[1,1,1]],
  [[0,1,1],[1,1,0]],
  [[1,1,0],[0,1,1]]
];

export class TetrisMonoGame extends BaseArc {
  constructor(canvas, onHud) { super('tetris', 'TETRIS MONO', canvas, onHud); this.cols = 10; this.rows = 18; this.cell = 19; this.reset(); }
  reset() {
    this.score = 0; this.lines = 0; this.level = 1; this.gameOver = false;
    this.board = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.nextShape = this.randShape();
    this.spawn();
    this.dropAcc = 0; this.lastTs = 0;
    this.hud('LÍNEAS 0 · NV 1'); this.draw();
  }
  randShape() { return SHAPES[Math.floor(Math.random() * SHAPES.length)].map(r => [...r]); }
  spawn() {
    this.cur = { m: this.nextShape, x: 3, y: 0 };
    this.nextShape = this.randShape();
    if (this.collides(this.cur.m, this.cur.x, this.cur.y)) { this.gameOver = true; this.running = false; sfx.over(); }
  }
  collides(m, ox, oy) {
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) {
      if (!m[r][c]) continue;
      const nx = ox + c, ny = oy + r;
      if (nx < 0 || nx >= this.cols || ny >= this.rows || (ny >= 0 && this.board[ny][nx])) return true;
    }
    return false;
  }
  rotate() {
    const m = this.cur.m;
    const rot = m[0].map((_, i) => m.map(r => r[i]).reverse());
    for (const dx of [0, -1, 1, -2, 2]) {
      if (!this.collides(rot, this.cur.x + dx, this.cur.y)) { this.cur.m = rot; this.cur.x += dx; sfx.step(); return; }
    }
  }
  lock() {
    const { m, x, y } = this.cur;
    for (let r = 0; r < m.length; r++) for (let c = 0; c < m[r].length; c++) if (m[r][c] && y + r >= 0) this.board[y + r][x + c] = 1;
    let cleared = 0;
    for (let r = this.rows - 1; r >= 0; r--) {
      if (this.board[r].every(v => v)) { this.board.splice(r, 1); this.board.unshift(Array(this.cols).fill(0)); cleared++; r++; }
    }
    if (cleared) {
      this.lines += cleared;
      this.score += [0, 100, 300, 500, 800][cleared] * this.level;
      this.level = 1 + Math.floor(this.lines / 10);
      sfx.clear();
    } else sfx.step();
    this.hud(`LÍNEAS ${this.lines} · NV ${this.level}`);
    this.spawn();
  }
  move(dx, dy) {
    if (!this.collides(this.cur.m, this.cur.x + dx, this.cur.y + dy)) { this.cur.x += dx; this.cur.y += dy; return true; }
    return false;
  }
  hardDrop() { while (this.move(0, 1)) this.score += 2; this.lock(); }
  onKey(k, down) {
    if (!down || !this.running || this.paused) return;
    if (k === 'arrowleft' || k === 'a') this.move(-1, 0);
    if (k === 'arrowright' || k === 'd') this.move(1, 0);
    if (k === 'arrowdown' || k === 's') { if (!this.move(0, 1)) this.lock(); }
    if (k === 'arrowup' || k === 'w') this.rotate();
    if (k === ' ') this.hardDrop();
    this.draw();
  }
  onAction(act, down) {
    if (!down) return;
    if (!this.running && !this.gameOver) this.start();
    if (act === 'left') this.move(-1, 0);
    if (act === 'right') this.move(1, 0);
    if (act === 'down') { if (!this.move(0, 1)) this.lock(); }
    if (act === 'up') this.rotate();
    if (act === 'action') this.hardDrop();
    this.draw();
  }
  update() {
    const now = performance.now(); if (!this.lastTs) this.lastTs = now;
    this.dropAcc += now - this.lastTs; this.lastTs = now;
    const speed = Math.max(110, 560 - (this.level - 1) * 55);
    if (this.dropAcc >= speed) { this.dropAcc = 0; if (!this.move(0, 1)) this.lock(); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), c = this.cell;
    const ox = Math.floor((W - this.cols * c) / 2) - 40, oy = 9;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(ox - 1, oy - 1, this.cols * c + 2, this.rows * c + 2);
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
    for (let x = 1; x < this.cols; x++) { ctx.beginPath(); ctx.moveTo(ox + x * c, oy); ctx.lineTo(ox + x * c, oy + this.rows * c); ctx.stroke(); }
    for (let y = 1; y < this.rows; y++) { ctx.beginPath(); ctx.moveTo(ox, oy + y * c); ctx.lineTo(ox + this.cols * c, oy + y * c); ctx.stroke(); }
    // Tablero
    for (let r = 0; r < this.rows; r++) for (let col = 0; col < this.cols; col++) if (this.board[r][col]) {
      ctx.fillStyle = pal.muted; ctx.fillRect(ox + col * c + 1, oy + r * c + 1, c - 2, c - 2);
      ctx.strokeStyle = pal.ink; ctx.strokeRect(ox + col * c + 1, oy + r * c + 1, c - 2, c - 2);
    }
    // Ghost
    let gy = this.cur.y; while (!this.collides(this.cur.m, this.cur.x, gy + 1)) gy++;
    ctx.strokeStyle = pal.muted;
    this.cur.m.forEach((row, r) => row.forEach((v, col) => { if (v) ctx.strokeRect(ox + (this.cur.x + col) * c + 2, oy + (gy + r) * c + 2, c - 4, c - 4); }));
    // Pieza activa
    ctx.fillStyle = pal.ink;
    this.cur.m.forEach((row, r) => row.forEach((v, col) => { if (v) ctx.fillRect(ox + (this.cur.x + col) * c + 1, oy + (this.cur.y + r) * c + 1, c - 2, c - 2); }));
    // Siguiente
    const nx = ox + this.cols * c + 26;
    ctx.fillStyle = pal.muted; ctx.font = '11px IBM Plex Mono, monospace'; ctx.fillText('SIGUIENTE', nx, 34);
    ctx.strokeStyle = pal.ink; ctx.strokeRect(nx, 42, 92, 74);
    ctx.fillStyle = pal.ink;
    this.nextShape.forEach((row, r) => row.forEach((v, col) => { if (v) ctx.fillRect(nx + 14 + col * 16, 56 + r * 16, 14, 14); }));
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'TETRIS MONO', '← → mover · ↑ rotar · ↓ bajar · Espacio soltar');
  }
}

// ============================================================================
// 10. PAC-MAZE (Laberinto + Power Pellets + 3 Fantasmas)
// ============================================================================
const MAZE_TEMPLATE = [
  '#####################',
  '#o........#........o#',
  '#.##.###..#..###.##.#',
  '#...................#',
  '#.##.#.#######.#.##.#',
  '#....#....#....#....#',
  '####.###  #  ###.####',
  '   #.#         #.#   ',
  '####.# ####### #.####',
  '#.........#.........#',
  '#.##.###..#..###.##.#',
  '#o.#.............#.o#',
  '#####################',
];

export class PacMazeGame extends BaseArc {
  constructor(canvas, onHud) { super('pacman', 'PAC-MAZE', canvas, onHud); this.cell = 24; this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.gameOver = false; }
    this.grid = MAZE_TEMPLATE.map(r => r.split(''));
    this.pac = { x: 10, y: 9, dx: 0, dy: 0, ndx: 1, ndy: 0 };
    this.ghosts = [
      { x: 9, y: 7, dx: 1, dy: 0 },
      { x: 10, y: 7, dx: -1, dy: 0 },
      { x: 11, y: 7, dx: 0, dy: -1 }
    ];
    this.power = 0; this.tickAcc = 0; this.lastTs = 0;
    this.hud(`VIDAS ${this.lives}`); this.draw();
  }
  wall(x, y) { return !this.grid[y] || this.grid[y][x] === '#'; }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowup' || k === 'w') { this.pac.ndx = 0; this.pac.ndy = -1; }
    if (k === 'arrowdown' || k === 's') { this.pac.ndx = 0; this.pac.ndy = 1; }
    if (k === 'arrowleft' || k === 'a') { this.pac.ndx = -1; this.pac.ndy = 0; }
    if (k === 'arrowright' || k === 'd') { this.pac.ndx = 1; this.pac.ndy = 0; }
  }
  onAction(act, down) {
    if (!down) return;
    if (!this.running && !this.gameOver) this.start();
    if (act === 'up') { this.pac.ndx = 0; this.pac.ndy = -1; }
    if (act === 'down') { this.pac.ndx = 0; this.pac.ndy = 1; }
    if (act === 'left') { this.pac.ndx = -1; this.pac.ndy = 0; }
    if (act === 'right') { this.pac.ndx = 1; this.pac.ndy = 0; }
  }
  update() {
    const now = performance.now(); if (!this.lastTs) this.lastTs = now;
    this.tickAcc += now - this.lastTs; this.lastTs = now;
    if (this.tickAcc < 150) return;
    this.tickAcc = 0;
    if (this.power > 0) this.power--;

    if (!this.wall(this.pac.x + this.pac.ndx, this.pac.y + this.pac.ndy)) { this.pac.dx = this.pac.ndx; this.pac.dy = this.pac.ndy; }
    if (!this.wall(this.pac.x + this.pac.dx, this.pac.y + this.pac.dy)) { this.pac.x += this.pac.dx; this.pac.y += this.pac.dy; }

    const tile = this.grid[this.pac.y][this.pac.x];
    if (tile === '.') { this.grid[this.pac.y][this.pac.x] = ' '; this.score += 10; sfx.step(); this.hud(`VIDAS ${this.lives}`); }
    else if (tile === 'o') { this.grid[this.pac.y][this.pac.x] = ' '; this.score += 50; this.power = 36; sfx.clear(); this.hud(`PODER · VIDAS ${this.lives}`); }

    // Fantasmas
    for (const g of this.ghosts) {
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy]) => !this.wall(g.x + dx, g.y + dy) && !(dx === -g.dx && dy === -g.dy));
      const opts = dirs.length ? dirs : [[1,0],[-1,0],[0,1],[0,-1]].filter(([dx,dy]) => !this.wall(g.x + dx, g.y + dy));
      if (opts.length) {
        opts.sort((a, b) => {
          const da = Math.hypot(g.x + a[0] - this.pac.x, g.y + a[1] - this.pac.y);
          const db = Math.hypot(g.x + b[0] - this.pac.x, g.y + b[1] - this.pac.y);
          return this.power > 0 ? db - da : da - db;
        });
        const pick = Math.random() < 0.72 ? opts[0] : opts[Math.floor(Math.random() * opts.length)];
        g.dx = pick[0]; g.dy = pick[1]; g.x += g.dx; g.y += g.dy;
      }
      if (g.x === this.pac.x && g.y === this.pac.y) {
        if (this.power > 0) { g.x = 10; g.y = 7; this.score += 200; sfx.coin(); this.hud(`VIDAS ${this.lives}`); }
        else {
          this.lives--; sfx.hit();
          if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
          else { this.pac.x = 10; this.pac.y = 9; }
          this.hud(`VIDAS ${this.lives}`);
        }
      }
    }
    if (!this.grid.some(r => r.includes('.') || r.includes('o'))) { sfx.clear(); this.reset(false); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), c = this.cell;
    const ox = Math.floor((W - 21 * c) / 2), oy = Math.floor((H - 13 * c) / 2);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    for (let y = 0; y < this.grid.length; y++) for (let x = 0; x < this.grid[y].length; x++) {
      const ch = this.grid[y][x];
      if (ch === '#') { ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(ox + x * c + 2, oy + y * c + 2, c - 4, c - 4); }
      else if (ch === '.') { ctx.fillStyle = pal.muted; ctx.fillRect(ox + x * c + 10, oy + y * c + 10, 4, 4); }
      else if (ch === 'o') { ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(ox + x * c + 12, oy + y * c + 12, 5, 0, Math.PI * 2); ctx.fill(); }
    }
    // Pac
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(ox + this.pac.x * c + 12, oy + this.pac.y * c + 12, 9, 0.25, Math.PI * 2 - 0.25); ctx.lineTo(ox + this.pac.x * c + 12, oy + this.pac.y * c + 12); ctx.fill();
    // Fantasmas
    for (const g of this.ghosts) {
      const gx = ox + g.x * c + 4, gy = oy + g.y * c + 4;
      if (this.power > 0) { ctx.strokeStyle = pal.ink; ctx.strokeRect(gx, gy, 16, 16); }
      else { ctx.fillStyle = pal.ink; ctx.fillRect(gx, gy, 16, 16); ctx.fillStyle = pal.inv; ctx.fillRect(gx + 3, gy + 4, 3, 3); ctx.fillRect(gx + 10, gy + 4, 3, 3); }
    }
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'PAC-MAZE', 'Flechas / WASD / D-Pad · Come los puntos grandes');
  }
}

// ============================================================================
// 11. FROG CROSSING (Frogger)
// ============================================================================
export class FrogCrossingGame extends BaseArc {
  constructor(canvas, onHud) { super('frogger', 'FROG CROSSING', canvas, onHud); this.rowH = 36; this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.gameOver = false; this.homes = [false, false, false, false, false]; }
    this.frog = { x: W / 2 - 12, y: 9 * this.rowH + 6, w: 24, h: 24 };
    this.lanes = [
      { row: 1, speed: 1.6, type: 'log', items: [40, 240, 450].map(x => ({ x, w: 110 })) },
      { row: 2, speed: -2.1, type: 'log', items: [80, 300, 520].map(x => ({ x, w: 96 })) },
      { row: 3, speed: 1.9, type: 'log', items: [20, 210, 420].map(x => ({ x, w: 120 })) },
      { row: 5, speed: -2.4, type: 'car', items: [60, 260, 470].map(x => ({ x, w: 54 })) },
      { row: 6, speed: 3.1, type: 'car', items: [100, 350, 560].map(x => ({ x, w: 40 })) },
      { row: 7, speed: -1.8, type: 'car', items: [30, 220, 410].map(x => ({ x, w: 72 })) },
      { row: 8, speed: 2.3, type: 'car', items: [90, 310, 510].map(x => ({ x, w: 44 })) }
    ];
    this.hud(`VIDAS ${this.lives} · METAS ${this.homes.filter(Boolean).length}/5`); this.draw();
  }
  hop(dx, dy) {
    if (this.gameOver) return;
    if (!this.running) this.start();
    this.frog.x = Math.max(8, Math.min(W - 32, this.frog.x + dx * 36));
    this.frog.y = Math.max(6, Math.min(9 * this.rowH + 6, this.frog.y + dy * this.rowH));
    sfx.step();
    if (this.frog.y < this.rowH) {
      const slot = Math.min(4, Math.floor((this.frog.x + 12) / (W / 5)));
      if (!this.homes[slot]) { this.homes[slot] = true; this.score += 100; sfx.clear(); }
      this.frog.x = W / 2 - 12; this.frog.y = 9 * this.rowH + 6;
      if (this.homes.every(Boolean)) { this.score += 300; this.homes = [false, false, false, false, false]; }
      this.hud(`VIDAS ${this.lives} · METAS ${this.homes.filter(Boolean).length}/5`);
    }
  }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowup' || k === 'w') this.hop(0, -1);
    if (k === 'arrowdown' || k === 's') this.hop(0, 1);
    if (k === 'arrowleft' || k === 'a') this.hop(-1, 0);
    if (k === 'arrowright' || k === 'd') this.hop(1, 0);
  }
  onAction(act, down) {
    if (!down) return;
    if (act === 'up') this.hop(0, -1);
    if (act === 'down') this.hop(0, 1);
    if (act === 'left') this.hop(-1, 0);
    if (act === 'right') this.hop(1, 0);
  }
  die() {
    this.lives--; sfx.hit();
    if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
    else { this.frog.x = W / 2 - 12; this.frog.y = 9 * this.rowH + 6; }
    this.hud(`VIDAS ${this.lives} · METAS ${this.homes.filter(Boolean).length}/5`);
  }
  update() {
    const fRow = Math.floor(this.frog.y / this.rowH);
    let onLog = false;
    for (const lane of this.lanes) {
      for (const it of lane.items) {
        it.x += lane.speed;
        if (lane.speed > 0 && it.x > W + 20) it.x = -it.w - 20;
        if (lane.speed < 0 && it.x + it.w < -20) it.x = W + 20;
        if (fRow === lane.row && this.frog.x + this.frog.w > it.x + 4 && this.frog.x < it.x + it.w - 4) {
          if (lane.type === 'car') return this.die();
          if (lane.type === 'log') { onLog = true; this.frog.x += lane.speed; }
        }
      }
    }
    if (fRow >= 1 && fRow <= 3 && !onLog) this.die();
    if (this.frog.x < -10 || this.frog.x > W - 10) this.die();
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), rh = this.rowH;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    // Río y carretera
    ctx.strokeStyle = pal.grid;
    for (let r = 1; r < 10; r++) { ctx.beginPath(); ctx.moveTo(0, r * rh); ctx.lineTo(W, r * rh); ctx.stroke(); }
    // Metas
    for (let i = 0; i < 5; i++) {
      const mx = i * (W / 5) + 34;
      ctx.strokeStyle = pal.ink; ctx.strokeRect(mx, 5, 56, rh - 10);
      if (this.homes[i]) { ctx.fillStyle = pal.ink; ctx.fillRect(mx + 14, 10, 28, rh - 20); }
    }
    for (const lane of this.lanes) {
      for (const it of lane.items) {
        if (lane.type === 'log') { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(it.x, lane.row * rh + 6, it.w, rh - 12); }
        else { ctx.fillStyle = pal.ink; ctx.fillRect(it.x, lane.row * rh + 7, it.w, rh - 14); }
      }
    }
    ctx.fillStyle = pal.ink; ctx.fillRect(this.frog.x, this.frog.y, this.frog.w, this.frog.h);
    ctx.fillStyle = pal.inv; ctx.fillRect(this.frog.x + 4, this.frog.y + 4, 4, 4); ctx.fillRect(this.frog.x + 16, this.frog.y + 4, 4, 4);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'FROG CROSSING', 'Cruza la carretera y salta sobre los troncos');
  }
}

// ============================================================================
// 12. LUNAR LANDER (Física de alunizaje)
// ============================================================================
export class LunarLanderGame extends BaseArc {
  constructor(canvas, onHud) { super('lander', 'LUNAR LANDER', canvas, onHud); this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.level = 1; this.gameOver = false; }
    this.ship = { x: 120, y: 48, vx: 0.7, vy: 0, angle: 0, fuel: 100 };
    this.pad = { x: 380 + Math.floor(Math.random() * 140), y: 318, w: Math.max(58, 92 - this.level * 6) };
    this.terrain = [];
    for (let x = 0; x <= W; x += 32) {
      const onPad = x >= this.pad.x - 16 && x <= this.pad.x + this.pad.w + 16;
      this.terrain.push({ x, y: onPad ? this.pad.y : 250 + Math.random() * 82 });
    }
    this.msg = '';
    this.hud(`COMB 100% · NV ${this.level}`); this.draw();
  }
  update() {
    const s = this.ship;
    const thrust = (this.keys.arrowup || this.keys.w || this.keys[' '] || this.keys.up || this.keys.action) && s.fuel > 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) s.angle -= 0.05;
    if (this.keys.arrowright || this.keys.d || this.keys.right) s.angle += 0.05;
    s.vy += 0.032; // gravedad lunar
    if (thrust) {
      s.vx += Math.sin(s.angle) * 0.085;
      s.vy -= Math.cos(s.angle) * 0.085;
      s.fuel = Math.max(0, s.fuel - 0.32);
      this.fx.burst(s.x - Math.sin(s.angle) * 14, s.y + Math.cos(s.angle) * 14, 1, 1.5);
    }
    s.x = Math.max(12, Math.min(W - 12, s.x + s.vx));
    s.y += s.vy;
    const spd = Math.hypot(s.vx, s.vy);
    this.hud(`COMB ${Math.round(s.fuel)}% · VEL ${spd.toFixed(1)}`);

    if (s.y + 12 >= this.pad.y && s.x >= this.pad.x && s.x <= this.pad.x + this.pad.w) {
      if (spd < 1.8 && Math.abs(s.angle) < 0.35) {
        this.score += Math.round(200 + s.fuel * 3);
        this.level++; sfx.clear(); this.reset(false);
      } else {
        this.gameOver = true; this.running = false; sfx.over(); this.fx.burst(s.x, s.y, 24, 4);
      }
      return;
    }
    if (s.y > 328) { this.gameOver = true; this.running = false; sfx.over(); this.fx.burst(s.x, s.y, 24, 4); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    // Terreno
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 1.5; ctx.beginPath();
    this.terrain.forEach((pt, i) => i ? ctx.lineTo(pt.x, pt.y) : ctx.moveTo(pt.x, pt.y)); ctx.stroke();
    // Plataforma de aterrizaje
    ctx.fillStyle = pal.ink; ctx.fillRect(this.pad.x, this.pad.y, this.pad.w, 5);
    ctx.font = '10px IBM Plex Mono, monospace'; ctx.fillText('PAD', this.pad.x + this.pad.w / 2 - 10, this.pad.y + 18);
    // Módulo lunar
    const s = this.ship;
    ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.angle);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.8;
    ctx.strokeRect(-8, -8, 16, 12);
    ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-13, 12); ctx.moveTo(8, 4); ctx.lineTo(13, 12); ctx.stroke();
    ctx.restore();
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'IMPACTO' : this.paused ? 'PAUSA' : 'LUNAR LANDER', '← → inclinar · ↑ / Espacio propulsor · Aterriza suave en PAD');
  }
}

// ============================================================================
// 13. MISSILE DEFENSE (Click / Tap para interceptar misiles)
// ============================================================================
export class MissileDefenseGame extends BaseArc {
  constructor(canvas, onHud) { super('missile', 'MISSILE DEFENSE', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.tick = 0;
    this.cities = [90, 220, 420, 550].map(x => ({ x, alive: true }));
    this.missiles = []; this.blasts = []; this.cross = { x: W / 2, y: H / 2 };
    this.hud('CIUDADES 4/4'); this.draw();
  }
  launch(tx, ty) {
    if (this.gameOver) return;
    if (!this.running) this.start();
    this.blasts.push({ x: tx, y: ty, r: 4, maxR: 44, grow: true });
    sfx.shoot();
  }
  onPointer(x, y, type) { this.cross = { x, y }; if (type === 'down') this.launch(x, y); }
  onAction(act, down) {
    super.onAction(act, down);
    if (act === 'action' && down) this.launch(this.cross.x, this.cross.y);
  }
  update() {
    this.tick++;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) this.cross.x = Math.max(10, this.cross.x - 6);
    if (this.keys.arrowright || this.keys.d || this.keys.right) this.cross.x = Math.min(W - 10, this.cross.x + 6);
    if (this.keys.arrowup || this.keys.w || this.keys.up) this.cross.y = Math.max(10, this.cross.y - 6);
    if (this.keys.arrowdown || this.keys.s || this.keys.down) this.cross.y = Math.min(H - 30, this.cross.y + 6);
    if (this.keys[' ']) { this.keys[' '] = false; this.launch(this.cross.x, this.cross.y); }

    const rate = Math.max(32, 85 - Math.floor(this.score / 50) * 4);
    if (this.tick % rate === 0) {
      const alive = this.cities.filter(c => c.alive);
      if (alive.length) {
        const tgt = alive[Math.floor(Math.random() * alive.length)];
        const sx = 20 + Math.random() * (W - 40);
        const spd = 1.1 + Math.min(1.6, this.score / 600);
        const ang = Math.atan2(H - 22 - 0, tgt.x - sx);
        this.missiles.push({ sx, sy: 0, x: sx, y: 0, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, tgt });
      }
    }
    for (const b of this.blasts) {
      if (b.grow) { b.r += 2.6; if (b.r >= b.maxR) b.grow = false; }
      else b.r -= 1.6;
    }
    this.blasts = this.blasts.filter(b => b.r > 0);

    for (const m of this.missiles) {
      m.x += m.vx; m.y += m.vy;
      if (this.blasts.some(b => Math.hypot(b.x - m.x, b.y - m.y) < b.r)) {
        m.dead = true; this.score += 25; sfx.coin(); this.fx.burst(m.x, m.y, 8, 2.5);
        this.hud(`CIUDADES ${this.cities.filter(c => c.alive).length}/4`);
      } else if (m.y >= H - 22) {
        m.dead = true; m.tgt.alive = false; sfx.hit(); this.fx.burst(m.x, m.y, 16, 3.5);
        const left = this.cities.filter(c => c.alive).length;
        this.hud(`CIUDADES ${left}/4`);
        if (left === 0) { this.gameOver = true; this.running = false; sfx.over(); }
      }
    }
    this.missiles = this.missiles.filter(m => !m.dead);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, H - 20); ctx.lineTo(W, H - 20); ctx.stroke();
    for (const c of this.cities) if (c.alive) {
      ctx.fillStyle = pal.ink; ctx.fillRect(c.x - 16, H - 36, 10, 16); ctx.fillRect(c.x - 4, H - 44, 10, 24); ctx.fillRect(c.x + 8, H - 32, 10, 12);
    }
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 1.5;
    for (const m of this.missiles) { ctx.beginPath(); ctx.moveTo(m.sx, m.sy); ctx.lineTo(m.x, m.y); ctx.stroke(); ctx.fillStyle = pal.ink; ctx.fillRect(m.x - 2, m.y - 2, 4, 4); }
    for (const b of this.blasts) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.stroke(); }
    // Mira
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(this.cross.x - 8, this.cross.y); ctx.lineTo(this.cross.x + 8, this.cross.y); ctx.moveTo(this.cross.x, this.cross.y - 8); ctx.lineTo(this.cross.x, this.cross.y + 8); ctx.stroke();
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'CIUDADES DESTRUIDAS' : this.paused ? 'PAUSA' : 'MISSILE DEFENSE', 'Haz click / toca en el cielo para detonar interceptores');
  }
}

// ============================================================================
// 14. DODGE STORM (Bullet-Hell Arena + Dash)
// ============================================================================
export class DodgeStormGame extends BaseArc {
  constructor(canvas, onHud) { super('dodge', 'DODGE STORM', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.tick = 0;
    this.p = { x: W / 2, y: H / 2, r: 8, dash: 0, cd: 0 };
    this.bullets = []; this.orb = this.randOrb();
    this.hud('DASH LISTO'); this.draw();
  }
  randOrb() { return { x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80) }; }
  dash() { if (this.p.cd <= 0) { this.p.dash = 14; this.p.cd = 75; sfx.jump(); } }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) this.dash(); }
  update() {
    this.tick++;
    const p = this.p;
    if (p.dash > 0) p.dash--;
    if (p.cd > 0) p.cd--;
    if (this.keys[' '] || this.keys.action) this.dash();
    const spd = p.dash > 0 ? 7.5 : 4.2;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) p.x -= spd;
    if (this.keys.arrowright || this.keys.d || this.keys.right) p.x += spd;
    if (this.keys.arrowup || this.keys.w || this.keys.up) p.y -= spd;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) p.y += spd;
    p.x = Math.max(12, Math.min(W - 12, p.x)); p.y = Math.max(12, Math.min(H - 12, p.y));

    if (this.tick % Math.max(10, 26 - Math.floor(this.score / 80)) === 0) {
      const side = Math.floor(Math.random() * 4);
      const sx = side === 0 ? 0 : side === 1 ? W : Math.random() * W;
      const sy = side === 2 ? 0 : side === 3 ? H : Math.random() * H;
      const ang = Math.atan2(p.y - sy, p.x - sx) + (Math.random() - 0.5) * 0.4;
      const sp = 2.4 + Math.random() * 1.8;
      this.bullets.push({ x: sx, y: sy, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp });
    }
    if (Math.hypot(p.x - this.orb.x, p.y - this.orb.y) < 18) {
      this.score += 50; sfx.coin(); this.fx.burst(this.orb.x, this.orb.y, 10, 2.8); this.orb = this.randOrb();
    }
    if (this.tick % 30 === 0) { this.score += 5; this.hud(p.cd > 0 ? `DASH ${Math.ceil(p.cd / 15)}s` : 'DASH LISTO'); }
    for (const b of this.bullets) {
      b.x += b.vx; b.y += b.vy;
      if (p.dash <= 0 && Math.hypot(b.x - p.x, b.y - p.y) < p.r + 4) { this.gameOver = true; this.running = false; sfx.over(); }
    }
    this.bullets = this.bullets.filter(b => b.x > -20 && b.x < W + 20 && b.y > -20 && b.y < H + 20);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(this.orb.x, this.orb.y, 8, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = pal.ink;
    for (const b of this.bullets) ctx.fillRect(b.x - 3, b.y - 3, 6, 6);
    ctx.beginPath(); ctx.arc(this.p.x, this.p.y, this.p.r, 0, Math.PI * 2);
    if (this.p.dash > 0) ctx.stroke(); else ctx.fill();
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'IMPACTO' : this.paused ? 'PAUSA' : 'DODGE STORM', 'Flechas / WASD esquivar · Espacio = Dash invulnerable');
  }
}
