// LUNAA Arcade — Juegos Retro Monocromáticos (Luna Bros tipo Mario + Snake)
// Adaptados automáticamente a los temas Claro, Oscuro, Papel y Alto Contraste.

function getPalette() {
  const s = getComputedStyle(document.documentElement);
  return {
    bg: s.getPropertyValue('--canvas-bg').trim() || '#080808',
    ink: s.getPropertyValue('--ink').trim() || '#ffffff',
    muted: s.getPropertyValue('--text-muted').trim() || '#888888',
    grid: s.getPropertyValue('--canvas-grid').trim() || 'rgba(255,255,255,0.08)',
    inv: s.getPropertyValue('--ink-inv').trim() || '#000000'
  };
}

// ============================================================================
// 1. LUNA BROS (Plataformas estilo Mario Bros)
// ============================================================================
class PlatformerGame {
  constructor(canvas, onHud) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHud = onHud;
    this.W = 640;
    this.H = 340;
    this.keys = { left: false, right: false, jump: false };
    this.highScore = Number(localStorage.getItem('lunaa_mario_hi') || 0);
    this.running = false;
    this.paused = false;
    this.raf = null;
    this.reset(true);
  }

  reset(full = true) {
    if (full) {
      this.score = 0;
      this.lives = 3;
      this.level = 1;
      this.gameOver = false;
    }
    this.cameraX = 0;
    this.groundY = 286;
    this.levelWidth = 2400;
    this.invuln = 0;
    this.particles = [];
    this.player = {
      x: 56,
      y: this.groundY - 28,
      w: 22,
      h: 28,
      vx: 0,
      vy: 0,
      onGround: false,
      facing: 1,
      walkFrame: 0
    };
    this.buildLevel(this.level);
    this.emitHud();
    this.draw();
  }

  buildLevel(lvl) {
    // Huecos en el suelo
    this.pits = [
      { x: 470, w: 72 },
      { x: 1030, w: 84 },
      { x: 1620, w: 88 }
    ];

    // Bloques y plataformas
    this.blocks = [
      { x: 220, y: 205, w: 28, h: 28, type: 'q', used: false },
      { x: 248, y: 205, w: 28, h: 28, type: 'brick' },
      { x: 276, y: 205, w: 28, h: 28, type: 'q', used: false },
      { x: 304, y: 205, w: 28, h: 28, type: 'brick' },

      { x: 440, y: 196, w: 120, h: 22, type: 'brick' },
      { x: 640, y: 168, w: 28, h: 28, type: 'q', used: false },
      { x: 668, y: 168, w: 56, h: 28, type: 'brick' },

      { x: 860, y: 210, w: 96, h: 24, type: 'brick' },
      { x: 1000, y: 165, w: 130, h: 22, type: 'brick' },
      { x: 1052, y: 104, w: 28, h: 28, type: 'q', used: false },

      { x: 1310, y: 202, w: 28, h: 28, type: 'q', used: false },
      { x: 1338, y: 202, w: 84, h: 28, type: 'brick' },
      { x: 1580, y: 188, w: 150, h: 22, type: 'brick' },
      { x: 1850, y: 210, w: 112, h: 24, type: 'brick' },
      { x: 1990, y: 154, w: 28, h: 28, type: 'q', used: false }
    ];

    // Tuberías clásicas
    this.pipes = [
      { x: 380, y: this.groundY - 46, w: 42, h: 46 },
      { x: 760, y: this.groundY - 62, w: 46, h: 62 },
      { x: 1200, y: this.groundY - 52, w: 44, h: 52 },
      { x: 1770, y: this.groundY - 64, w: 46, h: 64 }
    ];

    // Monedas flotantes
    this.coins = [];
    const coinSpots = [
      [234, 165], [262, 165], [290, 165],
      [480, 156], [510, 156], [540, 156],
      [680, 130], [708, 130],
      [900, 170], [1040, 128], [1072, 128],
      [1352, 162], [1380, 162],
      [1625, 148], [1655, 148], [1685, 148],
      [1890, 170], [1920, 170], [2080, 240], [2110, 240]
    ];
    coinSpots.forEach(([x, y]) => this.coins.push({ x, y, taken: false }));

    // Enemigos patrullando
    const spd = 1.15 + (lvl - 1) * 0.25;
    this.enemies = [
      { x: 330, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 160, maxX: 370, alive: true },
      { x: 640, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 550, maxX: 750, alive: true },
      { x: 920, y: this.groundY - 22, w: 22, h: 22, vx: spd, minX: 815, maxX: 1015, alive: true },
      { x: 1380, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 1255, maxX: 1595, alive: true },
      { x: 1930, y: this.groundY - 22, w: 22, h: 22, vx: -spd, minX: 1825, maxX: 2140, alive: true }
    ];

    // Bandera de meta
    this.flagX = 2240;
  }

  start() {
    if (this.gameOver) this.reset(true);
    this.running = true;
    this.paused = false;
    this.loop();
  }

  togglePause() {
    if (!this.running) {
      this.start();
      return;
    }
    this.paused = !this.paused;
    if (!this.paused) this.loop();
    else this.draw();
  }

  stop() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  triggerJump() {
    if (!this.running && !this.gameOver) this.start();
    if (this.player.onGround) {
      this.player.vy = -10.8;
      this.player.onGround = false;
    }
  }

  emitHud() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try { localStorage.setItem('lunaa_mario_hi', String(this.highScore)); } catch {}
    }
    this.onHud({
      title: 'LUNA BROS',
      score: this.score,
      high: this.highScore,
      meta: `NV ${this.level} · VIDAS ${this.lives}`
    });
  }

  isOverPit(x, w) {
    const cx = x + w / 2;
    return this.pits.some(p => cx > p.x + 4 && cx < p.x + p.w - 4);
  }

  spawnBurst(x, y, label = '+100') {
    this.particles.push({ x, y, vy: -1.4, life: 30, label });
  }

  hurtPlayer() {
    if (this.invuln > 0) return;
    this.lives -= 1;
    if ('vibrate' in navigator) navigator.vibrate(100);
    if (this.lives <= 0) {
      this.gameOver = true;
      this.running = false;
      this.emitHud();
      this.draw();
      return;
    }
    this.invuln = 80;
    this.player.x = Math.max(40, this.player.x - 90);
    this.player.y = 120;
    this.player.vx = 0;
    this.player.vy = 0;
    this.emitHud();
  }

  update() {
    const p = this.player;
    const accel = 0.65;
    const maxSpd = 4.3;

    if (this.keys.left) {
      p.vx = Math.max(-maxSpd, p.vx - accel);
      p.facing = -1;
      p.walkFrame += 0.22;
    } else if (this.keys.right) {
      p.vx = Math.min(maxSpd, p.vx + accel);
      p.facing = 1;
      p.walkFrame += 0.22;
    } else {
      p.vx *= 0.78;
      if (Math.abs(p.vx) < 0.1) p.vx = 0;
    }

    if (this.keys.jump && p.onGround) {
      p.vy = -10.8;
      p.onGround = false;
    }

    p.vy = Math.min(13, p.vy + 0.54);

    // Movimiento horizontal + colisiones con sólidos
    p.x = Math.max(0, Math.min(this.levelWidth - p.w, p.x + p.vx));
    const solids = [...this.blocks, ...this.pipes];
    for (const s of solids) {
      if (rectOverlap(p, s)) {
        if (p.vx > 0) p.x = s.x - p.w;
        else if (p.vx < 0) p.x = s.x + s.w;
        p.vx = 0;
      }
    }

    // Movimiento vertical
    p.y += p.vy;
    p.onGround = false;

    for (const s of solids) {
      if (rectOverlap(p, s)) {
        if (p.vy > 0) {
          p.y = s.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0) {
          p.y = s.y + s.h;
          p.vy = 1.2;
          if (s.type === 'q' && !s.used) {
            s.used = true;
            this.score += 100;
            this.spawnBurst(s.x + 6, s.y - 10, '+100');
            this.emitHud();
          }
        }
      }
    }

    // Suelo
    if (!this.isOverPit(p.x, p.w) && p.y + p.h >= this.groundY && p.vy >= 0 && p.y < this.groundY) {
      p.y = this.groundY - p.h;
      p.vy = 0;
      p.onGround = true;
    }

    // Caída al vacío
    if (p.y > this.H + 30) {
      this.hurtPlayer();
    }

    // Monedas
    for (const c of this.coins) {
      if (!c.taken && Math.hypot(p.x + p.w / 2 - c.x, p.y + p.h / 2 - c.y) < 18) {
        c.taken = true;
        this.score += 50;
        this.spawnBurst(c.x - 8, c.y - 8, '+50');
        this.emitHud();
      }
    }

    // Enemigos
    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.x += e.vx;
      if (e.x <= e.minX || e.x + e.w >= e.maxX) e.vx *= -1;
      if (rectOverlap(p, e)) {
        if (p.vy > 0 && p.y + p.h - p.vy <= e.y + 10) {
          e.alive = false;
          p.vy = -7.5;
          this.score += 150;
          this.spawnBurst(e.x, e.y - 8, '+150');
          this.emitHud();
        } else {
          this.hurtPlayer();
        }
      }
    }

    // Meta / Bandera
    if (p.x + p.w >= this.flagX) {
      this.score += 500;
      this.level += 1;
      this.reset(false);
      this.spawnBurst(80, 180, `NIVEL ${this.level}`);
      this.emitHud();
    }

    if (this.invuln > 0) this.invuln -= 1;

    // Partículas de texto
    this.particles.forEach(pt => { pt.y += pt.vy; pt.life -= 1; });
    this.particles = this.particles.filter(pt => pt.life > 0);

    // Cámara suave
    const targetCam = Math.max(0, Math.min(this.levelWidth - this.W, p.x - this.W * 0.36));
    this.cameraX += (targetCam - this.cameraX) * 0.14;
  }

  draw() {
    const ctx = this.ctx;
    const pal = getPalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.W, this.H);

    // Parallax minimalista (nubes y colinas en línea fina)
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let i = 0; i < 8; i++) {
      const cx = ((i * 220 - this.cameraX * 0.25) % (this.W + 220) + this.W + 220) % (this.W + 220) - 80;
      ctx.strokeRect(cx, 44 + (i % 2) * 24, 54, 14);
    }

    ctx.save();
    ctx.translate(-Math.floor(this.cameraX), 0);

    // Suelo con ladrillos monocromáticos
    ctx.fillStyle = pal.ink;
    let cursor = 0;
    const segs = [...this.pits, { x: this.levelWidth, w: 0 }];
    for (const pit of segs) {
      const sw = pit.x - cursor;
      if (sw > 0) {
        ctx.fillRect(cursor, this.groundY, sw, 4);
        ctx.strokeStyle = pal.muted;
        ctx.strokeRect(cursor, this.groundY + 4, sw, this.H - this.groundY);
        for (let bx = cursor; bx < cursor + sw; bx += 28) {
          ctx.beginPath();
          ctx.moveTo(bx, this.groundY + 4);
          ctx.lineTo(bx, this.H);
          ctx.stroke();
        }
      }
      cursor = pit.x + pit.w;
    }

    // Bloques
    for (const b of this.blocks) {
      if (b.type === 'q') {
        ctx.fillStyle = b.used ? pal.bg : pal.ink;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 2;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.fillStyle = b.used ? pal.muted : pal.inv;
        ctx.font = 'bold 15px IBM Plex Mono, monospace';
        ctx.fillText(b.used ? '·' : '?', b.x + 9, b.y + 19);
      } else {
        ctx.fillStyle = pal.bg;
        ctx.fillRect(b.x, b.y, b.w, b.h);
        ctx.strokeStyle = pal.ink;
        ctx.lineWidth = 1.5;
        ctx.strokeRect(b.x, b.y, b.w, b.h);
        ctx.beginPath();
        ctx.moveTo(b.x, b.y + b.h / 2);
        ctx.lineTo(b.x + b.w, b.y + b.h / 2);
        ctx.stroke();
      }
    }

    // Tuberías
    for (const pi of this.pipes) {
      ctx.fillStyle = pal.bg;
      ctx.fillRect(pi.x, pi.y, pi.w, pi.h);
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(pi.x, pi.y, pi.w, pi.h);
      ctx.fillStyle = pal.ink;
      ctx.fillRect(pi.x - 4, pi.y, pi.w + 8, 12);
    }

    // Monedas
    for (const c of this.coins) {
      if (c.taken) continue;
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(c.x, c.y, 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = pal.ink;
      ctx.fillRect(c.x - 1, c.y - 3, 2, 6);
    }

    // Enemigos
    for (const e of this.enemies) {
      if (!e.alive) continue;
      ctx.fillStyle = pal.ink;
      ctx.fillRect(e.x, e.y + 4, e.w, e.h - 4);
      ctx.fillRect(e.x + 3, e.y, e.w - 6, 6);
      ctx.fillStyle = pal.inv;
      ctx.fillRect(e.x + 4, e.y + 8, 4, 4);
      ctx.fillRect(e.x + e.w - 8, e.y + 8, 4, 4);
    }

    // Bandera meta
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.flagX, this.groundY);
    ctx.lineTo(this.flagX, this.groundY - 140);
    ctx.stroke();
    ctx.fillStyle = pal.ink;
    ctx.beginPath();
    ctx.moveTo(this.flagX, this.groundY - 140);
    ctx.lineTo(this.flagX + 34, this.groundY - 126);
    ctx.lineTo(this.flagX, this.groundY - 112);
    ctx.closePath();
    ctx.fill();

    // Jugador (sprite geométrico con gorra tipo Mario)
    const p = this.player;
    if (this.invuln === 0 || Math.floor(this.invuln / 5) % 2 === 0) {
      ctx.fillStyle = pal.ink;
      // Gorra
      ctx.fillRect(p.x + 2, p.y, p.w - 4, 6);
      ctx.fillRect(p.facing > 0 ? p.x + 6 : p.x - 2, p.y + 3, p.w - 4, 3);
      // Cabeza y cuerpo
      ctx.strokeStyle = pal.ink;
      ctx.lineWidth = 2;
      ctx.strokeRect(p.x + 3, p.y + 6, p.w - 6, 10);
      ctx.fillRect(p.x + 2, p.y + 16, p.w - 4, 8);
      // Piernas animadas
      const step = p.onGround ? Math.sin(p.walkFrame) * 3 : 2;
      ctx.fillRect(p.x + 3, p.y + 24, 6, 4 + Math.max(0, step));
      ctx.fillRect(p.x + p.w - 9, p.y + 24, 6, 4 + Math.max(0, -step));
    }

    // Partículas de puntos
    ctx.fillStyle = pal.ink;
    ctx.font = 'bold 12px IBM Plex Mono, monospace';
    for (const pt of this.particles) {
      ctx.fillText(pt.label, pt.x, pt.y);
    }

    ctx.restore();

    // Overlay si está pausado o Game Over
    if (!this.running || this.paused) {
      ctx.fillStyle = pal.bg;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px IBM Plex Mono, monospace';
      const title = this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'LUNA BROS';
      ctx.fillText(title, this.W / 2, this.H / 2 - 10);
      ctx.font = '13px IBM Plex Mono, monospace';
      ctx.fillText('Presiona INICIAR o ESPACIO para jugar · Flechas/WASD para mover', this.W / 2, this.H / 2 + 18);
      ctx.textAlign = 'left';
    }
  }

  loop() {
    if (!this.running || this.paused) return;
    this.update();
    this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }
}

function rectOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// ============================================================================
// 2. SNAKE MONOCROMÁTICO (+ Soporte opcional de Giroscopio)
// ============================================================================
class SnakeGame {
  constructor(canvas, onHud) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onHud = onHud;
    this.W = 640;
    this.H = 340;
    this.cell = 20;
    this.cols = Math.floor(this.W / this.cell);
    this.rows = Math.floor(this.H / this.cell);
    this.highScore = Number(localStorage.getItem('lunaa_snake_hi') || 0);
    this.running = false;
    this.paused = false;
    this.timer = null;
    this.reset();
  }

  reset() {
    this.snake = [
      { x: 10, y: 8 },
      { x: 9, y: 8 },
      { x: 8, y: 8 }
    ];
    this.dir = { x: 1, y: 0 };
    this.nextDir = { x: 1, y: 0 };
    this.score = 0;
    this.speedMs = 125;
    this.gameOver = false;
    this.spawnFood();
    this.emitHud();
    this.draw();
  }

  spawnFood() {
    let pt;
    do {
      pt = { x: Math.floor(Math.random() * this.cols), y: Math.floor(Math.random() * this.rows) };
    } while (this.snake.some(s => s.x === pt.x && s.y === pt.y));
    this.food = pt;
  }

  setDir(dx, dy) {
    if (dx === -this.dir.x && dy === -this.dir.y) return;
    this.nextDir = { x: dx, y: dy };
    if (!this.running && !this.gameOver) this.start();
  }

  start() {
    if (this.gameOver) this.reset();
    this.running = true;
    this.paused = false;
    clearInterval(this.timer);
    this.timer = setInterval(() => this.tick(), this.speedMs);
    this.draw();
  }

  togglePause() {
    if (!this.running) {
      this.start();
      return;
    }
    this.paused = !this.paused;
    this.draw();
  }

  stop() {
    this.running = false;
    clearInterval(this.timer);
  }

  emitHud() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      try { localStorage.setItem('lunaa_snake_hi', String(this.highScore)); } catch {}
    }
    this.onHud({
      title: 'SNAKE',
      score: this.score,
      high: this.highScore,
      meta: `LARGO ${this.snake.length}`
    });
  }

  tick() {
    if (!this.running || this.paused) return;
    this.dir = this.nextDir;
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };

    // Colisión pared o cuerpo
    if (
      head.x < 0 || head.x >= this.cols ||
      head.y < 0 || head.y >= this.rows ||
      this.snake.some(s => s.x === head.x && s.y === head.y)
    ) {
      this.gameOver = true;
      this.stop();
      if ('vibrate' in navigator) navigator.vibrate(120);
      this.draw();
      return;
    }

    this.snake.unshift(head);
    if (head.x === this.food.x && head.y === this.food.y) {
      this.score += 10;
      this.spawnFood();
      this.speedMs = Math.max(62, this.speedMs - 3);
      clearInterval(this.timer);
      this.timer = setInterval(() => this.tick(), this.speedMs);
      this.emitHud();
    } else {
      this.snake.pop();
    }
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const pal = getPalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, this.W, this.H);

    // Rejilla sutil
    ctx.strokeStyle = pal.grid;
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.W; x += this.cell) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, this.H); ctx.stroke();
    }
    for (let y = 0; y <= this.H; y += this.cell) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke();
    }

    // Comida (cuadro hueco con punto central)
    const fx = this.food.x * this.cell;
    const fy = this.food.y * this.cell;
    ctx.strokeStyle = pal.ink;
    ctx.lineWidth = 2;
    ctx.strokeRect(fx + 3, fy + 3, this.cell - 6, this.cell - 6);
    ctx.fillStyle = pal.ink;
    ctx.fillRect(fx + 7, fy + 7, this.cell - 14, this.cell - 14);

    // Serpiente
    this.snake.forEach((seg, i) => {
      const sx = seg.x * this.cell;
      const sy = seg.y * this.cell;
      ctx.fillStyle = i === 0 ? pal.ink : pal.muted;
      ctx.fillRect(sx + 2, sy + 2, this.cell - 4, this.cell - 4);
      if (i === 0) {
        ctx.fillStyle = pal.inv;
        ctx.fillRect(sx + 6, sy + 6, 3, 3);
        ctx.fillRect(sx + 11, sy + 6, 3, 3);
      }
    });

    if (!this.running || this.paused) {
      ctx.fillStyle = pal.bg;
      ctx.globalAlpha = 0.78;
      ctx.fillRect(0, 0, this.W, this.H);
      ctx.globalAlpha = 1;
      ctx.fillStyle = pal.ink;
      ctx.textAlign = 'center';
      ctx.font = 'bold 22px IBM Plex Mono, monospace';
      const title = this.gameOver ? 'GAME OVER' : this.paused ? 'PAUSA' : 'SNAKE';
      ctx.fillText(title, this.W / 2, this.H / 2 - 10);
      ctx.font = '13px IBM Plex Mono, monospace';
      ctx.fillText('Usa Flechas / WASD / D-Pad o activa Control por Giroscopio', this.W / 2, this.H / 2 + 18);
      ctx.textAlign = 'left';
    }
  }
}

// ============================================================================
// 3. GESTOR ARCADE
// ============================================================================
export class ArcadeManager {
  constructor(canvas, onHud) {
    this.canvas = canvas;
    this.canvas.width = 640;
    this.canvas.height = 340;
    this.onHud = onHud;
    this.games = {
      mario: new PlatformerGame(canvas, onHud),
      snake: new SnakeGame(canvas, onHud)
    };
    this.activeKey = 'mario';
    this.sensorControl = false;
    this.bindKeyboard();
    this.select('mario');
  }

  get current() {
    return this.games[this.activeKey];
  }

  select(key) {
    this.current?.stop();
    this.activeKey = key;
    this.current.emitHud();
    this.current.draw();
  }

  start() { this.current.start(); }
  pause() { this.current.togglePause(); }
  reset() { this.current.stop(); this.current.reset(true); }
  redraw() { this.current.draw(); }

  applyOrientation(beta, gamma) {
    if (!this.sensorControl || !this.current.running) return;
    if (this.activeKey === 'snake') {
      if (Math.abs(gamma) > Math.abs(beta) && Math.abs(gamma) > 16) {
        this.games.snake.setDir(gamma > 0 ? 1 : -1, 0);
      } else if (Math.abs(beta) > 16) {
        this.games.snake.setDir(0, beta > 0 ? 1 : -1);
      }
    } else if (this.activeKey === 'mario') {
      this.games.mario.keys.left = gamma < -12;
      this.games.mario.keys.right = gamma > 12;
    }
  }

  applyShakeJump(gForce) {
    if (this.sensorControl && this.activeKey === 'mario' && gForce > 1.75) {
      this.games.mario.triggerJump();
    }
  }

  bindKeyboard() {
    window.addEventListener('keydown', e => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
        if (this.current.running) e.preventDefault();
      }
      if (this.activeKey === 'mario') {
        if (k === 'arrowleft' || k === 'a') this.games.mario.keys.left = true;
        if (k === 'arrowright' || k === 'd') this.games.mario.keys.right = true;
        if (k === 'arrowup' || k === 'w' || k === ' ') {
          this.games.mario.keys.jump = true;
          if (!this.games.mario.running) this.games.mario.start();
        }
      } else if (this.activeKey === 'snake') {
        if (k === 'arrowup' || k === 'w') this.games.snake.setDir(0, -1);
        if (k === 'arrowdown' || k === 's') this.games.snake.setDir(0, 1);
        if (k === 'arrowleft' || k === 'a') this.games.snake.setDir(-1, 0);
        if (k === 'arrowright' || k === 'd') this.games.snake.setDir(1, 0);
      }
    });

    window.addEventListener('keyup', e => {
      const k = e.key.toLowerCase();
      if (k === 'arrowleft' || k === 'a') this.games.mario.keys.left = false;
      if (k === 'arrowright' || k === 'd') this.games.mario.keys.right = false;
      if (k === 'arrowup' || k === 'w' || k === ' ') this.games.mario.keys.jump = false;
    });
  }
}
