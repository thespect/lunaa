// LUNAA Arcade — Juegos 15 a 20 (Puzzle, Estrategia & Reflejos)
import { getPalette, sfx, ParticlePool, drawOverlay, saveHi, loadHi } from './games-sfx.js';

const W = 640, H = 360;

class BasePuz {
  constructor(id, title, canvas, onHud) {
    this.id = id; this.title = title; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.onHud = onHud; this.running = false; this.paused = false; this.gameOver = false;
    this.score = 0; this.high = loadHi(id); this.raf = null; this.fx = new ParticlePool();
  }
  hud(meta = '') {
    this.high = saveHi(this.id, this.score);
    this.onHud({ id: this.id, title: this.title, score: this.score, high: this.high, meta });
  }
  start() { if (this.gameOver) this.reset(); this.running = true; this.paused = false; this.draw(); }
  togglePause() { if (!this.running) return this.start(); this.paused = !this.paused; this.draw(); }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  onKey() {}
  onAction() {}
  onPointer() {}
  applySensor() {}
}

// ============================================================================
// 15. 2048 MONO
// ============================================================================
export class Game2048 extends BasePuz {
  constructor(canvas, onHud) { super('g2048', '2048 MONO', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.running = true;
    this.b = Array.from({ length: 4 }, () => Array(4).fill(0));
    this.addTile(); this.addTile();
    this.hud('MÁX 2'); this.draw();
  }
  addTile() {
    const empty = [];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (!this.b[r][c]) empty.push([r, c]);
    if (!empty.length) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    this.b[r][c] = Math.random() < 0.9 ? 2 : 4;
  }
  slide(row) {
    const arr = row.filter(v => v);
    for (let i = 0; i < arr.length - 1; i++) {
      if (arr[i] === arr[i + 1]) { arr[i] *= 2; this.score += arr[i]; arr.splice(i + 1, 1); }
    }
    while (arr.length < 4) arr.push(0);
    return arr;
  }
  move(dir) {
    if (this.gameOver || this.paused) return;
    this.running = true;
    const before = JSON.stringify(this.b);
    if (dir === 'left') this.b = this.b.map(r => this.slide(r));
    if (dir === 'right') this.b = this.b.map(r => this.slide([...r].reverse()).reverse());
    if (dir === 'up') {
      for (let c = 0; c < 4; c++) {
        const col = this.slide([this.b[0][c], this.b[1][c], this.b[2][c], this.b[3][c]]);
        for (let r = 0; r < 4; r++) this.b[r][c] = col[r];
      }
    }
    if (dir === 'down') {
      for (let c = 0; c < 4; c++) {
        const col = this.slide([this.b[3][c], this.b[2][c], this.b[1][c], this.b[0][c]]).reverse();
        for (let r = 0; r < 4; r++) this.b[r][c] = col[r];
      }
    }
    if (JSON.stringify(this.b) !== before) {
      this.addTile(); sfx.step();
      const maxT = Math.max(...this.b.flat());
      this.hud(`MÁX ${maxT}`);
      if (!this.canMove()) { this.gameOver = true; sfx.over(); }
      this.draw();
    }
  }
  canMove() {
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      if (!this.b[r][c]) return true;
      if (c < 3 && this.b[r][c] === this.b[r][c + 1]) return true;
      if (r < 3 && this.b[r][c] === this.b[r + 1][c]) return true;
    }
    return false;
  }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowleft' || k === 'a') this.move('left');
    if (k === 'arrowright' || k === 'd') this.move('right');
    if (k === 'arrowup' || k === 'w') this.move('up');
    if (k === 'arrowdown' || k === 's') this.move('down');
  }
  onAction(act, down) { if (down && ['left', 'right', 'up', 'down'].includes(act)) this.move(act); }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    const sz = 74, gap = 8, total = sz * 4 + gap * 3;
    const ox = Math.floor((W - total) / 2), oy = Math.floor((H - total) / 2);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
      const v = this.b[r][c], x = ox + c * (sz + gap), y = oy + r * (sz + gap);
      ctx.fillStyle = v >= 16 ? pal.ink : pal.bg;
      ctx.fillRect(x, y, sz, sz);
      ctx.strokeStyle = v ? pal.ink : pal.grid; ctx.lineWidth = v >= 64 ? 2.5 : 1.5;
      ctx.strokeRect(x, y, sz, sz);
      if (v) {
        ctx.fillStyle = v >= 16 ? pal.inv : pal.ink;
        ctx.font = `bold ${v >= 1024 ? 18 : 22}px IBM Plex Mono, monospace`;
        ctx.textAlign = 'center'; ctx.fillText(String(v), x + sz / 2, y + sz / 2 + 7); ctx.textAlign = 'left';
      }
    }
    if (this.gameOver || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'SIN MOVIMIENTOS' : 'PAUSA', 'Usa Flechas / WASD o D-Pad para combinar fichas');
  }
}

// ============================================================================
// 16. BUSCAMINAS (12x9, primer click seguro + modo bandera)
// ============================================================================
export class MinesweeperGame extends BasePuz {
  constructor(canvas, onHud) { super('minesweeper', 'BUSCAMINAS', canvas, onHud); this.cols = 12; this.rows = 9; this.mines = 16; this.cell = 34; this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.won = false; this.running = true; this.placed = false; this.flagMode = false;
    this.grid = Array.from({ length: this.rows }, () => Array.from({ length: this.cols }, () => ({ mine: false, open: false, flag: false, n: 0 })));
    this.hud(`MINAS ${this.mines} · ABRIR`); this.draw();
  }
  placeMines(sr, sc) {
    let left = this.mines;
    while (left > 0) {
      const r = Math.floor(Math.random() * this.rows), c = Math.floor(Math.random() * this.cols);
      if (this.grid[r][c].mine || (Math.abs(r - sr) <= 1 && Math.abs(c - sc) <= 1)) continue;
      this.grid[r][c].mine = true; left--;
    }
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      let n = 0;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (this.grid[r + dr]?.[c + dc]?.mine) n++;
      }
      this.grid[r][c].n = n;
    }
    this.placed = true;
  }
  reveal(r, c) {
    const cell = this.grid[r]?.[c];
    if (!cell || cell.open || cell.flag) return;
    cell.open = true;
    if (cell.mine) { this.gameOver = true; sfx.over(); return; }
    this.score += 10;
    if (cell.n === 0) {
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) this.reveal(r + dr, c + dc);
    }
  }
  onAction(act, down) {
    if (down && act === 'action') {
      this.flagMode = !this.flagMode;
      this.hud(`MINAS ${this.mines} · ${this.flagMode ? 'BANDERA' : 'ABRIR'}`);
      this.draw();
    }
  }
  onPointer(x, y, type, button = 0) {
    if (type !== 'down' || this.gameOver || this.paused) return;
    const ox = Math.floor((W - this.cols * this.cell) / 2), oy = Math.floor((H - this.rows * this.cell) / 2);
    const c = Math.floor((x - ox) / this.cell), r = Math.floor((y - oy) / this.cell);
    const cell = this.grid[r]?.[c];
    if (!cell) return;
    if (button === 2 || this.flagMode) {
      if (!cell.open) { cell.flag = !cell.flag; sfx.step(); }
    } else {
      if (!this.placed) this.placeMines(r, c);
      this.reveal(r, c); sfx.coin();
      const closedSafe = this.grid.flat().filter(x => !x.mine && !x.open).length;
      if (closedSafe === 0 && !this.gameOver) { this.won = true; this.gameOver = true; this.score += 500; sfx.clear(); }
    }
    const flags = this.grid.flat().filter(x => x.flag).length;
    this.hud(`MINAS ${Math.max(0, this.mines - flags)} · ${this.flagMode ? 'BANDERA' : 'ABRIR'}`);
    this.draw();
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), s = this.cell;
    const ox = Math.floor((W - this.cols * s) / 2), oy = Math.floor((H - this.rows * s) / 2);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      const cell = this.grid[r][c], x = ox + c * s, y = oy + r * s;
      ctx.fillStyle = cell.open ? pal.bg : pal.surface;
      ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      ctx.strokeStyle = cell.open ? pal.grid : pal.ink; ctx.lineWidth = 1.2;
      ctx.strokeRect(x + 1, y + 1, s - 2, s - 2);
      ctx.textAlign = 'center'; ctx.font = 'bold 15px IBM Plex Mono, monospace';
      if (cell.open || (this.gameOver && cell.mine)) {
        if (cell.mine) { ctx.fillStyle = pal.ink; ctx.fillText('*', x + s / 2, y + s / 2 + 6); }
        else if (cell.n > 0) { ctx.fillStyle = pal.ink; ctx.fillText(String(cell.n), x + s / 2, y + s / 2 + 5); }
      } else if (cell.flag) {
        ctx.fillStyle = pal.ink; ctx.fillText('F', x + s / 2, y + s / 2 + 5);
      }
      ctx.textAlign = 'left';
    }
    if (this.gameOver || this.paused) drawOverlay(ctx, W, H, pal, this.won ? 'DESPEJADO' : this.gameOver ? 'MINA DETONADA' : 'PAUSA', 'Click abre · Click derecho o botón ACCIÓN pone bandera');
  }
}

// ============================================================================
// 17. CONECTA 4 IA (7x6 vs IA táctica)
// ============================================================================
export class Connect4Game extends BasePuz {
  constructor(canvas, onHud) { super('connect4', 'CONECTA 4 IA', canvas, onHud); this.cols = 7; this.rows = 6; this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.running = true; this.turn = 1; this.winner = 0; this.selCol = 3;
    this.b = Array.from({ length: this.rows }, () => Array(this.cols).fill(0));
    this.hud('TU TURNO'); this.draw();
  }
  drop(col, who) {
    for (let r = this.rows - 1; r >= 0; r--) {
      if (!this.b[r][col]) { this.b[r][col] = who; return r; }
    }
    return -1;
  }
  checkWin(who) {
    const dirs = [[0,1],[1,0],[1,1],[1,-1]];
    for (let r = 0; r < this.rows; r++) for (let c = 0; c < this.cols; c++) {
      if (this.b[r][c] !== who) continue;
      for (const [dr, dc] of dirs) {
        let ok = true;
        for (let k = 1; k < 4; k++) if (this.b[r + dr * k]?.[c + dc * k] !== who) ok = false;
        if (ok) return true;
      }
    }
    return false;
  }
  aiMove() {
    const valid = [3, 2, 4, 1, 5, 0, 6].filter(c => this.b[0][c] === 0);
    if (!valid.length) { this.gameOver = true; this.hud('EMPATE'); return; }
    // 1. Ganar inmediatamente
    for (const c of valid) {
      const r = this.drop(c, 2); const w = this.checkWin(2); this.b[r][c] = 0;
      if (w) return this.finishAI(c);
    }
    // 2. Bloquear al jugador
    for (const c of valid) {
      const r = this.drop(c, 1); const w = this.checkWin(1); this.b[r][c] = 0;
      if (w) return this.finishAI(c);
    }
    this.finishAI(valid[Math.floor(Math.random() * Math.min(3, valid.length))]);
  }
  finishAI(col) {
    this.drop(col, 2); sfx.step();
    if (this.checkWin(2)) { this.winner = 2; this.gameOver = true; sfx.over(); this.hud('IA GANA'); }
    else { this.turn = 1; this.hud('TU TURNO'); }
    this.draw();
  }
  playCol(col) {
    if (this.gameOver || this.turn !== 1) return;
    if (this.drop(col, 1) < 0) return;
    sfx.coin(); this.score += 10;
    if (this.checkWin(1)) { this.winner = 1; this.gameOver = true; this.score += 300; sfx.clear(); this.hud('GANASTE'); this.draw(); return; }
    this.turn = 2; this.hud('PENSANDO IA…'); this.draw();
    setTimeout(() => this.aiMove(), 260);
  }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowleft' || k === 'a') { this.selCol = Math.max(0, this.selCol - 1); this.draw(); }
    if (k === 'arrowright' || k === 'd') { this.selCol = Math.min(6, this.selCol + 1); this.draw(); }
    if (k === ' ' || k === 'enter' || k === 'arrowdown') this.playCol(this.selCol);
  }
  onAction(act, down) {
    if (!down) return;
    if (act === 'left') { this.selCol = Math.max(0, this.selCol - 1); this.draw(); }
    if (act === 'right') { this.selCol = Math.min(6, this.selCol + 1); this.draw(); }
    if (act === 'action' || act === 'down') this.playCol(this.selCol);
  }
  onPointer(x, y, type) {
    const s = 48, ox = Math.floor((W - 7 * s) / 2);
    const col = Math.floor((x - ox) / s);
    if (col >= 0 && col < 7) { this.selCol = col; if (type === 'down') this.playCol(col); else this.draw(); }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), s = 48;
    const ox = Math.floor((W - 7 * s) / 2), oy = 52;
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    // Selector superior
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(ox + this.selCol * s + s / 2, 26, 12, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, 7 * s, 6 * s);
    for (let r = 0; r < 6; r++) for (let c = 0; c < 7; c++) {
      const cx = ox + c * s + s / 2, cy = oy + r * s + s / 2;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.stroke();
      if (this.b[r][c] === 1) { ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill(); }
      else if (this.b[r][c] === 2) {
        ctx.strokeStyle = pal.ink; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(cx - 7, cy - 7); ctx.lineTo(cx + 7, cy + 7); ctx.moveTo(cx + 7, cy - 7); ctx.lineTo(cx - 7, cy + 7); ctx.stroke();
      }
    }
    if (this.gameOver) drawOverlay(ctx, W, H, pal, this.winner === 1 ? '¡VICTORIA!' : this.winner === 2 ? 'GANA LA IA' : 'EMPATE', 'Haz click en Reiniciar para jugar otra partida');
  }
}

// ============================================================================
// 18. MEMORIA MATRIX (Secuencia visual + musical 4x4)
// ============================================================================
export class MemoryMatrixGame extends BasePuz {
  constructor(canvas, onHud) { super('memory', 'MEMORIA MATRIX', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.running = false;
    this.seq = []; this.step = 0; this.lit = -1; this.showing = false;
    this.hud('RONDA 0'); this.draw();
  }
  start() {
    if (this.gameOver || !this.seq.length) { this.score = 0; this.gameOver = false; this.seq = []; }
    this.running = true; this.paused = false; this.nextRound();
  }
  nextRound() {
    this.seq.push(Math.floor(Math.random() * 16));
    this.step = 0; this.showing = true;
    this.hud(`RONDA ${this.seq.length} · OBSERVA`);
    this.seq.forEach((cell, i) => {
      setTimeout(() => {
        if (!this.running) return;
        this.lit = cell; sfx.tone(260 + cell * 42, 0.16, 'triangle', 0.06); this.draw();
        setTimeout(() => { this.lit = -1; this.draw(); if (i === this.seq.length - 1) { this.showing = false; this.hud(`RONDA ${this.seq.length} · TU TURNO`); } }, 280);
      }, 460 * (i + 1));
    });
  }
  onPointer(x, y, type) {
    if (type !== 'down' || !this.running || this.showing || this.gameOver) return;
    const sz = 72, gap = 8, tot = sz * 4 + gap * 3, ox = Math.floor((W - tot) / 2), oy = Math.floor((H - tot) / 2);
    const c = Math.floor((x - ox) / (sz + gap)), r = Math.floor((y - oy) / (sz + gap));
    if (c < 0 || c > 3 || r < 0 || r > 3) return;
    const idx = r * 4 + c;
    this.lit = idx; sfx.tone(260 + idx * 42, 0.12, 'triangle', 0.06); this.draw();
    setTimeout(() => { this.lit = -1; this.draw(); }, 180);
    if (idx === this.seq[this.step]) {
      this.step++; this.score += 20;
      if (this.step >= this.seq.length) { this.score += 50; setTimeout(() => this.nextRound(), 450); }
      this.hud(`RONDA ${this.seq.length}`);
    } else {
      this.gameOver = true; this.running = false; sfx.over(); this.draw();
    }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), sz = 72, gap = 8, tot = sz * 4 + gap * 3;
    const ox = Math.floor((W - tot) / 2), oy = Math.floor((H - tot) / 2);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 16; i++) {
      const r = Math.floor(i / 4), c = i % 4, x = ox + c * (sz + gap), y = oy + r * (sz + gap);
      ctx.fillStyle = this.lit === i ? pal.ink : pal.surface;
      ctx.fillRect(x, y, sz, sz);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, sz, sz);
    }
    if (!this.running || this.gameOver) drawOverlay(ctx, W, H, pal, this.gameOver ? 'SECUENCIA FALLIDA' : 'MEMORIA MATRIX', 'Pulsa INICIAR y repite el patrón luminoso con click/tap');
  }
}

// ============================================================================
// 19. OTHELLO / REVERSI IA (8x8)
// ============================================================================
export class OthelloGame extends BasePuz {
  constructor(canvas, onHud) { super('othello', 'OTHELLO IA', canvas, onHud); this.reset(); }
  reset() {
    this.score = 2; this.gameOver = false; this.running = true; this.turn = 1;
    this.b = Array.from({ length: 8 }, () => Array(8).fill(0));
    this.b[3][3] = 2; this.b[4][4] = 2; this.b[3][4] = 1; this.b[4][3] = 1;
    this.updateCounts(); this.draw();
  }
  flips(r, c, who) {
    if (this.b[r][c] !== 0) return [];
    const opp = 3 - who, out = [];
    for (const [dr, dc] of [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]]) {
      const line = []; let nr = r + dr, nc = c + dc;
      while (this.b[nr]?.[nc] === opp) { line.push([nr, nc]); nr += dr; nc += dc; }
      if (line.length && this.b[nr]?.[nc] === who) out.push(...line);
    }
    return out;
  }
  legalMoves(who) {
    const m = [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const f = this.flips(r, c, who); if (f.length) m.push({ r, c, f }); }
    return m;
  }
  updateCounts() {
    const p1 = this.b.flat().filter(v => v === 1).length;
    const p2 = this.b.flat().filter(v => v === 2).length;
    this.score = p1 * 10;
    this.hud(`TÚ ${p1} - ${p2} IA`);
  }
  aiTurn() {
    const moves = this.legalMoves(2);
    if (!moves.length) {
      if (!this.legalMoves(1).length) { this.gameOver = true; sfx.clear(); }
      this.turn = 1; this.draw(); return;
    }
    // Heurística posicional (esquinas valen mucho)
    moves.sort((a, b) => {
      const w = m => ((m.r === 0 || m.r === 7) && (m.c === 0 || m.c === 7) ? 50 : 0) + m.f.length;
      return w(b) - w(a);
    });
    const best = moves[0];
    this.b[best.r][best.c] = 2; best.f.forEach(([r, c]) => { this.b[r][c] = 2; });
    sfx.step(); this.updateCounts();
    if (!this.legalMoves(1).length) {
      if (!this.legalMoves(2).length) { this.gameOver = true; sfx.clear(); }
      else setTimeout(() => this.aiTurn(), 300);
    } else this.turn = 1;
    this.draw();
  }
  onPointer(x, y, type) {
    if (type !== 'down' || this.gameOver || this.turn !== 1) return;
    const s = 40, ox = Math.floor((W - 8 * s) / 2), oy = Math.floor((H - 8 * s) / 2);
    const c = Math.floor((x - ox) / s), r = Math.floor((y - oy) / s);
    if (r < 0 || r > 7 || c < 0 || c > 7) return;
    const f = this.flips(r, c, 1);
    if (!f.length) return;
    this.b[r][c] = 1; f.forEach(([fr, fc]) => { this.b[fr][fc] = 1; });
    sfx.coin(); this.updateCounts(); this.turn = 2; this.draw();
    setTimeout(() => this.aiTurn(), 320);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette(), s = 40;
    const ox = Math.floor((W - 8 * s) / 2), oy = Math.floor((H - 8 * s) / 2);
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    const hints = this.turn === 1 ? this.legalMoves(1) : [];
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) {
      const x = ox + c * s, y = oy + r * s;
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.strokeRect(x, y, s, s);
      if (this.b[r][c] === 1) { ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, 14, 0, Math.PI * 2); ctx.fill(); }
      else if (this.b[r][c] === 2) { ctx.strokeStyle = pal.ink; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, 13, 0, Math.PI * 2); ctx.stroke(); }
      else if (hints.some(h => h.r === r && h.c === c)) { ctx.fillStyle = pal.muted; ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, 3, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(ox, oy, 8 * s, 8 * s);
    if (this.gameOver) drawOverlay(ctx, W, H, pal, 'PARTIDA TERMINADA', 'Pulsa Reiniciar para jugar otra vez');
  }
}

// ============================================================================
// 20. REFLEJO CRONOS (Precisión & Tiempo de Reacción en ms)
// ============================================================================
export class ReflexCronosGame extends BasePuz {
  constructor(canvas, onHud) { super('reflex', 'REFLEJO CRONOS', canvas, onHud); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.running = false; this.timeLeft = 30;
    this.combo = 0; this.lastMs = 0; this.spawnTarget();
    this.hud('30s · COMBO x0'); this.draw();
  }
  spawnTarget() {
    this.target = { x: 60 + Math.random() * (W - 120), y: 50 + Math.random() * (H - 100), r: 34, born: performance.now() };
  }
  start() {
    if (this.gameOver) this.reset();
    this.running = true; this.paused = false; this.lastTick = performance.now();
    cancelAnimationFrame(this.raf); this.loop();
  }
  loop() {
    if (!this.running || this.paused) return;
    const now = performance.now();
    this.timeLeft = Math.max(0, this.timeLeft - (now - this.lastTick) / 1000);
    this.lastTick = now;
    this.target.r = Math.max(8, 34 - (now - this.target.born) / 95);
    if (this.target.r <= 8.5) { this.combo = 0; this.spawnTarget(); }
    if (this.timeLeft <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
    this.fx.update();
    this.hud(`${Math.ceil(this.timeLeft)}s · ${this.lastMs ? this.lastMs + 'ms' : 'COMBO x' + this.combo}`);
    this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }
  onPointer(x, y, type) {
    if (type !== 'down' || !this.running || this.paused) return;
    if (Math.hypot(x - this.target.x, y - this.target.y) <= this.target.r + 4) {
      this.lastMs = Math.round(performance.now() - this.target.born);
      this.combo++;
      const pts = Math.max(10, Math.round((40 - this.target.r) * 2)) + this.combo * 5;
      this.score += pts; sfx.coin();
      this.fx.burst(this.target.x, this.target.y, 10, 2.8);
      this.fx.text(this.target.x - 16, this.target.y - 10, `${this.lastMs}ms`);
      this.spawnTarget();
    } else {
      this.combo = 0; sfx.hit();
    }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W / 2, 0); ctx.lineTo(W / 2, H); ctx.moveTo(0, H / 2); ctx.lineTo(W, H / 2); ctx.stroke();
    if (this.running) {
      const t = this.target;
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2); ctx.stroke();
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r * 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(t.x, t.y, 3, 0, Math.PI * 2); ctx.fill();
    }
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? `TIEMPO FIN · ${this.score} PTS` : this.paused ? 'PAUSA' : 'REFLEJO CRONOS', 'Pulsa INICIAR y haz click/tap en los objetivos antes que desaparezcan');
  }
}
