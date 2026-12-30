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

const C = MG.C = { START_Z: 36, FINISH_Z: -30, DOLL_Z: -40, HALF_W: 14.2, KID_R: 0.4, WALK: 4, RUN: 7.5, MOVE_LIMIT: 0.3, GRACE: 0.35, POSE_SWITCH: 0.25, TUMBLE_SPEED: 4 };
MG.SYL = ['무', '궁', '화', '꽃', '이', '피', '었', '습', '니', '다'];
MG.NOTES = [659, 659, 659, 587, 659, 784, 784, 659, 587, 523];
MG.POSES = {
  manse: { name: '만세', la: [0, -2.8], ra: [0, 2.8], ll: [0, 0], rl: [0, 0], lean: 0 },
  crane: { name: '학다리', la: [0, -1.5], ra: [0, 1.5], ll: [0, 0], rl: [0.5, 0.9], lean: 0 },
  plane: { name: '비행기', la: [0, -1.45], ra: [0, 1.45], ll: [0.55, 0], rl: [-1.0, 0], lean: -0.55 },
  land: { name: '착지', la: [0, -2.4], ra: [0, 2.4], ll: [0, -0.3], rl: [0, 0.3], lean: 0 },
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
sun.position.set(-22, 42, 26); sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 55, bottom: -55, near: 1, far: 130 });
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
  school: { name: '학교 운동장', sky: 0xbfe3f5, fog: [70, 150], ground: 0x8cc56b, track: 0xe8cf9a, fence: 0xffffff, banner: '#d9417e', hemi: [0xffffff, 0xd2d6c8, 0.66], sun: 0.48, grip: 1, tumbleDur: 0.7, jump: 0.7, obstacles: ['cone', 'tire', 'vault'] },
  winter: { name: '눈 덮인 마을', sky: 0xdde7f0, fog: [45, 130], ground: 0xe8eef5, track: 0x9cc4e4, fence: 0x8a5a3b, banner: '#2f6fb8', hemi: [0xffffff, 0xb8c8d8, 0.62], sun: 0.45, grip: 0.55, tumbleDur: 0.7, jump: 0.7, obstacles: ['snowman', 'ice', 'pineSmall'] },
  beach: { name: '바닷가', sky: 0x9fdcf5, fog: [80, 170], ground: 0xf0dca8, track: 0xd9b98a, fence: 0xe9743a, banner: '#e9743a', hemi: [0xffffff, 0xe8dcc0, 0.64], sun: 0.48, grip: 1, tumbleDur: 0.7, jump: 0.7, obstacles: ['castle', 'ball', 'umbrella'] },
  space: { name: '우주 정거장', sky: 0x0d1030, fog: [90, 260], ground: 0x2a2d45, track: 0x5a6178, fence: 0x4fe0ff, banner: '#7a5cff', hemi: [0xd4daff, 0x50507a, 0.8], sun: 0.5, grip: 1, tumbleDur: 0.95, jump: 1.6, obstacles: ['crate', 'pillar', 'rock'] },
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
const trunkGeo = new THREE.CylinderGeometry(0.25, 0.38, 1.8, 6);
const coneGeo = new THREE.ConeGeometry(1.5, 2.8, 7);
const blobGeo = new THREE.IcosahedronGeometry(1, 0);
const petalGeo = new THREE.IcosahedronGeometry(0.3, 0);
const sphereGeo = new THREE.SphereGeometry(1, 14, 10);

function pine(x, z, s, snowy, parent) {
  const g = new THREE.Group();
  const t = caster(new THREE.Mesh(trunkGeo, flat(0x8a5a3b))); t.position.y = 0.9; g.add(t);
  const c1 = caster(new THREE.Mesh(coneGeo, flat(snowy ? 0x3d7a5a : 0x3f8f4f))); c1.position.y = 2.8; g.add(c1);
  const c2 = caster(new THREE.Mesh(coneGeo, flat(snowy ? 0x4a8a68 : 0x4fa35c))); c2.position.y = 4; c2.scale.setScalar(0.75); g.add(c2);
  if (snowy) { const cap = new THREE.Mesh(coneGeo, flat(0xffffff)); cap.position.y = 4.75; cap.scale.setScalar(0.42); g.add(cap); }
  g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = Math.random() * 6;
  (parent || worldGroup).add(g); return g;
}
function bigTree(snowy) {
  const g = new THREE.Group();
  const bt = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.7, 1, 5, 7), flat(0x7a4e33))); bt.position.y = 2.5; g.add(bt);
  [[0, 7, 0, 3.6], [-2.4, 6, 0.6, 2.4], [2.4, 6.2, -0.4, 2.6], [0, 9, -0.5, 2.4]].forEach(([x, y, z, s]) => {
    const b = caster(new THREE.Mesh(blobGeo, flat(0x3f8f4f))); b.position.set(x, y, z); b.scale.setScalar(s); g.add(b);
    if (snowy) { const c = new THREE.Mesh(blobGeo, flat(0xffffff)); c.position.set(x, y + s * 0.55, z); c.scale.set(s * 0.8, s * 0.35, s * 0.8); g.add(c); }
  });
  g.position.set(-10, 0, -51); W(g);
}
function hedge(snowy) {
  for (let i = -6; i <= 6; i++) {
    const x = i * 2.4, z = -47 + (i % 2) * 0.6;
    const b = caster(new THREE.Mesh(blobGeo, flat(0x4b9a57))); b.position.set(x, 0.9, z); b.scale.set(1.3, 1.1, 1.1); W(b);
    if (snowy) { const s = new THREE.Mesh(blobGeo, flat(0xffffff)); s.position.set(x, 1.7, z); s.scale.set(1.1, 0.4, 0.9); W(s); }
    for (let k = 0; k < 3; k++) {
      const a = rand(0, Math.PI * 2);
      const f = new THREE.Mesh(petalGeo, flat(k === 0 ? 0xffffff : 0xe887b4));
      f.position.set(x + Math.cos(a) * 1.05, rand(1.1, 1.8), z + 0.6 + Math.sin(a) * 0.3); W(f);
    }
  }
}
function addClouds(n, hex) {
  for (let i = 0; i < n; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 3; k++) { const c = new THREE.Mesh(blobGeo, flat(hex)); c.position.set(k * 2.2 - 2.2, rand(-0.4, 0.4), 0); c.scale.setScalar(k === 1 ? 2.2 : 1.6); g.add(c); }
    g.position.set(rand(-80, 80), rand(30, 42), rand(-110, -20)); W(g); clouds.push(g);
  }
}
function house(x, z, s, snowy) {
  const g = new THREE.Group();
  const body = caster(box(4, 3, 4, mat(pick([0xe9b872, 0xd98c6a, 0xf3e6c8, 0x9fb7d1])))); body.position.y = 1.5; g.add(body);
  const roof = caster(new THREE.Mesh(new THREE.ConeGeometry(3.4, 2, 4), flat(snowy ? 0xffffff : 0xb5523b))); roof.position.y = 4; roof.rotation.y = Math.PI / 4; g.add(roof);
  const door = box(0.9, 1.5, 0.05, mat(0x6b4630)); door.position.set(0, 0.75, 2.03); g.add(door);
  const win = box(0.9, 0.8, 0.05, mat(0xfff2b0)); win.position.set(1.2, 1.9, 2.03); g.add(win);
  g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2; W(g);
}
function palm(x, z, s) {
  const g = new THREE.Group();
  for (let i = 0; i < 5; i++) { const t = caster(new THREE.Mesh(trunkGeo, flat(i % 2 ? 0x9b7448 : 0x8a6440))); t.position.set(i * 0.12, 0.9 + i * 1.5, 0); t.scale.set(1 - i * 0.08, 0.9, 1 - i * 0.08); t.rotation.z = -0.06; g.add(t); }
  for (let k = 0; k < 6; k++) {
    const leaf = caster(box(3.2, 0.12, 0.8, flat(0x3f9a4f)));
    const a = k / 6 * Math.PI * 2; leaf.position.set(0.6 + Math.cos(a) * 1.4, 7.4, Math.sin(a) * 1.4);
    leaf.rotation.y = -a; leaf.rotation.z = -0.35; g.add(leaf);
  }
  g.position.set(x, 0, z); g.scale.setScalar(s); g.rotation.y = Math.random() * 6; W(g); return g;
}
function decorSchool() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d');
  g.fillStyle = '#f3e6c8'; g.fillRect(0, 0, 512, 160);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 14; i++) {
    if (r === 2 && (i === 6 || i === 7)) continue;
    g.fillStyle = '#7fb3d8'; g.fillRect(14 + i * 35.5, 14 + r * 47, 24, 30);
    g.fillStyle = '#fffaf0'; g.fillRect(25 + i * 35.5, 14 + r * 47, 2, 30);
  }
  g.fillStyle = '#8a5a3b'; g.fillRect(222, 112, 68, 48);
  const wall = mat(0xf3e6c8);
  W(new THREE.Mesh(new THREE.BoxGeometry(76, 20, 12), [wall, wall, wall, wall, new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(c) }), wall])).position.set(0, 10, -82);
  W(box(78, 1.4, 13.5, mat(0x5b7fa3))).position.set(0, 20.6, -82);
  W(box(7, 6, 6, wall)).position.set(0, 23, -84);
  W(new THREE.Mesh(new THREE.CircleGeometry(2, 20), mat(0xffffff))).position.set(0, 23.4, -80.9);
  for (let i = 0; i < 26; i++) pine((i % 2 ? 1 : -1) * rand(20, 40), rand(-60, 60), rand(1, 1.7), false);
  bigTree(false); hedge(false); addClouds(7, 0xffffff);
}
function decorWinter() {
  for (let i = 0; i < 10; i++) house((i % 2 ? 1 : -1) * rand(24, 36), -60 + i * 11 + rand(-3, 3), rand(0.9, 1.3), true);
  house(0, -78, 2.6, true);
  for (let i = 0; i < 24; i++) pine((i % 2 ? 1 : -1) * rand(19, 44), rand(-70, 60), rand(0.9, 1.6), true);
  for (let i = 0; i < 14; i++) { const m = W(new THREE.Mesh(blobGeo, flat(0xffffff))); m.position.set((i % 2 ? 1 : -1) * rand(18, 40), 0, rand(-60, 60)); m.scale.set(rand(2, 4), rand(0.6, 1.2), rand(2, 4)); }
  bigTree(true); hedge(true); addClouds(5, 0xf2f5f9);
  const n = 900, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { pos[i * 3] = rand(-45, 45); pos[i * 3 + 1] = rand(0, 30); pos[i * 3 + 2] = rand(-70, 55); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  snowPts = W(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.28 })));
}
function decorBeach() {
  const sea = W(new THREE.Mesh(new THREE.PlaneGeometry(220, 320), mat(0x3fa6d8))); sea.rotation.x = -Math.PI / 2; sea.position.set(-131, 0.04, 0);
  const foam = W(new THREE.Mesh(new THREE.PlaneGeometry(1.6, 320), mat(0xffffff))); foam.rotation.x = -Math.PI / 2; foam.position.set(-21, 0.05, 0);
  for (let i = 0; i < 14; i++) palm(rand(20, 38), rand(-65, 60), rand(0.8, 1.2));
  for (let i = 0; i < 4; i++) palm(rand(-19, -17.5), rand(-50, 50), rand(0.8, 1));
  for (let i = 0; i < 7; i++) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.6, 6), mat(0xffffff)); pole.position.y = 1.3; g.add(pole);
    const top = caster(new THREE.Mesh(new THREE.ConeGeometry(1.6, 0.7, 8), flat(pick([0xe85d75, 0xf2b33d, 0x4f8fe8, 0x5cbf7a])))); top.position.y = 2.7; g.add(top);
    const towel = box(1, 0.02, 2, mat(pick([0xffffff, 0xe86fb0, 0x3fb8c4]))); towel.position.set(1.4, 0.03, 0); g.add(towel);
    g.position.set(rand(19, 32), 0, rand(-55, 50)); W(g);
  }
  for (let i = 0; i < 3; i++) house(30 + i * 7, -70, 1, false);
  const lh = new THREE.Group();
  for (let i = 0; i < 6; i++) { const c = caster(new THREE.Mesh(new THREE.CylinderGeometry(1.6 - i * 0.12, 1.7 - i * 0.12, 2.4, 10), flat(i % 2 ? 0xe2483d : 0xffffff))); c.position.y = 1.2 + i * 2.4; lh.add(c); }
  const lamp = new THREE.Mesh(sphereGeo, glow(0xfff2b0)); lamp.position.y = 15.4; lh.add(lamp);
  lh.position.set(-40, 0, -72); W(lh);
  palm(-10, -51, 1.3); hedge(false); addClouds(6, 0xffffff);
}
function decorSpace() {
  const n = 1400, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), y = rand(0.02, 1), r = Math.sqrt(1 - y * y);
    pos[i * 3] = Math.cos(a) * r * 200; pos[i * 3 + 1] = y * 200; pos[i * 3 + 2] = Math.sin(a) * r * 200;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  W(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, fog: false })));
  const planet = W(new THREE.Mesh(sphereGeo, new THREE.MeshLambertMaterial({ color: 0xf08a3c, fog: false }))); planet.scale.setScalar(22); planet.position.set(-70, 55, -170);
  const ring = W(new THREE.Mesh(new THREE.TorusGeometry(34, 2.2, 6, 48), new THREE.MeshBasicMaterial({ color: 0xffd28a, fog: false }))); ring.position.copy(planet.position); ring.rotation.set(1.2, 0.2, 0.3);
  const moon = W(new THREE.Mesh(sphereGeo, new THREE.MeshLambertMaterial({ color: 0xd8dcf0, fog: false }))); moon.scale.setScalar(7); moon.position.set(80, 70, -150);
  for (let i = 0; i < 8; i++) {
    const g = new THREE.Group(); const r = rand(4, 7);
    g.add(caster(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), flat(0xb8c0d8))));
    const band = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, 0.18, 6, 24), glow(0x4fe0ff)); band.rotation.x = Math.PI / 2; band.position.y = r * 0.35; g.add(band);
    g.position.set((i % 2 ? 1 : -1) * rand(22, 40), 0, -60 + i * 15); W(g);
  }
  for (let i = 0; i < 6; i++) {
    const g = new THREE.Group();
    const p = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.3, 9, 6), flat(0x8a91a8))); p.position.y = 4.5; g.add(p);
    const l = new THREE.Mesh(sphereGeo, glow(0xff4f6a)); l.scale.setScalar(0.4); l.position.y = 9.2; g.add(l);
    g.position.set((i % 2 ? 1 : -1) * rand(18, 22), 0, -50 + i * 18); W(g);
  }
  for (const sx of [-15.4, 15.4]) W(box(0.25, 0.06, 98, glow(0x4fe0ff))).position.set(sx, 0.04, -3);
  for (let z = 30; z > -30; z -= 8) W(box(30, 0.03, 0.12, glow(0x7a5cff))).position.set(0, 0.02, z);
  const tower = new THREE.Group();
  const base = caster(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 10, 8), flat(0x8a91a8))); base.position.y = 5; tower.add(base);
  const dish = caster(new THREE.Mesh(new THREE.SphereGeometry(3, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2.5), flat(0xd8dcf0))); dish.position.y = 11; dish.rotation.x = Math.PI * 0.75; tower.add(dish);
  tower.position.set(-10, 0, -51); W(tower);
  hedge(false);
}
const DECOR = { school: decorSchool, winter: decorWinter, beach: decorBeach, space: decorSpace };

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
  const ground = W(new THREE.Mesh(new THREE.PlaneGeometry(300, 300), mat(MAP.ground)));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  const track = W(new THREE.Mesh(new THREE.PlaneGeometry(31, 98), mat(MAP.track)));
  track.rotation.x = -Math.PI / 2; track.position.set(0, 0.01, -3); track.receiveShadow = true;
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
  const posts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 1.2, 0.25), fenceMat, 104);
  let pi = 0; const tmp = new THREE.Object3D();
  for (const sx of [-16, 16]) for (let z = -50; z <= 52 && pi < 104; z += 2) { tmp.position.set(sx, 0.6, z); tmp.updateMatrix(); posts.setMatrixAt(pi++, tmp.matrix); }
  posts.count = pi; W(posts);
  for (const sx of [-16, 16]) for (const y of [0.45, 0.95]) W(box(0.12, 0.12, 102, fenceMat)).position.set(sx, y, 1);
  DECOR[id]();
  if (renderer.shadowMap.enabled) worldGroup.traverse((o) => { if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.needsUpdate = true; }); });
};

// ---------- Obstacles & item boxes (same layout on every screen via the seed) ----------
MG.obstacles = []; MG.items = [];
function makeObstacle(kind) {
  const g = new THREE.Group(); let r = 0.8;
  switch (kind) {
    case 'cone': {
      const c = caster(new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 10), flat(0xf08a3c))); c.position.y = 0.55; g.add(c);
      const s = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 10), flat(0xffffff)); s.position.y = 0.6; g.add(s);
      const b = box(0.9, 0.08, 0.9, flat(0xf08a3c)); b.position.y = 0.04; g.add(b); r = 0.5; break;
    }
    case 'tire':
      for (let i = 0; i < 3; i++) { const t = caster(new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.24, 8, 14), flat(i === 1 ? 0xf2b33d : 0x2b2b30))); t.rotation.x = Math.PI / 2; t.position.y = 0.24 + i * 0.44; g.add(t); }
      r = 0.85; break;
    case 'vault': {
      for (let i = 0; i < 3; i++) { const b = caster(box(1.7 - i * 0.12, 0.38, 1.1 - i * 0.06, flat(0xb07a4a))); b.position.y = 0.19 + i * 0.4; g.add(b); }
      const top = box(1.5, 0.16, 1, flat(0xffffff)); top.position.y = 1.28; g.add(top); r = 0.95; break;
    }
    case 'snowman': {
      [[0.7, 0.7], [0.5, 1.6], [0.36, 2.3]].forEach(([s, y]) => { const b = caster(new THREE.Mesh(sphereGeo, flat(0xffffff))); b.scale.setScalar(s); b.position.y = y; g.add(b); });
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.4, 6), flat(0xf08a3c)); nose.rotation.x = Math.PI / 2; nose.position.set(0, 2.3, 0.45); g.add(nose);
      const hat = box(0.5, 0.4, 0.5, flat(0x2b2b30)); hat.position.y = 2.75; g.add(hat);
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.09, 6, 12), flat(0xe2483d)); scarf.rotation.x = Math.PI / 2; scarf.position.y = 1.98; g.add(scarf);
      r = 0.8; break;
    }
    case 'ice': {
      const b = caster(box(1.3, 1.3, 1.3, new THREE.MeshPhongMaterial({ color: 0xa8dcff, transparent: true, opacity: 0.8, shininess: 80 }))); b.position.y = 0.65; b.rotation.y = 0.5; g.add(b);
      r = 0.9; break;
    }
    case 'pineSmall': pine(0, 0, 0.6, true, g); r = 0.6; break;
    case 'castle': {
      const base = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.8, 10), flat(0xe8c98a))); base.position.y = 0.4; g.add(base);
      for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; const t = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.3, 0.8, 8), flat(0xdcb874))); t.position.set(Math.cos(a) * 0.7, 1.1, Math.sin(a) * 0.7); g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.4, 8), flat(0xdcb874)); c.position.set(Math.cos(a) * 0.7, 1.7, Math.sin(a) * 0.7); g.add(c); }
      const flag = box(0.3, 0.2, 0.02, flat(0xe2483d)); flag.position.set(0.15, 1.9, 0); g.add(flag);
      r = 1.05; break;
    }
    case 'ball': {
      const b = caster(new THREE.Mesh(sphereGeo, flat(0xffffff))); b.scale.setScalar(0.65); b.position.y = 0.65; g.add(b);
      [0xe2483d, 0x4f8fe8, 0xf2b33d].forEach((c, i) => { const t = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 6, 16), flat(c)); t.position.y = 0.65; t.rotation.y = i * Math.PI / 3; g.add(t); });
      r = 0.7; break;
    }
    case 'umbrella': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), mat(0xffffff)); pole.position.y = 1.2; g.add(pole);
      const top = caster(new THREE.Mesh(new THREE.ConeGeometry(1.4, 0.6, 8), flat(0xe85d75))); top.position.y = 2.4; g.add(top);
      r = 0.35; break;
    }
    case 'crate': {
      const b = caster(box(1.3, 1.3, 1.3, flat(0x8a91a8))); b.position.y = 0.65; g.add(b);
      const s = box(1.34, 0.12, 1.34, glow(0x4fe0ff)); s.position.y = 0.9; g.add(s);
      r = 0.9; break;
    }
    case 'pillar': {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 2.6, 10), glow(0x7a5cff)); p.position.y = 1.3; g.add(p);
      const cap = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.3, 10), flat(0xd8dcf0))); cap.position.y = 2.7; g.add(cap);
      r = 0.6; break;
    }
    case 'rock': {
      const b = caster(new THREE.Mesh(blobGeo, flat(0x6b5f88))); b.scale.set(0.95, 0.75, 0.9); b.position.y = 0.55; b.rotation.set(0.6, 1.2, 0); g.add(b);
      r = 0.9; break;
    }
  }
  return { g, r };
}
const itemTex = (() => {
  const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#f2b33d'; g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#d9417e'; g.lineWidth = 8; g.strokeRect(4, 4, 56, 56);
  g.fillStyle = '#1f2a37'; g.font = 'bold 44px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 32, 35);
  return new THREE.CanvasTexture(c);
})();
const itemMat = new THREE.MeshLambertMaterial({ map: itemTex, emissive: 0x553311 });
const itemGeo = new THREE.BoxGeometry(0.8, 0.8, 0.8);
MG.placeCourse = function (seed, on) {
  for (const c of [...courseGroup.children]) courseGroup.remove(c);
  MG.obstacles = []; MG.items = [];
  if (!on) return;
  const R = mulberry32(seed || 1), rr = (a, b) => a + R() * (b - a);
  const kinds = MG.MAP.obstacles;
  for (let i = 0; i < 11; i++) {
    for (let tries = 0; tries < 25; tries++) {
      const x = rr(-12.5, 12.5), z = rr(-25, 30), kind = kinds[(R() * kinds.length) | 0], rot = rr(0, 6);
      if (MG.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < 4)) continue;
      const o = makeObstacle(kind);
      o.g.position.set(x, 0, z); o.g.rotation.y = kind === 'vault' ? 0 : rot; courseGroup.add(o.g);
      MG.obstacles.push({ x, z, r: o.r });
      break;
    }
  }
  for (let i = 0; i < 9; i++) {
    for (let tries = 0; tries < 25; tries++) {
      const x = rr(-12.5, 12.5), z = rr(-24, 30);
      if (MG.obstacles.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 1.6)) continue;
      if (MG.items.some((it) => Math.hypot(it.x - x, it.z - z) < 3.5)) continue;
      const m = new THREE.Mesh(itemGeo, itemMat); m.position.set(x, 1, z); courseGroup.add(m);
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
const SKIN = mat(0xf6d2b2), PANTS = mat(0x34495e), SHOE = mat(0xffffff), EYE = mat(0x222222);
const blobShadowGeo = new THREE.CircleGeometry(0.55, 14);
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
  s.scale.set(2.2, 0.55, 1); s.center.set(0.5, 0); s.position.y = 2.45; s.renderOrder = 10;
  return s;
}
MG.makeKid = function (shirtHex, hairHex, name, mine) {
  const root = new THREE.Group();
  const spin = new THREE.Group(); spin.position.y = 1; root.add(spin);
  const rig = new THREE.Group(); rig.position.y = -1; spin.add(rig);
  const shadow = new THREE.Mesh(blobShadowGeo, blobShadowMat); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025; root.add(shadow);
  const legs = [];
  for (const sx of [-0.18, 0.18]) {
    const p = new THREE.Group(); p.position.set(sx, 0.72, 0);
    const l = box(0.27, 0.62, 0.3, PANTS); l.position.y = -0.31; p.add(l);
    const s = box(0.3, 0.14, 0.42, SHOE); s.position.set(0, -0.66, -0.05); p.add(s);
    rig.add(p); legs.push(p);
  }
  const shirt = mat(shirtHex);
  const body = caster(box(0.72, 0.72, 0.44, shirt)); body.position.y = 1.08; rig.add(body);
  const arms = [];
  for (const sx of [-0.48, 0.48]) {
    const p = new THREE.Group(); p.position.set(sx, 1.38, 0);
    const a = box(0.22, 0.5, 0.24, shirt); a.position.y = -0.25; p.add(a);
    const h = box(0.2, 0.16, 0.2, SKIN); h.position.y = -0.58; p.add(h);
    rig.add(p); arms.push(p);
  }
  const head = caster(box(0.64, 0.6, 0.58, SKIN)); head.position.y = 1.76; rig.add(head);
  const hm = mat(hairHex);
  const hair = box(0.68, 0.2, 0.62, hm); hair.position.y = 2.1; rig.add(hair);
  const back = box(0.68, 0.42, 0.14, hm); back.position.set(0, 1.88, 0.26); rig.add(back);
  for (const sx of [-0.14, 0.14]) { const e = box(0.08, 0.11, 0.02, EYE); e.position.set(sx, 1.8, -0.295); rig.add(e); }
  const bubble = new THREE.Mesh(sphereGeo, bubbleMat); bubble.scale.setScalar(1.25); bubble.position.y = 1.05; bubble.visible = false; root.add(bubble);
  const ice = new THREE.Mesh(BOX, iceMat); ice.scale.set(1.3, 2.5, 1.3); ice.position.y = 1.2; ice.visible = false; root.add(ice);
  let label = null;
  if (name) { label = nameSprite(name, mine); root.add(label); }
  scene.add(root);
  return { root, spin, rig, legL: legs[0], legR: legs[1], armL: arms[0], armR: arms[1], bubble, ice, label };
};
// keep a name tag at least minPx tall on screen, however far away the character is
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
      arrow.position.y = 3.5 + Math.sin(time * 4) * 0.15; arrow.rotation.y = time * 2;
    },
  };
};
MG.removeKid = (k) => { if (k) scene.remove(k.root); };
// physics state for one character
MG.newEntity = (kid, x, z) => ({ kid, x, z, vx: 0, vz: 0, wasRunning: false, state: 'play', phase: Math.random() * 6, sit: 0,
  pose: 'none', poseT: 9, tumble: null, landedAt: null, shield: false, frozen: false, speedT: 0, slowT: 0, reverseT: 0, cheerT: Math.random() * 3 });

function makeDoll() {
  const g = new THREE.Group();
  const skirt = caster(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.05, 1.5, 8), flat(0xe9743a))); skirt.position.y = 0.75; g.add(skirt);
  const top = caster(box(1.1, 0.8, 0.72, mat(0xf5c542))); top.position.y = 1.88; g.add(top);
  const bow = box(0.36, 0.2, 0.06, mat(0xd9417e)); bow.position.set(0.2, 1.85, -0.38); g.add(bow);
  for (const sx of [-0.7, 0.7]) {
    const a = box(0.3, 0.86, 0.32, mat(0xf5c542)); a.position.set(sx, 1.78, 0); g.add(a);
    const stripe = box(0.31, 0.12, 0.33, mat(0x4f8fe8)); stripe.position.set(sx, 1.5, 0); g.add(stripe);
  }
  const head = caster(box(0.96, 0.9, 0.86, SKIN)); head.position.y = 2.75; g.add(head);
  const hm = mat(0x6b4030);   // brown, so it shows against the night sky too
  const hair = box(1.02, 0.34, 0.92, hm); hair.position.y = 3.25; g.add(hair);
  const back = box(1.02, 0.72, 0.2, hm); back.position.set(0, 2.95, 0.38); g.add(back);
  for (const sx of [-0.52, 0.52]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), hm); b.position.set(sx, 3.3, 0.1); g.add(b); }
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x222222 });
  for (const sx of [-0.2, 0.2]) { const e = box(0.16, 0.2, 0.04, eyeMat); e.position.set(sx, 2.82, -0.44); g.add(e); }
  const mouth = box(0.24, 0.06, 0.03, mat(0xd9417e)); mouth.position.set(0, 2.55, -0.44); g.add(mouth);
  for (const sx of [-0.33, 0.33]) { const c = box(0.16, 0.08, 0.03, mat(0xf2a0b8)); c.position.set(sx, 2.62, -0.44); g.add(c); }
  const base = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 0.3, 14), flat(0xb89a63)); base.position.y = -0.15; g.add(base);
  g.scale.setScalar(3); g.position.set(0, 0.4, C.DOLL_Z);
  scene.add(g);
  return { g, eyeMat };
}
const dollObj = makeDoll();
// yaw: 0 = back to the players, PI = looking at them
MG.dollView = { yaw: 0, watching: false };
MG.setDoll = (yaw, watching) => { dollObj.g.rotation.y = yaw; dollObj.eyeMat.color.setHex(watching ? 0xff2a2a : 0x222222); };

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
MG.speedMul = (e) => (e.speedT > 0 ? 1.6 : 1) * (e.slowT > 0 ? 0.5 : 1);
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
MG.animateKid = function (e, dt, time) {
  const k = e.kid; k.root.position.set(e.x, 0, e.z);
  const sp = Math.hypot(e.vx, e.vz);
  const sm = 1 - Math.exp(-16 * dt);
  const alive = e.state !== 'out';
  k.bubble.visible = alive && e.shield;
  if (k.bubble.visible) k.bubble.scale.setScalar(1.25 + Math.sin(time * 5) * 0.04);
  k.ice.visible = alive && e.frozen;
  if (e.state === 'out') {
    e.sit = Math.min(1, e.sit + dt * 3); const s = ease(e.sit);
    k.spin.rotation.z = 0; approach(k.spin.rotation, 'x', 0, sm);
    k.legL.rotation.set(s * Math.PI / 2, 0, 0); k.legR.rotation.set(s * Math.PI / 2, 0, 0);
    k.armL.rotation.set(s * 0.5, 0, -s * 0.5); k.armR.rotation.set(s * 0.5, 0, s * 0.5);
    k.spin.position.y = 1 - 0.52 * s;
    return;
  }
  e.sit = 0;
  if (e.tumble) {
    const t = clamp(e.tumble.t / MG.MAP.tumbleDur, 0, 1);
    k.root.rotation.y = 0;
    k.spin.rotation.set(0, 0, -e.tumble.dir * Math.PI * 2 * ease(t));
    k.spin.position.y = 1 + Math.sin(Math.PI * t) * MG.MAP.jump;
    k.armL.rotation.set(0, 0, -2.8); k.armR.rotation.set(0, 0, 2.8);
    k.legL.rotation.set(0, 0, -0.35); k.legR.rotation.set(0, 0, 0.35);
    return;
  }
  if (e.faceY != null) k.root.rotation.y = lerpAngle(k.root.rotation.y, e.faceY, 1 - Math.exp(-12 * dt));
  else if (sp > 0.2) k.root.rotation.y = lerpAngle(k.root.rotation.y, Math.atan2(-e.vx, -e.vz), 1 - Math.exp(-12 * dt));
  if (e.state === 'pass' && sp < 0.2) {
    k.root.rotation.y = lerpAngle(k.root.rotation.y, Math.PI, 1 - Math.exp(-5 * dt));
    k.spin.rotation.set(0, 0, 0);
    k.spin.position.y = 1 + Math.abs(Math.sin((time + e.cheerT) * 6)) * 0.3;
    k.armL.rotation.set(0, 0, -2.6); k.armR.rotation.set(0, 0, 2.6);
    k.legL.rotation.set(0, 0, 0); k.legR.rotation.set(0, 0, 0);
    return;
  }
  const P = MG.POSES[e.pose];
  if (P) {
    approach(k.armL.rotation, 'x', P.la[0], sm); approach(k.armL.rotation, 'z', P.la[1], sm);
    approach(k.armR.rotation, 'x', P.ra[0], sm); approach(k.armR.rotation, 'z', P.ra[1], sm);
    approach(k.legL.rotation, 'x', P.ll[0], sm); approach(k.legL.rotation, 'z', P.ll[1], sm);
    approach(k.legR.rotation, 'x', P.rl[0], sm); approach(k.legR.rotation, 'z', P.rl[1], sm);
    approach(k.spin.rotation, 'x', P.lean, sm); approach(k.spin.position, 'y', 1, sm);
    k.spin.rotation.z = 0;
    return;
  }
  for (const limb of [k.armL, k.armR, k.legL, k.legR]) approach(limb.rotation, 'z', 0, sm);
  approach(k.spin.rotation, 'x', 0, sm); k.spin.rotation.z = 0;
  if (sp >= C.MOVE_LIMIT) {
    e.phase += sp * dt * 2.4;
    const amp = Math.min(1, sp / 4) * (sp > C.WALK + 0.5 ? 1 : 0.75);
    const s = Math.sin(e.phase) * amp;
    k.legL.rotation.x = s; k.legR.rotation.x = -s; k.armL.rotation.x = -s; k.armR.rotation.x = s;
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
MG.signal = function (s) {
  const el = $('alert'), song = $('song');
  if (s) { el.textContent = s === 'go' ? '가요!' : '멈춰요!'; el.classList.toggle('go', s === 'go'); }
  el.classList.toggle('on', !!s); song.classList.toggle('go', s === 'go');
};
// little block figure for lists and the podium
const hex = (n) => '#' + n.toString(16).padStart(6, '0');
MG.avatar = (color) => '<i class="ava" aria-hidden="true" style="--shirt:' + hex(MG.SHIRTS[(color || 0) % MG.SHIRTS.length]) + ';--hair:' + hex(MG.HAIRS[(color || 0) % MG.HAIRS.length]) + '"><u></u></i>';
// top three who reached the finish: 2nd, 1st, 3rd from left to right
MG.podium = function (el, ranked, esc) {
  const top = ranked.filter((p) => p.state === 'pass').slice(0, 3);
  el.innerHTML = !top.length ? '<p class="no-podium">이번 판은 통과한 친구가 없어요. 다시 도전해요!</p>'
    : [1, 0, 2].filter((i) => top[i]).map((i) => '<div class="step s' + (i + 1) + '">' + MG.avatar(top[i].color) + '<b>' + esc(top[i].name) + '</b><span><em>' + (i + 1) + '등</em>' + (top[i].score || 0) + '점</span></div>').join('');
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
  function frame(now) {
    requestAnimationFrame(frame);
    const raw = (now - last) / 1000; last = now;
    const dt = Math.min(0.05, raw); MG.time += dt;
    tickFps(raw, now);
    update(dt, MG.time);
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
    renderer.render(scene, camera);
  }
  MG.applyQuality();
  requestAnimationFrame(frame);
};
})();
