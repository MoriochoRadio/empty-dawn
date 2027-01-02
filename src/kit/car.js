import * as THREE from "three";
import { kitMaterial, K } from "./core.js";
import { smooth } from "../util.js";

const curve = pts => x => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 0; i < pts.length - 1; i++) if (x <= pts[i + 1][0]) return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * smooth(pts[i][0], pts[i + 1][0], x) * 0.6 + (pts[i + 1][1] - pts[i][1]) * ((x - pts[i][0]) / (pts[i + 1][0] - pts[i][0])) * 0.4; return pts[pts.length - 1][1]; };
class Shell {
  constructor(k = 1) { this.p = []; this.l = []; this.i = []; this.a = []; this.k = k; }
  /** 앞뒤로 잘라 이은 껍데기. f(x) → [아래, 위, 반폭, 각짐] */
  loft(x0, x1, nx, f, part, taper = 0, ny = 30) {
    if (this.k < 1) { nx = Math.max(6, Math.round(nx * this.k)); ny = Math.max(8, Math.round((ny * this.k) / 4) * 4); }
    const b = this.p.length / 3;
    for (let i = 0; i <= nx; i++) { const u = i / nx, x = x0 + (x1 - x0) * (0.5 - 0.5 * Math.cos(Math.PI * u) * (1 - 0.25 * Math.sin(Math.PI * u) ** 2)); const [y0, y1, hw, n] = f(x, u);
      for (let j = 0; j <= ny; j++) { const t = (j / ny) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), z = Math.sign(c) * Math.abs(c) ** (2 / n), y = Math.sign(s) * Math.abs(s) ** (2 / n), h = (y + 1) / 2; this.p.push(x, y0 + (y1 - y0) * h, z * hw * (1 - taper * h)); this.l.push(x, y0 + (y1 - y0) * h, z * hw); this.a.push(part, h); } }
    const w = ny + 1; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = b + i * w + j, c = a + w; this.i.push(a, c, a + 1, a + 1, c, c + 1); }
    // 앞뒤 끝을 막는다.
    for (const [i, s] of [[0, 1], [nx, -1]]) { const a = b + i * w, m = [0, 0, 0], l = [0, 0, 0]; for (let j = 0; j < ny; j++) for (let k = 0; k < 3; k++) { m[k] += this.p[(a + j) * 3 + k] / ny; l[k] += this.l[(a + j) * 3 + k] / ny; } let q = a; for (const f of [0.66, 0.33]) { const o = this.p.length / 3; for (let j = 0; j <= ny; j++) { const g = (A, c, k) => c[k] + (A[(a + j) * 3 + k] - c[k]) * f; this.p.push(g(this.p, m, 0), g(this.p, m, 1), g(this.p, m, 2)); this.l.push(g(this.l, l, 0), g(this.l, l, 1), g(this.l, l, 2)); this.a.push(part, 0.5); } for (let j = 0; j < ny; j++) { const [e, h, x, y] = [q + j, q + j + 1, o + j, o + j + 1]; s > 0 ? this.i.push(e, h, x, h, y, x) : this.i.push(e, x, h, h, x, y); } q = o; } const o = this.p.length / 3; this.p.push(...m); this.l.push(...l); this.a.push(part, 0.5); for (let j = 0; j < ny; j++) s > 0 ? this.i.push(q + j, q + j + 1, o) : this.i.push(q + j, o, q + j + 1); }
  }
  geo() {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("aL", new THREE.Float32BufferAttribute(this.l, 3)); g.setAttribute("aP", new THREE.Float32BufferAttribute(this.a, 2)); g.setIndex(this.i); g.computeVertexNormals();
    // 둥글게 이어지는 솔기의 법선을 맞춘다.
    const p = g.attributes.position, n = g.attributes.normal, m = new Map(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`, v = m.get(k) || [0, 0, 0, []]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); v[3].push(i); m.set(k, v); } for (const [x, y, z, l] of m.values()) { const q = Math.hypot(x, y, z) || 1; for (const i of l) n.setXYZ(i, x / q, y / q, z / q); } return g;
  }
}
const end = (x, a, b, r, m = 2.6) => { const e = Math.min(x - a, b - x); return e >= r ? 1 : e <= 0 ? 0.02 : Math.max(0.02, (1 - (1 - e / r) ** m) ** (1 / m)); };
function wheel(S, x, r = 0.325, w = 0.8) { for (const s of [-1, 1]) { const b = S.p.length / 3, n = S.k < 1 ? 12 : 24, z0 = s * (w - 0.2), z1 = s * w; for (const [z, rr, h] of [[z0, r, 0], [z1 - s * 0.03, r, 0], [z1, r - 0.03, 1], [z1, 0.001, 1]]) for (let i = 0; i <= n; i++) { const t = (i / n) * 6.2832; S.p.push(x + Math.cos(t) * rr, r + Math.sin(t) * rr, z); S.l.push(Math.cos(t) * rr / r, Math.sin(t) * rr / r, z); S.a.push(2, h); } for (let k = 0; k < 3; k++) for (let i = 0; i < n; i++) { const a = b + k * (n + 1) + i, c = a + n + 1; s > 0 ? S.i.push(a, a + 1, c, a + 1, c + 1, c) : S.i.push(a, c, a + 1, a + 1, c, c + 1); } } }
const rbox = (S, x, y, z, w, h, d, part, n = 7) => { const b = S.p.length / 3; S.loft(x - w / 2, x + w / 2, 12, q => { const e = end(q, x - w / 2, x + w / 2, Math.min(w, h, d) * 0.3); return [y + h / 2 - (h / 2) * e, y + h / 2 + (h / 2) * e, (d / 2) * e, n]; }, part, 0, 20); for (let i = b; i < S.p.length / 3; i++) { S.p[i * 3 + 2] += z; S.l[i * 3 + 2] += z; } };

const SPEC = {
  sedan: { len: [-2.3, 2.35], hw: 0.9, low: 0.2, top: [[-2.3, 0.6], [-2.12, 0.74], [-1.2, 0.93], [-0.8, 0.95], [1.4, 0.98], [2.2, 1.0], [2.35, 0.86]], cab: [-1.22, 2.02], cb: 0.86, roof: [[-1.22, 0.88], [-0.36, 1.36], [0.1, 1.44], [0.75, 1.42], [1.4, 1.22], [2.02, 0.94]], w: [-1.38, 1.42] },
  suv: { len: [-2.25, 2.3], hw: 0.93, low: 0.26, top: [[-2.25, 0.78], [-2.1, 0.96], [-1.2, 1.08], [-0.8, 1.1], [2.1, 1.12], [2.3, 0.95]], cab: [-1.2, 2.24], cb: 1.0, roof: [[-1.2, 1.02], [-0.5, 1.52], [0, 1.66], [1.4, 1.66], [2.0, 1.52], [2.24, 1.1]], w: [-1.38, 1.4] },
  mini: { len: [-1.78, 1.8], hw: 0.8, low: 0.2, top: [[-1.78, 0.62], [-1.62, 0.8], [-1.05, 0.96], [1.6, 1.0], [1.8, 0.85]], cab: [-1.15, 1.76], cb: 0.88, roof: [[-1.15, 0.9], [-0.45, 1.36], [0, 1.47], [1.1, 1.45], [1.55, 1.3], [1.76, 1.0]], w: [-1.13, 1.18] },
};
export const CARS = {};
/** 먼 차에 쓰는 가벼운 모형 */
export const FAR = {};
export function initCars() { make(CARS, 1); make(FAR, 0.36); }
function make(CARS, detail) {
  for (const [k, q] of Object.entries(SPEC)) {
    const S = new Shell(detail), top = curve(q.top), roof = curve(q.roof), [a, b] = q.len;
    S.loft(a, b, 56, x => { const e = end(x, a, b, 0.42), l = q.low + 0.1 * (1 - end(x, a, b, 0.7)); const y1 = top(x); return [l + (y1 - l) * (1 - e) * 0.42, l + (y1 - l) * (1 - (1 - e) * 0.3), q.hw * (0.62 + 0.38 * e), 5.5]; }, 0);
    S.loft(q.cab[0], q.cab[1], 40, x => [q.cb, Math.max(roof(x), q.cb + 0.01), q.hw * 0.93 * (0.86 + 0.14 * end(x, q.cab[0], q.cab[1], 0.5)), 6.5], 1, 0.2);
    for (const x of q.w) wheel(S, x, k === "mini" ? 0.28 : k === "suv" ? 0.36 : 0.325, q.hw - 0.02); for (const s of [-1, 1]) rbox(S, q.cab[0] + 0.62, q.cb + 0.1, s * (q.hw + 0.06), 0.14, 0.15, 0.2, 3, 4);
    CARS[k] = { g: S.geo(), len: b - a, hw: q.hw, kind: { sedan: 0, suv: 1, mini: 2 }[k], spec: q };
  }
  // 1톤 트럭: 파란 운전석과 짐칸
  const T = new Shell(detail); T.loft(-2.5, -0.95, 26, x => { const e = end(x, -2.5, -0.95, 0.24), h = x < -2.12 ? 1.62 + ((x + 2.5) / 0.38) * 0.34 : 1.96; return [0.42, 0.42 + (h - 0.42) * (0.9 + 0.1 * e), 0.86 * (0.93 + 0.07 * e), 9]; }, 4, 0.06);
  rbox(T, 0.86, 0.72, 0, 3.3, 0.1, 1.74, 5, 20); for (const s of [-1, 1]) rbox(T, 0.86, 0.8, s * 0.85, 3.3, 0.36, 0.05, 5, 20); rbox(T, 2.5, 0.8, 0, 0.05, 0.36, 1.7, 5, 20); rbox(T, -0.78, 0.8, 0, 0.05, 0.72, 1.7, 5, 20); rbox(T, 0.6, 0.45, 0, 3.8, 0.24, 0.8, 6, 20); for (const x of [-1.86, 1.4]) wheel(T, x, 0.32, 0.84); for (const s of [-1, 1]) rbox(T, -2.18, 1.22, s * 1.0, 0.07, 0.34, 0.2, 3, 4);
  CARS.truck = { g: T.geo(), len: 5.05, hw: 0.88, kind: 3 };
  // 마을버스
  const B = new Shell(detail); B.loft(-4.6, 4.6, 40, x => { const e = end(x, -4.6, 4.6, 0.3); return [0.34 + 0.1 * (1 - e), 2.72 - 0.16 * (1 - e), 1.15 * (0.94 + 0.06 * e), 10]; }, 7, 0.03); for (const x of [-2.9, 2.5]) wheel(B, x, 0.45, 1.13); for (const s of [-1, 1]) rbox(B, -4.55, 1.9, s * 1.27, 0.16, 0.44, 0.2, 3, 4); rbox(B, 1.5, 2.67, 0, 2.7, 0.27, 1.62, 8, 7); for (const x of [-2.55, 3.72]) rbox(B, x, 2.69, 0, 0.78, 0.09, 0.66, 8, 7); rbox(B, -0.7, 2.7, 0.62, 0.2, 0.1, 0.2, 8, 5); CARS.bus = { g: B.geo(), len: 9.2, hw: 1.15, kind: 4 };
}
export const carMat = kitMaterial({}, {
  vHead: "attribute vec3 aL;attribute vec2 aP;attribute vec4 iTint;attribute float iKind;varying vec3 vL;flat varying vec4 vT;flat varying float vKd;varying vec2 vP;varying vec3 vLN;varying vec3 vVL;",
  vBody: "vL=aL;vP=aP;vT=iTint;vKd=iKind;vLN=normal;\n#ifdef USE_INSTANCING\n{mat4 mI=modelMatrix*instanceMatrix;vVL=transpose(mat3(mI))*((mI*vec4(position,1.)).xyz-cameraPosition);}\n#else\nvVL=vec3(0.,0.,1.);\n#endif\n",
  fHead: `uniform sampler2D tLed,tPlate;varying vec3 vL;flat varying vec4 vT;flat varying float vKd;varying vec2 vP;varying vec3 vLN;varying vec3 vVL;
/** 번호판. q: 판 가운데에서 잰 자리(m), h: 반 크기 */
vec3 plate(vec2 q,vec2 h,float s,vec3 bg,vec2 dx,vec2 dy){vec2 u=q/h*.5+.5,k=vec2(.5,.125);float n=floor(s*15.99);vec2 o=vec2(mod(n,2.),floor(n*.5));return bg*textureGrad(tPlate,(o+clamp(vec2(u.x,u.y),.01,.99))*k,dx/h*.5*k,dy/h*.5*k).rgb;}
float seam(float d,float w){return 1.-smoothstep(.0045,.0045+w,abs(d));}float rbx(vec2 p,vec2 c,vec2 h,float r){vec2 q=abs(p-c)-h+r;return length(max(q,0.))+min(max(q.x,q.y),0.)-r;}
// 버스 안: 좌석, 손잡이 봉, 천장 등을 창 너머로 실제로 따라가 본다.
float bx3(vec3 p,vec3 b,float r){vec3 q=abs(p)-b+r;return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r;}
vec2 busMap(vec3 p){float row=clamp(floor((p.x+2.1)/.86+.5),0.,6.);vec3 q=vec3(p.x-(row*.86-2.1),p.y,abs(p.z)-.72);q.x-=(q.y-1.1)*.12;
 float s=min(bx3(q-vec3(.2,1.40,0.),vec3(.05,.40,.32),.05),bx3(q-vec3(-.02,1.08,0.),vec3(.23,.07,.32),.05));s=min(s,bx3(q-vec3(0.,.88,0.),vec3(.1,.16,.2),.02));
 float px=p.x-.3-floor((p.x-.3)/1.72+.5)*1.72,az=abs(p.z)-.34,b=min(length(vec2(px,az)),length(vec2(p.y-2.26,az)))-.017;
 float gx=p.x-floor(p.x/.43+.5)*.43;b=min(b,max(length(vec3(gx,max(abs(p.y-2.1)-.10,0.),az))-.012,-1.));float g=abs(length(vec2(gx,p.y-1.94))-.055)-.009;g=max(g,abs(az)-.01);
 if(g<b&&g<s)return vec2(g,3.);return s<b?vec2(s,1.):vec2(b,2.);}
vec3 busIn(vec3 p,vec3 d){vec3 lo=vec3(-4.45,.74,-1.09),hi=vec3(4.45,2.56,1.09);d+=vec3(1e-5);vec3 tb=max((lo-p)/d,(hi-p)/d);float te=min(tb.x,min(tb.y,tb.z)),t=.03;vec2 h=vec2(1.);bool hit=false;
 for(int i=0;i<40;i++){h=busMap(p+d*t);if(h.x<.003+.001*t){hit=true;break;}t+=h.x*.92;if(t>te)break;}
 vec3 L=vec3(1.,.87,.66);
 if(hit&&t<te){vec3 q=p+d*t;const vec2 e=vec2(.008,0.);vec3 n=normalize(vec3(busMap(q+e.xyy).x,busMap(q+e.yxy).x,busMap(q+e.yyx).x)-h.x+1e-5);
  vec3 a=h.y<1.5?(q.y>1.60?vec3(.66,.64,.58):mix(vec3(.018,.10,.12),vec3(.03,.155,.16),smoothstep(.3,.7,vnoise(q.zy*vec2(30.,30.)))*.6+.2)):h.y<2.5?vec3(.78,.50,.05):vec3(.68,.66,.6);
  return a*L*(.22+.8*max(n.y,0.)+.42*max(dot(n,normalize(vec3(-.5,.6,-sign(q.z)))),0.))*(.65+.5*smoothstep(.8,2.2,q.y));}
 vec3 q=p+d*te;
 if(te==tb.y){if(d.y>0.){float st=smoothstep(.07,.05,abs(abs(q.z)-.5))*step(fract(q.x*.72+.2),.8);return vec3(.44,.42,.37)*L+vec3(1.,.93,.78)*st*3.2;}return vec3(.075,.08,.08)*L*(.7+.5*vnoise(q.xz*9.))*(1.-.45*smoothstep(.4,.9,abs(q.z)));}
 if(te==tb.z){float bx=fract((q.x+4.4)/1.46)*1.46,w=smoothstep(.01,-.01,rbx(vec2(bx,q.y),vec2(.73,1.72),vec2(.64,.44),.09));vec3 ad=mix(vec3(.5,.47,.4),mix(vec3(.55,.2,.12),vec3(.12,.3,.45),step(.5,fract(floor(q.x/.62)*.37))),step(2.26,q.y)*step(fract(q.x/.62),.9));return mix(ad*L*.62,vec3(.012,.018,.026)+vec3(.05,.045,.035)*smoothstep(1.4,2.2,q.y),w);}
 return vec3(.42,.40,.34)*L*.7;}`,
  body: /* glsl */ `
 vec3 kNn=normalize(vGN);float part=floor(vP.x+.5),x=vL.x,y=vL.y,z=abs(vL.z),aw=max(fwidth(x)+fwidth(y),.002);vec3 nl=normalize(vLN);bool side=abs(nl.z)>.62;float sd=fract(vT.w);
 vec3 paint=vT.rgb;vec3 c=paint;float r=.22;float glassy=0.;vec3 em=vec3(0.);
 vec2 dq=side?vec2(x,y*1.3+vL.z):abs(nl.x)>.6?vec2(vL.z,y*1.3+x):vL.xz;dq+=vT.w*3.7;float dustN=vnoise(dq*2.7)*.55+vnoise(dq*9.)*.3+vnoise(dq*31.)*.15;vec2 pz=vec2(vL.z,y),pdx=dFdx(pz),pdy=dFdy(pz);float pm=nl.x>0.?-1.:1.;
 float F=vKd<.5?-2.3:vKd<1.5?-2.25:-1.78,Rr=vKd<.5?2.35:vKd<1.5?2.3:1.8,W0=vKd<.5?-1.38:vKd<1.5?-1.38:-1.13,W1=vKd<.5?1.42:vKd<1.5?1.4:1.18,wr=vKd<.5?.325:vKd<1.5?.36:.28,by=vKd<.5?.94:vKd<1.5?1.1:.97;
 if(part<.5){
  if(side){float d0=seam(x+.66,aw)+seam(x-.34,aw)+seam(x-1.18+.1*smoothstep(.5,1.,y),aw);c*=1.-.8*min(d0,1.)*step(.32,y);c*=1.-.7*seam(y-.33,aw)*step(W0+.4,x)*step(x,W1-.4);
   for(int i=0;i<2;i++){float hx=i==0?.2:1.02;float h=rbx(vec2(x,y),vec2(hx,by-.17),vec2(.095,.016),.014);c=mix(c,c*.45,smoothstep(.02,.0,h));if(h<0.){sN=normalize(kNn+vec3(0,.5,0));}}
   sN=normalize(kNn+vec3(0.,.22*(smoothstep(.02,.0,abs(y-by+.21))-.6*smoothstep(.03,.0,abs(y-by+.26))),0.));
   for(int i=0;i<2;i++){float wd=length(vec2(x-(i==0?W0:W1),y-wr));c=mix(c,vec3(.006),1.-smoothstep(wr+.055-aw,wr+.055+aw,wd));if(wd<wr+.05){r=.95;sN=kNn;}}
   if(y<.36){c=mix(c,vec3(.02),.75);r=.7;}}
  // 앞뒤: 등, 그릴, 번호판
  float fr=step(x,F+.55)*step(nl.x,-.12),bk=step(Rr-.5,x)*step(.12,nl.x);
  if(fr>.5){float hl=rbx(vec2(z,y),vec2(.62,by-.27),vec2(.19,.055),.04);c=mix(c,vec3(.55,.6,.62),smoothstep(aw,-aw,hl));if(hl<0.)r=.06;float gr=rbx(vec2(z,y),vec2(0.,by-.3),vec2(.36,.05),.03);c=mix(c,vec3(.012)+.05*step(.6,fract(y*38.)),smoothstep(aw,-aw,gr));float lo=rbx(vec2(z,y),vec2(0.,.36),vec2(.55,.05),.03);c=mix(c,vec3(.012),smoothstep(aw,-aw,lo));em+=vec3(1.,.93,.8)*smoothstep(.0,-.03,hl)*step(.94,sd)*4.;}
  if(bk>.5){float tl=rbx(vec2(z,y),vec2(.66,by-.2),vec2(.17,.065),.03);c=mix(c,vec3(.22,.006,.008),smoothstep(aw,-aw,tl));if(tl<0.)r=.08;em+=vec3(1.,.05,.03)*smoothstep(.0,-.02,tl)*(step(.94,sd)*1.6+step(.985,sd)*5.+.02);c*=1.-.75*seam(y-by+.02,aw);}
  if(max(fr,bk)>.5){float pl=rbx(vec2(vL.z,y),vec2(0.,.5+.06*bk),vec2(.26,.055),.01);if(pl<0.){c=plate(vec2(vL.z*pm,y-.5-.06*bk),vec2(.26,.055),sd,vec3(.78,.79,.77),pdx*vec2(pm,1.),pdy*vec2(pm,1.));r=.5;}
   float bl=rbx(vec2(z,y),vec2(.8,by-.36),vec2(.05,.03),.02);em+=vec3(1.,.42,.04)*smoothstep(.02,-.01,bl)*step(.88,sd)*step(sd,.94)*step(.5,fract(uTime*.8+sd*50.))*6.;}
  if(nl.y>.6&&x<-.9){c*=1.-.8*seam(x+1.16-.1*z,aw);c*=1.-.6*seam(z-.68,aw)*step(F+.3,x);}
 }else if(part<1.5){
  float h=vP.y,x0=vKd<.5?-1.22:vKd<1.5?-1.2:-1.15,x1=vKd<.5?2.02:vKd<1.5?2.24:1.76;float roofF=vKd<.5?-.34:vKd<1.5?-.42:-.4,roofB=vKd<.5?1.02:vKd<1.5?1.9:1.36;
  if(side){float g=step(.2,h)*step(h,.86)*step(x0+.42,x)*step(x,x1-(vKd<.5?.5:.2));float pil=min(abs(x-.34),abs(x-(vKd<.5?1.3:1.24)));g*=smoothstep(.045,.045+aw,pil);glassy=g;c=mix(mix(vec3(.01),paint,step(.86,h)),vec3(.012,.016,.017),g);if(g<.5&&h<.86)r=.35;}
  else if(nl.y>.0&&x<roofF&&z<.78){glassy=1.;c=vec3(.012,.016,.017);float wp=min(abs(dot(vec2(x+1.05,vL.z-.1),vec2(.96,.28))),abs(dot(vec2(x+1.05,vL.z+.45),vec2(.96,.28))));if(x<-.9&&x>x0+.05)c+=.0*wp;}
  else if(nl.y>.0&&x>roofB&&z<.7){glassy=1.;c=vec3(.01,.012,.013);c+=.02*step(.9,fract(y*30.));}
  else c*=1.-.5*seam(z-.66,aw);
  if(vKd>1.5&&vKd<2.5&&z<.3&&x>.0&&x<.02)c=c;
  if(glassy>.5){r=.05;em+=vec3(1.,.8,.5)*.35*step(.96,sd)*step(sd,.98);}
 }else if(part<2.5){float q=length(vL.xy),a=atan(vL.y,vL.x)+floor(vT.w)*.0982;float sp=smoothstep(.0,.25,abs(fract(a*5./6.2832)-.5)-.16);c=vec3(.014);r=.9;if(vP.y>.5&&q<.72){c=mix(vec3(.02),vec3(.34,.35,.35),q>.62?1.:q<.16?1.:sp);r=.35;}else if(vP.y>.5)c*=1.+.6*step(.5,fract(q*24.));}
 else if(part<3.5){c=mix(paint,vec3(.012),step(.5,nl.x));if(nl.x>.5)r=.05;}
 else if(part<4.5){ // 트럭 운전석
  if(side){float g=smoothstep(aw,-aw,rbx(vec2(x,y),vec2(-1.62,1.45),vec2(.38,.25),.07));glassy=g;c=mix(c,vec3(.012,.016,.017),g);c*=1.-.8*min(seam(x+1.16,aw)+seam(x+2.06,aw)+seam(y-.62,aw)*step(x,-1.16)*step(-2.06,x),1.);float wd=length(vec2(x+1.86,y-.32));c=mix(c,vec3(.006),1.-smoothstep(.38,.38+aw,wd));}
  else if(nl.x<-.3){float g=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(0.,1.5),vec2(.74,.3),.08));glassy=g;c=mix(c,vec3(.012,.016,.017),g);float hl=rbx(vec2(z,y),vec2(.62,.86),vec2(.15,.08),.03);c=mix(c,vec3(.55,.6,.62),smoothstep(aw,-aw,hl));if(hl<0.)r=.07;float gr=rbx(vec2(z,y),vec2(0.,.9),vec2(.36,.04),.02);c=mix(c,vec3(.015),smoothstep(aw,-aw,gr));if(y<.62)c=mix(c,vec3(.03),.85);float pl=rbx(vec2(vL.z,y),vec2(0.,.56),vec2(.24,.05),.01);if(pl<0.)c=plate(vec2(vL.z,y-.56),vec2(.24,.05),sd,vec3(.78,.79,.77),pdx,pdy);}
  if(glassy>.5)r=.05;
 }else if(part<5.5){c=mix(paint*.9,vec3(.18,.13,.09)*(.6+.8*vnoise(vec2(x*2.,vL.z*26.))),step(.6,nl.y)*step(z,.8)*step(y,.85));r=.6;if(side)c*=1.-.6*step(.93,fract(x*1.6));}
 else if(part<6.5){c=vec3(.02);r=.8;}
 else if(part>7.5){ // 버스 지붕의 냉방기와 환기창
  c=vec3(.60,.59,.54);r=.5;if(nl.y>.5&&x>0.&&x<3.){float f0=length(vec2(fract((x-.15)/1.35)*1.35-.675,z));c=mix(c,vec3(.03),step(f0,.46)*(.55+.45*step(.35,fract(f0*16.))));c=mix(c,vec3(.45),step(f0,.09));}else if(nl.y>.5&&z<.24)c*=.62;else if(abs(nl.z)>.5)c*=.45+.55*step(.45,fract(x*9.));}
 else{ // 버스
  c=y<1.18?paint:vec3(.72,.70,.63);c=mix(c,vec3(.72,.7,.63),smoothstep(.02,.0,abs(y-1.02)-.03));if(nl.y>.7){c*=1.-.35*seam(fract(x/1.15+.5)*1.15-.575,aw*1.5);c*=1.-.45*seam(z-.98,aw*1.5);c=mix(c,paint,step(x,-3.75)*step(-4.35,x)*step(z,.9));c*=.8+.25*dustN;}
  vec3 lit=vec3(1.,.78,.48)*1.5;if(side){float bx=fract((x+4.4)/1.46)*1.46;float g=smoothstep(aw,-aw,rbx(vec2(bx,y),vec2(.73,1.72),vec2(.66,.46),.09))*step(-4.35,x)*step(x,4.35);float door=smoothstep(aw,-aw,rbx(vec2(x,y),vec2(-3.68,1.4),vec2(.44,.98),.05))*step(vL.z,0.)+smoothstep(aw,-aw,rbx(vec2(x,y),vec2(.0,1.4),vec2(.5,.98),.05))*step(vL.z,0.);g=max(g,min(door,1.));glassy=g;
   if(g>.01){vec3 inn=busIn(vec3(vL.x,y,vL.z*.94),normalize(vVL));c=mix(c,vec3(.015),g);em+=inn*g*1.15;}{float dl=x<-2.?x+3.68:x;float dh=x<-2.?.44:.5;float fr=smoothstep(.0,-.02,abs(dl)-dh)*door,ed=max(max(smoothstep(.055,.045,abs(dl)),smoothstep(.055,.045,dh-abs(dl))),max(smoothstep(.07,.06,y-.44),smoothstep(.07,.06,2.36-y)))*fr;c=mix(c,vec3(.03,.034,.034),ed);em*=1.-ed;glassy*=1.-ed;}for(int i=0;i<2;i++){float wd=length(vec2(x-(i==0?-2.9:2.5),y-.45));c=mix(c,vec3(.006),1.-smoothstep(.53,.53+aw,wd));}}
  else if(nl.x<-.3){float g=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(0.,1.62),vec2(1.02,.56),.12));glassy=g;c=mix(c,vec3(.015),g);if(g>.01)em+=busIn(vec3(-4.43,y,vL.z*.94),normalize(vVL))*g;float led=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(0.,2.42),vec2(.82,.13),.02));vec2 lp=vec2(vL.z*30.,(y-2.42)*30.);float tx=step(.45,textureLod(tLed,vec2((floor(lp.x*1.95)+48.)/96.+.002,1.-(8.-floor(lp.y*1.95)+.5)/32.),0.).a);lp*=1.95;c=mix(c,vec3(.01),led);em+=vec3(1.,.5,.08)*led*tx*2.4*smoothstep(.5,.2,length(fract(lp)-.5));float hl=rbx(vec2(z,y),vec2(.86,.72),vec2(.17,.09),.05);em+=vec3(1.,.95,.85)*smoothstep(.0,-.05,hl)*7.;}
  else if(nl.x>.3){float g=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(0.,1.8),vec2(.9,.36),.1));c=mix(c,vec3(.015),g);glassy=g;if(g>.01)em+=busIn(vec3(4.43,y,vL.z*.94),normalize(vVL))*g;float tl=rbx(vec2(z,y),vec2(.95,.95),vec2(.07,.2),.03);em+=vec3(1.,.04,.02)*smoothstep(0.,-.03,tl)*2.;}
  if(abs(nl.x)>.3){float ln=max(seam(y-.66,aw),seam(z-1.0,aw)*step(y,1.02));c*=1.-.7*ln;float pl=rbx(vec2(vL.z,y),vec2(0.,.54),vec2(.27,.06),.012);if(pl<0.){c=plate(vec2(vL.z*pm,y-.54),vec2(.27,.06),.4,vec3(.70,.47,.03),pdx*vec2(pm,1.),pdy*vec2(pm,1.));r=.5;}
   if(nl.x>0.){float gv=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(0.,.88),vec2(.62,.13),.03));c=mix(c,vec3(.02)+.05*step(.5,fract(y*34.)),gv);float ld=smoothstep(aw,-aw,rbx(vec2(vL.z,y),vec2(-.52,2.36),vec2(.36,.1),.02));vec2 lp=vec2(-vL.z*58.,(y-2.36)*58.);float tx=step(.45,textureLod(tLed,vec2((floor(lp.x)-6.)/96.+.002,1.-(24.-floor(lp.y)+.5)/32.),0.).a);c=mix(c,vec3(.01),ld);em+=vec3(1.,.5,.08)*ld*tx*2.4*smoothstep(.5,.2,length(fract(lp)-.5));}
   else{for(int i=0;i<2;i++){vec2 w0=vec2(i==0?-.55:.35,1.1),wd=normalize(vec2(.92,.34));vec2 wp=vec2(vL.z,y)-w0;float k=clamp(dot(wp,wd),0.,.62);float wl=length(wp-wd*k);c=mix(c,vec3(.01),smoothstep(.016+aw,.016,wl));em*=1.-smoothstep(.016+aw,.016,wl);}}}
  if(glassy>.5)r=.06;}
 // 오래 세워 둔 차에 앉은 먼지
 float du=(kNn.y>.35?.5:.12+.45*smoothstep(.7,.2,y))*(.45+.9*dustN)*(part>6.5?.25:part>1.5&&part<2.5?.3:1.)*(glassy>.5?.55:1.);c=mix(c,vec3(.17,.155,.13),clamp(du*.5,0.,.62));r=mix(r,.85,clamp(du*(glassy>.5?.7:1.)-uWet*.6,0.,.9));
 diffuseColor.rgb=c;sR=r;sE=em*mix(.45,1.,uNight);if(r<.5){vec3 kV=normalize(vW-cameraPosition),rN=dot(sN,kV)>0.?-sN:sN,rf=reflect(kV,rN);float fz=(glassy>.5?.10:.055)+.85*pow(1.-max(dot(-kV,rN),0.),5.);fz*=1.-clamp(du*1.1,0.,.75);sE+=street(vW,rf,0.)*fz;diffuseColor.rgb*=1.-fz;}sAO=mix(.45,1.,smoothstep(.1,.55,y));`,
});
function led() {
  const c = document.createElement("canvas"); c.width = 96; c.height = 32; const g = c.getContext("2d", { willReadFrequently: true }); g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle";
  const t = new THREE.CanvasTexture(c); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; const draw = () => { g.clearRect(0, 0, 96, 32); g.font = '700 14px "Gothic A1","Malgun Gothic",sans-serif'; g.fillText("4", 9, 8.500); g.fillText("아무 데나", 55, 8.500, 66); g.fillText("새벽 4", 24, 24.500); g.fillText("빈 차", 72, 24.500); t.needsUpdate = true; }; draw(); document.fonts?.load('700 14px "Gothic A1"', "새벽아무데나빈차4").then(draw, () => {}); return t;
}
/** 번호판 열여섯 장. 쓰이지 않는 0으로 시작하는 번호만 적는다 */
function plates() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 512; const g = c.getContext("2d"), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const L = "가나다라마거너더러머버서어저고노";
  const draw = () => { g.fillStyle = "#fff"; g.fillRect(0, 0, 1024, 512); g.textAlign = "center"; g.textBaseline = "middle"; for (let i = 0; i < 16; i++) { const x = (i % 2) * 512 + 256, y = 512 - Math.floor(i / 2) * 64 - 32, n = (i * 7919 + 1237) % 10000; g.strokeStyle = "#555"; g.lineWidth = 2.5; g.strokeRect(x - 250, y - 27, 500, 54); g.fillStyle = "#16181a"; g.font = '700 56px "Gothic A1","Malgun Gothic",sans-serif'; g.fillText(`0${10 + ((i * 37) % 90)}${L[i]} ${String(n).padStart(4, "0")}`, x, y + 4, 440); } t.needsUpdate = true; };
  draw(); document.fonts?.load('700 56px "Gothic A1"', L + "0123456789").then(draw, () => {}); return t;
}
K.tPlate = { value: plates() };
K.tLed = { value: led() };
const PAINT = ["#d9dcda", "#cfd3d2", "#14171a", "#22262b", "#6d7377", "#8f9598", "#1f3557", "#7a1f1b", "#b9b3a3", "#eceeec", "#394a3f"];
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), O = new THREE.Vector3(1, 1, 1), C = new THREE.Color(), E = new THREE.Euler();
/** list: {x,z,rot,type,r}. rot 은 앞머리가 향하는 각(x축에서 -z쪽으로). far 를 켜면 먼 차는 가벼운 모형으로 바꿔 그리는 함수를 out.lod 에 담는다. */
/** 몰고 떠나 제자리에 없는 차 */
export const GONE = new Set();
/** 직접 모는 차 한 대. set(x, z, rot, 바퀴 돈 정도, 등 상태) 로 움직인다. */
export function oneCar(type, color, r = 0.5) {
  const c = CARS[type], g = new THREE.BufferGeometry(); g.index = c.g.index; for (const k of Object.keys(c.g.attributes)) g.setAttribute(k, c.g.attributes[k]); C.set(color); const tint = new THREE.InstancedBufferAttribute(new Float32Array([C.r, C.g, C.b, r]), 4); g.setAttribute("iTint", tint); g.setAttribute("iKind", new THREE.InstancedBufferAttribute(new Float32Array([c.kind]), 1));
  const m = new THREE.InstancedMesh(g, carMat, 1); m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
  m.set = (x, y, z, rot, spin = 0, lights = 0, roll = 0, pitch = 0) => { M.compose(A.set(x, y, z), Q.setFromEuler(E.set(roll, rot + Math.PI, pitch, "YXZ")), O).toArray(m.instanceMatrix.array, 0); m.instanceMatrix.needsUpdate = true; tint.array[3] = (((Math.floor(spin * 10.18) % 64) + 64) % 64) + [0.5, 0.95, 0.99][lights]; tint.needsUpdate = true; };
  m.drop = () => { g.index = null; g.dispose(); m.dispose(); }; return m;
}
export const paintOf = q => q.color || (q.type === "truck" ? (q.r < 0.62 ? "#1d4f9a" : "#d9dcda") : q.type === "bus" ? "#1f6d58" : PAINT[Math.floor(((q.r * 131) % 1) * PAINT.length)]);
export function parkCars(group, list, far = false) {
  const out = [], sets = [];
  for (const [t, c] of Object.entries(CARS)) {
    const a = list.filter(q => q.type === t); if (!a.length) continue; const n = a.length, tint = new Float32Array(n * 4), mat = new Float32Array(n * 16);
    a.forEach((q, i) => { C.set(paintOf(q)); tint.set([C.r, C.g, C.b, q.r * 0.998], i * 4); M.compose(A.set(q.x, q.y || 0, q.z), Q.setFromAxisAngle(Y, q.rot + Math.PI), O).toArray(mat, i * 16); });
    const mesh = src => { const g = new THREE.BufferGeometry(); g.index = src.g.index; for (const k of Object.keys(src.g.attributes)) g.setAttribute(k, src.g.attributes[k]); g.setAttribute("iTint", new THREE.InstancedBufferAttribute(tint.slice(), 4)); g.setAttribute("iKind", new THREE.InstancedBufferAttribute(new Float32Array(n).fill(c.kind), 1)); const im = new THREE.InstancedMesh(g, carMat, n); im.userData.own = true; im.instanceMatrix.array.set(mat); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); out.push(im); return im; };
    const hi = mesh(c); if (far) { const lo = mesh(FAR[t]); hi.count = 0; hi.visible = false; sets.push({ a, tint, mat, hi, lo, key: "" }); }
  }
  // (x, z) 는 group 안의 자리. 가까운 차가 바뀔 때만 다시 나눈다.
  if (far) out.lod = (x, z, r = 34) => { for (const s of sets) { const on = s.a.map(q => (q.id && GONE.has(q.id) ? null : (q.x - x) ** 2 + (q.z - z) ** 2 < r * r)), key = on.map(v => (v == null ? 2 : v ? 1 : 0)).join(""); if (key === s.key) continue; s.key = key; let h = 0, l = 0; on.forEach((v, i) => { if (v == null) return; const m = v ? s.hi : s.lo, k = v ? h++ : l++; m.instanceMatrix.array.set(s.mat.subarray(i * 16, i * 16 + 16), k * 16); m.geometry.attributes.iTint.array.set(s.tint.subarray(i * 4, i * 4 + 4), k * 4); }); for (const [m, n] of [[s.hi, h], [s.lo, l]]) { m.count = n; m.visible = n > 0; m.instanceMatrix.needsUpdate = m.geometry.attributes.iTint.needsUpdate = true; } } };
  return out;
}
