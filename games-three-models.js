// LUNAA 3D — Constructores de Modelos Esculpidos (Three.js PBR) + Texturas Procedurales + HUD 2D

let THREE_MOD = null;
export async function loadThree() {
  if (THREE_MOD) return THREE_MOD;
  THREE_MOD = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js');
  return THREE_MOD;
}

export function getThemeColors() {
  const theme = document.documentElement.dataset.theme || 'dark';
  if (theme === 'light') return { bg: 0xe6e6e0, fog: 0xe6e6e0, ground: 0xd0d0c8, road: 0x222226, ink: 0x111111, mid: 0x555555, hi: 0xffffff, light: 0xffffff, hudBg: 'rgba(255,255,255,0.82)', hudInk: '#111111', hudMuted: '#555555' };
  if (theme === 'paper') return { bg: 0xe4dccb, fog: 0xe4dccb, ground: 0xcdc3ae, road: 0x29241c, ink: 0x1c1914, mid: 0x615848, hi: 0xf7f2e8, light: 0xfff8eb, hudBg: 'rgba(245,240,230,0.86)', hudInk: '#1c1914', hudMuted: '#615848' };
  if (theme === 'contrast') return { bg: 0x000000, fog: 0x000000, ground: 0x080808, road: 0x151515, ink: 0xffffff, mid: 0xaaaaaa, hi: 0xffffff, light: 0xffffff, hudBg: 'rgba(0,0,0,0.88)', hudInk: '#ffffff', hudMuted: '#cccccc' };
  return { bg: 0x0b0b0e, fog: 0x0b0b0e, ground: 0x15151a, road: 0x1c1c22, ink: 0xf4f4f5, mid: 0x71717a, hi: 0xffffff, light: 0xffffff, hudBg: 'rgba(11,11,14,0.82)', hudInk: '#f4f4f5', hudMuted: '#a1a1aa' };
}

export function makeRoadTexture(THREE, darkMode) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = darkMode ? '#1a1a1f' : '#26262c';
  ctx.fillRect(0, 0, 512, 512);
  // Asfalto texturizado fino
  for (let i = 0; i < 2200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.045)' : 'rgba(0,0,0,0.12)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  // Líneas de borde + bordillos alternados
  for (let y = 0; y < 512; y += 64) {
    ctx.fillStyle = (y / 64) % 2 === 0 ? '#f5f5f5' : '#35353c';
    ctx.fillRect(0, y, 28, 64);
    ctx.fillRect(484, y, 28, 64);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.fillRect(34, 0, 5, 512);
  ctx.fillRect(473, 0, 5, 512);
  // Carriles centrales
  ctx.fillStyle = 'rgba(255,255,255,0.82)';
  ctx.fillRect(252, 24, 8, 180);
  ctx.fillRect(252, 280, 8, 180);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 56);
  tex.anisotropy = 8;
  return tex;
}

export function makeGridTexture(THREE, tc) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#' + tc.ground.toString(16).padStart(6, '0');
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#' + tc.mid.toString(16).padStart(6, '0');
  ctx.globalAlpha = 0.24; ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 256, 256);
  ctx.globalAlpha = 0.1; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 256); ctx.moveTo(0, 128); ctx.lineTo(256, 128); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

export function makeItemBoxTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#111111';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 78px IBM Plex Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('?', 64, 68);
  return new THREE.CanvasTexture(c);
}

export function makeNameSprite(THREE, text, isPrimary) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const ctx = c.getContext('2d');
  ctx.fillStyle = isPrimary ? 'rgba(255,255,255,0.92)' : 'rgba(20,20,24,0.88)';
  ctx.fillRect(14, 12, 228, 40);
  ctx.strokeStyle = isPrimary ? '#111111' : '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(14, 12, 228, 40);
  ctx.fillStyle = isPrimary ? '#111111' : '#ffffff';
  ctx.font = 'bold 24px IBM Plex Mono, monospace';
  ctx.textAlign = 'center';
  ctx.fillText((text || 'PLAYER').slice(0, 11), 128, 40);
  const tex = new THREE.CanvasTexture(c);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true }));
  sp.scale.set(3.2, 0.8, 1);
  return sp;
}

// ============================================================================
// MODELO 3D ESCULPIDO: KART F1 AERODINÁMICO (Biselado, Rines, Escapes, Casco)
// ============================================================================
export function buildDetailedKart(THREE, primaryColor, accentColor, label) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshPhysicalMaterial({ color: primaryColor, roughness: 0.22, metalness: 0.45, clearcoat: 0.85, clearcoatRoughness: 0.15 });
  const carbonMat = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.65, metalness: 0.35 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.12, metalness: 0.92 });
  const accentMat = new THREE.MeshPhysicalMaterial({ color: accentColor, roughness: 0.25, metalness: 0.55, clearcoat: 0.7 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.88, metalness: 0.08 });

  // Monocasco esculpido con ExtrudeGeometry biselado (perfil lateral aerodinámico)
  const shape = new THREE.Shape();
  shape.moveTo(-1.45, 0.18);
  shape.lineTo(1.15, 0.18);
  shape.quadraticCurveTo(1.95, 0.22, 2.05, 0.42);
  shape.lineTo(1.2, 0.64);
  shape.lineTo(0.2, 0.78);
  shape.lineTo(-0.95, 0.85);
  shape.lineTo(-1.45, 0.58);
  shape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(shape, { depth: 1.05, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3 });
  hullGeo.rotateY(-Math.PI / 2);
  hullGeo.translate(0.525, 0.08, 0);
  const hull = new THREE.Mesh(hullGeo, bodyMat);
  hull.castShadow = true; hull.receiveShadow = true;
  g.add(hull);

  // Pontones laterales (sidepods) con tomas de aire
  [-0.78, 0.78].forEach(sx => {
    const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.05, 6, 12), accentMat);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(sx, 0.44, -0.15);
    pod.castShadow = true;
    g.add(pod);
  });

  // Alerón delantero multi-plano + placas laterales
  const fWing = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.07, 0.42), carbonMat);
  fWing.position.set(0, 0.24, 1.85); fWing.castShadow = true; g.add(fWing);
  [-0.96, 0.96].forEach(sx => {
    const ep = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, 0.46), accentMat);
    ep.position.set(sx, 0.32, 1.84); g.add(ep);
  });

  // Alerón trasero doble con soportes inclinados
  const rWingMain = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.08, 0.42), accentMat);
  rWingMain.position.set(0, 1.24, -1.32); rWingMain.rotation.x = 0.18; rWingMain.castShadow = true; g.add(rWingMain);
  const rWingTop = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.06, 0.24), bodyMat);
  rWingTop.position.set(0, 1.42, -1.42); rWingTop.rotation.x = 0.32; g.add(rWingTop);
  [-0.92, 0.92].forEach(sx => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.52), carbonMat);
    plate.position.set(sx, 1.18, -1.34); g.add(plate);
  });

  // Tubos de escape cromados (TubeGeometry)
  [-0.28, 0.28].forEach(sx => {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.55, 12), chromeMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(sx, 0.46, -1.55);
    g.add(pipe);
  });

  // Cabina, volante, piloto y casco con visor brillante
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.38, 0.72), carbonMat);
  seat.position.set(0, 0.86, -0.18); g.add(seat);
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.35, 20, 20), bodyMat);
  helmet.position.set(0, 1.32, -0.14); helmet.castShadow = true; g.add(helmet);
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12, -0.8, 1.6, 0.9, 0.65), carbonMat);
  visor.position.set(0, 1.33, -0.05); g.add(visor);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.045, 8, 20, Math.PI), carbonMat);
  halo.rotation.x = Math.PI / 2; halo.position.set(0, 1.14, 0.05); g.add(halo);

  // 4 Neumáticos anchos con rines metálicos + brazos de suspensión
  const wheels = [];
  const wheelCoords = [[-1.02, 0.38, 1.12, 0.36], [1.02, 0.38, 1.12, 0.36], [-1.08, 0.44, -1.02, 0.42], [1.08, 0.44, -1.02, 0.42]];
  wheelCoords.forEach(([x, y, z, rad]) => {
    const wg = new THREE.Group();
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, 0.38, 22), tireMat);
    tire.rotation.z = Math.PI / 2; tire.castShadow = true;
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.6, rad * 0.6, 0.41, 14), chromeMat);
    rim.rotation.z = Math.PI / 2;
    const hub = new THREE.Mesh(new THREE.BoxGeometry(0.43, rad * 0.9, 0.09), carbonMat);
    wg.add(tire, rim, hub);
    wg.position.set(x, y, z);
    g.add(wg);
    wheels.push(wg);
    // Brazo de suspensión
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.06, 0.08), chromeMat);
    arm.position.set(x * 0.65, y, z);
    g.add(arm);
  });

  // Doble llama de turbo
  const flame = new THREE.Group();
  [-0.28, 0.28].forEach(sx => {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.16, 1.15, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 }));
    f.rotation.x = -Math.PI / 2; f.position.set(sx, 0.46, -2.25);
    flame.add(f);
  });
  flame.visible = false;
  g.add(flame);

  // Escudo energético geodésico
  const shield = new THREE.Mesh(
    new THREE.IcosahedronGeometry(2.15, 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.42 })
  );
  shield.position.y = 0.85; shield.visible = false;
  g.add(shield);

  if (label) {
    const sp = makeNameSprite(THREE, label, primaryColor === 0xf4f4f5);
    sp.position.set(0, 2.55, 0); g.add(sp);
  }
  g.userData = { wheels, flame, shield };
  return g;
}

// ============================================================================
// MODELO 3D ESCULPIDO: MECH TÁCTICO ARTICULADO
// ============================================================================
export function buildDetailedMech(THREE, primaryColor, label) {
  const g = new THREE.Group();
  const armor = new THREE.MeshPhysicalMaterial({ color: primaryColor, roughness: 0.28, metalness: 0.6, clearcoat: 0.5 });
  const frame = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7, metalness: 0.4 });
  const glow = new THREE.MeshBasicMaterial({ color: 0xffffff });

  // Base con piernas blindadas
  [-0.58, 0.58].forEach(sx => {
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.65, 6, 10), frame);
    leg.position.set(sx, 0.55, 0); leg.castShadow = true; g.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.22, 0.85), armor);
    foot.position.set(sx, 0.12, 0.12); foot.castShadow = true; g.add(foot);
  });

  // Torso blindado + hombreras + visor
  const turret = new THREE.Group();
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.58, 0.95, 8), armor);
  torso.position.y = 1.38; torso.castShadow = true; turret.add(torso);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.16, 0.12), glow);
  visor.position.set(0, 1.52, 0.66); turret.add(visor);
  [-0.95, 0.95].forEach(sx => {
    const pauldron = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 12), armor);
    pauldron.position.set(sx, 1.56, 0); pauldron.castShadow = true; turret.add(pauldron);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.55, 10), frame);
    barrel.rotation.x = Math.PI / 2; barrel.position.set(sx, 1.35, 0.85); barrel.castShadow = true; turret.add(barrel);
  });
  g.add(turret);

  if (label) {
    const sp = makeNameSprite(THREE, label, primaryColor === 0xf4f4f5);
    sp.position.set(0, 2.75, 0); g.add(sp);
  }
  g.userData = { turret };
  return g;
}

// ============================================================================
// MODELO 3D ESCULPIDO: JET INTERCEPTOR (Sky Wing 3D & Tunnel Rush 3D)
// ============================================================================
export function buildDetailedJet(THREE, primaryColor) {
  const g = new THREE.Group();
  const hull = new THREE.MeshPhysicalMaterial({ color: primaryColor, roughness: 0.2, metalness: 0.72, clearcoat: 0.85 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x16161a, roughness: 0.5, metalness: 0.5 });

  // Fuselaje aerodinámico (LatheGeometry)
  const pts = [new THREE.Vector2(0.01, 2.2), new THREE.Vector2(0.32, 1.2), new THREE.Vector2(0.45, 0.0), new THREE.Vector2(0.38, -1.5), new THREE.Vector2(0.22, -1.8)];
  const fuseGeo = new THREE.LatheGeometry(pts, 16);
  fuseGeo.rotateX(Math.PI / 2);
  const fuse = new THREE.Mesh(fuseGeo, hull);
  fuse.castShadow = true; g.add(fuse);

  // Cabina de cristal oscuro
  const canopy = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.7, 6, 12), dark);
  canopy.rotation.x = Math.PI / 2; canopy.position.set(0, 0.28, 0.45); g.add(canopy);

  // Alas delta barridas
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0.6); wingShape.lineTo(2.4, -0.9); wingShape.lineTo(2.2, -1.35); wingShape.lineTo(0, -0.8);
  wingShape.lineTo(-2.2, -1.35); wingShape.lineTo(-2.4, -0.9); wingShape.closePath();
  const wingGeo = new THREE.ExtrudeGeometry(wingShape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.03, bevelSegments: 2 });
  wingGeo.rotateX(Math.PI / 2);
  const wings = new THREE.Mesh(wingGeo, hull);
  wings.position.y = 0.04; wings.castShadow = true; g.add(wings);

  // Doble estabilizador vertical + turbinas
  [-0.55, 0.55].forEach(sx => {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.72, 0.65), hull);
    fin.position.set(sx, 0.42, -1.25); fin.rotation.z = sx > 0 ? -0.22 : 0.22; g.add(fin);
    const thr = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.19, 0.4, 12), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    thr.rotation.x = Math.PI / 2; thr.position.set(sx * 0.5, 0, -1.85); g.add(thr);
  });
  return g;
}

// ============================================================================
// MODELO 3D ESCULPIDO: MOTO DE LUZ (Moto Neon 3D)
// ============================================================================
export function buildDetailedCycle(THREE, primaryColor, label) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ color: primaryColor, roughness: 0.2, metalness: 0.75, clearcoat: 0.9 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x111114, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.34, 1.5, 8, 14), mat);
  body.rotation.x = Math.PI / 2; body.position.y = 0.55; body.castShadow = true; g.add(body);
  [0.95, -0.95].forEach(z => {
    const w = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.14, 10, 20), dark);
    w.rotation.y = Math.PI / 2; w.position.set(0, 0.44, z); g.add(w);
  });
  if (label) {
    const sp = makeNameSprite(THREE, label, primaryColor === 0xf4f4f5);
    sp.position.set(0, 1.85, 0); g.add(sp);
  }
  return g;
}

// ============================================================================
// CAJA DE ÍTEM 3D VISIBLE CON TEXTURA '?' Y ANILLO ORBITAL
// ============================================================================
export function buildItemBox3D(THREE, itemTex) {
  const g = new THREE.Group();
  const cube = new THREE.Mesh(
    new THREE.BoxGeometry(1.75, 1.75, 1.75),
    new THREE.MeshPhysicalMaterial({ map: itemTex, roughness: 0.15, metalness: 0.25, clearcoat: 1, emissive: 0x222222 })
  );
  cube.castShadow = true;
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(1.45, 0.06, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 })
  );
  g.add(cube, ring);
  g.userData = { cube, ring };
  return g;
}

// ============================================================================
// UTILIDADES DE HUD 2D SOBRE WEBGL (Minimapa, Caja de Ítem, Velocímetro, Reloj)
// ============================================================================
export function prepHudCanvas(hudCanvas) {
  if (!hudCanvas) return null;
  const w = hudCanvas.clientWidth || 640;
  const h = hudCanvas.clientHeight || 360;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  if (hudCanvas.width !== Math.floor(w * dpr) || hudCanvas.height !== Math.floor(h * dpr)) {
    hudCanvas.width = Math.floor(w * dpr);
    hudCanvas.height = Math.floor(h * dpr);
  }
  const ctx = hudCanvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
  return { ctx, w, h };
}

export function formatTime(sec) {
  const s = Math.max(0, sec);
  const m = Math.floor(s / 60);
  const rem = (s % 60).toFixed(1).padStart(4, '0');
  return `${String(m).padStart(2, '0')}:${rem}`;
}
