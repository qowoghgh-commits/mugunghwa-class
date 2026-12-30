// How the 술래 tries to fool everyone (teacher screen only).
// plan() decides one turn: how the chant is said and what happens after it.
(function () {
'use strict';
const T = window.TRICKS = {};
const rand = (a, b) => a + Math.random() * (b - a), pick = (a) => a[(Math.random() * a.length) | 0];
// grace: time to stop after the chant · watch: how long the 술래 looks · chance: tricks per turn, early -> late
T.LEVELS = {
  easy: { name: '쉬움', grace: 0.6, watch: [1.5, 2.5], calm: 1e9, chance: [0, 0], double: 0, mission: 0, speeds: [[1, 1], [0.7, 1.4], [1.4, 1], [0.7, 0.7], [1.4, 1.4]] },
  normal: { name: '보통', grace: 0.35, watch: [1.6, 3], calm: 20, chance: [0.35, 0.65], double: 0, mission: 0.17, speeds: [[1, 1], [0.7, 1.8], [1.4, 1.4], [1.8, 1], [0.7, 0.7], [1, 1.8]] },
  hard: { name: '어려움', grace: 0.25, watch: [1.4, 3.4], calm: 8, chance: [0.6, 0.95], double: 0.45, mission: 0.28, speeds: [[0.7, 2.1], [2.1, 0.7], [1.8, 1.8], [1, 2.1], [1.4, 1.8], [0.7, 0.7], [1.8, 1]] },
};
const FASTER = { 0.7: 1, 1: 1.4, 1.4: 1.8, 1.8: 2.1, 2.1: 2.1 };
const KINDS = ['cut', 'burst', 'feint', 'again', 'stare', 'hide'];
let recent = [], lastSpeed = '', lastMission = null;
T.reset = () => { recent = []; lastSpeed = ''; lastMission = null; };
// elapsed / total in seconds; mad: the leader is close to the finish; canHide: there is sound to listen to
T.plan = function (level, elapsed, total, mad, canHide) {
  const L = T.LEVELS[level] || T.LEVELS.normal, p = { grace: L.grace, watch: rand(L.watch[0], L.watch[1]), gap: 0, kinds: [], mission: null };
  let sp; do { sp = pick(L.speeds); } while (sp.join() === lastSpeed); lastSpeed = sp.join();
  [p.r1, p.r2] = sp;
  if (elapsed > L.calm) {
    const late = Math.min(1, (elapsed - L.calm) / Math.max(20, total * 0.55));
    const add = () => { const left = KINDS.filter((k) => !recent.includes(k) && !p.kinds.includes(k) && (k !== 'hide' || canHide)); if (left.length) p.kinds.push(pick(left)); };
    if (Math.random() < L.chance[0] + (L.chance[1] - L.chance[0]) * late) { add(); if (Math.random() < L.double) add(); }
    if (Math.random() < L.mission && !lastMission) { p.mission = pick(['manse', 'crane', 'plane']); p.kinds = p.kinds.filter((k) => k !== 'feint' && k !== 'hide'); }
    recent = recent.concat(p.kinds).slice(-2);
  }
  lastMission = p.mission;
  if (p.kinds.includes('cut')) p.gap = Math.round(rand(0.7, 1.8) * 10) / 10;
  if (p.kinds.includes('burst')) { p.r1 = 0.7; p.r2 = 2.1; }
  if (p.kinds.includes('stare')) p.watch = rand(5, 6.5);
  if (p.kinds.includes('feint')) p.feint = Math.random() < 0.45 ? 'turn' : 'sing';     // what follows the fake: a real turn, or a new chant
  p.again = p.kinds.includes('again'); p.hide = p.kinds.includes('hide');
  if (mad && level !== 'easy' && Math.random() < 0.65) { p.r1 = FASTER[p.r1]; p.r2 = FASTER[p.r2]; }
  return p;
};
// when each syllable of the melody starts
T.melody = function (p) { const s = 0.29, syl = []; let t = 0.05; for (let i = 0; i < 10; i++) { if (i === 5) t += p.gap; syl.push(t); t += s / (i < 5 ? p.r1 : p.r2); } return { syl, dur: t + 0.1 }; };
})();
