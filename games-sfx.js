// LUNAA Arcade — Motor de Audio Retro (Web Audio API) + Helpers Visuales Monocromáticos

export function getPalette() {
  const s = getComputedStyle(document.documentElement);
  return {
    bg: s.getPropertyValue('--canvas-bg').trim() || '#080808',
    ink: s.getPropertyValue('--ink').trim() || '#ffffff',
    muted: s.getPropertyValue('--text-muted').trim() || '#888888',
    grid: s.getPropertyValue('--canvas-grid').trim() || 'rgba(255,255,255,0.08)',
    inv: s.getPropertyValue('--ink-inv').trim() || '#000000',
    surface: s.getPropertyValue('--surface-2').trim() || '#1b1b1b'
  };
}

class RetroSFX {
  constructor() {
    this.enabled = localStorage.getItem('lunaa_sfx') !== 'off';
    this.ctx = null;
  }

  ensure() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return this.ctx;
  }

  tone(freq, dur = 0.08, type = 'square', vol = 0.06, slideTo = null) {
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  jump() { this.tone(240, 0.11, 'square', 0.05, 560); }
  coin() { this.tone(880, 0.06, 'square', 0.05); setTimeout(() => this.tone(1320, 0.1, 'square', 0.05), 55); }
  shoot() { this.tone(720, 0.07, 'sawtooth', 0.04, 160); }
  hit() { this.tone(150, 0.14, 'sawtooth', 0.07, 45); }
  step() { this.tone(360, 0.04, 'triangle', 0.04); }
  clear() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.08, 'square', 0.05), i * 55)); }
  over() { [330, 262, 196, 131].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'sawtooth', 0.06), i * 95)); }
}

export const sfx = new RetroSFX();

export class ParticlePool {
  constructor() { this.items = []; }
  burst(x, y, count = 10, speed = 3) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.4 + Math.random() * 0.8) * speed;
      this.items.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 16 + Math.random() * 14, size: 2 + Math.random() * 2.5 });
    }
  }
  text(x, y, label) {
    this.items.push({ x, y, vx: 0, vy: -1.1, life: 28, label });
  }
  update() {
    for (const p of this.items) { p.x += p.vx; p.y += p.vy; p.life -= 1; }
    this.items = this.items.filter(p => p.life > 0);
  }
  draw(ctx, pal) {
    ctx.fillStyle = pal.ink;
    ctx.font = 'bold 12px IBM Plex Mono, monospace';
    for (const p of this.items) {
      ctx.globalAlpha = Math.min(1, p.life / 18);
      if (p.label) ctx.fillText(p.label, p.x, p.y);
      else ctx.fillRect(p.x, p.y, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }
}

export function drawOverlay(ctx, W, H, pal, title, subtitle) {
  ctx.fillStyle = pal.bg;
  ctx.globalAlpha = 0.82;
  ctx.fillRect(0, 0, W, H);
  ctx.globalAlpha = 1;
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(W / 2 - 210, H / 2 - 48, 420, 96);
  ctx.fillStyle = pal.bg;
  ctx.fillRect(W / 2 - 209, H / 2 - 47, 418, 94);
  ctx.fillStyle = pal.ink;
  ctx.textAlign = 'center';
  ctx.font = 'bold 20px IBM Plex Mono, monospace';
  ctx.fillText(title, W / 2, H / 2 - 8);
  ctx.fillStyle = pal.muted;
  ctx.font = '12px IBM Plex Mono, monospace';
  ctx.fillText(subtitle, W / 2, H / 2 + 18);
  ctx.textAlign = 'left';
}

export function saveHi(id, score) {
  const k = `lunaa_hi_${id}`;
  const prev = Number(localStorage.getItem(k) || 0);
  if (score > prev) {
    try { localStorage.setItem(k, String(score)); } catch {}
    return score;
  }
  return prev;
}

export function loadHi(id) {
  return Number(localStorage.getItem(`lunaa_hi_${id}`) || 0);
}

export function rectOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
