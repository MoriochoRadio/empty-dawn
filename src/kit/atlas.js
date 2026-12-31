import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { getTemplate, fetchTile, lonLatToTile, tileToLonLat, tileMeters } from "../tiles.js";

/* 끌고 확대하는 한국 지도. 시작할 곳 고르기, 게임 속 지도, 버스 노선도가 모두 이것 하나를 쓴다. */
export const LIGHT = { sea: "#a6cde3", land: "#f3f1ea", green: "#cfe2bd", sand: "#efe5c4", urban: "#e9e6de", minor: "#ffffff", mid: "#ffffff", major: "#ffd977", edge: "#d6d1c5", build: "#d9d4c9", rail: "#b3aea3", border: "#a8a297", text: "#2f3336", sub: "#6a6e70", halo: "#ffffff", veil: "rgba(166,205,227,.8)" };
export const DARK = { sea: "#121a1f", land: "#33393d", green: "#34473c", sand: "#4a4536", urban: "#3a4145", minor: "#4a5359", mid: "#5a656c", major: "#76838b", edge: "#23282b", build: "#434a4f", rail: "#585e61", border: "#727a7d", text: "#f0f2f1", sub: "#b4babb", halo: "#1c2124", veil: "rgba(18,24,28,.72)" };
const T = 512, X = lon => (lon + 180) / 360, Y = lat => { const r = (lat * Math.PI) / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2; }, LON = x => x * 360 - 180, LAT = y => (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI;
const MAJOR = { motorway: 1, trunk: 1, primary: 1 }, MID = { secondary: 1, tertiary: 1 }, MIN = { minor: 1, service: 1 };
const PR = { city: 0, town: 1, island: 2, suburb: 3, village: 3, quarter: 4, borough: 1, neighbourhood: 5, hamlet: 6 }, PX = [16, 14, 12, 13, 12, 12, 11];
/** 휴전선보다 남쪽인지 */
const DMZ = [[124.5, 37.7], [126.1, 37.72], [126.6, 37.8], [126.75, 37.96], [127.1, 38.22], [127.8, 38.32], [128.3, 38.45], [128.37, 38.62], [132, 38.7]];
export const inKorea = (lon, lat) => { if (lat < 33 || lon < 124.5 || lon > 131.95) return false; if (lat < 34.75 && lon > 128.95 + (lat - 34) * 0.4) return false; for (let i = 1; i < DMZ.length; i++) if (lon <= DMZ[i][0]) { const [a, b] = [DMZ[i - 1], DMZ[i]]; return lat < a[1] + ((b[1] - a[1]) * (lon - a[0])) / (b[0] - a[0]); } return false; };

export const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const cache = new Map();
async function tile(z, x, y) {
  const k = `${z}/${x}/${y}`; if (cache.has(k)) return cache.get(k); const t = { k, P: null, L: [], R: [] }; cache.set(k, t); if (cache.size > 420) cache.delete(cache.keys().next().value);
  t.wait = (async () => {
    const u = await getTemplate(), r = await fetch(u.replace("{z}", z).replace("{x}", x).replace("{y}", y)); if (r.status === 404 || r.status === 204) { t.P = {}; return; } if (!r.ok) throw new Error("지도를 받지 못했습니다.");
    const l = new VectorTile(new Pbf(await r.arrayBuffer())).layers, P = {}, add = (n, f, close) => { const p = (P[n] ||= new Path2D()); for (const g of f.loadGeometry()) { g.forEach((q, i) => (i ? p.lineTo(q.x, q.y) : p.moveTo(q.x, q.y))); if (close) p.closePath(); } }, each = (n, fn) => { const q = l[n]; if (q) for (let i = 0; i < q.length; i++) { const f = q.feature(i); fn(f, f.properties); } };
    each("landcover", (f, p) => add(p.class === "sand" ? "sand" : ["wood", "grass", "farmland", "wetland"].includes(p.class) && p.class !== "farmland" ? "green" : "land", f, true)); each("park", f => f.type === 3 && add("green", f, true)); each("landuse", (f, p) => ["residential", "commercial", "industrial", "retail", "school", "hospital"].includes(p.class) && add("urban", f, true)); each("water", (f, p) => p.brunnel !== "tunnel" && add("sea", f, true)); each("waterway", f => f.type === 2 && add("river", f)); each("building", f => add("build", f, true));
    each("transportation", (f, p) => { if (f.type !== 2 || p.brunnel === "tunnel") return; const c = p.class; add(MAJOR[c] ? "major" : MID[c] ? "mid" : MIN[c] ? "minor" : c === "rail" ? "rail" : "path", f); }); each("boundary", (f, p) => p.admin_level <= 4 && !p.maritime && add("border", f));
    each("place", (f, p) => { const n = p["name:ko"] || p.name; if (!n || PR[p.class] == null || !/[가-힣]/.test(n)) return; const g = f.loadGeometry()[0][0]; t.L.push({ x: (x + g.x / 4096) / 2 ** z, y: (y + g.y / 4096) / 2 ** z, n, p: PR[p.class] + (p.capital ? -1 : 0), r: p.rank || 20 }); });
    each("transportation_name", (f, p) => { const n = p["name:ko"] || p.name; if (!n || f.type !== 2 || !/[가-힣]/.test(n)) return; for (const g of f.loadGeometry()) { if (g.length < 2) continue; const m = g.length >> 1, a = g[m - 1], b = g[m]; t.R.push({ x: (x + (a.x + b.x) / 8192) / 2 ** z, y: (y + (a.y + b.y) / 8192) / 2 ** z, n, a: Math.atan2(b.y - a.y, b.x - a.x) }); } });
    t.P = P;
  })().catch(e => { cache.delete(k); t.err = e; });
  return t;
}
const got = k => { const t = cache.get(k); return t?.P ? t : null; };

export class Atlas {
  /** el 안을 가득 채운다. o: theme, pins, pick(lon,lat), over(g, at, m), min, max */
  constructor(el, o = {}) {
    this.el = el; this.o = o; this.c = o.theme || LIGHT; this.x = X(127.9); this.y = Y(35.95); this.z = 6; this.min = o.min || 5.6; this.max = o.max || 17.4; this.w = this.h = 0; this.pins = []; el.classList.add("atlas"); el.innerHTML = `<canvas tabindex="0" aria-label="지도. 끌어서 옮기고 휠로 확대합니다"></canvas><div class="pins"></div><div class="zoom"><button type="button" aria-label="확대">＋</button><button type="button" aria-label="축소">－</button></div>`;
    this.cv = el.querySelector("canvas"); this.g = this.cv.getContext("2d"); const [a, b] = el.querySelectorAll(".zoom button"); a.onclick = () => this.fly(this.x, this.y, this.z + 1, 240); b.onclick = () => this.fly(this.x, this.y, this.z - 1, 240);
    let d = null; this.cv.onpointerdown = e => { d = { x: e.clientX, y: e.clientY, cx: this.x, cy: this.y, m: 0 }; this.anim = null; this.cv.setPointerCapture(e.pointerId); };
    this.cv.onpointermove = e => { if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.m = Math.max(d.m, Math.hypot(dx, dy)); const k = T * 2 ** this.z; this.x = d.cx - dx / k; this.y = d.cy - dy / k; this.edge(); this.dirty = true; };
    this.cv.onpointerup = e => { const q = d; d = null; if (q && q.m < 5) { const r = this.cv.getBoundingClientRect(), [lon, lat] = this.un(e.clientX - r.left, e.clientY - r.top); this.o.pick?.(lon, lat); } }; this.cv.onpointercancel = () => (d = null);
    el.addEventListener("wheel", e => { e.preventDefault(); const r = this.cv.getBoundingClientRect(), mx = e.clientX - r.left - this.w / 2, my = e.clientY - r.top - this.h / 2, k0 = T * 2 ** this.z, z = Math.min(this.max, Math.max(this.min, this.z - Math.sign(e.deltaY) * Math.min(0.5, Math.abs(e.deltaY) / 240))), k1 = T * 2 ** z; this.anim = null; this.x += mx / k0 - mx / k1; this.y += my / k0 - my / k1; this.z = z; this.edge(); this.dirty = true; }, { passive: false });
    this.cv.onkeydown = e => { const k = 60 / (T * 2 ** this.z), m = { ArrowLeft: [-k, 0], ArrowRight: [k, 0], ArrowUp: [0, -k], ArrowDown: [0, k] }[e.code]; if (m) { this.x += m[0]; this.y += m[1]; this.edge(); this.dirty = true; e.preventDefault(); } if (e.key === "+" || e.key === "=") a.click(); if (e.key === "-") b.click(); };
    this.setPins(o.pins || []); this.on = true; const f = t => { if (!this.on) return; if (!el.isConnected) { this.on = false; return; } requestAnimationFrame(f); if (el.offsetWidth) this.tick(t); }; requestAnimationFrame(f);
  }
  stop() { this.on = false; }
  setPins(P) { this.pins = P; const el = this.el.querySelector(".pins"); el.innerHTML = P.map((p, i) => `<button type="button" class="pin ${p.kind || ""} ${p.left ? "left" : ""}" data-i="${i}"><i></i><span>${esc(p.name)}</span></button>`).join(""); [...el.children].forEach((b, i) => { P[i].b = b; b.onclick = () => P[i].go?.(P[i]); }); this.dirty = true; }
  edge() { this.x = Math.min(X(132.3), Math.max(X(124), this.x)); this.y = Math.min(Y(32.6), Math.max(Y(39.4), this.y)); }
  un(px, py) { const k = T * 2 ** this.z; return [LON(this.x + (px - this.w / 2) / k), LAT(this.y + (py - this.h / 2) / k)]; }
  at(lon, lat) { const k = T * 2 ** this.z; return [(X(lon) - this.x) * k + this.w / 2, (Y(lat) - this.y) * k + this.h / 2]; }
  view(lon, lat, z) { this.x = X(lon); this.y = Y(lat); this.z = z; this.dirty = true; }
  /** 남한 전체가 보이게 맞춘다. px: 왼쪽에 비워 둘 자리 */
  korea(px = 0) { const w = this.el.offsetWidth - px, h = this.el.offsetHeight; if (!w) return; const sx = X(131) - X(125.7), sy = Y(33.05) - Y(38.65); this.z = Math.max(5.6, Math.log2(Math.min((w * 0.94) / sx, (h * 0.94) / sy) / T)); this.min = Math.min(this.min, this.z); this.x = X(128.05) - px / 2 / (T * 2 ** this.z); this.y = (Y(33.05) + Y(38.65)) / 2; this.dirty = true; }
  fly(x, y, z, ms = 900) { z = Math.min(this.max, Math.max(this.min, z)); this.anim = { a: [this.x, this.y, this.z], b: [x, y, z], t0: performance.now(), ms }; }
  go(lon, lat, z, ms) { this.fly(X(lon), Y(lat), z, ms); }
  tick(t) {
    const w = this.el.offsetWidth, h = this.el.offsetHeight, r = Math.min(2, devicePixelRatio); if (w !== this.w || h !== this.h) { this.w = w; this.h = h; this.cv.width = w * r; this.cv.height = h * r; this.dirty = true; }
    const A = this.anim; if (A) { const q = Math.min(1, (t - A.t0) / A.ms), s = q < 0 ? 0 : q * q * (3 - 2 * q), z = A.a[2] + (A.b[2] - A.a[2]) * s, d = A.b[2] - A.a[2], u = Math.abs(d) < 0.01 ? s : (1 - 2 ** (-d * s)) / (1 - 2 ** -d); this.z = z; this.x = A.a[0] + (A.b[0] - A.a[0]) * u; this.y = A.a[1] + (A.b[1] - A.a[1]) * u; if (q >= 1) this.anim = null; this.dirty = true; }
    if (this.o.live) this.dirty = true; if (!this.dirty) return; this.dirty = false; this.draw(r);
  }
  draw(r) {
    const { g, c, w, h } = this, k = T * 2 ** this.z, tz = Math.min(14, Math.max(5, Math.floor(this.z + 0.25))), n = 2 ** tz, ts = k / n, x0 = this.x - w / 2 / k, y0 = this.y - h / 2 / k, L = [], R = []; g.setTransform(r, 0, 0, r, 0, 0); g.fillStyle = c.land; g.fillRect(0, 0, w, h); g.lineJoin = g.lineCap = "round";
    for (let ty = Math.floor(y0 * n); ty <= Math.floor((y0 + h / k) * n); ty++) for (let tx = Math.floor(x0 * n); tx <= Math.floor((x0 + w / k) * n); tx++) {
      if (!cache.has(`${tz}/${tx}/${ty}`)) tile(tz, tx, ty).then(t => t.wait?.then(() => (this.dirty = true))); let t = null, z = tz, X1 = tx, Y1 = ty; while (z >= 5 && !(t = got(`${z}/${X1}/${Y1}`))) { z--; X1 >>= 1; Y1 >>= 1; } const px = (tx / n - x0) * k, py = (ty / n - y0) * k; if (!t) continue;
      const S = k / 2 ** z / 4096, ox = (X1 / 2 ** z - x0) * k, oy = (Y1 / 2 ** z - y0) * k; g.save(); g.beginPath(); g.rect(px - 0.4, py - 0.4, ts + 0.8, ts + 0.8); g.clip(); g.transform(S, 0, 0, S, ox, oy); const P = t.P, fill = (m, q) => P[m] && ((g.fillStyle = q), g.fill(P[m])), line = (m, q, lw) => P[m] && ((g.strokeStyle = q), (g.lineWidth = lw / S), g.stroke(P[m])), W = 1.35 ** (this.z - 12);
      if (this.z > 10) fill("urban", c.urban); fill("green", c.green); fill("sand", c.sand); fill("sea", c.sea); if (this.z > 9) line("river", c.sea, Math.max(0.6, 1.4 * W)); if (this.z > 14) fill("build", c.build);
      if (this.z > 14.6) line("path", c.edge, 1); if (this.z > 11.5) { if (this.z > 13.5) line("minor", c.edge, 2.6 * W + 1.4); line("minor", c.minor, 2.4 * W); } line("rail", c.rail, Math.max(0.7, 1.1 * W)); if (this.z > 9) { line("mid", c.edge, 4 * W + 1.4); line("mid", c.mid, 4 * W); } if (this.z > 7.6) { if (this.z > 10) line("major", c.edge, 5.6 * W + 1.6); line("major", c.major, Math.max(0.9, 5.4 * W)); } g.setLineDash([5 / S, 4 / S]); line("border", c.border, 0.8); g.setLineDash([]); g.restore();
      for (const l of t.L) L.push(l); if (this.z > 14.8) for (const l of t.R) R.push(l);
    }
    if (this.z < 12) { const E = [...DMZ, [132, 41.5], [124, 41.5]].map(q => this.at(q[0], q[1])); g.fillStyle = this.c.veil; g.beginPath(); E.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill(); const J = [[128.95, 32], [128.95, 34], [129.32, 34.75], [129.7, 35.2], [132.6, 36], [136, 36], [136, 32]].map(q => this.at(q[0], q[1])), C = [[117, 32], [123.9, 32], [123.9, 41.5], [117, 41.5]].map(q => this.at(q[0], q[1])); for (const Q of [J, C]) { g.beginPath(); Q.forEach((q, i) => (i ? g.lineTo(...q) : g.moveTo(...q))); g.fill(); } }
    const at = (lon, lat) => this.at(lon, lat), m = k / (40075016.686 * Math.cos((LAT(this.y) * Math.PI) / 180)); this.o.under?.(g, at, m);
    const box = this.pins.map(p => { const [x, y] = this.at(p.lon, p.lat); const on = x > -40 && y > -20 && x < w + 40 && y < h + 20; p.b.style.display = on ? "" : "none"; p.b.style.transform = `translate(${x}px,${y}px)`; const W = 24 + p.name.length * 13; return on ? [p.left ? x - W : x - 12, y - 14, p.left ? x + 12 : x + W, y + 14] : [0, 0, 0, 0]; }), hit = b => box.some(q => b[0] < q[2] && b[2] > q[0] && b[1] < q[3] && b[3] > q[1]), seen = new Set();
    g.textAlign = "center"; g.textBaseline = "middle"; g.strokeStyle = c.halo; const top = this.z < 7 ? 0 : this.z < 8.5 ? 1 : this.z < 11 ? 2 : this.z < 12.5 ? 3 : this.z < 13.5 ? 5 : 6;
    L.sort((a, b) => a.p - b.p || a.r - b.r); for (const l of L) { if (l.p > top || seen.has(l.n + l.p) || !inKorea(LON(l.x), LAT(l.y))) continue; const x = (l.x - x0) * k, y = (l.y - y0) * k; if (x < -60 || y < -20 || x > w + 60 || y > h + 20) continue; const s = PX[Math.max(0, l.p)] + (this.z > 13 ? 1 : 0), W = (l.n.length * s) / 2 + 5, b = [x - W, y - s, x + W, y + s]; if (hit(b)) continue; box.push(b); seen.add(l.n + l.p); g.font = `${l.p < 3 ? 600 : 500} ${s}px "Gothic A1","Malgun Gothic",sans-serif`; g.lineWidth = 3.4; g.globalAlpha = 0.9; g.strokeText(l.n, x, y); g.globalAlpha = 1; g.fillStyle = l.p < 3 ? c.text : c.sub; g.fillText(l.n, x, y); }
    g.font = `500 11px "Gothic A1","Malgun Gothic",sans-serif`; for (const l of R) { const x = (l.x - x0) * k, y = (l.y - y0) * k, W = l.n.length * 6 + 4; if (x < 0 || y < 0 || x > w || y > h) continue; let a = l.a; if (a > 1.57) a -= Math.PI; if (a < -1.57) a += Math.PI; const bx = Math.abs(Math.cos(a)) * W + 7, by = Math.abs(Math.sin(a)) * W + 7, b = [x - bx, y - by, x + bx, y + by]; if (hit(b)) continue; box.push(b); g.save(); g.translate(x, y); g.rotate(a); g.lineWidth = 3; g.strokeText(l.n, 0, 0); g.fillStyle = c.sub; g.fillText(l.n, 0, 0); g.restore(); }
    this.o.over?.(g, at, m);
  }
}

/** 고른 자리에서 가장 가까운 찻길로 옮긴다. */
export async function snapRoad(lon, lat) {
  const [tx, ty] = lonLatToTile(lon, lat), M = tileMeters(lat); let best = null;
  const at = async (i, j) => { const t = await fetchTile(i, j, M); for (const l of t.lines) if (l.drive) for (const q of l.line) { const d = Math.hypot(q[0] + (i - tx) * M, q[1] + (j - ty) * M); if (!best || d < best.d) best = { d, x: i + q[0] / M, y: j + q[1] / M }; } };
  const i = Math.floor(tx), j = Math.floor(ty); await at(i, j); if (!best || best.d > 700) await Promise.all([[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [-1, 1], [1, -1]].map(([a, b]) => at(i + a, j + b))); if (!best) return null; const [a, b] = tileToLonLat(best.x, best.y); return { lon: a, lat: b, d: best.d };
}
/** 고른 자리의 동네 이름 */
export async function nameOf(lon, lat) {
  const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=16&accept-language=ko&lat=${lat.toFixed(5)}&lon=${lon.toFixed(5)}`).catch(() => null); if (!r?.ok) return null; const a = (await r.json()).address || {}; if (a.country_code && a.country_code !== "kr") return { out: true };
  const list = [a.neighbourhood, a.quarter, a.suburb, a.village, a.town, a.borough, a.city_district, a.county, a.city, a.province || a.state].filter((v, i, q) => v && q.indexOf(v) === i); return list.length ? { name: list[0], line: list.slice(1).reverse().join(" ") } : null;
}
export async function findPlace(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=kr&limit=6&accept-language=ko&q=${encodeURIComponent(q)}`).catch(() => null); if (!r?.ok) throw new Error("검색이 되지 않습니다. 지도에서 직접 눌러 주세요."); return (await r.json()).map(d => ({ id: `s${d.place_id}`, name: d.name || q, lat: +d.lat, lon: +d.lon, line: d.display_name.split(", ").slice(1, 4).reverse().join(" ") }));
}

/** 시작할 곳 고르기 화면. 두 게임이 함께 쓴다. */
export function chooser(el, { theme, places, head, note, button = "여기서 시작하기", pick, back }) {
  el.innerHTML = `<div class="full"></div><div class="find"><h2>${head}</h2>${note ? `<p class="note">${note}</p>` : ""}<form><input name="q" placeholder="동네, 학교, 역 이름" aria-label="시작할 곳 검색" autocomplete="off"><button type="submit">찾기</button></form><div class="hits"></div><p class="msg" aria-live="polite">지도에서 아무 곳이나 눌러도 됩니다.</p></div><div class="spot"></div>${back ? `<button type="button" class="back">뒤로</button>` : ""}`;
  const q = s => el.querySelector(s), msg = t => (q(".msg").textContent = t); let sel = null, seq = 0;
  const spot = p => { sel = p; q(".spot").classList.add("on"); q(".spot").innerHTML = `<div><b>${esc(p.name)}</b><span>${esc(p.line)}</span></div><button type="button" class="main">${button}</button>`; q(".spot button").onclick = () => pick({ id: p.id, name: p.name, lat: p.lat, lon: p.lon, line: p.line }); map.setPins([...pins, ...(p.pin ? [] : [{ ...p, kind: "sel" }])]); for (const x of map.pins) x.b.classList.toggle("sel", x.id === p.id); };
  const pins = places.map(p => ({ ...p, pin: true, go: x => { spot(x); map.go(x.lon, x.lat, Math.max(map.z, 11), 800); } }));
  const map = new Atlas(q(".full"), { theme, pins, pick: async (lon, lat) => {
    const me = ++seq; if (!inKorea(lon, lat)) return msg("그쪽은 갈 수 없습니다. 남한 안에서 골라 주세요."); if (map.z < 10.5) { map.go(lon, lat, Math.min(map.z + 3, 13), 700); return msg("조금 더 가까이 보고 고르세요."); }
    msg("찾는 중입니다."); try { const [r, n] = await Promise.all([snapRoad(lon, lat), nameOf(lon, lat)]); if (me !== seq) return; if (n?.out) return msg("그쪽은 갈 수 없습니다. 남한 안에서 골라 주세요."); if (!r || r.d > 2600) return msg("길이 없는 곳입니다. 다른 곳을 눌러 주세요."); msg(""); spot({ id: `p${r.lat.toFixed(4)},${r.lon.toFixed(4)}`, name: n?.name || "이름 모를 동네", line: n?.line || "", lat: r.lat, lon: r.lon }); } catch (e) { msg(e.message); }
  } });
  q("form").onsubmit = async e => { e.preventDefault(); const v = e.target.q.value.trim(); if (!v) return; msg("찾는 중입니다."); q(".hits").innerHTML = ""; try { const r = await findPlace(v); msg(r.length ? "" : "찾지 못했습니다. 동네나 역 이름으로 다시 적어 주세요."); q(".hits").innerHTML = r.map((p, i) => `<button type="button" data-h="${i}"><b></b><span></span></button>`).join(""); [...q(".hits").children].forEach((b, i) => { b.firstChild.textContent = r[i].name; b.lastChild.textContent = r[i].line; b.onclick = () => { spot(r[i]); map.go(r[i].lon, r[i].lat, 14.5, 1400); }; }); } catch (err) { msg(err.message); } };
  if (back) q(".back").onclick = back; requestAnimationFrame(() => map.korea(innerWidth > 1000 ? 360 : 0)); return { map, msg };
}
