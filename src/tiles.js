import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { hash, pointInPoly, segPoint } from "./util.js";
import { hanokAt, hanokNear } from "./hanokzones.js";
import { localAt, KINDS } from "./local.js";

export const Z = 14;
const N = 2 ** Z;
const EXT = 4096;
export const GRID = 8;
const CU = EXT / GRID;

export const lonLatToTile = (lon, lat) => {
  const r = (lat * Math.PI) / 180;
  return [((lon + 180) / 360) * N, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N];
};
export const tileToLonLat = (x, y) => [
  (x / N) * 360 - 180,
  (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / N))) * 180) / Math.PI,
];
export const tileMeters = lat => (40075016.686 * Math.cos((lat * Math.PI) / 180)) / N;

let template = null;
export async function getTemplate() {
  if (!template) {
    const r = await fetch("https://tiles.openfreemap.org/planet");
    if (!r.ok) throw new Error("지도 서버가 응답하지 않습니다.");
    template = (await r.json()).tiles[0];
  }
  return template;
}

export async function fetchTile(x, y, meters) {
  const [w, n] = tileToLonLat(x, y), [e, s] = tileToLonLat(x + 1, y + 1), [t, loc] = await Promise.all([getTemplate(), localAt(w, s, e, n)]);
  const url = t.replace("{z}", Z).replace("{x}", x).replace("{y}", y);
  // 잠깐 끊긴 것이면 두 번까지 다시 청한다.
  let r; for (let k = 0; ; k++) { try { r = await fetch(url); if (r.status < 500 || k > 1) break; } catch (e) { if (k > 1) throw e; } await new Promise(ok => setTimeout(ok, 500 + k * 900)); }
  if (r.status === 404 || r.status === 204) return parseTile(null, x, y, meters, loc);
  if (!r.ok) throw new Error("지도를 받지 못했습니다.");
  return parseTile(await r.arrayBuffer(), x, y, meters, loc);
}

/** 도로 종류 → [너비 m, 바닥 종류(0 흙 1 아스팔트 2 중앙선), 높이 순서] */
const ROADS = {
  motorway: [15, 1, 7], trunk: [15, 1, 7], primary: [17, 2, 6], secondary: [13, 2, 5], tertiary: [10, 2, 4],
  minor: [6.2, 1, 3], service: [4.2, 1, 2], track: [3, 0, 1], path: [2.2, 0, 1], rail: [4, 0, 1],
};
const POI = {
  convenience: "store", supermarket: "mart", greengrocer: "store", department_store: "dept", mall: "dept",
  pharmacy: "pharm", hospital: "pharm", clinic: "pharm", school: "school", sauna: "sauna", public_bath: "sauna", spa: "sauna",
  restaurant: "eat", cafe: "eat", fast_food: "eat", bar: "eat", hotel: "home", motel: "home",
};

/** 건물이 드문 게 당연한 땅 */
const KEEP = new Set(["cemetery", "school", "university", "college", "kindergarten", "hospital", "stadium", "pitch", "playground", "track", "theme_park", "zoo", "railway", "quarry", "military", "bus_station", "dam"]);

function area(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
  return a / 2;
}

/** 다각형을 감싸는 가장 작은 네모를 원래 넓이만큼 줄인 것. 한옥은 네모난 채로 짓는다. */
function boxOf(p, ar) {
  let best = null;
  for (let i = 0; i < p.length; i++) {
    const a = p[i], b = p[(i + 1) % p.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9;
    for (const q of p) { const u = q[0] * ux + q[1] * uz, v = -q[0] * uz + q[1] * ux; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const A = (u1 - u0) * (v1 - v0); if (!best || A < best.A) best = { A, ux, uz, u: (u0 + u1) / 2, v: (v0 + v1) / 2, w: u1 - u0, d: v1 - v0 };
  }
  if (!best) return null; const k = Math.sqrt(Math.min(1, ar / best.A)), { ux, uz } = best, cx = best.u * ux - best.v * uz, cz = best.u * uz + best.v * ux; let w = best.w * k, d = best.d * k; if (w > d) { w = Math.min(w, 20); d = Math.min(d, 8.4); } else { d = Math.min(d, 20); w = Math.min(w, 8.4); }
  if (Math.min(w, d) < 3.6) return null; const o = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [cx + (ux * a * w - uz * b * d) / 2, cz + (uz * a * w + ux * b * d) / 2]); if (area(o) < 0) o.reverse(); return o;
}

function clipRect(poly, x0, z0, x1, z1) {
  const side = (pts, inside, cut) => {
    const out = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i], b = pts[(i + 1) % pts.length];
      const ia = inside(a), ib = inside(b);
      if (ia) out.push(a);
      if (ia !== ib) out.push(cut(a, b));
    }
    return out;
  };
  const cx = v => (a, b) => [v, a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0])];
  const cz = v => (a, b) => [a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]), v];
  let p = side(poly, q => q[0] >= x0, cx(x0));
  if (p.length) p = side(p, q => q[0] <= x1, cx(x1));
  if (p.length) p = side(p, q => q[1] >= z0, cz(z0));
  if (p.length) p = side(p, q => q[1] <= z1, cz(z1));
  return p;
}

/**
 * 지도 조각 하나를 8×8칸으로 나눈다. 좌표는 조각 왼쪽 위를 0으로 둔 미터 값이다.
 * 칸마다 건물, 길, 물, 숲, 전봇대·가로등 자리를 담는다.
 */
export function parseTile(buf, tx, ty, meters, loc = null) {
  const mpu = meters / EXT;
  const cs = CU * mpu;
  const cells = Array.from({ length: GRID * GRID }, (_, i) => ({
    key: `${tx}/${ty}/${i}`, ix: i % GRID, iy: Math.floor(i / GRID), size: cs,
    buildings: [], quads: [], segs: [], water: [], land: [], lamps: [], poles: [], wires: [], trees: [], subways: [], fuels: [], crossings: [], stops: [], props: [], cafe: [],
  }));
  const cellAt = (x, z) => {
    const i = Math.floor(x / cs), j = Math.floor(z / cs);
    return i < 0 || j < 0 || i >= GRID || j >= GRID ? null : cells[j * GRID + i];
  };
  const south = tileToLonLat(tx, ty)[1] < 33.8; // 제주의 가로수는 야자수
  const tile = { tx, ty, meters, cells, south, places: [], streets: [], lines: [], shore: { water: [], sand: [] } };
  const layers = buf ? new VectorTile(new Pbf(buf)).layers : {};
  // 진짜 이름과 층수를 아는 동네
  const at0 = (lat, lon) => { const [a, b] = lonLatToTile(lon, lat); return [(a - tx) * meters, (b - ty) * meters]; };
  const lbox = loc && [...at0(loc.box[2], loc.box[1]), ...at0(loc.box[0], loc.box[3])], known = (x, z) => !!loc && x > lbox[0] && z > lbox[1] && x < lbox[2] && z < lbox[3];
  const cafes = loc ? loc.cafe.map(g => g.map(p => at0(...p))) : [], inCafe = (x, z) => cafes.some(g => pointInPoly(x, z, g));
  const recs = loc ? loc.buildings.map(([lat, lon, k, lv, name, dong, g]) => { const p = [at0(lat, lon)]; for (let i = 0; i < g.length; i += 2) p.push(at0(lat + g[i] / 1e6, lon + g[i + 1] / 1e6)); return { p, k, lv, name, dong }; }).filter(q => q.p.some(([x, z]) => x > -60 && z > -60 && x < meters + 60 && z < meters + 60)) : [];
  const pts = g => g.map(p => [p.x * mpu, p.y * mpu]);
  const each = (name, fn) => {
    const l = layers[name];
    if (l) for (let i = 0; i < l.length; i++) fn(l.feature(i));
  };

  // 길
  each("transportation", f => {
    const p = f.properties;
    if (f.type !== 2 || p.brunnel === "tunnel" || p.subclass === "subway") return;
    const def = ROADS[p.class];
    if (!def) return;
    let [w, k, rank] = def;
    if (p.oneway && w > 12) { w = 10.5; k = 1; }
    if (p.class === "path" && p.subclass === "steps") w = 2;
    for (const g of f.loadGeometry()) {
      const line = pts(g).filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.4);
      if (line.length > 1) tile.lines.push({ line, w, k, rank, cls: p.class, sub: p.subclass, drive: k > 0, up: p.brunnel === "bridge" || !!p.ramp });
    }
  });
  const grid = new Map();
  const GS = 24;
  const degree = new Map();
  for (const r of tile.lines) {
    const { line, w } = r;
    const norm = line.map((q, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
      const d1 = i ? [q[0] - a[0], q[1] - a[1]] : [b[0] - q[0], b[1] - q[1]];
      const d2 = i < line.length - 1 ? [b[0] - q[0], b[1] - q[1]] : d1;
      const l1 = Math.hypot(...d1), l2 = Math.hypot(...d2);
      let nx = -(d1[1] / l1 + d2[1] / l2), nz = d1[0] / l1 + d2[0] / l2;
      const l = Math.hypot(nx, nz) || 1;
      nx /= l; nz /= l;
      const cos = Math.max(0.5, nx * (-d1[1] / l1) + nz * (d1[0] / l1));
      return [nx / cos, nz / cos];
    });
    let run = 0;
    for (let i = 0; i < line.length - 1; i++) {
      const a = line[i], b = line[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const parts = Math.max(1, Math.ceil(L / 60));
      for (let s = 0; s < parts; s++) {
        const t0 = s / parts, t1 = (s + 1) / parts;
        const mix = (u, v, t) => [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
        const A = mix(a, b, t0), B = mix(a, b, t1), na = mix(norm[i], norm[i + 1], t0), nb = mix(norm[i], norm[i + 1], t1);
        const c = cellAt((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
        const seg = { ax: A[0], az: A[1], bx: B[0], bz: B[1], w, rank: r.rank, cls: r.cls, drive: r.drive };
        if (c) {
          c.quads.push({ A, B, na, nb, w, k: r.k, rank: r.rank, v0: run + L * t0, v1: run + L * t1 });
          c.segs.push(seg);
        }
        const gx0 = Math.floor((Math.min(A[0], B[0]) - 12) / GS), gx1 = Math.floor((Math.max(A[0], B[0]) + 12) / GS);
        const gz0 = Math.floor((Math.min(A[1], B[1]) - 12) / GS), gz1 = Math.floor((Math.max(A[1], B[1]) + 12) / GS);
        for (let gx = gx0; gx <= gx1; gx++) for (let gz = gz0; gz <= gz1; gz++) {
          const key = gx * 10007 + gz;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(seg);
        }
      }
      run += L;
    }
    if (r.drive) for (const [i, q] of line.entries()) {
      const key = `${Math.round(q[0] * 2)},${Math.round(q[1] * 2)}`;
      const e = degree.get(key) || { q, n: 0, arms: [] };
      e.n++;
      if (i) e.arms.push([line[i - 1], w]);
      if (i < line.length - 1) e.arms.push([line[i + 1], w]);
      degree.set(key, e);
    }
  }
  /** 가장 가까운 길. 전봇대처럼 길 위에 서면 안 되는 것과 문을 낼 벽을 고를 때 쓴다. */
  const nearRoad = (x, z, filter) => {
    let best = null;
    for (const s of grid.get(Math.floor(x / GS) * 10007 + Math.floor(z / GS)) || []) {
      if (filter && !filter(s)) continue;
      const h = segPoint(x, z, s.ax, s.az, s.bx, s.bz);
      const gap = h.d - s.w / 2;
      if (!best || gap < best.gap) best = { gap, seg: s, ...h };
    }
    return best;
  };
  tile.nodes = [];
  tile.segsIn = (x0, z0, x1, z1) => { const out = new Set(); for (let gx = Math.floor(x0 / GS); gx <= Math.floor(x1 / GS); gx++) for (let gz = Math.floor(z0 / GS); gz <= Math.floor(z1 / GS); gz++) for (const s of grid.get(gx * 10007 + gz) || []) out.add(s); return out; };
  for (const { q, arms } of degree.values()) {
    if (arms.length < 3) continue;
    if (arms.some(a => a[1] >= 9.5)) tile.nodes.push({ x: q[0], z: q[1], r: arms.filter(a => a[1] >= 9.5).length > 2 ? 15.6 : 6 });
    for (const [to, w] of arms) {
      if (w < 9.5) continue;
      const L = Math.hypot(to[0] - q[0], to[1] - q[1]);
      if (L < 22) continue;
      const dx = (to[0] - q[0]) / L, dz = (to[1] - q[1]) / L;
      const c = cellAt(q[0] + dx * 13, q[1] + dz * 13);
      if (c) c.crossings.push({ x: q[0] + dx * 13, z: q[1] + dz * 13, dx, dz, w });
    }
  }

  // 물과 숲
  const poly = (list, f, extra) => {
    for (const rings of classify(f.loadGeometry())) {
      const outer = pts(rings[0]);
      if (list === "water" || extra.kind === "sand") tile.shore[list === "water" ? "water" : "sand"].push({ outer, holes: rings.slice(1).map(pts) });
      let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
      for (const [x, z] of outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
      for (let j = Math.max(0, Math.floor(z0 / cs)); j <= Math.min(GRID - 1, Math.floor(z1 / cs)); j++)
        for (let i = Math.max(0, Math.floor(x0 / cs)); i <= Math.min(GRID - 1, Math.floor(x1 / cs)); i++) {
          const o = clipRect(outer, i * cs, j * cs, (i + 1) * cs, (j + 1) * cs);
          if (o.length < 3) continue;
          const holes = rings.slice(1).map(h => clipRect(pts(h), i * cs, j * cs, (i + 1) * cs, (j + 1) * cs)).filter(h => h.length > 2);
          cells[j * GRID + i][list].push({ outer: o, holes, ...extra });
        }
    }
  };
  each("water", f => f.type === 3 && f.properties.brunnel !== "tunnel" && poly("water", f, { sea: f.properties.class === "ocean" }));
  each("landcover", f => {
    const c = f.properties.class;
    if (f.type === 3) poly("land", f, { kind: c === "wood" ? "wood" : c === "sand" ? "sand" : c === "farmland" ? "farm" : "grass" });
  });
  each("park", f => f.type === 3 && poly("land", f, { kind: "park" }));

  // 건물
  const [w0, n0] = tileToLonLat(tx, ty), [e0, s0] = tileToLonLat(tx + 1, ty + 1), old = hanokNear(w0, s0, e0, n0);
  const homes = [], town = [], keep = [], yards = [], all = new Map();
  each("landuse", f => {
    if (f.type !== 3) return; const k = f.properties.class, to = k === "residential" ? homes : ["commercial", "retail", "industrial"].includes(k) ? town : KEEP.has(k) ? keep : null;
    if (to) for (const r of classify(f.loadGeometry())) to.push(pts(r[0]));
    // 학교와 운동장은 모래, 묘지와 대학은 풀밭
    if (["school", "pitch", "playground", "track", "stadium"].includes(k)) { poly("land", f, { kind: "yard" }); if (k === "school") for (const r of classify(f.loadGeometry())) yards.push(pts(r[0])); } else if (["cemetery", "university", "college", "theme_park", "zoo"].includes(k)) poly("land", f, { kind: "grass" });
  });
  each("building", f => {
    if (f.type !== 3) return;
    for (const rings of classify(f.loadGeometry())) {
      let p = pts(rings[0]);
      p.pop();
      p = p.filter((q, i, a) => Math.hypot(q[0] - a[(i + a.length - 1) % a.length][0], q[1] - a[(i + a.length - 1) % a.length][1]) > 0.45);
      if (p.length < 3) continue;
      let ar = area(p);
      if (ar < 0) { p.reverse(); ar = -ar; }
      if (ar < 14) continue;
      if (known(p[0][0], p[0][1])) continue;
      mark(p);
      addBuilding(p, ar, f.properties.render_height > 5 ? f.properties.render_height : 0);
    }
  });
  // 진짜 윤곽을 아는 동네는 지도 조각에서 빠진 작은 건물까지 모두 짓는다.
  for (const q of recs) { let p = q.p.filter((v, i, a) => { const u = a[(i + a.length - 1) % a.length]; return Math.hypot(v[0] - u[0], v[1] - u[1]) > 0.45; }), ar = p.length < 3 ? 0 : area(p); if (ar < 0) { p.reverse(); ar = -ar; } if (ar < 14) continue; mark(p); addBuilding(p, ar, 0, false, false, q); }
  /** 건물 바닥을 24m 칸에 적어 둔다. 빈터를 찾을 때 쓴다. */
  function mark(p) {
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const [x, z] of p) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let i = Math.floor(x0 / GS); i <= Math.floor(x1 / GS); i++) for (let j = Math.floor(z0 / GS); j <= Math.floor(z1 / GS); j++) { const k = i * 10007 + j; if (!all.has(k)) all.set(k, []); all.get(k).push(p); }
  }
  function addBuilding(p, ar, height, farm, quiet, rec) {
    let cx = 0, cz = 0, hanok = false;
    for (const q of p) { cx += q[0]; cz += q[1]; }
    cx /= p.length; cz /= p.length;
    const c = cellAt(cx, cz);
    if (!c) return;
    const id = `${tx}.${ty}.${Math.round(cx * 4)}.${Math.round(cz * 4)}`;
    const r = hash(id), r2 = hash(id, 2);
    if (old && ar < 700 && !(height > 9.5) && hanokAt(w0 + ((e0 - w0) * cx) / meters, n0 + ((s0 - n0) * cz) / meters, id)) { const q = boxOf(p, ar); if (q) { p = q; hanok = true; ar = Math.abs(area(p)); cx = (p[0][0] + p[2][0]) / 2; cz = (p[0][1] + p[2][1]) / 2; } }
    let long = 0, per = 0;
    for (let i = 0; i < p.length; i++) {
      const L = Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
      long = Math.max(long, L);
      per += L;
    }
    const slim = (long * long) / ar;
    const inHomes = homes.some(h => pointInPoly(cx, cz, h));
    // 층수가 지도에 없으면 바닥 넓이와 모양으로 어림한다.
    const kd = rec && KINDS[rec.k], apt = kd ? rec.k === "a" : !farm && !hanok && ar > 330 && ar < 2600 && (height > 30 || (slim > 2.2 && inHomes));
    let h = height;
    if (!h) h = farm ? 3.4 : apt ? 3.2 * (12 + Math.floor(r * 13)) : 3.2 * (ar < 70 ? 1 + Math.floor(r * 2) : ar < 160 ? 2 + Math.floor(r * 3) : ar < 420 ? 3 + Math.floor(r * 4) : ar < 1500 ? 4 + Math.floor(r * 7) : 3 + Math.floor(r * 4));
    if (hanok) h = 2.95 + r * 0.25;
    if (kd) h = 3.2 * (rec.lv || (height ? Math.max(1, Math.round(height / 3.2)) : kd.lv(r, ar)));
    const style = kd ? kd.style : hanok ? 0 : apt ? 1 : h > 28 || (ar > 420 && r2 > 0.45) ? 2 : 0;
    // 길을 바라보는 벽에 문을 낸다.
    let door = null, front = [];
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1.8) continue;
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      const s = pointInPoly((a[0] + b[0]) / 2 + nx * 0.2, (a[1] + b[1]) / 2 + nz * 0.2, p) ? -1 : 1;
      const mx = (a[0] + b[0]) / 2 + nx * s * 1.2, mz = (a[1] + b[1]) / 2 + nz * s * 1.2;
      const road = nearRoad(mx, mz);
      const facing = road && (road.x - mx) * nx * s + (road.z - mz) * nz * s >= -1;
      const gap = road ? Math.max(road.gap, 0) + (facing ? 0 : 15) : 60;
      const e = { i, L, nx: nx * s, nz: nz * s, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L, gap };
      if (facing && gap < 9 && L > 3) front.push(e);
      const score = gap - Math.min(L, 12) * 0.4;
      if (!door || score < door.score) door = { ...e, score };
    }
    if (!door) return;
    const commercial = kd ? !!kd.shop : !apt && !farm && !quiet && !hanok && (style === 2 || (front.length > 0 && front.some(e => e.gap < 5) && (!inHomes || r2 > 0.72)));
    let type = kd ? kd.type : apt || farm ? "home" : commercial ? (r < 0.05 ? "store" : r > 0.955 && ar > 110 ? "sauna" : r2 < 0.55 ? "eat" : "office") : hanok && r2 < 0.3 ? "eat" : "home";
    // 벽 무늬는 씨앗으로 정해진다. 신도시 집에는 방범창이 없고, 학교는 창이 하나씩 나 있다.
    let seed = r * 0.98 + 0.01; const fr = v => v - Math.floor(v); if (kd) for (let i = 1; i < 60 && (style === 0 ? fr(seed * 31) < 0.6 : rec.k === "s" && (fr(seed * 13.7) < 0.36 || fr(seed * 13.7) > 0.65)); i++) seed = hash(id, "seed", i) * 0.98 + 0.01;
    c.buildings.push({ id, seed, seed2: r2, poly: p, cx, cz, area: ar, h, style, shop: commercial, type, door, front, per, apt, farm: !!farm, hanok, fixed: false, loc: rec ? { k: rec.k, name: rec.name || "", dong: rec.dong || "", shops: [] } : null });
  }
  const placed = [], sights = recs.filter(q => "det".includes(q.k)).map(q => q.p[0]);
  fillStreets();
  /** 지도에 건물이 덜 그려진 시내는 길가 빈터를 그 길에 어울리는 건물로 채운다. */
  function fillStreets() {
    const BS = 80, dens = new Map(), key = (x, z) => Math.floor(x / BS) * 10007 + Math.floor(z / BS), add = (x, z, i, v) => { const k = key(x, z), d = dens.get(k) || [0, 0]; d[i] += v; dens.set(k, d); };
    const apts = []; for (const c of cells) { for (const s of c.segs) if (s.drive && s.cls !== "motorway" && s.cls !== "trunk") add((s.ax + s.bx) / 2, (s.az + s.bz) / 2, 0, Math.hypot(s.bx - s.ax, s.bz - s.az)); for (const b of c.buildings) { add(b.cx, b.cz, 1, 1); if (b.apt) apts.push(b); } }
    const memo = new Map(), around = (x, z) => { const m = key(x, z), was = memo.get(m); if (was) return was; const o = [0, 0]; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const d = dens.get(key(x + i * BS, z + j * BS)); if (d) for (let k = 0; k < 2; k++) o[k] += d[k]; } memo.set(m, o); return o; };
    const isIn = (list, x, z) => list.some(h => pointInPoly(x, z, h)), hit = (x, z) => (all.get(Math.floor(x / GS) * 10007 + Math.floor(z / GS)) || []).some(p => pointInPoly(x, z, p));
    const taken = (x, z, pad) => { if (x < 1 || z < 1 || x > meters - 1 || z > meters - 1) return true; const r = nearRoad(x, z); return (r && r.gap < (r.seg.w >= 9.5 ? Math.max(pad, 4.2) : r.seg.cls === "rail" ? 5 : pad)) || hit(x, z); };
    const soft = (x, z) => { const c = cellAt(x, z); return !c || c.water.some(q => pointInPoly(x, z, q.outer)) || c.land.some(q => pointInPoly(x, z, q.outer)) || isIn(keep, x, z); };
    const lines = tile.lines.map((r, i) => [r, i]).filter(([r]) => !r.up && ["primary", "secondary", "tertiary", "minor"].includes(r.cls)).sort((a, b) => b[0].w - a[0].w);
    for (const [r, li] of lines) {
      const big = r.w >= 9.5, back = r.w / 2 + (big ? 4.6 : 1.5);
      for (const side of [-1, 1]) for (let i = 0; i < r.line.length - 1; i++) {
        const [ax, az] = r.line[i], [bx, bz] = r.line[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side;
        for (let d = 0.5, n = 0; d < L - 5 && n < 400; n++) {
          const q = hash(tx, ty, li, side, i, n), q2 = hash(q, 7), mx = ax + ux * (d + 5) + nx * (back + 4), mz = az + uz * (d + 5) + nz * (back + 4);
          if (hit(mx, mz) || inCafe(mx, mz) || sights.some(q => Math.hypot(q[0] - mx, q[1] - mz) < 170)) { d += 5; continue; }
          const [road, n1] = around(mx, mz); if (road < 260 || apts.some(b => Math.abs(b.cx - mx) < 60 && Math.abs(b.cz - mz) < 60)) { d += 18; continue; }
          const want = Math.min(1, Math.max(0, (road - (road > 1020 ? 0 : isIn(town, mx, mz) || isIn(homes, mx, mz) ? 260 : n1 < 4 ? 640 : 520)) / 260)) * (n1 > 45 ? 0.62 : n1 > 18 ? 0.8 : 0.94);
          if (want <= 0) { d += 18; continue; }
          if (hash(tx, ty, li, side, i, Math.floor(d / 34), 3) > want || q2 > 0.95) { d += 9; continue; }
          if (taken(mx, mz, 0.9) || soft(mx, mz)) { d += 5; continue; }
          let done = 0;
          for (const k of [1, 0.72, 0.5]) {
            const w = (big ? 13 + q * 13 : 8.5 + q * 7) * k, dp = (big ? 12 + q2 * 8 : 9 + q2 * 5) * (k < 0.6 ? 0.7 : 1); if (w < 5.5 || d + w > L + 3) continue;
            const P = (u, v) => [ax + ux * (d + u) + nx * (back + v), az + uz * (d + u) + nz * (back + v)]; let ok = true;
            const nu = Math.ceil(w / 3), nv = Math.ceil(dp / 3); for (let a = 0; ok && a <= nu; a++) for (let b = 0; ok && b <= nv; b++) { const [x, z] = P(-0.5 + ((w + 1) * a) / nu, ((dp + 0.6) * b) / nv); if (taken(x, z, 1)) ok = false; }
            if (!ok) continue; const [cx, cz] = P(w / 2, dp / 2), near = all.get(Math.floor(cx / GS) * 10007 + Math.floor(cz / GS)) || [];
            for (const p of near) for (const [x, z] of p) { const u = (x - ax) * ux + (z - az) * uz - d, v = (x - ax) * nx + (z - az) * nz - back; if (u > -0.4 && u < w + 0.4 && v > -0.4 && v < dp + 0.4) ok = false; }
            if (!ok || soft(cx, cz)) continue; const p = [P(0, 0), P(w, 0), P(w, dp), P(0, dp)]; if (area(p) < 0) p.reverse();
            addBuilding(p, w * dp, 0, false, !big && hash(q, 5) < 0.42, known(cx, cz) ? { k: "f", lv: 0 } : null); mark(p); done = w; break;
          }
          d += done ? done + (q2 < 0.7 ? 0.9 : 2.6) : 5;
        }
      }
    }
  }
  each("poi", f => {
    const s = f.properties.subclass, k = POI[s];
    if (f.type !== 1) return;
    const [x, z] = pts(f.loadGeometry()[0])[0];
    const c = cellAt(x, z);
    if (!c) return;
    if (s === "subway_entrance" || (s === "subway" && f.properties.class === "railway")) {
      if (!c.subways.some(q => Math.hypot(q.x - x, q.z - z) < 25)) c.subways.push({ x, z, name: f.properties["name:ko"] || f.properties.name || "" });
      return;
    }
    if (s === "fuel") { if (!c.fuels.some(q => Math.hypot(q.x - x, q.z - z) < 30)) c.fuels.push({ x, z, name: f.properties["name:ko"] || f.properties.name || "" }); return; }
    if (!k || known(x, z)) return;
    let best = null, bd = 25;
    for (const b of c.buildings) {
      if (b.fixed) continue;
      const d = pointInPoly(x, z, b.poly) ? 0 : Math.hypot(b.cx - x, b.cz - z) - Math.sqrt(b.area) / 2;
      if (d < bd) { bd = d; best = b; }
    }
    if (!best) return;
    let type = k;
    if (k === "mart" && best.area < 260) type = "store";
    if (k === "dept" && best.area < 900) type = best.area > 260 ? "mart" : "store";
    if (k === "eat" && best.type === "store") return;
    // 병원, 의원 자료가 많은 곳이 약국투성이가 되지 않게, 같은 가게는 띄엄띄엄 둔다.
    const far = { pharm: 85, store: 38, mart: 110, sauna: 120 }[type]; if (far && placed.some(q => q[0] === type && Math.hypot(q[1] - x, q[2] - z) < far)) return; placed.push([type, x, z]);
    best.type = type;
    if (k !== "eat") best.fixed = true;
    if (best.hanok && type !== "home" && type !== "eat") { best.hanok = false; best.h = 6.4; }
    if (type !== "home" && !best.hanok) best.shop = true;
  });

  // 진짜 가게 이름은 그 자리에 있는 건물에 단다.
  if (loc) for (const [lat, lon, t, name, lv] of loc.shops) {
    const [x, z] = at0(lat, lon), c = cellAt(x, z); if (!c) continue; let best = null, bd = 24;
    for (const d of cells) if (Math.abs(d.ix - c.ix) < 2 && Math.abs(d.iy - c.iy) < 2) for (const b of d.buildings) { if (!b.loc || Math.abs(b.cx - x) > b.per / 2 + 24 || Math.abs(b.cz - z) > b.per / 2 + 24) continue; const q = pointInPoly(x, z, b.poly) ? -1 : Math.min(...b.poly.map((p, i) => segPoint(x, z, ...p, ...b.poly[(i + 1) % b.poly.length]).d)) + ("asv".includes(b.loc.k) ? 9 : 0); if (q < bd) { bd = q; best = b; } }
    if (!best || best.loc.name === name || best.loc.shops.some(s => s.name === name)) continue; best.loc.shops.push({ x, z, t, name, lv }); if ("dekt".includes(best.loc.k)) continue;
    if ("vxa".includes(best.loc.k) || !best.shop) best.shop = !best.apt && best.loc.k !== "s" && best.loc.k !== "p"; const to = { store: "store", pharm: "pharm", mart: best.area < 260 ? "store" : "mart", eat: "eat", cafe: "eat" }[t]; if (to && lv < 2 && best.shop && !best.fixed) { best.type = to; best.fixed = to !== "eat"; }
  }

  // 지도에 집이 거의 없는 시골은 길가에 낮은 집을 채운다.
  for (const c of cells) {
    if (c.buildings.length > 3) continue;
    for (const s of c.segs) {
      if (!["minor", "tertiary", "service", "secondary"].includes(s.cls)) continue;
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az);
      for (let d = 12; d < L; d += 26) for (const side of [-1, 1]) {
        const r = hash(c.key, Math.round(s.ax), Math.round(s.az), d, side);
        if (r > 0.26) continue;
        const ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L, off = (s.w / 2 + 7 + r * 12) * side;
        const x = s.ax + ux * d - uz * off, z = s.az + uz * d + ux * off, w = 4 + r * 8, dd = 3 + r * 5;
        const near = nearRoad(x, z);
        if (near && near.gap < 5.5) continue;
        if (c.water.some(q => pointInPoly(x, z, q.outer)) || c.buildings.some(b => Math.hypot(b.cx - x, b.cz - z) < 16)) continue;
        const P = (a, b) => [x + ux * a - uz * b, z + uz * a + ux * b];
        const p = [P(-w, -dd), P(w, -dd), P(w, dd), P(-w, dd)];
        if (area(p) < 0) p.reverse();
        addBuilding(p, w * dd * 4, 0, true);
      }
    }
  }

  const blocked = (x, z, pad = 0.3) => {
    const c = cellAt(x, z);
    if (!c) return true;
    const road = nearRoad(x, z);
    if (road && road.gap < pad) return true;
    return c.buildings.some(b => Math.abs(b.cx - x) < 90 && Math.abs(b.cz - z) < 90 && pointInPoly(x, z, b.poly));
  };
  const hitB = (x, z) => (all.get(Math.floor(x / GS) * 10007 + Math.floor(z / GS)) || []).some(p => pointInPoly(x, z, p));
  // 길가에 서 있는 것들
  tile.lines.forEach((r, li) => {
    const big = r.w >= 9.5, small = r.cls === "minor" || r.cls === "service";
    if (!big && !small) return;
    let run = 0, next = 8, last = null, n = 0;
    for (let i = 0; i < r.line.length - 1; i++) {
      const a = r.line[i], b = r.line[i + 1];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      while (next <= run + L) {
        const t = next - run, q = hash(tx, ty, li, n);
        const at = (o, s = 0) => [a[0] + ux * (t + s) - uz * o, a[1] + uz * (t + s) + ux * o];
        if (big) {
          for (const side of [-1, 1]) {
            const [x, z] = at((r.w / 2 + 0.9) * side);
            if (!blocked(x, z)) cellAt(x, z).lamps.push({ x, z, dx: uz * side, dz: -ux * side, r: q, big: true, hue: 0 });
            const [x2, z2] = at((r.w / 2 + 1.1) * side, 9);
            if (!blocked(x2, z2, 0.5) && hash(q, side) < 0.75) cellAt(x2, z2)?.trees.push({ x: x2, z: z2, s: south ? 0.85 + q * 0.3 : 0.8 + q * 0.5, kind: south ? 3 : 1 });
            // 제주에는 인도에 돌하르방이 서 있다.
            if (south && hash(q, side, 31) < 0.22) { const [x5, z5] = at((r.w / 2 + 2.7) * side, 4.5); if (!blocked(x5, z5, 0.8)) cellAt(x5, z5)?.props.push({ kind: "stone", x: x5, z: z5, nx: uz * side, nz: -ux * side, r: hash(q, 32) }); }
          }
          const [x3, z3] = at(r.w / 2 + 1.9, 17);
          if (q < 0.16 && !blocked(x3, z3, 0.8)) cellAt(x3, z3).stops.push({ x: x3, z: z3, nx: uz, nz: -ux, ux, uz, w: r.w });
        } else {
          const [x, z] = at(r.w / 2 + 0.35);
          if (known(x, z) && !(loc.old && !inCafe(x, z))) {
            // 신도시는 전깃줄이 땅속에 있어 전봇대가 없다. 카페거리에는 가로수가 줄지어 선다.
            last = null; if (inCafe(x, z)) { n++; next += 31; continue; }
            const [x7, z7] = at(r.w / 2 + 0.4, 7); if (t + 7 < L && !blocked(x7, z7, 0.1)) cellAt(x7, z7)?.lamps.push({ x: x7, z: z7, dx: uz, dz: -ux, r: hash(q, 5), big: true, hue: 0 });
          } else if (!blocked(x, z, 0.1)) {
            const p = { x, z, r: q, dx: uz, dz: -ux };
            cellAt(x, z).poles.push(p);
            if (last && Math.hypot(last.x - x, last.z - z) < 45) cellAt(x, z).wires.push([last, p]);
            last = p;
            if (q < 0.62) cellAt(x, z).lamps.push({ x, z, dx: uz, dz: -ux, r: hash(q, 5), big: false, hue: q < 0.2 ? 1 : 0 });
          } else last = null;
          const [x4, z4] = at(-(r.w / 2 + 0.55), 11);
          const k = hash(q, 9);
          if (k < 0.3 && !blocked(x4, z4, 0.35))
            cellAt(x4, z4)?.props.push({ x: x4, z: z4, nx: -uz, nz: ux, kind: k < 0.12 ? "vending" : k < 0.17 ? "phone" : k < 0.22 ? "bike" : "clutter", r: hash(q, 11) });
        }
        n++;
        next += big ? 30 : 31;
      }
      run += L;
    }
  });
  // 카페거리: 가운데 돌길에는 가로수, 종이등, 토분이 이어지고, 옆 골목은 노란 점선과 인조잔디가 있다.
  if (cafes.length) {
    const names = loc.shops.map(s => ({ n: s[3], p: at0(s[0], s[1]) })).filter(s => inCafe(...s.p)).map(s => s.n);
    for (const [li, r] of tile.lines.entries()) {
      const main = r.cls === "path"; if (!main && r.cls !== "minor" && r.cls !== "service") continue;
      let run = 0; for (let i = 0; i < r.line.length - 1; i++) {
        const a = r.line[i], b = r.line[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; let mid = 0, W = r.w;
        if (main) { // 두 줄 건물 사이 한가운데로 옮기고, 남는 너비를 잰다
          const m = []; for (let t = 1; t < L; t += 3) { const e = [-1, 1].map(s => { for (let o = 1; o < 11; o += 0.5) if (hitB(a[0] + ux * t - uz * o * s, a[1] + uz * t + ux * o * s)) return o * s; return 0; }); if (e[0] && e[1]) m.push(e); }
          if (m.length) { m.sort((p, q) => p[0] + p[1] - q[0] - q[1]); const e = m[m.length >> 1]; mid = (e[0] + e[1]) / 2; W = Math.max(3.4, Math.min(5.4, e[1] - e[0] - 4)); } else W = 4.6;
        }
        const at = (t, o) => [a[0] + ux * t - uz * (o + mid), a[1] + uz * t + ux * (o + mid)], add = (kind, t, o, more) => { const [x, z] = at(t, o), c = cellAt(x, z); c?.cafe.push({ kind, x, z, ux, uz, w: W, main, r: hash(tx, ty, li, i, Math.round(t * 10), Math.round(o * 10)), ...more }); return [x, z]; };
        const cross = t => { const [x, z] = at(t, 0), o = nearRoad(x, z, s => Math.abs((s.bx - s.ax) * uz - (s.bz - s.az) * ux) > 0.5 * Math.hypot(s.bx - s.ax, s.bz - s.az)); return o ? o.gap : 99; };
        const pad = main ? 1.7 : 1.3, w = W / 2, free = (t, o) => { const [x, z] = at(t, o); return !hitB(x, z) && !(nearRoad(x, z, s => Math.abs((s.bx - s.ax) * uz - (s.bz - s.az) * ux) > 0.5 * Math.hypot(s.bx - s.ax, s.bz - s.az))?.gap < 0.6); };
        for (let t = 2; t < L; t += 4) { const [x, z] = at(t, 0); if (!inCafe(x, z)) continue; const len = Math.min(4, L - t + 2), k = cross(t); add("floor", t, 0, { len, pad, turf: [-1, 1].map(s => k > 2.4 && free(t, s * (w + pad))) }); }
        for (let t = main ? 4 : 6; t < L; t += main ? 7.5 : 12) for (const s of main ? [-1, 1] : [li % 2 ? 1 : -1]) { const [x, z] = at(t, s * (w + 0.5)); if (inCafe(x, z) && free(t, s * (w + 0.5)) && cross(t) > 3) cellAt(x, z)?.trees.push({ x, z, s: 0.74 + hash(tx, li, t, s) * 0.18, kind: 1 }); }
        for (let t = 2.5, k = 0; t < L; t += main ? 4.2 : 13, k++) { const [x, z] = at(t, 0); if (inCafe(x, z)) add("string", t, 0, { lit: main ? k % 3 === 0 : k % 2 === 0 }); }
        for (let t = 5.5; t < L; t += main ? 5 : 9) for (const s of [-1, 1]) { const o = s * (w + 1.2), [x, z] = at(t, o), q = hash(tx, li, i, t, s); if (!inCafe(x, z) || !free(t, o + s * 0.5) || !free(t - 1.2, o) || !free(t + 1.2, o) || q > 0.62) continue; add(q < (main ? 0.24 : 0.16) ? "table" : q < 0.5 ? "pot" : "none", t, o); }
        if (main) for (const t of [1.5, L - 1.5]) { const [x, z] = at(t, 0); if (!inCafe(x, z)) continue; if (free(t, w + 0.3)) add(run + t < 6 || i === r.line.length - 2 ? "post" : "finger", t, w + 0.3, { names: names.filter((_, k) => hash(k, i, t) < 0.4).slice(0, 7) }); if (free(t, -w - 0.3)) add("finger", t, -w - 0.3, { names: names.filter((_, k) => hash(k, i, t, 2) < 0.4).slice(0, 7) }); }
        run += L;
      }
    }
  }
  for (const c of cells) for (const l of c.land) {
    if (l.kind !== "wood" && l.kind !== "park" && l.kind !== "grass") continue;
    const step = l.kind === "wood" ? 9 : 17;
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const [x, z] of l.outer) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    for (let x = Math.ceil(x0 / step) * step; x < x1; x += step) for (let z = Math.ceil(z0 / step) * step; z < z1; z += step) {
      const q = hash(tx, ty, Math.round(x), Math.round(z));
      const px = x + (q - 0.5) * step, pz = z + (hash(q) - 0.5) * step;
      if (c.trees.length > 420) break;
      if (q < 0.75 && pointInPoly(px, pz, l.outer) && !l.holes.some(h => pointInPoly(px, pz, h)) && !blocked(px, pz, 1)) c.trees.push({ x: px, z: pz, s: 0.8 + hash(q, 1) * 0.9, kind: l.kind === "wood" ? 2 : 0 });
    }
  }

  // 학교 운동장: 건물을 피해 들어가는 가장 큰 네모를 찾아 골대와 줄을 놓는다.
  for (const y of yards) {
    const ar = Math.abs(area(y)); if (ar < 1800) continue; let m = 0, ang = 0; for (let i = 0; i < y.length; i++) { const a = y[i], b = y[(i + 1) % y.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > m) { m = l; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
    const ux = Math.cos(ang), uz = Math.sin(ang), D = 4, U = y.map(p => p[0] * ux + p[1] * uz), V = y.map(p => -p[0] * uz + p[1] * ux), u0 = Math.min(...U), v0 = Math.min(...V), nu = Math.min(110, Math.ceil((Math.max(...U) - u0) / D)), nv = Math.min(110, Math.ceil((Math.max(...V) - v0) / D)), at = (i, j) => { const u = u0 + i * D, v = v0 + j * D; return [u * ux - v * uz, u * uz + v * ux]; };
    const S = new Int32Array((nu + 2) * (nv + 2)), W = nu + 2; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const [x, z] = at(i, j), bad = !pointInPoly(x, z, y) || blocked(x, z, 5) ? 1 : 0; S[(j + 1) * W + i + 1 - (i + 1 >= W ? 1 : 0)] = bad + S[j * W + i + 1] + S[(j + 1) * W + i] - S[j * W + i]; }
    const bad = (i, j, a, b) => S[(j + b + 1) * W + i + a + 1] - S[j * W + i + a + 1] - S[(j + b + 1) * W + i] + S[j * W + i]; let got;
    for (const [w, h] of [[80, 52], [68, 44], [56, 36], [44, 28], [32, 20]]) { for (const [a, b] of [[w / D, h / D], [h / D, w / D]]) for (let j = 0; !got && j + b <= nv - 1; j++) for (let i = 0; !got && i + a <= nu - 1; i++) if (!bad(i, j, a, b)) got = { i, j, a, b, w, h }; if (got) break; }
    if (!got) continue; const [x, z] = at(got.i + got.a / 2, got.j + got.b / 2), t = got.a >= got.b; cellAt(x, z)?.props.push({ kind: "field", x, z, nx: t ? -uz : ux, nz: t ? ux : uz, w: got.w - 6, h: got.h - 6, r: hash(tx, ty, Math.round(x), Math.round(z)) });
  }

  // 건물이 드문 곳은 콘크리트 마당 대신 풀밭으로 둔다. 0 이면 동네, 1 이면 들. 바로 옆과 넓은 둘레가 모두 비어야 들이다.
  const WN = GRID * 8, ws = cs / 8, near = new Float32Array((WN + 1) ** 2), wide = near.slice(), wv = near.slice(), smo = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (const c of cells) for (const b of c.buildings) { const v = Math.min(b.area, 1500); for (let j = Math.max(0, Math.ceil((b.cz - 200) / ws)); j <= Math.min(WN, (b.cz + 200) / ws); j++) for (let i = Math.max(0, Math.ceil((b.cx - 200) / ws)); i <= Math.min(WN, (b.cx + 200) / ws); i++) { const d = (i * ws - b.cx) ** 2 + (j * ws - b.cz) ** 2; if (d < 40000) { wide[j * (WN + 1) + i] += v; if (d < 1764) near[j * (WN + 1) + i] += v; } } }
  // 타일 가장자리에서는 반만 보이므로 보이는 넓이로 나눈다.
  const seen = (q, R) => { const t = Math.min(1, Math.min(q, WN - q) * ws / R); return 0.5 + (Math.asin(t) + t * Math.sqrt(1 - t * t)) / Math.PI; };
  for (let j = 0; j <= WN; j++) for (let i = 0; i <= WN; i++) { const k = j * (WN + 1) + i, w = (1 - smo(0.03, 0.17, near[k] / (5542 * seen(i, 42) * seen(j, 42)))) * (1 - smo(0.13, 0.21, wide[k] / (125664 * seen(i, 200) * seen(j, 200)))); wv[k] = w > 0.01 && keep.some(h => pointInPoly(i * ws, j * ws, h)) ? 0 : w; }
  tile.wild = (x, z) => { const u = Math.min(WN - 1e-4, Math.max(0, x / ws)), v = Math.min(WN - 1e-4, Math.max(0, z / ws)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * (WN + 1) + i; return (wv[k] * (1 - a) + wv[k + 1] * a) * (1 - b) + (wv[k + WN + 1] * (1 - a) + wv[k + WN + 2] * a) * b; };
  for (const c of cells) for (let j = 0; j < cs / 13; j++) for (let i = 0; i < cs / 13; i++) {
    const q = hash(tx, ty, c.ix, c.iy, i, j), x = c.ix * cs + (i + 0.5 + (q - 0.5) * 0.9) * 13, z = c.iy * cs + (j + 0.5 + (hash(q) - 0.5) * 0.9) * 13; if (c.trees.length > 260) break;
    const clump = hash(tx, ty, Math.floor(x / 52), Math.floor(z / 52), 5); if (hash(q, 2) > 0.1 + clump * clump * 0.72 || tile.wild(x, z) < 0.62 || blocked(x, z, 5)) continue;
    if (c.water.some(w => pointInPoly(x, z, w.outer)) || c.land.some(l => pointInPoly(x, z, l.outer)) || keep.some(h => pointInPoly(x, z, h))) continue; c.trees.push({ x, z, s: 0.7 + hash(q, 1) * 0.7, kind: clump > 0.42 ? 2 : 0 });
  }

  // 건물 사이 빈터는 주차장으로 둔다. 길을 바라보는 네모가 들어가는 곳만 고른다.
  for (const c of cells) {
    const near9 = []; for (const d of cells) if (Math.abs(d.ix - c.ix) < 2 && Math.abs(d.iy - c.iy) < 2) near9.push(d); const lots = [], spots = [];
    for (let j = 0; j < cs / 11; j++) for (let i = 0; i < cs / 11; i++) {
      const q = hash(tx, ty, c.ix, c.iy, i, j, "lot"), x = c.ix * cs + (i + 0.5 + (q - 0.5) * 0.5) * 11, z = c.iy * cs + (j + 0.5 + (hash(q) - 0.5) * 0.5) * 11;
      if (tile.wild(x, z) > 0.3 || blocked(x, z, 6)) continue; const r = nearRoad(x, z); if (!r || r.gap > 26 || r.seg.w < 3.5) continue;
      const l0 = Math.hypot(r.seg.bx - r.seg.ax, r.seg.bz - r.seg.az) || 1; let nx = -(r.seg.bz - r.seg.az) / l0, nz = (r.seg.bx - r.seg.ax) / l0; if (nx * (r.x - x) + nz * (r.z - z) < 0) { nx = -nx; nz = -nz; }
      const at = (a, b) => [x + nz * a + nx * b, z - nx * a + nz * b], bs = near9.flatMap(d => d.buildings.filter(b => Math.abs(b.cx - x) < 90 && Math.abs(b.cz - z) < 90)), solid = near9.flatMap(d => [...d.trees, ...d.poles, ...d.lamps, ...d.props, ...d.stops, ...d.subways, ...d.buildings.map(b => b.door)]).filter(p => Math.abs(p.x - x) < 24 && Math.abs(p.z - z) < 24);
      const ok = (w, h) => {
        const W = w / 2 + 0.9, H = h / 2 + 0.9; for (const p of solid) { const dx = p.x - x, dz = p.z - z; if (Math.abs(dx * nz - dz * nx) < W + 0.6 && Math.abs(dx * nx + dz * nz) < H + 0.6) return false; }
        for (const b of bs) for (const p of b.poly) { const dx = p[0] - x, dz = p[1] - z; if (Math.abs(dx * nz - dz * nx) < W && Math.abs(dx * nx + dz * nz) < H) return false; }
        for (let a = -W; a <= W + 0.01; a += (2 * W) / Math.ceil((2 * W) / 2.4)) for (let b = -H; b <= H + 0.01; b += (2 * H) / Math.ceil((2 * H) / 2.4)) { const [u, v] = at(a, b), g = nearRoad(u, v); if ((g && g.gap < 2.4) || bs.some(o => pointInPoly(u, v, o.poly))) return false; const e = cellAt(u, v); if (!e || e.water.some(o => pointInPoly(u, v, o.outer)) || e.land.some(o => pointInPoly(u, v, o.outer)) || keep.some(o => pointInPoly(u, v, o))) return false; }
        return true;
      };
      spots.push({ q, x, z, nx, nz, at, ok });
    }
    // 큰 자리부터 채운다.
    for (const [n, k] of [[9, 2], [7, 2], [5, 2], [7, 1], [5, 1], [4, 1]]) for (const { q, x, z, nx, nz, at, ok } of spots) {
      const h = k === 2 ? 16.4 : 10.4, cars = []; if (lots.length > 6) break; if (lots.some(l => Math.hypot(l.x - x, l.z - z) < 40) || !ok(n * 2.5, h)) continue;
      // 앞줄은 드나드는 자리로 두 칸을 비운다.
      for (let row = 0; row < k; row++) for (let m = row ? 2 : 0; m < n; m++) { const t = hash(q, row, m); if (t > 0.46) continue; const s = row ? 1 : -1, [u, v] = at((m + 0.5 - n / 2) * 2.5 + (hash(t) - 0.5) * 0.24, s * (h / 2 - 2.65) + (hash(t, 1) - 0.5) * 0.3), f = hash(t, 2) < 0.7 ? s : -s, ty2 = hash(t, 3); cars.push({ x: u, z: v, rot: Math.atan2(-nz * f, nx * f) + (hash(t, 4) - 0.5) * 0.06, type: ty2 < 0.1 ? "covered" : ty2 < 0.42 ? "sedan" : ty2 < 0.72 ? "suv" : ty2 < 0.9 ? "mini" : "truck", r: hash(t, 5) * 0.93 }); }
      const lot = { kind: "lot", x, z, nx, nz, n, k, w: n * 2.5, h, r: q, cars }; lots.push(lot); c.props.push(lot);
    }
  }

  each("place", f => {
    const [x, z] = pts(f.loadGeometry()[0])[0];
    if (f.properties.name) tile.places.push({ x, z, name: f.properties["name:ko"] || f.properties.name, cls: f.properties.class });
  });
  each("transportation_name", f => {
    const name = f.properties["name:ko"] || f.properties.name;
    if (f.type === 2 && name) for (const g of f.loadGeometry()) tile.streets.push({ name, line: pts(g) });
  });
  tile.nearRoad = nearRoad;
  return tile;
}

/** 바깥 고리와 구멍을 가른다. */
function classify(rings) {
  const out = [];
  let cur = null, sign = 0;
  for (const r of rings) {
    let a = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += (r[j].x - r[i].x) * (r[i].y + r[j].y);
    if (!a) continue;
    if (!sign) sign = Math.sign(a);
    if (Math.sign(a) === sign) { cur = [r]; out.push(cur); } else cur?.push(r);
  }
  return out;
}
