// Student screen: join with the room number, press one button for every cry. No sound and no microphone here.
(function () {
'use strict';
const $ = (id) => document.getElementById(id), only = (id) => ['join', 'play', 'gone'].forEach((k) => { $(k).hidden = k !== id; }), esc = ART.esc;
let roomRef = null, mine = null, game = null, base = null, state = 'join', myPick = null;

// ---------- Join ----------
const code = new URLSearchParams(location.search).get('code'); if (code) $('codeIn').value = code.replace(/\D/g, '').slice(0, 4);
try { $('nameIn').value = localStorage.getItem('vi.name') || ''; } catch (e) {}
$('joinForm').addEventListener('submit', async (ev) => {
  ev.preventDefault(); const c = $('codeIn').value.replace(/\D/g, ''), n = $('nameIn').value.trim().slice(0, 8), err = $('joinErr'); err.textContent = '';
  if (c.length !== 4) { err.textContent = '방 번호는 숫자 4개예요.'; return; } if (!n) { err.textContent = '이름을 써 주세요.'; return; }
  if (!NET.configured()) { err.textContent = '아직 서버 설정이 안 되어 있어요. 선생님께 알려 주세요.'; return; }
  $('joinBtn').disabled = true; $('joinBtn').textContent = '들어가는 중';
  try {
    if (!NET.uid) await NET.init();
    const ref = NET.room(c), r = (await ref.get()).val();
    if (!r) throw { mine: '그런 방이 없어요. 방 번호를 다시 확인해 주세요.' };
    if (r.app !== 'voice-island') throw { mine: '이 번호는 다른 게임의 방이에요. 선생님께 물어보세요.' };
    const ps = r.players || {}, old = ps[NET.uid];
    if (!old && Object.keys(ps).length >= 40) throw { mine: '방이 꽉 찼어요.' };
    if (Object.entries(ps).some(([u, p]) => u !== NET.uid && p && p.name === n && p.on !== false)) throw { mine: '같은 이름이 이미 있어요. 이름 뒤에 숫자를 붙여 주세요.' };
    try { localStorage.setItem('vi.name', n); } catch (e) {}
    const back = old && old.name && !old.kicked;      // came back after the page closed: keep the points
    base = { name: n, look: back && old.look != null ? old.look : Math.floor(Math.random() * ART.LOOKS), joinedAt: back && old.joinedAt || NET.TS(), on: true };
    await ref.child('players/' + NET.uid).update(Object.assign({}, base, { kicked: null }));
    roomRef = ref; mine = null; state = 'in'; watch();
  } catch (e) { err.textContent = e && e.mine ? e.mine : NET.errorText(e); }
  $('joinBtn').disabled = false; $('joinBtn').textContent = '섬으로 들어가기';
});
const meRef = () => roomRef.child('players/' + NET.uid);
function watch() {
  only('play');
  NET.db.ref('.info/connected').on('value', (s) => { if (!s.val() || state !== 'in') return; meRef().child('on').onDisconnect().set(false); if (mine) meRef().child('on').set(true).catch(() => {}); });
  roomRef.child('host').on('value', (s) => { if (!s.val()) gone('방이 닫혔어요', '선생님께 새 방 번호를 물어보세요.'); });
  roomRef.child('game').on('value', (s) => { const g = s.val(); if (g && g.q !== (game && game.q)) myPick = null; game = g; render(); });
  meRef().on('value', (s) => {
    if (state !== 'in') return; const p = s.val();
    if (p && p.kicked) return gone('방에서 나왔어요', '궁금한 점은 선생님께 여쭤 보세요.');
    if (!p || !p.name) { meRef().update(base).catch(() => {}); return; }        // was cleaned up while the tablet slept
    mine = p; if (game && p.pick && p.pick.q === game.q) myPick = p.pick.a; render();
  });
}
function gone(title, text) {
  if (state !== 'in') return; state = 'gone';
  try { meRef().child('on').onDisconnect().cancel(); NET.db.ref('.info/connected').off(); roomRef.child('host').off(); roomRef.child('game').off(); meRef().off(); } catch (e) {}
  $('goneTitle').textContent = title; $('goneText').textContent = text; only('gone');
}
$('backBtn').addEventListener('click', () => { location.href = location.pathname; });

// ---------- Screen ----------
let artKey = '', padKey = '';
function art(sky, body) { const key = sky + body; if (key === artKey) return; artKey = key; $('art').innerHTML = ART.svg(600, 540, ART.meadow(sky) + body); }
const me = (o, y, tf) => '<g class="rise" style="animation-duration:.35s"><g transform="translate(300 ' + (y || 500) + ') scale(1.75) ' + (tf || '') + '">' + ART.kid(mine.look || 0, o) + '</g></g>';
function text(m, s) { $('msg').textContent = m; $('sub').textContent = s || ''; }
function pad(key, html, cls) { if (key !== padKey) { padKey = key; $('pad').className = 'pad ' + (cls || ''); $('pad').innerHTML = html; } }
function moves(open) { pad('moves', Object.keys(ART.ACTS).map((a) => '<button type="button" data-a="' + a + '">' + ART.icon(a) + ART.ACTS[a].t + '</button>').join('')); mark(open); }
const picked = () => myPick == null || myPick === '' ? [] : String(myPick).split(',');
function mark(open) { document.querySelectorAll('#pad [data-a]').forEach((b) => { b.disabled = !open; b.classList.toggle('on', picked().includes(b.dataset.a)); }); }
// the shop: a basket of attacks and walls, sent as a list and paid for by the teacher screen
let basket = { q: null, list: '', done: false };
function shopPad(g) {
  if (basket.q !== g.q) { const p = mine.pick && mine.pick.q === g.q ? mine.pick : {}; basket = { q: g.q, list: p.a || '', done: !!p.done }; }
  const b = ART.basket(basket.list, mine.pts), I = ART.ITEMS;
  text(basket.done ? '다 골랐어요!' : '남은 점수 ' + b.left + '점', basket.done ? '친구들을 기다려요.' : b.all ? '더 고르거나 “다 골랐어요”를 눌러요.' : '위는 공격, 아래는 방어벽이에요.');
  pad('shop', Object.keys(I).map((k) => '<button type="button" class="' + (I[k].hit ? 'hit' : 'wall') + '" data-buy="' + k + '">' + ART.icon(k) + I[k].t + '<small>' + I[k].c + '점</small><i hidden></i></button>').join('') + '<button type="button" class="plain" data-buy="reset">다시</button><button type="button" class="done" data-buy="done">다 골랐어요</button>', 'shop');
  document.querySelectorAll('#pad [data-buy]').forEach((e) => { const k = e.dataset.buy, it = I[k]; if (it) { e.disabled = basket.done || it.c > b.left; const n = e.querySelector('i'); n.hidden = !b.n[k]; n.textContent = b.n[k] || ''; e.classList.toggle('on', !!b.n[k]); } else e.disabled = basket.done || k === 'reset' && !b.all; });
}
function shop(k) {
  if (!game || game.phase !== 'build' || basket.q !== game.q || basket.done) return;
  if (k === 'done') basket.done = true; else if (k === 'reset') basket.list = ''; else basket.list += (basket.list ? ',' : '') + k;
  render(); meRef().child('pick').set({ q: basket.q, a: basket.list, done: basket.done }).catch(() => { basket.done = false; render(); $('sub').textContent = '보내지 못했어요. 다시 눌러 주세요.'; });
}
// the choir cannon: taps are counted here and sent at most three times a second
const TAPS = 20; let taps = { q: null, n: 0, timer: 0 };
function tapPad(g) {
  if (taps.q !== g.q) taps = { q: g.q, n: mine.pick && mine.pick.q === g.q ? +mine.pick.a || 0 : 0, timer: 0 };
  const full = taps.n >= TAPS; text(full ? '가득 찼어요!' : '힘을 모아요!', full ? '친구들을 응원해요.' : '버튼을 빠르게 여러 번 눌러요.');
  pad('tap', '<button type="button" class="tap" data-tap="1">♪ 두드려요!<small></small></button>'); const b = document.querySelector('#pad .tap'); b.disabled = full; b.querySelector('small').textContent = taps.n + ' / ' + TAPS;
}
function tap() {
  if (!game || game.phase !== 'charge' || taps.q !== game.q || taps.n >= TAPS) return; taps.n++; render();
  const send = () => { taps.timer = 0; meRef().child('pick').set({ q: taps.q, a: taps.n }).catch(() => {}); };
  if (taps.n >= TAPS) { clearTimeout(taps.timer); send(); } else if (!taps.timer) taps.timer = setTimeout(send, 330);
}
const gained = () => mine.gain && game && mine.gain.q === game.q ? mine.gain : null;
const MOVED = { jump: ['up', 440], duck: ['stand', 500, 'scale(1.12 .6)'], left: ['stand', 500, 'translate(-60 0)'], right: ['stand', 500, 'translate(60 0)'], shield: ['shield', 510], ears: ['ears', 500] };
function render() {
  if (state !== 'in' || !mine) return; $('me').textContent = mine.name; $('points').textContent = '점수 ' + (mine.pts || 0); $('points').hidden = mine.pts == null || !game;
  const g = game, ph = g && g.phase;
  timer(ph === 'cry' || ph === 'quiz' || ph === 'build' || ph === 'charge' || ph === 'bomb' ? g.until : 0); if (ph !== 'bomb') $('play').classList.remove('hot');
  if (!g) { art('day', me({ mood: 'normal' })); text('섬에 도착했어요!', '선생님이 시작하기를 기다려요.'); return pad('none', ''); }
  if (mine.pts == null) { art('day', me({})); text(ph === 'end' ? '다음 판에 같이 해요' : '곧 함께해요', ph === 'end' ? '' : '조금만 기다려요.'); return pad('none', ''); }
  if (ph === 'end') { $('points').hidden = true; art('gold', me(g.lost ? {} : { pose: 'up', mood: 'happy' }, 470)); text(g.lost ? '섬이 물에 잠겼어요' : '섬을 지켰어요!', '내가 모은 점수는 모두 ' + (mine.got || 0) + '점이에요.'); return pad('none', ''); }
  if (ph === 'bomb') return bombPad(g);
  if (g.bomb) { art('day', me({ mood: 'normal' })); text(ph === 'learn' ? '폭탄이 날아와요!' : '시간 끝!', ph === 'learn' ? '받으면 친구 이름을 눌러 얼른 넘겨요.' : g.n ? '돌려보낸 폭탄 덕분에 모두 +' + g.n + '점!' : '큰 화면을 보세요.'); return pad('none', ''); }
  if (g.easy) return nameGame(g, ph);
  if (ph === 'learn') { art('day', me({ mood: 'normal' })); text('큰 화면을 보세요', '울음소리마다 할 일이 달라요.'); return moves(false); }
  if (g.quiz) { art('fog', me({ pose: 'listen' })); text(g.two ? '두 괴물이 합체했어요!' : '가면 벗기기 퀴즈!', g.two ? '둘 다 맞히면 5점이에요.' : '맞히면 3점을 받아요.'); return pad('none', ''); }
  if (ph === 'quiz' || ph === 'reveal') {
    const own = mine.own === g.q, ans = ph === 'reveal' ? String(g.right).split(',') : [], hits = picked().filter((i) => ans.includes(i)).length, right = ph === 'reveal' && hits > 0, left = (g.two ? 2 : 1) - picked().length;
    if (own) { art('fog', me({ mood: ph === 'reveal' ? 'happy' : 'tense' })); text(ph === 'reveal' ? '목소리를 빌려줘서 고마워요!' : '쉿! 내 목소리예요', ph === 'reveal' ? '+3점' : '모르는 척 시치미를 떼요.'); return pad('none', ''); }
    art(ph === 'quiz' ? 'fog' : 'day', me(ph === 'quiz' ? { pose: 'listen' } : right ? { pose: 'up', mood: 'happy' } : { mood: 'normal' }));
    text(ph === 'quiz' ? (g.two ? '누구와 누구일까요?' : '누구 목소리일까요?') : !right ? '아쉬워요!' : g.two ? (hits > 1 ? '둘 다 맞혔어요!' : '한 명 맞혔어요!') : '맞혔어요!', ph === 'quiz' ? (left > 1 ? '이름을 두 개 골라요.' : left ? (g.two ? '한 명 더 골라요.' : '이름을 하나 골라요.') : '바꾸고 싶으면 다시 눌러요.') : right ? '+' + (g.two ? hits > 1 ? 5 : 2 : 3) + '점' : ans.map((i) => g.opts[i]).join(', ') + ' 목소리였어요.');
    pad('quiz' + g.q, g.opts.map((n, i) => '<button type="button" data-a="' + i + '">' + esc(n) + '</button>').join(''), g.opts.length > 4 ? '' : 'two'); return mark(ph === 'quiz');
  }
  if (ph === 'build') { art('day', me({ mood: 'happy' })); return shopPad(g); }
  if (ph === 'charge') { art('day', me({ pose: 'up', mood: 'happy' }, 470)); return tapPad(g); }
  if (ph === 'blast') { art('gold', me({ pose: 'up', mood: 'happy' }, 470)); text('합창 대포 발사!', '큰 화면을 보세요.'); return pad('none', ''); }
  if (ph === 'battle') { art('day', me({ pose: 'up', mood: 'happy' }, 470)); text('큰 화면을 보세요', '공격과 방어벽이 나가요!'); return pad('none', ''); }
  if (ph === 'ready') { art('fog', me({ pose: 'listen', mood: 'tense' })); text('귀를 기울여요'); return moves(false); }
  if (ph === 'cry') { art('fog', me({ pose: 'listen', mood: 'tense' })); text(myPick ? ART.ACTS[myPick].t + '! 골랐어요' : '어떻게 할까요?', myPick ? '바꾸고 싶으면 다시 눌러요.' : ''); return moves(true); }
  if (ph === 'act') {
    if (mine.hit === g.q) { art('day', me({ pose: 'up', mood: 'tense' }, 470, 'rotate(68 0 -60)') + '<g transform="translate(300 420) scale(2)">' + ART.drops(0, 0) + '</g>'); text('앗, 당했어요!', '정답은 ' + ART.actText(g.act)); }
    else if (myPick === g.act) { const m = MOVED[g.act], n = gained(); art('day', me({ pose: m[0], mood: 'happy' }, m[1], m[2])); text(ART.ACTS[g.act].block ? '잘 막았어요!' : '잘 피했어요!', n ? '+' + n.n + '점' + (n.run ? ' · ' + n.run + '번 연속!' : '') : ''); }
    else { art('day', me({})); text('이제 같이 해요'); }
    return moves(false);
  }
}
// the bomb game: pass a bomb on, build a shield while waiting, and call out your own voice.
// taps, calls and passes go to the teacher screen in one small record; it decides what happens
const FULL = 8; let hot = { q: null }, lastBomb = '';
const sendHot = () => { clearTimeout(hot.timer); hot.timer = 0; const h = hot; meRef().child('pick').set({ q: h.q, t: h.t, m: h.m, x: h.x, to: h.to }).catch(() => { if (h !== hot) return; h.x = ''; render(); $('sub').textContent = '보내지 못했어요. 다시 눌러 주세요.'; }); };
function bombPad(g) {
  const s = mine.bs && mine.bs.q === g.q ? mine.bs : {}, own = mine.own === g.q;
  if (hot.q !== g.q) { const p = mine.pick && mine.pick.q === g.q ? mine.pick : {}; hot = { q: g.q, t: +p.t || 0, m: +p.m || 0, x: p.x || '', to: p.to || '', timer: 0, i: s.i || 0, kind: '', until: 0, lock: 0 }; }
  if ((s.i || 0) > hot.i) { hot.i = s.i; hot.kind = s.k; hot.n = s.n; hot.until = Date.now() + 2300; if (s.k === 'miss') hot.lock = Date.now() + 4000; setTimeout(render, 2350); setTimeout(render, 4050); }
  const b = Object.values(g.b || {}).find((x) => x && x.u === NET.uid), key = b ? b.id + '-' + b.p : '', hold = b && hot.x !== key, ev = Date.now() < hot.until ? hot.kind : '';
  $('play').classList.toggle('hot', !!hold); const call = own ? '<button type="button" class="mine" data-mine="1">내 목소리다!</button>' : '';
  if (hold) {
    if (lastBomb !== g.q + key) { lastBomb = g.q + key; try { navigator.vibrate(180); } catch (e) {} }
    const k = 'bomb' + b.kind; if (k !== artKey) { artKey = k; $('art').innerHTML = ART.svg(600, 540, '<rect x="-600" y="-600" width="1800" height="1800" fill="#ef6a58"/><circle cx="300" cy="280" r="215" fill="#f58a76"/><g transform="translate(300 312) scale(3.4)">' + ART.bomb(b.kind, 2) + '</g>'); }
    text('폭탄이다! 얼른 넘겨요', '누구에게 넘길까요?'); pad('hold' + g.q + key + own, Object.values(b.to || {}).map((o) => '<button type="button" class="to" data-to="' + esc(o.u) + '" data-key="' + key + '">' + (o.l == null ? '' : ART.face(o.l)) + esc(o.n) + '</button>').join('') + call, 'bomb');
  } else {
    const have = Math.max(0, Math.min(FULL, hot.t - (s.used || 0))), full = !!s.sh || have >= FULL;
    if (ev === 'wet') { art('day', me({ pose: 'up', mood: 'tense' }, 470, 'rotate(68 0 -60)') + '<g transform="translate(300 420) scale(2)">' + ART.drops(0, 0) + '</g>'); text('앗, 물벼락!', '괜찮아요. 바로 다시 할 수 있어요.'); }
    else if (ev === 'safe') { art('gold', me({ pose: 'shield', mood: 'happy' }, 510)); text('방패로 막았어요!', '+' + hot.n + '점 · 방패를 다시 만들어요.'); }
    else if (ev === 'good') { art('gold', me({ pose: 'up', mood: 'happy' }, 470)); text('내 목소리 찾았다!', '+' + hot.n + '점 · 괴물에게 돌려보냈어요.'); }
    else if (ev === 'miss') { art('day', me({ mood: 'tense' })); text('내 목소리가 아니에요', '잘 듣고 다시 찾아봐요.'); }
    else if (b) { art('day', me({ pose: 'up', mood: 'happy' }, 470)); text('휙! 넘겼어요', ''); }
    else { art('day', me(full ? { pose: 'shield', mood: 'happy' } : { mood: 'normal' }, full ? 510 : 500)); text(full ? '방패가 생겼어요!' : '방패를 만들어요', full ? own ? '내 목소리가 나오는지 귀를 기울여요.' : '폭탄이 터져도 한 번은 괜찮아요.' : '폭탄이 오기 전에 빠르게 두드려요.'); }
    pad('shield' + own, '<button type="button" class="tap" data-shield="1"></button>' + call, 'bomb'); const e = document.querySelector('#pad .tap'), html = full ? '방패 준비 끝!' : '두드려요!<small>' + have + ' / ' + FULL + '</small><i class="fill"><b style="width:' + have / FULL * 100 + '%"></b></i>'; e.disabled = full; if (e._html !== html) { e.innerHTML = html; e._html = html; }
  }
  const m = document.querySelector('#pad .mine'); if (m) m.disabled = Date.now() < hot.lock;
}
function bombPress(b) {
  if (!game || game.phase !== 'bomb' || hot.q !== game.q) return;
  if (b.dataset.to) { if (hot.x === b.dataset.key) return; hot.x = b.dataset.key; hot.to = b.dataset.to; render(); return sendHot(); }
  if (b.dataset.mine) { hot.m++; hot.lock = Date.now() + 1500; render(); setTimeout(render, 1550); return sendHot(); }
  hot.t++; render(); if (document.querySelector('#pad .tap:disabled')) sendHot(); else if (!hot.timer) hot.timer = setTimeout(sendHot, 450);
}
// the name game: hear a voice on the big screen and choose whose it is
function nameGame(g, ph) {
  if (ph === 'learn') { art('day', me({ mood: 'normal' })); text('큰 화면을 보세요', '누구 목소리인지 이름을 골라요.'); return pad('none', ''); }
  if (ph === 'ready') { art('fog', me({ pose: 'listen', mood: 'tense' })); text('귀를 기울여요'); return pad('none', ''); }
  const own = mine.own === g.q, open = ph === 'cry', ans = open ? '' : g.opts[g.right], n = gained(), hit = mine.hit === g.q;
  if (own) { art(open ? 'fog' : 'day', me({ mood: open ? 'tense' : 'happy' })); text(open ? '쉿! 내 목소리예요' : '목소리를 빌려줘서 고마워요!', open ? '모르는 척 시치미를 떼요.' : n ? '+' + n.n + '점' : ''); return pad('none', ''); }
  if (open) { art('fog', me({ pose: 'listen', mood: 'tense' })); text('누구 목소리일까요?', picked().length ? '바꾸고 싶으면 다시 눌러요.' : '이름을 하나 골라요.'); }
  else if (hit) { art('day', me({ pose: 'up', mood: 'tense' }, 470, 'rotate(68 0 -60)') + '<g transform="translate(300 420) scale(2)">' + ART.drops(0, 0) + '</g>'); text('앗, 물벼락!', '정답은 ' + ans); }
  else if (n) { const m = MOVED[g.act]; art('day', me({ pose: m[0], mood: 'happy' }, m[1], m[2])); text('맞혔어요!', '+' + n.n + '점' + (n.run ? ' · ' + n.run + '번 연속!' : '')); }
  else { art('day', me({})); text('정답은 ' + ans, '이제 같이 해요.'); }
  pad('name' + g.q, g.opts.map((x, i) => '<button type="button" data-a="' + i + '">' + esc(x) + '</button>').join(''), g.opts.length > 4 ? '' : g.opts.length < 4 ? 'one' : 'two'); mark(open);
}
let timerId = 0, until = null;
function timer(t) { t = t || 0; if (t === until) return; until = t; clearInterval(timerId); const b = $('leftBar'); if (!t) { b.style.transform = 'scaleX(0)'; return; } const total = Math.max(1, t - NET.now()), tick = () => { b.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (t - NET.now()) / total)) + ')'; }; tick(); timerId = setInterval(tick, 80); }

// ---------- Buttons ----------
function choose(a) { if (!game || (game.phase !== 'cry' && game.phase !== 'quiz')) return; let v = game.opts ? +a : a; if (game.two) { const l = picked(); v = (l.includes(a) ? l.filter((x) => x !== a) : l.concat(a).slice(-2)).join(','); } if (v === myPick) return; myPick = v; render(); meRef().child('pick').set({ q: game.q, a: v }).catch(() => { myPick = null; render(); $('sub').textContent = '보내지 못했어요. 다시 눌러 주세요.'; }); }
$('pad').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.to || b.dataset.mine || b.dataset.shield) return bombPress(b);
  if (b.dataset.a != null) return choose(b.dataset.a);
  if (b.dataset.buy) shop(b.dataset.buy); if (b.dataset.tap) tap();
});
addEventListener('keydown', (ev) => { if (state !== 'in' || !game || game.phase !== 'cry' || game.easy || !mine || mine.pts == null) return; const a = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'duck' }[ev.key]; if (a) { ev.preventDefault(); choose(a); } });
})();
