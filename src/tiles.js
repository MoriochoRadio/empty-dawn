import { VectorTile } from "@mapbox/vector-tile";
import Pbf from "pbf";
import { hash, pointInPoly, segPoint } from "./util.js";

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
async function getTemplate() {
  if (!template) {
    const r = await fetch("https://tiles.openfreemap.org/planet");
    if (!r.ok) throw new Error("지도 서버가 응답하지 않습니다.");
    template = (await r.json()).tiles[0];
  }
  return template;
}

export async function fetchTile(x, y, meters) {
  const t = await getTemplate();
  const r = await fetch(t.replace("{z}", Z).replace("{x}", x).replace("{y}", y));
  if (r.status === 404 || r.status === 204) return parseTile(null, x, y, meters);
  if (!r.ok) throw new Error("지도를 받지 못했습니다.");
  return parseTile(await r.arrayBuffer(), x, y, meters);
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

function area(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += (poly[j][0] - poly[i][0]) * (poly[j][1] + poly[i][1]);
  return a / 2;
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
export function parseTile(buf, tx, ty, meters) {
  const mpu = meters / EXT;
  const cs = CU * mpu;
  const cells = Array.from({ length: GRID * GRID }, (_, i) => ({
    key: `${tx}/${ty}/${i}`, ix: i % GRID, iy: Math.floor(i / GRID), size: cs,
    buildings: [], quads: [], segs: [], water: [], land: [], lamps: [], poles: [], wires: [], trees: [], subways: [], crossings: [], stops: [], props: [],
  }));
  const cellAt = (x, z) => {
    const i = Math.floor(x / cs), j = Math.floor(z / cs);
    return i < 0 || j < 0 || i >= GRID || j >= GRID ? null : cells[j * GRID + i];
  };
  const tile = { tx, ty, meters, cells, places: [], streets: [], lines: [] };
  const layers = buf ? new VectorTile(new Pbf(buf)).layers : {};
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
      if (line.length > 1) tile.lines.push({ line, w, k, rank, cls: p.class, drive: k > 0 });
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
  for (const { q, arms } of degree.values()) {
    if (arms.length < 3) continue;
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
  each("water", f => f.type === 3 && f.properties.brunnel !== "tunnel" && poly("water", f, {}));
  each("landcover", f => {
    const c = f.properties.class;
    if (f.type === 3) poly("land", f, { kind: c === "wood" ? "wood" : c === "sand" ? "sand" : c === "farmland" ? "farm" : "grass" });
  });
  each("park", f => f.type === 3 && poly("land", f, { kind: "park" }));

  // 건물
  const homes = [];
  each("landuse", f => {
    if (f.type === 3 && f.properties.class === "residential") for (const r of classify(f.loadGeometry())) homes.push(pts(r[0]));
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
      addBuilding(p, ar, f.properties.render_height > 5 ? f.properties.render_height : 0);
    }
  });
  function addBuilding(p, ar, height, farm) {
    let cx = 0, cz = 0;
    for (const q of p) { cx += q[0]; cz += q[1]; }
    cx /= p.length; cz /= p.length;
    const c = cellAt(cx, cz);
    if (!c) return;
    const id = `${tx}.${ty}.${Math.round(cx * 4)}.${Math.round(cz * 4)}`;
    const r = hash(id), r2 = hash(id, 2);
    let long = 0, per = 0;
    for (let i = 0; i < p.length; i++) {
      const L = Math.hypot(p[(i + 1) % p.length][0] - p[i][0], p[(i + 1) % p.length][1] - p[i][1]);
      long = Math.max(long, L);
      per += L;
    }
    const slim = (long * long) / ar;
    const inHomes = homes.some(h => pointInPoly(cx, cz, h));
    // 층수가 지도에 없으면 바닥 넓이와 모양으로 어림한다.
    const apt = !farm && ar > 330 && ar < 2600 && (height > 30 || (slim > 2.2 && inHomes));
    let h = height;
    if (!h) h = farm ? 3.4 : apt ? 3.2 * (12 + Math.floor(r * 13)) : 3.2 * (ar < 70 ? 1 + Math.floor(r * 2) : ar < 160 ? 2 + Math.floor(r * 3) : ar < 420 ? 3 + Math.floor(r * 4) : ar < 1500 ? 4 + Math.floor(r * 7) : 3 + Math.floor(r * 4));
    const style = apt ? 1 : h > 28 || (ar > 420 && r2 > 0.45) ? 2 : 0;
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
    const commercial = !apt && !farm && (style === 2 || (front.length > 0 && front.some(e => e.gap < 5) && (!inHomes || r2 > 0.72)));
    let type = apt || farm ? "home" : commercial ? (r < 0.05 ? "store" : r > 0.955 && ar > 110 ? "sauna" : r2 < 0.55 ? "eat" : "office") : "home";
    c.buildings.push({ id, seed: r * 0.98 + 0.01, seed2: r2, poly: p, cx, cz, area: ar, h, style, shop: commercial, type, door, front, per, apt, farm: !!farm, fixed: false });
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
    if (!k) return;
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
    best.type = type;
    if (k !== "eat") best.fixed = true;
    if (type !== "home") best.shop = true;
  });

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
            if (!blocked(x2, z2, 0.5) && hash(q, side) < 0.75) cellAt(x2, z2)?.trees.push({ x: x2, z: z2, s: 0.8 + q * 0.5, kind: 1 });
          }
          const [x3, z3] = at(r.w / 2 + 1.9, 17);
          if (q < 0.16 && !blocked(x3, z3, 0.8)) cellAt(x3, z3).stops.push({ x: x3, z: z3, nx: uz, nz: -ux, ux, uz, w: r.w });
        } else {
          const [x, z] = at(r.w / 2 + 0.35);
          if (!blocked(x, z, 0.1)) {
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
