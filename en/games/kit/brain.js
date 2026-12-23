// 比較花時間的電腦思考放到背景執行緒，畫面才不會卡；測試時（沒有 Worker）直接算
let w = null, got = null, busy = '';
export function ask(key, payload, run) {
  if (typeof Worker === 'undefined' || typeof __WORKER__ === 'undefined' || !__WORKER__) return run(payload);
  if (got && got.key === key) { const r = got.r; got = null; busy = ''; return r; } if (busy === key) return null;
  if (!w) { w = new Worker(__WORKER__); w.onmessage = e => { if (e.data.key === busy) got = e.data; }; w.onerror = () => { w = null; busy = ''; }; }
  busy = key; w.postMessage({ key, payload }); return null;
}
export const serve = run => { self.onmessage = e => self.postMessage({ key: e.data.key, r: run(e.data.payload) }); };
