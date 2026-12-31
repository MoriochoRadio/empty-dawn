import { L } from "./core.js";
import { hash, rgb } from "../util.js";
import { mat, put as plate, F } from "./board.js";

/* 보정동 카페거리: 돌길 위의 종이등, 인조잔디, 토분, 파라솔, 이정표 */
const LAN = [["#fff1d6", 5], ["#ffe9c0", 4], ["#ffc23a", 3], ["#ff4a2c", 1.4], ["#ffffff", 4]];
const lantern = q => LAN[Math.floor(hash(q) * 13) % 13 > 7 ? 2 + (Math.floor(q * 97) % 2) : Math.floor(q * 97) % 2 ? 0 : 4];
export function cafeStreet(cell, { P, D, X, Z, near, lamp, top }) {
  for (const s of cell.cafe) {
    const x = s.x - X, z = s.z - Z, at = (a, b) => [x + s.ux * a - s.uz * b, z + s.uz * a + s.ux * b], rot = Math.atan2(-s.uz, s.ux), q = s.r;
    if (s.kind === "floor") {
      const h = s.len / 2, w = s.w / 2, y = 0.012, up = [0, 1, 0], qd = (a0, b0, a1, b1, yy, c) => { const [p, r, t, u] = [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)]; D0.quad([p[0], yy, p[1]], [r[0], yy, r[1]], [t[0], yy, t[1]], [u[0], yy, u[1]], up, c); }, D0 = P;
      if (s.main) { P.m(L.paver, 1); qd(-h - 0.3, -w, h + 0.3, w, y, [0.62, 0.62, 0.64]); }
      P.m(-1, 0.95); for (const b of [-1, 1]) if (s.turf[b < 0 ? 0 : 1]) qd(-h, b * w, h, b * (w + s.pad), y + 0.004, rgb(hash(q, b) < 0.5 ? "#365f2c" : "#3e6a33"));
      if (!s.main) { P.m(-1, 0.8); for (const b of [-1, 1]) for (let a = -h; a < h - 1; a += 2.4) qd(a, b * (w - 0.35), a + 1.3, b * (w - 0.22), y, rgb("#d99a17")); }
    } else if (s.kind === "string") {
      // 나무에서 나무로 건너지른 줄과 종이등
      const w = s.w / 2 + 1.1, n = 11; let p = null; D.m(-1, 0.6);
      for (let i = 0; i <= n; i++) { const t = i / n, b = (t * 2 - 1) * w, a = Math.sin(t * 5 + q * 9) * 0.5, y = 4.5 - Math.sin(t * Math.PI) * 0.75, [u, v] = at(a, b); if (p) D.tube(p, [u, y, v], 0.012, "#1b1c1b", 0, 4); p = [u, y, v];
        if (i % 2) { const [c, e] = lantern(hash(q, i)), r = 0.17 + hash(q, i, 2) * 0.14; D.m(-1, 0.9); D.blob(u, y - r - 0.08, v, r, r * 0.92, r, c, top ? 0 : e * 0.42); } else if (i && i < n) D.blob(u, y - 0.07, v, 0.045, 0.06, 0.045, "#ffd98f", top ? 0 : 7); }
      if (s.lit) lamp(x, 3.8, z, [1, 0.74, 0.42], 20, 9, 2);
    } else if (s.kind === "pot") {
      P.m(-1, 0.85); P.cyl(x, 0, z, 0.27, 0.46, 0.46, "#a0603d", 0, 16); P.cyl(x, 0.46, z, 0.5, 0.5, 0.09, "#b06f49", 0, 16); P.m(L.dirt, 1); P.cyl(x, 0.52, z, 0.42, 0.42, 0.04, [0.5, 0.42, 0.36], 0, 14);
      P.m(-1, 0.95); const c = q < 0.5 ? "#2c4a32" : "#35523a"; for (let i = 0; i < 6; i++) { const t = i / 6, r = 0.37 * (1 - t * 0.78); P.blob(x + (hash(q, i) - 0.5) * 0.08, 0.78 + i * 0.27, z + (hash(q, i, 1) - 0.5) * 0.08, r, 0.27, r, c, 0, 0.12, i); }
    } else if (s.kind === "table") {
      D.m(-1, 1.4); D.cyl(x, 0, z, 0.28, 0.26, 0.06, "#3b3f40", 0, 14); D.cyl(x, 0.05, z, 0.025, 0.025, 2.45, "#d9dad6", 0, 8, false); D.m(-1, 0.7); D.cyl(x, 0.7, z, 0.42, 0.42, 0.03, "#e9e8e2", 0, 18); D.m(-1, 0.9); D.cyl(x, 2.2, z, 1.32, 0.06, 0.42, q < 0.75 ? "#ece7da" : "#2f3b38", 0, 8);
      for (const k of [-1, 1]) { const [u, v] = at(k * 0.78, 0); D.m(-1, 0.6); D.box(u, 0.43, v, 0.4, 0.03, 0.4, "#eceae4", 0, rot); const [m, o] = at(k * 0.97, 0); D.box(m, 0.45, o, 0.03, 0.42, 0.4, "#eceae4", 0, rot); for (const [g, h] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) { const [e, f] = at(k * 0.78 + g, h); D.box(e, 0, f, 0.025, 0.43, 0.025, "#d8d6cf", 0, rot); } }
    } else if (s.kind === "post") {
      P.m(-1, 0.6); P.box(x, 0, z, 0.3, 3.1, 0.3, "#33403b", 0, rot); if (top) continue; const m = mat("cafe:post", 160, 1500, (g, w, h) => { g.fillStyle = "#f3f0e6"; g.fillRect(0, 0, w, h); g.fillStyle = "#22201d"; g.textAlign = "center"; g.font = F(400, 128, "Song Myung"); [..."보정동카페거리"].forEach((c, i) => g.fillText(c, w / 2, 130 + i * 204)); }, 0.5);
      for (const k of [-1, 1]) for (const [a, b] of [[s.ux * k, s.uz * k], [-s.uz * k, s.ux * k]]) plate(near, m, x + a * 0.156, 1.75, z + b * 0.156, 0.26, 2.44, a, b);
    } else if (s.kind === "finger") {
      P.m(-1, 0.6); P.box(x, 0, z, 0.11, 3, 0.11, "#2f3b36", 0, rot); if (top) continue; const W = [["#4a3524", "#f4e8cf"], ["#7d2a20", "#fff0d8"], ["#23282a", "#f0e9d8"], ["#efe7d3", "#4a3524"]];
      s.names.forEach((t, i) => { const y = 2.75 - i * 0.29, r = rot + (hash(q, i) - 0.5) * 0.5, nx = Math.sin(r), nz = Math.cos(r), m = mat(`cafe:${t}`, 620, 120, (g, w, h) => { const c = W[Math.floor(hash(t) * 4)]; g.fillStyle = c[0]; g.fillRect(0, 0, w, h); g.fillStyle = c[1]; g.textAlign = "center"; let k = 74; do g.font = F(400, k, "Jua"); while (g.measureText(t).width > w - 50 && (k -= 3) > 20); g.fillText(t, w / 2, h / 2 + 4); }, 0.12); for (const k of [-1, 1]) plate(near, m, x + nx * k * 0.075, y, z + nz * k * 0.075, 1.25, 0.24, nx * k, nz * k); });
    }
  }
}
