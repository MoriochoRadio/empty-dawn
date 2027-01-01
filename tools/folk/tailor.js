/* 재단: 얼굴을 섞고, 그림을 물들이고, 옷을 다른 몸에 옮겨 입히고, 없는 물건은 지어서 붙인다. 단위는 m, 앞은 +z. */
import * as THREE from "three";
import { tidy, clonePart } from "./doll.js";
export { tidy };
export const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = s => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
export const B = (D, n) => D.bones.find(b => b.name === `J_Bip_${n}` || b.name === n), bi = (D, n) => D.bones.findIndex(b => b.name === `J_Bip_${n}` || b.name === n);
const hex = c => { const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };

/* ---------- 그림 ---------- */
export const canvas = (w, h, f) => { const c = document.createElement("canvas"); c.width = w; c.height = h; if (f) f(c.getContext("2d", { willReadFrequently: true }), w, h); return c; };
export const resize = (c, w, h = w) => canvas(w, h, g => { g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, w, h); });
const px = c => c.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, c.width, c.height);
/** 원래 색은 버리고 주름 · 솔기만 남겨 새 색을 입힌다. zone(u,v,밝기) 가 색을 돌려주면 그 자리는 그 색. amt: 주름의 세기 */
export function dye(src, color, { size = 1024, amt = 1, blur = 26, zone, cut, calm } = {}) {
  const c = resize(src, size, Math.round((size * src.height) / src.width)), W = c.width, H = c.height, I = px(c), b = canvas(W, H, g => { g.fillStyle = "#808080"; g.filter = `blur(${blur}px)`; g.drawImage(c, 0, 0); }), J = px(b), C = color && hex(color), Z = new Map(), d = I.data, e = J.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 + 14), m = ((e[i] * 0.3 + e[i + 1] * 0.59 + e[i + 2] * 0.11) / Math.max(0.05, e[i + 3] / 255) + 14); let k = calm?.(x / W, y / H) ? 1 : cl(1 + (l / m - 1) * amt, 0.35, 1.45), q = C;
    const z = zone?.(x / W, y / H, l / 255, [d[i], d[i + 1], d[i + 2]]); if (z === null) continue; if (z) { if (!Z.has(z)) Z.set(z, hex(z)); q = Z.get(z); }
    for (let n = 0; n < 3; n++) d[i + n] = cl(q[n] * k, 0, 255); if (cut?.(x / W, y / H)) d[i + 3] = 0;
  }
  c.getContext("2d").putImageData(I, 0, 0); return c;
}
/** 얼굴 · 몸 살빛: 밝기에 맞춰 색을 곱하고, 그려져 있던 머리카락 자리는 새 머리색으로 */
export function skin(src, { tone = [1, 1, 1], hair = "#1b1613", size = 1024, scalp = 0.36, flat = 0 } = {}) {
  const c = resize(src, size), I = px(c), d = I.data, h = hex(hair); let base = [0, 0, 0], n = 0; if (flat) { for (let i = 0; i < d.length; i += 4 * 97) if (d[i] > 190) { base = base.map((v, k) => v + d[i + k]); n++; } base = base.map(v => v / n); }
  for (let i = 0; i < d.length; i += 4) { const l = (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255; const y = Math.floor(i / 4 / size) / size, t = scalp && y < 0.7 ? 1 - ss(scalp - 0.06, scalp + 0.14, l) : 0; for (let k = 0; k < 3; k++) { const s = mix(d[i + k], flat ? base[k] : 0, flat) * tone[k]; d[i + k] = mix(cl(s, 0, 255), h[k] * (0.75 + l), t); } }
  c.getContext("2d").putImageData(I, 0, 0); return c;
}
/** 어두운 데서 밝은 데까지 색 띠로 바꾼다 (머리카락, 눈동자) */
export function ramp(src, cols, { w = src.width, h = src.height, lo = 0.02, hi = 0.98, pow = 1 } = {}) {
  const c = resize(src, w, h), I = px(c), d = I.data, L = [], q = cols.map(hex); for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) L.push(d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11); L.sort((a, b) => a - b); const a = L[Math.floor(L.length * lo)] || 0, b = L[Math.floor(L.length * hi)] || 255;
  for (let i = 0; i < d.length; i += 4) { const t = cl((d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11 - a) / (b - a || 1)) ** pow * (q.length - 1), k = Math.min(q.length - 2, Math.floor(t)); for (let n = 0; n < 3; n++) d[i + n] = mix(q[k][n], q[k + 1][n], t - k); }
  c.getContext("2d").putImageData(I, 0, 0); return c;
}
export const paint = (c, f) => { const g = c.getContext("2d"); g.save(); g.scale(c.width, c.height); g.lineCap = g.lineJoin = "round"; f(g); g.restore(); return c; };
/** 옷감. 세로로 흐르는 주름과 올을 그린다 */
export const cloth = (color, { w = 512, h = 512, fold = 0.16, folds = 9, seed = 1, knit = 0, rib = 0 } = {}) => canvas(w, h, g => {
  const r = rnd(seed), I = g.createImageData(w, h), C = hex(color), P = [...Array(folds)].map(() => [r() * 6.28, 1 + Math.floor(r() * 9), (r() - 0.5) * 5, r()]), N = new Float32Array(64 * 64).map(() => r());
  const ns = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, q = (p, s) => N[((p & 63) + (s & 63) * 64)]; return mix(mix(q(i, j), q(i + 1, j), a), mix(q(i, j + 1), q(i + 1, j + 1), a), b); };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const u = x / w, v = y / h; let k = 0; for (const [p, f, s, a] of P) k += Math.sin(u * 6.283 * f + p + s * v) * a; k = (k / folds) * 2.2 * fold * (0.35 + v * 0.65) + (ns(u * 8, v * 5) - 0.5) * fold * 0.9 + (r() - 0.5) * 0.035; if (knit) k += (Math.sin(u * 6.283 * knit) * 0.5 + Math.sin(v * 6.283 * knit + Math.sin(u * 6.283 * knit) * 1.4) * 0.5) * 0.11; if (rib) k += Math.sin(u * 6.283 * rib) * 0.13; const i = (x + y * w) * 4; for (let n = 0; n < 3; n++) I.data[i + n] = cl(C[n] * (1 + k), 0, 255); I.data[i + 3] = 255; }
  g.putImageData(I, 0, 0);
});
const plain = new Map(); export const flat = (color, sheen = 0.12) => { const k = color + sheen; if (!plain.has(k)) plain.set(k, canvas(32, 32, g => { const [r, q, b] = hex(color); const G = g.createLinearGradient(0, 0, 0, 32); G.addColorStop(0, `rgb(${[r, q, b].map(v => cl(v * (1 + sheen), 0, 255)).join()})`); G.addColorStop(1, `rgb(${[r, q, b].map(v => v * (1 - sheen)).join()})`); g.fillStyle = G; g.fillRect(0, 0, 32, 32); })); return plain.get(k); };

/* ---------- 몸 ---------- */
export const eachV = (p, f) => { for (let i = 0; i < p.pos.length / 3; i++) f(i, p.pos[i * 3], p.pos[i * 3 + 1], p.pos[i * 3 + 2]); };
/** 삼각형을 골라 남긴다. f(x,y,z,뼈 이름) 는 가운데 점 기준 */
export function keep(D, p, f) { const o = []; for (let t = 0; t < p.idx.length; t += 3) { const q = [p.idx[t], p.idx[t + 1], p.idx[t + 2]], c = [0, 1, 2].map(k => (p.pos[q[0] * 3 + k] + p.pos[q[1] * 3 + k] + p.pos[q[2] * 3 + k]) / 3); let b = 0, w = -1; for (let k = 0; k < 4; k++) if (p.sw[q[0] * 4 + k] > w) { w = p.sw[q[0] * 4 + k]; b = p.si[q[0] * 4 + k]; } if (f(...c, D.bones[b].name, q)) o.push(...q); } return tidy({ ...p, idx: new Uint32Array(o) }); }
/** 같은 틀의 얼굴 둘을 섞는다 */
export function blendFace(D, E, t) { const H = B(D, "C_Head").p, G = B(E, "C_Head").p; for (const p of D.parts.filter(p => /^Face/.test(p.mesh))) { const q = E.parts.filter(q => /^Face/.test(q.mesh) && q.name === p.name).find(q => q.pos.length === p.pos.length); if (!q) continue; for (let i = 0; i < p.pos.length; i++) { const k = i % 3; p.pos[i] = mix(p.pos[i], q.pos[i] - G[k] + H[k], t); p.nor[i] = mix(p.nor[i], q.nor[i], t); } for (const m in p.morph) if (q.morph[m]) for (let i = 0; i < p.morph[m].length; i++) p.morph[m][i] = mix(p.morph[m][i], q.morph[m][i], t); } }
/** 얼굴 생김새. eye: 눈 높이 비율, wide: 눈 너비, jaw: 턱 너비, long: 얼굴 아래 길이, nose: 코 높이(m), cheek */
export function face(D, { eye = 1, wide = 1, jaw = 1, long = 1, nose = 0, droop = 0, brow = 0 } = {}) {
  const F = D.parts.filter(p => /^Face/.test(p.mesh)), w = F.find(p => /EyeWhite/.test(p.name)); let lo = [9, 9, 9], hi = [-9, -9, -9]; eachV(w, (i, ...v) => { if (v[0] > 0) v.forEach((a, k) => { lo[k] = Math.min(lo[k], a); hi[k] = Math.max(hi[k], a); }); }); const E = lo.map((a, k) => (a + hi[k]) / 2), rx = (hi[0] - lo[0]) / 2, ry = (hi[1] - lo[1]) / 2, m = F.find(p => /FaceMouth/.test(p.name)); let my = 0, mn = 0; eachV(m, (i, x, y) => { my += y; mn++; }); my /= mn;
  D.eye = E; D.mouth = my; D.er = [rx, ry];
  const move = (x, y, z, dir) => { const s = Math.sign(x) || 1, u = Math.abs(x), a = Math.hypot((u - E[0]) / (rx * 1.9), (y - E[1]) / (ry * 2.5)), k = z > 0 ? 1 - ss(0.45, 1, a) : 0, low = ss(E[1] - ry, my - 0.02, y), fr = ss(-0.02, 0.05, z); let dx = (u - E[0]) * (wide - 1) * k, dy = (y - E[1]) * (eye - 1) * k - droop * k * cl((u - E[0]) / rx, -1, 1), dz = 0; dx += u * (jaw - 1) * low; dy += (y - E[1] + ry) * (long - 1) * low * (y < E[1] - ry ? 1 : 0); if (nose && dir) { const n = Math.hypot(x / 0.011, (y - mix(E[1], my, 0.5)) / 0.024); dz += nose * (1 - ss(0, 1, n)) * fr; } return [dx * s, dy, dz, k, low]; };
  for (const p of F) { const b = /Brow/.test(p.name) ? brow : 0; eachV(p, (i, x, y, z) => { const [dx, dy, dz, k, low] = move(x, y, z, true); p.pos[i * 3] += dx; p.pos[i * 3 + 1] += dy + b; p.pos[i * 3 + 2] += dz; for (const q in p.morph) { p.morph[q][i * 3 + 1] *= mix(1, eye, k) * mix(1, long, low); p.morph[q][i * 3] *= mix(1, wide, k); } }); }
}
/** 얼굴 살의 결을 둥글게 눌러 빛이 얼룩지지 않게 한다 */
export function smoothFace(D, t = 0.6) { const H = B(D, "C_Head").p; for (const p of D.parts) if (/^Face/.test(p.mesh)) eachV(p, (i, x, y, z) => { const n = new THREE.Vector3(x * 0.9, (y - H[1] - 0.07) * 0.55, z + 0.02).normalize(), a = new THREE.Vector3(p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]), k = z > H[2] + 0.02 ? t : t * 0.4; if (/EYE|Brow|Eyel|Mouth/.test(p.name)) a.copy(n); else a.lerp(n, k).normalize(); p.nor.set([a.x, a.y, a.z], i * 3); }); }
/** 부위마다 크기를 바꾼다. f(뼈 이름) → [x,y,z] 비율. 자식 뼈도 함께 밀려난다 */
export function shape(D, f) { const old = D.bones.map(b => [...b.p]), R = D.bones.map(b => f(b.name) || [1, 1, 1]), now = []; const put = i => { if (now[i]) return now[i]; const b = D.bones[i], u = b.up ? D.bones.findIndex(q => q.name === b.up) : -1; if (u < 0) return (now[i] = [...old[i]]); const P = put(u), r = R[u]; return (now[i] = P.map((v, k) => v + (old[i][k] - old[u][k]) * r[k])); }; D.bones.forEach((_, i) => put(i)); rebind(D.parts, old, R, now); D.bones.forEach((b, i) => (b.p = now[i])); let lo = 9; for (const p of D.parts) eachV(p, (i, x, y) => (lo = Math.min(lo, y))); for (const b of D.bones) b.p[1] -= lo; for (const p of D.parts) eachV(p, i => (p.pos[i * 3 + 1] -= lo)); }
function rebind(parts, old, R, now, map) { for (const p of parts) { eachV(p, (i, ...v) => { const o = [0, 0, 0]; let s = 0; for (let k = 0; k < 4; k++) { const w = p.sw[i * 4 + k], b = p.si[i * 4 + k]; if (!w) continue; s += w; const d = map ? map[b] : b; for (let a = 0; a < 3; a++) o[a] += w * (now[d][a] + (v[a] - old[b][a]) * R[b][a]); } for (let a = 0; a < 3; a++) p.pos[i * 3 + a] = o[a] / (s || 1); for (const m in p.morph) { const r = R[p.si[i * 4]]; for (let a = 0; a < 3; a++) p.morph[m][i * 3 + a] *= r[a]; } }); if (map) for (let i = 0; i < p.si.length; i++) p.si[i] = map[p.si[i]]; } }
/** 남의 옷이나 머리를 이 몸에 옮긴다. thick: 팔다리 굵기 비율, hair면 머리 뼈까지 들여온다 */
export function wear(D, E, pickF, { thick = 1, body = 1, hair = false, mat, grow = 0, name } = {}) {
  const P = E.parts.filter(pickF).map(clonePart), map = E.bones.map(b => D.bones.findIndex(q => q.name === b.name)), used = new Set(); for (const p of P) p.si.forEach((b, i) => p.sw[i] && used.add(b));
  const hE = B(E, "C_Head").p, hD = B(D, "C_Head").p, root = i => { while (i >= 0 && map[i] < 0) i = E.bones.findIndex(q => q.name === E.bones[i].up); return i < 0 ? 0 : map[i]; };
  const add = i => { if (map[i] >= 0) return map[i]; const b = E.bones[i], u = E.bones.findIndex(q => q.name === b.up), ui = add(u); D.bones.push({ name: b.name, up: D.bones[ui].name, p: b.p.map((v, k) => v - hE[k] + hD[k]) }); return (map[i] = D.bones.length - 1); };
  if (hair) { for (const i of [...used]) add(i); for (const p of P) { eachV(p, (i, ...v) => v.forEach((a, k) => (p.pos[i * 3 + k] = a - hE[k] + hD[k]))); for (let i = 0; i < p.si.length; i++) p.si[i] = p.sw[i] ? map[p.si[i]] : 0; } }
  else {
    const m2 = E.bones.map((_, i) => root(i)), R = E.bones.map((b, i) => { const kid = { Hips: "C_Spine", Spine: "C_Chest", Chest: "C_UpperChest", UpperChest: "C_Neck", Neck: "C_Head" }[b.name.slice(8)], lim = b.name.match(/^J_Bip_([LR])_(UpperArm|LowerArm|UpperLeg|LowerLeg|Shoulder)/), L = (X, a, c) => Math.hypot(...B(X, a).p.map((v, k) => v - B(X, c).p[k])); const wd = Math.abs(B(D, "L_UpperArm").p[0] / B(E, "L_UpperArm").p[0]); if (lim) { const n = { UpperArm: "LowerArm", LowerArm: "Hand", UpperLeg: "LowerLeg", LowerLeg: "Foot", Shoulder: "UpperArm" }[lim[2]], r = L(D, `${lim[1]}_${lim[2]}`, `${lim[1]}_${n}`) / L(E, `${lim[1]}_${lim[2]}`, `${lim[1]}_${n}`); return /Leg/.test(lim[2]) ? [thick, r, thick] : [r, thick, thick]; } if (kid) { const r = L(D, `C_${b.name.slice(8)}`, kid) / L(E, `C_${b.name.slice(8)}`, kid); return [mix(wd, 1, 0.3) * body, r, thick * body]; } return [thick, thick, thick]; });
    rebind(P, E.bones.map(b => b.p), R, D.bones.map(b => b.p), m2);
  }
  for (const p of P) { if (grow) eachV(p, i => { for (let k = 0; k < 3; k++) p.pos[i * 3 + k] += p.nor[i * 3 + k] * grow; }); if (mat) p.mat = { ...p.mat, ...mat }; if (name) p.name = name; } D.parts.push(...P); return P;
}

/* ---------- 지어 붙이기 ---------- */
/** three 도형 → 조각. bone: 뼈 하나 이름 또는 (x,y,z) → [[뼈, 무게], …] */
export function add(D, geo, bone, c, { name = "ITEM", blend } = {}) {
  const g = geo.index ? geo : (() => { const q = geo.clone(); q.setIndex([...Array(q.attributes.position.count).keys()]); return q; })(), n = g.attributes.position.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), P = g.attributes.position; if (!g.attributes.normal) g.computeVertexNormals();
  for (let i = 0; i < n; i++) { const W = typeof bone === "function" ? bone(P.getX(i), P.getY(i), P.getZ(i)) : [[bone, 1]]; let s = 0; W.forEach(([b, w], k) => { const q = bi(D, b); if (q < 0) throw new Error(`뼈 없음 ${b}`); si[i * 4 + k] = q; sw[i * 4 + k] = w; s += w; }); for (let k = 0; k < 4; k++) sw[i * 4 + k] /= s; }
  const p = { name, mesh: "Item", pos: new Float32Array(P.array), nor: new Float32Array(g.attributes.normal.array), uv: new Float32Array(g.attributes.uv ? g.attributes.uv.array : n * 2), si, sw, idx: new Uint32Array(g.index.array), morph: {}, mat: { c: typeof c === "string" ? flat(c) : c, blend } }; D.parts.push(p); return p;
}
/** 격자 면: f(u,v) → [x,y,z] */
export function grid(nu, nv, f, loop = false) { const g = new THREE.BufferGeometry(), P = [], U = [], I = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(...f(i / nu, j / nv)); U.push(i / nu, j / nv); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + j * (nu + 1), b = a + nu + 1; I.push(a, b, a + 1, b, b + 1, a + 1); } g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); if (loop) { const N = g.attributes.normal; for (let j = 0; j <= nv; j++) { const a = j * (nu + 1), b = a + nu, v = [0, 1, 2].map(k => N.array[a * 3 + k] + N.array[b * 3 + k]), l = Math.hypot(...v) || 1; for (const q of [a, b]) N.setXYZ(q, v[0] / l, v[1] / l, v[2] / l); } } return g; }
/** 점을 잇는 관 */
export const tube = (pts, r, seg = 24, rad = 8, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), closed), seg, r, rad, closed);
export const box = (w, h, d, r = 0.006) => { const s = new THREE.Shape(), a = w / 2 - r, b = h / 2 - r; s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2); const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelSize: 0, bevelThickness: r * 0.9, bevelSegments: 2, curveSegments: 4 }); g.translate(0, 0, -d / 2 + r); return g; };
export const at = (g, x, y, z, rx = 0, ry = 0, rz = 0) => { g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1))); return g; };
/** 여러 조각 중 (각도 a, 높이 y)에서 바깥 면까지의 거리. 몸을 감싸는 물건의 기준 */
export function hull(D, parts, { n = 48, step = 0.02, x0 = 0, z0 = 0, maxX = 0.2 } = {}) {
  const M = new Map(); for (const p of parts) eachV(p, (i, x, y, z) => { if (Math.abs(x) > maxX) return; const j = Math.round(y / step), a = Math.atan2(x - x0, z - z0), k = Math.round((a / 6.28318 + 1) * n) % n; for (const dj of [-1, 0, 1]) for (const dk of [-1, 0, 1]) { const q = `${j + dj}_${(k + dk + n) % n}`; M.set(q, Math.max(M.get(q) || 0, Math.hypot(x - x0, z - z0))); } });
  return (a, y) => { const f = ((a / 6.28318 + 1) * n) % n, i = Math.floor(f), t = f - i, g = y / step, j = Math.floor(g), s = g - j, v = (j, i) => { for (let r = 0; r < 6; r++) { const q = M.get(`${j + r}_${(i + n) % n}`) || M.get(`${j - r}_${(i + n) % n}`); if (q) return q; } return 0.1; }; return mix(mix(v(j, i), v(j, i + 1), t), mix(v(j + 1, i), v(j + 1, i + 1), t), s); };
}
const legW = (D, y0, y1) => (x, y) => { const t = ss(y0, y1, y) * 0.75, r = ss(-0.08, 0.08, x); return [["C_Hips", 1 - t], ["L_UpperLeg", t * r], ["R_UpperLeg", t * (1 - r)]]; };
const topsOf = D => D.parts.filter(p => /Tops/.test(p.name));
/** 윗옷 허리를 조인다 */
export function cinch(D, y, k = 0.88, w = 0.07) { const c = B(D, "C_Spine").p; for (const p of topsOf(D)) eachV(p, (i, x, q, z) => { if (Math.abs(x) > 0.2) return; const t = 1 - (1 - k) * Math.exp(-(((q - y) / w) ** 2)); p.pos[i * 3] = x * t; p.pos[i * 3 + 2] = c[2] + (z - c[2]) * t; }); }
/** 허리 아래로 내려오는 자락. 맨몸 둘레에서 재므로 윗옷이 헐렁해도 통처럼 벌어지지 않는다. coat: 윗옷에 이어지는 코트 자락 */
export function skirt(D, c, { top, bottom, flare = 0.05, gap = 0.01, folds = 9, deep = 0.008, pleat = false, coat = false, slit = coat, back = 0 }) {
  const tops = topsOf(D); if (coat) { for (const p of tops) D.parts[D.parts.indexOf(p)] = keep(D, p, (x, y) => y > top - (slit ? 0.012 : 0.05) || Math.abs(x) > 0.24); }
  let hem = 9; for (const p of topsOf(D)) eachV(p, (i, x, y) => { if (Math.abs(x) < 0.2) hem = Math.min(hem, y); });
  const HB = hull(D, D.nude, { maxX: 0.3 }), HT = hull(D, topsOf(D), { maxX: 0.2 }), hip = B(D, "C_Hips").p[1] - 0.05, W = a => Math.atan2(Math.sin(a), Math.cos(a)), N = 72;
  if (coat && !slit) for (const p of topsOf(D)) eachV(p, (i, x, y, z) => { const k = 1 - 0.16 * (1 - ss(top - 0.03, top + 0.004, y)); if (Math.abs(x) < 0.2) { p.pos[i * 3] = x * k; p.pos[i * 3 + 2] = z * k; } });
  const soft = f => { const r = [...Array(N)].map((_, i) => f((i / N) * 6.28318 - Math.PI)), s = r.map((_, i) => [-4, -3, -2, -1, 0, 1, 2, 3, 4].reduce((q, d) => q + r[(i + d + N) % N], 0) / 9); return a => { const g = ((a / 6.28318 + 1.5) % 1) * N, i = Math.floor(g); return mix(s[i % N], s[(i + 1) % N], g - i); }; };
  const HIP = soft(a => { let m = 0; for (let y = hip - 0.1; y <= hip + 0.05; y += 0.02) m = Math.max(m, HB(a, y)); return m; }), TOP = soft(a => (coat ? HT(a, top) + (slit ? 0.002 : 0.005) : HB(a, top) + 0.006)), th = top - hip;
  const geo = grid(144, 26, (u, v) => {
    const a = u * 6.28318, y = mix(top, bottom, v), w = W(a), t = ss(0, th * 1.15, top - y), q = Math.max(0, (hip - y) / (hip - bottom)); let r = mix(TOP(w), HIP(w) + gap + (coat ? 0.014 : 0), t) + flare * q ** 1.15;
    const d = ss(0, 0.5, v), f = pleat ? Math.abs(((a * folds) / 6.28318) % 1 - 0.3) / 0.7 - 0.5 : (Math.sin(a * folds + 0.7) * 0.5 + Math.sin(a * (folds * 2 - 5) + 2.1) * 0.32 + Math.sin(a * 5 + 4) * 0.35) * (0.35 + 0.65 * Math.abs(Math.sin(a * 1.5 + 0.9))); r += f * deep * (pleat ? 0.45 + d * 0.55 : d * 1.6) + back * v * Math.max(0, -Math.cos(a)); if (slit) r += 0.007 * Math.max(0, 1 - a / 0.55) * ss(0, 0.06, v); else if (!coat && y > hem) r = Math.min(r, HT(w, y) - 0.012); return [Math.sin(a) * r, y, Math.cos(a) * r];
  }, !slit); return add(D, geo, legW(D, hip, bottom), c, { name: "Skirt" });
}
/** 두 그림의 살빛을 맞추는 배율: b를 a처럼 */
export function match(a, [x0, y0, x1, y1], b, [u0, v0, u1, v1]) { const m = (c, q) => { const d = c.getContext("2d", { willReadFrequently: true }).getImageData(q[0] * c.width, q[1] * c.height, (q[2] - q[0]) * c.width, (q[3] - q[1]) * c.height).data, s = [0, 0, 0]; for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) s[k] += d[i + k]; return s.map(v => v / (d.length / 4)); }, A = m(a, [x0, y0, x1, y1]), C = m(b, [u0, v0, u1, v1]); return A.map((v, k) => v / C[k]); }
