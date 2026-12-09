// 部署時：把桌遊俱樂部的網址加進 Firebase 登入的「授權網域」，並印出 Google 登入用的用戶端 ID
// （大富翁是另一個 Firebase 專案，要把這個 ID 加進它的 Google 登入「外部專案用戶端 ID 安全清單」）
// 用法：node scripts/auth-setup.mjs <專案ID> <網域>
import { GoogleAuth } from 'google-auth-library';
const [pid, domain] = process.argv.slice(2);
const client = await new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] }).getClient();
const base = `https://identitytoolkit.googleapis.com/admin/v2/projects/${pid}`;
try {
  const cfg = (await client.request({ url: base + '/config' })).data;
  const doms = cfg.authorizedDomains || [];
  if (doms.includes(domain)) console.log('授權網域已經有', domain);
  else { await client.request({ url: base + '/config?updateMask=authorizedDomains', method: 'PATCH', data: { authorizedDomains: [...doms, domain] } }); console.log('已加入授權網域', domain); }
} catch (e) { console.log(`::warning::無法自動加入授權網域 ${domain}（${e.message}），請到 Firebase 主控台 → Authentication → 設定 → 授權網域 手動加入`); }
try {
  const g = (await client.request({ url: base + '/defaultSupportedIdpConfigs/google.com' })).data;
  console.log('Google 網頁用戶端 ID：' + g.clientId);
} catch (e) { console.log('::warning::讀不到 Google 用戶端 ID：' + e.message); }
