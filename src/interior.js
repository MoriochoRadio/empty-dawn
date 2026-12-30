import * as THREE from "three";
import { Builder, rng, rgb } from "./util.js";

const litMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.02 });
const floorMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, metalness: 0.05 });
const glowBasic = new THREE.MeshBasicMaterial({ vertexColors: true });
const windowMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
const poolWater = new THREE.ShaderMaterial({
  uniforms: { uTime: { value: 0 } }, transparent: true,
  vertexShader: "varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
  fragmentShader: `uniform float uTime;varying vec3 vW;
float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 p=vW.xz;float t=uTime*.4;float c=abs(n(p*1.3+t)-n(p*1.3-t*.8+7.));c=smoothstep(.10,.0,c);
vec3 v=normalize(vW-cameraPosition);float fr=pow(1.-max(-v.y,0.),4.);
vec3 col=mix(vec3(.12,.52,.52),vec3(.72,.93,.88),fr*.8)+c*.35;gl_FragColor=vec4(col,.62+fr*.3);}`,
});

const PACK = ["#c8452c", "#e7b23c", "#3f8f6b", "#3c6ea3", "#ece4cf", "#d98a4a", "#7aa7a0", "#b56a5c"];

class Room {
  constructor(seed) {
    this.r = rng(seed);
    this.B = new Builder();
    this.F = new Builder();
    this.G = new Builder();
    this.W = [];
    this.group = new THREE.Group();
    this.col = [];
    this.act = [];
    this.slots = [];
    this.lights = [];
    this.anim = [];
    this.fog = "#8a8f86";
    this.fogDens = 0.02;
    this.amb = 0.8;
    this.top = 3;
  }
  shell(w, h, d, floor, wall, ceil, tile = 0) {
    Object.assign(this, { w, h, d });
    const a = w / 2, b = d / 2;
    const f = rgb(floor);
    const n = tile ? Math.ceil(w / tile) : 1, m = tile ? Math.ceil(d / tile) : 1;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const k = tile ? 0.9 + ((i + j) % 2) * 0.1 + this.r() * 0.04 : 1, c = f.map(v => v * k);
      const x0 = -a + (i * w) / n, x1 = -a + ((i + 1) * w) / n, z0 = -b + (j * d) / m, z1 = -b + ((j + 1) * d) / m;
      this.F.quad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], [0, 1, 0], c);
    }
    const c = rgb(wall), q = rgb(ceil);
    this.B.quad([-a, h, -b], [a, h, -b], [a, h, b], [-a, h, b], [0, -1, 0], q);
    this.B.quad([-a, 0, -b], [a, 0, -b], [a, h, -b], [-a, h, -b], [0, 0, 1], c);
    this.B.quad([a, 0, b], [-a, 0, b], [-a, h, b], [a, h, b], [0, 0, -1], c);
    this.B.quad([-a, 0, b], [-a, 0, -b], [-a, h, -b], [-a, h, b], [1, 0, 0], c);
    this.B.quad([a, 0, -b], [a, 0, b], [a, h, b], [a, h, -b], [-1, 0, 0], c);
    const s = c.map(v => v * 0.6);
    for (const [x, z, ww, dd] of [[0, -b + 0.03, w, 0.05], [0, b - 0.03, w, 0.05], [-a + 0.03, 0, 0.05, d], [a - 0.03, 0, 0.05, d]]) this.B.box(x, 0, z, ww, 0.12, dd, s);
    this.bounds = { x0: -a, x1: a, z0: -b, z1: b };
  }
  box(x, y, z, w, h, d, c, solid = false, rot = 0) {
    this.B.box(x, y, z, w, h, d, c, 0, rot);
    if (solid) this.solid(x, z, rot ? Math.max(w, d) : w, rot ? Math.max(w, d) : d);
  }
  solid(x, z, w, d) { this.col.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); }
  glow(x, y, z, w, h, d, c, e = 1.6, rot = 0) { this.G.box(x, y, z, w, h, d, rgb(c).map(v => v * e), 0, rot); }
  light(x, y, z, c, i, dist = 14) {
    const l = new THREE.PointLight(c, i, dist, 1.6);
    l.position.set(x, y, z);
    this.group.add(l);
    this.lights.push(l);
    return l;
  }
  tubes(rows, cols, c = "#f4fff8", e = 2.2, len = 1.6) {
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++)
      this.glow((j + 0.5 - cols / 2) * (this.w / cols), this.h - 0.06, (i + 0.5 - rows / 2) * (this.d / rows), len, 0.05, 0.22, c, this.r() < 0.08 ? 0.15 : e);
  }
  window(x, y, z, w, h, rot = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), windowMat);
    m.position.set(x, y + h / 2, z);
    m.rotation.y = rot;
    this.group.add(m);
    const c = Math.abs(Math.cos(rot)) > 0.5;
    this.B.box(x, y - 0.06, z, c ? w + 0.16 : 0.1, 0.07, c ? 0.12 : w + 0.16, "#d8d6cb");
    this.B.box(x, y + h, z, c ? w + 0.16 : 0.1, 0.07, c ? 0.12 : w + 0.16, "#d8d6cb");
    this.B.box(x, y, z, c ? 0.06 : 0.1, h, c ? 0.12 : 0.06, "#d8d6cb");
  }
  exit(x, z, rot, label = "밖으로 나가기") {
    this.glow(x, 0.02, z, rot ? 0.06 : 1.5, 2.25, rot ? 1.5 : 0.06, "#cfe0da", 0.7);
    this.B.box(x, 2.27, z, rot ? 0.12 : 1.8, 0.14, rot ? 1.8 : 0.12, "#4a524f");
    this.glow(x, 2.45, z, rot ? 0.1 : 0.62, 0.24, rot ? 0.62 : 0.1, "#3fae74", 1.5);
    this.act.push({ kind: "exit", x, z, r: 2, label });
    this.door = { x, z };
  }
  loot(x, z, label) { this.act.push({ kind: "loot", i: this.act.filter(a => a.kind === "loot").length, x, z, r: 1.7, label }); }
  bed(x, z, label = "누워서 쉬기") { this.act.push({ kind: "sleep", x, z, r: 1.9, label }); }
  /** 물건이 놓인 선반. 앞뒤로 색색의 상자를 채운다. */
  shelf(x, z, w, d, h, tiers, rot = false) {
    const W = rot ? d : w, D = rot ? w : d;
    this.box(x, 0, z, W, 0.14, D, "#8f9591");
    this.solid(x, z, W, D);
    this.B.box(x, 0, z, rot ? 0.05 : W, h, rot ? D : 0.05, "#b9beb8");
    for (let t = 0; t < tiers; t++) {
      const y = 0.16 + (t * (h - 0.2)) / tiers;
      this.B.box(x, y - 0.03, z, W, 0.03, D, "#c9cdc6");
      for (const s of [-1, 1]) for (let p = -w / 2 + 0.1; p < w / 2 - 0.08; ) {
        const c = this.r.pick(PACK), pw = this.r.range(0.09, 0.2), n = this.r.int(2, 5), ph = this.r.range(0.12, (h - 0.2) / tiers - 0.08);
        for (let i = 0; i < n && p < w / 2 - 0.08; i++, p += pw + 0.012) {
          if (this.r() < 0.1) continue;
          const a = p + pw / 2, b = s * d * 0.27;
          this.B.box(rot ? x + b : x + a, y, rot ? z + a : z + b, rot ? d * 0.36 : pw, ph, rot ? pw : d * 0.36, c);
        }
      }
    }
  }
  fridge(x, z, n, rot = 0) {
    for (let i = 0; i < n; i++) {
      const o = (i - (n - 1) / 2) * 0.9, c = Math.cos(rot), s = Math.sin(rot);
      const at = (a, b) => [x + a * c + b * s, z - a * s + b * c];
      const [bx, bz] = at(o, 0);
      this.B.box(bx, 0, bz, 0.9, 2.15, 0.62, "#dfe5e1", 0, rot);
      const [gx, gz] = at(o, 0.315); this.G.box(gx, 0.28, gz, 0.8, 1.7, 0.01, rgb("#dffbff").map(v => v * 1.15), 0, rot);
      for (let t = 0; t < 4; t++) for (let k = 0; k < 6; k++) { const [px, pz] = at(o - 0.31 + k * 0.125, 0.35); this.B.cyl(px, 0.36 + t * 0.41, pz, 0.045, 0.04, 0.24, PACK[(k + t * 2 + i) % 8], 0, 6); }
      const [hx, hz] = at(o + 0.38, 0.4); this.B.box(hx, 0.8, hz, 0.03, 0.6, 0.04, "#6b7370", 0, rot);
    }
    const l = n * 0.9, horiz = Math.abs(Math.cos(rot)) > 0.5;
    this.solid(x, z, horiz ? l : 0.75, horiz ? 0.75 : l);
  }
  finish(type, name) {
    for (const [b, m] of [[this.B, litMat], [this.F, floorMat], [this.G, glowBasic]]) if (!b.empty) this.group.add(new THREE.Mesh(b.geometry(), m));
    this.hemi = new THREE.HemisphereLight("#f3efe2", "#7d7a6d", this.amb);
    this.group.add(this.hemi);
    this.type = type;
    this.name = name;
    return this;
  }
  collide(p, rad = 0.35) {
    const b = this.bounds;
    p.x = Math.min(b.x1 - rad, Math.max(b.x0 + rad, p.x));
    p.z = Math.min(b.z1 - rad, Math.max(b.z0 + rad, p.z));
    for (const [x0, z0, x1, z1] of this.col) {
      if (p.x <= x0 - rad || p.x >= x1 + rad || p.z <= z0 - rad || p.z >= z1 + rad) continue;
      const l = p.x - x0 + rad, r = x1 + rad - p.x, t = p.z - z0 + rad, u = z1 + rad - p.z, m = Math.min(l, r, t, u);
      if (m === l) p.x = x0 - rad; else if (m === r) p.x = x1 + rad; else if (m === t) p.z = z0 - rad; else p.z = z1 + rad;
    }
  }
  tick(t, dt, sky) {
    windowMat.color.copy(sky);
    poolWater.uniforms.uTime.value = t;
    for (const a of this.anim) a(t, dt);
  }
  dispose() { this.group.traverse(o => o.geometry?.dispose()); }
}

const TV = (R, x, y, z, rot = 0) => {
  R.B.box(x, y, z, 1.5, 0.9, 0.08, "#1a1e1e", 0, rot);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.8), new THREE.MeshBasicMaterial({ color: "#bfe6ea" }));
  m.position.set(x + Math.sin(rot) * 0.05, y + 0.45, z + Math.cos(rot) * 0.05);
  m.rotation.y = rot;
  R.group.add(m);
  const l = R.light(x + Math.sin(rot) * 0.9, y + 0.5, z + Math.cos(rot) * 0.9, "#a9dfe6", 2.5, 7);
  R.anim.push(t => {
    const v = 0.62 + 0.2 * Math.sin(t * 1.7) + 0.14 * Math.sin(t * 5.3) * Math.sin(t * 0.9);
    m.material.color.setRGB(0.42 * v, 0.72 * v, 0.76 * v);
    l.intensity = 2.8 * v;
  });
};

const MAKE = {
  store(R) {
    R.shell(9, 2.9, 7.4, "#e6e6dd", "#e9ebe4", "#f1f2ec", 0.6);
    R.tubes(3, 3, "#f2fff9", 2.4);
    for (const x of [-2.1, 0, 2.1]) { R.shelf(x, -0.5, 3, 0.8, 1.45, 4, true); R.loot(x, 1.2, "선반 살펴보기"); }
    R.fridge(0, -3.3, 8); R.loot(0, -2.6, "냉장고 열어 보기");
    R.box(3.4, 0, 2.2, 0.7, 0.95, 2.4, "#cdbb9b", true); R.box(3.4, 0.95, 2.2, 0.76, 0.05, 2.5, "#f0ede2"); R.box(3.4, 1, 2.6, 0.36, 0.3, 0.36, "#3b4442"); R.glow(3.21, 1.08, 2.6, 0.02, 0.2, 0.28, "#9fe3d0", 1.3);
    R.shelf(4.2, 2.2, 2.4, 0.4, 2.1, 5, true);
    R.window(-2.4, 0.5, 3.66, 3.6, 2, Math.PI); R.exit(1.2, 3.62, 0);
    R.box(-3.6, 0.75, 3.1, 1.4, 0.05, 0.5, "#c7a878", true); for (const x of [-4, -3.2]) R.B.cyl(x, 0, 2.6, 0.16, 0.16, 0.5, "#5c6b66", 0, 8);
    R.light(0, 2, 1.4, "#effff6", 3.4, 13); R.light(0, 1.5, -1.9, "#cdf6ff", 1.6, 7);
    R.slots = [[-3.7, 1.5], [-3.7, 0.4], [-3.7, -0.7], [2.2, 2.9], [-1, 2.8], [1, 2.4]]; R.bed(-3.4, 1.9, "의자를 붙이고 눈 붙이기");
    R.amb = 1.15; R.fog = "#8fa39a"; R.fogDens = 0.03;
  },
  pharm(R) {
    R.shell(7.2, 2.9, 6, "#dcded3", "#e8ece2", "#f0f2ea", 0.6);
    R.tubes(2, 2, "#f3fff6", 2.2);
    R.box(0, 0, -0.9, 5, 1, 0.7, "#a9c7b6", true); R.box(0, 1, -0.9, 5.1, 0.05, 0.78, "#f3f1e8"); R.solid(-2.95, -0.9, 1, 0.7);
    for (const x of [-2.2, 0, 2.2]) R.shelf(x, -2.75, 2.1, 0.4, 2.3, 7);
    R.glow(0, 2.3, -2.9, 0.18, 0.5, 0.05, "#3fae74", 1.8); R.glow(0, 2.46, -2.9, 0.5, 0.18, 0.05, "#3fae74", 1.8);
    R.shelf(-3.25, 0.9, 2.4, 0.45, 1.6, 5, true); R.loot(-2.7, 0.9, "약장 살펴보기"); R.loot(1, -0.2, "계산대 살펴보기");
    R.box(2.6, 0, 1.2, 0.6, 0.42, 2, "#8a6a48", true); R.bed(2.2, 1.2, "대기 의자에 눕기");
    R.window(2, 0.6, 2.96, 2.4, 1.8, Math.PI); R.exit(-0.6, 2.92, 0);
    R.light(0, 2.5, 0.6, "#f3fff2", 4, 11); R.amb = 1.1;
    R.slots = [[-2.6, 2.3], [0.8, 2.4], [1.5, 0.2], [-1.6, 0.4], [-0.4, 0.4], [3.1, 2.5]];
  },
  mart(R) {
    R.shell(30, 4.4, 22, "#d9dad0", "#dfe2d8", "#c9cdc6", 1);
    for (let i = 0; i < 5; i++) for (let j = 0; j < 6; j++) R.glow(-12.5 + j * 5, 4.1, -8.6 + i * 4.3, 2.6, 0.06, 0.24, "#f1fff6", R.r() < 0.35 ? 0.12 : 2);
    for (let i = 0; i < 7; i++) for (const z of [-5.2, 2]) { R.shelf(-11.4 + i * 3.6, z, 5.6, 1, 2, 5, true); if ((i + (z > 0)) % 2 === 0) R.loot(-10.4 + i * 3.6, z, "진열대 살펴보기"); }
    R.fridge(0, -10.6, 26); R.loot(-6, -9.8, "냉장 진열대 살펴보기"); R.loot(6, -9.8, "냉장 진열대 살펴보기");
    for (let i = 0; i < 4; i++) { const x = -9 + i * 4; R.box(x, 0, 8, 0.8, 0.9, 2.2, "#7f9a90", true); R.glow(x, 1.6, 7.2, 0.4, 0.4, 0.08, i === 1 ? "#ffc45e" : "#55605c", i === 1 ? 2 : 0.4); R.B.cyl(x, 0.9, 7.2, 0.03, 0.03, 0.7, "#6b7370", 0, 5); }
    for (let i = 0; i < 5; i++) { const x = 8.4 + i * 0.5, z = 9; for (const [w, h, d, y] of [[0.42, 0.03, 0.8, 0.35], [0.42, 0.4, 0.03, 0.35], [0.03, 0.4, 0.8, 0.35]]) R.box(x, y, z, w, h, d, "#9aa6a2"); }
    R.solid(9.4, 9, 2.6, 0.9);
    R.box(12.6, 0, 6, 3.6, 0.5, 2, "#c7b28d", true); R.bed(12, 7.4, "매대 위 이불에 눕기"); R.box(12.6, 0.5, 6, 3.4, 0.16, 1.8, "#c9d7cf");
    R.window(-10, 0.6, 10.94, 6, 2.6, Math.PI); R.exit(3, 10.92, 0);
    for (const [x, z] of [[-9, 0], [3, -5], [9, 4], [-4, 8]]) R.light(x, 3.6, z, "#f2ffee", 14, 20);
    R.amb = 0.85; R.fog = "#7d8a82"; R.fogDens = 0.028;
    R.slots = [[10.4, 8.6], [13.8, 8.4], [14, 3.8], [11, 3.9], [9.6, 5.6], [12.4, 9.6]];
  },
  dept(R) {
    R.shell(28, 9, 30, "#e2d8c2", "#d9ccb2", "#cbbd9f", 2);
    for (let i = 0; i < 4; i++) for (const x of [-7, 7]) { const z = -10.5 + i * 7; R.B.cyl(x, 0, z, 0.55, 0.55, 9, "#efe6d2", 0, 14, false); R.solid(x, z, 1, 1); R.glow(x, 7.9, z, 1.4, 0.05, 1.4, "#ffdf9f", 1); }
    for (let i = 0; i < 40; i++) { const a = R.r() * 6.28, q = Math.sqrt(R.r()) * 2; R.glow(Math.cos(a) * q, 5.6 + R.r() * 2.4, Math.sin(a) * q - 1, 0.07, 0.3, 0.07, "#ffe6b0", 2.6); }
    for (const x of [-1.4, 1.4]) { for (let i = 0; i < 16; i++) R.box(x, i * 0.28, -7 - i * 0.44, 1.4, 0.28, 0.46, i % 2 ? "#5a6361" : "#6d7775"); for (const s of [-0.78, 0.78]) for (let i = 0; i < 16; i++) R.box(x + s, i * 0.28 + 0.2, -7 - i * 0.44, 0.08, 0.85, 0.46, "#a9b9b3"); }
    R.solid(0, -10.5, 4.6, 8);
    const MANN = R.r.pick([5, 6, 7]);
    for (let i = 0; i < MANN; i++) {
      const x = R.r.pick([-10.5, 10.5]) + R.r.range(-1, 1), z = -9 + i * 3.2, c = R.r.pick(["#7d8f86", "#a5553f", "#c7a25a", "#4d6a7d", "#d8cdb6"]), y = 0.24;
      R.box(x, 0, z, 1.1, 0.24, 1.1, "#f3ead6"); R.solid(x, z, 0.9, 0.9);
      R.B.cyl(x, y, z, 0.05, 0.05, 0.75, "#efe6da", 0, 6); R.B.cyl(x, y + 0.45, z, 0.34, 0.2, 0.7, c, 0, 10); R.B.cyl(x, y + 1.02, z, 0.19, 0.2, 0.45, c, 0, 10); R.B.cyl(x, y + 1.45, z, 0.05, 0.05, 0.14, "#efe6da", 0, 6); R.B.blob(x, y + 1.7, z, 0.11, 0.15, 0.12, "#efe6da");
    }
    for (const [x, z] of [[-4, 5], [4, 5], [-4, 0.5], [4, 0.5]]) { R.box(x, 0, z, 2.4, 0.95, 1, "#efe3c8", true); R.glow(x, 0.7, z, 2.3, 0.22, 0.9, "#fff1cf", 0.9); for (let i = 0; i < 9; i++) R.B.cyl(x - 1 + i * 0.25, 0.95, z + R.r.range(-0.3, 0.3), 0.05, 0.04, R.r.range(0.1, 0.24), R.r.pick(PACK), 0, 6); R.loot(x, z + 1, "진열장 살펴보기"); }
    R.box(-11, 0, 8, 2, 0.45, 3.4, "#b9977a", true); R.box(-11, 0.45, 8, 1.9, 0.18, 3.2, "#e6ded0"); R.box(-11, 0.62, 6.9, 1.4, 0.16, 0.6, "#fbf7ee"); R.bed(-9.4, 8, "침구 코너에 눕기");
    R.window(6, 0.4, 14.94, 8, 5, Math.PI); R.window(-6, 0.4, 14.94, 8, 5, Math.PI); R.exit(0, 14.92, 0);
    R.light(0, 6.4, -1, "#ffe2ae", 60, 26); for (const [x, z] of [[-9, 8], [9, 6], [-9, -6], [9, -8]]) R.light(x, 5, z, "#ffdca6", 18, 16);
    R.amb = 0.75; R.fog = "#a8956f"; R.fogDens = 0.02;
    R.slots = [[-9.4, 10.4], [-12.8, 10.4], [-9.2, 6], [-12.8, 5.4], [-7, 9.6], [-10.8, 11]];
  },
  sauna(R) {
    R.shell(18, 3, 14, "#d2a566", "#d9b98a", "#c49b62", 0);
    for (let i = 0; i < 17; i++) R.F.box(-8.8 + i * 1.08, 0.002, 0, 0.02, 0.002, 14, "#a87f49");
    for (const [x, c] of [[-6, "#ff9a4a"], [0, "#ffb45e"], [6, "#9fd8e2"]]) {
      R.B.blob(x, 0.2, -5.6, 2.3, 2.5, 1.9, "#b9794a", 0, 0.03, x); R.solid(x, -5.8, 4, 2.6);
      R.box(x, 0, -3.95, 1.2, 1.35, 0.5, "#8a5a36"); R.glow(x, 0.08, -3.68, 0.86, 1.05, 0.03, c, 1.7); R.light(x, 0.9, -3, c, 8, 6);
    }
    for (let i = 0; i < 9; i++) { const x = -6.6 + (i % 5) * 3.1, z = i < 5 ? 0 : 3; if (i === 7) continue; R.box(x, 0.01, z, 0.95, 0.06, 1.9, R.r.pick(["#c56b52", "#d9a35c", "#8fae9c"])); R.box(x, 0.06, z - 0.75, 0.42, 0.16, 0.26, "#a56f3e"); }
    R.bed(-0.4, 3, "매트에 눕기"); R.bed(-6.6, 0.4, "매트에 눕기");
    TV(R, 8.86, 1.5, 0.5, -Math.PI / 2);
    R.box(6.8, 0, 5.6, 3.4, 1, 0.8, "#a8703f", true); R.fridge(6.8, 6.7, 4, Math.PI); R.loot(5.6, 4.8, "매점 살펴보기"); for (let i = 0; i < 14; i++) R.B.blob(5.6 + (i % 7) * 0.17, 1.08, 5.45 + Math.floor(i / 7) * 0.2, 0.065, 0.085, 0.065, "#a9774f"); R.loot(7.6, 4.8, "달걀 바구니 살펴보기");
    for (let i = 0; i < 9; i++) { R.box(-8.75, 0, -1.8 + i * 0.6, 0.45, 1.9, 0.56, i % 2 ? "#b88b52" : "#c0945a"); R.G.box(-8.51, 1.5, -1.8 + i * 0.6, 0.01, 0.08, 0.14, rgb("#ffe9b8")); } R.solid(-8.75, 0.6, 0.5, 5.4); R.loot(-7.9, 1.6, "락커 열어 보기");
    R.exit(-4, 6.92, 0); R.window(-7, 1.1, 6.94, 2.2, 1.2, Math.PI);
    R.light(0, 2.6, 2, "#ffd49a", 11, 16); R.light(6, 2.5, 4, "#ffdca8", 6, 8);
    for (const x of [-5, 0, 5]) R.glow(x, 2.92, 2, 0.9, 0.06, 0.9, "#ffdfa8", 1.8);
    R.amb = 0.95; R.fog = "#c99a5e"; R.fogDens = 0.03; R.warm = true;
    R.slots = [[1.4, 5.8], [2.4, 4.8], [-1.6, 5.4], [3.2, 2.2], [-3.4, 4.6], [0.2, 5.4]];
  },
  home(R, b) {
    const floor = R.r.pick(["#b98d5c", "#a97f52", "#c6a273"]), wall = R.r.pick(["#ddd3bd", "#cfd3c4", "#d9cdb8", "#c8cdc4"]);
    R.shell(8.4, 2.6, 7, floor, wall, "#e6e2d6");
    for (let i = 0; i < 28; i++) R.F.box(-4.1 + i * 0.3, 0.002, 0, 0.012, 0.002, 7, "#8b673e");
    R.window(-1.2, 0.35, -3.46, 3.8, 1.95);
    R.box(-3.05, 0, -3.2, 0.5, 2.45, 0.12, "#b9a98a"); R.box(0.75, 0, -3.2, 0.5, 2.45, 0.12, "#b9a98a");
    R.box(-0.7, 0, 0.2, 0.95, 0.42, 2.2, R.r.pick(["#7c8f86", "#a86a4d", "#5f7480"]), true); R.box(-0.32, 0.4, 0.2, 0.24, 0.42, 2.2, "#6e7f78");
    R.box(-2.2, 0, 0.2, 0.7, 0.34, 1.1, "#7a5836", true); R.B.cyl(-2.2, 0.34, 0.4, 0.05, 0.045, 0.1, "#f3efe4", 0, 8);
    TV(R, -3.95, 0.52, 0.2, Math.PI / 2); R.box(-3.92, 0, 0.2, 0.45, 0.5, 1.9, "#8a6a48", true);
    R.box(3.1, 0, -2.4, 2, 0.4, 1.9, "#a9885c", true); R.box(3.1, 0.4, -2.4, 1.95, 0.2, 1.85, "#e9e3d5"); R.box(3.2, 0.6, -2.1, 1.7, 0.1, 1.3, R.r.pick(["#8fae9c", "#c98a6a", "#d6b769"])); R.box(3.1, 0.6, -3.1, 0.9, 0.14, 0.4, "#fbf8f0"); R.bed(1.8, -2.2, "침대에 눕기");
    R.box(3.85, 0, 1.4, 0.65, 0.88, 2.6, "#cfc7b2", true); R.box(3.85, 0.88, 1.4, 0.68, 0.05, 2.62, "#8f8a7d"); R.box(3.85, 0.93, 0.9, 0.3, 0.26, 0.3, "#f2f0e8"); R.glow(3.69, 1.02, 0.9, 0.02, 0.05, 0.1, "#ff9a3c", 2.4);
    R.box(3.85, 0, 3.1, 0.7, 1.8, 0.7, "#dfe3df", true); R.loot(3, 2.9, "냉장고 열어 보기"); R.loot(3, 1, "부엌 살펴보기");
    R.box(-3.9, 0, 2.9, 0.5, 2, 1, "#8a6a48", true); R.loot(-3.2, 2.8, "수납장 열어 보기");
    if (b?.apt || R.r() < 0.5) R.box(1.35, 0, -0.9, 0.1, 2.6, 1.2, wall, true);
    R.exit(0.8, 3.42, 0); for (let i = 0; i < 3; i++) R.box(0.2 + i * 0.36, 0, 2.95, 0.1, 0.09, 0.26, R.r.pick(PACK));
    R.B.cyl(-1.4, 2.42, 1.1, 0.3, 0.42, 0.18, "#f3ead6", 0, 12); R.glow(-1.4, 2.4, 1.1, 0.4, 0.03, 0.4, "#ffe0a8", 2); R.light(-1.4, 2.1, 1.1, "#ffd9a0", 6, 9); R.light(3, 2.1, 1.4, "#ffe3b8", 3, 6);
    R.amb = 0.8; R.fog = "#a7977a";
    R.slots = [[-2.8, 2.9], [-1.8, 2.9], [-3.6, -1.7], [-2.2, -2.5], [-0.6, 2.8], [1, -2.6]];
  },
  eat(R) {
    R.shell(8.6, 2.8, 8, "#a88a64", "#d6c6a6", "#cfc0a0", 0.8);
    for (const x of [-2.7, 0.2]) for (const z of [-1.4, 0.8, 2.7]) {
      R.box(x, 0.72, z, 1.2, 0.05, 0.75, "#b98a52"); R.B.cyl(x, 0, z, 0.2, 0.06, 0.72, "#4b5552", 0, 8); R.solid(x, z, 1.2, 0.75);
      for (const s of [-0.85, 0.85]) { R.B.cyl(x + s, 0, z, 0.17, 0.17, 0.44, R.r.pick(["#c8452c", "#3f7f68"]), 0, 10); }
      if (R.r() < 0.6) { R.B.cyl(x + 0.2, 0.77, z, 0.09, 0.12, 0.07, "#f2ede0", 0, 10); R.B.cyl(x - 0.25, 0.77, z + 0.1, 0.035, 0.04, 0.12, "#c9d3cf", 0, 8); }
      R.glow(x, 1.96, z, 0.3, 0.05, 0.3, "#ffd28a", 2.2); R.B.cyl(x, 1.98, z, 0.24, 0.05, 0.2, "#7c3a26", 0, 10); R.B.cyl(x, 2.18, z, 0.012, 0.012, 0.62, "#333", 0, 4);
    }
    R.box(0, 0, -2.7, 6.4, 1.05, 0.6, "#8a5a36", true); R.solid(-3.8, -2.7, 1.2, 0.6); R.box(0, 0, -3.8, 8, 0.9, 0.35, "#9aa39f"); R.B.cyl(1.2, 0.9, -3.75, 0.2, 0.2, 0.3, "#c9d3cf", 0, 12); R.glow(1.2, 0.88, -3.6, 0.3, 0.03, 0.04, "#6fc3ff", 2);
    R.loot(0, -1.9, "주방 살펴보기"); R.loot(2, 2, "카운터 살펴보기"); R.box(3.5, 0, 2, 0.7, 1, 1.4, "#8a5a36", true); R.fridge(3.9, -0.4, 2, -Math.PI / 2); R.loot(3.1, -0.4, "음료 냉장고 열어 보기");
    for (let i = 0; i < 5; i++) R.box(-4.24, 1.75, -1.6 + i * 0.8, 0.03, 0.5, 0.36, "#f4ead0"); 
    R.box(-3.9, 0, 3.2, 0.6, 0.45, 1.3, "#7a5836", true); R.bed(-3.2, 3.2, "긴 의자에 눕기");
    R.exit(2, 3.92, 0); R.window(-1.4, 0.8, 3.96, 3.4, 1.6, Math.PI);
    R.light(-2.6, 1.9, 0.6, "#ffcf8c", 6, 8); R.light(0.6, 1.9, 0.6, "#ffcf8c", 6, 8); R.light(1.5, 2.3, -3, "#ffe7c4", 4, 6);
    R.amb = 0.7; R.fog = "#8f6f4b"; R.slots = [[3.4, 3.4], [0.6, 3.6], [-1.2, 3.5], [-1.2, -1.9], [2.2, -0.9], [-4, 1.6]];
  },
  office(R) {
    R.shell(14, 2.8, 11, "#7f8a86", "#d3d6cc", "#dfe1d8", 0.8);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) R.glow(-5.2 + j * 3.5, 2.75, -3.6 + i * 3.6, 1.2, 0.04, 1.2, "#eefcf4", R.r() < 0.55 ? 0.14 : 1.9);
    for (const z of [-3, 0, 3]) for (const x of [-4.6, -2.8, 0.6, 2.4]) {
      R.box(x, 0.7, z, 1.6, 0.05, 0.8, "#c9b591"); R.solid(x, z, 1.6, 0.8); for (const s of [-0.75, 0.75]) R.box(x + s, 0, z, 0.05, 0.7, 0.7, "#8b9490"); R.box(x, 0.2, z - 0.42, 1.7, 1.05, 0.05, "#8fa39b");
      R.box(x, 0.86, z - 0.15, 0.62, 0.38, 0.04, "#20262a"); R.box(x, 0.75, z - 0.15, 0.1, 0.12, 0.1, "#20262a"); if (R.r() < 0.4) R.glow(x, 0.89, z - 0.125, 0.56, 0.32, 0.01, R.r.pick(["#9fd8e2", "#cfe9d4"]), 1.2); R.box(x, 0.4, z + 0.72, 0.5, 0.08, 0.5, "#3b4442"); R.box(x, 0.48, z + 0.95, 0.48, 0.55, 0.06, "#3b4442"); R.B.cyl(x, 0, z + 0.72, 0.04, 0.04, 0.4, "#6b7370", 0, 6);
      if (R.r() < 0.5) R.B.cyl(x + 0.5, 0.75, z + 0.1, 0.045, 0.045, 0.1, R.r.pick(PACK), 0, 8);
    }
    R.loot(-3.7, 1.2, "서랍 열어 보기"); R.loot(1.5, -1.8, "서랍 열어 보기"); R.loot(5.7, -3.8, "탕비실 살펴보기"); R.box(6.5, 0, -4, 0.8, 0.95, 2, "#c7a878", true); R.B.cyl(6.4, 0.95, -3.6, 0.13, 0.13, 0.4, "#dfe5e1", 0, 10); R.glow(6.26, 1.05, -3.6, 0.01, 0.05, 0.05, "#ff5a3c", 2.5);
    R.box(6.2, 0, 1.4, 1, 0.42, 2.4, "#6f8078", true); R.box(6.6, 0.42, 1.4, 0.25, 0.45, 2.4, "#61726a"); R.bed(5.2, 1.4, "소파에 눕기");
    R.window(-3.5, 0.7, -5.46, 6, 1.8); R.window(3.5, 0.7, -5.46, 6, 1.8); R.exit(5, 5.42, 0);
    R.light(-3.5, 2.4, -0.4, "#eafff4", 7, 12); R.light(3.8, 2.4, 1.6, "#eafff4", 7, 11); R.amb = 0.65; R.fog = "#6d7f7a"; R.fogDens = 0.035;
    R.slots = [[5.6, 3.6], [6.4, 3.2], [4.4, 3], [4.4, -0.4], [6.4, -0.6], [3.8, 4.8]];
  },
  school(R) {
    R.shell(10, 3.1, 9, "#a9804f", "#d8d5bf", "#e4e2d4");
    for (let i = 0; i < 33; i++) R.F.box(-4.9 + i * 0.3, 0.002, 0, 0.014, 0.002, 9, "#7f5d36");
    R.box(0, 0.9, -4.42, 5.6, 1.35, 0.06, "#2f5a49"); R.box(0, 0.84, -4.38, 5.8, 0.06, 0.12, "#a9804f"); for (let i = 0; i < 5; i++) R.box(-1.8 + i * 0.36, 1.55 + (i % 2) * 0.1, -4.385, 0.24, 0.025, 0.01, "#e6ebe2"); 
    R.box(0, 0, -3.2, 1.1, 1, 0.6, "#94693a", true);
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const x = -3 + i * 1.9, z = -1.5 + j * 1.35; R.box(x, 0.68, z, 0.68, 0.04, 0.48, "#cfa76b"); for (const [a, b] of [[-0.3, -0.2], [0.3, -0.2], [-0.3, 0.2], [0.3, 0.2]]) R.box(x + a, 0, z + b, 0.03, 0.68, 0.03, "#7f8b86"); R.box(x, 0.4, z + 0.5, 0.4, 0.04, 0.36, "#cfa76b"); R.box(x, 0.44, z + 0.68, 0.4, 0.4, 0.03, "#cfa76b"); R.solid(x, z + 0.2, 0.7, 0.9); }
    for (const z of [-2.4, 0.2, 2.8]) R.window(4.96, 0.95, z, 2.2, 1.6, -Math.PI / 2);
    R.box(-4.7, 0, 2, 0.5, 1.2, 3.4, "#b98a52", true); R.loot(-4, 2, "사물함 열어 보기"); R.loot(0, -2.5, "교탁 살펴보기"); R.loot(2.8, 3.6, "책상 서랍 살펴보기"); R.B.cyl(-4.6, 1.2, 1, 0.12, 0.16, 0.2, "#8d5a3c", 0, 8); R.B.blob(-4.6, 1.6, 1, 0.26, 0.3, 0.26, "#55704b");
    R.bed(1.6, 4, "책상에 엎드리기"); R.exit(-3, 4.42, 0); R.B.cyl(0, 2.62, -4.4, 0.0, 0.0, 0.01, "#fff", 0, 3);
    R.light(3.4, 2, 0, "#ffd9a4", 12, 11); R.light(-2, 2.6, 0, "#f6ecd0", 5, 9); R.amb = 0.9; R.fog = "#b59a6c";
    R.slots = [[-4.4, -2.6], [-3.6, -3.4], [3.8, -3.4], [0.2, 4], [3.9, 4], [-4.3, -1.4]];
  },
  subway(R) {
    R.shell(12, 3.6, 46, "#b7bab1", "#c9cfc6", "#a9afa8", 1.2);
    for (let i = 0; i < 9; i++) R.glow(-1.6, 3.5, -20 + i * 5, 0.22, 0.05, 3, "#effff8", i % 4 === 2 ? 0.2 : 2.2);
    for (let i = 0; i < 5; i++) { const z = -18 + i * 9; R.box(-1.5, 0, z, 0.8, 3.6, 0.8, "#dfe3da", true); R.box(-1.5, 1.4, z, 0.84, 0.5, 0.84, "#2f7d6b"); }
    R.box(-3.2, 0, 4, 0.6, 0.42, 3, "#8a6a48", true); R.bed(-3.8, 4, "벤치에 눕기");
    for (let i = 0; i < 15; i++) { const z = -21 + i * 3; R.box(2.6, 0, z, 0.16, 2.5, 0.22, "#8b9794"); R.B.box(2.6, 0, z + 1.5, 0.05, 1, 2.6, "#a9bab5"); }
    R.box(2.6, 2.5, 0, 0.3, 0.55, 46, "#4d6a63"); R.solid(4.4, 0, 3.4, 46); R.box(4.5, 0.001, 0, 3, 0.002, 46, "#15191a");
    R.box(-5.6, 0, -6, 0.75, 1.9, 1.05, "#2d6fa8", true); R.glow(-5.2, 0.85, -6, 0.03, 0.9, 0.8, "#e6f6ef", 1.6); R.loot(-4.8, -6, "자판기 눌러 보기"); R.loot(-3.8, 6.4, "벤치 밑 살펴보기");
    const train = new THREE.Group(), T = new Builder(), TG = new Builder();
    for (let c = 0; c < 2; c++) { const z = (c - 0.5) * 20; T.box(0, 0.1, z, 2.6, 0.9, 19.4, "#c9d2cd"); T.box(0, 2, z, 2.6, 0.9, 19.4, "#c9d2cd"); T.box(0, 0.75, z, 2.64, 0.12, 19.4, "#2f7d6b"); TG.box(0, 0.98, z, 2.5, 1.04, 19.2, rgb("#ffeccb").map(v => v * 1.25)); for (let i = 0; i < 9; i++) T.box(0, 0.98, z - 9.6 + i * 2.4, 2.62, 1.04, i % 2 ? 0.9 : 0.4, "#c9d2cd"); }
    train.add(new THREE.Mesh(T.geometry(), litMat), new THREE.Mesh(TG.geometry(), glowBasic)); train.position.set(4.4, 0, 90); R.group.add(train);
    R.train = { at: 0, here: false, act: { kind: "train", x: 2.6, z: 0, r: 0, label: "열차 타기" } }; R.act.push(R.train.act);
    R.anim.push((t, dt) => { const q = (R.train.at += dt) % 46; const z = q < 7 ? 90 * Math.pow(1 - q / 7, 2.2) : q < 30 ? 0 : -110 * Math.pow((q - 30) / 16, 2); train.position.z = z; R.train.here = q >= 7 && q < 30; R.train.act.r = R.train.here ? 24 : 0; });
    R.exit(-3.4, 22.92, 0, "계단으로 나가기");
    for (const z of [-15, -4, 7, 17]) R.light(-1.6, 3, z, "#eafff4", 12, 15); R.amb = 0.7; R.fog = "#5d706b"; R.fogDens = 0.04;
    R.slots = [[-5.2, 2], [-5.2, 4], [-5.2, 6], [-3.4, 8], [-5.2, 8], [-5.2, 0]];
  },
  pool(R) {
    R.shell(34, 5.4, 34, "#cfe3da", "#dcebe2", "#d3e2d8", 1);
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i || j) { const x = i * 6.4, z = j * 6.4 - 0.1; if (j === 2 && i === 0) continue; R.box(x, 0, z, 1.3, 5.4, 1.3, "#e6f1ea", true); }
    for (const [x, z, w, d] of [[0, -16.9, 10, 0.1], [-16.9, 0, 0.1, 10], [16.9, 0, 0.1, 10]]) R.glow(x, 1.2, z, w, 2.8, d, "#c9f0dc", 0.8);
    for (let i = 0; i < 6; i++) { const z = -8 + i * 0.4; R.box(9.6, 0, z, 3, 0.35 + i * 0.35, 0.4, "#f0f6f1", i === 0); }
    const w = new THREE.Mesh(new THREE.PlaneGeometry(33.8, 33.8), poolWater); w.rotation.x = -Math.PI / 2; w.position.y = 0.34; R.group.add(w);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.15, 10, 22), new THREE.MeshStandardMaterial({ color: "#e0573f", roughness: 0.35 })); ring.rotation.x = Math.PI / 2; R.group.add(ring); R.anim.push(t => { ring.position.set(-3 + Math.sin(t * 0.11) * 2, 0.42 + Math.sin(t * 0.8) * 0.02, -3 + Math.cos(t * 0.09) * 2); ring.rotation.z = t * 0.05; });
    R.exit(0, 16.9, 0, "문을 열고 돌아가기"); R.loot(9.6, -5, "계단 아래 살펴보기"); R.loot(-13, -13, "물속에 반짝이는 것 줍기");
    for (const [x, z] of [[0, -12], [-12, 3], [12, 3], [0, 9]]) R.light(x, 3.4, z, "#e6fff2", 13, 24); R.amb = 0.8; R.fog = "#8fbdb0"; R.fogDens = 0.026; R.wet = true;
    R.slots = [];
  },
};

export function makeInterior(type, seed, b, name) {
  const R = new Room(seed);
  (MAKE[type] || MAKE.home)(R, b);
  return R.finish(MAKE[type] ? type : "home", name);
}

/** 거점에 놓은 물건을 그린다. */
export function decorate(R, list) {
  if (R.decor) { R.group.remove(R.decor); R.decor.traverse(o => o.geometry?.dispose()); }
  const g = (R.decor = new THREE.Group()), B = new Builder(), G = new Builder();
  list.slice(0, R.slots.length).forEach((k, i) => {
    const [x, z] = R.slots[i];
    if (k === "blanket") { B.box(x, 0.01, z, 0.95, 0.08, 1.5, "#c98a5a", 0, i); B.box(x, 0.09, z, 0.6, 0.1, 0.8, "#dba877", 0, i + 0.2); }
    if (k === "lamp") { B.cyl(x, 0, z, 0.16, 0.14, 0.04, "#4a4f4c", 0, 12); B.cyl(x, 0, z, 0.018, 0.018, 1.25, "#4a4f4c", 0, 6); G.cyl(x, 1.2, z, 0.26, 0.15, 0.3, rgb("#ffcf86").map(v => v * 1.7), 0, 14); const l = new THREE.PointLight("#ffc27a", 5, 7, 1.6); l.position.set(x, 1.3, z); g.add(l); }
    if (k === "radio") { B.box(x, 0, z, 0.5, 0.4, 0.3, "#8a6a48"); B.box(x, 0.4, z, 0.46, 0.26, 0.2, "#a8703f"); G.box(x + 0.1, 0.5, z + 0.105, 0.16, 0.07, 0.01, rgb("#ffc870").map(v => v * 1.8)); }
    if (k === "plant") { B.cyl(x, 0, z, 0.15, 0.2, 0.32, "#b5714a", 0, 10); for (let n = 0; n < 4; n++) B.blob(x + Math.sin(n * 1.7) * 0.14, 0.52 + n * 0.12, z + Math.cos(n * 1.7) * 0.14, 0.17, 0.2, 0.17, "#5c7d52", 0, 0.2, n); }
    if (k === "stove") { B.cyl(x, 0, z, 0.24, 0.24, 0.08, "#3b4442", 0, 14); G.cyl(x, 0.12, z, 0.17, 0.17, 0.3, rgb("#ff7a2e").map(v => v * 1.9), 0, 14); B.cyl(x, 0.44, z, 0.24, 0.22, 0.08, "#3b4442", 0, 14); B.cyl(x, 0.52, z, 0.13, 0.1, 0.16, "#c9b26a", 0, 12); const l = new THREE.PointLight("#ff8a3e", 4, 6, 1.6); l.position.set(x, 0.6, z); g.add(l); }
    if (k === "globe") { B.box(x, 0, z, 0.4, 0.45, 0.4, "#a9885c"); B.cyl(x, 0.45, z, 0.13, 0.11, 0.07, "#5a4030", 0, 12); G.blob(x, 0.64, z, 0.13, 0.13, 0.13, rgb("#cfeef2").map(v => v * 1.1)); }
  });
  if (!B.empty) g.add(new THREE.Mesh(B.geometry(), litMat));
  if (!G.empty) g.add(new THREE.Mesh(G.geometry(), glowBasic));
  R.group.add(g);
}
