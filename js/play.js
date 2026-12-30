// Student screen: join with a room number, play with your own character.
(function () {
'use strict';
const { $, rand, pick, clamp, ease } = MG.util;
const C = MG.C;
const show = (id, on) => { $(id).hidden = !on; };
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const OVERLAYS = ['join', 'wait', 'result', 'gone'];
function showOnly(id) { OVERLAYS.forEach((k) => show(k, k === id)); const inGame = id === 'hud'; show('hud', inGame); show('touchzone', inGame); syncJoy(); }
// a faint joystick waits at the bottom left; a finger or the mouse can push it
function syncJoy() { joyEl.hidden = zone.hidden; if (!joy.active) { joyEl.style.left = joyEl.style.top = ''; joyEl.classList.remove('on'); } }

let code = null, roomRef = null, room = null, players = {}, posData = {}, itemsData = {};
let myName = '', joined = false, myRound = 0, phase = 'join';
let me = null, marker = null, score = 0, poseWins = 0, tumbles = 0, itemsTaken = 0, lastPose = null;
const others = {};
const dl = { state: 'idle', lit: 0, cycle: 0, yaw: 0 };   // 술래 as seen on this screen
let lastEventAt = 0;

// ---------- My look ----------
let myLook = MG.ok ? MG.randomLook() : { color: 0, hair: 0, outfit: 0 };
try { const l = JSON.parse(localStorage.getItem('mg.look')); if (l && MG.ok) myLook = MG.lookOf(l); } catch (e) {}
function changeLook(part, v) {
  const n = { hair: MG.HAIR_NAMES, outfit: MG.OUTFIT_NAMES, color: MG.SHIRTS }[part].length;
  myLook = Object.assign({}, myLook, { [part]: (v + n) % n });
  try { localStorage.setItem('mg.look', JSON.stringify(myLook)); } catch (e) {}
  if (roomRef) roomRef.child('players/' + NET.uid).update(myLook);
}
document.querySelectorAll('[data-look]').forEach((b) => b.addEventListener('click', () => changeLook(b.dataset.look, myLook[b.dataset.look] + +b.dataset.dir)));
$('lkColors').innerHTML = MG.SHIRTS.map((c, i) => '<button type="button" data-c="' + i + '" aria-label="색 ' + (i + 1) + '" style="background:#' + c.toString(16).padStart(6, '0') + '"></button>').join('');
$('lkColors').addEventListener('click', (ev) => { const c = ev.target.getAttribute('data-c'); if (c != null) changeLook('color', +c); });

// ---------- Join ----------
const params = new URLSearchParams(location.search);
if (params.get('code')) $('codeIn').value = params.get('code').replace(/\D/g, '').slice(0, 4);
try { $('nameIn').value = localStorage.getItem('mg.name') || ''; } catch (e) {}
$('joinForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  MG.ensureAudio();
  const c = $('codeIn').value.replace(/\D/g, ''), n = $('nameIn').value.trim().slice(0, 8);
  const err = $('joinErr'); err.textContent = '';
  if (c.length !== 4) { err.textContent = '방 번호는 숫자 4개예요.'; return; }
  if (!n) { err.textContent = '이름을 써 주세요.'; return; }
  if (!NET.configured()) { err.textContent = '아직 서버 설정이 안 되어 있어요. 선생님께 알려 주세요.'; return; }
  $('joinBtn').disabled = true; $('joinBtn').textContent = '들어가는 중…';
  try {
    if (!NET.uid) await NET.init();
    const ref = NET.room(c), snap = await ref.get();
    if (!snap.exists()) throw { mine: '그런 방이 없어요. 방 번호를 다시 확인해 주세요.' };
    const r = snap.val(), count = Object.keys(r.players || {}).length;
    if (count >= 40) throw { mine: '방이 꽉 찼어요.' };
    await ref.child('players/' + NET.uid).set({ name: n, ...myLook, joinedAt: NET.TS(), state: 'lobby' });
    ref.child('players/' + NET.uid).onDisconnect().remove();
    ref.child('pos/' + NET.uid).onDisconnect().remove();
    try { localStorage.setItem('mg.name', n); } catch (e) {}
    code = c; roomRef = ref; myName = n; joined = true;
    $('wCode').textContent = c;
    roomRef.on('value', (s) => onRoom(s.val()));
  } catch (e) {
    err.textContent = e && e.mine ? e.mine : NET.errorText(e);
    $('joinBtn').disabled = false; $('joinBtn').textContent = '들어가기';
  }
});
$('leaveBtn').addEventListener('click', async () => { try { if (roomRef) { roomRef.off(); await roomRef.child('players/' + NET.uid).remove(); } } catch (e) {} location.href = location.pathname; });
function gone(title, sub) {
  if (phase === 'gone') return; phase = 'gone';
  if (roomRef) roomRef.off();
  $('goneTitle').textContent = title; $('goneSub').textContent = sub; showOnly('gone');
}

// ---------- Room updates ----------
function onRoom(r) {
  if (!r) { gone('방이 닫혔어요', '선생님께 새 방 번호를 물어보세요.'); return; }
  room = r; players = r.players || {}; posData = r.pos || {}; itemsData = r.items || {};
  const mine = players[NET.uid];
  if (!mine) { gone('방에서 나왔어요', '다시 들어오려면 처음으로 가서 방 번호를 넣어 주세요.'); return; }
  if (mine.kicked) { gone('선생님이 방에서 내보냈어요', '궁금한 점은 선생님께 여쭤 보세요.'); return; }
  if (r.settings && phase === 'wait') MG.buildMap(r.settings.map);
  const st = r.status;
  if (st === 'lobby') { if (phase !== 'wait') enterWait(); }
  else if (st === 'countdown' || st === 'play') {
    if (r.round !== myRound) { if (mine.slot != null) startLocalRound(); else if (phase !== 'wait') enterWait(true); }
  } else if (st === 'done') { if (phase === 'countdown' || phase === 'play') endLocalRound(); }
  if (phase === 'wait') renderWait(st !== 'lobby' && mine.slot == null);
  if (phase === 'play' || phase === 'countdown' || phase === 'done') {
    onDoll(r.doll || {});
    syncItems(); syncOthers(); handleEvent(r.events && r.events[NET.uid]);
  }
}
function enterWait(late) { phase = 'wait'; MG.intro = false; MG.q.measure = false; showOnly('wait'); if (room && room.settings) MG.buildMap(room.settings.map); renderWait(late); }
function renderWait(late) {
  $('wTitle').textContent = late ? '지금 판이 끝나면 같이 해요' : '선생님이 시작하기를 기다려요';
  const list = Object.values(players).filter((p) => p && p.name && !p.kicked);
  $('wSub').textContent = '지금 들어온 친구들 ' + list.length + '명' + (room && room.settings ? ' · 맵: ' + MG.MAPS[room.settings.map].name + ' · 난이도: ' + ({ easy: '쉬움', hard: '어려움' }[room.settings.level] || '보통') : '');
  const mine = players[NET.uid];
  if (mine) {
    const l = MG.lookOf(mine); $('meImg').src = MG.portrait(mine); $('meName').textContent = mine.name; $('lkHair').textContent = MG.HAIR_NAMES[l.hair]; $('lkOutfit').textContent = MG.OUTFIT_NAMES[l.outfit];
    document.querySelectorAll('#lkColors button').forEach((b, i) => b.classList.toggle('on', i === l.color));
  }
  $('wRoster').innerHTML = Object.entries(players).filter(([, p]) => p && p.name && !p.kicked).sort((a, b) => (b[0] === NET.uid) - (a[0] === NET.uid)).map(([uid, p]) => '<span class="kid-chip' + (uid === NET.uid ? ' mine' : '') + '" style="padding-right:12px"><i style="background:#' + MG.SHIRTS[(p.color || 0) % MG.SHIRTS.length].toString(16).padStart(6, '0') + '"></i>' + esc(p.name) + '</span>').join('');
}

// ---------- Round ----------
function startLocalRound() {
  const r = room, mine = players[NET.uid];
  myRound = r.round;
  MG.buildMap(r.settings.map); MG.placeCourse(r.seed, r.settings.items); MG.hazards.set(r.settings.items ? r.settings.level || 'normal' : 'easy', r.seed); MG.clearFx();
  const sp = MG.slotPos(mine.slot);
  if (!me || me.lookKey !== MG.lookKey(mine)) {
    const kid = MG.makeKid(mine, '나', true); if (me) { MG.removeKid(me.kid); me.kid = kid; } else me = MG.newEntity(kid, sp.x, sp.z);
    me.lookKey = MG.lookKey(mine); marker = MG.addMarker(kid);
  }
  Object.assign(me, { x: sp.x, z: sp.z, vx: 0, vz: 0, state: 'play', sit: 0, pose: 'none', poseT: 9, tumble: null, landedAt: null, shield: false, frozen: false,
    frozenUntil: null, safeCycle: -1, speedT: 0, slowT: 0, reverseT: 0, watchPose: null, nearMiss: false, why: null, passTime: null, knock: null, hitWait: 0, wet: false, mission: null }); MG.songExtras({}); dl.mad = false;
  me.kid.root.rotation.y = 0; MG.intro = NET.now() < r.startAt;
  score = 0; poseWins = 0; tumbles = 0; itemsTaken = 0; lastPose = null;
  dl.state = 'idle'; dl.lit = 0; dl.cycle = 0; dl.yaw = 0; MG.setDoll(0, false); MG.renderSong(0);
  camPos.set(me.x * 0.85, 9, me.z + 16);
  for (const uid of Object.keys(others)) { const o = others[uid]; o.state = 'play'; o.sit = 0; }
  MG.q.samples = []; MG.q.measure = true;
  stopWatching();
  phase = 'countdown'; showOnly('hud'); show('countdown', true); lastCount = -1;
  updateStats(); writePos(true);
}
// until the first step, keep saying how to move
let moved = false, hintT = 0;
function moveHint(dt) {
  if (moved || me.state !== 'play') return;
  hintT -= dt; if (hintT > 0) return; hintT = 3;
  MG.toast(isTouch ? '왼쪽 아래 동그라미를 위로 밀어요!' : 'W 키나 ↑ 키를 꾹 눌러요!', 2.7);
}
let lastCount = -1;
function updateCountdown() {
  const left = (room.startAt - NET.now()) / 1000, n = Math.ceil(left - 0.2);
  if (n !== lastCount) { lastCount = n; $('countdown').textContent = n > 0 ? n : '시작!'; MG.sfx.count(n <= 0); }
  if (left <= 0) { show('countdown', false); phase = 'play'; MG.intro = false; moved = false; hintT = 0; }
}
function writeMe(extra) { if (roomRef) roomRef.child('players/' + NET.uid).update(Object.assign({ state: me.state, score }, extra || {})); }
function eliminate(why) {
  if (me.state !== 'play') return;
  me.state = 'out'; me.why = why; me.vx = me.vz = 0; me.tumble = null; me.pose = 'none'; me.shield = false; me.frozenUntil = null;
  MG.launchBalloon(me.x, me.z, true);
  writeMe({ why }); updateStats();
  watchSoon(1600);
}
// ---------- Watching friends after my own run is over ----------
let watching = false, watchUid = null;
const runners = () => Object.keys(others).filter((u) => others[u].state === 'play').sort((a, b) => others[a].z - others[b].z);
function watchSoon(ms) { const r = myRound; setTimeout(() => { if (phase === 'play' && myRound === r) startWatching(); }, ms); }
function startWatching() {
  watching = true; watchUid = null;
  const t = $('specTitle'), pass = me.state === 'pass';
  t.textContent = pass ? '통과!' : '탈락!'; t.className = pass ? 'pass' : '';
  show('spec', true); show('actions', false); show('touchzone', false); syncJoy(); $('hud').classList.add('watching');
  stepWatch(0);
}
function stopWatching() { watching = false; watchUid = null; show('spec', false); show('actions', true); $('hud').classList.remove('watching'); }
function stepWatch(dir) {
  const list = runners(), i = list.indexOf(watchUid);
  watchUid = !list.length ? null : i < 0 ? list[0] : list[(i + dir + list.length) % list.length];
  $('specName').textContent = watchUid && players[watchUid] ? players[watchUid].name + ' 구경하는 중' : '모두 끝날 때까지 기다려요';
  $('specPrev').disabled = $('specNext').disabled = list.length < 2;
}
$('specPrev').addEventListener('click', () => stepWatch(-1));
$('specNext').addEventListener('click', () => stepWatch(1));

function endLocalRound() {
  MG.intro = false; show('countdown', false);
  if (me && me.state === 'play') { me.state = 'out'; me.why = 'time'; writeMe({ why: 'time' }); }
  phase = 'done'; MG.q.measure = false;
  MG.signal(null); MG.songExtras({}); $('vignette').classList.remove('on');
  const r = myRound; setTimeout(() => { if (phase === 'done' && myRound === r) showResult(); }, 1500);
}
function showResult() {
  if (phase === 'gone') return;
  const p = me, t = $('resTitle');
  if (p.state === 'pass') { t.textContent = '통과!'; t.className = 'pass'; $('resEyebrow').textContent = '결승선 도착'; $('resSub').textContent = Math.round(p.passTime) + '초 만에 결승선을 넘었어요.'; }
  else if (p.state === 'out') { t.textContent = '탈락!'; t.className = 'out'; $('resEyebrow').textContent = p.why === 'time' ? '시간 끝' : '물풍선 퐁!'; $('resSub').textContent = p.why === 'time' ? '시간 안에 결승선에 닿지 못했어요.' : '술래가 볼 때 움직이거나 포즈를 바꿨어요.'; }
  else { t.textContent = '아직 달리는 중'; t.className = ''; $('resEyebrow').textContent = '결과'; $('resSub').textContent = ''; }
  $('resScore').textContent = score + '점';
  $('resDetail').textContent = '포즈 성공 ' + poseWins + '번 · 덤블링 ' + tumbles + '번 · 아이템 ' + itemsTaken + '개';
  renderRank();
  stopWatching(); showOnly('result');
}
function renderRank() {
  const list = Object.entries(players).filter(([, p]) => p && p.name && !p.kicked && p.slot != null).map(([uid, p]) => Object.assign({ uid }, p, uid === NET.uid ? { state: me.state, score } : null)).sort(MG.rankSort);
  MG.podium($('podium'), list, esc);
  // the place is shown only to the student, and only after reaching the finish
  if (me.state === 'pass') $('resScore').textContent = (list.findIndex((p) => p.uid === NET.uid) + 1) + '등 · ' + score + '점';
}

// ---------- 술래 ----------
const isFrozen = () => me.frozenUntil != null && dl.cycle < me.frozenUntil;
function onDoll(d) {
  const st = d.state || 'idle', lit = d.lit || 0, cyc = d.cycle || 0;
  dl.cycle = cyc; dl.g = d.g || C.GRACE;
  if (d.h != null && Math.abs(MG.hazards.t - d.h) > 0.3) MG.hazards.t = d.h;      // same rhythm as the teacher screen
  if (d.mad && !dl.mad && st === 'sing') MG.toast('술래가 조급해졌어요! 더 빨라져요', 2.5); dl.mad = !!d.mad;
  if (st !== dl.state) {
    const prev = dl.state; dl.state = st; MG.songExtras(d);
    if (st === 'feint') { dl.feintAt = MG.time; MG.sfx.turn(); }
    document.querySelectorAll('#actions button[data-pose]').forEach((b) => b.classList.toggle('want', st === 'sing' && b.dataset.pose === d.m));
    if (st === 'turn') { me.nearMiss = me.landedAt != null && MG.time - me.landedAt < 1.0; MG.sfx.turn(); }
    if (st === 'watch') me.mission = d.m || null;
    if (st === 'watch') { dl.watchSince = MG.time; me.watchPose = (me.state === 'play' && me.pose !== 'none' && !me.tumble && me.poseT >= C.POSE_SWITCH) ? me.pose : null; }
    if (st === 'back' && prev === 'watch') awardPose();
    MG.renderSong(st === 'watch' || st === 'turn' || st === 'feint' ? 10 : st === 'sing' ? lit : 0, st === 'watch');
  }
  if (st === 'sing' && lit !== dl.lit) MG.renderSong(lit, false);
  dl.lit = lit;
}
function updateDollView(dt) {
  const target = (dl.state === 'turn' || dl.state === 'watch') ? Math.PI : 0;
  const speed = dl.state === 'turn' ? Math.PI / dl.g : Math.PI / 0.45;
  if (dl.state === 'feint') dl.yaw = MG.feintYaw(MG.time - dl.feintAt); else dl.yaw += clamp(target - dl.yaw, -speed * dt, speed * dt);
  MG.setDoll(dl.yaw, dl.state === 'watch');
  const watching = dl.state === 'watch' || dl.state === 'turn';
  MG.signal(phase !== 'play' ? null : watching ? 'stop' : dl.state === 'sing' && me.state === 'play' ? 'go' : null);
  $('vignette').classList.toggle('on', watching && phase === 'play' && me.state === 'play');
}
function awardPose() {
  const p = me;
  if (p.state !== 'play' || !p.watchPose || p.pose !== p.watchPose) return;
  const wp = p.watchPose; let pts, label;
  if (p.mission && wp === p.mission) {
    p.mission = null; lastPose = wp; score += 30; poseWins++;
    MG.popup('+30 미션 성공!'); MG.sfx.pass(); updateStats(); writeMe(); return;
  }
  if (wp === 'land') { pts = 15; label = '착지 포즈 성공!'; if (p.nearMiss) { pts += 10; label = '아슬아슬 착지!'; } }
  else { pts = 10; label = MG.POSES[wp].name + ' 포즈 성공!'; if (wp !== lastPose) { pts += 5; label = '새 포즈! ' + MG.POSES[wp].name; } }
  lastPose = wp; score += pts; poseWins++;
  MG.popup('+' + pts + ' ' + label); MG.sfx.score(); updateStats(); writeMe();
}
function detect() {
  if (dl.state !== 'watch' || me.state !== 'play' || me.safeCycle === dl.cycle) return;
  if (!MG.isMoving(me)) return;
  if (me.shield) { me.shield = false; me.safeCycle = dl.cycle; MG.popup('🛡️ 무적 방패가 막아 줬어요!'); MG.sfx.shield(); return; }
  eliminate('moved');
}

// ---------- Items ----------
function syncItems() { MG.items.forEach((it, i) => { if (it.claiming) return; const d = itemsData[i]; MG.setItemActive(i, !(d && d.t)); }); }
function pickItem() { const total = MG.ITEMS.reduce((a, it) => a + it.w, 0); let r = Math.random() * total; for (const it of MG.ITEMS) { r -= it.w; if (r <= 0) return it; } return MG.ITEMS[0]; }
function checkItems() {
  if (me.state !== 'play') return;
  MG.items.forEach((it, i) => {
    if (!it.active || it.claiming || Math.hypot(me.x - it.x, me.z - it.z) > 1.0) return;
    it.claiming = true; MG.setItemActive(i, false);
    roomRef.child('items/' + i).transaction((cur) => (cur && cur.t) ? undefined : { t: true, by: NET.uid, at: NET.now() })
      .then((res) => { it.claiming = false; if (res.committed) applyItem(pickItem()); else syncItems(); })
      .catch(() => { it.claiming = false; syncItems(); });
  });
}
function applyItem(it) {
  itemsTaken++; MG.popup(it.icon + ' ' + it.name, !it.good); it.good ? MG.sfx.good() : MG.sfx.bad(); MG.showItem(it.id, me.kid);
  switch (it.id) {
    case 'shield': me.shield = true; break;
    case 'speed': me.speedT = 6; me.slowT = 0; break;
    case 'warp': MG.burst(me.x, 1, me.z); me.z = Math.max(-44, me.z - 5); me.vx = me.vz = 0; MG.collide(me); MG.burst(me.x, 1, me.z); break;
    case 'bonus': score += 20; updateStats(); writeMe(); break;
    case 'freeze': me.frozenUntil = dl.cycle + 1; me.vx = me.vz = 0; me.pose = 'none'; me.tumble = null; me.wasRunning = false; break;
    case 'swap': {
      const cands = Object.entries(players).filter(([uid, p]) => uid !== NET.uid && p && p.state === 'play' && posData[uid]);
      if (cands.length) {
        const [uid, p] = pick(cands), d = posData[uid];
        roomRef.child('events/' + uid).set({ type: 'swap', x: me.x, z: me.z, by: myName, at: NET.now() });
        MG.burst(me.x, 1, me.z); me.x = d.x; me.z = d.z; me.vx = me.vz = 0; MG.burst(me.x, 1, me.z);
        MG.popup('🔀 ' + p.name + '(이)랑 자리가 바뀌었어요!', true);
      } else { me.x = rand(-12, 12); me.z = clamp(me.z + rand(-5, 5), C.FINISH_Z + 2, C.START_Z + 2); me.vx = me.vz = 0; }
      break;
    }
    case 'reverse': me.reverseT = 6; break;
    case 'slow': me.slowT = 6; me.speedT = 0; break;
  }
  writePos(true);
}
function handleEvent(ev) {
  if (!ev || ev.at === lastEventAt || !me) return;
  lastEventAt = ev.at;
  roomRef.child('events/' + NET.uid).remove();
  if (ev.type === 'swap' && me.state === 'play') {
    MG.burst(me.x, 1, me.z); me.x = ev.x; me.z = ev.z; me.vx = me.vz = 0; me.tumble = null; MG.burst(me.x, 1, me.z);
    MG.popup('🔀 ' + (ev.by || '친구') + '(이)가 나랑 자리를 바꿨어요!', true); MG.sfx.bad(); writePos(true);
  }
}

// ---------- Other students ----------
function syncOthers() {
  for (const uid of Object.keys(others)) if (!players[uid] || players[uid].kicked || players[uid].slot == null || uid === NET.uid) { MG.removeKid(others[uid].kid); delete others[uid]; }
  for (const [uid, p] of Object.entries(players)) {
    if (uid === NET.uid || !p || !p.name || p.kicked || p.slot == null) continue;
    let e = others[uid];
    if (e && e.lookKey !== MG.lookKey(p)) { MG.removeKid(e.kid); e.kid = MG.makeKid(p, p.name, false); e.lookKey = MG.lookKey(p); }
    if (!e) { const sp = MG.slotPos(p.slot); e = others[uid] = MG.newEntity(MG.makeKid(p, p.name, false), sp.x, sp.z); e.lookKey = MG.lookKey(p); e.tx = e.x; e.tz = e.z; }
    const st = p.state === 'lobby' ? 'play' : (p.state || 'play');
    if (st === 'out' && e.state !== 'out') MG.launchBalloon(e.x, e.z, false);
    e.state = st;
    const d = posData[uid];
    if (d) { e.tx = d.x; e.tz = d.z; e.faceY = d.r; e.pose = MG.POSE_CODES[d.p || 0] || 'none'; e.shield = !!(d.f & 1); e.frozen = !!(d.f & 2); if (d.tb && !e.tumble) MG.startTumble(e, d.tb); }
  }
}
let tagT = 0;
function updateOthers(dt, time) {
  const k = 1 - Math.exp(-10 * dt);
  for (const e of Object.values(others)) {
    const px = e.x, pz = e.z;
    if (e.tumble) { e.tumble.t += dt; if (e.tumble.t >= MG.MAP.tumbleDur) e.tumble = null; }
    e.x += (e.tx - e.x) * k; e.z += (e.tz - e.z) * k;
    e.vx = (e.x - px) / Math.max(dt, 1e-3); e.vz = (e.z - pz) / Math.max(dt, 1e-3);
    const pose = e.pose; if (Math.hypot(e.vx, e.vz) > C.MOVE_LIMIT && pose !== 'land') e.pose = 'none';
    MG.animateKid(e, dt, time); e.pose = pose;
  }
  // name tags only for the five closest friends, so the 술래 stays in view
  tagT -= dt; if (tagT > 0) return; tagT = 0.25;
  const f = (watching && others[watchUid]) || me; if (!f) return;
  Object.values(others).map((e) => [Math.hypot(e.x - f.x, e.z - f.z), e]).sort((a, b) => a[0] - b[0]).forEach(([d, e], i) => { e.kid.label.visible = i < 5 && d < 12; });
}

// ---------- Position upload ----------
let posT = 0, lastSent = '';
function writePos(force) {
  if (!roomRef || !me) return;
  const d = { x: Math.round(me.x * 10) / 10, z: Math.round(me.z * 10) / 10, r: Math.round(me.kid.root.rotation.y * 100) / 100,
    p: Math.max(0, MG.POSE_CODES.indexOf(me.pose)), tb: me.tumble ? me.tumble.dir : 0, f: (me.shield ? 1 : 0) | (me.frozen ? 2 : 0) };
  const s = JSON.stringify(d);
  if (!force && s === lastSent) return;
  lastSent = s; roomRef.child('pos/' + NET.uid).set(d);
}

// ---------- Input ----------
const keys = {};
addEventListener('keydown', (ev) => {
  if (ev.target && ev.target.tagName === 'INPUT') return;
  keys[ev.code] = true;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(ev.code) && phase === 'play') ev.preventDefault();
  if (ev.repeat || phase !== 'play' || !me) return;
  if (ev.code === 'KeyQ') tryTumble(-1);
  else if (ev.code === 'KeyE') tryTumble(1);
  else if (ev.code === 'Digit1' || ev.code === 'Numpad1') trySetPose('manse');
  else if (ev.code === 'Digit2' || ev.code === 'Numpad2') trySetPose('crane');
  else if (ev.code === 'Digit3' || ev.code === 'Numpad3') trySetPose('plane');
});
addEventListener('keyup', (ev) => { keys[ev.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
function trySetPose(p) { if (me.state === 'out' || me.tumble || me.pose === p || isFrozen()) return; me.pose = p; me.poseT = 0; MG.sfx.pose(); writePos(true); }
function tryTumble(dir) { if (me.state === 'out' || me.tumble || isFrozen()) return; MG.startTumble(me, dir); tumbles++; MG.sfx.tumble(); writePos(true); }
document.querySelectorAll('#actions button').forEach((b) => b.addEventListener('click', () => {
  if (phase !== 'play' || !me) return;
  if (b.dataset.pose) trySetPose(b.dataset.pose); else if (b.dataset.tumble) tryTumble(+b.dataset.tumble);
  b.blur();
}));
const joy = { active: false, id: null, ox: 0, oy: 0, x: 0, y: 0 };
const isTouch = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window);
const zone = $('touchzone'), joyEl = $('joy'), knob = $('knob');
zone.addEventListener('pointerdown', (ev) => {
  joy.active = true; joy.id = ev.pointerId; joy.ox = ev.clientX; joy.oy = ev.clientY; joy.x = 0; joy.y = 0;
  try { zone.setPointerCapture(ev.pointerId); } catch (e) {}
  joyEl.style.left = ev.clientX + 'px'; joyEl.style.top = ev.clientY + 'px'; joyEl.classList.add('on'); knob.style.transform = '';
});
zone.addEventListener('pointermove', (ev) => {
  if (!joy.active || ev.pointerId !== joy.id) return;
  const R = 50; let dx = ev.clientX - joy.ox, dy = ev.clientY - joy.oy; const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  joy.x = dx / R; joy.y = dy / R;
  knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)'; knob.classList.toggle('run', Math.hypot(joy.x, joy.y) > 0.92);
});
const joyEnd = (ev) => { if (ev.pointerId !== joy.id) return; joy.active = false; joy.x = joy.y = 0; syncJoy(); knob.classList.remove('run'); knob.style.transform = ''; };
zone.addEventListener('pointerup', joyEnd); zone.addEventListener('pointercancel', joyEnd);
function readInput() {
  let x = 0, z = 0;
  if (keys.KeyW || keys.ArrowUp) z -= 1; if (keys.KeyS || keys.ArrowDown) z += 1;
  if (keys.KeyA || keys.ArrowLeft) x -= 1; if (keys.KeyD || keys.ArrowRight) x += 1;
  let mag = (x || z) ? 1 : 0, run = !!(keys.ShiftLeft || keys.ShiftRight);
  if (joy.active && Math.hypot(joy.x, joy.y) > 0.15) { x = joy.x; z = joy.y; mag = Math.min(1, Math.hypot(x, z)); run = mag > 0.92; }
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l, mag, run };
}
$('muteBtn').addEventListener('click', () => { MG.audio.muted = !MG.audio.muted; $('muteBtn').textContent = MG.audio.muted ? '소리 끔' : '소리 켬'; $('muteBtn').setAttribute('aria-pressed', String(MG.audio.muted)); if (!MG.audio.muted) MG.ensureAudio(); });
$('qBtn').addEventListener('click', () => { const order = ['auto', '0', '1', '2']; MG.setQuality(order[(order.indexOf(MG.q.setting) + 1) % 4]); });

// ---------- HUD ----------
function updateStats() {
  let a = 0, p = 0;
  for (const [uid, pl] of Object.entries(players)) { if (!pl || pl.slot == null || pl.kicked) continue; const st = uid === NET.uid && me ? me.state : pl.state; if (st === 'pass') p++; else if (st !== 'out') a++; }
  $('sAlive').textContent = a; $('sPass').textContent = p; $('sScore').textContent = score;
}
let shownFx = '', shownPose = null;
function syncChips() {
  const parts = [];
  if (me && me.state !== 'out') {
    if (me.shield) parts.push('🛡️ 무적'); if (me.frozen) parts.push('🧊 꽁꽁');
    if (me.speedT > 0) parts.push('⚡ ' + Math.ceil(me.speedT) + '초'); if (me.slowT > 0) parts.push('🐢 ' + Math.ceil(me.slowT) + '초'); if (me.reverseT > 0) parts.push('🙃 ' + Math.ceil(me.reverseT) + '초');
  }
  const s = parts.join('  ');
  if (s !== shownFx) { shownFx = s; $('fxChip').textContent = s; $('fxChip').hidden = !s; }
  const cur = me && me.state !== 'out' ? me.pose : 'none';
  if (cur !== shownPose) { shownPose = cur; document.querySelectorAll('#actions button[data-pose]').forEach((b) => b.classList.toggle('on', b.dataset.pose === cur)); }
}

// ---------- Camera & loop ----------
const camPos = new THREE.Vector3(0, 16, 40), camLook = new THREE.Vector3(0, 2, 0), tA = new THREE.Vector3(), tB = new THREE.Vector3();
let orbit = 0, statsT = 0;
MG.loop((dt, time) => {
  if (phase === 'countdown') updateCountdown();
  if ((phase === 'play' || phase === 'countdown' || phase === 'done') && me) {
    updateDollView(dt);
    MG.hazards.paused = phase !== 'play' || dl.state === 'turn' || dl.state === 'watch' || dl.state === 'idle'; MG.hazards.update(dt);
    me.frozen = isFrozen();
    if (phase === 'play' && me.state !== 'out') {
      if (me.tumble) MG.updateTumble(me, dt);
      else if (!me.frozen) {
        const inp = readInput(); if (inp.mag > 0 && !moved) { moved = true; MG.toast('좋아요! 노래가 끝나기 전에 멈춰요', 2); }
        if (me.reverseT > 0) { inp.x = -inp.x; inp.z = -inp.z; }
        if (inp.mag > 0 && me.pose !== 'none') { me.pose = 'none'; me.poseT = 0; }
        MG.moveEntity(me, inp.x, inp.z, inp.mag, inp.run, dt);
      } else { me.vx = me.vz = 0; }
      if (me.state === 'play') { const hit = MG.hazards.apply(me, dt); if (hit) { MG.popup(hit, true); MG.sfx.bad(); } }
      if (me.state === 'play') {
        detect(); checkItems(); moveHint(dt);
        if (me.z < C.FINISH_Z) {
          me.state = 'pass'; me.passTime = (NET.now() - room.startAt) / 1000; score += 50;
          MG.sfx.pass(); MG.popup('+50 통과!'); writeMe({ passTime: me.passTime }); updateStats();
          watchSoon(1400);
        } else if (NET.now() > room.endAt) eliminate('time');
      }
      posT -= dt; if (posT <= 0) { posT = 0.12; writePos(false); }
    }
    me.poseT += dt; if (me.speedT > 0) me.speedT -= dt; if (me.slowT > 0) me.slowT -= dt; if (me.reverseT > 0) me.reverseT -= dt;
    MG.animateKid(me, dt, time); marker.update(time, me.state !== 'out');
    const left = (room.endAt - NET.now()) / 1000;
    $('timer').textContent = MG.fmtTime(phase === 'countdown' ? (room.endAt - room.startAt) / 1000 : left); $('timer').classList.toggle('low', left <= 15);
    $('dist').textContent = me.state === 'pass' ? '통과!' : me.state === 'out' ? '탈락' : '결승선까지 ' + Math.max(0, Math.round(me.z - C.FINISH_Z)) + 'm';
    statsT -= dt; if (statsT <= 0) { statsT = 0.5; updateStats(); if (watching) stepWatch(0); }
    syncChips();
    const back = MG.camera.aspect < 0.8 ? 11 : 9.5, k = 1 - Math.exp(-5 * dt);
    const f = (watching && others[watchUid]) || me;
    camPos.lerp(tA.set(f.x * 0.85, 5.4, f.z + back), k); camLook.lerp(tB.set(f.x * 0.6, 1.6, f.z - 9), k);
    MG.camera.position.copy(camPos); MG.camera.lookAt(camLook);
  } else {
    orbit += dt * 0.1; MG.camera.position.set(Math.sin(orbit) * 30, 15, 6 + Math.cos(orbit) * 34); MG.camera.lookAt(0, 2, -4);
  }
  updateOthers(dt, time);
});
if (!MG.ok) $('joinErr').textContent = '이 기기에서 3D(WebGL)를 켤 수 없어요. 크롬 최신 버전으로 열어 주세요.';
MG.buildMap('school');
})();
