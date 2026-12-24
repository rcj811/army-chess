// 俯視的海面：WebGL 即時算水波、反光和浪花。沒有顯示晶片就用預先算好的 water.webp
const FS = `precision highp float;uniform vec2 r;uniform float t;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float sea(vec2 p){float v=0.,a=.5;mat2 m=mat2(1.62,1.18,-1.18,1.62);vec2 d=vec2(t*.32,t*.21);for(int i=0;i<6;i++){float q=1.-abs(2.*n(p+d)-1.);v+=a*q*q;p=m*p+vec2(3.1,1.7);d=vec2(-d.y,d.x)*1.22;a*=.5;}return v;}
void main(){vec2 u=gl_FragCoord.xy/r.y*5.2;u+=.35*vec2(n(u*.6+t*.1),n(u*.6+7.-t*.08));float e=.035,c=sea(u),x=sea(u+vec2(e,0)),y=sea(u+vec2(0,e));vec3 N=normalize(vec3((c-x)*.55,(c-y)*.55,e*1.5));
float big=n(u*.34+t*.05);vec3 deep=vec3(.012,.115,.2),mid=vec3(.03,.29,.4),lit=vec3(.13,.5,.57);vec3 col=mix(deep,mid,smoothstep(.12,.8,c*.75+big*.35));col=mix(col,lit,smoothstep(.62,1.05,c)*.6);
vec3 L=normalize(vec3(-.55,.6,.62));float d=max(dot(N,L),0.);col*=.62+.62*d;float s=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),42.);col+=vec3(1.,.95,.84)*s*.5;
float f=smoothstep(.86,1.02,c)*smoothstep(.45,.8,n(u*1.3-t*.12));col=mix(col,vec3(.86,.95,.96),f*.5);gl_FragColor=vec4(col,1.);}`;
export function water({ force } = {}) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 420; const gl = cv.getContext('webgl', { failIfMajorPerformanceCaveat: !force, antialias: false, preserveDrawingBuffer: true, powerPreference: 'low-power' }); if (!gl) return null;
  const sh = (k, s) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}')); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
  gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.bindAttribLocation(p, 0, 'a'); gl.vertexAttribPointer(gl.getAttribLocation(p, 'a'), 2, gl.FLOAT, false, 0, 0); const R = gl.getUniformLocation(p, 'r'), T = gl.getUniformLocation(p, 't');
  return { cv, draw(t, w = 420, h = 420) { if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } gl.viewport(0, 0, w, h); gl.uniform2f(R, w, h); gl.uniform1f(T, t); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv; }, free() { const x = gl.getExtension('WEBGL_lose_context'); if (x) x.loseContext(); } };
}
