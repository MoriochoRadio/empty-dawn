import { ink } from "./ink.js";
import * as THREE from "three";
import { Builder, rng, rgb } from "../util.js";
import { U, skyMat, common } from "../materials.js";
import { L, K, kitMaterial, solidMat, glassMat } from "./core.js";
import { Placer, size as modelSize } from "./models.js";
import { Sun } from "./light.js";
import { thing } from "./things.js";

/* 건물 안을 짓는 도구. 바닥 가운데가 원점이고 단위는 미터. 벽 이름: n(-z) s(+z) w(-x) e(+x) */
const F3 = (a, n) => new THREE.Float32BufferAttribute(a, n);
/** 반들거리는 바닥. 거칠기가 낮을수록 방이 비친다. */
export const floorMat = kitMaterial({}, {
  vHead: "attribute vec3 color;attribute vec2 aMat;varying vec3 vC;flat varying vec2 vM;", vBody: "vC=color;vM=aMat;", fHead: "varying vec3 vC;flat varying vec2 vM;",
  body: "vec3 kT=vec3(1,0,0),kB=vec3(0,0,-1),kN=vec3(0,1,0);if(vM.x>=0.){diffuseColor.rgb=layer(int(vM.x+.5),vec2(vW.x,-vW.z),kT,kB,kN,.7)*vC;sR=clamp(sR*vM.y,.04,1.);}else{vec2 q=vec2(vW.x,vW.z)/.6;vec2 f=abs(fract(q)-.5);float j=smoothstep(.489,.497,max(f.x,f.y));float v=h21(floor(q)+3.);diffuseColor.rgb=vC*(.93+.1*v)*mix(1.,.55,j)*(.9+.2*vnoise(vW.xz*1.7));sR=vM.y*(.75+.5*vnoise(vW.xz*2.3))+j*.4;}",
  end: "{vec3 v=normalize(vW-cameraPosition);float fr=.035+.965*pow(1.-max(dot(-v,sN),0.),5.);fr*=1.-smoothstep(.15,.75,roughnessFactor);outgoingLight+=mirror(sN*.5,roughnessFactor*.8)*fr*uMirrorOn;}",
});
/** 진열된 물건 그림 */
const goodsMat = kitMaterial({}, { vHead: "attribute vec2 aUv;varying vec2 vU;", vBody: "vU=aUv;", fHead: "varying vec2 vU;uniform sampler2D tGoods;", body: "diffuseColor.rgb=texture2D(tGoods,vU).rgb*1.15;sR=.42;" });
const cardMat = (map, emi) => { const m = kitMaterial({ side: THREE.DoubleSide, transparent: false }, { vBody: "vCu=uv;", vHead: "varying vec2 vCu;", fHead: "varying vec2 vCu;uniform sampler2D tCard;uniform float uCard;", body: "vec4 q=texture2D(tCard,vCu);if(q.a<.4)discard;diffuseColor.rgb=q.rgb;sR=.55;sE=q.rgb*uCard;" }); const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.uniforms.tCard = { value: map }; s.uniforms.uCard = typeof emi === "object" ? emi : { value: emi }; }; return m; };
/** 창으로 들어오는 빛줄기 */
const shaftU = { uDir: { value: new THREE.Vector3(0, -1, 0) }, uCol: { value: new THREE.Color() } };
const shaftMat = new THREE.ShaderMaterial({ uniforms: { ...U, ...shaftU }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  vertexShader: "uniform vec3 uDir;attribute float aT;varying float vT;varying vec3 vW;varying vec2 vQ;void main(){vT=aT;vQ=uv;vec3 p=position+uDir*aT*7.;vW=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}",
  fragmentShader: `${common}\nuniform vec3 uCol;varying float vT;varying vec3 vW;varying vec2 vQ;void main(){if(vW.y<.02)discard;float n=vnoise(vW.xz*1.4+vW.y*.7+uTime*.05)*.6+vnoise(vW.xy*3.1-uTime*.03)*.4;float e=smoothstep(0.,.12,vQ.x)*smoothstep(1.,.88,vQ.x);gl_FragColor=vec4(uCol*(1.-vT)*(1.-vT)*(.35+n)*e*smoothstep(0.,.06,vT)*.014,1.);}` });
const dustMat = new THREE.ShaderMaterial({ uniforms: { ...U, ...shaftU }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: "attribute vec3 aR;uniform float uTime;varying float vA;void main(){vec3 p=position+vec3(sin(uTime*.13*aR.x+aR.y*20.),sin(uTime*.09*aR.y+aR.z*20.),cos(uTime*.11*aR.z+aR.x*20.))*.35;vec4 q=viewMatrix*vec4(p,1.);vA=smoothstep(7.,1.,-q.z)*smoothstep(.25,.8,-q.z)*(.4+.6*sin(uTime*.6+aR.x*30.));gl_Position=projectionMatrix*q;gl_PointSize=clamp(9./-q.z,1.,5.);}",
  fragmentShader: "uniform vec3 uCol;varying float vA;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4((uCol*.12+.03)*max(vA,0.)*smoothstep(.5,.1,d),1.);}" });

export const canvas = (w, h, f) => { const t = new THREE.CanvasTexture(ink(w, h, g => { g.textAlign = "center"; g.textBaseline = "middle"; f(g, w, h); }, () => { t.needsUpdate = true; })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const FONT = { black: '"Black Han Sans","Gothic A1",sans-serif', do: '"Do Hyeon","Gothic A1",sans-serif', jua: '"Jua","Gothic A1",sans-serif', plain: '"Gothic A1","Malgun Gothic",sans-serif', pen: '"Yeon Sung","Jua",cursive' };

let BAKE = null;
export class Room {
  constructor(seed) {
    this.r = rng(`room${seed}`); this.seed = seed; this.group = new THREE.Group(); this.P = new Builder(); this.F = new Builder(); this.Gl = new Builder(); this.I = new Placer();
    this.col = []; this.act = []; this.slots = []; this.anim = []; this.holes = []; this.lamps = []; this.goods = { p: [], n: [], u: [] }; this.rows = new Map(); this.own = []; this.sunSide = "s"; this.sunAmt = 1; this.exp = 1; this.amb = 0.35; this.far = -0.15; this.items = [];
  }
  /** 다음 물건의 재질 */
  m(l = -1, r = 0.62) { this.P.m(typeof l === "string" ? L[l] : l, r); return this; }
  /** floor/wall/ceil: [색, 재질 이름 또는 -1, 거칠기] */
  shell(w, h, d, floor, wall, ceil, skirt = "#6a6c68") { Object.assign(this, { w, h, d, wall, ceil, skirt }); const a = w / 2, b = d / 2; this.bounds = { x0: -a, x1: a, z0: -b, z1: b }; this.F.m(typeof floor[1] === "string" ? L[floor[1]] : floor[1], floor[2]); this.F.quad([-a, 0, b], [a, 0, b], [a, 0, -b], [-a, 0, -b], [0, 1, 0], rgb(floor[0])); }
  box(x, y, z, w, h, d, c, solid = false, rot = 0) { this.P.box(x, y, z, w, h, d, c, 0, rot); if (solid) this.solid(x, z, rot ? Math.max(w, d) : w, rot ? Math.max(w, d) : d); return this; }
  cyl(x, y, z, r0, r1, h, c, seg = 20) { this.P.cyl(x, y, z, r0, r1, h, c, 0, seg); return this; }
  /** 스스로 빛나는 판 */
  glow(x, y, z, w, h, d, c, e = 1.6, rot = 0) { this.P.m(-1, 0.9); this.P.box(x, y, z, w, h, d, c, e, rot); return this; }
  solid(x, z, w, d) { this.col.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]); return this; }
  put(n, x, y, z, rot = 0, s = 1, solid = 0, tint = null) { this.I.put(n, x, y, z, rot, s, tint); if (solid) { const q = modelSize(n), c = Math.abs(Math.cos(rot)), k = Math.abs(Math.sin(rot)); this.solid(x, z, (q.x * c + q.z * k) * s * solid, (q.x * k + q.z * c) * s * solid); } return this; }
  /** 빛. omni 는 전구처럼 사방으로, 아니면 아래로만 퍼진다. */
  light(x, y, z, c, i, dist = 9, omni = true, flick = 0) { const q = rgb(c); this.lamps.push([x, y, z, q[0] * i, q[1] * i, q[2] * i, dist, (omni ? 2 : 0) + flick]); return this; }
  /** 천장 형광등 */
  tube(x, z, len = 1.2, rot = 0, c = "#eefaff", i = 9, y = this.h) { const bad = this.r() < 0.07; this.m(-1, 0.4).box(x, y - 0.07, z, len + 0.1, 0.07, 0.26, "#d9dbd8", false, rot); this.glow(x, y - 0.1, z, len, 0.035, 0.09, c, bad ? 0.5 : 5, rot); this.light(x, y - 0.2, z, c, bad ? i * 0.35 : i, 9.5, false, bad ? 0.95 : 0); return this; }
  /** 천장에 박힌 네모 등 */
  panel(x, z, w = 1.2, d = 0.6, c = "#f4fbff", i = 9, on = true) { this.m(-1, 0.4).box(x, this.h - 0.025, z, w + 0.06, 0.03, d + 0.06, "#cfd1cd"); this.glow(x, this.h - 0.035, z, w, 0.02, d, on ? c : "#8b8f8f", on ? 3.2 : 0.1); if (on) this.light(x, this.h - 0.15, z, c, i, 10, false); return this; }
  pos(side, u, y, out = 0) { const a = this.w / 2 + out, b = this.d / 2 + out; return side === "n" ? [u, y, -b] : side === "s" ? [u, y, b] : side === "w" ? [-a, y, u] : [a, y, u]; }
  /** 벽에 창을 뚫는다. u 는 벽을 따라간 자리, n 은 창살로 나눈 칸 수 */
  window(side, u, y, w, h, { n = 2, frame = "#dfe0dc", glass = true, sill = true, shaft = true, curtain = null, blind = 0 } = {}) {
    this.holes.push({ side, u0: u - w / 2, u1: u + w / 2, y0: y, y1: y + h }); const ns = side === "n" || side === "s", o = side === "n" || side === "w" ? -1 : 1, B = (uu, yy, ww, hh, dd, off, c) => { const [x, , z] = this.pos(side, uu, 0, off); this.P.box(x, yy, z, ns ? ww : dd, hh, ns ? dd : ww, c); };
    this.m(-1, 0.4); for (const v of [y, y + h - 0.06]) B(u, v, w, 0.06, 0.1, 0.09, frame); for (let i = 0, N = Math.max(1, n); i <= N; i++) B(u - w / 2 + 0.03 + ((w - 0.06) * i) / N, y, 0.06, h, 0.1, 0.09, frame); if (sill) B(u, y - 0.05, w + 0.12, 0.05, 0.16, -0.05, frame);
    if (glass) { const [x, , z] = this.pos(side, u, 0, 0.09); this.Gl.box(x, y, z, ns ? w : 0.01, h, ns ? 0.01 : w, "#a9c0bd"); }
    if (curtain) { this.m("plaster", 0.95); const f = 0.09; for (const s of [-1, 1]) { const ww = w * 0.24, k = Math.round(ww / f); for (let i = 0; i < k; i++) { const uu = u + s * (w / 2 + 0.1 - i * f); const [x, , z] = this.pos(side, uu, 0, -0.1 - (i % 2) * 0.035); this.P.cyl(x, Math.max(0.03, y - 0.5), z, 0.055, 0.05, y + h + 0.12 - Math.max(0.03, y - 0.5), curtain, 0, 10, false); } } this.m(-1, 0.3); const [x, , z] = this.pos(side, u, 0, -0.12); this.P.box(x, y + h + 0.1, z, ns ? w + 0.5 : 0.03, 0.03, ns ? 0.03 : w + 0.5, "#8d8f8c"); }
    if (blind) { this.m(-1, 0.5); const k = Math.floor((h * blind) / 0.05); for (let i = 0; i < k; i++) { const [x, , z] = this.pos(side, u, 0, -0.03); this.P.box(x, y + h - 0.03 - i * 0.05, z, ns ? w - 0.1 : 0.035, 0.004, ns ? 0.035 : w - 0.1, "#d9d8d0"); } }
    if (shaft) (this.shafts ||= []).push({ side, u, y, w, h, o }); return this;
  }
  /** 나가는 문. kind: glass 자동문, steel 현관문, wood 나무문, stairs 계단 */
  exit(side, u, kind = "glass", label = "밖으로 나가기") {
    const ns = side === "n" || side === "s", [x, , z] = this.pos(side, u, 0), B = (uu, y, w, h, d, off, c, e = 0) => { const [a, , b] = this.pos(side, uu, 0, off); this.P.box(a, y, b, ns ? w : d, h, ns ? d : w, c, e); };
    if (kind === "glass") { this.window(side, u, 0.02, 1.9, 2.25, { n: 2, frame: "#8f9694", sill: false, shaft: false }); this.m(-1, 1.25); for (const s of [-1, 1]) B(u + s * 0.11, 0.9, 0.025, 0.42, 0.04, -0.01, "#c9ccca"); this.m("wood", 0.9); }
    else { const c = kind === "steel" ? "#5e6a68" : "#8a5b34"; this.m(-1, 0.45); for (const s of [-1, 1]) B(u + s * 0.52, 0, 0.09, 2.16, 0.14, -0.05, "#c9c6bb"); B(u, 2.12, 1.13, 0.09, 0.14, -0.05, "#c9c6bb"); if (kind === "steel") this.m(-1, 0.42); else this.m("wood", 0.7); B(u, 0.01, 0.96, 2.11, 0.06, -0.02, kind === "steel" ? c : "#e0b48a"); if (kind === "steel") { this.m(-1, 0.25); B(u + 0.36, 0.95, 0.075, 0.3, 0.03, -0.065, "#17191a"); B(u + 0.36, 1.18, 0.03, 0.012, 0.004, -0.083, "#7fd6ff", 2.4); this.m(-1, 1.3); B(u + 0.36, 0.98, 0.04, 0.03, 0.05, -0.09, "#b9bcba"); B(u, 1.5, 0.02, 0.02, 0.02, -0.06, "#c9ccca"); } else { this.m(-1, 1.3); B(u + 0.38, 1, 0.04, 0.04, 0.07, -0.07, "#c7a24c"); } }
    this.card(...this.pos(side, u, 2.42, -0.03), 0.44, 0.22, side, "exit", (g, w, h) => { g.fillStyle = "#0f8a4c"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.beginPath(); g.arc(w * 0.27, h * 0.22, 15, 0, 7); g.fill(); g.lineWidth = 15; g.lineCap = "round"; g.strokeStyle = "#fff"; g.beginPath(); g.moveTo(w * 0.25, h * 0.38); g.lineTo(w * 0.2, h * 0.6); g.lineTo(w * 0.29, h * 0.72); g.lineTo(w * 0.27, h * 0.92); g.moveTo(w * 0.2, h * 0.6); g.lineTo(w * 0.12, h * 0.78); g.moveTo(w * 0.25, h * 0.4); g.lineTo(w * 0.36, h * 0.52); g.moveTo(w * 0.24, h * 0.42); g.lineTo(w * 0.13, h * 0.5); g.stroke(); g.font = `64px ${FONT.do}`; g.fillText("비상구", w * 0.68, h * 0.53); }, 1.7);
    this.act.push({ kind: "exit", x, z, r: 2, label }); this.door = { x, z }; return this;
  }
  /** 그림이나 글씨 한 장. emi 는 뒤에서 비추는 정도 */
  card(x, y, z, w, h, side, key, draw, emi = 0, tilt = 0, wide = 0) {
    // 이름이 = 로 시작하면 같은 그림을 나눠 쓴다.
    let mt = key[0] === "=" && (this.cards ||= new Map()).get(key); if (!mt) { const px = wide || Math.min(1024, Math.round((420 * w) / Math.min(w, h * 2.5))), t = canvas(px, Math.round((px * h) / w), draw); mt = cardMat(t, emi); this.own.push(t, mt); if (key[0] === "=") this.cards.set(key, mt); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mt); m.receiveShadow = true; m.position.set(x, y, z); m.rotation.set(tilt, typeof side === "number" ? side : { n: 0, s: Math.PI, w: Math.PI / 2, e: -Math.PI / 2 }[side], 0, "YXZ"); this.group.add(m); return m;
  }
  /** 비스듬한 판. z0→z1 로 가며 y0→y1 로 오른다. */
  slab(x, y0, z0, y1, z1, w, h, c) { const a = w / 2, P = this.P, col = rgb(c), p = (s, y, z) => [x + s * a, y, z], l = Math.hypot(z1 - z0, y1 - y0), n = [0, Math.abs(z1 - z0) / l, ((z0 - z1) * (y1 - y0)) / l / Math.abs(z1 - z0)], q = z1 < z0; const A = p(q ? -1 : 1, y0, z0), B = p(q ? 1 : -1, y0, z0), C = p(q ? 1 : -1, y1, z1), D = p(q ? -1 : 1, y1, z1), up = v => [v[0], v[1] + h, v[2]]; P.quad(up(A), up(B), up(C), up(D), n, col); P.quad(D, C, B, A, n.map(v => -v), col); P.quad(p(1, y0, z0), p(1, y1, z1), up(p(1, y1, z1)), up(p(1, y0, z0)), [1, 0, 0], col); P.quad(p(-1, y1, z1), p(-1, y0, z0), up(p(-1, y0, z0)), up(p(-1, y1, z1)), [-1, 0, 0], col); return this; }
  loot(x, z, label, at) { const i = this.act.filter(a => a.kind === "loot").length; this.act.push({ kind: "loot", i, x, z, r: 1.7, label }); if (at) this.items[i] = at; return this; }
  bed(x, z, label = "누워서 쉬기") { this.act.push({ kind: "sleep", x, z, r: 1.9, label }); return this; }
  /** 같은 물건을 줄지어 놓는다. */
  row(k, x, y, z, nx, nz, dx, dz, rot = 0, miss = 0.08) { const a = this.rows.get(k) || []; this.rows.set(k, a); const c = Math.cos(rot), s = Math.sin(rot); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { if (this.r() < miss) continue; const u = (i - (nx - 1) / 2) * dx, v = (j - (nz - 1) / 2) * dz; a.push([x + u * c + v * s, y, z - u * s + v * c, rot + (this.r() - 0.5) * 0.16]); } return this; }
  /** 그림 물건이 찬 선반 한 면. rot 방향으로 앞이 보인다. */
  goodsFace(x, z, w, tiers, rot, y0 = 0.12, th = 0.36, dep = 0.36, start = 0) {
    const c = Math.cos(rot), s = Math.sin(rot), at = (u, y, v) => [x + u * c + v * s, y, z - u * s + v * c], n = [s, 0, c], off = Math.floor(this.r() * 9) / 9, G = this.goods; this.m(-1, 0.45);
    for (let j = 0; j < tiers; j++) { const y = y0 + j * th, t = (j + start) % 6; const [a, , b] = at(0, 0, 0); this.P.box(a, y - 0.025, b, w, 0.02, dep, "#d5d7d2", 0, rot); const [e, , f] = at(0, 0, dep / 2 + 0.006); this.P.box(e, y - 0.045, f, w, 0.045, 0.012, "#eceee9", 0, rot);
      for (let u = -w / 2; u < w / 2 - 0.05; ) { const q = Math.min(w / 2 - u, 0.22 + this.r() * 0.42), v = dep / 2 - 0.02 - this.r() * 0.09, h = th - 0.035, p = [at(u, y, v), at(u + q, y, v), at(u + q, y + h, v), at(u, y + h, v)], U0 = (u + w / 2) / 3 + off, U1 = U0 + q / 3, V0 = t / 6 + 0.014, V1 = V0 + (h / 0.383) * (1 / 6) * 0.98; for (const i of [0, 1, 2, 0, 2, 3]) { G.p.push(...p[i]); G.n.push(...n); G.u.push(i === 1 || i === 2 ? U1 : U0, i > 1 ? V1 : V0); } u += q; } }
    return this;
  }
  /** 앞뒤로 물건이 찬 진열대 */
  gondola(x, z, w, rot = 0, tiers = 4) { const h = tiers * 0.36 + 0.14, side = Math.abs(Math.sin(rot)) > 0.5; this.m(-1, 0.5).box(x, 0, z, w, 0.1, 0.84, "#7d817e", false, rot).box(x, 0, z, w, h + 0.05, 0.03, "#b9bdb8", false, rot); const c = Math.cos(rot), s = Math.sin(rot); for (const q of [-1, 1]) { this.box(x + q * (w / 2) * c, 0, z - q * (w / 2) * s, 0.03, h + 0.05, 0.84, "#c9ccc7", false, rot); this.goodsFace(x + s * q * 0.21, z + c * q * 0.21, w - 0.04, tiers, rot + (q < 0 ? Math.PI : 0), 0.14, 0.36, 0.38, q > 0 ? 0 : 3); } if (this.ends) for (const q of [-1, 1]) { const k = Math.floor(this.r() * this.ends.length); this.card(x + q * (w / 2 + 0.018) * c, h * 0.56, z - q * (w / 2 + 0.018) * s, 0.7, h * 0.72, rot + (q * Math.PI) / 2, `=end${k}`, this.ends[k]); } return this.solid(x, z, side ? 0.9 : w, side ? w : 0.9); }
  /** 벽에 붙은 높은 선반 */
  wallShelf(x, z, w, rot, tiers = 6, start = 0) { const c = Math.cos(rot), s = Math.sin(rot), h = tiers * 0.36 + 0.14; this.m(-1, 0.5).box(x - s * 0.19, 0, z - c * 0.19, w, h, 0.03, "#b5b9b4", false, rot).box(x, 0, z, w, 0.1, 0.4, "#7d817e", false, rot); for (const q of [-1, 1]) this.box(x + (q * w * c) / 2, 0, z - (q * w * s) / 2, 0.03, h, 0.42, "#c9ccc7", false, rot); this.goodsFace(x, z, w - 0.04, tiers, rot, 0.14, 0.36, 0.38, start); const side = Math.abs(s) > 0.5; return this.solid(x, z, side ? 0.46 : w, side ? w : 0.46); }
  /** 유리문 달린 음료 냉장고 */
  fridge(x, z, n, rot = 0, what = ["coffee", "sikhye", "banana", "tea", "weather"]) {
    const c = Math.cos(rot), s = Math.sin(rot), at = (u, v) => [x + u * c + v * s, z - u * s + v * c], W = 0.82, D = 0.66; const bx = (u, y, v, w, h, d, col, e = 0) => { const [a, b] = at(u, v); this.P.box(a, y, b, w, h, d, col, e, rot); };
    const flat = what === "flat"; if (flat) what = ["tea"]; this.goodsFace(...at(0, flat ? 0.02 : -0.16), n * W - 0.1, 5, rot, 0.24, 0.33, flat ? 0.4 : 0.2, 2);
    this.m(-1, 0.4); bx(0, 0, 0, n * W, 0.18, D, "#2a2d2e"); bx(0, 1.96, 0, n * W, 0.24, D, "#e6e8e5"); bx(0, 0.18, -D / 2 + 0.02, n * W, 1.8, 0.04, "#dfe4e4");
    for (let i = 0; i <= n; i++) bx((i - n / 2) * W, 0.18, 0, 0.05, 1.78, D, "#d9dcda");
    for (let i = 0; i < n; i++) {
      const u = (i - (n - 1) / 2) * W; for (let t = 0; t < 5; t++) { const y = 0.24 + t * 0.33; if (!flat) this.m(-1, 0.35), bx(u, y - 0.015, 0, W - 0.06, 0.012, D - 0.12, "#c3cbca"); const k = what[(i + t * 2) % what.length], q = { coffee: [10, 0.072], sikhye: [8, 0.088], weather: [8, 0.088], banana: [8, 0.09], tea: [8, 0.088], tuna: [7, 0.1], gimbap: [5, 0.14] }[k] || [7, 0.1]; const [a, b] = at(u, 0.1); if (flat) continue; this.row(k, a, y, b, q[0], 1, q[1], q[1] + 0.02, rot, 0.1); }
      this.P.m(-1, 0.9); for (const q of [-1, 1]) bx(u + q * (W / 2 - 0.05), 0.24, D / 2 - 0.07, 0.02, 1.68, 0.02, "#eaf6ff", 3.2); this.m(-1, 0.35); for (const q of [-1, 1]) bx(u + q * (W / 2 - 0.035), 0.2, D / 2, 0.03, 1.76, 0.04, "#3a3e3f"); for (const q of [0.2, 1.93]) bx(u, q, D / 2, W - 0.04, 0.03, 0.04, "#3a3e3f"); this.m(-1, 1.3); bx(u + W / 2 - 0.09, 0.8, D / 2 + 0.045, 0.022, 0.55, 0.022, "#c9ccca"); const [a, b] = at(u, D / 2); this.Gl.box(a, 0.22, b, W - 0.08, 1.72, 0.008, "#b9d2d2", 0, rot); if (!flat || i % 3 === 1) { const [e, f] = at(u, 0.75); this.light(e, 1.3, f, "#e6f3ff", flat ? 3 : 1.3, flat ? 5 : 3.2, true); }
    }
    const side = Math.abs(s) > 0.5; return this.solid(x, z, side ? D + 0.1 : n * W, side ? n * W : D + 0.1);
  }
  /** 텔레비전. 혼자 켜져 있다. */
  tv(x, y, z, w, rot) {
    this.m(-1, 0.3).box(x, y, z, w + 0.05, w * 0.58 + 0.05, 0.05, "#0e1011", false, rot); const t = { value: 0 }, m = new THREE.ShaderMaterial({ uniforms: { t }, vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}", fragmentShader: "varying vec2 v;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=v;float w=n(vec2(p.x*5.+t*.15,p.y*20.-t*.3))*.5+n(vec2(p.x*14.-t*.2,p.y*50.))*.5;float hz=.52;vec3 sky=mix(vec3(.95,.62,.42),vec3(.18,.34,.5),smoothstep(hz,1.,p.y));float s=length((p-vec2(.62,hz+.07))*vec2(1.72,1.));sky+=vec3(1.,.6,.3)*(smoothstep(.075,.07,s)+.12/(.1+s*4.));vec3 sea=mix(vec3(.05,.13,.2),vec3(.95,.55,.36),smoothstep(.45,.8,w)*exp(-abs(p.x-.62)*5.));vec3 c=p.y>hz?sky:sea;c*=.9+.1*sin(v.y*700.);c*=.92+.08*h(vec2(floor(t*24.),1.));gl_FragColor=vec4(c*1.5,1.);}" });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 0.56), m); q.position.set(x + Math.sin(rot) * 0.03, y + w * 0.29 + 0.025, z + Math.cos(rot) * 0.03); q.rotation.y = rot; this.group.add(q); this.own.push(m); const l = [x + Math.sin(rot) * 0.7, y + 0.4, z + Math.cos(rot) * 0.7, 1.6, 1.4, 1.3, 5, 2]; this.lamps.push(l); this.anim.push(T => { t.value = T; const v = 0.8 + 0.15 * Math.sin(T * 1.7) + 0.12 * Math.sin(T * 5.3) * Math.sin(T * 0.9); l[3] = 2.3 * v; l[4] = 1.7 * v; l[5] = 1.4 * v; this.dirty = true; }); return this;
  }
  walls() {
    const a = this.w / 2, b = this.d / 2, h = this.h, [col, lay, ro] = this.wall, c = rgb(col), T = 0.2; this.m(lay, ro);
    const W = { n: [[-a, -b], [1, 0], [0, 0, 1], this.w, -a], s: [[-a, b], [1, 0], [0, 0, -1], this.w, -a], w: [[-a, -b], [0, 1], [1, 0, 0], this.d, -b], e: [[a, -b], [0, 1], [-1, 0, 0], this.d, -b] };
    for (const [side, [o, t, n, len, u0]] of Object.entries(W)) {
      const H = this.holes.filter(q => q.side === side), us = [...new Set([0, len, ...H.flatMap(q => [q.u0 - u0, q.u1 - u0])])].filter(v => v >= 0 && v <= len).sort((x, y) => x - y), ys = [...new Set([0, h, ...H.flatMap(q => [q.y0, q.y1])])].sort((x, y) => x - y), p = (u, y, k = 0) => [o[0] + t[0] * u - n[0] * k, y, o[1] + t[1] * u - n[2] * k];
      for (let i = 0; i < us.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) { const mu = (us[i] + us[i + 1]) / 2 + u0, my = (ys[j] + ys[j + 1]) / 2; if (H.some(q => mu > q.u0 && mu < q.u1 && my > q.y0 && my < q.y1)) continue; this.P.quad(p(us[i], ys[j]), p(us[i + 1], ys[j]), p(us[i + 1], ys[j + 1]), p(us[i], ys[j + 1]), n, c); this.P.quad(p(us[i], ys[j], T), p(us[i + 1], ys[j], T), p(us[i + 1], ys[j + 1], T), p(us[i], ys[j + 1], T), n.map(v => -v), c); }
      for (const q of H) { const A = q.u0 - u0, B = q.u1 - u0, y0 = q.y0, y1 = q.y1; this.P.quad(p(A, y0), p(B, y0), p(B, y0, T), p(A, y0, T), [0, 1, 0], c); this.P.quad(p(A, y1), p(B, y1), p(B, y1, T), p(A, y1, T), [0, -1, 0], c); this.P.quad(p(A, y0), p(A, y1), p(A, y1, T), p(A, y0, T), [t[0], 0, t[1]], c); this.P.quad(p(B, y0), p(B, y1), p(B, y1, T), p(B, y0, T), [-t[0], 0, -t[1]], c); }
    }
    this.m(this.ceil[1], this.ceil[2]); this.P.quad([-a, h, -b], [a, h, -b], [a, h, b], [-a, h, b], [0, -1, 0], rgb(this.ceil[0])); this.P.box(0, h + 0.004, 0, this.w + 1.4, T, this.d + 1.4, this.ceil[0]); // 벽보다 넓게 덮어 모서리로 해가 새지 않게 한다
    if (this.skirt) { this.m(-1, 0.5); const s = rgb(this.skirt); for (const [side, u, l] of [["n", 0, this.w], ["s", 0, this.w], ["w", 0, this.d], ["e", 0, this.d]]) { const H = this.holes.filter(q => q.side === side && q.y0 < 0.1).sort((x, y) => x.u0 - y.u0); let v = u - l / 2; for (const q of [...H, { u0: l / 2, u1: l / 2 }]) { if (q.u0 - v > 0.05) { const [x, , z] = this.pos(side, (v + q.u0) / 2, 0, -0.012), ns = side === "n" || side === "s"; this.P.box(x, 0, z, ns ? q.u0 - v : 0.024, 0.09, ns ? 0.024 : q.u0 - v, s); } v = q.u1; } } }
  }
  /** 창밖 풍경: 땅, 건물 덩어리, 켜진 창 */
  outside() {
    const B = new Builder(), r = rng(`out${this.seed}`), y = this.far, W = this.w / 2, D = this.d / 2; const Q = new Builder(); Q.m(L.asphalt, 1); Q.quad([-90, y, 90], [90, y, 90], [90, y, -90], [-90, y, -90], [0, 1, 0], [1, 1, 1]); const qm = new THREE.Mesh(Q.geometry(), solidMat); qm.layers.set(1); this.group.add(qm); this.under = qm;
    for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283 + r() * 0.2, d = 13 + r() * 40, w = 8 + r() * 8, h = 6 + r() * 22, x = Math.cos(a) * (W + d), z = Math.sin(a) * (D + d); B.m(r.pick([L.concrete, L.orangebrick, L.plaster, L.brick]), 1); B.box(x, y, z, w, h, w, [0.9, 0.9, 0.9]); B.m(-1, 0.3); for (let j = 1; j < h / 3 - 0.5; j++) for (let k = -2; k <= 2; k++) for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (nx * -x + nz * -z < 0) continue; const lit = r() < 0.14, o = w / 2 + 0.02; B.box(x + nx * o + (nz ? k * w * 0.18 : 0), y + j * 3, z + nz * o + (nx ? k * w * 0.18 : 0), nx ? 0.03 : 1.1, 1.3, nx ? 1.1 : 0.03, lit ? r.pick(["#ffcf8a", "#fff0cf", "#d9f0ff"]) : "#2a3236", lit ? 0.9 : 0); } }
    const m = new THREE.Mesh(B.geometry(), solidMat); m.receiveShadow = false; this.group.add(m); const s = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyMat); s.frustumCulled = false; s.renderOrder = 9; this.group.add(s);
  }
  finish(type, name) {
    this.walls(); if (this.holes.length) this.outside();
    const add = (g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast !== false; q.receiveShadow = true; if (o.order) q.renderOrder = o.order; this.group.add(q); return q; };
    add(this.P.geometry(), solidMat); (this.ground = add(this.F.geometry(), floorMat, { cast: false })).layers.set(1); if (!this.Gl.empty) add(this.Gl.geometry(), glassMat, { cast: false, order: 3 });
    if (this.goods.p.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", F3(this.goods.p, 3)); g.setAttribute("normal", F3(this.goods.n, 3)); g.setAttribute("aUv", F3(this.goods.u, 2)); add(g, goodsMat, { cast: false }); }
    this.I.build(this.group); const M = new THREE.Matrix4(), Q = new THREE.Matrix4(); for (const [k, l] of this.rows) { if (!l.length) continue; const t = thing(k); t.updateMatrixWorld(true); t.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, o.material, l.length); im.userData.shared = true; l.forEach((q, i) => im.setMatrixAt(i, M.makeRotationY(q[3]).setPosition(q[0], q[1], q[2]).multiply(Q.copy(o.matrixWorld)))); im.receiveShadow = true; im.castShadow = l.length < 60; im.computeBoundingSphere(); this.group.add(im); }); }
    // 빛줄기와 먼지
    if (this.shafts) { const p = [], t = [], u = [], i0 = []; for (const s of this.shafts) for (let k = 0; k < 16; k++) { const y = s.y + (s.h * (k + 0.5)) / 16, A = this.pos(s.side, s.u - s.w * 0.44, y, -0.32), B = this.pos(s.side, s.u + s.w * 0.44, y, -0.32), n = p.length / 3; p.push(...A, ...B, ...B, ...A); t.push(0, 0, 1, 1); u.push(0, 0, 1, 0, 1, 1, 0, 1); i0.push(n, n + 1, n + 2, n, n + 2, n + 3); } const g = new THREE.BufferGeometry(); g.setAttribute("position", F3(p, 3)); g.setAttribute("aT", F3(t, 1)); g.setAttribute("uv", F3(u, 2)); g.setIndex(i0); const m = new THREE.Mesh(g, shaftMat); m.frustumCulled = false; m.renderOrder = 4; this.group.add(m);
      const n = 160, P = [], R = []; for (let i = 0; i < n; i++) { P.push((this.r() - 0.5) * Math.min(this.w, 14), 0.3 + this.r() * (Math.min(this.h, 3.4) - 0.4), (this.r() - 0.5) * Math.min(this.d, 14)); R.push(this.r(), this.r(), this.r()); } const d = new THREE.BufferGeometry(); d.setAttribute("position", F3(P, 3)); d.setAttribute("aR", F3(R, 3)); const q = new THREE.Points(d, dustMat); q.frustumCulled = false; q.renderOrder = 5; this.group.add(q); }
    this.hemi = new THREE.HemisphereLight("#ffffff", "#8a8276", this.amb); this.group.add(this.hemi); this.sun = new Sun(this.group, 2048, Math.max(5, Math.hypot(this.w, this.d, this.h) / 2 + 0.5)); this.sun.l.shadow.autoUpdate = false; this.sun.l.shadow.radius = 4; this.type = type; this.name = name; this.base = this.lamps.length; return this;
  }
  /** 낮에는 창으로 해가 들고, 밤이나 창이 없는 곳은 천장 등이 물건 밑에 그늘을 만든다. */
  light2(hour) {
    const n = U.uNight.value, day = n < 0.5 && !!this.shafts, l = this.sun.l, c = l.shadow.camera, d = new THREE.Vector3();
    if (day || (this.shafts && this.moonlit)) {
      const th = day ? (hour - 12.5) * 0.17 : 0.5, y = day ? Math.max(0.24, 0.85 - Math.abs(hour - 12.5) * 0.11) : 0.62, N = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] }[this.sunSide], q = Math.cos(th), s = Math.sin(th); d.set(N[0] * q - N[1] * s, y, N[0] * s + N[1] * q).normalize(); c.near = 1;
      if (day) { l.color.set("#ffd2a0").lerp(new THREE.Color("#fff3e2"), Math.min(1, y * 1.2)); l.intensity = 9 * (1 - n * 2) * this.sunAmt; } else { l.color.set("#9fc4ea"); l.intensity = 1.5 * (n * 2 - 1) * this.sunAmt; } shaftU.uCol.value.copy(l.color).multiplyScalar(l.intensity * 0.34);
    } else { d.set(0, 1, 0.0002).normalize(); c.near = 90 - this.h + (this.low ?? 0.3); const s = [0, 0, 0]; for (const q of this.lamps) for (let i = 0; i < 3; i++) s[i] += q[3 + i]; const m = Math.max(...s, 1e-3); l.color.setRGB(s[0] / m, s[1] / m, s[2] / m); l.intensity = this.top ?? 0.9; shaftU.uCol.value.setRGB(0.32, 0.45, 0.66).multiplyScalar(this.shafts ? 0.35 : 0); }
    this.hemi.intensity = this.amb * (day ? 3 : 1); l.position.copy(d).multiplyScalar(90); l.target.position.set(0, 0, 0); l.updateMatrixWorld(); l.target.updateMatrixWorld(); c.updateProjectionMatrix(); l.shadow.needsUpdate = true; shaftU.uDir.value.copy(d).negate();
  }
  /** 방 안의 빛을 구워 둘레 빛으로 쓴다. 두 번 구워 한 번 튄 빛까지 담는다. */
  bake(renderer, scene, times = 2) {
    BAKE ||= new THREE.PMREMGenerator(renderer); const at = new THREE.Vector3(this.eye?.[0] ?? 0, Math.min(1.7, this.h * 0.6), this.eye?.[1] ?? 0), on = K.uMirrorOn.value, mt = K.tMirror.value; K.uMirrorOn.value = 0; K.tMirror.value = null; const L1 = [this.ground, this.under, this.water].filter(Boolean); L1.forEach(o => o.layers.enable(0)); scene.environment = null;
    for (let i = 0; i < times; i++) { const rt = BAKE.fromScene(scene, 0.03, 0.05, 120, { position: at }); scene.environment = rt.texture; this.env?.dispose(); this.env = rt; } L1.forEach(o => o.layers.set(1)); K.uMirrorOn.value = on; K.tMirror.value = mt;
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
  tick(t, dt) { for (const a of this.anim) a(t, dt); }
  dispose() { this.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); for (const o of this.own) o.dispose(); this.sun.l.shadow.map?.dispose(); this.env?.dispose(); }
}
