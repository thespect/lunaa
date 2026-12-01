// LUNAA Arcade — Juegos Flagship 3D & Multijugador Online (2-4 Jugadores)
// #21 Luna Kart 3D · #22 Cyber Arena 4P · #23 Tunnel Rush 3D · #24 Tower Siege
import { getPalette, sfx, ParticlePool, drawOverlay, saveHi, loadHi } from './games-sfx.js';

const W = 640, H = 360;

class FlagshipBase {
  constructor(id, title, canvas, onHud, online) {
    this.id = id; this.title = title; this.canvas = canvas; this.ctx = canvas.getContext('2d');
    this.onHud = onHud; this.online = online;
    this.running = false; this.paused = false; this.gameOver = false;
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
  onOnlineEvent() {}
  loop() {
    if (!this.running || this.paused) return;
    this.update(); this.fx.update(); this.draw();
    this.raf = requestAnimationFrame(() => this.loop());
  }
}

// ============================================================================
// 21. LUNA KART 3D (Pseudo-3D Mario Kart + Online 2-4 Jugadores)
// ============================================================================
export class LunaKart3DGame extends FlagshipBase {
  constructor(canvas, onHud, online) {
    super('kart', 'LUNA KART 3D', canvas, onHud, online);
    this.segLen = 200;
    this.trackLen = 360;
    this.buildTrack();
    this.reset();
  }

  buildTrack() {
    this.segs = [];
    for (let i = 0; i < this.trackLen; i++) {
      let curve = 0;
      if (i > 25 && i < 80) curve = 2.2;
      else if (i > 105 && i < 165) curve = -2.8;
      else if (i > 195 && i < 245) curve = 3.1;
      else if (i > 270 && i < 325) curve = -2.0;
      const hill = Math.sin(i * 0.09) * 18 + Math.cos(i * 0.04) * 12;
      const hasBox = i > 15 && i % 42 === 0;
      const hasBoost = i > 20 && i % 55 === 0;
      const prop = i % 6 === 0 ? (i % 12 === 0 ? 'arch' : 'pillar') : null;
      this.segs.push({ i, curve, y: hill, hasBox, boxX: ((i % 3) - 1) * 0.48, boxCd: 0, hasBoost, prop });
    }
  }

  reset() {
    this.score = 0; this.gameOver = false; this.finished = false;
    this.pos = 0; this.playerX = 0; this.speed = 0; this.maxSpeed = 235;
    this.lap = 1; this.maxLaps = 3; this.steer = 0;
    this.item = null; this.turboTimer = 0; this.shieldTimer = 0; this.spinTimer = 0;
    this.driftCharge = 0; this.shells = [];
    this.bots = [
      { id: 'bot1', name: 'BOT-ALPHA', x: -0.45, z: 900, spd: 192, lap: 1 },
      { id: 'bot2', name: 'BOT-NOVA', x: 0.45, z: 1650, spd: 204, lap: 1 },
      { id: 'bot3', name: 'BOT-APEX', x: 0.0, z: 2400, spd: 214, lap: 1 }
    ];
    this.hud('VUELTA 1/3 · 1°/4');
    this.draw();
  }

  useItem() {
    if (!this.item || this.gameOver) return;
    const it = this.item;
    this.item = null;
    if (it === 'TURBO') {
      this.turboTimer = 95;
      this.speed = Math.min(340, this.speed + 95);
      sfx.clear();
    } else if (it === 'ESCUDO') {
      this.shieldTimer = 260;
      sfx.coin();
    } else if (it === 'CAPARAZÓN') {
      this.shells.push({ z: this.pos + 320, x: this.playerX, spd: 370, life: 130 });
      this.online?.sendGameEvent('kart', 'shell', { z: this.pos + 320, x: this.playerX });
      sfx.shoot();
    }
  }

  onOnlineEvent(ev) {
    if (ev.game !== 'kart') return;
    if (ev.kind === 'shell') {
      const dz = ((ev.payload.z - this.pos) + this.trackLen * this.segLen) % (this.trackLen * this.segLen);
      if (dz < 9000 || dz > this.trackLen * this.segLen - 9000) {
        if (this.shieldTimer <= 0) {
          this.spinTimer = 45;
          this.speed *= 0.4;
          sfx.hit();
        }
      }
    }
  }

  onAction(act, down) {
    super.onAction(act, down);
    if (act === 'action' && down) {
      if (!this.running && !this.gameOver) this.start();
      else this.useItem();
    }
  }

  onKey(k, down) {
    super.onKey(k, down);
    if (down && k === ' ') {
      if (!this.running && !this.gameOver) this.start();
      else this.useItem();
    }
  }

  applySensor(beta, gamma, gForce) {
    if (!this.running) return;
    this.keys.left = gamma < -10;
    this.keys.right = gamma > 10;
    if (gForce > 1.85) this.useItem();
  }

  getAllRacers() {
    const remotes = this.online ? this.online.getRemotePlayers('kart') : [];
    const list = [];
    remotes.slice(0, 3).forEach(rp => {
      list.push({ id: rp.id, name: rp.name, x: rp.state.x || 0, z: rp.state.z || 0, lap: rp.state.lap || 1, isHuman: true });
    });
    const needed = Math.max(0, 3 - list.length);
    for (let i = 0; i < needed; i++) list.push({ ...this.bots[i], isHuman: false });
    return list;
  }

  update() {
    const totalZ = this.trackLen * this.segLen;
    const accel = this.keys.arrowup || this.keys.w || this.keys.up || true; // aceleración automática tipo Mario Kart móvil + freno con ↓
    const brake = this.keys.arrowdown || this.keys.s || this.keys.down;
    const left = this.keys.arrowleft || this.keys.a || this.keys.left;
    const right = this.keys.arrowright || this.keys.d || this.keys.right;

    if (this.turboTimer > 0) this.turboTimer--;
    if (this.shieldTimer > 0) this.shieldTimer--;
    if (this.spinTimer > 0) this.spinTimer--;

    const topSpd = this.turboTimer > 0 ? 330 : this.maxSpeed;
    if (this.spinTimer > 0) {
      this.speed = Math.max(40, this.speed - 4);
    } else if (brake) {
      this.speed = Math.max(0, this.speed - 5.5);
    } else if (accel) {
      this.speed = Math.min(topSpd, this.speed + (this.turboTimer > 0 ? 5.2 : 2.3));
    }

    const segIdx = Math.floor(this.pos / this.segLen) % this.trackLen;
    const curSeg = this.segs[segIdx];

    // Dirección + fuerza centrífuga en curvas + derrape
    const steerAmt = (this.speed / this.maxSpeed) * 0.044;
    if (left) { this.playerX -= steerAmt; this.steer = -1; }
    else if (right) { this.playerX += steerAmt; this.steer = 1; }
    else { this.steer *= 0.7; }

    // Centrífuga
    this.playerX -= (curSeg.curve * 0.0085) * (this.speed / this.maxSpeed);

    // Derrape -> Mini-turbo
    if (Math.abs(this.steer) > 0.5 && Math.abs(curSeg.curve) > 1.5 && this.speed > 170) {
      this.driftCharge++;
      if (this.driftCharge % 5 === 0) this.fx.burst(W / 2 + this.steer * 16, H - 38, 2, 1.8);
      if (this.driftCharge > 55) { this.turboTimer = 42; this.driftCharge = 0; sfx.jump(); }
    } else {
      this.driftCharge = Math.max(0, this.driftCharge - 2);
    }

    // Fuera de pista (terreno rugoso)
    if (Math.abs(this.playerX) > 1.08 && this.turboTimer <= 0) {
      this.speed = Math.max(95, this.speed - 4.5);
    }
    this.playerX = Math.max(-1.7, Math.min(1.7, this.playerX));

    // Avance
    const prevPos = this.pos;
    this.pos += this.speed * 0.78;
    if (this.pos >= totalZ) {
      this.pos -= totalZ;
      this.lap++;
      sfx.clear();
      this.score += 500;
      if (this.lap > this.maxLaps) {
        this.finished = true;
        this.gameOver = true;
        this.running = false;
      }
    }

    // Paneles Turbo & Cajas de Ítems
    if (curSeg.hasBoost && Math.abs(this.playerX) < 0.55 && this.turboTimer < 20) {
      this.turboTimer = 52; sfx.jump(); this.score += 40;
    }
    if (curSeg.hasBox && curSeg.boxCd <= 0 && Math.abs(this.playerX - curSeg.boxX) < 0.36) {
      curSeg.boxCd = 160;
      if (!this.item) {
        const pool = ['TURBO', 'CAPARAZÓN', 'ESCUDO'];
        this.item = pool[Math.floor(Math.random() * pool.length)];
        sfx.coin();
      }
    }
    for (const s of this.segs) if (s.boxCd > 0) s.boxCd--;

    // Bots IA
    for (const b of this.bots) {
      const bSeg = this.segs[Math.floor(b.z / this.segLen) % this.trackLen];
      const rubber = b.z + b.lap * totalZ < this.pos + this.lap * totalZ ? 14 : -6;
      b.z += (b.spd + rubber) * 0.78;
      if (b.z >= totalZ) { b.z -= totalZ; b.lap++; }
      b.x += (-bSeg.curve * 0.004 - b.x * 0.015);
      b.x = Math.max(-0.85, Math.min(0.85, b.x));
    }

    // Caparazones
    for (const sh of this.shells) {
      sh.z = (sh.z + sh.spd * 0.78) % totalZ;
      sh.life--;
      for (const b of this.bots) {
        if (Math.abs(b.z - sh.z) < 280 && Math.abs(b.x - sh.x) < 0.45) {
          b.spd = Math.max(90, b.spd - 70);
          setTimeout(() => { b.spd = 200; }, 1600);
          sh.life = 0; this.score += 150; sfx.hit();
        }
      }
    }
    this.shells = this.shells.filter(sh => sh.life > 0);

    // Calcular posición (1°-4°)
    const racers = this.getAllRacers();
    const myProg = (this.lap - 1) * totalZ + this.pos;
    let rank = 1;
    for (const r of racers) if ((r.lap - 1) * totalZ + r.z > myProg) rank++;
    this.rank = rank;

    if (Math.floor(this.pos / 400) !== Math.floor(prevPos / 400)) this.score += 5;

    // Enviar estado Online
    this.online?.sendGameState('kart', this.score, { x: this.playerX, z: this.pos, lap: this.lap });
    this.hud(`VUELTA ${Math.min(this.lap, this.maxLaps)}/${this.maxLaps} · ${rank}°/4 · ${Math.round(this.speed)} KM/H${this.item ? ' · [' + this.item + ']' : ''}`);
  }

  draw() {
    const ctx = this.ctx, pal = getPalette();
    const totalZ = this.trackLen * this.segLen;
    const horizon = 136;

    // Cielo con gradiente monocromático sutil
    const skyGrad = ctx.createLinearGradient(0, 0, 0, horizon);
    skyGrad.addColorStop(0, pal.bg);
    skyGrad.addColorStop(1, pal.surface);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, W, horizon);

    // Sol/Luna geométrica y montañas en paralaje
    const baseSeg = Math.floor(this.pos / this.segLen) % this.trackLen;
    const skyOffset = (this.pos * 0.015) % W;
    ctx.strokeStyle = pal.muted;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(W * 0.78, 56, 20, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = pal.bg;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= W + 40; x += 40) {
      const h = 16 + Math.abs(Math.sin((x + skyOffset) * 0.012)) * 34 + Math.abs(Math.cos((x + skyOffset) * 0.028)) * 16;
      ctx.lineTo(x, horizon - h);
    }
    ctx.lineTo(W, horizon);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Suelo base
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, horizon, W, H - horizon);

    // Proyección Pseudo-3D de la pista (de lejos hacia cerca)
    const drawDist = 72;
    const projected = [];
    let camCurve = 0, dx = 0;

    for (let n = 0; n < drawDist; n++) {
      const seg = this.segs[(baseSeg + n) % this.trackLen];
      const depth = Math.max(0.8, n + 1 - (this.pos % this.segLen) / this.segLen);
      const scale = 1 / (depth * 0.085);
      dx += seg.curve * 0.35;
      camCurve += dx;
      const sx = W / 2 - (this.playerX * 190 - camCurve) * scale * 0.14;
      const sy = horizon + (96 + (seg.y - this.segs[baseSeg].y) * 0.55) * scale * 0.22;
      const rw = Math.min(W * 1.4, 290 * scale * 0.18);
      projected.push({ seg, sx, sy, rw, scale, n });
    }

    for (let n = projected.length - 1; n > 0; n--) {
      const p1 = projected[n];
      const p2 = projected[n - 1];
      if (p2.sy <= horizon || p1.sy >= H + 40 || p2.sy <= p1.sy) continue;

      const alt = Math.floor(p1.seg.i / 2) % 2 === 0;
      // Terreno lateral sombreado
      ctx.fillStyle = alt ? pal.surface : pal.bg;
      ctx.fillRect(0, p1.sy, W, p2.sy - p1.sy + 1);

      // Pista principal
      ctx.fillStyle = alt ? pal.bg : pal.surface;
      ctx.beginPath();
      ctx.moveTo(p1.sx - p1.rw, p1.sy);
      ctx.lineTo(p1.sx + p1.rw, p1.sy);
      ctx.lineTo(p2.sx + p2.rw, p2.sy);
      ctx.lineTo(p2.sx - p2.rw, p2.sy);
      ctx.closePath();
      ctx.fill();

      // Bordillos (rumble strips)
      const c1 = p1.rw * 0.12, c2 = p2.rw * 0.12;
      ctx.fillStyle = alt ? pal.ink : pal.muted;
      // Izquierdo
      ctx.beginPath();
      ctx.moveTo(p1.sx - p1.rw - c1, p1.sy); ctx.lineTo(p1.sx - p1.rw, p1.sy);
      ctx.lineTo(p2.sx - p2.rw, p2.sy); ctx.lineTo(p2.sx - p2.rw - c2, p2.sy);
      ctx.closePath(); ctx.fill();
      // Derecho
      ctx.beginPath();
      ctx.moveTo(p1.sx + p1.rw, p1.sy); ctx.lineTo(p1.sx + p1.rw + c1, p1.sy);
      ctx.lineTo(p2.sx + p2.rw + c2, p2.sy); ctx.lineTo(p2.sx + p2.rw, p2.sy);
      ctx.closePath(); ctx.fill();

      // Línea central o meta
      if (p1.seg.i < 3) {
        ctx.fillStyle = pal.ink;
        for (let k = -4; k < 4; k++) {
          if ((k + p1.seg.i) % 2 === 0) {
            const x1 = p1.sx + (k / 4) * p1.rw;
            const x2 = p1.sx + ((k + 1) / 4) * p1.rw;
            ctx.fillRect(x1, p1.sy, x2 - x1, Math.max(2, p2.sy - p1.sy));
          }
        }
      } else if (alt) {
        ctx.fillStyle = pal.muted;
        ctx.fillRect(p1.sx - Math.max(1, p1.rw * 0.02), p1.sy, Math.max(2, p1.rw * 0.04), p2.sy - p1.sy);
      }

      // Panel Boost
      if (p1.seg.hasBoost) {
        ctx.fillStyle = pal.ink;
        ctx.fillRect(p1.sx - p1.rw * 0.25, p1.sy, p1.rw * 0.5, Math.max(2, p2.sy - p1.sy));
      }

      // Pilares / Arcos laterales en 3D
      if (p1.seg.prop && p1.rw > 18) {
        const ph = p1.rw * 0.55;
        const pw = Math.max(2, p1.rw * 0.08);
        ctx.fillStyle = pal.ink;
        ctx.fillRect(p1.sx - p1.rw - pw * 2.4, p1.sy - ph, pw, ph);
        ctx.fillRect(p1.sx + p1.rw + pw * 1.4, p1.sy - ph, pw, ph);
        if (p1.seg.prop === 'arch') {
          ctx.fillRect(p1.sx - p1.rw - pw * 2.4, p1.sy - ph, (p1.rw + pw * 2.4) * 2, Math.max(2, pw * 0.6));
        }
      }

      // Caja de Ítem (?)
      if (p1.seg.hasBox && p1.seg.boxCd <= 0 && p1.rw > 16) {
        const bs = Math.max(6, p1.rw * 0.16);
        const bx = p1.sx + p1.seg.boxX * p1.rw - bs / 2;
        const by = p1.sy - bs - 3;
        ctx.fillStyle = pal.ink; ctx.fillRect(bx, by, bs, bs);
        ctx.fillStyle = pal.inv; ctx.font = `bold ${Math.max(8, Math.floor(bs * 0.7))}px IBM Plex Mono, monospace`;
        ctx.fillText('?', bx + bs * 0.28, by + bs * 0.78);
      }
    }

    // Dibujar Rivales (Online + Bots) con perspectiva
    const racers = this.getAllRacers();
    for (const r of racers) {
      let dz = r.z - this.pos;
      if (dz < -totalZ / 2) dz += totalZ;
      if (dz > totalZ / 2) dz -= totalZ;
      const segDist = Math.floor(dz / this.segLen);
      if (segDist > 1 && segDist < projected.length - 1) {
        const pr = projected[segDist];
        const kw = Math.max(12, pr.rw * 0.34);
        const kh = kw * 0.55;
        const kx = pr.sx + r.x * pr.rw - kw / 2;
        const ky = pr.sy - kh;
        this.drawKartSprite(ctx, pal, kx, ky, kw, kh, 0, r.isHuman);
        ctx.fillStyle = pal.ink;
        ctx.font = 'bold 10px IBM Plex Mono, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(r.name, kx + kw / 2, ky - 5);
        ctx.textAlign = 'left';
      }
    }

    // Dibujar Kart del Jugador (detallado con ruedas, alerón, sombra y escudo)
    const shakeY = this.speed > 180 ? Math.sin(performance.now() * 0.04) * 1.5 : 0;
    const kw = 86, kh = 46;
    const px = W / 2 - kw / 2 + this.steer * 10;
    const py = H - 64 + shakeY;
    ctx.save();
    if (this.spinTimer > 0) {
      ctx.translate(px + kw / 2, py + kh / 2);
      ctx.rotate(this.spinTimer * 0.4);
      this.drawKartSprite(ctx, pal, -kw / 2, -kh / 2, kw, kh, this.steer, true);
    } else {
      this.drawKartSprite(ctx, pal, px, py, kw, kh, this.steer, true);
    }
    ctx.restore();

    if (this.shieldTimer > 0) {
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
      ctx.beginPath(); ctx.arc(px + kw / 2, py + kh / 2, 54, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }

    // Líneas de velocidad en Turbo
    if (this.turboTimer > 0) {
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.2;
      for (let i = 0; i < 8; i++) {
        const ly = 20 + ((i * 47 + performance.now() * 0.5) % (H - 40));
        const side = i % 2 === 0 ? 0 : W - 45;
        ctx.beginPath(); ctx.moveTo(side, ly); ctx.lineTo(side + 45, ly); ctx.stroke();
      }
    }

    // HUD Integrado: Velocímetro, Ítem y Minimapa
    this.drawKartHUD(ctx, pal, racers);
    this.fx.draw(ctx, pal);

    if (!this.running || this.paused) {
      const title = this.finished ? `META · ${this.rank}° LUGAR` : this.paused ? 'PAUSA' : 'LUNA KART 3D';
      drawOverlay(ctx, W, H, pal, title, '← → girar (derrapa en curvas) · ↓ frenar · Espacio usa Ítem');
    }
  }

  drawKartSprite(ctx, pal, x, y, w, h, steer, isPlayer) {
    // Sombra
    ctx.fillStyle = pal.grid;
    ctx.fillRect(x + 4, y + h - 4, w - 8, 7);
    // Ruedas traseras
    ctx.fillStyle = pal.ink;
    ctx.fillRect(x, y + h * 0.42, w * 0.2, h * 0.55);
    ctx.fillRect(x + w * 0.8, y + h * 0.42, w * 0.2, h * 0.55);
    // Chasis
    ctx.fillStyle = isPlayer ? pal.ink : pal.surface;
    ctx.fillRect(x + w * 0.16, y + h * 0.28, w * 0.68, h * 0.52);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.8;
    ctx.strokeRect(x + w * 0.16, y + h * 0.28, w * 0.68, h * 0.52);
    // Alerón trasero
    ctx.fillStyle = pal.ink;
    ctx.fillRect(x + w * 0.12, y + h * 0.16, w * 0.76, h * 0.12);
    // Casco piloto
    ctx.fillStyle = isPlayer ? pal.inv : pal.ink;
    ctx.beginPath();
    ctx.arc(x + w * 0.5 + steer * 3, y + h * 0.2, h * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = pal.ink; ctx.stroke();
  }

  drawKartHUD(ctx, pal, racers) {
    // Caja de Ítem arriba izquierda
    ctx.fillStyle = pal.bg; ctx.fillRect(12, 12, 92, 40);
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 1.5; ctx.strokeRect(12, 12, 92, 40);
    ctx.fillStyle = pal.muted; ctx.font = '9px IBM Plex Mono, monospace'; ctx.fillText('ÍTEM [ESP]', 18, 24);
    ctx.fillStyle = pal.ink; ctx.font = 'bold 12px IBM Plex Mono, monospace'; ctx.fillText(this.item || 'VACÍO', 18, 42);

    // Velocímetro abajo derecha
    ctx.fillStyle = pal.bg; ctx.fillRect(W - 118, H - 56, 106, 44);
    ctx.strokeStyle = pal.ink; ctx.strokeRect(W - 118, H - 56, 106, 44);
    ctx.fillStyle = pal.ink; ctx.font = 'bold 18px IBM Plex Mono, monospace';
    ctx.fillText(`${Math.round(this.speed)}`, W - 110, H - 30);
    ctx.fillStyle = pal.muted; ctx.font = '10px IBM Plex Mono, monospace';
    ctx.fillText('KM/H', W - 56, H - 30);
    // Barra de velocidad
    ctx.fillStyle = pal.ink;
    ctx.fillRect(W - 110, H - 22, Math.min(90, (this.speed / 330) * 90), 5);

    // Minimapa circuito arriba derecha
    const mx = W - 52, my = 46, mr = 28;
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(mx, my, mr, mr * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
    const totalZ = this.trackLen * this.segLen;
    for (const r of racers) {
      const a = (r.z / totalZ) * Math.PI * 2 - Math.PI / 2;
      ctx.fillStyle = pal.muted; ctx.beginPath(); ctx.arc(mx + Math.cos(a) * mr, my + Math.sin(a) * mr * 0.65, 3, 0, Math.PI * 2); ctx.fill();
    }
    const ma = (this.pos / totalZ) * Math.PI * 2 - Math.PI / 2;
    ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(mx + Math.cos(ma) * mr, my + Math.sin(ma) * mr * 0.65, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

// ============================================================================
// 22. CYBER ARENA 4P (Combate de Mechs 2-4 Jugadores Online / Bots)
// ============================================================================
export class CyberArena4PGame extends FlagshipBase {
  constructor(canvas, onHud, online) { super('arena', 'CYBER ARENA 4P', canvas, onHud, online); this.reset(); }
  reset() {
    this.score = 0; this.kills = 0; this.gameOver = false;
    this.walls = [
      { x: 150, y: 95, w: 60, h: 24 }, { x: 430, y: 95, w: 60, h: 24 },
      { x: 150, y: 240, w: 60, h: 24 }, { x: 430, y: 240, w: 60, h: 24 },
      { x: 296, y: 155, w: 48, h: 48 }
    ];
    const spawns = [[60, 60], [W - 60, H - 60], [W - 60, 60], [60, H - 60]];
    const slot = this.online?.mySlot || 0;
    this.me = { x: spawns[slot][0], y: spawns[slot][1], a: 0, hp: 100, cd: 0, dash: 0 };
    this.bots = [1, 2, 3].map(i => ({ id: `b${i}`, name: `MECH-${i}`, x: spawns[i][0], y: spawns[i][1], a: Math.PI, hp: 100, cd: 20 + i * 15, vx: 0, vy: 0 }));
    this.bullets = []; this.aim = { x: W / 2, y: H / 2 };
    this.hud('HP 100 · BAJAS 0'); this.draw();
  }
  fire() {
    if (this.me.cd > 0 || this.gameOver) return;
    const b = { x: this.me.x + Math.cos(this.me.a) * 16, y: this.me.y + Math.sin(this.me.a) * 16, vx: Math.cos(this.me.a) * 7.5, vy: Math.sin(this.me.a) * 7.5, owner: 'me', life: 65, bounces: 1 };
    this.bullets.push(b);
    this.online?.sendGameEvent('arena', 'shot', { x: b.x, y: b.y, vx: b.vx, vy: b.vy });
    this.me.cd = 14; sfx.shoot();
  }
  onOnlineEvent(ev) {
    if (ev.game === 'arena' && ev.kind === 'shot') {
      this.bullets.push({ ...ev.payload, owner: ev.id, life: 65, bounces: 1 });
    }
  }
  onPointer(x, y, type) { this.aim = { x, y }; if (type === 'down') { if (!this.running) this.start(); this.fire(); } }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running) this.start(); this.fire(); } }
  hitWall(x, y, r = 10) { return this.walls.some(w => x + r > w.x && x - r < w.x + w.w && y + r > w.y && y - r < w.y + w.h); }
  update() {
    const m = this.me;
    if (m.cd > 0) m.cd--;
    let dx = 0, dy = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) dx -= 1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) dx += 1;
    if (this.keys.arrowup || this.keys.w || this.keys.up) dy -= 1;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) dy += 1;
    if (dx || dy) {
      const len = Math.hypot(dx, dy);
      const nx = Math.max(18, Math.min(W - 18, m.x + (dx / len) * 3.8));
      const ny = Math.max(18, Math.min(H - 18, m.y + (dy / len) * 3.8));
      if (!this.hitWall(nx, m.y, 12)) m.x = nx;
      if (!this.hitWall(m.x, ny, 12)) m.y = ny;
      m.a = Math.atan2(dy, dx);
    }
    if (this.aim) m.a = Math.atan2(this.aim.y - m.y, this.aim.x - m.x);
    if (this.keys[' '] || this.keys.action) this.fire();

    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    const activeBots = this.bots.slice(0, Math.max(0, 3 - remotes.length));

    for (const bot of activeBots) {
      if (bot.cd > 0) bot.cd--;
      const ang = Math.atan2(m.y - bot.y, m.x - bot.x);
      bot.a = ang;
      const nx = Math.max(20, Math.min(W - 20, bot.x + Math.cos(ang + 0.4) * 1.9));
      const ny = Math.max(20, Math.min(H - 20, bot.y + Math.sin(ang + 0.4) * 1.9));
      if (!this.hitWall(nx, bot.y, 12)) bot.x = nx;
      if (!this.hitWall(bot.x, ny, 12)) bot.y = ny;
      if (bot.cd <= 0 && Math.hypot(m.x - bot.x, m.y - bot.y) < 340) {
        this.bullets.push({ x: bot.x + Math.cos(ang) * 16, y: bot.y + Math.sin(ang) * 16, vx: Math.cos(ang) * 5.2, vy: Math.sin(ang) * 5.2, owner: bot.id, life: 65, bounces: 0 });
        bot.cd = 65 + Math.random() * 35;
      }
    }

    for (const b of this.bullets) {
      b.x += b.vx; b.y += b.vy; b.life--;
      if (b.x < 6 || b.x > W - 6 || this.hitWall(b.x, b.y, 3)) {
        if (b.bounces > 0) { b.vx *= -1; b.bounces--; } else b.life = 0;
      }
      if (b.y < 6 || b.y > H - 6) {
        if (b.bounces > 0) { b.vy *= -1; b.bounces--; } else b.life = 0;
      }
      if (b.owner !== 'me' && Math.hypot(b.x - m.x, b.y - m.y) < 14) {
        b.life = 0; m.hp -= 20; sfx.hit(); this.fx.burst(m.x, m.y, 10, 3);
        if (m.hp <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
      }
      if (b.owner === 'me') {
        for (const bot of activeBots) {
          if (Math.hypot(b.x - bot.x, b.y - bot.y) < 15) {
            b.life = 0; bot.hp -= 35; sfx.coin(); this.fx.burst(bot.x, bot.y, 10, 3);
            if (bot.hp <= 0) {
              this.kills++; this.score += 100; sfx.clear();
              bot.hp = 100; bot.x = Math.random() < 0.5 ? 50 : W - 50; bot.y = Math.random() < 0.5 ? 50 : H - 50;
            }
          }
        }
      }
    }
    this.bullets = this.bullets.filter(b => b.life > 0);
    this.online?.sendGameState('arena', this.score, { x: m.x, y: m.y, a: m.a, hp: m.hp });
    this.hud(`HP ${Math.max(0, m.hp)} · BAJAS ${this.kills} · ${remotes.length + 1}P ONLINE`);
  }
  drawMech(ctx, pal, x, y, a, hp, label, solid) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = solid ? pal.ink : pal.surface;
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
    ctx.fillRect(-12, -10, 24, 20); ctx.strokeRect(-12, -10, 24, 20);
    ctx.fillStyle = pal.ink; ctx.fillRect(6, -3, 14, 6);
    ctx.restore();
    // Barra HP
    ctx.fillStyle = pal.grid; ctx.fillRect(x - 16, y - 22, 32, 4);
    ctx.fillStyle = pal.ink; ctx.fillRect(x - 16, y - 22, (32 * Math.max(0, hp)) / 100, 4);
    if (label) { ctx.fillStyle = pal.muted; ctx.font = '9px IBM Plex Mono, monospace'; ctx.textAlign = 'center'; ctx.fillText(label, x, y - 26); ctx.textAlign = 'left'; }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = pal.grid; ctx.lineWidth = 1;
    for (let x = 0; x <= W; x += 40) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 0; y <= H; y += 40) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    for (const w of this.walls) {
      ctx.fillStyle = pal.surface; ctx.fillRect(w.x, w.y, w.w, w.h);
      ctx.strokeStyle = pal.ink; ctx.lineWidth = 2; ctx.strokeRect(w.x, w.y, w.w, w.h);
    }
    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    const activeBots = this.bots.slice(0, Math.max(0, 3 - remotes.length));
    remotes.forEach(rp => this.drawMech(ctx, pal, rp.state.x, rp.state.y, rp.state.a, rp.state.hp, rp.name, false));
    activeBots.forEach(b => this.drawMech(ctx, pal, b.x, b.y, b.a, b.hp, b.name, false));
    this.drawMech(ctx, pal, this.me.x, this.me.y, this.me.a, this.me.hp, this.online?.myName || 'TÚ', true);
    ctx.fillStyle = pal.ink;
    for (const b of this.bullets) { ctx.beginPath(); ctx.arc(b.x, b.y, 3.5, 0, Math.PI * 2); ctx.fill(); }
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'DERROTADO' : this.paused ? 'PAUSA' : 'CYBER ARENA 4P', 'WASD mover · Click/Espacio disparar · Hasta 4 jugadores online');
  }
}

// ============================================================================
// 23. TUNNEL RUSH 3D (Túnel 3D en perspectiva a alta velocidad)
// ============================================================================
export class TunnelRush3DGame extends FlagshipBase {
  constructor(canvas, onHud, online) { super('tunnel', 'TUNNEL RUSH 3D', canvas, onHud, online); this.reset(); }
  reset() {
    this.score = 0; this.gameOver = false; this.angle = 0; this.speed = 0.032;
    this.rings = Array.from({ length: 14 }, (_, i) => ({ z: (i + 1) / 14, gapStart: Math.random() * Math.PI * 2, gapSize: 1.55, rotSpd: (Math.random() - 0.5) * 0.025, hasWall: i > 3 }));
    this.hud('VEL 1.0x'); this.draw();
  }
  applySensor(beta, gamma) { if (this.running) { this.keys.left = gamma < -10; this.keys.right = gamma > 10; } }
  update() {
    if (this.keys.arrowleft || this.keys.a || this.keys.left) this.angle -= 0.075;
    if (this.keys.arrowright || this.keys.d || this.keys.right) this.angle += 0.075;
    this.speed = Math.min(0.068, 0.032 + this.score * 0.00004);
    for (const r of this.rings) {
      r.z -= this.speed;
      r.gapStart += r.rotSpd;
      if (r.z <= 0.05) {
        if (r.hasWall) {
          // Comprobar si el jugador (en la parte inferior Math.PI/2) pasa por el hueco
          const playerAng = ((Math.PI / 2 - this.angle) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
          const g1 = ((r.gapStart % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          const diff = ((playerAng - g1) + Math.PI * 2) % (Math.PI * 2);
          if (diff > r.gapSize) { this.gameOver = true; this.running = false; sfx.over(); return; }
          this.score += 25; sfx.coin();
        }
        r.z = 1.0; r.gapStart = Math.random() * Math.PI * 2; r.hasWall = true;
        this.hud(`VEL ${(this.speed / 0.032).toFixed(1)}x`);
      }
    }
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    const cx = W / 2, cy = H / 2;
    const sorted = [...this.rings].sort((a, b) => b.z - a.z);
    for (const r of sorted) {
      const rad = 28 / Math.max(0.06, r.z);
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(this.angle);
      ctx.strokeStyle = pal.grid; ctx.lineWidth = Math.max(1, 2.5 * (1 - r.z));
      ctx.beginPath(); ctx.arc(0, 0, rad, 0, Math.PI * 2); ctx.stroke();
      if (r.hasWall) {
        ctx.strokeStyle = pal.ink; ctx.lineWidth = Math.max(2, 12 * (1 - r.z));
        ctx.beginPath(); ctx.arc(0, 0, rad, r.gapStart + r.gapSize, r.gapStart + Math.PI * 2); ctx.stroke();
      }
      ctx.restore();
    }
    // Nave inferior fija
    ctx.fillStyle = pal.ink;
    ctx.beginPath(); ctx.moveTo(cx, H - 44); ctx.lineTo(cx - 12, H - 20); ctx.lineTo(cx + 12, H - 20); ctx.closePath(); ctx.fill();
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'COLISIÓN' : this.paused ? 'PAUSA' : 'TUNNEL RUSH 3D', '← → (o inclina móvil) para girar el túnel y cruzar los huecos');
  }
}

// ============================================================================
// 24. TOWER SIEGE (Tower Defense Estratégico)
// ============================================================================
export class TowerSiegeGame extends FlagshipBase {
  constructor(canvas, onHud, online) { super('tower', 'TOWER SIEGE', canvas, onHud, online); this.reset(); }
  reset() {
    this.score = 0; this.gold = 120; this.baseHp = 10; this.wave = 1; this.gameOver = false;
    this.path = [[0, 72], [170, 72], [170, 270], [410, 270], [410, 100], [640, 100]];
    this.towers = []; this.enemies = []; this.shots = []; this.selType = 0;
    this.types = [
      { name: 'CAÑÓN', cost: 40, range: 110, dmg: 22, rate: 26, slow: 0 },
      { name: 'LÁSER', cost: 70, range: 150, dmg: 38, rate: 36, slow: 0 },
      { name: 'HIELO', cost: 60, range: 105, dmg: 12, rate: 24, slow: 40 }
    ];
    this.spawnTimer = 0; this.waveLeft = 8;
    this.hud(`ORO $120 · BASE 10 · [1] CAÑÓN`); this.draw();
  }
  onKey(k, down) {
    if (!down) return;
    if (k === '1') this.selType = 0;
    if (k === '2') this.selType = 1;
    if (k === '3') this.selType = 2;
    this.hud(`ORO $${this.gold} · BASE ${this.baseHp} · [${this.selType + 1}] ${this.types[this.selType].name}`);
  }
  onAction(act, down) {
    if (down && act === 'action') { this.selType = (this.selType + 1) % 3; this.hud(`ORO $${this.gold} · BASE ${this.baseHp} · [${this.selType + 1}] ${this.types[this.selType].name}`); }
  }
  onPointer(x, y, type) {
    if (type !== 'down' || this.gameOver) return;
    if (!this.running) this.start();
    const spec = this.types[this.selType];
    if (this.gold < spec.cost || y < 28) return;
    if (this.towers.some(t => Math.hypot(t.x - x, t.y - y) < 32)) return;
    this.gold -= spec.cost;
    this.towers.push({ x, y, ...spec, cd: 0 });
    sfx.coin();
    this.hud(`ORO $${this.gold} · BASE ${this.baseHp} · [${this.selType + 1}] ${spec.name}`);
  }
  update() {
    this.spawnTimer++;
    if (this.waveLeft > 0 && this.spawnTimer >= 42) {
      this.spawnTimer = 0; this.waveLeft--;
      const boss = this.waveLeft === 0 && this.wave % 2 === 0;
      this.enemies.push({ x: 0, y: 72, seg: 1, hp: (40 + this.wave * 22) * (boss ? 2.5 : 1), maxHp: (40 + this.wave * 22) * (boss ? 2.5 : 1), spd: boss ? 0.85 : 1.2 + this.wave * 0.08, slow: 0, boss });
    }
    if (this.waveLeft === 0 && this.enemies.length === 0) {
      this.wave++; this.waveLeft = 7 + this.wave * 2; this.gold += 35; sfx.clear();
    }
    for (const e of this.enemies) {
      if (e.slow > 0) e.slow--;
      const tgt = this.path[e.seg];
      if (!tgt) { e.dead = true; this.baseHp--; sfx.hit(); if (this.baseHp <= 0) { this.gameOver = true; this.running = false; sfx.over(); } continue; }
      const ang = Math.atan2(tgt[1] - e.y, tgt[0] - e.x);
      const sp = e.spd * (e.slow > 0 ? 0.5 : 1);
      e.x += Math.cos(ang) * sp; e.y += Math.sin(ang) * sp;
      if (Math.hypot(tgt[0] - e.x, tgt[1] - e.y) < 6) e.seg++;
    }
    for (const t of this.towers) {
      if (t.cd > 0) { t.cd--; continue; }
      const target = this.enemies.find(e => !e.dead && Math.hypot(e.x - t.x, e.y - t.y) <= t.range);
      if (target) {
        t.cd = t.rate; target.hp -= t.dmg; if (t.slow) target.slow = t.slow;
        this.shots.push({ x1: t.x, y1: t.y, x2: target.x, y2: target.y, life: 6 });
        if (target.hp <= 0) { target.dead = true; this.gold += target.boss ? 45 : 14; this.score += target.boss ? 150 : 25; this.fx.burst(target.x, target.y, 8, 2.5); sfx.step(); }
      }
    }
    this.enemies = this.enemies.filter(e => !e.dead);
    this.shots.forEach(s => s.life--); this.shots = this.shots.filter(s => s.life > 0);
    this.hud(`OLEADA ${this.wave} · ORO $${this.gold} · BASE ${this.baseHp}`);
  }
  draw() {
    const ctx = this.ctx, pal = getPalette();
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);
    // Ruta
    ctx.strokeStyle = pal.surface; ctx.lineWidth = 30; ctx.lineJoin = 'round';
    ctx.beginPath(); this.path.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke();
    ctx.strokeStyle = pal.muted; ctx.lineWidth = 1.5; ctx.setLineDash([6, 6]); ctx.stroke(); ctx.setLineDash([]);
    // Torres
    for (const t of this.towers) {
      ctx.strokeStyle = pal.grid; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(t.x, t.y, t.range, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = pal.ink; ctx.fillRect(t.x - 11, t.y - 11, 22, 22);
      ctx.fillStyle = pal.inv; ctx.font = 'bold 10px IBM Plex Mono, monospace'; ctx.textAlign = 'center';
      ctx.fillText(t.name[0], t.x, t.y + 4); ctx.textAlign = 'left';
    }
    // Enemigos
    for (const e of this.enemies) {
      const r = e.boss ? 12 : 7;
      ctx.fillStyle = pal.ink; ctx.beginPath(); ctx.arc(e.x, e.y, r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = pal.muted; ctx.fillRect(e.x - 10, e.y - r - 6, 20 * Math.max(0, e.hp / e.maxHp), 3);
    }
    ctx.strokeStyle = pal.ink; ctx.lineWidth = 2;
    for (const s of this.shots) { ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke(); }
    // Barra selector superior
    ctx.fillStyle = pal.surface; ctx.fillRect(0, 0, W, 24);
    ctx.fillStyle = pal.ink; ctx.font = '11px IBM Plex Mono, monospace';
    ctx.fillText('[1] CAÑÓN $40   [2] LÁSER $70   [3] HIELO $60   · CLICK PARA CONSTRUIR', 12, 16);
    this.fx.draw(ctx, pal);
    if (!this.running || this.paused) drawOverlay(ctx, W, H, pal, this.gameOver ? 'BASE CAÍDA' : this.paused ? 'PAUSA' : 'TOWER SIEGE', 'Haz click en el mapa para colocar torres · Teclas 1/2/3 cambian torre');
  }
}
