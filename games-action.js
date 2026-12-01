// LUNAA Arcade — Juegos 1 a 7 (Acción & Plataformas)
import { getPalette, sfx, ParticlePool, drawOverlay, saveHi, loadHi, rectOverlap } from './games-sfx.js';

const W = 640, H = 360;

class BaseGame {
  constructor(id, title, canvas, onHud) {
    this.id = id;
    this.title = title;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHud = onHud;
    this.running = false;
    this.paused = false;
    this.gameOver = false;
    this.score = 0;
    this.high = loadHi(id);
    this.raf = null;
    this.fx = new ParticlePool();
    this.shake = 0;
    this.keys = {};
  }
  hud(meta = '') {
    this.high = saveHi(this.id, this.score);
    this.onHud({ id: this.id, title: this.title, score: this.score, high: this.high, meta });
  }
  start() {
    if (this.gameOver) this.reset(true);
    this.running = true;
    this.paused = false;
    cancelAnimationFrame(this.raf);
    this.loop();
  }
  togglePause() {
    if (!this.running) return this.start();
    this.paused = !this.paused;
    if (!this.paused) this.loop();
    else this.draw();
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  onKey(k, down) { this.keys[k] = down; }
  onAction(act, down) { this.keys[act] = down; }
  onPointer() {}
  applySensor() {}
  loop() {
    if (!this.running || this.paused) return;
    if (this.shake > 0) this.shake -= 1;
    this.update();
    this.fx.update();
    this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }
}

// ============================================================================
// 01. LUNA BROS (Plataformas estilo Mario Bros)
// ============================================================================
export class LunaBrosGame extends BaseGame {
  constructor(canvas, onHud) { super('mario', 'LUNA BROS', canvas, onHud); this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.level = 1; this.gameOver = false; }
    this.groundY = 304; this.levelW = 2400; this.camX = 0; this.invuln = 0;
    this.player = { x: 56, y: this.groundY - 28, w: 22, h: 28, vx: 0, vy: 0, onGround: false, facing: 1, walk: 0 };
    this.pits = [{ x: 470, w: 72 }, { x: 1030, w: 84 }, { x: 1620, w: 88 }];
    this.blocks = [
      { x: 220, y: 220, w: 28, h: 28, type: 'q', used: false },
      { x: 248, y: 220, w: 28, h: 28, type: 'b' },
      { x: 276, y: 220, w: 28, h: 28, type: 'q', used: false },
      { x: 304, y: 220, w: 28, h: 28, type: 'b' },
      { x: 440, y: 210, w: 120, h: 22, type: 'b' },
      { x: 640, y: 182, w: 28, h: 28, type: 'q', used: false },
      { x: 668, y: 182, w: 56, h: 28, type: 'b' },
      { x: 860, y: 224, w: 96, h: 24, type: 'b' },
      { x: 1000, y: 180, w: 130, h: 22, type: 'b' },
      { x: 1052, y: 118, w: 28, h: 28, type: 'q', used: false },
      { x: 1310, y: 216, w: 28, h: 28, type: 'q', used: false },
      { x: 1338, y: 216, w: 84, h: 28, type: 'b' },
      { x: 1580, y: 202, w: 150, h: 22, type: 'b' },
      { x: 1850, y: 224, w: 112, h: 24, type: 'b' },
      { x: 1990, y: 168, w: 28, h: 28, type: 'q', used: false }
    ];
    this.pipes = [
      { x: 380, y: this.groundY - 46, w: 42, h: 46 },
      { x: 760, y: this.groundY - 62, w: 46, h: 62 },
      { x: 1200, y: this.groundY - 52, w: 44, h: 52 },
      { x: 1770, y: this.groundY - 64, w: 46, h: 64 }
    ];
    this.coins = [[234,180],[262,180],[290,180],[480,170],[510,170],[540,170],[680,144],[708,144],[900,184],[1040,142],[1072,142],[1352,176],[1380,176],[1625,162],[1655,162],[1685,162],[1890,184],[1920,184],[2080,254],[2110,254]].map(([x,y])=>({x,y,taken:false}));
    const spd = 1.2 + (this.level - 1) * 0.25;
    this.enemies = [
      { x: 330, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 160, maxX: 370, alive: true },
      { x: 640, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 550, maxX: 750, alive: true },
      { x: 920, y: this.groundY - 22, w: 22, h: 22, vx: spd, minX: 815, maxX: 1015, alive: true },
      { x: 1380, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 1255, maxX: 1595, alive: true },
      { x: 1930, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 1825, maxX: 2140, alive: true }
    ];
    this.flagX = 2240;
    this.hud(`NV ${this.level} · VIDAS ${this.lives}`);
    this.draw();
  }
  onAction(act, down) {
    super.onAction(act, down);
    if ((act === 'action' || act === 'up') && down) {
      if (!this.running && !this.gameOver) this.start();
      if (this.player.onGround) { this.player.vy = -11; this.player.onGround = false; sfx.jump(); }
    }
  }
  applySensor(beta, gamma, gForce) {
    if (!this.running) return;
    this.keys.left = gamma < -12;
    this.keys.right = gamma > 12;
    if (gForce > 1.75 && this.player.onGround) { this.player.vy = -11; this.player.onGround = false; sfx.jump(); }
  }
  hurt() {
    if (this.invuln > 0) return;
    this.lives -= 1; this.shake = 10; sfx.hit();
    if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); this.hud('FIN'); this.draw(); return; }
    this.invuln = 80; this.player.x = Math.max(40, this.player.x - 90); this.player.y = 120; this.player.vx = 0; this.player.vy = 0;
    this.hud(`NV ${this.level} · VIDAS ${this.lives}`);
  }
  update() {
    const p = this.player;
    const left = this.keys.arrowleft || this.keys.a || this.keys.left;
    const right = this.keys.arrowright || this.keys.d || this.keys.right;
    const jump = this.keys.arrowup || this.keys.w || this.keys[' '] || this.keys.up || this.keys.action;
    if (left) { p.vx = Math.max(-4.4, p.vx - 0.65); p.facing = -1; p.walk += 0.22; }
    else if (right) { p.vx = Math.min(4.4, p.vx + 0.65); p.facing = 1; p.walk += 0.22; }
    else { p.vx *= 0.78; if (Math.abs(p.vx) < 0.1) p.vx = 0; }
    if (jump && p.onGround) { p.vy = -11; p.onGround = false; sfx.jump(); }
    p.vy = Math.min(13, p.vy + 0.54);
    p.x = Math.max(0, Math.min(this.levelW - p.w, p.x + p.vx));
    const solids = [...this.blocks, ...this.pipes];
    for (const s of solids) if (rectOverlap(p, s)) { p.x = p.vx > 0 ? s.x - p.w : s.x + s.w; p.vx = 0; }
    p.y += p.vy; p.onGround = false;
    for (const s of solids) {
      if (rectOverlap(p, s)) {
        if (p.vy > 0) { p.y = s.y - p.h; p.vy = 0; p.onGround = true; }
        else if (p.vy < 0) {
          p.y = s.y + s.h; p.vy = 1.2;
          if (s.type === 'q' && !s.used) { s.used = true; this.score += 100; sfx.coin(); this.fx.text(s.x + 4, s.y - 8, '+100'); this.fx.burst(s.x + 14, s.y, 8, 2.5); this.hud(`NV ${this.level} · VIDAS ${this.lives}`); }
        }
      }
    }
    const overPit = this.pits.some(pit => p.x + p.w / 2 > pit.x + 4 && p.x + p.w / 2 < pit.x + pit.w - 4);
    if (!overPit && p.y + p.h >= this.groundY && p.vy >= 0 && p.y < this.groundY) { p.y = this.groundY - p.h; p.vy = 0; p.onGround = true; }
    if (p.y > H + 30) this.hurt();
    for (const c of this.coins) if (!c.taken && Math.hypot(p.x + p.w / 2 - c.x, p.y + p.h / 2 - c.y) < 18) { c.taken = true; this.score += 50; sfx.coin(); this.fx.text(c.x - 8, c.y - 8, '+50'); this.hud(`NV ${this.level} · VIDAS ${this.lives}`); }
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.x += e.vx; if (e.x <= e.minX || e.x + e.w >= e.maxX) e.vx *= -1;
      if (rectOverlap(p, e)) {
        if (p.vy > 0 && p.y + p.h - p.vy <= e.y + 10) { e.alive = false; p.vy = -7.5; this.score += 150; sfx.clear(); this.fx.burst(e.x + 10, e.y + 10, 12, 3); this.fx.text(e.x, e.y - 8, '+150'); this.hud(`NV ${this.level} · VIDAS ${this.lives}`); }
        else this.hurt();
      }
    }
    if (p.x + p.w >= this.flagX) { this.score += 500; this.level += 1; sfx.clear(); this.reset(false); }
    if (this.invuln > 0) this.invuln -= 1;
    this.camX += (Math.max(0, Math.min(this.levelW - W, p.x - W * 0.36)) - this.camX) * 0.14;
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    const sx = this.shake ? (Math.random() - 0.5) * 6 : 0;
    ctx.save(); ctx.translate(-Math.floor(this.camX) + sx, 0);
    // Suelo
    ctx.fillStyle = pal.ink; let cur = 0;
    for (const pit of [...this.pits, { x: this.levelW, w: 0 }]) {
      const sw = pit.x - cur;
      if (sw > 0) {
        ctx.fillRect(cur, this.groundY, sw, 4);
        ctx.strokeStyle = pal.muted; ctx.strokeRect(cur, this.groundY + 4, sw, H - this.groundY);
        for (let bx = cur; bx < cur + sw; bx += 28) { ctx.beginPath(); ctx.moveTo(bx, this.groundY + 4); ctx.lineTo(bx, H); ctx.stroke(); }
      }
      cur = pit.x + pit.w;
    }
    for (const b of this.blocks) {
      ctx.fillStyle = b.type === 'q' && !b.used ? pal.ink : pal.bg;
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.8; ctx.strokeRect(b.x, b.y, b.w, b.h);
      if (b.type === 'q') { ctx.fillStyle = b.used ? pal.muted : pal.inv; ctx.font = 'bold 15px IBM Plex Mono, monospace'; ctx.fillText(b.used ? '·' : '?', b.x + 9, b.y + 19); }
    }
    for (const pi of this.pipes) {
      ctx.fillStyle = pal.bg; ctx.fillRect(pi.x, pi.y, pi.w, pi.h);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(pi.x, pi.y, pi.w, pi.h);
      ctx.fillStyle = pal.ink; ctx.fillRect(pi.x - 4, pi.y, pi.w + 8, 12);
    }
    for (const c of this.coins) if (!c.taken) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(c.x, c.y, 7, 0, Math.PI * 2); ctx.stroke(); ctx.fillStyle = pal.ink; ctx.fillRect(c.x - 1, c.y - 3, 2, 6); }
    for (const e of this.enemies) if (e.alive) { ctx.fillStyle = pal.ink; ctx.fillRect(e.x, e.y + 4, e.w, e.h - 4); ctx.fillRect(e.x + 3, e.y, e.w - 6, 6); ctx.fillStyle = pal.inv; ctx.fillRect(e.x + 4, e.y + 8, 4, 4); ctx.fillRect(e.x + e.w - 8, e.y + 8, 4, 4); }
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(this.flagX, this.groundY); ctx.lineTo(this.flagX, this.groundY - 140); ctx.stroke();
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.moveTo(this.flagX, this.groundY - 140); ctx.lineTo(this.flagX + 34, this.groundY - 126); ctx.lineTo(this.flagX, this.groundY - 112); ctx.closePath(); ctx.fill();
    const p = this.player;
    if (this.invuln === 0 || Math.floor(this.invuln / 5) % 2 === 0) {
      ctx.fillStyle = pal.ink; ctx.fillRect(p.x + 2, p.y, p.w - 4, 6); ctx.fillRect(p.facing > 0 ? p.x + 6 : p.x - 2, p.y + 3, p.w - 4, 3);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(p.x + 3, p.y + 6, p.w - 6, 10); ctx.fillRect(p.x + 2, p.y + 16, p.w - 4, 8);
      const st = p.onGround ? Math.sin(p.walk) * 3 : 2;
      ctx.fillRect(p.x + 3, p.y + 24, 6, 4 + Math.max(0, st)); ctx.fillRect(p.x + p.w - 9, p.y + 24, 6, 4 + Math.max(0, -st));
    }
    this.fx.draw(ctx, pal);
    ctx.restore();
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'LUNA BROS', 'Flechas / WASD + Espacio para saltar');
  }
}

// ============================================================================
// 02. SNAKE NEO (Con fruta bonus y obstáculos)
// ============================================================================
export class SnakeNeoGame extends BaseGame {
  constructor(canvas, onHud) { super('snake', 'SNAKE NEO', canvas, onHud); this.cell = 20; this.cols = 32; this.rows = 18; this.reset(true); }
  reset() {
    this.score = 0; this.gameOver = false; this.tickAcc = 0; this.stepMs = 115; this.lastTs = 0;
    this.snake = [{ x: 10, y: 9 }, { x: 9, y: 9 }, { x: 8, y: 9 }];
    this.dir = { x: 1, y: 0 }; this.nextDir = { x: 1, y: 0 };
    this.obstacles = []; this.bonus = null; this.spawnFood();
    this.hud('LARGO 3'); this.draw();
  }
  freeCell() {
    let pt;
    do { pt = { x: Math.floor(Math.random() * this.cols), y: Math.floor(Math.random() * this.rows) }; }
    while (this.snake.some(s => s.x === pt.x && s.y === pt.y) || this.obstacles.some(o => o.x === pt.x && o.y === pt.y));
    return pt;
  }
  spawnFood() { this.food = this.freeCell(); }
  setDir(dx, dy) {
    if (dx === -this.dir.x && dy === -this.dir.y) return;
    this.nextDir = { x: dx, y: dy };
    if (!this.running && !this.gameOver) this.start();
  }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowup' || k === 'w') this.setDir(0, -1);
    if (k === 'arrowdown' || k === 's') this.setDir(0, 1);
    if (k === 'arrowleft' || k === 'a') this.setDir(-1, 0);
    if (k === 'arrowright' || k === 'd') this.setDir(1, 0);
  }
  onAction(act, down) {
    if (!down) return;
    if (act === 'up') this.setDir(0, -1);
    if (act === 'down') this.setDir(0, 1);
    if (act === 'left') this.setDir(-1, 0);
    if (act === 'right') this.setDir(1, 0);
  }
  applySensor(beta, gamma) {
    if (!this.running) return;
    if (Math.abs(gamma) > Math.abs(beta) && Math.abs(gamma) > 16) this.setDir(gamma > 0 ? 1 : -1, 0);
    else if (Math.abs(beta) > 16) this.setDir(0, beta > 0 ? 1 : -1);
  }
  update() {
    const now = performance.now();
    if (!this.lastTs) this.lastTs = now;
    this.tickAcc += now - this.lastTs; this.lastTs = now;
    if (this.tickAcc < this.stepMs) return;
    this.tickAcc = 0;
    this.dir = this.nextDir;
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };
    if (head.x < 0 || head.x >= this.cols || head.y < 0 || head.y >= this.rows ||
      this.snake.some(s => s.x === head.x && s.y === head.y) ||
      this.obstacles.some(o => o.x === head.x && o.y === head.y)) {
      this.gameOver = true; this.running = false; sfx.over(); this.draw(); return;
    }
    this.snake.unshift(head);
    if (head.x === this.food.x && head.y === this.food.y) {
      this.score += 10; sfx.coin();
      this.fx.burst(head.x * 20 + 10, head.y * 20 + 10, 10, 2.5);
      this.stepMs = Math.max(58, this.stepMs - 2.5);
      this.spawnFood();
      if (this.score % 50 === 0 && !this.bonus) this.bonus = { ...this.freeCell(), ttl: 60 };
      if (this.score % 80 === 0 && this.obstacles.length < 10) this.obstacles.push(this.freeCell());
      this.hud(`LARGO ${this.snake.length}`);
    } else if (this.bonus && head.x === this.bonus.x && head.y === this.bonus.y) {
      this.score += 30; sfx.clear(); this.fx.text(head.x * 20, head.y * 20, '+30'); this.bonus = null;
      this.hud(`LARGO ${this.snake.length}`);
    } else {
      this.snake.pop();
    }
    if (this.bonus) { this.bonus.ttl -= 1; if (this.bonus.ttl <= 0) this.bonus = null; }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), c = this.cell;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += c) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += c) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    // Obstáculos
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 2;
    for (const o of this.obstacles) {
      ctx.strokeRect(o.x * c + 2, o.y * c + 2, c - 4, c - 4);
      ctx.beginPath(); ctx.moveTo(o.x * c + 3, o.y * c + 3); ctx.lineTo(o.x * c + c - 3, o.y * c + c - 3); ctx.stroke();
    }
    // Comida
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
    ctx.strokeRect(this.food.x * c + 3, this.food.y * c + 3, c - 6, c - 6);
    ctx.fillStyle = pal.ink; ctx.fillRect(this.food.x * c + 7, this.food.y * c + 7, c - 14, c - 14);
    if (this.bonus) {
      const bx = this.bonus.x * c + 10, by = this.bonus.y * c + 10;
      ctx.beginPath(); ctx.moveTo(bx, by - 8); ctx.lineTo(bx + 8, by); ctx.lineTo(bx, by + 8); ctx.lineTo(bx - 8, by); ctx.closePath(); ctx.fill();
    }
    this.snake.forEach((s, i) => {
      ctx.fillStyle = i === 0 ? pal.ink : pal.muted;
      ctx.fillRect(s.x * c + 2, s.y * c + 2, c - 4, c - 4);
      if (i === 0) { ctx.fillStyle = pal.inv; ctx.fillRect(s.x * c + 6, s.y * c + 6, 3, 3); ctx.fillRect(s.x * c + 11, s.y * c + 6, 3, 3); }
    });
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'SNAKE NEO', 'Flechas / WASD / D-Pad o Giroscopio');
  }
}

// ============================================================================
// 03. SPACE INVADERS
// ============================================================================
export class SpaceInvadersGame extends BaseGame {
  constructor(canvas, onHud) { super('invaders', 'SPACE INVADERS', canvas, onHud); this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.wave = 1; this.gameOver = false; }
    this.ship = { x: W / 2 - 16, y: H - 34, w: 32, h: 14 };
    this.bullets = []; this.ebullets = []; this.cd = 0;
    this.aliens = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 9; c++) {
        this.aliens.push({ x: 70 + c * 52, y: 44 + r * 34, w: 26, h: 18, alive: true, row: r });
      }
    }
    this.adir = 1; this.aspeed = 0.7 + this.wave * 0.22;
    this.shields = [110, 240, 370, 500].map(x => ({ x, y: H - 82, w: 48, h: 18, hp: 6 }));
    this.ufo = null; this.tick = 0;
    this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`); this.draw();
  }
  shoot() {
    if (this.cd <= 0) { this.bullets.push({ x: this.ship.x + 15, y: this.ship.y - 6, vy: -7.5 }); this.cd = 14; sfx.shoot(); }
  }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running) this.start(); this.shoot(); } }
  update() {
    this.tick++;
    if (this.cd > 0) this.cd--;
    const left = this.keys.arrowleft || this.keys.a || this.keys.left;
    const right = this.keys.arrowright || this.keys.d || this.keys.right;
    const fire = this.keys[' '] || this.keys.arrowup || this.keys.w || this.keys.action;
    if (left) this.ship.x = Math.max(12, this.ship.x - 5);
    if (right) this.ship.x = Math.min(W - this.ship.w - 12, this.ship.x + 5);
    if (fire) this.shoot();

    // UFO ocasional
    if (!this.ufo && this.tick % 420 === 0) this.ufo = { x: -40, y: 18, w: 34, h: 12, vx: 2.3 };
    if (this.ufo) { this.ufo.x += this.ufo.vx; if (this.ufo.x > W + 40) this.ufo = null; }

    // Movimiento alienígenas
    let edge = false;
    const alive = this.aliens.filter(a => a.alive);
    if (!alive.length) { this.wave++; sfx.clear(); this.reset(false); return; }
    const speed = this.aspeed + (36 - alive.length) * 0.04;
    for (const a of alive) {
      a.x += this.adir * speed;
      if (a.x < 14 || a.x + a.w > W - 14) edge = true;
      if (a.y + a.h >= this.ship.y) { this.gameOver = true; this.running = false; sfx.over(); this.draw(); return; }
    }
    if (edge) { this.adir *= -1; for (const a of alive) a.y += 14; }

    // Disparo enemigo
    if (Math.random() < 0.02 + this.wave * 0.005) {
      const shooter = alive[Math.floor(Math.random() * alive.length)];
      this.ebullets.push({ x: shooter.x + shooter.w / 2, y: shooter.y + shooter.h, vy: 3.6 });
    }

    // Balas del jugador
    for (const b of this.bullets) {
      b.y += b.vy;
      if (this.ufo && rectOverlap({ x: b.x - 2, y: b.y, w: 4, h: 8 }, this.ufo)) {
        this.score += 200; b.y = -99; this.fx.burst(this.ufo.x + 16, this.ufo.y + 6, 16, 3.5); this.fx.text(this.ufo.x, this.ufo.y + 12, '+200'); this.ufo = null; sfx.clear(); this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`);
      }
      for (const a of alive) {
        if (rectOverlap({ x: b.x - 2, y: b.y, w: 4, h: 8 }, a)) {
          a.alive = false; b.y = -99; this.score += (4 - a.row) * 10; sfx.hit(); this.fx.burst(a.x + 13, a.y + 9, 8, 2.5); this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`); break;
        }
      }
      for (const sh of this.shields) if (sh.hp > 0 && rectOverlap({ x: b.x - 2, y: b.y, w: 4, h: 8 }, sh)) { sh.hp--; b.y = -99; }
    }
    this.bullets = this.bullets.filter(b => b.y > -20);

    // Balas enemigas
    for (const b of this.ebullets) {
      b.y += b.vy;
      for (const sh of this.shields) if (sh.hp > 0 && rectOverlap({ x: b.x - 2, y: b.y, w: 4, h: 8 }, sh)) { sh.hp--; b.y = H + 99; }
      if (rectOverlap({ x: b.x - 2, y: b.y, w: 4, h: 8 }, this.ship)) {
        b.y = H + 99; this.lives--; this.shake = 10; sfx.hit(); this.fx.burst(this.ship.x + 16, this.ship.y, 14, 3);
        if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
        this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`);
      }
    }
    this.ebullets = this.ebullets.filter(b => b.y < H + 20);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.save();
    if (this.shake) ctx.translate((Math.random() - 0.5) * 6, (Math.random() - 0.5) * 4);
    // Escudos
    for (const sh of this.shields) if (sh.hp > 0) {
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(sh.x, sh.y, sh.w, sh.h);
      ctx.fillStyle = pal.muted; ctx.fillRect(sh.x + 2, sh.y + 2, ((sh.w - 4) * sh.hp) / 6, sh.h - 4);
    }
    // Aliens
    for (const a of this.aliens) if (a.alive) {
      ctx.fillStyle = pal.ink;
      ctx.fillRect(a.x + 4, a.y + 2, a.w - 8, a.h - 6);
      ctx.fillRect(a.x, a.y + 6, a.w, 6);
      const leg = Math.floor(this.tick / 16) % 2 ? 0 : 4;
      ctx.fillRect(a.x + 2 + leg, a.y + 12, 4, 5); ctx.fillRect(a.x + a.w - 6 - leg, a.y + 12, 4, 5);
      ctx.fillStyle = pal.inv; ctx.fillRect(a.x + 7, a.y + 6, 3, 3); ctx.fillRect(a.x + a.w - 10, a.y + 6, 3, 3);
    }
    if (this.ufo) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(this.ufo.x, this.ufo.y, this.ufo.w, this.ufo.h); ctx.fillStyle = pal.ink; ctx.fillRect(this.ufo.x + 8, this.ufo.y - 4, 18, 4); }
    // Nave
    ctx.fillStyle = pal.ink;
    ctx.fillRect(this.ship.x, this.ship.y + 6, this.ship.w, 8);
    ctx.fillRect(this.ship.x + 12, this.ship.y, 8, 6);
    // Balas
    for (const b of this.bullets) ctx.fillRect(b.x - 1, b.y, 3, 9);
    ctx.fillStyle = pal.muted;
    for (const b of this.ebullets) ctx.fillRect(b.x - 1, b.y, 3, 9);
    this.fx.draw(ctx, pal);
    ctx.restore();
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'SPACE INVADERS', '← → para mover · Espacio para disparar');
  }
}

// ============================================================================
// 04. ASTEROIDS VECTOR
// ============================================================================
export class AsteroidsGame extends BaseGame {
  constructor(canvas, onHud) { super('asteroids', 'ASTEROIDS VECTOR', canvas, onHud); this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.wave = 1; this.gameOver = false; }
    this.ship = { x: W / 2, y: H / 2, vx: 0, vy: 0, a: -Math.PI / 2, inv: 70 };
    this.bullets = []; this.cd = 0; this.rocks = [];
    for (let i = 0; i < 4 + this.wave; i++) this.spawnRock(3);
    this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`); this.draw();
  }
  spawnRock(size, x, y) {
    if (x == null) {
      do { x = Math.random() * W; y = Math.random() * H; } while (Math.hypot(x - W / 2, y - H / 2) < 120);
    }
    const r = size === 3 ? 28 : size === 2 ? 17 : 10;
    const ang = Math.random() * Math.PI * 2;
    const sp = (4 - size) * 0.75 + Math.random() * 0.9;
    const pts = Array.from({ length: 8 }, (_, i) => {
      const a = (i / 8) * Math.PI * 2;
      const rr = r * (0.75 + Math.random() * 0.35);
      return [Math.cos(a) * rr, Math.sin(a) * rr];
    });
    this.rocks.push({ x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, r, size, pts, rot: 0, vr: (Math.random() - 0.5) * 0.04 });
  }
  fire() {
    if (this.cd <= 0) {
      this.bullets.push({ x: this.ship.x + Math.cos(this.ship.a) * 14, y: this.ship.y + Math.sin(this.ship.a) * 14, vx: Math.cos(this.ship.a) * 7.5 + this.ship.vx * 0.3, vy: Math.sin(this.ship.a) * 7.5 + this.ship.vy * 0.3, life: 45 });
      this.cd = 12; sfx.shoot();
    }
  }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running) this.start(); this.fire(); } }
  update() {
    const s = this.ship;
    if (this.cd > 0) this.cd--;
    if (s.inv > 0) s.inv--;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) s.a -= 0.075;
    if (this.keys.arrowright || this.keys.d || this.keys.right) s.a += 0.075;
    if (this.keys.arrowup || this.keys.w || this.keys.up) { s.vx += Math.cos(s.a) * 0.22; s.vy += Math.sin(s.a) * 0.22; }
    if (this.keys[' '] || this.keys.action) this.fire();
    s.vx *= 0.985; s.vy *= 0.985;
    s.x = (s.x + s.vx + W) % W; s.y = (s.y + s.vy + H) % H;
    for (const b of this.bullets) { b.x = (b.x + b.vx + W) % W; b.y = (b.y + b.vy + H) % H; b.life--; }
    this.bullets = this.bullets.filter(b => b.life > 0);
    const nextRocks = [];
    for (const r of this.rocks) {
      r.x = (r.x + r.vx + W) % W; r.y = (r.y + r.vy + H) % H; r.rot += r.vr;
      let hit = false;
      for (const b of this.bullets) {
        if (Math.hypot(b.x - r.x, b.y - r.y) < r.r) {
          hit = true; b.life = 0; this.score += r.size * 25; sfx.hit(); this.fx.burst(r.x, r.y, 10, 3);
          if (r.size > 1) { this.spawnRock(r.size - 1, r.x, r.y); this.spawnRock(r.size - 1, r.x, r.y); }
          this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`); break;
        }
      }
      if (!hit) {
        nextRocks.push(r);
        if (s.inv <= 0 && Math.hypot(s.x - r.x, s.y - r.y) < r.r + 10) {
          this.lives--; this.shake = 12; sfx.hit(); this.fx.burst(s.x, s.y, 16, 3.5);
          s.x = W / 2; s.y = H / 2; s.vx = 0; s.vy = 0; s.inv = 90;
          if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
          this.hud(`OLEADA ${this.wave} · VIDAS ${this.lives}`);
        }
      }
    }
    this.rocks = nextRocks;
    if (!this.rocks.length) { this.wave++; sfx.clear(); this.reset(false); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.6;
    for (const r of this.rocks) {
      ctx.save(); ctx.translate(r.x, r.y); ctx.rotate(r.rot);
      ctx.beginPath(); r.pts.forEach(([px, py], i) => i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    const s = this.ship;
    if (s.inv === 0 || Math.floor(s.inv / 5) % 2 === 0) {
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(s.a);
      ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-10, -9); ctx.lineTo(-6, 0); ctx.lineTo(-10, 9); ctx.closePath(); ctx.stroke();
      ctx.restore();
    }
    ctx.fillStyle = pal.ink;
    for (const b of this.bullets) ctx.fillRect(b.x - 1.5, b.y - 1.5, 3, 3);
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'ASTEROIDS VECTOR', '← → girar · ↑ impulsar · Espacio disparar');
  }
}

// ============================================================================
// 05. BREAKOUT DX (Ladrillos blindados + Power-ups)
// ============================================================================
export class BreakoutGame extends BaseGame {
  constructor(canvas, onHud) { super('breakout', 'BREAKOUT DX', canvas, onHud); this.reset(true); }
  reset(full = true) {
    if (full) { this.score = 0; this.lives = 3; this.level = 1; this.gameOver = false; }
    this.pad = { x: W / 2 - 48, y: H - 26, w: 96, h: 10 };
    this.balls = [{ x: W / 2, y: H - 42, vx: 3.4, vy: -4.2, r: 6 }];
    this.powers = [];
    this.bricks = [];
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < 10; c++) {
        this.bricks.push({ x: 24 + c * 60, y: 36 + r * 22, w: 54, h: 16, hp: r < 2 ? 2 : 1 });
      }
    }
    this.hud(`NV ${this.level} · VIDAS ${this.lives}`); this.draw();
  }
  onPointer(x) { this.pad.x = Math.max(8, Math.min(W - this.pad.w - 8, x - this.pad.w / 2)); }
  update() {
    if (this.keys.arrowleft || this.keys.a || this.keys.left) this.pad.x = Math.max(8, this.pad.x - 7);
    if (this.keys.arrowright || this.keys.d || this.keys.right) this.pad.x = Math.min(W - this.pad.w - 8, this.pad.x + 7);
    for (const b of this.balls) {
      b.x += b.vx; b.y += b.vy;
      if (b.x - b.r < 0 || b.x + b.r > W) { b.vx *= -1; sfx.step(); }
      if (b.y - b.r < 0) { b.vy *= -1; sfx.step(); }
      if (b.vy > 0 && b.x > this.pad.x && b.x < this.pad.x + this.pad.w && b.y + b.r >= this.pad.y && b.y - b.r <= this.pad.y + this.pad.h) {
        const hit = (b.x - (this.pad.x + this.pad.w / 2)) / (this.pad.w / 2);
        b.vx = hit * 5.6; b.vy = -Math.max(3.6, Math.abs(b.vy)); sfx.jump();
      }
      for (const br of this.bricks) {
        if (br.hp > 0 && b.x + b.r > br.x && b.x - b.r < br.x + br.w && b.y + b.r > br.y && b.y - b.r < br.y + br.h) {
          br.hp--; b.vy *= -1; this.score += 20; sfx.coin(); this.fx.burst(br.x + br.w / 2, br.y + 8, 6, 2.2);
          if (br.hp === 0 && Math.random() < 0.16) this.powers.push({ x: br.x + 20, y: br.y, type: Math.random() < 0.5 ? 'W' : 'M' });
          this.hud(`NV ${this.level} · VIDAS ${this.lives}`); break;
        }
      }
    }
    for (const p of this.powers) {
      p.y += 2.6;
      if (p.x > this.pad.x - 10 && p.x < this.pad.x + this.pad.w + 10 && p.y > this.pad.y - 8 && p.y < this.pad.y + 14) {
        p.y = H + 99; sfx.clear();
        if (p.type === 'W') this.pad.w = Math.min(150, this.pad.w + 26);
        else if (this.balls.length < 4) this.balls.push({ x: this.pad.x + this.pad.w / 2, y: this.pad.y - 12, vx: -3.2, vy: -4.2, r: 6 });
      }
    }
    this.powers = this.powers.filter(p => p.y < H + 20);
    this.balls = this.balls.filter(b => b.y < H + 15);
    if (!this.balls.length) {
      this.lives--; sfx.hit();
      if (this.lives <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
      else this.balls.push({ x: this.pad.x + this.pad.w / 2, y: this.pad.y - 14, vx: 3.4, vy: -4.2, r: 6 });
      this.hud(`NV ${this.level} · VIDAS ${this.lives}`);
    }
    if (this.bricks.every(br => br.hp <= 0)) { this.level++; sfx.clear(); this.reset(false); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    for (const br of this.bricks) if (br.hp > 0) {
      ctx.fillStyle = br.hp === 2 ? pal.ink : pal.bg;
      ctx.fillRect(br.x, br.y, br.w, br.h);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(br.x, br.y, br.w, br.h);
    }
    ctx.fillStyle = pal.ink; ctx.fillRect(this.pad.x, this.pad.y, this.pad.w, this.pad.h);
    for (const b of this.balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2); ctx.fill(); }
    for (const p of this.powers) {
      ctx.strokeStyle = pal.ink; ctx.strokeRect(p.x, p.y, 16, 16);
      ctx.font = 'bold 11px IBM Plex Mono, monospace'; ctx.fillText(p.type, p.x + 4, p.y + 12);
    }
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'BREAKOUT DX', '← → o mueve el cursor · W=Ancho · M=Multi-bola');
  }
}

// ============================================================================
// 06. FLAPPY LUNA
// ============================================================================
export class FlappyLunaGame extends BaseGame {
  constructor(canvas, onHud) { super('flappy', 'FLAPPY LUNA', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false;
    this.bird = { x: 140, y: H / 2, vy: 0, r: 10 };
    this.pipes = []; this.tick = 0;
    this.hud('MEDALLA: —'); this.draw();
  }
  flap() {
    if (this.gameOver) return;
    if (!this.running) this.start();
    this.bird.vy = -6.8; sfx.jump(); this.fx.burst(this.bird.x - 8, this.bird.y, 4, 1.8);
  }
  onKey(k, down) { if (down && (k === ' ' || k === 'arrowup' || k === 'w')) this.flap(); }
  onAction(act, down) { if (down && (act === 'action' || act === 'up')) this.flap(); }
  onPointer(x, y, type) { if (type === 'down') this.flap(); }
  update() {
    this.tick++;
    this.bird.vy = Math.min(9, this.bird.vy + 0.36);
    this.bird.y += this.bird.vy;
    if (this.tick % 92 === 0) {
      const gap = Math.max(92, 126 - this.score * 1.1);
      const top = 40 + Math.random() * (H - gap - 90);
      this.pipes.push({ x: W + 20, w: 46, top, gap, passed: false });
    }
    for (const p of this.pipes) {
      p.x -= 2.8 + Math.min(2, this.score * 0.04);
      if (!p.passed && p.x + p.w < this.bird.x) {
        p.passed = true; this.score++; sfx.coin();
        const med = this.score >= 30 ? 'PLATINO' : this.score >= 20 ? 'ORO' : this.score >= 10 ? 'PLATA' : this.score >= 5 ? 'BRONCE' : '—';
        this.hud(`MEDALLA: ${med}`);
      }
      if (this.bird.x + this.bird.r > p.x && this.bird.x - this.bird.r < p.x + p.w &&
        (this.bird.y - this.bird.r < p.top || this.bird.y + this.bird.r > p.top + p.gap)) {
        this.gameOver = true; this.running = false; sfx.over();
      }
    }
    this.pipes = this.pipes.filter(p => p.x + p.w > -20);
    if (this.bird.y < 10 || this.bird.y > H - 10) { this.gameOver = true; this.running = false; sfx.over(); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.grid; ctx.beginPath(); ctx.moveTo(0, H - 20); ctx.lineTo(W, H - 20); ctx.stroke();
    for (const p of this.pipes) {
      ctx.fillStyle = pal.bg; ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
      ctx.fillRect(p.x, 0, p.w, p.top); ctx.strokeRect(p.x, 0, p.w, p.top);
      ctx.fillRect(p.x, p.top + p.gap, p.w, H - p.top - p.gap); ctx.strokeRect(p.x, p.top + p.gap, p.w, H - p.top - p.gap);
      ctx.fillStyle = pal.ink; ctx.fillRect(p.x - 3, p.top - 10, p.w + 6, 10); ctx.fillRect(p.x - 3, p.top + p.gap, p.w + 6, 10);
    }
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(this.bird.x, this.bird.y, this.bird.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = pal.inv; ctx.fillRect(this.bird.x + 2, this.bird.y - 4, 4, 4);
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'FLAPPY LUNA', 'Espacio / ↑ / Click para volar');
  }
}

// ============================================================================
// 07. DINO HORIZON (Runner infinito con agacharse y pterodáctilos)
// ============================================================================
export class DinoHorizonGame extends BaseGame {
  constructor(canvas, onHud) { super('dino', 'DINO HORIZON', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.groundY = 292; this.speed = 5.2; this.tick = 0;
    this.dino = { x: 74, y: this.groundY - 40, w: 28, h: 40, vy: 0, onGround: true, duck: false };
    this.obs = []; this.nextObs = 55;
    this.hud('VEL 1.0x'); this.draw();
  }
  onAction(act, down) {
    super.onAction(act, down);
    if ((act === 'up' || act === 'action') && down) {
      if (!this.running && !this.gameOver) this.start();
      if (this.dino.onGround) { this.dino.vy = -12.2; this.dino.onGround = false; sfx.jump(); }
    }
  }
  update() {
    this.tick++;
    if (this.tick % 6 === 0) { this.score++; if (this.score % 100 === 0) sfx.coin(); }
    this.speed = Math.min(11.5, 5.2 + this.score * 0.006);
    const d = this.dino;
    d.duck = Boolean((this.keys.arrowdown || this.keys.s || this.keys.down) && d.onGround);
    d.h = d.duck ? 22 : 40;
    if ((this.keys[' '] || this.keys.arrowup || this.keys.w || this.keys.up || this.keys.action) && d.onGround) { d.vy = -12.2; d.onGround = false; sfx.jump(); }
    d.vy += 0.65; d.y += d.vy;
    if (d.y + d.h >= this.groundY) { d.y = this.groundY - d.h; d.vy = 0; d.onGround = true; }
    this.nextObs--;
    if (this.nextObs <= 0) {
      const bird = this.score > 40 && Math.random() < 0.35;
      if (bird) this.obs.push({ x: W + 20, y: this.groundY - (Math.random() < 0.5 ? 56 : 32), w: 32, h: 18, type: 'bird' });
      else { const h = 28 + Math.floor(Math.random() * 20); this.obs.push({ x: W + 20, y: this.groundY - h, w: 18 + Math.floor(Math.random() * 14), h, type: 'cactus' }); }
      this.nextObs = Math.max(36, 78 - this.speed * 3 + Math.random() * 35);
    }
    for (const o of this.obs) {
      o.x -= this.speed;
      if (rectOverlap({ x: d.x + 4, y: d.y + 4, w: d.w - 8, h: d.h - 6 }, o)) { this.gameOver = true; this.running = false; sfx.over(); }
    }
    this.obs = this.obs.filter(o => o.x + o.w > -20);
    if (this.tick % 20 === 0) this.hud(`VEL ${(this.speed / 5.2).toFixed(1)}x`);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(0, this.groundY); ctx.lineTo(W, this.groundY); ctx.stroke();
    // Dino
    const d = this.dino;
    ctx.fillStyle = pal.ink;
    ctx.fillRect(d.x, d.y, d.w, d.h);
    ctx.fillStyle = pal.inv; ctx.fillRect(d.x + d.w - 8, d.y + 5, 4, 4);
    // Obstáculos
    ctx.fillStyle = pal.ink;
    for (const o of this.obs) {
      if (o.type === 'bird') {
        ctx.fillRect(o.x, o.y + 6, o.w, 6);
        const wing = Math.floor(this.tick / 8) % 2 ? -6 : 6;
        ctx.fillRect(o.x + 8, o.y + 6 + wing, 10, 5);
      } else {
        ctx.fillRect(o.x + 4, o.y, o.w - 8, o.h);
        ctx.fillRect(o.x, o.y + 8, 5, 10); ctx.fillRect(o.x + o.w - 5, o.y + 6, 5, 12);
      }
    }
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'DINO HORIZON', 'Espacio / ↑ saltar · ↓ agacharse');
  }
}
