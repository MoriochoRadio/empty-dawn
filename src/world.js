import * as THREE from "three";
import { segPoint, pointInPoly } from "./util.js";
import { pushOut } from "./kit/posts.js";
import { fetchTile, lonLatToTile, tileToLonLat, tileMeters, GRID } from "./tiles.js";
import { buildCell, dropCell } from "./kit/city.js";
import { Lamps } from "./kit/light.js";

const VIEW = 300, DROP = 430, NEAR = 78;
export const TYPE_NAME = {
  store: "편의점", mart: "마트", dept: "백화점", sauna: "찜질방", home: "집", eat: "식당", office: "사무실", pharm: "약국", school: "학교",
};

export class World {
  constructor(scene) {
    this.root = new THREE.Group();
    scene.add(this.root);
    this.tiles = new Map();
    this.live = new Map();
    this.jobs = new Map();
    this.lamps = new Lamps();
    this.dyn = [];
    this.error = null;
    /** 칸에 속하지 않는 벽. 내 차처럼 옮겨 다니는 것 */
    this.extra = { edges: [] };
  }

  setRegion(lat, lon) {
    for (const c of this.live.values()) this.drop(c);
    this.live.clear();
    for (const j of this.jobs.values()) j.return();
    this.jobs.clear();
    this.tiles.clear();
    this.dirty = true;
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
            d.offX = t.offX; d.offZ = t.offZ;
            this.error = null;
          },
          e => {
            this.error = /[가-힣]/.test(e.message) ? e : new Error("지도를 받지 못했습니다.");
            if (++t.tries < 6) setTimeout(go, 1500 * t.tries);
            else this.tiles.delete(key);
          }
        ));
      go();
    }
    return t;
  }

  /** 플레이어 둘레의 칸을 만들고 먼 칸을 치운다. ms 는 이번 화면에서 쓸 시간. */
  update(px, pz, ms = 5) {
    const end = performance.now() + ms;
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
      if (performance.now() > end) { pending++; continue; }
      let j = this.jobs.get(cell.key);
      if (!j) this.jobs.set(cell.key, (j = buildCell(cell, t.data)));
      let r;
      do r = j.next(); while (!r.done && performance.now() < end);
      if (r.done) { this.jobs.delete(cell.key); if (!r.value) continue; this.live.set(cell.key, r.value); this.root.add(r.value.group); this.dirty = true; }
      else pending++;
    }
    for (const [k, c] of this.live) {
      const dx = Math.max(c.x0 - px, 0, px - c.x0 - cs), dz = Math.max(c.z0 - pz, 0, pz - c.z0 - cs);
      if (Math.hypot(dx, dz) > DROP) { this.drop(c); this.live.delete(k); this.dirty = true; }
      else { const e = this.eye, ex = e ? Math.max(c.x0 - e.x, 0, e.x - c.x0 - cs) : dx, ez = e ? Math.max(c.z0 - e.z, 0, e.z - c.z0 - cs) : dz; c.near.visible = Math.min(Math.hypot(dx, dz), Math.hypot(ex, ez)) < NEAR || c === this.keep; c.lod?.(px - c.group.position.x, pz - c.group.position.z); }
    }
    if (this.dirty || Math.hypot(px - this.lamps.x, pz - this.lamps.z) > 18) { this.dirty = false; this.lamps.set([...this.live.values()].flatMap(c => c.lamps).concat(this.dyn), px, pz); }
    this.pending = pending;
    return pending;
  }

  drop(c) {
    this.root.remove(c.group);
    dropCell(c);
  }

  /** 벽을 뚫지 않게 밀어낸다. */
  collide(p, rad = 0.45, post = 0.28) {
    // 기둥에 밀려 벽을 넘는 일이 없도록, 건물 안으로 밀리면 되돌린다.
    const x0 = p.x, z0 = p.z; let hit = false; for (const c of this.cellsNear(p.x, p.z, 6)) if (pushOut(p, c.cell, c.tile, post)) hit = true;
    if (hit && this.inside(p.x, p.z)) { p.x = x0; p.z = z0; }
    for (let k = 0; k < 2; k++) for (const c of [...this.live.values(), this.extra]) {
      const s = c.cell?.size;
      if (c.cell && (p.x < c.x0 - 60 || p.z < c.z0 - 60 || p.x > c.x0 + s + 60 || p.z > c.z0 + s + 60)) continue;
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
  /** 둘레 r 안에 벽, 차, 나무, 정류장 같은 것이 없는 빈자리인지 본다. */
  free(x, z, r) {
    if (this.inside(x, z)) return false;
    for (const c of this.cellsNear(x, z, r + 6)) {
      for (const e of c.edges) if (segPoint(x, z, e[0], e[1], e[2], e[3]).d < r) return false;
      for (const t of c.cell.trees) if (Math.hypot(t.x + c.offX - x, t.z + c.offZ - z) < r + 0.5) return false;
      for (const a of c.act) if (a.kind !== "door" && Math.hypot(a.x - x, a.z - z) < r + (a.kind === "subway" || a.kind === "stop" ? 4.5 : 1)) return false;
    }
    return true;
  }
  /** 두 점 사이를 나무가 가리는지 본다. */
  leafy(ax, az, bx, bz, w = 2.6) {
    for (const c of this.cellsNear((ax + bx) / 2, (az + bz) / 2, 60)) for (const t of c.cell.trees) { const h = segPoint(t.x + c.offX, t.z + c.offZ, ax, az, bx, bz); if (h.d < w) return true; }
    return false;
  }
  /** 풀밭이나 숲인지 */
  green(x, z) {
    if (this.inside(x, z)) return false;
    return this.cellsNear(x, z, 0).some(c => { const a = x - c.offX, b = z - c.offZ, r = c.tile.nearRoad(a, b); if (r && r.gap < 0.6) return false; return c.cell.land.some(l => ["wood", "park", "grass"].includes(l.kind) && pointInPoly(a, b, l.outer) && !l.holes.some(h => pointInPoly(a, b, h))) || c.tile.wild(a, b) > 0.6; });
  }
  onWater(x, z) {
    return this.cellsNear(x, z, 0).some(c => c.cell.water.some(w => pointInPoly(x - c.offX, z - c.offZ, w.outer) && !w.holes.some(h => pointInPoly(x - c.offX, z - c.offZ, h))));
  }
  /** 한 방향으로 바다까지 얼마나 먼지. 130m 안에 없으면 200 */
  seaToward(x, z, ux, uz) {
    for (const d of [4, 14, 28, 46, 70, 100, 130]) { const a = x + ux * d, b = z + uz * d; if (this.cellsNear(a, b, 0).some(c => c.cell.water.some(w => w.sea && pointInPoly(a - c.offX, b - c.offZ, w.outer)))) return d; }
    return 200;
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

