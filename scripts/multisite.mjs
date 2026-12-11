// 部署前把 firebase.json 改成兩個網站：陸軍棋（專案預設網站）＋ 桌遊俱樂部
// 用法：node scripts/multisite.mjs <專案ID> <大廳網站ID>
import fs from 'fs';
const [pid, portal] = process.argv.slice(2);
const cfg = JSON.parse(fs.readFileSync('firebase.json', 'utf8'));
const game = Array.isArray(cfg.hosting) ? cfg.hosting[0] : cfg.hosting;
cfg.hosting = [
  { ...game, site: pid },
  {
    site: portal, public: 'dist-portal', ignore: ['**/.*'],
    headers: [
      { source: '**', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
      { source: 'img/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'watermelon/models/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'watermelon/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'watermelon/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'xiangqi/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'xiangqi/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'blocks/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'blocks/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'mahjong/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'mahjong/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'bingo/@(img|fonts)/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=3600' }] },
      { source: 'mahjong/@(tiles|fonts)/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'wild/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'wild/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'wild/@(img|fonts|voice)/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'rampage/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'rampage/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'rampage/models/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'sevens/app-*.js', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'sevens/chunks/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      { source: 'sevens/img/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400' }] },
      { source: 'xiangqi/fonts/**', headers: [{ key: 'Cache-Control', value: 'public, max-age=604800' }] },
    ],
  },
];
fs.writeFileSync('firebase.json', JSON.stringify(cfg, null, 2));
console.log('firebase.json 已設定兩個網站：', pid, portal);
