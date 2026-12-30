// Round, toy-like characters: the students and the 술래. Loaded right after engine.js.
// Each body part is one merged mesh with painted vertices, so 30 students stay light to draw.
(function () {
'use strict';
const MG = window.MG;
if (!MG.ok) { MG.avatar = () => ''; return; }
const { clamp } = MG.util, K = MG.kit, C = MG.C;

// ---------- Tiny modelling kit ----------
const BIG = new THREE.SphereGeometry(1, 18, 12), SMALL = new THREE.SphereGeometry(1, 8, 6);
const paint = new THREE.MeshLambertMaterial({ vertexColors: true });
const skinPaint = new THREE.MeshLambertMaterial({ vertexColors: true, skinning: true });
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg || 14);
const dummy = new THREE.Object3D();
// one piece: geometry, colour, position, scale (number or [x, y, z]), rotation [x, y, z]
function piece(geo, color, pos, scale, rot) {
  dummy.position.set(...(pos || [0, 0, 0]));
  if (Array.isArray(scale)) dummy.scale.set(...scale); else dummy.scale.setScalar(scale == null ? 1 : scale);
  dummy.rotation.set(...(rot || [0, 0, 0])); dummy.updateMatrix();
  const g = geo.clone().applyMatrix4(dummy.matrix), n = g.attributes.position.count;
  const c = new THREE.Color(color), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  return { p: g.attributes.position.array, n: g.attributes.normal.array, c: col, i: g.index ? g.index.array : null };
}
function merge(list) {
  const len = list.reduce((a, q) => a + q.p.length, 0), out = { p: new Float32Array(len), n: new Float32Array(len), c: new Float32Array(len) };
  const index = [];     // shared corners are stored once, which is much less work for a small GPU
  let o = 0; for (const q of list) { out.p.set(q.p, o); out.n.set(q.n, o); out.c.set(q.c, o); const base = o / 3; if (q.i) for (const v of q.i) index.push(base + v); else for (let v = 0; v < q.p.length / 3; v++) index.push(base + v); o += q.p.length; }
  const g = new THREE.BufferGeometry(); g.setIndex(index);
  g.setAttribute('position', new THREE.BufferAttribute(out.p, 3)); g.setAttribute('normal', new THREE.BufferAttribute(out.n, 3)); g.setAttribute('color', new THREE.BufferAttribute(out.c, 3));
  return g;
}
const cache = {};
const cached = (key, make) => cache[key] || (cache[key] = merge(make()));
const ball = (c, pos, s, rot) => piece(SMALL, c, pos, s, rot);
const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k).getHex();

Object.assign(K, { piece, merge, ball, lathe, paint, shade });

// a spot on the front of a round head (front is -z), slightly raised
const onHead = (x, y, r, cy, up) => { const dy = y - cy, z = Math.sqrt(Math.max(0.01, r * r - x * x - dy * dy)), k = 1 + (up || 0) / r; return [x * k, cy + dy * k, -z * k]; };
const faceRot = (x, y, r, cy) => [Math.asin(clamp((y - cy) / r, -1, 1)), Math.asin(clamp(x / r, -1, 1)), 0];
const arc = new THREE.TorusGeometry(1, 0.2, 6, 12, Math.PI);

// ---------- Looks ----------
const HAIR_NAMES = ['짧은 머리', '단발', '양갈래', '곱슬머리', '묶은 머리', '야구 모자', '똥머리', '털모자'];
const OUTFIT_NAMES = ['티셔츠', '멜빵바지', '치마', '후드티'];
const HAIR_COLORS = [0x2f2622, 0x4a3226, 0x6b4630, 0x23232b, 0x8a5a34];
const SKIN = 0xffdcc0, INK = 0x2b2430;
MG.HAIR_NAMES = HAIR_NAMES; MG.OUTFIT_NAMES = OUTFIT_NAMES;
MG.lookOf = (p) => ({ color: ((p && p.color) | 0) % MG.SHIRTS.length, hair: ((p && p.hair) | 0) % HAIR_NAMES.length, outfit: ((p && p.outfit) | 0) % OUTFIT_NAMES.length });
MG.lookKey = (p) => { const l = MG.lookOf(p); return l.color + '-' + l.hair + '-' + l.outfit; };
MG.randomLook = () => ({ color: (Math.random() * MG.SHIRTS.length) | 0, hair: (Math.random() * HAIR_NAMES.length) | 0, outfit: (Math.random() * OUTFIT_NAMES.length) | 0 });

const R = 0.5, HY = 1.7;                                    // head radius and height
const capGeo = new THREE.SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, 1.72);
const hatGeo = new THREE.SphereGeometry(1, 20, 8, 0, Math.PI * 2, 0, 1.42);
function headPieces(l) {
  const hc = HAIR_COLORS[(l.hair * 2 + l.color) % HAIR_COLORS.length], main = MG.SHIRTS[l.color];
  const list = [piece(BIG, SKIN, [0, HY, 0], [R, R * 0.96, R * 0.96]), ball(SKIN, [-R, HY - 0.05, 0], [0.09, 0.12, 0.09]), ball(SKIN, [R, HY - 0.05, 0], [0.09, 0.12, 0.09])];
  list.push(piece(capGeo, hc, [0, HY + 0.02, 0.02], [0.545, 0.535, 0.54], [0.62, 0, 0]));   // hair over the top and back
  const fringe = [[-0.26, 0.3], [-0.09, 0.35], [0.09, 0.35], [0.26, 0.3]];
  if (l.hair !== 5 && l.hair !== 7) fringe.forEach(([x, y]) => list.push(ball(hc, onHead(x, HY + y, R, HY, 0.0), [0.13, 0.1, 0.09])));
  switch (l.hair) {
    case 0: list.push(ball(hc, [0.05, HY + 0.55, 0.02], [0.09, 0.13, 0.09], [0.3, 0, -0.4]), ball(hc, [-0.07, HY + 0.54, 0.05], [0.08, 0.1, 0.08], [0.2, 0, 0.5])); break;
    case 1: list.push(ball(hc, [0, HY - 0.2, 0.31], [0.47, 0.4, 0.26])); for (const s of [-1, 1]) list.push(ball(hc, [s * 0.47, HY - 0.17, 0.08], [0.13, 0.36, 0.24], [0, 0, s * 0.1])); break;
    case 2: for (const s of [-1, 1]) list.push(ball(main, [s * 0.5, HY + 0.2, 0.16], 0.09), ball(hc, [s * 0.66, HY + 0.02, 0.2], [0.17, 0.3, 0.17], [0, 0, s * 0.35])); break;
    case 3: for (let i = 0; i < 22; i++) { const t = 0.15 + (i / 22) * 1.75, a = i * 2.4, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a); if (z < -0.5 && y < 0.5) continue; list.push(ball(hc, [x * 0.53, HY + 0.05 + y * 0.52, 0.06 + z * 0.53], 0.17)); } break;
    case 4: list.push(ball(main, [0, HY + 0.2, 0.54], 0.1), ball(hc, [0, HY - 0.02, 0.72], [0.16, 0.36, 0.15], [-0.35, 0, 0])); break;
    case 5: list.push(piece(hatGeo, main, [0, HY + 0.1, 0.02], [0.56, 0.52, 0.56], [0.12, 0, 0]), ball(shade(main, 0.8), [0, HY + 0.24, -0.6], [0.36, 0.05, 0.28], [-0.12, 0, 0]), ball(0xffffff, [0, HY + 0.62, 0.05], 0.06)); break;
    case 6: list.push(ball(main, [0, HY + 0.5, 0.08], [0.16, 0.06, 0.16]), ball(hc, [0, HY + 0.65, 0.1], [0.21, 0.19, 0.21])); break;
    case 7: list.push(piece(hatGeo, main, [0, HY + 0.08, 0.02], [0.575, 0.58, 0.575], [0.12, 0, 0]), piece(new THREE.TorusGeometry(0.53, 0.09, 8, 20), 0xffffff, [0, HY + 0.18, 0.03], 1, [Math.PI / 2 + 0.12, 0, 0]), ball(0xffffff, [0, HY + 0.72, 0.08], 0.15)); break;
  }
  return list;
}
// ---------- Faces ----------
function facePieces(mood) {
  const at = (x, y, up) => onHead(x, HY + y, R * 0.97, HY, up), rot = (x, y) => faceRot(x, HY + y, R, HY), list = [];
  for (const s of [-1, 1]) {
    const ex = s * 0.18, ey = 0.01;
    if (mood === 'happy' || mood === 'sad') list.push(piece(arc, INK, at(ex, mood === 'happy' ? ey - 0.02 : ey + 0.02, 0.015), [0.075, 0.075, 0.05], mood === 'happy' ? rot(ex, ey) : [rot(ex, ey)[0], rot(ex, ey)[1], Math.PI]));
    else if (mood === 'tense') list.push(ball(0xffffff, at(ex, ey + 0.02, 0), [0.125, 0.14, 0.04], rot(ex, ey)), ball(INK, at(ex, ey + 0.02, 0.035), [0.05, 0.055, 0.025], rot(ex, ey)));
    else list.push(ball(INK, at(ex, ey, 0), [0.075, 0.105, 0.035], rot(ex, ey)), ball(0xffffff, at(ex + 0.025, ey + 0.045, 0.03), [0.026, 0.03, 0.015], rot(ex, ey)));
    list.push(ball(0xffa9b0, at(s * 0.31, -0.12, 0), [0.075, 0.05, 0.02], rot(s * 0.31, -0.12)));
  }
  if (mood === 'happy') list.push(ball(0xb8404f, at(0, -0.17, 0), [0.11, 0.085, 0.03], rot(0, -0.17)), ball(0xff8c96, at(0, -0.21, 0.02), [0.06, 0.035, 0.02], rot(0, -0.2)));
  else if (mood === 'tense') list.push(ball(INK, at(0, -0.19, 0), [0.07, 0.022, 0.02], rot(0, -0.19)), ball(0x7fd0f5, at(0.38, 0.17, 0.02), [0.04, 0.065, 0.03]));
  else list.push(piece(arc, INK, at(0, mood === 'sad' ? -0.21 : -0.13, 0.01), [0.075, 0.06, 0.05], [rot(0, -0.15)[0], 0, mood === 'sad' ? 0 : Math.PI]));
  return list;
}
// ---------- Bodies ----------
const torsoGeo = lathe([[0.02, 0.56], [0.24, 0.58], [0.33, 0.7], [0.345, 0.84], [0.3, 1.04], [0.21, 1.2], [0.1, 1.28]]);
const pantsGeo = lathe([[0.02, 0.55], [0.25, 0.57], [0.345, 0.7], [0.36, 0.84], [0.355, 0.87]]);
const skirtGeo = lathe([[0.02, 0.5], [0.5, 0.48], [0.47, 0.54], [0.36, 0.8], [0.33, 0.92]]);
const DENIM = 0x4a6da7, DARK = 0x3b4a63;
function bodyPieces(l) {
  const main = MG.SHIRTS[l.color];
  if (l.outfit === 1) {
    const list = [piece(torsoGeo, main), piece(pantsGeo, DENIM, [0, 0.02, 0], [1.02, 1, 1.02]), ball(DENIM, [0, 0.97, -0.2], [0.19, 0.17, 0.14]), ball(0xf2c14e, [-0.13, 1.08, -0.29], 0.032), ball(0xf2c14e, [0.13, 1.08, -0.29], 0.032)];
    for (const s of [-1, 1]) list.push(piece(new THREE.TorusGeometry(0.21, 0.035, 5, 12, Math.PI), DENIM, [s * 0.14, 1.03, 0], [1.25, 1, 1], [0, Math.PI / 2, 0]));
    return list;
  }
  if (l.outfit === 2) return [piece(torsoGeo, 0xfff6e6), piece(skirtGeo, main), ball(main, [0, 1.17, -0.2], [0.1, 0.05, 0.05])];
  if (l.outfit === 3) return [piece(torsoGeo, main, [0, 0, 0], [1.08, 1, 1.08]), piece(pantsGeo, DARK, [0, -0.07, 0], [0.98, 0.9, 0.98]), piece(new THREE.TorusGeometry(0.2, 0.09, 7, 14), shade(main, 0.85), [0, 1.2, 0.06], 1, [Math.PI / 2 - 0.35, 0, 0]), ball(shade(main, 0.85), [0, 0.82, -0.3], [0.2, 0.1, 0.09])];
  return [piece(torsoGeo, main), piece(pantsGeo, DARK, [0, -0.04, 0]), ball(0xffffff, [0, 0.98, -0.27], [0.11, 0.11, 0.05])];
}
const pantColor = (l) => l.outfit === 1 ? DENIM : l.outfit === 2 ? SKIN : DARK;
const legUp = (l) => [ball(pantColor(l), [0, -0.13, 0], [0.135, 0.22, 0.14])];
const legLow = (l) => [ball(l.outfit === 2 ? 0xffffff : pantColor(l), [0, -0.12, 0], [0.12, 0.2, 0.125]), ball(l.outfit === 2 ? MG.SHIRTS[l.color] : 0xffffff, [0, -0.32, -0.05], [0.145, 0.1, 0.22]), ball(0x8892a0, [0, -0.385, -0.05], [0.14, 0.035, 0.215])];
const sleeve = (l) => l.outfit === 2 ? 0xfff6e6 : MG.SHIRTS[l.color];
const armUp = (l) => [ball(sleeve(l), [0, -0.11, 0], [0.115, 0.18, 0.115])];
const armLow = (l) => [ball(l.outfit === 3 ? sleeve(l) : SKIN, [0, -0.1, 0], [0.085, 0.155, 0.085]), ball(SKIN, [0, -0.25, 0], 0.1)];

const shadowGeo = new THREE.CircleGeometry(0.55, 16);
MG.makeKid = function (p, name, mine) {
  const l = MG.lookOf(p), key = MG.lookKey(p);
  const root = new THREE.Group();
  const bone = (parent, x, y, z) => { const b = new THREE.Bone(); b.position.set(x, y, z); parent.add(b); return b; };
  const spin = bone(root, 0, 1, 0), rig = bone(spin, 0, -1, 0);            // spin: pivot at the waist for tumbling and leaning
  const limb = (x, y, dy) => { const top = bone(rig, x, y, 0); return { top, joint: bone(top, 0, dy, 0) }; };
  const lL = limb(-0.16, 0.72, -0.3), lR = limb(0.16, 0.72, -0.3), aL = limb(-0.34, 1.13, -0.24), aR = limb(0.34, 1.13, -0.24), head = bone(rig, 0, 0, 0);
  const bones = [rig, head, lL.top, lL.joint, lR.top, lR.joint, aL.top, aL.joint, aR.top, aR.joint];
  root.updateMatrixWorld(true);
  // the whole body is one mesh; every vertex follows exactly one bone
  const geo = cache['kid' + key] || (cache['kid' + key] = (() => {
    const all = [], idx = [];
    [bodyPieces, headPieces, legUp, legLow, legUp, legLow, armUp, armLow, armUp, armLow].forEach((make, b) => {
      const at = new THREE.Vector3().setFromMatrixPosition(bones[b].matrixWorld);
      for (const q of make(l)) { const n = q.p.length / 3; for (let v = 0; v < n; v++) { q.p[v * 3] += at.x; q.p[v * 3 + 1] += at.y; q.p[v * 3 + 2] += at.z; idx.push(b, 0, 0, 0); } all.push(q); }
    });
    const g = merge(all), w = new Float32Array(idx.length); for (let v = 0; v < w.length; v += 4) w[v] = 1;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(idx, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4));
    return g;
  })());
  const body = K.caster(new THREE.SkinnedMesh(geo, skinPaint)); root.add(body); body.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  const shadow = new THREE.Mesh(shadowGeo, K.blobShadowMat); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.025; root.add(shadow);
  const face = new THREE.Mesh(cached('fnormal', () => facePieces('normal')), paint); head.add(face);
  const bubble = new THREE.Mesh(BIG, K.bubbleMat); bubble.scale.setScalar(1.35); bubble.position.y = 1.1; bubble.visible = false; root.add(bubble);
  const ice = new THREE.Mesh(K.BOX, K.iceMat); ice.scale.set(1.4, 2.6, 1.4); ice.position.y = 1.25; ice.visible = false; root.add(ice);
  let label = null;
  if (name) { label = K.nameSprite(name, mine); root.add(label); }
  K.scene.add(root);
  let mood = 'normal';
  return { root, spin, rig, head, legL: lL.top, legR: lR.top, kneeL: lL.joint, kneeR: lR.joint, armL: aL.top, armR: aR.top, elbL: aL.joint, elbR: aR.joint, bubble, ice, label,
    setMood(m) { if (m === mood) return; mood = m; face.geometry = cached('f' + m, () => facePieces(m)); } };
};

// ---------- Portraits for lists and the podium ----------
let studio = null;
// draw one object on a clear background and return it as a picture
MG.snap = function (obj, x, y, dist) {
  const S = 288, r = MG.renderer;
  if (!studio) {
    studio = { scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(24, 1, 0.1, 50), rt: new THREE.WebGLRenderTarget(S, S) };
    studio.scene.add(new THREE.HemisphereLight(0xffffff, 0xe6d8d0, 0.72));
    const d = new THREE.DirectionalLight(0xffffff, 0.42); d.position.set(-3, 5, 6); studio.scene.add(d);
  }
  studio.cam.position.set(dist * 0.2, y + dist * 0.09, dist); studio.cam.lookAt(x, y, 0);
  const from = obj.parent; studio.scene.add(obj);
  const col = new THREE.Color(), a = r.getClearAlpha(); r.getClearColor(col);
  r.setRenderTarget(studio.rt); r.setClearColor(0x000000, 0); r.clear(); r.render(studio.scene, studio.cam);
  const buf = new Uint8Array(S * S * 4); r.readRenderTargetPixels(studio.rt, 0, 0, S, S, buf);
  r.setRenderTarget(null); r.setClearColor(col, a); studio.scene.remove(obj); if (from && from !== K.scene) from.add(obj);
  const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), img = g.createImageData(S, S);
  for (let i = 0; i < S; i++) img.data.set(buf.subarray((S - 1 - i) * S * 4, (S - i) * S * 4), i * S * 4);
  g.putImageData(img, 0, 0); return c.toDataURL();
};
const pics = {};
MG.portrait = function (p) {
  const key = MG.lookKey(p); if (pics[key]) return pics[key];
  const kid = MG.makeKid(p); kid.root.rotation.y = Math.PI;
  kid.armR.rotation.z = 2.1; kid.elbR.rotation.z = 0.35; kid.armL.rotation.z = -0.35;
  return (pics[key] = MG.snap(kid.root, 0, 1.2, 6.5));
};MG.avatar = (p) => '<img class="ava" alt="" src="' + MG.portrait(p) + '">';

// ---------- 술래: a doll that wears a 무궁화 flower ----------
const doll = new THREE.Group(), DH = 2.55, DR = 0.66;
const PINK = 0xf07fae, DEEP = 0xc22f68, GREEN = 0x5fae7f, HAIR = 0x4a2f27;
(function buildDoll() {
  const list = [
    piece(lathe([[0.02, 0.02], [1.05, 0.02], [1.1, 0.12], [0.98, 0.5], [0.74, 1.0], [0.44, 1.42], [0.4, 1.5]], 24), PINK),
    piece(new THREE.TorusGeometry(1.06, 0.07, 6, 28), DEEP, [0, 0.12, 0], 1, [Math.PI / 2, 0, 0]),
    piece(lathe([[0.42, 1.36], [0.46, 1.5], [0.44, 1.75], [0.32, 1.95], [0.14, 2.02]], 20), GREEN),
    piece(new THREE.TorusGeometry(0.24, 0.06, 6, 18), 0xffffff, [0, 1.95, -0.02], 1, [Math.PI / 2 - 0.25, 0, 0]),
    ball(DEEP, [0.06, 1.72, -0.45], [0.13, 0.07, 0.05]), ball(DEEP, [0.02, 1.48, -0.5], [0.05, 0.2, 0.04], [0, 0, 0.12]), ball(DEEP, [0.14, 1.52, -0.49], [0.05, 0.16, 0.04], [0, 0, -0.15]),
    piece(BIG, SKIN, [0, DH, 0], [DR, DR * 0.95, DR * 0.95]),
    piece(capGeo, HAIR, [0, DH + 0.03, 0.03], [DR * 1.08, DR * 1.05, DR * 1.07], [0.62, 0, 0]),
    ball(DEEP, [0, 0.72, 1.02], [0.17, 0.11, 0.07]), ball(DEEP, [-0.09, 0.5, 1.08], [0.06, 0.2, 0.04], [0, 0, -0.2]), ball(DEEP, [0.09, 0.5, 1.08], [0.06, 0.2, 0.04], [0, 0, 0.2]),
    piece(new THREE.CylinderGeometry(1.25, 1.4, 0.24, 24), 0xb89a63, [0, -0.12, 0]),
  ];
  for (const s of [-1, 1]) list.push(
    ball(GREEN, [s * 0.56, 1.5, 0], [0.19, 0.4, 0.2], [0, 0, s * 0.38]), ball(0xffffff, [s * 0.7, 1.17, -0.01], [0.17, 0.08, 0.17], [0, 0, s * 0.38]), ball(SKIN, [s * 0.74, 1.06, -0.02], 0.12),
    ball(HAIR, [s * 0.32, DH + 0.42, -0.4], [0.27, 0.13, 0.12], [0.2, s * -0.5, s * -0.45]));
  for (let i = 0; i < 7; i++) list.push(ball(HAIR, [0, 2.2 - i * 0.215, 0.66 + Math.sin(i / 6 * Math.PI * 0.55) * 0.36], [0.17 - i * 0.012, 0.16, 0.15 - i * 0.008]));   // long braid down the back
  doll.add(K.caster(new THREE.Mesh(merge(list), paint)));
})();
const petals = [], flower = new THREE.Group(); flower.position.set(0, DH + 0.08, 0.26); flower.rotation.x = -Math.PI / 2 + 0.12; doll.add(flower);
{
  const petal = merge([piece(BIG, 0xffc2da, [0, 0, -0.86], [0.5, 0.07, 0.5]), piece(BIG, 0xffd6e6, [0, 0.015, -1.0], [0.38, 0.07, 0.32]), ball(DEEP, [0, 0.03, -0.52], [0.2, 0.065, 0.34])]);   // five petals stand behind the head like a big flower
  for (let i = 0; i < 5; i++) { const arm = new THREE.Group(); arm.rotation.y = i * Math.PI * 2 / 5; const m = K.caster(new THREE.Mesh(petal, paint)); arm.add(m); flower.add(arm); petals.push(m); }
  const pin = new THREE.Mesh(merge([ball(0xffe27a, [0, 0.02, 0], [0.06, 0.16, 0.06]), ball(0xffd23f, [0, 0.17, 0], 0.09)]), paint); pin.position.set(0, DH + 0.7, -0.05); doll.add(pin);
}
const dAt = (x, y, up) => onHead(x, DH + y, DR * 0.96, DH, up), dRot = (x, y) => faceRot(x, DH + y, DR, DH);
const calm = new THREE.Group(), fierce = new THREE.Group(); doll.add(calm); doll.add(fierce);
{
  const a = [], b = [];
  for (const s of [-1, 1]) {
    const x = s * 0.24;
    a.push(piece(arc, INK, dAt(x, 0, 0.02), [0.1, 0.1, 0.06], dRot(x, 0)), ball(0xffa9b0, dAt(s * 0.41, -0.16, 0), [0.1, 0.065, 0.03], dRot(s * 0.41, -0.16)));
    b.push(ball(0xffffff, dAt(x, 0.02, 0), [0.19, 0.2, 0.06], dRot(x, 0)), ball(INK, dAt(x * 0.93, 0.0, 0.085), [0.05, 0.055, 0.02], dRot(x, 0)),
      ball(INK, dAt(x, 0.24, 0.03), [0.17, 0.036, 0.04], [dRot(x, 0.24)[0], dRot(x, 0.24)[1], s * 0.42]), ball(0xff7f8a, dAt(s * 0.43, -0.17, 0), [0.11, 0.07, 0.03], dRot(s * 0.43, -0.17)));
  }
  a.push(piece(arc, INK, dAt(0, -0.17, 0.01), [0.09, 0.07, 0.05], [dRot(0, -0.17)[0], 0, Math.PI]));
  b.push(ball(0x8d2438, dAt(0, -0.27, 0), [0.17, 0.12, 0.05], dRot(0, -0.27)), ball(0xffffff, dAt(0, -0.2, 0.035), [0.12, 0.03, 0.03], dRot(0, -0.2)));
  calm.add(new THREE.Mesh(merge(a), paint)); fierce.add(new THREE.Mesh(merge(b), paint));
  const red = new THREE.MeshBasicMaterial({ color: 0xff2a2a });     // glowing irises
  for (const s of [-1, 1]) { const m = new THREE.Mesh(SMALL, red); m.position.set(...dAt(s * 0.23, 0.01, 0.045)); m.scale.set(0.105, 0.115, 0.035); m.rotation.set(...dRot(s * 0.23, 0.01)); fierce.add(m); }
}
fierce.visible = false;
doll.scale.setScalar(3); doll.position.set(0, 0.7, C.DOLL_Z); K.scene.add(doll);
let glare = 0;
MG.dollView = { watching: false, turning: false };
// yaw: 0 = back to the players, PI = looking at them
MG.setDoll = function (yaw, watching) {
  doll.rotation.y = yaw; MG.dollView.watching = watching;
  const angry = watching || yaw > 1.2; fierce.visible = angry; calm.visible = !angry; MG.dollView.turning = angry;
};
// petals flare and the head swells a little while the doll stares
MG.onTick = function (dt, time) {
  glare += ((MG.dollView.turning ? 1 : 0) - glare) * (1 - Math.exp(-10 * dt));
  petals.forEach((m, i) => { m.rotation.x = -0.05 + glare * 0.22 + Math.sin(time * 2 + i) * 0.05 * (1 - glare) + Math.sin(time * 30 + i) * 0.04 * glare; m.scale.setScalar(0.92 + glare * 0.26); });
  fierce.scale.setScalar(1); doll.position.y = 0.7 + Math.abs(Math.sin(time * 3)) * 0.1 * (1 - glare);
};
MG.setDoll(0, false);
})();
