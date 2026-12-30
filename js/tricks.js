// How the 술래 tries to fool everyone (teacher screen only).
// plan() decides one turn: how the chant is said and what happens after it.
(function () {
'use strict';
const T = window.TRICKS = {};
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
const SLOTS = T.SLOTS = 20;       // the chant in half syllables; the speed can change at any of them
// turns: how often the speed changes inside one chant · len: seconds for the whole chant · grace: time to stop after it
// watch: how long the 술래 looks · calm: seconds before tricks begin · chance: tricks per turn, early -> late
T.LEVELS = {
  easy: { name: '쉬움', turns: 3, len: [2.6, 5.5], grace: 0.5, watch: [1.5, 2.5], calm: 20, chance: [0.15, 0.3], double: 0, mission: 0 },
  normal: { name: '보통', turns: 6, len: [1.8, 5], grace: 0.3, watch: [1.6, 3], calm: 0, chance: [0.35, 0.65], double: 0, mission: 0.17 },
  hard: { name: '어려움', turns: 10, len: [1.5, 4.5], grace: 0.2, watch: [1.4, 3.4], calm: 0, chance: [0.65, 0.95], double: 0.45, mission: 0.28 },
};
const KINDS = ['cut', 'burst', 'feint', 'again', 'stare', 'hide'];
let recent = [], lastMission = null;
T.reset = () => { recent = []; lastMission = null; };
// Speeds for the 20 slots, changing exactly n times, each time by a clearly audible step.
// whole: only between syllables (the device voice cannot change speed inside one)
T.speeds = function (n, whole, middle) {
  const all = []; for (let i = 1; i < SLOTS; i++) if (!whole || (i % 2 === 0 && ![6, 10, 14].includes(i))) all.push(i);
  const cuts = (whole ? [10].concat(shuffle([6, 14])) : []).concat(shuffle(all));
  if (middle) { cuts.splice(cuts.indexOf(SLOTS / 2), 1); cuts.unshift(SLOTS / 2); }
  const at = cuts.slice(0, n).sort((a, b) => a - b), rates = []; let v = 0;
  for (let i = 0; i < SLOTS; i++) {
    if (i === 0 || at.includes(i)) { let w; do { w = 0.5 * Math.pow(5, Math.random()); } while (v && Math.max(w / v, v / w) < 1.6); v = w; }
    rates.push(v);
  }
  return { rates, cuts: at };
};
// stretch or squeeze the speeds so the chant takes p.len seconds; base: seconds of every slot at normal speed
T.fit = function (p, base, lo, hi) {
  const total = base.reduce((s, b, i) => s + b / p.rates[i], 0), f = total / p.len;
  return p.rates.map((r) => Math.max(lo || 0.35, Math.min(hi || 3.5, r * f)));
};
T.sample = function (level) { const L = T.LEVELS[level] || T.LEVELS.normal; return Object.assign(T.speeds(L.turns), { len: rand(L.len[0], L.len[1]), gap: 0 }); };
// elapsed / total in seconds; mad: the leader is close to the finish; canHide: there is sound to listen to
T.plan = function (level, elapsed, total, mad, canHide, whole) {
  const L = T.LEVELS[level] || T.LEVELS.normal, p = Object.assign(T.speeds(L.turns, whole), { grace: L.grace, watch: rand(L.watch[0], L.watch[1]), len: rand(L.len[0], L.len[1]), gap: 0, kinds: [], mission: null });
  if (elapsed >= L.calm) {
    const late = Math.min(1, (elapsed - L.calm) / Math.max(20, total * 0.55));
    const add = () => { const left = KINDS.filter((k) => !recent.includes(k) && !p.kinds.includes(k) && (k !== 'hide' || canHide)); if (left.length) p.kinds.push(pick(left)); };
    if (Math.random() < L.chance[0] + (L.chance[1] - L.chance[0]) * late) { add(); if (Math.random() < L.double) add(); }
    if (Math.random() < L.mission && !lastMission) { p.mission = pick(['manse', 'crane', 'plane']); p.kinds = p.kinds.filter((k) => k !== 'feint' && k !== 'hide'); }
    recent = recent.concat(p.kinds).slice(-2);
  }
  lastMission = p.mission;
  if (p.kinds.includes('cut')) p.gap = Math.round(rand(0.7, 1.8) * 10) / 10;
  if (p.kinds.includes('burst')) {          // slow, then suddenly over: one of the changes is always in the middle
    const h = SLOTS / 2; do Object.assign(p, T.speeds(L.turns, whole, true)); while (p.rates[h] < p.rates[h - 1] * 0.6);
    p.rates = p.rates.map((r, i) => r * (i < h ? 0.6 : 1.7));
  }
  if (p.kinds.includes('stare')) p.watch = rand(5, 6.5);
  if (p.kinds.includes('feint')) p.feint = Math.random() < 0.45 ? 'turn' : 'sing';     // what follows the fake: a real turn, or a new chant
  p.again = p.kinds.includes('again'); p.hide = p.kinds.includes('hide');
  p.mad = !!mad && level !== 'easy'; if (p.mad) p.len = Math.max(1.3, p.len * 0.7);
  return p;
};
// when each syllable of the melody starts
T.melody = function (p) {
  const base = Array(SLOTS).fill(0.145), r = T.fit(p, base), syl = []; let t = 0.05;
  for (let i = 0; i < SLOTS; i++) { if (i === SLOTS / 2) t += p.gap; if (i % 2 === 0) syl.push(t); t += base[i] / r[i]; }
  return { syl, dur: t + 0.1 };
};
})();
