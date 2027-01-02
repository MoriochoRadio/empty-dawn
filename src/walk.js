/* 거리의 사람이 걷는다. 발이 미끄러지지 않게, 걸음 각은 지나온 거리로만 돌린다. */
const LEG = 0.85, turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
export class Walk {
  /** home 둘레 range 미터 안을 길 방향(ux, uz)으로 오간다 */
  constructor(mesh, world, { range = 10, pace = 1.15, foot = null } = {}) {
    Object.assign(this, { mesh, world, range, pace, foot, v: 0, to: null, wait: 2 + Math.random() * 5, ph: Math.random() * 6, far: 0, gone: false }); this.home = { x: mesh.position.x, z: mesh.position.z };
    const r = world.roadPoint(this.home.x, this.home.z, 0, 40, 0); this.u = r ? [r.ux, r.uz] : [Math.sin(mesh.rotation.y), Math.cos(mesh.rotation.y)];
  }
  /** 거기까지 막힌 데가 없는지 */
  open(x, z) { const p = this.mesh.position, L = Math.hypot(x - p.x, z - p.z), q = { x: 0, z: 0 }; for (let d = 0.4; d <= L + 0.5; d += 0.4) { const a = q.x = p.x + ((x - p.x) * d) / L, b = q.z = p.z + ((z - p.z) * d) / L; if (this.world.inside(a, b)) return false; this.world.collide(q, 0.4); if (Math.hypot(q.x - a, q.z - b) > 0.05) return false; } return true; }
  pick() {
    for (let i = 0; i < 8; i++) { const s = (Math.random() * 2 - 1) * this.range, o = (Math.random() - 0.5) * 0.5, x = this.home.x + this.u[0] * s - this.u[1] * o, z = this.home.z + this.u[1] * s + this.u[0] * o; if (Math.hypot(x - this.mesh.position.x, z - this.mesh.position.z) > this.range * 0.35 && this.open(x, z)) return (this.to = { x, z }); }
    this.wait = 6;
  }
  /** 인사를 마치고 길을 따라 떠난다 */
  leave(from) { const p = this.mesh.position, s = (p.x - from.x) * this.u[0] + (p.z - from.z) * this.u[1] < 0 ? -1 : 1; for (const k of [s, -s]) for (const d of [60, 36, 20, 10]) { const x = p.x + this.u[0] * k * d, z = p.z + this.u[1] * k * d; if (this.open(x, z)) { this.to = { x, z }; this.gone = true; this.wait = 0; return true; } } return false; }
  /** hold 면 멈춰 선다. 움직이는 중이면 true */
  update(dt, hold) {
    const m = this.mesh, d = m.doll, p = m.position; if (!d || m.seated) return false; dt = Math.min(dt, 0.05);
    if (hold) { if (!this.gone) this.to = null; this.wait = Math.max(this.wait, 2.5); } else if (!this.to && (this.wait -= dt) < 0) { this.pick(); }
    let want = 0, yaw = m.rotation.y; if (this.to && !hold) { const dx = this.to.x - p.x, dz = this.to.z - p.z, L = Math.hypot(dx, dz), e = turn(yaw, Math.atan2(dx, dz)); m.rotation.y += Math.max(-2.6 * dt, Math.min(2.6 * dt, e * Math.min(1, dt * 5))); want = Math.abs(e) > 0.9 ? 0 : Math.min(this.pace, 0.25 + L * 0.9) * (1 - Math.abs(e) * 0.6); if (L < 0.18) { this.to = null; this.wait = this.gone ? 1e9 : 9 + Math.random() * 12; want = 0; } }
    this.v += (want - this.v) * (1 - Math.exp(-dt * 4)); if (this.v < 0.02 && !want) { this.v = 0; if (d.gait) { d.gait = null; d.iw = 0; d.inner.position.y = 0; } return false; }
    const s = this.v * dt, nx = p.x + Math.sin(m.rotation.y) * s, nz = p.z + Math.cos(m.rotation.y) * s; if (this.world.inside(nx, nz)) { this.to = null; this.wait = 3; this.v = 0; return false; } p.x = nx; p.z = nz;
    const k = Math.min(1, 0.3 + (this.v / this.pace) * 0.7) * Math.min(1, this.v * 4), A = 0.4 * Math.max(0.3, k), was = Math.floor(this.ph / Math.PI); this.ph += (s / d.scale.x) * (2 * Math.PI) / (4 * LEG * Math.sin(A)); if (Math.floor(this.ph / Math.PI) !== was) this.foot?.(p);
    d.gait = Object.assign(d.gait || { run: 0, back: 0, low: 0, air: 0, real: 1 }, { ph: this.ph, k }); return true;
  }
}
