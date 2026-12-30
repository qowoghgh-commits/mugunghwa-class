// Teacher screen: makes the room, runs the 술래, shows everyone on the big screen.
(function () {
'use strict';
const { $, rand, pick, clamp, ease } = MG.util;
const C = MG.C;
const show = (id, on) => { $(id).hidden = !on; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

let code = null, roomRef = null, room = { status: 'lobby' }, players = {}, posData = {}, itemsData = {};
const kids = {};                    // uid -> entity drawn on screen
MG.fogScale = 1.9;                 // the teacher camera stands further away
let showNames = true, showAllRanks = false, phase = 'loading', resultsShownFor = 0;
const doll = { state: 'idle', t: 0, dur: 0, estDur: 0, maxT: 0, yaw: 0, syl: [], si: 0, token: 0, voice: false, spokeEnd: false, parts: [], cycle: 0, beatT: 0, lit: 0, rec: null, plan: { grace: 0.35 }, again: false, mad: false };

// ---------- Voice (device text-to-speech on the teacher computer) ----------
const speech = { ok: (!window.__silentTest || !!window.__fakeSpeech) && typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined', voice: null,
  lead: 0.1, tail: 0.2, tailLearned: false, sps1: 0.2, spsLearned: false, D: {}, calibrating: false };
const PART_TEXT = [{ text: '무궁화 꽃이', n: 5 }, { text: '피었습니다', n: 5 }];
// the device voice says one piece of the chant at a time, each at its own speed
const partKey = (text, rate) => text + '@' + rate, lettersIn = (text) => text.replace(/\s/g, '').length;
const VOICE_RATES = [0.5, 0.6, 0.75, 1, 1.3, 1.7, 2.2, 2.8];
function speechLen(idx, rate) { const d = speech.D[partKey(idx, rate)]; return d != null ? Math.max(0.2, d - speech.tail) : lettersIn(idx) * speech.sps1 / rate; }
function learnPart(idx, rate, startAt, endAt, firstWordAt, wordAt) {
  const leadThis = firstWordAt != null ? (firstWordAt - startAt) / 1000 : speech.lead;
  const Dx = (endAt - startAt) / 1000 - leadThis;
  if (!(Dx > 0.2 && Dx < 10)) return;
  if (firstWordAt != null && leadThis < 0.6) speech.lead = speech.lead * 0.5 + leadThis * 0.5;
  const n = lettersIn(idx);
  if (wordAt && firstWordAt != null) {
    const full = (wordAt.t - firstWordAt) / 1000 * n / wordAt.k, tail = Dx - full;
    if (full > 0.2 && tail >= 0 && tail < 2.5) { speech.tail = speech.tailLearned ? speech.tail * 0.5 + tail * 0.5 : tail; speech.tailLearned = true; }
  }
  const key = partKey(idx, rate);
  speech.D[key] = speech.D[key] != null ? speech.D[key] * 0.5 + Dx * 0.5 : Dx;
  const S = Dx - speech.tail;
  if (S > 0.2) { const v = S * rate / n; speech.sps1 = speech.spsLearned ? speech.sps1 * 0.5 + v * 0.5 : v; speech.spsLearned = true; }
}
const noteBoundary = (ev, text) => (ev.name && ev.name !== 'word') ? -1 : text.slice(0, ev.charIndex || 0).replace(/\s/g, '').length;
const soundStart = (p) => p.firstWordAt != null ? p.firstWordAt : p.startAt + speech.lead * 1000;
function pickVoice() {
  if (!speech.ok) { updateVoiceNote(); return; }
  let vs = []; try { vs = speechSynthesis.getVoices() || []; } catch (e) { vs = []; }
  const ko = vs.filter((v) => /^ko/i.test(v.lang || ''));
  speech.voice = ko.find((v) => /natural|neural/i.test(v.name)) || ko.find((v) => /google/i.test(v.name)) || ko.find((v) => !v.localService) || ko[0] || null;
  updateVoiceNote();
}
function updateVoiceNote() {
  const n = $('voiceNote');
  n.textContent = !speech.ok ? '이 브라우저는 목소리 읽기를 지원하지 않아서 멜로디로 나와요.'
    : !speech.voice ? '이 컴퓨터에서 한국어 목소리를 찾지 못하면 멜로디로 나와요.' : '한국어 목소리 준비 완료. 술래가 빠르기를 바꿔 가며 말해요.';
}
if (speech.ok) { pickVoice(); try { speechSynthesis.addEventListener('voiceschanged', pickVoice); } catch (e) { speechSynthesis.onvoiceschanged = pickVoice; } } else updateVoiceNote();
// a recording is used when there is one; without it the device voice steps in
const recActive = () => settings().voice === 'rec' && VOICE.any() && !!MG.audio.ctx && !MG.audio.muted;
const voiceActive = () => settings().voice !== 'melody' && !(settings().voice === 'rec' && VOICE.any()) && speech.ok && !!speech.voice && !MG.audio.muted;
const stopSpeech = () => { if (doll.rec) { doll.rec.stop(); doll.rec = null; } if (speech.ok) { try { speechSynthesis.cancel(); } catch (e) {} } };
function speakParts(parts, token) {
  stopSpeech();
  const say = []; let held = false;       // after a long pause everything that follows waits, too
  parts.forEach((p, idx) => {
    p.startAt = null; p.endAt = null; p.bound = 0; p.wordAt = null; p.firstWordAt = null;
    const u = new SpeechSynthesisUtterance(p.text);
    u.lang = 'ko-KR'; u.voice = speech.voice; u.rate = p.rate; u.pitch = 1.2; u.volume = 1;
    u.onstart = () => { if (doll.token === token && p.startAt == null) p.startAt = performance.now(); };
    u.onboundary = (ev) => {
      if (doll.token !== token) return;
      const now = performance.now(); if (p.startAt == null) p.startAt = now;
      const before = noteBoundary(ev, p.text); if (before < 0) return;
      if (before === 0 && p.firstWordAt == null) p.firstWordAt = now;
      if (before > 0 && !p.wordAt) p.wordAt = { t: now, k: before };
      p.bound = Math.max(p.bound, Math.min(p.n, before + 1));
    };
    const finish = (ok) => {
      if (doll.token !== token) return;
      p.endAt = performance.now();
      if (ok && p.startAt != null) learnPart(p.idx, p.rate, p.startAt, p.endAt, p.firstWordAt, p.wordAt);
      if (idx === parts.length - 1) doll.spokeEnd = true;
      else if (parts[idx + 1].gap) setTimeout(() => { if (doll.token === token) say.forEach((v) => speechSynthesis.speak(v)); }, parts[idx + 1].gap * 1000);
    };
    u.onend = () => finish(true); u.onerror = () => finish(false);
    if (idx && p.gap) held = true;
    if (held) say.push(u); else speechSynthesis.speak(u);
  });
}
function voiceLitNow() {
  const now = performance.now(); let lit = 0, off = 0, prevEnd = doll.singStart;
  for (const p of doll.parts) {
    if (p.endAt != null) { lit = off + p.n; prevEnd = p.endAt; off += p.n; continue; }
    if (p.startAt == null && now - prevEnd > 700 + (p.gap || 0) * 1000) p.startAt = prevEnd + 100;
    if (p.startAt != null) {
      const el = (now - soundStart(p)) / 1000, step = speechLen(p.idx, p.rate) / p.n;
      lit = off + Math.max(el < 0 ? 0 : Math.min(p.n, Math.floor(el / step) + 1), p.bound);
    }
    break;
  }
  return lit;
}
function voiceDone() {
  if (doll.spokeEnd) return true;
  const p = doll.parts[doll.parts.length - 1];
  if (!p || p.startAt == null || speech.D[partKey(p.idx, p.rate)] == null) return false;
  return performance.now() >= soundStart(p) + (speechLen(p.idx, p.rate) + 0.25) * 1000;
}
let calibToken = 0;
function calibrateVoice() {
  if (!voiceActive() || Object.keys(speech.D).length >= 2) return;
  const tok = ++calibToken; speech.calibrating = true; stopSpeech();
  PART_TEXT.forEach((pt, i) => {
    const u = new SpeechSynthesisUtterance(pt.text);
    u.lang = 'ko-KR'; u.voice = speech.voice; u.rate = 1.0; u.pitch = 1.2; u.volume = 0.01;
    let t0 = null, wordAt = null, firstWordAt = null;
    u.onstart = () => { t0 = performance.now(); };
    u.onboundary = (ev) => { const now = performance.now(); if (t0 == null) t0 = now; const b = noteBoundary(ev, pt.text); if (b === 0 && firstWordAt == null) firstWordAt = now; if (b > 0 && !wordAt) wordAt = { t: now, k: b }; };
    u.onend = () => { if (tok !== calibToken) return; if (t0 != null) learnPart(pt.text, 1.0, t0, performance.now(), firstWordAt, wordAt); if (i === PART_TEXT.length - 1) speech.calibrating = false; };
    u.onerror = () => { if (tok === calibToken && i === PART_TEXT.length - 1) speech.calibrating = false; };
    speechSynthesis.speak(u);
  });
}

// ---------- "Are you sure?" ----------
let cfDone = null;
function askConfirm(title, text, yes) {
  if (cfDone) cfDone(false);
  const back = document.activeElement;
  $('cfTitle').textContent = title; $('cfText').textContent = text; $('cfYes').textContent = yes;
  show('confirm', true); $('cfNo').focus();
  return new Promise((resolve) => { cfDone = (ok) => { cfDone = null; show('confirm', false); if (back && back.focus) back.focus(); resolve(ok); }; });
}
$('cfYes').addEventListener('click', () => cfDone && cfDone(true));
$('cfNo').addEventListener('click', () => cfDone && cfDone(false));
addEventListener('keydown', (ev) => {
  if (!cfDone) return;
  if (ev.key === 'Escape') cfDone(false);
  else if (ev.key === 'Tab') { ev.preventDefault(); (document.activeElement === $('cfNo') ? $('cfYes') : $('cfNo')).focus(); }
});

// ---------- Rankings of past rounds ----------
RECORDS.init({ esc, ask: askConfirm });
const className = () => $('className').value.trim();
try { $('className').value = localStorage.getItem('mg.class') || ''; } catch (e) {}
$('className').addEventListener('change', () => { try { localStorage.setItem('mg.class', className()); } catch (e) {} });
$('recordsBtn').addEventListener('click', () => RECORDS.open(className()));
$('recordsBtn2').addEventListener('click', () => RECORDS.open(className()));

// ---------- Settings ----------
const val = (name) => document.querySelector('input[name="' + name + '"]:checked').value;
function settings() { return { map: val('map'), time: +val('time'), items: val('items') === 'on', voice: val('voice'), bgm: val('bgm') === 'on', level: val('level') }; }
function applySettingsToForm(s) {
  if (!s) return;
  const set = (name, v) => { const r = document.querySelector('input[name="' + name + '"][value="' + v + '"]'); if (r) r.checked = true; };
  set('map', s.map); set('time', s.time); set('items', s.items ? 'on' : 'off'); set('voice', s.voice); set('bgm', s.bgm ? 'on' : 'off'); set('level', s.level || 'normal');
}
document.querySelectorAll('#lobby input[type=radio]').forEach((r) => r.addEventListener('change', () => {
  const s = settings();
  MG.buildMap(s.map); syncRec();
  if (roomRef) roomRef.child('settings').set(s);
}));

// ---------- Record the chant ----------
let recTimer = 0, recMeter = null, recPlaying = null;
const LEVEL_NOTE = { easy: '한 번 노래할 때 빠르기가 3번 바뀌어요.', normal: '빠르기가 6번 바뀌고, 가끔 속임수와 미션이 나와요.', hard: '빠르기가 10번 바뀌고, 속임수와 방해물이 많아요.' };
function syncRec(msg) {
  $('levelNote').textContent = LEVEL_NOTE[settings().level];
  const want = settings().voice === 'rec', has = VOICE.list.length > 0, full = VOICE.list.length >= VOICE.MAX;
  show('recBox', want); show('voiceNote', settings().voice === 'voice');
  if (!want) return;
  $('recMsg').textContent = msg || (full ? '목소리 ' + VOICE.MAX + '개가 다 찼어요. 새로 녹음하려면 하나를 지워 주세요.' : has ? '술래가 켜 둔 목소리를 돌아가며 써요. 한 번에 ' + VOICE.SECONDS + '초까지, ' + VOICE.MAX + '명까지 녹음할 수 있어요.' : '버튼을 누르고 "무궁화 꽃이 피었습니다"를 말해 주세요. 한 번에 ' + VOICE.SECONDS + '초까지 녹음돼요. 녹음은 이 컴퓨터에만 저장돼요.');
  $('recBtn').textContent = VOICE.recording ? '■ 다 말했어요' : has ? '● 새 목소리 녹음' : '● 녹음하기'; $('recBtn').disabled = full && !VOICE.recording; $('recBtn').classList.toggle('on', VOICE.recording);
}
function drawVoices() {
  $('recList').innerHTML = VOICE.list.map((r) => '<li data-id="' + r.id + '"><label title="게임에서 쓰기"><input type="checkbox" data-do="on"' + (r.on ? ' checked' : '') + ' aria-label="' + esc(r.name) + ' 쓰기"></label><input class="vname" data-do="name" maxlength="8" value="' + esc(r.name) + '" aria-label="목소리 이름"><button type="button" class="btn-s" data-do="play">▶ 듣기</button><button type="button" class="vdel" data-do="del" aria-label="' + esc(r.name) + ' 지우기">×</button></li>').join('');
}
const voiceOf = (el) => VOICE.list.find((r) => r.id === el.closest('li').dataset.id);
$('recList').addEventListener('change', (ev) => {
  const r = voiceOf(ev.target); if (!r) return;
  if (ev.target.dataset.do === 'on') { r.on = ev.target.checked; if (!VOICE.any()) syncRec('켜 둔 목소리가 없어서 기계 목소리가 나와요.'); else syncRec(); }
  else { r.name = ev.target.value.trim() || r.name; ev.target.value = r.name; }
  VOICE.saveIndex();
});
$('recList').addEventListener('click', async (ev) => {
  const what = ev.target.dataset.do; if (what !== 'play' && what !== 'del') return;
  const r = voiceOf(ev.target); if (!r) return;
  if (recPlaying) { recPlaying.stop(); recPlaying = null; cancelBar(); }
  if (what === 'play' && !VOICE.recording) { MG.ensureAudio(); if (!MG.audio.ctx) return; VOICE.rec = r; const p = recPlaying = VOICE.play(MG.audio.ctx, VOICE.build(r, TRICKS.sample(settings().level)));
    runBar(p.dur, () => MG.audio.ctx.currentTime - p.t0, (t) => '▶ ' + r.name + ' ' + t.toFixed(1) + ' / ' + p.dur.toFixed(1) + '초'); }
  else if (what === 'del' && await askConfirm(r.name + ' 녹음을 지울까요?', '지우면 되돌릴 수 없어요.', '지우기')) { VOICE.remove(r.id); drawVoices(); syncRec(); }
});
// the bar under the buttons: time left while recording, how far along while listening
let barId = 0;
function runBar(total, now, text, left) {
  cancelBar(); show('recTime', true);
  const draw = () => { const t = Math.min(total, Math.max(0, now())), k = t / total; $('recTimeText').textContent = text(t); $('recTimeBar').style.width = (left ? 1 - k : k) * 100 + '%'; $('recTime').classList.toggle('low', !!left && total - t <= 3); if (!left && t >= total) cancelBar(); };
  barId = setInterval(draw, 60); draw();
}
function cancelBar() { clearInterval(barId); show('recTime', false); }
async function recStop(timeUp) {
  cancelBar(); clearTimeout(recTimer); if (recMeter) { recMeter(); recMeter = null; }
  try {
    const r = await VOICE.stop(); drawVoices(); syncRec(r && timeUp === true ? VOICE.SECONDS + '초가 다 되어서 여기까지 녹음했어요. 잘렸으면 지우고 조금 더 빨리 말해 주세요.' : r && !r.kept ? '녹음했어요. 저장 공간이 부족해서 이 창을 닫으면 지워져요.' : '좋아요! 누구 목소리인지 이름을 적고 들어 보세요.');
    const box = $('recList').lastElementChild; if (box) { box.scrollIntoView({ block: 'nearest' }); const n = box.querySelector('.vname'); n.focus(); n.select(); }
  } catch (e) { syncRec(VOICE.errorText(e)); }
}
$('recBtn').addEventListener('click', async () => {
  if (VOICE.recording) return recStop();
  if (!VOICE.supported()) return syncRec('이 브라우저에서는 녹음할 수 없어요. 크롬이나 엣지로 열어 주세요.');
  if (recPlaying) recPlaying.stop(); MG.bgm.stop(); MG.ensureAudio();
  try {
    const stream = await VOICE.start(); syncRec('듣고 있어요… "무궁화 꽃이 피었습니다"');
    recTimer = setTimeout(() => recStop(true), VOICE.SECONDS * 1000);
    const t0 = performance.now(); runBar(VOICE.SECONDS, () => (performance.now() - t0) / 1000, (t) => '남은 시간 ' + Math.ceil(VOICE.SECONDS - t) + '초', true);
    if (MG.audio.ctx) {
      const src = MG.audio.ctx.createMediaStreamSource(stream), an = MG.audio.ctx.createAnalyser(), buf = new Uint8Array(512); an.fftSize = 512; src.connect(an);
      const id = setInterval(() => { an.getByteTimeDomainData(buf); let m = 0; for (const v of buf) m = Math.max(m, Math.abs(v - 128)); $('recLevel').style.width = Math.min(100, m * 1.6) + '%'; }, 60);
      recMeter = () => { clearInterval(id); src.disconnect(); $('recLevel').style.width = '0'; };
    }
  } catch (e) { syncRec(VOICE.errorText(e)); }
});
if (VOICE.load()) document.querySelector('input[name="voice"][value="rec"]').checked = true;
drawVoices(); syncRec();

// ---------- Room ----------
async function createRoom() {
  const old = localStorage.getItem('mg.hostRoom');
  if (old) { try { const h = await NET.room(old).child('host').get(); if (h.val() === NET.uid) await NET.room(old).remove(); } catch (e) {} }
  for (let tries = 0; tries < 12; tries++) {
    const c = String(1000 + Math.floor(Math.random() * 9000));
    const res = await NET.room(c).transaction((cur) => cur ? undefined : { host: NET.uid, createdAt: Date.now(), status: 'lobby', round: 0, settings: settings() });
    if (res.committed) { localStorage.setItem('mg.hostRoom', c); return c; }
  }
  throw new Error('방 번호를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}
async function resumeOrCreate() {
  const old = localStorage.getItem('mg.hostRoom');
  if (old) {
    try {
      const snap = await NET.room(old).get();
      const r = snap.val();
      if (r && r.host === NET.uid) { if (r.status !== 'lobby') await NET.room(old).update({ status: 'lobby' }); return old; }
    } catch (e) {}
  }
  return createRoom();
}
function attachRoom(c) {
  if (roomRef) roomRef.off();
  code = c; roomRef = NET.room(c);
  $('code').textContent = c; $('hCode').textContent = c;
  const url = location.origin + location.pathname.replace(/host(\.html)?$/, '') + '?code=' + c;
  $('joinUrl').textContent = url.replace(/^https?:\/\//, '');
  $('qr').innerHTML = '';
  try { new QRCode($('qr'), { text: url, width: 136, height: 136, correctLevel: QRCode.CorrectLevel.M }); } catch (e) {}
  roomRef.child('settings').get().then((s) => { applySettingsToForm(s.val()); syncRec(); MG.buildMap(settings().map); });
  roomRef.on('value', (snap) => {
    const r = snap.val();
    if (!r) { if (phase !== 'closed') { phase = 'closed'; showOnly('closed'); } return; }
    room = r; players = r.players || {}; posData = r.pos || {}; itemsData = r.items || {};
    syncRoster(); syncKids(); syncItems();
  });
}
function showOnly(id) { ['loading', 'setup', 'lobby', 'results', 'closed'].forEach((k) => show(k, k === id)); show('hud', id === 'hud'); }

function syncRoster() {
  const list = Object.entries(players).filter(([, p]) => p && p.name && !p.kicked).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  $('count').textContent = list.length;
  const ro = $('roster');
  if (!list.length) ro.innerHTML = '<span class="empty">아직 아무도 없어요. 학생들이 들어오면 여기에 이름이 나와요.</span>';
  else ro.innerHTML = list.map(([uid, p]) => '<span class="kid-chip"><i style="background:#' + MG.SHIRTS[(p.color || 0) % MG.SHIRTS.length].toString(16).padStart(6, '0') + '"></i>' + esc(p.name) + '<button type="button" data-kick="' + uid + '" aria-label="' + esc(p.name) + ' 내보내기" title="내보내기">×</button></span>').join('');
  const btn = $('startBtn');
  btn.disabled = !list.length;
  btn.textContent = list.length ? list.length + '명과 게임 시작' : '학생이 들어오면 시작할 수 있어요';
}
$('roster').addEventListener('click', async (ev) => {
  const uid = ev.target && ev.target.getAttribute('data-kick'); if (!uid || !players[uid]) return;
  if (!await askConfirm(players[uid].name + ' 학생을 내보낼까요?', '방 번호를 다시 넣으면 또 들어올 수 있어요.', '내보내기') || !players[uid]) return;
  roomRef.child('players/' + uid + '/kicked').set(true);
  setTimeout(() => { roomRef.child('players/' + uid).remove(); roomRef.child('pos/' + uid).remove(); }, 1500);
});

// ---------- Players drawn on screen ----------
function syncKids() {
  for (const uid of Object.keys(kids)) if (!players[uid] || players[uid].kicked) { MG.removeKid(kids[uid].kid); delete kids[uid]; }
  for (const [uid, p] of Object.entries(players)) {
    if (!p || !p.name || p.kicked) continue;
    let e = kids[uid];
    if (e && e.lookKey !== MG.lookKey(p)) { MG.removeKid(e.kid); e.kid = MG.makeKid(p, p.name, false); e.lookKey = MG.lookKey(p); if (e.kid.label) e.kid.label.visible = showNames; }
    if (!e) {
      const start = MG.slotPos(p.slot != null ? p.slot : Object.keys(kids).length);
      e = kids[uid] = MG.newEntity(MG.makeKid(p, p.name, false), start.x, start.z); e.lookKey = MG.lookKey(p);
      e.tx = e.x; e.tz = e.z; e.state = p.state || 'lobby';
      if (e.kid.label) e.kid.label.visible = showNames;
    }
    const st = p.state || 'lobby';
    if (st === 'out' && e.state !== 'out') { MG.launchBalloon(e.x, e.z, true); }
    e.state = st === 'lobby' ? 'play' : st;
    const d = posData[uid];
    if (d) {
      e.tx = d.x; e.tz = d.z; e.faceY = d.r; e.pose = MG.POSE_CODES[d.p || 0] || 'none';
      e.shield = !!(d.f & 1); e.frozen = !!(d.f & 2);
      if (d.tb && !e.tumble) MG.startTumble(e, d.tb);
    }
  }
}
function updateKids(dt, time) {
  const k = 1 - Math.exp(-10 * dt);
  for (const e of Object.values(kids)) {
    const px = e.x, pz = e.z;
    if (e.tumble) { e.tumble.t += dt; if (e.tumble.t >= MG.MAP.tumbleDur) e.tumble = null; }
    if (e.tx != null) { e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k; }
    e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vz = (e.z - pz) / Math.max(dt, 1e-3);
    const pose = e.pose; if (Math.hypot(e.vx, e.vz) > C.MOVE_LIMIT && pose !== 'land') e.pose = 'none';
    MG.animateKid(e, dt, time);
    e.pose = pose;
    MG.fitLabel(e.kid, phase === 'lobby' ? 0 : window.innerHeight * 0.046);
  }
}
function syncItems() {
  MG.items.forEach((_, i) => { const d = itemsData[i]; MG.setItemActive(i, !(d && d.t)); });
}
function counts() {
  let a = 0, p = 0, o = 0;
  for (const pl of Object.values(players)) { if (!pl || !pl.name || pl.kicked || pl.slot == null) continue; if (pl.state === 'pass') p++; else if (pl.state === 'out') o++; else a++; }
  return { a, p, o };
}

// ---------- Game flow ----------
$('startBtn').addEventListener('click', startRound);
$('againBtn').addEventListener('click', startRound);
$('toLobbyBtn').addEventListener('click', () => { roomRef.update({ status: 'lobby' }); phase = 'lobby'; showOnly('lobby'); MG.bgm.stop(); });
$('newRoomBtn').addEventListener('click', async () => { if (!await askConfirm('새 방을 만들까요?', '지금 방은 닫히고, 들어온 학생들은 새 번호로 다시 들어와야 해요.', '새 방 만들기')) return; localStorage.removeItem('mg.hostRoom'); try { if (roomRef) { roomRef.off(); await roomRef.remove(); } } catch (e) {} for (const u of Object.keys(kids)) { MG.removeKid(kids[u].kid); delete kids[u]; } phase = 'lobby'; attachRoom(await createRoom()); });
const closeRoom = async () => { if (!await askConfirm('방을 닫을까요?', '학생들이 모두 나가고, 이 방의 기록이 지워져요.', '방 닫기')) return; stopSpeech(); MG.bgm.stop(); localStorage.removeItem('mg.hostRoom'); phase = 'closed'; if (roomRef) { roomRef.off(); await roomRef.remove(); } showOnly('closed'); };
$('closeRoomBtn').addEventListener('click', closeRoom);
$('closeRoomBtn2').addEventListener('click', closeRoom);
$('endBtn').addEventListener('click', async () => { if (await askConfirm('게임을 끝낼까요?', '아직 달리는 학생은 시간 초과로 처리돼요. 묻는 동안에도 게임은 계속돼요.', '게임 끝내기')) finishRound(); });
$('namesBtn').addEventListener('click', () => {
  showNames = !showNames; $('namesBtn').textContent = showNames ? '이름 숨기기' : '이름 보이기';
  for (const e of Object.values(kids)) if (e.kid.label) e.kid.label.visible = showNames;
});
$('muteBtn').addEventListener('click', () => {
  MG.audio.muted = !MG.audio.muted; $('muteBtn').textContent = MG.audio.muted ? '소리 끔' : '소리 켬'; $('muteBtn').setAttribute('aria-pressed', String(MG.audio.muted));
  if (MG.audio.muted) { stopSpeech(); if (doll.state === 'sing' && doll.voice) { doll.voice = false; doll.token++; doll.dur = Math.max(doll.estDur, doll.t + 0.3); } }
  else MG.ensureAudio();
});
$('qBtn').addEventListener('click', () => { const order = ['auto', '0', '1', '2']; MG.setQuality(order[(order.indexOf(MG.q.setting) + 1) % 4]); });

async function startRound() {
  if (VOICE.recording) await recStop();
  if (recPlaying) { recPlaying.stop(); recPlaying = null; cancelBar(); }
  MG.ensureAudio();
  if (speech.ok && !speech.voice) pickVoice();
  const s = settings();
  const list = Object.entries(players).filter(([, p]) => p && p.name && !p.kicked).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
  if (!list.length) return;
  const seed = 1 + Math.floor(Math.random() * 1e9);
  MG.buildMap(s.map); MG.placeCourse(seed, s.items); MG.hazards.set(s.items ? s.level : 'easy', seed); MG.clearFx(); TRICKS.reset();
  const startAt = NET.now() + 3600, endAt = startAt + s.time * 1000;
  const itemsObj = {}; MG.items.forEach((_, i) => { itemsObj[i] = { t: false }; });
  const up = { status: 'countdown', settings: s, seed, startAt, endAt, round: (room.round || 0) + 1, doll: { state: 'idle', lit: 0, cycle: 0 }, pos: null, events: null, items: MG.items.length ? itemsObj : null };
  list.forEach(([uid], i) => { Object.assign(up, { ['players/' + uid + '/slot']: i, ['players/' + uid + '/state']: 'play', ['players/' + uid + '/score']: 0, ['players/' + uid + '/passTime']: null, ['players/' + uid + '/why']: null }); });
  try { await roomRef.update(up); } catch (e) { $('lobbyErr').textContent = NET.errorText(e); return; }
  for (const [uid, p] of list) { const e = kids[uid]; if (e) { const sp = MG.slotPos(list.findIndex(([u]) => u === uid)); e.x = e.tx = sp.x; e.z = e.tz = sp.z; e.state = 'play'; e.sit = 0; e.tumble = null; } }
  doll.state = 'idle'; doll.cycle = 0; doll.yaw = 0; doll.again = doll.mad = false; doll.next = null; MG.songExtras({}); MG.setDoll(0, false); MG.renderSong(0);
  if (s.voice !== 'melody' && speech.ok) { try { if (voiceActive() && Object.keys(speech.D).length < 2) calibrateVoice(); else { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } } catch (e) { speech.calibrating = false; } }
  if (s.bgm) MG.bgm.start(); else MG.bgm.stop();
  MG.q.samples = []; MG.q.measure = true;
  phase = 'countdown'; MG.intro = true; resultsShownFor = 0; showOnly('hud'); show('countdown', true);
}
let lastCount = -1;
function updateCountdown() {
  const left = (room.startAt - NET.now()) / 1000;
  const n = Math.ceil(left - 0.2);
  if (n !== lastCount) { lastCount = n; $('countdown').textContent = n > 0 ? n : '시작!'; MG.sfx.count(n <= 0); }
  if (left <= 0) {
    show('countdown', false); phase = 'play'; MG.intro = false;
    roomRef.update({ status: 'play' });
    doll.state = 'pause'; doll.t = 0; doll.dur = 0.8;
    MG.toast('노래하는 동안 앞으로!', 3);
  }
}
const dollRef = () => roomRef.child('doll');
// g: time to stop · hide: listen only · m: mission pose · mad: hurrying · h: clock of the moving obstacles
function setDollState(state) {
  doll.state = state; const p = doll.plan, d = { state, lit: doll.lit, cycle: doll.cycle, g: p.grace, hide: p.hide || null, m: p.mission || null, mad: doll.mad || null, h: Math.round(MG.hazards.t * 100) / 100 };
  dollRef().update(d); MG.songExtras(d); if (state !== 'sing') show('singer', false);
}
// is the leader close to the finish?
function leaderNear() { let z = 99; for (const e of Object.values(kids)) if (e.state === 'play') z = Math.min(z, e.z); return z < 0; }
function startTurn() { doll.rec = null; doll.lit = MG.SYL.length; MG.renderSong(doll.lit, false); doll.t = 0; setDollState('turn'); MG.sfx.turn(); }
function setLit(n) { if (n === doll.lit) return; doll.lit = n; MG.renderSong(n, doll.state === 'watch'); dollRef().child('lit').set(n); }
// decide the next chant while the 술래 is still looking, so working out the sound never delays it
function prepNext() {
  const s = settings(), who = recActive() ? VOICE.next() : null;
  const plan = TRICKS.plan(s.level, s.time - (room.endAt - NET.now()) / 1000, s.time, s.level !== 'easy' && leaderNear(), !MG.audio.muted, !who && voiceActive());
  doll.next = { plan, who, built: who ? VOICE.build(who, plan) : null };
}
function dollSing() {
  doll.t = 0; doll.si = 0; doll.token++; doll.spokeEnd = false; doll.lit = 0;
  stopSpeech();
  doll.voice = voiceActive();
  if (!doll.next || doll.next.who && !recActive()) prepNext();
  const { plan, who, built } = doll.next, wasMad = doll.mad; doll.next = null;
  doll.plan = plan; doll.mad = plan.mad;
  if (doll.mad && !wasMad) MG.toast('술래가 조급해졌어요! 더 빨라져요', 2.5);
  show('singer', !!who); if (who) $('singer').textContent = '🎤 ' + who.name;
  if (who) {
    doll.rec = VOICE.play(MG.audio.ctx, built);
    doll.syl = doll.rec.syl; doll.estDur = doll.dur = doll.rec.dur + 0.05;
  } else if (doll.voice) {
    const cuts = [0, ...plan.cuts, TRICKS.SLOTS], rates = TRICKS.fit(Object.assign({}, plan, { len: Math.max(1.2, plan.len - 0.2 * cuts.length) }), Array(TRICKS.SLOTS).fill(speech.sps1 / 2), 0.5, 2.8);
    let before = -1;
    doll.parts = cuts.slice(0, -1).map((c, i) => {
      const text = MG.SYL.slice(c / 2, cuts[i + 1] / 2).join('');
      let k = 0; VOICE_RATES.forEach((v, j) => { if (Math.abs(Math.log(v / rates[c])) < Math.abs(Math.log(VOICE_RATES[k] / rates[c]))) k = j; });
      if (Math.abs(k - before) < 2 && i) k = plan.rates[c] > plan.rates[c - 1] ? before + 2 : before - 2;      // always a step you can hear
      if (k < 0) k = before + 2; if (k >= VOICE_RATES.length) k = before - 2;
      const rate = VOICE_RATES[before = k];
      return { text, n: text.length, rate, idx: text, gap: c === TRICKS.SLOTS / 2 ? plan.gap : 0 };
    });
    const syl = []; let t = 0.15;
    doll.parts.forEach((p) => { const step = speechLen(p.idx, p.rate) / p.n; t += speech.lead + p.gap; for (let i = 0; i < p.n; i++) { syl.push(t); t += step; } t += speech.tail + 0.15; });
    doll.syl = syl; doll.estDur = doll.dur = t; doll.maxT = t * 2 + 2; doll.singStart = performance.now();
    speakParts(doll.parts, doll.token);
  } else {
    const mel = TRICKS.melody(plan); doll.syl = mel.syl; doll.estDur = doll.dur = mel.dur;
  }
  setDollState('sing'); MG.renderSong(0, false);
}
function updateDoll(dt) {
  switch (doll.state) {
    case 'pause':
      doll.t += dt; if (doll.t < doll.dur || (speech.calibrating && doll.t < 5)) break;
      if (doll.again) { doll.again = false; doll.plan = { grace: doll.plan.grace, watch: rand(1.1, 1.9) }; startTurn(); } else dollSing();   // the second look comes without a chant
      break;
    case 'feint':
      doll.t += dt; doll.yaw = MG.feintYaw(doll.t);
      if (doll.t >= 0.6) { doll.yaw = 0; if (doll.plan.feint === 'turn') startTurn(); else { doll.t = 0; doll.lit = 0; doll.dur = rand(0.15, 0.5); setDollState('pause'); MG.renderSong(0, false); } }
      break;
    case 'sing': {
      doll.t = doll.rec ? MG.audio.ctx.currentTime - doll.rec.t0 : doll.t + dt;     // a recording keeps its own time
      const vDone = doll.voice && voiceDone();
      let lit;
      if (doll.voice) lit = vDone ? MG.SYL.length : voiceLitNow();
      else { lit = 0; while (lit < MG.SYL.length && doll.t >= doll.syl[lit]) lit++; }
      if (lit > doll.si) { if (!doll.voice && !doll.rec) for (let i = doll.si; i < lit; i++) MG.sfx.note(i); doll.si = lit; setLit(lit); }
      if (doll.voice ? (vDone && doll.t > 0.2) || doll.t > doll.maxT : doll.t >= doll.dur) {
        if (doll.voice && !vDone) { stopSpeech(); doll.token++; }
        setLit(MG.SYL.length);
        if (doll.plan.feint) { doll.rec = null; doll.t = 0; setDollState('feint'); MG.sfx.turn(); } else startTurn();
      }
      break;
    }
    case 'turn':
      doll.t += dt; doll.yaw = ease(doll.t / doll.plan.grace) * Math.PI;
      if (doll.t >= doll.plan.grace) { doll.t = 0; doll.dur = doll.plan.watch; doll.yaw = Math.PI; doll.beatT = 0; setDollState('watch'); MG.renderSong(MG.SYL.length, true); if (!doll.next) setTimeout(() => { if (phase === 'play' && !doll.next) prepNext(); }, 300); }
      break;
    case 'watch':
      doll.t += dt; doll.beatT -= dt; if (doll.beatT <= 0) { doll.beatT = 0.5; MG.sfx.beat(); }
      if (doll.t >= doll.dur) { doll.again = !!doll.plan.again; doll.cycle++; doll.t = 0; doll.lit = 0; setDollState('back'); MG.renderSong(0, false); }
      break;
    case 'back':
      doll.t += dt; doll.yaw = Math.PI * (1 - ease(doll.t / 0.45));
      if (doll.t >= 0.45) { doll.yaw = 0; doll.t = 0; doll.dur = doll.again ? rand(0.25, 0.7) : rand(0.2, 0.6); setDollState('pause'); }
      break;
  }
  MG.setDoll(doll.yaw, doll.state === 'watch');
  MG.signal(doll.state === 'watch' || doll.state === 'turn' ? 'stop' : doll.state === 'sing' ? 'go' : null);
}
let itemCheck = 0;
function respawnItems(dt) {
  itemCheck -= dt; if (itemCheck > 0) return; itemCheck = 1;
  const now = NET.now();
  for (const [i, d] of Object.entries(itemsData)) if (d && d.t && d.at && now - d.at > 12000) roomRef.child('items/' + i).set({ t: false });
}
function finishRound() {
  if (phase !== 'play' && phase !== 'countdown') return;
  if (cfDone) cfDone(false);
  show('countdown', false); MG.intro = false;
  show('singer', false);
  phase = 'done'; stopSpeech(); doll.token++; doll.state = 'idle'; MG.setDoll(0, false);
  MG.signal(null); MG.songExtras({}); MG.hazards.paused = true;
  roomRef.update({ status: 'done', 'doll/state': 'idle' });
  setTimeout(showResults, 1800);
}
function setAllRanks(on) { showAllRanks = on; $('rankTable').classList.toggle('all', on); $('allRanksBtn').textContent = on ? '10등까지만 보기' : '전체 순위 보기'; }
$('allRanksBtn').addEventListener('click', () => setAllRanks(!showAllRanks));
function showResults() {
  if (phase !== 'done') return;
  MG.q.measure = false;
  const list = Object.values(players).filter((p) => p && p.name && !p.kicked && p.slot != null);
  list.sort(MG.rankSort);
  if (list.length) $('savedNote').textContent = RECORDS.add({ cls: className(), map: room.settings.map, level: room.settings.level }, list) ? '순위를 저장했어요.' : '저장 공간이 부족해서 순위를 저장하지 못했어요.';
  const passed = list.filter((p) => p.state === 'pass').length;
  $('resHead').textContent = list.length + '명 중 ' + passed + '명 통과!';
  MG.podium($('podium'), list, esc);
  const from = Math.min(3, passed);
  $('rankBody').innerHTML = list.map((p, i) => i < from ? '' : '<tr' + (i >= 10 ? ' class="more"' : '') + '><td class="n">' + (i + 1) + '</td><td>' + esc(p.name) + '</td><td class="' + (p.state === 'pass' ? 'pass">통과' : 'out">' + (p.why === 'time' ? '시간 초과' : '탈락')) + '</td><td>' + (p.score || 0) + '</td><td>' + (p.passTime ? Math.round(p.passTime) + '초' : '-') + '</td></tr>').join('');
  show('rankTable', list.length > from);
  show('allRanksBtn', list.length > 10); setAllRanks(false);
  showOnly('results');
  MG.bgm.setLevel(0.25);
}

// ---------- Camera ----------
const camPos = new THREE.Vector3(0, 20, 60), camLook = new THREE.Vector3(0, 0, -6), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
let orbit = 0;
const FOV = 40;
function setFov(f) { if (MG.fov === f) return; MG.fov = f; MG.resize(); }
function updateCamera(dt) {
  setFov(phase === 'countdown' || phase === 'play' || phase === 'done' ? FOV : 0);
  if (phase === 'lobby' || phase === 'loading' || phase === 'setup' || phase === 'closed') {
    orbit += dt * 0.1;
    MG.camera.position.set(Math.sin(orbit) * 30, 15, 6 + Math.cos(orbit) * 34); MG.camera.lookAt(0, 2, -4); return;
  }
  // keep the last runner near the bottom of the screen and the 술래's head under the song bar
  let maxZ = -50;
  for (const e of Object.values(kids)) if (e.state === 'play') maxZ = Math.max(maxZ, e.z);
  if (maxZ < C.FINISH_Z + 14) maxZ = C.FINISH_Z + 14;
  const t = Math.tan(FOV * Math.PI / 360), h = 17 * Math.max(1, 1.6 / MG.camera.aspect), span = Math.atan(0.8 * t) + Math.atan(0.5 * t);
  let d = 26; for (let i = 0; i < 4; i++) d = h / Math.tan(span + Math.atan((h - 11) / (d + maxZ - C.DOLL_Z)));
  const pitch = Math.atan(h / d) - Math.atan(0.8 * t), z = maxZ + 1.5 + d, k = 1 - Math.exp(-1.8 * dt);
  camPos.lerp(tmpA.set(0, h, z), k); camLook.lerp(tmpB.set(0, h - Math.tan(pitch) * 40, z - 40), k);
  MG.camera.position.copy(camPos); MG.camera.lookAt(camLook);
}

// ---------- Trying it out alone ----------
// this screen has no character of its own, so say where to go
$('tryBtn').addEventListener('click', () => { window.open(location.href.replace(/host(\.html)?([?#].*)?$/, '') + '?code=' + code, '_blank'); });
let whereT = 0;
addEventListener('keydown', (ev) => {
  if (phase !== 'play' && phase !== 'countdown') return;
  if (!/^(Key[WASDQE]|Arrow)/.test(ev.code) || performance.now() < whereT) return;
  whereT = performance.now() + 4000; MG.toast('여기는 선생님 화면이에요. 캐릭터는 학생 화면에서 움직여요', 3.5);
});

// ---------- Loop ----------
MG.loop((dt, time) => {
  if (phase === 'countdown') updateCountdown();
  if (phase === 'play') {
    updateDoll(dt); respawnItems(dt);
    MG.hazards.paused = doll.state === 'turn' || doll.state === 'watch';
    const left = (room.endAt - NET.now()) / 1000;
    $('timer').textContent = MG.fmtTime(left); $('timer').classList.toggle('low', left <= 15);
    const c = counts();
    if (left <= 0 || (c.a === 0 && c.p + c.o > 0)) finishRound();
  }
  if (phase === 'play' || phase === 'countdown' || phase === 'done') {
    const c = counts(); $('sAlive').textContent = c.a; $('sPass').textContent = c.p; $('sOut').textContent = c.o;
    let v = 0.42;
    if (phase === 'countdown') v = 0.3;
    else if (phase === 'play') v = (doll.state === 'turn' || doll.state === 'watch' || doll.state === 'feint') ? 0 : doll.state === 'sing' ? (doll.voice || doll.rec ? 0.12 : 0.2) : 0.42;
    else v = 0.25;
    MG.bgm.setLevel(v);
  }
  if (phase !== 'play') MG.hazards.paused = true;
  MG.hazards.update(dt);
  updateKids(dt, time);
  updateCamera(dt);
});

// ---------- Boot ----------
(async function boot() {
  if (!MG.ok) { $('loadErr').textContent = '이 컴퓨터에서 3D(WebGL)를 켤 수 없어요. 크롬 최신 버전으로 열어 주세요.'; return; }
  MG.buildMap('school');
  if (!NET.configured()) { showOnly('setup'); $('setupErr').textContent = 'js/config.js에 아직 설정값이 없어요.'; return; }
  try {
    await NET.init();
    const c = await resumeOrCreate();
    attachRoom(c);
    phase = 'lobby'; showOnly('lobby');
  } catch (e) { $('loadErr').textContent = NET.errorText(e); }
})();
if (window.__silentTest) window.__host = { get kids() { return kids; }, get room() { return room; }, get phase() { return phase; } };
})();
