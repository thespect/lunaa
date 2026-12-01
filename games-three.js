// LUNAA Arcade — 6 Juegos 3D Reales en Three.js WebGL con Modelos Esculpidos, Minimapa, Ítems y Config de Partida
import { sfx, saveHi, loadHi } from './games-sfx.js';
import {
  loadThree, getThemeColors, makeRoadTexture, makeGridTexture, makeItemBoxTexture,
  buildDetailedKart, buildDetailedMech, buildDetailedJet, buildDetailedCycle,
  buildItemBox3D, prepHudCanvas, formatTime
} from './games-three-models.js';

class ThreeBase {
  constructor(id, title, target, onHud, online, matchConfig) {
    this.id = id; this.title = title;
    this.container = target.container;
    this.hudCanvas = target.hudCanvas;
    this.onHud = onHud; this.online = online;
    this.cfg = matchConfig || { players: 4, laps: 3, timeLimit: 0 };
    this.is3D = true;
    this.running = false; this.paused = false; this.gameOver = false;
    this.score = 0; this.high = loadHi(id);
    this.keys = {}; this.raf = null; this.ready = false;
    this.elapsed = 0;
    this.renderer = null; this.scene = null; this.camera = null;
    this.initAsync();
  }
  async initAsync() {
    try {
      this.THREE = await loadThree();
      this.setupRenderer();
      this.buildScene();
      this.ready = true;
      this.reset(true);
      this.renderOnce();
    } catch (err) {
      this.container.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-family:monospace;padding:20px;text-align:center">Error cargando Three.js WebGL (${err.message}).</div>`;
    }
  }
  setupRenderer() {
    const THREE = this.THREE;
    this.container.innerHTML = '';
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 360;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.container.appendChild(this.renderer.domElement);
  }
  setConfig(cfg) {
    this.cfg = { ...this.cfg, ...cfg };
    if (this.ready && !this.running) this.reset(true);
  }
  resize() {
    if (!this.renderer || !this.camera) return;
    const w = this.container.clientWidth || 640;
    const h = this.container.clientHeight || 360;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderOnce();
  }
  applyTheme() {
    if (!this.ready || !this.scene) return;
    const tc = getThemeColors();
    this.scene.background = new this.THREE.Color(tc.bg);
    if (this.scene.fog) this.scene.fog.color.setHex(tc.fog);
    this.renderOnce();
  }
  hud(meta = '') {
    this.high = saveHi(this.id, this.score);
    this.onHud({ id: this.id, title: this.title, score: this.score, high: this.high, meta });
  }
  start() {
    if (!this.ready) { setTimeout(() => this.start(), 120); return; }
    if (this.gameOver) this.reset(true);
    this.running = true; this.paused = false;
    cancelAnimationFrame(this.raf);
    this.lastTime = performance.now();
    this.loop();
  }
  togglePause() {
    if (!this.running) return this.start();
    this.paused = !this.paused;
    if (!this.paused) { this.lastTime = performance.now(); this.loop(); }
    else this.drawHudOverlay();
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  draw() { this.renderOnce(); }
  drawHudOverlay() {}
  renderOnce() {
    if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera);
    this.drawHudOverlay();
  }
  onKey(k, down) { this.keys[k] = down; }
  onAction(act, down) { this.keys[act] = down; }
  onPointer() {}
  applySensor() {}
  onOnlineEvent() {}
  loop() {
    if (!this.running || this.paused) return;
    const now = performance.now();
    const dt = Math.min(0.05, (now - (this.lastTime || now)) / 1000);
    this.lastTime = now;
    this.elapsed += dt;
    if (this.cfg.timeLimit > 0 && this.elapsed >= this.cfg.timeLimit) {
      this.gameOver = true; this.running = false; sfx.over();
      this.renderOnce(); return;
    }
    this.update(dt);
    this.renderOnce();
    this.raf = requestAnimationFrame(() => this.loop());
  }
  dispose() {
    this.stop();
    if (this.renderer) { this.renderer.dispose(); this.renderer = null; }
    const h = prepHudCanvas(this.hudCanvas);
    if (h) h.ctx.clearRect(0, 0, h.w, h.h);
  }
}

// ============================================================================
// 01. LUNA KART 3D (Modelos F1 Esculpidos + Minimapa Real + Ítems Visibles + 2-4P)
// ============================================================================
export class ThreeKartGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('kart', 'LUNA KART 3D', target, onHud, online, cfg); }

  buildScene() {
    const THREE = this.THREE;
    const tc = getThemeColors();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.0052);
    this.camera = new THREE.PerspectiveCamera(62, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.2, 460);

    // Iluminación de estudio de 3 puntos
    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.95));
    const sun = new THREE.DirectionalLight(tc.light, 1.45);
    sun.position.set(70, 120, 50); sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    const d = 155; sun.shadow.camera.left = -d; sun.shadow.camera.right = d; sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 340;
    this.scene.add(sun);
    const rim = new THREE.DirectionalLight(tc.light, 0.45);
    rim.position.set(-80, 40, -60);
    this.scene.add(rim);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(1000, 1000),
      new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2; ground.position.y = -0.35; ground.receiveShadow = true;
    this.scene.add(ground);

    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.6, -82),
      new THREE.Vector3(52, 5.2, -148),
      new THREE.Vector3(138, 2.2, -138),
      new THREE.Vector3(178, 7.2, -62),
      new THREE.Vector3(150, 1.2, 30),
      new THREE.Vector3(88, 3.8, 74),
      new THREE.Vector3(24, 0.5, 82),
      new THREE.Vector3(-16, 0, 48)
    ];
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.minimapPts = this.curve.getPoints(72);
    this.roadWidth = 14.5;

    // Malla de pista
    const segs = 280, positions = [], uvs = [], indices = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = this.curve.getPointAt(t % 1);
      const tan = this.curve.getTangentAt(t % 1).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const L = p.clone().addScaledVector(right, -this.roadWidth / 2);
      const R = p.clone().addScaledVector(right, this.roadWidth / 2);
      positions.push(L.x, L.y + 0.06, L.z, R.x, R.y + 0.06, R.z);
      uvs.push(0, t * 56, 1, t * 56);
      if (i < segs) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices); roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(roadGeo, new THREE.MeshStandardMaterial({ map: makeRoadTexture(THREE, tc.bg < 0x555555), roughness: 0.68, metalness: 0.12 }));
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Arcos, pórtico de meta y arquitectura lateral
    const archMat = new THREE.MeshPhysicalMaterial({ color: tc.ink, roughness: 0.35, metalness: 0.45 });
    const monoMat = new THREE.MeshStandardMaterial({ color: tc.mid, roughness: 0.78 });
    for (let i = 0; i < 28; i++) {
      const t = i / 28;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      if (i === 0 || i % 7 === 0) {
        const arch = new THREE.Group();
        const postL = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 8.5, 12), archMat);
        postL.position.set(-this.roadWidth / 2 - 1.2, 4.25, 0); postL.castShadow = true;
        const postR = postL.clone(); postR.position.x = this.roadWidth / 2 + 1.2;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 3.6, i === 0 ? 1.8 : 0.75, 1.1), archMat);
        beam.position.set(0, 8.1, 0); beam.castShadow = true;
        arch.add(postL, postR, beam); arch.position.copy(p); arch.lookAt(p.clone().add(tan));
        this.scene.add(arch);
      } else {
        const h = 6 + (i % 4) * 5;
        const side = i % 2 === 0 ? 1 : -1;
        const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 2.0, h, 6), monoMat);
        tower.position.copy(p).addScaledVector(right, side * (this.roadWidth / 2 + 7 + (i % 3) * 3));
        tower.position.y = h / 2 - 0.3; tower.castShadow = true; tower.receiveShadow = true;
        this.scene.add(tower);
      }
    }

    // 8 Cajas de Ítems 3D (?) con textura clara + anillo orbital
    this.itemBoxes = [];
    const itemTex = makeItemBoxTexture(THREE);
    [0.09, 0.21, 0.33, 0.46, 0.58, 0.71, 0.83, 0.93].forEach((t, idx) => {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const offset = ((idx % 3) - 1) * 3.1;
      const box = buildItemBox3D(THREE, itemTex);
      box.position.copy(p).addScaledVector(right, offset);
      box.position.y += 1.65;
      this.scene.add(box);
      this.itemBoxes.push({ t, offset, baseY: box.position.y, mesh: box, cd: 0 });
    });

    // Paneles Boost luminosos sobre la pista
    this.boostPads = [0.16, 0.42, 0.66, 0.88].map(t => {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const pad = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.12, 5.2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
      pad.position.copy(p); pad.position.y += 0.12; pad.lookAt(p.clone().add(tan));
      this.scene.add(pad);
      return { t, pad };
    });

    // Kart esculpido del jugador + 3 rivales
    this.playerMesh = buildDetailedKart(THREE, 0xf4f4f5, 0x27272a, null);
    this.scene.add(this.playerMesh);
    this.rivalMeshes = [0, 1, 2].map(i => {
      const km = buildDetailedKart(THREE, i === 0 ? 0x71717a : i === 1 ? 0x3f3f46 : 0xa1a1aa, 0xffffff, `RIVAL-${i + 1}`);
      this.scene.add(km);
      return km;
    });

    this.shellMesh = new THREE.Mesh(new THREE.TorusKnotGeometry(0.55, 0.22, 24, 8), new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.15, metalness: 0.85 }));
    this.shellMesh.visible = false;
    this.scene.add(this.shellMesh);
  }

  reset() {
    if (!this.ready) return;
    this.score = 0; this.elapsed = 0; this.gameOver = false; this.finished = false;
    this.t = 0.002; this.lat = 0; this.speed = 0; this.maxSpeed = 0.088;
    this.lap = 1; this.maxLaps = Number(this.cfg.laps) || 3;
    this.totalRacers = Math.max(2, Math.min(4, Number(this.cfg.players) || 4));
    this.steer = 0; this.rank = 1;
    this.item = null; this.roulette = 0; this.turbo = 0; this.shield = 0; this.spin = 0; this.drift = 0;
    this.shell = null;
    this.bots = [
      { t: 0.016, lat: -2.8, spd: 0.068, lap: 1, name: 'BOT-ALPHA' },
      { t: 0.030, lat: 2.8, spd: 0.072, lap: 1, name: 'BOT-NOVA' },
      { t: 0.044, lat: 0.0, spd: 0.076, lap: 1, name: 'BOT-APEX' }
    ];
    this.updateTransforms(0.016);
    this.hud(`VUELTA 1/${this.maxLaps} · 1°/${this.totalRacers}`);
    this.renderOnce();
  }

  useItem() {
    if (!this.item || this.roulette > 0 || this.gameOver) return;
    const it = this.item; this.item = null;
    if (it === 'TURBO') { this.turbo = 2.2; this.speed = Math.min(0.138, this.speed + 0.045); sfx.clear(); }
    else if (it === 'ESCUDO') { this.shield = 5.5; sfx.coin(); }
    else if (it === 'CAPARAZÓN') {
      this.shell = { t: (this.t + 0.014) % 1, lat: this.lat, life: 2.6 };
      this.online?.sendGameEvent('kart', 'shell', { t: this.t, lat: this.lat });
      sfx.shoot();
    } else if (it === 'RAYO') {
      this.bots.forEach(b => { b.spd = 0.032; setTimeout(() => { b.spd = 0.072; }, 2200); });
      this.online?.sendGameEvent('kart', 'lightning', {});
      this.score += 120; sfx.clear();
    }
  }

  onOnlineEvent(ev) {
    if (ev.game !== 'kart' || this.shield > 0) return;
    if (ev.kind === 'shell' || ev.kind === 'lightning') { this.spin = 1.0; this.speed *= 0.42; sfx.hit(); }
  }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running && !this.gameOver) this.start(); else this.useItem(); } }
  onKey(k, down) { super.onKey(k, down); if (down && k === ' ') { if (!this.running && !this.gameOver) this.start(); else this.useItem(); } }
  applySensor(beta, gamma, gForce) { if (!this.running) return; this.keys.left = gamma < -10; this.keys.right = gamma > 10; if (gForce > 1.85) this.useItem(); }

  update(dt) {
    const brake = this.keys.arrowdown || this.keys.s || this.keys.down;
    const left = this.keys.arrowleft || this.keys.a || this.keys.left;
    const right = this.keys.arrowright || this.keys.d || this.keys.right;

    if (this.turbo > 0) this.turbo -= dt;
    if (this.shield > 0) this.shield -= dt;
    if (this.spin > 0) this.spin -= dt;
    if (this.roulette > 0) this.roulette = Math.max(0, this.roulette - dt);

    const targetMax = this.turbo > 0 ? 0.136 : this.maxSpeed;
    if (this.spin > 0) this.speed = Math.max(0.015, this.speed - 0.08 * dt);
    else if (brake) this.speed = Math.max(0, this.speed - 0.095 * dt);
    else this.speed = Math.min(targetMax, this.speed + (this.turbo > 0 ? 0.095 : 0.038) * dt);

    const steerRate = 10.2 * (0.4 + this.speed / this.maxSpeed);
    if (left) { this.lat -= steerRate * dt; this.steer = -1; }
    else if (right) { this.lat += steerRate * dt; this.steer = 1; }
    else { this.steer *= 0.82; }

    if (Math.abs(this.steer) > 0.6 && this.speed > 0.068) {
      this.drift += dt;
      if (this.drift > 1.25) { this.turbo = Math.max(this.turbo, 0.9); this.drift = 0; sfx.jump(); }
    } else this.drift = Math.max(0, this.drift - dt * 1.6);

    const half = this.roadWidth / 2 - 1.0;
    if (Math.abs(this.lat) > half && this.turbo <= 0) this.speed = Math.max(0.04, this.speed - 0.07 * dt);
    this.lat = Math.max(-half - 2.4, Math.min(half + 2.4, this.lat));

    this.t += this.speed * dt;
    if (this.t >= 1) {
      this.t -= 1; this.lap++; this.score += 500; sfx.clear();
      if (this.lap > this.maxLaps) { this.finished = true; this.gameOver = true; this.running = false; }
    }
    this.score += Math.round(this.speed * 18);

    // Cajas de ítems 3D
    const nowS = performance.now() * 0.002;
    for (const b of this.itemBoxes) {
      b.mesh.userData.cube.rotation.y += dt * 2.2;
      b.mesh.userData.cube.rotation.x += dt * 1.1;
      b.mesh.userData.ring.rotation.z -= dt * 2.6;
      b.mesh.position.y = b.baseY + Math.sin(nowS + b.t * 20) * 0.28;
      if (b.cd > 0) { b.cd -= dt; b.mesh.visible = b.cd <= 0; continue; }
      const dT = Math.min(Math.abs(this.t - b.t), 1 - Math.abs(this.t - b.t));
      if (dT < 0.017 && Math.abs(this.lat - b.offset) < 2.6) {
        b.cd = 4.0; b.mesh.visible = false;
        if (!this.item) {
          this.item = ['TURBO', 'CAPARAZÓN', 'ESCUDO', 'RAYO'][Math.floor(Math.random() * 4)];
          this.roulette = 0.65;
          sfx.coin();
        }
      }
    }

    // Paneles Boost
    for (const bp of this.boostPads) {
      const dT = Math.min(Math.abs(this.t - bp.t), 1 - Math.abs(this.t - bp.t));
      if (dT < 0.014 && Math.abs(this.lat) < 2.8 && this.turbo < 0.5) { this.turbo = 1.1; sfx.jump(); this.score += 40; }
    }

    // Bots (solo hasta totalRacers - 1)
    const maxRivals = this.totalRacers - 1;
    for (let i = 0; i < maxRivals; i++) {
      const bot = this.bots[i];
      const rub = (bot.lap + bot.t) < (this.lap + this.t) ? 0.008 : -0.003;
      bot.t += (bot.spd + rub) * dt;
      if (bot.t >= 1) { bot.t -= 1; bot.lap++; }
    }

    if (this.shell) {
      this.shell.t = (this.shell.t + 0.17 * dt) % 1;
      this.shell.life -= dt;
      for (let i = 0; i < maxRivals; i++) {
        const bot = this.bots[i];
        if (Math.abs(bot.t - this.shell.t) < 0.02 && Math.abs(bot.lat - this.shell.lat) < 2.8) {
          bot.spd = 0.03; setTimeout(() => { bot.spd = 0.072; }, 1600);
          this.shell.life = 0; this.score += 150; sfx.hit();
        }
      }
      if (this.shell.life <= 0) this.shell = null;
    }

    this.online?.sendGameState('kart', this.score, { t: this.t, lat: this.lat, lap: this.lap });
    this.updateTransforms(dt);

    const remotes = this.online ? this.online.getRemotePlayers('kart') : [];
    const activeRivals = [];
    for (let i = 0; i < maxRivals; i++) {
      if (remotes[i]) activeRivals.push({ t: remotes[i].state.t || 0, lap: remotes[i].state.lap || 1 });
      else activeRivals.push(this.bots[i]);
    }
    let rank = 1;
    for (const r of activeRivals) if (r.lap + r.t > this.lap + this.t) rank++;
    this.rank = rank;
    this.activeRivals = activeRivals;

    const kmh = Math.round(this.speed * 2650);
    this.hud(`VUELTA ${Math.min(this.lap, this.maxLaps)}/${this.maxLaps} · ${rank}°/${this.totalRacers} · ${kmh} KM/H`);
  }

  placeOnTrack(mesh, t, lat, spinRot = 0, steerLean = 0) {
    const THREE = this.THREE;
    const up = new THREE.Vector3(0, 1, 0);
    const p = this.curve.getPointAt(((t % 1) + 1) % 1);
    const tan = this.curve.getTangentAt(((t % 1) + 1) % 1).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    mesh.position.copy(p).addScaledVector(right, lat);
    mesh.position.y += 0.08;
    mesh.lookAt(mesh.position.clone().add(tan));
    if (spinRot) mesh.rotateY(spinRot);
    if (steerLean) mesh.rotateZ(-steerLean * 0.14);
  }

  updateTransforms(dt) {
    const THREE = this.THREE;
    this.placeOnTrack(this.playerMesh, this.t, this.lat, this.spin > 0 ? this.spin * 14 : 0, this.steer);
    this.playerMesh.userData.wheels.forEach(w => { w.rotation.x += this.speed * 220 * dt; });
    this.playerMesh.userData.flame.visible = this.turbo > 0;
    this.playerMesh.userData.shield.visible = this.shield > 0;
    if (this.shield > 0) this.playerMesh.userData.shield.rotation.y += dt * 3;

    const remotes = this.online ? this.online.getRemotePlayers('kart') : [];
    const maxRivals = this.totalRacers - 1;
    for (let i = 0; i < 3; i++) {
      const m = this.rivalMeshes[i];
      m.visible = i < maxRivals;
      if (!m.visible) continue;
      if (remotes[i]) this.placeOnTrack(m, remotes[i].state.t || 0, remotes[i].state.lat || 0);
      else this.placeOnTrack(m, this.bots[i].t, this.bots[i].lat);
      m.userData.wheels.forEach(w => { w.rotation.x += 12 * dt; });
    }

    if (this.shell) {
      this.shellMesh.visible = true;
      this.placeOnTrack(this.shellMesh, this.shell.t, this.shell.lat);
      this.shellMesh.position.y += 0.85;
      this.shellMesh.rotation.y += dt * 10;
    } else this.shellMesh.visible = false;

    const up = new THREE.Vector3(0, 1, 0);
    const p = this.curve.getPointAt(this.t % 1);
    const tan = this.curve.getTangentAt(this.t % 1).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const desiredCam = p.clone().addScaledVector(right, this.lat * 0.82).addScaledVector(tan, -8.8).add(new THREE.Vector3(0, 4.3, 0));
    this.camera.position.lerp(desiredCam, Math.min(1, dt * 9));
    const lookTgt = p.clone().addScaledVector(right, this.lat * 0.6).addScaledVector(tan, 14).add(new THREE.Vector3(0, 1.35, 0));
    this.camera.lookAt(lookTgt);
    const targetFov = this.turbo > 0 ? 78 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov += (targetFov - this.camera.fov) * dt * 6;
      this.camera.updateProjectionMatrix();
    }
  }

  drawHudOverlay() {
    const h = prepHudCanvas(this.hudCanvas);
    if (!h || !this.ready) return;
    const { ctx, w, h: hh } = h;
    const tc = getThemeColors();

    // 1. CAJA DE ÍTEM (arriba izquierda)
    ctx.fillStyle = tc.hudBg; ctx.fillRect(12, 12, 118, 54);
    ctx.strokeStyle = tc.hudInk; ctx.lineWidth = 1.6; ctx.strokeRect(12, 12, 118, 54);
    ctx.fillStyle = tc.hudMuted; ctx.font = 'bold 9.5px IBM Plex Mono, monospace';
    ctx.fillText('ÍTEM [ESPACIO]', 20, 26);
    const pool = ['TURBO', 'CAPARAZÓN', 'ESCUDO', 'RAYO'];
    const shownItem = this.roulette > 0 ? pool[Math.floor(performance.now() / 70) % 4] : (this.item || 'VACÍO');
    ctx.fillStyle = tc.hudInk; ctx.font = 'bold 14px IBM Plex Mono, monospace';
    ctx.fillText(shownItem, 20, 48);

    // 2. VUELTA Y TIEMPO (arriba centro)
    const timeVal = this.cfg.timeLimit > 0 ? Math.max(0, this.cfg.timeLimit - this.elapsed) : this.elapsed;
    ctx.fillStyle = tc.hudBg; ctx.fillRect(w / 2 - 96, 12, 192, 34);
    ctx.strokeStyle = tc.hudInk; ctx.strokeRect(w / 2 - 96, 12, 192, 34);
    ctx.fillStyle = tc.hudInk; ctx.font = 'bold 12px IBM Plex Mono, monospace'; ctx.textAlign = 'center';
    ctx.fillText(`VUELTA ${Math.min(this.lap, this.maxLaps)}/${this.maxLaps}  ·  ${formatTime(timeVal)}`, w / 2, 33);
    ctx.textAlign = 'left';

    // 3. MINIMAPA REAL DEL CIRCUITO (arriba derecha)
    const mapS = 94, mx = w - mapS - 12, my = 12;
    ctx.fillStyle = tc.hudBg; ctx.fillRect(mx, my, mapS, mapS);
    ctx.strokeStyle = tc.hudInk; ctx.lineWidth = 1.4; ctx.strokeRect(mx, my, mapS, mapS);
    if (this.minimapPts?.length) {
      const xs = this.minimapPts.map(p => p.x), zs = this.minimapPts.map(p => p.z);
      const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs);
      const toMap = pt => ({
        x: mx + 12 + ((pt.x - minX) / Math.max(1, maxX - minX)) * (mapS - 24),
        y: my + 12 + ((pt.z - minZ) / Math.max(1, maxZ - minZ)) * (mapS - 24)
      });
      ctx.strokeStyle = tc.hudMuted; ctx.lineWidth = 4; ctx.beginPath();
      this.minimapPts.forEach((pt, i) => { const m = toMap(pt); i ? ctx.lineTo(m.x, m.y) : ctx.moveTo(m.x, m.y); });
      ctx.closePath(); ctx.stroke();
      // Rivales en minimapa
      (this.activeRivals || []).forEach(r => {
        const m = toMap(this.curve.getPointAt(((r.t % 1) + 1) % 1));
        ctx.fillStyle = tc.hudMuted; ctx.beginPath(); ctx.arc(m.x, m.y, 3.2, 0, Math.PI * 2); ctx.fill();
      });
      // Jugador en minimapa
      const pm = toMap(this.curve.getPointAt(((this.t % 1) + 1) % 1));
      ctx.fillStyle = tc.hudInk; ctx.beginPath(); ctx.arc(pm.x, pm.y, 4.5, 0, Math.PI * 2); ctx.fill();
    }

    // 4. POSICIÓN (abajo izquierda)
    ctx.fillStyle = tc.hudBg; ctx.fillRect(12, hh - 56, 86, 44);
    ctx.strokeStyle = tc.hudInk; ctx.strokeRect(12, hh - 56, 86, 44);
    ctx.fillStyle = tc.hudInk; ctx.font = 'bold 22px IBM Plex Mono, monospace';
    ctx.fillText(`${this.rank}°`, 22, hh - 26);
    ctx.fillStyle = tc.hudMuted; ctx.font = '11px IBM Plex Mono, monospace';
    ctx.fillText(`/${this.totalRacers}`, 56, hh - 26);

    // 5. VELOCÍMETRO + BARRA DE DERRAPE (abajo derecha)
    const kmh = Math.round(this.speed * 2650);
    ctx.fillStyle = tc.hudBg; ctx.fillRect(w - 130, hh - 56, 118, 44);
    ctx.strokeStyle = tc.hudInk; ctx.strokeRect(w - 130, hh - 56, 118, 44);
    ctx.fillStyle = tc.hudInk; ctx.font = 'bold 18px IBM Plex Mono, monospace';
    ctx.fillText(`${kmh}`, w - 122, hh - 32);
    ctx.fillStyle = tc.hudMuted; ctx.font = '10px IBM Plex Mono, monospace';
    ctx.fillText('KM/H', w - 62, hh - 32);
    ctx.fillStyle = tc.hudInk;
    ctx.fillRect(w - 122, hh - 22, Math.min(102, (kmh / 340) * 102), 5);
  }
}

// ============================================================================
// 02. CYBER ARENA 3D (Mechs Articulados + Radar Minimapa + 2-4P Online)
// ============================================================================
export class ThreeArenaGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('arena', 'CYBER ARENA 3D', target, onHud, online, cfg); }

  buildScene() {
    const THREE = this.THREE, tc = getThemeColors();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.011);
    this.camera = new THREE.PerspectiveCamera(48, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.5, 220);
    this.camera.position.set(0, 32, 26); this.camera.lookAt(0, 0, 2);

    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.85));
    const dir = new THREE.DirectionalLight(tc.light, 1.4);
    dir.position.set(20, 38, 16); dir.castShadow = true; dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -28; dir.shadow.camera.right = 28; dir.shadow.camera.top = 28; dir.shadow.camera.bottom = -28;
    this.scene.add(dir);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = new THREE.MeshPhysicalMaterial({ color: tc.mid, roughness: 0.45, metalness: 0.35 });
    this.pillars = [[-11, -7, 4, 2.4], [11, -7, 4, 2.4], [-11, 7, 4, 2.4], [11, 7, 4, 2.4], [0, 0, 4.5, 4.5]];
    this.pillars.forEach(([x, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3.6, d), wallMat);
      m.position.set(x, 1.8, z); m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    });

    this.meMesh = buildDetailedMech(THREE, 0xf4f4f5, this.online?.myName || 'TÚ');
    this.scene.add(this.meMesh);
    this.enemyMeshes = [0, 1, 2].map(i => { const m = buildDetailedMech(THREE, 0x52525b, `MECH-${i + 1}`); this.scene.add(m); return m; });
    this.bulletGroup = new THREE.Group(); this.scene.add(this.bulletGroup);
  }

  reset() {
    if (!this.ready) return;
    this.score = 0; this.kills = 0; this.elapsed = 0; this.gameOver = false;
    this.totalPlayers = Math.max(2, Math.min(4, Number(this.cfg.players) || 4));
    const spawns = [[-17, -11], [17, 11], [17, -11], [-17, 11]];
    const slot = this.online?.mySlot || 0;
    this.me = { x: spawns[slot][0], z: spawns[slot][1], a: 0, hp: 100, cd: 0 };
    this.bots = [1, 2, 3].map(i => ({ id: `b${i}`, x: spawns[i][0], z: spawns[i][1], a: Math.PI, hp: 100, cd: 1.0 + i * 0.4 }));
    this.bullets = [];
    while (this.bulletGroup?.children.length) this.bulletGroup.remove(this.bulletGroup.children[0]);
    this.hud(`HP 100 · BAJAS 0 · ${this.totalPlayers}P`);
    this.syncMeshes();
  }

  fire() {
    if (this.me.cd > 0 || this.gameOver || !this.ready) return;
    const vx = Math.sin(this.me.a) * 26, vz = Math.cos(this.me.a) * 26;
    this.spawnBullet(this.me.x + Math.sin(this.me.a) * 1.6, this.me.z + Math.cos(this.me.a) * 1.6, vx, vz, 'me');
    this.online?.sendGameEvent('arena', 'shot3d', { x: this.me.x, z: this.me.z, vx, vz });
    this.me.cd = 0.25; sfx.shoot();
  }
  spawnBullet(x, z, vx, vz, owner) {
    const mesh = new THREE.Mesh(new this.THREE.SphereGeometry(0.32, 10, 10), new this.THREE.MeshBasicMaterial({ color: 0xffffff }));
    mesh.position.set(x, 1.35, z); this.bulletGroup.add(mesh);
    this.bullets.push({ x, z, vx, vz, owner, life: 1.8, mesh });
  }
  onOnlineEvent(ev) { if (ev.game === 'arena' && ev.kind === 'shot3d' && this.ready) this.spawnBullet(ev.payload.x, ev.payload.z, ev.payload.vx, ev.payload.vz, ev.id); }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running) this.start(); this.fire(); } }
  onPointer(x, y, type) { if (type === 'down') { if (!this.running) this.start(); this.fire(); } }
  hitPillar(x, z, r = 1.1) { return this.pillars.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + r && Math.abs(z - pz) < d / 2 + r); }

  update(dt) {
    const m = this.me; if (m.cd > 0) m.cd -= dt;
    let dx = 0, dz = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) dx -= 1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) dx += 1;
    if (this.keys.arrowup || this.keys.w || this.keys.up) dz -= 1;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) dz += 1;
    if (dx || dz) {
      const l = Math.hypot(dx, dz);
      const nx = Math.max(-21, Math.min(21, m.x + (dx / l) * 12.5 * dt));
      const nz = Math.max(-15, Math.min(15, m.z + (dz / l) * 12.5 * dt));
      if (!this.hitPillar(nx, m.z)) m.x = nx;
      if (!this.hitPillar(m.x, nz)) m.z = nz;
      m.a = Math.atan2(dx, dz);
    }
    if (this.keys[' '] || this.keys.action) this.fire();

    const maxOpps = this.totalPlayers - 1;
    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    const activeBots = this.bots.slice(0, Math.max(0, maxOpps - remotes.length));

    for (const bot of activeBots) {
      bot.cd -= dt;
      const ang = Math.atan2(m.x - bot.x, m.z - bot.z); bot.a = ang;
      const nx = Math.max(-20, Math.min(20, bot.x + Math.sin(ang + 0.45) * 5.2 * dt));
      const nz = Math.max(-14, Math.min(14, bot.z + Math.cos(ang + 0.45) * 5.2 * dt));
      if (!this.hitPillar(nx, bot.z)) bot.x = nx;
      if (!this.hitPillar(bot.x, nz)) bot.z = nz;
      if (bot.cd <= 0 && Math.hypot(m.x - bot.x, m.z - bot.z) < 26) {
        this.spawnBullet(bot.x + Math.sin(ang) * 1.6, bot.z + Math.cos(ang) * 1.6, Math.sin(ang) * 17, Math.cos(ang) * 17, bot.id);
        bot.cd = 1.4 + Math.random() * 0.8;
      }
    }

    for (const b of this.bullets) {
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt; b.mesh.position.set(b.x, 1.35, b.z);
      if (Math.abs(b.x) > 22 || Math.abs(b.z) > 16 || this.hitPillar(b.x, b.z, 0.35)) b.life = 0;
      if (b.owner !== 'me' && Math.hypot(b.x - m.x, b.z - m.z) < 1.5) {
        b.life = 0; m.hp -= 20; sfx.hit();
        if (m.hp <= 0) { this.gameOver = true; this.running = false; sfx.over(); }
      }
      if (b.owner === 'me') {
        for (const bot of activeBots) {
          if (Math.hypot(b.x - bot.x, b.z - bot.z) < 1.6) {
            b.life = 0; bot.hp -= 35; sfx.coin();
            if (bot.hp <= 0) { this.kills++; this.score += 100; sfx.clear(); bot.hp = 100; bot.x = Math.random() < 0.5 ? -18 : 18; bot.z = Math.random() < 0.5 ? -12 : 12; }
          }
        }
      }
    }
    this.bullets = this.bullets.filter(b => { if (b.life <= 0) { this.bulletGroup.remove(b.mesh); return false; } return true; });
    this.online?.sendGameState('arena', this.score, { x: m.x, z: m.z, a: m.a, hp: m.hp });
    this.syncMeshes();
    this.hud(`HP ${Math.max(0, m.hp)} · BAJAS ${this.kills} · ${this.totalPlayers}P`);
  }

  syncMeshes() {
    this.meMesh.position.set(this.me.x, 0, this.me.z); this.meMesh.rotation.y = this.me.a;
    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    const maxOpps = this.totalPlayers - 1;
    for (let i = 0; i < 3; i++) {
      const m = this.enemyMeshes[i]; m.visible = i < maxOpps;
      if (!m.visible) continue;
      if (remotes[i]) { m.position.set(remotes[i].state.x || 0, 0, remotes[i].state.z || 0); m.rotation.y = remotes[i].state.a || 0; }
      else { m.position.set(this.bots[i].x, 0, this.bots[i].z); m.rotation.y = this.bots[i].a; }
    }
    this.camera.position.x += (this.me.x * 0.25 - this.camera.position.x) * 0.08;
    this.camera.lookAt(this.me.x * 0.2, 0, this.me.z * 0.2);
  }

  drawHudOverlay() {
    const h = prepHudCanvas(this.hudCanvas); if (!h || !this.ready) return;
    const { ctx, w, h: hh } = h; const tc = getThemeColors();
    // Radar táctico arriba derecha
    const rw = 96, rh = 72, rx = w - rw - 12, ry = 12;
    ctx.fillStyle = tc.hudBg; ctx.fillRect(rx, ry, rw, rh);
    ctx.strokeStyle = tc.hudInk; ctx.strokeRect(rx, ry, rw, rh);
    const toR = (x, z) => ({ x: rx + ((x + 23) / 46) * rw, y: ry + ((z + 17) / 34) * rh });
    this.enemyMeshes.forEach(m => { if (!m.visible) return; const p = toR(m.position.x, m.position.z); ctx.fillStyle = tc.hudMuted; ctx.fillRect(p.x - 2, p.y - 2, 4, 4); });
    const mp = toR(this.me.x, this.me.z); ctx.fillStyle = tc.hudInk; ctx.beginPath(); ctx.arc(mp.x, mp.y, 3.5, 0, Math.PI * 2); ctx.fill();
    // Barra HP abajo izquierda
    ctx.fillStyle = tc.hudBg; ctx.fillRect(12, hh - 40, 126, 28);
    ctx.strokeStyle = tc.hudInk; ctx.strokeRect(12, hh - 40, 126, 28);
    ctx.fillStyle = tc.hudInk; ctx.fillRect(18, hh - 26, Math.max(0, (this.me.hp / 100) * 114), 8);
  }
}

// ============================================================================
// 03. TUNNEL RUSH 3D (Jet Esculpido + Túnel Arquitectónico 3D)
// ============================================================================
export class ThreeTunnelGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('tunnel', 'TUNNEL RUSH 3D', target, onHud, online, cfg); }
  buildScene() {
    const THREE = this.THREE, tc = getThemeColors();
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.02);
    this.camera = new THREE.PerspectiveCamera(72, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.1, 140);
    this.camera.position.set(0, -1.5, 5.8); this.camera.lookAt(0, -0.8, -30);
    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.95));
    const pt = new THREE.PointLight(tc.light, 45, 50); pt.position.set(0, 0, 2); this.scene.add(pt);

    this.tunnelGroup = new THREE.Group(); this.scene.add(this.tunnelGroup);
    const ringGeo = new THREE.TorusGeometry(6.6, 0.22, 10, 8);
    const ringMat = new THREE.MeshPhysicalMaterial({ color: tc.mid, roughness: 0.3, metalness: 0.7 });
    const barGeo = new THREE.BoxGeometry(12.2, 1.7, 0.9);
    const barMat = new THREE.MeshPhysicalMaterial({ color: tc.ink, roughness: 0.22, metalness: 0.55 });
    this.slices = [];
    for (let i = 0; i < 16; i++) {
      const slice = new THREE.Group();
      slice.add(new THREE.Mesh(ringGeo, ringMat));
      const bar = new THREE.Mesh(barGeo, barMat); bar.position.y = 1.6; slice.add(bar);
      slice.position.z = -i * 7 - 12; slice.rotation.z = Math.random() * Math.PI * 2;
      this.tunnelGroup.add(slice);
      this.slices.push({ group: slice, bar, hasBar: i > 3, rotSpd: (Math.random() - 0.5) * 0.9 });
    }
    this.ship = buildDetailedJet(THREE, tc.ink);
    this.ship.scale.setScalar(0.55); this.ship.position.set(0, -3.9, 1.2);
    this.scene.add(this.ship);
  }
  reset() {
    if (!this.ready) return;
    this.score = 0; this.elapsed = 0; this.gameOver = false; this.speed = 25; this.roll = 0;
    this.slices.forEach((s, i) => { s.group.position.z = -i * 7 - 14; s.group.rotation.z = Math.random() * Math.PI * 2; s.hasBar = i > 3; s.bar.visible = s.hasBar; });
    this.hud('VEL 1.0x'); this.renderOnce();
  }
  applySensor(beta, gamma) { if (this.running) { this.keys.left = gamma < -10; this.keys.right = gamma > 10; } }
  update(dt) {
    let steer = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) steer = -1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) steer = 1;
    this.roll += steer * 2.6 * dt;
    this.tunnelGroup.rotation.z = this.roll; this.ship.rotation.z = -steer * 0.55;
    this.speed = Math.min(56, 25 + this.score * 0.02);
    for (const s of this.slices) {
      s.group.position.z += this.speed * dt; s.group.rotation.z += s.rotSpd * dt;
      if (s.group.position.z > 0.6 && s.group.position.z < 2.2 && s.hasBar) {
        const ang = ((s.group.rotation.z + this.roll) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        if (Math.abs(ang - Math.PI) < 0.72) { this.gameOver = true; this.running = false; sfx.over(); return; }
      }
      if (s.group.position.z > 6) {
        s.group.position.z -= 16 * 7; s.group.rotation.z = Math.random() * Math.PI * 2; s.hasBar = true; s.bar.visible = true;
        this.score += 25; sfx.coin(); this.hud(`VEL ${(this.speed / 25).toFixed(1)}x`);
      }
    }
  }
}

// ============================================================================
// 04. SKY WING 3D (Vuelo 3D · Aros + Drones + Cañones Láser)
// ============================================================================
export class ThreeSkyWingGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('skywing', 'SKY WING 3D', target, onHud, online, cfg); }
  buildScene() {
    const THREE = this.THREE, tc = getThemeColors();
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.009);
    this.camera = new THREE.PerspectiveCamera(64, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.2, 260);
    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.95));
    const sun = new THREE.DirectionalLight(tc.light, 1.3); sun.position.set(30, 60, 20); this.scene.add(sun);

    const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.9 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -12; this.scene.add(ground);

    this.jet = buildDetailedJet(THREE, tc.ink);
    this.scene.add(this.jet);

    this.rings = [];
    const ringGeo = new THREE.TorusGeometry(4.2, 0.28, 12, 28);
    const ringMat = new THREE.MeshPhysicalMaterial({ color: tc.ink, roughness: 0.2, metalness: 0.8 });
    for (let i = 0; i < 8; i++) {
      const r = new THREE.Mesh(ringGeo, ringMat);
      r.position.set((Math.random() - 0.5) * 26, (Math.random() - 0.5) * 14, -35 - i * 28);
      this.scene.add(r); this.rings.push(r);
    }
    this.lasers = []; this.laserGroup = new THREE.Group(); this.scene.add(this.laserGroup);
  }
  reset() {
    if (!this.ready) return;
    this.score = 0; this.elapsed = 0; this.gameOver = false; this.jx = 0; this.jy = 0; this.cd = 0;
    this.rings.forEach((r, i) => r.position.set((Math.random() - 0.5) * 24, (Math.random() - 0.5) * 12, -35 - i * 28));
    this.hud('AROS 0'); this.renderOnce();
  }
  shoot() {
    if (this.cd > 0 || !this.ready) return;
    const m = new this.THREE.Mesh(new this.THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), new this.THREE.MeshBasicMaterial({ color: 0xffffff }));
    m.rotation.x = Math.PI / 2; m.position.set(this.jx, this.jy, -2);
    this.laserGroup.add(m); this.lasers.push({ m, life: 1.2 }); this.cd = 0.2; sfx.shoot();
  }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) this.shoot(); }
  onKey(k, down) { super.onKey(k, down); if (down && k === ' ') this.shoot(); }
  update(dt) {
    if (this.cd > 0) this.cd -= dt;
    let dx = 0, dy = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) dx -= 1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) dx += 1;
    if (this.keys.arrowup || this.keys.w || this.keys.up) dy += 1;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) dy -= 1;
    this.jx = Math.max(-16, Math.min(16, this.jx + dx * 18 * dt));
    this.jy = Math.max(-8, Math.min(10, this.jy + dy * 14 * dt));
    this.jet.position.set(this.jx, this.jy, 0);
    this.jet.rotation.z = -dx * 0.55; this.jet.rotation.x = dy * 0.3;
    this.camera.position.set(this.jx * 0.65, this.jy * 0.65 + 2.6, 10.5);
    this.camera.lookAt(this.jx, this.jy, -25);

    for (const r of this.rings) {
      r.position.z += (34 + Math.min(24, this.score * 0.03)) * dt;
      r.rotation.z += dt * 1.2;
      if (r.position.z > -1.5 && r.position.z < 1.5 && Math.hypot(r.position.x - this.jx, r.position.y - this.jy) < 4.5) {
        this.score += 100; sfx.coin(); r.position.z = -220; r.position.x = (Math.random() - 0.5) * 26; r.position.y = (Math.random() - 0.5) * 14;
        this.hud(`AROS ${Math.floor(this.score / 100)}`);
      } else if (r.position.z > 8) {
        r.position.z = -220; r.position.x = (Math.random() - 0.5) * 26; r.position.y = (Math.random() - 0.5) * 14;
      }
    }
    this.lasers = this.lasers.filter(l => {
      l.m.position.z -= 95 * dt; l.life -= dt;
      if (l.life <= 0) { this.laserGroup.remove(l.m); return false; }
      return true;
    });
  }
}

// ============================================================================
// 05. MOTO NEON 3D (Tron Light-Cycle 3D · Estelas Sólidas · Online 2-4P)
// ============================================================================
export class ThreeMotoCycleGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('moto', 'MOTO NEON 3D', target, onHud, online, cfg); }
  buildScene() {
    const THREE = this.THREE, tc = getThemeColors();
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.008);
    this.camera = new THREE.PerspectiveCamera(58, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.2, 240);
    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.9));
    const dir = new THREE.DirectionalLight(tc.light, 1.3); dir.position.set(20, 40, 20); this.scene.add(dir);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2; this.scene.add(floor);
    this.cycleMesh = buildDetailedCycle(THREE, 0xf4f4f5, this.online?.myName || 'TÚ');
    this.scene.add(this.cycleMesh);
    this.wallGroup = new THREE.Group(); this.scene.add(this.wallGroup);
  }
  reset() {
    if (!this.ready) return;
    this.score = 0; this.elapsed = 0; this.gameOver = false;
    this.px = 0; this.pz = 16; this.dir = 0; // 0:N, 1:E, 2:S, 3:O
    this.trails = []; this.trailAcc = 0;
    while (this.wallGroup?.children.length) this.wallGroup.remove(this.wallGroup.children[0]);
    this.hud('SUPERVIVENCIA 3D'); this.syncCam();
  }
  turn(delta) { this.dir = (this.dir + delta + 4) % 4; sfx.step(); }
  onKey(k, down) {
    if (!down) return;
    if (k === 'arrowleft' || k === 'a') this.turn(-1);
    if (k === 'arrowright' || k === 'd') this.turn(1);
  }
  onAction(act, down) {
    if (!down) return;
    if (act === 'left') this.turn(-1);
    if (act === 'right') this.turn(1);
  }
  update(dt) {
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const [dx, dz] = dirs[this.dir];
    const spd = 16 + Math.min(10, this.elapsed * 0.25);
    this.px += dx * spd * dt; this.pz += dz * spd * dt;
    this.score += Math.round(dt * 25);

    this.trailAcc += spd * dt;
    if (this.trailAcc >= 1.4) {
      this.trailAcc = 0;
      const wall = new this.THREE.Mesh(new this.THREE.BoxGeometry(0.55, 1.35, 1.45), new this.THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.6 }));
      wall.position.set(this.px - dx * 1.6, 0.68, this.pz - dz * 1.6);
      wall.rotation.y = this.dir % 2 === 0 ? 0 : Math.PI / 2;
      this.wallGroup.add(wall);
      this.trails.push({ x: wall.position.x, z: wall.position.z });
    }
    // Colisión con bordes o propia estela
    if (Math.abs(this.px) > 38 || Math.abs(this.pz) > 38 ||
      this.trails.slice(0, -3).some(t => Math.hypot(t.x - this.px, t.z - this.pz) < 1.1)) {
      this.gameOver = true; this.running = false; sfx.over(); return;
    }
    this.syncCam();
    this.hud(`TIEMPO ${formatTime(this.elapsed)}`);
  }
  syncCam() {
    const dirs = [[0, -1], [1, 0], [0, 1], [-1, 0]];
    const [dx, dz] = dirs[this.dir];
    this.cycleMesh.position.set(this.px, 0, this.pz);
    this.cycleMesh.rotation.y = Math.atan2(dx, dz);
    this.camera.position.lerp(new this.THREE.Vector3(this.px - dx * 11, 8.5, this.pz - dz * 11), 0.14);
    this.camera.lookAt(this.px + dx * 6, 0.8, this.pz + dz * 6);
  }
}

// ============================================================================
// 06. MARBLE ORBIT 3D (Esfera Metálica con Física en Plataformas 3D)
// ============================================================================
export class ThreeMarbleGame extends ThreeBase {
  constructor(target, onHud, online, cfg) { super('marble', 'MARBLE ORBIT 3D', target, onHud, online, cfg); }
  buildScene() {
    const THREE = this.THREE, tc = getThemeColors();
    this.scene = new THREE.Scene(); this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.012);
    this.camera = new THREE.PerspectiveCamera(56, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.2, 220);
    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.95));
    const sun = new THREE.DirectionalLight(tc.light, 1.4); sun.position.set(20, 45, 25); sun.castShadow = true; this.scene.add(sun);

    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 28, 28),
      new THREE.MeshPhysicalMaterial({ color: 0xf4f4f5, roughness: 0.12, metalness: 0.85, clearcoat: 1 })
    );
    this.ball.castShadow = true; this.scene.add(this.ball);

    const platMat = new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.7 });
    this.plats = [
      { x: 0, z: 0, w: 12, d: 12 }, { x: 0, z: -15, w: 8, d: 14 },
      { x: 11, z: -22, w: 14, d: 8 }, { x: 18, z: -36, w: 10, d: 18 },
      { x: 6, z: -48, w: 16, d: 10 }
    ];
    this.plats.forEach(p => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.2, p.d), platMat);
      m.position.set(p.x, -0.6, p.z); m.receiveShadow = true; this.scene.add(m);
    });

    this.gems = [];
    const gemGeo = new THREE.OctahedronGeometry(0.65, 0);
    const gemMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, metalness: 0.9 });
    [[0, -10], [0, -18], [9, -22], [18, -32], [18, -40], [6, -48]].forEach(([x, z]) => {
      const g = new THREE.Mesh(gemGeo, gemMat); g.position.set(x, 1.1, z); this.scene.add(g);
      this.gems.push({ x, z, m: g, taken: false });
    });
  }
  reset() {
    if (!this.ready) return;
    this.score = 0; this.elapsed = 0; this.gameOver = false;
    this.bx = 0; this.by = 0.9; this.bz = 0; this.vx = 0; this.vy = 0; this.vz = 0;
    this.gems.forEach(g => { g.taken = false; g.m.visible = true; });
    this.hud('GEMAS 0/6'); this.sync();
  }
  applySensor(beta, gamma) { if (this.running) { this.keys.left = gamma < -8; this.keys.right = gamma > 8; this.keys.up = beta < 25; this.keys.down = beta > 45; } }
  update(dt) {
    const acc = 24;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) this.vx -= acc * dt;
    if (this.keys.arrowright || this.keys.d || this.keys.right) this.vx += acc * dt;
    if (this.keys.arrowup || this.keys.w || this.keys.up) this.vz -= acc * dt;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) this.vz += acc * dt;
    this.vx *= 0.96; this.vz *= 0.96;
    this.bx += this.vx * dt; this.bz += this.vz * dt;
    const onPlat = this.plats.some(p => Math.abs(this.bx - p.x) <= p.w / 2 + 0.4 && Math.abs(this.bz - p.z) <= p.d / 2 + 0.4);
    if (onPlat && this.by >= 0.85) { this.by = 0.9; this.vy = 0; if (this.keys[' '] || this.keys.action) { this.vy = 9.5; sfx.jump(); } }
    else { this.vy -= 24 * dt; this.by += this.vy * dt; }
    if (this.by < -14) { this.gameOver = true; this.running = false; sfx.over(); return; }

    for (const g of this.gems) {
      g.m.rotation.y += dt * 2.5;
      if (!g.taken && Math.hypot(g.x - this.bx, g.z - this.bz) < 1.5) {
        g.taken = true; g.m.visible = false; this.score += 150; sfx.coin();
        const taken = this.gems.filter(x => x.taken).length;
        this.hud(`GEMAS ${taken}/${this.gems.length}`);
        if (taken === this.gems.length) { this.score += 500; sfx.clear(); this.reset(); }
      }
    }
    this.sync();
  }
  sync() {
    this.ball.position.set(this.bx, this.by, this.bz);
    this.ball.rotation.x += this.vz * 0.04; this.ball.rotation.z -= this.vx * 0.04;
    this.camera.position.set(this.bx, this.by + 8.5, this.bz + 11.5);
    this.camera.lookAt(this.bx, this.by, this.bz - 4);
  }
}
