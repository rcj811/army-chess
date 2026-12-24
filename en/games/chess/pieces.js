// 棋子小圖：由立體模型算出來的一張長條圖（KQRBNP 白、黑），平面棋盤、吃子列、升變、首頁都用它
const ORD = 'KQRBNPkqrbnp';
export const piece = (ch, x = '') => `<i class="pc ${ch === ch.toUpperCase() ? 'w' : 'b'} ${x}" style="--n:${ORD.indexOf(ch)}" aria-hidden="true"></i>`;
