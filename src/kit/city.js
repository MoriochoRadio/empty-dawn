import * as THREE from "three";
import { LOOSE } from "./loose.js";
import { Builder, hash, rgb, pointInPoly, rng } from "../util.js";
import { L, TOP, solidMat, solidBld, signMat, glassMat } from "./core.js";
import { wallMat } from "./wall.js";
import { groundMat, markMat, waterMat, tideMat, landMat, bakeField, bakeShore, shoreUV, freeField, kerbs } from "./ground.js";
import { Placer } from "./models.js";
import { plant } from "./tree.js";
import { parkCars, carMat, GONE } from "./car.js";
import { U, glowMat } from "../materials.js";
import { signRect } from "../signs.js";
import { stationSign, busSign, adPanel, lotSign } from "./board.js";
import { cafeStreet } from "./cafe.js";
import { realSigns, nameSigns, signW, LOOK } from "./real.js";
import { hanok, hanokBag, hanokGeo, hanokMat } from "./hanok.js";

const WARM = [1, 0.5, 0.2], LED = [0.82, 0.94, 1], SOFT = [1, 0.74, 0.42], SPECIAL = ["store", "pharm", "mart", "dept", "sauna"];
export const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const F32 = (a, n) => new THREE.Float32BufferAttribute(a, n);
/** 거리를 그리는 데 쓰는 셰이더. 여는 동안 먼저 만들기 시작한다. */
export const CITYMATS = [[carMat, "i"], [groundMat, "m"], [wallMat, "m"], [waterMat, "m"], [solidMat, "mic"], [solidBld, "m"], [landMat, "m"], [markMat, "m"], [signMat, "m"], [glassMat, "m"], [glowMat, "p"]];
export const wireMat = new THREE.LineBasicMaterial({ color: 0x0b0d0d, transparent: true, opacity: 0.8 });
// 전깃줄은 늘 1픽셀이라 멀수록 옅게 해야 지평선에 검은 띠로 뭉치지 않는다.
wireMat.onBeforeCompile = s => { if (TOP.on) return; s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vFar;").replace("#include <project_vertex>", "#include <project_vertex>\nvFar=-mvPosition.z;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vFar;").replace("#include <opaque_fragment>", "diffuseColor.a*=min(1.,20./max(vFar,1.))*exp(-vFar/170.);\n#include <opaque_fragment>"); };
// 벽 재질: [재질 번호, 색조]
const VILLA = [[L.brick, [1.25, 1.12, 1.05]], [L.brick, [1.5, 1.15, 0.95]], [L.brick, [1.05, 0.95, 0.92]], [L.orangebrick, [0.72, 0.62, 0.55]], [L.darkbrick, [1.9, 1.75, 1.6]], [L.tile, [0.82, 0.8, 0.74]], [L.paint, [0.95, 0.88, 0.72]], [L.brick, [1.7, 1.45, 1.2]], [L.concrete, [1.1, 1.08, 1.02]]];
const OFFICE = [[L.tile, [0.72, 0.72, 0.68]], [L.granite, [2.6, 2.5, 2.35]], [L.ribbed, [3.2, 3.3, 3.4]], [L.concrete, [0.9, 0.92, 0.92]], [L.granite, [1.4, 1.42, 1.5]], [L.brick, [0.9, 0.82, 0.8]]];
const APT = [[1.0, 0.96, 0.88], [0.92, 0.94, 0.93], [1.02, 0.95, 0.84]];

/** 칸 하나를 짓는다. 한 단계가 끝날 때마다 쉬어 가며(yield) 화면이 끊기지 않게 한다. */
export function* buildCell(cell, tile, o = {}) {
  const st = {};
  try { const c = yield* build(cell, tile, o, st); st.ok = 1; return c; } finally { if (!st.ok) freeField(st.f); }
}
function* build(cell, tile, o, st) {
  const S = cell.size, X = cell.ix * S, Z = cell.iy * S, x0 = tile.offX + X, z0 = tile.offZ + Z, group = new THREE.Group(), near = new THREE.Group(); group.position.set(x0, 0, z0); group.add(near);
  const c = { key: cell.key, cell, tile, group, near, x0, z0, offX: tile.offX, offZ: tile.offZ, act: [], edges: [], lamps: [], pickable: [] };
  const P = new Builder(), D = new Builder(), Gl = (P.glass = new Builder()), I = new Placer(), J = new Placer(), glows = [], maxH = o.maxH || 1e9;
  const add = (g, m, { to = group, order = 0, cast = true, recv = true, layer = 0 } = {}) => { const q = new THREE.Mesh(g, m); q.renderOrder = order; q.castShadow = cast; q.receiveShadow = recv; q.matrixAutoUpdate = false; q.updateMatrix(); if (layer) q.layers.set(layer); to.add(q); return q; };
  const lamp = (x, y, z, col, k, r, f = 0, size = 0) => { c.lamps.push([x + x0, y, z + z0, col[0] * k, col[1] * k, col[2] * k, r, f]); if (size) glows.push([x, y, z, col, size, f % 1]); };

  U.uLeaf.value = tile.south ? 0.12 : 1;
  // 바닥과 길
  const f = (st.f = bakeField(cell, tile)), ly = f ? f.layer : -1, half = 0.5 / 256, us = p => half + (p / S) * (1 - 2 * half); c.field = f;
  { const g = new THREE.BufferGeometry(); g.setAttribute("position", F32([0, 0, 0, 0, 0, S, S, 0, S, S, 0, 0], 3)); g.setAttribute("normal", F32([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute("aS", F32([us(0), us(0), ly, us(0), us(S), ly, us(S), us(S), ly, us(S), us(0), ly], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); add(g, groundMat, { cast: false, layer: 1 }); }
  yield;
  const mk = { pos: [], uv: [], dat: [], s: [] };
  const mark = (q, uv, dat) => { for (const i of [0, 1, 2, 0, 2, 3]) { mk.pos.push(q[i][0], 0.004, q[i][1]); mk.uv.push(...uv[i]); mk.dat.push(...dat); mk.s.push(us(q[i][0]), us(q[i][1]), ly); } };
  for (const q of cell.quads) if (q.k >= 1 && q.w > 9) { const h = q.w / 2, v = (p, n, s) => [p[0] + n[0] * h * s - X, p[1] + n[1] * h * s - Z]; mark([v(q.A, q.na, -1), v(q.A, q.na, 1), v(q.B, q.nb, 1), v(q.B, q.nb, -1)], [[-h, q.v0], [h, q.v0], [h, q.v1], [-h, q.v1]], [q.w, q.k, 0, 0]); }
  for (const r of cell.crossings) { const h = r.w / 2 - 0.6, x = r.x - X, z = r.z - Z, nx = -r.dz, nz = r.dx, at = (a, b) => [x + nx * a + r.dx * b, z + nz * a + r.dz * b]; mark([at(-h, -1.9), at(h, -1.9), at(h, 1.9), at(-h, 1.9)], [[-h, 0], [h, 0], [h, 1], [-h, 1]], [r.w, 9, 0, 0]); mark([at(-h, 4.6), at(0, 4.6), at(0, 5), at(-h, 5)], [[0, 0], [1, 0], [1, 1], [0, 1]], [r.w, 10, 0, 0]); }
  if (mk.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", F32(mk.pos, 3)); g.setAttribute("normal", F32(mk.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("aUv", F32(mk.uv, 2)); g.setAttribute("aData", F32(mk.dat, 4)); g.setAttribute("aS", F32(mk.s, 3)); add(g, markMat, { cast: false, order: 1, layer: 1 }); }
  if (f) { P.m(L.concrete, 0.9); kerbs(f, P); P.m(); }
  land(cell, X, Z, add, tile, ly, f); yield;

  // 건물
  const W = { pos: [], nor: [], col: [], uv: [], dat: [], wall: [] }, G = { pos: [], nor: [], uv: [], lit: [] }, HB = hanokBag();
  const sign = (cx, cy, cz, dx, dz, nx, nz, w, h, rect, lit) => { const fl = dx * nz - dz * nx > 0 ? 1 : -1, u = s => (s * fl > 0 ? rect[2] : rect[0]); for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { G.pos.push(cx + dx * s * w * 0.5, cy + (t * h) / 2, cz + dz * s * w * 0.5); G.nor.push(nx, 0, nz); G.uv.push(u(s), t > 0 ? rect[3] : rect[1]); G.lit.push(lit); } };
  const real = realSigns(o.top); let n = 0;
  const top = o.top, BP = top ? new Builder() : P, BD = top ? new Builder() : D, lampB = top ? (x, y, z, col, k, r, f = 0) => { c.houseLamps.push([x + x0, y, z + z0, col[0] * k, col[1] * k, col[2] * k, r, f]); } : lamp, signB = top ? (...a) => { if (a[10] > 0.05) { const q = hash(Math.round(a[0] * 3), Math.round(a[2] * 3), "on") < 0.24; a[10] = q ? Math.min(a[10], 1.15) : -Math.min(a[10], 1.15); } sign(...a); } : sign; if (top) { BP.glass = Gl; c.houseLamps = []; }
  for (const b of cell.buildings) { building(b, { real, HB, X, Z, W, P: BP, D: BD, I: J, sign: signB, lamp: lampB, c, maxH, o, bare: o.bare }); if (++n % 14 === 0) yield; }
  if (W.pos.length) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", W.pos, 3], ["normal", W.nor, 3], ["color", W.col, 3], ["aUv", W.uv, 2], ["aData", W.dat, 4], ["aWall", W.wall, 3]]) g.setAttribute(k, F32(a, s)); c.walls = add(g, wallMat); }
  if (HB.pos.length) add(hanokGeo(HB), hanokMat);
  if (G.pos.length) { const g = new THREE.BufferGeometry(); for (const [k, a, s] of [["position", G.pos, 3], ["normal", G.nor, 3], ["aUv", G.uv, 2], ["aLit", G.lit, 1]]) g.setAttribute(k, F32(a, s)); add(g, signMat, { cast: false }); }
  real.finish(add, c);
  yield;

  // 길가
  for (const r of cell.crossings) {
    const s = r.w / 2 + 1, x = r.x - X - r.dz * s, z = r.z - Z + r.dx * s, ux = r.dz, uz = -r.dx, ang = Math.atan2(-uz, ux); P.m(-1, 0.45); P.cyl(x, 0, z, 0.15, 0.15, 0.5, "#5b6262", 0, 10); P.cyl(x, 0, z, 0.095, 0.075, 6.2, "#6d7575", 0, 10); P.box(x + ux * 2, 5.72, z + uz * 2, 4, 0.1, 0.1, "#6d7575", 0, ang);
    const hx = x + ux * 3.2, hz = z + uz * 3.2, face = Math.atan2(r.dx, r.dz); P.box(hx, 5.28, hz, 1.28, 0.4, 0.2, "#15191a", 0, face); for (let k = 0; k < 3; k++) { const a = (k - 1) * 0.38, px = hx + Math.cos(face) * a + r.dx * 0.12, pz = hz - Math.sin(face) * a + r.dz * 0.12; P.box(px + r.dx * 0.06, 5.6, pz + r.dz * 0.06, 0.3, 0.03, 0.16, "#15191a", 0, face); D.m(-1, 0.3); D.blob(px, 5.48, pz, 0.12, 0.12, 0.04, k === 1 ? "#ffab2e" : k ? "#0d2a1a" : "#2a0d0a", k === 1 ? 2.2 : 0); }
    lamp(hx + r.dx * 0.5, 5.3, hz + r.dz * 0.5, [1, 0.6, 0.12], 9, 11, 2.5, 1.3); P.box(x + r.dx * 0.16, 2.4, z + r.dz * 0.16, 0.34, 0.72, 0.2, "#15191a", 0, face);
  }
  for (const l of cell.lamps) {
    const x = l.x - X, z = l.z - Z, h = l.big ? 7.8 : 5.6, reach = l.big ? 1.8 : 0.85, a = Math.atan2(-l.dz, l.dx), hx = x + l.dx * reach, hz = z + l.dz * reach, led = l.big ? hash(cell.key) < 0.5 : l.hue; P.m(-1, 1.45);
    if (l.big) { P.cyl(x, 0, z, 0.17, 0.17, 0.42, "#59615f", 0, 10); P.cyl(x, 0.4, z, 0.1, 0.055, h - 0.5, "#6a7270", 0, 10, false); for (let i = 0; i < 4; i++) { const t = i / 4, y = h - 0.18 + Math.sin(t * 1.3) * 0.16; P.box(x + l.dx * reach * (t + 0.125), y, z + l.dz * reach * (t + 0.125), reach / 4 + 0.04, 0.06, 0.06, "#6a7270", 0, a); } } else P.box(x + (l.dx * reach) / 2, h - 0.05, z + (l.dz * reach) / 2, reach, 0.05, 0.05, "#6a7270", 0, a);
    P.box(hx, h - 0.06, hz, 0.72, 0.09, 0.28, "#3d4544", 0, a); const col = led ? LED : WARM; P.m(-1, 0.4); P.box(hx, h - 0.085, hz, 0.56, 0.03, 0.2, mulc(led ? "#e9f8ff" : "#ffb566"), o.top ? 0 : 5, a); if (!o.top) lamp(hx, h - 0.12, hz, col, l.big ? 92 : 46, l.big ? 21 : 15, l.r * 0.999, l.big ? 5 : 3.6);
  }
  for (const p of cell.poles) {
    const x = p.x - X, z = p.z - Z, a = Math.atan2(-p.dz, p.dx); P.m(L.concrete, 1); P.cyl(x, 0, z, 0.19, 0.125, 9.2, [1.05, 1.05, 1.02], 0, 12, false); P.m(-1, 0.5); for (let i = 0; i < 6; i++) P.cyl(x, 0.45 + i * 0.2, z, 0.205 - i * 0.0015, 0.204 - i * 0.0015, 0.2, i % 2 ? "#15171a" : "#c9971f", 0, 12, false);
    P.m(-1, 1.5); P.box(x, 8.25, z, 1.9, 0.09, 0.09, "#6d7371", 0, a); P.box(x, 7.5, z, 1.4, 0.08, 0.08, "#6d7371", 0, a); P.m(-1, 0.35); for (const s of [-0.8, -0.3, 0.3, 0.8]) P.cyl(x + p.dx * s, 8.33, z + p.dz * s, 0.045, 0.035, 0.2, "#7a5a45", 0, 7);
    if (p.r > 0.62) { P.m(-1, 0.55); for (const s of [-0.42, 0.42]) { P.cyl(x + p.dx * s, 6.2, z + p.dz * s, 0.25, 0.25, 0.8, "#9aa09c", 0, 14); P.cyl(x + p.dx * s, 7, z + p.dz * s, 0.05, 0.03, 0.18, "#7a5a45", 0, 6); } P.box(x, 6.05, z, 1.4, 0.09, 0.2, "#6d7371", 0, a); }
    if (p.r < 0.5) J.put("power_box_01", x + p.dx * 0.17, 1.5, z + p.dz * 0.17, Math.atan2(p.dx, p.dz), 0.9); if (p.r > 0.35 && p.r < 0.75) for (let i = 0; i < 2 + Math.floor(p.r * 5); i++) J.put(hash(p.r, i) < 0.75 ? "trashbag" : "cardboard_box_01", x + (hash(p.r, i, 1) - 0.5) * 1.6 - p.dx * 0.1, 0, z + (hash(p.r, i, 2) - 0.5) * 1.6 - p.dz * 0.1, hash(p.r, i, 3) * 6, 0.75 + hash(p.r, i, 4) * 0.4, ["#ffffff", "#f2f2ee", "#9fc7e6", "#e9d9a8"][i % 4]);
  }
  const wire = [], hang = (a, b, sag, m = 9) => { let q = null; for (let i = 0; i <= m; i++) { const t = i / m, w = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag, a[2] + (b[2] - a[2]) * t]; if (q) wire.push(...q, ...w); q = w; } };
  for (const [a, b] of cell.wires) for (const [w, y, sag] of [[0.8, 8.5, 0.5], [0.3, 8.5, 0.55], [-0.3, 8.5, 0.5], [-0.8, 8.5, 0.6], [0.6, 7.6, 0.8], [-0.6, 7.6, 0.75], [0.05, 6.9, 0.95], [-0.05, 6.75, 1.05]]) hang([a.x + a.dx * w - X, y, a.z + a.dz * w - Z], [b.x + b.dx * w - X, y, b.z + b.dz * w - Z], sag);
  for (const p of cell.poles) for (const b of cell.buildings) { if (b.apt || Math.hypot(b.door.x - p.x, b.door.z - p.z) > 17 || hash(b.id, "w") < 0.3) continue; hang([p.x - X, 7.4, p.z - Z], [b.door.x - X, Math.min(b.h - 0.4, 6.4), b.door.z - Z], 0.7, 7); }
  if (wire.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", F32(wire, 3)); group.add(new THREE.LineSegments(g, wireMat)); }
  yield;
  const trees = cell.trees.map(t => ({ x: t.x - X, z: t.z - Z, s: t.s * (t.kind === 1 ? 1.05 : 1.15), kind: t.kind, r: hash(Math.round(t.x), Math.round(t.z)) })); plant(group, trees, solidMat);
  P.m(-1, 1.5); for (const t of trees) if (t.kind === 1 || t.kind === 3) for (const [a, b, w, d] of [[0, 0.62, 1.3, 0.06], [0, -0.62, 1.3, 0.06], [0.62, 0, 0.06, 1.3], [-0.62, 0, 0.06, 1.3]]) P.box(t.x + a, 0, t.z + b, w, 0.07, d, "#3a3530");
  if (cell.cafe?.length) cafeStreet(cell, { P, D, X, Z, near, lamp, top });
  for (const s of cell.stops) stop(P, D, s, X, Z, lamp, c, near); for (const p of cell.props) prop(P, D, I, J, p, X, Z, lamp, c, near); for (const s of cell.subways) subway(P, D, s, X, Z, lamp, c, tile, near); for (const s of cell.fuels) fuel(P, s, X, Z, lamp, c, tile, cell);
  const cars = (o.cars ? o.cars(c) : autoCars(cell, tile)).map(q => ({ ...q, id: `${cell.key}:${Math.round(q.x * 2)}:${Math.round(q.z * 2)}`, x: q.x - X, z: q.z - Z })).filter(q => !GONE.has(q.id)); c.cars = cars; c.lod = parkCars(group, cars, true).lod;
  for (const q of cars) { const w = q.type === "bus" ? 1.2 : 0.95, l = { sedan: 2.35, suv: 2.3, mini: 1.8, truck: 2.55, covered: 2.2, bus: 4.6 }[q.type], ux = Math.cos(q.rot), uz = -Math.sin(q.rot), k = (a, b) => [q.x + X + tile.offX + ux * a - uz * b, q.z + Z + tile.offZ + uz * a + ux * b], cs = [k(-l, -w), k(l, -w), k(l, w), k(-l, w)], ns = [[uz, -ux], [ux, uz], [-uz, ux], [-ux, -uz]]; cs.forEach((p, i) => { const r = cs[(i + 1) % 4]; const e = [p[0], p[1], r[0], r[1], ...ns[i]]; e.car = q.id; c.edges.push(e); }); if (q.type !== "covered" && q.type !== "bus") c.act.push({ kind: "car", q, cell: c, x: q.x + x0, z: q.z + z0, r: 3.1, id: q.id }); if (q.type === "covered") I.put("covered_car", q.x, 0, q.z, q.rot + Math.PI / 2, 1); if (q.r > 0.88 && q.type !== "covered") lamp(q.x + ux * (l + 0.3), 0.7, q.z + uz * (l + 0.3), q.r > 0.94 ? [1, 0.9, 0.75] : [1, 0.45, 0.08], q.r > 0.94 ? 9 : 4, 8, 2.2, q.r > 0.94 ? 1.6 : 0.9), (c.lamps[c.lamps.length - 1].car = q.id); }
  I.build(group); { const ims = J.build(near); c.loose = [...J.l].filter(([n]) => LOOSE(n)).flatMap(([name, a]) => { const mine = ims.filter(m => m.userData.from === name); return mine.length ? a.flatMap(([x, y, z, rot, s, , tilt, sq], i) => (y < 0.3 && !sq ? [{ name, x, y, z, rot, s, tilt, i, ims: mine }] : [])) : []; }); } yield;
  if (!Gl.empty) add(Gl.geometry(), glassMat, { cast: false, order: 3 });
  if (!P.empty) add(P.geometry(), solidMat); if (!D.empty) add(D.geometry(), solidMat, { to: near }); if (top) { if (!BP.empty) add(BP.geometry(), solidBld); if (!BD.empty) add(BD.geometry(), solidBld); }
  if (glows.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", F32(glows.flatMap(q => q.slice(0, 3)), 3)); g.setAttribute("color", F32(glows.flatMap(q => q[3]), 3)); g.setAttribute("aData", F32(glows.flatMap(q => [q[4], q[5]]), 2)); const m = new THREE.Points(g, glowMat); m.renderOrder = 6; group.add(m); }
  group.updateMatrixWorld(true); return c;
}
const mulc = h => rgb(h);
/** 세워 둔 차 한 대를 거리에서 치운다. 몰고 떠날 때 쓴다. */
export function takeCar(c, id) { GONE.add(id); c.edges = c.edges.filter(e => e.car !== id); c.lamps = c.lamps.filter(l => l.car !== id); c.act = c.act.filter(a => a.id !== id); }
export function dropCell(c) { freeField(c.field); for (const q of c.own || []) q.dispose(); c.group.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.shared) { if (o.userData.own) { o.geometry.index = null; } o.geometry.dispose(); } }); }

function land(cell, X, Z, add, tile, ly, field) {
  const mk = (list, y) => { const pos = [], col = []; for (const l of list) { const o = l.outer.map(p => new THREE.Vector2(p[0] - X, p[1] - Z)), hs = l.holes.map(h => h.map(p => new THREE.Vector2(p[0] - X, p[1] - Z))), all = o.concat(...hs), tint = { wood: [0.42, 0.44, 0.3], grass: [0.62, 0.72, 0.42], park: [0.58, 0.68, 0.4], sand: [1.25, 1.15, 0.95], yard: [2, 2, 2], farm: [0.75, 0.66, 0.5] }[l.kind] || [1, 1, 1]; for (const t of THREE.ShapeUtils.triangulateShape(o, hs)) { const [a, b, c] = t.map(i => all[i]), up = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x) < 0 ? [a, b, c] : [a, c, b]; for (const p of up) { pos.push(p.x, l.kind === "yard" ? y + 0.006 : y, p.y); col.push(...tint); } } } return { pos, col }; };
  const a = mk(cell.land, 0.006), w = mk(cell.water, 0.007);
  if (a.pos.length) { const g = new THREE.BufferGeometry(), n = a.pos.length / 3; g.setAttribute("position", F32(a.pos, 3)); g.setAttribute("normal", F32(a.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute("color", F32(a.col, 3)); const fl = field ? field.layer : -1, us = v => 0.5 / 256 + (v / cell.size) * (1 - 1 / 256), aS = []; for (let i = 0; i < n; i++) aS.push(us(a.pos[i * 3]), us(a.pos[i * 3 + 2]), fl); g.setAttribute("aS", F32(aS, 3)); add(g, landMat, { cast: false, layer: 1 }); }
  if (w.pos.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", F32(w.pos, 3)); g.setAttribute("normal", F32(w.pos.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); if (ly >= 0) bakeShore(cell, tile, ly); g.setAttribute("aS", F32(w.pos.reduce((o, v, i) => (i % 3 === 0 ? o.push(shoreUV + (v / cell.size) * (1 - 2 * shoreUV)) : i % 3 === 2 ? o.push(shoreUV + (v / cell.size) * (1 - 2 * shoreUV), Math.max(ly, 0)) : 0, o), []), 3)); add(g, waterMat, { cast: false, order: 2, layer: 1 }); }
}

/** 한옥: 널문, 디딤돌, 처마 등 */
function house(b, { X, Z, P, HB, D, I, lamp, c, o }) {
  hanok(b, X, Z, HB); const p = b.poly, d = b.door, r = hash(b.id, 7), rot = Math.atan2(-d.dz, d.dx), lx = d.x - X, lz = d.z - Z, at = (a, q) => [lx + d.dx * a + d.nx * q, lz + d.dz * a + d.nz * q], bx = (a, y, q, w, h, dd, col, e = 0) => { const [px, pz] = at(a, q); P.box(px, y, pz, w, h, dd, col, e, rot); };
  for (let i = 0; i < 4; i++) { const A = p[i], B = p[(i + 1) % 4], L = Math.hypot(B[0] - A[0], B[1] - A[1]); let nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L; if (nx * (b.cx - A[0]) + nz * (b.cz - A[1]) > 0) { nx = -nx; nz = -nz; } c.edges.push([A[0] + c.offX, A[1] + c.offZ, B[0] + c.offX, B[1] + c.offZ, nx, nz]); }
  c.act.push({ kind: "door", b, x: d.x + d.nx * 0.7 + c.offX, z: d.z + d.nz * 0.7 + c.offZ, nx: d.nx, nz: d.nz, r: 2.6 }); if (o.bare) return; const lit = r < 0.42;
  if (!o.top) {
    const wood = [0.092, 0.047, 0.026]; P.m(-1, 0.75); for (const a of [-0.8, 0.8]) bx(a, 0.3, 0.07, 0.16, 2.08, 0.2, wood); bx(0, 2.26, 0.07, 1.92, 0.2, 0.22, wood); bx(0, 0.3, 0.07, 1.5, 0.12, 0.18, wood);
    for (let k = 0; k < 6; k++) bx(-0.6 + k * 0.24, 0.42, 0.045, 0.23, 1.84, 0.07, wood.map(v => v * (1.05 + hash(b.id, k, "pl") * 0.5))); for (const y of [0.72, 1.86]) for (const a of [-0.365, 0.365]) bx(a, y, 0.09, 0.68, 0.085, 0.03, wood); P.m(-1, 1.5); for (const a of [-0.13, 0.13]) bx(a, 1.24, 0.1, 0.09, 0.09, 0.03, "#3d3a34");
    P.m(9, 0.95); bx(0, 0, 0.5, 1.7, 0.26, 0.72, [2.1, 2, 1.85]); bx(0, 0, 0.98, 1.2, 0.13, 0.4, [2, 1.9, 1.75]);
    if (lit) { P.m(-1, 0.4); bx(0.98, 2.02, 0.2, 0.17, 0.24, 0.17, "#ffd29a", 3.2); P.m(-1, 0.6); bx(0.98, 2.25, 0.2, 0.2, 0.03, 0.2, "#2c241d"); bx(0.98, 2.0, 0.2, 0.2, 0.025, 0.2, "#2c241d"); }
    if (r > 0.3) for (let i = 0; i < 2 + Math.floor(r * 3); i++) { const [px, pz] = at((r > 0.6 ? 1 : -1) * (1.35 + i * 0.44), 0.42); if (hash(b.id, i, "pp") < 0.4) I.put("potted_plant_02", px, 0, pz, i * 2.1, 0.75); else pot(D, px, pz, hash(b.id, i)); }
  }
  if (lit) lamp(...at(0.98, 0.5).flatMap((q, i) => (i ? [2.05, q] : [q])), SOFT, 12, 8, 2, 1.4);
}

function building(b, { real, HB, X, Z, W, P, D, I, sign, lamp, c, maxH, o }) {
  if (b.hanok) return house(b, { X, Z, P, HB, D, I, lamp, c, o });
  const cq = hash(b.id, "cat"), cat = cq < 0.42 ? "f" : cq < 0.66 ? "g" : "s", special = SPECIAL.includes(b.type), r = hash(b.id, 7), r3 = hash(b.id, 31), poly = b.poly, n = poly.length, h = Math.min(b.h, maxH), R = rng(b.id);
  let [wl, tint] = b.farm ? [L.paint, [0.95, 0.9, 0.78]] : b.style === 1 ? [L.paint, APT[Math.floor(b.seed2 * 3)]] : b.style === 2 ? OFFICE[Math.floor(b.seed2 * OFFICE.length)] : VILLA[Math.floor(b.seed2 * VILLA.length)]; if (b.loc) { const k = LOOK[b.loc.k]; [wl, tint] = k[Math.floor(b.seed2 * k.length)]; } const v = 0.88 + r * 0.24; tint = tint.map(t => t * v);
  const ww = b.style === 0 ? 2.8 : b.style === 1 ? 3.9 : 1.75 * (fract(b.seed * 13.7) > 0.34 && fract(b.seed * 13.7) < 0.67 ? 1.3 : 1), fh = 3.2, shop = b.shop && !b.farm ? (special ? (["store", "mart", "pharm", "dept"].includes(b.type) ? 2 : 3) : 1 + (cat === "g" ? 0.2 : cat === "s" ? 0.4 : 0)) : 0;
  const put = (p, no, u, vv, w, l, t) => { W.pos.push(p[0], p[1], p[2]); W.nor.push(no[0], no[1], no[2]); W.col.push(t[0], t[1], t[2]); W.uv.push(u, vv); W.dat.push(b.seed, h, b.style, w); W.wall.push(l, ww, fh); };
  const face = (a, d, y0, y1, no, u0, u1, w, l, t) => { const A = [a[0], y0, a[1]], B = [d[0], y0, d[1]], C = [d[0], y1, d[1]], E = [a[0], y1, a[1]], q = (d[0] - a[0]) * no[2] - (d[1] - a[1]) * no[0] > 0 ? [[A, u0, y0], [B, u1, y0], [C, u1, y1], [A, u0, y0], [C, u1, y1], [E, u0, y1]] : [[B, u1, y0], [A, u0, y0], [E, u0, y1], [B, u1, y0], [E, u0, y1], [C, u1, y1]]; for (const [p, u, vv] of q) put(p, no, u, vv, w, l, t); };
  const E = []; let deep = 0;
  for (let i = 0; i < n; i++) {
    const A = poly[i], B = poly[(i + 1) % n], Ln = Math.hypot(B[0] - A[0], B[1] - A[1]); if (Ln < 0.05) continue; let nx = (B[1] - A[1]) / Ln, nz = -(B[0] - A[0]) / Ln; if (pointInPoly((A[0] + B[0]) / 2 + nx * 0.15, (A[1] + B[1]) / 2 + nz * 0.15, poly)) { nx = -nx; nz = -nz; }
    const isEnd = b.style === 1 && Ln < Math.sqrt(b.area) * 0.75, k = isEnd ? 0 : Math.round(Ln / ww), a = [A[0] - X, A[1] - Z], d = [B[0] - X, B[1] - Z], along = (d[0] - a[0]) * nz - (d[1] - a[1]) * nx > 0, base = i * 40 * ww; let u0 = k ? base : -5, u1 = k ? base + k * ww : -5; if (k && !along) [u0, u1] = [u1, u0];
    const blank = b.loc && "de".includes(b.loc.k); face(a, d, 0, blank ? 3.2 : h, [nx, 0, nz], u0, u1, shop, wl, tint); if (blank) face(a, d, 3.2, h, [nx, 0, nz], -5, -5, 0, wl, tint); c.edges.push([A[0] + c.offX, A[1] + c.offZ, B[0] + c.offX, B[1] + c.offZ, nx, nz]); E.push({ a, d, nx, nz, L: Ln, k, i, dx: (d[0] - a[0]) / Ln, dz: (d[1] - a[1]) / Ln }); deep = Math.max(deep, Ln);
    if (isEnd && b.loc?.k === "a") { if (Ln > 6 && maxH > 99) { const q = (t, y, w, hh) => real.add(t, "dong", (a[0] + d[0]) / 2 + nx * 0.06, y, (a[1] + d[1]) / 2 + nz * 0.06, (d[0] - a[0]) / Ln, (d[1] - a[1]) / Ln, nx, nz, w, hh, 0), nm = b.loc.name.replace(/아파트$|\d*단지|\d+차/g, "").trim(); if (b.loc.dong) q(b.loc.dong, b.h - 5, Math.min(5.4, Ln - 1), 2.9); if (nm) q(nm, b.h - 8.6, signW(nm, 1.7, Ln - 0.8), 1.7); face([a[0] + nx * 0.02, a[1] + nz * 0.02], [d[0] + nx * 0.02, d[1] + nz * 0.02], 0, 9.6, [nx, 0, nz], -5, -5, 0, L.paint, [0.72, 0.66, 0.56]); } }
    else if (isEnd && b.h > 30 && Ln > 6 && maxH > 99) { sign((a[0] + d[0]) / 2 + nx * 0.06, b.h - 6, (a[1] + d[1]) / 2 + nz * 0.06, (d[0] - a[0]) / Ln, (d[1] - a[1]) / Ln, nx, nz, 4.8, 3, signRect.number(Math.floor(b.seed2 * 12)), 0); face([a[0] + nx * 0.02, a[1] + nz * 0.02], [d[0] + nx * 0.02, d[1] + nz * 0.02], b.h - 14, b.h - 11, [nx, 0, nz], -5, -5, 0, L.paint, [0.3, 0.42, 0.46]); }
  }
  const cut = b.h > maxH, gable = !cut && (b.loc ? b.loc.k === "c" && n === 4 && r3 < 0.35 : b.farm || (b.style === 0 && n === 4 && b.area < 120 && b.h < 7.5 && r3 < 0.55));
  const v2 = poly.map(p => new THREE.Vector2(p[0] - X, p[1] - Z));
  if (gable) roofGable(E, h, P, b, r3);
  else {
    const green = b.style === 0 && r3 < 0.62, rl = green ? L.plaster : L.concrete, rt = green ? [0.32, 0.86, 0.5] : [0.62, 0.62, 0.6];
    for (const t of THREE.ShapeUtils.triangulateShape(v2, [])) { const [p, q, s] = t.map(i => v2[i]), up = (q.x - p.x) * (s.y - p.y) - (q.y - p.y) * (s.x - p.x) < 0 ? [p, q, s] : [p, s, q]; for (const w of up) put([w.x, h, w.y], [0, 1, 0], -5, 0, 0, rl, rt); }
    const ph = b.style === 1 ? 1.1 : b.style === 2 ? 1.2 : 0.95, th = 0.16;
    for (const e of E) { const i2 = p => [p[0] - e.nx * th, p[1] - e.nz * th], ia = i2(e.a), id = i2(e.d); face(e.a, e.d, h, h + ph, [e.nx, 0, e.nz], -5, -5, 0, wl, tint); face(ia, id, h, h + ph, [-e.nx, 0, -e.nz], -5, -5, 0, L.plaster, [2, 1.95, 1.85]); P.m(L.concrete, 1); const m = [(e.a[0] + e.d[0]) / 2 - e.nx * th * 0.5, (e.a[1] + e.d[1]) / 2 - e.nz * th * 0.5]; P.box(m[0], h + ph, m[1], e.L + 0.04, 0.07, th + 0.1, [0.95, 0.94, 0.9], 0, Math.atan2(-e.dz, e.dx)); }
    if (!cut || o.roofs) roofStuff(b, h, ph, X, Z, P, D, I, R, green, lamp);
  }
  if (o.bare) return;
  // 문
  const d = b.door, rot = Math.atan2(-d.dz, d.dx), slide = (b.seed2 - 0.5) * Math.max(0, d.L - 4), x = d.x + d.dx * slide, z = d.z + d.dz * slide, lx = x - X, lz = z - Z, at = (a, q) => [lx + d.dx * a + d.nx * q, lz + d.dz * a + d.nz * q], bx = (a, y, q, w, hh, dd, col, e = 0) => { const [px, pz] = at(a, q); P.box(px, y, pz, w, hh, dd, col, e, rot); };
  c.act.push({ kind: "door", b, x: x + d.nx * 0.7 + c.offX, z: z + d.nz * 0.7 + c.offZ, nx: d.nx, nz: d.nz, r: 2.6 });
  if (special) {
    if (!o.top) { P.m(-1, 1.4); for (const a of [-1.3, 0, 1.3]) bx(a, 0, 0.05, a ? 0.09 : 0.07, 2.5, 0.1, "#2b3030"); bx(0, 2.42, 0.05, 2.7, 0.14, 0.1, "#2b3030"); bx(0, 0, 0.05, 2.7, 0.1, 0.08, "#2b3030"); P.m(-1, 1.25); for (const a of [-0.14, 0.14]) bx(a, 0.8, 0.13, 0.035, 0.7, 0.035, "#c9cfcd"); } P.m(-1, 0.9); bx(0, 0.002, 0.8, 2.2, 0.018, 1.2, "#1d2422");
    lamp(...at(0, 1.1).flatMap((q, i) => (i ? [2.5, q] : [q])), b.type === "sauna" ? SOFT : [0.9, 1, 0.96], 26, 10, 2);
  } else if (!o.top) {
    const lit = r < 0.3; P.m(L.plaster, 0.9); bx(-0.66, 0, 0.03, 0.12, 2.3, 0.14, [1.5, 1.45, 1.4]); bx(0.66, 0, 0.03, 0.12, 2.3, 0.14, [1.5, 1.45, 1.4]); bx(0, 2.2, 0.03, 1.44, 0.14, 0.14, [1.5, 1.45, 1.4]);
    P.m(-1, 0.42); const col = b.type === "home" ? R.pick(["#4a3a31", "#2f4a45", "#5a5f5e", "#3a4650"]) : "#262b2c"; bx(0, 0.04, 0.0, 1.2, 2.16, 0.08, col); P.m(-1, 0.6); if (b.type === "home") for (const y of [0.25, 1.2]) bx(0, y, 0.045, 0.86, 0.78, 0.02, rgb(col).map(q => q * 1.25)); else { P.m(-2, 0.2); bx(0, 0.4, 0.045, 0.92, 1.6, 0.02, lit ? "#ffcf94" : "#0a0d0e", lit ? 0.75 : 0); } P.m(-1, 1.25); bx(0.46, 0.98, 0.09, 0.05, 0.16, 0.07, "#b9beba");
    P.m(L.concrete, 0.9); bx(0, 0, 0.42, 1.7, 0.13, 0.8, [0.95, 0.93, 0.9]); P.m(-1, 0.5); bx(0, 2.52, 0.42, 1.9, 0.07, 0.95, "#4a504e"); if (lit) { P.m(-1, 0.4); bx(0, 2.44, 0.3, 0.26, 0.07, 0.2, "#ffd9a0", 4); lamp(...at(0, 0.55).flatMap((q, i) => (i ? [2.35, q] : [q])), SOFT, 11, 8, 2, 1.5); }
    if (b.type === "home" && r3 > 0.45) for (let i = 0; i < 2 + Math.floor(r * 3); i++) { const [px, pz] = at((r > 0.5 ? 1 : -1) * (1.1 + i * 0.42), 0.3); if (hash(b.id, i, "pp") < 0.3) I.put("potted_plant_02", px, 0, pz, i * 2.1, 0.75); else pot(D, px, pz, hash(b.id, i)); }
  }
  // 간판과 벽에 붙은 것
  if (b.loc) nameSigns(b, { real, P, D, X, Z, h: b.h, lamp, E, top: o.top }); else if (shop) {
    const edges = (b.front.length ? b.front : [d]).slice(0, 4); if (special && !edges.some(e => e.i === d.i)) edges.unshift(d);
    edges.forEach((e, k) => {
      const q = hash(b.id, k, "s"), own = e.i === d.i && special, on = own ? 1.15 : q < 0.42 ? (q < 0.05 ? 1.5 + q * 8 : 0.9) : 0.03, units = own || e.L < 8.5 ? 1 : 2, er = Math.atan2(-e.dz, e.dx);
      for (let m = 0; m < units; m++) {
        const sw = Math.min(e.L / units - 0.3, own ? 9.6 : 7.4), sh = Math.min(sw / 8, 0.92) + 0.04, off = own ? slide * (e.L > 8 ? 1 : 0) : units > 1 ? (m - 0.5) * (e.L / 2) : 0; if (sw < 2) continue; const q2 = hash(b.id, k, m, "t"), ex = e.x - X + e.dx * off, ez = e.z - Z + e.dz * off, sy = 3.18; P.m(-1, 1.5); P.box(ex + e.nx * 0.13, sy - sh / 2 - 0.05, ez + e.nz * 0.13, sw + 0.1, sh + 0.1, 0.22, "#2d3231", 0, er); sign(ex + e.nx * 0.255, sy, ez + e.nz * 0.255, e.dx, e.dz, e.nx, e.nz, sw, sh, special && b.type !== "subway" ? signRect.kind(b.type, b.seed2) : signRect.general(q2, cat), on * (units > 1 && q2 < 0.4 ? 0.04 : 1));
        if (on > 0.5) lamp(ex + e.nx * 0.9, sy - 0.1, ez + e.nz * 0.9, own ? [0.95, 0.97, 1] : SOFT, own ? 13 : 6, 8, 2 + (on > 1.4 ? 0.97 : 0));
        if (!own && q2 > 0.45 && q2 < 0.78) awning(D, ex, ez, e, sw, er, q2); if (!own && q2 > 0.7) { const [px, pz] = [ex + e.dx * (sw / 2 - 0.6) + e.nx * 0.55, ez + e.dz * (sw / 2 - 0.6) + e.nz * 0.55]; I.put(R.pick(["plastic_monobloc_chair_01", "plastic_crate_02", "cardboard_box_01", "plastic_crate_01"]), px, 0, pz, er + q2 * 3, 1, R.pick(["#ffffff", "#8fb7e0", "#e0a08f", "#a9d3a0"])); }
      }
      if (h > 6 && e.L > 4 && q > 0.3) {
        const s = (q > 0.65 ? 1 : -1) * (e.L / 2 - 0.3), H = 2.9, vx = e.x - X + e.dx * s + e.nx * 0.66, vz = e.z - Z + e.dz * s + e.nz * 0.66, y = Math.min(5.7 + ((q * 13) % 1.2), h - 1.6), rect = signRect.vertical((q * 7.3) % 1), vl = q < 0.72 ? (q > 0.68 ? 1.6 : 0.85) : 0.04; if (y > 4.8) { for (const t of [1, -1]) sign(vx + e.dx * 0.13 * t, y, vz + e.dz * 0.13 * t, e.nx, e.nz, e.dx * t, e.dz * t, 0.74, H, rect, vl); P.m(-1, 1.5); P.box(vx, y - H / 2 - 0.04, vz, 0.8, H + 0.08, 0.24, "#2d3231", 0, Math.atan2(-e.nz, e.nx)); for (const yy of [-1, 1]) P.box(vx - e.nx * 0.5, y + yy, vz - e.nz * 0.5, 0.36, 0.05, 0.05, "#2d3231", 0, Math.atan2(-e.nz, e.nx)); if (vl > 0.5) lamp(vx, y, vz, SOFT, 5, 8, 2); }
      }
    });
  }
  if (b.style === 0 && !b.farm) for (const e of E) {
    if (e.L < 2.6 || !e.k) continue; const er = Math.atan2(-e.dz, e.dx), q = hash(b.id, e.i, "p"), fl = Math.floor(h / 3.2), on = (a, y, k) => [e.a[0] + e.dx * a + e.nx * k, y, e.a[1] + e.dz * a + e.nz * k], u = e.L / e.k;
    for (let k = 0; k < e.k; k++) for (let j = shop ? 1 : 0; j < fl; j++) { const w = hash(b.id, e.i, k, j, "ac"); if (w > 0.2) continue; const [px, py, pz] = on((k + 0.5) * u + (w < 0.1 ? -0.9 : 0.9) * Math.min(1, u / 2.8), j * 3.2 + 0.05, 0.3); I.put("exterior_aircon_unit", px, j ? py + 0.3 : 0.1, pz, Math.atan2(e.nx, e.nz), 0.86); if (j) { D.m(-1, 1.6); D.box(px, py + 0.26, pz, 0.8, 0.04, 0.42, "#7d8482", 0, er); } D.m(-1, 0.7); const [qx, , qz] = on((k + 0.5) * u + (w < 0.1 ? -0.9 : 0.9) * Math.min(1, u / 2.8) + 0.42, 0, 0.04); D.box(qx, py + 0.7, qz, 0.05, 1.2, 0.05, "#c9c6b8", 0, er); }
    if (q < 0.75) { const [px, , pz] = on(0.22, 0, 0.07); D.m(-1, 0.55); D.cyl(px, 0.1, pz, 0.045, 0.045, h - 0.1, q < 0.4 ? "#8b8f89" : "#5a625f", 0, 7, false); }
    if (!b.loc && q > 0.35 && q < 0.8) { D.m(-1, 0.5); const col = "#b9a24a", g0 = e.L - 0.45; for (const g of [g0, g0 - 0.12]) { const [px, , pz] = on(g, 0, 0.06); D.cyl(px, 0.4, pz, 0.018, 0.018, h - 1.2, col, 0, 6, false); } for (let j = 0; j < fl; j++) { const [px, py, pz] = on(g0 - 0.7, j * 3.2 + 0.62, 0.05); D.box(px, py, pz, 1.4, 0.035, 0.035, col, 0, er); } if (!shop) for (let j = 0; j < Math.min(fl, 3); j++) { const [px, py, pz] = on(g0 - 0.55, 0.9 + j * 0.42, 0.13); D.box(px, py, pz, 0.24, 0.28, 0.2, "#a9ada8", 0, er); } }
    if (!shop && q > 0.85) { const [px, , pz] = on(e.L * 0.5, 0, 0.35); I.put(R.pick(["utility_box_01", "cardboard_box_01", "plastic_crate_01", "plastic_monobloc_chair_01"]), px, 0, pz, er + Math.PI, 1); }
  }
}
const fract = v => v - Math.floor(v);
function pot(D, x, z, q) { D.m(-1, 0.75); const h = 0.2 + q * 0.16; D.cyl(x, 0, z, 0.12 + q * 0.05, 0.17 + q * 0.06, h, q < 0.5 ? "#8a5136" : "#3b4442", 0, 12); D.m(L.dirt, 1); D.cyl(x, h - 0.02, z, 0.14, 0.14, 0.01, [0.5, 0.42, 0.36], 0, 10); D.m(-1, 0.6); for (let i = 0; i < 16; i++) { const a = i * 2.4, l = 0.24 + hash(q, i) * 0.34, ux = Math.cos(a), uz = Math.sin(a), sp = 0.35 + hash(q, i, 1) * 0.5, tip = [x + ux * l * sp, h + l, z + uz * l * sp], m = [x + ux * l * sp * 0.6, h + l * 0.55, z + uz * l * sp * 0.6], w = 0.035, nx = -uz * w, nz = ux * w, c = rgb(["#4f6b3a", "#5f7d45", "#3f5a35"][i % 3]); D.quad([x, h, z], [m[0] + nx, m[1], m[2] + nz], tip, [m[0] - nx, m[1], m[2] - nz], [ux * 0.4, 0.9, uz * 0.4], c); } }
function awning(D, x, z, e, w, rot, q) { D.m(-1, 0.8); const pal = [["#9c2f26", "#d9d2bf"], ["#1f5c4d", "#d9d2bf"], ["#274b73", "#d9d2bf"], ["#b98a2c", "#d9d2bf"]][Math.floor(q * 97) % 4], n = Math.round(w / 0.36), dp = 1.05, y0 = 2.66, y1 = 2.28; for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * w, b = ((i + 1) / n - 0.5) * w, col = rgb(pal[i % 2]).map(v => v * 0.8), p = (s, k, y) => [x + e.dx * s + e.nx * k, y, z + e.dz * s + e.nz * k], N = [e.nx * 0.33, 0.94, e.nz * 0.33]; D.quad(p(a, 0.24, y0), p(b, 0.24, y0), p(b, dp, y1), p(a, dp, y1), N, col); D.quad(p(a, dp, y1), p(b, dp, y1), p(b, dp, y1 - 0.16), p(a, dp, y1 - 0.16), [e.nx, 0, e.nz], col); } }
function roofGable(E, h, P, b, r) {
  const s = E.slice().sort((p, q) => q.L - p.L)[0]; if (E.length < 4) return; const w = b.area / s.L, ov = 0.45, H = w * 0.3, m = E.reduce((a, e) => [a[0] + e.a[0] / E.length, a[1] + e.a[1] / E.length], [0, 0]), l = s.L / 2 + ov, k = w / 2 + ov, yb = h - ov * 0.55, pt = (a, c, y) => [m[0] + s.dx * a + s.nx * c, y, m[1] + s.dz * a + s.nz * c], t = b.farm ? [[0.5, 0.72, 0.95], [1.5, 0.8, 0.55], [0.8, 0.85, 0.85]][Math.floor(r * 3)] : [[0.9, 0.9, 0.95], [1.4, 0.85, 0.65]][Math.floor(r * 3) % 2]; P.m(L.rooftile, 1);
  for (const c of [1, -1]) { const N = [s.nx * c * 0.4, 0.92, s.nz * c * 0.4]; P.quad(pt(-l, k * c, yb), pt(l, k * c, yb), pt(l, 0, h + H), pt(-l, 0, h + H), N, t); P.quad(pt(-l, k * c, yb - 0.12), pt(l, k * c, yb - 0.12), pt(l, k * c, yb), pt(-l, k * c, yb), [s.nx * c, 0, s.nz * c], t.map(v => v * 0.6)); P.m(L.paint, 0.9); const g = l - ov; P.tri(pt(g * c, -w / 2, h), pt(g * c, w / 2, h), pt(g * c, 0, h + H - 0.08), [s.dx * c, 0, s.dz * c], [0.9, 0.86, 0.76]); P.m(L.rooftile, 1); }
  P.m(-1, 0.7); const q = pt(0, 0, h + H - 0.05); P.box(q[0], q[1], q[2], l * 2, 0.14, 0.26, t.map(v => v * 0.09), 0, Math.atan2(-s.dz, s.dx));
}
function roofStuff(b, h, ph, X, Z, P, D, I, R, green, lamp) {
  const cx = b.cx - X, cz = b.cz - Z; if (!pointInPoly(b.cx, b.cz, b.poly)) return; const rot = Math.atan2(-b.door.dz, b.door.dx), s = Math.sqrt(b.area), ux = b.door.dx, uz = b.door.dz, at = (a, c) => [cx + ux * a - uz * c, cz + uz * a + ux * c], ok = (a, c) => pointInPoly(b.cx + ux * a - uz * c, b.cz + uz * a + ux * c, b.poly);
  if (b.style === 0) {
    if (b.area > 60) { const [x, z] = at(s * 0.12, 0); P.m(L.plaster, 0.95); P.box(x, h, z, 2.9, 2.35, 2.5, [2, 1.95, 1.8], 0, rot); P.m(L.concrete, 1); P.box(x, h + 2.35, z, 3.3, 0.14, 2.9, [0.8, 0.8, 0.78], 0, rot); P.m(-1, 0.5); const [dx, dz] = at(s * 0.12 - 1.46, 0); P.box(dx, h + 0.04, dz, 0.05, 1.95, 0.85, "#4a5a58", 0, rot); if (R() < 0.45) { const y = h + 2.49; P.m(-1, 0.45); P.cyl(x, y, z, 0.85, 0.85, 1.35, R() < 0.5 ? "#c2992b" : "#2c5f94", 0, 18); P.cyl(x, y + 1.35, z, 0.85, 0.2, 0.22, R() < 0.5 ? "#c2992b" : "#2c5f94", 0, 18); } }
    if (ok(-s * 0.28, s * 0.2)) for (let i = 0; i < 2 + R.int(0, 4); i++) { const [x, z] = at(-s * 0.28 + (i % 3) * 0.62, s * 0.2 + Math.floor(i / 3) * 0.62); D.m(-1, 0.3); const k = 0.7 + R() * 0.5; D.cyl(x, h, z, 0.17 * k, 0.29 * k, 0.32 * k, "#3b2418", 0, 12, false); D.cyl(x, h + 0.32 * k, z, 0.29 * k, 0.2 * k, 0.3 * k, "#3b2418", 0, 12); D.cyl(x, h + 0.62 * k, z, 0.23 * k, 0.1 * k, 0.08 * k, "#2c1a11", 0, 12); }
    if (ok(-s * 0.2, -s * 0.24) && R() < 0.7) { const [x, z] = at(-s * 0.2, -s * 0.24); I.put("exterior_aircon_unit", x, h, z, rot + R() * 0.4, 1); if (R() < 0.5) { const [a, c] = at(-s * 0.2 + 1.1, -s * 0.24); I.put(R.pick(["plastic_crate_02", "plastic_monobloc_chair_01"]), a, h, c, R() * 6, 1); } }
    if (R() < 0.35 && ok(-s * 0.3, -0.5) && ok(s * -0.05, -1.4)) { D.m(-1, 1.4); const [a, c] = at(-s * 0.33, -0.4), [e, f] = at(-0.4, -0.4); for (const [x, z] of [[a, c], [e, f]]) D.cyl(x, h, z, 0.025, 0.025, 1.7, "#a9b0ad", 0, 6); D.m(-1, 0.9); const L0 = Math.hypot(e - a, f - c); for (let i = 0; i < 5; i++) { const t = (i + 0.6) / 5.6, w = Math.min(0.62, L0 / 7), y = h + 1.62; D.box(a + (e - a) * t, y - 0.8, c + (f - c) * t, w, 0.8, 0.015, R.pick(["#c9ccc7", "#7f97ab", "#b9775f", "#d8cfae", "#54616b"]), 0, rot); } }
  } else {
    const k = b.style === 1 ? 2 : 1; for (let i = 0; i < k; i++) { const a = (i - (k - 1) / 2) * s * 0.7; if (!ok(a, 0)) continue; const [x, z] = at(a, 0); P.m(L.plaster, 0.95); P.box(x, h, z, 5.2, 3.6, 4.2, [1.9, 1.88, 1.8], 0, rot); P.m(L.concrete, 1); P.box(x, h + 3.6, z, 5.6, 0.18, 4.6, [0.8, 0.8, 0.78], 0, rot); P.m(-1, 0.3); D.box(x, h + 5.4, z, 0.14, 0.14, 0.14, "#ff2a1a", 5); D.m(-1, 1.5); D.cyl(x, h + 3.7, z, 0.04, 0.03, 1.7, "#8b9390", 0, 6); }
    if (b.style === 2) for (let i = 0; i < 5; i++) { const a = -s * 0.32 + (i % 3) * 1.5, q = s * 0.22 + Math.floor(i / 3) * 1.3; if (!ok(a, q)) continue; const [x, z] = at(a, q); I.put("exterior_aircon_unit", x, h, z, rot, 1.25); }
  }
}

function autoCars(cell, tile) {
  const out = cell.props.flatMap(p => p.cars || []); if (cell.buildings.length < 3) return out; const near = (x, z, r) => out.some(q => Math.hypot(q.x - x, q.z - z) < r);
  for (const s of cell.segs) {
    if (!s.drive || s.cls === "motorway" || s.cls === "trunk") continue; const Ls = Math.hypot(s.bx - s.ax, s.bz - s.az), ux = (s.bx - s.ax) / Ls, uz = (s.bz - s.az) / Ls, big = s.w > 9;
    for (let d = big ? 8 : 5; d < Ls - 4; d += big ? 13 : 6.2) {
      const r = hash(cell.key, Math.round(s.ax * 2), Math.round(s.az * 2), Math.round(d)); if (r > (big ? 0.2 : s.w > 5 ? 0.26 : 0.1)) continue; const q = r * (big ? 5 : s.w > 5 ? 3.84 : 10), side = hash(r, 1) < 0.5 ? -1 : 1, stray = big && q < 0.22, off = stray ? side * s.w * 0.24 : (s.w / 2 - (big ? 1.25 : 0.75)) * side, x = s.ax + ux * d - uz * off, z = s.az + uz * d + ux * off;
      if (near(x, z, 5.4) || tile.nodes.some(n => Math.hypot(n.x - x, n.z - z) < n.r + 3) || cell.buildings.some(b => Math.abs(b.cx - x) < 60 && Math.abs(b.cz - z) < 60 && (Math.hypot(b.door.x - x, b.door.z - z) < 3.6 || [[-2.3, -1], [2.3, -1], [2.3, 1], [-2.3, 1], [0, 0]].some(([a, c]) => pointInPoly(x + ux * a - uz * c, z + uz * a + ux * c, b.poly))))) continue;
      const other = tile.nearRoad(x, z, t => t !== s && Math.abs((t.bx - t.ax) * uz - (t.bz - t.az) * ux) > 0.5 * Math.hypot(t.bx - t.ax, t.bz - t.az)); if (other && other.gap < 1.6) continue; if (cell.lamps.concat(cell.poles, cell.props, cell.stops).some(l => l.kind !== "lot" && Math.hypot(l.x - x, l.z - z) < 2.9)) continue;
      const flip = big ? side < 0 : hash(r, 2) < 0.5, jit = stray ? (hash(r, 3) - 0.5) * 0.7 : (hash(r, 3) - 0.5) * 0.05, t = hash(r, 4); out.push({ x, z, rot: Math.atan2(-uz, ux) + (flip ? Math.PI : 0) + jit, type: stray && t < 0.12 ? "bus" : t < 0.1 ? "covered" : t < 0.42 ? "sedan" : t < 0.66 ? "suv" : t < 0.82 ? "mini" : "truck", r: hash(r, 5) });
    }
  } return out;
}

function stop(P, D, s, X, Z, lamp, c, near) {
  const x = s.x - X, z = s.z - Z, rot = Math.atan2(-s.uz, s.ux), at = (a, b) => [x + s.ux * a - s.nx * b, z + s.uz * a - s.nz * b], bx = (B, a, y, b, w, h, d, col, e = 0) => { const [px, pz] = at(a, b); B.box(px, y, pz, w, h, d, col, e, rot); };
  P.m(-1, 1.35); for (const a of [-2.1, -0.7, 0.7, 2.1]) bx(P, a, 0, 0.72, 0.07, 2.45, 0.07, "#59615f"); for (const a of [-2.1, 2.1]) bx(P, a, 0, -0.45, 0.07, 2.45, 0.07, "#59615f"); bx(P, 0, 2.45, 0.12, 4.7, 0.09, 1.65, "#3a4341"); bx(P, 0, 2.54, 0.12, 4.5, 0.05, 1.45, "#2b3230"); for (const a of [-1.4, 0, 1.4]) bx(P.glass, a, 0.35, 0.72, 1.3, 1.95, 0.012, "#9fb8b3"); P.m(L.wood, 1); for (let i = 0; i < 4; i++) bx(P, 0, 0.42, 0.2 + i * 0.1, 3.1, 0.035, 0.08, [2.2, 1.9, 1.5]); P.m(-1, 1.4); for (const a of [-1.3, 0, 1.3]) bx(P, a, 0, 0.35, 0.06, 0.42, 0.34, "#59615f");
  P.m(-1, 0.4); bx(P, 0, 2.41, 0.15, 3.6, 0.03, 0.1, "#eefaff", 4); lamp(...at(0, 0.15).flatMap((q, i) => (i ? [2.38, q] : [q])), LED, 24, 9, 0, 2.6); bx(P, 2.1, 0.4, 0.13, 0.1, 1.8, 1.1, "#1b2120"); { const id = `${Math.round(s.x)}${Math.round(s.z)}`; adPanel(near, id, ...at(2.045, 0.13).flatMap((q, i) => (i ? [1.3, q] : [q])), -s.ux, -s.uz); adPanel(near, `${id}b`, ...at(2.155, 0.13).flatMap((q, i) => (i ? [1.3, q] : [q])), s.ux, s.uz); } lamp(...at(1.4, 0.13).flatMap((q, i) => (i ? [1.3, q] : [q])), [0.85, 1, 0.95], 4, 5, 2);
  P.m(-1, 1.35); const [sx, sz] = at(-2.9, -0.2); P.cyl(sx, 0, sz, 0.045, 0.045, 2.95, "#59615f", 0, 10); P.m(-1, 0.4); { const [q, w] = at(-2.9, 0.1); P.box(q, 2.25, w, 0.05, 0.7, 0.5, "#30383a", 0, rot); P.box(q, 1.3, w, 0.05, 0.75, 0.36, "#30383a", 0, rot); busSign(near, `${Math.round(s.x)}${Math.round(s.z)}`, q, w, s.ux, s.uz); } c.act.push({ kind: "stop", x: s.x + c.offX, z: s.z + c.offZ, nx: s.nx, nz: s.nz, ux: s.ux, uz: s.uz, w: s.w, r: 3.2 });
}
/** 돌하르방. (nx, nz) 쪽을 본다. */
export function harubang(B, x, y, z, nx, nz) {
  const c = [0.19, 0.19, 0.185], d = [0.14, 0.14, 0.137], at = (a, b) => [x + nz * a + nx * b, z - nx * a + nz * b], bl = (a, h, b, rx, ry, rz, col = c, w = 0.05, s = 1) => { const [px, pz] = at(a, b); B.blob(px, y + h, pz, rx * Math.abs(nz) + rz * Math.abs(nx), ry, rz * Math.abs(nz) + rx * Math.abs(nx), col, 0, w, s); };
  B.m(L.concrete, 0.98); B.cyl(x, y, z, 0.35, 0.3, 0.72, c, 0, 22); bl(0, 0.7, 0, 0.335, 0.3, 0.29, c, 0.04, 3); bl(0, 1.16, 0.01, 0.255, 0.33, 0.245, c, 0.03, 5);
  bl(0, 1.44, 0, 0.3, 0.075, 0.29, d, 0.03, 2); bl(0, 1.5, -0.01, 0.215, 0.17, 0.21, d, 0.03, 7);
  for (const s of [-1, 1]) { bl(s * 0.1, 1.22, 0.215, 0.066, 0.062, 0.05, c, 0, 1); bl(s * 0.1, 1.22, 0.24, 0.04, 0.038, 0.032, d, 0, 1); bl(s * 0.255, 1.13, -0.01, 0.045, 0.13, 0.06, c, 0.04, 4); }
  bl(0, 1.12, 0.245, 0.055, 0.115, 0.06, c, 0.02, 1); bl(0, 0.965, 0.215, 0.1, 0.022, 0.035, d, 0, 1);
  bl(0.1, 0.72, 0.285, 0.2, 0.062, 0.06, c, 0.03, 6); bl(-0.1, 0.55, 0.3, 0.2, 0.062, 0.06, c, 0.03, 8); for (let i = 0; i < 4; i++) { bl(-0.055 + i * 0.006, 0.76 - i * 0.027, 0.335, 0.045, 0.012, 0.02, d, 0, 1); bl(0.055, 0.59 - i * 0.027, 0.35, 0.045, 0.012, 0.02, d, 0, 1); }
}
function prop(P, D, I, J, p, X, Z, lamp, c, near) {
  const x = p.x - X, z = p.z - Z, rot = Math.atan2(p.nx, p.nz), f = (a, b) => [x + p.nz * a + p.nx * b, z - p.nx * a + p.nz * b], bx = (B, a, y, b, w, h, d, col, e = 0) => { const [px, pz] = f(a, b); B.box(px, y, pz, w, h, d, col, e, rot); };
  const act = (kind, r = 2) => c.act.push({ kind, p, x: p.x + c.offX + p.nx * 0.5, z: p.z + c.offZ + p.nz * 0.5, nx: p.nx, nz: p.nz, r, id: `${kind}${Math.round(p.r * 1e6)}` });
  if (p.kind === "vending") {
    const col = ["#a32a20", "#1f5588", "#dcdcd2"][Math.floor(p.r * 3)]; P.m(-1, 0.32); bx(P, 0, 0.08, 0, 1.08, 1.8, 0.76, col); P.m(-1, 0.8); bx(P, 0, 0, 0, 0.98, 0.08, 0.68, "#15191a"); P.m(-1, 0.3); bx(P, -0.1, 0.92, 0.37, 0.78, 0.86, 0.04, "#0d1112"); bx(P, -0.1, 0.96, 0.385, 0.7, 0.78, 0.02, "#e4f4ee", 0.85); bx(P, -0.1, 1.8, 0.37, 0.98, 0.07, 0.05, "#fff3d6", 2.2); D.m(-1, 0.3);
    for (let j = 0; j < 3; j++) { bx(D, -0.1, 0.97 + j * 0.255, 0.41, 0.7, 0.012, 0.05, "#3b4442"); for (let i = 0; i < 6; i++) { const [cx, cz] = f(-0.38 + i * 0.112, 0.415), y = 0.985 + j * 0.255; D.cyl(cx, y, cz, 0.032, 0.032, 0.13, ["#b9321f", "#d9a42c", "#2f7d5a", "#2c5f94", "#e9e4d3", "#5a3522"][(i * 5 + j * 2 + Math.floor(p.r * 9)) % 6], 0.35, 9); bx(D, -0.38 + i * 0.112, 0.965 + j * 0.255 - 0.012, 0.445, 0.05, 0.02, 0.012, j === 1 && i === 2 ? "#ff3b20" : "#9fd6ff", 1.4); } }
    P.m(-1, 0.5); bx(P, 0.4, 1.0, 0.38, 0.14, 0.5, 0.03, "#2b3130"); bx(P, 0, 0.28, 0.38, 0.66, 0.2, 0.03, "#0b0d0d"); lamp(...f(-0.1, 0.75).flatMap((q, i) => (i ? [1.35, q] : [q])), [0.92, 1, 0.92], 9, 7.5, 2, 1.6); act("vending");
  } else if (p.kind === "stone") {
    P.m(L.granite, 0.96); bx(P, 0, 0, 0, 0.86, 0.16, 0.8, [0.5, 0.5, 0.49]); if (TOP.on) harubang(P, x, 0.16, z, p.nx, p.nz);
  } else if (p.kind === "field") {
    // 모래 운동장: 석회 줄, 골대, 조회대, 철봉, 반쯤 묻은 타이어, 공 하나
    const { w, h } = p, H = w / 2, V = h / 2, chalk = (a0, b0, a1, b1) => { const L = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(L / 0.55)), t0 = Math.atan2(b1 - b0, a1 - a0); for (let i = 0; i < n; i++) { const q = hash(p.r, a0, b0, i, a1), k = (i + 0.5) / n; if (q < 0.09 || hash(p.r, a0, b0, Math.floor(i / 5), b1) < 0.1) continue; const [px, pz] = f(a0 + (a1 - a0) * k, b0 + (b1 - b0) * k); P.box(px, 0.013, pz, (L / n) * (0.8 + q * 0.3), 0.004, 0.06 + q * 0.05, [0.34 + q * 0.18, 0.31 + q * 0.18, 0.25 + q * 0.18], 0, rot - t0 + (q - 0.5) * 0.05); } };
    P.m(-1, 0.95); for (const s of [-1, 1]) { chalk(-H, s * V, H, s * V); chalk(s * H, -V, s * H, V); const k = Math.min(11, w * 0.17), e = V * 0.56; chalk(s * H, -e, s * (H - k), -e); chalk(s * H, e, s * (H - k), e); chalk(s * (H - k), -e, s * (H - k), e); } chalk(0, -V, 0, V); { const R = h * 0.17; for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.2832, b = ((i + 1) / 26) * 6.2832; chalk(Math.cos(a) * R, Math.sin(a) * R, Math.cos(b) * R, Math.sin(b) * R); } }
    const T = (B, a, y, b, a1, y1, b1, r, col, seg = 8) => { const [x0, z0] = f(a, b), [x1, z1] = f(a1, b1); B.tube([x0, y, z0], [x1, y1, z1], r, col, 0, seg); }, G = Math.min(3.1, h * 0.1), hg = 2.15;
    for (const s of [-1, 1]) {
      const g = s * H, bk = g + s * 1.35, wt = [0.62, 0.61, 0.57]; P.m(-1, 0.55); for (const b of [-G, G]) { T(P, g, 0, b, g, hg, b, 0.055, wt); T(P, g, hg, b, g + s * 0.45, hg, b, 0.03, wt); T(P, g + s * 0.45, hg, b, bk, 0.04, b, 0.03, wt); T(P, g, 0.04, b, bk, 0.04, b, 0.03, wt); } T(P, g, hg, -G, g, hg, G, 0.055, wt); T(P, g + s * 0.45, hg, -G, g + s * 0.45, hg, G, 0.03, wt); T(P, bk, 0.04, -G, bk, 0.04, G, 0.03, wt);
      D.m(-1, 0.9); const net = [0.3, 0.33, 0.32], n = Math.round(G * 2 / 0.3); for (let i = 0; i <= n; i++) { const b = -G + (2 * G * i) / n; T(D, g + s * 0.45, hg, b, bk, 0.04, b, 0.006, net, 3); T(D, g, hg, b, g + s * 0.45, hg, b, 0.006, net, 3); } for (let i = 1; i < 8; i++) { const k = i / 8, a = g + s * (0.45 + 0.9 * k), y = hg - (hg - 0.04) * k; T(D, a, y, -G, a, y, G, 0.006, net, 3); for (const b of [-G, G]) T(D, g, y, b, a, y, b, 0.006, net, 3); }
    }
    const o = V + 3.1; if (w > 40) {
      // 조회대
      P.m(L.concrete, 0.95); bx(P, 0, 0, o + 1.4, 5.4, 1.05, 2.8, [1.5, 1.48, 1.4]); for (let i = 0; i < 4; i++) bx(P, 3.0 + i * 0.3, 0, o + 1.4, 0.3, 0.84 - i * 0.21, 1.3, [1.45, 1.43, 1.36]); P.m(-1, 0.6); for (const a of [-2.4, 2.4]) for (const b of [0.35, 2.45]) { const [px, pz] = f(a, o + b); P.cyl(px, 1.05, pz, 0.05, 0.05, 2.45, "#c9cbc4", 0, 10); } bx(P, 0, 3.5, o + 1.4, 5.7, 0.12, 3.1, "#2c5a86"); bx(P, 0, 3.42, o + 1.4, 5.5, 0.08, 2.9, "#b9bdb8"); T(P, -2.4, 1.95, o + 2.45, 2.4, 1.95, o + 2.45, 0.022, "#c9cbc4"); T(P, -2.4, 1.5, o + 2.45, 2.4, 1.5, o + 2.45, 0.018, "#c9cbc4"); P.m(-1, 0.6); bx(P, 0.9, 1.05, o + 0.7, 0.62, 1.08, 0.42, "#6a4a30");
      // 깃대 셋
      for (const a of [-4.2, -4.9, -5.6]) { const [px, pz] = f(a, o + 1.6); P.m(-1, 0.45); P.cyl(px, 0, pz, 0.045, 0.03, a === -4.9 ? 8.2 : 7.4, "#b9bfbd", 0, 8); }
    }
    // 철봉과 타이어
    { const a0 = H - 3, b0 = -V - 2.2; for (let i = 0; i < 4; i++) { const y = 1.2 + i * 0.28; P.m(-1, 0.6); T(P, a0 - i * 1.7, 0, b0, a0 - i * 1.7, y + 0.06, b0, 0.045, "#2f6a86"); if (i === 3) T(P, a0 - 6.8, 0, b0, a0 - 6.8, y + 0.06, b0, 0.045, "#2f6a86"); P.m(-1, 0.4); T(P, a0 - i * 1.7, y, b0, a0 - i * 1.7 - 1.7, y, b0, 0.016, "#aab0ae"); } P.m(-1, 0.92); const ax = f(0, 1).map((q, i) => q - f(0, 0)[i]); for (let i = 0; i < 9; i++) { const [px, pz] = f(-H + 3 + i * 1.05, b0); P.ring(px, 0.02, pz, 0.33, 0.095, ax, ["#8a3a31", "#b08a3a", "#3a6352", "#3c5b7c", "#a9a598"][i % 5], 0, 20, 7); } }
    if (TOP.on) { const [px, pz] = f((p.r - 0.5) * w * 0.7, (hash(p.r) - 0.5) * h * 0.7); P.m(-1, 0.7); P.blob(px, 0.11, pz, 0.11, 0.11, 0.11, "#d9d6cb"); }
  } else if (p.kind === "lot") {
    // 빈터 주차장: 덧깐 아스팔트, 칠이 벗겨진 줄, 카스토퍼, 요금 안내판, 등 하나
    const { w, h, n, k } = p, H = h / 2, line = (a0, b0, a1, b1, wd = 0.11) => { const Ln = Math.hypot(a1 - a0, b1 - b0), m = Math.max(1, Math.round(Ln / 0.8)), t0 = Math.atan2(b1 - b0, a1 - a0); for (let i = 0; i < m; i++) { const q = hash(p.r, a0, b0, i, b1); if (q < 0.07) continue; const t = (i + 0.5) / m, [px, pz] = f(a0 + (a1 - a0) * t, b0 + (b1 - b0) * t), v = 0.3 + q * 0.2; P.box(px, 0.024, pz, (Ln / m) * (q < 0.2 ? 0.7 : 1.01), 0.004, wd, [v, v, v * 0.96], 0, rot - t0); } };
    P.m(L.asphalt, 0.95); { const t = 0.72 + p.r * 0.35; bx(P, 0, 0, 0, w + 0.5, 0.024, h + 0.5, [t, t, t * 1.02]); }
    P.m(-1, 0.8); for (let row = 0; row < k; row++) { const s = row ? 1 : -1, m0 = row ? 2 : 0; for (let m = m0; m <= n; m++) line((m - n / 2) * 2.5, s * (H - 0.15), (m - n / 2) * 2.5, s * (H - 5.15)); line((m0 - n / 2) * 2.5, s * (H - 5.15), w / 2, s * (H - 5.15)); }
    P.m(L.concrete, 0.95); for (let row = 0; row < k; row++) for (let m = row ? 2 : 0; m < n; m++) { const s = row ? 1 : -1; if (hash(p.r, row, m, "s") < 0.12) continue; bx(P, (m + 0.5 - n / 2) * 2.5, 0.024, s * (H - 0.42), 1.7, 0.1, 0.14, [1.5, 1.48, 1.4]); }
    // 뒤쪽 볼라드. 사이로 드나들 수 있다.
    P.m(-1, 0.6); for (let m = 0; m <= n; m++) { const [px, pz] = f((m - n / 2) * 2.5, -H - 0.35); P.cyl(px, 0, pz, 0.055, 0.055, 0.78, "#c9a12c", 0, 10); P.cyl(px, 0.5, pz, 0.058, 0.058, 0.12, "#22282a", 0, 10); }
    { const [px, pz] = f(-w / 2 - 0.35, H - 0.2); P.m(-1, 0.6); P.cyl(px, 0, pz, 0.04, 0.04, 2.7, "#8d9592", 0, 10); bx(P, -w / 2 - 0.35, 1.72, H - 0.13, 0.78, 1.02, 0.05, "#2b3230"); lotSign(near, p, ...f(-w / 2 - 0.35, H - 0.13).flatMap((q, i) => (i ? [2.23, q] : [q])), p.nx, p.nz); }
    { const [px, pz] = f(w / 2 + 0.2, k === 2 ? 0 : -H + 5.1); P.m(-1, 0.6); P.cyl(px, 0, pz, 0.075, 0.05, 4.7, "#6f7875", 0, 10); bx(P, w / 2 - 0.25, 4.66, k === 2 ? 0 : -H + 5.1, 0.95, 0.07, 0.22, "#6f7875"); P.m(-1, 0.4); bx(P, w / 2 - 0.4, 4.63, k === 2 ? 0 : -H + 5.1, 0.6, 0.03, 0.17, "#fff1d8", 5); lamp(...f(w / 2 - 0.4, k === 2 ? 0 : -H + 5.1).flatMap((q, i) => (i ? [4.5, q] : [q])), [1, 0.93, 0.8], 34, 13, 1, 2.6); }
  } else if (p.kind === "phone") {
    P.m(-1, 1.35); for (const [a, b] of [[-0.48, -0.48], [0.48, -0.48], [-0.48, 0.48], [0.48, 0.48]]) bx(P, a, 0, b, 0.06, 2.25, 0.06, "#7d8683"); P.m(-1, 0.45); bx(P, 0, 2.25, 0, 1.12, 0.26, 1.12, "#24564a"); for (const a of [-0.48, 0.48]) bx(P.glass, a, 0.3, 0, 0.012, 1.9, 0.86, "#9fb8b3"); bx(P.glass, 0, 0.3, -0.48, 0.86, 1.9, 0.012, "#9fb8b3"); P.m(-1, 0.4); bx(P, 0, 2.21, 0, 0.6, 0.03, 0.6, "#fff0cf", 3.6);
    const [px, pz] = f(0, -0.3); I.put("korean_public_payphone_01", px, 1.0, pz, rot, 1); P.m(-1, 0.6); bx(P, 0, 0.92, -0.32, 0.6, 0.06, 0.34, "#59615f"); lamp(...f(0, 0).flatMap((q, i) => (i ? [2.1, q] : [q])), [1, 0.86, 0.6], 15, 7.5, 2, 1.6); act("phone", 2.2);
  } else if (p.kind === "bike") {
    // 공공 자전거: 낮은 뼈대, 흙받이, 앞바구니
    const col = ["#2f8a5c", "#d8dcd8", "#3a6ea5"][Math.floor(p.r * 3)], R0 = 0.33, q = (a, y, b = 0) => { const [x2, z2] = f(a, b); return [x2, y, z2]; }, ax = (() => { const [x0, z0] = f(0, 0), [x1, z1] = f(1, 0); return [x1 - x0, z1 - z0]; })();
    for (const a of [-0.54, 0.54]) {
      const o = q(a, R0); D.m(-1, 0.85); D.ring(...o, R0 - 0.02, 0.022, ax, "#101213"); D.m(-1, 1.4); D.ring(...o, R0 - 0.048, 0.011, ax, "#a9afac", 0, 26, 5);
      for (let i = 0; i < 14; i++) { const t = (i / 14) * Math.PI * 2; D.tube(q(a, R0, i % 2 ? 0.022 : -0.022), q(a + Math.cos(t) * (R0 - 0.05), R0 + Math.sin(t) * (R0 - 0.05)), 0.0022, "#b9beba", 0, 3); }
      D.tube(q(a, R0, -0.05), q(a, R0, 0.05), 0.026, "#8b9390", 0, 9);
      D.m(-1, 0.5); for (let i = 0; i < 9; i++) { const t0 = 0.35 + i * 0.26, t1 = t0 + 0.27, g = (t, w) => q(a + Math.cos(t) * (R0 + 0.035), R0 + Math.sin(t) * (R0 + 0.035), w); for (const w of [-0.02, 0, 0.02]) D.tube(g(t0, w), g(t1, w), 0.012, "#232827", 0, 5); }
    }
    D.m(-1, 0.42); const T = (a0, y0, a1, y1, r, cc = col, b0 = 0, b1 = 0) => D.tube(q(a0, y0, b0), q(a1, y1, b1), r, cc, 0, 9);
    for (const w of [-0.045, 0.045]) { T(-0.54, R0, -0.1, 0.3, 0.011, col, w, w * 0.6); T(-0.54, R0, -0.19, 0.66, 0.009, col, w, w * 0.4); T(0.54, R0, 0.43, 0.7, 0.014, col, w, w * 0.8); }
    T(-0.1, 0.3, -0.22, 0.78, 0.019); T(-0.1, 0.3, 0.12, 0.36, 0.028); T(0.12, 0.36, 0.41, 0.72, 0.028); T(-0.17, 0.56, 0.2, 0.46, 0.017); T(0.43, 0.66, 0.37, 0.9, 0.024);
    D.m(-1, 1.35); T(-0.22, 0.76, -0.25, 0.9, 0.013, "#b4bab7"); T(0.37, 0.88, 0.345, 1.02, 0.013, "#b4bab7"); T(0.345, 1.02, 0.27, 1.05, 0.011, "#b4bab7", 0.05, 0.27); T(0.345, 1.02, 0.27, 1.05, 0.011, "#b4bab7", -0.05, -0.27);
    T(-0.1, 0.3, -0.02, 0.17, 0.009, "#8b9390", 0.06, 0.07); T(-0.1, 0.3, -0.18, 0.43, 0.009, "#8b9390", -0.06, -0.07); D.ring(...q(-0.1, 0.3, 0.054), 0.078, 0.008, ax, "#777e7b", 0, 22, 5); D.tube(q(-0.1, 0.3, -0.06), q(-0.1, 0.3, 0.06), 0.024, "#777e7b", 0, 9); T(-0.36, 0.33, -0.44, 0.02, 0.008, "#8b9390", 0.05, 0.16);
    D.m(-1, 0.8); T(0.29, 1.043, 0.235, 1.063, 0.017, "#141717", 0.2, 0.32); T(0.29, 1.043, 0.235, 1.063, 0.017, "#141717", -0.2, -0.32); for (const w of [0.09, -0.09]) bx(D, -0.02, 0.15, w, 0.09, 0.02, 0.07, "#141717");
    { const [sx, sz] = f(-0.29, 0); D.soft(sx, 0.9, sz, 0.26, 0.055, 0.15, 0.026, "#17191a", rot, 0.01, 3); const [s2, z2] = f(-0.16, 0); D.soft(s2, 0.905, z2, 0.14, 0.04, 0.05, 0.018, "#17191a", rot, 0, 3); }
    // 바구니
    D.m(-1, 0.55); const by = 0.74, bh = 0.24, bw = 0.17, b0 = 0.45, b1 = 0.74; for (let j = 0; j < 4; j++) { const y = by + (bh * j) / 3, e = 0.02 * j, r = j === 3 ? 0.008 : 0.0035; T(b0, y, b1 + e, y, r, "#2a2f2e", -bw - e, -bw - e); T(b0, y, b1 + e, y, r, "#2a2f2e", bw + e, bw + e); T(b1 + e, y, b1 + e, y, r, "#2a2f2e", -bw - e, bw + e); T(b0, y, b0, y, r, "#2a2f2e", -bw - e, bw + e); }
    for (let i = 0; i <= 7; i++) { const w = -bw + (bw * 2 * i) / 7, w2 = w * 1.12, aa = b0 + ((b1 - b0) * i) / 7, a2 = b0 + ((b1 + 0.06 - b0) * i) / 7; T(b1, by, b1 + 0.06, by + bh, 0.003, "#2a2f2e", w, w2); T(b0, by, b0, by + bh, 0.003, "#2a2f2e", w, w2); T(aa, by, a2, by + bh, 0.003, "#2a2f2e", -bw, -bw - 0.06); T(aa, by, a2, by + bh, 0.003, "#2a2f2e", bw, bw + 0.06); T(b0, by, b1, by, 0.003, "#2a2f2e", w, w); }
    bx(D, 0.775, 0.68, 0, 0.03, 0.045, 0.06, "#f3efe2", 0.25); bx(D, -0.895, 0.5, 0, 0.02, 0.05, 0.07, "#a3231a", 0.2); act("bike", 2.2);
  } else for (let i = 0; i < 3; i++) { const q = hash(p.r, i), [cx, cz] = f(-0.55 + i * 0.55, 0); if (q < 0.4) pot(D, cx, cz, q * 2.4); else if (q < 0.55) J.put("potted_plant_02", cx, 0, cz, q * 40, 0.8); else J.put(["plastic_crate_01", "cardboard_box_01", "plastic_crate_02", "trashbag"][Math.floor(q * 40) % 4], cx, 0, cz, rot + q, 1.05); }
}
/** 주유기 두 대와 지붕, 길가의 값 안내판. 건물과 겹치면 길 쪽으로 옮기고 지붕은 뺀다. */
function fuel(P, s, X, Z, lamp, c, tile, cell) {
  const road = tile.nearRoad(s.x, s.z); if (!road) return; const l = Math.hypot(road.x - s.x, road.z - s.z) || 1, nx = (road.x - s.x) / l, nz = (road.z - s.z) / l, hit = (x, z) => cell.buildings.some(b => Math.abs(b.cx - x) < 90 && Math.abs(b.cz - z) < 90 && pointInPoly(x, z, b.poly)), box = (x, z, a, b) => [[-a, -b], [a, -b], [a, b], [-a, b], [0, 0]].some(([p, q]) => hit(x + nz * p + nx * q, z - nx * p + nz * q)); let sx = s.x, sz = s.z, roof = road.gap > 6 && !box(sx, sz, 5, 3.4);
  if (!roof) { const k = road.gap - 2.3; if (k > 0) { sx += nx * k; sz += nz * k; } const r2 = tile.nearRoad(sx, sz); if (r2 && r2.gap < 1.5) { sx -= nx * (2 - r2.gap); sz -= nz * (2 - r2.gap); } if (box(sx, sz, 1.6, 0.6)) return; }
  const x = sx - X, z = sz - Z, rot = Math.atan2(nx, nz), f = (a, b) => [x + nz * a + nx * b, z - nx * a + nz * b], bx = (a, y, b, w, h, d, col, e = 0) => { const [px, pz] = f(a, b); P.box(px, y, pz, w, h, d, col, e, rot); }, tone = ["#c8372c", "#1f6b4a", "#24569a", "#d8891f"][Math.floor(hash(s.name, Math.round(s.x)) * 4)], at = roof ? [-2.2, 2.2] : [0];
  P.m(L.concrete, 0.95); bx(0, 0, 0, roof ? 6.4 : 1.9, 0.16, 1.05, [1.6, 1.58, 1.5]);
  for (const a of at) { P.m(-1, 0.35); bx(a, 0.16, 0, 0.92, 1.75, 0.5, "#e4e5e1"); bx(a, 1.91, 0, 0.98, 0.2, 0.56, tone); for (const q of [-1, 1]) { bx(a, 1.28, q * 0.255, 0.6, 0.42, 0.02, "#0c1012"); bx(a, 1.42, q * 0.268, 0.5, 0.1, 0.006, "#ffcf6a", 1.6); bx(a, 1.3, q * 0.268, 0.5, 0.08, 0.006, "#ffcf6a", 1.1); for (const k of [-0.24, 0, 0.24]) { bx(a + k, 0.72, q * 0.27, 0.11, 0.3, 0.08, ["#2c8a4e", "#c9a12c", "#22282a"][Math.round(k * 4) + 1]); const [x0, z0] = f(a + k, q * 0.3), [x1, z1] = f(a + k * 1.5, q * 0.42); P.tube([x0, 0.78, z0], [x1, 0.3, z1], 0.016, "#101314", 0, 6); P.tube([x1, 0.3, z1], [...f(a + k * 1.2, q * 0.3).flatMap((v, i) => (i ? [1.1, v] : [v]))], 0.016, "#101314", 0, 6); } } }
  if (roof) { P.m(-1, 0.5); for (const a of [-3.0, 3.0]) bx(a, 0.16, 0, 0.3, 4.6, 0.3, "#dfe1de"); bx(0, 4.75, 0, 10.4, 0.6, 7.2, "#f0f0ec"); bx(0, 4.95, 0, 10.46, 0.2, 7.26, tone); P.m(-1, 0.4); for (const a of [-3.2, 0, 3.2]) for (const b of [-1.9, 1.9]) bx(a, 4.72, b, 1.1, 0.03, 0.5, "#f4fbff", 3.4); lamp(...f(-2, 0).flatMap((q, i) => (i ? [4.5, q] : [q])), LED, 60, 14, 0, 2.8); lamp(...f(2, 0).flatMap((q, i) => (i ? [4.5, q] : [q])), LED, 60, 14, 0, 2.8); } else lamp(...f(0, 0.9).flatMap((q, i) => (i ? [2.3, q] : [q])), LED, 16, 8, 2);
  const e = roof ? 3.5 : 1.15, h = 0.6; [[-e, -h], [e, -h], [e, h], [-e, h]].forEach((p, i, r) => { const a = f(...p), b = f(...r[(i + 1) % 4]), m = [[0, -1], [1, 0], [0, 1], [-1, 0]][i], o = f(0, 0), n = f(...m); c.edges.push([a[0] + X + c.offX, a[1] + Z + c.offZ, b[0] + X + c.offX, b[1] + Z + c.offZ, n[0] - o[0], n[1] - o[1]]); });
  c.act.push({ kind: "fuel", name: s.name, x: sx + c.offX + nx * 0.9, z: sz + c.offZ + nz * 0.9, nx, nz, r: 2.4 });
}
function subway(P, D, s, X, Z, lamp, c, data, near) {
  const road = data.nearRoad(s.x, s.z); let nx = 0, nz = 1; if (road) { const l = Math.hypot(road.x - s.x, road.z - s.z) || 1; nx = (road.x - s.x) / l; nz = (road.z - s.z) / l; }
  const x = s.x - X, z = s.z - Z, rot = Math.atan2(nx, nz), f = (a, b) => [x + nz * a + nx * b, z - nx * a + nz * b], bx = (B, a, y, b, w, h, d, col, e = 0) => { const [px, pz] = f(a, b); B.box(px, y, pz, w, h, d, col, e, rot); };
  P.m(L.granite, 1); for (const a of [-1.65, 1.65]) bx(P, a, 0, -1.6, 0.26, 1.05, 4.6, [2.4, 2.35, 2.2]); for (const a of [-1.65, 1.65]) bx(P.glass, a, 1.05, -1.6, 0.02, 1.5, 4.4, "#9fb8b3"); P.m(-1, 1.35); for (const a of [-1.65, 1.65]) for (const b of [0.65, -0.8, -2.3, -3.8]) bx(P, a, 1.05, b, 0.08, 1.65, 0.08, "#59615f"); bx(P, 0, 2.7, -1.5, 3.7, 0.14, 5.2, "#2d3533"); P.m(-1, 0.9); bx(P, 0, 0, -3.85, 3.2, 2.7, 0.1, "#0b0e0f"); P.m(-1, 1); bx(P, 0, 0.004, -1.8, 3, 0.006, 4.1, "#040505"); P.m(L.granite, 1); for (let i = 0; i < 9; i++) bx(P, 0, 0.012, 0.35 - i * 0.42, 3, 0.012, 0.34 - i * 0.012, [2.3 - i * 0.2, 2.2 - i * 0.2, 2.1 - i * 0.19]); P.m(-1, 0.5); for (let i = 0; i < 9; i++) bx(P, 0, 0.026, 0.5 - i * 0.42, 3, 0.006, 0.05, "#b98a1f");
  P.m(-1, 0.4); bx(P, 0, 2.66, -0.9, 0.16, 0.03, 2.6, "#eafcff", 4); lamp(...f(0, -0.6).flatMap((q, i) => (i ? [2.6, q] : [q])), LED, 34, 10, 0, 3); bx(P, 0, 2.52, 1.12, 3.7, 0.56, 0.12, "#123c33", 0); { const [q, w] = f(0, 1.12); stationSign(near, s.name, q, 2.8, w, nx, nz); } lamp(...f(0, 1.9).flatMap((q, i) => (i ? [2.6, q] : [q])), [0.9, 1, 0.95], 8, 8, 2);
  c.act.push({ kind: "subway", name: s.name, x: s.x + c.offX + nx * 1.4, z: s.z + c.offZ + nz * 1.4, nx, nz, r: 3 });
}
