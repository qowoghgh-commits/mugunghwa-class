// Backgrounds, obstacles and items in the same round, painted style as the characters.
// Everything that stands still in a map is merged into one or two meshes.
(function () {
'use strict';
const MG = window.MG;
if (!MG.ok) return;
const K = MG.kit, { piece, merge, ball, lathe, paint, shade } = K, { mulberry32 } = MG.util;
const SPH = new THREE.SphereGeometry(1, 11, 8), CYL = new THREE.CylinderGeometry(1, 1, 1, 12), CONE = new THREE.ConeGeometry(1, 1, 14), BOX = K.BOX;
const PI = Math.PI, FLAG = new THREE.ConeGeometry(1, 1, 4), TINY = new THREE.SphereGeometry(1, 7, 5);
let L = [], R = mulberry32(7);
const rr = (a, b) => a + R() * (b - a), one = (a) => a[(R() * a.length) | 0];
const add = (geo, c, pos, s, rot) => L.push(piece(geo, c, pos, s, rot));
const sph = (c, pos, s, rot) => add(SPH, c, pos, s, rot);
const box = (c, pos, s, rot) => add(BOX, c, pos, s, rot);
const cyl = (c, pos, r, h, rot) => add(CYL, c, pos, [r, h, r], rot);
const cone = (c, pos, r, h, rot) => add(CONE, c, pos, [r, h, r], rot);
function flush(cast) { if (L.length) { const m = new THREE.Mesh(merge(L), paint); m.castShadow = !!cast; m.receiveShadow = false; K.W(m); } L = []; }

// ---------- Sky: colour fades from the horizon up ----------
function sky(top, low) {
  const g = new THREE.SphereGeometry(185, 24, 16), p = g.attributes.position, a = new THREE.Color(low), b = new THREE.Color(top), c = new THREE.Color(), col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { c.copy(a).lerp(b, Math.pow(Math.max(0, p.getY(i) / 185), 0.6)); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  K.W(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }))).renderOrder = -1;
}
function clouds(n, c) {
  for (let i = 0; i < n; i++) {
    const s = rr(0.8, 1.5), q = [[0, 0, 0, 3], [-3, -0.6, 0.3, 2.1], [3, -0.5, 0.2, 2.3], [1.2, 0.9, -0.3, 2], [-5, -1, 0, 1.3], [5.1, -1, 0, 1.4]].map(([x, y, z, r]) => piece(SPH, c, [x, y, z], [r * 1.15, r * 0.8, r]));
    const m = new THREE.Mesh(merge(q), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x555a60 }));
    m.scale.setScalar(s); m.position.set(-85 + i * (170 / n) + rr(-6, 6), rr(34, 50), rr(-120, -70)); K.W(m); K.addCloud(m);
  }
}
// ---------- Shared plants ----------
function roundTree(x, z, s, a, b) {
  cyl(0x9a6b4a, [x, 0.95 * s, z], 0.26 * s, 1.9 * s);
  [[0, 2.9, 0, 1.45], [-0.85, 2.4, 0.2, 0.95], [0.9, 2.45, -0.1, 1], [0.1, 2.3, 0.75, 0.95], [0.15, 3.9, 0, 0.95]].forEach(([dx, dy, dz, r], i) => sph(i === 4 || i === 3 ? b : a, [x + dx * s, dy * s, z + dz * s], r * s));
}
function pine(x, z, s, snow) {
  cyl(0x8a5f45, [x, 0.5 * s, z], 0.24 * s, 1 * s);
  [[1.5, 1.5, 1.7], [2.6, 1.2, 1.5], [3.6, 0.85, 1.3]].forEach(([y, r, h], i) => { cone(snow ? 0x4f9080 : 0x3f9a63, [x, y * s, z], r * s, h * s); if (snow) cone(0xffffff, [x, (y + h * 0.24) * s, z], r * 0.62 * s, h * 0.56 * s); });
}
function mugung(x, y, z, s, c) {   // a flower that faces the players
  for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2 + 0.3; ball0(c, [x + Math.cos(a) * 0.17 * s, y + Math.sin(a) * 0.17 * s, z], [0.14 * s, 0.14 * s, 0.05 * s]); }
  ball0(0xc22f68, [x, y, z + 0.03 * s], [0.09 * s, 0.09 * s, 0.05 * s]); ball0(0xffe27a, [x, y, z + 0.09 * s], [0.035 * s, 0.035 * s, 0.09 * s]);
}
const ball0 = (c, p, s, r) => add(TINY, c, p, s, r);
function hedge(leaf, snow) {
  for (let i = -7; i <= 7; i++) {
    const x = i * 2.15, z = -47.2 + (i % 2) * 0.5;
    sph(leaf, [x, 1.0, z], [1.35, 1.25, 1.1]);
    if (snow) sph(0xffffff, [x, 1.75, z], [1.15, 0.55, 0.95]);
    for (let k = 0; k < 3; k++) mugung(x - 0.65 + k * 0.65, 0.75 + ((k + i + 9) % 2) * 0.55, z + 1.12, 1.35, one([0xffc4dc, 0xffffff, 0xf59ac0]));
  }
}
function bunting(cols, y) {
  for (const sx of [-16.6, 16.6]) {
    for (let z = -45; z <= 75; z += 15) cyl(0xffffff, [sx, y / 2, z], 0.09, y);
    for (let i = 0; i < 80; i++) { const z = -44.2 + i * 1.5, u = ((z + 45) % 15) / 15, h = y - 0.1 - Math.sin(u * PI) * 0.9; add(FLAG, cols[i % cols.length], [sx, h - 0.3, z], [0.36, 0.65, 0.12], [PI, 0, 0]); }
  }
}
function tufts(n, cols, minX, maxX) { for (let i = 0; i < n; i++) { const x = (i % 2 ? 1 : -1) * rr(minX, maxX), z = rr(-55, 92), c = one(cols), s = rr(0.8, 1.4); for (let k = 0; k < 3; k++) L.push(ball(c, [x + (k - 1) * 0.28, 0.2 * s, z + (k % 2) * 0.2], 0.17 * s)); L.push(ball(0x5fa84f, [x, 0.08, z], [0.5 * s, 0.12, 0.4 * s])); } }
const hill = (c, x, z, w, h, d) => sph(c, [x, -h * 0.15, z], [w, h, d || w]);

// ---------- 학교 운동장 ----------
function school() {
  sky(0x5db4f0, 0xd9f1ff); clouds(8, 0xffffff);
  hill(0x9fd68a, -70, -120, 55, 26, 30); hill(0x8bcb7c, 60, -125, 65, 30, 30); hill(0xb2e09a, 0, -140, 80, 22, 30); flush();
  const wall = 0xffedcf, trim = 0xff9b7a;
  box(wall, [0, 7, -88], [62, 14, 11]); box(trim, [0, 14.5, -88], [64, 1.3, 12.6]); box(trim, [0, 0.7, -82.2], [62.2, 1.4, 0.6]);
  box(wall, [0, 10, -85.5], [14, 20, 11]); cone(0xe8735a, [0, 23.2, -85.5], 10.6, 6.6, [0, PI / 4, 0]);
  L.push(piece(new THREE.CylinderGeometry(2.6, 2.6, 0.5, 28), 0xffffff, [0, 16.4, -79.8], 1, [PI / 2, 0, 0]), piece(new THREE.TorusGeometry(2.6, 0.28, 8, 28), trim, [0, 16.4, -79.6]));
  box(0x3b4a63, [0, 17.1, -79.4], [0.28, 1.7, 0.2]); box(0x3b4a63, [0.6, 16.4, -79.4], [1.4, 0.28, 0.2]);
  for (let f = 0; f < 3; f++) for (let i = 0; i < 12; i++) { const x = i < 6 ? -28.5 + i * 3.9 : 9 + (i - 6) * 3.9; box(0xffffff, [x, 3.6 + f * 4, -82.4], [2.7, 2.6, 0.3]); box(0x8fd0f2, [x, 3.6 + f * 4, -82.2], [2.2, 2.1, 0.3]); box(0xffffff, [x, 3.6 + f * 4, -82.0], [0.16, 2.1, 0.2]); }
  box(0xb5764f, [0, 2.6, -79.9], [4.6, 5.2, 0.4]); sph(0xffd97a, [0, 5.2, -79.8], [2.3, 1.2, 0.3]); box(0xffffff, [0, 2.6, -79.6], [0.18, 5, 0.2]);
  for (const s of [-1, 1]) box(0xffffff, [s * 3.4, 3.6, -79], [0.8, 7.2, 0.8]); box(trim, [0, 7.4, -79.2], [8.4, 0.8, 2]);
  for (const [x, z, s] of [[-13, -52, 1.9], [13, -52, 1.9], [-21, -60, 1.6], [21, -60, 1.7], [-31, -66, 2], [31, -66, 2], [-24, -36, 1.5], [24, -38, 1.6], [-33, -22, 1.8], [34, -26, 1.7], [-25, -8, 1.4], [38, -6, 1.9], [-36, 8, 1.8], [26, 34, 1.5], [-24, 40, 1.6], [36, 24, 1.8], [-34, 26, 1.7], [30, 50, 1.8], [-32, 56, 1.9], [25, 66, 1.5], [-24, 72, 1.7], [36, 78, 1.9], [-35, 86, 1.8], [27, 90, 1.7]]) roundTree(x, z, s, one([0x5cb85c, 0x6cc56a, 0x4fae62]), 0x93db7f);
  hedge(0x55ad5e);
  // slide
  for (const s of [-1, 1]) { cyl(0xffd23f, [23 + s, 2, -18], 0.12, 4); cyl(0xffd23f, [23 + s, 2, -15.8], 0.12, 4); }
  box(0x4fa8e8, [23, 3.6, -16.9], [2.3, 0.2, 2.4]); cone(0xff7f6e, [23, 6, -16.9], 2, 1.7, [0, PI / 4, 0]); for (const s of [-1, 1]) { cyl(0xffd23f, [23 + s, 4.6, -18], 0.1, 1.9); cyl(0xffd23f, [23 + s, 4.6, -15.8], 0.1, 1.9); }
  box(0xff7f6e, [23, 1.95, -12.9], [1.5, 0.16, 6.2], [0.6, 0, 0]); for (const s of [-1, 1]) box(0xffb3a6, [23 + s * 0.78, 2.12, -12.9], [0.14, 0.5, 6.2], [0.6, 0, 0]);
  // swings
  for (const z of [4, 12]) for (const s of [-1, 1]) cyl(0x6fc3df, [-23 + s * 0.9, 2, z], 0.12, 4.2, [0, 0, s * 0.42]);
  L.push(piece(CYL, 0x6fc3df, [-23, 3.9, 8], [0.13, 8.4, 0.13], [PI / 2, 0, 0])); for (const z of [6.2, 9.8]) { for (const s of [-1, 1]) cyl(0xbcc6d2, [-23, 2.4, z + s * 0.45], 0.035, 2.9); box(0xff9f45, [-23, 0.95, z], [0.6, 0.12, 1.2]); }
  // half-buried tyres and a ball
  ['0xff7f6e', '0xffd23f', '0x6cc56a', '0x4fa8e8', '0xb58be0'].forEach((c, i) => L.push(piece(new THREE.TorusGeometry(0.9, 0.3, 8, 16), +c, [21 + i * 1.6, 0.35, 12], 1, [0, PI / 2 - 0.2, 0])));
  bunting([0xff7f8f, 0xffd23f, 0x6fc3df, 0x8ed081, 0xc79bea], 3.2); tufts(64, [0xff9fc0, 0xffe27a, 0xffffff, 0xc9a6f2], 18.5, 42); flush(true);
}
// ---------- 눈 마을 ----------
const prism = (pts, d) => { const q = new THREE.Shape(); pts.forEach(([x, y], k) => k ? q.lineTo(x, y) : q.moveTo(x, y)); return new THREE.ExtrudeGeometry(q, { depth: d, bevelEnabled: false }); };
const ROOF = prism([[-2.75, -0.1], [2.75, -0.1], [0, 2]], 4.6), ROOF_SNOW = prism([[-2.95, -0.12], [0, 2.02], [2.95, -0.12], [3, 0.2], [0, 2.5], [-3, 0.2]], 4.9);
function cottage(x, z, s, wall, turn) {
  const at = (px, py, pz) => [x + (px * Math.cos(turn) + pz * Math.sin(turn)) * s, py * s, z + (-px * Math.sin(turn) + pz * Math.cos(turn)) * s];
  const b = (c, p, sz) => box(c, at(...p), sz.map((v) => v * s), [0, turn, 0]);
  b(wall, [0, 1.5, 0], [4.4, 3, 3.8]); b(0x8a5f45, [0, 0.95, 1.95], [1, 1.9, 0.12]); sph(0xffd23f, at(0.3, 0.95, 2.05), 0.08 * s);
  for (const k of [-1.4, 1.4]) { b(0xffffff, [k, 1.75, 1.93], [1.05, 1.05, 0.1]); b(0xffd977, [k, 1.75, 1.98], [0.8, 0.8, 0.1]); b(0xffffff, [k, 1.75, 2.03], [0.09, 0.8, 0.08]); }
  add(ROOF, 0xb7604f, at(0, 3, -2.3), s, [0, turn, 0]); add(ROOF_SNOW, 0xffffff, at(0, 3, -2.45), s, [0, turn, 0]); b(0xa56a58, [1.3, 4.7, -0.4], [0.7, 1.6, 0.7]); sph(0xffffff, at(1.3, 5.55, -0.4), [0.5 * s, 0.25 * s, 0.5 * s]);
}
function winter() {
  sky(0x86b6e6, 0xf3f7ff); clouds(5, 0xffffff);
  for (const [x, h, r] of [[-95, 48, 38], [-52, 62, 44], [0, 46, 40], [48, 66, 46], [98, 50, 40]]) { cone(0xa9c3e0, [x, h / 2 - 4, -140], r, h); cone(0xffffff, [x, h * 0.79 - 4, -140], r * 0.43, h * 0.43); }
  flush();
  for (const [x, z, w, h] of [[-34, -70, 22, 7], [36, -74, 26, 8], [0, -96, 40, 10], [-44, -10, 16, 5], [46, 6, 18, 6], [-42, 44, 18, 5], [40, 50, 16, 5]]) hill(0xffffff, x, z, w, h);
  [[-26, -40, 0xffc9a3], [27, -34, 0xbfe0c9], [-29, -12, 0xf7b7b7], [28, -4, 0xffe0a8], [-27, 18, 0xb9d4f2], [29, 28, 0xffc9a3], [-28, 54, 0xffe0a8], [29, 62, 0xb9d4f2]].forEach(([x, z, c]) => cottage(x, z, 1.35, c, x < 0 ? PI / 2 - 0.25 : -PI / 2 + 0.25)); cottage(-12, -66, 2.1, 0xffd9b8, 0.15); cottage(13, -68, 2, 0xc8dcf5, -0.15);
  for (const [x, z, s] of [[-20, -52, 1.5], [20, -54, 1.6], [-34, -50, 2], [35, -52, 2], [-21, -26, 1.2], [21, -20, 1.2], [-37, -26, 1.8], [38, -18, 1.9], [-21, 4, 1.1], [22, 12, 1.3], [-37, 6, 1.7], [38, 18, 1.7], [-22, 34, 1.3], [22, 42, 1.4], [-34, 32, 1.9], [36, 40, 1.8], [21, 52, 1.2], [-21, 66, 1.3], [-37, 70, 1.9], [22, 76, 1.4], [38, 80, 1.9], [-23, 86, 1.6]]) pine(x, z, s, true);
  // igloo, pond and a sledge
  sph(0xeaf4ff, [22.5, 0.2, -44], [3.4, 3, 3.4]); sph(0xd3e6fa, [20.2, 0.5, -42.4], [1.3, 1.4, 1.3]); sph(0x4a6078, [19.5, 0.55, -41.7], [0.75, 0.9, 0.5], [0, -0.8, 0]);
  add(new THREE.CylinderGeometry(1, 1, 1, 26), 0xbfe3f7, [-23, 0.05, 27], [5, 0.12, 4]); L.push(piece(new THREE.TorusGeometry(1, 0.09, 6, 26), 0xffffff, [-23, 0.1, 27], [5, 4, 2], [PI / 2, 0, 0]));
  box(0xe8735a, [20.5, 0.7, 20], [1.1, 0.16, 2.8]); for (const s of [-1, 1]) L.push(piece(CYL, 0xf5c56b, [20.5 + s * 0.45, 0.22, 20], [0.07, 3.2, 0.07], [PI / 2, 0, 0]), piece(CYL, 0xf5c56b, [20.5 + s * 0.45, 0.45, 20], [0.05, 0.5, 0.05]));
  hedge(0x6aa98b, true); flush(true);
  // string lights
  const cols = [0xff7f8f, 0xffd23f, 0x7fe0a0, 0x7fc8ff];
  for (const sx of [-16.6, 16.6]) { for (let z = -45; z <= 75; z += 15) cyl(0x8a5f45, [sx, 1.6, z], 0.1, 3.2); for (let i = 0; i < 80; i++) { const z = -44.2 + i * 1.5, u = ((z + 45) % 15) / 15; L.push(ball(cols[i % 4], [sx, 3 - Math.sin(u * PI) * 0.9, z], 0.2)); } }
  const m = new THREE.Mesh(merge(L), new THREE.MeshBasicMaterial({ vertexColors: true })); L = []; K.W(m); K.snow();
}
// ---------- 바닷가 ----------
function palmTree(x, z, s, lean) {
  for (let i = 0; i < 7; i++) sph(i % 2 ? 0xc08d5f : 0xad7b50, [x + lean * i * i * 0.05 * s, (0.4 + i * 0.75) * s, z], [0.3 * s, 0.5 * s, 0.3 * s]);
  const tx = x + lean * 2.1 * s, ty = 5.5 * s;
  for (let k = 0; k < 7; k++) { const a = k / 7 * PI * 2, c = k % 2 ? 0x4db56a : 0x6fcf7c; for (const [d, dy, r] of [[0.7, 0.1, 0.75], [1.6, -0.15, 0.7], [2.4, -0.75, 0.5]]) add(TINY, c, [tx + Math.cos(a) * d * s, ty + dy * s, z + Math.sin(a) * d * s], [r * s, 0.12 * s, 0.32 * s], [0, -a, -0.3 * d / 1.2]); }
  for (const [dx, dz] of [[0.25, 0.2], [-0.25, 0.15], [0, -0.28]]) L.push(ball(0x8a5a3c, [tx + dx * s, ty - 0.3 * s, z + dz * s], 0.22 * s));
}
function parasol(x, z, a, b) {
  cyl(0xffffff, [x, 1.5, z], 0.08, 3); for (let i = 0; i < 8; i++) L.push(piece(new THREE.SphereGeometry(1, 3, 6, i * PI / 4, PI / 4, 0, PI / 2), i % 2 ? a : b, [x, 2.5, z], [2, 0.95, 2])); L.push(ball(0xffffff, [x, 3.5, z], 0.12));
  box(b, [x + 2.6, 0.06, z], [1.3, 0.08, 2.8]); box(a, [x + 2.6, 0.1, z - 1], [1.3, 0.08, 0.35]); box(a, [x + 2.6, 0.1, z + 0.9], [1.3, 0.08, 0.35]);
}
function beach() {
  sky(0x46b3ee, 0xd6f5ff); clouds(7, 0xffffff);
  K.W(new THREE.Mesh(new THREE.CircleGeometry(9, 32), new THREE.MeshBasicMaterial({ color: 0xfff3b8, fog: false }))).position.set(60, 78, -160);
  const flatRing = (c, x, w, y) => box(c, [x, y, 0], [w, 0.04, 320]);
  flatRing(0x2f9fd6, -110, 160, 0.03); flatRing(0x52bbe4, -38, 24, 0.06); flatRing(0x86d8ee, -25.5, 9, 0.08); flatRing(0xffffff, -20.8, 0.9, 0.1); flatRing(0xffffff, -27, 0.35, 0.12); flatRing(0xffffff, -34, 0.3, 0.12); flatRing(0xe9cf98, -19.6, 1.8, 0.05);
  hill(0x7fce8c, -95, -120, 24, 16, 14); hill(0xf5dfae, -95, -119, 32, 4, 20); hill(0x9adf94, 70, -130, 60, 16, 26); flush();
  // sailing boat
  sph(0xff7f6e, [-46, 0.8, -46], [3.6, 1.3, 1.4]); box(0xffffff, [-46, 1.6, -46], [5.6, 0.3, 1.9]); cyl(0xc08d5f, [-46, 5, -46], 0.12, 7); L.push(piece(new THREE.ConeGeometry(1, 1, 3), 0xffffff, [-44.4, 5, -46], [2.5, 6, 0.2]), piece(new THREE.ConeGeometry(1, 1, 3), 0xffd23f, [-47.5, 4.2, -46], [1.6, 4.4, 0.2]));
  // lighthouse on a small rock
  hill(0xb9ada0, -40, -78, 8, 4); for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(1.75 - i * 0.16, 1.92 - i * 0.16, 2.5, 18), i % 2 ? 0xff6f61 : 0xffffff, [-40, 3.4 + i * 2.5, -78]); cyl(0x4a6078, [-40, 17.4, -78], 1.5, 0.4); cyl(0xfff0a6, [-40, 18.5, -78], 0.9, 1.9); sph(0xff6f61, [-40, 19.5, -78], [1.3, 0.9, 1.3]);
  // huts
  [[24, -56, 0xffb3a6], [33, -60, 0x9adfd2], [42, -56, 0xffe08a]].forEach(([x, z, c]) => { box(c, [x, 2.2, z], [5, 4.4, 5]); for (let i = -2; i <= 2; i += 2) box(0xffffff, [x + i * 0.95, 2.2, z + 2.52], [0.85, 4.4, 0.06]); cone(shade(c, 0.82), [x, 5.7, z], 4.4, 2.8, [0, PI / 4, 0]); box(0x8a6a52, [x, 1.4, z + 2.6], [1.5, 2.8, 0.12]); });
  for (const [x, z, s, l] of [[-14, -53, 1.6, -1], [15, -54, 1.5, 1], [21, -40, 1.3, 1], [30, -36, 1.6, -1], [22, -20, 1.2, 0.6], [37, -22, 1.7, 1], [21, 2, 1.25, 1], [34, 6, 1.6, -1], [23, 24, 1.3, 0.7], [36, 30, 1.7, 1], [22, 44, 1.4, -0.6], [34, 52, 1.6, 1], [22, 62, 1.3, 0.8], [36, 72, 1.7, -1], [23, 82, 1.5, 0.7], [-18.6, 36, 1.1, 0.6]]) palmTree(x, z, s, l);
  parasol(23, -30, 0xff7f8f, 0xffffff); parasol(29, -12, 0xffd23f, 0xffffff); parasol(24, 12, 0x6fc3df, 0xffffff); parasol(29, 20, 0x8ed081, 0xffffff); parasol(25, 34, 0xc79bea, 0xffffff); parasol(27, 56, 0xff7f8f, 0xffffff); parasol(26, 72, 0x6fc3df, 0xffffff);
  [[20, -8, 0xff9f45], [20.9, -8.4, 0x4fc3c9], [21.8, -8.1, 0xff7f8f]].forEach(([x, z, c]) => { sph(c, [x, 1.7, z], [0.42, 1.9, 0.12], [0.12, 0, 0]); sph(0xffffff, [x, 1.7, z + 0.08], [0.08, 1.75, 0.1], [0.12, 0, 0]); });
  for (let i = 0; i < 16; i++) { const x = rr(18, 34), z = rr(-50, 50), c = one([0xff9f7a, 0xffc4dc, 0xfff6e6]); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; L.push(ball(c, [x + Math.cos(a) * 0.24, 0.07, z + Math.sin(a) * 0.24], [0.22, 0.07, 0.1], [0, -a, 0])); } }
  hedge(0x57b878); bunting([0xff7f8f, 0xffffff, 0x4fc3c9, 0xffd23f], 3.2); flush(true);
}
// ---------- 우주 정거장 ----------
function space() {
  sky(0x120f3d, 0x5b3f97); K.stars();
  const far = (c, p, r, bands) => { const q = [piece(new THREE.SphereGeometry(1, 28, 20), c, p, r)]; (bands || []).forEach(([y, w, bc]) => q.push(piece(new THREE.TorusGeometry(1, 0.06, 8, 40), bc, [p[0], p[1] + y * r, p[2]], [Math.sqrt(1 - y * y) * r * 0.965, Math.sqrt(1 - y * y) * r * 0.965, w * r], [PI / 2, 0, 0]))); K.W(new THREE.Mesh(merge(q), new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: 0x2a2040 }))); };
  far(0xffa26b, [-62, 58, -150], 20, [[0.45, 2, 0xffc48f], [0.05, 2.6, 0xff8a5c], [-0.4, 2, 0xffc48f]]); far(0x7fd6e8, [70, 74, -150], 9, [[0.2, 1.8, 0xb7f0f5]]); far(0xe7e2f5, [26, 92, -160], 5.5);
  const ring = K.W(new THREE.Mesh(new THREE.RingGeometry(25, 34, 60), new THREE.MeshBasicMaterial({ color: 0xffe0b0, side: THREE.DoubleSide, transparent: true, opacity: 0.75, fog: false }))); ring.position.set(-62, 58, -150); ring.rotation.set(1.25, 0.25, 0);
  for (const [x, z, w, h] of [[-45, -95, 26, 9], [40, -100, 34, 11], [0, -115, 40, 8]]) hill(0x7c69b0, x, z, w, h); flush();
  // glass-roofed bases
  [[-25, -36, 5], [27, -42, 6], [-31, -4, 6], [30, -6, 5], [-26, 28, 5], [31, 30, 6], [-29, 58, 6], [28, 66, 5]].forEach(([x, z, r], i) => {
    cyl(0xe4e6f5, [x, 0.8, z], r, 1.6); cyl(one([0xff8fb3, 0x7fe0d0, 0xffd27a]), [x, 1.5, z], r * 1.03, 0.35); sph(0xaedcff, [x, 1.6, z], [r * 0.93, r * 0.78, r * 0.93]); sph(0xe6f6ff, [x - r * 0.3, 1.6 + r * 0.48, z + r * 0.42], [r * 0.2, r * 0.12, r * 0.1], [0, 0, 0.6]);
    const s = x < 0 ? 1 : -1; box(0x5a5f8a, [x + s * r * 0.98, 0.9, z], [0.5, 1.7, 1.6]); cyl(0xe4e6f5, [x, r * 0.8 + 2.3, z], 0.08, 1.6); L.push(ball(i % 2 ? 0xff6f8f : 0xffe27a, [x, r * 0.8 + 3.2, z], 0.28));
  });
  // rocket
  const rx = 15, rz = -62; L.push(piece(lathe([[0.02, 0], [1.6, 0.1], [2.3, 2.5], [2.4, 6], [1.9, 9], [0.9, 11.5], [0.02, 12.8]], 20), 0xffffff, [rx, 2, rz])); L.push(piece(lathe([[1.55, 9.7], [0.9, 11.5], [0.02, 12.85]], 20), 0xff6f61, [rx, 2.03, rz], [1.05, 1, 1.05]));
  L.push(piece(new THREE.TorusGeometry(0.85, 0.2, 8, 20), 0xffd27a, [rx, 8.4, rz + 2.3]), ball(0x7fc8ff, [rx, 8.4, rz + 2.1], [0.8, 0.8, 0.35])); for (let i = 0; i < 3; i++) { const a = i / 3 * PI * 2 + PI / 2; sph(0xff6f61, [rx + Math.cos(a) * 2.5, 3, rz + Math.sin(a) * 2.5], [1.2, 2.2, 0.35], [0, -a, 0]); }
  // flying saucer
  sph(0xc9b6ff, [-14, 17, -66], [5, 1.1, 5]); sph(0x9ff0e4, [-14, 17.8, -66], [2.3, 1.9, 2.3]); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; L.push(ball(i % 2 ? 0xffe27a : 0xff8fb3, [-14 + Math.cos(a) * 4.2, 16.7, -66 + Math.sin(a) * 4.2], 0.42)); }
  // crystals and craters
  for (let i = 0; i < 28; i++) { const x = (i % 2 ? 1 : -1) * rr(19, 42), z = rr(-55, 90), c = one([0xff9fd0, 0x8fe8ff, 0xc9a6ff]); for (let k = 0; k < 3; k++) L.push(piece(new THREE.OctahedronGeometry(1), c, [x + (k - 1) * 0.7, 0.7 + (k % 2) * 0.5, z + (k % 2) * 0.4], [0.35, 1.1 + (k % 2) * 0.5, 0.35], [0, k, (k - 1) * -0.35])); }
  for (let i = 0; i < 16; i++) { const x = (i % 2 ? 1 : -1) * rr(19, 44), z = rr(-55, 90), r = rr(1, 2.4); L.push(piece(new THREE.TorusGeometry(1, 0.22, 6, 20), 0x8474bd, [x, 0.05, z], [r, r, r * 0.9], [PI / 2, 0, 0])); sph(0x51458c, [x, 0.0, z], [r * 0.85, 0.06, r * 0.85]); }
  hedge(0x5aa6a0); flush(true);
  for (const sx of [-15.4, 15.4]) box(0x6ff0ff, [sx, 0.06, 14], [0.3, 0.1, 132]); for (let z = 62; z > -26; z -= 8) for (const sx of [-10, -5, 0, 5, 10]) box(0xb59bff, [sx, 0.03, z], [2.4, 0.03, 0.14]);
  const m = new THREE.Mesh(merge(L), new THREE.MeshBasicMaterial({ vertexColors: true })); L = []; K.W(m);
}
const MAPS = { school, winter, beach, space };
MG.decorate = (id) => { L = []; R = mulberry32(7); MAPS[id](); };

// ---------- Obstacles ----------
const TOR = new THREE.TorusGeometry(1, 0.42, 10, 18);
const OB = {
  cone: [0.55, () => { box(0xff7f45, [0, 0.07, 0], [1.1, 0.14, 1.1]); add(lathe([[0.42, 0.1], [0.4, 0.2], [0.12, 1.15], [0.05, 1.25], [0.01, 1.27]]), 0xff8f45); add(lathe([[0.345, 0.42], [0.27, 0.7]]), 0xffffff, [0, 0, 0], [1.03, 1, 1.03]); }],
  tire: [0.9, () => [0xff7f6e, 0x4a5568, 0xffd23f].forEach((c, i) => add(TOR, c, [i === 1 ? 0.08 : 0, 0.25 + i * 0.47, 0], [0.6, 0.6, 0.6], [PI / 2, 0, 0]))],
  vault: [1, () => { [[0xffb870, 1.8], [0xff9f6b, 1.66], [0xffb870, 1.52]].forEach(([c, w], i) => box(c, [0, 0.22 + i * 0.4, 0], [w, 0.38, 1.1 - i * 0.05])); sph(0xffffff, [0, 1.34, 0], [0.85, 0.22, 0.55]); for (const s of [-1, 1]) sph(0x8a5f45, [s * 0.45, 0.62, 0.53], [0.2, 0.07, 0.04]); }],
  snowman: [0.85, () => { sph(0xffffff, [0, 0.72, 0], [0.82, 0.76, 0.82]); sph(0xffffff, [0, 1.75, 0], 0.56); L.push(piece(new THREE.TorusGeometry(0.42, 0.12, 8, 18), 0xff6f61, [0, 1.35, 0], 1, [PI / 2, 0, 0])); box(0xff6f61, [0.28, 1.05, 0.55], [0.2, 0.55, 0.1], [-0.25, 0, 0.1]); cone(0xff9f45, [0, 1.75, 0.7], 0.09, 0.45, [PI / 2, 0, 0]); for (const s of [-1, 1]) { L.push(ball(0x2b2430, [s * 0.19, 1.9, 0.51], 0.06), ball(0xffb3bd, [s * 0.32, 1.7, 0.45], [0.09, 0.06, 0.04])); L.push(piece(CYL, 0x8a5f45, [s * 0.95, 1.15, 0], [0.05, 0.9, 0.05], [0, 0, s * -0.95])); } cyl(0x4a6078, [0, 2.22, 0], 0.5, 0.08); cyl(0x4a6078, [0, 2.48, 0], 0.32, 0.5); cyl(0xffd23f, [0, 2.32, 0], 0.335, 0.12); }],
  ice: [0.95, () => { [[0, 0.7, 0, 0.55, 1.5], [-0.5, 0.45, 0.2, 0.42, 1], [0.5, 0.5, 0.1, 0.4, 1.15], [0.1, 0.35, 0.55, 0.36, 0.8]].forEach(([x, y, z, r, h], i) => L.push(piece(new THREE.CylinderGeometry(0.35, 1, 1, 6), i % 2 ? 0xbfe9ff : 0x97d6fb, [x, y, z], [r, h, r], [0, i, (x || 0.05) * -0.3]))); sph(0xffffff, [0, 0.02, 0.1], [1.05, 0.2, 0.95]); }],
  pineSmall: [0.65, () => pine(0, 0, 0.62, true)],
  castle: [1.1, () => { cyl(0xf3d79c, [0, 0.4, 0], 0.95, 0.8); cyl(0xe9c885, [0, 1.05, 0], 0.55, 0.9); for (let i = 0; i < 4; i++) { const a = i * PI / 2 + PI / 4, x = Math.cos(a) * 0.78, z = Math.sin(a) * 0.78; cyl(0xf7e0ae, [x, 0.65, z], 0.27, 1.3); cone(0xff8f7a, [x, 1.55, z], 0.36, 0.55); } cone(0xff8f7a, [0, 1.85, 0], 0.7, 0.75); cyl(0xffffff, [0, 2.45, 0], 0.03, 0.6); box(0xffd23f, [0.2, 2.6, 0], [0.4, 0.26, 0.04]); sph(0x8a6a52, [0, 0.35, 0.9], [0.24, 0.36, 0.12]); }],
  ball: [0.8, () => { [0xff7f8f, 0xffffff, 0xffd23f, 0xffffff, 0x6fc3df, 0xffffff].forEach((c, i) => L.push(piece(new THREE.SphereGeometry(1, 6, 14, i * PI / 3, PI / 3), c, [0, 0.76, 0], 0.76, [0.5, 0, 0.35]))); L.push(ball(0xffffff, [-0.26, 1.42, 0.36], 0.13)); }],
  umbrella: [0.4, () => { cyl(0xffffff, [0, 1.3, 0], 0.09, 2.6); for (let i = 0; i < 8; i++) L.push(piece(new THREE.SphereGeometry(1, 3, 6, i * PI / 4, PI / 4, 0, PI / 2), i % 2 ? 0xff7f8f : 0xffffff, [0, 2.15, 0], [1.6, 0.8, 1.6])); L.push(ball(0xffd23f, [0, 3, 0], 0.13)); sph(0xe9cf98, [0, 0.05, 0], [0.5, 0.25, 0.5]); }],
  crate: [0.95, () => { box(0xaeb6dd, [0, 0.7, 0], [1.3, 1.3, 1.3]); for (const x of [-0.6, 0.6]) for (const z of [-0.6, 0.6]) box(0x6f78ad, [x, 0.7, z], [0.2, 1.42, 0.2]); for (const y of [0.1, 1.3]) for (const s of [-0.6, 0.6]) { box(0x6f78ad, [0, y, s], [1.4, 0.18, 0.2]); box(0x6f78ad, [s, y, 0], [0.2, 0.18, 1.4]); } for (const s of [-1, 1]) { sph(0x7ff0e0, [0, 0.7, s * 0.66], [0.32, 0.32, 0.06]); sph(0x7ff0e0, [s * 0.66, 0.7, 0], [0.06, 0.32, 0.32]); } }],
  pillar: [0.7, () => { cyl(0x6f78ad, [0, 0.15, 0], 0.68, 0.3); cyl(0x6f78ad, [0, 2.65, 0], 0.55, 0.25); for (let i = 0; i < 5; i++) sph(i % 2 ? 0xff9fd0 : 0xc9a6ff, [0, 0.55 + i * 0.45, 0], [0.46, 0.3, 0.46]); L.push(ball(0xffe27a, [0, 2.95, 0], 0.22)); }],
  rock: [0.95, () => { [[0, 0.5, 0, 0.85, 0.7], [0.45, 0.35, 0.3, 0.5, 0.45], [-0.5, 0.3, 0.2, 0.45, 0.4]].forEach(([x, y, z, r, h]) => sph(0x9a88cf, [x, y, z], [r, h, r])); sph(0x6f5fa8, [-0.1, 0.85, 0.5], [0.2, 0.12, 0.12], [0.7, 0, 0]); sph(0x6f5fa8, [0.35, 1.0, 0.1], [0.16, 0.08, 0.16]); L.push(piece(new THREE.OctahedronGeometry(1), 0x8fe8ff, [0.35, 1.2, -0.25], [0.18, 0.5, 0.18], [0, 0, -0.3])); }],
};
const obGeo = {};
MG.makeObstacle = function (kind) {
  const [r, make] = OB[kind];
  if (!obGeo[kind]) { const keep = L; L = []; make(); obGeo[kind] = merge(L); L = keep; }
  return { g: K.caster(new THREE.Mesh(obGeo[kind], paint)), r };
};

// ---------- 복주머니 (lucky pouch) that holds a surprise ----------
function build(fn) { const keep = L; L = []; fn(); const g = merge(L); L = keep; return g; }
const pouchGeo = build(() => {
  add(lathe([[0.02, -0.5], [0.34, -0.48], [0.56, -0.28], [0.61, -0.14], [0.6, 0.0], [0.55, 0.12], [0.46, 0.23], [0.32, 0.33], [0.2, 0.39], [0.17, 0.44]], 28), 0xff5f7e);
  for (let i = 0; i < 7; i++) { const a = i / 7 * PI * 2; L.push(ball(0xff8fa6, [Math.cos(a) * 0.2, 0.58, Math.sin(a) * 0.2], [0.14, 0.17, 0.14], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5])); }
  L.push(piece(new THREE.TorusGeometry(0.2, 0.06, 8, 20), 0xffd23f, [0, 0.42, 0], 1, [PI / 2, 0, 0]));
  for (const s of [-1, 1]) L.push(ball(0xffd23f, [s * 0.3, 0.38, 0.12], [0.15, 0.09, 0.06], [0, 0, s * 0.4]), ball(0xffd23f, [s * 0.12, 0.18, 0.42], [0.035, 0.2, 0.035], [0.5, 0, s * 0.3]), ball(0x5fd0b5, [s * 0.17, 0.0, 0.53], 0.06));
});
const qTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); const draw = () => { g.clearRect(0, 0, 128, 128); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffd23f'; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.fillStyle = '#d9417e'; g.font = '86px Jua, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('?', 64, 70); t.needsUpdate = true; }; draw(); if (document.fonts) document.fonts.ready.then(draw); return t; })();
const qMat = new THREE.MeshBasicMaterial({ map: qTex, transparent: true }), qGeo = new THREE.CircleGeometry(0.33, 20);
MG.makePouch = function () {
  const g = new THREE.Group(); g.add(K.caster(new THREE.Mesh(pouchGeo, paint)));
  for (const s of [0, PI]) { const q = new THREE.Mesh(qGeo, qMat); q.position.set(0, -0.12, s ? -0.62 : 0.62); q.rotation.y = s; g.add(q); }
  g.scale.setScalar(1.15); return g;
};
// ---------- What was inside: a small model that floats over the head ----------
function extrude(pts, d) { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); }
const star = (r) => [...Array(10)].map((_, i) => { const a = PI / 2 + i * PI / 5, q = i % 2 ? r * 0.5 : r; return [Math.cos(a) * q, Math.sin(a) * q]; });
const bolt = [[0.12, 0.62], [-0.36, -0.06], [-0.06, -0.06], [-0.16, -0.62], [0.36, 0.12], [0.05, 0.12], [0.3, 0.62]];
const shieldPts = [[0, 0.6], [0.25, 0.5], [0.5, 0.48], [0.5, 0.05], [0.36, -0.3], [0, -0.62], [-0.36, -0.3], [-0.5, 0.05], [-0.5, 0.48], [-0.25, 0.5]];
const MODELS = {
  shield: () => { add(extrude(shieldPts, 0.12), 0xffffff, [0, 0, -0.08], 1.1); add(extrude(shieldPts, 0.14), 0x4fa8f0, [0, 0, -0.03], 0.88); add(extrude(star(0.26), 0.08), 0xffd23f, [0, 0.02, 0.14]); },
  speed: () => { sph(0xff6f61, [0, -0.18, 0], [0.62, 0.2, 0.26]); sph(0xff6f61, [-0.3, 0.05, 0], [0.28, 0.36, 0.25]); sph(0xffffff, [0, -0.36, 0], [0.68, 0.09, 0.28]); sph(0xffffff, [0.48, -0.2, 0], [0.18, 0.15, 0.25]); add(extrude(bolt, 0.08), 0xffd23f, [-0.05, 0.12, 0.24], 0.62); for (const s of [-1, 1]) { sph(0xffffff, [-0.5, 0.28, s * 0.22], [0.3, 0.11, 0.05], [0, 0, 0.5]); sph(0xffffff, [-0.48, 0.12, s * 0.22], [0.22, 0.09, 0.05], [0, 0, 0.35]); } },
  warp: () => { for (let i = 0; i < 26; i++) { const a = i * 0.52, r = 0.62 - i * 0.021; L.push(ball(i % 3 ? 0xa57bf0 : 0xe0c9ff, [Math.cos(a) * r, Math.sin(a) * r, i * 0.008], 0.15 - i * 0.003)); } L.push(ball(0xffffff, [0, 0, 0.2], 0.12)); },
  bonus: () => { add(extrude(star(0.66), 0.2), 0xffcf3a, [0, 0, -0.1]); for (const s of [-1, 1]) L.push(ball(0x2b2430, [s * 0.13, 0.03, 0.17], [0.05, 0.08, 0.03]), ball(0xff9f8f, [s * 0.24, -0.09, 0.16], [0.06, 0.04, 0.02])); L.push(piece(new THREE.TorusGeometry(0.07, 0.02, 6, 10, PI), 0x2b2430, [0, -0.06, 0.17], 1, [0, 0, PI])); },
  freeze: () => { box(0xa9e2ff, [0, 0, 0], [0.86, 0.86, 0.86], [0.2, 0.5, 0]); for (let k = 0; k < 3; k++) { const a = k * PI / 3; box(0xffffff, [0, 0, 0.66], [0.09, 0.78, 0.07], [0, 0, a]); } for (let k = 0; k < 6; k++) { const a = k * PI / 3 + PI / 2; L.push(ball(0xffffff, [Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0.66], 0.08)); } },
  swap: () => { [[0xff8f45, 1], [0x4fc38a, -1]].forEach(([c, s]) => { L.push(piece(new THREE.TorusGeometry(0.44, 0.1, 8, 16, PI * 0.78), c, [0, s * 0.06, 0], 1, [0, 0, s > 0 ? 0.25 : PI + 0.25])); cone(c, [s * -0.46, s * 0.02 - s * 0.02, 0], 0.24, 0.36, [0, 0, s > 0 ? PI - 0.35 : -0.35]); }); },
  reverse: () => { sph(0xffd23f, [0, 0, 0], 0.56); for (const s of [-1, 1]) L.push(ball(0x2b2430, [s * 0.19, -0.12, 0.5], [0.06, 0.1, 0.05]), ball(0xff9f8f, [s * 0.33, 0.06, 0.44], [0.09, 0.06, 0.04])); L.push(piece(new THREE.TorusGeometry(0.2, 0.04, 6, 14, PI), 0x2b2430, [0, 0.1, 0.5])); L.push(piece(new THREE.TorusGeometry(0.76, 0.05, 6, 24, PI * 1.5), 0x4fa8f0, [0, 0, 0], 1, [0, 0, 0.4])); cone(0x4fa8f0, [0.7, -0.02 + 0.24, 0], 0.16, 0.28, [0, 0, PI]); },
  slow: () => { sph(0x5fbf7a, [0, 0.02, 0], [0.56, 0.44, 0.46]); for (const [x, y] of [[0, 0.3], [-0.28, 0.14], [0.28, 0.14]]) sph(0x3f9a5c, [x, y, 0.3], [0.15, 0.12, 0.12]); sph(0xf7e0ae, [0, -0.2, 0], [0.54, 0.14, 0.44]); sph(0xa8dd8f, [0.64, 0.12, 0], 0.24); L.push(ball(0x2b2430, [0.74, 0.19, 0.18], 0.05), ball(0xff9f8f, [0.7, 0.05, 0.2], [0.05, 0.04, 0.03])); for (const [x, z] of [[-0.32, 0.3], [0.32, 0.3], [-0.32, -0.3], [0.32, -0.3]]) sph(0xa8dd8f, [x, -0.32, z], [0.15, 0.14, 0.13]); sph(0xa8dd8f, [-0.6, -0.12, 0], [0.13, 0.07, 0.07]); },
};
const mGeo = {};
MG.itemModel = (id) => K.caster(new THREE.Mesh(mGeo[id] || (mGeo[id] = build(MODELS[id])), paint));
let shown = null;
MG.showItem = function (id, kid) {
  if (shown) shown.m.parent && shown.m.parent.remove(shown.m);
  const m = MG.itemModel(id); m.position.y = 3.1; kid.root.add(m); shown = { m, t: 0 };
};
const tick = MG.onTick;
MG.onTick = function (dt, time) {
  if (tick) tick(dt, time);
  if (!shown) return;
  shown.t += dt; const k = Math.min(1, shown.t * 5) * Math.min(1, (2 - shown.t) * 5);
  if (shown.t >= 2) { shown.m.parent && shown.m.parent.remove(shown.m); shown = null; return; }
  shown.m.scale.setScalar(Math.max(0.01, k) * 1.1); shown.m.rotation.y = PI - shown.m.parent.rotation.y + PI + Math.sin(shown.t * 5) * 0.5; shown.m.position.y = 4.4 + Math.sin(shown.t * 6) * 0.08;
};
// small pictures of the items for pages
MG.itemPicture = (id) => MG.snap(id === 'pouch' ? MG.makePouch() : MG.itemModel(id), 0, 0, 4.6);
})();
