// Rankings of past rounds, kept only in this browser on the teacher computer (never sent anywhere).
(function () {
'use strict';
const KEY = 'mg.records', MAX = 200, $ = (id) => document.getElementById(id);
const LEVEL = { easy: '쉬움', normal: '보통', hard: '어려움' };
const R = window.RECORDS = {};
let esc = (s) => s, ask = null, tab = 'sum', pickKey = 'all', back = null;
R.all = function () { try { const a = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
const write = (a) => { try { localStorage.setItem(KEY, JSON.stringify(a.slice(-MAX))); return true; } catch (e) { return false; } };
// list: the players of one round, already in ranking order
R.add = function (info, list) {
  const a = R.all(); a.push({ id: Date.now().toString(36), at: Date.now(), cls: info.cls || '', map: info.map, level: info.level, list: list.map((p) => ({ n: p.name, r: p.state === 'pass' ? 'pass' : p.why === 'time' ? 'time' : 'out', s: p.score || 0, t: p.passTime ? Math.round(p.passTime) : null })) });
  return write(a);
};
const WORD = { pass: '통과', time: '시간 초과', out: '탈락' };
const two = (n) => String(n).padStart(2, '0');
const day = (t) => { const d = new Date(t); return d.getFullYear() + '-' + two(d.getMonth() + 1) + '-' + two(d.getDate()); };
const dayText = (k) => { const [, m, d] = k.split('-'); return +m + '월 ' + +d + '일'; };
const clock = (t) => { const d = new Date(t); return two(d.getHours()) + ':' + two(d.getMinutes()); };
const mapName = (id) => (MG.MAPS[id] || {}).name || '';
const chosen = () => R.all().filter((x) => pickKey === 'all' || pickKey === 'c:' + x.cls || pickKey === 'd:' + day(x.at));
// add up every round: one line per name, best total first
R.totals = function (rounds) {
  const by = new Map();
  for (const x of rounds) x.list.forEach((p, i) => { const q = by.get(p.n) || { n: p.n, games: 0, pass: 0, first: 0, s: 0 }; q.games++; q.s += p.s; if (p.r === 'pass') { q.pass++; if (i === 0) q.first++; } by.set(p.n, q); });
  return [...by.values()].sort((a, b) => b.s - a.s || b.pass - a.pass || a.n.localeCompare(b.n, 'ko'));
};
// names come from students: never let a cell start a spreadsheet formula
const cell = (v) => { let s = String(v == null ? '' : v); if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
R.csv = function (rounds) {
  const rows = [['날짜', '시각', '반', '맵', '난이도', '순위', '이름', '결과', '점수', '걸린 시간(초)']];
  for (const x of rounds) x.list.forEach((p, i) => rows.push([day(x.at), clock(x.at), x.cls, mapName(x.map), LEVEL[x.level] || '보통', i + 1, p.n, WORD[p.r], p.s, p.t]));
  rows.push([], ['누적 순위'], ['순위', '이름', '한 판 수', '통과', '1등', '총점']);
  R.totals(rounds).forEach((q, i) => rows.push([i + 1, q.n, q.games, q.pass, q.first, q.s]));
  return '\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\r\n');
};
function draw() {
  const all = R.all(), classes = [...new Set(all.map((x) => x.cls).filter(Boolean))], days = [...new Set(all.map((x) => day(x.at)))].reverse();
  const opts = [['all', '모든 기록'], ...classes.map((c) => ['c:' + c, c]), ...days.map((d) => ['d:' + d, dayText(d)])];
  if (!opts.some((o) => o[0] === pickKey)) pickKey = 'all';
  $('recordPick').innerHTML = opts.map(([v, t]) => '<option value="' + esc(v) + '"' + (v === pickKey ? ' selected' : '') + '>' + esc(t) + '</option>').join('');
  const rounds = chosen(), any = rounds.length > 0;
  $('recordCsv').disabled = $('recordClear').disabled = !any;
  document.querySelectorAll('#records [data-tab]').forEach((b) => { const on = b.dataset.tab === tab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
  $('recordBody').innerHTML = !any ? '<p class="note">아직 저장된 기록이 없어요. 한 판이 끝나면 저절로 저장돼요.</p>'
    : tab === 'sum' ? '<table class="rank"><thead><tr><th>순위</th><th>이름</th><th>한 판 수</th><th>통과</th><th>1등</th><th>총점</th></tr></thead><tbody>' + R.totals(rounds).map((q, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(q.n) + '</td><td>' + q.games + '</td><td>' + q.pass + '</td><td>' + q.first + '</td><td>' + q.s + '</td></tr>').join('') + '</tbody></table>'
    : rounds.slice().reverse().map((x) => '<details class="round"><summary><b>' + dayText(day(x.at)) + ' ' + clock(x.at) + '</b> ' + esc(x.cls ? x.cls + ' · ' : '') + esc(mapName(x.map)) + ' · ' + (LEVEL[x.level] || '보통') + ' · ' + x.list.length + '명 중 ' + x.list.filter((p) => p.r === 'pass').length + '명 통과</summary><table class="rank"><tbody>' + x.list.map((p, i) => '<tr><td class="n">' + (i + 1) + '</td><td>' + esc(p.n) + '</td><td class="' + (p.r === 'pass' ? 'pass' : 'out') + '">' + WORD[p.r] + '</td><td>' + p.s + '점</td><td>' + (p.t ? p.t + '초' : '-') + '</td></tr>').join('') + '</tbody></table><button type="button" class="linkish" data-drop="' + esc(x.id) + '">이 판 지우기</button></details>').join('');
}
const close = () => { $('records').hidden = true; if (back && back.focus) back.focus(); };
R.open = function (cls) { back = document.activeElement; if (cls && R.all().some((x) => x.cls === cls)) pickKey = 'c:' + cls; draw(); $('records').hidden = false; $('recordClose').focus(); };
R.init = function (o) {
  esc = o.esc; ask = o.ask;
  $('recordClose').addEventListener('click', close);
  addEventListener('keydown', (ev) => { if (ev.key === 'Escape' && !$('records').hidden && $('confirm').hidden) close(); });
  document.querySelectorAll('#records [data-tab]').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; draw(); }));
  $('recordPick').addEventListener('change', (ev) => { pickKey = ev.target.value; draw(); });
  $('recordCsv').addEventListener('click', () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([R.csv(chosen())], { type: 'text/csv;charset=utf-8' }));
    a.href = url; a.download = '무궁화 순위 ' + day(Date.now()) + '.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000);
  });
  $('recordClear').addEventListener('click', async () => {
    const gone = new Set(chosen().map((x) => x.id)), what = $('recordPick').selectedOptions[0].textContent;
    if (await ask('기록 ' + gone.size + '판을 지울까요?', '"' + what + '"에 있는 순위가 지워지고, 되돌릴 수 없어요.', '지우기')) { write(R.all().filter((x) => !gone.has(x.id))); draw(); }
  });
  $('recordBody').addEventListener('click', async (ev) => {
    const id = ev.target.dataset.drop; if (!id) return;
    if (await ask('이 판의 기록을 지울까요?', '지우면 되돌릴 수 없어요.', '지우기')) { write(R.all().filter((x) => x.id !== id)); draw(); }
  });
};
})();
