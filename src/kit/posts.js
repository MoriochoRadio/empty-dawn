/* 나무, 전봇대, 가로등, 자판기, 정류장 벽처럼 몸이 걸리는 것들. 두 편이 함께 쓴다. */
const WIDE = { vending: 0.52, phone: 0.62, stone: 0.4 };
/** 칸 안의 둥근 장애물 [x, z, 반지름, 벽인지]. 타일 좌표 */
export function list(c, tile) {
  if (c.posts) return c.posts;
  const o = [...c.trees.map(t => [t.x, t.z, (t.kind === 2 ? 0.22 : 0.16) * t.s]), ...c.poles.map(p => [p.x, p.z, 0.17]), ...c.lamps.filter(l => l.big).map(l => [l.x, l.z, 0.09])];
  for (const p of c.props) {
    if (WIDE[p.kind]) o.push([p.x, p.z, WIDE[p.kind]]);
    if (p.kind === "field" && p.w > 40) for (const a of [-1.7, 0, 1.7]) { const b = p.h / 2 + 4.5; o.push([p.x + p.nz * a + p.nx * b, p.z - p.nx * a + p.nz * b, 1.4, 1]); }
  }
  for (const p of c.cafe || []) if (p.kind === "pot") o.push([p.x, p.z, 0.46]); else if (p.kind === "post" || p.kind === "finger") o.push([p.x, p.z, 0.16]);
  // 정류장 뒷유리와 광고판
  for (const s of c.stops) { const at = (a, b) => o.push([s.x + s.ux * a - s.nx * b, s.z + s.uz * a - s.nz * b, 0.12, 1]); for (let a = -2.1; a <= 2.11; a += 0.35) at(a, 0.72); for (const b of [-0.35, 0, 0.35]) at(2.1, b); }
  // 지하철 입구의 양옆과 뒤
  for (const s of c.subways) {
    const r = tile.nearRoad(s.x, s.z); let nx = 0, nz = 1; if (r) { const l = Math.hypot(r.x - s.x, r.z - s.z) || 1; nx = (r.x - s.x) / l; nz = (r.z - s.z) / l; }
    const at = (a, b) => o.push([s.x + nz * a + nx * b, s.z - nx * a + nz * b, 0.16, 1]); for (let b = -3.9; b <= 0.71; b += 0.38) { at(-1.65, b); at(1.65, b); } for (let a = -1.3; a <= 1.31; a += 0.37) at(a, -3.9);
  }
  return (c.posts = o);
}
/** p 를 장애물 밖으로 밀어낸다. 밀렸으면 true. rad 는 몸 반지름 */
export function pushOut(p, cell, tile, rad) {
  let hit = false;
  for (const [x, z, r] of list(cell, tile)) {
    const dx = p.x - x - tile.offX, dz = p.z - z - tile.offZ, R = r + rad; if (dx > R || dx < -R || dz > R || dz < -R) continue;
    const d = Math.hypot(dx, dz); if (d < R && d > 1e-4) { p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d); hit = true; }
  }
  return hit;
}
