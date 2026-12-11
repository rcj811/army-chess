// 怪獸拆樓：遊戲邏輯（不碰畫面，可以在 node 裡跑測試）
// 座標用「像素」：寬 960、高 540、地面 y=488，往下是正的。一層樓 36、一格窗 36。
// 畫面那邊把 1 層樓換成 3D 的 1 單位。
export const W = 960, H = 540, GROUND = 488, FH = 36, CW = 36, G = 1500;

export const TYPES = [
  { id: 'trex', model: 'trex', name: '霸王', kind: '暴龍', color: '#6b8f3a', desc: '力氣、速度都平均，新手首選', spd: 1, clb: 1, pow: 1.1, arm: 1, jmp: 1, quad: true },
  { id: 'spider', model: 'spider', name: '毒牙', kind: '巨蛛', color: '#9b2d3a', desc: '八隻腳爬樓最快', spd: 1, clb: 1.45, pow: .92, arm: 1, jmp: 1, quad: true },
  { id: 'mech1', model: 'mech1', name: '鐵拳', kind: '機甲巨人', color: '#8fa3b8', desc: '鋼鐵外殼，挨打扣血最少', spd: .9, clb: .9, pow: 1.12, arm: .68, jmp: .92 },
  { id: 'frog', model: 'frog', name: '呱呱', kind: '巨蛙', color: '#3fae4a', desc: '跳得最高，打直升機最順手', spd: 1.05, clb: 1, pow: .95, arm: 1, jmp: 1.35, quad: true },
  { id: 'wolf', model: 'wolf', name: '嘯月', kind: '巨狼', color: '#7a7f8c', desc: '跑最快，抓人最俐落', spd: 1.22, clb: 1, pow: 1, arm: 1.05, jmp: 1.1, quad: true },
  { id: 'mech2', model: 'mech2', name: '疾風', kind: '機甲戰士', color: '#d98a3a', desc: '拳頭最重，常常一拳打穿', spd: 1.05, clb: 1.05, pow: 1.4, arm: 1.1, jmp: 1.05 },
  { id: 'gorilla', model: 'gorilla', kit: 1, name: '金剛', kind: '巨猩猩', color: '#4a4a55', desc: '雙臂粗壯，拳力強又耐打', spd: .95, clb: 1.1, pow: 1.25, arm: .85, jmp: .95 },
  { id: 'baboon', model: 'baboon', kit: 1, name: '紅屁', kind: '巨狒狒', color: '#a08850', desc: '手腳靈活，爬樓又快又穩', spd: 1.1, clb: 1.3, pow: 1, arm: 1, jmp: 1.1 },
  { id: 'squirrel', model: 'squirrel', kit: 1, name: '蓬蓬', kind: '巨松鼠', color: '#c8702e', desc: '跳得超高，爬樓飛快', spd: 1.15, clb: 1.4, pow: .88, arm: 1.12, jmp: 1.35 },
  { id: 'panda', model: 'panda', kit: 1, name: '圓仔', kind: '巨熊貓', color: '#e8e8e8', desc: '肉厚耐打，吃東西回血多', spd: .92, clb: .95, pow: 1.1, arm: .8, jmp: .95 },
];
export const CITIES = ['台北', '新北', '基隆', '桃園', '新竹', '苗栗', '台中', '彰化', '南投', '雲林', '嘉義', '台南', '高雄', '屏東', '台東', '花蓮', '宜蘭', '澎湖'];
export const SIGNS = ['牛肉麵', '當舖', '補習班', 'KTV', '診所', '珍珠奶茶', '鹹酥雞', '五金行', '旅社', '銀行', '鞋店', '照相館', '電器行', '書局', '便利商店', '火鍋'];
export const ITEMS = {
  person: { hp: 8, pts: 300, good: 1 }, chicken: { e: '🍗', hp: 14, pts: 200, good: 1 }, tea: { e: '🧋', hp: 8, pts: 150, good: 1 },
  bento: { e: '🍱', hp: 12, pts: 200, good: 1 }, money: { e: '💰', hp: 0, pts: 1000, good: 1 },
  tv: { e: '📺', hp: -12, pts: 0 }, bomb: { e: '💣', hp: -18, pts: 0 }, cactus: { e: '🌵', hp: -7, pts: 0 },
};
const ITEM_W = [['', 34], ['person', 22], ['chicken', 7], ['tea', 6], ['bento', 6], ['money', 7], ['tv', 7], ['bomb', 5], ['cactus', 6]];
export const DIFF = [{ dmg: .5, rate: .7, name: '簡單' }, { dmg: 1, rate: 1, name: '普通' }, { dmg: 1.3, rate: 1.3, name: '困難' }];
export const ACTIVE = { ground: 1, air: 1, climb: 1, roof: 1 };

export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => Math.floor(rnd(a, b + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
function compact(arr, keep) { let j = 0; for (let i = 0; i < arr.length; i++) { const o = arr[i]; if (keep(o)) arr[j++] = o; } arr.length = j; }
export const bw = b => b.cols * CW;
export const btop = b => GROUND - b.floors * FH + b.sink;
export const cellAt = (b, c, f) => b.cells[f * b.cols + c];
export const cellCenter = (b, c, f) => ({ x: b.x + c * CW + CW / 2, y: GROUND + b.sink - f * FH - FH / 2 });

// ---------------- 建立 ----------------
function genCity(day) {
  let n = Math.min(5, 3 + (Math.random() < .5 ? 1 : 0) + (day >= 3 ? 1 : 0));
  for (let tries = 0; tries < 60; tries++) {
    const spec = []; let tot = 0;
    for (let i = 0; i < n; i++) { const cols = n >= 5 ? 3 : ri(3, 4); const fl = clamp(ri(5, 5 + Math.min(5, 1 + day)), 5, 10); spec.push({ cols, fl }); tot += cols * CW; }
    const free = W - 50 - tot;
    if (free < (n + 1) * 62) { if (tries > 8 && n > 3) n--; continue; }
    const gaps = []; let gs = 0; for (let i = 0; i <= n; i++) { const g = rnd(.7, 1.3); gaps.push(g); gs += g; }
    let x = 25; const bs = [];
    for (let i = 0; i < n; i++) {
      x += free * gaps[i] / gs;
      const sp = spec[i], cells = [];
      for (let k = 0; k < sp.cols * sp.fl; k++) cells.push({ d: 0, it: null, sn: null, lit: Math.random() < .55, blind: Math.random() < .3 });
      bs.push({ id: i, x: Math.round(x), cols: sp.cols, floors: sp.fl, cells, holes: 0, need: Math.ceil(sp.cols * sp.fl * .36), sink: 0, coll: false, dead: false, shake: 0, cf: 0, ver: 0,
        style: ri(0, 6), sign: Math.random() < .7 ? pick(SIGNS) : '', signC: pick(['#d62828', '#1d4ed8', '#15803d', '#b45309', '#7e22ce']), prop: ri(0, 3), lean: Math.random() < .5 ? -1 : 1 });
      x += sp.cols * CW;
    }
    return bs;
  }
  return [];
}
export function newGame(cfg) {
  const S = { demo: !!cfg.demo, np: cfg.np, diff: cfg.diff, day: 0, bs: [], mons: [], en: [], civ: [], pr: [], ev: [], spawnT: 3, snT: 5, civT: 0,
    clearT: 0, overT: 0, over: false, banner: null, t: 0, hitstop: 0, shake: 0, cityIdx: Math.floor(Math.random() * CITIES.length), uid: 1 };
  const types = [];
  cfg.picks.forEach((t, i) => { S.mons.push(mkMon(S, t, cfg.demo ? 'ai' : 'p', i)); types.push(t); });
  const rest = TYPES.map((_, i) => i).filter(i => !types.includes(i)).sort(() => Math.random() - .5);
  for (let i = 0; i < cfg.ai; i++) S.mons.push(mkMon(S, rest[i % rest.length], 'ai', -1));
  startDay(S);
  return S;
}
function mkMon(S, type, ctrl, slot) {
  return { i: S.mons.length, type, t: TYPES[type], ctrl, slot, x: 0, y: -100, vx: 0, vy: 0, face: 1, st: 'enter', b: null, side: 0, hp: 100, lives: 3, score: 0,
    pT: 0, pDir: 'f', pHit: false, pAuto: 0, prevP: false, prevJ: false, hurt: 0, inv: 0, eat: 0, walk: 0, moving: 0, awayT: 0, timer: 0, out: false, ai: { t: 0 }, hvy: 0, grab: null, punchN: 0 };
}
function startDay(S) {
  S.day++; S.cityIdx = (S.cityIdx + 1) % CITIES.length; S.city = CITIES[S.cityIdx]; S.tod = (S.day - 1) % 3;
  S.bs = genCity(S.day); S.en = []; S.pr = []; S.civ = []; S.clearT = 0; S.spawnT = 4; S.snT = 6; S.civT = 0;
  for (let i = 0; i < 7; i++) addCiv(S, rnd(20, W - 20));
  S.banner = { txt: `第 ${S.day} 天`, sub: `${S.city}・${['白天', '黃昏', '夜晚'][S.tod]}`, t: 2.6 };
  const alive = S.mons.filter(m => !m.out);
  alive.forEach((m, k) => {
    m.grab = null;
    if (m.st === 'wait' || m.st === 'human') { m.st = 'wait'; m.timer = Math.max(m.timer, 1); return; }
    enterMon(m, (k + .5) * W / alive.length);
  });
  S.ev.push({ k: 'day' });
  if (S.day > 1) S.ev.push({ k: 'sfx', s: 'roar' });
}
function enterMon(m, x) { m.st = 'enter'; m.x = x == null ? rnd(80, W - 80) : x; m.y = -90 - rnd(0, 60); m.vy = 0; m.vx = 0; m.b = null; m.inv = 1.5; m.face = m.x < W / 2 ? 1 : -1; m.grab = null; }

// ---------------- 行人 ----------------
function addCiv(S, x, fromB) {
  if (S.civ.length >= 16) return;
  S.civ.push({ id: S.uid++, x, dir: Math.random() < .5 ? -1 : 1, spd: rnd(28, 46), panic: 0, t: rnd(0, 5), lane: Math.random(), look: ri(0, 7), fromB: !!fromB, idle: 0 });
}
function updCivs(S, dt) {
  S.civT -= dt;
  if (S.civT <= 0 && !S.clearT) { S.civT = rnd(1.5, 3.5); if (S.civ.length < 10) addCiv(S, Math.random() < .5 ? -20 : W + 20); }
  for (const c of S.civ) {
    c.t += dt;
    let near = null, nd = 170;
    for (const m of S.mons) if (ACTIVE[m.st] && m.y > GROUND - 200) { const d = Math.abs(m.x - c.x); if (d < nd) { nd = d; near = m; } }
    if (near) { c.panic = 1.5; c.dir = c.x < near.x ? -1 : 1; }
    else c.panic = Math.max(0, c.panic - dt);
    if (c.panic > 0) { c.x += c.dir * (c.spd * 2.6) * dt; c.idle = 0; }
    else {
      if (c.idle > 0) c.idle -= dt;
      else { c.x += c.dir * c.spd * dt; if (Math.random() < dt * .15) { c.idle = rnd(.8, 2.5); } if (Math.random() < dt * .1) c.dir = -c.dir; }
    }
    if (c.x < -40 || c.x > W + 40) c.gone = true;
  }
  compact(S.civ, c => !c.gone);
}

// ---------------- 建築 ----------------
function rollItem() { let s = 0; for (const w of ITEM_W) s += w[1]; let r = Math.random() * s; for (const w of ITEM_W) { r -= w[1]; if (r <= 0) return w[0] || null; } return null; }
function addScore(S, m, p, x, y) { if (!m) return; m.score += p; if (x != null) S.ev.push({ k: 'pop', x, y, txt: '+' + p, c: '#ffe680' }); }
function pop(S, x, y, txt, c) { S.ev.push({ k: 'pop', x, y, txt, c }); }
function feed(S, m, hp, pts, x, y, txt) { m.hp = Math.min(100, m.hp + hp); m.eat = .45; addScore(S, m, pts); pop(S, x, y, (txt ? txt + ' ' : '') + '+' + hp + '❤', '#8cffa0'); }

function hitCell(S, m, b, c, f) {
  const cell = cellAt(b, c, f); if (!cell) return;
  const { x: cx, y: cy } = cellCenter(b, c, f);
  b.shake = .18; b.ver++;
  if (cell.sn) {
    cell.sn = null; if (cell.d < 2) { cell.d = 2; b.holes++; S.ev.push({ k: 'hole', b: b.id, c, f, x: cx, y: cy }); }
    startGrab(S, m, { k: 'win', x: cx, y: cy, hp: 6, pts: 250, txt: '抓到狙擊手！', sol: true });
    checkCollapse(S, b, m); return;
  }
  if (cell.d < 2) {
    const extra = Math.random() < (m.t.pow - 1) * 1.4 ? 1 : 0;
    cell.d = Math.min(2, cell.d + 1 + extra);
    S.hitstop = Math.max(S.hitstop, .05);
    if (cell.d === 1) { addScore(S, m, 50); S.ev.push({ k: 'crack', b: b.id, c, f, x: cx, y: cy, dir: m.face }); }
    else {
      addScore(S, m, 100); b.holes++; cell.it = rollItem();
      S.ev.push({ k: 'hole', b: b.id, c, f, x: cx, y: cy, dir: m.face });
      if (f === 0 && Math.random() < .7) for (let i = 0; i < ri(1, 3); i++) addCiv(S, cx + rnd(-10, 10), true);
      checkCollapse(S, b, m);
    }
  } else if (cell.it) {
    const it = ITEMS[cell.it], k = cell.it; cell.it = null;
    if (k === 'person') startGrab(S, m, { k: 'win', x: cx, y: cy, hp: it.hp, pts: it.pts, txt: '好吃！' });
    else if (it.good) {
      if (k === 'money') { addScore(S, m, it.pts, cx, cy); S.ev.push({ k: 'sfx', s: 'coin' }); }
      else { startGrab(S, m, { k: 'item', it: k, x: cx, y: cy, hp: it.hp, pts: it.pts, txt: '' }); }
    } else {
      hurtMon(S, m, -it.hp, false, true);
      if (k === 'bomb') boom(S, cx, cy, 1);
      else if (k === 'tv') { S.ev.push({ k: 'zap', x: m.x, y: m.y - 40 }); pop(S, cx, cy, '觸電！', '#fff36b'); }
      else pop(S, cx, cy, '好刺！', '#9be36b');
    }
  } else S.ev.push({ k: 'thud', x: cx, y: cy });
}
function checkCollapse(S, b, m) {
  if (b.coll || b.holes < b.need) return;
  b.coll = true; b.cf = 0; b.ver++; S.shake = Math.max(S.shake, .9);
  S.ev.push({ k: 'collapse', b: b.id });
  if (m) addScore(S, m, 1000 + b.floors * 100, b.x + bw(b) / 2, btop(b) - 10);
  for (const c of b.cells) c.sn = null;
  for (let i = 0; i < 4; i++) addCiv(S, b.x + rnd(0, bw(b)), true);
  for (const o of S.mons) if (o.b === b && (o.st === 'climb' || o.st === 'roof')) {
    o.st = 'air'; o.vy = -150; o.vx = (o.x < b.x + bw(b) / 2 ? -1 : 1) * 90; o.b = null; o.grab = null; hurtMon(S, o, 6, false, true); pop(S, o.x, o.y - 80, '摔下來了！', '#ffb4b4');
  }
}
function updBuilding(S, b, dt) {
  if (b.dead) return;
  b.shake = Math.max(0, b.shake - dt);
  if (b.coll) {
    b.cf += dt; b.sink += (40 + b.cf * 60) * dt;
    if (b.sink >= b.floors * FH) { b.dead = true; b.ver++; S.ev.push({ k: 'rubble', b: b.id }); }
    return;
  }
  for (let f = 0; f < b.floors; f++) for (let c = 0; c < b.cols; c++) {
    const cell = cellAt(b, c, f); if (!cell.sn) continue;
    const sn = cell.sn; sn.life -= dt; sn.ft -= dt;
    if (sn.life <= 0) { cell.sn = null; b.ver++; continue; }
    if (sn.ft <= 0) {
      sn.ft = rnd(1.6, 2.8) / DIFF[S.diff].rate;
      const p = cellCenter(b, c, f), tg = nearestMon(S, p.x, p.y, 460);
      if (tg) shoot(S, p.x, p.y, tg, 300, 3);
    }
  }
}

// ---------------- 怪獸 ----------------
export function hurtMon(S, m, dmg, fromEnemy, force) {
  if (!ACTIVE[m.st]) return; if (m.inv > 0 && !force) return;
  if (S.demo && m.hp < 30) dmg *= .2;
  m.hp -= dmg * m.t.arm * (fromEnemy ? DIFF[S.diff].dmg : 1); m.hurt = .3;
  S.ev.push({ k: 'hurt', m: m.i });
  if (m.hp <= 0) toHuman(S, m);
}
function toHuman(S, m) {
  m.hp = 0; m.st = 'human'; m.b = null; m.hvy = 0; m.face = m.x < W / 2 ? -1 : 1; m.timer = 0; m.grab = null;
  pop(S, m.x, m.y - 60, '變回人類了！', '#ffffff'); S.ev.push({ k: 'poof', m: m.i, x: m.x, y: m.y - 36 });
}
function fist(m) {
  const cy = m.y - 44;
  if (m.pDir === 'u') return { x: m.x + m.face * 12, y: m.y - 98 };
  if (m.pDir === 'd') return m.st === 'roof' ? { x: m.x + m.face * 4, y: m.y + 14 } : { x: m.x + m.face * 30, y: m.y - 8 };
  if (m.pDir === 'out') return { x: m.x - m.face * 42, y: cy };
  if (m.st === 'ground') return { x: m.x + m.face * 40, y: m.y - 30 };
  return { x: m.x + m.face * (m.st === 'climb' ? 36 : 40), y: cy };
}
function grabBuilding(S, m, dir) {
  let best = null, bd = 1e9;
  for (const b of S.bs) {
    if (b.dead || b.coll) continue;
    if (m.y < btop(b) + 30) continue;
    const L = b.x, R = b.x + bw(b), dl = Math.abs(m.x - L), dr = Math.abs(m.x - R);
    let side = 0, d = 1e9;
    if (dir >= 0 && dl < 28 && dl < d) { side = -1; d = dl; }
    if (dir <= 0 && dr < 28 && dr < d) { side = 1; d = dr; }
    if (!side && dir === 0 && m.x > L && m.x < R) { side = dl < dr ? -1 : 1; d = Math.min(dl, dr); }
    if (side && d < bd) { bd = d; best = { b, side }; }
  }
  return best;
}
function startClimb(m, b, side) { m.st = 'climb'; m.b = b; m.side = side; m.face = -side; m.x = side < 0 ? b.x - 10 : b.x + bw(b) + 10; m.vx = 0; m.vy = 0; m.y = Math.min(m.y, GROUND); if (m.y < btop(b) + 30) m.y = btop(b) + 30; m.awayT = 0; }
function startGrab(S, m, g) { g.t = 0; g.done = false; m.grab = g; m.pT = 0; S.ev.push({ k: 'grab', m: m.i }); }
function updGrab(S, m, dt) {
  const g = m.grab; g.t += dt;
  if (!g.done && g.t >= .45) {
    g.done = true; m.eat = .4;
    if (g.k === 'mon') { feed(S, m, 20, 1500, m.x, m.y - 90, '吃掉了！'); }
    else feed(S, m, g.hp, g.pts, m.x, m.y - 90, g.txt);
    S.ev.push({ k: 'chomp', m: m.i, x: m.x + m.face * 18, y: m.y - 60 });
  }
  if (g.t >= .72) m.grab = null;
}
function updMon(S, m, dt, inp) {
  if (m.out) return;
  m.hurt = Math.max(0, m.hurt - dt); m.inv = Math.max(0, m.inv - dt); m.eat = Math.max(0, m.eat - dt); m.pAuto -= dt; m.moving = 0;
  const T = m.t, WALK = 150 * T.spd, CLIMB = 100 * T.clb, JV = -600 * Math.sqrt(T.jmp);
  if (m.st === 'wait') { m.timer -= dt; if (m.timer <= 0) { m.hp = 100; enterMon(m); S.ev.push({ k: 'sfx', s: 'roar' }); } return; }
  if (m.st === 'human') {
    if (m.y < GROUND) { m.hvy += G * dt; m.y = Math.min(GROUND, m.y + m.hvy * dt); }
    else { m.x += m.face * 70 * dt; m.walk += dt; m.moving = 1; }
    if (m.x < -30 || m.x > W + 30) {
      if (!S.demo) m.lives--;
      if (m.lives > 0) { m.st = 'wait'; m.timer = 2.2; } else { m.out = true; m.st = 'out'; }
    }
    return;
  }
  if (m.st === 'enter') {
    m.vy += G * .6 * dt; m.y += m.vy * dt;
    for (const b of S.bs) if (!b.dead && !b.coll && m.x > b.x + 4 && m.x < b.x + bw(b) - 4 && m.y >= btop(b) && m.y - m.vy * dt <= btop(b) + 1) { m.st = 'roof'; m.b = b; m.y = btop(b); landFx(S, m, true); break; }
    if (m.st === 'enter' && m.y >= GROUND) { m.y = GROUND; m.st = 'ground'; landFx(S, m, true); }
    return;
  }
  if (m.grab) { updGrab(S, m, dt); m.prevP = inp.p; m.prevJ = inp.j; if (m.st === 'air') { m.vy += G * dt; m.y = Math.min(GROUND, m.y + m.vy * dt); if (m.y >= GROUND) m.st = 'ground'; } return; }
  const pPress = inp.p && !m.prevP, jPress = inp.j && !m.prevJ; m.prevP = inp.p; m.prevJ = inp.j;
  const mv = (inp.r ? 1 : 0) - (inp.l ? 1 : 0);
  if ((pPress || (inp.p && m.pAuto <= 0)) && m.pT <= 0) {
    m.pT = .26; m.pHit = false; m.pAuto = .34; m.punchN++;
    const away = m.st === 'climb' && ((m.side < 0 && inp.l) || (m.side > 0 && inp.r));
    m.pDir = inp.u ? 'u' : (inp.d && m.st !== 'climb' && m.st !== 'air') ? 'd' : away ? 'out' : 'f';
    if (mv && m.st !== 'climb') m.face = mv;
  }
  if (m.pT > 0) { m.pT -= dt; if (!m.pHit && m.pT < .17) { m.pHit = true; punch(S, m); if (m.grab) return; } }
  const busy = m.pT > .06;
  if (m.st === 'ground') {
    m.y = GROUND;
    const sp = busy ? .25 : 1; m.x = clamp(m.x + mv * WALK * sp * dt, 18, W - 18); if (mv) { if (!busy) m.face = mv; m.walk += dt; m.moving = 1; }
    if (inp.u && !busy) { const g = grabBuilding(S, m, 0); if (g) startClimb(m, g.b, g.side); }
    if (jPress && m.st === 'ground') { m.st = 'air'; m.vy = JV; m.vx = mv * WALK; S.ev.push({ k: 'jump', m: m.i }); }
  } else if (m.st === 'climb') {
    const b = m.b; if (!b || b.coll || b.dead) { m.st = 'air'; m.vy = 0; m.b = null; return; }
    m.x = m.side < 0 ? b.x - 10 : b.x + bw(b) + 10; m.face = -m.side;
    const vy = busy ? 0 : (inp.d ? 1 : 0) - (inp.u ? 1 : 0);
    m.y += vy * CLIMB * dt; if (vy) { m.walk += dt; m.moving = vy; }
    const top = btop(b);
    if (m.y < top + 30) { m.y = top + 30; if (inp.u && !busy) { m.st = 'roof'; m.y = top; m.x = m.side < 0 ? b.x + 16 : b.x + bw(b) - 16; m.face = -m.side; } }
    if (m.y >= GROUND) { m.y = GROUND; if (inp.d) { m.st = 'ground'; m.b = null; m.face = m.side; } }
    const away = (m.side < 0 && inp.l) || (m.side > 0 && inp.r);
    if (jPress) { m.st = 'air'; m.vy = JV * .75; m.vx = m.side * WALK * .9; m.face = m.side; m.b = null; S.ev.push({ k: 'jump', m: m.i }); }
    else if (away && !inp.p) { m.awayT += dt; if (m.awayT > .28) { m.st = 'air'; m.vy = -80; m.vx = m.side * 90; m.face = m.side; m.b = null; } }
    else m.awayT = 0;
  } else if (m.st === 'roof') {
    const b = m.b; if (!b || b.coll || b.dead) { m.st = 'air'; m.vy = 0; m.b = null; return; }
    m.y = btop(b);
    const sp = busy ? .25 : 1; m.x += mv * WALK * sp * dt; if (mv) { if (!busy) m.face = mv; m.walk += dt; m.moving = 1; }
    if (m.x < b.x + 4) { m.y = btop(b) + 32; startClimb(m, b, -1); }
    else if (m.x > b.x + bw(b) - 4) { m.y = btop(b) + 32; startClimb(m, b, 1); }
    else if (jPress) { m.st = 'air'; m.vy = JV; m.vx = mv * WALK; m.b = null; S.ev.push({ k: 'jump', m: m.i }); }
  } else if (m.st === 'air') {
    const py = m.y; m.vy += G * dt; m.y += m.vy * dt;
    m.vx += mv * 900 * dt; m.vx = clamp(m.vx, -WALK, WALK); if (!mv) m.vx *= Math.pow(.2, dt);
    m.x = clamp(m.x + m.vx * dt, 18, W - 18); if (mv && !busy) m.face = mv;
    if (m.vy > 0) for (const b of S.bs) if (!b.dead && !b.coll && m.x > b.x + 4 && m.x < b.x + bw(b) - 4 && py <= btop(b) + 1 && m.y >= btop(b)) { m.st = 'roof'; m.b = b; m.y = btop(b); m.vx = 0; landFx(S, m, false); break; }
    if (m.st === 'air' && mv && m.y < GROUND - 20) { const g = grabBuilding(S, m, mv); if (g) startClimb(m, g.b, g.side); }
    if (m.st === 'air' && m.y >= GROUND) { m.y = GROUND; m.st = 'ground'; landFx(S, m, m.vy > 500); m.vy = 0; }
  }
}
function landFx(S, m, big) {
  if (big) S.shake = Math.max(S.shake, .3);
  S.ev.push({ k: 'land', m: m.i, x: m.x, y: m.y, big });
  if (m.st === 'ground' && big) for (const e of S.en) if (e.k === 'sol' && !e.dead && Math.abs(e.x - m.x) < 34) { e.dead = true; e.squash = 1; addScore(S, m, 100, e.x, GROUND - 20); S.ev.push({ k: 'squash', x: e.x }); }
}
function punch(S, m) {
  const F = fist(m);
  S.ev.push({ k: 'swing', m: m.i });
  for (const o of S.mons) {
    if (o === m || o.out) continue;
    if (o.st === 'human' && Math.abs(o.x - F.x) < 24 && F.y > o.y - 50 && F.y < o.y + 24) {
      if (!S.demo) o.lives--; if (o.lives <= 0) { o.out = true; o.st = 'out'; } else { o.st = 'wait'; o.timer = 2.4; }
      startGrab(S, m, { k: 'mon', x: o.x, y: o.y - 10 }); return;
    }
    if (ACTIVE[o.st] && Math.abs(o.x - F.x) < 26 && F.y > o.y - 76 && F.y < o.y + 6 && o.inv <= 0) {
      hurtMon(S, o, 6 * m.t.pow, false); S.hitstop = .07; if (o.st === 'ground') o.x = clamp(o.x + m.face * 16, 18, W - 18);
      S.ev.push({ k: 'impact', x: F.x, y: F.y }); pop(S, o.x, o.y - 80, '碰！', '#ffb4b4'); return;
    }
  }
  for (const e of S.en) if (e.k === 'heli' && !e.dead && !e.fall && Math.abs(e.x - F.x) < 40 && Math.abs(e.y - F.y) < 28) {
    e.hp -= m.t.pow > 1.2 ? 2 : 1; S.hitstop = .06; S.ev.push({ k: 'impact', x: F.x, y: F.y, metal: 1 });
    if (e.hp <= 0) { e.fall = true; e.vy = 0; addScore(S, m, 500, e.x, e.y); } else pop(S, e.x, e.y - 20, '鏘！', '#fff');
    return;
  }
  if ((m.st === 'ground' || m.st === 'air') && m.pDir !== 'u' && F.y > GROUND - 70) {
    // 地上的人：抓起來吃
    let best = null, bd = 30;
    for (const c of S.civ) { const d = Math.abs(c.x - F.x); if (d < bd) { bd = d; best = c; } }
    for (const e of S.en) if (e.k === 'sol' && !e.dead) { const d = Math.abs(e.x - F.x); if (d < bd) { bd = d; best = e; } }
    if (best) {
      if (best.k === 'sol') { best.dead = true; best.eaten = 1; startGrab(S, m, { k: 'sol', x: best.x, y: GROUND, hp: 6, pts: 150, txt: '抓到軍人', look: 'sol' }); }
      else { best.gone = true; startGrab(S, m, { k: 'civ', x: best.x, y: GROUND, hp: 5, pts: 100, txt: '', look: best.look }); }
      return;
    }
    for (const e of S.en) {
      if (e.dead || e.fall) continue;
      if ((e.k === 'car' || e.k === 'tank' || e.k === 'taxi') && Math.abs(e.x - F.x) < 40) {
        e.hp--; e.hit = .2; S.hitstop = .06; S.ev.push({ k: 'impact', x: F.x, y: GROUND - 10, metal: 1 });
        if (e.hp <= 0) { e.dead = true; boom(S, e.x, GROUND + 20, 0); addScore(S, m, e.k === 'tank' ? 800 : 400, e.x, GROUND); }
        return;
      }
    }
  }
  for (const b of S.bs) {
    if (b.dead || b.coll) continue;
    if (F.x > b.x && F.x < b.x + bw(b)) {
      const f = Math.floor((GROUND + b.sink - F.y) / FH), c = Math.floor((F.x - b.x) / CW);
      if (f >= 0 && f < b.floors) { hitCell(S, m, b, c, f); return; }
    }
  }
  S.ev.push({ k: 'whiff' });
}

// ---------------- 敵人 ----------------
function nearestMon(S, x, y, maxd) { let best = null, bd = maxd || 1e9; for (const m of S.mons) { if (!ACTIVE[m.st]) continue; const d = Math.hypot(m.x - x, (m.y - 40) - y); if (d < bd) { bd = d; best = m; } } return best; }
function shoot(S, x, y, tg, sp, dmg) {
  const tx = tg.x + rnd(-10, 10), ty = tg.y - 40 + rnd(-14, 14), d = Math.hypot(tx - x, ty - y) || 1;
  S.pr.push({ x, y, vx: (tx - x) / d * sp, vy: (ty - y) / d * sp, dmg, k: 'b', life: 3 }); S.ev.push({ k: 'shot', x, y });
}
function boom(S, x, y, big) { S.shake = Math.max(S.shake, big ? .5 : .3); S.ev.push({ k: 'boom', x, y, big }); }
function spawnEnemy(S) {
  const day = S.day, cnt = k => S.en.filter(e => e.k === k && !e.dead).length;
  const side = Math.random() < .5 ? -1 : 1, x = side < 0 ? -40 : W + 40, dir = -side, id = S.uid++;
  const r = Math.random();
  if (day >= 2 && r < .2 && cnt('heli') < Math.min(3, 1 + Math.floor(day / 3))) { S.en.push({ id, k: 'heli', x, y: rnd(110, 220), hp: 2, ft: rnd(1.5, 3), off: rnd(110, 190) * (Math.random() < .5 ? -1 : 1), t: 0 }); return; }
  if (day >= 3 && r < .32 && cnt('tank') < 1 + Math.floor(day / 5)) { S.en.push({ id, k: 'tank', x, dir, hp: 3, ft: 2, t: 0 }); return; }
  if (r < .45 && cnt('car') < 2) { S.en.push({ id, k: 'car', x, dir, hp: 2, ft: 1, stop: 0, stopped: false, t: 0 }); return; }
  if (r < .58 && cnt('taxi') < 2) { S.en.push({ id, k: 'taxi', x, dir, hp: 1, t: 0, ft: 99 }); return; }
  if (cnt('sol') < 4 + Math.floor(day / 2)) { const n = ri(1, 3); for (let i = 0; i < n; i++) S.en.push({ id: S.uid++, k: 'sol', x: x - side * i * 18, dir, hp: 1, ft: rnd(1, 2.5), t: rnd(0, 1), lane: Math.random() }); }
}
function updEnemies(S, dt) {
  const rate = DIFF[S.diff].rate * (S.demo ? .6 : 1);
  for (const e of S.en) {
    if (e.dead) continue; e.t += dt; if (e.hit) e.hit = Math.max(0, e.hit - dt);
    const tg = nearestMon(S, e.x, e.k === 'heli' ? e.y : GROUND - 20);
    if (e.k === 'sol') {
      e.firing = Math.max(0, (e.firing || 0) - dt);
      if (tg) {
        const dx = tg.x - e.x, ad = Math.abs(dx); e.dir = Math.sign(dx) || 1;
        if (ad < 70 && tg.st === 'ground') { e.x -= e.dir * 80 * dt; e.run = 1; }
        else if (ad > 240) { e.x += e.dir * 48 * dt; e.run = 1; }
        else { e.run = 0; e.ft -= dt * rate; if (e.ft <= 0) { e.ft = rnd(1.6, 2.8); e.firing = .3; shoot(S, e.x + e.dir * 8, GROUND - 22, tg, 300, 2); } }
      } else { e.x += e.dir * 48 * dt; e.run = 1; }
      if (e.x < -60 || e.x > W + 60) e.dead = true;
    } else if (e.k === 'car') {
      if (!e.stopped && tg && Math.abs(tg.x - e.x) < 220 && Math.abs(tg.x - e.x) > 100 && e.t > 1 && Math.random() < .02) { e.stopped = true; e.stop = 3; }
      if (e.stopped) { e.stop -= dt; e.ft -= dt * rate; if (e.ft <= 0 && tg) { e.ft = .9; shoot(S, e.x, GROUND - 4, tg, 320, 2); } if (e.stop <= 0) { e.stopped = false; e.t = -99; } }
      else e.x += e.dir * 130 * dt;
      if (e.x < -90 || e.x > W + 90) e.dead = true;
    } else if (e.k === 'taxi') {
      // 路過的小黃：看到怪獸會加速逃走
      const sp = tg && Math.abs(tg.x - e.x) < 200 ? 220 : 120; e.x += e.dir * sp * dt;
      if (e.x < -90 || e.x > W + 90) e.dead = true;
    } else if (e.k === 'tank') {
      if (tg) {
        const dx = tg.x - e.x; e.face = Math.sign(dx) || 1; e.moving = Math.abs(dx) > 280; if (e.moving) e.x += e.face * 38 * dt;
        e.ft -= dt * rate; if (e.ft <= 0 && Math.abs(dx) < 480) {
          e.ft = rnd(2.6, 3.6); const T = 1.1, tx = tg.x, ty = tg.y - 36, sx = e.x + e.face * 30, sy = GROUND - 20;
          S.pr.push({ x: sx, y: sy, vx: (tx - sx) / T, vy: (ty - sy - .5 * 600 * T * T) / T, dmg: 8, k: 's', g: 600, life: 4 }); S.ev.push({ k: 'cannon', x: sx, y: sy, dir: e.face });
        }
      } else { e.x += e.dir * 38 * dt; e.moving = true; }
      if (e.x < -110 || e.x > W + 110) e.dead = true;
    } else if (e.k === 'heli') {
      if (e.fall) { e.vy += 500 * dt; e.y += e.vy * dt; e.x += 40 * dt * (e.off > 0 ? 1 : -1); e.rot = (e.rot || 0) + 6 * dt; if (e.y > GROUND - 10) { e.dead = true; boom(S, e.x, GROUND - 10, 1); } continue; }
      const tx = tg ? clamp(tg.x + e.off, 40, W - 40) : W / 2, ty = tg ? clamp(tg.y - 150, 90, 260) : 160;
      e.x += clamp(tx - e.x, -95, 95) * dt * 1.2; e.y += (ty + Math.sin(e.t * 2) * 10 - e.y) * dt; e.face = tg ? Math.sign(tg.x - e.x) || 1 : 1;
      e.ft -= dt * rate; if (e.ft <= 0 && tg) { e.ft = rnd(1.4, 2.4); shoot(S, e.x + e.face * 14, e.y + 6, tg, 340, 3); }
    }
  }
  compact(S.en, e => !e.dead || (e.k === 'sol' && !e.eaten && (e.deadT = (e.deadT || 0) + dt) < 1.2));
  for (const p of S.pr) {
    p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.g) p.vy += p.g * dt;
    for (const m of S.mons) {
      if (!ACTIVE[m.st] || m.inv > 0) continue;
      if (Math.abs(p.x - m.x) < 22 && p.y > m.y - 74 && p.y < m.y) { hurtMon(S, m, p.dmg, true); p.life = 0; if (p.k === 's') boom(S, p.x, p.y, 0); else S.ev.push({ k: 'spark', x: p.x, y: p.y }); break; }
    }
    if (p.k === 's' && p.y > GROUND && p.life > 0) { p.life = 0; boom(S, p.x, GROUND, 0); }
    if (p.x < -30 || p.x > W + 30 || p.y < -60 || p.y > H) p.life = 0;
  }
  compact(S.pr, p => p.life > 0);
}
function spawnSniper(S) {
  const n = S.bs.reduce((s, b) => s + b.cells.filter(c => c.sn).length, 0);
  if (n >= 1 + Math.floor(S.day / 3)) return;
  const bs = S.bs.filter(b => !b.dead && !b.coll); if (!bs.length) return;
  const b = pick(bs), cands = [];
  for (let f = 1; f < b.floors; f++) for (let c = 0; c < b.cols; c++) { const cell = cellAt(b, c, f); if (cell.d === 0 && !cell.sn) cands.push(cell); }
  if (cands.length) { pick(cands).sn = { ft: rnd(1.2, 2), life: rnd(7, 11) }; b.ver++; }
}

// ---------------- 電腦怪獸 AI ----------------
function aiInput(S, m, dt) {
  const A = m.ai, inp = { l: 0, r: 0, u: 0, d: 0, p: 0, j: 0 };
  if (!ACTIVE[m.st] || m.grab) return inp;
  A.t += dt; A.stuck = (A.stuck || 0) + dt;
  const go = tx => { if (tx < m.x - 6) inp.l = 1; else if (tx > m.x + 6) inp.r = 1; };
  for (const e of S.en) if (e.k === 'heli' && !e.fall && Math.abs(e.x - m.x) < 60 && e.y > m.y - 130 && e.y < m.y - 60 && m.st !== 'climb') {
    if (m.st === 'ground' && e.y < m.y - 110) inp.j = A.t % 1 < .5;
    inp.u = 1; inp.p = 1; if (e.x < m.x) inp.l = m.face > 0 ? 1 : 0; else inp.r = m.face < 0 ? 1 : 0; return inp;
  }
  if ((m.hp < 60 || Math.random() < .002) && m.st === 'ground') {
    let s = null, sd = 200;
    for (const e of S.en) if (e.k === 'sol' && !e.dead && Math.abs(e.x - m.x) < sd) { sd = Math.abs(e.x - m.x); s = e; }
    for (const c of S.civ) if (Math.abs(c.x - m.x) < sd) { sd = Math.abs(c.x - m.x); s = c; }
    if (s) { if (Math.abs(s.x - m.x) < 34) { inp.d = 1; inp.p = 1; if (s.x < m.x && m.face > 0) inp.l = 1; if (s.x > m.x && m.face < 0) inp.r = 1; } else go(s.x - Math.sign(s.x - m.x) * 26); return inp; }
  }
  if (!A.b || A.b.dead || A.b.coll || A.stuck > 9 || !S.bs.includes(A.b)) {
    A.stuck = 0; const live = S.bs.filter(b => !b.dead && !b.coll);
    if (!live.length) { go(W / 2); return inp; }
    let best = null, bs = 1e9;
    for (const b of live) { const others = S.mons.filter(o => o !== m && o.ai && o.ai.b === b).length; const s = Math.abs(b.x + bw(b) / 2 - m.x) + others * 260 + rnd(0, 120); if (s < bs) { bs = s; best = b; } }
    A.b = best; A.side = m.x < best.x + bw(best) / 2 ? -1 : 1; A.f = null;
    const sideFree = side => { const c = side < 0 ? 0 : best.cols - 1; for (let f = 0; f < best.floors; f++) if (cellAt(best, c, f).d < 2) return true; return false; };
    if (!sideFree(A.side)) A.side = -A.side;
  }
  const b = A.b;
  if (m.st === 'climb' && m.b !== b) { A.b = m.b; A.side = m.side; A.f = null; }
  const good = k => k.d < 2 || k.sn || (k.it && ITEMS[k.it].good && (m.hp < 85 || k.it === 'money' || k.it === 'person'));
  if (m.st === 'ground' || m.st === 'air') {
    const tx = A.side < 0 ? b.x - 10 : b.x + bw(b) + 10, c0 = A.side < 0 ? 0 : b.cols - 1, k0 = cellAt(b, c0, 0);
    if (Math.abs(m.x - tx) > 8) go(tx);
    else if (good(k0) && m.st === 'ground') { const fd = -A.side; if (m.face !== fd) { if (fd > 0) inp.r = 1; else inp.l = 1; } else { inp.p = 1; A.stuck = 0; } }
    else inp.u = 1;
    if (m.st === 'ground' && A.stuck > 3 && A.t % 2 < .1) inp.j = 1;
    return inp;
  }
  if (m.st === 'climb') {
    const B = m.b, c = m.side < 0 ? 0 : B.cols - 1, cellOK = f => good(cellAt(B, c, f));
    if (A.f == null || A.f >= B.floors || A.f < 1 || !cellOK(A.f)) {
      const cur = Math.floor((GROUND + B.sink - (m.y - 44)) / FH); let best = null, bd = 1e9;
      for (let f = 1; f < B.floors; f++) if (cellOK(f)) { const d = Math.abs(f - cur) + rnd(0, 1.5); if (d < bd) { bd = d; best = f; } }
      A.f = best;
      if (best == null) { if (cellOK(0)) { inp.d = 1; return inp; } A.side = -A.side; inp.j = 1; A.b = null; return inp; }
    }
    const want = GROUND + B.sink - A.f * FH - FH / 2 + 44;
    if (want < btop(B) + 30) { A.f = null; return inp; }
    if (m.y > want + 4) inp.u = 1; else if (m.y < want - 4) inp.d = 1; else { inp.p = 1; A.stuck = 0; }
    return inp;
  }
  if (m.st === 'roof') {
    const B = m.b, f = B.floors - 1; let tc = null;
    for (let c = 0; c < B.cols; c++) if (cellAt(B, c, f).d < 2) { tc = c; break; }
    if (tc == null) { go(m.x < B.x + bw(B) / 2 ? B.x - 20 : B.x + bw(B) + 20); return inp; }
    const tx = B.x + tc * CW + CW / 2 - m.face * 4;
    if (Math.abs(m.x - tx) > 7) go(tx); else { inp.d = 1; inp.p = 1; A.stuck = 0; }
  }
  return inp;
}

// ---------------- 一格 ----------------
export function step(S, dt, readInput) {
  S.t += dt;
  for (const b of S.bs) updBuilding(S, b, dt);
  for (const m of S.mons) updMon(S, m, dt, m.ctrl === 'ai' ? aiInput(S, m, dt) : readInput(m.slot));
  if (!S.clearT && !S.overT) {
    const act = S.mons.filter(m => ACTIVE[m.st]).length;
    const rate = DIFF[S.diff].rate * (1 + (S.day - 1) * .15) * (S.demo ? .5 : 1) * (.55 + .2 * act);
    S.spawnT -= dt * rate; if (S.spawnT <= 0) { S.spawnT = rnd(2.2, 4); spawnEnemy(S); }
    S.snT -= dt * rate; if (S.snT <= 0) { S.snT = rnd(4, 8); spawnSniper(S); }
  }
  updCivs(S, dt);
  updEnemies(S, dt);
  if (S.banner) { S.banner.t -= dt; if (S.banner.t <= 0) S.banner = null; }
  S.shake = Math.max(0, S.shake - dt);
  if (!S.clearT && S.bs.length && S.bs.every(b => b.dead)) {
    S.clearT = 3.4; S.en.forEach(e => { if (e.k === 'heli') e.fall = true; else if (e.k !== 'taxi') e.dead = true; }); S.pr = [];
    S.banner = { txt: `${S.city} 夷為平地！`, sub: '剩餘血量加分', t: 3 };
    for (const m of S.mons) if (!m.out && ACTIVE[m.st]) { const bon = Math.round(m.hp) * 10; addScore(S, m, bon, m.x, m.y - 90); m.hp = Math.min(100, m.hp + 25); }
    S.ev.push({ k: 'clear' });
  }
  if (S.clearT) { S.clearT -= dt; if (S.clearT <= 0) startDay(S); }
  const humans = S.mons.filter(m => m.ctrl !== 'ai');
  if (!S.demo && !S.overT && humans.length && humans.every(m => m.out)) { S.overT = 2.4; S.ev.push({ k: 'gameover' }); }
  if (S.overT) { S.overT -= dt; if (S.overT <= 0) S.over = true; }
}
