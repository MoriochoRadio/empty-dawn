import * as THREE from "three";
import { Builder, rng } from "../util.js";
import { kitModel, L } from "./core.js";
import { U } from "../materials.js";

export let leafMat = null;
const protos = [];
/** 잎 묶음 그림: 은행잎, 느티나무 잎, 솔잎, 야자잎 */
function leafTexture() {
  const S = 512, cv = document.createElement("canvas"); cv.width = cv.height = S * 2; const g = cv.getContext("2d"), R = rng("leaf");
  const PAL = [["#d9a72c", "#c28d1f", "#e6bf4a", "#a77a1d", "#8f9a3a"], ["#5b6f35", "#6f8040", "#46592c", "#8a8d42", "#9a7a35"], ["#2f4a35", "#3b5a3d", "#263d2d", "#4c6844"], ["#4a5f33", "#5d7440", "#394b29", "#75824a"]];
  for (let k = 0; k < 4; k++) {
    const ox = (k % 2) * S, oy = Math.floor(k / 2) * S; g.save(); g.beginPath(); g.rect(ox, oy, S, S); g.clip(); g.translate(ox + S / 2, oy + S / 2);
    if (k === 3) {
      // 부채처럼 펼쳐진 야자잎. 끝은 갈라져 처진다.
      for (const pass of [0, 1]) for (let i = 0; i < 46; i++) { const a = ((i + (pass ? 0 : 0.5)) / 45 - 0.5) * 3.9, l = (330 - 90 * Math.abs(a) ** 1.1) * (0.86 + R() * 0.14), x = Math.sin(a), y = -Math.cos(a), dr = 26 + R() * 30, ex = x * l, ey = 120 + y * l + dr, mx = x * l * 0.62, my = 120 + y * l * 0.62, w = pass ? 8 : 10; if (Math.hypot(ex, ey) > S * 0.7) continue; g.fillStyle = (pass ? ["#6f8a3e", "#5d7a35", "#809847", "#94994a"] : ["#3c5226", "#46592c"])[Math.floor(R() * (pass ? 4 : 2))]; g.beginPath(); g.moveTo(-y * 2, 120 + x * 2); g.quadraticCurveTo(mx - y * w, my + x * w, ex, ey); g.quadraticCurveTo(mx + y * w, my - x * w, y * 2, 120 - x * 2); g.fill(); g.strokeStyle = "rgba(230,235,170,.22)"; g.lineWidth = 1.4; g.beginPath(); g.moveTo(0, 120); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); }
      g.restore(); continue;
    }
    g.strokeStyle = "#4a3a2b"; const tips = [];
    for (let i = 0; i < 11; i++) { const a = -Math.PI / 2 + (R() - 0.5) * 4.6, l = 90 + R() * 130; g.lineWidth = 5 - i * 0.25; g.beginPath(); g.moveTo(0, 60); const ex = Math.cos(a) * l, ey = Math.sin(a) * l; g.quadraticCurveTo(ex * 0.35 + (R() - 0.5) * 40, ey * 0.5 + 20, ex, ey); g.stroke(); for (let t = 0.3; t <= 1; t += k === 2 ? 0.1 : 0.12) tips.push([ex * t, ey * t + 60 * (1 - t), a]); }
    if (k === 2) for (const [x, y, a] of tips) for (let i = 0; i < 26; i++) { const b = a + (R() - 0.5) * 2.4, l = 32 + R() * 34; g.strokeStyle = PAL[2][Math.floor(R() * 4)]; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); g.stroke(); }
    else for (const pass of [0, 1]) for (const [x, y] of tips) for (let i = 0; i < (k ? 3 : 2); i++) {
      const px = x + (R() - 0.5) * 74, py = y + (R() - 0.5) * 74, s = (k ? 13 : 16) + R() * 9; if (Math.hypot(px, py) > S / 2 - 30) continue; g.save(); g.translate(px, py); g.rotate(R() * 7); g.fillStyle = PAL[k][Math.floor(R() * PAL[k].length)]; if (!pass) g.filter = "brightness(.62)"; g.beginPath();
      if (k === 0) { g.moveTo(0, s * 0.9); g.quadraticCurveTo(-s * 0.3, 0, -s, -s * 0.35); g.quadraticCurveTo(-s * 0.5, -s, -s * 0.06, -s * 0.72); g.lineTo(0, -s * 0.45); g.lineTo(s * 0.06, -s * 0.72); g.quadraticCurveTo(s * 0.5, -s, s, -s * 0.35); g.quadraticCurveTo(s * 0.3, 0, 0, s * 0.9); }
      else { g.moveTo(0, -s); g.quadraticCurveTo(s * 0.62, -s * 0.2, 0, s); g.quadraticCurveTo(-s * 0.62, -s * 0.2, 0, -s); }
      g.fill(); g.strokeStyle = "rgba(255,255,230,.16)"; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, s); g.lineTo(0, -s * 0.8); g.stroke(); g.restore();
    }
    g.restore();
  }
  // 잎 둘레 투명한 곳에도 잎 색을 깔아 멀리서 검은 테가 생기지 않게 한다.
  const d = g.getImageData(0, 0, S * 2, S * 2), a = d.data; for (let i = 0; i < a.length; i += 4) if (a[i + 3] < 250) { const p = i / 4, k = (p % (S * 2) >= S ? 1 : 0) + (Math.floor(p / (S * 2)) >= S ? 2 : 0), c = [[190, 145, 40], [88, 104, 54], [47, 72, 53], [84, 104, 50]][k], t = a[i + 3] / 255; for (let q = 0; q < 3; q++) a[i + q] = a[i + q] * t + c[q] * (1 - t); }
  const tx = new THREE.DataTexture(new Uint8Array(a.buffer), S * 2, S * 2); Object.assign(tx, { colorSpace: THREE.SRGBColorSpace, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, anisotropy: 4, needsUpdate: true }); return tx;
}
function make(kind, seed) {
  const R = rng(`tree${kind}${seed}`), B = new Builder().m(L.bark, 1), pos = [], nor = [], uv = [], shade = [], idx = [], ctr = new THREE.Vector3(0, 4.4, 0), ends = [];
  const col = [0.6, 0.7, 0.72];
  const tube = (a, b, r0, r1, n = 6) => { const d = b.clone().sub(a).normalize(), u = new THREE.Vector3(0.31, 0.2, 0.93).cross(d).normalize(), v = d.clone().cross(u); for (let i = 0; i < n; i++) { const A = (i / n) * 6.2832, C = ((i + 1) / n) * 6.2832, na = u.clone().multiplyScalar(Math.cos(A)).addScaledVector(v, Math.sin(A)), nc = u.clone().multiplyScalar(Math.cos(C)).addScaledVector(v, Math.sin(C)); const p = (o, m, r) => o.clone().addScaledVector(m, r).toArray(), q = [p(a, na, r0), p(a, nc, r0), p(b, nc, r1), p(b, na, r1)], N = [na, nc, nc, na].map(w => w.toArray()); for (const k of [0, 1, 2, 0, 2, 3]) { B.pos.push(...q[k]); B.nor.push(...N[k]); B.col.push(...col); B.emi.push(0); } } };
  const grow = (p, d, len, r, lv) => { let a = p.clone(); const n = lv ? 2 : 3; for (let i = 0; i < n; i++) { const b = a.clone().addScaledVector(d, len / n), r1 = r * (1 - 0.17 * (i + 1)); tube(a, b, r * (1 - 0.17 * i), r1, lv > 1 ? 4 : lv ? 5 : 8); d.add(new THREE.Vector3((R() - 0.5) * 0.3, 0.08, (R() - 0.5) * 0.3)).normalize(); a = b; }
    if (lv >= 2) { ends.push([a, d.clone(), len]); return; } const m = lv ? 3 : 5; for (let k = 0; k < m; k++) kid(a, d, len * (lv ? 0.72 : 0.62), r * 0.52, lv + 1, k / m); };
  const kid = (a, d, len, r, lv, q = R()) => { const t = q * 6.283 + R() * 0.9, sp = lv === 1 ? 0.62 : 0.85, e = new THREE.Vector3(Math.cos(t) * sp, 0.85, Math.sin(t) * sp).add(d.clone().multiplyScalar(0.45)).normalize(); grow(a.clone(), e, len * (0.8 + R() * 0.4), r, lv); };
  grow(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3((R() - 0.5) * 0.14, 1, (R() - 0.5) * 0.14).normalize(), 2.7, 0.15, 0);
  const cell = kind === 1 ? 0 : 1, u0 = (cell % 2) * 0.5, v0 = Math.floor(cell / 2) * 0.5, V = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), O = new THREE.Vector3();
  for (const [p, d, len] of ends) for (let i = 0; i < 13; i++) {
    const s = 0.5 * (0.7 + R() * 0.55); O.copy(p).addScaledVector(d, (R() - 0.8) * len * 1.2).add(V.set((R() - 0.5) * 0.9, (R() - 0.5) * 0.7, (R() - 0.5) * 0.9)); X.set(R() - 0.5, (R() - 0.5) * 0.9, R() - 0.5).normalize(); Y.copy(d).cross(X).normalize().lerp(V.set(0, 1, 0), 0.35).normalize(); const b = pos.length / 3;
    for (const [q, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.copy(O).addScaledVector(X, q * s).addScaledVector(Y, w * s); pos.push(V.x, V.y, V.z); V.sub(ctr); V.y += 0.7; V.normalize(); nor.push(V.x, V.y, V.z); { const c = Math.hypot((O.x - ctr.x) / 2.1, (O.y - ctr.y - 0.2) / 1.7, (O.z - ctr.z) / 2.1), a = Math.min(1, Math.max(0, (c - 0.15) / 0.85)), h = Math.min(1, Math.max(0, (O.y - 3) / 2.8)), k = (0.34 + 0.78 * a * a) * (0.72 + 0.34 * h); shade.push(k, k * (0.96 + 0.04 * a), k * (0.9 + 0.1 * a)); } uv.push(u0 + 0.004 + ((q + 1) / 2) * 0.492, v0 + 0.496 - ((w + 1) / 2) * 0.492); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(shade, 3)); g.setIndex(idx);
  return { wood: B.geometry(), leaf: g };
}
/** 소나무. 굽은 붉은 줄기 위쪽에 가지가 옆으로 뻗고, 가지마다 솔잎이 납작한 구름처럼 얹힌다. */
function pine(seed) {
  const R = rng(`pine${seed}`), B = new Builder().m(L.bark, 1), pos = [], nor = [], uv = [], idx = [], v3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const tint = y => { const t = Math.min(1, Math.max(0, (y - 1.4) / 2.6)); return [0.6 + 0.34 * t, 0.6 + 0.06 * t, 0.58 - 0.04 * t]; };
  const tube = (a, b, r0, r1, n) => { const d = b.clone().sub(a).normalize(), u = v3(0.31, 0.2, 0.93).cross(d).normalize(), v = d.clone().cross(u), c0 = tint(a.y), c1 = tint(b.y); for (let i = 0; i < n; i++) { const N = [i, i + 1].map(k => u.clone().multiplyScalar(Math.cos((k / n) * 6.2832)).addScaledVector(v, Math.sin((k / n) * 6.2832))), q = [a.clone().addScaledVector(N[0], r0), a.clone().addScaledVector(N[1], r0), b.clone().addScaledVector(N[1], r1), b.clone().addScaledVector(N[0], r1)]; for (const k of [0, 1, 2, 0, 2, 3]) { B.pos.push(...q[k].toArray()); B.nor.push(...N[k === 1 || k === 2 ? 1 : 0].toArray()); B.col.push(...(k > 1 ? c1 : c0)); B.emi.push(0); } } };
  const V = v3(), X = v3(), Y = v3(), O = v3(), u0 = 0, v0 = 0.5;
  const pad = (c, r, n) => { const low = c.clone(); low.y -= r * 0.75; for (let i = 0; i < n; i++) { const a = i * 2.4 + R(), q = Math.sqrt((i + 0.4) / n) * r, s = r * (0.52 + R() * 0.26); O.set(c.x + Math.cos(a) * q, c.y + (R() - 0.3) * r * 0.3 - q * 0.13, c.z + Math.sin(a) * q); const t = R() * 6.283, k = 0.3 + R() * 0.55; X.set(Math.cos(t), (R() - 0.5) * 0.35, Math.sin(t)).normalize(); Y.set(-Math.sin(t) * (1 - k), k, Math.cos(t) * (1 - k)).normalize(); const b = pos.length / 3; for (const [e, w] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { V.copy(O).addScaledVector(X, e * s).addScaledVector(Y, w * s * 0.72); pos.push(V.x, V.y, V.z); V.sub(low).normalize(); nor.push(V.x, V.y, V.z); uv.push(u0 + 0.004 + ((e + 1) / 2) * 0.492, v0 + 0.496 - ((w + 1) / 2) * 0.492); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); } };
  // 줄기
  const P = [v3(0, -0.05, 0)], lean = R() * 6.283, H = 6.4, K = 8, rad = t => 0.2 * (1 - t) ** 0.8 + 0.035; for (let i = 1; i <= K; i++) { const t = i / K, w = Math.sin(t * 4.2 + seed) * 0.42 * t + t * 0.35; P.push(v3(Math.cos(lean) * w + (R() - 0.5) * 0.12, t * H, Math.sin(lean) * w + (R() - 0.5) * 0.12)); } for (let i = 0; i < K; i++) tube(P[i], P[i + 1].clone().addScaledVector(P[i + 1].clone().sub(P[i]), 0.06), rad(i / K), rad((i + 1) / K) * 0.985, i < 4 ? 10 : 6);
  const on = t => { const k = Math.min(K - 1, Math.floor(t * K)); return P[k].clone().lerp(P[k + 1], t * K - k); };
  // 가지와 솔잎
  const m = 10; for (let i = 0; i < m; i++) { const t = 0.5 + (0.46 * i) / m + R() * 0.02, a = i * 2.39996 + R() * 0.7, len = (2.35 - 1.5 * (i / m)) * (0.75 + R() * 0.45), p = on(t), d = v3(Math.cos(a), 0.34, Math.sin(a)), mid = p.clone().addScaledVector(d, len * 0.5), end = v3(p.x + Math.cos(a + 0.25) * len, mid.y + 0.02 + R() * 0.16, p.z + Math.sin(a + 0.25) * len), r = rad(t) * 0.5; tube(p, mid, r, r * 0.7, 5); tube(mid, end, r * 0.7, r * 0.3, 4); pad(end.clone().add(v3(0, 0.12, 0)), 0.72 + len * 0.17, 8); if (len > 1.3) { const s = R() < 0.5 ? 1 : -1, e = mid.clone().add(v3(Math.cos(a + s) * len * 0.42, 0.14, Math.sin(a + s) * len * 0.42)); tube(mid, e, r * 0.5, r * 0.25, 4); pad(e.add(v3(0, 0.1, 0)), 0.6, 5); } }
  pad(P[K].clone().add(v3(0, 0.12, 0)), 0.85, 8); pad(P[K].clone().add(v3(0, 0.5, 0)), 0.5, 4);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setIndex(idx); return { wood: B.geometry(), leaf: g };
}
/** 야자수. 곧게 솟은 줄기 끝에 부채잎이 둥글게 달리고, 그 아래 마른 잎이 치마처럼 늘어진다. */
function palm(seed) {
  const R = rng(`palm${seed}`), B = new Builder().m(L.bark, 1), pos = [], nor = [], uv = [], idx = [], H = 7.6 + R() * 1.4, a0 = R() * 6.283, bow = 0.25 + R() * 0.35, at = t => new THREE.Vector3(Math.cos(a0) * bow * t * t, t * H, Math.sin(a0) * bow * t * t), rad = t => 0.15 + 0.1 * (1 - t) ** 3 + 0.02 * t;
  const N = 14, n = 10; for (let i = 0; i < N; i++) { const p = at(i / N), q = at((i + 1) / N), r0 = rad(i / N), r1 = rad((i + 1) / N), c = 0.92 + (i % 2) * 0.12, col = [0.6 * c, 0.72 * c, 0.84 * c]; for (let k = 0; k < n; k++) { const A = (k / n) * 6.2832, C = ((k + 1) / n) * 6.2832, v = [[p, A, r0], [p, C, r0], [q, C, r1], [q, A, r1]].map(([o, w, r]) => [o.x + Math.cos(w) * r, o.y, o.z + Math.sin(w) * r]), m = [A, C, C, A].map(w => [Math.cos(w), 0, Math.sin(w)]); for (const j of [0, 2, 1, 0, 3, 2]) { B.pos.push(...v[j]); B.nor.push(...m[j]); B.col.push(...col); B.emi.push(0); } } }
  const top = at(1), V = new THREE.Vector3(); B.m(L.bark, 1); for (let i = 0; i < 3; i++) B.cyl(top.x, top.y - 1.15 + i * 0.32, top.z, 0.3 + i * 0.05, 0.2, 0.5, [0.95, 0.72, 0.46], 0, 11);
  B.m(-1, 0.9); const M = 42; for (let i = 0; i < M; i++) {
    const a = i * 2.39996 + R() * 0.3, el = 1.4 - 2.15 * Math.sqrt((i + 0.5) / M) + (R() - 0.5) * 0.16, d = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)), up = side.clone().cross(d).normalize(); if (up.y < 0) up.negate();
    const len = 0.75 + R() * 0.35, base = top.clone().addScaledVector(d, len), tip = d.clone(); tip.y -= 0.32; tip.normalize(); B.tube(top.toArray(), base.toArray(), 0.016, [0.13, 0.17, 0.05], 0, 4, 0.01);
    const s = 0.92 + R() * 0.24, fold = 0.34; for (const h of [-1, 1]) { const b = pos.length / 3, out = side.clone().multiplyScalar(h).addScaledVector(up, -fold).normalize(), nn = out.clone().cross(tip).normalize(); if (nn.dot(up) < 0) nn.negate(); nn.lerp(d, 0.35).add(V.set(0, 0.35, 0)).normalize(); for (const [q, w] of [[0, -0.47], [1, -0.47], [1, 1.5], [0, 1.5]]) { V.copy(base).addScaledVector(out, q * s).addScaledVector(tip, w * s); pos.push(V.x, V.y, V.z); nor.push(nn.x, nn.y, nn.z); const u = 0.75 + h * q * 0.246, t = 0.5 + 0.246 - ((w - 0.515) / 0.985) * 0.246; uv.push(u, t); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(1), 3)); g.setIndex(idx); return { wood: B.geometry(), leaf: g };
}
export function initTrees() {
  if (leafMat) return;
  leafMat = kitModel(new THREE.MeshStandardMaterial({ map: leafTexture(), roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.4, alphaToCoverage: true, vertexColors: true, envMapIntensity: 0.7 })); leafMat.normalMap = leafMat.roughnessMap = leafMat.metalnessMap = null; const f = leafMat.onBeforeCompile;
  leafMat.onBeforeCompile = s => { f(s); s.uniforms.uTime = U.uTime; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", "#include <begin_vertex>\n#ifdef USE_INSTANCING\nvec3 wo=instanceMatrix[3].xyz;\n#else\nvec3 wo=vec3(0.);\n#endif\ntransformed+=vec3(sin(uTime*1.1+wo.x+position.y*1.7),sin(uTime*1.7+position.x*3.)*.4,cos(uTime*.9+wo.z+position.x*1.3))*.022*max(position.y-1.5,0.);"); s.fragmentShader = s.fragmentShader.replace("#include <alphatest_fragment>", "{vec2 tz=fwidth(vMapUv)*1024.;float ml=max(0.,log2(max(max(tz.x,tz.y),1e-4)));diffuseColor.a*=1.+ml*.12;}diffuseColor.a=clamp((diffuseColor.a-.5)/max(fwidth(diffuseColor.a),.0001)+.5,0.,1.);if(diffuseColor.a<.02)discard;").replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;"); };
  leafMat.customProgramCacheKey = () => "leaf"; for (let k = 0; k < 4; k++) protos[k] = [0, 1, 2].map(s => (k === 3 ? palm(s) : k === 2 ? pine(s) : make(k, s)));
}
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), S = new THREE.Vector3(), C = new THREE.Color();
/** list: {x,z,s,kind,r} */
export function plant(group, list, wood) {
  for (let k = 0; k < 4; k++) for (let v = 0; v < 3; v++) {
    const a = list.filter(t => t.kind === k && Math.floor(t.r * 2.999) === v); if (!a.length) continue; const p = protos[k][v];
    for (const [g, m] of [[p.wood, wood], [p.leaf, leafMat]]) { const im = new THREE.InstancedMesh(g, m, a.length); im.userData.shared = true; a.forEach((t, i) => { const q = (t.r * 37.7) % 1; M.compose(A.set(t.x, 0, t.z), Q.setFromAxisAngle(Y, q * 6.283), S.set(t.s, t.s * (0.92 + q * 0.2), t.s)); im.setMatrixAt(i, M); if (m === leafMat) im.setColorAt(i, C.setRGB(0.8 + q * 0.35, 0.82 + ((t.r * 91) % 1) * 0.28, 0.8)); }); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
  }
}
