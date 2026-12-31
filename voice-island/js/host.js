// Teacher screen: records the cries, makes the room and runs the game.
// Sent to the room: names, the buttons pressed, points and the quiz choices. Never the voices.
// Only if the teacher opens a class are the voices also kept on the server, locked with the password (store.js).
(function () {
'use strict';
const $ = (id) => document.getElementById(id), show = (id, on) => { $(id).hidden = !on; }, esc = ART.esc;
const WAVES = 3, CRIES = 5, QUIZ_PTS = 3, PAIR_PTS = 5, HALF_PTS = 2, TAPS = 20, MAX_RECS = 30, PRACTICE = 6, ROOM_KEY = 'vi.hostRoom';
const FAST = (window.__silentTest && window.__fast) || 1;       // tests may run the clock faster
const wait = (s) => new Promise((r) => setTimeout(r, s * 1000 / FAST));
const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

let roomRef = null, players = {}, recs = [], shown = null, gid = 0, running = false, over = false;
let order = [], beasts = [], stageKind = '';

// ---------- Small helpers ----------
const real = () => Object.entries(players).filter(([, p]) => p && p.name && !p.kicked).sort((a, b) => (a[1].joinedAt || 0) - (b[1].joinedAt || 0));
const inGame = () => order.filter((u) => players[u] && players[u].name && players[u].pts != null);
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
  $('recCount').textContent = recs.length ? '모은 목소리 ' + recs.length + ' / ' + MAX_RECS : ''; $('recs').innerHTML = recs.slice().reverse().map((r) => '<li data-id="' + r.id + '"><i style="background:' + ART.KINDS[r.kind].c[0] + '"></i>' + (r.practice ? '<b style="flex:1">연습용 ' + ART.KINDS[r.kind].name + '</b>' : '<input maxlength="8" value="' + esc(r.name) + '" placeholder="목소리 주인 이름" aria-label="목소리 주인 이름">') + '<button type="button" class="mini" data-do="play">▶ 듣기</button><button type="button" class="x" data-do="del" aria-label="지우기">×</button>'
    + (r.practice ? '' : '<div class="ask"><button type="button" class="mini" data-do="who">' + (r.who ? '“나는 누구게?” 다시 녹음' : '● “나는 누구게?” 녹음') + '</button> <button type="button" class="mini" data-do="plain" aria-label="폭탄 돌리기에서 목소리 바꾸기" style="background:#eae5d8">변신 ' + (r.plain ? '끔' : '켬') + '</button></div>') + '</li>').join('');
  show('maskBtn', recs.some((r) => !r.practice)); syncButtons();
}
function syncButtons() {
  const on = SND.recording; $('recBtn').textContent = on ? '■ 다 했어요' : '● 울음소리 녹음'; $('recBtn').disabled = busy && !on || !on && recs.length >= MAX_RECS;
  document.querySelectorAll('#recs button').forEach((b) => { b.disabled = busy; }); $('practiceBtn').disabled = busy; show('practiceBtn', recs.length < PRACTICE);
  const n = real().length; $('startBtn').disabled = busy || !n || recs.length < 2;
  $('startNote').textContent = recs.length < 2 ? '괴물이 2마리 이상 필요해요' : !n ? '학생이 들어오면 출발할 수 있어요' : level === 'bomb' ? (named().length > 1 ? '목소리 폭탄을 터지기 전에 넘겨요' : '친구 이름을 적은 목소리가 있으면 더 재미있어요') : level === 'easy' ? (named().length > 1 ? '친구 이름을 보고 맞혀요' : '목소리에 이름을 적으면 친구 이름으로 맞혀요') : quizReady() ? '퀴즈도 나와요' : '이름을 적은 목소리가 있으면 퀴즈도 나와요';
}
// bomb: pass the voice bombs on before they burst. easy: hear a voice and choose its owner from a few names. hard: remember which move belongs to which cry.
let level = 'bomb'; try { const l = localStorage.getItem('vi.play'); if (l === 'easy' || l === 'hard') level = l; } catch (e) {}
document.querySelectorAll('[name=level]').forEach((r) => { r.checked = r.value === level; r.addEventListener('change', () => { level = r.value; try { localStorage.setItem('vi.play', level); } catch (e) {} syncButtons(); }); });
const named = () => recs.filter((r) => !r.practice && r.name), hasName = (b) => !b.practice && !!b.name, label = (b) => hasName(b) ? b.name : ART.KINDS[b.kind].name;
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
    if (target) { target.who = pcm; VAULT.put(target, 'w'); $('recMsg').textContent = '좋아요! 이 말은 이름을 맞힐 때 힌트로 나와요.'; }
    else { const r = Object.assign({ id: 'r' + Date.now().toString(36), name: '', kind: freeKind(), cry: pcm, who: null }, SND.shape(pcm)); recs.push(r); VAULT.put(r, 'ic'); showBeast(r); $('recMsg').textContent = '괴물이 태어났어요! 이름을 적고 “나는 누구게?”도 녹음해 주세요.'; }
  } catch (e) { $('recMsg').textContent = SND.errorText(e); }
  busy = false; recFor = null; show('meter', false); drawRecs();
  if (!target && recs.length && !recs[recs.length - 1].name) { const box = $('recs').firstElementChild.querySelector('input'); if (box) box.focus(); }
}
$('recBtn').addEventListener('click', () => record(null));
$('recs').addEventListener('click', async (ev) => {
  const what = ev.target.dataset.do; if (!what || busy) return; const r = recById(ev.target.closest('li').dataset.id);
  if (what === 'play') { const d = hear(r); if (r.who) setTimeout(() => { if (!running && !busy && shown === r) hear(r, 'who'); }, d * 1000 + 250); }
  else if (what === 'who') record(r);
  else if (what === 'plain') { r.plain = !r.plain; VAULT.put(r, 'i'); ev.target.textContent = '변신 ' + (r.plain ? '끔' : '켬'); $('recMsg').textContent = r.plain ? '폭탄 돌리기에서 이 목소리는 바꾸지 않고 그대로 나와요.' : '폭탄 돌리기에서 이 목소리가 다람쥐, 거인, 로봇처럼 바뀌어요.'; }
  else if (r.practice || await ask('이 목소리를 지울까요?', VAULT.on ? '저장한 것도 지워지고, 되돌릴 수 없어요.' : '지우면 되돌릴 수 없어요.', '지우기')) { VAULT.remove(r); recs = recs.filter((q) => q !== r); if (shown === r) showBeast(recs[recs.length - 1] || null); drawRecs(); }
});
$('recs').addEventListener('input', (ev) => { const r = recById(ev.target.closest('li').dataset.id); r.name = ev.target.value.trim(); VAULT.put(r, 'i'); syncButtons(); });
$('recs').addEventListener('keydown', (ev) => { if (ev.key === 'Enter') ev.target.blur(); });
$('maskBtn').addEventListener('click', () => { const m = $('recs').classList.toggle('masked'); $('maskBtn').textContent = m ? '이름 보기' : '이름 가리기'; });
$('practiceBtn').addEventListener('click', () => {
  for (const kind of ART.ORDER.slice(0, PRACTICE)) { if (recs.length >= PRACTICE || recs.some((r) => r.kind === kind)) continue; const cry = SND.practice(kind); recs.push(Object.assign({ id: 'p' + kind, name: '', kind, practice: true, cry, who: null }, SND.shape(cry))); }
  $('recMsg').textContent = '기계 소리로 만든 연습용 괴물이에요. 친구 목소리를 녹음하면 더 재미있어요.'; showBeast(recs[recs.length - 1]); drawRecs();
});
addEventListener('beforeunload', (ev) => { if (VAULT.on ? VAULT.busy() : recs.some((r) => !r.practice)) { ev.preventDefault(); ev.returnValue = ''; } });

// ---------- Saved classes ----------
VAULT.changed = () => {
  const on = VAULT.on, bad = VAULT.state === 'error'; $('vault').classList.toggle('bad', bad);
  $('vaultText').textContent = !on ? '지금은 이 창에만 있어요. 창을 닫으면 지워져요.' : VAULT.cls + ' · ' + (bad ? '저장하지 못했어요. ' + VAULT.error : VAULT.state === 'saving' ? '저장하는 중이에요' : '저장됐어요 ✓');
  show('vaultOpen', !on); show('vaultNew', !on); show('vaultRetry', bad); show('vaultClose', on); show('vaultWipe', on);
};
VAULT.changed(); let making = false;
function vaultDialog(create) {
  if (busy) return; making = create; $('vaultTitle').textContent = create ? '새 반 저장하기' : '저장한 반 열기'; $('vaultHelp').textContent = create ? '목소리를 비밀번호로 잠가서 서버에 저장해요. 비밀번호를 잊으면 아무도 되살릴 수 없으니 꼭 적어 두세요.' : '저장할 때 쓴 반 이름과 비밀번호를 넣어요.';
  $('vaultGo').textContent = create ? '저장하기' : '열기'; show('vaultAgainRow', create); show('vaultOkRow', create); $('vaultPass').value = $('vaultAgain').value = $('vaultErr').textContent = ''; $('vaultOk').checked = false; $('vaultDlg').showModal(); $('vaultCls').focus();
}
$('vaultOpen').addEventListener('click', () => vaultDialog(false)); $('vaultNew').addEventListener('click', () => vaultDialog(true)); $('vaultNo').addEventListener('click', () => $('vaultDlg').close()); $('vaultRetry').addEventListener('click', () => VAULT.retry());
$('vaultDlg').addEventListener('cancel', (ev) => { if ($('vaultGo').disabled) ev.preventDefault(); });
$('vaultForm').addEventListener('submit', async (ev) => {
  ev.preventDefault(); if ($('vaultGo').disabled) return; const cls = $('vaultCls').value.trim(), pass = $('vaultPass').value, err = $('vaultErr'); err.textContent = '';
  if (!cls) { err.textContent = '반 이름을 써 주세요.'; return; } if (pass.length < (making ? 8 : 1)) { err.textContent = making ? '비밀번호는 8글자 이상으로 해 주세요.' : '비밀번호를 써 주세요.'; return; }
  if (making && pass !== $('vaultAgain').value) { err.textContent = '두 비밀번호가 달라요.'; return; } if (making && !$('vaultOk').checked) { err.textContent = '저장해도 되는지 확인한 뒤 체크해 주세요.'; return; }
  const was = $('vaultGo').textContent; $('vaultGo').disabled = $('vaultNo').disabled = true; $('vaultGo').textContent = '잠깐만요';
  try {
    const list = await VAULT.open(cls, pass, making), here = recs.filter((r) => !r.practice);
    recs = list.map((r) => Object.assign(r, { kind: ART.KINDS[r.kind] ? r.kind : ART.ORDER[0] }, SND.shape(r.cry))).concat(recs); for (const r of here) VAULT.put(r, r.who ? 'icw' : 'ic');      // what was just recorded joins the class
    $('recMsg').textContent = (making ? '반을 만들었어요. 이제 녹음하면 저절로 저장돼요.' : '목소리 ' + list.length + '개를 열었어요.') + (VAULT.broken ? ' ' + VAULT.broken + '개는 열지 못했어요.' : ''); $('vaultDlg').close(); showBeast(recs[recs.length - 1] || null); drawRecs();
  } catch (e) { err.textContent = e && e.mine ? e.mine : NET.errorText(e); }
  $('vaultPass').value = $('vaultAgain').value = ''; $('vaultGo').disabled = $('vaultNo').disabled = false; $('vaultGo').textContent = was;
});
const emptyRecs = () => { recs = recs.filter((r) => r.practice); showBeast(null); drawRecs(); };
$('vaultClose').addEventListener('click', async () => { if (busy) return; if (VAULT.busy() && !await ask('아직 저장하지 못한 것이 있어요', '지금 닫으면 저장하지 못한 목소리는 지워져요.', '그래도 닫기')) return; VAULT.close(); emptyRecs(); $('recMsg').textContent = '반을 닫았어요. 저장한 목소리는 서버에 있어요.'; });
$('vaultWipe').addEventListener('click', async () => { if (busy || !await ask('저장한 목소리를 모두 지울까요?', VAULT.cls + '의 목소리가 서버와 이 창에서 모두 지워져요. 되돌릴 수 없어요.', '모두 지우기')) return; try { await VAULT.wipe(); emptyRecs(); $('recMsg').textContent = '모두 지웠어요.'; } catch (e) { $('recMsg').textContent = NET.errorText(e); } });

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
const goneSince = {};
function onPlayers() {
  const list = real(); $('count').textContent = list.length;
  $('roster').innerHTML = list.map(([u, p]) => '<span class="' + (p.on === false ? 'off' : '') + '">' + esc(p.name) + '<button type="button" data-u="' + esc(u) + '" aria-label="' + esc(p.name) + ' 내보내기">×</button></span>').join('') || '<p class="note">QR을 찍거나 주소로 들어와 방 번호를 넣어요.</p>';
  syncButtons(); if (running || over) drawKids();
}
$('roster').addEventListener('click', async (ev) => { const u = ev.target.dataset.u; if (!u || !players[u]) return; if (await ask(players[u].name + ' 학생을 내보낼까요?', '방 번호를 넣으면 다시 들어올 수 있어요.', '내보내기')) { save({ ['players/' + u + '/kicked']: true }); const ref = roomRef; setTimeout(() => ref.child('players/' + u).remove(), 1500); } });
// someone who left the lobby disappears after a while; during a game they may come back
setInterval(() => { if (!roomRef) return; for (const [u, p] of Object.entries(players)) { if (p && p.on !== false && p.name) { delete goneSince[u]; continue; } goneSince[u] = goneSince[u] || Date.now(); if (!running && !over && Date.now() - goneSince[u] > 20000) { delete goneSince[u]; roomRef.child('players/' + u).remove().catch(() => {}); } } }, 3000);
$('newRoomBtn').addEventListener('click', async () => {
  if (!await ask('새 방을 만들까요?', '지금 방은 닫혀요. 녹음한 목소리는 그대로 있어요.', '새 방 만들기')) return;
  try { roomRef.child('players').off(); await roomRef.remove(); players = {}; attach(await createRoom()); onPlayers(); } catch (e) { $('recMsg').textContent = NET.errorText(e); }
});

// ---------- Drawing ----------
const layer = {}, CROWD = ['fog', 'act', 'battle', 'gold'];
function draw(sc) {
  const s = ART.scene(Object.assign({ wall: wallLook() }, sc)); stageKind = sc.kind;
  if (!layer.back) { $('stage').innerHTML = ART.svg(1600, 900, '<g id="lBack"></g><g id="lKids"></g><g id="lFront"></g>'); layer.back = $('lBack'); layer.kids = $('lKids'); layer.front = $('lFront'); fit(); }
  layer.back.innerHTML = s.back; layer.front.innerHTML = s.front;
  if (!CROWD.includes(sc.kind)) layer.kids.innerHTML = '';
}
// wide screens are filled; narrower ones (4:3 projectors) show the whole island with more sky
function fit() { const s = $('stage').firstElementChild; if (s) { s.setAttribute('preserveAspectRatio', innerWidth / innerHeight > 16 / 9 ? 'xMidYMid slice' : 'xMidYMax meet'); s.style.overflow = 'visible'; } }
addEventListener('resize', fit);
let pose = {};        // { kind: 'fog' | 'act' | 'battle' | 'gold', q, act, lost, sad }
function spot(i, n) {
  const per = n <= 11 ? 6 : n <= 24 ? 8 : 11, rows = Math.ceil(n / per), r = Math.floor(i / per), inRow = r === rows - 1 ? n - r * per : per, s = n <= 11 ? .98 : n <= 24 ? .8 : .64;
  return { x: 800 + ((i % per) - (inRow - 1) / 2) * Math.min(230, 1240 / per) + (rows > 1 ? (r % 2 ? .25 : -.25) * Math.min(230, 1240 / per) : 0), y: rows === 1 ? 740 : 670 + r * 155 / (rows - 1), s };
}
const kidEls = {};
function drawKids() {
  if (!layer.kids || !CROWD.includes(stageKind)) return;
  const list = inGame(); if (!layer.kids.firstChild) for (const u in kidEls) delete kidEls[u];
  for (const u in kidEls) if (!list.includes(u)) { kidEls[u].remove(); delete kidEls[u]; }
  list.forEach((u, i) => {
    const p = players[u], at = spot(i, list.length), a = pose.act, lost = pose.kind === 'act' && pose.lost.has(u), look = p.look || 0;
    let x = at.x, y = pose.kind === 'gold' ? 640 + (at.y - 670) * .6 : at.y, tf = '', body, tagY = -172;
    if (pose.kind === 'bomb') {      // facing the class, names under the feet because the bombs are above the heads
      const wet = pose.wet.has(u), cheer = pose.cheer.has(u), hold = pose.hold.has(u), sh = pose.shield.has(u) && !wet; y -= 16; tagY = 26; if (wet) tf = 'rotate(68 0 -60)';
      body = ART.kid(look, cheer ? { pose: 'up', mood: 'happy' } : wet || hold ? { pose: 'up', mood: 'tense' } : {}) + (wet ? ART.drops(0, -40) : ''); if (sh) body += '<g transform="translate(16 -84) scale(1.05)" color="#22304a">' + ART.icon('shield').replace('<svg ', '<svg width="48" height="48" ') + '</g>';
    } else if (pose.kind === 'gold') { if (!pose.sad) { y -= i % 2 * 12; tagY = -176; } body = ART.kid(look, pose.sad ? {} : { pose: 'up', mood: 'happy' }); }
    else if (lost) { tf = 'rotate(68 0 -60)'; body = ART.kid(look, { pose: 'up', mood: 'tense' }); }
    else if (pose.kind === 'act') {
      if (a === 'jump') { y -= 96; tagY = -176; } if (a === 'left') x -= 60; if (a === 'right') x += 60; if (a === 'duck') { tf = 'scale(1.12 .55)'; tagY = -108; } if (a === 'shield') tagY = -204;
      body = ART.kid(look, { back: true, pose: a === 'jump' ? 'up' : a === 'shield' || a === 'ears' ? a : 'stand' });
    } else body = ART.kid(look, { back: true, pose: pose.kind === 'fog' ? 'listen' : 'stand' });
    let el = kidEls[u]; if (!el) { el = kidEls[u] = document.createElementNS('http://www.w3.org/2000/svg', 'g'); el.setAttribute('class', 'kid'); layer.kids.appendChild(el); }
    const html = '<g transform="' + tf + '">' + body + '</g>' + ART.tag(p.name, tagY) + (lost ? ART.drops(0, -40) : '');
    if (el._html !== html) { el.innerHTML = html; el._html = html; }
    el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + at.s + ')'; el.classList.toggle('picked', !!pose.q && pickOf(u, pose.q) != null);
  });
}
function say(title, sub, dark) { $('title').textContent = title; $('subtitle').textContent = sub || ''; $('hud').classList.toggle('dark', !!dark); $('hud').classList.toggle('act', pose.kind === 'act'); }
const right = (t) => { $('alive').textContent = t; };
let barId = 0;
function bar(total) { clearInterval(barId); show('left', !!total); if (!total) return; const t0 = performance.now(), len = total * 1000 / FAST; const tick = () => { $('leftBar').style.transform = 'scaleX(' + Math.max(0, 1 - (performance.now() - t0) / len) + ')'; }; tick(); barId = setInterval(tick, 60); }

// ---------- Island, wall and monsters: how strong each one still is ----------
let isle = 100, wall = { sand: 0, rock: 0, coral: 0 }, foe = { hp: 1, max: 1 };      // wall.coral counts pieces, coralNeed() of them make one wall
const crowd = () => Math.max(1, inGame().filter((u) => players[u].on !== false).length);
const coralNeed = () => Math.max(1, Math.ceil(crowd() / 6)), corals = () => Math.floor(wall.coral / coralNeed()), bricks = () => wall.sand + wall.rock;
function wallLook() { const b = bricks(); return { bricks: b > 0 ? Math.min(14, Math.max(1, Math.ceil(b / 2.5))) : 0, rocky: b > 0 ? wall.rock / b : 0, coral: corals() }; }
function gauges() {
  $('isleBar').style.width = isle + '%'; $('wallBar').style.width = Math.min(100, bricks() * 2.5) + '%'; $('isleText').textContent = '섬 ' + Math.ceil(isle) + (bricks() >= .5 ? ' · 방어벽 ' + Math.round(bricks()) : '') + (corals() ? ' · 산호벽 ' + corals() : '');
  $('foeBar').style.width = Math.max(0, foe.hp / foe.max * 100) + '%'; $('foeText').textContent = '괴물 힘 ' + Math.ceil(Math.max(0, foe.hp / foe.max * 100));
}
// a finished coral wall stops one strong hit completely; other walls soak up what they can
function hurt(d) {
  if (d < .5) return ''; if (d >= 3 && corals()) { wall.coral -= coralNeed(); gauges(); return '산호벽이 완전히 막았어요!'; }
  let rest = d; for (const k of ['sand', 'rock']) { const u = Math.min(wall[k], rest); wall[k] -= u; rest -= u; } isle = Math.max(0, isle - rest); gauges();
  return rest < .5 ? '방어벽이 막았어요!' : '섬 -' + Math.max(1, Math.round(rest)) + (rest < d ? ' (방어벽이 조금 막았어요)' : '');
}
// adds points for one student to a server update
function reward(up, u, n, q, more) { const p = players[u], at = 'players/' + u + '/'; up[at + 'pts'] = (p.pts || 0) + n; up[at + 'got'] = (p.got || 0) + n; up[at + 'gain'] = Object.assign({ q, n }, more); }

// ---------- The game: three waves of learn → five cries → quiz → attack or build ----------
$('startBtn').addEventListener('click', () => start()); $('againBtn').addEventListener('click', () => start());
$('toLobbyBtn').addEventListener('click', toLobby);
$('muteBtn').addEventListener('click', () => { SND.muted = !SND.muted; if (SND.muted) SND.stop(); else SND.ensure(); $('muteBtn').textContent = SND.muted ? '소리 끔' : '소리 켬'; });
$('endBtn').addEventListener('click', async () => { if (await ask('게임을 끝낼까요?', '지금까지의 결과를 보여 줘요.', '끝내기') && running) finish(true); });
function toLobby() { gid++; running = over = false; SND.stop(); bar(0); save({ game: null, status: 'lobby' }); show('hud', false); show('lobby', true); drawRecs(); showBeast(recs[recs.length - 1] || null); }
let learned = {}, seen = [], beaten = 0;
// up to four monsters: voices heard least come first, all with different moves and, if possible, different looks
// (the name game uses five, so that every cry of a wave can be a different friend)
function chooseBeasts(easy) {
  const max = easy ? CRIES : 4, from = easy && named().length > 1 ? named() : recs;
  const pool = shuffle(from).sort((a, b) => !!a.practice - !!b.practice || (a.plays || 0) - (b.plays || 0) || !a.name - !b.name), take = easy ? pool.slice(0, max) : [];
  for (const r of pool) if (take.length < max && !take.some((t) => t.kind === r.kind)) take.push(r);
  for (const r of pool) if (take.length < max && !take.includes(r)) take.push(r);
  const used = new Set(), out = [];
  for (const r of take.sort((a, b) => !learned[a.id] - !learned[b.id])) {
    let act = learned[r.id] || ART.KINDS[r.kind].act; if (used.has(act)) act = shuffle(Object.keys(ART.ACTS)).find((a) => !used.has(a)); used.add(act);
    r.plays = (r.plays || 0) + 1; out.push(Object.assign({}, r, { act, fresh: learned[r.id] !== act })); learned[r.id] = act; if (!seen.some((b) => b.id === r.id)) seen.push(r);
  }
  return shuffle(out);
}
// every monster comes about equally often and never three times in a row
function cryOrder(n, cast) { let out; do { out = []; while (out.length < n) out.push(...shuffle(cast.map((_, i) => i))); out.length = n; } while (cast.length > 1 && out.some((v, i) => i > 1 && v === out[i - 1] && v === out[i - 2])); return out; }
function admit(up) { for (const [u, p] of real()) { if (!order.includes(u)) order.push(u); if (p.pts == null) { up['players/' + u + '/pts'] = 0; up['players/' + u + '/got'] = 0; } } return up; }
async function start() {
  if (busy || !real().length || recs.length < 2) return;
  const g = ++gid, sid = Date.now().toString(36), ok = () => g === gid; running = true; over = false; SND.stop(); SND.ensure(); order = real().map(([u]) => u);
  isle = 100; wall = { sand: 0, rock: 0, coral: 0 }; learned = {}; seen = []; beaten = 0;
  show('lobby', false); show('hud', true); show('endcard', false); show('endBtn', true); show('names', false); show('callout', false); show('gauges', true);
  const up = { status: 'play', game: { phase: 'learn', wave: 0 } };
  for (const u of order) for (const [k, v] of [['pts', 0], ['got', 0], ['run', null], ['pick', null], ['own', null], ['bs', null], ['hit', null], ['gain', null], ['lives', null], ['cheer', null]]) up['players/' + u + '/' + k] = v;
  await save(up); if (!ok()) return;
  const quizzed = new Set(), bomb = level === 'bomb', easy = bomb || level === 'easy';
  for (let w = 0; w < WAVES; w++) {
    const cast = chooseBeasts(easy); const two = (b) => cast.findIndex((c) => c.kind === b.kind) !== cast.indexOf(b); beasts = cast.slice().sort((a, b) => two(a) - two(b)).slice(0, 4); foe = { hp: 1, max: 1 }; gauges(); dent = 0; await (bomb ? bombIntro(w, ok) : easy ? hideTurn(w, cast, ok) : learnTurn(w, ok)); if (!ok()) return;
    if (bomb) { await bombTurn(w, sid + '-m' + w, ok); if (!ok()) return; if (isle <= 0) return finish(); }
    const seq = cryOrder(CRIES, cast);
    for (let n = 0; n < (bomb ? 0 : CRIES); n++) { await (easy ? nameTurn : cryTurn)(w, n, cast[seq[n]], sid + '-c' + w + n, ok); if (!ok()) return; if (isle <= 0) return finish(); }
    const who = w === 1 && nextPair(quizzed) || !easy && nextQuiz(quizzed); if (who) { for (const b of who) quizzed.add(b.id); await quizTurn(who, w + 1, sid + '-q' + w, ok); if (!ok()) return; }
    await buildTurn(w, sid + '-b' + w, ok); if (!ok()) return; if (isle <= 0) return finish();
  }
  finish();
}
const waveName = (w) => ['첫', '두', '세'][w] + ' 번째 싸움';
async function learnTurn(w, ok) {
  pose = {}; const fresh = beasts.filter((b) => b.fresh); right('');
  await save(admit({ game: { phase: 'learn', wave: w } })); if (!ok()) return;
  if (!fresh.length) { pose = { kind: 'battle' }; $('step').textContent = waveName(w); draw({ kind: 'battle', beasts }); drawKids(); say('괴물들이 다시 왔어요!', '이번에는 더 빨라요'); await wait(2.8); return; }
  for (let i = 0; i < fresh.length; i++) {
    const b = fresh[i]; $('step').textContent = waveName(w) + ' · 괴물 ' + (i + 1) + ' / ' + fresh.length;
    draw({ kind: 'lobby', beasts: [b], x: 480, sound: true }); say(w ? '새 괴물이 왔어요! 소리를 기억해요' : '울음소리를 잘 기억해요!'); $('callout').innerHTML = '<div class="card"><p>' + ART.KINDS[b.kind].name + '가 울면</p><div class="act">' + ART.icon(b.act) + ' ' + ART.ACTS[b.act].t + '</div></div>'; show('callout', true);
    await wait(.7); if (!ok()) return; await wait(SND.play(b.cry) + .6); if (!ok()) return; await wait(SND.play(b.cry) + .8); if (!ok()) return;
  }
  show('callout', false);
}
// ---------- The bomb game: friends' voices sit in bombs that are passed around before they burst ----------
// Sent to the room: who holds which bomb and three friends it can go to. Whose voice is inside is never sent.
const BOMB = { time: 55, goal: 7, shield: 8 }; let dent = 0, liveBombs = [];      // dent: how much of the monsters' strength this round took away
async function bombIntro(w, ok) {
  pose = { kind: 'battle' }; right(''); $('step').textContent = waveName(w); await save(admit({ game: { phase: 'learn', wave: w, bomb: true } })); if (!ok()) return;
  draw({ kind: 'battle', beasts }); drawKids(); say(w ? '폭탄이 또 날아와요!' : '목소리 폭탄이 날아와요!', w ? '이번에는 더 빨리 터져요' : '휴대폰에서 친구 이름을 눌러 얼른 넘겨요'); await wait(w ? 2.6 : 4.2);
}
async function bombTurn(w, q, ok) {
  const me = {}, slots = [], nextAt = [0, 2500, 5000, 7500], rnd = (a, b) => a + Math.random() * (b - a), xs = [270, 625, 975, 1330].slice(0, beasts.length);
  let T = 0, serial = 0, playing = 0, sounding = null, backs = 0, sig = '', ownAt = 0;
  const S = (u) => me[u] || (me[u] = { sh: false, used: 0, i: 0, m: 0, wet: 0, cheer: 0, got: 0 }), on = () => inGame().filter((u) => players[u].on !== false), alive = () => slots.filter(Boolean);
  const pk = (u) => { const k = players[u] && players[u].pick; return k && k.q === q ? k : {}; }, taps = (u) => Math.max(0, +pk(u).t || 0);
  const cap = () => { const n = on().length; return n < 6 ? 1 : n < 13 ? 2 : n < 22 ? 3 : 4; }, ownerOf = (r) => hasName(r) && (real().find(([, p]) => p.name.trim() === r.name) || [])[0] || null;
  const pool = named().length > 1 ? named() : recs;
  const head = (u) => { const l = inGame(), i = l.indexOf(u), p = spot(Math.max(0, i), Math.max(1, l.length)); return { x: p.x, y: p.y - 16 - 205 * p.s, s: p.s }; };
  const pay = (up, u, n) => { if (!players[u] || players[u].pts == null) return; reward(up, u, n, q); players[u].pts = (players[u].pts || 0) + n; players[u].got = (players[u].got || 0) + n; };
  const tell = (up, u, k, n) => { const s = S(u); if (k) s.i++; up['players/' + u + '/bs'] = { q, sh: s.sh, used: s.used, i: s.i, k: k || s.k || null, n: n || 0 }; s.k = k || s.k; };
  // friends who hold nothing now; those who had few bombs come first
  function friends(b) { const used = new Set(alive().map((x) => x.u)), all = on().filter((u) => u !== b.u && !used.has(u) && S(u).wet < T), far = all.filter((u) => u !== b.prev); return shuffle(shuffle(far.length ? far : all).sort((a, c) => S(a).got - S(c).got).slice(0, 6)).slice(0, 3); }
  function send(b, u, from, fly, up) {
    b.prev = b.u; b.u = u; b.state = 'fly'; b.t = T; b.fly = fly; b.from = from; S(u).got++; const f = friends(b); b.to = f.length ? f : ['beast'];
    up['game/b/' + b.slot] = { id: b.id, u, p: b.passes, kind: b.kind, to: f.length ? f.map((x) => ({ u: x, n: players[x].name, l: players[x].look || 0 })) : [{ u: 'beast', n: '괴물' }] };
  }
  function fx(html, x, y, s) { const e = document.createElementNS('http://www.w3.org/2000/svg', 'g'); e.setAttribute('transform', 'translate(' + Math.max(190, Math.min(1410, x)) + ' ' + y + ') scale(' + (s || 1) + ')'); e.innerHTML = html; layer.front.appendChild(e); setTimeout(() => e.remove(), 1600); }
  function spawn(slot) {
    const held = alive().map((b) => b.r), free = pool.filter((r) => !held.includes(r)), r = shuffle(free.length ? free : pool).sort((a, b) => !ownerOf(a) - !ownerOf(b) || (a.shots || 0) - (b.shots || 0))[0], owner = ownerOf(r);
    const b = { id: ++serial, slot, r, owner, kind: shuffle(ART.ORDER)[0], twist: null, passes: 0, u: null, prev: null, born: T, fuse: rnd(12000, 18000) - w * 1500, heard: 0, plays: 0, el: document.createElementNS('http://www.w3.org/2000/svg', 'g') };
    const f = friends(b), to = f.find((u) => u !== owner) || f[0]; if (!to) { nextAt[slot] = T + 800; return; }
    r.shots = (r.shots || 0) + 1; if (!seen.includes(r)) seen.push(r); slots[slot] = b; layer.front.appendChild(b.el); const up = {}; send(b, to, { x: xs[Math.floor(rnd(0, xs.length))], y: 390 }, 900, up); save(up);
  }
  const clear = (b) => { b.el.remove(); slots[b.slot] = null; nextAt[b.slot] = T + 1300; if (sounding === b) sounding = null; };
  function home(b, up) { b.from = { x: b.x, y: b.y }; b.state = 'home'; b.t = T; b.fly = 650; b.u = null; b.x1 = xs[Math.floor(rnd(0, xs.length))]; up['game/b/' + b.slot] = null; }
  function pass(b, to, paid) {
    const up = {}, h = head(b.u); if (paid) pay(up, b.u, 2); b.passes++;
    if (b.passes >= BOMB.goal || to === 'beast') { home(b, up); say(to === 'beast' ? '괴물에게 돌려보내요!' : BOMB.goal + '번 넘기기 성공!', '폭탄이 괴물에게 날아가요'); }
    else {
      const busy = (u) => !on().includes(u) || S(u).wet > T || alive().some((x) => x !== b && x.u === u), next = to && b.to.includes(to) && !busy(to) ? to : friends(b)[0];
      if (!next) home(b, up); else { if (!b.r.plain) { b.twist = shuffle(Object.keys(SND.TWISTS).filter((k) => k !== b.twist))[0]; fx(ART.bubble(SND.TWISTS[b.twist].t), h.x, h.y - 70 * h.s, h.s * 1.1); } b.heard = 0; send(b, next, { x: h.x, y: h.y }, 550, up); }
    }
    SND.sfx('whee'); save(up);
  }
  function burst(b) {
    const u = b.u, h = head(u), s = S(u), up = {}, name = players[u] ? players[u].name : ''; clear(b); up['game/b/' + b.slot] = null;
    playing = T + SND.play(SND.twist(b.r.cry, b.r.plain ? null : 'giant', b.r.plain ? 1 : .85)) * 1000 + 200; SND.sfx('boom');
    if (s.sh) { s.sh = false; s.used = taps(u); pay(up, u, 2); tell(up, u, 'safe', 2); fx(ART.bang('막았다!', '#14787d'), h.x, h.y + 60 * h.s, h.s * 1.15); say(name + ', 방패로 막았어요!', ''); }
    else { s.wet = T + 2700; tell(up, u, 'wet'); fx(ART.bang('펑!', '#d0463a'), h.x, h.y + 60 * h.s, h.s * 1.15); const res = hurt(10 / cap()); say(name + ', 물벼락!', label(b.r) + ' 목소리가 펑! ' + res); }
    save(up);
  }
  function claim(u) {
    const b = alive().find((x) => x.owner === u && x.state !== 'home'), up = {}, s = S(u); if (!b) { tell(up, u, 'miss'); save(up); return; }
    home(b, up); pay(up, u, 5); s.cheer = T + 1800; tell(up, u, 'good', 5); const h = head(u); fx(ART.bubble('내 목소리다!'), h.x, h.y, h.s * 1.1); say(players[u].name + ' 목소리였어요!', '폭탄이 괴물에게 날아가요'); SND.sfx('good'); save(up);
  }
  const owners = (up) => { for (const r of named()) { const u = ownerOf(r); if (u && players[u].own !== q) up['players/' + u + '/own'] = q; } return up; };

  $('step').textContent = waveName(w) + ' · 폭탄 돌리기'; pose = { kind: 'bomb', wet: new Set(), hold: new Set(), shield: new Set(), cheer: new Set() }; draw({ kind: 'battle', beasts }); drawKids();
  await save(owners(admit({ game: { phase: 'bomb', q, until: NET.now() + BOMB.time * 1000 / FAST } }))); if (!ok()) return;
  say('폭탄을 넘겨요!', '내 목소리가 들리면 “내 목소리다!”를 눌러요'); bar(BOMB.time); right(''); const t0 = performance.now();
  while (T < BOMB.time * 1000) {
    await new Promise((r) => setTimeout(r, 33)); if (!ok()) return; T = (performance.now() - t0) * FAST;
    if (T > ownAt) { ownAt = T + 1000; const up = owners(admit({})); if (Object.keys(up).length) save(up); }      // someone may have come in late
    for (let i = 0; i < cap(); i++) if (!slots[i] && T >= nextAt[i] && T < BOMB.time * 1000 - 8000) spawn(i);
    for (const u of on()) { const s = S(u), k = pk(u); if (!s.sh && taps(u) - s.used >= BOMB.shield) { s.sh = true; const up = {}; tell(up, u); save(up); } if ((+k.m || 0) > s.m) { s.m = +k.m; claim(u); } }
    for (const b of alive()) {
      const age = (T - b.born) / b.fuse; let s, rot = 0;
      if (b.state !== 'held') {
        const f = Math.min(1, (T - b.t) / b.fly), h = b.state === 'fly' ? head(b.u) : { x: b.x1, y: 390, s: 1 }; s = h.s; b.x = b.from.x + (h.x - b.from.x) * f; b.y = b.from.y + (h.y - b.from.y) * f - Math.sin(Math.PI * f) * 150; rot = f * 360 * (h.x < b.from.x ? -1 : 1);
        if (f === 1 && b.state === 'home') { clear(b); backs++; dent = Math.min(.6, dent + .15 / cap()); foe = { hp: 1 - dent, max: 1 }; gauges(); right('돌려보낸 폭탄 ' + backs); fx(ART.bang('명중!', '#e98433'), h.x, h.y + 40, 1); layer.back.classList.remove('shake'); void layer.back.getBoundingClientRect(); layer.back.classList.add('shake'); SND.sfx('hit'); continue; }
        if (f === 1) { b.state = 'held'; b.at = T; if (b.born + b.fuse < T + 3200) b.fuse = T + 3200 - b.born; }
      } else {
        const k = pk(b.u), h = head(b.u), shake = age > .6 ? (age - .6) * 16 : 0; s = h.s; b.x = h.x + Math.sin(T / 24) * shake; b.y = h.y + Math.sin(T / 160) * 4;
        if (k.x === b.id + '-' + b.passes) { pass(b, k.to, true); continue; } if (!on().includes(b.u) && T - b.at > 1200) { pass(b, null); continue; } if (age >= 1) { burst(b); continue; }
      }
      const mood = age < .45 ? 0 : age < .75 ? 1 : 2, loud = sounding === b && T < playing; if (b.look !== mood + '' + loud) { b.look = mood + '' + loud; b.el.innerHTML = (loud ? '<circle r="82" fill="none" stroke="#fffdf6" stroke-width="9" stroke-dasharray="26 17"/>' : '') + ART.bomb(b.kind, mood); }
      b.el.setAttribute('transform', 'translate(' + b.x.toFixed(1) + ' ' + b.y.toFixed(1) + ') rotate(' + rot.toFixed(0) + ') scale(' + (s * (.9 + Math.min(1, age) * .5 + Math.sin(T / (age > .7 ? 45 : 110)) * .05)).toFixed(3) + ')');
    }
    // one voice at a time: bombs that were not heard since the last pass come first
    if (T >= playing) { const l = alive().filter((b) => b.state !== 'home').sort((a, b) => a.heard - b.heard); sounding = l[0] || null; if (sounding) { const b = sounding, clip = b.r.who && b.plays % 2 ? b.r.who : b.r.cry; b.plays++; b.heard = T; playing = T + SND.play(b.r.plain ? clip : SND.twist(clip, b.twist, 1 + b.passes * .03)) * 1000 + 150; } }
    const l = inGame(); pose.hold = new Set(alive().filter((b) => b.state === 'held').map((b) => b.u)); pose.wet = new Set(l.filter((u) => S(u).wet > T)); pose.cheer = new Set(l.filter((u) => S(u).cheer > T)); pose.shield = new Set(l.filter((u) => S(u).sh));
    const now = [pose.hold, pose.wet, pose.cheer, pose.shield].map((x) => [...x].join()).join('|'); if (now !== sig) { sig = now; drawKids(); } liveBombs = alive();
  }
  for (const b of alive()) b.el.remove(); liveBombs = []; SND.stop(); bar(0); pose.hold = new Set(); pose.wet = new Set(); drawKids(); const gift = Math.min(4, backs), up = { game: { phase: 'rest', bomb: true, n: gift } }; if (gift) for (const u of inGame()) pay(up, u, gift);
  say('시간 끝!', backs ? '폭탄 ' + backs + '개를 돌려보내서 모두 +' + gift + '점!' : '남은 폭탄은 푸시식 꺼졌어요'); await save(up); await wait(3); pose = {};
}
// ---------- The name game ----------
// friends' voices need no introduction; monsters without a friend's name are introduced first
async function hideTurn(w, cast, ok) {
  pose = {}; right(''); $('step').textContent = waveName(w); await save(admit({ game: { phase: 'learn', wave: w, easy: true } })); if (!ok()) return;
  const fresh = cast.filter((b) => b.fresh && !hasName(b));
  for (const b of fresh) {
    draw({ kind: 'lobby', beasts: [b], x: 480, sound: true }); say('이 괴물의 이름을 기억해요!'); $('callout').innerHTML = '<div class="card"><p>이 목소리는</p><div class="act">' + label(b) + '</div></div>'; show('callout', true);
    await wait(.7); if (!ok()) return; await wait(SND.play(b.cry) + .6); if (!ok()) return; await wait(SND.play(b.cry) + .8); if (!ok()) return;
  }
  show('callout', false); pose = { kind: 'fog' }; draw({ kind: 'fog' }); drawKids(); say(w ? '괴물들이 또 숨었어요!' : '괴물들이 안개 속에 숨었어요!', '누구 목소리인지 맞히면 공격을 피해요', true); await wait(3);
}
async function nameTurn(w, n, b, q, ok) {
  const own = hasName(b), name = label(b), clips = own && b.who ? [b.cry, b.who, b.who] : [b.cry, b.cry], lens = clips.map((c) => c.length / 24000), total = lens.reduce((s, l) => s + l + .8, 0) + 6;
  const others = shuffle((own ? names() : recs.filter((r) => !hasName(r)).map(label)).filter((x) => x !== name)), spare = shuffle(Object.values(ART.KINDS).map((k) => k.name).filter((x) => x !== name && !others.includes(x)));
  const opts = shuffle([name, ...[...new Set(others), ...(others.length < 2 ? spare : [])].slice(0, [2, 3, 5][w])]), yes = opts.indexOf(name); testAct = yes;
  const owner = own ? (real().find(([, p]) => p.name.trim() === name) || [])[0] : null;
  const mask = Object.assign({}, b, { kind: shuffle(ART.ORDER)[0] }), scene = { kind: 'quiz', beasts: [mask], x: 430, s: 1.15, look: { mask: true } };      // a false body, so that only the voice gives it away
  $('step').textContent = waveName(w) + ' · 목소리 ' + (n + 1) + ' / ' + CRIES; right(''); pose = {}; draw(scene); say('귀를 기울여요!', '', true);
  await save(admit({ game: { phase: 'ready', n, easy: true } })); await wait(1.1); if (!ok()) return;
  $('names').classList.toggle('many', opts.length > 4); $('names').innerHTML = opts.map((x, i) => '<div><small>' + (i + 1) + '</small>' + esc(x) + '</div>').join(''); show('names', true); say('누구 목소리일까요?', '', true); draw(Object.assign({ sound: true }, scene));
  const up = { game: { phase: 'cry', n, q, opts, easy: true, until: NET.now() + total * 1000 / FAST } }; if (owner) up['players/' + owner + '/own'] = q;
  await save(up); if (!ok()) return; bar(total); const t0 = performance.now();
  const here = () => inGame().filter((u) => u !== owner && (players[u].on !== false || pickOf(u, q) != null)); let k = 0, at = 0;
  while ((performance.now() - t0) * FAST < total * 1000) {
    const t = (performance.now() - t0) * FAST / 1000, l = here();
    if (k < clips.length && t >= at) { SND.play(clips[k]); if (clips[k] === b.who) $('subtitle').textContent = '힌트가 나와요!'; at = t + lens[k] + .8; k++; }
    right(l.filter((u) => pickOf(u, q) != null).length + ' / ' + l.length + '명이 골랐어요');
    if (t > lens[0] + .3 && l.every((u) => pickOf(u, q) != null) && (l.length || k === clips.length && t >= at)) break;
    await new Promise((r) => setTimeout(r, 60)); if (!ok()) return;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return; show('names', false); right('');
  const list = here(), lost = new Set(list.filter((u) => pickOf(u, q) !== yes)), up2 = { game: { phase: 'act', n, q, opts, easy: true, act: b.act, right: yes } };
  for (const u of list) { const run = lost.has(u) ? 0 : (players[u].run || 0) + 1; up2['players/' + u + '/run'] = run; if (lost.has(u)) up2['players/' + u + '/hit'] = q; else reward(up2, u, run % 3 ? 2 : 3, q, run % 3 ? null : { run }); }
  if (owner && inGame().includes(owner)) reward(up2, owner, 2, q);
  const hit = list.length ? hurt(7 * lost.size / list.length) : '';
  pose = { kind: 'act', act: b.act, lost }; draw({ kind: 'act', beasts: [b], act: b.act }); say(own ? name + ' 목소리였어요!' : name + '였어요!', lost.size ? list.length - lost.size + '명이 맞혔어요. ' + hit : list.length ? '모두 맞혔어요!' : ''); drawKids();
  SND.play(b.cry); setTimeout(() => ok() && SND.sfx(lost.size ? 'splash' : 'good'), 500);
  await save(up2); await wait(3.6); pose = {};
}
async function cryTurn(w, n, b, q, ok) {
  const act = b.act; testAct = act; const rate = [1, 1.15, 1.3][w], twice = n < (w ? 1 : 3), len = b.cry.length / 24000 / rate;
  const total = len * (twice ? 2 : 1) + (twice ? .6 : 0) + 5.5 - w * .7 - n * .1;
  $('step').textContent = waveName(w) + ' · 울음소리 ' + (n + 1) + ' / ' + CRIES; right(''); pose = { kind: 'fog', q }; draw({ kind: 'fog' }); drawKids(); say('쉿! 누가 울고 있을까요?', '', true);
  await save(admit({ game: { phase: 'ready', n } })); await wait(1.1); if (!ok()) return;
  await save({ game: { phase: 'cry', n, q, until: NET.now() + total * 1000 / FAST } }); if (!ok()) return;
  say('어떻게 할까요?', w ? '울음소리가 빨라졌어요!' : '', true); bar(total); const t0 = performance.now(); SND.play(b.cry, rate);
  const here = () => inGame().filter((u) => players[u].on !== false || pickOf(u, q) != null);
  let again = twice;
  while ((performance.now() - t0) * FAST < total * 1000) {
    await new Promise((r) => setTimeout(r, 60)); if (!ok()) return; const t = (performance.now() - t0) * FAST / 1000;
    if (again && t > len + .6) { again = false; SND.play(b.cry, rate); }
    if (t > len && here().length && here().every((u) => pickOf(u, q) != null)) break;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return;      // let the last taps arrive
  const list = here(), lost = new Set(list.filter((u) => pickOf(u, q) !== act)), up = { game: { phase: 'act', n, q, act } };
  for (const u of list) { const run = lost.has(u) ? 0 : (players[u].run || 0) + 1; up['players/' + u + '/run'] = run; if (lost.has(u)) up['players/' + u + '/hit'] = q; else reward(up, u, run % 3 ? 1 : 2, q, run % 3 ? null : { run }); }
  const good = list.length - lost.size, hit = list.length ? hurt(12 * lost.size / list.length) : '';
  pose = { kind: 'act', act, lost }; draw({ kind: 'act', beasts: [b], act }); say(ART.KINDS[b.kind].name + '였어요! ' + ART.actText(act), lost.size ? good + '명 성공. ' + hit : '모두 성공했어요!'); drawKids();
  SND.play(b.cry); setTimeout(() => ok() && SND.sfx(lost.size ? 'splash' : 'good'), 500);
  await save(up); await wait(3.4); pose = {};
}
const quizPool = (done) => names().length > 1 ? shuffle(beasts.filter((b) => !b.practice && b.name && !done.has(b.id))).sort((a, b) => !a.who - !b.who) : [];
const nextQuiz = (done) => { const l = quizPool(done); return l.length ? [l[0]] : null; };
// two voices at once, when there are enough names to choose from
const nextPair = (done) => { const l = quizPool(done), b = l.find((x) => x.name !== l[0].name); return b && names().length > 3 ? [l[0], b] : null; };
// who: one monster, or two for the merged monster (students then pick two names)
async function quizTurn(who, no, q, ok) {
  const two = who.length > 1, total = two ? 16 : 12, says = who.every((b) => b.who), clips = who.map((b) => two ? says ? b.who : b.cry : b.who || b.cry), clip = two ? SND.mix(clips.map((pcm) => ({ pcm }))) : clips[0];
  const ans = who.map((b) => b.name), opts = shuffle([...ans, ...shuffle(names().filter((n) => !ans.includes(n))).slice(0, two ? 4 : 3)]), yes = ans.map((n) => opts.indexOf(n));
  const owners = ans.map((n) => real().filter(([, p]) => p.name.trim() === n).map(([u]) => u)[0]).filter(Boolean), scene = { kind: 'quiz', beasts: who, x: 430, s: 1.15 };
  $('step').textContent = (two ? '합체 괴물 ' : '가면 벗기기 ') + no; pose = {}; draw(Object.assign({ look: { mask: true } }, scene)); say(two ? '두 괴물이 합체했어요!' : '가면 벗기기 퀴즈!', two ? '둘 다 맞히면 ' + PAIR_PTS + '점, 한 명이면 ' + HALF_PTS + '점' : '맞히면 ' + QUIZ_PTS + '점을 받아요', true); right('');
  await save(admit({ game: { phase: 'ready', quiz: true, two } })); await wait(two ? 3 : 2.2); if (!ok()) return;
  const list = (cls) => opts.map((n, i) => '<div class="' + (cls ? cls(i) : '') + '"><small>' + (i + 1) + '</small>' + esc(n) + '</div>').join('');
  $('names').classList.toggle('many', opts.length > 4); $('names').innerHTML = list(); show('names', true); say(two ? '누구와 누구의 목소리일까요?' : '이 목소리는 누구일까요?', '', true);
  draw(Object.assign({ look: { mask: true }, sound: true }, scene));
  const up = { game: { phase: 'quiz', q, opts, two, until: NET.now() + total * 1000 / FAST } }; for (const u of owners) up['players/' + u + '/own'] = q;
  await save(up); if (!ok()) return; bar(total); const t0 = performance.now(), gap = Math.max(5, clip.length / 24000 + 1); SND.play(clip); let plays = 1;
  const guess = () => inGame().filter((u) => !owners.includes(u)), picks = (u) => { const p = pickOf(u, q); return p == null || p === '' ? [] : [...new Set(String(p).split(',').map(Number))].slice(0, who.length); };
  while ((performance.now() - t0) * FAST < total * 1000) {
    await new Promise((r) => setTimeout(r, 60)); if (!ok()) return; const t = (performance.now() - t0) * FAST / 1000, l = guess(), k = l.filter((u) => picks(u).length === who.length).length;
    right(k + ' / ' + l.length + '명이 골랐어요');
    if (plays < (two ? 3 : 2) && t > gap * plays) { plays++; SND.play(clip); }
    if (t > (two ? 5 : 3) && l.length && l.every((u) => picks(u).length === who.length || players[u].on === false)) break;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return;
  const hits = (u) => picks(u).filter((i) => yes.includes(i)).length, all = guess().filter((u) => hits(u) === who.length), some = two ? guess().filter((u) => hits(u) === 1) : [];
  const up2 = { game: { phase: 'reveal', q, opts, two, right: two ? yes.join(',') : yes[0] } };
  for (const u of all) reward(up2, u, two ? PAIR_PTS : QUIZ_PTS, q); for (const u of some) reward(up2, u, HALF_PTS, q); for (const u of owners) if (inGame().includes(u)) reward(up2, u, QUIZ_PTS, q);
  draw(Object.assign({ look: { happy: true } }, scene)); $('names').innerHTML = list((i) => yes.includes(i) ? 'yes' : 'no'); say(ans.join(', ') + ' 목소리였어요!', two ? '둘 다 맞힌 친구 ' + all.length + '명 · 한 명 맞힌 친구 ' + some.length + '명' : all.length + '명이 맞혔어요', true); right(''); SND.sfx('win');
  await save(up2); await wait(two ? 5.2 : 4.4); show('names', false);
}
// the finale: everybody taps to fill the cannon, then every recorded voice goes off together
async function choirTurn(q, ok) {
  const total = 7, voices = recs.filter((r) => !r.practice), list = voices.length ? voices : recs, base = { kind: 'battle', beasts, cannon: true };
  $('step').textContent = '마지막 공격'; pose = { kind: 'battle' }; draw(base); drawKids(); say('우리 반 합창 대포!', '휴대폰을 마구 두드려 힘을 채워요');
  await save(admit({ game: { phase: 'charge', q, until: NET.now() + total * 1000 / FAST } })); if (!ok()) return; bar(total); const t0 = performance.now(); let power = 0;
  const taps = (u) => Math.max(0, Math.min(TAPS, +pickOf(u, q) || 0));
  while ((performance.now() - t0) * FAST < total * 1000 + 400) {
    await new Promise((r) => setTimeout(r, 100)); if (!ok()) return; const l = inGame().filter((u) => players[u].on !== false);
    power = l.length ? Math.min(1, l.reduce((s, u) => s + taps(u), 0) / l.length / TAPS) : 0; right('합창 힘 ' + Math.round(power * 100)); const c = $('cannon'); if (c) c.style.transform = 'scale(' + (.55 + power * .35) + ')';
    if (power >= 1) break;
  }
  bar(0); await save({ game: { phase: 'blast', q } }); if (!ok()) return;
  const who = [...new Set(voices.map((r) => r.name).filter(Boolean))], song = SND.choir(list.map((r) => r.cry));
  draw(Object.assign({ notes: who.length ? who : ['크아앙!', '뿌우~', '우리 반!'] }, base)); $('cannon').classList.add('fire'); say('모두의 목소리 발사!', who.length ? who.length + '명의 목소리가 함께 나가요' : ''); const len = SND.play(song);
  await wait(2.5); if (!ok()) return; foe.hp -= foe.max * .5 * (.3 + .7 * power); gauges(); await wait(Math.max(1.5, len - 2.5 + .4)); right('');
}
// everyone spends points on attacks or walls, then the monsters strike back with whatever strength is left
async function buildTurn(w, q, ok) {
  const total = 20, n = crowd(); foe = { max: n * (2.8 + w * .4), hp: n * (2.8 + w * .4) * (1 - dent) }; gauges();
  $('step').textContent = waveName(w) + ' · 반격할 시간'; right(''); pose = { kind: 'battle', q }; draw({ kind: 'battle', beasts }); say('공격할까요, 지킬까요?', '휴대폰에서 골라요');
  const up = admit({ game: { phase: 'build', q, until: NET.now() + total * 1000 / FAST } });
  for (const [u, p] of real()) if ((p.pts || 0) < 2) up['players/' + u + '/pts'] = 2;      // nobody has to sit this out
  await save(up); if (!ok()) return; drawKids(); bar(total); const t0 = performance.now();
  const tally = () => { const all = {}, by = {}; for (const u of inGame()) { const b = by[u] = ART.basket(pickOf(u, q), players[u].pts); for (const k in b.n) all[k] = (all[k] || 0) + b.n[k]; } return { all, by }; };
  const count = (all, hit) => Object.keys(all).filter((k) => !!ART.ITEMS[k].hit === hit).reduce((s, k) => s + all[k], 0);
  while ((performance.now() - t0) * FAST < total * 1000) {
    await new Promise((r) => setTimeout(r, 80)); if (!ok()) return; const { all } = tally(), l = inGame().filter((u) => players[u].on !== false), d = l.filter((u) => players[u].pick && players[u].pick.q === q && players[u].pick.done).length;
    $('subtitle').textContent = '공격 ' + count(all, true) + ' · 방어벽 ' + count(all, false); right(d + ' / ' + l.length + '명이 다 골랐어요');
    if (l.length && d === l.length) break;
  }
  bar(0); await new Promise((r) => setTimeout(r, 350)); if (!ok()) return; right('');
  const { all, by } = tally(), up2 = { game: { phase: 'battle', q } }; for (const u in by) if (by[u].all) up2['players/' + u + '/pts'] = by[u].left;
  await save(up2); if (!ok()) return; pose = { kind: 'battle' }; drawKids(); const V = ART.ITEMS;
  if (count(all, false)) {
    for (const k of ['sand', 'rock']) wall[k] += (all[k] || 0) * V[k].v / n * 5; wall.coral += all.coral || 0;
    gauges(); draw({ kind: 'battle', beasts }); say('방어벽을 세웠어요!', all.coral ? corals() ? '산호벽 ' + corals() + '개가 완성되었어요' : '산호 조각 ' + wall.coral + ' / ' + coralNeed() : ''); SND.sfx('build'); await wait(2.2); if (!ok()) return;
  }
  if (count(all, true)) {
    draw({ kind: 'battle', beasts, shots: all }); say('모두 함께 공격!', ['ball', 'shell', 'echo'].filter((k) => all[k]).map((k) => V[k].t + ' ' + all[k]).join(' · '));
    if (all.echo) SND.play(shuffle(beasts)[0].cry, 1.15); else SND.sfx('hit'); await wait(1); if (!ok()) return;
    foe.hp -= ['ball', 'shell', 'echo'].reduce((s, k) => s + (all[k] || 0) * V[k].v, 0); gauges(); await wait(2.4); if (!ok()) return;
  }
  if (w === WAVES - 1) { foe.hp = Math.max(foe.hp, foe.max * .14); gauges(); await choirTurn(q + 'z', ok); if (!ok()) return; }      // they always hold on until the finale
  if (foe.hp <= .01) { beaten++; draw({ kind: 'battle', beasts, happy: true }); say('괴물들이 항복했어요!', '이제 우리와 친구예요'); SND.sfx('win'); await wait(3.2); return; }
  say('괴물들이 반격해요!', '남은 힘 ' + Math.ceil(foe.hp / foe.max * 100)); await wait(1.3); if (!ok()) return;
  const res = hurt(30 * foe.hp / foe.max); draw({ kind: 'battle', beasts, tide: true }); say(res || '잘 버텼어요!', ''); SND.sfx('splash'); await wait(3);
}
function finish(early) {
  if (!running) return; gid++; running = false; over = true; SND.stop(); bar(0); show('names', false); show('callout', false); show('endBtn', false); show('gauges', false); if ($('ask').open) $('ask').close();
  const lost = isle <= 0, list = inGame(), sum = list.reduce((s, u) => s + (players[u].got || 0), 0);
  pose = { kind: 'gold', sad: lost }; draw({ kind: 'gold', beasts }); drawKids();
  say(lost ? '섬이 물에 잠겼어요!' : early ? '오늘은 여기까지!' : '섬을 지켰어요!', lost ? '방어벽을 더 세워서 다시 해 볼까요?' : (beaten ? '괴물 무리를 ' + beaten + '번 물리쳤어요' : '끝까지 잘 버텼어요') + ' · 남은 섬 힘 ' + Math.ceil(isle)); $('step').textContent = ''; right('');
  const best = list.filter((u) => players[u].got).sort((a, b) => players[b].got - players[a].got).slice(0, 3), own = seen.filter((b) => !b.practice && b.name).map((b) => ART.KINDS[b.kind].name + ' ' + b.name);
  $('survivors').textContent = '우리 반이 모은 점수 ' + sum + '점' + (best.length > 1 ? ' · 많이 모은 친구: ' + best.map((u) => players[u].name + ' ' + players[u].got).join(', ') : ''); $('owners').textContent = own.length ? '괴물 목소리: ' + own.join(', ') : ''; show('endcard', true); SND.sfx(lost ? 'splash' : 'win');
  save({ status: 'end', game: { phase: 'end', lost } });
}

// ---------- Boot ----------
(async function () {
  draw({ kind: 'lobby', beasts: [] });
  if (!NET.configured()) { $('loadErr').textContent = 'js/config.js에 서버 설정이 없어요.'; return; }
  try { await NET.init(); attach(await openRoom()); show('loading', false); show('lobby', true); drawRecs(); $('recMsg').textContent = '버튼을 누르고 2초 동안 “크아앙!”, “뿌우~”처럼 괴물 소리를 내요.'; } catch (e) { $('loadErr').textContent = NET.errorText(e); }
})();
if (window.__silentTest) window.__host = { get bombs() { return liveBombs; }, get players() { return players; }, get recs() { return recs; }, get beasts() { return beasts; }, get running() { return running; }, get act() { return testAct; }, get state() { return { isle, wall, foe, beaten, seen: seen.length }; }, set isle(v) { isle = v; } };
})();
