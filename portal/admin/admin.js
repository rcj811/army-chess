// 桌遊俱樂部後台（只有管理員能看）：各遊戲的開啟、對局、留言、問題回報、程式錯誤，和給開發參考的分析。
import { initAuth, clubIO, isLocal } from '../auth.js';
import { GAME_NAMES, KINDS } from '../club-track.js';
import { countOnline, maxOf } from '../club-gate.js';

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DAY = 86400000;
const COLORS = { army: '#6b8e23', monopoly: '#d4a017', watermelon: '#e74c3c', xiangqi: '#5d4e37', blocks: '#3d8bff', armor: '#16a085', bingo: '#e67e22', mahjong: '#8e44ad', wild: '#e84393', portal: '#999' };
const ORDER = ['blocks', 'watermelon', 'xiangqi', 'army', 'mahjong', 'wild', 'bingo', 'armor', 'monopoly'];
const LV = { easy: '簡單', normal: '普通', hard: '困難', master: '大師' };
const MODE = { ai: '對電腦', online: '線上房間', watch: '電腦對打', local: '同台對戰', '1p': '單人', '2p': '雙人' };
const gname = g => GAME_NAMES[g] || g;
const dstr = t => { if (!t) return '—'; const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const pct = (a, b) => (b ? Math.round(a / b * 100) + '%' : '—');
const mins = ms => (ms >= 60000 ? Math.round(ms / 60000) + ' 分' : Math.max(1, Math.round(ms / 1000)) + ' 秒');
const median = a => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length / 2)]; };

let io = null, me = null, D = null, tab = 'overview', pick = { game: '', kind: '', state: 'open', fgame: '', egame: '' };

async function boot() {
  const r = await initAuth().catch(e => ({ err: e }));
  if (r.err) { $('main').innerHTML = `<div class="card err">無法連線：${esc(r.err.message || r.err)}</div>`; return; }
  if (!r.user) { $('main').innerHTML = '<div class="card">請先到 <a href="../">桌遊俱樂部大廳</a> 用 Google 登入，再回到這一頁。</div>'; return; }
  me = r.user; $('who').textContent = me.email || me.name;
  io = await clubIO();
  if (!io) { $('main').innerHTML = '<div class="card err">這個專案還沒有資料庫。</div>'; return; }
  const admin = await io.get('config/admin').catch(() => null);
  if (!admin || admin !== me.uid) { $('main').innerHTML = `<div class="card"><h2>沒有權限</h2><p>後台只有管理員可以進入。${admin ? '' : '目前還沒有管理員：請先到陸軍棋的「🛠 後台」認領管理員。'}</p></div>`; return; }
  $('reload').onclick = load;
  await load();
}

async function load() {
  $('main').innerHTML = '<div class="card">讀取資料中…</div>';
  try {
    const [games, visits, feedback, errors, users, presence, maxOnline] = await Promise.all([
      io.query('games', 4000), io.query('visits', 6000), io.query('feedback', 1500), io.query('errors', 1500),
      io.get('users'), io.get('presence'), io.get('config/maxOnline'),
    ]);
    const list = (o, def) => Object.entries(o || {}).map(([id, v]) => ({ id, ...v, g: v.g || def })).sort((a, b) => (b.t || 0) - (a.t || 0));
    D = {
      games: list(games, 'army'), visits: list(visits, 'portal'), feedback: list(feedback, 'army').map(f => ({ ...f, kind: f.kind || 'other' })),
      errors: list(errors, 'portal'), users: users || {}, online: countOnline(presence, Date.now(), null), max: maxOf(maxOnline), now: Date.now(),
    };
  } catch (e) { console.error(e); $('main').innerHTML = `<div class="card err">讀取失敗：${esc(e.message || e)}<br><span class="small">如果剛更新，資料庫規則可能還在部署，稍等一分鐘再重新整理。</span></div>`; return; }
  draw();
}

// ===== 每款遊戲的統計 =====
function statsOf(g) {
  const t = D.now, gs = D.games.filter(x => x.g === g), vs = D.visits.filter(x => x.g === g), fb = D.feedback.filter(x => x.g === g), er = D.errors.filter(x => x.g === g);
  const done = gs.filter(x => x.end), ai = done.filter(x => x.mode === 'ai' || (g === 'army' && x.opp));
  const rated = fb.filter(f => f.rating);
  const players = new Set([...gs, ...vs].map(x => x.uid));
  const durs = done.map(x => x.end - x.t).filter(d => d > 0 && d < 6 * 3600000);
  const stays = vs.map(v => (v.last || v.t) - v.t).filter(d => d >= 0 && d < 12 * 3600000);
  const startedLocal = gs.filter(x => !(x.t === x.end) && x.mode !== 'online');
  const startedOld = startedLocal.filter(x => t - x.t > 30 * 60000);   // 開局超過 30 分鐘才算「有沒有下完」
  return {
    g, gs, vs, fb, er, done, players: players.size,
    v7: vs.filter(x => t - x.t < 7 * DAY).length, g7: gs.filter(x => t - x.t < 7 * DAY).length,
    finish: startedOld.length ? startedOld.filter(x => x.end).length / startedOld.length : null, finishN: startedOld.length,
    winAI: ai.length ? ai.filter(x => x.won === true).length / ai.length : null, aiN: ai.length,
    rating: rated.length ? rated.reduce((a, f) => a + f.rating, 0) / rated.length : null, ratedN: rated.length,
    bugsOpen: fb.filter(f => f.kind === 'bug' && !f.done).length, fbOpen: fb.filter(f => !f.done).length,
    err7: er.filter(x => t - x.t < 7 * DAY), errKinds: new Set(er.filter(x => t - x.t < 7 * DAY).map(x => x.msg)).size,
    dur: median(durs), stay: median(stays),
  };
}
const allGames = () => { const s = new Set([...D.games, ...D.visits, ...D.feedback, ...D.errors].map(x => x.g)); s.delete('portal'); return [...ORDER.filter(g => s.has(g)), ...[...s].filter(g => !ORDER.includes(g))]; };

// ===== 給開發參考的自動建議 =====
function insights(S) {
  const out = [];
  const lvRows = levelRows(S.done);
  if (S.finishN >= 8 && S.finish < 0.5) out.push(['w', `只有 ${pct(S.finish, 1)} 的局有下完（${S.finishN} 局）：可能太長、太難，或中途出問題。看看「對局紀錄」大家停在哪。`]);
  if (S.vs.length >= 10 && S.gs.length / S.vs.length < 0.3 && !['bingo'].includes(S.g)) out.push(['w', `打開 ${S.vs.length} 次但只開了 ${S.gs.length} 局：很多人看了就走，首頁說明或「開始」按鈕可能不夠清楚。`]);
  const easy = lvRows.find(r => /easy|簡單/.test(r.lv)), top = lvRows.filter(r => /master|大師|hard|困難/.test(r.lv)).pop();
  if (easy && easy.n >= 5 && easy.win < 0.25) out.push(['w', `「簡單」難度玩家勝率只有 ${pct(easy.win, 1)}（${easy.n} 局）：對新手太難，可以再放水一點。`]);
  if (top && top.n >= 5 && top.win > 0.6) out.push(['w', `「${LV[top.lv] || top.lv}」難度玩家勝率 ${pct(top.win, 1)}（${top.n} 局）：電腦可以再強一點。`]);
  if (S.ratedN >= 3 && S.rating < 3.5) out.push(['w', `平均評分 ${S.rating.toFixed(1)} ★（${S.ratedN} 則）偏低，看看留言在抱怨什麼。`]);
  if (S.bugsOpen) out.push(['w', `有 ${S.bugsOpen} 則「問題回報」還沒處理。`]);
  if (S.err7.length) out.push(['w', `最近 7 天有 ${S.errKinds} 種程式錯誤，共 ${S.err7.length} 次（看「程式錯誤」分頁）。`]);
  const devs = count(S.vs.map(v => v.dev || '?'));
  const phone = (devs['手機'] || 0) / (S.vs.length || 1);
  if (S.vs.length >= 10 && phone > 0.5) out.push(['', `${pct(phone, 1)} 的人用手機開：手機版面要優先照顧。`]);
  if (S.dur) out.push(['', `一局通常玩 ${mins(S.dur)}；打開遊戲通常停留 ${mins(S.stay)}。`]);
  const modes = count(S.done.map(x => MODE[x.mode] || x.mode || '其他'));
  if (S.done.length >= 5) out.push(['', `玩法分布：${Object.entries(modes).sort((a, b) => b[1] - a[1]).map(([k, n]) => `${k} ${pct(n, S.done.length)}`).join('、')}。`]);
  if (S.ratedN && S.rating >= 4.2) out.push(['', `平均 ${S.rating.toFixed(1)} ★，玩家很喜歡 👍`]);
  if (!out.length) out.push(['', '資料還不夠多，或一切正常 👍（局數多一點，這裡會自動列出該注意的地方）']);
  return out;
}
const count = a => a.reduce((m, k) => { m[k] = (m[k] || 0) + 1; return m; }, {});
function levelRows(done) {
  const by = {};
  for (const x of done) {
    if (!(x.mode === 'ai' || x.opp)) continue;
    const lv = x.level || (x.opp ? String(x.opp).split(',')[0] : '—');
    (by[lv] = by[lv] || []).push(x);
  }
  return Object.entries(by).map(([lv, a]) => ({ lv, n: a.length, win: a.filter(x => x.won === true).length / a.length })).sort((a, b) => Object.keys(LV).indexOf(a.lv) - Object.keys(LV).indexOf(b.lv));
}

// ===== 畫面 =====
function draw() {
  const games = allGames(), S = Object.fromEntries(games.map(g => [g, statsOf(g)]));
  const fbOpen = D.feedback.filter(f => !f.done).length, err7 = D.errors.filter(x => D.now - x.t < 7 * DAY);
  const errGroups = groupErrors(D.errors);
  const T = [['overview', '總覽'], ['analysis', '遊戲分析・開發依據'], ['feedback', '留言', fbOpen], ['errors', '程式錯誤', errGroups.length], ['games', '對局紀錄'], ['players', '玩家'], ['settings', '設定・清除']];
  $('tabs').innerHTML = T.map(([k, n, c]) => `<button type="button" data-t="${k}" class="${tab === k ? 'on' : ''}">${n}${c ? `<span class="n">${c}</span>` : ''}</button>`).join('');
  $('tabs').querySelectorAll('[data-t]').forEach(b => { b.onclick = () => { tab = b.dataset.t; draw(); }; });
  let h = '';
  if (tab === 'overview') {
    const p7 = new Set([...D.visits, ...D.games].filter(x => D.now - x.t < 7 * DAY).map(x => x.uid)).size;
    h += `<div class="stats">
      <div class="stat"><b>${D.online} <small style="font-size:14px">/ ${D.max}</small></b><span>目前在線／同時上限</span></div>
      <div class="stat"><b>${p7}</b><span>最近 7 天來玩的人</span></div>
      <div class="stat"><b>${D.games.filter(x => D.now - x.t < 7 * DAY).length}</b><span>最近 7 天開的局</span></div>
      <div class="stat"><b>${D.visits.filter(x => D.now - x.t < 7 * DAY).length}</b><span>最近 7 天打開遊戲次數</span></div>
      <div class="stat ${fbOpen ? 'warn' : ''}"><b>${fbOpen}</b><span>還沒處理的留言</span></div>
      <div class="stat ${err7.length ? 'warn' : ''}"><b>${err7.length}</b><span>最近 7 天程式錯誤</span></div></div>
    <div class="card"><h2>各遊戲一覽 <span class="small">（點一列看詳細分析）</span></h2><div class="scroll"><table><tr><th>遊戲</th><th class="num">打開（7天）</th><th class="num">玩家數</th><th class="num">對局（7天）</th><th class="num">下完比例</th><th class="num">一局多久</th><th class="num">對電腦勝率</th><th class="num">評分</th><th class="num">待處理留言</th><th class="num">錯誤（7天）</th></tr>
      ${games.map(g => { const s = S[g]; return `<tr class="click" data-g="${g}"><td><b style="color:${COLORS[g] || '#333'}">■</b> ${esc(gname(g))}</td><td class="num">${s.vs.length}（${s.v7}）</td><td class="num">${s.players}</td><td class="num">${s.gs.length}（${s.g7}）</td><td class="num ${s.finish != null && s.finish < 0.5 && s.finishN >= 8 ? 'bad' : ''}">${s.finish == null ? '—' : pct(s.finish, 1)}</td><td class="num">${s.dur ? mins(s.dur) : '—'}</td><td class="num">${s.winAI == null ? '—' : pct(s.winAI, 1) + `<span class="small">／${s.aiN}</span>`}</td><td class="num">${s.rating == null ? '—' : s.rating.toFixed(1) + ' ★' + `<span class="small">／${s.ratedN}</span>`}</td><td class="num ${s.fbOpen ? 'bad' : ''}">${s.fbOpen || ''}${s.bugsOpen ? `<span class="small">（🐞${s.bugsOpen}）</span>` : ''}</td><td class="num ${s.err7.length ? 'bad' : ''}">${s.err7.length || ''}</td></tr>`; }).join('') || '<tr><td colspan="10" class="empty">還沒有資料</td></tr>'}</table></div>
      <p class="small">「下完比例」只算對電腦／本機的局；連線房間和一局一記的遊戲（麻將、變色大戰、賓果）看「對局（7天）」。陸軍棋和大富翁的舊紀錄沒有分遊戲時都算在陸軍棋。大富翁在另一個 Firebase 專案，請到大富翁自己的後台看。</p></div>
    ${chart(games)}
    <div class="card"><h2>最新留言</h2>${D.feedback.slice(0, 6).map(fbHTML).join('') || '<p class="empty">還沒有人留言。</p>'}</div>`;
  }
  if (tab === 'analysis') {
    if (!pick.game || !S[pick.game]) pick.game = games[0] || '';
    const s = S[pick.game];
    h += `<div class="card row"><b>遊戲：</b><select id="pg">${games.map(g => `<option value="${g}" ${g === pick.game ? 'selected' : ''}>${esc(gname(g))}</option>`).join('')}</select></div>`;
    if (!s) h += '<div class="card empty">還沒有資料</div>';
    else {
      const lv = levelRows(s.done), devs = count(s.vs.map(v => v.dev || '?')), vers = count(s.gs.map(x => (x.ver || '').split('・')[0] || '?'));
      const hb = (o, tot) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, n]) => `<div class="hbar"><span>${esc(k)}</span><i style="width:${Math.max(3, n / (tot || 1) * 220)}px"></i><span>${n}（${pct(n, tot)}）</span></div>`).join('') || '<p class="empty">還沒有資料</p>';
      h += `<div class="card"><h2>📌 給開發的建議・${esc(gname(pick.game))}</h2><ul class="ins">${insights(s).map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('')}</ul></div>
      <div class="grid2">
        <div class="card"><h2>難度與玩家勝率（對電腦）</h2>${lv.length ? `<table><tr><th>難度</th><th class="num">局數</th><th class="num">玩家勝率</th></tr>${lv.map(r => `<tr><td>${esc(LV[r.lv] || r.lv)}</td><td class="num">${r.n}</td><td class="num">${pct(r.win, 1)}</td></tr>`).join('')}</table><p class="small">勝率 30～60% 通常最好玩；太低太挫折，太高太無聊。</p>` : '<p class="empty">還沒有對電腦的完整對局。</p>'}</div>
        <div class="card"><h2>玩法</h2>${hb(count(s.done.map(x => MODE[x.mode] || x.mode || '其他')), s.done.length)}${s.done.some(x => x.np) ? '<h3>人數</h3>' + hb(count(s.done.map(x => (x.np || '?') + ' 人' + (x.size ? `・${x.size}×${x.size}` : ''))), s.done.length) : ''}</div>
        <div class="card"><h2>裝置</h2>${hb(devs, s.vs.length)}<p class="small">依「打開遊戲」次數。</p></div>
        <div class="card"><h2>版本（對局）</h2>${hb(vers, s.gs.length)}</div>
      </div>
      <div class="card"><h2>這款遊戲的留言（${s.fb.length}）</h2>${s.fb.slice(0, 20).map(fbHTML).join('') || '<p class="empty">還沒有人留言。</p>'}</div>
      <div class="card"><h2>這款遊戲的程式錯誤</h2>${errTable(groupErrors(s.er))}</div>`;
    }
  }
  if (tab === 'feedback') {
    const fs = D.feedback.filter(f => (!pick.fgame || f.g === pick.fgame) && (!pick.kind || f.kind === pick.kind) && (pick.state === 'all' || (pick.state === 'open' ? !f.done : f.done)));
    h += `<div class="card row"><select id="ff"><option value="">全部遊戲</option>${games.map(g => `<option value="${g}" ${g === pick.fgame ? 'selected' : ''}>${esc(gname(g))}</option>`).join('')}</select>
      <select id="fk"><option value="">全部類型</option>${Object.entries(KINDS).map(([k, n]) => `<option value="${k}" ${k === pick.kind ? 'selected' : ''}>${n}</option>`).join('')}</select>
      <select id="fs"><option value="open" ${pick.state === 'open' ? 'selected' : ''}>還沒處理</option><option value="done" ${pick.state === 'done' ? 'selected' : ''}>已處理</option><option value="all" ${pick.state === 'all' ? 'selected' : ''}>全部</option></select>
      <span class="small">共 ${fs.length} 則</span></div>
      <div class="card">${fs.map(fbHTML).join('') || '<p class="empty">沒有符合的留言。</p>'}</div>`;
  }
  if (tab === 'errors') {
    const gs = groupErrors(D.errors.filter(e => !pick.egame || e.g === pick.egame));
    h += `<div class="card row"><select id="eg"><option value="">全部遊戲</option>${games.map(g => `<option value="${g}" ${g === pick.egame ? 'selected' : ''}>${esc(gname(g))}</option>`).join('')}</select><span class="small">同樣的錯誤合併成一列。修好之後按「已修好」清掉，之後再出現就是新的問題。</span></div>
      <div class="card">${errTable(gs, true)}</div>`;
  }
  if (tab === 'games') {
    const gs = D.games.filter(x => !pick.game2 || x.g === pick.game2).slice(0, 400);
    h += `<div class="card row"><select id="gg"><option value="">全部遊戲</option>${games.map(g => `<option value="${g}" ${g === pick.game2 ? 'selected' : ''}>${esc(gname(g))}</option>`).join('')}</select><span class="small">最近 ${gs.length} 局</span></div>
      <div class="card scroll"><table><tr><th>開始</th><th>遊戲</th><th>玩家</th><th>玩法</th><th>難度／對手</th><th>結果</th><th class="num">多久</th><th>裝置</th><th>版本</th></tr>
      ${gs.map(x => `<tr><td>${dstr(x.t)}</td><td>${esc(gname(x.g))}</td><td>${esc(x.name || '')}</td><td>${esc(MODE[x.mode] || x.mode || '')}${x.np ? `・${x.np} 人` : ''}${x.size ? `・${x.size}×${x.size}` : ''}</td><td>${esc(LV[x.level] || x.level || (x.opp ? String(x.opp).split(',').map(k => LV[k] || k).join('、') : ''))}</td><td>${x.end ? (x.won === true ? '<span class="good">🏆 贏</span>' : x.won === false ? '輸' : x.draw ? '和' : '結束') + (x.result ? ` <span class="small">${esc(x.result)}</span>` : '') : (D.now - (x.last || x.t) < 30 * 60000 ? '進行中' : '<span class="bad">沒下完</span>')}</td><td class="num">${x.end && x.end > x.t ? mins(x.end - x.t) : '—'}</td><td>${esc(x.dev || '')}</td><td class="small">${esc((x.ver || '').split('・')[0])}</td></tr>`).join('') || '<tr><td colspan="9" class="empty">還沒有對局紀錄</td></tr>'}</table></div>`;
  }
  if (tab === 'players') {
    const by = {};
    for (const x of [...D.visits, ...D.games, ...D.feedback]) { const p = by[x.uid] = by[x.uid] || { uid: x.uid, name: '', last: 0, first: Infinity, games: {}, plays: 0, opens: 0, dev: {} }; if (x.name) p.name = p.name || x.name; p.last = Math.max(p.last, x.last || x.t || 0); p.first = Math.min(p.first, x.t || Infinity); }
    for (const x of D.games) { const p = by[x.uid]; p.plays++; p.games[x.g] = (p.games[x.g] || 0) + 1; }
    for (const x of D.visits) { const p = by[x.uid]; p.opens++; p.dev[x.dev || '?'] = 1; }
    for (const [uid, u] of Object.entries(D.users)) { const p = by[uid] = by[uid] || { uid, name: '', last: 0, first: Infinity, games: {}, plays: 0, opens: 0, dev: {} }; p.name = u.nick || p.name || u.name; p.email = u.email; p.last = Math.max(p.last, u.last || 0); p.first = Math.min(p.first, u.first || Infinity); }
    const ps = Object.values(by).sort((a, b) => b.last - a.last);
    h += `<div class="card scroll"><h2>玩家（${ps.length} 人）</h2><table><tr><th>玩家</th><th>Email</th><th class="num">打開次數</th><th class="num">對局數</th><th>常玩</th><th>裝置</th><th>第一次來</th><th>最近一次</th></tr>
      ${ps.map(p => `<tr><td>${esc(p.name || '（未知）')}</td><td class="small">${esc(p.email || '')}</td><td class="num">${p.opens}</td><td class="num">${p.plays}</td><td>${Object.entries(p.games).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([g, n]) => `${esc(gname(g))} ${n}`).join('、')}</td><td>${Object.keys(p.dev).join('、')}</td><td>${dstr(p.first === Infinity ? 0 : p.first)}</td><td>${dstr(p.last)}</td></tr>`).join('')}</table></div>`;
  }
  if (tab === 'settings') {
    h += `<div class="card"><h2>🎪 同時在線上限</h2><p class="small">整個桌遊俱樂部（大廳＋所有遊戲）一起算。超過上限時，新來的人會看到「客滿」，有人離開才能進來；你（管理員）不受限制。</p>
      <div class="row">目前在線 <b>${D.online}</b> 人　同時上限 <input type="number" id="mx" min="1" max="1000" value="${D.max}" style="width:6em"> 人 <button class="btn" id="mxs" type="button">儲存</button></div></div>
      <div class="card"><h2>🗑️ 清除資料</h2><p class="small">清除後無法復原。管理員身分和上限設定不會被清掉。</p>
      <div class="row"><button class="btn ghost" data-old="visits">清掉 90 天前的「打開紀錄」</button><button class="btn ghost" data-old="games">清掉 90 天前的對局</button><button class="btn ghost" data-old="errors">清掉 90 天前的錯誤</button></div>
      <div class="row" style="margin-top:8px"><button class="btn red" data-all="visits">全部「打開紀錄」（${D.visits.length}）</button><button class="btn red" data-all="games">全部對局（${D.games.length}）</button><button class="btn red" data-all="errors">全部錯誤（${D.errors.length}）</button><button class="btn red" data-all="feedback">全部留言（${D.feedback.length}）</button></div></div>`;
  }
  $('main').innerHTML = h;
  bind();
}
function chart(games) {
  const days = Array.from({ length: 14 }, (_, k) => { const d = new Date(D.now - (13 - k) * DAY); d.setHours(0, 0, 0, 0); return d.getTime(); });
  const per = days.map(d => { const o = {}; for (const x of D.games) if (x.t >= d && x.t < d + DAY) o[x.g] = (o[x.g] || 0) + 1; return o; });
  const tot = per.map(o => Object.values(o).reduce((a, b) => a + b, 0)), mx = Math.max(1, ...tot);
  return `<div class="card"><h2>最近 14 天每天的對局數</h2><div class="bars">${per.map((o, k) => `<div class="bar" title="${Object.entries(o).map(([g, n]) => `${gname(g)} ${n}`).join('、')}"><span class="v">${tot[k] || ''}</span>${games.filter(g => o[g]).map(g => `<i style="height:${o[g] / mx * 100}%;background:${COLORS[g] || '#999'}"></i>`).join('')}<span class="d">${new Date(days[k]).getMonth() + 1}/${new Date(days[k]).getDate()}</span></div>`).join('')}</div>
    <div class="legend">${games.map(g => `<span><i style="background:${COLORS[g] || '#999'}"></i>${esc(gname(g))}</span>`).join('')}</div></div>`;
}
function fbHTML(f) {
  return `<div class="fb ${f.done ? 'done' : ''}"><div class="row"><span class="pill ${f.kind}">${KINDS[f.kind] || f.kind}</span><b>${esc(gname(f.g))}</b>${f.rating ? `<span class="st">${'★'.repeat(f.rating)}${'☆'.repeat(5 - f.rating)}</span>` : ''}<span>${esc(f.nick || f.name || '')}</span><span class="small">${esc(f.email || '')}・${dstr(f.t)}${f.dev ? '・' + esc(f.dev) : ''}${f.where ? '・' + esc(f.where) : ''}${f.ver ? '・' + esc(String(f.ver).split('・')[0]) : ''}</span>
    <span style="flex:1"></span>${f.done ? '<span class="pill done">已處理</span>' : `<button class="btn sm" data-done="${esc(f.id)}" type="button">標記已處理</button>`}<button class="btn sm ghost" data-delfb="${esc(f.id)}" type="button">刪除</button></div>
    <p>${f.text ? esc(f.text) : '<span class="small">（只有評分，沒有文字）</span>'}</p></div>`;
}
function groupErrors(list) {
  const m = new Map();
  for (const e of list) {
    const k = e.g + '|' + e.msg;
    const x = m.get(k) || { g: e.g, msg: e.msg, ids: [], users: new Set(), vers: {}, devs: {}, where: e.where, stack: e.stack, first: e.t, last: e.t, ua: e.ua };
    x.ids.push(e.id); x.users.add(e.uid); x.vers[(e.ver || '?').split('・')[0]] = 1; x.devs[e.dev || '?'] = 1;
    x.first = Math.min(x.first, e.t); if (e.t >= x.last) { x.last = e.t; x.stack = e.stack || x.stack; x.where = e.where || x.where; x.ua = e.ua; }
    m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.last - a.last);
}
function errTable(gs, actions) {
  if (!gs.length) return '<p class="empty">沒有程式錯誤 🎉</p>';
  return `<div class="scroll"><table><tr><th>遊戲</th><th>錯誤訊息</th><th class="num">次數</th><th class="num">人數</th><th>裝置</th><th>版本</th><th>最近</th>${actions ? '<th></th>' : ''}</tr>
    ${gs.map((x, i) => `<tr><td>${esc(gname(x.g))}</td><td><b>${esc(x.msg)}</b><div class="small">${esc(x.where || '')}</div>${x.stack || x.ua ? `<details><summary>詳細</summary><pre>${esc((x.stack || '') + '\n\n' + (x.ua || ''))}</pre></details>` : ''}</td><td class="num">${x.ids.length}</td><td class="num">${x.users.size}</td><td>${Object.keys(x.devs).join('、')}</td><td class="small">${Object.keys(x.vers).join('<br>')}</td><td>${dstr(x.last)}</td>${actions ? `<td><button class="btn sm" data-fix="${i}" type="button">已修好，清除</button></td>` : ''}</tr>`).join('')}</table></div>`;
}
function bind() {
  const on = (id, ev, f) => { const el = $(id); if (el) el[ev] = f; };
  document.querySelectorAll('tr[data-g]').forEach(r => { r.onclick = () => { pick.game = r.dataset.g; tab = 'analysis'; draw(); scrollTo(0, 0); }; });
  on('pg', 'onchange', e => { pick.game = e.target.value; draw(); });
  on('ff', 'onchange', e => { pick.fgame = e.target.value; draw(); });
  on('fk', 'onchange', e => { pick.kind = e.target.value; draw(); });
  on('fs', 'onchange', e => { pick.state = e.target.value; draw(); });
  on('eg', 'onchange', e => { pick.egame = e.target.value; draw(); });
  on('gg', 'onchange', e => { pick.game2 = e.target.value; draw(); });
  document.querySelectorAll('[data-done]').forEach(b => { b.onclick = async () => { const id = b.dataset.done; await io.update(`feedback/${id}`, { done: true }); D.feedback.find(f => f.id === id).done = true; draw(); }; });
  document.querySelectorAll('[data-delfb]').forEach(b => { b.onclick = async () => { if (!confirm('刪除這則留言？')) return; const id = b.dataset.delfb; await io.remove(`feedback/${id}`); D.feedback = D.feedback.filter(f => f.id !== id); draw(); }; });
  if (tab === 'errors') {
    const gs = groupErrors(D.errors.filter(e => !pick.egame || e.g === pick.egame));
    document.querySelectorAll('[data-fix]').forEach(b => { b.onclick = async () => { const x = gs[+b.dataset.fix]; b.disabled = true; b.textContent = '清除中…'; await Promise.all(x.ids.map(id => io.remove(`errors/${id}`))); D.errors = D.errors.filter(e => !x.ids.includes(e.id)); draw(); }; });
  }
  on('mxs', 'onclick', async () => {
    const v = Math.floor(+$('mx').value);
    if (!(v >= 1 && v <= 1000)) { alert('上限要在 1～1000 之間'); return; }
    try { await io.set('config/maxOnline', v); D.max = v; $('mxs').textContent = '已儲存 ✔'; } catch (e) { alert('儲存失敗：' + (e.message || e)); }
  });
  document.querySelectorAll('[data-old]').forEach(b => { b.onclick = async () => {
    const k = b.dataset.old, cut = D.now - 90 * DAY, ids = D[k].filter(x => (x.t || 0) < cut).map(x => x.id);
    if (!ids.length) { alert('沒有 90 天前的資料'); return; }
    if (!confirm(`要清掉 ${ids.length} 筆 90 天前的資料嗎？`)) return;
    await Promise.all(ids.map(id => io.remove(`${k}/${id}`))); await load();
  }; });
  document.querySelectorAll('[data-all]').forEach(b => { b.onclick = async () => {
    const k = b.dataset.all;
    if (!confirm('確定要全部清除嗎？清除後無法復原。')) return;
    await io.remove(k); await load();
  }; });
}

if (isLocal) document.title = '（本機測試）' + document.title;
boot();
