import * as THREE from "three";
import { kitMaterial } from "./core.js";

/* 한옥 한 채: 회벽과 나무 기둥, 창호지 문, 끝이 살짝 들린 팔작지붕.
   aDat = (부분 번호, 집 번호, 한 칸 너비, 벽 높이). 0 벽 1 기와 2 처마 밑 3 막새 4 마루 5 합각 */
export const hanokMat = kitMaterial({ side: THREE.DoubleSide, bld: true }, {
  vHead: "attribute vec2 aUv;attribute vec4 aDat;varying vec2 vU;flat varying vec4 vD;", vBody: "vU=aUv;vD=aDat;",
  fHead: `varying vec2 vU;flat varying vec4 vD;uniform float uHide;
float box2(vec2 p,vec4 r,vec2 w){vec2 a=smoothstep(r.xy-w,r.xy+w,p)*(1.-smoothstep(r.zw-w,r.zw+w,p));return a.x*a.y;}
float bar(float d,float h,float w){return 1.-smoothstep(h-w,h+w,abs(d));}
vec3 timber(vec2 u,float s){return vec3(.112,.064,.039)*(.62+.55*vnoise(vec2(u.x*46.,u.y*1.7)+s*40.)+.25*vnoise(u*vec2(9.,.6)+s*11.));}`,
  body: /* glsl */ `
 vec3 kNn=normalize(vGN);float md=vD.x,seed=vD.y;if(uHide>0.&&abs(uHide-seed)<1e-6&&vW.y>.02)discard;
 vec3 T=normalize(vec3(kNn.z,0.,-kNn.x)+vec3(1e-5,0.,0.)),up=vec3(0,1,0);
 if(md<.5){ DOORCUT
  float ww=vD.z,H=vD.w,bay=floor(vU.x),x=(vU.x-bay)*ww,y=vU.y;vec2 m=vec2(vU.x*ww,y),aa=max(fwidth(m)*.8,vec2(.002));float q=h21(vec2(bay,seed*77.)),q2=h21(vec2(bay,seed*31.+5.));
  vec3 a=layer(5,m,T,up,kNn,.8)*vec3(1.08,1.04,.94);float st=vnoise(vec2(m.x*.8,y*.2)+seed*30.);a*=.74+.4*st;a*=mix(.55,1.,smoothstep(.2,1.1,y+.4*vnoise(m*2.)));vec3 wN=sN;float wR=sR,wA=sAO;
  if(q>.76){vec3 b=layer(3,m*1.15,T,up,kNn,1.)*vec3(2.1,2.,1.85);float k=1.-smoothstep(1.22,1.22+aa.y,y);a=mix(a,b,k);wN=normalize(mix(wN,sN,k));}
  float wd=max(bar(x,.105,aa.x),bar(x-ww,.105,aa.x));wd=max(wd,max(bar(y-.4,.075,aa.y),max(bar(y-2.36,.07,aa.y),smoothstep(H-.3-aa.y,H-.3,y))));
  vec4 R=q<.5?vec4(.2,.475,ww-.2,2.29):vec4(ww*.5-.62,1.02,ww*.5+.62,2.06);float hole=q<.76?box2(vec2(x,y),R,aa):0.;vec3 em=vec3(0.);
  if(hole>.002){vec2 e=min(vec2(x,y)-R.xy,R.zw-vec2(x,y));float n=q<.5?(ww>2.5?4.:2.):2.,lw=(R.z-R.x)/n,lx=mod(x-R.x,lw);float fr=max(1.-smoothstep(.05,.05+aa.x,min(e.x,e.y)),max(bar(lx,.028,aa.x),bar(lx-lw,.028,aa.x)));
   float sp=.074,la=bar(mod(x-R.x,sp)-sp*.5,.0085,aa.x),hy=0.;for(int i=0;i<3;i++){float g=R.y+(R.w-R.y)*(q<.5?.36+.27*float(i):.2+.3*float(i));hy=max(hy,max(bar(y-g,.008,aa.y),bar(abs(y-g)-.062,.008,aa.y)));}
   la=mix(max(la,hy),.27,smoothstep(.018,.045,aa.x));float low=q<.5?1.-smoothstep(R.y+.42,R.y+.42+aa.y,y):0.;fr=max(fr,bar(y-R.y-.44,.03,aa.y)*step(q,.5));
   float on=step(.42,h21(vec2(floor(bay*.5),seed*13.)))*uNight*WINK(vW.xz,q2);vec3 pp=vec3(.70,.64,.52)*(.86+.22*vnoise(m*7.));float gl=.45+.75*exp(-3.*pow(abs(y-1.75),2.))*exp(-.6*abs(x-ww*.5));
   vec3 tb=timber(vec2(x,y),seed+q);vec3 d=mix(pp,tb*1.25,max(la,max(fr,low)));em=vec3(1.,.62,.28)*pp*gl*1.15*on*(1.-max(la*.9,max(fr,low)));
   a=mix(a,d*mix(.6,1.,smoothstep(0.,.09,min(e.x,R.w-y))),hole);wN=normalize(mix(wN,kNn,hole));wR=mix(wR,.8,hole);wA=mix(wA,.9,hole);em*=hole;}
  vec3 tb=timber(abs(y-.4)<.09||abs(y-2.36)<.09||y>H-.32?vec2(y,x):vec2(x,y),seed);a=mix(a,tb,wd);wR=mix(wR,.72,wd);em*=1.-wd;
  float sh=min(abs(x-.105),abs(x-ww+.105));wA*=mix(.72,1.,smoothstep(0.,.1,sh)+wd);
  float ba=1.-smoothstep(.31,.31+aa.y,y);if(ba>0.){vec3 g=layer(9,m,T,up,kNn,1.)*vec3(2.3,2.2,2.05);g*=1.-.5*bar(mod(m.x+h11(seed)*3.,1.15)-.5,.008,aa.x);a=mix(a,g,ba);em*=1.-ba;wR=mix(wR,.85,ba);}
  diffuseColor.rgb=a;sN=wN;sR=wR;sAO=wA*mix(.5,1.,smoothstep(H+.1,H-1.1,y));sE=em;
 }else if(md<1.5){
  float P=.29,f=fract(vU.x/P)-.5,w=fwidth(vU.x),k=1.-smoothstep(.06,.17,w),row=fract(vU.y/.27+.5*step(.23,abs(f))),r2=fwidth(vU.y)/.27,n=vnoise(vW.xz*.9+seed*20.),n2=vnoise(vW.xz*7.+vW.y*5.);
  float cv=step(abs(f),.235),s=cv>.5?f/.235:(abs(f)-.5)/.265*sign(f)*-1.;vec3 S=normalize(cross(kNn,T));float edge=(1.-smoothstep(.0,.16,row))*(1.-smoothstep(.3,1.,r2));
  sN=normalize(kNn+T*s*(cv>.5?1.05:-.7)*k+S*edge*.35*k);vec3 c=mix(vec3(.050,.054,.058),vec3(.086,.088,.088),n2*.7+h21(vec2(floor(vU.x/P),floor(vU.y/.27))+seed*9.)*.35);
  c=mix(c,vec3(.055,.062,.035),smoothstep(.55,.85,n)*.6);c*=mix(1.,(cv>.5?1.12:.62)*(1.-.45*edge),k);diffuseColor.rgb=c;sR=mix(.62,.42,uWet*.6);sAO=mix(.86,cv>.5?1.:.6,k);
 }else if(md<2.5){
  float P=.36,f=abs(fract(vU.x/P)-.5),w=fwidth(vU.x),k=1.-smoothstep(.07,.2,w),ra=1.-smoothstep(.2,.2+w/P,f);vec3 tb=timber(vec2(vU.x,vU.y),seed+floor(vU.x/P)*.13)*1.35;
  diffuseColor.rgb=mix(vec3(.20,.17,.125)*.55,tb*mix(1.,1.15-1.6*f,k),mix(.42,ra,k));sN=normalize(kNn+T*(fract(vU.x/P)-.5)*2.*ra*k);sR=.85;sAO=.5;
 }else if(md<3.5){
  float P=.29,f=(fract(vU.x/P)-.5)*P,w=fwidth(vU.x),k=1.-smoothstep(.05,.16,w),d=length(vec2(f,vU.y-.115)),o=1.-smoothstep(.068,.068+w,d),i=1.-smoothstep(.046,.046+w,d);
  float dr=1.-smoothstep(.0,w+.004,abs(vU.y-.055-(f*f)*4.)-.03);vec3 c=mix(vec3(.028),vec3(.105,.108,.108),max(o,dr));c*=1.-.3*i*o;diffuseColor.rgb=mix(vec3(.06),c,k)*(.8+.4*vnoise(vW.xz*6.));sR=.7;sAO=.85;
 }else if(md<4.5){
  float w=fwidth(vU.y),l=bar(mod(vU.y,.062)-.031,.007,max(w,.002));vec3 c=vec3(.062,.065,.068)*(.75+.5*vnoise(vW.xz*5.+vW.y*9.));c*=1.-.5*l*(1.-smoothstep(.02,.06,w));float pl=1.-smoothstep(.055,.055+w,vU.y);diffuseColor.rgb=mix(c,vec3(.42,.40,.35)*(.7+.5*vnoise(vW.xz*3.)),pl);sR=.7;
 }else{
  vec3 tb=timber(vU,seed);float g=bar(mod(vU.x,.24)-.12,.006,max(fwidth(vU.x),.002));diffuseColor.rgb=tb*1.1*(1.-.6*g);sR=.8;sAO=.6;
 }`,
});

const OV = 0.95, TH = 0.52;
/** 한옥 하나의 면을 out(pos, nor, uv, dat) 에 더한다. poly 는 네모, 좌표는 칸 기준 */
export function hanok(b, X, Z, out) {
  const p = b.poly.map(q => [q[0] - X, q[1] - Z]), h = b.h, seed = b.seed, L0 = Math.hypot(p[1][0] - p[0][0], p[1][1] - p[0][1]), L1 = Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]);
  const [i, a, w] = L0 >= L1 ? [0, L0 / 2, L1 / 2] : [1, L1 / 2, L0 / 2], q = p[i], r = p[(i + 1) % 4], dx = (r[0] - q[0]) / (a * 2), dz = (r[1] - q[1]) / (a * 2), nx = -dz, nz = dx, mx = (p[0][0] + p[2][0]) / 2, mz = (p[0][1] + p[2][1]) / 2;
  const at = (u, v, y) => [mx + dx * u + nx * v, y, mz + dz * u + nz * v], A = a + OV, W = w + OV, yE = h - 0.02, yR = h + 0.4 + w * 0.6, prof = t => yE + (yR - yE) * (t * 0.6 + t * t * 0.4);
  const push = (P, N, U, D) => { out.pos.push(...P); out.nor.push(...N); out.uv.push(...U); out.dat.push(...D); };
  const quad = (P, N, U, D) => { for (const k of [0, 1, 2, 0, 2, 3]) push(P[k], N[k] || N[0], U[k], D); };
  // 벽
  for (let e = 0; e < 4; e++) { const s = p[e], t = p[(e + 1) % 4], L = Math.hypot(t[0] - s[0], t[1] - s[1]), k = Math.max(1, Math.round(L / 2.4)); let ex = (t[1] - s[1]) / L, ez = -(t[0] - s[0]) / L; if (ex * (mx - s[0]) + ez * (mz - s[1]) > 0) { ex = -ex; ez = -ez; } const y1 = h + 0.35, o = e * 40; quad([[s[0], 0, s[1]], [t[0], 0, t[1]], [t[0], y1, t[1]], [s[0], y1, s[1]]], [[ex, 0, ez]], [[o, 0], [o + k, 0], [o + k, y1], [o, y1]], [0, seed, L / k, h]); }
  // 지붕. 긴 쪽 둘, 짧은 쪽 둘
  const lift = (s, t) => 0.42 * s ** 4 * (1 - t) ** 2, G = A - W * TH;
  const long = c => (s, t) => { const E = t <= TH ? A - W * t : G + 0.32; return at(E * s, c * W * (1 - t), prof(t) + lift(s, t) + (t > TH ? 0.1 * s ** 4 : 0)); }, short = c => (s, t) => at(c * (A - W * t), W * (1 - t) * s, prof(t) + lift(s, t));
  const norm = (f, s, t) => { const e = 0.02, u = f(Math.min(1, s + e), t), v = f(Math.max(-1, s - e), t), x = f(s, Math.min(1, t + e)), y = f(s, Math.max(0, t - e)), g = [u[0] - v[0], u[1] - v[1], u[2] - v[2]], k = [x[0] - y[0], x[1] - y[1], x[2] - y[2]], n = [g[1] * k[2] - g[2] * k[1], g[2] * k[0] - g[0] * k[2], g[0] * k[1] - g[1] * k[0]], l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1) || 1; return n.map(z => z / l); };
  const slope = Math.hypot(W, yR - yE), sheet = (f, T, S, ext) => { for (let j = 0; j < T.length - 1; j++) for (let k = 0; k < S; k++) { const s0 = -1 + (2 * k) / S, s1 = -1 + (2 * (k + 1)) / S, V = [[s0, T[j]], [s1, T[j]], [s1, T[j + 1]], [s0, T[j + 1]]]; quad(V.map(v => f(...v)), V.map(([s, t]) => norm(f, s, Math.min(t, T[T.length - 1] - 0.03))), V.map(([s, t]) => [ext(t) * s, (1 - t) * slope]), [1, seed, 0, 0]); } };
  const LO = [0, 0.13, 0.27, 0.4, TH], HI = [TH + 0.001, 0.7, 0.85, 1];
  for (const c of [1, -1]) {
    sheet(long(c), LO, 8, t => A - W * t); sheet(long(c), HI, 4, () => G + 0.32); sheet(short(c), LO, 6, t => W * (1 - t));
    // 합각: 짧은 쪽 위의 세모
    const y0 = prof(TH) - 0.1, g = W * (1 - TH); out.tri([at(c * (G + 0.02), -g, y0), at(c * (G + 0.02), g, y0), at(c * (G + 0.02), 0, yR - 0.05)], [dx * c, 0, dz * c], [[-g, 0], [g, 0], [0, yR - y0]], [5, seed, 0, 0]);
    // 처마 끝과 처마 밑
    for (const [f, E, S, wall] of [[long(c), A, 8, s => at(a * s, c * w, h + 0.06)], [short(c), W, 6, s => at(c * a, w * s, h + 0.06)]]) for (let k = 0; k < S; k++) {
      const s0 = -1 + (2 * k) / S, s1 = -1 + (2 * (k + 1)) / S, P0 = f(s0, 0), P1 = f(s1, 0), d = v => [v[0], v[1] - 0.19, v[2]], N = E === A && f(0, 0)[0] !== undefined && S === 8 ? [nx * c, 0, nz * c] : [dx * c, 0, dz * c];
      quad([d(P0), d(P1), P1, P0], [N], [[E * s0, 0], [E * s1, 0], [E * s1, 0.19], [E * s0, 0.19]], [3, seed, 0, 0]);
      quad([d(P0), d(P1), wall(s1), wall(s0)], [[N[0] * 0.2, -0.98, N[2] * 0.2]], [[E * s0, 1], [E * s1, 1], [E * s1, 0], [E * s0, 0]], [2, seed, 0, 0]);
    }
  }
  // 용마루, 내림마루, 추녀마루
  const beam = (P, Q, wd, ht) => { const ux = Q[0] - P[0], uz = Q[2] - P[2], l = Math.hypot(ux, uz) || 1, sx = (-uz / l) * wd, sz = (ux / l) * wd, D = [4, seed, 0, 0], c = (V, s, y) => [V[0] + sx * s, V[1] + y, V[2] + sz * s]; for (const s of [1, -1]) quad([c(P, s, -0.12), c(Q, s, -0.12), c(Q, s, ht), c(P, s, ht)], [[(sx * s) / wd, 0, (sz * s) / wd]], [[0, 0], [l, 0], [l, ht], [0, ht]], D); quad([c(P, -1, ht), c(Q, -1, ht), c(Q, 1, ht), c(P, 1, ht)], [[0, 1, 0]], [[0, 0.1], [l, 0.1], [l, 0.12], [0, 0.12]], D); for (const [V, k] of [[P, -1], [Q, 1]]) quad([c(V, -1, -0.12), c(V, 1, -0.12), c(V, 1, ht), c(V, -1, ht)], [[(ux / l) * k, 0, (uz / l) * k]], [[0, 0], [wd * 2, 0], [wd * 2, ht], [0, ht]], D); };
  const R = long(1); for (let k = 0; k < 4; k++) beam(R(-1 + k / 2, 1), R(-0.5 + k / 2, 1), 0.13, 0.34);
  for (const c of [1, -1]) { const f = long(c); for (const s of [-0.985, 0.985]) { beam(f(s, 0.985), f(s, 0.76), 0.1, 0.2); beam(f(s, 0.76), f(s, TH + 0.01), 0.1, 0.2); beam(f(s > 0 ? 1 : -1, TH - 0.01), f(s > 0 ? 1 : -1, 0.24), 0.09, 0.17); beam(f(s > 0 ? 1 : -1, 0.24), f(s > 0 ? 1 : -1, 0.03), 0.09, 0.15); } }
}
export const hanokBag = () => { const o = { pos: [], nor: [], uv: [], dat: [] }; o.tri = (P, N, U, D) => { for (const k of [0, 1, 2]) { o.pos.push(...P[k]); o.nor.push(...N); o.uv.push(...U[k]); o.dat.push(...D); } }; return o; };
export function hanokGeo(o) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", o.pos, 3], ["normal", o.nor, 3], ["aUv", o.uv, 2], ["aDat", o.dat, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s)); return g; }
