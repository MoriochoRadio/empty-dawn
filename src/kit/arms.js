import * as THREE from "three";
import { sculpt, join, cap, ell, n3 } from "./people.js";
import { rgb } from "../util.js";

/* 화면에 보이는 내 두 손. 손목이 (0,0,0), 손끝은 -z, 손바닥은 -y, 엄지는 -x(오른손 기준)이고 왼손은 뒤집는다. */
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 손가락 마디가 굽은 정도(라디안) [뿌리, 가운데, 끝]과 엄지 [벌림, 굽힘] */
const POSE = {
  open: { f: [[0.1, 0.16, 0.1], [0.06, 0.14, 0.1], [0.08, 0.18, 0.12], [0.14, 0.24, 0.14]], th: [0.72, 0.15], spread: 1 },
  rest: { f: [[0.35, 0.55, 0.3], [0.45, 0.65, 0.35], [0.52, 0.72, 0.38], [0.6, 0.76, 0.4]], th: [0.5, 0.35], spread: 0.5 },
  grip: { f: [[0.95, 1.2, 0.7], [1.0, 1.25, 0.72], [1.05, 1.25, 0.72], [1.1, 1.25, 0.7]], th: [0.3, 0.95], spread: 0.15 },
  hold: { f: [[0.5, 0.85, 0.5], [0.55, 0.9, 0.5], [0.6, 0.92, 0.5], [0.66, 0.95, 0.5]], th: [0.95, 0.75], spread: 0.3 },
  /** 운전대 테를 감싸 쥠 */
  wheel: { f: [[0.72, 1.15, 0.85], [0.76, 1.2, 0.85], [0.8, 1.2, 0.85], [0.86, 1.2, 0.8]], th: [0.55, 0.8], spread: 0.35 },
  /** 검지와 중지 사이에 끼움 */
  smoke: { f: [[0.22, 0.3, 0.2], [0.34, 0.34, 0.22], [0.85, 1.0, 0.55], [0.98, 1.05, 0.6]], th: [0.62, 0.7], spread: 0.35 },
  /** 잔이나 라이터를 손가락 끝으로 쥠 */
  pinch: { f: [[0.72, 0.8, 0.45], [0.78, 0.85, 0.5], [0.88, 0.95, 0.55], [1.0, 1.0, 0.55]], th: [0.55, 1.05], spread: 0.2 },
  /** 젓가락질 */
  sticks: { f: [[0.5, 0.72, 0.42], [0.62, 0.8, 0.5], [0.82, 1.05, 0.6], [0.95, 1.1, 0.6]], th: [0.5, 0.95], spread: 0.15 },
};
const LEN = [[0.043, 0.026, 0.021], [0.048, 0.03, 0.022], [0.044, 0.028, 0.021], [0.034, 0.021, 0.019]], ROOT = [[-0.03, -0.092], [-0.0095, -0.096], [0.0112, -0.093], [0.0305, -0.085]], RAD = [0.0092, 0.0096, 0.0091, 0.0079];
const memo = new Map();
function arm(pose, sleeve, skin, part) {
  const key = `${pose}${sleeve}${skin}${part || ""}`; if (memo.has(key)) return memo.get(key);
  const P = POSE[pose], S = rgb(skin), f = [], nails = [];
  f.push(cap([-0.016, 0.001, -0.03], [-0.021, 0.0, -0.084], 0.0165, 0.0145, 1.15, 1), cap([0.008, 0.001, -0.03], [0.003, 0.001, -0.088], 0.017, 0.0145, 1.1, 1), cap([0.02, -0.001, -0.03], [0.026, -0.001, -0.08], 0.0155, 0.0135, 1.05, 1), ell([-0.024, -0.008, -0.04], [0.02, 0.017, 0.032]), ell([0.022, -0.009, -0.038], [0.015, 0.014, 0.03]));
  f.push(cap([0, 0, 0.05], [0, 0, -0.03], 0.0245, 0.0215, 1.16, 1));
  P.f.forEach((c, i) => { let [x, z] = ROOT[i], y = 0.001, a = 0; const side = (i - 1.4) * 0.07 * P.spread; c.forEach((q, k) => { a += q; const L = LEN[i][k], nx = x + Math.sin(side) * L * Math.max(0, Math.cos(a)), ny = y - Math.sin(a) * L, nz = z - Math.cos(a) * L, r = RAD[i] * (1 - k * 0.09); f.push(cap([x, y, z], [nx, ny, nz], r * 1.04, r * 0.95)); if (k === 2) nails.push([nx, ny, nz, a, r]); x = nx; y = ny; z = nz; }); });
  { const [sp, b] = P.th; let p = [-0.027, -0.007, -0.03], a = sp; const d = (a, b) => [-Math.sin(a) * Math.cos(b * 0.5), -0.25 - Math.sin(b) * 0.5, -Math.cos(a)]; [[0.036, 0.0125], [0.031, 0.0108], [0.024, 0.0098]].forEach(([L, r], k) => { const v = d(a - k * b * 0.75, k * b * 0.6), l = Math.hypot(...v), n = p.map((q, i) => q + (v[i] / l) * L); f.push(cap(p, n, r * 1.05, r * 0.94)); if (k === 2) nails.push([n[0], n[1], n[2], 0.35, r, 1]); p = n; }); }
  const hand = { k: 0.0062, mat: [-1, 0.56], f, d: (x, y, z) => (y > 0.004 ? -0.0011 * Math.exp(-(((z + 0.055) / 0.03) ** 2)) * Math.abs(Math.sin(x * 190 + 0.4)) : 0) + (n3(x * 160, y * 160, z * 160) - 0.5) * 0.0005,
    col: (x, y, z) => { let m = 1, r = 1; for (const [a, b, c, , q] of nails) { const d = Math.hypot(x - a, y - b, z - c); r = Math.min(r, ss(0.2, 2.2, d / q / 1.1)); } const kn = y > 0.003 ? Math.exp(-(((z + 0.095) / 0.008) ** 2)) * 0.35 : 0, v = n3(x * 70, y * 70, z * 70); m = 0.92 + v * 0.14 - (y < -0.008 ? -0.05 : 0); const red = (1 - r) * 0.5 + kn; return [S[0] * m * (1 + red * 0.1), S[1] * m * (1 - red * 0.22), S[2] * m * (1 - red * 0.24)]; } };
  const nail = nails.map(([x, y, z, a, r, t]) => ({ k: 0.001, col: "#d9a796", mat: [-1, 0.28], f: [ell(t ? [x - r * 0.45, y + r * 0.66, z + 0.002] : [x, y + Math.cos(a) * r * 0.62 - Math.sin(a) * 0.001, z - Math.sin(a) * r * 0.62 + Math.cos(a) * 0.002], t ? [r * 0.6, r * 0.42, r * 0.8] : Math.cos(a) > 0 ? [r * 0.66, r * 0.46, r * 0.82] : [r * 0.66, r * 0.8, r * 0.46])] }));
  const C = rgb(sleeve), fold = (x, y, z) => { const a = Math.atan2(y, x); return (n3(a * 1.6 + 5, z * 34, 2) - 0.5) * 0.013 * ss(0.03, 0.09, z) + Math.sin(z * 620) * 0.0007 * ss(0.066, 0.06, z) + (n3(x * 60, y * 60, z * 60) - 0.5) * 0.002; };
  const cloth = { k: 0.012, mat: [-1, 0.93], f: [cap([0, 0.0, 0.055], [0.01, -0.012, 0.36], 0.0385, 0.056, 1.08, 1)], d: fold, cut: (d, x, y, z) => Math.max(d, 0.034 - z), col: (x, y, z) => { const v = 0.8 + n3(x * 300, y * 300, z * 300) * 0.35, c = z < 0.064 ? 0.72 : 1; return C.map(q => q * v * c); } };
  const H = sculpt([hand, ...nail], [-0.085, -0.115, -0.205], [0.06, 0.035, 0.055], 0.0034);
  if (part) { memo.set(key, join([H])); return memo.get(key); }
  const g = join([H, sculpt([cloth], [-0.075, -0.085, 0.02], [0.085, 0.07, 0.42], 0.0062)]); memo.set(key, g); return g;
}
/** 소매 두 마디. 아래팔은 손목(0,0,0)에서 팔꿈치(+z 0.27)까지, 위팔은 팔꿈치에서 어깨(+z 0.3)까지 */
export function sleeveGeo(up, sleeve = "#22262b") {
  const key = `S${up}${sleeve}`; if (memo.has(key)) return memo.get(key); const C = rgb(sleeve);
  const d = (x, y, z) => { const a = Math.atan2(y, x), e = up ? ss(0.16, 0, z) : ss(0.13, 0.27, z); return (n3(a * 1.5 + 5, z * (up ? 22 : 30), up ? 9 : 2) - 0.5) * (0.011 + e * 0.012) * (up ? 1 : ss(0.03, 0.09, z)) + Math.sin(z * 75 + Math.sin(a) * 2.2) * 0.0016 * e + (n3(x * 60, y * 60, z * 60) - 0.5) * 0.002 + (up ? 0 : Math.sin(z * 620) * 0.0008 * ss(0.066, 0.06, z)); };
  const col = (x, y, z) => { const v = 0.8 + n3(x * 300, y * 300, z * 300) * 0.35, c = !up && z < 0.064 ? 0.7 : 1, a = Math.atan2(y, x), seam = Math.abs(a + 1.57) < 0.05 ? 0.72 : 1; return C.map(q => q * v * c * seam); };
  const part = { k: 0.012, mat: [-1, 0.9], f: [up ? cap([0, 0, 0], [0, 0, 0.32], 0.056, 0.07, 1.05, 1) : cap([0, 0, 0.055], [0, 0, 0.27], 0.0385, 0.056, 1.06, 1)], d, col }; if (!up) part.cut = (q, x, y, z) => Math.max(q, 0.034 - z);
  const g = join([sculpt([part], up ? [-0.1, -0.1, -0.08] : [-0.085, -0.085, 0.02], up ? [0.1, 0.1, 0.42] : [0.085, 0.085, 0.35], 0.0066)]); memo.set(key, g); return g;
}
/** 왼손은 x 를 뒤집고 면의 방향도 바꾼다. */
const flip = g => { const q = g.clone(), p = q.attributes.position, n = q.attributes.normal, i = q.index; for (let k = 0; k < p.count; k++) { p.setX(k, -p.getX(k)); n.setX(k, -n.getX(k)); } for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } return q; };
export const POSES = Object.keys(POSE);
/** 자세별 도형 한 벌. side 가 -1 이면 왼손 */
export function armGeo(pose, side, sleeve = "#2d3b45", skin = "#a87c60") { const k = `L${pose}${sleeve}${skin}`; if (side > 0) return arm(pose, sleeve, skin); if (!memo.has(k)) memo.set(k, flip(arm(pose, sleeve, skin))); return memo.get(k); }

/** 손만 */
export function handGeo(pose, side, skin = "#a87c60") { const k = `HL${pose}${skin}`; if (side > 0) return arm(pose, "#000000", skin, 1); if (!memo.has(k)) memo.set(k, flip(arm(pose, "#000000", skin, 1))); return memo.get(k); }
