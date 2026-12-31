import * as THREE from "three";
import { ink } from "./ink.js";
import { L, signWith } from "./core.js";
import { hash } from "../util.js";

/* 진짜 이름을 아는 동네의 간판과 외벽. 간판은 글자만 진짜이고 상표 그림은 쓰지 않는다. */
const G1 = '"Gothic A1"', DH = '"Do Hyeon"', JU = '"Jua"', BH = '"Black Han Sans"', SM = '"Song Myung"';
// [바탕, 글자, 글꼴, 굵기]
const BOARD = {
  cafe: [["#26211d", "#f3e6cf", SM, 400], ["#f4f0e6", "#3a2a20", SM, 400], ["#2f4a40", "#f4ecd8", JU, 400], ["#5b3d2a", "#fbeed6", JU, 400], ["#e8e2d4", "#23302c", G1, 700]],
  eat: [["#1c1d1e", "#ffd99a", BH, 400], ["#f6f1e4", "#b3261b", BH, 400], ["#8f2a1e", "#fff0d2", JU, 400], ["#e9b531", "#2a1f16", BH, 400], ["#33291f", "#f7e3bd", DH, 400], ["#fbfaf5", "#1d2a3a", DH, 400]],
  clinic: [["#f7faf8", "#1b6a55", G1, 800], ["#f5f8fb", "#1d4d8c", G1, 800], ["#1f5f8a", "#ffffff", G1, 800]], pharm: [["#f6faf5", "#157f3f", G1, 800]],
  store: [["#f7f8f5", "#1f5a46", G1, 800], ["#1f3f8a", "#ffffff", G1, 800]], mart: [["#f2c230", "#1d1c18", G1, 800]],
  shop: [["#20262b", "#f1f4f5", G1, 700], ["#f3f4f1", "#22282c", G1, 700], ["#234a78", "#f6f8fa", DH, 400], ["#f2efe6", "#9c3b24", DH, 400], ["#3c5a48", "#f3f1e4", DH, 400]],
  name: [["#dcd9cf", "#2b3236", G1, 800]], dept: [["#43292a", "#ece4dc", G1, 800]], station: [["#1d4f9c", "#ffffff", G1, 800]], big: [["#f0c02c", "#1b1b19", G1, 800]], school: [["#e6e0d0", "#1f3b5c", G1, 800]], dong: [["#e8e5db", "#33424c", G1, 800]],
};
/** 간판 모음. add 로 붙이고 finish 로 한 장에 그려 붙인다. */
export function realSigns(top) {
  const list = [];
  return {
    add(text, kind, cx, cy, cz, dx, dz, nx, nz, w, h, lit) { const s = BOARD[kind] || BOARD.shop; list.push({ text, st: s[Math.floor(hash(text, "st") * s.length)], cx, cy, cz, dx, dz, nx, nz, w, h, lit: top ? -Math.min(lit, 0.9) : lit }); },
    finish(add, c) {
      if (!list.length) return; const W = 2048, H0 = list.length > 50 ? 64 : 104; let x = 0, y = 0;
      for (const s of list) { s.pw = Math.min(W, Math.max(120, Math.round((H0 * s.w) / s.h))); if (x + s.pw > W) { x = 0; y += H0; } s.px = x; s.py = y; x += s.pw; }
      const H = y + H0, tex = new THREE.CanvasTexture(ink(W, H, g => { g.textBaseline = "middle"; g.textAlign = "center"; for (const s of list) one(g, s, H0); }, () => { tex.needsUpdate = true; })); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
      const pos = [], nor = [], uv = [], lit = [], F = (a, n) => new THREE.Float32BufferAttribute(a, n);
      for (const s of list) { const u0 = (s.px + 1) / W, u1 = (s.px + s.pw - 1) / W, v0 = 1 - (s.py + H0 - 1) / H, v1 = 1 - (s.py + 1) / H, fl = s.dx * s.nz - s.dz * s.nx > 0 ? 1 : -1; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { pos.push(s.cx + s.dx * a * s.w * 0.5, s.cy + (b * s.h) / 2, s.cz + s.dz * a * s.w * 0.5); nor.push(s.nx, 0, s.nz); uv.push(a * fl > 0 ? u1 : u0, b > 0 ? v1 : v0); lit.push(s.lit); } }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", F(pos, 3)); g.setAttribute("normal", F(nor, 3)); g.setAttribute("aUv", F(uv, 2)); g.setAttribute("aLit", F(lit, 1)); const m = signWith(tex); add(g, m, { cast: false }); c.own = [tex, m];
    },
  };
}
function one(g, s, h) {
  const [bg, fg, f, wt] = s.st; g.fillStyle = bg; g.fillRect(s.px, s.py, s.pw, h); let z = h * 0.66; const set = () => (g.font = `${wt} ${z}px ${f}, "Malgun Gothic", sans-serif`); set(); while (g.measureText(s.text).width > s.pw - h * 0.4 && z > 18) { z -= 2; set(); }
  g.fillStyle = fg; g.fillText(s.text, s.px + s.pw / 2, s.py + h * 0.54); g.fillStyle = "rgba(0,0,0,.18)"; g.fillRect(s.px, s.py + h - 3, s.pw, 3);
}
/** 글자 수에 맞는 간판 너비 */
export const signW = (t, h, max) => Math.min(max, Math.max(h * 1.5, ([...t].reduce((n, c) => n + (c === " " ? 0.35 : c.charCodeAt(0) < 256 ? 0.56 : 0.9), 0) * 0.68 + 0.6) * h));

/** 2000년대 신도시의 외벽: [재질, 색조] */
export const LOOK = {
  c: [[L.orangebrick, [0.78, 0.95, 1.1]], [L.tile, [0.78, 0.79, 0.82]], [L.granite, [2.7, 2.6, 2.4]], [L.brick, [2.1, 1.55, 1.2]], [L.tile, [0.98, 0.96, 0.9]], [L.granite, [2.1, 2.1, 2.15]], [L.paint, [1.1, 1.02, 0.86]], [L.orangebrick, [0.55, 0.62, 0.68]]],
  m: [[L.granite, [2.7, 2.6, 2.4]], [L.tile, [0.92, 0.9, 0.84]], [L.granite, [2.1, 2.1, 2.15]], [L.ribbed, [3.3, 3.35, 3.4]], [L.concrete, [1.15, 1.14, 1.1]]],
  s: [[L.brick, [1.9, 1.75, 1.5]], [L.paint, [1.1, 1.02, 0.86]], [L.orangebrick, [0.62, 0.78, 0.86]]], d: [[L.brick, [0.46, 0.4, 0.44]]], e: [[L.ribbed, [3.6, 3.6, 3.5]]], t: [[L.paint, [1.15, 1.17, 1.2]]], k: [[L.concrete, [1.1, 1.1, 1.08]]], a: [[L.paint, [1.14, 1.0, 0.78]], [L.paint, [1.12, 1.05, 0.92]]],
};
LOOK.v = LOOK.c; LOOK.x = LOOK.c; LOOK.p = LOOK.f = LOOK.i = LOOK.m; LOOK.r = LOOK.s;

/** 건물에 진짜 이름을 단다. 가게는 제 자리에서 가장 가까운 길 쪽 벽에, 겹치면 한 층 위에 단다. */
export function nameSigns(b, { real, P, D, X, Z, h, lamp, E, top }) {
  const o = b.loc, d = b.door, used = [], er = e => Math.atan2(-e.dz, e.dx), fronts = b.front.length ? b.front : [d], fl = Math.max(1, Math.floor(h / 3.2 + 0.01));
  const board = (e, at, y, w, sh, text, kind, lit) => { const x = e.x - X + e.dx * at, z = e.z - Z + e.dz * at; P.m(-1, 1.5); P.box(x + e.nx * 0.12, y - sh / 2 - 0.04, z + e.nz * 0.12, w + 0.08, sh + 0.08, 0.2, "#3a4042", 0, er(e)); real.add(text, kind, x + e.nx * 0.235, y, z + e.nz * 0.235, e.dx, e.dz, e.nx, e.nz, w, sh, lit); return [x, z]; };
  // 카페거리 1층은 짙은 띠와 차양으로 두른다.
  if (o.k === "c") { const c = ["#201e1c", "#2b2320", "#ece8de", "#33271e", "#24312c"][Math.floor(b.seed2 * 4.99)]; for (const e of fronts) { P.m(-1, 0.7); P.box(e.x - X + e.nx * 0.07, 2.62, e.z - Z + e.nz * 0.07, e.L, 1.08, 0.14, c, 0, er(e)); if (!top && hash(b.id, e.i, "aw") < 0.5) { P.m(-1, 0.9); P.box(e.x - X + e.nx * 0.6, 2.56, e.z - Z + e.nz * 0.6, e.L * 0.8, 0.07, 1.1, hash(b.id, e.i) < 0.5 ? "#26292a" : "#e6dfcf", 0, er(e)); } } }
  // 제 자리를 아는 가게는 그 자리에, 주소만 아는 가게는 길 쪽 벽마다 돌아가며 단다. 벽이 비면 모퉁이 가게처럼 두 면에 단다.
  if (b.shop && !"de".includes(o.k)) {
    const sh = 1.02, wide = (g, s) => Math.max(Math.min(3.6, g.L - 0.4), signW(s.name, sh, Math.min(g.L - 0.4, 8.5))), walls = [...fronts].sort((p, q) => q.L - p.L), n = new Map(); let lamps = 0, turn = 0;
    const hang = (s, g, at) => {
      const w = wide(g, s), lim = Math.max(0, g.L / 2 - w / 2 - 0.2); if (w < 1.2) return false;
      for (let f = Math.min(s.lv > 1 ? s.lv - 1 : 0, fl - 1); f < fl; f++) for (let k = 0; k < 40; k++) {
        const r = at + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.3; if (k && Math.abs(r) > lim) continue; const a = Math.max(-lim, Math.min(lim, r)); if (used.some(q => q.i === g.i && (q.s === s || (q.f === f && Math.abs(q.a - a) < (q.w + w) / 2 + 0.2)))) continue;
        used.push({ i: g.i, f, a, w, s }); n.set(g.i, (n.get(g.i) || 0) + w); const [x, z] = board(g, a, 3.2 * (f + 1) - 0.02, w, sh, s.name, s.t, hash(s.name, "on") < 0.6 ? 0.95 : 0.04); if (!f && lamps++ < 4) lamp(x + g.nx * 0.9, 3, z + g.nz * 0.9, [1, 0.82, 0.58], 7, 8, 2); return true;
      }
      return false;
    };
    for (const s of o.shops) {
      let e = null, bd = 3.5, at = 0; for (const g of fronts) { const t = (s.x - g.x) * g.dx + (s.z - g.z) * g.dz, u = Math.min(Math.max(t, -g.L / 2), g.L / 2), q = Math.hypot(g.x + g.dx * u - s.x, g.z + g.dz * u - s.z); if (q < bd) { bd = q; e = g; at = u; } }
      if (e && hang(s, e, at)) continue; for (let k = 0; k < walls.length; k++) { const g = walls[(turn + k) % walls.length]; if (hang(s, g, (hash(s.name, g.i) - 0.5) * g.L * 0.9)) break; } turn++;
    }
    for (const g of walls) for (const s of o.shops) { if ((n.get(g.i) || 0) > g.L * 0.7) break; if (s.lv < 2) hang(s, g, (hash(g.i, s.name) - 0.5) * g.L * 0.9); }
  }
  if (!o.name || "axv".includes(o.k) && o.k !== "x") return;
  const big = { d: ["dept", 4.4], e: ["big", 3.4], t: ["station", 2.8], s: ["school", 2.1] }[o.k] || ["name", 1.15], sides = "det".includes(o.k) ? 4 : 1;
  const all = E.map(e => ({ i: e.i, L: e.L, nx: e.nx, nz: e.nz, dx: e.dx, dz: e.dz, x: (e.a[0] + e.d[0]) / 2 + X, z: (e.a[1] + e.d[1]) / 2 + Z })).sort((p, q) => q.L - p.L), wide = "dets".includes(o.k), skip = o.k === "d" && notch(b, all);
  for (const e of (wide ? all : [d, ...b.front].sort((p, q) => q.L - p.L)).slice(0, wide ? 5 : 1)) { const sh = Math.min(big[1], h * 0.3), w = signW(o.name, sh, e.L * 0.8); if (e === skip || w < 1.6 || (wide && e.L < 9)) continue; board(e, 0, h - sh / 2 - (o.k === "d" ? 2 : 0.3), w, sh, o.name, big[0], 0.9); }
  if (o.k === "d") tower(b, { P, X, Z, h, all });
  if (o.k === "e") for (const e of all) { P.m(-1, 0.6); P.box(e.x - X + e.nx * 0.06, 4.4, e.z - Z + e.nz * 0.06, e.L, 1.1, 0.1, "#d9a514", 0, er(e)); }
}
const notch = (b, all) => all.filter(e => e.nz < -0.8 && e.L > 6).sort((p, q) => Math.abs(p.x - b.cx) - Math.abs(q.x - b.cx))[0];
/** 신세계: 짙은 벽돌 벽에 작은 네모 창이 줄지어 있고, 북쪽 가운데에 둥근 유리 기둥이 있다. */
function tower(b, { P, X, Z, h, all }) {
  for (const e of all) { if (e.L < 12) continue; const r = Math.atan2(-e.dz, e.dx); for (const s of [-1, 1]) for (let y = 7; y < h - 7; y += 3.4) { const t = s * (e.L / 2 - 4.5); P.m(-1, 0.5); P.box(e.x - X + e.dx * t + e.nx * 0.05, y, e.z - Z + e.dz * t + e.nz * 0.05, 1.3, 1.3, 0.14, "#2a1c1b", 0, r); P.m(-1, 0.1); P.box(e.x - X + e.dx * t + e.nx * 0.1, y + 0.2, e.z - Z + e.dz * t + e.nz * 0.1, 0.9, 0.9, 0.12, "#0f1719", 0, r); } P.m(L.concrete, 0.9); for (let y = 6; y < h; y += 6.8) P.box(e.x - X + e.nx * 0.03, y, e.z - Z + e.nz * 0.03, e.L, 0.14, 0.08, [0.5, 0.42, 0.4], 0, r); }
  const n = notch(b, all); if (!n) return; const x = n.x - X + n.nx * 0.8, z = n.z - Z + n.nz * 0.8, R = 5.4, y0 = 11, H = h - y0 - 5;
  P.m(-1, 0.12); P.cyl(x, y0, z, R, R, H, "#3e5a63", 0, 32); P.m(-1, 1.3); for (let y = y0; y <= y0 + H + 0.1; y += 1.6) P.cyl(x, y, z, R + 0.06, R + 0.06, 0.09, "#a9b4b6", 0, 32); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; P.box(x + Math.cos(a) * R, y0, z + Math.sin(a) * R, 0.07, H, 0.07, "#a9b4b6", 0, -a); }
}
