import { U } from "../materials.js";
import { FONT } from "./room.js";
import { floorBed, cabinet, kitchen, fridgeHome, monitor, shoes, loc } from "./furnish.js";

/* 한옥 안: 서까래가 드러난 천장, 창호지 문, 온돌방. 살림집과 찻집 두 가지 */
const wd = k => [0.56 * k, 0.35 * k, 0.21 * k], WOOD = wd(1), BEAM = wd(0.86), DARK = wd(0.42);

/** 띠살 창호지 문 한 짝. low 가 있으면 아래에 나무판을 댄다. */
const lattice = low => (g, w, h) => {
  g.fillStyle = "#efe4c8"; g.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${i % 2 ? "255,252,240" : "168,146,108"},.13)`; g.lineWidth = 1; const x = (i * 97) % w, y = (i * 211) % h, a = i * 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * 26); g.stroke(); }
  const f = w * 0.085, y1 = low ? h * 0.76 : h - f, bar = (x, y, a, b, c = "#6b452c") => { g.fillStyle = c; g.fillRect(x, y, a, b); g.fillStyle = "rgba(255,226,190,.16)"; g.fillRect(x, y, a, Math.min(2, b)); };
  const n = Math.max(5, Math.round((w - 2 * f) / (w * 0.105))); for (let i = 1; i < n; i++) bar(f + ((w - 2 * f) * i) / n - w * 0.009, f, w * 0.018, y1 - f);
  for (const c of low ? [0.13, 0.5, 0.87] : [0.18, 0.5, 0.82]) for (let k = -2; k <= 2; k++) bar(f, f + (y1 - f) * c + k * w * 0.07 - w * 0.009, w - 2 * f, w * 0.018);
  if (low) { bar(f, y1, w - 2 * f, h - y1 - f, "#7a5033"); g.strokeStyle = "rgba(40,22,12,.5)"; g.lineWidth = 3; g.strokeRect(f + 6, y1 + f * 0.7, w - 2 * f - 12, h - y1 - f * 1.7); bar(f, y1, w - 2 * f, f * 0.7, "#5b3a25"); }
  for (const r of [[0, 0, f, h], [w - f, 0, f, h], [0, 0, w, f], [0, h - f, w, f]]) bar(...r, "#5f3c26");
};
/** 병풍 한 폭. 여섯 폭이 이어진 산수이고, 능선 위로 고래가 한 마리 지나간다. */
const W6 = 6, ridge = (x, k) => Math.sin(x * 1.7 + k * 2.1) * 0.5 + Math.sin(x * 3.9 + k * 5.3) * 0.26 + Math.sin(x * 9.1 + k * 1.7) * 0.1 + Math.sin(x * 23 + k) * 0.035;
const scape = i => (g, w, h) => {
  g.fillStyle = "#e6dcc4"; g.fillRect(0, 0, w, h); g.save(); g.translate(-i * w, 0); const T = w * W6;
  g.fillStyle = "#f6efdc"; g.beginPath(); g.arc(T * 0.71, h * 0.2, w * 0.24, 0, 7); g.fill(); g.strokeStyle = "rgba(70,62,50,.22)"; g.lineWidth = 2; g.stroke();
  for (let k = 0; k < 5; k++) { const y0 = h * (0.34 + k * 0.115), A = h * (0.13 - k * 0.012), q = g.createLinearGradient(0, y0 - A, 0, y0 + h * 0.2), a = 0.16 + k * 0.13; q.addColorStop(0, `rgba(38,42,44,${a})`); q.addColorStop(0.45, `rgba(48,54,54,${a * 0.5})`); q.addColorStop(1, "rgba(60,64,60,0)"); g.fillStyle = q; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= T; x += 6) g.lineTo(x, y0 - ridge((x / T) * 6, k) * A); g.lineTo(T, h); g.fill(); }
  g.fillStyle = "rgba(34,36,36,.72)"; const bx = T * 0.36, by = h * 0.2, s = w * 0.3; g.beginPath(); g.moveTo(bx - s, by + s * 0.05); g.bezierCurveTo(bx - s * 0.7, by - s * 0.34, bx + s * 0.2, by - s * 0.3, bx + s * 0.92, by - s * 0.02); g.lineTo(bx + s * 1.2, by - s * 0.2); g.lineTo(bx + s * 1.1, by + s * 0.02); g.lineTo(bx + s * 1.24, by + s * 0.16); g.lineTo(bx + s * 0.9, by + s * 0.06); g.bezierCurveTo(bx + s * 0.3, by + s * 0.2, bx - s * 0.6, by + s * 0.3, bx - s, by + s * 0.05); g.fill(); g.beginPath(); g.moveTo(bx - s * 0.3, by + s * 0.16); g.lineTo(bx - s * 0.08, by + s * 0.46); g.lineTo(bx - s * 0.02, by + s * 0.16); g.fill();
  for (let t = 0; t < 26; t++) { const x = T * ((t * 0.381966) % 1), y = h * (0.9 + 0.05 * Math.sin(t * 7)), H = h * (0.06 + 0.05 * ((t * 0.7) % 1)); g.strokeStyle = "rgba(26,28,26,.75)"; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(t) * 5, y - H); g.stroke(); for (let k = 0; k < 5; k++) { g.fillStyle = "rgba(30,36,32,.42)"; g.beginPath(); g.ellipse(x + Math.sin(t + k) * 7, y - H * (0.45 + k * 0.15), H * (0.34 - k * 0.045), H * 0.075, 0, 0, 7); g.fill(); } }
  g.restore(); const b = w * 0.055; g.fillStyle = "#3b4c50"; g.fillRect(0, 0, w, b * 1.6); g.fillRect(0, h - b * 1.6, w, b * 1.6); g.fillRect(0, 0, b, h); g.fillRect(w - b, 0, b, h); g.strokeStyle = "#c9b27a"; g.lineWidth = 2; g.strokeRect(b, b * 1.6, w - 2 * b, h - b * 3.2);
};
const scroll = (a, b) => (g, w, h) => { g.fillStyle = "#54606a"; g.fillRect(0, 0, w, h); g.fillStyle = "#efe8d6"; g.fillRect(w * 0.1, h * 0.12, w * 0.8, h * 0.76); g.fillStyle = "#1d1b18"; g.font = `${w * 0.3}px ${FONT.pen}`; [[a, 0.66], [b, 0.34]].forEach(([t, x], k) => [...t].forEach((c, i) => g.fillText(c, w * x, h * (0.2 + k * 0.06 + i * 0.1)))); g.fillStyle = "#b3362a"; g.fillRect(w * 0.25, h * 0.79, w * 0.13, w * 0.13); };

const soban = (R, x, z) => { R.m(-1, 0.32).cyl(x, 0.29, z, 0.31, 0.31, 0.022, "#4a2417", 12); R.cyl(x, 0.31, z, 0.325, 0.325, 0.02, "#54291a", 12); for (let i = 0; i < 4; i++) { const a = i * 1.5708 + 0.785, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 14; k++) { const t = k / 13, o = 0.225 + 0.028 * Math.sin(t * 4.9 - 0.3); R.P.box(x + c * o, t * 0.268, z + s * o, 0.03, 0.023, 0.026, "#43200f", 0, -a); } } R.solid(x, z, 0.5, 0.5); };
const mat = (R, x, z, c, rot = 0) => { R.m(-1, 0.96); R.P.soft(x, 0.0, z, 0.56, 0.075, 0.56, 0.034, c, rot, 0.01); };
const cup = (R, x, y, z, c = "#d9dcd0") => R.m(-1, 0.26).cyl(x, y, z, 0.024, 0.036, 0.05, c, 22);
const jar = (R, x, y, z, s = 1) => { R.m(-1, 0.24); const n = 12, r = t => (0.092 + 0.092 * Math.max(0, Math.sin(t * Math.PI)) ** 0.8) * s; R.cyl(x, y, z, 0.082 * s, 0.088 * s, 0.018 * s, "#e6e1d4", 36); for (let i = 0; i < n; i++) R.cyl(x, y + (0.018 + (0.3 * i) / n) * s, z, r(i / n), r((i + 1) / n), (0.3 / n) * s + 0.0004, "#f1eee4", 36); R.cyl(x, y + 0.318 * s, z, 0.09 * s, 0.084 * s, 0.026 * s, "#f1eee4", 36); };
/** 놋쇠 장식을 박은 반닫이 */
const chest = (R, x, z, rot, w = 1.15, h = 0.82) => { const at = loc(x, z, rot), b = (u, y, v, a, c, d, col) => { const [p, q] = at(u, v); R.P.box(p, y, q, a, c, d, col, 0, rot); }; R.m("laminate", 0.55); b(0, 0.07, 0, w, h - 0.07, 0.46, wd(0.8)); b(0, h, 0, w + 0.06, 0.03, 0.5, wd(0.95)); for (const s of [-1, 1]) b(s * (w / 2 - 0.06), 0, 0, 0.1, 0.08, 0.44, wd(0.5)); b(0, h * 0.55, 0.231, w, 0.008, 0.004, wd(0.12)); R.m(-1, 1.15); const G = "#b08d4c"; b(0, h * 0.42, 0.236, 0.17, 0.24, 0.006, G); b(0, h * 0.5, 0.245, 0.05, 0.1, 0.02, "#8f6f38"); for (const s of [-1, 1]) { b(s * w * 0.36, h * 0.52, 0.236, 0.09, 0.12, 0.006, G); b(s * w * 0.36, h * 0.24, 0.242, 0.13, 0.018, 0.016, "#8f6f38"); for (const y of [0.09, h - 0.12]) b(s * (w / 2 - 0.045), y, 0.235, 0.085, 0.1, 0.005, G); } const [p, q] = at(0, 0.05), k = Math.abs(Math.sin(rot)) > 0.5; R.solid(p, q, k ? 0.55 : w, k ? w : 0.55); };
const lantern = (R, x, z, h = 0.52, y = 0) => { R.m("laminate", 0.7); for (const a of [-1, 1]) for (const b of [-1, 1]) R.P.box(x + a * 0.12, y, z + b * 0.12, 0.022, h, 0.022, wd(0.45)); for (const v of [0.05, h - 0.03]) for (const s of [-1, 1]) { R.P.box(x, y + v, z + s * 0.12, 0.24, 0.018, 0.018, wd(0.45)); R.P.box(x + s * 0.12, y + v, z, 0.018, 0.018, 0.24, wd(0.45)); } R.glow(x, y + 0.07, z, 0.215, h - 0.11, 0.215, "#ffdca6", 1.9); R.light(x, y + h + 0.12, z, "#ffc27c", 3.4, 5.5, true); R.solid(x, z, 0.3, 0.3); };

function frame(R, w, d) {
  const H = 3.45, eave = 2.5; R.shell(w, H, d, ["#ecd2a0", "laminate", 0.42], ["#eee4cd", -1, 0.96], ["#ebe0c6", -1, 0.96], null); const a = w / 2, b = d / 2; R.sunSide = "n"; R.warm = true; R.low = 1.15;
  // 앙토와 서까래
  R.m(-1, 0.96); for (const s of [-1, 1]) R.slab(0, eave + 0.13, s * b, H - 0.12, 0, w, 0.03, "#ebe0c6"); R.m("laminate", 0.85); for (let x = -a + 0.16; x < a; x += 0.36) for (const s of [-1, 1]) R.slab(x, eave + 0.02, s * b, H - 0.24, 0, 0.115, 0.115, WOOD);
  // 기둥과 도리, 인방
  const xs = [-a, -a / 3, a / 3, a]; for (const s of [-1, 1]) { for (const x of xs) R.box(x, 0, s * (b - 0.03), 0.19, eave, 0.16, WOOD); R.box(0, eave - 0.18, s * (b - 0.04), w, 0.22, 0.2, WOOD); R.box(0, 2.08, s * (b - 0.025), w, 0.09, 0.1, WOOD); R.box(-a / 2 - 0.3, 0.32, s * (b - 0.025), a - 0.6, 0.09, 0.1, WOOD); }
  for (const s of [-1, 1]) { R.box(s * (a - 0.03), 0, 0, 0.16, H - 0.2, 0.19, WOOD); R.box(s * (a - 0.025), 2.08, 0, 0.1, 0.09, d, WOOD); R.box(s * (a - 0.04), eave - 0.1, 0, 0.17, 0.2, d, WOOD); }
  for (const x of [xs[1], xs[2]]) { R.box(x, eave - 0.14, 0, 0.23, 0.28, d, BEAM); R.box(x, eave + 0.14, 0, 0.19, H - eave - 0.4, 0.22, WOOD); } R.box(0, H - 0.38, 0, w, 0.2, 0.2, BEAM);
  // 낮에는 창호지가 환하고 밤에는 어둡다.
  R.paper = { value: 0.5 }; const lit = () => { R.paper.value = 0.035 + 0.62 * Math.max(0, 1 - U.uNight.value * 1.15); }; lit(); R.anim.push(lit);

}
/** 벽에 붙은 창호지 문. out 은 벽에서 떨어진 거리 */
const door = (R, side, u, y, w, h, low, out = 0.05) => { const [x, , z] = R.pos(side, u, 0, -out), ns = side === "n" || side === "s"; R.m("laminate", 0.7).box(...(ns ? [x, y, z + (side === "n" ? -0.02 : 0.02), w, h, 0.026] : [x + (side === "w" ? -0.02 : 0.02), y, z, 0.026, h, w]), DARK); R.card(x, y + h / 2, z, w - 0.004, h - 0.004, side, `=ch${w}${h}${low}`, lattice(low), R.paper); };

/** 살림집 */
export function ondol(R) {
  frame(R, 8.4, 6.2); R.exp = 1.1; R.amb = 0.19; const wool = R.r.pick([["#8f4a3c", "#e9dcc0", "#33506a"], ["#4d6a5b", "#eae0c8", "#8f4a3c"], ["#40566e", "#eee3cb", "#b5793a"]]);
  // 열린 창과 양옆으로 밀어 둔 문짝
  R.window("n", 0, 0.42, 1.7, 1.62, { n: 1, frame: DARK, sill: true }); for (const s of [-1, 1]) door(R, "n", s * 1.27, 0.42, 0.86, 1.62, 0, 0.12);
  door(R, "n", -2.95, 0.72, 1.0, 1.2, 0); door(R, "w", 1.55, 0.72, 1.05, 1.2, 0); for (const u of [-1.05, -0.18]) door(R, "s", u, 0.06, 0.86, 2.0, 1);
  // 병풍을 두른 잠자리
  for (let i = 0; i < W6; i++) { const t = i % 2 ? 1 : -1, x = 1.62 + i * 0.43, z = -2.72, r = t * 0.3; R.card(x, 0.76, z, 0.45, 1.46, r, `scr${i}`, scape(i), 0, 0, 340); R.m(-1, 0.6).box(x - Math.sin(r) * 0.012, 0.03, z - Math.cos(r) * 0.012, 0.45, 1.46, 0.014, "#2f3c40", false, r); } R.solid(2.7, -2.76, 2.7, 0.24);
  floorBed(R, 2.75, -1.4, 0.06, wool[0], wool[1], R.r() < 0.5 ? wool[2] : null); R.bed(1.8, -1.2, "이부자리에 눕기"); lantern(R, 1.72, -2.2);
  // 차 마시던 자리
  R.m(-1, 0.98).box(-1.35, 0.002, 0.15, 2.5, 0.012, 2.1, "#b9a77f"); for (let i = 0; i < 24; i++) R.box(-2.55 + i * 0.104, 0.0145, 0.15, 0.006, 0.001, 2.06, "#9c8a64"); soban(R, -1.35, 0.15); mat(R, -1.35, -0.62, wool[2], 0.05); mat(R, -1.3, 0.94, wool[0], -0.07); for (const [u, v] of [[-0.13, -0.12], [0.12, 0.14]]) cup(R, -1.35 + u, 0.33, 0.15 + v); R.m(-1, 0.3); R.P.blob(-1.28, 0.385, 0.02, 0.075, 0.058, 0.075, "#5e6f62"); R.cyl(-1.28, 0.435, 0.02, 0.02, 0.014, 0.02, "#5e6f62", 16); R.P.box(-1.2, 0.385, 0.02, 0.06, 0.018, 0.018, "#5e6f62"); R.row("banana", -1.52, 0.33, 0.24, 1, 1, 0.1, 0.1, 0.5, 0);
  // 반닫이, 달항아리, 족자
  chest(R, -3.86, -1.35, Math.PI / 2); jar(R, -3.86, 0.85, -1.55); R.row("radio", -3.84, 0.85, -1.0, 1, 1, 0.1, 0.1, Math.PI / 2 - 0.2, 0); R.loot(-3.1, -1.35, "반닫이 열어 보기"); R.card(4.09, 1.35, -1.45, 0.46, 1.28, "e", "say", scroll(...R.r.pick([["늦잠도", "괜찮다"], ["천천히", "오세요"], ["밥은", "먹었니"]])));
  // 사방탁자
  { const x = -3.86, z = 2.45; R.m("laminate", 0.6); for (const a of [-0.17, 0.17]) for (const c of [-0.32, 0.32]) R.box(x + a, 0, z + c, 0.028, 1.5, 0.028, wd(0.7)); for (const y of [0.1, 0.55, 1.0, 1.46]) R.box(x, y, z, 0.39, 0.022, 0.7, wd(0.85)); R.solid(x, z, 0.4, 0.72); R.m(-1, 0.8); ["#6b2f2a", "#2f4a5a", "#c2b48c", "#4a5a44", "#8a6a3c", "#33302c"].forEach((c, i) => R.box(x + 0.02, 0.572 + (i % 2 ? 0 : 0), z - 0.24 + i * 0.045, 0.2, 0.24 - (i % 3) * 0.02, 0.038, c)); jar(R, x, 1.022, z + 0.05, 0.62); R.row("globe", x, 1.482, z, 1, 1, 0.1, 0.1, 0, 0.3); R.m(-1, 0.9); for (let i = 0; i < 3; i++) R.box(x, 0.122 + i * 0.05, z, 0.26, 0.046, 0.34, ["#d8ccb0", "#cbbd9c", "#ddd2b8"][i]); R.loot(-3.1, 2.3, "사방탁자 살펴보기", [x, 0.572, z + 0.2, 1.57]); }
  // 부엌
  kitchen(R, 3.88, 0.95, 1.75, -Math.PI / 2, "#d8c6a4", "#77716a", "#ece6d6"); fridgeHome(R, 3.8, 2.35, -Math.PI / 2); R.loot(2.9, 2.3, "냉장고 열어 보기"); R.loot(2.9, 0.8, "부엌 살펴보기", [3.72, 0.9, 0.95, -1.2]);
  R.exit("s", 1.55, "wood"); R.m("granite", 0.8).box(1.55, 0.001, 2.72, 1.2, 0.006, 0.75, "#c9c3b6"); shoes(R, 1.2, 2.72, 3.05, "#e6e2d8"); shoes(R, 1.5, 2.66, 3.4, "#3b4247");
  bulb(R, 0, 0.1); R.slots = [[-3.86, -0.82, 0.85], [-1.6, 0.3, 0.33], [-2.6, 2.5], [0.4, -2.3], [0.9, 1.0], [-2.5, -2.4]];
}
/** 한지로 감싼 천장 등 */
const bulb = (R, x, z, y = 2.02) => { R.m(-1, 0.6).cyl(x, y + 0.3, z, 0.004, 0.004, R.h - y - 0.62, "#1b1714", 6); R.m("laminate", 0.7).cyl(x, y + 0.27, z, 0.2, 0.2, 0.022, wd(0.45), 32).cyl(x, y, z, 0.2, 0.2, 0.022, wd(0.45), 32); R.P.m(-1, 0.9); R.P.cyl(x, y + 0.02, z, 0.18, 0.18, 0.25, "#ffe2b4", 2.1, 32); for (let i = 0; i < 12; i++) R.m("laminate", 0.7).box(x + Math.cos(i * 0.5236) * 0.19, y, z + Math.sin(i * 0.5236) * 0.19, 0.01, 0.28, 0.01, wd(0.45)); R.light(x, y - 0.1, z, "#ffdcae", 6.5, 9, false); R.light(x, y + 0.5, z, "#ffd9a6", 1.6, 5); };

/** 찻집 */
export function teahouse(R) {
  frame(R, 10.2, 7); R.exp = 1.1; R.amb = 0.19; const cs = ["#8f4a3c", "#40566e", "#b5893f", "#4d6a5b"];
  R.window("n", 0, 0.42, 2.4, 1.62, { n: 2, frame: DARK, sill: true }); for (const s of [-1, 1]) door(R, "n", s * 1.68, 0.42, 0.92, 1.62, 0, 0.12); for (const u of [-3.6, 3.4]) door(R, "n", u, 0.72, 1.05, 1.2, 0); for (const u of [-1.6, 1.4]) door(R, "w", u, 0.72, 1.15, 1.2, 0); for (const u of [-2.9, -2.02]) door(R, "s", u, 0.06, 0.86, 2.0, 1);
  [[-3.4, -1.7], [-1.1, -1.7], [1.2, -1.7], [-3.4, 1.2], [-1.0, 1.2]].forEach(([x, z], i) => { soban(R, x, z); mat(R, x, z - 0.76, cs[i % 4], 0.05 - i * 0.03); mat(R, x + 0.03, z + 0.76, cs[(i + 1) % 4], i * 0.04 - 0.06); if (R.r() < 0.7) cup(R, x - 0.1, 0.33, z - 0.1, "#cfd6c6"); if (R.r() < 0.6) { cup(R, x + 0.12, 0.33, z + 0.1, "#e8e2d2"); R.m(-1, 0.3); R.P.blob(x + 0.05, 0.385, z - 0.08, 0.07, 0.055, 0.07, "#4b3a30"); } });
  // 찻장과 계산대
  cabinet(R, 3.25, 0, 0.75, 2.7, 0.96, 0.6, -Math.PI / 2, { n: 4, lay: "laminate", col: wd(0.85), rough: 0.7, handle: "", solid: true }); R.m("laminate", 0.5).box(3.25, 0.96, 0.75, 0.68, 0.04, 2.8, wd(1.1)); monitor(R, 3.3, 1.0, 1.65, Math.PI / 2 + 0.2, null); R.row("sikhye", 3.2, 1.0, 0.0, 4, 1, 0.09, 0.1, -Math.PI / 2, 0.1); R.loot(2.5, 0.4, "계산대 살펴보기", [3.12, 1.0, 0.55, -1.3]);
  R.m("laminate", 0.6); for (let j = 0; j < 4; j++) R.box(4.87, 0.9 + j * 0.42, 0.9, 0.34, 0.03, 3.3, wd(0.9)); R.box(4.87, 0, 0.9, 0.4, 0.88, 3.3, wd(0.9)); R.solid(4.85, 0.9, 0.44, 3.4); for (let j = 0; j < 3; j++) for (let i = 0; i < 13; i++) { const z = -0.6 + i * 0.25, q = R.r(); if (q < 0.12) continue; if (q < 0.55) { R.m(-1, 0.35).cyl(4.84, 0.93 + j * 0.42, z, 0.07, 0.075, 0.17 + q * 0.12, R.r.pick(["#5b3b2a", "#d8d2c0", "#5f7264", "#2f3a40"]), 22); R.cyl(4.84, 1.1 + j * 0.42 + q * 0.12, z, 0.076, 0.076, 0.022, "#b9935e", 22); } else jar(R, 4.84, 0.93 + j * 0.42, z, 0.45 + q * 0.1); } R.loot(4.1, 1.0, "찻장 살펴보기", [4.8, 0.88, 2.3, -1.5]);
  R.card(5.0, 1.45, -1.9, 1.05, 1.35, "e", "menu", (g, w, h) => { g.fillStyle = "#efe7d3"; g.fillRect(0, 0, w, h); g.strokeStyle = "#5d3a24"; g.lineWidth = w * 0.05; g.strokeRect(0, 0, w, h); g.fillStyle = "#241c15"; g.font = `${w * 0.12}px ${FONT.pen}`; g.fillText("차림표", w / 2, h * 0.13); [["쌍화차", "8,000"], ["대추차", "7,000"], ["식혜", "5,000"], ["달빛 한 잔", "시가"]].forEach(([a, b], i) => { g.font = `${w * 0.088}px ${FONT.pen}`; g.textAlign = "left"; g.fillText(a, w * 0.14, h * (0.29 + i * 0.12)); g.textAlign = "right"; g.fillText(b, w * 0.86, h * (0.29 + i * 0.12)); }); g.textAlign = "center"; g.fillStyle = "#8f3326"; g.font = `${w * 0.066}px ${FONT.pen}`; g.fillText("물은 끓여 두었습니다.", w / 2, h * 0.83); g.fillText("나머지는 직접 하세요.", w / 2, h * 0.9); });
  for (let i = 0; i < W6; i++) { const t = i % 2 ? 1 : -1, z = -0.95 + i * 0.44, x = -4.86, r = Math.PI / 2 + t * 0.28; R.card(x, 0.76, z - 0.3, 0.46, 1.46, r, `scr${W6 - 1 - i}`, scape(W6 - 1 - i), 0, 0, 340); } R.solid(-4.9, 0, 0.26, 2.8);
  R.bed(-1.0, 2.35, "방석을 이어 붙이고 눕기"); lantern(R, -4.7, -3.0); lantern(R, 2.2, 3.05); bulb(R, -2.2, -0.2); bulb(R, 1.4, -0.2); R.put("potted_plant_01", 4.6, 0, 3.0, 0.8, 1, 0.5);
  R.exit("s", 0.9, "wood"); R.m("granite", 0.8).box(0.9, 0.001, 3.1, 1.3, 0.006, 0.8, "#c9c3b6"); shoes(R, 0.55, 3.1, 3.05, "#e6e2d8"); shoes(R, 0.85, 3.04, 3.4, "#3b4247"); shoes(R, 1.3, 3.12, 2.9, "#7c5b45");
  R.slots = [[3.2, 1.2, 1.0], [-3.4, 1.2, 0.33], [1.4, 1.6], [2.4, -2.6], [-2.3, 2.7], [4.2, -2.6]];
}
