import * as THREE from "three";
import { Builder, hash, rgb, lerp, smooth } from "./util.js";
import { U, propMat, waterMat, common, glowMat } from "./materials.js";

const V = new THREE.Vector3();
const mesh = b => new THREE.Mesh(b.geometry(), propMat);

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

export function personMesh(coat, small = false) {
  const b = new Builder(), k = small ? 0.68 : 1, skin = "#e3c2a2";
  b.box(-0.1 * k, 0, 0, 0.13 * k, 0.5 * k, 0.16 * k, "#2f3636"); b.box(0.1 * k, 0, 0, 0.13 * k, 0.5 * k, 0.16 * k, "#2f3636");
  b.box(-0.1 * k, 0, 0.05 * k, 0.15 * k, 0.09 * k, 0.28 * k, "#1f2423"); b.box(0.1 * k, 0, 0.05 * k, 0.15 * k, 0.09 * k, 0.28 * k, "#1f2423");
  b.cyl(0, 0.42 * k, 0, 0.3 * k, 0.19 * k, 0.92 * k, coat, 0.03, 14);
  for (const s of [-1, 1]) b.cyl(s * 0.24 * k, 0.68 * k, 0.03, 0.075 * k, 0.075 * k, 0.6 * k, coat, 0.03, 8);
  b.blob(0, 1.49 * k, 0.02 * k, 0.135 * k * (small ? 1.2 : 1), 0.165 * k * (small ? 1.15 : 1), 0.14 * k * (small ? 1.2 : 1), skin, 0.05);
  b.blob(0, 1.53 * k, -0.035 * k, 0.175 * k * (small ? 1.2 : 1), 0.185 * k * (small ? 1.15 : 1), 0.16 * k * (small ? 1.2 : 1), coat, 0.03);
  return mesh(b);
}

export function catMesh() {
  const b = new Builder(), c = "#7f8b8d", w = "#d9dcd6";
  b.blob(0, 0.2, -0.04, 0.11, 0.17, 0.16, c); b.blob(0, 0.15, 0.06, 0.08, 0.13, 0.08, w);
  b.blob(0, 0.42, 0.07, 0.1, 0.09, 0.09, c); b.blob(0, 0.395, 0.14, 0.045, 0.035, 0.03, w);
  for (const s of [-1, 1]) { b.cyl(s * 0.06, 0.475, 0.06, 0.036, 0.002, 0.075, c, 0, 5); b.blob(s * 0.04, 0.43, 0.15, 0.014, 0.018, 0.01, "#ffd768", 1.2); b.box(s * 0.05, 0, 0.1, 0.05, 0.16, 0.05, w); }
  for (let i = 0; i < 9; i++) b.blob(0.1 + Math.sin(i * 0.32) * 0.16, 0.04 + i * 0.004, -0.13 + i * 0.03, 0.03, 0.03, 0.035, i > 6 ? w : c);
  return mesh(b);
}

function busMesh() {
  const b = new Builder();
  b.box(0, 0.35, 0, 2.5, 0.85, 10.5, "#2f7d6b"); b.box(0, 2.3, 0, 2.5, 0.65, 10.5, "#e9e4d3"); b.box(0, 1.15, 0, 2.52, 0.1, 10.52, "#e9e4d3");
  b.box(0, 1.2, 0, 2.4, 1.12, 10.4, "#e8b878", 0.62);
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) b.box(s * 1.22, 1.2, -5.1 + i * 1.7, 0.08, 1.12, 0.16, "#3b4442");
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(s * 0.75, 1.2, -3.8 + i * 1.35, 0.5, 0.55, 0.12, "#3d6f5f");
  for (const z of [-3.2, 3.2]) for (const s of [-1, 1]) for (let k = 0; k < 10; k++) { const a = (k / 10) * 6.283; b.box(s * 1.16, 0.45 + Math.sin(a) * 0.3, z + Math.cos(a) * 0.3, 0.25, 0.2, 0.24, "#1a1e1e"); }
  b.box(0, 2.42, 5.27, 1.7, 0.36, 0.04, "#ffb347", 2.2); for (const s of [-1, 1]) b.box(s * 0.9, 0.62, 5.27, 0.34, 0.2, 0.05, "#fff3d0", 1.8);
  const g = new THREE.Group(); g.add(mesh(b));
  const p = new THREE.BufferGeometry();
  p.setAttribute("position", new THREE.Float32BufferAttribute([-0.9, 0.7, 5.4, 0.9, 0.7, 5.4, 0, 1.8, 0], 3)); p.setAttribute("color", new THREE.Float32BufferAttribute([1, 0.92, 0.75, 1, 0.92, 0.75, 1, 0.8, 0.5], 3)); p.setAttribute("aData", new THREE.Float32BufferAttribute([2.6, 0, 2.6, 0, 3.5, 0], 2));
  g.add(new THREE.Points(p, glowMat));
  return g;
}

function shadowTexture() {
  const c = document.createElement("canvas"); c.width = 128 * 4; c.height = 256; const g = c.getContext("2d");
  for (let f = 0; f < 4; f++) { g.save(); g.translate(f * 128 + 64, 0); g.fillStyle = "#fff"; g.filter = "blur(3px)"; const sw = Math.sin((f / 4) * Math.PI * 2) * 20;
    g.beginPath(); g.ellipse(0, 40, 17, 21, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-26, 66); g.lineTo(26, 66); g.lineTo(21, 150); g.lineTo(-21, 150); g.fill();
    g.lineWidth = 15; g.lineCap = "round"; g.strokeStyle = "#fff"; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 10, 145); g.lineTo(s * 8 + s * sw, 242); g.stroke(); } g.lineWidth = 10; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 24, 74); g.lineTo(s * 30 - s * sw * 0.7, 140); g.stroke(); }
    if (f % 2 === 0) g.fillRect(26, 136, 22, 26); g.restore(); }
  const t = new THREE.CanvasTexture(c); return t;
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
    const tm = waterMat.clone(); tm.uniforms = { ...U, uAlpha: { value: 0.8 } };
    this.tide = new THREE.Mesh(new THREE.PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2), tm); this.tide.renderOrder = 4; this.tide.visible = false; this.group.add(this.tide);
    const fg = new THREE.BufferGeometry(), fn = 90, fp = new Float32Array(fn * 3), fc = new Float32Array(fn * 3), fd = new Float32Array(fn * 2);
    for (let i = 0; i < fn; i++) { fc.set(i % 3 ? [0.45, 0.95, 0.85] : [1, 0.75, 0.4], i * 3); fd.set([0.75 + (i % 4) * 0.2, 0], i * 2); }
    fg.setAttribute("position", new THREE.BufferAttribute(fp, 3)); fg.setAttribute("color", new THREE.BufferAttribute(fc, 3)); fg.setAttribute("aData", new THREE.BufferAttribute(fd, 2));
    this.fish = new THREE.Points(fg, glowMat); this.fish.frustumCulled = false; this.fish.renderOrder = 7; this.fish.visible = false; this.group.add(this.fish);
    // 그림자
    this.shGroup = new THREE.Group(); this.shGroup.visible = false; const st = shadowTexture();
    for (let i = 0; i < 26; i++) { const g = new THREE.PlaneGeometry(1.5, 3.4).rotateX(-Math.PI / 2).translate(0, 0, -1.6); const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: st }, f: { value: 0 }, a: { value: 0 } }, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "uniform sampler2D t;uniform float f,a;varying vec2 v;void main(){float k=texture2D(t,vec2((v.x+floor(f))*.25,v.y)).a;gl_FragColor=vec4(.0,.012,.02,k*a*(1.-v.y*.55));}" })); m.renderOrder = 8; m.userData = { k: hash("s", i), off: hash("o", i) }; this.shGroup.add(m); }
    this.group.add(this.shGroup);
    // 문
    const d = new Builder(); d.box(-0.62, 0, 0, 0.14, 2.35, 0.2, "#e9e4d3"); d.box(0.62, 0, 0, 0.14, 2.35, 0.2, "#e9e4d3"); d.box(0, 2.25, 0, 1.38, 0.14, 0.2, "#e9e4d3"); d.box(-0.02, 0.02, 0, 1.08, 2.22, 0.07, "#3f8f87", 0.15); d.box(0.36, 1.02, 0.07, 0.07, 0.07, 0.07, "#e7b23c", 0.8); d.box(-0.02, 1.35, 0.045, 0.5, 0.5, 0.01, "#dffbea", 2.4); d.box(-0.02, 1.35, -0.045, 0.5, 0.5, 0.01, "#dffbea", 2.4); d.box(0, 0, 0, 1.3, 0.03, 0.9, "#8a9a94");
    this.door = mesh(d); this.door.visible = false; this.group.add(this.door);
    this.bus = busMesh(); this.bus.visible = false; this.group.add(this.bus);
    this.cat = catMesh(); this.cat.visible = false; this.group.add(this.cat);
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
  clear() { this.active = {}; this.anchor = {}; this.busState = null; }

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
    U.uWet.value += ((A.rain || A.tide ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.5);
    this.tideLevel = (this.tideLevel || 0) + ((A.tide ? 1 : 0) - (this.tideLevel || 0)) * Math.min(1, dt * 0.18);
    this.tide.visible = this.fish.visible = this.tideLevel > 0.03;
    if (this.tide.visible) {
      this.tide.position.set(p.x, -0.1 + this.tideLevel * 0.42, p.z); this.tide.material.uniforms.uAlpha.value = 0.75 * this.tideLevel;
      const a = this.fish.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) { const s = Math.floor(i / 9), q = i % 9, r = 7 + s * 4.5, w = t * (0.16 + (s % 3) * 0.04) * (s % 2 ? 1 : -1) + s * 1.9 - q * (1.0 / r); a.setXYZ(i, p.sx + Math.cos(w) * r + Math.sin(t + q) * 0.3, this.tide.position.y + 0.05, p.sz + Math.sin(w) * r + Math.cos(t * 1.2 + q) * 0.3); }
      a.needsUpdate = true;
    }
    // 그림자 행인은 가까운 길을 따라 걷는다.
    this.shGroup.visible = !!A.shadow;
    if (A.shadow) {
      if (!this.shRoad || Math.hypot(this.shRoad.x - p.x, this.shRoad.z - p.z) > 34) this.shRoad = this.world.roadPoint(p.x, p.z, 0, 60, 0);
      const r = this.shRoad;
      if (r) for (const m of this.shGroup.children) { const u = m.userData, dir = u.k < 0.75 ? 1 : -1, L = 74, s = (((u.off * L + t * (0.9 + u.k * 0.5) * dir) % L) + L) % L - L / 2, o = (hash(u.off) - 0.5) * Math.max(3, r.w * 0.85); m.position.set(r.x + r.ux * s - r.uz * o, 0.16, r.z + r.uz * s + r.ux * o); m.rotation.y = Math.atan2(r.ux * dir, r.uz * dir) + 0.5; m.material.uniforms.f.value = (t * 5 + u.k * 20) % 4; m.material.uniforms.a.value = 0.85 * smooth(L / 2, L / 2 - 9, Math.abs(s)); }
    }
    this.door.visible = false;
    if (A.door) { const a = this.place("door", p, 28, 110, 0.2); if (a) { this.door.visible = true; this.door.position.set(a.x, 0.12, a.z); this.door.rotation.y = Math.atan2(a.ux, a.uz); } }
    this.updateBus(dt, t);
    void night;
  }

  callBus(stop) {
    if (this.busState) return;
    const s = Math.sign(stop.nx * -stop.uz + stop.nz * stop.ux) || 1;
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
    return got;
  }
}
