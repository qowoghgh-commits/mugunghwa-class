// Recorded 술래 voices for the teacher screen: several people can record, and the 술래 takes turns.
// Recordings stay in this browser (localStorage) and are never sent anywhere.
(function () {
'use strict';
// list: every recording · rec: the one speaking now
const V = window.VOICE = { list: [], rec: null, recording: false, MAX: 8, SECONDS: 8 };
const SR = 24000, OLD = 'mg.voice1', INDEX = 'mg.voices', KEY = 'mg.voice.', N = 10;
const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext;
V.supported = () => !!(Offline && window.MediaRecorder && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

// ---------- Clean up a recording: trim silence, even out loudness, find the ten syllables ----------
V.prepare = function (x) {
  const F = SR / 100 | 0, frames = Math.floor(x.length / F), rms = new Float32Array(frames);
  for (let i = 0; i < frames; i++) { let s = 0; for (let j = i * F; j < (i + 1) * F; j++) s += x[j] * x[j]; rms[i] = Math.sqrt(s / F); }
  const loud = [...rms].sort((a, b) => a - b)[Math.floor(frames * 0.92)] || 0;
  if (loud < 0.004) throw { mine: '소리가 거의 들리지 않았어요. 마이크에 조금 더 가까이 대고 해 보세요.' };
  const on = (i) => rms[i] > loud * 0.14;
  let a = 0, b = frames - 1;
  while (a < frames && !(on(a) && on(a + 1) && on(a + 2))) a++;
  while (b > a && !(on(b) && on(b - 1) && on(b - 2))) b--;
  if (b - a < 60) throw { mine: '너무 짧아요. "무궁화 꽃이 피었습니다"를 끝까지 말해 주세요.' };
  a = Math.max(0, a - 3); b = Math.min(frames - 1, b + 4);
  const pcm = x.slice(a * F, (b + 1) * F);
  let peak = 0; for (const v of pcm) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < pcm.length; i++) pcm[i] *= 0.92 / peak;
  return { pcm, syl: V.syllables(pcm) };
};
// Where the ten syllables start: cut at the quiet dips, but keep the lengths believable.
// Someone may drag out the last one ("피었습니다아아"), so its length matters less.
V.syllables = function (x) {
  const F = SR / 100 | 0, n = Math.floor(x.length / F), e = new Float32Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = i * F; j < (i + 1) * F; j++) s += x[j] * x[j]; e[i] = Math.sqrt(s / F); }
  const loud = [...e].sort((a, b) => a - b)[Math.floor(n * 0.92)] || 1, on = (i) => e[i] > loud * 0.14;
  const talk = [0]; for (let i = 0; i < n; i++) talk.push(talk[i] + (on(i) ? 1 : 0));          // pauses do not count as length
  const avg = talk[n] / (N + 0.5), dip = (i) => Math.min(1, ((e[i - 1] || 0) + e[i] + (e[i + 1] || 0)) / 3 / loud);
  const len = (i, j, w) => { const l = talk[j] - talk[i]; if (l < 4) return 1e6; const q = Math.log(l / avg); return w * q * q; };
  let best = new Float64Array(n + 1).fill(1e9); best[0] = 0; const from = [];
  for (let k = 1; k < N; k++) {
    const next = new Float64Array(n + 1).fill(1e9), f = new Int32Array(n + 1);
    for (let j = k; j < n; j++) { const d = dip(j); for (let i = 0; i < j; i++) { if (best[i] > 1e8) continue; const c = best[i] + d + len(i, j, 0.4); if (c < next[j]) { next[j] = c; f[j] = i; } } }
    from.push(f); best = next;
  }
  let at = 0, c0 = Infinity; for (let i = 0; i < n; i++) { const c = best[i] + len(i, n, 0.08); if (c < c0) { c0 = c; at = i; } }
  const cuts = []; for (let k = N - 2; k >= 0; k--) { cuts.unshift(at); at = from[k][at]; }
  let first = 0; while (first < n - 1 && !on(first)) first++;
  return [first, ...cuts.map((i) => { while (i < n - 1 && !on(i)) i++; return i; })].map((i) => i / 100);
};
// ---------- Faster or slower without changing the pitch (WSOLA) ----------
V.stretch = function (x, rate) {
  if (Math.abs(rate - 1) < 0.01) return x;
  const W = 960, H = 480, S = 260, out = new Float32Array(Math.ceil(x.length / rate) + W), win = new Float32Array(W);
  for (let i = 0; i < W; i++) win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / W);
  let prev = 0;
  for (let k = 0; ; k++) {
    const want = Math.round(k * H * rate); if (want >= x.length) break;
    let at = want;
    if (k) {
      let best = -Infinity; const nat = prev + H;
      for (let d = -S; d <= S; d += 4) { const p = want + d; if (p < 0) continue; let c = 0; for (let i = 0; i < H; i += 4) c += (x[p + i] || 0) * (x[nat + i] || 0); if (c > best) { best = c; at = p; } }
    }
    const o = k * H; for (let i = 0; i < W && o + i < out.length; i++) out[o + i] += (x[at + i] || 0) * (k || i >= H ? win[i] : 1);
    prev = at;
  }
  return out.subarray(0, Math.ceil(x.length / rate));
};
const made = {};
const half = (i, r) => made[V.rec.id + '/' + i + '@' + r] || (made[V.rec.id + '/' + i + '@' + r] = (() => { const cut = Math.floor(V.rec.syl[5] * SR), h = Float32Array.from(V.stretch(i ? V.rec.pcm.subarray(cut) : V.rec.pcm.subarray(0, cut), r)); for (let k = 0; k < 60 && k < h.length; k++) { h[k] *= k / 60; h[h.length - 1 - k] *= k / 60; } return h; })());
// work out every speed ahead of time, a little at a time, so the chant never starts late
V.warm = function (speeds) {
  const jobs = []; for (const r of V.list) if (r.on) for (const i of [0, 1]) for (const s of new Set(speeds.map((p) => p[i]))) jobs.push([r, i, s]);
  const step = () => { const j = jobs.shift(); if (!j) return; const was = V.rec; V.rec = j[0]; half(j[1], j[2]); V.rec = was; setTimeout(step, 15); };
  step();
};
// the chant at one speed for each half, with an optional pause between them, and the matching syllable times
V.build = function (r1, r2, gap) {
  const a = half(0, r1), b = half(1, r2), mid = a.length + Math.round((gap || 0) * SR), pcm = new Float32Array(mid + b.length), syl = V.rec.syl;
  pcm.set(a); pcm.set(b, mid);
  return { pcm, dur: pcm.length / SR, syl: syl.map((s, i) => i < 5 ? s / r1 : mid / SR + (s - syl[5]) / r2) };
};
V.play = function (ctx, r1, r2, gap) {
  const v = V.build(r1, r2, gap), buf = ctx.createBuffer(1, v.pcm.length, SR); buf.getChannelData(0).set(v.pcm);
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination);
  const at = ctx.currentTime + 0.03; src.start(at);
  // t0: when the sound is really heard. Bluetooth speakers and TVs can be a good while behind.
  return { src, get t0() { return at + Math.min(1, Math.max(0, ctx.outputLatency || ctx.baseLatency || 0)); }, dur: v.dur, syl: v.syl, stop() { try { src.stop(); } catch (e) {} } };
};

// ---------- Keep them in this browser ----------
const forget = (id) => { for (const k in made) if (k.startsWith(id + '/')) delete made[k]; };
const encode = (rec) => {
  const i16 = new Int16Array(rec.pcm.length); for (let i = 0; i < i16.length; i++) i16[i] = rec.pcm[i] * 32767;
  const u8 = new Uint8Array(i16.buffer); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  return JSON.stringify({ d: btoa(s) });
};
const decode = (text) => { const o = JSON.parse(text), s = atob(o.d), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i); const pcm = Float32Array.from(new Int16Array(u8.buffer), (v) => v / 32767); return { pcm, syl: V.syllables(pcm) }; };
V.saveIndex = function () { try { localStorage.setItem(INDEX, JSON.stringify(V.list.filter((r) => r.kept).map(({ id, name, on }) => ({ id, name, on })))); } catch (e) {} };
V.add = function (rec, name) {
  rec.id = Date.now().toString(36) + Math.floor(Math.random() * 1296).toString(36); rec.on = true;
  let n = V.list.length + 1; while (!name && V.list.some((r) => r.name === '목소리 ' + n)) n++;
  rec.name = name || '목소리 ' + n;
  try { localStorage.setItem(KEY + rec.id, encode(rec)); rec.kept = true; } catch (e) { rec.kept = false; }     // full: it still works until the page closes
  V.list.push(rec); V.saveIndex(); return rec;
};
V.load = function () {
  try {
    for (const r of JSON.parse(localStorage.getItem(INDEX)) || []) { try { V.list.push(Object.assign(decode(localStorage.getItem(KEY + r.id)), { id: r.id, name: r.name, on: r.on !== false, kept: true })); } catch (e) {} }
  } catch (e) {}
  try { const old = localStorage.getItem(OLD); if (old) { const r = V.add(decode(old)); if (r.kept) localStorage.removeItem(OLD); } } catch (e) {}      // the single recording of the first version
  return V.list.length > 0;
};
V.remove = function (id) { V.list = V.list.filter((r) => r.id !== id); if (V.rec && V.rec.id === id) V.rec = null; forget(id); try { localStorage.removeItem(KEY + id); } catch (e) {} V.saveIndex(); };
V.any = () => V.list.some((r) => r.on);
// everyone who is switched on speaks once before anyone speaks again
let queue = [];
V.next = function () {
  const on = V.list.filter((r) => r.on); queue = queue.filter((r) => on.includes(r));
  if (!queue.length) { queue = on.slice().sort(() => Math.random() - 0.5); if (queue.length > 1 && queue[0] === V.rec) queue.push(queue.shift()); }
  return (V.rec = queue.shift() || null);
};
// ---------- Microphone ----------
let mr = null, stream = null, chunks = [];
V.start = async function () {
  stream = await navigator.mediaDevices.getUserMedia({ audio: { noiseSuppression: true, autoGainControl: true } });
  chunks = []; mr = new MediaRecorder(stream); mr.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mr.start(); V.recording = true; return stream;
};
V.stop = async function () {
  if (!V.recording) return null; V.recording = false;
  await new Promise((r) => { mr.onstop = r; mr.stop(); });
  stream.getTracks().forEach((t) => t.stop());
  const raw = await new Blob(chunks, { type: mr.mimeType }).arrayBuffer();
  const buf = await new Promise((ok, no) => { const p = new Offline(1, 1, SR).decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); });
  const rec = V.prepare(Float32Array.from(buf.getChannelData(0)));
  return V.add(rec);
};
V.errorText = (e) => e && e.mine ? e.mine : /NotAllowed|Permission/i.test(e && e.name) ? '마이크 사용이 막혀 있어요. 주소창 왼쪽의 설정에서 마이크를 허용해 주세요.'
  : /NotFound/i.test(e && e.name) ? '마이크를 찾지 못했어요. 마이크가 연결되어 있는지 확인해 주세요.' : '녹음하지 못했어요. 다시 한 번 해 보세요.';
})();
