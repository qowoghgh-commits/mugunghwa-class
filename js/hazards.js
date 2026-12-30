// Moving trouble that suits each map: rolling balls, gusts of snow, waves and laser gates.
// Everything follows one clock that stops while the 술래 looks, so nobody is caught for being pushed.
(function () {
'use strict';
const MG = window.MG;
if (!MG.ok) { MG.hazards = { set() {}, update() {}, apply() {}, t: 0 }; return; }
const K = MG.kit, { clamp, mulberry32 } = MG.util, { piece, merge, ball, paint } = K;
const group = new THREE.Group(); K.scene.add(group);
const H = MG.hazards = { t: 0, paused: true, level: 'easy', kind: null, list: [], gust: 0, wave: null };
const HARD = { easy: 0, normal: 1, hard: 2 };
const wall = 13.2;

const ballGeo = merge([0xff7f6e, 0xffffff, 0x4fa8e8, 0xffffff, 0xffd23f, 0xffffff].map((c, i) => piece(new THREE.SphereGeometry(1, 6, 12, i * Math.PI / 3, Math.PI / 3), c)));
const postGeo = merge([piece(new THREE.CylinderGeometry(0.28, 0.4, 2.1, 12), 0xe4e6f5, [0, 1.05, 0]), ball(0xff5f8f, [0, 2.2, 0], 0.32), piece(new THREE.CylinderGeometry(0.34, 0.34, 0.2, 12), 0xff8fb3, [0, 1.25, 0]), piece(new THREE.CylinderGeometry(0.36, 0.36, 0.2, 12), 0xff8fb3, [0, 0.65, 0])]);

H.set = function (level, seed) {
  for (const c of [...group.children]) group.remove(c);
  const n = HARD[level] || 0; H.level = level; H.t = 0; H.list = []; H.gust = 0; H.wave = null; H.kind = n ? MG.mapId : null;
  if (!n) return;
  const R = mulberry32((seed || 1) + 99), lanes = [];
  // lanes across the track, spread out and away from standing obstacles
  const lane = () => { let best = 0, bs = -1; for (let k = 0; k < 40; k++) { const z = -22 + R() * (MG.C.START_Z + 10); const s = Math.min(...lanes.map((q) => Math.abs(q - z) / 2.2), ...MG.obstacles.map((o) => Math.abs(o.z - z) - o.r), 6); if (s > bs) { bs = s; best = z; } } lanes.push(best); return best; };
  if (H.kind === 'school') for (let i = 0; i < n * 3; i++) {
    const m = K.caster(new THREE.Mesh(ballGeo, paint)), r = 0.95; m.scale.setScalar(r); group.add(m);
    H.list.push({ m, r, z: lane(), speed: (n > 1 ? 6.5 : 4.5) + R() * 2, off: R() * 50, x: 0 });
  }
  if (H.kind === 'space') for (let i = 0; i < n * 3; i++) {
    const z = lane(), left = i % 2 === 0, x0 = left ? -14.4 : -1.5, x1 = left ? 1.5 : 14.4, g = new THREE.Group(); g.position.z = z;
    for (const x of [x0, x1]) { const p = K.caster(new THREE.Mesh(postGeo, paint)); p.position.x = x; g.add(p); }
    const beam = new THREE.Group(); for (const y of [0.65, 1.25]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, x1 - x0, 8), new THREE.MeshBasicMaterial({ color: 0xff5f8f, transparent: true, fog: false })); b.rotation.z = Math.PI / 2; b.position.set((x0 + x1) / 2, y, 0); beam.add(b); }
    g.add(beam); group.add(g);
    H.list.push({ g, beam, z, x0, x1, on: false, off: R() * 4, period: n > 1 ? 3.2 : 4.2, duty: n > 1 ? 0.58 : 0.48 });
  }
  if (H.kind === 'beach') {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 128), new THREE.MeshBasicMaterial({ color: 0x5cc6ea, transparent: true, opacity: 0.55, depthWrite: false })), f = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 128), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false }));
    for (const q of [m, f]) { q.rotation.x = -Math.PI / 2; q.position.z = 15; group.add(q); }
    m.position.y = 0.055; f.position.y = 0.065;
    H.wave = { m, f, reach: n > 1 ? 24 : 15, period: n > 1 ? 8 : 10, front: -16 };
  }
  if (H.kind === 'winter') {
    const pos = new Float32Array(200 * 6); for (let i = 0; i < 200; i++) { const x = (R() - 0.5) * 34, y = 0.3 + R() * 6, z = -40 + R() * 122; pos.set([x, y, z, x + 1.8, y, z], i * 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    H.streaks = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9 })); H.streaks.visible = false; H.streaks.frustumCulled = false; group.add(H.streaks);
    H.wind = { period: n > 1 ? 6 : 8, len: n > 1 ? 2.8 : 2.2, force: n > 1 ? 4.2 : 2.8 };
  }
};
// where everything is at clock time t
H.update = function (dt) {
  if (!H.kind) return;
  if (!H.paused) H.t += dt;
  const t = H.t;
  for (const o of H.list) {
    if (o.m) {
      const u = (t * o.speed + o.off) % (wall * 4), x = u < wall * 2 ? u - wall : wall * 3 - u, dir = u < wall * 2 ? 1 : -1;
      o.x = x; o.dir = dir; o.m.position.set(x, o.r + Math.abs(Math.sin(t * 3 + o.off)) * 0.25, o.z); o.m.rotation.z = -u / o.r * (dir > 0 ? 1 : -1);
    } else {
      const u = ((t + o.off) % o.period) / o.period; o.on = u < o.duty;
      const soon = u > 1 - 0.45 / o.period;                    // flicker just before it comes on
      o.beam.visible = o.on || (soon && Math.sin(t * 60) > 0); o.beam.children.forEach((b) => { b.material.opacity = o.on ? 0.95 : 0.35; });
    }
  }
  if (H.wave) {
    const w = H.wave, u = (t % w.period) / w.period, s = u < 0.65 ? Math.pow(Math.sin(u / 0.65 * Math.PI), 1.3) : 0;
    w.front = -15.8 + w.reach * s; const len = Math.max(0.01, w.front + 15.8);
    w.m.scale.x = len; w.m.position.x = -15.8 + len / 2; w.f.position.x = w.front; w.m.visible = w.f.visible = s > 0.02;
  }
  if (H.wind && H.kind === 'winter') {
    const w = H.wind, u = t % w.period, k = Math.floor(t / w.period), blowing = u > w.period - w.len && !H.paused, dir = (k * 7 + 3) % 5 < 3 ? 1 : -1;
    const was = H.gust; H.gust = blowing ? dir * w.force * Math.min(1, (u - w.period + w.len) * 3) : 0;
    if (H.gust && !was) MG.toast(dir > 0 ? '눈보라! 오른쪽으로 밀려요 →' : '← 눈보라! 왼쪽으로 밀려요', 2);
    H.streaks.visible = !!H.gust; if (H.gust) { H.streaks.position.x += H.gust * 6 * dt; if (Math.abs(H.streaks.position.x) > 8) H.streaks.position.x = -8 * dir; }
  }
};
// Push one character. The push changes the place only, never the speed, so the 술래 does not count it.
H.apply = function (e, dt) {
  e.wet = false;
  if (e.knock) {
    const k = e.knock; k.t += dt; const v = 9 * Math.max(0, 1 - k.t / 0.4); e.x = clamp(e.x + k.x * v * dt, -MG.C.HALF_W, MG.C.HALF_W); e.z = Math.min(MG.C.START_Z + 5, e.z + k.z * v * dt); MG.collide(e);
    if (k.t >= 0.4) e.knock = null;
  }
  e.hitWait = Math.max(0, (e.hitWait || 0) - dt);
  if (!H.kind || H.paused || e.frozen) return null;
  if (H.gust) e.x = clamp(e.x + H.gust * dt * (e.vx || e.vz ? 1 : 0.6), -MG.C.HALF_W, MG.C.HALF_W);
  if (H.wave && e.x < H.wave.front) { e.wet = true; e.x = Math.min(MG.C.HALF_W, e.x + 1.4 * dt); }
  if (e.tumble || e.shield || e.hitWait > 0) return null;       // a tumble jumps over, a shield blocks
  for (const o of H.list) {
    if (o.m) {
      const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz); if (d > o.r + MG.C.KID_R) continue;
      e.knock = { x: o.dir * 0.6, z: 0.9, t: 0 }; e.hitWait = 1.2; e.vx = e.vz = 0; return '굴러온 공에 부딪혔어요!';
    }
    if (o.on && Math.abs(e.z - o.z) < 0.45 && e.x > o.x0 - 0.2 && e.x < o.x1 + 0.2) { e.knock = { x: 0, z: 1.2, t: 0 }; e.hitWait = 0.9; e.vx = e.vz = 0; return '찌릿! 레이저에 닿았어요'; }
  }
  return null;
};
})();
