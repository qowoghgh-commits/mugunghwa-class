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
  spike: { name: '뾰족이', c: ['#86bf55', '#71aa42'], dark: '#44722a', act: 'shield' },
  shout: { name: '왕입이', c: ['#f08bb4', '#e2719f'], dark: '#a83d6c', act: 'ears' },
  wing: { name: '펄럭이', c: ['#f4ead5', '#e6d8ba'], dark: '#a98f63', act: 'right' },
  fin: { name: '첨벙이', c: ['#4f92dd', '#3c7dc8'], dark: '#24528c', act: 'jump' },
  tongue: { name: '메롱이', c: ['#f79a4b', '#e98433'], dark: '#a9551a', act: 'left' },
  tri: { name: '세눈이', c: ['#6f7fd0', '#5b6abb'], dark: '#363f80', act: 'duck' },
  stone: { name: '단단이', c: ['#b09a85', '#9c8570'], dark: '#665240', act: 'shield' },
  curl: { name: '곱슬이', c: ['#cf79d6', '#bb62c3'], dark: '#7c347f', act: 'ears' },
};
ART.ORDER = Object.keys(KINDS);      // the first six use six different moves, and so do the last six
const ACTS = ART.ACTS = { left: { t: '왼쪽', i: '←' }, jump: { t: '점프', i: '↑' }, right: { t: '오른쪽', i: '→' }, shield: { t: '방패', i: '', block: true }, duck: { t: '납작', i: '↓' }, ears: { t: '귀 막기', i: '', block: true } };
ART.actText = (a) => (ACTS[a].i + ' ' + ACTS[a].t).trim();
const ico = (body) => '<svg class="ico" viewBox="0 0 48 48" aria-hidden="true">' + body + '</svg>';
const arrow = (r) => '<path d="M24 41V9M10 23 24 9l14 14" fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" transform="rotate(' + r + ' 24 24)"/>';
const ICON = {
  left: arrow(-90), right: arrow(90), jump: arrow(0), duck: arrow(180),
  shield: '<path d="M24 4 41 10v13c0 11-7 18-17 22C14 41 7 34 7 23V10Z" fill="#b9854f" stroke="currentColor" stroke-width="3"/><path d="M24 12v24M14 21h20" stroke="#fff3d6" stroke-width="5" stroke-linecap="round"/>',
  ears: '<path d="M9 27a15 17 0 0 1 30 0" fill="none" stroke="currentColor" stroke-width="5"/><rect x="3" y="24" width="12" height="18" rx="6" fill="#d0463a"/><rect x="33" y="24" width="12" height="18" rx="6" fill="#d0463a"/>',
  ball: '<path d="M24 5q15 14 15 25a15 14 0 0 1-30 0Q9 19 24 5Z" fill="#4aa5e0"/><path d="M16 30q0 7 7 8" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round"/>',
  shell: '<path d="M5 25a19 19 0 0 1 38 0L30 40H18Z" fill="#f3a57d"/><path d="M24 38V9M20 38 11 15M28 38l9-23" stroke="#b4573a" stroke-width="3" stroke-linecap="round"/>',
  echo: '<path d="M5 18h10L29 8v32L15 30H5Z" fill="#d0463a"/><path d="M34 17q5 7 0 14M39 11q9 13 0 26" fill="none" stroke="#d0463a" stroke-width="4" stroke-linecap="round"/>',
  sand: '<path d="M4 41V25h7v-6h7v6h12v-6h7v6h7v16Z" fill="#e2b964"/><path d="M20 41V33a4 4 0 0 1 8 0v8Z" fill="#a97f33"/>',
  rock: '<path d="M4 40V29h18v11ZM25 40V29h19v11ZM11 27V15h25v12Z" fill="#8391a3" stroke="#56657a" stroke-width="2.5" stroke-linejoin="round"/>',
  coral: '<path d="M24 44V12M24 32 11 24V11M24 27l13-6V9M11 17l-6-4M37 15l6-4" fill="none" stroke="#e0607a" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
};
ART.icon = (k) => ico(ICON[k]);
// what points buy. v: how strong it is
const ITEMS = ART.ITEMS = {
  ball: { t: '물풍선', c: 2, v: 2, hit: true }, shell: { t: '조개 대포', c: 4, v: 5, hit: true }, echo: { t: '메아리 대포', c: 6, v: 8, hit: true },
  sand: { t: '모래벽', c: 2, v: 2 }, rock: { t: '바위벽', c: 4, v: 5 }, coral: { t: '산호벽', c: 6, v: 0 },
};
// a basket is a list like "ball,ball,sand"; whatever the points cannot pay for is left out
ART.basket = (list, pts) => { const n = {}; let left = pts || 0, all = 0; for (const k of String(list || '').slice(0, 400).split(',')) { if (!Object.prototype.hasOwnProperty.call(ITEMS, k) || ITEMS[k].c > left) continue; left -= ITEMS[k].c; n[k] = (n[k] || 0) + 1; all++; } return { n, left, all }; };
ART.LOOKS = 180;

const at = (env, t) => { const x = Math.max(0, Math.min(1, t)) * (env.length - 1), i = Math.min(env.length - 2, x | 0), f = x - i, k = f * f * (3 - 2 * f); return env[i] * (1 - k) + env[i + 1] * k; };
const g = (tf, body, extra) => '<g transform="' + tf + '"' + (extra || '') + '>' + body + '</g>';
const P = (d, fill, extra) => '<path d="' + d + '" fill="' + fill + '"' + (extra || '') + '/>';
const E = (x, y, rx, ry, fill, extra) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + rx + '" ry="' + ry + '" fill="' + fill + '"' + (extra || '') + '/>';
const line = (d, c, w) => '<path d="' + d + '" fill="none" stroke="' + c + '" stroke-width="' + w + '" stroke-linecap="round" stroke-linejoin="round"/>';
const cut = (body) => '<g filter="url(#cut)">' + body + '</g>';
ART.defs = '<defs><filter id="cut" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="5" stdDeviation="3" flood-color="#14233c" flood-opacity=".3"/></filter><clipPath id="halfL"><rect x="-400" y="-900" width="400" height="1000"/></clipPath><clipPath id="halfR"><rect x="0" y="-900" width="400" height="1000"/></clipPath></defs>';
ART.svg = (w, h, body, cls) => '<svg viewBox="0 0 ' + w + ' ' + h + '"' + (cls ? ' class="' + cls + '"' : '') + ' preserveAspectRatio="xMidYMid slice" aria-hidden="true">' + ART.defs + body + '</svg>';
ART.wave = (b) => { const c = KINDS[b.kind].c; let o = ''; for (let i = 0; i < b.n; i++) { const v = at(b.env, i / (b.n - 1)) / 1.7 * 42, w = 204 / b.n; o += '<rect x="' + (i * w + 1.5) + '" y="' + (22 - v / 2) + '" width="' + (w - 3) + '" height="' + v + '" rx="3" fill="' + c[i % 2] + '"/>'; } return '<svg viewBox="0 0 204 44" preserveAspectRatio="none" aria-hidden="true">' + o + '</svg>'; };

// ---------- A monster is the recording stood on end: every strip of paper is one bar of the sound ----------
// b: { env, n, kind } · o: { happy, mask }
ART.monster = function (b, x, y, s, o) {
  o = o || {}; const k = KINDS[b.kind], fi = Math.round(b.n * (o.face || (b.kind === 'horn' ? .74 : .64))), room = { roar: 1.15, horn: .72, grin: .85, eye: .95, spike: .85, shout: 1, wing: .8, fin: 1.05, tongue: .9, tri: 1, stone: 1.05, curl: .85 }[b.kind];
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
  } else if (b.kind === 'spike') {
    for (let i = 2; i < b.n; i += 2) for (const q of [-1, 1]) back += P('M' + q * (W(i) - 14) + ' ' + (Y(i) + 16) + ' L' + q * (W(i) + 40) + ' ' + (Y(i) - 22) + ' L' + q * (W(i) - 14) + ' ' + (Y(i) - 26) + 'Z', k.dark);
    back += P('M-24 ' + (top + 16) + ' L0 ' + (top - 56) + ' L24 ' + (top + 16) + 'Z', k.dark);
    face = eye(-34, f - 26, 21, 5) + eye(34, f - 26, 21, -5) + (o.happy ? line('M-34 ' + (f + 22) + ' q34 34 68 0', '#33531d', 9) : line('M-60 ' + (f - 60) + ' L-18 ' + (f - 44) + ' M60 ' + (f - 60) + ' L18 ' + (f - 44), INK, 9) + line('M-48 ' + (f + 30) + ' l16 -15 l16 17 l16 -17 l16 17 l16 -17 l16 15', '#33531d', 9));
  } else if (b.kind === 'shout') {
    for (const q of [-1, 0, 1]) back += E(q * 34, top - 8 - (q ? 0 : 14), 24, 34, k.dark, ' transform="rotate(' + q * 26 + ' ' + q * 34 + ' ' + top + ')"');
    face = eye(-34, f - 66, 19, 4) + eye(34, f - 66, 19, -4) + E(0, f + 20, 66, 60, '#7b1f33') + E(0, f + 52, 38, 24, '#f0647a') + '<rect x="-34" y="' + (f - 38) + '" width="68" height="16" rx="5" fill="#fff"/>';
  } else if (b.kind === 'wing') {
    for (const q of [-1, 1]) back += P('M' + q * 50 + ' ' + (f + 4) + ' Q' + q * 120 + ' ' + (f - 120) + ' ' + q * 200 + ' ' + (f - 74) + ' Q' + q * 202 + ' ' + (f - 20) + ' ' + q * 176 + ' ' + (f + 2) + ' Q' + q * 170 + ' ' + (f + 36) + ' ' + q * 140 + ' ' + (f + 40) + ' Q' + q * 120 + ' ' + (f + 74) + ' ' + q * 50 + ' ' + (f + 66) + 'Z', k.dark);
    back += line('M0 ' + (top + 10) + ' q-6 -34 -30 -44 M0 ' + (top + 10) + ' q2 -36 24 -52', k.dark, 11);
    face = eye(-34, f - 30, 25, 5) + eye(34, f - 30, 25, -5) + P('M-26 ' + (f + 2) + ' H26 L0 ' + (f + 50) + 'Z', '#ef8a35') + line('M-20 ' + (f + 14) + ' H20', '#a9551a', 5);
  } else if (b.kind === 'fin') {
    back += P('M-34 ' + (top + 18) + ' Q-20 ' + (top - 66) + ' 62 ' + (top - 74) + ' Q34 ' + (top - 24) + ' 44 ' + (top + 18) + 'Z', k.dark); for (const q of [-1, 1]) back += P('M' + q * 64 + ' ' + (f - 4) + ' L' + q * 160 + ' ' + (f - 40) + ' Q' + q * 138 + ' ' + (f + 14) + ' ' + q * 152 + ' ' + (f + 48) + ' L' + q * 64 + ' ' + (f + 50) + 'Z', k.dark);
    face = eye(-48, f - 30, 24, 7) + eye(48, f - 30, 24, -7) + line(o.happy ? 'M-52 ' + (f + 24) + ' q52 40 104 0' : 'M-52 ' + (f + 40) + ' q52 -30 104 0', '#173a66', 9) + E(-20, f + 2, 4, 5, k.dark) + E(20, f + 2, 4, 5, k.dark);
  } else if (b.kind === 'tongue') {
    for (const q of [-1, 1]) back += E(q * 78, f - 70, 26, 62, k.dark, ' transform="rotate(' + q * -24 + ' ' + q * 78 + ' ' + (f - 70) + ')"');
    face = eye(-38, f - 36, 30, 5) + eye(38, f - 30, 20, -4) + P('M-52 ' + (f + 10) + ' H52 Q44 ' + (f + 46) + ' 0 ' + (f + 46) + ' Q-44 ' + (f + 46) + ' -52 ' + (f + 10) + 'Z', '#7b1f33') + P('M-10 ' + (f + 28) + ' H36 V' + (f + 74) + ' a23 23 0 0 1 -46 0Z', '#ff7f95') + line('M13 ' + (f + 36) + ' V' + (f + 72), '#d94d6b', 5);
  } else if (b.kind === 'tri') {
    for (const q of [-1, 1]) back += line('M' + q * 34 + ' ' + (top + 14) + ' Q' + q * 66 + ' ' + (top - 8) + ' ' + q * 54 + ' ' + (top - 46), k.dark, 20);
    face = eye(-48, f - 14, 23, 5) + eye(48, f - 14, 23, -5) + eye(0, f - 56, 27, 0) + (o.happy ? line('M-34 ' + (f + 38) + ' q34 30 68 0', '#20264f', 9) : P('M-40 ' + (f + 56) + ' Q0 ' + (f + 8) + ' 40 ' + (f + 56) + 'Z', '#20264f') + P('M-22 ' + (f + 56) + ' l9 -18 l9 18Z M4 ' + (f + 56) + ' l9 -18 l9 18Z', '#fff'));
  } else if (b.kind === 'stone') {
    back += P('M-70 ' + (top + 26) + ' L-56 ' + (top - 26) + ' L-14 ' + (top - 12) + ' L6 ' + (top - 46) + ' L48 ' + (top - 30) + ' L70 ' + (top + 26) + 'Z', k.dark);
    face = eye(-38, f - 22, 21, 4) + eye(38, f - 22, 21, -4) + (o.happy ? '' : '<rect x="-68" y="' + (f - 58) + '" width="136" height="20" rx="8" fill="' + k.dark + '"/>') + '<rect x="-46" y="' + (f + 16) + '" width="92" height="38" rx="9" fill="#4a392b"/>' + [-32, -8, 16].map((q) => '<rect x="' + q + '" y="' + (f + 20) + '" width="17" height="14" rx="3" fill="#fff"/>').join('') + line('M-60 ' + (f + 96) + ' l22 14 l-8 20 M56 ' + (f + 84) + ' l-16 18 l12 14', k.dark, 6);
  } else if (b.kind === 'curl') {
    for (const [q, h, r] of [[-62, 24, 26], [-44, -12, 28], [-6, -30, 32], [36, -16, 29], [62, 20, 26]]) back += E(q, top + h, r, r, k.dark) + line('M' + (q - r * .4) + ' ' + (top + h) + ' a' + r * .4 + ' ' + r * .4 + ' 0 1 1 ' + r * .5 + ' ' + r * .4, k.c[0], 5);
    face = eye(-34, f - 24, 23, 4) + eye(34, f - 24, 23, -4) + line('M-54 ' + (f - 46) + ' l-14 -8 M-46 ' + (f - 54) + ' l-8 -14 M54 ' + (f - 46) + ' l14 -8 M46 ' + (f - 54) + ' l8 -14', INK, 6) + (o.happy ? line('M-24 ' + (f + 22) + ' q24 24 48 0', '#5a1f5d', 9) : E(0, f + 34, 24, 28, '#5a1f5d') + E(0, f + 48, 13, 11, '#f0647a'));
  } else {
    for (let i = 0; i < 5; i++) { const t = (i - 2) * 30; back += P('M' + (t - 18) + ' ' + (top + 26) + ' L' + t * 1.6 + ' ' + (top - 44 + Math.abs(i - 2) * 12) + ' L' + (t + 18) + ' ' + (top + 26) + 'Z', k.dark); }
    face = eye(0, f - 12, 48, 0) + (o.happy ? line('M-24 ' + (f + 56) + ' q24 20 48 0', '#7b1f33', 9) : E(0, f + 66, 19, 24, '#7b1f33'));
  }
  if (o.mask) face = cut(P('M-86 ' + (f - 78) + ' Q0 ' + (f - 112) + ' 86 ' + (f - 78) + ' Q98 ' + (f + 40) + ' 0 ' + (f + 98) + ' Q-98 ' + (f + 40) + ' -86 ' + (f - 78) + 'Z', '#fffdf6')) + E(-34, f - 26, 19, 13, INK) + E(34, f - 26, 19, 13, INK) + '<text y="' + (f + 66) + '" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="76" fill="#d9503f">?</text>';
  return g('translate(' + x + ' ' + y + ') scale(' + s + ')', '<g class="bob">' + cut(back) + cut(body) + face + '</g>');
};
// two voices, one body: the left half of one monster and the right half of the other
ART.merged = function (a, b, x, y, s, o) {
  const n = Math.max(a.n, b.n), env = a.env.map((v, i) => (v + b.env[i]) / 2), half = (m, id) => '<g clip-path="url(#' + id + ')">' + ART.monster(Object.assign({}, m, { n, env }), 0, 0, 1, Object.assign({ face: .66 }, o)) + '</g>';
  return g('translate(' + x + ' ' + y + ') scale(' + s + ')', half(a, 'halfL') + half(b, 'halfR'));
};
// in the fog every monster looks the same
ART.hidden = (x, y, s) => { let o = ''; for (let i = 0; i < 13; i++) { const w = 170 - i * 7; o += '<rect x="' + -w + '" y="' + (-i * H - H) + '" width="' + w * 2 + '" height="' + (H + 8) + '" rx="14" fill="#4a5f80"/>'; } return g('translate(' + x + ' ' + y + ') scale(' + s + ')', o + '<g class="blink">' + E(-36, -238, 19, 23, '#ffe9a0') + E(36, -238, 19, 23, '#ffe9a0') + '</g>'); };

// ---------- Students ----------
const SHIRT = ['#e8604c', '#3f7fd0', '#f0ae2e', '#4aa869', '#8c63c9', '#e07a34', '#2fa3a6', '#d95f9d', '#6f8196'], HAIR = ['#3a2a24', '#5a3a28', '#23232d', '#7a4c2c'];
// o.pose: stand, listen, up, shield, ears · o.back: seen from behind · o.mood: happy, tense
ART.kid = function (i, o) {
  o = o || {}; const sh = SHIRT[i % 9], hr = HAIR[i % 4], st = i % 5, skin = '#ffd9b8', sh2 = o.pose === 'shield', up = o.pose === 'up' || sh2, ls = o.pose === 'listen' || o.pose === 'ears';
  let b = line(up && !sh2 ? 'M-10 -30 L-20 -12 M10 -30 L22 -22' : 'M-10 -30 V-4 M10 -30 V-4', '#34496b', 13) + line(up && !sh2 ? 'M-23 -9 h-5 M25 -19 h6' : 'M-10 -2 h-5 M10 -2 h5', '#fff', 10);
  const arm = up ? 'M-20 -68 L-40 -104 M20 -68 L40 -104' : ls ? 'M-20 -66 L-42 -72 L-32 -98 M20 -66 L42 -72 L32 -98' : 'M-20 -66 L-32 -40 M20 -66 L32 -40', hands = up ? [40, -108] : ls ? [32, -101] : [33, -36];
  b += line(arm, sh, 13) + (st === 1 || st === 3 ? P('M-18 -78 H18 L34 -24 H-34Z', sh) : '<rect x="-25" y="-79" width="50" height="54" rx="13" fill="' + sh + '"/>');
  let h = '';
  if (st === 1) h += E(-37, -106, 13, 20, hr) + E(37, -106, 13, 20, hr); if (st === 3) h += E(0, -150, 15, 14, hr); if (st === 2) h += '<rect x="-36" y="-118" width="72" height="44" rx="16" fill="' + hr + '"/>';
  h += E(0, -110, 34, 32, o.back ? hr : skin);
  if (!o.back) h += P('M-35 -110 Q-36 -146 0 -146 Q36 -146 35 -110 Q22 -130 0 -127 Q-20 -126 -35 -110Z', hr)
    + (o.mood === 'happy' ? line('M-18 -105 q5 -7 10 0 M8 -105 q5 -7 10 0', INK, 3.5) + P('M-9 -96 h18 q-2 12 -9 12 q-7 0 -9 -12Z', '#a83343') : E(-13, -106, 4, 5.5, INK) + E(13, -106, 4, 5.5, INK) + (o.mood === 'tense' ? E(0, -92, 4, 5, INK) : line('M-6 -93 q6 5 12 0', INK, 3)))
    + E(-22, -96, 5, 3.5, '#ff9f98') + E(22, -96, 5, 3.5, '#ff9f98');
  if (st === 4) h += P('M-36 -114 Q-34 -150 0 -150 Q34 -150 36 -114Z', sh) + E(0, -151, 8, 8, '#fff') + '<rect x="-38" y="-120" width="76" height="12" rx="6" fill="#fff"/>';
  if (o.pose === 'ears') h += line('M-38 -112 Q-38 -156 0 -156 Q38 -156 38 -112', INK, 7) + '<rect x="-52" y="-124" width="22" height="38" rx="11" fill="#ffd15a"/><rect x="30" y="-124" width="22" height="38" rx="11" fill="#ffd15a"/>';
  const top = sh2 ? E(0, -152, 66, 25, '#8a5f34') + E(0, -157, 66, 24, '#b9854f') + E(0, -158, 46, 15, '#d8a870') + E(0, -159, 13, 6, '#fff3d6') : '';
  return b + h + E(-hands[0], hands[1], 8, 8, skin) + E(hands[0], hands[1], 8, 8, skin) + top;
};
const esc = ART.esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
ART.tag = (name, y) => { const w = Math.max(56, String(name).length * 21 + 20); return '<g class="tag" transform="translate(0 ' + (y || -172) + ')"><rect x="' + -w / 2 + '" y="-17" width="' + w + '" height="31" rx="8"/><text y="6" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="22" fill="' + INK + '">' + esc(name) + '</text></g>'; };
ART.drops = (x, y) => '<g class="splash">' + [[-46, -20, 13], [-20, -52, 17], [12, -64, 12], [38, -38, 18], [58, -8, 12], [-62, 8, 9]].map(([a, b, r]) => E(x + a, y + b, r * .8, r, '#d8f3f8')).join('') + '</g>';

// ---------- Scenery ----------
const waves = ART.waves = function (y, w, h, col, amp, len, off) { let d = 'M' + (off - len) + ' ' + y; for (let x = off - len; x < w + len; x += len) d += ' q' + len / 4 + ' ' + -amp + ' ' + len / 2 + ' 0 t' + len / 2 + ' 0'; return cut(P(d + ' V' + (h + 40) + ' H-' + len * 2 + 'Z', col)); };
const cloud = (x, y, s) => g('translate(' + x + ' ' + y + ') scale(' + s + ')', cut(P('M-90 26 Q-112 -8 -70 -18 Q-58 -58 -14 -44 Q20 -76 50 -36 Q98 -36 92 26Z', '#fff')));
const SKY = { fog: ['#40577b', '#7f96b3'], day: ['#a9dbe2', '#d3eeea'], gold: ['#ffe3a3', '#fff1cf'], night: ['#2f3f6b', '#4b5c8c'] };
const sky = (w, h, m) => '<rect x="-600" y="-4000" width="' + (w + 1200) + '" height="' + (h + 4600) + '" fill="' + SKY[m][0] + '"/>' + cut(P('M0 ' + h * .28 + ' Q' + w * .25 + ' ' + h * .2 + ' ' + w * .5 + ' ' + h * .27 + ' T' + w + ' ' + h * .24 + ' V' + h + ' H0Z', SKY[m][1]));
const island = (fog) => cut(P('M70 760 Q120 560 460 545 Q820 520 1160 545 Q1490 565 1535 770 Q1500 930 800 950 Q110 940 70 760Z', fog ? '#d9c79f' : '#f6dca0')) + cut(P('M190 745 Q240 610 520 595 Q800 575 1090 595 Q1370 615 1412 750 Q1370 850 800 862 Q230 855 190 745Z', fog ? '#79a88a' : '#86c982')) + P('M95 735 q10 -62 70 -58 q55 4 62 62Z', '#8d9bab') + P('M1390 742 q14 -56 66 -52 q58 8 60 60Z', '#8d9bab');
const fogBand = (y, c, off) => cut(P('M-40 ' + y + ' q' + (90 + off) + ' -70 240 -20 q120 -70 270 0 q150 -60 290 -6 q130 -64 280 4 q150 -66 300 0 q140 -40 320 10 V' + (y + 130) + ' H-40Z', c, ' opacity=".86"'));
ART.arcs = (x, y, c, n) => { let o = ''; for (let i = 0; i < n; i++) o += '<circle cx="' + x + '" cy="' + y + '" r="' + (105 + i * 58) + '" fill="none" stroke="' + c + '" stroke-width="9" stroke-dasharray="26 17" style="animation-delay:' + i * .15 + 's"/>'; return '<g class="arcs">' + o + '</g>'; };
// the wall stands on the far rim of the island. w: { bricks: 0-14, rocky: 0-1, coral: finished coral walls }
ART.wall = function (w) {
  if (!w) return ''; let o = ''; const rim = (x) => 566 + Math.pow((x - 800) / 610, 2) * 74, mid = [6, 7, 5, 8, 4, 9, 3, 10, 2, 11, 1, 12, 0, 13];
  mid.slice(0, w.bricks).sort((a, b) => a - b).forEach((i) => { const x = 194 + i * 93, y = rim(x), rock = (i * 5 % 14) / 14 < w.rocky; o += rock ? P('M' + (x - 48) + ' ' + (y + 28) + ' L' + (x - 42) + ' ' + (y - 30) + ' L' + (x - 12) + ' ' + (y - 56) + ' L' + (x + 34) + ' ' + (y - 46) + ' L' + (x + 48) + ' ' + (y + 28) + 'Z', i % 2 ? '#8391a3' : '#75849a') : P('M' + (x - 47) + ' ' + (y + 28) + ' V' + (y - 24) + ' h20 v-16 h20 v16 h16 v-16 h20 v16 h18 V' + (y + 28) + 'Z', i % 2 ? '#e2b964' : '#d6a94f'); });
  for (let i = 0; i < Math.min(6, w.coral); i++) { const x = 800 + (i % 2 ? 1 : -1) * (Math.floor(i / 2) * 200 + 110), y = rim(x) + 26; o += line('M' + x + ' ' + y + ' v-96 M' + x + ' ' + (y - 34) + ' l-34 -22 v-36 M' + x + ' ' + (y - 46) + ' l32 -18 v-38', i % 2 ? '#e0607a' : '#ee7f6d', 17); }
  return o ? cut(o) : '';
};
const xsFor = (n) => ({ 1: [800], 2: [560, 1040], 3: [380, 800, 1220], 4: [270, 625, 975, 1330] }[n] || []);
// everything the class throws, landing on the monsters
ART.shots = function (n, count) {
  const xs = xsFor(count); let o = '', k = 0;
  for (const [id, most, size] of [['ball', 12, 1.7], ['shell', 9, 2], ['echo', 5, 2.8]]) for (let i = 0; i < Math.min(most, n[id] || 0); i++, k++) { const x = xs[k % xs.length] + ((k * 37) % 110 - 55), y = 430 - (k * 53) % 130; o += '<g transform="translate(' + x + ' ' + y + ') scale(' + size + ')"><g class="shot" style="animation-delay:' + (k * .09).toFixed(2) + 's"><g transform="translate(-24 -24)">' + ICON[id] + '</g></g></g>'; }
  return o;
};
// the choir cannon: a paper horn in the middle of the island, and one flying note for every voice
const NOTE = ['#d0463a', '#f0ae2e', '#4aa869', '#8c63c9', '#d95f9d', '#3f7fd0'];
ART.cannon = () => '<g transform="translate(800 850)"><g id="cannon" class="cannon">' + cut(P('M-46 0 L-34 -120 Q-60 -210 -150 -262 Q0 -318 150 -262 Q60 -210 34 -120 L46 0Z', '#ffc94a') + P('M-46 0 L-42 -40 H42 L46 0Z', '#c4791a') + P('M-37 -92 L-34 -124 H34 L37 -92Z', '#c4791a')) + E(0, -262, 150, 36, '#c4791a') + E(0, -260, 122, 25, '#7b3f12') + '</g></g>';
ART.notes = (names) => { const per = Math.min(8, Math.max(4, Math.ceil(names.length / 3))), gap = 1400 / per; return names.map((n, i) => { const r = Math.floor(i / per), inRow = Math.min(per, names.length - r * per), x = 800 + (i % per - (inRow - 1) / 2) * gap + (r % 2 ? .2 : -.2) * gap, y = 270 + r * 84, c = NOTE[i % 6], w = Math.max(74, n.length * 30 + 34); return '<g transform="translate(' + x + ' ' + y + ')"><g class="note" style="animation-delay:' + (i * 2 / names.length).toFixed(2) + 's;--dx:' + (800 - x) + 'px;--dy:' + (590 - y) + 'px">' + cut('<rect x="' + -w / 2 + '" y="-26" width="' + w + '" height="50" rx="25" fill="' + c + '"/>') + line('M' + (w / 2 - 16) + ' -20 v-52 q18 4 20 24', c, 8) + '<text y="10" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="32" fill="#fff">' + esc(n) + '</text></g></g>'; }).join(''); };
// ---------- The voice bomb: a small ball of the same paper strips as the monsters ----------
// mood: 0 calm, 1 worried, 2 about to burst
ART.bomb = function (kind, mood) {
  const c = KINDS[kind].c, d = KINDS[kind].dark; let o = line('M0 -44 q6 -26 26 -24', d, 8) + P('M30 -88 l6 13 14 -3 -8 12 9 11 -14 0 -7 13 -6 -13 -14 -1 9 -11 -5 -13 13 3Z', '#ffb02e');
  [[30, -46], [44, -28], [48, -10], [44, 8], [30, 26]].forEach(([w, y], i) => { o += '<rect x="' + -w + '" y="' + y + '" width="' + w * 2 + '" height="22" rx="10" fill="' + c[i % 2] + '"/>'; });
  const e = (x) => E(x, -12, 12, 12, '#fff') + E(x, -10, mood > 1 ? 4 : 6, mood > 1 ? 4 : 6, INK);
  return cut(o) + e(-17) + e(17) + (mood < 1 ? line('M-13 12 q13 13 26 0', INK, 6) : mood < 2 ? E(0, 17, 8, 9, '#7b1f33') : '<rect x="-19" y="9" width="38" height="17" rx="6" fill="#7b1f33"/>' + line('M-15 11 l6 10 6 -10 6 10 6 -10 6 10', '#fff', 4));
};
const word = (t, y, size, fill) => '<text y="' + y + '" text-anchor="middle" font-family="Jua,Malgun Gothic,sans-serif" font-size="' + size + '" fill="' + fill + '">' + esc(t) + '</text>';
ART.bang = function (text, color) { let d = ''; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, r = i % 2 ? 78 : 118 + i * 37 % 26; d += (i ? 'L' : 'M') + (Math.cos(a) * r * 1.25).toFixed(1) + ' ' + (Math.sin(a) * r).toFixed(1); } return '<g class="bang">' + cut(P(d + 'Z', color)) + word(text, 18, text.length > 2 ? 42 : 66, '#fff') + '</g>'; };
ART.bubble = (text) => '<g class="bang">' + cut('<rect x="' + -(text.length * 16 + 16) + '" y="-27" width="' + (text.length * 32 + 32) + '" height="50" rx="25" fill="#fffdf6"/>') + word(text, 9, 31, INK) + '</g>';
ART.face = (look) => '<svg class="face" viewBox="-46 -160 92 92" aria-hidden="true">' + ART.kid(look, { mood: 'happy' }) + '</svg>';
// what the attack looks like as it crosses the island
const ATTACK = {
  jump: (c) => '<g class="tide">' + cut(P('M-60 760 Q0 690 80 705 ' + 'q55 -34 110 0 '.repeat(13) + 'q90 -10 130 60 V790 Q800 835 -60 790Z', c || '#58c3cf', ' opacity=".93"')) + line('M20 742 ' + 'q27 -20 55 0 t55 0 '.repeat(13), '#eafafa', 9) + '</g>',
  right: (c) => '<g class="swipe r">' + [0, 1, 2].map((i) => cut(P('M' + (150 + i * 120) + ' 480 Q' + (330 + i * 120) + ' 620 ' + (250 + i * 120) + ' 850 Q' + (440 + i * 120) + ' 640 ' + (150 + i * 120) + ' 480Z', c))).join('') + '</g>',
  left: (c, d) => '<g class="swipe l">' + [[1010, 690, 58], [1190, 780, 74], [1350, 660, 52]].map(([x, y, r]) => cut(E(x, y, r, r, c)) + line('M' + (x - r * .5) + ' ' + (y - r * .2) + ' q' + r * .5 + ' ' + -r * .5 + ' ' + r + ' 0', d, 7)).join('') + '</g>',
  shield: (c, d) => '<g class="hail">' + [[180, 520, 26], [330, 470, 34], [470, 540, 24], [620, 480, 30], [760, 530, 36], [900, 470, 26], [1030, 535, 32], [1180, 480, 24], [1310, 530, 34], [1440, 490, 27]].map(([x, y, r]) => cut(P('M' + (x - r) + ' ' + (y - r * .3) + ' L' + x + ' ' + (y - r) + ' L' + (x + r) + ' ' + (y - r * .4) + ' L' + (x + r * .7) + ' ' + (y + r * .8) + ' L' + (x - r * .6) + ' ' + (y + r) + 'Z', c)) + line('M' + x + ' ' + (y - r - 16) + ' v-46', d, 6)).join('') + '</g>',
  ears: (c, d) => '<g class="boom">' + [230, 400, 570, 740].map((r, i) => '<circle cx="800" cy="400" r="' + r + '" fill="none" stroke="' + (i % 2 ? d : c) + '" stroke-width="' + (22 - i * 3) + '" opacity="' + (.85 - i * .13) + '"/>').join('') + '</g>',
  duck: (c) => '<g class="beam">' + cut('<rect x="-40" y="500" width="1700" height="44" rx="20" fill="' + c + '"/>') + '<rect x="-40" y="514" width="1700" height="12" rx="6" fill="#efe4ff"/></g>',
};
// scene: { kind: lobby | fog | act | battle | quiz | gold, beasts, act, wall }
ART.scene = function (sc) {
  const full = (m) => sky(1600, 900, m);
  if (sc.kind === 'fog') return { back: full('fog') + ART.hidden(300, 560, .9) + ART.hidden(1300, 560, .9) + ART.arcs(800, 330, '#ffe08a', 4) + ART.hidden(800, 570, 1.1) + fogBand(440, '#b4c5d6', 0) + fogBand(500, '#cfdbe5', 60) + waves(585, 1600, 900, '#567a99', 14, 220, 40) + island(true) + ART.wall(sc.wall), front: '' };
  if (sc.kind === 'act') return { back: full('day') + waves(430, 1600, 900, '#6cc0c8', 16, 220, 0) + ART.arcs(800, 260, '#f0a92e', 3) + '<g class="rise">' + ART.monster(sc.beasts[0], 800, 590, 1.05) + '</g>' + waves(545, 1600, 900, '#2c8ba0', 16, 240, 60) + island() + ART.wall(sc.wall), front: ATTACK[sc.act](sc.act === 'jump' ? '#58c3cf' : KINDS[sc.beasts[0].kind].c[1], KINDS[sc.beasts[0].kind].dark) };
  if (sc.kind === 'battle') { const xs = xsFor(sc.beasts.length); return { back: full('day') + waves(450, 1600, 900, '#6cc0c8', 16, 220, 0) + sc.beasts.map((b, i) => ART.monster(b, xs[i], 580, .72, { happy: sc.happy })).join('') + waves(552, 1600, 900, '#2c8ba0', 14, 240, 60) + island() + ART.wall(sc.wall), front: sc.cannon ? ART.cannon() + (sc.notes ? ART.notes(sc.notes) : '') : sc.shots ? ART.shots(sc.shots, sc.beasts.length) : sc.tide ? ATTACK.jump() : '' }; }
  if (sc.kind === 'gold') { const xs = xsFor(sc.beasts.length); return { back: full('gold') + cloud(230, 170, 1) + cloud(1370, 150, 1.1) + waves(450, 1600, 900, '#6cc0c8', 16, 220, 0) + sc.beasts.map((b, i) => ART.monster(b, xs[i], 590, .76, { happy: true })).join('') + waves(560, 1600, 900, '#3b9fae', 14, 240, 60) + island() + ART.wall(sc.wall), front: '' }; }
  // lobby and close-ups: one monster rising from the open sea
  const night = sc.kind === 'quiz', x = sc.x || 800;
  return { back: full(night ? 'night' : 'day') + waves(520, 1600, 900, night ? '#4f7a9c' : '#6cc0c8', 16, 220, 0) + waves(610, 1600, 900, night ? '#3b6688' : '#4aa9b8', 18, 240, 60) + (sc.beasts && sc.beasts[0] ? (sc.sound ? ART.arcs(x, 420, night ? '#ffe08a' : '#f0a92e', 4) : '') + '<g class="rise">' + (night && sc.beasts[1] ? ART.merged(sc.beasts[0], sc.beasts[1], x, 790, sc.s, sc.look) : ART.monster(sc.beasts[0], x, 790, sc.s || 1.2, sc.look)) + '</g>' : '') + waves(752, 1600, 900, night ? '#28506f' : '#2c8ba0', 20, 260, 30), front: '' };
};
ART.meadow = (m) => sky(600, 540, m) + (m === 'fog' ? ART.hidden(440, 390, .8) + fogBand(330, '#cfdbe5', 0) : waves(320, 600, 540, '#4aa9b8', 14, 160, 0)) + cut(P('M-20 420 Q150 370 300 372 Q470 372 620 425 V580 H-20Z', m === 'fog' ? '#79a88a' : '#86c982'));
})();
