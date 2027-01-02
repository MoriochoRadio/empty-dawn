import * as THREE from "three";
import { Builder, hash, rgb, lerp, smooth } from "./util.js";
import { U, common, glowMat, glowLow } from "./materials.js";
import { solidMat as propMat } from "./kit/core.js";
import { person, catGeo, warm } from "./kit/people.js";
import { LOOK as FOLK } from "./kit/folk.js";
import { CARS, parkCars } from "./kit/car.js";
import { tideMat, tideAlpha } from "./kit/ground.js";
import { Fireworks, Planes, Window, Cart, Crowd, BAKER, Snow, Ball, Fireflies, Stones } from "./wonder.js";

const V = new THREE.Vector3();
const mesh = b => { const m = new THREE.Mesh(b.geometry(), propMat); m.castShadow = m.receiveShadow = true; return m; };

function whaleMesh() {
  const N = 72, M = 28, pos = [], s = [], idx = [];
  const R = u => (u < 0.26 ? Math.sqrt(1 - Math.pow(1 - u / 0.26, 2)) : Math.pow(1 - (u - 0.26) / 0.74, 1.25) * 0.955 + 0.045);
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
    const u = i / N, a = (j / M) * Math.PI * 2, r = R(u) * 7.6;
    const y = Math.sin(a) * r * (Math.sin(a) < 0 ? 0.98 - 0.12 * u : 0.8);
    pos.push(0.5 * 70 - u * 70, y, Math.cos(a) * r);
    s.push(u, a);
  }
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  // 지느러미와 꼬리: 납작한 잎 모양
  const fin = (ox, oy, oz, lx, lz, w, u, side) => {
    const base = pos.length / 3, n = 10;
    for (let i = 0; i <= n; i++) { const t = i / n, ww = w * Math.sin(Math.PI * Math.pow(t, 0.75)) * (1 - t * 0.35) + 0.15; const x = ox + lx * t - t * t * 5, z = oz + lz * t; for (const k of [-1, 0, 1]) { pos.push(x + k * ww, oy - t * 1.6 + (k ? 0 : 0.35), z); s.push(u, side * 9); } }
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const a = base + i * 3 + k, b = a + 3; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  };
  fin(17, -3.4, 6, -8, 17, 2.6, 0.27, 1); fin(17, -3.4, -6, -8, -17, 2.6, 0.27, -1);
  fin(-33, 0, 0, -6, 11, 2.7, 0.98, 1); fin(-33, 0, 0, -6, -11, 2.7, 0.98, -1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("aS", new THREE.Float32BufferAttribute(s, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uFade: { value: 1 } }, side: THREE.DoubleSide, transparent: true,
    vertexShader: `attribute vec2 aS;uniform float uTime;varying vec3 vW,vN;varying vec2 vS;varying vec3 vL;
void main(){vec3 p=position;float k=aS.x*aS.x;float w=sin(uTime*.55-aS.x*3.2);p.y+=w*k*6.5;p.y+=sin(uTime*.55)*1.2;
 if(abs(aS.y)>8.&&aS.x<.5)p.y+=sin(uTime*.55+.8)*abs(p.z)*.28;
 vS=aS;vL=position;vec4 q=modelMatrix*vec4(p,1.);vW=q.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*q;}`,
    fragmentShader: common + `uniform float uFade;varying vec3 vW,vN;varying vec2 vS;varying vec3 vL;
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 v=normalize(cameraPosition-vW);
 float belly=smoothstep(.1,-.75,n.y);float gro=(.5+.5*sin(vL.z*5.5))*belly*step(vS.x,.55)*step(abs(vS.y),7.);
 vec3 c=mix(uTop*.42+vec3(.012,.03,.035),uHor*.62,belly*.55);c*=.82+.3*vnoise(vL.xz*.35+vL.y);c-=gro*.045;
 float rim=pow(1.-max(dot(n,v),0.),2.6);c+=skyHor(-v)*rim*.55;
 vec2 g=vec2(vL.x*.55,vS.y*3.4);float st=h21(floor(g));vec2 f=fract(g)-.5;
 c+=vec3(1.,.86,.6)*smoothstep(.24,.0,length(f))*step(.86,st)*(.5+.5*sin(uTime*.8+st*60.))*.95*smoothstep(.95,.7,vS.x);
 float eye=smoothstep(1.,.5,length(vec3(vL.x-24.5,vL.y+1.2,abs(vL.z)-6.2)));c=mix(c,vec3(.01),eye*.8);
 float d=length(vW-cameraPosition);c=mix(c,skyHor(-v),smoothstep(60.,380.,d)*.62);
 gl_FragColor=vec4(c,uFade);}`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  return o;
}

function umbrellaMesh(color) {
  const b = new Builder(), col = rgb(color);
  const n = 8, rings = 4;
  for (let i = 0; i < n; i++) for (let j = 0; j < rings; j++) {
    const p = (a, r) => { const t = (a / n) * Math.PI * 2, q = r / rings; return [Math.cos(t) * q * 0.62, 0.3 * Math.cos(q * 1.35), Math.sin(t) * q * 0.62]; };
    const A = p(i, j), B = p(i + 1, j), C = p(i + 1, j + 1), D = p(i, j + 1), t = ((i + 0.5) / n) * Math.PI * 2, k = (j + 0.5) / rings;
    const c = i % 2 ? col : col.map(v => v * 0.86);
    b.quad(A, B, C, D, [Math.cos(t) * k, 1 - k * 0.5, Math.sin(t) * k], c, 0.12);
  }
  b.cyl(0, -0.62, 0, 0.012, 0.012, 0.95, "#3b4442", 0, 5);
  b.box(0.05, -0.64, 0, 0.1, 0.03, 0.03, "#8a5a36"); b.box(0.09, -0.62, 0, 0.03, 0.08, 0.03, "#8a5a36");
  return b;
}

/** 사람 모형을 미리 빚는다. */
const LOOK = { ...FOLK, 붕어빵: BAKER };
export const warmPeople = () => warm(Object.values(LOOK));
export function personMesh(who) {
  const m = new THREE.Mesh(person(LOOK[Object.keys(LOOK).find(k => who.includes(k))] || {}), propMat); m.castShadow = m.receiveShadow = true; return m;
}
export function catMesh() { const m = new THREE.Mesh(catGeo(), propMat); m.castShadow = m.receiveShadow = true; return m; }

/** 불을 켠 채 혼자 다니는 마을버스 */
function busMesh() {
  const g = new THREE.Group(); parkCars(g, [{ x: 0, z: 0, rot: -Math.PI / 2, type: "bus", r: 0.5 }]); void CARS;
  const p = new THREE.BufferGeometry();
  p.setAttribute("position", new THREE.Float32BufferAttribute([-0.86, 0.72, 4.75, 0.86, 0.72, 4.75], 3)); p.setAttribute("color", new THREE.Float32BufferAttribute([1, 0.9, 0.7, 1, 0.9, 0.7], 3)); p.setAttribute("aData", new THREE.Float32BufferAttribute([2.6, 0, 2.6, 0], 2));
  g.add(new THREE.Points(p, glowMat));
  return g;
}

/** 걷는 사람의 몸. 화면에는 안 그리고 그림자만 드리운다. k: 걸음 단계 0~1 */
function walker(k, bag) {
  const b = new Builder(), w = Math.sin(k * 6.283), limb = (x, y, a1, a2, l1, l2, r) => { const kx = [x, y - Math.cos(a1) * l1, Math.sin(a1) * l1], f = [x, kx[1] - Math.cos(a2) * l2, kx[2] + Math.sin(a2) * l2]; for (const [p, q, r0, r1] of [[[x, y, 0], kx, r, r * 0.8], [kx, f, r * 0.8, r * 0.62]]) tubeTo(b, p, q, r0, r1); return f; };
  for (const q of [-1, 1]) { const f = limb(q * 0.1, 0.9, w * q * 0.5, w * q * 0.5 - Math.max(0, -Math.cos(k * 6.283) * q) * 0.75, 0.43, 0.43, 0.085); b.box(f[0], f[1] - 0.06, f[2] + 0.06, 0.09, 0.07, 0.24, "#000"); const h = limb(q * 0.235, 1.4, -w * q * 0.42, -w * q * 0.42 + 0.28, 0.3, 0.3, 0.055); if (bag && q > 0) b.box(h[0], h[1] - 0.34, h[2], 0.1, 0.3, 0.38, "#000"); }
  b.cyl(0, 0.84, 0, 0.19, 0.155, 0.32, "#000", 10); b.cyl(0, 1.14, 0, 0.16, 0.21, 0.26, "#000", 10); b.cyl(0, 1.38, 0, 0.2, 0.07, 0.1, "#000", 10); b.cyl(0, 1.46, 0.01, 0.055, 0.055, 0.1, "#000", 8); b.soft(0, 1.53, 0.015, 0.19, 0.25, 0.22, 0.095, "#000", 0);
  return b.geometry();
}
function tubeTo(b, p, q, r0, r1, n = 7) {
  const d = new THREE.Vector3().fromArray(q).sub(V.fromArray(p)).normalize(), u = new THREE.Vector3(1, 0, 0).cross(d).normalize(), v = d.clone().cross(u), P = (o, r, t) => o.map((c, i) => c + (u.getComponent(i) * Math.cos(t) + v.getComponent(i) * Math.sin(t)) * r);
  for (let i = 0; i < n; i++) { const t = (i / n) * 6.2832, e = ((i + 1) / n) * 6.2832; for (const c of [[P(p, r0, t), P(p, r0, e), P(q, r1, e)], [P(p, r0, t), P(q, r1, e), P(q, r1, t)]]) for (const x of c) { b.pos.push(...x); b.nor.push(0, 1, 0); b.col.push(0, 0, 0); b.emi.push(0); } }
}

export class Phenomena {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.active = {};
    this.group = new THREE.Group();
    scene.add(this.group);
    this.whale = whaleMesh(); this.whale.scale.setScalar(1.3); this.whale.visible = false; this.group.add(this.whale);
    // 우산
    this.umb = new THREE.Group(); this.umb.visible = false;
    const C = ["#d8543c", "#f0c14b", "#3f8f87", "#e9e4d3", "#4d7fa3", "#d98a5a", "#6d9a63"];
    for (let i = 0; i < 34; i++) { const m = mesh(umbrellaMesh(C[i % 7])); const a = hash("u", i) * 6.283, r = 3 + Math.sqrt(hash("v", i)) * 26; m.userData = { x: Math.cos(a) * r, z: Math.sin(a) * r, y: 2.3 + Math.pow(hash("w", i), 1.6) * 13, k: hash("k", i) }; this.umb.add(m); }
    this.group.add(this.umb);
    // 올라가는 비
    const n = 3400, rp = new Float32Array(n * 6), rs = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { const x = Math.random() * 44, y = Math.random() * 24, z = Math.random() * 44; rp.set([x, y, z, x, y, z], i * 6); rs.set([0, 1], i * 2); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(rp, 3)); rg.setAttribute("aE", new THREE.BufferAttribute(rs, 1));
    this.rainMat = new THREE.ShaderMaterial({ uniforms: { ...U, uA: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute float aE;uniform float uTime;varying float vA;void main(){vec3 p=position;p.y+=uTime*(3.2+fract(p.x*7.3)*1.6);p.xz-=cameraPosition.xz;p.xz=mod(p.xz,44.)-22.+cameraPosition.xz;p.y=mod(p.y,24.)+aE*.42;vA=smoothstep(22.,6.,length(p.xz-cameraPosition.xz))*(.25+aE*.75);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `uniform float uA;varying float vA;void main(){gl_FragColor=vec4(vec3(.7,.95,1.)*vA*uA*.42,1.);}` });
    this.rain = new THREE.LineSegments(rg, this.rainMat); this.rain.frustumCulled = false; this.rain.visible = false; this.group.add(this.rain);
    // 밀물
    this.tide = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), tideMat); this.tide.layers.set(1); this.tide.renderOrder = 4; this.tide.visible = false; this.group.add(this.tide);
    const fg = new THREE.BufferGeometry(), fn = 90, fp = new Float32Array(fn * 3), fc = new Float32Array(fn * 3), fd = new Float32Array(fn * 2);
    for (let i = 0; i < fn; i++) { fc.set(i % 3 ? [0.45, 0.95, 0.85] : [1, 0.75, 0.4], i * 3); fd.set([0.75 + (i % 4) * 0.2, 0], i * 2); }
    fg.setAttribute("position", new THREE.BufferAttribute(fp, 3)); fg.setAttribute("color", new THREE.BufferAttribute(fc, 3)); fg.setAttribute("aData", new THREE.BufferAttribute(fd, 2));
    this.fish = new THREE.Points(fg, glowLow); this.fish.frustumCulled = false; this.fish.renderOrder = 7; this.fish.visible = false; this.group.add(this.fish);
    // 그림자
    this.shGroup = new THREE.Group(); this.shGroup.visible = false; const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }), WG = [];
    for (let f = 0; f < 16; f++) WG.push(walker((f % 8) / 8, f > 7));
    for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(WG[0], ghost); m.castShadow = true; m.frustumCulled = false; m.userData = { off: hash("s", i), k: hash("sk", i), bag: i % 3 === 0 ? 8 : 0, g: WG }; m.scale.setScalar(0.92 + hash("sh", i) * 0.16); this.shGroup.add(m); }
    this.group.add(this.shGroup);
    // 문
    const d = new Builder(); d.box(-0.62, 0, 0, 0.14, 2.35, 0.2, "#e9e4d3"); d.box(0.62, 0, 0, 0.14, 2.35, 0.2, "#e9e4d3"); d.box(0, 2.25, 0, 1.38, 0.14, 0.2, "#e9e4d3"); d.box(-0.02, 0.02, 0, 1.08, 2.22, 0.07, "#3f8f87", 0.15); d.box(0.36, 1.02, 0.07, 0.07, 0.07, 0.07, "#e7b23c", 0.8); d.box(-0.02, 1.35, 0.045, 0.5, 0.5, 0.01, "#dffbea", 2.4); d.box(-0.02, 1.35, -0.045, 0.5, 0.5, 0.01, "#dffbea", 2.4); d.box(0, 0, 0, 1.3, 0.03, 0.9, "#8a9a94");
    this.door = mesh(d); this.door.visible = false; this.group.add(this.door);
    this.bus = new THREE.Group(); this.group.add(this.bus);
    this.cat = catMesh(); this.cat.visible = false; this.group.add(this.cat);
    this.fire = new Fireworks(); this.planes = new Planes(); this.win = new Window(); this.cart = new Cart(); this.crowd = new Crowd(); this.snow = new Snow(); this.ball = new Ball(); this.flies = new Fireflies(); this.stones = new Stones(); this.group.add(this.stones.o, this.ball.o, this.flies.o, this.snow.o, this.fire.o, this.planes.o, this.win.o, this.cart.o, this.crowd.o);
    this.anchor = {};
  }

  /** 가까운 길 위에 자리를 잡는다. 너무 멀어지면 다시 잡는다. */
  place(id, p, near, far, pick, wide = 0) {
    let a = this.anchor[id];
    if (!a || Math.hypot(a.x - p.x, a.z - p.z) > far + 90) {
      // 앞쪽에 있고 중간이 막히지 않은 자리를 고른다.
      let best = null;
      for (let i = 0; i < 26; i++) {
        const c = this.world.roadPoint(p.x, p.z, near, far, (i + pick) / 26, wide) || this.world.roadPoint(p.x, p.z, near, far + 60, (i + pick) / 26);
        if (!c || this.world.inside(c.x, c.z)) continue;
        const dx = (c.x - p.x) / c.d, dz = (c.z - p.z) / c.d, open = this.world.clear(p.x, p.z, dx, dz, c.d) >= c.d - 3;
        const s = (dx * p.fx + dz * p.fz) * 1.2 + (open ? 1.5 : 0) - c.d / far;
        if (!best || s > best.s) best = { ...c, s };
      }
      a = best;
      this.anchor[id] = a;
    }
    return a;
  }
  set(id, v) { this.active[id] = v; if (!v) delete this.anchor[id]; }
  clear() { this.active = {}; this.anchor = {}; this.busState = null; this.crowd.o.clear(); this.snow.clear(); }

  update(t, dt, p, prog, night) {
    const A = this.active;
    // 고래: 길 방향을 따라 머리 위로 지나간다.
    this.whale.visible = !!A.whale;
    if (A.whale) {
      if (!this.anchor.whale) { const r = this.world.roadPoint(p.x, p.z, 0, 80, 0) || { ux: 1, uz: 0 }; const s = r.ux * p.fx + r.uz * p.fz > 0 ? 1 : -1; this.anchor.whale = { x: p.x, z: p.z, ux: r.ux * s, uz: r.uz * s }; }
      const a = this.anchor.whale, q = prog("whale"), k = lerp(330, -330, q), low = A.whale === 2 ? 46 : 60;
      this.whale.position.set(a.x + a.ux * k - a.uz * 16, low + Math.sin(q * 3) * 8, a.z + a.uz * k + a.ux * 16);
      this.whale.rotation.set(0, Math.atan2(a.uz, -a.ux), Math.sin(t * 0.2) * 0.05);
      this.whale.material.uniforms.uFade.value = smooth(0, 0.08, q) * (1 - smooth(0.93, 1, q));
    }
    this.umb.visible = false;
    if (A.umbrella) {
      const a = this.place("umbrella", p, 35, 120, 0.25, 6);
      if (a) { this.umb.visible = true; this.umb.position.set(a.x, 0, a.z); for (const m of this.umb.children) { const u = m.userData; m.position.set(u.x, u.y + Math.sin(t * 0.5 + u.k * 9) * 0.35, u.z); m.rotation.set(Math.sin(t * 0.4 + u.k * 7) * 0.16, t * 0.12 * (u.k - 0.5) + u.k * 6, Math.cos(t * 0.35 + u.k * 5) * 0.16); } }
    }
    this.rainMat.uniforms.uA.value += ((A.rain ? 1 : 0) - this.rainMat.uniforms.uA.value) * Math.min(1, dt * 0.5);
    this.rain.visible = this.rainMat.uniforms.uA.value > 0.02;
    U.uWet.value += ((A.rain || A.tide ? 1 : A.shadow ? -0.8 : A.snow ? -0.55 : 0) - U.uWet.value) * Math.min(1, dt * 0.5);
    this.tideLevel = (this.tideLevel || 0) + ((A.tide ? 1 : 0) - (this.tideLevel || 0)) * Math.min(1, dt * 0.18);
    this.tide.visible = this.fish.visible = this.tideLevel > 0.03;
    if (this.tide.visible) {
      this.tide.position.set(p.x, -0.1 + this.tideLevel * 0.42, p.z); tideAlpha.value = 0.85 * this.tideLevel;
      const a = this.fish.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { const s = Math.floor(i / 9), q = i % 9, r = 7 + s * 4.5, w = t * (0.16 + (s % 3) * 0.04) * (s % 2 ? 1 : -1) + s * 1.9 - q * (1.0 / r); a.setXYZ(i, p.sx + Math.cos(w) * r + Math.sin(t + q) * 0.3, this.tide.position.y + 0.05, p.sz + Math.sin(w) * r + Math.cos(t * 1.2 + q) * 0.3); }
      a.needsUpdate = true;
    }
    // 그림자 행인은 가까운 길을 따라 걷는다.
    this.shGroup.visible = !!A.shadow;
    if (!A.shadow) this.shRoad = null; else {
      if (!this.shRoad || Math.hypot(this.shRoad.x - p.x, this.shRoad.z - p.z) > 34) this.shRoad = this.world.roadPoint(p.x, p.z, 0, 60, 0);
      const r = this.shRoad; if (r && !this.shDir) { const q = r.ux * p.fx + r.uz * p.fz > 0 ? 1 : -1; this.shDir = [r.ux * q + r.uz * 0.22, r.uz * q - r.ux * 0.22]; }
      if (r) for (const m of this.shGroup.children) {
        const u = m.userData, dir = u.k < 0.7 ? 1 : -1, sp = 1.05 + u.k * 0.35, L = 54, s = (((u.off * L + t * sp * dir) % L) + L) % L - L / 2, o = (hash(u.off) - 0.5) * Math.max(5, r.w * 1.15);
        m.position.set(r.x + r.ux * s - r.uz * o, 0.06, r.z + r.uz * s + r.ux * o); m.rotation.y = Math.atan2(r.ux * dir, r.uz * dir); m.geometry = u.g[(Math.floor((t * sp * 0.72 + u.k * 9) * 8) % 8) + u.bag];
      }
    }
    this.snow.update(t, dt, !!A.snow, this.world, p, prog("snow"));
    this.door.visible = false;
    if (A.door) { const a = this.place("door", p, 28, 110, 0.2); if (a) { this.door.visible = true; this.door.position.set(a.x, 0.12, a.z); this.door.rotation.y = Math.atan2(a.ux, a.uz); } }
    this.updateBus(dt, t);
    if (!A.fire) this.fireAt = null; else if (!this.fireAt || Math.hypot(this.fireAt.px - p.x, this.fireAt.pz - p.z) > 210) { const r = this.world.roadPoint(p.x, p.z, 0, 90, 0) || { ux: p.fx, uz: p.fz }, q = r.ux * p.fx + r.uz * p.fz > 0 ? 1 : -1; this.fireAt = { px: p.x, pz: p.z, ux: r.ux * q, uz: r.uz * q, x: p.x + r.ux * q * 165, z: p.z + r.uz * q * 165 }; }
    this.fire.update(t, dt, !!A.fire, this.fireAt);
    if (!A.plane) this.planeAt = null; else if (!this.planeAt || Math.hypot(this.planeAt.x - p.x, this.planeAt.z - p.z) > 40) {
      // 보고 있는 쪽으로 가장 길게 트인 길을 고른다.
      const o = this.planeAt || { ux: p.fx, uz: p.fz }; let best = null; for (let i = 0; i < 12; i++) { const r = this.world.roadPoint(p.x, p.z, 0, 26, i / 12); if (!r) break; const q = r.ux * o.ux + r.uz * o.uz > 0 ? 1 : -1, k = Math.abs(r.ux * o.ux + r.uz * o.uz) * 60 + this.world.clear(p.x, p.z, r.ux * q, r.uz * q, 60) - r.d; if (!best || k > best.k) best = { ...r, k, ux: r.ux * q, uz: r.uz * q }; } if (best) this.planeAt = best;
    }
    this.planes.update(t, dt, !!A.plane, this.planeAt || this.planes.last, p); if (this.planeAt) this.planes.last = this.planeAt;
    this.win.update(t, dt, !!A.window, this.world, p);
    this.ball.update(t, dt, this.world, p); this.stones.update(dt, this.world, p);
    this.flies.update(t, dt, night > 0.55 && !A.snow && !A.rain && !A.tide && !A.all, this.world, p);
    this.cart.update(night > 0.45 && !A.all, night > 0.45 ? this.place("cart", p, 26, 120, 0.3) : null, this.world, this.folk); if (!(night > 0.45)) delete this.anchor.cart;
    if (A.all && !this.crowd.o.children.length) this.crowd.fill(this.world, p); if (!A.all) this.crowd.o.clear();
    this.crowd.update(t, !!A.all, this.whale.position, p); U.uAll.value += ((A.all ? 1 : 0) - U.uAll.value) * Math.min(1, dt * 0.8);
  }

  callBus(stop) {
    if (this.busState) return; if (!this.bus.children.length) this.bus.add(busMesh());
    const s = Math.sign(stop.nx * stop.uz - stop.nz * stop.ux) || 1; // 우측통행: 인도가 버스 오른쪽에 온다
    this.busState = { stop, t: 0, dir: s, boarded: false };
  }
  updateBus(dt, t) {
    const b = this.busState;
    this.bus.visible = !!b;
    if (!b) return;
    b.t += dt;
    const s = b.stop, k = b.t < 8 ? -95 * Math.pow(1 - b.t / 8, 2) : b.t < 34 ? 0 : 6 * Math.pow(b.t - 34, 2), d = 2.9;
    this.bus.position.set(s.x + s.nx * d + s.ux * k * b.dir, 0.08 + Math.sin(t * 9) * 0.008, s.z + s.nz * d + s.uz * k * b.dir);
    this.bus.rotation.y = Math.atan2(s.ux * b.dir, s.uz * b.dir);
    b.here = b.t >= 8 && b.t < 34;
    if (b.t > 39) this.busState = null;
  }

  /** 수레와 서 있는 사람들을 뚫고 지나가지 않게 한다. */
  collide(p) {
    if (this.cart.o.visible) { const dx = p.x - this.cart.x, dz = p.z - this.cart.z, d = Math.hypot(dx, dz); if (d < 1.15 && d > 1e-3) { p.x += (dx / d) * (1.15 - d); p.z += (dz / d) * (1.15 - d); } }
    this.crowd.push(p);
  }

  /** 사진에 담겼는지 본다. */
  inShot(cam, moon2) {
    const got = [], A = this.active;
    const see = (x, y, z, max) => { V.set(x, y, z); if (V.distanceTo(cam.position) > max) return false; V.project(cam); return V.z < 1 && Math.abs(V.x) < 0.92 && Math.abs(V.y) < 0.95; };
    if (this.whale.visible) { const w = this.whale; if ([26, 0, -26].some(k => { V.set(k, 0, 0).applyMatrix4(w.matrixWorld); return see(V.x, V.y, V.z, 330); })) got.push("whale"); }
    if (moon2 > 0.5) { const m = U.uMoon.value; V.set(m.x + m.z * 0.62, m.y + 0.17, m.z - m.x * 0.62).normalize().multiplyScalar(400).add(cam.position); if (see(V.x, V.y, V.z, 500)) got.push("moon2"); }
    if (this.umb.visible && this.umb.children.some(m => see(m.position.x + this.umb.position.x, m.position.y, m.position.z + this.umb.position.z, 55))) got.push("umbrella");
    if (A.shadow && this.shGroup.children.some(m => see(m.position.x, 0.2, m.position.z, 26))) got.push("shadow");
    if (this.tideLevel > 0.5) { const a = this.fish.geometry.attributes.position; for (let i = 0; i < a.count; i++) if (see(a.getX(i), a.getY(i), a.getZ(i), 45)) { got.push("tide"); break; } }
    if (this.door.visible && see(this.door.position.x, 1.2, this.door.position.z, 45)) got.push("door");
    if (this.bus.visible && see(this.bus.position.x, 1.5, this.bus.position.z, 45)) got.push("bus");
    if (this.cat.visible && see(this.cat.position.x, 0.3, this.cat.position.z, 14)) got.push("cat");
    if (A.rain && this.rainMat.uniforms.uA.value > 0.5) got.push("rain");
    if (A.follow) got.push("follow");
    if (A.snow && this.snow.seen(see)) got.push("snow");
    if (this.fire.seen(see)) got.push("fire");
    if (this.planes.seen(see)) got.push("plane");
    if (this.win.seen(see, cam)) { got.push("window"); this.win.blink = U.uTime.value; }
    if (A.all && this.crowd.o.children.filter(m => see(m.position.x, 1.2, m.position.z, 40)).length > 2) got.push("all");
    return got;
  }
}
