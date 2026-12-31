// Student screen: join with the room number, press one button for every cry. No sound and no microphone here.
(function () {
'use strict';
const $ = (id) => document.getElementById(id), only = (id) => ['join', 'play', 'gone'].forEach((k) => { $(k).hidden = k !== id; }), esc = ART.esc;
const MOVES = ['left', 'right', 'jump', 'duck'];
let roomRef = null, mine = null, game = null, base = null, state = 'join', myPick = null, sent = 0, cheers = 0;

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
    const back = old && old.name && !old.kicked;      // came back after the page closed: keep the lives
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
const ghost = () => '<g class="bob"><g transform="translate(300 480) scale(2)">' + ART.ghost() + '</g></g>';
function text(m, s) { $('msg').textContent = m; $('sub').textContent = s || ''; }
function pad(key, html) { if (key !== padKey) { padKey = key; $('pad').innerHTML = html; } }
const lives = () => mine.lives == null ? '' : mine.lives > 0 ? '목숨 ' + '●'.repeat(mine.lives) : '응원 유령';
function moves(open) { pad('moves', MOVES.map((a) => '<button type="button" data-a="' + a + '"><span>' + ART.ACTS[a].i + '</span>' + ART.ACTS[a].t + '</button>').join('')); mark(open); }
function mark(open) { document.querySelectorAll('#pad [data-a]').forEach((b) => { b.disabled = !open; b.classList.toggle('on', String(myPick) === b.dataset.a); }); }
const cheerPad = () => pad('cheer', '<button type="button" class="wide" data-cheer="1"><span>★</span>힘내라!</button>');
function render() {
  if (state !== 'in' || !mine) return; $('me').textContent = mine.name; $('lives').textContent = lives(); $('lives').hidden = !lives();
  const g = game, ph = g && g.phase, dead = mine.lives != null && mine.lives <= 0;
  timer(ph === 'cry' || ph === 'quiz' ? g.until : 0);
  if (!g) { art('day', me({ mood: 'normal' })); text('섬에 도착했어요!', '선생님이 시작하기를 기다려요.'); return pad('none', ''); }
  if (ph === 'end') { if (mine.lives == null) { art('day', me({})); text('다음 판에 같이 해요'); } else if (dead) { art('gold', ghost()); text('응원해 줘서 고마워요!'); } else { art('gold', me({ pose: 'up', mood: 'happy' }, 470)); text('섬을 지켰어요!', '끝까지 살아남았어요.'); } return pad('none', ''); }
  if (mine.lives == null) { art('day', me({})); text('곧 함께해요', '다음 울음소리부터 할 수 있어요.'); return pad('none', ''); }
  if (ph === 'learn') { art('day', me({ mood: 'normal' })); text('큰 화면을 보세요', '울음소리마다 피하는 방법이 달라요.'); return moves(false); }
  if (g.quiz) { art('fog', dead ? ghost() : me({ pose: 'listen' })); text('가면 벗기기 퀴즈!', dead ? '맞히면 다시 살아나요.' : '맞히면 목숨이 하나 늘어요.'); return pad('none', ''); }
  if (ph === 'quiz' || ph === 'reveal') {
    const own = mine.own === g.q, right = ph === 'reveal' && myPick === g.right;
    if (own) { art('fog', me({ mood: ph === 'reveal' ? 'happy' : 'tense' })); text(ph === 'reveal' ? '목소리를 빌려줘서 고마워요!' : '쉿! 내 목소리예요', ph === 'reveal' ? '목숨을 하나 받았어요.' : '모르는 척 시치미를 떼요.'); return pad('none', ''); }
    art(ph === 'quiz' ? 'fog' : 'day', dead ? ghost() : me(ph === 'quiz' ? { pose: 'listen' } : right ? { pose: 'up', mood: 'happy' } : { mood: 'normal' }));
    text(ph === 'quiz' ? '누구 목소리일까요?' : right ? '맞혔어요!' : '아쉬워요!', ph === 'quiz' ? (myPick == null ? '이름을 하나 골라요.' : '바꾸고 싶으면 다시 눌러요.') : right ? '목숨을 하나 받았어요.' : (g.opts[g.right] || '') + ' 목소리였어요.');
    pad('quiz' + g.q, g.opts.map((n, i) => '<button type="button" data-a="' + i + '">' + esc(n) + '</button>').join('')); return mark(ph === 'quiz');
  }
  if (dead && !(ph === 'act' && mine.hit === g.q)) { art(ph === 'act' ? 'day' : 'fog', ghost()); text('친구들을 응원해요', '퀴즈를 맞히면 다시 살아나요.'); return cheerPad(); }
  if (ph === 'ready') { art('fog', me({ pose: 'listen', mood: 'tense' })); text('귀를 기울여요'); return moves(false); }
  if (ph === 'cry') { art('fog', me({ pose: 'listen', mood: 'tense' })); text(myPick ? ART.ACTS[myPick].t + '! 골랐어요' : '어떻게 피할까요?', myPick ? '바꾸고 싶으면 다시 눌러요.' : ''); return moves(true); }
  if (ph === 'act') {
    if (mine.hit === g.q) { art('day', me({ pose: 'up', mood: 'tense' }, 470, 'rotate(68 0 -60)') + '<g transform="translate(300 420) scale(2)">' + ART.drops(0, 0) + '</g>'); text('퐁당!', (dead ? '유령이 되었어요. ' : '') + '정답은 ' + ART.actText(g.act)); }
    else if (myPick === g.act) { art('day', me({ pose: g.act === 'jump' ? 'up' : 'stand', mood: 'happy' }, g.act === 'jump' ? 440 : 500, g.act === 'duck' ? 'scale(1.12 .6)' : g.act === 'left' ? 'translate(-60 0)' : g.act === 'right' ? 'translate(60 0)' : '')); text('잘 피했어요!'); }
    else { art('day', me({})); text('이제 같이 해요'); }
    return moves(false);
  }
}
let timerId = 0, until = null;
function timer(t) { t = t || 0; if (t === until) return; until = t; clearInterval(timerId); const b = $('leftBar'); if (!t) { b.style.transform = 'scaleX(0)'; return; } const total = Math.max(1, t - NET.now()), tick = () => { b.style.transform = 'scaleX(' + Math.max(0, Math.min(1, (t - NET.now()) / total)) + ')'; }; tick(); timerId = setInterval(tick, 80); }

// ---------- Buttons ----------
function choose(a) { if (!game || (game.phase !== 'cry' && game.phase !== 'quiz')) return; const v = game.phase === 'quiz' ? +a : a; if (v === myPick) return; myPick = v; render(); meRef().child('pick').set({ q: game.q, a: v }).catch(() => { myPick = null; render(); $('sub').textContent = '보내지 못했어요. 다시 눌러 주세요.'; }); }
$('pad').addEventListener('click', (ev) => {
  const b = ev.target.closest('button'); if (!b || b.disabled) return;
  if (b.dataset.a != null) return choose(b.dataset.a);
  if (b.dataset.cheer && Date.now() - sent > 700) { sent = Date.now(); cheers = Math.max(cheers, mine.cheer || 0) + 1; meRef().child('cheer').set(cheers).catch(() => {}); }
});
addEventListener('keydown', (ev) => { if (state !== 'in' || !game || game.phase !== 'cry' || !mine || !(mine.lives > 0)) return; const a = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'jump', ArrowDown: 'duck' }[ev.key]; if (a) { ev.preventDefault(); choose(a); } });
})();
