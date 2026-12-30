// Shared 3D world for the teacher screen and the student screen.
// Everything is attached to window.MG.
(function () {
'use strict';
const MG = window.MG = { ok: false };
const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[(Math.random() * arr.length) | 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const ease = (x) => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const lerpAngle = (a, b, t) => { let d = ((b - a + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI; return a + d * t; };
const approach = (o, key, target, k) => { o[key] += (target - o[key]) * k; };
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
MG.util = { $, rand, pick, clamp, ease, lerpAngle, approach, mulberry32 };

const C = MG.C = { START_Z: 70, FINISH_Z: -30, DOLL_Z: -40, HALF_W: 14.2, KID_R: 0.4, WALK: 3.4, RUN: 6, MOVE_LIMIT: 0.3, GRACE: 0.35, POSE_SWITCH: 0.25, TUMBLE_SPEED: 4 };
MG.SYL = ['무', '궁', '화', '꽃', '이', '피', '었', '습', '니', '다'];
MG.NOTES = [659, 659, 659, 587, 659, 784, 784, 659, 587, 523];
MG.POSES = {
  manse: { name: '만세', la: [0, -2.3], ra: [0, 2.3], ll: [0, 0], rl: [0, 0], lean: 0 },
  crane: { name: '학다리', la: [0, -1.5], ra: [0, 1.5], ll: [0, 0], rl: [0.7, 0.75], kr: -1.7, lean: 0 },
  plane: { name: '비행기', la: [0, -1.45], ra: [0, 1.45], ll: [0.55, 0], rl: [-1.0, 0], lean: -0.55 },
  land: { name: '착지', la: [0, -2.05], ra: [0, 2.05], ll: [0, -0.3], rl: [0, 0.3], lean: 0 },
};
MG.POSE_CODES = ['none', 'manse', 'crane', 'plane', 'land'];
MG.ITEMS = [
  { id: 'shield', icon: '🛡️', name: '무적 방패', good: true, w: 3 },
  { id: 'speed', icon: '⚡', name: '번개 신발', good: true, w: 3 },
  { id: 'warp', icon: '🌀', name: '앞으로 순간이동', good: true, w: 2 },
  { id: 'bonus', icon: '⭐', name: '보너스 +20점', good: true, w: 2 },
  { id: 'freeze', icon: '🧊', name: '꽁꽁 얼음! 이번 턴 못 움직여요', good: false, w: 2 },
  { id: 'swap', icon: '🔀', name: '자리 바꾸기', good: false, w: 2 },
  { id: 'reverse', icon: '🙃', name: '거꾸로 조작', good: false, w: 2 },
  { id: 'slow', icon: '🐢', name: '거북이 걸음', good: false, w: 2 },
];
MG.SHIRTS = [0xe85d75, 0x4f8fe8, 0xf2b33d, 0x5cbf7a, 0x9a6fe0, 0xf08a3c, 0x3fb8c4, 0xe86fb0, 0x7d8b99, 0xc9a227, 0x2f9e8f, 0xb85cd6];
MG.HAIRS = [0x2a2420, 0x3b2a20, 0x4a3326, 0x1c1c22];
// start positions: 10 per row
MG.slotPos = (i) => ({ x: -12.6 + (i % 10) * 2.8, z: C.START_Z + 1.5 + Math.floor(i / 10) * 1.8 });

if (typeof THREE === 'undefined') return;
const canvas = $('scene');
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return; }
MG.ok = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.1, 400);
const hemi = new THREE.HemisphereLight(0xffffff, 0x7fa86a, 0.78); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1d6, 0.82);
sun.position.set(-22, 42, 43); sun.target.position.set(0, 0, 17); sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 72, bottom: -72, near: 1, far: 170 });
scene.add(sun); scene.add(sun.target);
Object.assign(MG, { renderer, scene, camera });

const matCache = {}, flatCache = {}, glowCache = {};
const mat = (hex) => matCache[hex] || (matCache[hex] = new THREE.MeshLambertMaterial({ color: hex }));
const flat = (hex) => flatCache[hex] || (flatCache[hex] = new THREE.MeshPhongMaterial({ color: hex, flatShading: true, shininess: 4 }));
const glow = (hex) => glowCache[hex] || (glowCache[hex] = new THREE.MeshBasicMaterial({ color: hex }));
const BOX = new THREE.BoxGeometry(1, 1, 1);
function box(w, h, d, m) { const b = new THREE.Mesh(BOX, m); b.scale.set(w, h, d); return b; }
function caster(m) { m.castShadow = true; return m; }

// ---------- Maps ----------
const MAPS = MG.MAPS = {
  school: { name: '학교 운동장', sky: 0xd9f1ff, fog: [75, 190], ground: 0x9ad67f, track: 0xf3d3a0, fence: 0xffffff, banner: '#d9417e', hemi: [0xffffff, 0xd2d6c8, 0.66], sun: 0.48, grip: 1, tumbleDur: 0.7, jump: 0.7, obstacles: ['cone', 'tire', 'vault'] },
  winter: { name: '눈 덮인 마을', sky: 0xf3f7ff, fog: [60, 180], ground: 0xf4f8ff, track: 0xa9d6f5, fence: 0xa87a58, banner: '#2f6fb8', hemi: [0xffffff, 0xb8c8d8, 0.62], sun: 0.45, grip: 0.55, tumbleDur: 0.7, jump: 0.7, obstacles: ['snowman', 'ice', 'pineSmall'] },
  beach: { name: '바닷가', sky: 0xd6f5ff, fog: [85, 210], ground: 0xf8e4b4, track: 0xe9c690, fence: 0xffffff, banner: '#e8663c', hemi: [0xffffff, 0xe8dcc0, 0.64], sun: 0.48, grip: 1, tumbleDur: 0.7, jump: 0.7, obstacles: ['castle', 'ball', 'umbrella'] },
  space: { name: '우주 정거장', sky: 0x5b3f97, fog: [80, 230], ground: 0x6c5aa8, track: 0x4d4588, fence: 0x7fe9ff, banner: '#8a5cff', hemi: [0xd4daff, 0x50507a, 0.8], sun: 0.5, grip: 1, tumbleDur: 0.95, jump: 1.6, obstacles: ['crate', 'pillar', 'rock'] },
};
const worldGroup = new THREE.Group(); scene.add(worldGroup);
const courseGroup = new THREE.Group(); scene.add(courseGroup);
let clouds = [], snowPts = null, finishGlow = null;
MG.MAP = MAPS.school; MG.mapId = ''; MG.fogScale = 1.3;
const W = (m) => { worldGroup.add(m); return m; };

function textTex(text, bg, fg, w, h) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const tex = new THREE.CanvasTexture(c);
  const draw = () => {
    const g = c.getContext('2d'); g.clearRect(0, 0, w, h); g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.fillStyle = fg; g.font = Math.round(h * 0.62) + 'px Jua, "Malgun Gothic", sans-serif';
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, w / 2, h / 2 + h * 0.04);
    tex.needsUpdate = true;
  };
  draw();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  return tex;
}
const CHECKER = (() => {
  const c = document.createElement('canvas'); c.width = 30; c.height = 3; const g = c.getContext('2d');
  for (let i = 0; i < 30; i++) for (let r = 0; r < 3; r++) { g.fillStyle = (i + r) % 2 ? '#1f2a37' : '#ffffff'; g.fillRect(i, r, 1, 1); }
  const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; return t;
})();
// ground of the running track: speckles plus one detail that suits the map
function trackTex(id, color) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024; const g = c.getContext('2d'), R = mulberry32(3);
  g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillRect(0, 0, 512, 1024);
  for (let i = 0; i < 1500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.16)' : 'rgba(60,40,60,.07)'; g.beginPath(); g.arc(R() * 512, R() * 1024, 1 + R() * 2.5, 0, 7); g.fill(); }
  g.lineCap = 'round';
  if (id === 'school') { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(i * 85.3, 0); g.lineTo(i * 85.3, 1024); g.stroke(); } }
  if (id === 'winter') { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; for (let i = 0; i < 46; i++) { const x = R() * 512, y = R() * 1024; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 30, y - 20, x + 40 + R() * 40, y - 60 - R() * 40); g.stroke(); } }
  if (id === 'beach') { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 6; for (let y = 20; y < 1024; y += 52) { g.beginPath(); for (let x = -10; x < 530; x += 10) g.lineTo(x, y + Math.sin(x / 34 + y) * 7); g.stroke(); } }
  if (id === 'space') { g.strokeStyle = 'rgba(190,170,255,.3)'; g.lineWidth = 3; for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 1024); g.stroke(); } for (let y = 0; y <= 1024; y += 86) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.wrapT = THREE.RepeatWrapping; t.repeat.y = 132 / 98; return t;
}
function addSnow() {
  const n = 1150, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-45, 45); pos[i * 3 + 1] = rand(0, 30); pos[i * 3 + 2] = rand(-70, 90); }
  const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(16, 16, 14, 0, 7); g.fill();
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowPts = W(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.34, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false })));
}
function addStars() {
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = rand(0, Math.PI * 2), y = rand(0.12, 1), r = Math.sqrt(1 - y * y); pos.set([Math.cos(a) * r * 180, y * 180, Math.sin(a) * r * 180], i * 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  W(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff6d8, size: 2.6, sizeAttenuation: false, fog: false })));
}
MG.buildMap = function (id) {
  id = MAPS[id] ? id : 'school';
  if (id === MG.mapId) return;
  for (const c of [...worldGroup.children]) worldGroup.remove(c);
  clouds = []; snowPts = null;
  MG.mapId = id; const MAP = MG.MAP = MAPS[id];
  scene.background = new THREE.Color(MAP.sky);
  scene.fog = new THREE.Fog(MAP.sky, MAP.fog[0] * MG.fogScale, MAP.fog[1] * MG.fogScale);
  hemi.color.setHex(MAP.hemi[0]); hemi.groundColor.setHex(MAP.hemi[1]); hemi.intensity = MAP.hemi[2];
  sun.intensity = MAP.sun;
  const ground = W(new THREE.Mesh(new THREE.PlaneGeometry(320, 360), mat(MAP.ground)));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const track = W(new THREE.Mesh(new THREE.PlaneGeometry(31, 132), new THREE.MeshLambertMaterial({ map: trackTex(id, MAP.track) })));
  track.rotation.x = -Math.PI / 2; track.position.set(0, 0.01, 14); track.receiveShadow = true;
  W(box(30, 0.02, 0.5, mat(0xffffff))).position.set(0, 0.03, C.START_Z);
  // finish line on the ground only, so nothing hides the 술래's face
  const fin = W(new THREE.Mesh(new THREE.PlaneGeometry(30, 3), new THREE.MeshBasicMaterial({ map: CHECKER })));
  fin.rotation.x = -Math.PI / 2; fin.position.set(0, 0.03, C.FINISH_Z - 0.5);
  const bannerHex = parseInt(MAP.banner.slice(1), 16);
  finishGlow = new THREE.MeshBasicMaterial({ color: bannerHex, transparent: true, opacity: 0.9 });
  for (const dz of [2.1, -2.1]) { const s = W(new THREE.Mesh(new THREE.PlaneGeometry(30.6, 1.2), finishGlow)); s.rotation.x = -Math.PI / 2; s.position.set(0, 0.035, C.FINISH_Z - 0.5 + dz); }
  const word = W(new THREE.Mesh(new THREE.PlaneGeometry(22, 7), new THREE.MeshBasicMaterial({ map: textTex('도착', 'rgba(0,0,0,0)', MAP.banner, 512, 128), transparent: true })));
  word.rotation.x = -Math.PI / 2; word.position.set(0, 0.04, C.FINISH_Z + 5.8);
  for (const sx of [-15.7, 15.7]) {
    W(box(0.25, 6.5, 0.25, mat(0xffffff))).position.set(sx, 3.25, C.FINISH_Z);
    W(new THREE.Mesh(new THREE.PlaneGeometry(4, 2.2), new THREE.MeshBasicMaterial({ map: textTex('도착', MAP.banner, '#ffffff', 256, 140), side: THREE.DoubleSide }))).position.set(sx + (sx > 0 ? 2 : -2), 5.3, C.FINISH_Z);
  }
  const fenceMat = id === 'space' ? glow(MAP.fence) : mat(MAP.fence);
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.15, 0.17, 1.3, 10), fenceMat, 140);
  let pi = 0; const tmp = new THREE.Object3D();
  for (const sx of [-16, 16]) for (let z = -50; z <= 86 && pi < 140; z += 2) { tmp.position.set(sx, 0.6, z); tmp.updateMatrix(); posts.setMatrixAt(pi++, tmp.matrix); }
  posts.count = pi; W(posts);
  for (const sx of [-16, 16]) for (const y of [0.45, 0.95]) W(box(0.12, 0.12, 136, fenceMat)).position.set(sx, y, 18);
  MG.decorate(id);
  if (renderer.shadowMap.enabled) worldGroup.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
};

// ---------- Obstacles & item boxes (same layout on every screen via the seed) ----------
MG.obstacles = []; MG.items = [];
MG.placeCourse = function (seed, on) {
  for (const c of [...courseGroup.children]) courseGroup.remove(c);
  MG.obstacles = []; MG.items = [];
  if (!on) return;
  const R = mulberry32(seed || 1), rr = (a, b) => a + R() * (b - a);
  const kinds = MG.MAP.obstacles;
  for (let i = 0; i < 17; i++) {
    for (let tries = 0; tries < 25; tries++) {
      const x = rr(-12.5, 12.5), z = rr(-25, C.START_Z - 6), kind = kinds[(R() * kinds.length) | 0], rot = rr(0, 6);
      if (MG.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
      const o = MG.makeObstacle(kind);
      o.g.position.set(x, 0, z); o.g.rotation.y = kind === 'vault' ? 0 : rot; courseGroup.add(o.g);
      MG.obstacles.push({ x, z, r: o.r });
      break;
    }
  }
  for (let i = 0; i < 14; i++) {
    for (let tries = 0; tries < 25; tries++) {
      const x = rr(-12.5, 12.5), z = rr(-24, C.START_Z - 6);
      if (MG.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.6)) continue;
      if (MG.items.some((it) => Math.hypot(it.x - x, it.z - z) < 3.5)) continue;
      const m = MG.makePouch(); m.position.set(x, 1, z); courseGroup.add(m);
      MG.items.push({ x, z, m, active: true, phase: R() * 6 });
      break;
    }
  }
};
MG.setItemActive = (i, on) => { const it = MG.items[i]; if (!it || it.active === on) return; it.active = on; it.m.visible = on; if (!on) burst(it.x, 1, it.z, 16, sparkMats); };
MG.collide = function (e) {
  for (const o of MG.obstacles) {
    const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), min = o.r + C.KID_R;
    if (d >= min || d < 1e-4) continue;
    const nx = dx / d, nz = dz / d;
    e.x = o.x + nx * min; e.z = o.z + nz * min;
    const vn = e.vx * nx + e.vz * nz;
    if (vn < 0) { e.vx -= vn * nx; e.vz -= vn * nz; }
  }
};

// ---------- Characters ----------
const blobShadowMat = new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.2, depthWrite: false });
const bubbleMat = new THREE.MeshPhongMaterial({ color: 0x7fe0ff, transparent: true, opacity: 0.28, shininess: 90, depthWrite: false });
const iceMat = new THREE.MeshPhongMaterial({ color: 0xbfe8ff, transparent: true, opacity: 0.5, shininess: 90, depthWrite: false });
function nameSprite(name, mine) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64; const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  const draw = () => {
    g.clearRect(0, 0, 256, 64);
    g.font = '34px Jua, "Malgun Gothic", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = Math.min(248, g.measureText(name).width + 28);
    g.fillStyle = mine ? 'rgba(217,65,126,.92)' : 'rgba(31,42,55,.78)';
    const x0 = 128 - w / 2; g.beginPath(); g.moveTo(x0 + 16, 6); g.arcTo(x0 + w, 6, x0 + w, 58, 16); g.arcTo(x0 + w, 58, x0, 58, 16); g.arcTo(x0, 58, x0, 6, 16); g.arcTo(x0, 6, x0 + w, 6, 16); g.fill();
    g.fillStyle = '#fffaf0'; g.fillText(name, 128, 33);
    tex.needsUpdate = true;
  };
  draw(); if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(2.2, 0.55, 1); s.center.set(0.5, 0); s.position.y = 2.65; s.renderOrder = 10;
  return s;
}
// shared pieces for characters.js and scenery.js
MG.kit = { scene, caster, BOX, W, blobShadowMat, bubbleMat, iceMat, nameSprite, addCloud: (m) => clouds.push(m), snow: addSnow, stars: addStars };// keep a name tag at least minPx tall on screen, however far away the character is
MG.fitLabel = function (kid, minPx) {
  if (!kid.label || !kid.label.visible) return;
  const d = camera.position.distanceTo(kid.root.position), px = 0.55 * window.innerHeight / (2 * d * Math.tan(camera.fov * Math.PI / 360));
  const s = clamp(minPx / px, 1, 6); kid.label.scale.set(2.2 * s, 0.55 * s, 1);
};
// yellow arrow above the head and a ring on the ground: "this one is me"
MG.addMarker = function (kid) {
  // drawn on top of everything, with a dark edge, so friends behind it never hide it
  const arrow = new THREE.Group();
  [[0.46, 0.7, 0x1f2a37, 11], [0.32, 0.49, 0xffd23f, 12]].forEach(([r, h, c, order]) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 4), new THREE.MeshBasicMaterial({ color: c, depthTest: false, transparent: true, fog: false }));
    cone.rotation.x = Math.PI; cone.renderOrder = order; arrow.add(cone);
  });
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.98, 28), new THREE.MeshBasicMaterial({ color: 0xd9417e, transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.05;
  kid.root.add(arrow); kid.root.add(ring);
  return {
    update(time, on) {
      arrow.visible = ring.visible = on; if (kid.label) kid.label.visible = on;
      arrow.position.y = 3.7 + Math.sin(time * 4) * 0.15; arrow.rotation.y = time * 2;
    },
  };
};
MG.removeKid = (k) => { if (k) scene.remove(k.root); };
// physics state for one character
MG.newEntity = (kid, x, z) => ({ kid, x, z, vx: 0, vz: 0, wasRunning: false, state: 'play', phase: Math.random() * 6, sit: 0,
  pose: 'none', poseT: 9, tumble: null, landedAt: null, shield: false, frozen: false, speedT: 0, slowT: 0, reverseT: 0, cheerT: Math.random() * 3 });

// ---------- FX ----------
const fxGroup = new THREE.Group(); scene.add(fxGroup);
const balloonGeo = new THREE.SphereGeometry(0.32, 10, 8);
const balloonMats = [mat(0x4f8fe8), mat(0xe86fb0), mat(0x5cbf7a)];
const dropGeo = new THREE.BoxGeometry(0.13, 0.13, 0.13);
const dropMats = [new THREE.MeshBasicMaterial({ color: 0x5db8f0 }), new THREE.MeshBasicMaterial({ color: 0xa8dcff }), new THREE.MeshBasicMaterial({ color: 0xffffff })];
const sparkMats = [new THREE.MeshBasicMaterial({ color: 0xf2b33d }), new THREE.MeshBasicMaterial({ color: 0xd9417e }), new THREE.MeshBasicMaterial({ color: 0xffffff })];
const puddleGeo = new THREE.CircleGeometry(1, 16);
const puddleMat = new THREE.MeshBasicMaterial({ color: 0x5db8f0, transparent: true, opacity: 0.45, depthWrite: false });
let balloons = [], drops = [], puddles = [];
MG.launchBalloon = function (x, z, loud) {
  const m = new THREE.Mesh(balloonGeo, balloonMats[(Math.random() * 3) | 0]);
  const from = new THREE.Vector3(rand(-1, 1), 7, C.DOLL_Z + 2);
  m.position.copy(from); fxGroup.add(m);
  const to = new THREE.Vector3(x, 1.8, z), dist = from.distanceTo(to);
  balloons.push({ m, from, to, t: 0, dur: clamp(dist / 45, 0.35, 1.1), loud, h: 3 + dist * 0.12 });
};
function burst(x, y, z, n, mats) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(dropGeo, mats[i % mats.length]);
    m.position.set(x, y, z); fxGroup.add(m);
    const a = Math.random() * Math.PI * 2, s = rand(2, 5);
    drops.push({ m, vx: Math.cos(a) * s, vy: rand(2, 6), vz: Math.sin(a) * s, life: rand(0.5, 0.9) });
  }
}
MG.burst = (x, y, z) => burst(x, y, z, 14, sparkMats);
function updateFx(dt) {
  for (let i = balloons.length - 1; i >= 0; i--) {
    const b = balloons[i]; b.t += dt; const k = Math.min(1, b.t / b.dur);
    b.m.position.lerpVectors(b.from, b.to, k); b.m.position.y += Math.sin(k * Math.PI) * b.h;
    if (k >= 1) {
      fxGroup.remove(b.m); balloons.splice(i, 1);
      burst(b.to.x, b.to.y, b.to.z, b.loud ? 26 : 16, dropMats);
      const p = new THREE.Mesh(puddleGeo, puddleMat); p.rotation.x = -Math.PI / 2; p.position.set(b.to.x, 0.03, b.to.z); p.scale.setScalar(0.1); fxGroup.add(p);
      puddles.push({ m: p, t: 0 });
      MG.sfx.pop(b.loud ? 1 : 0.25);
    }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i]; d.life -= dt; d.vy -= 14 * dt;
    d.m.position.x += d.vx * dt; d.m.position.y = Math.max(0.05, d.m.position.y + d.vy * dt); d.m.position.z += d.vz * dt;
    if (d.life <= 0) { fxGroup.remove(d.m); drops.splice(i, 1); }
  }
  for (const p of puddles) { if (p.t < 1) { p.t = Math.min(1, p.t + dt * 2.5); p.m.scale.setScalar(0.1 + ease(p.t) * 1.1); } }
}
MG.clearFx = () => { for (const c of [...fxGroup.children]) fxGroup.remove(c); balloons = []; drops = []; puddles = []; };

// ---------- Sound effects ----------
const SILENT = !!window.__silentTest;
const audio = MG.audio = { ctx: null, muted: SILENT, noise: null };
MG.ensureAudio = function () {
  if (SILENT) return;
  if (!audio.ctx) { try { audio.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audio.ctx = null; } }
  const a = audio.ctx;
  if (a && a.state === 'suspended') a.resume();
  if (a && !audio.noise) {
    audio.noise = a.createBuffer(1, a.sampleRate * 0.5, a.sampleRate);
    const d = audio.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
};
function tone(f, dur, type, vol, delay, f2) {
  const a = audio.ctx; if (!a || audio.muted) return;
  const t = a.currentTime + (delay || 0);
  const o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(a.destination); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, vol, f1, f2) {
  const a = audio.ctx; if (!a || audio.muted || !audio.noise) return;
  const t = a.currentTime;
  const s = a.createBufferSource(); s.buffer = audio.noise;
  const bp = a.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(f1, t); bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(a.destination); s.start(t); s.stop(t + dur);
}
MG.sfx = {
  note: (i) => tone(MG.NOTES[i], 0.22, 'triangle', 0.16),
  turn: () => noise(0.32, 0.35, 500, 2600),
  pop: (v) => { tone(620, 0.18, 'sine', 0.25 * v, 0, 110); noise(0.25, 0.3 * v, 1800, 400); },
  pass: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.25, 'triangle', 0.15, i * 0.09)),
  count: (hi) => tone(hi ? 880 : 440, 0.15, 'square', 0.07),
  tumble: () => tone(300, 0.32, 'sine', 0.14, 0, 900),
  pose: () => tone(1200, 0.08, 'square', 0.04),
  score: () => [784, 988, 1175].forEach((f, i) => tone(f, 0.16, 'triangle', 0.13, i * 0.07)),
  good: () => [659, 880, 1175, 1568].forEach((f, i) => tone(f, 0.14, 'square', 0.06, i * 0.05)),
  bad: () => { tone(500, 0.35, 'sawtooth', 0.07, 0, 160); tone(380, 0.35, 'sawtooth', 0.05, 0.08, 120); },
  shield: () => { tone(1400, 0.3, 'sine', 0.15, 0, 700); noise(0.15, 0.15, 3000, 6000); },
  beat: () => tone(70, 0.16, 'sine', 0.35, 0, 40),
  join: () => tone(880, 0.1, 'triangle', 0.08),
};

// ---------- Background music (original loop, made in code) ----------
const STEP = 60 / 132 / 4;
const bgm = MG.bgm = { playing: false, gain: null, step: 0, next: 0, timer: null, level: -1 };
const midi = (m) => 440 * Math.pow(2, (m - 69) / 12);
const BASS = [48, 45, 41, 43];
const LEAD = [
  [72, 0, 76, 0, 79, 0, 76, 72, 74, 0, 76, 0, 79, 81, 79, 0],
  [81, 0, 79, 0, 76, 0, 72, 0, 74, 76, 72, 0, 69, 0, 72, 0],
  [77, 0, 76, 0, 74, 0, 72, 74, 76, 0, 77, 0, 81, 0, 79, 0],
  [79, 0, 81, 79, 76, 0, 74, 0, 71, 0, 74, 0, 79, 0, 0, 0],
];
function bTone(f, t, dur, type, vol, f2) {
  const a = audio.ctx, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bgm.gain); o.start(t); o.stop(t + dur + 0.02);
}
function bNoise(t, dur, vol, type, freq) {
  const a = audio.ctx, s = a.createBufferSource(); s.buffer = audio.noise;
  const f = a.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = a.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(bgm.gain); s.start(t); s.stop(t + dur + 0.02);
}
function bgmStep(s, t) {
  const bar = (s >> 4) % 4, i = s % 16;
  if (i % 4 === 0) bTone(150, t, 0.2, 'sine', 0.9, 45);
  if (i === 4 || i === 12) bNoise(t, 0.14, 0.4, 'bandpass', 1600);
  if (i % 2 === 1) bNoise(t, 0.04, 0.14, 'highpass', 7000);
  if (i % 2 === 0) bTone(midi(BASS[bar] + (i % 4 === 2 ? 12 : 0)), t, STEP * 1.7, 'triangle', 0.38);
  const n = LEAD[bar][i];
  if (n) { bTone(midi(n), t, STEP * 1.8, 'square', 0.07); bTone(midi(n + 12), t, STEP * 1.2, 'sine', 0.04); }
  if (s % 64 === 60) bNoise(t, STEP * 4, 0.12, 'highpass', 3000);
}
bgm.start = function () {
  MG.ensureAudio();
  const a = audio.ctx; if (!a || bgm.playing) return;
  bgm.gain = a.createGain(); bgm.gain.gain.value = 0; bgm.gain.connect(a.destination);
  bgm.playing = true; bgm.step = 0; bgm.next = a.currentTime + 0.1; bgm.level = -1;
  bgm.timer = setInterval(() => {
    if (!bgm.playing) return;
    while (bgm.next < a.currentTime + 0.15) { bgmStep(bgm.step, bgm.next); bgm.next += STEP; bgm.step = (bgm.step + 1) % 64; }
  }, 30);
};
bgm.stop = function () {
  if (!bgm.playing) return;
  clearInterval(bgm.timer); bgm.playing = false;
  const g = bgm.gain; g.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.08); setTimeout(() => { try { g.disconnect(); } catch (e) {} }, 800);
};
bgm.setLevel = function (v) {
  if (!bgm.playing) return;
  if (audio.muted) v = 0;
  if (Math.abs(v - bgm.level) < 0.001) return;
  const down = v < bgm.level; bgm.level = v;
  bgm.gain.gain.setTargetAtTime(v, audio.ctx.currentTime, down ? 0.03 : 0.2);
};

// ---------- Quality / FPS ----------
const QUALITY = MG.QUALITY = [
  { name: '낮음', pr: () => Math.min(window.devicePixelRatio || 1, 1) * 0.7, shadow: false },
  { name: '보통', pr: () => Math.min(window.devicePixelRatio || 1, 1.25), shadow: false },
  { name: '높음', pr: () => Math.min(window.devicePixelRatio || 1, 2), shadow: true },
];
const q = MG.q = { setting: 'auto', level: 2, changedAt: 0, fps: 60, samples: [], frames: 0, time: 0, measure: false };
MG.applyQuality = function () {
  const Q = QUALITY[q.level];
  renderer.setPixelRatio(Q.pr());
  if (renderer.shadowMap.enabled !== Q.shadow) {
    renderer.shadowMap.enabled = Q.shadow; sun.castShadow = Q.shadow;
    scene.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
  }
  MG.resize();
  const b = $('qBtn'); if (b) b.textContent = '화질: ' + (q.setting === 'auto' ? '자동(' + Q.name + ')' : Q.name);
};
MG.setQuality = (setting) => { q.setting = setting; q.level = setting === 'auto' ? 2 : +setting; q.changedAt = performance.now(); MG.applyQuality(); };
function tickFps(raw, now) {
  q.frames++; q.time += raw;
  if (q.time < 0.5) return;
  q.fps = q.frames / q.time; q.frames = 0; q.time = 0;
  const b = $('fps'); if (b) { b.textContent = Math.round(q.fps) + ' fps'; b.className = (q.fps >= 50 ? 'good' : q.fps >= 30 ? 'ok' : 'slow'); }
  if (q.measure && !document.hidden && raw < 1) {
    q.samples.push(q.fps);
    if (q.setting === 'auto' && q.level > 0 && now - q.changedAt > 3000 && q.samples.length >= 4) {
      const last = q.samples.slice(-4); if (last.reduce((a, c) => a + c, 0) / 4 < 42) { q.level--; q.changedAt = now; MG.applyQuality(); }
    }
  }
}

// ---------- Movement & animation ----------
MG.speedMul = (e) => (e.wet ? 0.5 : 1) * (e.speedT > 0 ? 1.6 : 1) * (e.slowT > 0 ? 0.5 : 1);
MG.moveEntity = function (e, ix, iz, mag, run, dt) {
  const target = mag > 0 ? (run ? C.RUN : C.WALK) * Math.min(1, mag) * MG.speedMul(e) : 0;
  const sp = Math.hypot(e.vx, e.vz), grip = MG.MAP.grip;
  if (target > 0) { if (run && sp > C.WALK * 0.9) e.wasRunning = true; }
  else if (sp < 0.5) e.wasRunning = false;
  const rate = target > 0 ? 9 * (grip < 1 ? 0.7 : 1) : (e.wasRunning ? 4 : 14) * grip;
  const k = 1 - Math.exp(-rate * dt);
  e.vx += (ix * target - e.vx) * k; e.vz += (iz * target - e.vz) * k;
  if (target === 0 && Math.hypot(e.vx, e.vz) < 0.04) { e.vx = 0; e.vz = 0; }
  e.x = clamp(e.x + e.vx * dt, -C.HALF_W, C.HALF_W);
  e.z = Math.min(C.START_Z + 5, e.z + e.vz * dt);
  if (e.z < -44) { e.z = -44; e.vz = 0; }
  MG.collide(e);
};
MG.startTumble = (e, dir) => { e.tumble = { t: 0, dir }; e.pose = 'none'; e.poseT = 0; e.wasRunning = false; };
MG.updateTumble = function (e, dt) {
  const tb = e.tumble; tb.t += dt;
  e.vx = tb.dir * C.TUMBLE_SPEED; e.vz = 0;
  e.x = clamp(e.x + e.vx * dt, -C.HALF_W, C.HALF_W);
  MG.collide(e);
  if (tb.t >= MG.MAP.tumbleDur) {
    e.tumble = null; e.vx = 0; e.vz = 0;
    e.pose = 'land'; e.poseT = C.POSE_SWITCH; e.landedAt = MG.time;
    e.kid.spin.rotation.z = 0;
    return true;
  }
  return false;
};
MG.isMoving = (e) => Math.hypot(e.vx, e.vz) > C.MOVE_LIMIT || !!e.tumble || e.poseT < C.POSE_SWITCH;
// joints bend one way only: knees back, elbows forward
function bend(k, kl, kr, el, er, sm) { approach(k.kneeL.rotation, 'x', kl, sm); approach(k.kneeR.rotation, 'x', kr, sm); approach(k.elbL.rotation, 'x', el, sm); approach(k.elbR.rotation, 'x', er, sm); }
MG.intro = false;     // during the countdown everyone faces the camera and waves
MG.animateKid = function (e, dt, time) {
  const k = e.kid; k.root.position.set(e.x, 0, e.z);
  const sp = Math.hypot(e.vx, e.vz);
  const sm = 1 - Math.exp(-16 * dt);
  const alive = e.state !== 'out', scared = alive && e.state === 'play' && MG.dollView.watching;
  k.setMood(!alive ? 'sad' : e.state === 'pass' || (MG.intro && !scared) ? 'happy' : scared ? 'tense' : 'normal');
  k.head.rotation.z = scared ? Math.sin(time * 38 + e.cheerT * 9) * 0.035 : 0;
  k.bubble.visible = alive && e.shield;
  if (k.bubble.visible) k.bubble.scale.setScalar(1.25 + Math.sin(time * 5) * 0.04);
  k.ice.visible = alive && e.frozen;
  if (e.state === 'out') {
    e.sit = Math.min(1, e.sit + dt * 3); const s = ease(e.sit);
    k.spin.rotation.z = 0; approach(k.spin.rotation, 'x', 0, sm);
    k.legL.rotation.set(s * Math.PI / 2, 0, 0); k.legR.rotation.set(s * Math.PI / 2, 0, 0);
    k.armL.rotation.set(s * 0.5, 0, -s * 0.5); k.armR.rotation.set(s * 0.5, 0, s * 0.5);
    k.spin.position.y = 1 - 0.52 * s; bend(k, -0.5 * s, -0.5 * s, 0.4, 0.4, sm);
    return;
  }
  e.sit = 0;
  if (e.tumble) {
    const t = clamp(e.tumble.t / MG.MAP.tumbleDur, 0, 1);
    k.root.rotation.y = 0;
    k.spin.rotation.set(0, 0, -e.tumble.dir * Math.PI * 2 * ease(t));
    k.spin.position.y = 1 + Math.sin(Math.PI * t) * MG.MAP.jump;
    k.armL.rotation.set(0, 0, -2.5); k.armR.rotation.set(0, 0, 2.5);
    k.legL.rotation.set(0, 0, -0.4); k.legR.rotation.set(0, 0, 0.4); bend(k, 0, 0, 0, 0, 1);
    return;
  }
  if (MG.intro) {
    e.turnBack = true; k.root.rotation.y = lerpAngle(k.root.rotation.y, Math.PI, 1 - Math.exp(-8 * dt));
    k.armR.rotation.set(0, 0, 2.1 + Math.sin((time + e.cheerT) * 9) * 0.3); k.armL.rotation.set(0, 0, -0.25); k.legL.rotation.set(0, 0, 0); k.legR.rotation.set(0, 0, 0);
    k.spin.rotation.set(0, 0, 0); k.spin.position.y = 1 + Math.abs(Math.sin((time + e.cheerT) * 4.5)) * 0.08; bend(k, 0, 0, 0, 0.2, sm);
    return;
  }
  if (e.turnBack) { if (e.faceY == null && sp <= 0.2) k.root.rotation.y = lerpAngle(k.root.rotation.y, 0, 1 - Math.exp(-14 * dt)); if (sp > 0.2 || Math.abs(k.root.rotation.y % (Math.PI * 2)) < 0.03) e.turnBack = false; approach(k.armR.rotation, 'z', 0, sm); }
  if (e.faceY != null) k.root.rotation.y = lerpAngle(k.root.rotation.y, e.faceY, 1 - Math.exp(-12 * dt));
  else if (sp > 0.2) k.root.rotation.y = lerpAngle(k.root.rotation.y, Math.atan2(-e.vx, -e.vz), 1 - Math.exp(-12 * dt));
  if (e.state === 'pass' && sp < 0.2) {
    k.root.rotation.y = lerpAngle(k.root.rotation.y, Math.PI, 1 - Math.exp(-5 * dt));
    k.spin.rotation.set(0, 0, 0);
    k.spin.position.y = 1 + Math.abs(Math.sin((time + e.cheerT) * 6)) * 0.3;
    k.armL.rotation.set(0, 0, -2.25); k.armR.rotation.set(0, 0, 2.25); bend(k, 0, 0, 0, 0, sm);
    k.legL.rotation.set(0, 0, 0); k.legR.rotation.set(0, 0, 0);
    return;
  }
  const P = MG.POSES[e.pose];
  if (P) {
    approach(k.armL.rotation, 'x', P.la[0], sm); approach(k.armL.rotation, 'z', P.la[1], sm);
    approach(k.armR.rotation, 'x', P.ra[0], sm); approach(k.armR.rotation, 'z', P.ra[1], sm);
    approach(k.legL.rotation, 'x', P.ll[0], sm); approach(k.legL.rotation, 'z', P.ll[1], sm);
    approach(k.legR.rotation, 'x', P.rl[0], sm); approach(k.legR.rotation, 'z', P.rl[1], sm);
    approach(k.spin.rotation, 'x', P.lean, sm); approach(k.spin.position, 'y', 1, sm); bend(k, 0, P.kr || 0, 0, 0, sm);
    k.spin.rotation.z = 0;
    return;
  }
  for (const limb of [k.armL, k.armR, k.legL, k.legR]) approach(limb.rotation, 'z', 0, sm);
  approach(k.spin.rotation, 'x', 0, sm); k.spin.rotation.z = 0;
  if (sp >= C.MOVE_LIMIT) {
    e.phase += sp * dt * 2.4;
    const amp = Math.min(1, sp / 4) * (sp > C.WALK + 0.5 ? 1 : 0.75);
    const s = Math.sin(e.phase) * amp;
    const lift = Math.cos(e.phase) * amp;
    k.legL.rotation.x = s; k.legR.rotation.x = -s; k.armL.rotation.x = -s; k.armR.rotation.x = s;
    bend(k, -Math.max(0, lift) * 1.2, -Math.max(0, -lift) * 1.2, 0.9 * amp, 0.9 * amp, 1);
    k.spin.position.y = 1 + Math.abs(Math.sin(e.phase)) * 0.07 * amp;
  }
};

// ---------- Song bar, popups ----------
MG.renderSong = function (lit, stop) {
  const s = $('song'); if (!s) return;
  if (!s.children.length) MG.SYL.forEach((ch) => { const sp = document.createElement('span'); sp.textContent = ch; s.appendChild(sp); });
  [...s.children].forEach((sp, i) => sp.classList.toggle('lit', i < lit));
  s.classList.toggle('stop', !!stop);
};
MG.popup = function (text, bad) { const el = $('popup'); if (!el) return; el.textContent = text; el.classList.toggle('bad', !!bad); el.classList.remove('show'); void el.offsetWidth; el.classList.add('show'); };
// 'go' while the song plays, 'stop' while the 술래 turns or looks, null otherwise
// the chant can be hidden so everyone has to listen; a mission asks for one pose
MG.songExtras = function (d) {
  $('song').classList.toggle('hide', !!d.hide && d.state === 'sing');
  const m = $('mission'), on = d.m && (d.state === 'sing' || d.state === 'turn' || d.state === 'watch'); m.hidden = !on;
  if (on) m.textContent = d.state === 'sing' ? '미션! ' + MG.POSES[d.m].name + ' 자세로 멈추면 +30점' : '멈춰요! ' + MG.POSES[d.m].name + ' 자세 +30점';
};
// a quick twitch that is not a real turn
MG.feintYaw = (t) => Math.sin(Math.min(1, t / 0.6) * Math.PI) * 0.95;
MG.signal = function (s) {
  const el = $('alert'), song = $('song');
  if (s) { el.textContent = s === 'go' ? '가요!' : '멈춰요!'; el.classList.toggle('go', s === 'go'); }
  el.classList.toggle('on', !!s); song.classList.toggle('go', s === 'go');
};
// top three who reached the finish: 2nd, 1st, 3rd from left to right
MG.podium = function (el, ranked, esc) {
  const top = ranked.filter((p) => p.state === 'pass').slice(0, 3);
  el.innerHTML = !top.length ? '<p class="no-podium">이번 판은 통과한 친구가 없어요. 다시 도전해요!</p>'
    : [1, 0, 2].filter((i) => top[i]).map((i) => '<div class="step s' + (i + 1) + '">' + MG.avatar(top[i]) + '<b>' + esc(top[i].name) + '</b><span><em>' + (i + 1) + '등</em>' + (top[i].score || 0) + '점</span></div>').join('');
};
// passed first, then by score, then by time
MG.rankSort = (a, b) => (a.state === 'pass' ? 0 : 1) - (b.state === 'pass' ? 0 : 1) || (b.score || 0) - (a.score || 0) || (a.passTime || 1e9) - (b.passTime || 1e9);
let toastT = 0;
MG.toast = function (msg, secs) { const t = $('toast'); if (!t) return; t.textContent = msg; t.classList.add('on'); toastT = secs; };
MG.fmtTime = (t) => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

// ---------- Loop ----------
MG.resize = function () {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = MG.fov || (camera.aspect < 0.8 ? 74 : 60); camera.updateProjectionMatrix();
};
addEventListener('resize', MG.resize);
MG.time = 0;
MG.loop = function (update) {
  let last = performance.now();
  function step(now, draw) {
    const raw = Math.max(0, (now - last) / 1000); last = now;
    const dt = Math.min(draw ? 0.05 : 0.12, raw); MG.time += dt;
    if (draw) tickFps(raw, now);
    update(dt, MG.time);
    if (MG.onTick) MG.onTick(dt, MG.time);
    if (toastT > 0) { toastT -= dt; if (toastT <= 0) { const t = $('toast'); if (t) t.classList.remove('on'); } }
    for (const it of MG.items) { if (!it.active) continue; it.phase += dt; it.m.rotation.y += dt * 1.8; it.m.rotation.x = Math.sin(it.phase) * 0.3; it.m.position.y = 1 + Math.sin(it.phase * 2.2) * 0.15; }
    for (const c of clouds) { c.position.x += dt * 0.6; if (c.position.x > 90) c.position.x = -90; }
    if (finishGlow) finishGlow.opacity = 0.6 + Math.sin(MG.time * 4) * 0.35;
    if (snowPts) {
      const a = snowPts.geometry.attributes.position, arr = a.array;
      for (let i = 0; i < arr.length; i += 3) { arr[i + 1] -= dt * 2.5; arr[i] += Math.sin(MG.time + i) * dt * 0.3; if (arr[i + 1] < 0) arr[i + 1] = 30; }
      a.needsUpdate = true;
    }
    updateFx(dt);
    if (draw) renderer.render(scene, camera);
  }
  function frame(now) { requestAnimationFrame(frame); step(now, true); }
  // a covered tab gets no frames; a small worker keeps the game going there, so the 술래 never stops
  try {
    const w = new Worker(URL.createObjectURL(new Blob(["setInterval(function(){postMessage(0)},50)"], { type: "text/javascript" })));
    w.onmessage = () => { if (document.hidden) step(performance.now(), false); };
  } catch (e) {}
  MG.applyQuality();
  requestAnimationFrame(frame);
};
})();
