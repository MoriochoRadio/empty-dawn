import * as THREE from "three";
import { Builder, lowLeaf, hash, rgb, segPoint, pointInPoly } from "./util.js";
import { fetchTile, lonLatToTile, tileToLonLat, tileMeters, GRID } from "./tiles.js";
import { buildingMat, roadMat, landMat, waterMat, propMat, signMat, poolMat, glowMat } from "./materials.js";
import { signRect } from "./signs.js";

const VIEW = 300, DROP = 430;
const WALL = {
  0: ["#8d4a37", "#9a5a41", "#b98f6f", "#c9b79a", "#a9a294", "#7d5546", "#cfc6b4"],
  1: ["#d8d3c4", "#cfd2cb", "#e0d8c6", "#c9c3b2"],
  2: ["#8b9390", "#a7a59b", "#6f7c7c", "#b9b3a4", "#94887a"],
};
const WARM = [1, 0.62, 0.28], COOL = [0.62, 0.92, 0.95], SOFT = [1, 0.86, 0.66];
export const TYPE_NAME = {
  store: "편의점", mart: "마트", dept: "백화점", sauna: "찜질방", home: "집", eat: "식당", office: "사무실", pharm: "약국", school: "학교",
};

export class World {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.tiles = new Map();
    this.live = new Map();
    this.queue = [];
    this.error = null;
  }

  setRegion(lat, lon) {
    for (const c of this.live.values()) this.drop(c);
    this.live.clear();
    this.tiles.clear();
    this.queue = [];
    [this.ox, this.oy] = lonLatToTile(lon, lat);
    this.M = tileMeters(lat);
  }
  lonLat(x, z) {
    return tileToLonLat(this.ox + x / this.M, this.oy + z / this.M);
  }
  fromLonLat(lon, lat) {
    const [a, b] = lonLatToTile(lon, lat);
    return { x: (a - this.ox) * this.M, z: (b - this.oy) * this.M };
  }

  loadTile(tx, ty) {
    const key = `${tx}/${ty}`;
    let t = this.tiles.get(key);
    if (!t) {
      t = { key, tx, ty, data: null, tries: 0 };
      this.tiles.set(key, t);
      const go = () =>
        (t.promise = fetchTile(tx, ty, this.M).then(
          d => {
            t.data = d;
            t.offX = (tx - this.ox) * this.M;
            t.offZ = (ty - this.oy) * this.M;
            this.error = null;
          },
          e => {
            this.error = e;
            if (++t.tries < 6) setTimeout(go, 1500 * t.tries);
            else this.tiles.delete(key);
          }
        ));
      go();
    }
    return t;
  }

  /** 플레이어 둘레의 칸을 만들고 먼 칸을 치운다. budget 은 이번 화면에서 만들 칸 수. */
  update(px, pz, budget = 1) {
    const cs = this.M / GRID;
    const gx = this.ox * GRID + px / cs, gz = this.oy * GRID + pz / cs;
    const R = Math.ceil(VIEW / cs);
    const want = [];
    for (let j = Math.floor(gz) - R; j <= Math.floor(gz) + R; j++)
      for (let i = Math.floor(gx) - R; i <= Math.floor(gx) + R; i++) {
        const dx = Math.max(i - gx, 0, gx - i - 1), dz = Math.max(j - gz, 0, gz - j - 1);
        const d = Math.hypot(dx, dz) * cs;
        if (d < VIEW) want.push({ i, j, d });
      }
    want.sort((a, b) => a.d - b.d);
    let pending = 0;
    for (const w of want) {
      const tx = Math.floor(w.i / GRID), ty = Math.floor(w.j / GRID);
      const t = this.loadTile(tx, ty);
      if (!t.data) { pending++; continue; }
      const idx = (w.j - ty * GRID) * GRID + (w.i - tx * GRID);
      const cell = t.data.cells[idx];
      if (this.live.has(cell.key)) continue;
      if (budget-- > 0) this.live.set(cell.key, this.build(cell, t));
      else pending++;
    }
    for (const [k, c] of this.live) {
      const dx = Math.max(c.x0 - px, 0, px - c.x0 - cs), dz = Math.max(c.z0 - pz, 0, pz - c.z0 - cs);
      if (Math.hypot(dx, dz) > DROP) { this.drop(c); this.live.delete(k); }
    }
    this.pending = pending;
    return pending;
  }

  drop(c) {
    this.root.remove(c.group);
    c.group.traverse(o => o.geometry?.dispose());
  }

  build(cell, tile) {
    const X = cell.ix * cell.size, Z = cell.iy * cell.size;
    const group = new THREE.Group();
    const x0 = tile.offX + X, z0 = tile.offZ + Z;
    group.position.set(x0, 0, z0);
    const live = { key: cell.key, cell, tile, group, x0, z0, offX: tile.offX, offZ: tile.offZ, act: [], edges: [] };
    const P = new Builder();
    const glows = [], pools = [];
    const add = (g, m, order = 0) => {
      const mesh = new THREE.Mesh(g, m);
      mesh.renderOrder = order;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      return mesh;
    };
    const glow = (x, y, z, c, size, r = 0) => glows.push([x, y, z, c, size, r]);
    const pool = (x, z, rad, hue, r) => pools.push([x, z, rad, hue, r]);

    this.buildLand(cell, X, Z, add);
    this.buildRoads(cell, X, Z, add);
    this.buildBuildings(cell, X, Z, add, P, glow, pool, live);

    for (const c of cell.crossings) {
      const n = Math.floor((c.w - 1) / 1.0);
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 1.0, cx = c.x - X - c.dz * o, cz = c.z - Z + c.dx * o;
        const u = [c.dx * 2, c.dz * 2], v = [-c.dz * 0.26, c.dx * 0.26], y = 0.115;
        P.quad([cx - u[0] - v[0], y, cz - u[1] - v[1]], [cx - u[0] + v[0], y, cz - u[1] + v[1]], [cx + u[0] + v[0], y, cz + u[1] + v[1]], [cx + u[0] - v[0], y, cz + u[1] - v[1]], [0, 1, 0], rgb("#a9aca6"));
      }
      // 노란불만 깜빡이는 신호등
      const s = c.w / 2 + 1, sx = c.x - X - c.dz * s, sz = c.z - Z + c.dx * s;
      P.cyl(sx, 0, sz, 0.09, 0.07, 5.6, "#59605f", 0, 6);
      const ang = Math.atan2(c.dz, -c.dx) + Math.PI / 2;
      P.box(sx + c.dz * 1.6, 5.3, sz - c.dx * 1.6, 0.1, 0.1, 3.4, "#59605f", 0, Math.atan2(c.dz, -c.dx));
      P.box(sx + c.dz * 3, 5.0, sz - c.dx * 3, 1.3, 0.42, 0.25, "#23292a", 0, ang);
      P.box(sx + c.dz * 3 + c.dx * 0.14, 5.1, sz - c.dx * 3 + c.dz * 0.14, 0.24, 0.24, 0.03, "#ffb52e", 2.6, ang);
      glow(sx + c.dz * 3 + c.dx * 0.2, 5.2, sz - c.dx * 3 + c.dz * 0.2, [1, 0.66, 0.16], 1.3, 0.5);
    }
    for (const l of cell.lamps) {
      const x = l.x - X, z = l.z - Z, h = l.big ? 7.4 : 5.4, reach = l.big ? 1.9 : 0.9;
      if (l.big) P.cyl(x, 0, z, 0.1, 0.06, h, "#6a7472", 0, 6, false);
      const hx = x + l.dx * reach, hz = z + l.dz * reach, a = Math.atan2(-l.dz, l.dx);
      P.box(x + (l.dx * reach) / 2, h - 0.05, z + (l.dz * reach) / 2, reach, 0.07, 0.07, "#6a7472", 0, a);
      const c = l.hue ? COOL : WARM;
      P.box(hx, h - 0.16, hz, 0.62, 0.1, 0.26, l.hue ? "#cfeff2" : "#ffcf8c", 3, a);
      glow(hx, h - 0.2, hz, c, l.big ? 5.2 : 3.8, l.r);
      pool(hx, hz, l.big ? 9 : 6.5, l.hue, l.r);
    }
    for (const p of cell.poles) {
      const x = p.x - X, z = p.z - Z;
      P.cyl(x, 0, z, 0.17, 0.11, 8.6, "#7b7d77", 0, 7, false);
      const a = Math.atan2(-p.dz, p.dx);
      P.box(x, 7.7, z, 1.7, 0.09, 0.09, "#4d5150", 0, a);
      P.box(x, 7.1, z, 1.2, 0.08, 0.08, "#4d5150", 0, a);
      if (p.r > 0.7) P.cyl(x + p.dx * 0.42, 6.0, z + p.dz * 0.42, 0.26, 0.26, 0.85, "#868b88", 0, 8);
      P.box(x, 1.1, z, 0.36, 0.5, 0.36, p.r > 0.5 ? "#b99b3c" : "#7b7d77");
    }
    const wire = [];
    for (const [a, b] of cell.wires) for (const [o, y, sag] of [[0.8, 7.8, 0.5], [-0.8, 7.8, 0.6], [0.5, 7.2, 0.8], [-0.5, 7.2, 0.7]]) {
      let prev = null;
      for (let i = 0; i <= 7; i++) {
        const t = i / 7;
        const q = [a.x + (b.x - a.x) * t + a.dx * o - X, y - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t + a.dz * o - Z];
        if (prev) wire.push(...prev, ...q);
        prev = q;
      }
    }
    if (wire.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3));
      const m = new THREE.LineSegments(g, wireMat);
      group.add(m);
    }
    for (const t of cell.trees) {
      const x = t.x - X, z = t.z - Z, s = t.s, r = hash(Math.round(t.x), Math.round(t.z));
      const tint = t.kind === 1 ? ["#c39a3f", "#b88732", "#a9913f"] : t.kind === 2 ? ["#33473a", "#3d5341", "#2f4238"] : ["#5a6f4b", "#6d7d4f", "#4b6349"];
      const col = tint[Math.floor(r * 3)];
      if (t.kind === 2) {
        const h = (5 + r * 3) * s, lean = (r - 0.5) * 1.2;
        P.cyl(x, 0, z, 0.17 * s, 0.08 * s, h, "#6b4a38", 0, 5, false);
        for (let i = 0; i < 4; i++) P.leaf(x + Math.cos(i * 2.2 + r * 6) * (1.2 - i * 0.25) * s + lean * i * 0.1, h - (1.8 - i * 0.75) * s, z + Math.sin(i * 2.2 + r * 6) * (1.2 - i * 0.25) * s, (1.75 - i * 0.22) * s, col, r * 7 + i, 0.42, lowLeaf);
      } else {
        P.cyl(x, 0, z, 0.14 * s, 0.07 * s, 4 * s, "#54483c", 0, 6, false);
        const n = t.kind === 1 ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const a = i * 2.4 + r * 6, o = i ? 0.75 * s : 0;
          P.leaf(x + Math.cos(a) * o, (3.7 + i * 0.52) * s, z + Math.sin(a) * o, (i ? 1.05 : 1.45) * s, col, r * 9 + i);
        }
      }
    }
    for (const s of cell.stops) this.busStop(P, s, X, Z, glow, pool, live);
    for (const p of cell.props) this.prop(P, p, X, Z, glow, pool, live);
    for (const s of cell.subways) this.subway(P, s, X, Z, glow, pool, live, tile.data);

    if (!P.empty) add(P.geometry(), propMat);
    if (pools.length) {
      const pos = [], uv = [], dat = [];
      for (const [x, z, r, hue, k] of pools) for (const [a, b] of [[-1, -1], [1, 1], [1, -1], [-1, -1], [-1, 1], [1, 1]]) {
        pos.push(x + a * r, 0.14, z + b * r);
        uv.push(a, b);
        dat.push(x, z, hue, k);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
      g.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute("aData", new THREE.Float32BufferAttribute(dat, 4));
      add(g, poolMat, 5);
    }
    if (glows.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(glows.flatMap(q => q.slice(0, 3)), 3));
      g.setAttribute("color", new THREE.Float32BufferAttribute(glows.flatMap(q => q[3]), 3));
      g.setAttribute("aData", new THREE.Float32BufferAttribute(glows.flatMap(q => [q[4], q[5]]), 2));
      const m = new THREE.Points(g, glowMat);
      m.renderOrder = 6;
      group.add(m);
    }
    group.updateMatrixWorld(true);
    this.root.add(group);
    return live;
  }

  buildLand(cell, X, Z, add) {
    const C = { wood: rgb("#33463a"), grass: rgb("#5b6b4a"), park: rgb("#58694a"), sand: rgb("#b7a684"), farm: rgb("#7a7350") };
    const mk = (list, y, colored) => {
      const pos = [], col = [];
      for (const l of list) {
        const o = l.outer.map(p => new THREE.Vector2(p[0] - X, p[1] - Z)), hs = l.holes.map(h => h.map(p => new THREE.Vector2(p[0] - X, p[1] - Z)));
        const all = o.concat(...hs);
        for (const f of THREE.ShapeUtils.triangulateShape(o, hs)) for (const i of f) {
          pos.push(all[i].x, y, all[i].y);
          if (colored) col.push(...C[l.kind]);
        }
      }
      if (!pos.length) return null;
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
      if (colored) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
      return g;
    };
    const land = mk(cell.land, 0.018, true), water = mk(cell.water, 0.035);
    if (land) add(land, landMat);
    if (water) add(water, waterMat, 2);
  }

  buildRoads(cell, X, Z, add) {
    const pos = [], uv = [], dat = [];
    for (const q of cell.quads) {
      const h = q.w / 2, y = 0.03 + q.rank * 0.011;
      const v = (p, n, s) => [p[0] + n[0] * h * s - X, y, p[1] + n[1] * h * s - Z];
      const a = v(q.A, q.na, -1), b = v(q.A, q.na, 1), c = v(q.B, q.nb, 1), d = v(q.B, q.nb, -1);
      for (const [p, u, w] of [[a, -h, q.v0], [b, h, q.v0], [c, h, q.v1], [a, -h, q.v0], [c, h, q.v1], [d, -h, q.v1]]) {
        pos.push(...p);
        uv.push(u, w);
        dat.push(q.w, q.k);
      }
    }
    if (!pos.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
    g.setAttribute("aUv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("aData", new THREE.Float32BufferAttribute(dat, 2));
    add(g, roadMat);
  }

  buildBuildings(cell, X, Z, add, P, glow, pool, live) {
    const pos = [], nor = [], col = [], uv = [], dat = [];
    const S = { pos: [], nor: [], uv: [], lit: [] };
    const sign = (cx, cy, cz, dx, dz, nx, nz, w, h, rect, lit) => {
      const p = (s, t) => [cx + dx * s * w * 0.5, cy + (t * h) / 2, cz + dz * s * w * 0.5];
      // 앞에서 봤을 때 글자가 바로 보이는 방향
      const f = dx * nz - dz * nx > 0 ? 1 : -1;
      const u = s => (s * f > 0 ? rect[2] : rect[0]);
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) {
        S.pos.push(...p(s, t));
        S.nor.push(nx, 0, nz);
        S.uv.push(u(s), t > 0 ? rect[3] : rect[1]);
        S.lit.push(lit);
      }
    };
    for (const b of cell.buildings) {
      const pal = WALL[b.style];
      const wall = b.farm ? rgb("#cbbd9f") : rgb(pal[Math.floor(b.seed2 * pal.length)]);
      const poly = b.poly, n = poly.length;
      const put = (p, no, u, v, w, c = wall) => {
        pos.push(...p);
        nor.push(...no);
        col.push(...c);
        uv.push(u, v);
        dat.push(b.seed, b.h, b.style, w);
      };
      const ww = b.style === 0 ? 2.8 : b.style === 1 ? 3.8 : 1.7;
      for (let i = 0; i < n; i++) {
        const A = poly[i], B = poly[(i + 1) % n];
        const L = Math.hypot(B[0] - A[0], B[1] - A[1]);
        if (L < 0.05) continue;
        let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L;
        if (pointInPoly((A[0] + B[0]) / 2 + nx * 0.15, (A[1] + B[1]) / 2 + nz * 0.15, poly)) { nx = -nx; nz = -nz; }
        const isEnd = b.style === 1 && L < Math.sqrt(b.area) * 0.75;
        const k = isEnd ? 0 : Math.round(L / ww);
        const u0 = k ? i * 40 * ww : -5, u1 = k ? u0 + k * ww : -5;
        const a = [A[0] - X, 0, A[1] - Z], c = [B[0] - X, 0, B[1] - Z];
        const a2 = [a[0], b.h, a[2]], c2 = [c[0], b.h, c[2]], no = [nx, 0, nz];
        const shop = b.shop ? 1 : 0;
        const tri = (p, q, r, up, uq, ur, vp, vq, vr) => { put(p, no, up, vp, shop); put(q, no, uq, vq, shop); put(r, no, ur, vr, shop); };
        // 바깥이 앞면이 되게 감는 방향을 맞춘다.
        if ((c[0] - a[0]) * nz - (c[2] - a[2]) * nx > 0) { tri(a, c, c2, u0, u1, u1, 0, 0, b.h); tri(a, c2, a2, u0, u1, u0, 0, b.h, b.h); }
        else { tri(c, a, a2, u1, u0, u0, 0, 0, b.h); tri(c, a2, c2, u1, u0, u1, 0, b.h, b.h); }
        live.edges.push([A[0] + live.offX, A[1] + live.offZ, B[0] + live.offX, B[1] + live.offZ, nx, nz]);
        if (isEnd && b.h > 30 && L > 6) sign((a[0] + c[0]) / 2 + nx * 0.12, b.h - 6, (a[2] + c[2]) / 2 + nz * 0.12, (c[0] - a[0]) / L, (c[2] - a[2]) / L, nx, nz, 4.4, 2.75, signRect.number(Math.floor(b.seed2 * 12)), 0);
      }
      const roof = b.farm ? rgb("#6b7f8c") : b.style === 0 && b.seed2 < 0.5 ? rgb("#4e8061") : rgb("#8a8a82");
      const v2 = poly.map(p => new THREE.Vector2(p[0] - X, p[1] - Z));
      for (const f of THREE.ShapeUtils.triangulateShape(v2, [])) {
        const [p, q, r] = f.map(i => v2[i]);
        const up = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) < 0 ? [p, q, r] : [p, r, q];
        for (const w of up) put([w.x, b.h, w.y], [0, 1, 0], -5, 0, 0, roof);
      }
      const r = hash(b.id, 7), cx = b.cx - X, cz = b.cz - Z;
      if (b.style === 0 && !b.farm && b.area > 45 && pointInPoly(b.cx, b.cz, poly)) {
        if (r < 0.5) P.cyl(cx, b.h, cz, 0.8, 0.8, 1.5, r < 0.3 ? "#3d6f9c" : "#c9a53b", 0, 9);
        else if (b.area > 90) P.box(cx, b.h, cz, 3.2, 2.5, 2.8, "#b8ad98", 0, Math.atan2(-b.door.dz, b.door.dx));
      }
      this.doorAndSigns(b, X, Z, P, glow, pool, live, sign, r);
    }
    if (pos.length) {
      const g = new THREE.BufferGeometry();
      for (const [k, a, s] of [["position", pos, 3], ["normal", nor, 3], ["color", col, 3], ["aUv", uv, 2], ["aData", dat, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
      add(g, buildingMat);
    }
    if (S.pos.length) {
      const g = new THREE.BufferGeometry();
      for (const [k, a, s] of [["position", S.pos, 3], ["normal", S.nor, 3], ["aUv", S.uv, 2], ["aLit", S.lit, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, s));
      add(g, signMat);
    }
  }

  doorAndSigns(b, X, Z, P, glow, pool, live, sign, r) {
    const d = b.door, rot = Math.atan2(-d.dz, d.dx);
    // 문이 벽 끝에 붙지 않게 벽 길이 안에서 자리를 고른다.
    const slide = (b.seed2 - 0.5) * Math.max(0, d.L - 4);
    const x = d.x + d.dx * slide, z = d.z + d.dz * slide, lx = x - X, lz = z - Z;
    const special = ["store", "pharm", "mart", "dept", "sauna"].includes(b.type);
    const wide = special ? 2.4 : 1.15;
    const lit = special || r < 0.16;
    P.box(lx + d.nx * 0.05, 0, lz + d.nz * 0.05, wide + 0.3, 2.5, 0.12, "#3b423f", 0, rot);
    P.box(lx + d.nx * 0.12, 0.05, lz + d.nz * 0.12, wide, 2.28, 0.05, special ? "#dff3ea" : b.type === "home" ? "#6d5a49" : "#8aa09a", special ? 0.62 : lit ? 0.25 : 0, rot);
    if (special) for (const s of [-0.02, 0.02]) P.box(lx + d.nx * 0.16 + d.dx * s, 0.05, lz + d.nz * 0.16 + d.dz * s, 0.05, 2.28, 0.04, "#3b423f", 0, rot);
    if (lit) {
      if (!special) P.box(lx + d.nx * 0.3, 2.62, lz + d.nz * 0.3, 0.34, 0.12, 0.3, "#ffe0ac", 2.4, rot);
      glow(lx + d.nx * 0.5, 2.6, lz + d.nz * 0.5, special ? COOL : SOFT, special ? 3.2 : 2.4, 0);
      pool(lx + d.nx * 2, lz + d.nz * 2, special ? 6 : 3.6, special ? 1 : 2, 0);
    }
    live.act.push({ kind: "door", b, x: x + d.nx * 0.7 + live.offX, z: z + d.nz * 0.7 + live.offZ, nx: d.nx, nz: d.nz, r: 2.6 });
    if (!b.shop || b.farm) return;
    const edges = (b.front.length ? b.front : [d]).slice(0, 4);
    if (special && !edges.some(e => e.i === d.i)) edges.unshift(d);
    edges.forEach((e, k) => {
      const q = hash(b.id, k, "s"), own = e.i === d.i && special;
      const on = own ? 1 : q < 0.34 ? (q < 0.05 ? 1 + q * 10 : 0.95) : 0.05;
      const ex = e.x - X + e.nx * 0.2, ez = e.z - Z + e.nz * 0.2;
      const w = Math.min(e.L - 0.4, 6.4), off = own ? slide * (e.L > 8 ? 1 : 0) : 0;
      if (w > 2.2) {
        sign(ex + e.dx * off, 3.42, ez + e.dz * off, e.dx, e.dz, e.nx, e.nz, w, w / 8 + 0.12, own ? signRect.kind(b.type, b.seed2) : signRect.general(q * 1.7 % 1), on);
        P.box(ex + e.dx * off - e.nx * 0.12, 3.42 - (w / 8 + 0.24) / 2, ez + e.dz * off - e.nz * 0.12, w + 0.12, w / 8 + 0.24, 0.16, "#4a4f4c", 0, Math.atan2(-e.dz, e.dx));
      }
      if (b.h > 6 && e.L > 4 && q > 0.3) {
        const s = (q > 0.65 ? 1 : -1) * (e.L / 2 - 0.35), H = 2.7;
        const vx = e.x - X + e.dx * s + e.nx * 0.62, vz = e.z - Z + e.dz * s + e.nz * 0.62, y = 5.6 + (q * 13) % 1.2;
        const rect = signRect.vertical((q * 7.3) % 1), vl = q < 0.62 ? (q > 0.57 ? 1.5 : 0.95) : 0.05;
        for (const t of [1, -1]) sign(vx + e.dx * 0.1 * t, y, vz + e.dz * 0.1 * t, e.nx, e.nz, e.dx * t, e.dz * t, 0.72, H, rect, vl);
        P.box(vx, y - H / 2 - 0.05, vz, 0.78, H + 0.1, 0.16, "#4a4f4c", 0, Math.atan2(-e.nz, e.nx));
        if (vl > 0.5) glow(vx, y, vz, SOFT, 3, 0);
      }
      // 실외기
      if (b.style === 0 && b.h > 5) for (let f = 1; f < Math.min(4, b.h / 3.2); f++) if (hash(b.id, k, f) < 0.4) P.box(e.x - X + e.dx * e.L * 0.28 + e.nx * 0.25, f * 3.2 + 0.25, e.z - Z + e.dz * e.L * 0.28 + e.nz * 0.25, 0.85, 0.65, 0.38, "#c8cac2", 0, Math.atan2(-e.dz, e.dx));
    });
  }

  busStop(P, s, X, Z, glow, pool, live) {
    const x = s.x - X, z = s.z - Z, rot = Math.atan2(-s.uz, s.ux);
    const at = (a, b) => [x + s.ux * a - s.nx * b, z + s.uz * a - s.nz * b];
    for (const a of [-2, 2]) { const [px, pz] = at(a, 0.5); P.cyl(px, 0, pz, 0.05, 0.05, 2.5, "#56625f", 0, 6); }
    const [rx, rz] = at(0, 0.1); P.box(rx, 2.5, rz, 4.6, 0.12, 1.7, "#3e6a63", 0, rot);
    const [gx, gz] = at(0, 0.75); P.box(gx, 0.4, gz, 4, 1.8, 0.05, "#9fb8b3", 0.12, rot);
    const [bx, bz] = at(0, 0.35); P.box(bx, 0.42, bz, 3, 0.08, 0.42, "#8a6a48", 0, rot);
    for (const a of [-1.2, 1.2]) { const [px, pz] = at(a, 0.35); P.box(px, 0, pz, 0.08, 0.42, 0.36, "#56625f", 0, rot); }
    const [lx, lz] = at(0, 0.1); P.box(lx, 2.42, lz, 3, 0.06, 0.16, "#e8fbff", 2.6, rot);
    glow(lx, 2.35, lz, COOL, 4.4, 0);
    pool(lx, lz, 5, 1, 0);
    const [sx, sz] = at(-2.9, 0); P.cyl(sx, 0, sz, 0.04, 0.04, 2.9, "#56625f", 0, 6); P.box(sx, 2.3, sz, 0.55, 0.65, 0.05, "#2f7d6b", 0.6, rot + Math.PI / 2);
    live.act.push({ kind: "stop", x: s.x + live.offX, z: s.z + live.offZ, nx: s.nx, nz: s.nz, ux: s.ux, uz: s.uz, w: s.w, r: 3.2 });
  }

  prop(P, p, X, Z, glow, pool, live) {
    const x = p.x - X, z = p.z - Z, rot = Math.atan2(p.nx, p.nz);
    const f = (a, b) => [x + p.nz * a + p.nx * b, z - p.nx * a + p.nz * b];
    const act = (kind, r = 2) => live.act.push({ kind, p, x: p.x + live.offX + p.nx * 0.5, z: p.z + live.offZ + p.nz * 0.5, nx: p.nx, nz: p.nz, r, id: `${kind}${Math.round(p.r * 1e6)}` });
    if (p.kind === "vending") {
      const col = ["#b8372d", "#2d6fa8", "#e8e4d6"][Math.floor(p.r * 3)];
      P.box(x, 0, z, 1.05, 1.9, 0.75, col, 0, rot);
      const [gx, gz] = f(-0.08, 0.38); P.box(gx, 0.85, gz, 0.78, 0.92, 0.03, "#e6f6ef", 1.7, rot);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const [cx, cz] = f(-0.38 + i * 0.2, 0.42); P.cyl(cx, 0.93 + j * 0.42, cz, 0.05, 0.05, 0.2, ["#c8452c", "#e7b23c", "#3f8f6b", "#3c6ea3"][(i + j) % 4], 0.6, 6); }
      const [bx, bz] = f(0, 0.4); P.box(bx, 0.3, bz, 0.6, 0.22, 0.03, "#1f2423", 0, rot);
      const [lx, lz] = f(0, 0.7); glow(lx, 1.3, lz, SOFT, 3.6, 0); const [qx, qz] = f(0, 1.4); pool(qx, qz, 4, 2, 0);
      act("vending");
    } else if (p.kind === "phone") {
      for (const [a, b] of [[-0.45, -0.45], [0.45, -0.45], [-0.45, 0.45], [0.45, 0.45]]) { const [cx, cz] = f(a, b); P.box(cx, 0, cz, 0.07, 2.25, 0.07, "#c9d3cf", 0, rot); }
      P.box(x, 2.25, z, 1.05, 0.2, 1.05, "#2f7d6b", 0, rot);
      const [lx, lz] = f(0, 0); P.box(lx, 2.18, lz, 0.6, 0.05, 0.6, "#fff0cf", 2.6, rot);
      const [tx, tz] = f(0, -0.36); P.box(tx, 1.0, tz, 0.4, 0.62, 0.18, "#8ea0a0", 0, rot); P.box(tx, 1.55, tz, 0.5, 0.1, 0.24, "#40504f", 0, rot);
      glow(lx, 2.0, lz, SOFT, 3.4, 0); pool(lx, lz, 4.2, 2, 0);
      act("phone", 2.2);
    } else if (p.kind === "bike") {
      for (const a of [-0.52, 0.52]) { const [cx, cz] = f(a, 0); for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; const [wx, wz] = f(a + Math.cos(t) * 0.32, 0); P.box(wx, 0.3 + Math.sin(t) * 0.32, wz, 0.1, 0.05, 0.05, "#2a2e2d", 0, rot); } void cx; void cz; }
      const [bx, bz] = f(0, 0); P.box(bx, 0.52, bz, 0.9, 0.06, 0.06, "#4f9d74", 0, rot); P.box(bx, 0.72, bz, 0.62, 0.05, 0.05, "#4f9d74", 0, rot);
      const [sx, sz] = f(-0.3, 0); P.box(sx, 0.86, sz, 0.28, 0.07, 0.16, "#2a2e2d", 0, rot); P.box(sx, 0.4, sz, 0.05, 0.48, 0.05, "#4f9d74", 0, rot);
      const [hx, hz] = f(0.46, 0); P.box(hx, 0.4, hz, 0.05, 0.62, 0.05, "#4f9d74", 0, rot); P.box(hx, 0.98, hz, 0.05, 0.05, 0.5, "#2a2e2d", 0, rot); const [kx, kz] = f(0.66, 0); P.box(kx, 0.66, kz, 0.3, 0.24, 0.32, "#c9d3cf", 0, rot);
      act("bike", 2.2);
    } else {
      for (let i = 0; i < 3; i++) { const q = hash(p.r, i), [cx, cz] = f(-0.5 + i * 0.5, 0); if (q < 0.4) P.cyl(cx, 0, cz, 0.24, 0.19, 0.36, "#8d5a3c", 0, 8), P.blob(cx, 0.6, cz, 0.28, 0.3, 0.28, "#55704b", 0, 0.2, q * 9); else P.box(cx, 0, cz, 0.42, 0.28 + q * 0.3, 0.34, ["#a5824f", "#8f9a94", "#3d6f9c"][i], 0, rot + q); }
    }
  }

  subway(P, s, X, Z, glow, pool, live, data) {
    const road = data.nearRoad(s.x, s.z);
    let nx = 0, nz = 1;
    if (road) { const l = Math.hypot(road.x - s.x, road.z - s.z) || 1; nx = (road.x - s.x) / l; nz = (road.z - s.z) / l; }
    const x = s.x - X, z = s.z - Z, rot = Math.atan2(nx, nz);
    const f = (a, b) => [x + nz * a + nx * b, z - nx * a + nz * b];
    for (const a of [-1.5, 1.5]) { const [cx, cz] = f(a, -1.5); P.box(cx, 0, cz, 0.2, 2.8, 4.4, "#8b9490", 0, rot); }
    const [rx, rz] = f(0, -1.4); P.box(rx, 2.8, rz, 3.7, 0.2, 5, "#4d5b58", 0, rot);
    const [ix, iz] = f(0, -3.6); P.box(ix, 0, iz, 3, 2.8, 0.1, "#0d1214", 0, rot);
    for (let i = 0; i < 6; i++) { const [cx, cz] = f(0, 0.4 - i * 0.6); P.box(cx, 0.02, cz, 2.8, 0.05, 0.5, i % 2 ? "#6b7370" : "#7d8683", 0.05, rot); }
    const [lx, lz] = f(0, -0.6); P.box(lx, 2.7, lz, 0.2, 0.06, 2.4, "#eafcff", 2.8, rot); glow(lx, 2.5, lz, COOL, 5.5, 0);
    const [bx, bz] = f(0, 1.05); P.box(bx, 2.55, bz, 3.4, 0.62, 0.14, "#1f5c4d", 0.5, rot);
    const [px, pz] = f(0, 2); pool(px, pz, 6, 1, 0);
    live.act.push({ kind: "subway", name: s.name, x: s.x + live.offX + nx * 1.4, z: s.z + live.offZ + nz * 1.4, nx, nz, r: 3 });
  }

  /** 벽을 뚫지 않게 밀어낸다. */
  collide(p, rad = 0.45) {
    for (let k = 0; k < 2; k++) for (const c of this.live.values()) {
      const s = c.cell.size;
      if (p.x < c.x0 - 60 || p.z < c.z0 - 60 || p.x > c.x0 + s + 60 || p.z > c.z0 + s + 60) continue;
      for (const e of c.edges) {
        if ((p.x < e[0] - 1 && p.x < e[2] - 1) || (p.x > e[0] + 1 && p.x > e[2] + 1) || (p.z < e[1] - 1 && p.z < e[3] - 1) || (p.z > e[1] + 1 && p.z > e[3] + 1)) continue;
        const h = segPoint(p.x, p.z, e[0], e[1], e[2], e[3]);
        if (h.d < rad) {
          const side = (p.x - h.x) * e[4] + (p.z - h.z) * e[5];
          if (h.t > 0 && h.t < 1) { const push = side >= -0.3 ? rad - side : 0; p.x += e[4] * push; p.z += e[5] * push; }
          else { const l = h.d || 1; p.x += ((p.x - h.x) / l) * (rad - h.d); p.z += ((p.z - h.z) / l) * (rad - h.d); }
        }
      }
    }
  }

  cellsNear(x, z, r) {
    return [...this.live.values()].filter(c => x > c.x0 - r && z > c.z0 - r && x < c.x0 + c.cell.size + r && z < c.z0 + c.cell.size + r);
  }
  inside(x, z) {
    return this.cellsNear(x, z, 60).some(c => c.cell.buildings.some(b => pointInPoly(x - c.offX, z - c.offZ, b.poly)));
  }
  onWater(x, z) {
    return this.cellsNear(x, z, 0).some(c => c.cell.water.some(w => pointInPoly(x - c.offX, z - c.offZ, w.outer) && !w.holes.some(h => pointInPoly(x - c.offX, z - c.offZ, h))));
  }
  /** (x,z) 둘레에서 걸을 수 있는 길 위의 점. near~far 사이 거리에서 고른다. */
  roadPoint(x, z, near = 0, far = 300, pick = 0, wide = 0) {
    const out = [];
    for (const c of this.cellsNear(x, z, far)) for (const s of c.cell.segs) {
      if (s.cls === "rail" || s.cls === "motorway" || s.cls === "trunk" || s.w < wide) continue;
      const h = segPoint(x, z, s.ax + c.offX, s.az + c.offZ, s.bx + c.offX, s.bz + c.offZ);
      const L = Math.hypot(s.bx - s.ax, s.bz - s.az) || 1;
      const cand = near ? { x: (s.ax + s.bx) / 2 + c.offX, z: (s.az + s.bz) / 2 + c.offZ } : h;
      const d = Math.hypot(cand.x - x, cand.z - z);
      if (d >= near && d <= far) out.push({ x: cand.x, z: cand.z, d, w: s.w, ux: (s.bx - s.ax) / L, uz: (s.bz - s.az) / L });
    }
    if (!out.length) return null;
    out.sort((a, b) => a.d - b.d);
    return out[Math.min(out.length - 1, Math.floor(pick * out.length))];
  }
  /** 한 방향으로 얼마나 트여 있는지 잰다. */
  clear(x, z, ux, uz, max = 90) {
    for (let d = 2; d < max; d += 2) if (this.inside(x + ux * d, z + uz * d)) return d;
    return max;
  }
  /** 시작할 자리: 가까우면서 길 양쪽이 트인 곳. 바라볼 방향도 함께 준다. */
  startPoint(x, z) {
    const cand = [];
    for (const wide of [6, 4, 0]) {
      for (let i = 0; i < 24; i++) { const p = this.roadPoint(x, z, i ? 4 : 0, 60 + i * 5, i / 30, wide); if (p && !this.inside(p.x, p.z)) cand.push(p); }
      if (cand.length > 3) break;
    }
    let best = null;
    for (const p of cand) for (const s of [1, -1]) {
      const v = this.clear(p.x, p.z, p.ux * s, p.uz * s), score = v * 1.3 - p.d * 0.5 + (p.w > 5 && p.w < 12 ? 15 : 0);
      if (!best || score > best.score) best = { ...p, yaw: Math.atan2(-p.ux * s, -p.uz * s), score };
    }
    return best;
  }
  placeName(x, z) {
    let name = "", bd = 1e9, street = "", sd = 26;
    for (const t of this.tiles.values()) {
      if (!t.data) continue;
      const lx = x - t.offX, lz = z - t.offZ;
      for (const p of t.data.places) {
        const d = Math.hypot(p.x - lx, p.z - lz) + ({ city: 2500, town: 900, state: 1e6, province: 1e6, country: 1e7 }[p.cls] || 0);
        if (d < bd) { bd = d; name = p.name; }
      }
      if (lx < -40 || lz < -40 || lx > this.M + 40 || lz > this.M + 40) continue;
      for (const s of t.data.streets) for (let i = 0; i < s.line.length - 1; i++) {
        const h = segPoint(lx, lz, ...s.line[i], ...s.line[i + 1]);
        if (h.d < sd) { sd = h.d; street = s.name; }
      }
    }
    return { name, street };
  }
}

const wireMat = new THREE.LineBasicMaterial({ color: 0x2b3334, transparent: true, opacity: 0.5, depthWrite: false });
