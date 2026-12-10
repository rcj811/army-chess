// 聽牌光環：報聽的人整排手牌依五行「燒起來」
//   火：烈焰　金：雷電　水：鼠是水浪、豬是冰晶　木：綠色旋風　土：金色光焰
import * as THREE from 'three';
import { EL, Z } from './zodiac.js';
const KIND = { fire: 0, water: 1, wood: 2, earth: 3, metal: 4, ice: 5 };
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FS = `precision highp float; varying vec2 vU; uniform float t, w, k, pw, op, cut; uniform int kind; uniform vec3 c1, c2;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return n(p)*0.55 + n(p*2.1+3.7)*0.28 + n(p*4.3+9.1)*0.17; }
void main(){
  float x = vU.x * w, y = vU.y, a = 0.0; vec3 c = c1; float side = smoothstep(0.0, 1.1, x) * smoothstep(0.0, 1.1, w - x);
  if (kind == 0) { float f = fb(vec2(x*0.95, y*2.4 - t*2.1)) + 0.35*fb(vec2(x*2.3+5.0, y*4.0 - t*3.4)); a = smoothstep(0.05, 0.55, f*1.2 - y*1.0); c = mix(c2, c1, a); c = mix(c, vec3(1.0,0.95,0.6), smoothstep(0.55, 1.0, a - y*0.4)); }
  else if (kind == 1) { // 水浪：深藍水體、白色浪頭、水花
    float l = 0.42 + 0.16*sin(x*1.1 - t*2.6) + 0.10*sin(x*2.3 + t*3.7) + 0.26*(fb(vec2(x*0.8 - t*0.9, t*0.7)) - 0.5); float body = smoothstep(l + 0.03, l - 0.05, y), rip = fb(vec2(x*1.3 + sin(y*9.0 + t*3.0)*0.35, y*5.0 - t*1.8));
    c = mix(vec3(0.02,0.20,0.75), vec3(0.15,0.62,1.0), smoothstep(0.0, l, y)); c = mix(c, vec3(0.75,0.95,1.0), smoothstep(0.52, 0.72, rip)*0.8); float foam = smoothstep(0.10, 0.0, abs(y - l) + 0.05*n(vec2(x*7.0, t*5.0))); c = mix(c, vec3(1.0), foam); a = max(body*0.92, foam);
    vec2 g = vec2(x*2.6, y*6.0 - t*2.8); float dr = step(0.72, h(floor(g))) * smoothstep(0.30, 0.10, length(fract(g) - 0.5)) * smoothstep(0.95, l, y) * step(l, y); c = mix(c, vec3(0.85,0.97,1.0), dr); a = max(a, dr); }
  else if (kind == 2) { // 旋風：像火一樣整片翻騰的綠色風焰
    float f = fb(vec2(x*0.95 + sin(y*5.0 + t*3.2)*0.45 - t*0.9, y*2.4 - t*2.0)) + 0.35*fb(vec2(x*2.1 - t*1.6, y*4.0 - t*3.0)); a = smoothstep(0.05, 0.55, f*1.2 - y*1.0); c = mix(vec3(0.0,0.35,0.10), vec3(0.25,0.95,0.25), a); c = mix(c, vec3(0.95,1.0,0.55), smoothstep(0.6, 1.0, a - y*0.35));
    float sw = 0.0; for (int i = 0; i < 3; i++) { float q = float(i), l = fract(q*0.33 + t*0.4); sw += smoothstep(0.05, 0.0, abs(y - l*0.9 - 0.08*sin(x*1.1 + t*5.0 + q*2.0))) * (1.0 - l); } c = mix(c, vec3(1.0), clamp(sw, 0.0, 1.0)*0.8); a = max(a, sw*0.9); }
  else if (kind == 3) { // 土：金色光焰加光柱、碎石
    float f = fb(vec2(x*1.1, y*1.9 - t*1.6)) + 0.35*fb(vec2(x*2.6+7.0, y*3.2 - t*2.6)); a = smoothstep(0.05, 0.55, f*1.18 - y*1.0); c = mix(vec3(0.55,0.25,0.02), vec3(1.0,0.72,0.12), a); c = mix(c, vec3(1.0,0.98,0.75), smoothstep(0.55, 1.0, a - y*0.3)); float r = pow(n(vec2(x*1.7, t*1.1)), 3.0) * (1.0 - y) * 2.2; c = mix(c, vec3(1.0,0.95,0.6), clamp(r, 0.0, 1.0)); a = max(a, r);
    vec2 g = vec2(x*2.2, y*4.5 - t*1.7); float ro = step(0.82, h(floor(g))) * step(length(fract(g) - 0.5), 0.26) * (1.0 - y); c = mix(c, vec3(0.36,0.20,0.08), ro); a = max(a, ro); }
  else if (kind == 4) { // 雷：紫藍電漿，加上又粗又亮、往上竄的閃電
    float f = fb(vec2(x*1.2, y*2.2 - t*2.6)) + 0.35*fb(vec2(x*2.8+5.0, y*4.2 - t*4.0)); a = smoothstep(0.05, 0.6, f*1.1 - y*0.95) * 0.85; c = mix(vec3(0.10,0.04,0.60), vec3(0.45,0.35,1.0), a); float e = 0.0;
    for (int i = 0; i < 2; i++) { float q = float(i), s = floor(t*9.0 + q*0.5), cw = 2.3 + q*0.9, id = floor(x/cw + q*0.37), px = (fract(x/cw + q*0.37) - 0.5)*cw, on = step(0.28, h(vec2(id + q*31.0, s))), jag = (fb(vec2(y*3.4 + s*7.0, id*5.3 + q*11.0)) - 0.5)*2.1 + (n(vec2(y*15.0, s + id)) - 0.5)*0.34; e += on * 0.085 / (abs(px - jag*(0.3 + y)) + 0.035) * smoothstep(1.0, 0.55, y); }
    for (int i = 0; i < 2; i++) { float q = float(i), s = floor(t*12.0 + q*0.4), l = 0.16 + q*0.24 + (fb(vec2(x*0.95 + q*17.0, s*3.1)) - 0.5)*0.55; e += 0.026 / (abs(y - l) + 0.012); }
    e *= 0.75 + 0.5*step(0.55, h(vec2(floor(t*13.0), 3.0))); c = mix(c, vec3(1.0,0.93,0.35), clamp(e*0.55, 0.0, 1.0)); c = mix(c, vec3(1.0), smoothstep(0.9, 1.9, e)); a = max(a, clamp(e*0.8, 0.0, 1.0)); }
  else { // 冰：一排往上長的冰晶，帶寒氣和閃光
    c = vec3(0.45,0.80,1.0); for (int i = 0; i < 3; i++) { float q = float(i), cw = 1.15 - q*0.22, u = x/cw + q*0.41, id = floor(u), fx = fract(u) - 0.5 + (h(vec2(id, q)) - 0.5)*0.22, hh = (0.42 + 0.5*h(vec2(id + 9.0, q))) * (0.93 + 0.07*sin(t*2.5 + id)), edge = hh*(1.0 - abs(fx)*2.15) - y, m = smoothstep(0.0, 0.015, edge); vec3 k2 = mix(fx > 0.03 ? vec3(0.16,0.50,0.95) : vec3(0.62,0.90,1.0), vec3(1.0), smoothstep(0.05, 0.0, edge) * m); k2 = mix(k2, vec3(1.0), smoothstep(0.035, 0.0, abs(fx - 0.03))*0.7); c = mix(c, k2, m); a = max(a, m*0.94); }
    float gl = smoothstep(0.10, 0.0, abs(fract(x*0.09 - t*0.28 + y*0.12) - 0.5)*1.0); c += gl*0.45*a; float mist = smoothstep(0.25, 0.8, fb(vec2(x*0.8 - t*0.7, y*2.6 - t*0.6))*1.35 - y*0.75); c = mix(c, vec3(0.80,0.95,1.0), mist*0.45*(1.0 - a*0.6)); a = max(a, mist*0.6); vec2 g = vec2(x*3.0, y*7.0 - t*1.1); a = max(a, step(0.86, h(floor(g)))*smoothstep(0.28, 0.05, length(fract(g) - 0.5))); }
  a = clamp(a, 0.0, 1.0) * side * smoothstep(1.0, 0.8, y) * (kind == 0 ? 0.5 + 0.5*smoothstep(0.0, 0.25, y) : 1.0) * min(1.0, k * (1.0 + pw)) * op;
  a *= mix(1.0, 0.2, smoothstep(cut - 0.04, cut + 0.04, vU.x)); // 自己吃碰的牌那一段調淡，才看得清楚
  // 火用加亮；其他要有實體感，才不會被桌布的顏色吃掉
  gl_FragColor = vec4(c * a * (1.0 + pw * 0.5), kind == 0 ? a * 0.25 : a * 0.92);
}`;
const PL = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
export class Aura {
  constructor(scene, height = 4.4) {
    this.h = height; this.k = 0; this.to = 0; this.u = { t: { value: 0 }, w: { value: 10 }, k: { value: 0 }, pw: { value: 0 }, op: { value: 1 }, cut: { value: 2 }, kind: { value: 0 }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, side: THREE.DoubleSide, toneMapped: false });
    this.o = new THREE.Group(); this.a = new THREE.Mesh(PL, m); const m2 = m.clone(); m2.uniforms = { ...this.u, op: { value: 0.5 } }; this.b = new THREE.Mesh(PL, m2); this.b.position.z = 0.75; this.o.add(this.a, this.b); this.o.visible = false; scene.add(this.o);
  }
  /** on：強度 0～1；z：生肖；w：這排牌的寬度 */
  set(on, z, w) { if (on && !this.to) { this.u.pw.value = 1.6; this.u.t.value = Math.random() * 50; } this.to = on; if (on) { const e = Z[z].el; this.u.kind.value = z === 'pig' ? KIND.ice : KIND[e]; this.u.c1.value.set(EL[e].c); this.u.c2.value.set(EL[e].c2); this.u.w.value = w; this.a.scale.set(w, this.h, 1); this.b.scale.set(w, this.h * 0.62, 1); } }
  update(dt) { this.k += (this.to - this.k) * Math.min(1, dt * 5); this.o.visible = this.k > 0.02; if (!this.o.visible) return; this.u.t.value += dt; this.u.pw.value *= Math.exp(-dt * 1.8); this.u.k.value = this.k; }
}
