import { L } from "./core.js";
import { rgb } from "../util.js";
import { FONT } from "./room.js";

/* 방을 채우는 가구 부품. R 은 Room, rot 은 앞면이 바라보는 쪽(0 이면 +z). */
export const loc = (x, z, rot) => { const c = Math.cos(rot), s = Math.sin(rot); return (u, v) => [x + u * c + v * s, z - u * s + v * c]; };
const hash = (x, y, s) => { const v = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return v - Math.floor(v); };
const noise = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j, s) * (1 - a) + hash(i + 1, j, s) * a) * (1 - b) + (hash(i, j + 1, s) * (1 - a) + hash(i + 1, j + 1, s) * a) * b; };

/** 부드러운 천. 이불, 요, 베개, 방석. mess 는 구김, edge 는 가장자리 둥글기 */
export function cloth(R, x, y, z, w, d, h, col, { rot = 0, mess = 0.03, edge = 0.16, seed = R.r() * 99, stripe = null, rough = 0.95, quilt = 0 } = {}) {
  R.m(-1, rough); const P = R.P; P.sync(); const st = Math.max(0.035, Math.min(w, d) / 26), n = Math.ceil(w / st), m = Math.ceil(d / st), at = loc(x, z, rot), c = rgb(col), e2 = stripe && rgb(stripe);
  const H = (u, v) => { const a = Math.max(0, 1 - Math.abs(u) / (w / 2)) * (w / 2), b = Math.max(0, 1 - Math.abs(v) / (d / 2)) * (d / 2), q = Math.min(1, a / edge), k = Math.min(1, b / edge), f = Math.sqrt(1 - (1 - q) ** 2) * Math.sqrt(1 - (1 - k) ** 2), r1 = Math.sqrt((noise(u * 3.1 + v * 1.7, v * 2.3 - u * 1.1, seed) - 0.5) ** 2 + 0.006), r2 = Math.sqrt((noise(u * 7 - v * 4, v * 6 + u * 3, seed + 5) - 0.5) ** 2 + 0.012); let y0 = h * f + mess * f * (noise(u * 2.2, v * 2.2, seed + 9) * 1.4 - r1 * 2.6 - r2 * 0.9 + 0.5); if (quilt) { const g = t => { const o = (((t / quilt) % 1) + 1.5) % 1 - 0.5; return Math.exp(-160 * o * o); }; y0 -= 0.012 * f * (g(u) + g(v)); } return y + Math.max(0.004, y0); };
  const V = [], N = [], C = [], ee = 0.012; for (let j = 0; j <= m; j++) for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * w, v = (j / m - 0.5) * d, [a, b] = at(u, v); V.push([a, H(u, v), b]); const dx = (H(u + ee, v) - H(u - ee, v)) / (2 * ee), dz = (H(u, v + ee) - H(u, v - ee)) / (2 * ee), l = Math.hypot(dx, 1, dz), cs = Math.cos(rot), sn = Math.sin(rot); N.push([(-dx * cs - dz * sn) / l, 1 / l, (dx * sn - dz * cs) / l]); const s = e2 && Math.abs(((v / 0.34) % 1 + 1) % 1 - 0.5) < 0.13 ? e2 : c, k = 0.9 + 0.14 * noise(u * 40, v * 40, 3); C.push(s.map(t => t * k)); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, q = a + n + 1, r = q + 1; for (const t of [a, q, b, b, q, r]) { P.pos.push(...V[t]); P.nor.push(...N[t]); P.col.push(...C[t]); P.emi.push(0); } }
  return R;
}
export const pillow = (R, x, y, z, rot = 0, col = "#ece8de", w = 0.56, d = 0.36, h = 0.13) => cloth(R, x, y, z, w, d, h, col, { rot, mess: 0.02, edge: Math.min(w, d) * 0.48 });

/** 침대. 머리는 뒤쪽(-v) */
export function bed(R, x, z, rot, { w = 1.3, l = 2, frame = "#8a6242", sheet = "#e7e3d9", duvet = "#7f93a0", stripe = null } = {}) {
  const at = loc(x, z, rot), b = (u, y, v, ww, h, d, c) => { const [a, q] = at(u, v); R.P.box(a, y, q, ww, h, d, c, 0, rot); }; R.m("laminate", 0.7); const f = "#e8c39c"; void frame; b(0, 0.06, 0, w + 0.06, 0.2, l + 0.04, f); b(0, 0, -l / 2 - 0.03, w + 0.1, 0.92, 0.05, f); R.m(-1, 0.9);
  const [a, q] = at(0, 0); cloth(R, a, 0.24, q, w, l, 0.24, sheet, { rot, mess: 0.006, edge: 0.07 }); const [c, e] = at(0.03, 0.28); cloth(R, c, 0.4, e, w + 0.16, l - 0.62, 0.17, duvet, { rot: rot + 0.04, mess: 0.042, edge: 0.13, stripe }); const [g, i] = at(-0.05, -l / 2 + 0.27); pillow(R, g, 0.45, i, rot + 0.06, "#f1eee6", 0.66, 0.4, 0.15);
  const s = Math.abs(Math.sin(rot)) > 0.5; return R.solid(x, z, s ? l + 0.1 : w + 0.1, s ? w + 0.1 : l + 0.1);
}
/** 바닥에 편 요와 이불 */
export function floorBed(R, x, z, rot, a = "#c9785a", b = "#e7d9bd", stripe = null) { const at = loc(x, z, rot); cloth(R, x, 0.004, z, 0.95, 1.95, 0.05, a, { rot, mess: 0.01, edge: 0.05, quilt: 0.32 }); const [u, v] = at(0.04, 0.3); cloth(R, u, 0.04, v, 1.08, 1.25, 0.07, b, { rot: rot - 0.08, mess: 0.036, edge: 0.09, stripe }); const [c, d] = at(0, -0.72); pillow(R, c, 0.05, d, rot + 0.1, "#efe9da", 0.46, 0.3, 0.11); }
/** 문짝이 나뉜 수납장. n 은 문 수, rows 는 층 */
export function cabinet(R, x, y, z, w, h, d, rot, { n = 2, rows = 1, col = "#e9e7e0", lay = -1, rough = 0.42, handle = "bar", solid = false, plinth = 0 } = {}) {
  const at = loc(x, z, rot), b = (u, yy, v, ww, hh, dd, c) => { const [a, q] = at(u, v); R.P.box(a, yy, q, ww, hh, dd, c, 0, rot); }; R.m(lay, rough); const dark = lay === -1 ? "#54504a" : "#77675a"; b(0, y + plinth, -0.012, w, h - plinth, d - 0.024, dark); if (plinth) b(0, y, -0.04, w - 0.02, plinth, d - 0.08, "#2a2826");
  const cw = w / n, ch = (h - plinth) / rows; for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { R.m(lay, rough); const u = (i + 0.5) * cw - w / 2, v = d / 2 - 0.012; b(u, y + plinth + j * ch + 0.004, v, cw - 0.007, ch - 0.008, 0.02, col); R.m(-1, 1.28); if (handle === "bar") b(rows > 1 ? u : u + (i % 2 ? -1 : 1) * (cw / 2 - 0.05), y + plinth + j * ch + (rows > 1 ? ch - 0.06 : ch * 0.5 - 0.08), v + 0.022, rows > 1 ? 0.16 : 0.012, rows > 1 ? 0.012 : 0.16, 0.014, "#c9c9c4"); else if (handle === "knob") b(u + (i % 2 ? -1 : 1) * (cw / 2 - 0.06), y + plinth + j * ch + ch * 0.5, v + 0.02, 0.026, 0.026, 0.026, "#c7a24c"); }
  if (solid) { const s = Math.abs(Math.sin(rot)) > 0.5; R.solid(x, z, s ? d : w, s ? w : d); } return R;
}
/** 집 냉장고 */
export function fridgeHome(R, x, z, rot) { cabinet(R, x, 0, z, 0.82, 1.78, 0.72, rot, { n: 2, rows: 1, col: "#d7dbda", rough: 0.24, plinth: 0.06, solid: true }); const at = loc(x, z, rot), [a, b] = at(-0.2, 0.375); R.card(a, 1.42, b, 0.13, 0.13, rot, "memo", (g, w, h) => { g.fillStyle = "#f3d66b"; g.fillRect(0, 0, w, h); g.fillStyle = "#3a3222"; g.font = `${w * 0.2}px ${FONT.pen}`; g.fillText("반찬", w / 2, h * 0.36); g.fillText("먹고 자", w / 2, h * 0.62); }); const [c, d] = at(0.16, 0.375); R.card(c, 1.3, d, 0.2, 0.26, rot, "paper", (g, w, h) => { g.fillStyle = "#f4f2ea"; g.fillRect(0, 0, w, h); g.fillStyle = "#c8452c"; g.fillRect(0, 0, w, h * 0.2); g.fillStyle = "#fff"; g.font = `${w * 0.11}px ${FONT.do}`; g.fillText("새벽반점", w / 2, h * 0.11); g.fillStyle = "#444"; g.font = `${w * 0.065}px ${FONT.do}`; ["짜장면 7,000", "짬뽕 8,000", "탕수육(소) 18,000", "군만두 6,000"].forEach((t, i) => g.fillText(t, w / 2, h * (0.34 + i * 0.15))); }); }
/** 부엌 한 줄. 벽을 등지고 놓는다. */
export function kitchen(R, x, z, w, rot, col = "#e6e3da", top = "#8b8a86", tile = "#f2f0ea") {
  const at = loc(x, z, rot), b = (u, y, v, ww, h, d, c) => { const [a, q] = at(u, v); R.P.box(a, y, q, ww, h, d, c, 0, rot); }, n = Math.round(w / 0.55); cabinet(R, x, 0, z, w, 0.86, 0.6, rot, { n, col, plinth: 0.1, solid: true }); R.m("concrete", 0.4); b(0, 0.86, 0.01, w + 0.02, 0.035, 0.64, top === "wood" ? "#d8b48a" : "#fff"); void top;
  R.m("tile", 0.5); b(0, 0.895, -0.295, w, 0.62, 0.01, tile); const [ux, uz] = at(0, -0.13); cabinet(R, ux, 1.52, uz, w, 0.66, 0.34, rot, { n, col }); R.glow(...pos3(at, -w * 0.22, 1.5, -0.2), 0.7, 0.015, 0.04, "#ffe9c8", 3, rot); const [lx, lz] = at(-w * 0.22, 0.05); R.light(lx, 1.42, lz, "#ffe3b8", 1.5, 3);
  R.m(-1, 1.3); b(-w * 0.25, 0.892, 0.02, 0.56, 0.008, 0.42, "#c3c6c5"); R.m(-1, 1.45); b(-w * 0.25, 0.897, 0.03, 0.48, 0.003, 0.33, "#4b4e4f"); R.m(-1, 1.2); const [tx, tz] = at(-w * 0.25, -0.2); R.cyl(tx, 0.9, tz, 0.014, 0.014, 0.26, "#d5d8d7", 14); b(-w * 0.25, 1.15, -0.1, 0.022, 0.022, 0.2, "#d5d8d7");
  R.m(-1, 0.16); b(w * 0.25, 0.896, 0.02, 0.58, 0.012, 0.42, "#141516"); const [px, pz] = at(w * 0.25 - 0.13, 0.03); R.m(-1, 1.25); R.cyl(px, 0.908, pz, 0.1, 0.105, 0.1, "#c9ad5c", 28); R.cyl(px, 1.008, pz, 0.108, 0.108, 0.008, "#d8bd6c", 28); R.m(-1, 0.4); R.cyl(px, 1.016, pz, 0.014, 0.018, 0.02, "#1b1b1b", 12); R.glow(...pos3(at, w * 0.25 + 0.16, 0.909, 0.17), 0.05, 0.003, 0.02, "#ff5a30", 3, rot);
  return at;
}
const pos3 = (at, u, y, v) => { const [a, b] = at(u, v); return [a, y, b]; };
export { pos3 };
/** 사무용 의자 */
export function officeChair(R, x, z, rot, col = "#2c3134") {
  const at = loc(x, z, rot), p = (u, v) => at(u, v); R.m(-1, 0.6); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283, [q, w] = p(Math.sin(a) * 0.14, Math.cos(a) * 0.14); R.P.box(q, 0.06, w, 0.035, 0.03, 0.28, "#1a1c1d", 0, a + rot); const [e, f] = p(Math.sin(a) * 0.27, Math.cos(a) * 0.27); R.P.cyl(e, 0, f, 0.028, 0.028, 0.055, "#101112", 0, 10); }
  R.m(-1, 1.35).cyl(x, 0.08, z, 0.022, 0.022, 0.34, "#8d9192", 12); cloth(R, x, 0.42, z, 0.5, 0.49, 0.075, col, { rot, mess: 0.004, edge: 0.07 }); R.m(-1, 0.6); const [a, b] = p(0, -0.25); R.P.box(a, 0.36, b, 0.07, 0.34, 0.03, "#1a1c1d", 0, rot);
  for (let j = 0; j < 7; j++) { const t = j / 6, [c, d] = p(0, -0.24 - Math.sin(t * 2.2) * 0.035 - t * 0.05); R.P.box(c, 0.62 + t * 0.42, d, 0.45 - Math.abs(t - 0.45) * 0.1, 0.075, 0.045, col, 0, rot); } for (const s of [-1, 1]) { const [c, d] = p(s * 0.28, -0.02); R.P.box(c, 0.62, d, 0.045, 0.03, 0.24, "#1a1c1d", 0, rot); R.P.box(c, 0.44, d, 0.03, 0.18, 0.035, "#1a1c1d", 0, rot); }
}
/** 모니터. on 이면 화면이 켜져 있다. */
export function monitor(R, x, y, z, rot, on = null) { const at = loc(x, z, rot), b = (u, yy, v, w, h, d, c, e = 0) => { const [a, q] = at(u, v); R.P.box(a, y + yy, q, w, h, d, c, e, rot); }; R.m(-1, 0.35); b(0, 0, -0.02, 0.22, 0.012, 0.17, "#202325"); b(0, 0.01, -0.05, 0.04, 0.16, 0.025, "#202325"); b(0, 0.12, 0, 0.56, 0.335, 0.025, "#15181a"); if (on) { const [a, q] = at(0, 0.0145); R.card(a, y + 0.289, q, 0.535, 0.305, rot, "mon", on, 1.6); const [c, d] = at(0, 0.35); R.light(c, y + 0.3, d, "#bcd6e6", 0.7, 2.4); } else { R.m(-1, 0.1); b(0, 0.135, 0.0135, 0.535, 0.305, 0.002, "#07090a"); } R.m(-1, 0.6); b(0.02, 0, 0.23, 0.42, 0.018, 0.13, "#2a2d2f"); b(0.33, 0, 0.23, 0.06, 0.025, 0.1, "#2a2d2f"); }
/** 동그란 의자 */
export function stool(R, x, z, col = "#b23a2c", h = 0.46, r = 0.165) { R.m(-1, 1.3).cyl(x, 0, z, r * 0.95, r * 0.9, 0.02, "#aeb2b1", 26); R.cyl(x, 0.02, z, 0.026, 0.026, h - 0.09, "#b9bdbb", 14); R.m(-1, 0.45).cyl(x, h - 0.07, z, r, r, 0.055, col, 28); R.cyl(x, h - 0.015, z, r, r * 0.9, 0.018, col, 28); }
/** 천으로 싼 소파. 앞은 +z */
export function sofa(R, x, z, rot, col = "#7f8a80", w = 1.9, legs = "#6b4a2e") {
  const at = loc(x, z, rot), P = R.P, b = (u, y, v, ww, h, d, r, c, p = 0) => { const [a, q] = at(u, v); P.soft(a, y, q, ww, h, d, r, c, rot, p); }; R.m(-1, 0.97); const a = 0.17, iw = w - a * 2 - 0.02;
  b(0, 0.13, 0.02, w - 0.04, 0.2, 0.8, 0.04, col); for (const s of [-1, 1]) { b(s * (w / 2 - a / 2), 0.14, 0.02, a, 0.46, 0.86, 0.07, col, 0.012); b((s * iw) / 4, 0.32, 0.08, iw / 2 - 0.012, 0.16, 0.66, 0.055, col, 0.022); b((s * iw) / 4, 0.44, -0.27, iw / 2 - 0.02, 0.42, 0.19, 0.075, col, 0.035); } b(0, 0.16, -0.37, w - 0.06, 0.6, 0.13, 0.05, col);
  R.m("laminate", 0.6); for (const s of [-1, 1]) for (const t of [-0.3, 0.34]) { const [p, q] = at(s * (w / 2 - 0.12), t); R.cyl(p, 0, q, 0.014, 0.022, 0.14, legs, 14); } const s = Math.abs(Math.sin(rot)) > 0.5; return R.solid(x, z, s ? 0.86 : w, s ? w : 0.86);
}
/** 나무 식탁 의자 */
export function chair(R, x, z, rot, seat = "#8d6a52", wood = "#c9a27a") { const at = loc(x, z, rot), b = (u, y, v, w, h, d, r, c) => { const [a, q] = at(u, v); R.P.soft(a, y, q, w, h, d, r, c, rot, 0, 3); }; R.m("laminate", 0.6); for (const s of [-1, 1]) { const [a, q] = at(s * 0.19, 0.18); R.cyl(a, 0, q, 0.013, 0.018, 0.43, wood, 12); const [c, d] = at(s * 0.19, -0.2); R.cyl(c, 0, d, 0.013, 0.018, 0.8, wood, 12); } b(0, 0.4, 0, 0.43, 0.035, 0.42, 0.015, wood); b(0, 0.66, -0.205, 0.42, 0.15, 0.024, 0.011, wood); R.m(-1, 0.95); b(0, 0.43, 0.01, 0.41, 0.045, 0.39, 0.02, seat); }
/** 둥근 다리 나무 탁자 */
export function table(R, x, z, w, d, rot = 0, h = 0.73, wood = "#dcb78f") { const at = loc(x, z, rot); R.m("laminate", 0.5); R.P.soft(x, h - 0.03, z, w, 0.03, d, 0.013, wood, rot, 0, 3); for (const s of [-1, 1]) for (const t of [-1, 1]) { const [a, b] = at(s * (w / 2 - 0.08), t * (d / 2 - 0.08)); R.cyl(a, 0, b, 0.017, 0.026, h - 0.03, wood, 14); } const q = Math.abs(Math.sin(rot)) > 0.5; return R.solid(x, z, (q ? d : w) * 0.96, (q ? w : d) * 0.96); }
const SPINE = ["#8f3a34", "#33506b", "#d8cdb4", "#3f5b48", "#c79a4e", "#22282c", "#b8623f", "#6d7f8a", "#e6e0d0", "#5a4a63"];
/** 책이 꽂힌 책장 */
export function bookshelf(R, x, z, rot, w = 1.2, h = 1.9, tiers = 5, wood = "#c9a27a") {
  const at = loc(x, z, rot), D = 0.28, b = (u, y, v, ww, hh, d, c) => { const [a, q] = at(u, v); R.P.box(a, y, q, ww, hh, d, c, 0, rot); }; R.m("laminate", 0.7); for (const s of [-1, 1]) b(s * (w / 2 - 0.012), 0, 0, 0.024, h, D, wood); b(0, h - 0.024, 0, w, 0.024, D, wood); b(0, 0.05, -D / 2 + 0.006, w - 0.03, h - 0.06, 0.008, wood); const th = (h - 0.1) / tiers;
  for (let t = 0; t < tiers; t++) { const y = 0.06 + t * th; R.m("laminate", 0.7); b(0, y - 0.02, 0, w - 0.04, 0.022, D - 0.01, wood); let u = -w / 2 + 0.04; const end = w / 2 - 0.05, stop = R.r() < 0.45 ? end - R.r.range(0.2, 0.5) : end; while (u < stop) { const k = R.r.range(0.016, 0.042), hh = Math.min(th - 0.05, R.r.range(0.19, 0.29)), d = R.r.range(0.14, 0.2), c = R.r.pick(SPINE); R.m(-1, R.r() < 0.4 ? 0.35 : 0.8); b(u + k / 2, y, 0.05 - d / 2 + 0.06, k - 0.002, hh, d, c); if (k > 0.026) b(u + k / 2, y + hh * 0.7, 0.112, k - 0.008, hh * 0.12, 0.002, "#e9e3d2"); u += k; } if (stop < end) { R.m(-1, 0.8); for (let i = 0, n = R.r.int(2, 5); i < n; i++) b(stop + 0.13, y + i * 0.028, 0, 0.2 - i * 0.008, 0.026, 0.15, R.r.pick(SPINE)); } }
  const s = Math.abs(Math.sin(rot)) > 0.5; return R.solid(x, z, s ? D : w, s ? w : D);
}
/** 행거에 걸린 옷 */
export function rack(R, x, z, rot, w = 1.5, cols = ["#8f2f2a", "#22303d", "#c9bda6", "#3f5145", "#6d5b46"]) { const at = loc(x, z, rot); R.m(-1, 1.2); for (const s of [-1, 1]) { const [a, b] = at((s * w) / 2, 0); R.P.box(a, 0, b, 0.025, 1.45, 0.025, "#c9a85e", 0, rot); R.P.box(a, 0, b, 0.03, 0.02, 0.46, "#c9a85e", 0, rot); } R.P.box(x, 1.43, z, w, 0.024, 0.024, "#c9a85e", 0, rot); const n = Math.floor(w / 0.085), k = Math.floor(R.r() * cols.length); for (let i = 1; i < n; i++) { const [a, b] = at(-w / 2 + (i * w) / n, 0), l = R.r.range(0.7, 0.98); R.m(-1, 0.92); const c = cols[(k + Math.floor(i / 4)) % cols.length]; R.P.soft(a, 1.38 - l, b, 0.055, l, 0.42, 0.026, c, rot + R.r.range(-0.06, 0.06), 0, 2); R.m(-1, 1.25); R.P.box(a, 1.38, b, 0.006, 0.06, 0.006, "#b9bdbb", 0, rot); } const s = Math.abs(Math.sin(rot)) > 0.5; return R.solid(x, z, s ? 0.5 : w, s ? w : 0.5); }
/** 방석이나 쿠션 */
export const cushion = (R, x, y, z, rot, col, s = 0.42, tilt = 0.14) => { R.m(-1, 0.97); R.P.soft(x, y, z, s, s, tilt, tilt * 0.48, col, rot, 0.02); return R; };
/** 매달린 갓등 */
export function pendant(R, x, z, y, col = "#7c3a26", i = 5, c = "#ffe6c4", r0 = 0.17) { R.m(-1, 0.5).cyl(x, y + 0.2, z, 0.004, 0.004, R.h - y - 0.2, "#17181a", 8); R.cyl(x, y + 0.17, z, 0.022, 0.018, 0.05, "#2a2b2c", 16); const n = 8, r = t => 0.03 + (r0 - 0.03) * Math.sin(t * 1.5708) ** 0.8; for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n; R.P.cyl(x, y + 0.18 - b * 0.15, z, r(b), r(a), 0.15 / n, col, 0, 44, false); } R.P.m(-1, 0.9); R.P.blob(x, y + 0.075, z, 0.036, 0.042, 0.036, c, 5); R.light(x, y - 0.02, z, c, i, 5.5, false); R.light(x, y + 0.02, z, c, i * 0.3, 4.2, true); }
/** 벽시계. 언제나 같은 시각에 멈춰 있다. */
export function clock(R, x, y, z, side, r = 0.16) { R.card(x, y, z, r * 2, r * 2, side, "clock", (g, w) => { const c = w / 2; g.fillStyle = "#1b1d1e"; g.beginPath(); g.arc(c, c, c * 0.98, 0, 7); g.fill(); g.fillStyle = "#f4f2ec"; g.beginPath(); g.arc(c, c, c * 0.88, 0, 7); g.fill(); g.fillStyle = "#222"; g.font = `${w * 0.11}px ${FONT.plain}`; for (let i = 1; i <= 12; i++) { const a = (i / 12) * 6.283; g.fillText(i, c + Math.sin(a) * c * 0.7, c - Math.cos(a) * c * 0.7); } const h = (a, l, t, q) => { g.strokeStyle = q; g.lineWidth = t; g.lineCap = "round"; g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.sin(a) * l, c - Math.cos(a) * l); g.stroke(); }; h((4.73 / 12) * 6.283, c * 0.42, w * 0.03, "#111"); h((44 / 60) * 6.283, c * 0.62, w * 0.02, "#111"); h(1.2, c * 0.66, w * 0.008, "#c8452c"); }); }
/** 신발 한 켤레 */
export function shoes(R, x, z, rot, col = "#33383b") { const at = loc(x, z, rot); R.m(-1, 0.6); for (const s of [-1, 1]) { const [a, b] = at(s * 0.06, 0); R.P.blob(a, 0.035, b, 0.04, 0.04, 0.115, col); const [c, d] = at(s * 0.06, -0.05); R.P.blob(c, 0.06, d, 0.038, 0.045, 0.055, col); R.P.box(a, 0, b, 0.07, 0.015, 0.21, "#d9d6cd", 0, rot); } }
/** 매달린 안내판 */
export function hang(R, x, y, z, w, h, rot, draw, emi = 0.5) { R.m(-1, 0.5); const at = loc(x, z, rot); for (const s of [-1, 1]) { const [a, b] = at(s * w * 0.42, 0); R.P.cyl(a, y + h / 2, b, 0.006, 0.006, R.h - y - h / 2, "#8d9190", 0, 6); } R.P.box(x, y - h / 2, z, w, h, 0.03, "#2a2d2e", 0, rot); for (const s of [0, Math.PI]) { const q = loc(x, z, rot + s)(0, 0.017); R.card(q[0], y, q[1], w, h, rot + s, "hang", draw, emi); } }
export const poster = (bg, fg, lines) => (g, w, h) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); lines.forEach(([t, y, s, c = fg, f = FONT.black]) => { g.fillStyle = c; g.font = `${s * w}px ${f}`; g.fillText(t, w / 2, y * h); }); };
export { L };
