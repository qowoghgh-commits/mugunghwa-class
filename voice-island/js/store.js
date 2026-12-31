// Keeps a class's voices on the server, locked before they leave this page (teacher screen only).
// The class name and password make two things: where the voices are kept (a 64-digit address nobody can guess
// without them) and the key that opens them. Neither the password nor the key is ever stored or sent.
(function () {
'use strict';
const V = window.VAULT = { on: false, cls: '', state: '', changed: null }, enc = new TextEncoder(), dec = new TextDecoder();
let ref = null, key = null, dirty = new Map(), gone = new Set(), timer = 0, working = null;
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const to64 = (b) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const from64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const status = (s) => { V.state = s; if (V.changed) V.changed(); };

// ---------- Lock and unlock. "what" ties every piece to its place, so pieces cannot be swapped ----------
async function lock(bytes, what) { const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(what) }, key, bytes)), out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return to64(out); }
async function unlock(text, what, k) { const b = from64(text); return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.subarray(0, 12), additionalData: enc.encode(what) }, k, b.subarray(12))); }
// 8-bit mu-law: half the size, and voices still sound natural
const L = Math.log(256);
const pack = (pcm) => { const b = new Uint8Array(pcm.length); for (let i = 0; i < b.length; i++) { const v = Math.max(-1, Math.min(1, pcm[i])); b[i] = Math.round((Math.sign(v) * Math.log(1 + 255 * Math.abs(v)) / L + 1) * 127); } return b; };
const unpack = (b) => { const x = new Float32Array(b.length); for (let i = 0; i < x.length; i++) { const v = b[i] / 127 - 1; x[i] = Math.sign(v) * (Math.exp(Math.abs(v) * L) - 1) / 255; } return x; };
async function secrets(cls, pass) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pass.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
  const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-512', iterations: 300000, salt: enc.encode('voice-island|' + cls.normalize('NFC').replace(/\s+/g, '')) }, base, 512));
  return { id: hex(bits.subarray(0, 32)), key: await crypto.subtle.importKey('raw', bits.subarray(32), 'AES-GCM', false, ['encrypt', 'decrypt']) };
}

// ---------- Open, make, close, erase ----------
V.supported = () => !!(window.crypto && crypto.subtle);
// returns the saved recordings: [{ id, name, kind, cry, who }]
V.open = async function (cls, pass, create) {
  if (!V.supported()) throw { mine: '이 브라우저에서는 목소리를 잠글 수 없어요. 크롬이나 엣지로 열어 주세요.' };
  const s = await secrets(cls, pass), at = NET.db.ref('voices/' + s.id), data = (await at.get()).val(), list = []; let broken = 0;
  if (!data && !create) throw { mine: '그런 반을 찾지 못했어요. 반 이름과 비밀번호를 다시 확인해 주세요.' };
  if (data && create) throw { mine: '이미 만든 반이에요. “저장한 반 열기”를 눌러 주세요.' };
  for (const id of Object.keys(data && data.r || {}).sort()) {
    try { const d = data.r[id], i = JSON.parse(dec.decode(await unlock(d.i, id + 'i', s.key))); list.push({ id, name: String(i.name || ''), kind: i.kind, plain: !!i.plain, cry: unpack(await unlock(d.c, id + 'c', s.key)), who: d.w ? unpack(await unlock(d.w, id + 'w', s.key)) : null }); } catch (e) { broken++; }
  }
  key = s.key;
  if (create) { try { await at.child('m').set(await lock(enc.encode(JSON.stringify({ v: 1 })), 'm')); } catch (e) { key = null; throw e; } }
  ref = at; dirty = new Map(); gone = new Set(); V.on = true; V.cls = cls; V.broken = broken; status('saved'); return list;
};
V.close = () => { clearTimeout(timer); ref = key = null; dirty = new Map(); V.on = false; V.cls = ''; status(''); };
V.wipe = async () => { const at = ref; clearTimeout(timer); dirty = new Map(); if (working) await working; dirty = new Map(); clearTimeout(timer); await at.remove(); V.close(); };

// ---------- Saving, a moment after every change. parts: i = name and monster, c = cry, w = "나는 누구게?" ----------
V.put = function (rec, parts) { if (!V.on || rec.practice) return; const d = dirty.get(rec.id) || { rec, parts: new Set() }; for (const p of parts) d.parts.add(p); dirty.set(rec.id, d); status('saving'); later(500); };
V.remove = function (rec) { if (!V.on || rec.practice) return; gone.add(rec.id); dirty.set(rec.id, { rec, parts: new Set() }); status('saving'); later(0); };
V.busy = () => V.on && (dirty.size > 0 || !!working);
V.retry = () => { if (V.on && dirty.size) { status('saving'); later(0); } };
function later(ms) { clearTimeout(timer); timer = setTimeout(() => { if (!working) working = run().finally(() => { working = null; if (V.on && !dirty.size && V.state !== 'error') status('saved'); else if (V.on && dirty.size && V.state !== 'error') later(0); }); }, ms); }
async function run() {
  while (dirty.size) {
    const [id, d] = dirty.entries().next().value, at = ref; if (!at) return; dirty.delete(id);
    try {
      if (gone.has(id)) { await at.child('r/' + id).remove(); continue; }
      const r = d.rec, up = {}; for (const p of d.parts) { if (p === 'w' && !r.who) continue; up[p] = await lock(p === 'i' ? enc.encode(JSON.stringify({ name: r.name, kind: r.kind, plain: !!r.plain })) : pack(p === 'c' ? r.cry : r.who), id + p); }
      if (ref !== at) return; if (gone.has(id)) { dirty.set(id, d); continue; }
      if (Object.keys(up).length) await at.child('r/' + id).update(up);
    } catch (e) {
      if (ref !== at) return; const n = dirty.get(id); if (n) for (const p of d.parts) n.parts.add(p); else dirty.set(id, d);
      V.error = NET.errorText(e); status('error'); return;
    }
  }
}
})();
