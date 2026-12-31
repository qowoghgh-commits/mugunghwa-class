// Teacher screen: records the cries, makes the room and runs the game.
// Sent to the server: names, the buttons pressed, lives and the quiz choices. Never the voices.
(function () {
'use strict';
const $ = (id) => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; }, esc = ART.esc;
const CRIES = 10, HALF = 5, LIVES = 3, MAX_LIVES = 5, MAX_RECS = 8, ROOM_KEY = 'vi.hostRoom';
const FAST = (window.__silentTest && window.__fast) || 1;       // tests may run the clock faster
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000 / FAST));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let roomRef = null, players = {}, recs = [], shown = null, gid = 0, running = false, over = false;
let order = [], beasts = [], stageKind = '';

// ---------- Small helpers ----------
const real = () => Object.entries(players).filter(([, p]) => p && p.name && !p.kicked).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const inGame = () => order.filter((u) => players[u] && players[u].name && players[u].lives != null);
const alive = () => inGame().filter((u) => players[u].lives > 0);
const pickOf = (u, q) => { const k = players[u] && players[u].pick; return k && k.q === q ? k.a : null; };
const save = (up) => roomRef.update(up).catch((e) => { $('subtitle').textContent = NET.errorText(e); });
let answer = null, testAct = null;
function ask(title, text, yes) { $('askTitle').textContent = title; $('askText').textContent = text; $('askYes').textContent = yes; $('ask').showModal(); $('askNo').focus(); return new Promise((r) => { answer = r; }); }
$('askYes').addEventListener('click', () => { answer(true); answer = null; $('ask').close(); });
$('askNo').addEventListener('click', () => $('ask').close());
$('ask').addEventListener('close', () => { if (answer) { answer(false); answer = null; } });

// ---------- Recording ----------
const freeKind = () => { const n = {}; for (const k of ART.ORDER) n[k] = recs.filter((r) => r.kind === k).length; return ART.ORDER.slice().sort((a, b) => n[a] - n[b])[0]; };
const recById = (id) => recs.find((r) => r.id === id);
let recFor = null, busy = false;      // the monster that is getting its "나는 누구게?", or null for a new cry
function drawRecs() {
  $('recs').innerHTML = recs.map((r) => '<li data-id="' + r.id + '"><i style="background:' + ART.KINDS[r.kind].c[0] + '"></i>' + (r.practice ? '<b style="flex:1">연습용 ' + ART.KINDS[r.kind].name + '</b>' : '<input maxlength="8" value="' + esc(r.name) + '" placeholder="목소리 주인 이름" aria-label="목소리 주인 이름">') + '<button type="button" class="mini" data-do="play">▶ 듣기</button><button type="button" class="x" data-do="del" aria-label="지우기">×</button>'
    + (r.practice ? '' : '<div class="ask"><button type="button" class="mini" data-do="who">' + (r.who ? '“나는 누구게?” 다시 녹음' : '● “나는 누구게?” 녹음') + '</button></div>') + '</li>').join('');
  show('maskBtn', recs.some((r) => !r.practice)); syncButtons();
}
function syncButtons() {
  const on = SND.recording; $('recBtn').textContent = on ? '■ 다 했어요' : '● 울음소리 녹음'; $('recBtn').disabled = busy && !on || !on && recs.length >= MAX_RECS;
  document.querySelectorAll('#recs button').forEach((b) => { b.disabled = busy; }); $('practiceBtn').disabled = busy; show('practiceBtn', recs.length < 4);
  const n = real().length; $('startBtn').disabled = busy || !n || recs.length < 2;
  $('startNote').textContent = recs.length < 2 ? '괴물이 2마리 이상 필요해요' : !n ? '학생이 들어오면 출발할 수 있어요' : quizReady() ? '퀴즈도 나와요' : '이름을 적은 목소리가 있으면 퀴즈도 나와요';
}
const quizReady = () => recs.some((r) => !r.practice && r.name) && names().length > 1;
const names = () => [...new Set(real().map(([, p]) => p.name.trim()).concat(recs.filter((r) => !r.practice && r.name).map((r) => r.name)))];
function showBeast(r, sound) { shown = r; draw({ kind: 'lobby', beasts: r ? [r] : [], sound }); $('wavebox').innerHTML = r ? ART.wave(r) : ''; }
function hear(r, which) { SND.ensure(); showBeast(r, true); const d = SND.play(which === 'who' && r.who || r.cry); setTimeout(() => { if (!running && shown === r) showBeast(r); }, d * 1000 + 200); return d; }
async function record(target) {
  if (SND.recording) return SND.finish(); if (busy) return;
  if (!SND.supported()) { $('recMsg').textContent = '이 브라우저에서는 녹음할 수 없어요. 크롬이나 엣지로 열어 주세요.'; return; }
  busy = true; recFor = target; SND.stop(); SND.ensure(); syncButtons(); $('recMsg').textContent = '마이크를 켜고 있어요.';
  try {
    let first = true;
    const pcm = await SND.record(target ? 2.6 : 2.2, (v, left) => { if (first) { first = false; show('meter', true); syncButtons(); } $('level').style.width = v * 100 + '%'; $('recMsg').textContent = (target ? '지금 “나는 누구게?”라고 말해요! ' : '지금 괴물처럼 울어요! ') + left.toFixed(1) + '초'; });
    if (target) { target.who = pcm; $('recMsg').textContent = '좋아요! 이 말은 퀴즈에서만 나와요.'; }
    else { const r = Object.assign({ id: 'r' + Date.now().toString(36), name: '', kind: freeKind(), cry: pcm, who: null }, SND.shape(pcm)); recs.push(r); showBeast(r); $('recMsg').textContent = '괴물이 태어났어요! 이름을 적고 “나는 누구게?”도 녹음해 주세요.'; }
  } catch (e) { $('recMsg').textContent = SND.errorText(e); }
  busy = false; recFor = null; show('meter', false); drawRecs();
  if (!target && recs.length && !recs[recs.length - 1].name) { const box = $('recs').lastElementChild.querySelector('input'); if (box) box.focus(); }
}
$('recBtn').addEventListener('click', () => record(null));
$('recs').addEventListener('click', async (ev) => {
  const what = ev.target.dataset.do; if (!what || busy) return; const r = recById(ev.target.closest('li').dataset.id);
  if (what === 'play') { const d = hear(r); if (r.who) setTimeout(() => { if (!running && !busy && shown === r) hear(r, 'who'); }, d * 1000 + 250); }
  else if (what === 'who') record(r);
  else if (r.practice || await ask('이 목소리를 지울까요?', '지우면 되돌릴 수 없어요.', '지우기')) { recs = recs.filter((q) => q !== r); if (shown === r) showBeast(recs[recs.length - 1] || null); drawRecs(); }
});
$('recs').addEventListener('input', (ev) => { recById(ev.target.closest('li').dataset.id).name = ev.target.value.trim(); syncButtons(); });
$('recs').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.target.blur(); });
$('maskBtn').addEventListener('click', () => { const m = $('recs').classList.toggle('masked'); $('maskBtn').textContent = m ? '이름 보기' : '이름 가리기'; });
$('practiceBtn').addEventListener('click', () => {
  for (const kind of ART.ORDER) { if (recs.length >= 4 || recs.some((r) => r.kind === kind)) continue; const cry = SND.practice(kind); recs.push(Object.assign({ id: 'p' + kind, name: '', kind, practice: true, cry, who: null }, SND.shape(cry))); }
  $('recMsg').textContent = '기계 소리로 만든 연습용 괴물이에요. 퀴즈에는 나오지 않아요.'; showBeast(recs[recs.length - 1]); drawRecs();
});
addEventListener('beforeunload', (ev) => { if (recs.some((r) => !r.practice)) { ev.preventDefault(); ev.returnValue = ''; } });

// ---------- Room ----------
async function createRoom() {
  for (let i = 0; i < 12; i++) {
    const c = String(1000 + Math.floor(Math.random() * 9000));
    const res = await NET.room(c).transaction((cur) => cur ? undefined : { host: NET.uid, app: 'voice-island', createdAt: Date.now(), status: 'lobby' });
    if (res.committed) { try { localStorage.setItem(ROOM_KEY, c); } catch (e) {} return c; }
  }
  throw new Error('방 번호를 만들지 못했어요. 잠시 뒤 다시 시도해 주세요.');
}
async function openRoom() {
  let old = null; try { old = localStorage.getItem(ROOM_KEY); } catch (e) {}
  if (old) { try { const r = (await NET.room(old).get()).val(); if (r && r.host === NET.uid && r.app === 'voice-island') { await NET.room(old).update({ game: null, status: 'lobby' }); return old; } } catch (e) {} }
  return createRoom();
}
function attach(c) {
  roomRef = NET.room(c); $('code').textContent = c;
  const url = location.origin + '/voice-island?code=' + c; $('url').textContent = url.replace(/^https?:\/\//, ''); $('qr').innerHTML = '';
  try { new QRCode($('qr'), { text: url, width: 150, height: 150, correctLevel: QRCode.CorrectLevel.M }); } catch (e) {}
  roomRef.child('players').on('value', (s) => { players = s.val() || {}; onPlayers(); });
}
const goneSince = {}, cheers = {};
function onPlayers() {
  const list = real(); $('count').textContent = list.length;
  $('roster').innerHTML = list.map(([u, p]) => '<span class="' + (p.on === false ? 'off' : '') + '">' + esc(p.name) + '<button type="button" data-u="' + esc(u) + '" aria-label="' + esc(p.name) + ' 내보내기">×</button></span>').join('') || '<p class="note">QR을 찍거나 주소로 들어와 방 번호를 넣어요.</p>';
  syncButtons(); if (running || over) { drawKids(); for (const u of inGame()) { const n = players[u].cheer || 0; if (cheers[u] != null && n > cheers[u]) cheer(u); cheers[u] = n; } }
}
$('roster').addEventListener('click', async (ev) => { const u = ev.target.dataset.u; if (!u || !players[u]) return; if (await ask(players[u].name + ' 학생을 내보낼까요?', '방 번호를 넣으면 다시 들어올 수 있어요.', '내보내기')) { save({ ['players/' + u + '/kicked']: true }); const ref = roomRef; setTimeout(() => ref.child('players/' + u).remove(), 1500); } });
// someone who left the lobby disappears after a while; during a game they may come back
setInterval(() => { if (!roomRef) return; for (const [u, p] of Object.entries(players)) { if (p && p.on !== false && p.name) { delete goneSince[u]; continue; } goneSince[u] = goneSince[u] || Date.now(); if (!running && !over && Date.now() - goneSince[u] > 20000) { delete goneSince[u]; roomRef.child('players/' + u).remove().catch(() => {}); } } }, 3000);
$('newRoomBtn').addEventListener('click', async () => {
  if (!await ask('새 방을 만들까요?', '지금 방은 닫혀요. 녹음한 목소리는 그대로 있어요.', '새 방 만들기')) return;
  try { roomRef.child('players').off(); await roomRef.remove(); players = {}; attach(await createRoom()); onPlayers(); } catch (e) { $('recMsg').textContent = NET.errorText(e); }
});

// ---------- Drawing ----------
const layer = {};
function draw(sc) {
  const s = ART.scene(sc); stageKind = sc.kind;
  if (!layer.back) { $('stage').innerHTML = ART.svg(1600, 900, '<g id="lBack"></g><g id="lKids"></g><g id="lFront"></g><g id="lTop"></g>'); layer.back = $('lBack'); layer.kids = $('lKids'); layer.front = $('lFront'); layer.top = $('lTop'); fit(); }
  layer.back.innerHTML = s.back; layer.front.innerHTML = s.front; layer.top.innerHTML = '';
  if (!['fog', 'act', 'gold'].includes(sc.kind)) layer.kids.innerHTML = '';
}
// wide screens are filled; narrower ones (4:3 projectors) show the whole island with more sky
function fit() { const s = $('stage').firstElementChild; if (s) { s.setAttribute('preserveAspectRatio', innerWidth / innerHeight > 16 / 9 ? 'xMidYMid slice' : 'xMidYMax meet'); s.style.overflow = 'visible'; } }
addEventListener('resize', fit);
let pose = {};        // { kind: 'fog' | 'act' | 'gold', q, act, lost }
function spot(i, n) {
  const per = n <= 11 ? 6 : n <= 24 ? 8 : 11, rows = Math.ceil(n / per), r = Math.floor(i / per), inRow = r === rows - 1 ? n - r * per : per, s = n <= 11 ? .98 : n <= 24 ? .8 : .64;
  return { x: 800 + ((i % per) - (inRow - 1) / 2) * Math.min(230, 1240 / per) + (rows > 1 ? (r % 2 ? .25 : -.25) * Math.min(230, 1240 / per) : 0), y: rows === 1 ? 720 : 655 + r * 165 / (rows - 1), s };
}
const kidEls = {};
function drawKids() {
  if (!layer.kids || !['fog', 'act', 'gold'].includes(stageKind)) return;
  const list = inGame(); if (!layer.kids.firstChild) for (const u in kidEls) delete kidEls[u];
  for (const u in kidEls) if (!list.includes(u)) { kidEls[u].remove(); delete kidEls[u]; }
  list.forEach((u, i) => {
    const p = players[u], at = spot(i, list.length), lost = pose.kind === 'act' && pose.lost.has(u), ghost = p.lives <= 0 && !lost;
    let x = at.x, y = pose.kind === 'gold' ? 625 + (at.y - 655) * .62 : at.y, tf = '', body, up = false, tagY = -172;
    if (ghost) body = ART.ghost();
    else if (pose.kind === 'fog') body = ART.kid(p.look || 0, { back: true, pose: 'listen' });
    else if (pose.kind === 'gold') { up = true; y -= i % 2 * 12; body = ART.kid(p.look || 0, { pose: 'up', mood: 'happy' }); }
    else if (lost) { tf = 'rotate(68 0 -60)'; body = ART.kid(p.look || 0, { pose: 'up', mood: 'tense' }); }
    else { const a = pose.act; up = a === 'jump'; if (a === 'jump') y -= 96; if (a === 'left') x -= 60; if (a === 'right') x += 60; if (a === 'duck') { tf = 'scale(1.12 .55)'; tagY = -108; } body = ART.kid(p.look || 0, { back: true, pose: up ? 'up' : 'stand' }); }
    let el = kidEls[u]; if (!el) { el = kidEls[u] = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.setAttribute('class', 'kid'); layer.kids.appendChild(el); }
    const html = '<g transform="' + tf + '">' + body + '</g>' + ART.tag(p.name, up ? -176 : tagY) + (lost ? ART.drops(0, -40) : '');
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
    el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + at.s + ')'; el.classList.toggle('picked', pose.kind === 'fog' && !ghost && pickOf(u, pose.q) != null); el._at = [x, y];
  });
  $('alive').textContent = '남은 친구 ' + alive().length + '명';
}
function cheer(u) { const el = kidEls[u]; if (!el || !el._at || layer.top.childElementCount > 20) return; const t = document.createElementNS('http://www.w3.org/2000/svg', 'g'); t.setAttribute('transform', 'translate(' + el._at.join(' ') + ')'); t.innerHTML = '<text class="cheer" y="-90" text-anchor="middle" fill="#ffd15a" stroke="#1c2f47" stroke-width="3" paint-order="stroke" font-family="Jua,Malgun Gothic,sans-serif">★ 힘내!</text>'; layer.top.appendChild(t); setTimeout(() => t.remove(), 1300); }
function say(title, sub, dark) { $('title').textContent = title; $('subtitle').textContent = sub || ''; $('hud').classList.toggle('dark', !!dark); $('hud').classList.toggle('act', pose.kind === 'act'); }
let barId = 0;
function bar(total) { clearInterval(barId); show('left', !!total); if (!total) return; const t0 = performance.now(), len = total * 1000 / FAST; const tick = () => { $('leftBar').style.transform = 'scaleX(' + Math.max(0, 1 - (performance.now() - t0) / len) + ')'; }; tick(); barId = setInterval(tick, 60); }

// ---------- The game ----------
$('startBtn').addEventListener('click', () => start()); $('againBtn').addEventListener('click', () => start());
$('toLobbyBtn').addEventListener('click', toLobby);
$('muteBtn').addEventListener('click', () => { SND.muted = !SND.muted; if (SND.muted) SND.stop(); else SND.ensure(); $('muteBtn').textContent = SND.muted ? '소리 끔' : '소리 켬'; });
$('endBtn').addEventListener('click', async () => { if (await ask('게임을 끝낼까요?', '지금까지의 결과를 보여 줘요.', '끝내기') && running) finish(); });
function toLobby() { gid++; running = over = false; SND.stop(); bar(0); save({ game: null, status: 'lobby' }); show('hud', false); show('lobby', true); drawRecs(); showBeast(recs[recs.length - 1] || null); }
// up to four monsters, each of a different kind; voices with a name come first
function chooseBeasts() {
  const pool = shuffle(recs).sort((a, b) => !!a.practice - !!b.practice || !a.name - !b.name), out = [], used = new Set();
  for (const r of pool) if (!used.has(r.kind)) { used.add(r.kind); out.push(Object.assign({}, r)); }
  for (const r of pool) { if (out.length >= 4) break; if (out.some((b) => b.id === r.id)) continue; const kind = ART.ORDER.find((k) => !used.has(k)); if (!kind) break; used.add(kind); out.push(Object.assign({}, r, { kind })); }
  return out.slice(0, 4);
}
// every monster comes about equally often and never three times in a row
function cryOrder(n) { let out; do { out = []; while (out.length < n) out.push(...shuffle(beasts.map((_, i) => i))); out.length = n; } while (beasts.length > 1 && out.some((v, i) => i > 1 && v === out[i - 1] && v === out[i - 2])); return out; }
function admit(up) { for (const [u, p] of real()) { if (!order.includes(u)) order.push(u); if (p.lives == null) up['players/' + u + '/lives'] = LIVES; } return up; }
async function start() {
  if (busy || !real().length || recs.length < 2) return;
  const g = ++gid, sid = Date.now().toString(36), ok = () => g === gid; running = true; over = false; SND.stop(); SND.ensure(); beasts = chooseBeasts(); order = real().map(([u]) => u); for (const u in cheers) delete cheers[u];
  show('lobby', false); show('hud', true); show('endcard', false); show('endBtn', true); show('names', false); show('callout', false);
  const up = { status: 'play', game: { phase: 'learn' } };
  for (const u of order) for (const [k, v] of [['lives', LIVES], ['pick', null], ['own', null], ['hit', null], ['cheer', null]]) up['players/' + u + '/' + k] = v;
  await save(up); if (!ok()) return;
  // 1. learn which cry means which move
  $('alive').textContent = '친구 ' + order.length + '명';
  for (let i = 0; i < beasts.length; i++) {
    const b = beasts[i], k = ART.KINDS[b.kind]; $('step').textContent = '괴물 ' + (i + 1) + ' / ' + beasts.length;
    draw({ kind: 'lobby', beasts: [b], x: 480, sound: true }); say('울음소리를 잘 기억해요!'); $('callout').innerHTML = '<div class="card"><p>' + k.name + '가 울면</p><div class="act">' + ART.actText(k.act) + '</div></div>'; show('callout', true);
    await wait(.8); if (!ok()) return; await wait(SND.play(b.cry) + .7); if (!ok()) return; await wait(SND.play(b.cry) + 1); if (!ok()) return;
  }
  show('callout', false);
  // 2. cries, with a quiz halfway and at the end
  const seq = cryOrder(CRIES), quizzed = new Set(); let quizNo = 0;
  for (let n = 0; n < CRIES; n++) {
    if (alive().length) { await cryTurn(n, beasts[seq[n]], sid + '-c' + n, ok); if (!ok()) return; }
    if (n === HALF - 1 || n === CRIES - 1 || !alive().length) {
      const b = quizNo < 2 && nextQuiz(quizzed); if (b) { quizNo++; quizzed.add(b.id); await quizTurn(b, quizNo, sid + '-q' + quizNo, ok); if (!ok()) return; }
      if (!alive().length) break;
    }
  }
  finish();
}
async function cryTurn(n, b, q, ok) {
  const act = ART.KINDS[b.kind].act, late = n >= HALF; testAct = act; const rate = late ? 1.3 : 1, twice = n < 3, len = b.cry.length / 24000 / rate;
  const total = len * (twice ? 2 : 1) + (twice ? .6 : 0) + Math.max(3, 5 - n * .22);
  $('step').textContent = (n + 1) + '번째 울음소리'; pose = { kind: 'fog', q }; draw({ kind: 'fog' }); drawKids(); say('쉿! 누가 울고 있을까요?', '', true);
  await save(admit({ game: { phase: 'ready', n } })); await wait(1.1); if (!ok()) return;
  await save({ game: { phase: 'cry', n, q, until: NET.now() + total * 1000 / FAST } }); if (!ok()) return;
  say('어떻게 피할까요?', late ? '울음소리가 빨라졌어요!' : '', true); bar(total); const t0 = performance.now(); SND.play(b.cry, rate);
  let again = twice;
  while ((performance.now() - t0) * FAST < total * 1000) {
    await new Promise((r) => setTimeout(r, 60)); if (!ok()) return; const t = (performance.now() - t0) * FAST / 1000;
    if (again && t > len + .6) { again = false; SND.play(b.cry, rate); }
    if (t > len && alive().length && alive().every((u) => pickOf(u, q) != null || players[u].on === false)) break;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return;      // let the last taps arrive
  const list = alive(), lost = new Set(list.filter((u) => pickOf(u, q) !== act)), up = { game: { phase: 'act', n, q, act } };
  for (const u of lost) { up['players/' + u + '/lives'] = players[u].lives - 1; up['players/' + u + '/hit'] = q; }
  pose = { kind: 'act', act, lost }; draw({ kind: 'act', beasts: [b], act }); say(ART.KINDS[b.kind].name + '였어요! ' + ART.actText(act), (list.length - lost.size) + '명 성공' + (lost.size ? ' · ' + lost.size + '명 퐁당' : ' · 모두 피했어요!')); drawKids();
  SND.play(b.cry); setTimeout(() => ok() && SND.sfx(lost.size ? 'splash' : 'good'), 500);
  await save(up); await wait(3.6); pose = {};
}
const nextQuiz = (done) => { const l = shuffle(beasts.filter((b) => !b.practice && b.name && !done.has(b.id))); return names().length > 1 ? l.sort((a, b) => !a.who - !b.who)[0] : null; };
async function quizTurn(b, no, q, ok) {
  const total = 12, clip = b.who || b.cry, others = shuffle(names().filter((n) => n !== b.name)).slice(0, 3), opts = shuffle([b.name, ...others]), right = opts.indexOf(b.name);
  const owner = real().filter(([, p]) => p.name.trim() === b.name).map(([u]) => u)[0] || null;
  $('step').textContent = '가면 벗기기 ' + no; pose = {}; draw({ kind: 'quiz', beasts: [b], x: 430, s: 1.15, look: { mask: true } }); say('가면 벗기기 퀴즈!', '맞히면 목숨 +1, 유령은 다시 살아나요', true); $('alive').textContent = '';
  await save(admit({ game: { phase: 'ready', quiz: true } })); await wait(2.2); if (!ok()) return;
  const list = (cls) => opts.map((n, i) => '<div class="' + (cls ? cls(i) : '') + '"><small>' + (i + 1) + '</small>' + esc(n) + '</div>').join('');
  $('names').innerHTML = list(); show('names', true); say('이 목소리는 누구일까요?', '', true);
  draw({ kind: 'quiz', beasts: [b], x: 430, s: 1.15, look: { mask: true }, sound: true });
  const up = { game: { phase: 'quiz', q, opts, until: NET.now() + total * 1000 / FAST } }; if (owner) up['players/' + owner + '/own'] = q;
  await save(up); if (!ok()) return; bar(total); const t0 = performance.now(); SND.play(clip); let again = true;
  const guess = () => inGame().filter((u) => u !== owner);
  while ((performance.now() - t0) * FAST < total * 1000) {
    await new Promise((r) => setTimeout(r, 60)); if (!ok()) return; const t = (performance.now() - t0) * FAST / 1000, l = guess(), k = l.filter((u) => pickOf(u, q) != null).length;
    $('alive').textContent = k + ' / ' + l.length + '명이 골랐어요';
    if (again && t > Math.max(5, clip.length / 24000 + 1)) { again = false; SND.play(clip); }
    if (t > 3 && l.length && l.every((u) => pickOf(u, q) != null || players[u].on === false)) break;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return;
  const won = guess().filter((u) => pickOf(u, q) === right), up2 = { game: { phase: 'reveal', q, opts, right } };
  for (const u of won.concat(owner && inGame().includes(owner) ? [owner] : [])) up2['players/' + u + '/lives'] = Math.min(MAX_LIVES, (players[u].lives || 0) + 1);
  draw({ kind: 'quiz', beasts: [b], x: 430, s: 1.15, look: { happy: true } }); $('names').innerHTML = list((i) => i === right ? 'yes' : 'no'); say(b.name + ' 목소리였어요!', won.length + '명이 맞혔어요', true); $('alive').textContent = ''; SND.sfx('win');
  await save(up2); await wait(4.4); show('names', false);
}
function finish() {
  if (!running) return; gid++; running = false; over = true; SND.stop(); bar(0); show('names', false); show('callout', false); show('endBtn', false); if ($('ask').open) $('ask').close();
  pose = { kind: 'gold' }; draw({ kind: 'gold', beasts }); drawKids(); const left = alive();
  say(left.length ? '섬을 지켰어요!' : '모두 유령이 되었어요!', left.length ? '끝까지 남은 친구 ' + left.length + '명' : '한 판 더 해 볼까요?'); $('step').textContent = ''; $('alive').textContent = '';
  const own = beasts.filter((b) => !b.practice && b.name).map((b) => ART.KINDS[b.kind].name + ' ' + b.name); $('survivors').textContent = left.map((u) => players[u].name).join(', '); $('owners').textContent = own.length ? '괴물 목소리: ' + own.join(', ') : ''; show('endcard', true); SND.sfx('win');
  save({ status: 'end', game: { phase: 'end' } });
}

// ---------- Boot ----------
(async function () {
  draw({ kind: 'lobby', beasts: [] });
  if (!NET.configured()) { $('loadErr').textContent = 'js/config.js에 서버 설정이 없어요.'; return; }
  try { await NET.init(); attach(await openRoom()); show('loading', false); show('lobby', true); drawRecs(); $('recMsg').textContent = '버튼을 누르고 2초 동안 “크아앙!”, “뿌우~”처럼 괴물 소리를 내요.'; } catch (e) { $('loadErr').textContent = NET.errorText(e); }
})();
if (window.__silentTest) window.__host = { get players() { return players; }, get recs() { return recs; }, get beasts() { return beasts; }, get running() { return running; }, get act() { return testAct; } };
})();
