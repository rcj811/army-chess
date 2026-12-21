// 英文版建置用：打包時把程式裡的中文換成英文（原始碼不動，中文版完全不受影響）。
// 作法：找出每個含中文的字串／樣板字串，依 < > " 換行 切成一小段一小段，到 en/dict.json 查英文。
//   樣板裡的 ${...} 會變成 {0} {1}…，英文可以調換順序；{0|card|cards} 會依數字自動選單複數。
//   查不到就算「漏翻」，建置直接失敗並列出來 ── 中文版以後加了新字，這裡一定會提醒。
//   只想改某個檔案的翻法：鍵寫成 "檔名::中文"，例如 "bingo/src/main.js::第 {0} 顆"。
import { parse } from 'acorn';
import { readFileSync } from 'fs';

export const CJK = /[\u2e80-\u9fff\uf900-\ufaff\u3000-\u303f\uff01-\uff60]/;
const SPLIT = /(\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->|[<>"\n]|\\n)/;

export function loadDict(file = 'en/dict.json') { return JSON.parse(readFileSync(file, 'utf8')); }

// text 裡的運算式已經換成 \u0001編號\u0002；回傳翻好的文字，漏翻的丟進 miss
function runs(text, file, dict, miss, exprs) {
  return text.split(SPLIT).map(seg => {
    if (/^(\/\*|<!--)/.test(seg)) return '';
    if (!CJK.test(seg)) return seg;
    const [, a, mid, z] = seg.match(/^(\s*)([\s\S]*?)(\s*)$/);
    const ids = []; const key = mid.replace(/\u0001(\d+)\u0002/g, (_, i) => { ids.push(+i); return `{${ids.length - 1}}`; });
    const en = dict[`${file}::${key}`] ?? dict[key];
    if (en === undefined) { miss.push({ file, key, ex: ids.map(i => exprs[i].src) }); return seg; }
    dict.__used?.add(dict[`${file}::${key}`] !== undefined ? `${file}::${key}` : key);
    const out = en.replace(/\{(\d+)\|([^|}]*)\|([^}]*)\}/g, (_, i, one, many) => `\u0001p${ids[i]}|${one}|${many}\u0002`).replace(/\{(\d+)\}/g, (_, i) => `\u0001${ids[i]}\u0002`);
    return a + out + z;
  }).join('');
}

export function translateJS(src, file, dict, miss) {
  const ast = parse(src, { ecmaVersion: 'latest', sourceType: 'module' });
  // 由外往內走，回傳某一段原始碼翻好的結果
  const render = (from, to, nodes) => {
    let out = '', p = from;
    for (const n of nodes) { out += src.slice(p, n.start) + node(n); p = n.end; }
    return out + src.slice(p, to);
  };
  const collect = (n, acc = []) => {
    if (!n || typeof n !== 'object') return acc;
    if (Array.isArray(n)) { n.forEach(x => collect(x, acc)); return acc; }
    if (typeof n.type !== 'string') return acc;
    if (n.type === 'TemplateLiteral' || (n.type === 'Literal' && typeof n.value === 'string')) { acc.push(n); return acc; }
    for (const k of Object.keys(n)) if (k !== 'type') collect(n[k], acc);
    return acc;
  };
  const inner = e => render(e.start, e.end, collect(e).sort((a, b) => a.start - b.start));
  function node(n) {
    if (n.type === 'Literal') {
      if (!CJK.test(n.value)) return src.slice(n.start, n.end);
      return JSON.stringify(runs(n.value, file, dict, miss, []));
    }
    const exprs = n.expressions.map(e => ({ src: src.slice(e.start, e.end), code: inner(e) }));
    let t = ''; n.quasis.forEach((q, i) => { t += q.value.raw; if (i < exprs.length) t += `\u0001${i}\u0002`; });
    if (CJK.test(t)) t = runs(t, file, dict, miss, exprs);
    return '`' + t.replace(/\u0001p(\d+)\|([^|]*)\|([^\u0002]*)\u0002/g, (_, i, a, b) => '${(' + exprs[i].code + ')==1?' + JSON.stringify(a) + ':' + JSON.stringify(b) + '}').replace(/\u0001(\d+)\u0002/g, (_, i) => '${' + exprs[i].code + '}') + '`';
  }
  // 物件鍵是中文字串時也會一起換（collect 會收到 Literal）
  return render(0, src.length, collect(ast.body).sort((a, b) => a.start - b.start));
}
export const translateText = (src, file, dict, miss) => runs(src, file, dict, miss, []);

// esbuild 外掛：先套 patches.mjs，再翻譯
export function i18nPlugin(dict, miss, patches, used, site) {
  return {
    name: 'en',
    setup(b) {
      b.onLoad({ filter: /\.js$/ }, args => {
        const file = args.path.replace(process.cwd() + '/', '').replace(/\\/g, '/');
        if (file.includes('node_modules')) return null;
        let src = readFileSync(args.path, 'utf8');
        patches.forEach((p, i) => {
          if (p[0] !== file) return;
          if (!(p[1] instanceof RegExp ? p[1].test(src) : src.includes(p[1]))) throw new Error(`英文版修改點找不到了：${file} → ${String(p[1]).slice(0, 80)}（中文版改過這段，請更新 en/patches.mjs）`);
          src = src.replace(p[1], () => p[2]); used.add(i);
        });
        src = src.replaceAll('https://rcj-boardgame-club.web.app/', site);
        if (CJK.test(src)) src = translateJS(src, file, dict, miss);
        return { contents: src.replaceAll('Noto Sans TC', 'Figtree'), loader: 'js' };
      });
    },
  };
}
