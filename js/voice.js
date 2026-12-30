// A recorded 술래 voice for the teacher screen.
// The recording stays in this browser (localStorage) and is never sent anywhere.
(function () {
'use strict';
const V = window.VOICE = { rec: null, recording: false };
const SR = 24000, KEY = 'mg.voice1', N = 10;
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
  // a syllable starts each time another tenth of the talking time (without pauses) has passed
  let talk = 0; for (let i = a; i <= b; i++) if (on(i)) talk++;
  const syl = []; let seen = 0;
  for (let i = a; i <= b && syl.length < N; i++) { if (!on(i)) continue; if (seen >= talk * syl.length / N) syl.push((i - a) / 100); seen++; }
  while (syl.length < N) syl.push(pcm.length / SR);
  return { pcm, syl };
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
// the chant at one speed for each half, with the matching syllable times
V.build = function (r1, r2) {
  const key = r1 + '/' + r2; if (made[key]) return made[key];
  const { pcm, syl } = V.rec, cut = Math.floor(syl[5] * SR), a = V.stretch(pcm.subarray(0, cut), r1), b = V.stretch(pcm.subarray(cut), r2);
  const all = new Float32Array(a.length + b.length); all.set(a); all.set(b, a.length);
  for (let i = -60; i < 60; i++) { const p = a.length + i; if (p >= 0 && p < all.length) all[p] *= Math.abs(i) / 60; }   // no click at the join
  return (made[key] = { pcm: all, dur: all.length / SR, syl: syl.map((s, i) => i < 5 ? s / r1 : a.length / SR + (s - syl[5]) / r2) });
};
V.PATTERNS = [[1, 1], [0.75, 1.7], [1.35, 1.35], [1.6, 1], [0.8, 0.8], [1, 1.7]];
V.play = function (ctx, r1, r2) {
  const v = V.build(r1, r2), buf = ctx.createBuffer(1, v.pcm.length, SR); buf.getChannelData(0).set(v.pcm);
  const src = ctx.createBufferSource(); src.buffer = buf; src.connect(ctx.destination); src.start();
  return { src, t0: ctx.currentTime, dur: v.dur, syl: v.syl, stop() { try { src.stop(); } catch (e) {} } };
};

// ---------- Keep it in this browser ----------
function use(rec) { V.rec = rec; for (const k in made) delete made[k]; }
V.save = function (rec) {
  use(rec);
  const i16 = new Int16Array(rec.pcm.length); for (let i = 0; i < i16.length; i++) i16[i] = rec.pcm[i] * 32767;
  const u8 = new Uint8Array(i16.buffer); let s = ''; for (let i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192));
  try { localStorage.setItem(KEY, JSON.stringify({ d: btoa(s), syl: rec.syl })); return true; } catch (e) { return false; }
};
V.load = function () {
  try {
    const o = JSON.parse(localStorage.getItem(KEY)); if (!o) return false;
    const s = atob(o.d), u8 = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u8[i] = s.charCodeAt(i);
    use({ pcm: Float32Array.from(new Int16Array(u8.buffer), (v) => v / 32767), syl: o.syl }); return true;
  } catch (e) { return false; }
};
V.clear = function () { use(null); try { localStorage.removeItem(KEY); } catch (e) {} };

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
  rec.kept = V.save(rec); return rec;
};
V.errorText = (e) => e && e.mine ? e.mine : /NotAllowed|Permission/i.test(e && e.name) ? '마이크 사용이 막혀 있어요. 주소창 왼쪽의 설정에서 마이크를 허용해 주세요.'
  : /NotFound/i.test(e && e.name) ? '마이크를 찾지 못했어요. 마이크가 연결되어 있는지 확인해 주세요.' : '녹음하지 못했어요. 다시 한 번 해 보세요.';
})();
