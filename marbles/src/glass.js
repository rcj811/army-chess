// 六款珠子：貼圖全部用程式畫。每款一顆實心球，用 InstancedMesh 一次畫完，手機也順
import { THREE, canvas, tex } from '../../shared/parlor/stage.js';
export const COLOR = ['#e02f2a', '#f2b705', '#7a3cc9', '#1f6fe0', '#f4f1ea', '#12a05a'], CN = ['紅', '黃', '紫', '藍', '白', '綠'];
export const STYLES = [['cat', '貓眼珠', '透明玻璃裡扭轉的彩色花瓣'], ['fizz', '汽水珠', '彈珠汽水的透亮玻璃和氣泡'], ['nova', '星雲珠', '裡面有旋轉的銀河與星星'], ['jade', '玉石珠', '溫潤的玉石雲紋'], ['steel', '金屬珠', '拋光烤漆的鋼珠'], ['candy', '糖果珠', '白色螺旋的水果糖']];
export const R = 0.45, SUN = [-9, 14, -5];   // 珠子半徑、陽光方向（影子落在珠子右前方，看得到）
const mix = (h, t, k) => '#' + new THREE.Color(h).lerp(new THREE.Color(t), k).getHexString();
function rnd(seed) { let s = seed * 9301 + 49297; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }
function nova(c, seed) {
  const cv = canvas(512, 256), g = cv.getContext('2d'), r = rnd(seed + 3); g.fillStyle = mix(c, '#05040f', 0.72); g.fillRect(0, 0, 512, 256); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 150; i++) { const t = i / 150, x = t * 1024 % 512, y = 128 + Math.sin(t * 12.566) * 62 + (r() - 0.5) * 60, R1 = 16 + r() * 40; for (const o of [-512, 0, 512]) { const q = g.createRadialGradient(x + o, y, 0, x + o, y, R1); q.addColorStop(0, mix(c, i % 4 ? c : '#ffffff', 0.45) + '55'); q.addColorStop(1, '#00000000'); g.fillStyle = q; g.fillRect(x + o - R1, y - R1, R1 * 2, R1 * 2); } }
  for (let i = 0; i < 170; i++) { g.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; const d = r() < 0.12 ? 2 : 1; g.beginPath(); g.arc(r() * 512, 20 + r() * 216, d, 0, 7); g.fill(); } return cv;
}
function jade(c, seed) {
  const cv = canvas(512, 256), g = cv.getContext('2d'), r = rnd(seed + 11); g.fillStyle = mix(c, '#ffffff', 0.04); g.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 120; i++) { const x = r() * 512, y = r() * 256, a = 14 + r() * 52, w = r() < 0.55; for (const o of [-512, 0, 512]) { const q = g.createRadialGradient(x + o, y, 0, x + o, y, a); q.addColorStop(0, mix(c, w ? '#ffffff' : '#0a1a14', w ? 0.42 : 0.45) + '4d'); q.addColorStop(1, mix(c, w ? '#ffffff' : '#0a1a14', 0.4) + '00'); g.fillStyle = q; g.fillRect(x + o - a, y - a, a * 2, a * 2); } }
  g.strokeStyle = mix(c, '#ffffff', 0.75) + '88'; g.lineWidth = 1.6; for (let i = 0; i < 7; i++) { let x = r() * 512, y = r() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (r() - 0.3) * 40; y += (r() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); } return cv;
}
function candy(c) { const cv = canvas(512, 256), g = cv.getContext('2d'), w = c === COLOR[4]; g.fillStyle = w ? '#fffdf6' : c; g.fillRect(0, 0, 512, 256); g.fillStyle = w ? '#c9c2b2' : '#fffaf0'; for (let i = -6; i < 7; i++) for (const [o, d] of [[0, 34], [46, 8]]) { g.beginPath(); const x = i * 128 + o; g.moveTo(x, 0); g.lineTo(x + d, 0); g.bezierCurveTo(x + d + 90, 90, x + d + 100, 166, x + d + 256, 256); g.lineTo(x + 256, 256); g.bezierCurveTo(x + 100, 166, x + 90, 90, x, 0); g.fill(); } return cv; }
/** 每顆珠子共用的光：左上方窗戶的反光、邊緣的亮圈、靠近棋盤的地方變暗。
 *  glass 有給就是玻璃珠：在著色器裡讓視線折射進球裡，一路看過花瓣或氣泡，最後算出背光處聚起來的光斑。
 *  珠子是實心畫的，不會透出底下的洞 */
function lit(mat, glass, steps = 0) {
  const G = glass ? glass.mode : 'none', u = { uSun: { value: new THREE.Vector3(...SUN).normalize() } };
  if (glass) for (const k of ['deep', 'tint', 'pa', 'pb']) u['c_' + k] = { value: new THREE.Color(glass[k]) };
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO, vD, vS, vNw, vDw; uniform vec3 uSun;').replace('#include <begin_vertex>', `#include <begin_vertex>
      mat3 mR = mat3(modelMatrix); vec4 wP = vec4(position, 1.);
      #ifdef USE_INSTANCING
        mR = mR * mat3(instanceMatrix); wP = instanceMatrix * wP;
      #endif
      wP = modelMatrix * wP; vDw = wP.xyz - cameraPosition; vO = position; vD = transpose(mR) * vDw; vS = transpose(mR) * uSun; vNw = mR * normalize(position);`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vO, vD, vS, vNw, vDw;
      ${glass ? `uniform vec3 c_deep, c_tint, c_pa, c_pb;
      vec3 inside() {
        vec3 n = normalize(vO), sun = normalize(vS), d = refract(normalize(vD), n, 1. / 1.42); float len = max(0., -2. * dot(n, d)); vec3 e = n + d * len;
        float back = max(0., dot(normalize(e), -sun));                                  // 光從左上進來，在另一側聚成亮斑
        vec3 bg = mix(c_tint, c_deep, smoothstep(.2, 1.9, len) * .75) * (.55 + .5 * smoothstep(-.6, .9, dot(e, -sun))) + c_tint * (pow(back, 3.) * 1.1 + pow(back, 22.) * 1.1);
        vec3 col = vec3(0.); float a = 1.;
        ${G === 'cat' ? `float st = len / float(${steps}), jit = fract(52.98 * fract(dot(gl_FragCoord.xy, vec2(.0671, .00584))));
        for (int i = 0; i < ${steps}; i++) {
          vec3 q = n + d * st * (float(i) + jit); float r = length(q.xz), w = atan(q.z, q.x) - q.y * 1.5;
          float k = smoothstep(.15, .05, abs(sin(w * 1.5)) * r) * smoothstep(1., .82, length(vec2(r / .6, q.y / .74)));
          float wh = step(mod(floor(w / 2.0944 + .5), 3.), .5); vec3 c = mix(c_pa, c_pb, wh) * (.62 + .55 * smoothstep(-.7, .8, dot(q, sun)));
          k = 1. - pow(1. - k * .8, ${(22 / steps).toFixed(2)}); col += a * k * c; a *= 1. - k;
        }` : `for (int i = 0; i < 10; i++) {
          float f = float(i); vec3 b = vec3(sin(f * 2.4) * .6, fract(f * .618) * 1.3 - .65, cos(f * 3.7) * .55); float R = .035 + .06 * fract(f * .37 + .2), t = dot(b - n, d), m = length(n + d * t - b) / R;
          if (m < 1. && t > 0.) { float g = smoothstep(.4, 1., m) * .5 + smoothstep(.4, 0., length(normalize(n + d * t - b + .001) - sun) * .5 + m * .3) * .9 + .16; col += a * g * c_pb; a *= 1. - g * .8; }
        }`}
        return col + a * bg;
      }` : ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${glass ? 'vec3 inn = inside(); diffuseColor.rgb = inn * .55;' : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${glass ? 'totalEmissiveRadiance += inn * .62;' : ''}`)
      .replace('#include <opaque_fragment>', `{
        vec3 N = normalize(vNw), V = normalize(vDw), Rf = reflect(V, N); float rim = pow(1. - max(0., dot(N, -V)), 3.);
        outgoingLight *= mix(.42, 1., smoothstep(-.35, .75, N.y)) * (1. - rim * .45);
        vec3 W = normalize(vec3(-.5, .8, -.12)), U = normalize(cross(vec3(0., 0., 1.), W)), T = cross(W, U); float z = dot(Rf, W); vec2 q = vec2(dot(Rf, U), dot(Rf, T)) / max(z, .01);
        float win = step(0., z) * smoothstep(.36, .27, abs(q.x)) * smoothstep(.36, .27, abs(q.y)) * (1. - .55 * smoothstep(.045, .02, min(abs(q.x), abs(q.y))));
        outgoingLight += vec3(1., .98, .94) * (win * ${glass ? '.95' : '.7'} + rim * .16);
      }\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `marble-${G}-${steps}`; return mat;
}
/** 回傳這款、這個顏色的圖層：[{ geo, mat, shadow }] */
export function layers(style, ci, lite) {
  const c = COLOR[ci], w = ci === 4, ball = new THREE.SphereGeometry(R, lite ? 36 : 52, lite ? 24 : 34), phys = o => new THREE.MeshPhysicalMaterial({ clearcoat: 1, clearcoatRoughness: 0.03, ...o });
  if (style === 'cat' || style === 'fizz') {
    const cat = style === 'cat', g = { mode: style, deep: w ? '#b4bab9' : mix(c, '#000000', 0.42), tint: w ? '#fffdf6' : mix(c, '#ffffff', 0.03), pa: w ? '#a9a294' : mix(c, '#ffffff', 0.12), pb: '#ffffff' };
    return [{ geo: ball, mat: lit(phys({ color: '#ffffff', roughness: 0.25, envMapIntensity: 1.6 }), g, cat ? (lite ? 14 : 22) : 0), shadow: true }];
  }
  const map = style === 'nova' ? nova(c, ci) : style === 'jade' ? jade(c, ci) : style === 'candy' ? candy(c) : null, t = map && tex(map); if (t) t.wrapS = THREE.RepeatWrapping;
  const mat = style === 'steel' ? phys({ color: w ? '#e9edf2' : c, metalness: 1, roughness: 0.16, envMapIntensity: 3.2 }) : phys({ map: t, roughness: style === 'jade' ? 0.24 : 0.12, clearcoatRoughness: style === 'jade' ? 0.2 : 0.03, envMapIntensity: 1.5, ...(style === 'nova' ? { emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.45 } : {}) });
  return [{ geo: ball, mat: lit(mat), shadow: true }];
}
