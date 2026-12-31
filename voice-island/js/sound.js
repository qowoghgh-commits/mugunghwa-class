// Recording and playing on the teacher screen. Recordings live in this page's memory and closing it erases them,
// unless the teacher opens a class: then store.js also keeps them on the server, locked with a password.
(function () {
'use strict';
const SR = 24000, F = SR / 100, SILENT = !!window.__silentTest;
const SND = window.SND = { ctx: null, muted: false, recording: false, log: [] };
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
SND.supported = () => !!(Offline && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
SND.ensure = function () {
  if (SILENT) return;
  try { SND.ctx = SND.ctx || new (window.AudioContext || window.webkitAudioContext)(); if (SND.ctx.state === 'suspended') SND.ctx.resume(); } catch (e) {}
};
// ---------- Playing ----------
let now = null;
SND.stop = () => { if (now) { try { now.stop(); } catch (e) {} now = null; } };
// returns how long it lasts in seconds; rate changes the speed but not the pitch
SND.play = function (pcm, rate) {
  SND.stop(); rate = rate || 1;
  const x = rate === 1 ? pcm : VOICE.stretch(pcm, Math.ceil(pcm.length / rate), (o) => o * rate), dur = x.length / SR;
  if (SILENT) SND.log.push({ dur, rate });
  if (SILENT || SND.muted || !SND.ctx) return dur;
  const buf = SND.ctx.createBuffer(1, x.length, SR); buf.getChannelData(0).set(x);
  now = SND.ctx.createBufferSource(); now.buffer = buf; now.connect(SND.ctx.destination); now.start(); return dur;
};
// several recordings at once. parts: [{ pcm, at (seconds) }]; the soft limit keeps a whole class from getting too loud
SND.mix = function (parts) {
  const out = new Float32Array(Math.max(...parts.map((p) => Math.round((p.at || 0) * SR) + p.pcm.length)));
  for (const p of parts) { const o = Math.round((p.at || 0) * SR); for (let i = 0; i < p.pcm.length; i++) out[o + i] += p.pcm[i]; }
  for (let i = 0; i < out.length; i++) out[i] = Math.tanh(out[i]) * .9; return out;
};
// the choir: voices join one after another, then everybody cries together
SND.choir = (list) => SND.mix(list.map((pcm, i) => ({ pcm, at: i * 2 / list.length })).concat(list.map((pcm) => ({ pcm, at: 2.5 }))));
// a changed voice for the bomb game: faster and higher, slower and lower, buzzing, or backwards
SND.TWISTS = { squirrel: { t: '다람쥐!', r: 1.6 }, giant: { t: '거인!', r: .66 }, robot: { t: '로봇!', r: 1 }, back: { t: '거꾸로!', r: 1.05 } };
SND.twist = function (pcm, kind, speed) {
  const r = (kind ? SND.TWISTS[kind].r : 1) * (speed || 1), x = new Float32Array(Math.max(1, Math.floor((pcm.length - 1) / r)));
  for (let i = 0; i < x.length; i++) { const p = i * r, j = p | 0, f = p - j, a = kind === 'back' ? pcm[pcm.length - 1 - j] : pcm[j], b = kind === 'back' ? pcm[pcm.length - 2 - j] : pcm[j + 1]; x[i] = (a * (1 - f) + (b || 0) * f) * (kind === 'robot' && i * 124 / SR % 2 >= 1 ? .15 : 1); }
  return x;
};
const TUNES = { boom: [[95, 0, .5], [60, .05, .7]], whee: [[500, 0, .08], [760, .06, .1]], good: [[660, 0, .12], [880, .1, .2]], splash: [[300, 0, .1], [190, .08, .22]], tick: [[740, 0, .05]], hit: [[130, 0, .3], [90, .16, .3]], build: [[220, 0, .09], [220, .16, .09], [330, .32, .16]], win: [[523, 0, .15], [659, .14, .15], [784, .28, .15], [1047, .42, .4]] };
SND.sfx = function (name) {
  if (SILENT || SND.muted || !SND.ctx) return;
  for (const [f, at, len] of TUNES[name]) { const t = SND.ctx.currentTime + at, o = SND.ctx.createOscillator(), v = SND.ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; v.gain.setValueAtTime(.16, t); v.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(v); v.connect(SND.ctx.destination); o.start(t); o.stop(t + len); }
};
// ---------- Tidy a recording: cut the silence at both ends and even out the loudness ----------
const loudness = (x) => { const n = Math.floor(x.length / F), e = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0; for (let j = i * F; j < (i + 1) * F; j++) s += x[j] * x[j]; e[i] = Math.sqrt(s / F); } return e; };
SND.tidy = function (x) {
  const e = loudness(x), n = e.length, loud = [...e].sort((a, b) => a - b)[Math.floor(n * .92)] || 0;
  if (loud < .004) throw { mine: '소리가 거의 들리지 않았어요. 마이크에 가까이 대고 해 보세요.' };
  const on = (i) => e[i] > loud * .14; let a = 0, b = n - 1;
  while (a < n - 2 && !(on(a) && on(a + 1))) a++; while (b > a && !(on(b) && on(b - 1))) b--;
  if (b - a < 12) throw { mine: '너무 짧아요. 조금 더 길게 소리 내 보세요.' };
  a = Math.max(0, a - 3); b = Math.min(n - 1, b + 5);
  const pcm = x.slice(a * F, (b + 1) * F); let peak = 0; for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  const k = Math.min(.92 / peak, .2 / loud * 1.4); for (let i = 0; i < pcm.length; i++) pcm[i] = Math.max(-.95, Math.min(.95, pcm[i] * k));
  return pcm;
};
// the outline of the monster: eight loudness steps from feet to head, taller when the sound is longer
SND.shape = function (pcm) {
  const e = loudness(pcm), N = 8, env = [];
  for (let i = 0; i < N; i++) { const a = Math.floor(i * e.length / N), b = Math.max(a + 1, Math.floor((i + 1) * e.length / N)); let s = 0; for (let j = a; j < b; j++) s += e[j]; env.push(s / (b - a)); }
  const hi = Math.max(...env), lo = Math.min(...env), flat = (hi - lo) / hi < .12;
  return { env: env.map((v) => flat ? .95 : .55 + 1.1 * Math.pow((v - lo) / (hi - lo), .8)), n: Math.round(Math.max(10, Math.min(18, 8 + pcm.length / SR * 5.5))) };
};
// ---------- Microphone ----------
let stopNow = null;
SND.finish = () => { if (stopNow) stopNow(); };
SND.record = async function (seconds, onLevel) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: false, echoCancellation: false, autoGainControl: true } });
  const off = () => stream.getTracks().forEach((t) => t.stop());
  let an = null, src = null, id = 0;
  try {
    const mr = new MediaRecorder(stream), chunks = []; mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    const done = new Promise((r) => { mr.onstop = r; });
    mr.start(); SND.recording = true; const t0 = performance.now(), buf = new Uint8Array(512);
    if (SND.ctx) { src = SND.ctx.createMediaStreamSource(stream); an = SND.ctx.createAnalyser(); an.fftSize = 512; src.connect(an); }
    id = setInterval(() => { let m = 0; if (an) { an.getByteTimeDomainData(buf); for (const v of buf) m = Math.max(m, Math.abs(v - 128)); } onLevel(Math.min(1, m / 70), Math.max(0, seconds - (performance.now() - t0) / 1000)); }, 60);
    const timer = setTimeout(() => stopNow && stopNow(), seconds * 1000);
    stopNow = () => { stopNow = null; clearTimeout(timer); if (mr.state !== 'inactive') mr.stop(); };
    await done;
    const raw = await new Blob(chunks, { type: mr.mimeType }).arrayBuffer();
    const b = await new Promise((ok, no) => { const p = new Offline(1, 1, SR).decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); });
    return SND.tidy(Float32Array.from(b.getChannelData(0)));
  } finally { stopNow = null; SND.recording = false; clearInterval(id); if (src) src.disconnect(); off(); }
};
SND.errorText = (e) => e && e.mine ? e.mine : /NotAllowed|Permission/i.test(e && e.name) ? '마이크가 막혀 있어요. 주소창 왼쪽 설정에서 마이크를 허용해 주세요.' : /NotFound/i.test(e && e.name) ? '마이크를 찾지 못했어요. 연결되어 있는지 확인해 주세요.' : '녹음하지 못했어요. 다시 한 번 해 보세요.';
// ---------- Made-up cries, for trying the game without a microphone ----------
SND.practice = function (kind) {
  const [len, pitch, loud] = {
    roar: [1.1, (t) => 95 + 40 * Math.sin(t * 5) + 12 * Math.sin(t * 190), (k) => Math.sin(Math.PI * Math.min(1, k * 1.1)) ** .6],
    horn: [1.7, () => 185, (k) => Math.min(1, k * 12, (1 - k) * 9) * .8],
    grin: [1.3, (t) => 430 - (t % .43) * 260, (k) => Math.max(0, Math.sin(k * 3 * Math.PI * 2 - .4)) * (1 - k * .3) + .03],
    eye: [.9, (t) => 340 + 620 * t, (k) => .15 + k * k * .85 * Math.min(1, (1 - k) * 12)],
    spike: [1.2, (t) => 150 + 25 * (Math.floor(t * 9) % 2), (k) => (k * 11 % 1 < .5 ? .9 : .08) * Math.min(1, (1 - k) * 8)],
    shout: [1.4, (t) => 520 - 170 * t + 14 * Math.sin(t * 42), (k) => Math.min(1, k * 7) * (1 - k * .75)],
  }[kind];
  const x = new Float32Array(len * SR); let ph = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; ph += pitch(t) / SR; let v = 0; for (let h = 1; h < (kind === 'roar' ? 9 : 5); h++) v += Math.sin(2 * Math.PI * ph * h) / h; x[i] = v * .45 * loud(i / x.length); }
  return x;
};
})();
