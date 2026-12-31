// Cut-paper pictures (SVG): monsters built from a recording, students, the island and the sea.
(function () {
'use strict';
const ART = window.ART = {};
const INK = '#22304a', H = 25;
// kind -> look, name, and the button that dodges it
const KINDS = ART.KINDS = {
  roar: { name: '뿔이', c: ['#ef6a58', '#dc5142'], dark: '#a93430', act: 'right' },
  horn: { name: '나팔이', c: ['#35b3ab', '#219a96'], dark: '#136b70', act: 'jump' },
  grin: { name: '더듬이', c: ['#ffc94a', '#f5b32c'], dark: '#c4791a', act: 'left' },
  eye: { name: '외눈이', c: ['#a985dd', '#9470cc'], dark: '#60439b', act: 'duck' },
};
ART.ORDER = ['roar', 'horn', 'grin', 'eye'];
ART.ACTS = { left: { t: '왼쪽', i: '←' }, right: { t: '오른쪽', i: '→' }, jump: { t: '점프', i: '↑' }, duck: { t: '납작', i: '↓' } };
ART.actText = (a) => ART.ACTS[a].i + ' ' + ART.ACTS[a].t;
ART.LOOKS = 180;

const at = (env, t) => { const x = Math.max(0, Math.min(1, t)) * (env.length - 1), i = Math.min(env.length - 2, x | 0), f = x - i, k = f * f * (3 - 2 * f); return env[i] * (1 - k) + env[i + 1] * k; };
const g = (tf, body, extra) => '<g transform="' + tf + '"' + (extra || '') + '>' + body + '</g>';
const P = (d, fill, extra) => '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>';
const E = (x, y, rx, ry, fill, extra) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>';
const line = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
const cut = (body) => '<g filter="url(#cut)">' + body + '</g>';
ART.defs = '<defs><filter id="cut" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="3" flood-color="#14233c" flood-opacity=".3"/></filter></defs>';
ART.svg = (w, h, body, cls) => '<svg viewBox="0 0 ' + w + ' ' + h + '"' + (cls ? ' class="' + cls + '"' : '') + ' preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + ART.defs + body + '</svg>';
ART.wave = (b) => { const c = KINDS[b.kind].c; let o = ''; for (let i = 0; i < b.n; i++) { const v = at(b.env, i / (b.n - 1)) / 1.7 * 42, w = 204 / b.n; o += '<rect x="' + (i * w + 1.5) + '" y="' + (22 - v / 2) + '" width="' + (w - 3) + '" height="' + v + '" rx="3" fill="' + c[i % 2] + '"/>'; } return '<svg viewBox="0 0 204 44" preserveAspectRatio="none" aria-hidden="true">' + o + '</svg>'; };

// ---------- A monster is the recording stood on end: every strip of paper is one bar of the sound ----------
// b: { env, n, kind } · o: { happy, mask }
ART.monster = function (b, x, y, s, o) {
  o = o || {}; const k = KINDS[b.kind], fi = Math.round(b.n * (b.kind === 'horn' ? .74 : .64)), room = { roar: 1.15, horn: .72, grin: .85, eye: .95 }[b.kind];
  const W = (i) => Math.max(at(b.env, i / (b.n - 1)), room * Math.exp(-Math.pow((i - fi) / 3.6, 2))) * 84, Y = (i) => -i * H, top = Y(b.n), f = Y(fi);
  let body = '', back = '', face = '';
  for (let i = 0; i < b.n; i++) { const w = W(i), r = ((i * 7) % 5 - 2) * .5; body += '<rect x="' + (-w) + '" y="' + (Y(i) - H - 3) + '" width="' + w * 2 + '" height="' + (H + 8) + '" rx="14" fill="' + k.c[i % 2] + '" transform="rotate(' + r + ' 0 ' + Y(i) + ')"/>'; }
  for (const q of [-1, 1]) { const ax = q * (W(2) + 34); back += line('M' + q * (W(2) - 12) + ' -44 Q' + ax + ' -34 ' + (ax + q * 12) + ' -104', k.c[1], 30) + E(ax + q * 12, -112, 24, 24, k.c[0]); }
  const eye = (ex, ey, r, look) => E(ex, ey, r, r * 1.08, '#fff') + E(ex + (look || 0), ey + r * .1, r * .5, r * .58, INK) + E(ex + (look || 0) + r * .16, ey - r * .12, r * .15, r * .15, '#fff');
  if (b.kind === 'roar') {
    for (const q of [-1, 1]) back += P('M' + q * 22 + ' ' + (top + 14) + ' L' + q * 84 + ' ' + (top - 58) + ' L' + q * 72 + ' ' + (top + 34) + 'Z', k.dark);
    face = eye(-42, f - 34, 26, 6) + eye(42, f - 34, 26, -6) + (o.happy ? '' : line('M-78 ' + (f - 74) + ' L-22 ' + (f - 55), INK, 11) + line('M78 ' + (f - 74) + ' L22 ' + (f - 55), INK, 11)) + P('M-64 ' + (f + 10) + ' Q0 ' + (f - 4) + ' 64 ' + (f + 10) + ' Q54 ' + (f + 78) + ' 0 ' + (f + 78) + ' Q-54 ' + (f + 78) + ' -64 ' + (f + 10) + 'Z', '#7b1f33') + [-43, -15, 13, 41].map((t) => P('M' + (t - 13) + ' ' + (f + 4) + ' h26 l-13 27Z', '#fff')).join('');
  } else if (b.kind === 'horn') {
    for (const q of [-1, 1]) back += E(q * 90, f - 34, 46, 60, k.dark, ' transform="rotate(' + q * 16 + ' ' + q * 90 + ' ' + (f - 34) + ')"');
    face = eye(-32, f - 48, 22, 4) + eye(32, f - 48, 22, -4) + cut(E(0, f + 30, 54, 54, '#ffd15a')) + E(0, f + 30, 40, 40, '#0d4a52') + E(0, f + 36, 22, 20, '#d9503f');
  } else if (b.kind === 'grin') {
    for (const q of [-1, 0, 1]) back += line('M' + q * 24 + ' ' + (top + 10) + ' L' + q * 50 + ' ' + (top - 42 + Math.abs(q) * 8), k.dark, 7) + E(q * 50, top - 46 + Math.abs(q) * 8, 15, 15, k.dark);
    face = eye(-36, f - 22, 24, 5) + eye(36, f - 22, 24, -5) + P('M-44 ' + (f + 20) + ' H44 Q36 ' + (f + 62) + ' 0 ' + (f + 62) + ' Q-36 ' + (f + 62) + ' -44 ' + (f + 20) + 'Z', '#7b1f33') + '<rect x="-14" y="' + (f + 20) + '" width="28" height="15" fill="#fff"/>';
  } else {
    for (let i = 0; i < 5; i++) { const t = (i - 2) * 30; back += P('M' + (t - 18) + ' ' + (top + 26) + ' L' + t * 1.6 + ' ' + (top - 44 + Math.abs(i - 2) * 12) + ' L' + (t + 18) + ' ' + (top + 26) + 'Z', k.dark); }
    face = eye(0, f - 12, 48, 0) + (o.happy ? line('M-24 ' + (f + 56) + ' q24 20 48 0', '#7b1f33', 9) : E(0, f + 66, 19, 24, '#7b1f33'));
  }
  if (o.mask) face = cut(P('M-86 ' + (f - 78) + ' Q0 ' + (f - 112) + ' 86 ' + (f - 78) + ' Q98 ' + (f + 40) + ' 0 ' + (f + 98) + ' Q-98 ' + (f + 40) + ' -86 ' + (f - 78) + 'Z', '#fffdf6')) + E(-34, f - 26, 19, 13, INK) + E(34, f - 26, 19, 13, INK) + '<text y="' + (f + 66) + '" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="76" fill="#d9503f">?</text>';
  return g('translate(' + x + ' ' + y + ') scale(' + s + ')', '<g class="bob">' + cut(back) + cut(body) + face + '</g>');
};
// in the fog every monster looks the same
ART.hidden = (x, y, s) => { let o = ''; for (let i = 0; i < 13; i++) { const w = 170 - i * 7; o += '<rect x="' + -w + '" y="' + (-i * H - H) + '" width="' + w * 2 + '" height="' + (H + 8) + '" rx="14" fill="#4a5f80"/>'; } return g('translate(' + x + ' ' + y + ') scale(' + s + ')', o + '<g class="blink">' + E(-36, -238, 19, 23, '#ffe9a0') + E(36, -238, 19, 23, '#ffe9a0') + '</g>'); };

// ---------- Students ----------
const SHIRT = ['#e8604c', '#3f7fd0', '#f0ae2e', '#4aa869', '#8c63c9', '#e07a34', '#2fa3a6', '#d95f9d', '#6f8196'], HAIR = ['#3a2a24', '#5a3a28', '#23232d', '#7a4c2c'];
// o.pose: stand, listen, up · o.back: seen from behind · o.mood: happy, tense
ART.kid = function (i, o) {
  o = o || {}; const sh = SHIRT[i % 9], hr = HAIR[i % 4], st = i % 5, skin = '#ffd9b8', up = o.pose === 'up', ls = o.pose === 'listen';
  let b = line(up ? 'M-10 -30 L-20 -12 M10 -30 L22 -22' : 'M-10 -30 V-4 M10 -30 V-4', '#34496b', 13) + line(up ? 'M-23 -9 h-5 M25 -19 h6' : 'M-10 -2 h-5 M10 -2 h5', '#fff', 10);
  const arm = up ? 'M-20 -68 L-40 -104 M20 -68 L40 -104' : ls ? 'M-20 -66 L-42 -72 L-32 -98 M20 -66 L42 -72 L32 -98' : 'M-20 -66 L-32 -40 M20 -66 L32 -40', hands = up ? [40, -108] : ls ? [32, -101] : [33, -36];
  b += line(arm, sh, 13) + (st === 1 || st === 3 ? P('M-18 -78 H18 L34 -24 H-34Z', sh) : '<rect x="-25" y="-79" width="50" height="54" rx="13" fill="' + sh + '"/>');
  let h = '';
  if (st === 1) h += E(-37, -106, 13, 20, hr) + E(37, -106, 13, 20, hr); if (st === 3) h += E(0, -150, 15, 14, hr); if (st === 2) h += '<rect x="-36" y="-118" width="72" height="44" rx="16" fill="' + hr + '"/>';
  h += E(0, -110, 34, 32, o.back ? hr : skin);
  if (!o.back) h += P('M-35 -110 Q-36 -146 0 -146 Q36 -146 35 -110 Q22 -130 0 -127 Q-20 -126 -35 -110Z', hr)
    + (o.mood === 'happy' ? line('M-18 -105 q5 -7 10 0 M8 -105 q5 -7 10 0', INK, 3.5) + P('M-9 -96 h18 q-2 12 -9 12 q-7 0 -9 -12Z', '#a83343') : E(-13, -106, 4, 5.5, INK) + E(13, -106, 4, 5.5, INK) + (o.mood === 'tense' ? E(0, -92, 4, 5, INK) : line('M-6 -93 q6 5 12 0', INK, 3)))
    + E(-22, -96, 5, 3.5, '#ff9f98') + E(22, -96, 5, 3.5, '#ff9f98');
  if (st === 4) h += P('M-36 -114 Q-34 -150 0 -150 Q34 -150 36 -114Z', sh) + E(0, -151, 8, 8, '#fff') + '<rect x="-38" y="-120" width="76" height="12" rx="6" fill="#fff"/>';
  return b + h + E(-hands[0], hands[1], 8, 8, skin) + E(hands[0], hands[1], 8, 8, skin);
};
ART.ghost = () => g('scale(.46)', E(-104, -140, 40, 20, '#fff', ' transform="rotate(28 -104 -140)"') + E(104, -140, 40, 20, '#fff', ' transform="rotate(-28 104 -140)"') + P('M0 -300 Q36 -236 74 -184 Q100 -120 88 0 q-22 -22 -44 0 q-22 22 -44 0 q-22 -22 -44 0 q-22 22 -44 0 Q-100 -120 -74 -184 Q-36 -236 0 -300Z', '#fff', ' opacity=".93"') + E(-28, -148, 10, 14, INK) + E(28, -148, 10, 14, INK) + line('M-14 -120 q14 14 28 0', INK, 6) + E(-52, -124, 12, 8, '#ffb0a8') + E(52, -124, 12, 8, '#ffb0a8'));
const esc = ART.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
ART.tag = (name, y) => { const w = Math.max(56, String(name).length * 21 + 20); return '<g class="tag" transform="translate(0 ' + (y || -172) + ')"><rect x="' + -w / 2 + '" y="-17" width="' + w + '" height="31" rx="8"/><text y="6" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="22" fill="' + INK + '">' + esc(name) + '</text></g>'; };
ART.drops = (x, y) => '<g class="splash">' + [[-46, -20, 13], [-20, -52, 17], [12, -64, 12], [38, -38, 18], [58, -8, 12], [-62, 8, 9]].map(([a, b, r]) => E(x + a, y + b, r * .8, r, '#d8f3f8')).join('') + '</g>';

// ---------- Scenery ----------
const waves = ART.waves = function (y, w, h, col, amp, len, off) { let d = 'M' + (off - len) + ' ' + y; for (let x = off - len; x < w + len; x += len) d += ' q' + len / 4 + ' ' + -amp + ' ' + len / 2 + ' 0 t' + len / 2 + ' 0'; return cut(P(d + ' V' + (h + 40) + ' H-' + len * 2 + 'Z', col)); };
const cloud = (x, y, s) => g('translate(' + x + ' ' + y + ') scale(' + s + ')', cut(P('M-90 26 Q-112 -8 -70 -18 Q-58 -58 -14 -44 Q20 -76 50 -36 Q98 -36 92 26Z', '#fff')));
const SKY = { fog: ['#40577b', '#7f96b3'], day: ['#a9dbe2', '#d3eeea'], gold: ['#ffe3a3', '#fff1cf'], night: ['#2f3f6b', '#4b5c8c'] };
const sky = (w, h, m) => '<rect x="-600" y="-600" width="' + (w + 1200) + '" height="' + (h + 1200) + '" fill="' + SKY[m][0] + '"/>' + cut(P('M0 ' + h * .28 + ' Q' + w * .25 + ' ' + h * .2 + ' ' + w * .5 + ' ' + h * .27 + ' T' + w + ' ' + h * .24 + ' V' + h + ' H0Z', SKY[m][1]));
const island = (fog) => cut(P('M70 760 Q120 560 460 545 Q820 520 1160 545 Q1490 565 1535 770 Q1500 930 800 950 Q110 940 70 760Z', fog ? '#d9c79f' : '#f6dca0')) + cut(P('M190 745 Q240 610 520 595 Q800 575 1090 595 Q1370 615 1412 750 Q1370 850 800 862 Q230 855 190 745Z', fog ? '#79a88a' : '#86c982')) + P('M95 735 q10 -62 70 -58 q55 4 62 62Z', '#8d9bab') + P('M1390 742 q14 -56 66 -52 q58 8 60 60Z', '#8d9bab');
const fogBand = (y, c, off) => cut(P('M-40 ' + y + ' q' + (90 + off) + ' -70 240 -20 q120 -70 270 0 q150 -60 290 -6 q130 -64 280 4 q150 -66 300 0 q140 -40 320 10 V' + (y + 130) + ' H-40Z', c, ' opacity=".86"'));
ART.arcs = (x, y, c, n) => { let o = ''; for (let i = 0; i < n; i++) o += '<circle cx="' + x + '" cy="' + y + '" r="' + (105 + i * 58) + '" fill="none" stroke="' + c + '" stroke-width="9" stroke-dasharray="26 17" style="animation-delay:' + i * .15 + 's"/>'; return '<g class="arcs">' + o + '</g>'; };
// what the attack looks like as it crosses the island
const ATTACK = {
  jump: () => '<g class="tide">' + cut(P('M-60 760 Q0 690 80 705 ' + 'q55 -34 110 0 '.repeat(13) + 'q90 -10 130 60 V790 Q800 835 -60 790Z', '#58c3cf', ' opacity=".93"')) + line('M20 742 ' + 'q27 -20 55 0 t55 0 '.repeat(13), '#eafafa', 9) + '</g>',
  right: () => '<g class="swipe r">' + [0, 1, 2].map((i) => cut(P('M' + (150 + i * 120) + ' 480 Q' + (330 + i * 120) + ' 620 ' + (250 + i * 120) + ' 850 Q' + (440 + i * 120) + ' 640 ' + (150 + i * 120) + ' 480Z', '#ef6a58'))).join('') + '</g>',
  left: () => '<g class="swipe l">' + [[1010, 690, 58], [1190, 780, 74], [1350, 660, 52]].map(([x, y, r]) => cut(E(x, y, r, r, '#ffc94a')) + line('M' + (x - r * .5) + ' ' + (y - r * .2) + ' q' + r * .5 + ' ' + -r * .5 + ' ' + r + ' 0', '#c4791a', 7)).join('') + '</g>',
  duck: () => '<g class="beam">' + cut('<rect x="-40" y="500" width="1700" height="44" rx="20" fill="#a985dd"/>') + '<rect x="-40" y="514" width="1700" height="12" rx="6" fill="#efe4ff"/></g>',
};
// scene: { kind: lobby | fog | act | show | gold, beasts, act }
ART.scene = function (sc) {
  const full = (m) => sky(1600, 900, m);
  if (sc.kind === 'fog') return { back: full('fog') + ART.hidden(300, 560, .9) + ART.hidden(1300, 560, .9) + ART.arcs(800, 330, '#ffe08a', 4) + ART.hidden(800, 570, 1.1) + fogBand(440, '#b4c5d6', 0) + fogBand(500, '#cfdbe5', 60) + waves(585, 1600, 900, '#567a99', 14, 220, 40) + island(true), front: '' };
  if (sc.kind === 'act') return { back: full('day') + waves(430, 1600, 900, '#6cc0c8', 16, 220, 0) + ART.arcs(800, 260, '#f0a92e', 3) + '<g class="rise">' + ART.monster(sc.beasts[0], 800, 590, 1.05) + '</g>' + waves(545, 1600, 900, '#2c8ba0', 16, 240, 60) + island(), front: ATTACK[sc.act]() };
  if (sc.kind === 'gold') { const xs = { 1: [800], 2: [560, 1040], 3: [380, 800, 1220], 4: [270, 640, 990, 1340] }[sc.beasts.length] || []; return { back: full('gold') + cloud(230, 170, 1) + cloud(1370, 150, 1.1) + waves(450, 1600, 900, '#6cc0c8', 16, 220, 0) + sc.beasts.map((b, i) => ART.monster(b, xs[i], 590, .88, { happy: true })).join('') + waves(560, 1600, 900, '#3b9fae', 14, 240, 60) + island(), front: '' }; }
  // lobby and close-ups: one monster rising from the open sea
  const night = sc.kind === 'quiz', x = sc.x || 800;
  return { back: full(night ? 'night' : 'day') + (night || sc.x ? '' : cloud(860, 130, 1)) + waves(520, 1600, 900, night ? '#4f7a9c' : '#6cc0c8', 16, 220, 0) + waves(610, 1600, 900, night ? '#3b6688' : '#4aa9b8', 18, 240, 60) + (sc.beasts && sc.beasts[0] ? (sc.sound ? ART.arcs(x, 420, night ? '#ffe08a' : '#f0a92e', 4) : '') + '<g class="rise">' + ART.monster(sc.beasts[0], x, 790, sc.s || 1.2, sc.look) + '</g>' : '') + waves(752, 1600, 900, night ? '#28506f' : '#2c8ba0', 20, 260, 30), front: '' };
};
ART.meadow = (m) => sky(600, 540, m) + (m === 'fog' ? ART.hidden(440, 390, .8) + fogBand(330, '#cfdbe5', 0) : waves(320, 600, 540, '#4aa9b8', 14, 160, 0)) + cut(P('M-20 420 Q150 370 300 372 Q470 372 620 425 V580 H-20Z', m === 'fog' ? '#79a88a' : '#86c982'));
})();
