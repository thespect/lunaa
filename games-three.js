// LUNAA Arcade — Motores 3D Reales con Three.js WebGL (Iluminación, Sombras, Niebla, Modelos 3D)
// #01 Luna Kart 3D (Online 2-4P) · #02 Cyber Arena 3D (Online 2-4P) · #03 Tunnel Rush 3D
import { sfx, saveHi, loadHi } from './games-sfx.js';

let THREE_MOD = null;
async function loadThree() {
  if (THREE_MOD) return THREE_MOD;
  THREE_MOD = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  return THREE_MOD;
}

function getThemeColors() {
  const theme = document.documentElement.dataset.theme || 'dark';
  if (theme === 'light') return { bg: 0xeaeae4, fog: 0xeaeae4, ground: 0xd6d6ce, road: 0x262626, ink: 0x111111, mid: 0x555555, hi: 0xffffff, light: 0xffffff };
  if (theme === 'paper') return { bg: 0xe6dfd0, fog: 0xe6dfd0, ground: 0xd2c9b6, road: 0x2b261e, ink: 0x1c1914, mid: 0x615848, hi: 0xf7f2e8, light: 0xfff8eb };
  if (theme === 'contrast') return { bg: 0x000000, fog: 0x000000, ground: 0x080808, road: 0x161616, ink: 0xffffff, mid: 0xaaaaaa, hi: 0xffffff, light: 0xffffff };
  return { bg: 0x09090b, fog: 0x09090b, ground: 0x141417, road: 0x1f1f24, ink: 0xf4f4f5, mid: 0x71717a, hi: 0xffffff, light: 0xffffff };
}

function makeRoadTexture(THREE, darkMode) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = darkMode ? '#1b1b1f' : '#2a2a2e';
  ctx.fillRect(0, 0, 256, 256);
  // Grano sutil de asfalto
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  // Bordillos alternados
  for (let y = 0; y < 256; y += 32) {
    ctx.fillStyle = (y / 32) % 2 === 0 ? '#f5f5f5' : '#3a3a40';
    ctx.fillRect(0, y, 16, 32);
    ctx.fillRect(240, y, 16, 32);
  }
  // Línea central discontinua
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillRect(125, 16, 6, 96);
  ctx.fillRect(125, 144, 6, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 48);
  return tex;
}

function makeGridTexture(THREE, tc) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + tc.ground.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#' + tc.mid.toString(16).padStart(6, '0');
  ctx.globalAlpha = 0.28;
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  return tex;
}

function makeNameSprite(THREE, text, isPrimary) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isPrimary ? '#ffffff' : '#18181b';
  ctx.fillRect(16, 12, 224, 40);
  ctx.strokeStyle = isPrimary ? '#111111' : '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 12, 224, 40);
  ctx.fillStyle = isPrimary ? '#111111' : '#ffffff';
  ctx.font = 'bold 24px IBM Plex Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text.slice(0, 11), 128, 40);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.2, 0.8, 1);
  return sp;
}

function buildKartMesh(THREE, primaryColor, accentColor, label) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.32, metalness: 0.45 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7, metalness: 0.2 });
  const accMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.25, metalness: 0.6 });

  // Chasis principal esculpido
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.42, 2.7), bodyMat);
  base.position.y = 0.42; base.castShadow = true; base.receiveShadow = true;
  g.add(base);

  // Trompa delantera aerodinámica
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 1.0), accMat);
  nose.position.set(0, 0.36, 1.55); nose.castShadow = true;
  g.add(nose);

  // Alerón trasero + soportes
  const wing = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.1, 0.42), accMat);
  wing.position.set(0, 1.08, -1.25); wing.castShadow = true;
  g.add(wing);
  [-0.55, 0.55].forEach(x => {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.2), darkMat);
    strut.position.set(x, 0.82, -1.2); g.add(strut);
  });

  // Piloto y casco
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 0.6), darkMat);
  torso.position.set(0, 0.82, -0.15); torso.castShadow = true; g.add(torso);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 14), accMat);
  helmet.position.set(0, 1.24, -0.1); helmet.castShadow = true; g.add(helmet);

  // 4 Ruedas
  const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.32, 14);
  wheelGeo.rotateZ(Math.PI / 2);
  const wheels = [];
  [[-0.86, 0.34, 0.95], [0.86, 0.34, 0.95], [-0.92, 0.38, -0.95], [0.92, 0.38, -0.95]].forEach(([x, y, z]) => {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(x, y, z); w.castShadow = true;
    g.add(w); wheels.push(w);
  });

  // Llama de turbo trasera
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.24, 1.1, 8),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })
  );
  flame.rotation.x = -Math.PI / 2;
  flame.position.set(0, 0.44, -1.9);
  flame.visible = false;
  g.add(flame);

  // Escudo translúcido
  const shield = new THREE.Mesh(
    new THREE.IcosahedronGeometry(1.85, 1),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.45 })
  );
  shield.position.y = 0.8; shield.visible = false;
  g.add(shield);

  if (label) {
    const sp = makeNameSprite(THREE, label, primaryColor === 0xf4f4f5);
    sp.position.set(0, 2.25, 0);
    g.add(sp);
  }

  g.userData = { wheels, flame, shield };
  return g;
}

class ThreeBase {
  constructor(id, title, container, onHud, online) {
    this.id = id; this.title = title; this.container = container;
    this.onHud = onHud; this.online = online;
    this.is3D = true;
    this.running = false; this.paused = false; this.gameOver = false;
    this.score = 0; this.high = loadHi(id);
    this.keys = {}; this.raf = null; this.ready = false;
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
      this.container.innerHTML = `<div style="display:grid;place-items:center;height:100%;font-family:monospace;padding:20px;text-align:center">No se pudo cargar Three.js WebGL (${err.message}). Verifica tu conexión a internet.</div>`;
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
    this.container.appendChild(this.renderer.domElement);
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
  }
  stop() { this.running = false; cancelAnimationFrame(this.raf); }
  draw() { this.renderOnce(); }
  renderOnce() { if (this.renderer && this.scene && this.camera) this.renderer.render(this.scene, this.camera); }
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
    this.update(dt);
    this.renderOnce();
    this.raf = requestAnimationFrame(() => this.loop());
  }
  dispose() {
    this.stop();
    if (this.renderer) { this.renderer.dispose(); this.renderer = null; }
  }
}

// ============================================================================
// 01. LUNA KART 3D (Three.js WebGL Real · Circuito 3D · Online 2-4P)
// ============================================================================
export class ThreeKartGame extends ThreeBase {
  constructor(container, onHud, online) { super('kart', 'LUNA KART 3D', container, onHud, online); }

  buildScene() {
    const THREE = this.THREE;
    const tc = getThemeColors();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.0065);

    this.camera = new THREE.PerspectiveCamera(64, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.2, 420);

    // Iluminación dramática con sombras
    const hemi = new THREE.HemisphereLight(tc.light, tc.ground, 0.85);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(tc.light, 1.35);
    sun.position.set(60, 110, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 320;
    const d = 140;
    sun.shadow.camera.left = -d; sun.shadow.camera.right = d; sun.shadow.camera.top = d; sun.shadow.camera.bottom = -d;
    this.scene.add(sun);

    // Suelo amplio con cuadrícula arquitectónica
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(900, 900),
      new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.92 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.35;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // Circuito cerrado 3D (CatmullRomCurve3 con colinas y curvas técnicas)
    const pts = [
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0.5, -75),
      new THREE.Vector3(45, 4.5, -135),
      new THREE.Vector3(125, 2.0, -130),
      new THREE.Vector3(165, 6.5, -60),
      new THREE.Vector3(140, 1.0, 25),
      new THREE.Vector3(85, 3.5, 65),
      new THREE.Vector3(25, 0.5, 75),
      new THREE.Vector3(-12, 0, 45)
    ];
    this.curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.5);
    this.roadWidth = 13.5;

    // Construir malla de carretera 3D siguiendo la curva
    const segs = 260;
    const positions = [], uvs = [], indices = [];
    const up = new THREE.Vector3(0, 1, 0);
    for (let i = 0; i <= segs; i++) {
      const t = i / segs;
      const p = this.curve.getPointAt(t % 1);
      const tan = this.curve.getTangentAt(t % 1).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const L = p.clone().addScaledVector(right, -this.roadWidth / 2);
      const R = p.clone().addScaledVector(right, this.roadWidth / 2);
      positions.push(L.x, L.y + 0.05, L.z, R.x, R.y + 0.05, R.z);
      uvs.push(0, t * 48, 1, t * 48);
      if (i < segs) {
        const a = i * 2, b = a + 1, c = a + 2, dd = a + 3;
        indices.push(a, b, c, b, dd, c);
      }
    }
    const roadGeo = new THREE.BufferGeometry();
    roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    roadGeo.setIndex(indices);
    roadGeo.computeVertexNormals();
    const roadMesh = new THREE.Mesh(
      roadGeo,
      new THREE.MeshStandardMaterial({ map: makeRoadTexture(THREE, tc.bg < 0x555555), roughness: 0.72, metalness: 0.1 })
    );
    roadMesh.receiveShadow = true;
    this.scene.add(roadMesh);

    // Arcos arquitectónicos, meta y monolitos al costado
    const archMat = new THREE.MeshStandardMaterial({ color: tc.ink, roughness: 0.4, metalness: 0.35 });
    const monoMat = new THREE.MeshStandardMaterial({ color: tc.mid, roughness: 0.8 });
    for (let i = 0; i < 24; i++) {
      const t = i / 24;
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();

      if (i === 0 || i % 6 === 0) {
        const arch = new THREE.Group();
        const postL = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8, 0.9), archMat);
        postL.position.set(-this.roadWidth / 2 - 1.1, 4, 0); postL.castShadow = true;
        const postR = postL.clone(); postR.position.x = this.roadWidth / 2 + 1.1;
        const beam = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 3.2, i === 0 ? 1.8 : 0.8, 1.1), archMat);
        beam.position.set(0, 7.6, 0); beam.castShadow = true;
        arch.add(postL, postR, beam);
        arch.position.copy(p);
        arch.lookAt(p.clone().add(tan));
        this.scene.add(arch);
      } else {
        // Monolitos/torres laterales
        const h = 5 + (i % 4) * 4.5;
        const side = i % 2 === 0 ? 1 : -1;
        const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, h, 3.2), monoMat);
        m.position.copy(p).addScaledVector(right, side * (this.roadWidth / 2 + 6 + (i % 3) * 3));
        m.position.y = h / 2 - 0.3;
        m.castShadow = true; m.receiveShadow = true;
        this.scene.add(m);
      }
    }

    // Cajas de Ítems 3D (?) flotantes y rotatorias + Paneles Boost
    this.itemBoxes = [];
    const boxGeo = new THREE.BoxGeometry(1.5, 1.5, 1.5);
    const boxMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0x333333, roughness: 0.15, metalness: 0.7 });
    [0.14, 0.34, 0.56, 0.78].forEach((t, idx) => {
      const p = this.curve.getPointAt(t);
      const tan = this.curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, up).normalize();
      const offset = ((idx % 3) - 1) * 2.8;
      const mesh = new THREE.Mesh(boxGeo, boxMat);
      mesh.position.copy(p).addScaledVector(right, offset);
      mesh.position.y += 1.35;
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.itemBoxes.push({ t, offset, mesh, cd: 0 });
    });

    // Kart del jugador
    this.playerMesh = buildKartMesh(THREE, 0xf4f4f5, 0x27272a, null);
    this.scene.add(this.playerMesh);

    // Rivales 3D (Bots o Jugadores Online)
    this.rivalMeshes = [0, 1, 2].map(i => {
      const km = buildKartMesh(THREE, i === 0 ? 0x71717a : i === 1 ? 0x3f3f46 : 0xa1a1aa, 0xffffff, `RIVAL-${i + 1}`);
      this.scene.add(km);
      return km;
    });

    // Caparazón 3D
    this.shellMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(0.75, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2, metalness: 0.8 }));
    this.shellMesh.visible = false;
    this.scene.add(this.shellMesh);
  }

  reset() {
    if (!this.ready) return;
    this.score = 0; this.gameOver = false; this.finished = false;
    this.t = 0.002; this.lat = 0; this.speed = 0; this.maxSpeed = 0.088;
    this.lap = 1; this.maxLaps = 3; this.steer = 0; this.rank = 1;
    this.item = null; this.turbo = 0; this.shield = 0; this.spin = 0; this.drift = 0;
    this.shell = null;
    this.bots = [
      { t: 0.018, lat: -2.6, spd: 0.068, lap: 1, name: 'BOT-ALPHA' },
      { t: 0.032, lat: 2.6, spd: 0.072, lap: 1, name: 'BOT-NOVA' },
      { t: 0.048, lat: 0.0, spd: 0.076, lap: 1, name: 'BOT-APEX' }
    ];
    this.updateTransforms(0.016);
    this.hud('VUELTA 1/3 · 1°/4 · 0 KM/H');
    this.renderOnce();
  }

  useItem() {
    if (!this.item || this.gameOver) return;
    const it = this.item; this.item = null;
    if (it === 'TURBO') { this.turbo = 2.0; this.speed = Math.min(0.132, this.speed + 0.04); sfx.clear(); }
    else if (it === 'ESCUDO') { this.shield = 5.0; sfx.coin(); }
    else if (it === 'CAPARAZÓN') {
      this.shell = { t: (this.t + 0.012) % 1, lat: this.lat, life: 2.4 };
      this.online?.sendGameEvent('kart', 'shell', { t: this.t, lat: this.lat });
      sfx.shoot();
    }
  }

  onOnlineEvent(ev) {
    if (ev.game === 'kart' && ev.kind === 'shell' && this.shield <= 0) {
      this.spin = 1.0; this.speed *= 0.4; sfx.hit();
    }
  }
  onAction(act, down) {
    super.onAction(act, down);
    if (act === 'action' && down) { if (!this.running && !this.gameOver) this.start(); else this.useItem(); }
  }
  onKey(k, down) {
    super.onKey(k, down);
    if (down && k === ' ') { if (!this.running && !this.gameOver) this.start(); else this.useItem(); }
  }
  applySensor(beta, gamma, gForce) {
    if (!this.running) return;
    this.keys.left = gamma < -10; this.keys.right = gamma > 10;
    if (gForce > 1.85) this.useItem();
  }

  update(dt) {
    const brake = this.keys.arrowdown || this.keys.s || this.keys.down;
    const left = this.keys.arrowleft || this.keys.a || this.keys.left;
    const right = this.keys.arrowright || this.keys.d || this.keys.right;

    if (this.turbo > 0) this.turbo -= dt;
    if (this.shield > 0) this.shield -= dt;
    if (this.spin > 0) this.spin -= dt;

    const targetMax = this.turbo > 0 ? 0.132 : this.maxSpeed;
    if (this.spin > 0) this.speed = Math.max(0.015, this.speed - 0.08 * dt);
    else if (brake) this.speed = Math.max(0, this.speed - 0.09 * dt);
    else this.speed = Math.min(targetMax, this.speed + (this.turbo > 0 ? 0.09 : 0.036) * dt);

    const steerRate = 9.5 * (0.4 + this.speed / this.maxSpeed);
    if (left) { this.lat -= steerRate * dt; this.steer = -1; }
    else if (right) { this.lat += steerRate * dt; this.steer = 1; }
    else { this.steer *= 0.82; }

    // Derrape -> Mini-turbo
    if (Math.abs(this.steer) > 0.6 && this.speed > 0.068) {
      this.drift += dt;
      if (this.drift > 1.35) { this.turbo = Math.max(this.turbo, 0.85); this.drift = 0; sfx.jump(); }
    } else this.drift = Math.max(0, this.drift - dt * 1.5);

    // Fuera de pista frena
    const half = this.roadWidth / 2 - 0.9;
    if (Math.abs(this.lat) > half && this.turbo <= 0) this.speed = Math.max(0.038, this.speed - 0.07 * dt);
    this.lat = Math.max(-half - 2.4, Math.min(half + 2.4, this.lat));

    this.t += this.speed * dt;
    if (this.t >= 1) {
      this.t -= 1; this.lap++; this.score += 500; sfx.clear();
      if (this.lap > this.maxLaps) { this.finished = true; this.gameOver = true; this.running = false; }
    }
    this.score += Math.round(this.speed * 18);

    // Cajas de ítems
    for (const b of this.itemBoxes) {
      b.mesh.rotation.y += dt * 2.2;
      b.mesh.rotation.x += dt * 1.1;
      if (b.cd > 0) { b.cd -= dt; b.mesh.visible = b.cd <= 0; continue; }
      const dT = Math.min(Math.abs(this.t - b.t), 1 - Math.abs(this.t - b.t));
      if (dT < 0.015 && Math.abs(this.lat - b.offset) < 2.2) {
        b.cd = 4.5; b.mesh.visible = false;
        if (!this.item) {
          this.item = ['TURBO', 'CAPARAZÓN', 'ESCUDO'][Math.floor(Math.random() * 3)];
          sfx.coin();
        }
      }
    }

    // Bots
    for (const bot of this.bots) {
      const rub = (bot.lap + bot.t) < (this.lap + this.t) ? 0.008 : -0.003;
      bot.t += (bot.spd + rub) * dt;
      if (bot.t >= 1) { bot.t -= 1; bot.lap++; }
    }

    // Caparazón 3D
    if (this.shell) {
      this.shell.t = (this.shell.t + 0.16 * dt) % 1;
      this.shell.life -= dt;
      for (const bot of this.bots) {
        if (Math.abs(bot.t - this.shell.t) < 0.018 && Math.abs(bot.lat - this.shell.lat) < 2.6) {
          bot.spd = 0.032; setTimeout(() => { bot.spd = 0.072; }, 1600);
          this.shell.life = 0; this.score += 150; sfx.hit();
        }
      }
      if (this.shell.life <= 0) this.shell = null;
    }

    // Online sync
    this.online?.sendGameState('kart', this.score, { t: this.t, lat: this.lat, lap: this.lap });

    this.updateTransforms(dt);

    const remotes = this.online ? this.online.getRemotePlayers('kart') : [];
    const racers = [
      ...remotes.slice(0, 3).map(r => ({ t: r.state.t || 0, lap: r.state.lap || 1 })),
      ...this.bots.slice(0, Math.max(0, 3 - remotes.length))
    ];
    let rank = 1;
    for (const r of racers) if (r.lap + r.t > this.lap + this.t) rank++;
    this.rank = rank;

    const kmh = Math.round(this.speed * 2650);
    this.hud(`VUELTA ${Math.min(this.lap, this.maxLaps)}/${this.maxLaps} · ${rank}°/4 · ${kmh} KM/H${this.item ? ' · [' + this.item + ']' : ''}`);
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

    // Rivales (Online prioritario, resto bots)
    const remotes = this.online ? this.online.getRemotePlayers('kart') : [];
    for (let i = 0; i < 3; i++) {
      const m = this.rivalMeshes[i];
      if (remotes[i]) {
        this.placeOnTrack(m, remotes[i].state.t || 0, remotes[i].state.lat || 0);
      } else {
        this.placeOnTrack(m, this.bots[i].t, this.bots[i].lat);
      }
      m.userData.wheels.forEach(w => { w.rotation.x += 12 * dt; });
    }

    // Caparazón 3D
    if (this.shell) {
      this.shellMesh.visible = true;
      this.placeOnTrack(this.shellMesh, this.shell.t, this.shell.lat);
      this.shellMesh.position.y += 0.7;
      this.shellMesh.rotation.y += dt * 10;
    } else this.shellMesh.visible = false;

    // Cámara tercera persona dinámica con FOV turbo
    const up = new THREE.Vector3(0, 1, 0);
    const p = this.curve.getPointAt(this.t % 1);
    const tan = this.curve.getTangentAt(this.t % 1).normalize();
    const right = new THREE.Vector3().crossVectors(tan, up).normalize();
    const desiredCam = p.clone()
      .addScaledVector(right, this.lat * 0.85)
      .addScaledVector(tan, -8.2)
      .add(new THREE.Vector3(0, 4.1, 0));
    this.camera.position.lerp(desiredCam, Math.min(1, dt * 9));
    const lookTgt = p.clone().addScaledVector(right, this.lat * 0.65).addScaledVector(tan, 12).add(new THREE.Vector3(0, 1.3, 0));
    this.camera.lookAt(lookTgt);
    const targetFov = this.turbo > 0 ? 78 : 64;
    if (Math.abs(this.camera.fov - targetFov) > 0.2) {
      this.camera.fov += (targetFov - this.camera.fov) * dt * 6;
      this.camera.updateProjectionMatrix();
    }
  }
}

// ============================================================================
// 02. CYBER ARENA 3D (Three.js WebGL · Combate de Mechs 2-4P Online)
// ============================================================================
export class ThreeArenaGame extends ThreeBase {
  constructor(container, onHud, online) { super('arena', 'CYBER ARENA 3D', container, onHud, online); }

  buildMech(primaryColor, label) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.35, metalness: 0.55 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 });
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.9, 1.9), mat);
    hull.position.y = 0.55; hull.castShadow = true; g.add(hull);
    const turret = new THREE.Group();
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.55, 8), dark);
    head.position.y = 1.25; head.castShadow = true; turret.add(head);
    const barrel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.5), mat);
    barrel.position.set(0, 1.25, 0.9); barrel.castShadow = true; turret.add(barrel);
    g.add(turret);
    if (label) {
      const sp = makeNameSprite(THREE, label, primaryColor === 0xf4f4f5);
      sp.position.set(0, 2.5, 0); g.add(sp);
    }
    g.userData = { turret };
    return g;
  }

  buildScene() {
    const THREE = this.THREE;
    const tc = getThemeColors();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.012);
    this.camera = new THREE.PerspectiveCamera(50, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.5, 200);
    this.camera.position.set(0, 32, 26);
    this.camera.lookAt(0, 0, 2);

    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.8));
    const dir = new THREE.DirectionalLight(tc.light, 1.3);
    dir.position.set(18, 36, 14); dir.castShadow = true;
    dir.shadow.mapSize.set(1024, 1024);
    dir.shadow.camera.left = -28; dir.shadow.camera.right = 28; dir.shadow.camera.top = 28; dir.shadow.camera.bottom = -28;
    this.scene.add(dir);

    const floor = new THREE.Mesh(new THREE.PlaneGeometry(46, 34), new THREE.MeshStandardMaterial({ map: makeGridTexture(THREE, tc), roughness: 0.88 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.scene.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ color: tc.mid, roughness: 0.6, metalness: 0.25 });
    // Muros perimetrales y pilares tácticos
    this.pillars = [[-11, -7, 4, 2.4], [11, -7, 4, 2.4], [-11, 7, 4, 2.4], [11, 7, 4, 2.4], [0, 0, 4.5, 4.5]];
    this.pillars.forEach(([x, z, w, d]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 3.2, d), wallMat);
      m.position.set(x, 1.6, z); m.castShadow = true; m.receiveShadow = true;
      this.scene.add(m);
    });

    this.meMesh = this.buildMech(0xf4f4f5, this.online?.myName || 'TÚ');
    this.scene.add(this.meMesh);
    this.enemyMeshes = [0, 1, 2].map(i => {
      const m = this.buildMech(0x52525b, `MECH-${i + 1}`);
      this.scene.add(m); return m;
    });
    this.bulletGroup = new THREE.Group();
    this.scene.add(this.bulletGroup);
  }

  reset() {
    if (!this.ready) return;
    this.score = 0; this.kills = 0; this.gameOver = false;
    const spawns = [[-17, -11], [17, 11], [17, -11], [-17, 11]];
    const slot = this.online?.mySlot || 0;
    this.me = { x: spawns[slot][0], z: spawns[slot][1], a: 0, hp: 100, cd: 0 };
    this.bots = [1, 2, 3].map(i => ({ id: `b${i}`, x: spawns[i][0], z: spawns[i][1], a: Math.PI, hp: 100, cd: 1.0 + i * 0.4 }));
    this.bullets = [];
    this.clearBullets();
    this.hud('HP 100 · BAJAS 0');
    this.syncMeshes();
  }

  clearBullets() { while (this.bulletGroup?.children.length) this.bulletGroup.remove(this.bulletGroup.children[0]); }

  fire() {
    if (this.me.cd > 0 || this.gameOver || !this.ready) return;
    const vx = Math.sin(this.me.a) * 24, vz = Math.cos(this.me.a) * 24;
    this.spawnBullet(this.me.x + Math.sin(this.me.a) * 1.6, this.me.z + Math.cos(this.me.a) * 1.6, vx, vz, 'me');
    this.online?.sendGameEvent('arena', 'shot3d', { x: this.me.x, z: this.me.z, vx, vz });
    this.me.cd = 0.26; sfx.shoot();
  }

  spawnBullet(x, z, vx, vz, owner) {
    const THREE = this.THREE;
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 8, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    mesh.position.set(x, 1.2, z);
    this.bulletGroup.add(mesh);
    this.bullets.push({ x, z, vx, vz, owner, life: 1.8, mesh });
  }

  onOnlineEvent(ev) {
    if (ev.game === 'arena' && ev.kind === 'shot3d' && this.ready) {
      this.spawnBullet(ev.payload.x, ev.payload.z, ev.payload.vx, ev.payload.vz, ev.id);
    }
  }
  onAction(act, down) { super.onAction(act, down); if (act === 'action' && down) { if (!this.running) this.start(); this.fire(); } }
  onPointer(x, y, type) { if (type === 'down') { if (!this.running) this.start(); this.fire(); } }

  hitPillar(x, z, r = 1.1) {
    return this.pillars.some(([px, pz, w, d]) => Math.abs(x - px) < w / 2 + r && Math.abs(z - pz) < d / 2 + r);
  }

  update(dt) {
    const m = this.me;
    if (m.cd > 0) m.cd -= dt;
    let dx = 0, dz = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) dx -= 1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) dx += 1;
    if (this.keys.arrowup || this.keys.w || this.keys.up) dz -= 1;
    if (this.keys.arrowdown || this.keys.s || this.keys.down) dz += 1;
    if (dx || dz) {
      const l = Math.hypot(dx, dz);
      const nx = Math.max(-21, Math.min(21, m.x + (dx / l) * 12 * dt));
      const nz = Math.max(-15, Math.min(15, m.z + (dz / l) * 12 * dt));
      if (!this.hitPillar(nx, m.z)) m.x = nx;
      if (!this.hitPillar(m.x, nz)) m.z = nz;
      m.a = Math.atan2(dx, dz);
    }
    if (this.keys[' '] || this.keys.action) this.fire();

    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    const activeBots = this.bots.slice(0, Math.max(0, 3 - remotes.length));

    for (const bot of activeBots) {
      bot.cd -= dt;
      const ang = Math.atan2(m.x - bot.x, m.z - bot.z);
      bot.a = ang;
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
      b.x += b.vx * dt; b.z += b.vz * dt; b.life -= dt;
      b.mesh.position.set(b.x, 1.2, b.z);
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
    this.bullets = this.bullets.filter(b => {
      if (b.life <= 0) { this.bulletGroup.remove(b.mesh); return false; }
      return true;
    });

    this.online?.sendGameState('arena', this.score, { x: m.x, z: m.z, a: m.a, hp: m.hp });
    this.syncMeshes();
    this.hud(`HP ${Math.max(0, m.hp)} · BAJAS ${this.kills} · ${remotes.length + 1}P ONLINE`);
  }

  syncMeshes() {
    this.meMesh.position.set(this.me.x, 0, this.me.z);
    this.meMesh.rotation.y = this.me.a;
    const remotes = this.online ? this.online.getRemotePlayers('arena') : [];
    for (let i = 0; i < 3; i++) {
      const m = this.enemyMeshes[i];
      if (remotes[i]) { m.position.set(remotes[i].state.x || 0, 0, remotes[i].state.z || 0); m.rotation.y = remotes[i].state.a || 0; }
      else { m.position.set(this.bots[i].x, 0, this.bots[i].z); m.rotation.y = this.bots[i].a; }
    }
    this.camera.position.x += (this.me.x * 0.25 - this.camera.position.x) * 0.08;
    this.camera.lookAt(this.me.x * 0.2, 0, this.me.z * 0.2);
  }
}

// ============================================================================
// 03. TUNNEL RUSH 3D (Three.js WebGL · Túnel Arquitectónico 3D)
// ============================================================================
export class ThreeTunnelGame extends ThreeBase {
  constructor(container, onHud, online) { super('tunnel', 'TUNNEL RUSH 3D', container, onHud, online); }

  buildScene() {
    const THREE = this.THREE;
    const tc = getThemeColors();
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(tc.bg);
    this.scene.fog = new THREE.FogExp2(tc.fog, 0.022);
    this.camera = new THREE.PerspectiveCamera(72, (this.container.clientWidth || 640) / (this.container.clientHeight || 360), 0.1, 140);
    this.camera.position.set(0, -1.6, 5.5);
    this.camera.lookAt(0, -0.8, -30);

    this.scene.add(new THREE.HemisphereLight(tc.light, tc.ground, 0.9));
    const pt = new THREE.PointLight(tc.light, 40, 45);
    pt.position.set(0, 0, 2);
    this.scene.add(pt);

    this.tunnelGroup = new THREE.Group();
    this.scene.add(this.tunnelGroup);

    const ringGeo = new THREE.TorusGeometry(6.5, 0.18, 8, 8);
    const ringMat = new THREE.MeshStandardMaterial({ color: tc.mid, roughness: 0.4, metalness: 0.6 });
    const barGeo = new THREE.BoxGeometry(12.2, 1.8, 0.9);
    const barMat = new THREE.MeshStandardMaterial({ color: tc.ink, roughness: 0.25, metalness: 0.5 });

    this.slices = [];
    for (let i = 0; i < 16; i++) {
      const slice = new THREE.Group();
      const ring = new THREE.Mesh(ringGeo, ringMat);
      slice.add(ring);
      const bar = new THREE.Mesh(barGeo, barMat);
      bar.position.y = 1.6;
      slice.add(bar);
      slice.position.z = -i * 7 - 12;
      slice.rotation.z = Math.random() * Math.PI * 2;
      this.tunnelGroup.add(slice);
      this.slices.push({ group: slice, bar, hasBar: i > 3, rotSpd: (Math.random() - 0.5) * 0.9 });
    }

    // Nave 3D inferior
    const shipGeo = new THREE.ConeGeometry(0.65, 2.2, 4);
    shipGeo.rotateX(-Math.PI / 2);
    this.ship = new THREE.Mesh(shipGeo, new THREE.MeshStandardMaterial({ color: tc.ink, roughness: 0.2, metalness: 0.7 }));
    this.ship.position.set(0, -3.9, 1.2);
    this.scene.add(this.ship);
  }

  reset() {
    if (!this.ready) return;
    this.score = 0; this.gameOver = false; this.speed = 24; this.roll = 0;
    this.slices.forEach((s, i) => {
      s.group.position.z = -i * 7 - 14;
      s.group.rotation.z = Math.random() * Math.PI * 2;
      s.hasBar = i > 3; s.bar.visible = s.hasBar;
    });
    this.hud('VEL 1.0x');
    this.renderOnce();
  }

  applySensor(beta, gamma) { if (this.running) { this.keys.left = gamma < -10; this.keys.right = gamma > 10; } }

  update(dt) {
    let steer = 0;
    if (this.keys.arrowleft || this.keys.a || this.keys.left) steer = -1;
    if (this.keys.arrowright || this.keys.d || this.keys.right) steer = 1;
    this.roll += steer * 2.6 * dt;
    this.tunnelGroup.rotation.z = this.roll;
    this.ship.rotation.z = -steer * 0.45;
    this.speed = Math.min(54, 24 + this.score * 0.02);

    for (const s of this.slices) {
      s.group.position.z += this.speed * dt;
      s.group.rotation.z += s.rotSpd * dt;
      if (s.group.position.z > 0.6 && s.group.position.z < 2.2 && s.hasBar) {
        const ang = ((s.group.rotation.z + this.roll) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        // La barra bloquea la parte superior local; cuando rota hacia abajo (~PI), choca con la nave
        if (Math.abs(ang - Math.PI) < 0.72) {
          this.gameOver = true; this.running = false; sfx.over(); return;
        }
      }
      if (s.group.position.z > 6) {
        s.group.position.z -= 16 * 7;
        s.group.rotation.z = Math.random() * Math.PI * 2;
        s.hasBar = true; s.bar.visible = true;
        this.score += 25; sfx.coin();
        this.hud(`VEL ${(this.speed / 24).toFixed(1)}x`);
      }
    }
  }
}
