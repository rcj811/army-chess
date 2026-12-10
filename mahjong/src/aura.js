// 聽牌光環：報聽的人整排手牌依五行「燒起來」
//   火：烈焰　金：閃電　水：水浪　木：綠色旋風　土：金色光柱
import * as THREE from 'three';
import { EL, Z } from './zodiac.js';
const KIND = { fire: 0, water: 1, wood: 2, earth: 3, metal: 4 };
const VS = 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FS = `precision highp float; varying vec2 vU; uniform float t, w, k, pw; uniform int kind; uniform vec3 c1, c2;
float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
float fb(vec2 p){ return n(p)*0.55 + n(p*2.1+3.7)*0.28 + n(p*4.3+9.1)*0.17; }
void main(){
  float x = vU.x * w, y = vU.y, a = 0.0; vec3 c = c1; float side = smoothstep(0.0, 1.1, x) * smoothstep(0.0, 1.1, w - x);
  if (kind == 0) { float f = fb(vec2(x*0.95, y*2.4 - t*2.1)) + 0.35*fb(vec2(x*2.3+5.0, y*4.0 - t*3.4)); a = smoothstep(0.05, 0.55, f*1.2 - y*1.0); c = mix(c2, c1, a); c = mix(c, vec3(1.0,0.95,0.6), smoothstep(0.55, 1.0, a - y*0.4)); }
  else if (kind == 1) { for (int i = 0; i < 3; i++) { float q = float(i), l = 0.30 + q*0.15 + 0.11*sin(x*1.5 - t*(3.0+q) + q*2.0) + 0.16*(n(vec2(x*1.4 + q*9.0, t*1.7))-0.5); a += smoothstep(0.05, 0.0, abs(y-l))*0.75 + smoothstep(l, 0.0, y)*0.34; } vec2 g = vec2(x*2.2, y*5.0 + t*0.0 - t*2.2); float d = length(fract(g)-0.5); a += step(0.86, h(floor(g))) * smoothstep(0.22, 0.05, d) * (1.0-y); c = mix(c2, vec3(0.8,0.96,1.0), clamp(a, 0.0, 1.0)); }
  else if (kind == 2) { float f = fb(vec2(x*0.7 + sin(y*6.0 + t*3.0)*0.5 - t*1.3, y*3.0 - t*1.6)); a = smoothstep(0.2, 0.75, f*1.2 - y*0.85)*0.85; for (int i = 0; i < 3; i++) { float q = float(i), l = fract(q*0.33 + t*0.45); a += smoothstep(0.035, 0.0, abs(y - l - 0.07*sin(x*1.2 + t*5.0 + q*2.0))) * (1.0-l)*0.8; } c = mix(c2, vec3(0.85,1.0,0.6), clamp(a, 0.0, 1.0)); }
  else if (kind == 3) { float r = n(vec2(x*1.9, t*0.9))*0.6 + n(vec2(x*5.2, t*1.7+4.0))*0.5; a = pow(r, 2.2) * (1.0-y) * 1.9 + 0.35*(1.0-smoothstep(0.0, 0.4, y)); vec2 g = vec2(x*2.6, y*6.0 - t*1.5); a += step(0.84, h(floor(g))) * smoothstep(0.3, 0.05, length(fract(g)-0.5)) * (1.0-y)*1.2; c = mix(c2*1.3, vec3(1.0,0.93,0.6), clamp(a, 0.0, 1.0)); }
  else { float fl = 0.65 + 0.35*step(0.3, h(vec2(floor(t*14.0), 3.0))); for (int i = 0; i < 4; i++) { float q = float(i), s = floor(t*11.0 + q*0.4), l = 0.13 + q*0.17 + (fb(vec2(x*0.95 + q*17.0, s*3.1))-0.5)*0.62; a += 0.016/(abs(y-l)+0.011) * (0.55 + 0.45*h(vec2(s, q))); } a = a*0.6*fl*(1.0-y*0.7) + 0.16*(1.0-y); c = mix(vec3(0.35,0.55,1.0), vec3(1.0,0.97,0.75), clamp(a*0.75, 0.0, 1.0)); }
  a = clamp(a, 0.0, 1.3) * side * smoothstep(1.0, 0.72, y) * (0.5 + 0.5*smoothstep(0.0, 0.25, y)) * k * (1.0 + pw);
  gl_FragColor = vec4(c * a, a);
}`;
const PL = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
export class Aura {
  constructor(scene, height = 4.4) {
    this.h = height; this.k = 0; this.to = 0; this.u = { t: { value: 0 }, w: { value: 10 }, k: { value: 0 }, pw: { value: 0 }, kind: { value: 0 }, c1: { value: new THREE.Color() }, c2: { value: new THREE.Color() } };
    const m = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
    this.o = new THREE.Group(); this.a = new THREE.Mesh(PL, m); this.b = new THREE.Mesh(PL, m); this.b.position.z = 0.75; this.o.add(this.a, this.b); this.o.visible = false; scene.add(this.o);
  }
  /** on：強度 0～1；z：生肖；w：這排牌的寬度 */
  set(on, z, w) { if (on && !this.to) { this.u.pw.value = 1.6; this.u.t.value = Math.random() * 50; } this.to = on; if (on) { const e = Z[z].el; this.u.kind.value = KIND[e]; this.u.c1.value.set(EL[e].c); this.u.c2.value.set(EL[e].c2); this.u.w.value = w; this.a.scale.set(w, this.h, 1); this.b.scale.set(w, this.h * 0.62, 1); } }
  update(dt) { this.k += (this.to - this.k) * Math.min(1, dt * 5); this.o.visible = this.k > 0.02; if (!this.o.visible) return; this.u.t.value += dt; this.u.pw.value *= Math.exp(-dt * 1.8); this.u.k.value = this.k; }
}
