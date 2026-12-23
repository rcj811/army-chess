// 英文站的訪客暱稱：給一個預設名字、過濾不雅字（英文為主）
const BAD = ['fuck', 'shit', 'cunt', 'bitch', 'nigg', 'fagg', 'rape', 'rapist', 'porn', 'dick', 'cock', 'pussy', 'whore', 'slut', 'hitler', 'nazi', 'penis', 'vagina', 'retard', 'kike', 'spic', 'chink', 'asshole', 'wank', 'jizz', 'cumsh', 'pedo', 'molest', 'incest', 'kkk'];
const OKAY = /(grape|drape|scrape|dickens|cocktail|peacock|hancock|cockatoo|cockpit|torpedo|spice|spicy|despic|suspic|conspic|auspic|therapist|swank)/;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 8: 'b', '@': 'a', $: 's', '!': 'i' };
export function isRude(s) {
  const t = String(s || '').toLowerCase().normalize('NFKD').replace(/[0134578@$!]/g, c => LEET[c]).replace(/[^a-z]/g, '');
  const one = t.replace(/(.)\1+/g, '$1');
  const hit = x => BAD.some(b => x.includes(b));
  return (hit(t) || hit(one)) && !OKAY.test(t);
}
const A = ['Sunny', 'Lucky', 'Swift', 'Comet', 'Jolly', 'Minty', 'Brave', 'Fuzzy', 'Witty', 'Zippy'], B = ['Fox', 'Owl', 'Koala', 'Otter', 'Panda', 'Moose', 'Gecko', 'Crab', 'Bee', 'Yak'];
export const randomName = () => A[Math.floor(Math.random() * A.length)] + B[Math.floor(Math.random() * B.length)] + Math.floor(10 + Math.random() * 90);
export function cleanName(s) { const n = String(s || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 12); return n && !isRude(n) ? n : 'Player' + Math.floor(100 + Math.random() * 900); }
export function guestName() { try { return cleanName(JSON.parse(localStorage.getItem('club_nick') || 'null')); } catch { return 'Player'; } }

// 記住「正在哪一款、哪一房」，大廳才能顯示回到遊戲。離開房間就清掉
export function trackLive(id, code) {
  const f = () => { try { const c = code(); if (c) localStorage.setItem('pk_live', JSON.stringify({ g: id, c, t: Date.now() })); else if ((JSON.parse(localStorage.getItem('pk_live') || 'null') || {}).g === id) localStorage.removeItem('pk_live'); } catch { /* 無痕 */ } };
  setInterval(f, 10000); addEventListener('pagehide', f); document.addEventListener('visibilitychange', f);
}
