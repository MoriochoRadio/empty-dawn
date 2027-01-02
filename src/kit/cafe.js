import { L } from "./core.js";
import { hash, rgb } from "../util.js";
import { mat, put as plate, F } from "./board.js";

/* 보정동 카페거리: 돌길 위의 종이등, 인조잔디, 토분, 파라솔, 이정표 */
const LAN = [["#fff1d6", 5], ["#ffe9c0", 4], ["#ffc23a", 3], ["#ff4a2c", 1.4], ["#ffffff", 4]];
const lantern = q => LAN[Math.floor(hash(q) * 13) % 13 > 7 ? 2 + (Math.floor(q * 97) % 2) : Math.floor(q * 97) % 2 ? 0 : 4];
/** 종이등. 대나무 살을 따라 가로로 골이 지고 위아래에 검은 테가 있다 */
function paper(D, x, y, z, r, color, emi) {
  const c = rgb(color), N = 16, M = 12, at = (i, j) => { const v = 0.09 + 0.82 * (j / M), a = v * Math.PI, u = (i / N) * 6.2832, k = 1 - (j % 2) * 0.035; return [Math.cos(u) * Math.sin(a) * k, Math.cos(a) * 0.9, Math.sin(u) * Math.sin(a) * k]; };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; for (const k of [0, 1, 2, 0, 2, 3]) { const p = q[k], s = (k > 1 ? j + 1 : j) % 2 ? 0.8 : 1, sh = s * (0.78 + 0.22 * p[1]); D.pos.push(x + p[0] * r, y + p[1] * r, z + p[2] * r); D.nor.push(...p); D.col.push(c[0] * sh, c[1] * sh, c[2] * sh); D.emi.push(emi * s); } }
  for (const s of [0.86, -0.9]) D.cyl(x, y + s * r, z, r * 0.3, r * 0.3, 0.02, "#23211f", 0, 12);
}
export function cafeStreet(cell, { P, D, X, Z, near, lamp, top }) {
  for (const s of cell.cafe) {
    const x = s.x - X, z = s.z - Z, at = (a, b) => [x + s.ux * a - s.uz * b, z + s.uz * a + s.ux * b], rot = Math.atan2(-s.uz, s.ux), q = s.r;
    if (s.kind === "floor") {
      const h = s.len / 2, w = s.w / 2, y = 0.012, up = [0, 1, 0], qd = (a0, b0, a1, b1, yy, c) => { const [p, r, t, u] = [at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)]; D0.quad([p[0], yy, p[1]], [r[0], yy, r[1]], [t[0], yy, t[1]], [u[0], yy, u[1]], up, c); }, D0 = P;
      if (s.main) { P.m(L.paver, 1); qd(-h - 0.3, -w, h + 0.3, w, y, [0.62, 0.62, 0.64]); }
      P.m(L.dirt, 1.25); for (const b of [-1, 1]) if (s.turf[b < 0 ? 0 : 1]) qd(-h, b * w, h, b * (w + s.pad), y + 0.004, hash(q, b) < 0.5 ? [0.17, 0.42, 0.26] : [0.21, 0.47, 0.3]);
      if (!s.main) { P.m(-1, 0.8); for (const b of [-1, 1]) for (let a = -h; a < h - 1; a += 2.4) qd(a, b * (w - 0.35), a + 1.3, b * (w - 0.22), y, rgb("#d99a17")); }
    } else if (s.kind === "string") {
      // 나무에서 나무로 건너지른 줄과 종이등
      const w = s.w / 2 + 1.1, n = 11; let p = null; D.m(-1, 0.6);
      for (let i = 0; i <= n; i++) { const t = i / n, b = (t * 2 - 1) * w, a = Math.sin(t * 5 + q * 9) * 0.5, y = 4.5 - Math.sin(t * Math.PI) * 0.75, [u, v] = at(a, b); if (p) D.tube(p, [u, y, v], 0.012, "#1b1c1b", 0, 4); p = [u, y, v];
        if (i % 2) { const [c, e] = lantern(hash(q, i)), r = 0.17 + hash(q, i, 2) * 0.14; D.m(-1, 0.9); paper(D, u, y - r - 0.06, v, r, c, top ? 0 : e * 0.42); } else if (i && i < n) D.blob(u, y - 0.07, v, 0.045, 0.06, 0.045, "#ffd98f", top ? 0 : 7); }
      if (s.lit) lamp(x, 3.8, z, [1, 0.74, 0.42], 20, 9, 2);
    } else if (s.kind === "pot") {
      P.m(-1, 0.85); P.cyl(x, 0, z, 0.27, 0.46, 0.46, "#86543b", 0, 20); P.cyl(x, 0.46, z, 0.5, 0.5, 0.09, "#936047", 0, 16); P.m(L.dirt, 1); P.cyl(x, 0.52, z, 0.42, 0.42, 0.04, [0.5, 0.42, 0.36], 0, 14);
      P.m(L.dirt, 1.3); const c = q < 0.5 ? [0.13, 0.36, 0.25] : [0.17, 0.41, 0.28]; for (let i = 0; i < 9; i++) { const t = i / 9, r = 0.37 * (1 - t * 0.78); P.blob(x + (hash(q, i) - 0.5) * 0.08, 0.78 + i * 0.18, z + (hash(q, i, 1) - 0.5) * 0.08, r, 0.25, r, c, 0, 0.2, i); }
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
