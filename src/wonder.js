import * as THREE from "three";
import { Builder, hash, pointInPoly } from "./util.js";
import { Steps } from "./kit/steps.js";
import { U, glowMat } from "./materials.js";
import { solidMat } from "./kit/core.js";
import { person, warm } from "./kit/people.js";
import { mat, put, F } from "./kit/board.js";
import { thing } from "./kit/things.js";
import { harubang } from "./kit/city.js";

const mesh = b => { const m = new THREE.Mesh(b.geometry(), solidMat); m.castShadow = m.receiveShadow = true; return m; };
const V = new THREE.Vector3();
const glow = (x, y, z, col, size) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([x, y, z], 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("aData", new THREE.Float32BufferAttribute([size, 0], 2)); const p = new THREE.Points(g, glowMat); p.renderOrder = 6; return p; };

/* ---------- 꺼지지 않는 불꽃놀이 ---------- */
const SHELLS = 12, RAY = 170, TAIL = 5, SPARK = RAY * TAIL, LIFE = 30;
const FIRE = [["#ff9d4a", "#ffe2a8"], ["#7fd0ff", "#e8f7ff"], ["#ff6f8d", "#ffd0c4"], ["#ffd76a", "#fff3c8"], ["#8df0c0", "#effff4"], ["#c9a6ff", "#fbeaff"]];
export class Fireworks {
  constructor() {
    const n = SHELLS * SPARK, dir = new Float32Array(n * 3), a = new Float32Array(n * 3), pos = new Float32Array(n * 3);
    for (let s = 0; s < SHELLS; s++) {
      const kind = s % 4;
      for (let i = 0; i < RAY; i++) for (let e = 0; e < TAIL; e++) {
        const k = (s * RAY + i) * TAIL + e, g = i * 2.39996, y = 1 - (2 * (i + 0.5)) / RAY, r = Math.sqrt(1 - y * y), j = (0.93 + hash("f", s, i) * 0.1) * (1 - e * 0.045);
        const inner = kind === 1 && i % 3 === 0 ? 0.48 : kind === 3 ? 0.35 + 0.65 * Math.sqrt(hash("fr", s, i)) : 1;
        dir.set(kind === 2 && i % 4 ? [Math.cos(g) * j, Math.sin(g) * 0.34 * j, Math.sin(g) * j * 0.94] : [Math.cos(g) * r * j * inner, y * j * inner, Math.sin(g) * r * j * inner], k * 3);
        a.set([s, hash("fk", s, i), (inner < 0.6 ? 1 : 0) + e * 2], k * 3);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("aDir", new THREE.BufferAttribute(dir, 3)); g.setAttribute("aK", new THREE.BufferAttribute(a, 3));
    this.c = Array.from({ length: SHELLS }, () => new THREE.Vector4()); this.age = new Float32Array(SHELLS).fill(-1); this.col = []; for (let s = 0; s < SHELLS; s++) { const q = FIRE[(s * 5) % FIRE.length]; this.col.push(new THREE.Color(q[0]), new THREE.Color(q[1])); }
    this.m = new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: this.c }, uAge: { value: this.age }, uCol: { value: this.col }, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aDir,aK;uniform vec4 uC[${SHELLS}];uniform float uAge[${SHELLS}];uniform vec3 uCol[${SHELLS * 2}];uniform float uTime,uA;varying vec3 vC;varying float vA;
void main(){int s=int(aK.x+.5);float t=uAge[s];float tl=floor(aK.z*.5+.01),in2=aK.z-tl*2.;vec3 p=uC[s].xyz;float R=uC[s].w;float a=0.;
 if(t<0.){vC=vec3(0.);vA=0.;gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=0.;return;}
 if(t<1.8){ // 올라가는 꼬리
  float q=t/1.8;float k=aK.y;p.y=mix(4.,uC[s].y,1.-pow(1.-q,2.2))-k*k*16.*(1.-q*.7);p.xz+=vec2(sin(k*50.),cos(k*71.))*.35*k;a=step(aK.y,.5)*(1.-k*1.9)*.8;vC=vec3(1.,.78,.5);
 }else{
  float q=t-1.8;float o=1.-exp(-q*1.75);p+=aDir*R*o;p.y-=(1.-exp(-q*.4))*R*.1+max(0.,q-15.)*max(0.,q-15.)*.05*(.4+aK.y);
  a=(.55+.45*sin(uTime*(1.2+aK.y*3.)+aK.y*60.))*smoothstep(0.,.12,q)*(1.-smoothstep(15.+aK.y*6.,20.+aK.y*8.,q));a+=exp(-q*3.5)*1.6;a*=pow(.62,tl);
  vC=mix(uCol[s*2],uCol[s*2+1],clamp(in2+exp(-q*2.)*.8-tl*.12,0.,1.));
 }
 vA=a*uA;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=clamp(1050./max(-m.z,1.)*(1.-tl*.1),3.2,15.);}`,
      fragmentShader: `varying vec3 vC;varying float vA;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)*vA;gl_FragColor=vec4(vC*a*4.2,1.);}` });
    this.o = new THREE.Points(g, this.m); this.o.frustumCulled = false; this.o.visible = false; this.o.renderOrder = 6; this.n = 0; this.next = 0;
  }
  update(t, dt, on, a, ground) {
    const u = this.m.uniforms.uA; u.value += ((on && a ? 1 : 0) - u.value) * Math.min(1, dt * 0.4); this.o.visible = u.value > 0.02;
    if (!this.o.visible) { this.age.fill(-1); this.n = 0; return 0; }
    for (let s = 0; s < SHELLS; s++) if (this.age[s] >= 0 && (this.age[s] += dt) > LIFE) this.age[s] = -1;
    if (on && a && t > this.next) {
      const s = this.age.findIndex(v => v < 0); this.next = t + (this.n < 3 ? 1.1 : 1.6 + hash("fn", this.n) * 2.4);
      if (s >= 0) { const q = this.n++, w = (hash("fw", q) - 0.5) * 130, d = hash("fd", q) * 60; this.c[s].set(a.x + a.ux * d - a.uz * w, 52 + hash("fy", q) * 46, a.z + a.uz * d + a.ux * w, 25 + hash("fs", q) * 24); this.age[s] = 0; }
    }
    void ground; return u.value;
  }
  seen(see) { return this.m.uniforms.uA.value > 0.4 && this.c.some((c, s) => this.age[s] > 2.3 && this.age[s] < 21 && see(c.x, c.y, c.z, 420)); }
}

/* ---------- 돌아오는 종이비행기 ---------- */
function planeGeo() {
  const b = new Builder(); b.m(-1, 0.9); const nose = [0, 0, 0.2], tl = [-0.105, 0.028, -0.15], tr = [0.105, 0.028, -0.15], cl = [-0.012, 0.004, -0.15], cr = [0.012, 0.004, -0.15], k = [0, -0.062, -0.14], w = [0.8, 0.79, 0.74], w2 = [0.68, 0.68, 0.65];
  const nrm = (a, c, d) => { const u = a.map((v, i) => c[i] - v), q = a.map((v, i) => d[i] - v), n = [u[1] * q[2] - u[2] * q[1], u[2] * q[0] - u[0] * q[2], u[0] * q[1] - u[1] * q[0]], l = Math.hypot(...n) || 1, f = n[1] < 0 ? -1 : 1; return n.map(v => (v / l) * f); };
  for (const [A, B, C, col] of [[nose, cl, tl, w], [nose, tr, cr, w], [nose, k, cl, w2], [nose, cr, k, w2]]) b.tri(A, B, C, nrm(A, B, C), col, 0.05);
  // 공책 줄
  for (const q of [-1, 1]) for (let i = 1; i < 6; i++) { const u = 0.02 + i * 0.013, z0 = 0.2 - (u / 0.105) * 0.35, y = i * 0.0035 + 0.004; b.tri([q * u, y, z0 + 0.005], [q * (u + 0.0016), y, z0 - 0.002], [q * u, y, -0.149], [0, 1, 0], [0.25, 0.42, 0.62], 0); }
  return b.geometry();
}
const FLOCK = 90;
export class Planes {
  constructor() { this.o = new THREE.Group(); this.o.visible = false; const g = planeGeo(); for (let i = 0; i < FLOCK; i++) { const m = new THREE.Mesh(g, solidMat); m.castShadow = true; m.frustumCulled = true; m.scale.setScalar(2.7 + hash("ps", i) * 1.4); m.rotation.order = "YXZ"; m.userData = { off: hash("po", i), o: hash("pl", i) - 0.5, h: hash("ph", i), k: hash("pk", i) }; this.o.add(m); } this.k = 0; }
  update(t, dt, on, a, p) {
    this.k += ((on && a ? 1 : 0) - this.k) * Math.min(1, dt * 0.5); this.o.visible = this.k > 0.02; if (!this.o.visible || !a) return;
    const L = 96; for (const m of this.o.children) {
      const u = m.userData, v = 3 + u.k * 1.5, s = (((u.off * L + t * v) % L) + L) % L - L / 2, w = Math.max(7, Math.min(15, a.w)), f1 = 0.23 + u.k * 0.16, f2 = 0.5 + u.h * 0.3, p1 = u.k * 40, side = u.o * w + Math.sin(t * f1 + p1) * 2.1, dv = Math.cos(t * f1 + p1) * f1 * 2.1, h = 1.6 + u.h * u.h * 8 + Math.sin(t * f2 + p1) * 0.45, dh = Math.cos(t * f2 + p1) * f2 * 0.45;
      const edge = Math.min(1, (L / 2 - Math.abs(s)) / 14); m.position.set(a.x + a.ux * s - a.uz * side, h + (1 - edge) * 16, a.z + a.uz * s + a.ux * side);
      m.rotation.set(-dh / v, Math.atan2(a.ux * v - a.uz * dv, a.uz * v + a.ux * dv), -dv * 0.55 + Math.sin(t * 2.1 + p1) * 0.05); const near = Math.hypot(m.position.x - p.x, m.position.y - 1.6, m.position.z - p.z); m.visible = u.off < this.k * 1.05 && near > 1.5; m.scale.setScalar((2.7 + u.k * 1.4) * Math.min(1, (near - 1.4) / 2.4));
    }
  }
  seen(see) { return this.k > 0.5 && this.o.children.filter(m => see(m.position.x, m.position.y, m.position.z, 40)).length > 3; }
}

/* ---------- 손 흔드는 창문 ---------- */
const winMat = new THREE.ShaderMaterial({ uniforms: { ...U, uOn: { value: 1 }, uWave: { value: 0 } },
  vertexShader: `varying vec2 vP;varying vec3 vE;void main(){vP=position.xy;vec4 w=modelMatrix*vec4(position,1.);vec3 e=cameraPosition-w.xyz;vE=vec3(dot(e,normalize(modelMatrix[0].xyz)),dot(e,normalize(modelMatrix[1].xyz)),dot(e,normalize(modelMatrix[2].xyz)));gl_Position=projectionMatrix*viewMatrix*w;}`,
  fragmentShader: `varying vec2 vP;varying vec3 vE;uniform float uTime,uNight,uOn,uWave;
float cap(vec2 p,vec2 a,vec2 b,float r0,float r1){vec2 q=p-a,d=b-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r0,r1,h);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(fract(sin(i*12.9)*43758.),fract(sin((i+1.)*12.9)*43758.),f);}
void main(){vec2 p=vP;vec3 e=normalize(vE);vec2 sl=-e.xy/max(e.z,.25);
 vec2 b=p+sl*2.6;vec3 c=vec3(1.,.66,.36)*(.55+.45*smoothstep(-1.6,.9,b.y));c*=.92+.08*step(.5,fract(b.x*5.));
 float lamp=length((b-vec2(.15,1.02))*vec2(1.,1.5));c+=vec3(1.,.8,.52)*exp(-lamp*2.6)*1.5;c=mix(c,vec3(1.,.9,.72)*2.4,smoothstep(.2,.17,lamp));
 vec2 s=abs(b-vec2(-.72,-.18));if(max(s.x-.24,s.y-.34)<0.)c*=vec3(.55,.42,.36);if(max(s.x-.2,s.y-.3)<0.)c=vec3(.5,.62,.6)*.7; // 벽에 걸린 액자
 vec2 f=p+sl*.55-vec2(.04,-.02);float sway=sin(uTime*1.1)*.012*uWave;f.x-=sway;
 float a=1.12+sin(uTime*7.2)*.42;vec2 sh=vec2(.2,-.14),el=vec2(.37,-.06),wr=el+vec2(cos(a),sin(a))*.25,hd=wr+vec2(cos(a),sin(a))*.07;
 vec2 el0=vec2(.29,-.4),wr0=vec2(.27,-.66);el=mix(el0,el,uWave);wr=mix(wr0,wr,uWave);hd=mix(wr0-vec2(0.,.06),hd,uWave);
 float d=length((f-vec2(0.,.2))*vec2(1.,.86))-.112;d=min(d,length((f-vec2(0.,.235))*vec2(.98,.96))-.128);d=min(d,cap(f,vec2(0.,.06),vec2(0.,-.02),.05,.06));d=min(d,cap(f,vec2(-.15,-.13),vec2(.15,-.13),.085,.085));d=min(d,cap(f,vec2(0.,-.2),vec2(0.,-.95),.2,.23));
 d=min(d,cap(f,vec2(-.2,-.14),vec2(-.27,-.6),.062,.05));d=min(d,cap(f,sh,el,.062,.05));d=min(d,cap(f,el,wr,.05,.037));d=min(d,length(hd-f)-.052);
 float px=fwidth(d);float rim=smoothstep(.05,.0,-d)*.35;c=mix(c,vec3(.11,.055,.035)+vec3(1.,.6,.3)*rim*.5,smoothstep(px,-px,d));
 for(int i=0;i<2;i++){float sd=i==0?-1.:1.;float x=(p.x*sd-.5)/.36;float w=.5+.5*n1(p.y*1.2+3.*sd)*.12;if(p.x*sd>w){float fo=.5+.5*sin(p.x*62.+n1(p.y*2.)*2.);c=vec3(1.,.82,.6)*(.42+.3*fo)*(.75+.25*smoothstep(-.8,.7,p.y));}}
 vec2 w=abs(p);float fr=max(w.x-.86,w.y-.76);
 c*=1.-.9*smoothstep(-.012,.0,fr);
 float mull=abs(p.x)-.022;c=mix(vec3(.035,.037,.04),c,smoothstep(-.004,.004,mull));
 gl_FragColor=vec4(mix(vec3(.02,.026,.034),c*1.5,uOn)*(.35+.65*uNight),1.);}` });
export class Window {
  constructor() {
    this.o = new THREE.Group(); this.o.visible = false; const p = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 1.52), winMat); p.position.z = 0.03; this.o.add(p);
    const b = new Builder(); b.m(-1, 1.35); for (const q of [-1, 1]) { b.box(q * 0.89, -0.8, 0.02, 0.07, 1.6, 0.12, "#3a3f41"); b.box(0, q * 0.79 - 0.035, 0.02, 1.85, 0.07, 0.12, "#3a3f41"); } b.m(-1, 0.8); b.box(0, -0.9, 0.09, 2.0, 0.06, 0.26, "#8f8d86"); this.o.add(mesh(b));
    // 창턱의 화분
    const c = new Builder(); c.m(-1, 0.8); for (const x of [-0.62, 0.66]) { c.cyl(x, -0.84, 0.14, 0.05, 0.068, 0.11, "#96532f", 0, 14); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.03 + (i % 3) * 0.02; c.tube([x, -0.73, 0.14], [x + Math.cos(a) * r * 1.6, -0.6 + (i % 4) * 0.03, 0.14 + Math.sin(a) * r], 0.007, "#2f5a34", 0, 5, 0.002); } } this.o.add(mesh(c));
    this.o.scale.set(1.11, 0.9, 1); this.g = glow(0, 0, 0.35, [1, 0.62, 0.3], 1.7); this.o.add(this.g); this.a = null; this.blink = -9; this.wave = 0; this.next = 0;
  }
  /** 길에서 올려다보이는 벽을 고른다. */
  find(world, p) {
    let best = null; for (const c of world.cellsNear(p.x, p.z, 60)) for (const b of c.cell.buildings) {
      if (b.h < 9.5) continue; const P = b.poly, n = P.length; for (let i = 0; i < n; i++) {
        const [ax, az] = P[i], [bx, bz] = P[(i + 1) % n], l = Math.hypot(bx - ax, bz - az); if (l < 4.5) continue; let nx = (bz - az) / l, nz = -(bx - ax) / l; const ww = b.style === 0 ? 2.8 : b.style === 1 ? 3.9 : 1.75, bays = Math.max(1, Math.round(l / ww)), fl = b.h >= 12.8 && hash(b.id, "win") > 0.5 ? 3 : 2, bay = Array.from({ length: bays }, (_, k) => k).filter(k => hash(b.id, i, k, fl, "ac") > 0.2).sort((p, q) => Math.abs(p + 0.5 - bays / 2) - Math.abs(q + 0.5 - bays / 2))[0] ?? 0, at = (bay + 0.5) / bays, mx = ax + (bx - ax) * at, mz = az + (bz - az) * at; if (pointInPoly(mx + nx * 0.3, mz + nz * 0.3, P)) { nx = -nx; nz = -nz; }
        const x = mx + c.offX, z = mz + c.offZ, dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 13 || d > 52) continue; const f = (dx * nx + dz * nz) / d; if (f < 0.35) continue; if (world.inside(x + nx * 2.5, z + nz * 2.5) || world.clear(x + nx * 1.2, z + nz * 1.2, dx / d, dz / d, d) < d - 3) continue;
        const front = -(dx * p.fx + dz * p.fz) / d, s = front * 1.6 + f - Math.abs(d - 22) * 0.03 - (world.leafy(x, z, p.x, p.z) ? 1.6 : 0) - (world.leafy(x, z, x + nx * 9, z + nz * 9, 3.4) ? 1.2 : 0) - (b.style === 0 ? 0 : 0.9); if (!best || s > best.s) best = { x: x + nx * 0.06, z: z + nz * 0.06, nx, nz, s, y: 3.2 * fl + (b.style === 0 ? 1.625 : 1.75) };
      }
    }
    return best;
  }
  update(t, dt, on, world, p) {
    if (!on) { this.o.visible = false; this.a = null; return; }
    if (!this.a || Math.hypot(this.a.x - p.x, this.a.z - p.z) > 75) { if (t < this.next) return; this.next = t + 1; this.a = this.find(world, p); if (!this.a) { this.o.visible = false; return; } this.o.position.set(this.a.x, this.a.y, this.a.z); this.o.rotation.y = Math.atan2(this.a.nx, this.a.nz); this.o.updateMatrixWorld(true); }
    this.o.visible = true; const a = this.a, d = Math.hypot(a.x - p.x, a.z - p.z), face = ((a.x - p.x) * p.fx + (a.z - p.z) * p.fz) / d, off = t - this.blink, cyc = t % 5.4 < 3.4; this.wave += ((d < 46 && face > 0.4 && (cyc || (off > 1.6 && off < 7)) ? 1 : 0) - this.wave) * Math.min(1, dt * 5);
    const lit = off > 0.35 && off < 1.5 ? 0 : 1; winMat.uniforms.uOn.value += (lit - winMat.uniforms.uOn.value) * Math.min(1, dt * 16); winMat.uniforms.uWave.value = this.wave; this.g.visible = winMat.uniforms.uOn.value > 0.5;
  }
  seen(see, cam) { if (!this.o.visible) return false; V.set(cam.position.x - this.a.x, 0, cam.position.z - this.a.z).normalize(); return V.x * this.a.nx + V.z * this.a.nz > 0.2 && see(this.a.x, this.a.y, this.a.z, 60); }
}

/* ---------- 붕어빵 수레 ---------- */
export const BAKER = { coat: "#4b4f3a", pants: "#2a2c2e", hair: "#3b3732", hat: "#2d2f31", hood: false, long: 0.84, arms: "hold", skin: "#b48b6e", old: true, lap: "#b9b4a6" };
/** 돌하르방. 안 보고 있을 때만 이쪽으로 돌아선다. */
export class Stones {
  constructor() { this.o = new THREE.Group(); const b = new Builder(); harubang(b, 0, 0, 0, 0, 1); for (let i = 0; i < 4; i++) { const m = mesh(b); m.visible = false; this.o.add(m); } this.look = 0; this.yaw = new Map(); }
  update(dt, world, p) {
    if ((this.look -= dt) < 0) { this.look = 0.6; const l = []; for (const c of world.cellsNear(p.x, p.z, 80)) for (const s of c.cell.props) if (s.kind === "stone") { const x = s.x + c.offX, z = s.z + c.offZ, d = Math.hypot(x - p.x, z - p.z); if (d < 90) l.push({ x, z, d, s, id: `${Math.round(x)},${Math.round(z)}` }); } l.sort((a, b) => a.d - b.d); this.at = l.slice(0, 4); this.o.children.forEach((m, i) => { const q = this.at[i]; m.visible = !!q; if (q) { m.position.set(q.x, 0.16, q.z); if (!this.yaw.has(q.id)) this.yaw.set(q.id, Math.atan2(q.s.nx, q.s.nz)); m.rotation.y = this.yaw.get(q.id); } }); }
    (this.at || []).forEach((q, i) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1; if ((dx * p.fx + dz * p.fz) / d < 0.3 && d > 1.5) { const y = Math.atan2(-dx, -dz); this.yaw.set(q.id, y); this.o.children[i].rotation.y = y; } });
  }
}
/** 밤 숲과 풀밭의 반딧불이. 가까이 가면 조금 흩어진다. */
export class Fireflies {
  constructor() {
    const n = 120, g = new THREE.BufferGeometry(), c = new Float32Array(n * 3), F = (a, k) => new THREE.BufferAttribute(a, k); for (let i = 0; i < n; i++) c.set(i % 5 ? [0.62, 1, 0.22] : [0.95, 0.9, 0.35], i * 3);
    g.setAttribute("position", F(new Float32Array(n * 3).fill(-50), 3)); g.setAttribute("color", F(c, 3)); g.setAttribute("aData", F(new Float32Array(n * 2), 2));
    this.o = new THREE.Points(g, glowMat); this.o.frustumCulled = false; this.o.renderOrder = 7; this.o.visible = false; this.l = Array.from({ length: n }, (_, i) => ({ on: 0, x: 0, z: 0, k: hash("ff", i), r: hash("fr", i) })); this.next = 0;
  }
  update(t, dt, on, world, p) {
    const L = this.l, P = this.o.geometry.attributes.position, A = this.o.geometry.attributes.aData; let any = false;
    for (let q = 0; q < 3; q++) { const f = L[(this.next = (this.next + 1) % L.length)]; if (f.on && Math.hypot(f.x - p.x, f.z - p.z) > 29) f.on = 0; if (!f.on && on) { const a = Math.random() * 6.283, d = 4 + Math.random() * 21, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (world.green(x, z)) Object.assign(f, { on: 1, x, z, a: 0 }); } }
    L.forEach((f, i) => {
      if (!f.on) { if (A.getX(i)) { A.setXY(i, 0, 0); P.setY(i, -50); } return; } any = true; f.a += ((on ? 1 : 0) - f.a) * Math.min(1, dt * 0.7); if (!on && f.a < 0.02) f.on = 0;
      const w = t * (0.16 + f.k * 0.2) + f.r * 40, dx = f.x - p.x, dz = f.z - p.z, d = Math.hypot(dx, dz) || 1; if (d < 3) { f.x += (dx / d) * dt * 1.1; f.z += (dz / d) * dt * 1.1; }
      const b = Math.max(0, Math.sin(t * (0.7 + f.k * 0.6) + f.r * 20)) ** 1.6; P.setXYZ(i, f.x + Math.sin(w) * 1.5 + Math.sin(w * 2.7) * 0.4, 0.5 + f.k * 1.7 + Math.sin(w * 1.9) * 0.35, f.z + Math.cos(w * 0.9) * 1.5); A.setXY(i, 0.8 * b * f.a, 0);
    });
    this.o.visible = any; P.needsUpdate = A.needsUpdate = true;
  }
}
/** 운동장의 공. 아무도 없을 때 혼자 구르고, 차면 굴러갔다가 잠시 뒤 발밑으로 돌아온다. */
export class Ball {
  constructor() {
    const b = new Builder().m(-1, 0.62), g = new THREE.IcosahedronGeometry(1, 13), q = g.attributes.position, A = new THREE.IcosahedronGeometry(1, 0).attributes.position, dirs = []; for (let i = 0; i < A.count; i++) { V.fromBufferAttribute(A, i).normalize(); if (!dirs.some(d => d.distanceTo(V) < 0.1)) dirs.push(V.clone()); }
    for (let i = 0; i < q.count; i += 3) { const T = [0, 1, 2].map(k => new THREE.Vector3().fromBufferAttribute(q, i + k).normalize()), m = T[0].clone().add(T[1]).add(T[2]).normalize(), dark = dirs.some(d => d.dot(m) > 0.93), c = dark ? [0.03, 0.031, 0.034] : [0.55, 0.53, 0.47]; for (const v of T) { b.pos.push(v.x * 0.11, v.y * 0.11, v.z * 0.11); b.nor.push(v.x, v.y, v.z); b.col.push(...c); b.emi.push(0); } }
    this.o = mesh(b); this.o.visible = false; this.at = null; this.v = new THREE.Vector3(); this.wait = 0; this.look = 0; this.kicked = false; this.ax = new THREE.Vector3(); this.qt = new THREE.Quaternion();
  }
  update(t, dt, world, p) {
    if ((this.look -= dt) < 0) {
      this.look = 1; let best = null; for (const c of world.cellsNear(p.x, p.z, 95)) for (const f of c.cell.props) if (f.kind === "field") { const x = f.x + c.offX, z = f.z + c.offZ, d = Math.hypot(x - p.x, z - p.z); if (d < 95 && (!best || d < best.d)) best = { x, z, d, f, id: f.r }; }
      if (!best) { this.at = null; this.o.visible = false; } else if (this.at?.id !== best.id) { const { f } = best, a = (f.r - 0.5) * f.w * 0.5, s = (hash(f.r) - 0.5) * f.h * 0.5; this.at = best; this.v.set(0, 0, 0); this.kicked = false; this.o.position.set(best.x + f.nz * a + f.nx * s, 0.12, best.z - f.nx * a + f.nz * s); this.o.visible = true; }
    }
    if (!this.at || dt <= 0) return; const o = this.o.position, v = this.v, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1e-3, sp = this.px === undefined ? 0 : Math.min(8, Math.hypot(p.x - this.px, p.z - this.pz) / dt); this.px = p.x; this.pz = p.z;
    if (d < 0.6 && o.y < 0.7 && sp > 0.4) { const k = 2.4 + sp * 1.55; v.set((dx / d) * k, 1.1 + sp * 0.42, (dz / d) * k); this.kicked = true; this.back = false; this.wait = 0; this.onKick?.(sp); }
    if (this.back) { const k = Math.min(3.4, Math.max(0, d - 1.3) * 1.3); v.x += (-(dx / d) * k - v.x) * Math.min(1, dt * 2.2); v.z += (-(dz / d) * k - v.z) * Math.min(1, dt * 2.2); if (d < 1.55) { this.back = this.kicked = false; this.onBack?.(); } }
    else if (!this.kicked && d > 8) { const a = t * 0.13 + this.at.id * 9, k = 0.95 * Math.max(0, Math.sin(t * 0.23 + 1)); v.x += (Math.cos(a) * k - (o.x - this.at.x) * 0.02 - v.x) * Math.min(1, dt); v.z += (Math.sin(a) * k - (o.z - this.at.z) * 0.02 - v.z) * Math.min(1, dt); }
    const air = o.y > 0.13 || v.y > 0, h = Math.hypot(v.x, v.z), f = air ? 0.12 : 0.62; if (h > 0) { const n = Math.max(0, h - (air ? 0 : 0.35 * dt)) * Math.exp(-f * dt) / h; v.x *= n; v.z *= n; }
    v.y -= 9.8 * dt; let nx = o.x + v.x * dt, nz = o.z + v.z * dt; if (h > 0.05 && world.inside(nx + (v.x / h) * 0.15, nz + (v.z / h) * 0.15)) { v.x *= -0.45; v.z *= -0.45; nx = o.x; nz = o.z; }
    o.y += v.y * dt; if (o.y < 0.12) { o.y = 0.12; v.y = v.y < -1.1 ? -v.y * 0.5 : 0; }
    this.ax.set(nz - o.z, 0, o.x - nx); const s = this.ax.length(); if (s > 1e-5) { this.o.quaternion.premultiply(this.qt.setFromAxisAngle(this.ax.divideScalar(s), s / 0.11)); } o.x = nx; o.z = nz;
    if (this.kicked && !this.back) { if (h < 0.25 && !air) { if ((this.wait += dt) > 2.6 && d > 2.5) this.back = true; } else this.wait = 0; }
  }
}
export class Cart {
  constructor() {
    const g = (this.o = new THREE.Group()), b = new Builder(); g.visible = false;
    // 몸체: 스테인리스 상자와 바퀴
    b.m(-1, 1.32); b.box(0, 0.42, 0, 1.7, 0.42, 0.78, "#a9adac"); b.box(0, 0.84, 0, 1.84, 0.045, 0.92, "#c3c7c5"); b.m(-1, 0.6); b.box(0, 0.46, 0.394, 1.62, 0.34, 0.008, "#b23a22"); for (const q of [-1, 1]) { b.m(-1, 1.3); b.tube([q * 0.62, 0.1, 0.3], [q * 0.62, 0.42, 0.3], 0.02, "#6b7072"); b.tube([q * 0.62, 0.1, -0.3], [q * 0.62, 0.42, -0.3], 0.02, "#6b7072"); b.m(-1, 0.8); b.ring(q * 0.62, 0.1, 0.3, 0.075, 0.025, [1, 0], "#1a1b1c", 0, 20, 8); b.ring(q * 0.62, 0.1, -0.3, 0.075, 0.025, [1, 0], "#1a1b1c", 0, 20, 8); }
    b.m(-1, 1.3); for (const x of [-0.86, 0.86]) for (const z of [-0.4, 0.4]) b.tube([x, 0.86, z], [x, 2.12, z], 0.016, "#8d9294");
    // 천막: 줄무늬 지붕과 물결 드림
    b.m(-1, 0.82); const N = 14, W = 2.16, sag = u => 0.05 * Math.sin(u * Math.PI); for (let i = 0; i < N; i++) { const x0 = -W / 2 + (i / N) * W, x1 = x0 + W / N, col = i % 2 ? "#e9e3d2" : "#b8371f", y = 2.1; b.quad([x0, y + 0.0, 0.72], [x1, y, 0.72], [x1, y + 0.3 - sag(0.5), 0], [x0, y + 0.3 - sag(0.5), 0], [0, 0.9, 0.42], hexc(col), 0.02); b.quad([x0, y + 0.3 - sag(0.5), 0], [x1, y + 0.3 - sag(0.5), 0], [x1, y, -0.62], [x0, y, -0.62], [0, 0.9, -0.42], hexc(col), 0.02); b.quad([x0, y - 0.15, 0.73], [x1, y - 0.15, 0.73], [x1, y, 0.72], [x0, y, 0.72], [0, 0, 1], hexc(col), 0.02); b.tri([x0, y - 0.15, 0.73], [(x0 + x1) / 2, y - 0.205, 0.732], [x1, y - 0.15, 0.73], [0, 0, 1], hexc(col), 0.02); }
    // 구이 틀
    b.m(-1, 0.5); b.box(0.28, 0.885, 0.02, 0.92, 0.07, 0.56, "#1d1e1f"); for (let i = 0; i < 6; i++) for (const z of [-0.1, 0.15]) { b.m(-1, 1.1); b.box(-0.1 + i * 0.15, 0.955, z, 0.13, 0.022, 0.21, "#2c2d2e"); b.m(-1, 0.9); b.box(-0.1 + i * 0.15, 0.96, z + 0.15, 0.016, 0.016, 0.1, "#5a3a22"); }
    // 반죽 주전자, 팥 통, 종이봉투
    b.m(-1, 1.25); b.cyl(-0.62, 0.885, -0.18, 0.1, 0.085, 0.18, "#c8a94e", 0, 20); b.tube([-0.53, 0.95, -0.18], [-0.42, 1.07, -0.18], 0.018, "#c8a94e", 0, 8, 0.01); b.cyl(-0.33, 0.885, -0.2, 0.09, 0.095, 0.13, "#b7bbba", 0, 20); b.m(-1, 0.9); b.cyl(-0.33, 1.005, -0.2, 0.082, 0.06, 0.022, "#4a1f18", 0, 16); b.m(-1, 0.95); for (let i = 0; i < 5; i++) b.box(-0.74 + i * 0.012, 0.885 + i * 0.004, 0.2, 0.012, 0.2, 0.15, "#c9a877", 0, 0.1);
    // 식힘망
    b.m(-1, 1.3); for (let i = 0; i < 9; i++) b.tube([-0.52 + i * 0.045, 0.99, 0.04], [-0.52 + i * 0.045, 0.99, 0.4], 0.004, "#a9adac"); for (const z of [0.04, 0.4]) b.tube([-0.53, 0.99, z], [-0.15, 0.99, z], 0.006, "#a9adac"); for (const [x, z] of [[-0.53, 0.04], [-0.15, 0.04], [-0.53, 0.4], [-0.15, 0.4]]) b.tube([x, 0.885, z], [x, 0.99, z], 0.005, "#a9adac");
    b.m(-1, 0.3); b.cyl(0, 1.93, 0.1, 0.03, 0.045, 0.09, "#fff0cc", 7, 14); b.m(-1, 0.8); b.tube([0, 2.02, 0.1], [0, 2.32, 0.02], 0.004, "#151515");
    g.add(mesh(b)); this.fish = new THREE.Group(); g.add(this.fish);
    const s = mat("bung", 900, 250, (c, w, h) => { c.fillStyle = "#b8371f"; c.fillRect(0, 0, w, h); c.fillStyle = "#f6edd6"; c.textAlign = "center"; c.font = F(400, 138, "Black Han Sans"); c.fillText("붕어빵", 300, 134); c.font = F(700, 50); c.fillStyle = "#ffd98a"; c.fillText("셋에 천 원", 700, 92); c.fillStyle = "#f6edd6"; c.fillText("오늘은 그냥", 700, 164); }, 0.55);
    put(g, s, 0, 0.63, 0.402, 1.2, 0.333, 0, 1);
    g.add(glow(0, 1.98, 0.1, [1, 0.72, 0.4], 1.5));
    // 김
    const n = 26, p = new Float32Array(n * 3), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) k.set([i / n, hash("st", i)], i * 2); const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(p, 3)); sg.setAttribute("aK", new THREE.BufferAttribute(k, 2));
    this.steam = new THREE.Points(sg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: `attribute vec2 aK;uniform float uTime;varying float vA;varying float vR;void main(){float t=fract(uTime*.16+aK.x);vec3 p=vec3((aK.y-.5)*.8+.24+sin(uTime*.8+aK.x*30.)*.1*t,.98+t*1.05,(fract(aK.y*7.)-.5)*.3-t*.12);vR=aK.y*6.28;vA=smoothstep(0.,.15,t)*(1.-t)*(1.-t);vec4 m=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=min((.16+t*.5)*820./max(-m.z,.4),420.);}`,
      fragmentShader: `varying float vA;varying float vR;void main(){vec2 q=gl_PointCoord-.5;float d=length(q)*2.;float a=smoothstep(1.,.1,d);float n=.75+.25*sin(q.x*9.+vR)*cos(q.y*8.-vR);gl_FragColor=vec4(vec3(1.,.86,.68)*.55,a*n*vA*.2);}` })); this.steam.frustumCulled = false; this.steam.renderOrder = 7; g.add(this.steam);
    this.man = null; this.a = null;
  }
  /** 식힘망에 세워 둔 붕어빵과 틀에서 굽고 있는 것 */
  bake() { for (let i = 0; i < 7; i++) { const f = thing("bungeo"); f.position.set(-0.5 + i * 0.052, 1.0, 0.2 + (i % 2) * 0.03); f.rotation.set(-0.12, Math.PI / 2 + 0.1, 0); this.fish.add(f); } for (const [i, z] of [[0, 0.15], [1, 0.15], [3, -0.1], [4, 0.15]]) { const f = thing("bungeo"); f.position.set(-0.1 + i * 0.15, 0.984, z - 0.045); f.rotation.set(Math.PI / 2, 0, 1.57); this.fish.add(f); } }
  update(on, a, world, make) {
    if (!on || !a) { if (this.o.visible) { this.o.visible = false; world.dyn = world.dyn.filter(l => l !== this.l && l !== this.l2); world.dirty = true; } this.a = null; return; }
    if (this.a !== a) {
      // 인도 쪽 빈자리를 찾아 길을 보고 선다.
      this.a = a; let sx = -a.uz, sz = a.ux, ok = false; this.x = a.x + sx * 2.4; this.z = a.z + sz * 2.4;
      for (const r of [1.9, 1.35]) for (const k of [0, 7, -7, 14, -14, 21, -21]) for (const w of [a.w / 2 + 1.5, a.w / 2 - 1.2, a.w / 2 + 3]) for (const q of [1, -1]) { if (ok || w < 1.6) continue; const x = a.x + a.ux * k - a.uz * q * w, z = a.z + a.uz * k + a.ux * q * w; if (world.free(x, z, r)) { ok = true; this.x = x; this.z = z; sx = -a.uz * q; sz = a.ux * q; } }
      this.o.position.set(this.x, 0.05, this.z); this.o.rotation.y = Math.atan2(-sx, -sz);
      if (!this.man) { this.man = make("붕어빵"); this.man.position.set(0.12, 0, -0.72); this.o.add(this.man); this.bake(); }
      this.l = [this.x - sx * 0.1, 2.0, this.z - sz * 0.1, 26, 16.5, 8.4, 9, 2]; this.l2 = null; world.dyn = world.dyn.filter(l => !l.cart).concat([Object.assign(this.l, { cart: 1 })]); world.dirty = true;
    }
    this.o.visible = true; if (this.man) this.man.scale.y = 1 + Math.sin(U.uTime.value * 1.5) * 0.005;
  }
}
const hexc = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };

/* ---------- 모두가 올려다본 새벽 ---------- */
const CAST = [
  { coat: "#8a93a6", pants: "#8a93a6", hair: "#1b1613", long: 0.74, hood: false, arms: "down", look: 0.62, shoe: "#b8a58a" }, // 잠옷
  { coat: "#2c3138", pants: "#23262a", hair: "#15120f", long: 0.86, hood: false, arms: "pocket", look: 0.55, zip: "#8f969a" },
  { coat: "#b9a37c", pants: "#3b3f45", hair: "#2b1f18", style: "long", long: 0.66, hood: false, arms: "chest", look: 0.6, thin: 0.92, scarf: "#8c3b30" },
  { coat: "#40554a", pants: "#2c2f33", hair: "#a7a29a", perm: true, long: 0.84, hood: false, arms: "chest", look: 0.5, small: 0.93, stoop: 0.18, old: true, scarf: "#cdb98f" },
  { coat: "#31486b", pants: "#2a2d31", hair: "#17130f", long: 0.8, hood: true, puffy: true, arms: "shade", look: 0.55, bag: "#1f2225" },
  { coat: "#c7c3b8", pants: "#5a5f66", hair: "#241b15", style: "bob", long: 0.72, hood: true, arms: "phone", look: 0.42, thin: 0.93 },
  { coat: "#b04a34", pants: "#394150", hair: "#17130f", small: 0.66, long: 0.62, hood: true, arms: "wave", look: 0.62, skin: "#c49a7c" },
  { coat: "#5e4a5c", pants: "#2f3034", hair: "#1c1714", long: 0.9, hood: false, arms: "down", look: 0.58, band: [[1.1, 0.03, "#d6cfbd"]] },
];
export const warmCrowd = () => warm(CAST);
export const CROWD_LINES = ["쉿. 지금 지나가요.", "저기, 배에 불 켜진 데 보여요? 저 집이에요.", "꿈에서도 이 자리에 서 있었어요.", "다들 어디 있었냐고요? 위에요.", "오래 걸렸죠. 불 켜 둬서 찾아왔어요.", "사진 찍어 줘서 고마워요. 덕분에 기억났어요.", "출근 전까지만 보고 가려고요.", "저것도 집에 가는 거래요."];
export class Crowd {
  constructor() { this.o = new THREE.Group(); this.o.visible = false; }
  fill(world, p) {
    this.o.clear(); const put1 = (x, z, i) => { const m = new THREE.Mesh(person(CAST[i % CAST.length]), solidMat); m.castShadow = m.receiveShadow = true; m.position.set(x, 0.05, z); m.scale.setScalar(0.95 + hash("ch", i) * 0.1); m.userData = { k: hash("ck", i), line: CROWD_LINES[i % CROWD_LINES.length] }; this.o.add(m); };
    // 바라보는 쪽에 더 많이, 가까울수록 촘촘하게 선다. 둘이 붙어 선 사람도 있다.
    let n = 0; const used = [], fa = Math.atan2(p.fx, p.fz); for (let i = 0; i < 900 && n < 52; i++) {
      const wide = hash("cw", i), a = fa + (wide < 0.68 ? (hash("co", i) - 0.5) * 1.5 : hash("co", i) * 6.283), d = 4.2 + 46 * hash("cp", i) ** 1.25, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; if (used.some(q => Math.hypot(q[0] - x, q[1] - z) < 1.15) || !world.free(x, z, 0.55) || world.onWater(x, z) || world.clear(p.x, p.z, Math.sin(a), Math.cos(a), d) < d - 3) continue;
      used.push([x, z]); put1(x, z, n++); if (hash("cc", i) < 0.35) { const e = hash("ca", i) * 6.28, x2 = x + Math.cos(e) * 0.72, z2 = z + Math.sin(e) * 0.72; if (world.free(x2, z2, 0.4) && Math.hypot(x2 - p.x, z2 - p.z) > 2.4) { used.push([x2, z2]); put1(x2, z2, n++ + 3); } }
    }
    return n;
  }
  update(t, on, whale) { this.o.visible = on; if (!on) return; for (const m of this.o.children) { const u = m.userData, w = Math.atan2(whale.x - m.position.x, whale.z - m.position.z) + (u.k - 0.5) * 0.5; if (u.w == null) u.w = w; let d = w - u.w; d = Math.atan2(Math.sin(d), Math.cos(d)); u.w += d * 0.006; m.rotation.set(0, u.w, Math.sin(t * 0.5 + u.k * 9) * 0.008); m.scale.y = m.scale.x * (1 + Math.sin(t * 1.3 + u.k * 20) * 0.004); } }
  near(x, z) { let b = null, bd = 2.4; if (this.o.visible) for (const m of this.o.children) { const d = Math.hypot(m.position.x - x, m.position.z - z); if (d < bd) { bd = d; b = m; } } return b; }
  /** 서 있는 사람을 뚫고 지나가지 않게 한다. */
  push(p) { if (this.o.visible) for (const m of this.o.children) { const dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz); if (d < 0.6 && d > 1e-3) { p.x += (dx / d) * (0.6 - d); p.z += (dz / d) * (0.6 - d); } } }
}

/** 첫눈. 보이지 않는 누군가가 앞서 걷고, 발자국과 입김만 남는다. */
export class Snow {
  constructor() {
    this.o = new THREE.Group(); this.steps = new Steps(900); this.k = 0; this.w = null; this.still = 0; this.last = [];
    const n = 7600, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) p.set([Math.random() * 30, Math.random() * 14, Math.random() * 30], i * 3); const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); this.uA = { value: 0 }; this.uPx = { value: 700 };
    this.f = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, uA: this.uA, uPx: this.uPx }, transparent: true, depthWrite: false,
      vertexShader: "uniform float uTime,uPx;varying float a;void main(){float r=fract(position.x*7.31+position.z*3.17);vec3 q=position;q.x+=sin(uTime*(.5+r)+r*40.)*.45+uTime*.3;q.z+=cos(uTime*(.4+r*.7)+r*70.)*.4;q.y=mod(q.y-uTime*(.75+r*.6)-cameraPosition.y+4.,14.)-4.+cameraPosition.y;q.xz=mod(q.xz-cameraPosition.xz+15.,30.)-15.+cameraPosition.xz;vec4 m=viewMatrix*vec4(q,1.);float d=-m.z;a=smoothstep(15.,9.,length(q.xz-cameraPosition.xz))*smoothstep(.35,1.1,d)*step(.02,q.y);gl_Position=projectionMatrix*m;gl_PointSize=clamp((.018+.022*r)*uPx/max(d,.3),1.8,20.);}",
      fragmentShader: "uniform float uA,uNight;uniform vec3 uHor;varying float a;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(mix(vec3(.95,.97,1.),uHor*1.6+.12,uNight*.75),smoothstep(1.,.2,d)*a*uA*.85);}" }));
    this.f.frustumCulled = false; this.f.renderOrder = 6; this.f.layers.set(1); this.f.visible = false;
    const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24), 3)); pg.setAttribute("aL", new THREE.BufferAttribute(new Float32Array(8), 1));
    this.puff = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: { uPx: this.uPx }, transparent: true, depthWrite: false, vertexShader: "attribute float aL;uniform float uPx;varying float v;void main(){v=aL;vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aL<=0.?0.:clamp((.10+.42*(1.-aL))*uPx/max(-m.z,.3),2.,260.);}", fragmentShader: "varying float v;void main(){float d=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(vec3(.93,.95,.97),pow(max(1.-d,0.),1.6)*v*.34);}" }));
    this.puff.frustumCulled = false; this.puff.renderOrder = 7; this.puff.layers.set(1); this.puff.visible = false; this.pi = 0; this.pt = 0;
    this.o.add(this.f, this.steps.m, this.puff);
  }
  /** on: 눈 오는 때인지. p: 사람 자리와 보는 쪽 */
  update(t, dt, on, world, p, q0) {
    this.k = Math.max(0, Math.min(1, on ? Math.max(this.k + dt / 22, q0 / 0.05) : this.k - dt / 45));
    const v = this.k > 0.01; this.f.visible = v; this.puff.visible = v && !!this.w; U.uSnow.value = this.k * 0.94; this.uA.value = this.k; this.steps.update(t, Math.min(1, this.k * 1.6)); if (!v) { if (this.last.length) { this.last.length = 0; this.steps.clear(); this.w = null; } return; }
    this.uPx.value = innerHeight * Math.min(devicePixelRatio, 1.5);
    const me = (this.me ||= {}); this.steps.walk(me, p.x, p.z, 0, 0, 0.7); const mv = Math.hypot(p.x - (this.px ?? p.x), p.z - (this.pz ?? p.z)) / Math.max(dt, 1e-3); this.px = p.x; this.pz = p.z; this.still = mv > 0.4 ? 0 : this.still + dt;
    // 보이지 않는 사람
    let w = this.w; if (!on) { this.w = null; return; } if (w && Math.hypot(w.x - p.x, w.z - p.z) > 46) w = this.w = null;
    if (!w) { const r = world.roadPoint(p.x, p.z, 0, 24, 0); if (!r) return; const s = r.ux * p.fx + r.uz * p.fz > 0 ? 1 : -1, hx = r.ux * s, hz = r.uz * s, d = Math.min(7, world.clear(p.x, p.z, hx, hz, 9) - 1.5); if (d < 2.5) return; w = this.w = { x: p.x + hx * d - hz * 0.9, z: p.z + hz * d + hx * 0.9, hx, hz, v: 0 }; }
    const dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz) || 1, back = this.still > 4.5 && d < 20; let hx = w.hx, hz = w.hz, want;
    if (back) { hx = dx / d; hz = dz / d; want = d > 1.55 ? Math.min(1.7, d - 1.2) : 0; } else {
      want = Math.max(0, Math.min(5.2, 1.4 + (6 - d) * 0.75)); if (this.wasBack) { hx = p.fx; hz = p.fz; }
      const r = world.roadPoint(w.x, w.z, 0, 16, 0); if (r) { const s = r.ux * hx + r.uz * hz > 0 ? 1 : -1; hx += r.ux * s * 0.9; hz += r.uz * s * 0.9; const l = Math.hypot(hx, hz); hx /= l; hz /= l; }
      let best = null; for (const a of [0, 0.35, -0.35, 0.8, -0.8, 1.4, -1.4, 2.2, -2.2, 3.1]) { const c = Math.cos(a), n = Math.sin(a), ux = hx * c - hz * n, uz = hx * n + hz * c, k = Math.min(7, world.clear(w.x, w.z, ux, uz, 7)) - Math.abs(a) * 1.9; if (!best || k > best[0]) best = [k, ux, uz]; } hx = best[1]; hz = best[2];
    }
    this.wasBack = back; const q = Math.min(1, dt * 3.2); w.hx += (hx - w.hx) * q; w.hz += (hz - w.hz) * q; const l = Math.hypot(w.hx, w.hz) || 1; w.hx /= l; w.hz /= l; w.v += (want - w.v) * Math.min(1, dt * 3); w.x += w.hx * w.v * dt; w.z += w.hz * w.v * dt;
    const i0 = this.steps.i; this.steps.walk(w, w.x, w.z, 0, 0, 0.66); if (this.steps.i > i0) { this.last.push([w.x, w.z]); if (this.last.length > 20) this.last.shift(); this.onStep?.(Math.hypot(w.x - p.x, w.z - p.z)); w.set = false; }
    // 마주 서면 두 발을 나란히 놓는다
    if (back && w.v < 0.12 && !w.set) { w.set = true; const a = Math.atan2(dz, dx); for (const s of [-1, 1]) this.steps.add(w.x - Math.sin(a) * s * 0.11, w.z + Math.cos(a) * s * 0.11, a + s * 0.1, s, 0, 1); this.last.push([w.x, w.z]); this.onStep?.(d); }
    // 입김
    const P = this.puff.geometry.attributes.position, L = this.puff.geometry.attributes.aL; if ((this.pt -= dt) < 0) { this.pt = 2.6 + Math.random(); const j = this.pi++ % 8; P.setXYZ(j, w.x + w.hx * 0.18, 1.52, w.z + w.hz * 0.18); L.setX(j, 1); (this.pv ||= [])[j] = [w.hx, w.hz]; }
    for (let j = 0; j < 8; j++) { const a = L.getX(j); if (a <= 0) continue; const h = this.pv[j]; P.setXYZ(j, P.getX(j) + h[0] * dt * 0.34 * a, P.getY(j) + dt * 0.10, P.getZ(j) + h[1] * dt * 0.34 * a); L.setX(j, Math.max(0, a - dt / 2.1)); } P.needsUpdate = L.needsUpdate = true;
  }
  clear() { this.w = null; this.last.length = 0; this.steps.clear(); this.k = 0; this.me = null; }
  seen(see) { return this.k > 0.5 && this.last.filter(q => see(q[0], 0.02, q[1], 16)).length > 2; }
}
