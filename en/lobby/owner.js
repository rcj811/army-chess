// 英文大廳的「管理員」列：只有站長用 Google 登入過的瀏覽器才會載入這支，訪客看不到也不會下載。給站長看的，維持中文
import { initAuth, clubIO, signOut, isLocal } from './auth.js';
import { countOnline, maxOf } from './club-gate.js';

export async function ownerBar(el) {
  const { user } = await initAuth(); if (!user) return;
  const io = await clubIO(); if (!io || (await io.get('config/admin')) !== user.uid) return; // 不是管理員帳號：什麼都不顯示
  el.innerHTML = `<p class="who"><b>管理員</b><small></small></p>
    <p class="now">遊戲中 <b>0</b> 人</p>
    <form><label for="ownerMax">同時上限</label><input id="ownerMax" type="number" inputmode="numeric" min="1" max="1000" required><span>人</span><button type="submit">儲存</button></form>
    <a class="play" href="/admin/${isLocal ? '?net=local' : ''}">進入後台</a>
    <button type="button" class="out">登出</button><p class="msg" role="status"></p>`;
  const $ = s => el.querySelector(s), max = $('input'), msg = t => { $('.msg').textContent = t; };
  $('small').textContent = user.email; el.hidden = false;
  const draw = v => { $('.now b').textContent = countOnline(v, io.now(), null); }; let last = null;
  io.watch('presence', v => { last = v; draw(v); }); setInterval(() => draw(last), 30000);
  io.watch('config/maxOnline', v => { if (document.activeElement !== max) max.value = maxOf(v); });
  $('form').onsubmit = async e => {
    e.preventDefault(); const v = Math.floor(+max.value), b = $('form button'); b.disabled = true;
    try { await io.set('config/maxOnline', v); msg(`已改成同時最多 ${v} 人`); max.blur(); } catch (x) { console.error(x); msg('儲存失敗：' + (x.message || x)); }
    b.disabled = false;
  };
  $('.out').onclick = async () => { await signOut(); location.reload(); };
}
