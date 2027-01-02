/* 물리: 길가의 상자, 쓰레기봉투, 화분, 깡통, 고깔, 공이 사람과 차에 밀리고 구르고 날아간다.
   Rapier 엔진은 시작 화면 뒤에서 따로 받는다. 받기 전이거나 못 받으면 물건은 그냥 서 있는다. */
import * as THREE from "three";
import { kitModel } from "./kit/core.js";
import { size } from "./kit/models.js";
import { thing } from "./kit/things.js";
import { list as posts } from "./kit/posts.js";
import { hash } from "./util.js";
import { KIND } from "./kit/loose.js";
const V = new THREE.Vector3(), V2 = new THREE.Vector3(), Q = new THREE.Quaternion(), M = new THREE.Matrix4(), S = new THREE.Vector3(), OFF = new THREE.Vector3(), E = new THREE.Euler();
const LABEL = { trashbag: "쓰레기봉투", cardboard_box_01: "종이 상자", plastic_crate_01: "플라스틱 상자", plastic_crate_02: "플라스틱 상자", potted_plant_02: "화분", can: "빈 깡통", cone: "고깔", ball: "공" };
const made = {}, mat = o => kitModel(new THREE.MeshStandardMaterial(o));
function shape(k, r) {
  if (k === "can") { const g = thing(["coffee", "sikhye", "beer"][Math.floor(r * 2.99)]), w = new THREE.Group(); g.position.y = -0.056; w.add(g); return w; }
  const g = new THREE.Group(), add = (geo, m, y = 0) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = o.receiveShadow = true; g.add(o); };
  if (k === "cone") {
    made.cone ||= (() => { const c = document.createElement("canvas"); c.width = 8; c.height = 128; const q = c.getContext("2d"); q.fillStyle = "#d8481c"; q.fillRect(0, 0, 8, 128); q.fillStyle = "#e9e8e2"; q.fillRect(0, 26, 8, 20); q.fillRect(0, 66, 8, 22); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [new THREE.LatheGeometry([[0.145, 0], [0.13, 0.05], [0.036, 0.66], [0.03, 0.672], [0.022, 0.672], [0.02, 0.6]].map(p => new THREE.Vector2(...p)), 28), mat({ map: t, roughness: 0.55, side: THREE.DoubleSide }), new THREE.BoxGeometry(0.36, 0.035, 0.36), mat({ color: "#1d1f21", roughness: 0.85 })]; })();
    const [a, b, c, d] = made.cone; add(a, b, -0.3); add(c, d, -0.32);
  } else {
    made.ball ||= (() => { const c = document.createElement("canvas"); c.width = 512; c.height = 256; const q = c.getContext("2d"); q.fillStyle = "#e6e3da"; q.fillRect(0, 0, 512, 256); const pent = (x, y, r, sx) => { q.fillStyle = "#1c1e20"; q.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * 6.283 - 1.57; q.lineTo(x + Math.cos(a) * r * sx, y + Math.sin(a) * r); } q.fill(); }; pent(256, 4, 22, 9); pent(256, 252, 22, 9); for (let i = 0; i < 5; i++) { pent(i * 102 + 51, 90, 21, 1.15); pent(i * 102, 166, 21, 1.15); } for (let i = 0; i < 240; i++) { q.fillStyle = `rgba(110,96,74,${hash(i, "bl") * 0.12})`; q.beginPath(); q.arc(hash(i, 1) * 512, hash(i, 2) * 256, 3 + hash(i, 3) * 12, 0, 7); q.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return [new THREE.SphereGeometry(0.11, 32, 20), mat({ map: t, roughness: 0.5 })]; })(); add(...made.ball);
  }
  return g;
}
export class Phys {
  constructor(scene, world, sound) { Object.assign(this, { scene, world, sound, on: false, list: [], seen: new Set(), walls: [], acc: 0, wx: 1e9, wz: 1e9, held: null, hitCar: 0 }); }
  async load() {
    try {
      const R = (this.R = (await import("@dimforge/rapier3d-compat")).default); await R.init(); const w = (this.w = new R.World({ x: 0, y: -9.81, z: 0 })); w.timestep = 1 / 60; this.ground = w.createCollider(R.ColliderDesc.cuboid(3000, 1, 3000).setTranslation(0, -1, 0).setFriction(0.9));
      this.me = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -50, 0)); w.createCollider(R.ColliderDesc.capsule(0.5, 0.27).setTranslation(0, 0.78, 0).setFriction(0.2), this.me);
      this.car = w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(0, -60, 0)); this.on = true;
    } catch (e) { console.warn("물리 엔진을 못 켬", e); }
  }
  add(o) {
    const R = this.R, [kg, form, bounce, rub, snd] = KIND[o.kind], s = o.size, b = this.w.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x, o.y, o.z).setRotation(o.q).setLinearDamping(0.12).setAngularDamping(form === "blob" ? 3.5 : form === "ball" ? 0.55 : 0.5).setSleeping(!o.awake).setCcdEnabled(form === "can" || form === "ball"));
    const d = form === "ball" ? R.ColliderDesc.ball(0.11) : form === "can" ? R.ColliderDesc.cylinder(0.056, 0.03) : form === "cone" ? R.ColliderDesc.cone(0.335, 0.19) : form === "blob" ? R.ColliderDesc.roundCuboid(s.x * 0.3, s.y * 0.3, s.z * 0.3, Math.min(s.x, s.y, s.z) * 0.18) : R.ColliderDesc.cuboid(s.x / 2, s.y / 2, s.z / 2);
    this.w.createCollider(d.setMass(kg).setRestitution(bounce).setFriction(rub), b); if (form === "cone") this.w.createCollider(R.ColliderDesc.cuboid(0.18, 0.018, 0.18).setTranslation(0, -0.317, 0).setMass(0.8).setFriction(0.9), b); Object.assign(o, { b, snd, kg, vx: 0, vy: 0, vz: 0, quiet: 0 }); this.list.push(o); return o;
  }
  /** 칸 하나의 물건들을 물리 세계에 올린다 */
  take(c) {
    for (const q of c.loose || []) { const s = size(q.name).clone().multiplyScalar(q.s); E.set(q.tilt || 0, q.rot, 0, "YXZ"); this.add({ kind: q.name, cell: c, ref: q, size: s, x: q.x + c.x0, y: q.y + s.y / 2, z: q.z + c.z0, q: new THREE.Quaternion().setFromEuler(E) }); }
    const own = (kind, x, z, r, y) => { if (this.world.inside(x, z)) return; const g = shape(kind, r); this.scene.add(g); this.add({ kind, cell: c, mesh: g, x, y, z, q: new THREE.Quaternion().setFromEuler(E.set(0, r * 6, kind === "can" && r > 0.35 ? Math.PI / 2 : 0)), awake: 1 }); };
    for (const a of c.act) if (a.kind === "vending") for (let i = 0; i < 3; i++) { const k = (hash(a.id, i) - 0.5) * 1.7, f = 0.25 + hash(a.id, i, 2) * 0.9; own("can", a.x + a.nx * f + a.nz * k, a.z + a.nz * f - a.nx * k, hash(a.id, i, 3), 0.07); }
    for (const p of c.cell.props) { if (p.kind === "field") own("ball", p.x + c.offX + (hash(p.r, "b") - 0.5) * p.w * 0.3, p.z + c.offZ + (hash(p.r, "c") - 0.5) * p.h * 0.3, hash(p.r, 7), 0.12); if (p.kind === "lot") for (let i = 0; i < 3; i++) { const a = (i - 1) * 0.9 - p.w * 0.2, b = p.h / 2 + 0.5; own("cone", p.x + c.offX + p.nz * a + p.nx * b, p.z + c.offZ - p.nx * a + p.nz * b, hash(p.r, i, 9), 0.34); } }
    for (const s of c.cell.segs) { if (!s.drive || s.w < 5 || hash(s.ax, s.az, "cone") > 0.03) continue; const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 14) continue; const ux = (s.bx - s.ax) / L, uz = (s.bz - s.az) / L; for (let i = 0; i < 4; i++) { const a = L / 2 + i * 1.6, b = s.w / 2 - 0.45 - i * 0.16; own("cone", s.ax + ux * a - uz * b + c.offX, s.az + uz * a + ux * b + c.offZ, hash(s.ax, i), 0.34); } }
  }
  free(c) { this.list = this.list.filter(o => { if (o.cell !== c) return true; if (this.held === o) this.held = null; this.w.removeRigidBody(o.b); if (o.mesh) this.scene.remove(o.mesh); return false; }); }
  /** 둘레의 벽과 기둥을 세운다 */
  fence(x, z) {
    for (const q of this.walls) this.w.removeCollider(q, false); this.walls = []; this.wx = x; this.wz = z; const R = this.R, B = 26, put = d => this.walls.push(this.w.createCollider(d.setFriction(0.6)));
    for (const c of this.world.cellsNear(x, z, B)) { for (const e of c.edges) { const [ax, az, bx, bz, nx, nz] = e; if (e.car && !e.solid) void 0; if (Math.min(ax, bx) > x + B || Math.max(ax, bx) < x - B || Math.min(az, bz) > z + B || Math.max(az, bz) < z - B) continue; const L = Math.hypot(bx - ax, bz - az); if (L < 0.05) continue; put(R.ColliderDesc.cuboid(L / 2, 4, 0.15).setTranslation((ax + bx) / 2 - nx * 0.15, 4, (az + bz) / 2 - nz * 0.15).setRotation(Q.setFromAxisAngle(V.set(0, 1, 0), -Math.atan2(bz - az, bx - ax)).clone())); } for (const [px, pz, r] of posts(c.cell, c.tile)) { const a = px + c.offX, b = pz + c.offZ; if (Math.hypot(a - x, b - z) < B) put(R.ColliderDesc.cylinder(2, r).setTranslation(a, 2, b)); } }
  }
  box(car) { if (this.carS === car.s) return; this.carS = car.s; if (this.carC) this.w.removeCollider(this.carC, false); this.carC = this.w.createCollider(this.R.ColliderDesc.roundCuboid(car.s.half - 0.12, 0.42, car.s.hw - 0.12, 0.1).setTranslation(0, 0.72, 0).setFriction(0.25), this.car); }
  /** s: {x, z, y, walk, car, driving, hour} */
  update(dt, s) {
    if (!this.on) return; const near = new Set(this.world.cellsNear(s.x, s.z, 42)); for (const c of near) if (!this.seen.has(c)) { this.seen.add(c); this.take(c); } for (const c of this.seen) if (!near.has(c) && !(c.group.parent && this.list.some(o => o.cell === c && (o === this.held || Math.hypot(o.b.translation().x - s.x, o.b.translation().z - s.z) < 42))) && (!c.group.parent || !this.world.cellsNear(s.x, s.z, 75).includes(c))) { this.seen.delete(c); this.free(c); }
    if (Math.hypot(s.x - this.wx, s.z - this.wz) > 8 || this.cells !== near.size) { this.cells = near.size; this.fence(s.x, s.z); }
    const walk = s.walk && !s.driving; this.me.setNextKinematicTranslation({ x: s.x, y: walk ? s.y : -50, z: s.z }); if (walk !== this.was) { this.was = walk; this.me.setTranslation({ x: s.x, y: walk ? s.y : -50, z: s.z }, true); }
    const c = s.car; if (c) { this.box(c); const p = { x: c.x, y: 0, z: c.z }, q = Q.setFromAxisAngle(V.set(0, 1, 0), c.h); if (this.lastCar !== c) { this.lastCar = c; this.car.setTranslation(p, true); this.car.setRotation(q, true); } this.car.setNextKinematicTranslation(p); this.car.setNextKinematicRotation(q); } else if (this.lastCar) { this.lastCar = null; this.car.setTranslation({ x: 0, y: -60, z: 0 }, true); }
    const h = this.held; if (h) { const t = h.b.translation(), k = 11; V.set(s.hx - t.x, s.hy - t.y, s.hz - t.z); if (V.length() > 2.2) this.drop(); else { h.b.setLinvel({ x: V.x * k, y: V.y * k, z: V.z * k }, true); const r = h.b.rotation(); Q.set(r.x, r.y, r.z, r.w).slerp(new THREE.Quaternion().setFromAxisAngle(V2.set(0, 1, 0), s.yaw), 1 - Math.exp(-dt * 10)); h.b.setRotation(Q, true); h.b.setAngvel({ x: 0, y: 0, z: 0 }, true); } }
    this.acc = Math.min(0.06, this.acc + dt); let n = 0; while (this.acc >= 1 / 60) { this.acc -= 1 / 60; this.w.step(); n++; } if (!n) return; this.hitCar = 0;
    for (const o of this.list) {
      if (o.b.isSleeping() && o.set) continue; o.set = true; const p = o.b.translation(), r = o.b.rotation(), v = o.b.linvel(); if (p.y < -5) { o.b.setTranslation({ x: o.x, y: o.y, z: o.z }, true); o.b.setLinvel({ x: 0, y: 0, z: 0 }, true); continue; }
      const jolt = Math.hypot(v.x - o.vx, v.y - o.vy, v.z - o.vz); o.vx = v.x; o.vy = v.y; o.vz = v.z; o.quiet -= dt; if (jolt > 0.9 && o.quiet < 0 && o !== h) { const d = Math.hypot(p.x - s.x, p.z - s.z); if (d < 26) { o.quiet = 0.11; this.sound.knock(o.snd, Math.min(1, jolt / 6) / (1 + d * 0.12)); } if (jolt > 3 && d < 6) this.hitCar = Math.max(this.hitCar, jolt * o.kg); }
      if (o.mesh) { o.mesh.position.set(p.x, p.y, p.z); o.mesh.quaternion.set(r.x, r.y, r.z, r.w); } else this.write(o, p, r);
    }
  }
  /** 모아 그리던 물건은 그 자리의 행렬만 고쳐 쓴다 */
  write(o, p, r) { const q = o.ref; Q.set(r.x, r.y, r.z, r.w); OFF.set(0, -o.size.y / 2, 0).applyQuaternion(Q); M.compose(V.set(p.x - o.cell.x0 + OFF.x, p.y + OFF.y, p.z - o.cell.z0 + OFF.z), Q, S.setScalar(q.s)); for (const im of q.ims) { im.setMatrixAt(q.i, M); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; } }
  /** 들 수 있는 가까운 물건 */
  reach(x, z) { let best = null, bd = 1.7; if (!this.on || this.held) return null; for (const o of this.list) { const p = o.b.translation(), d = Math.hypot(p.x - x, p.z - z); if (d < bd && p.y < 1.4) { bd = d; best = o; } } if (!best) return null; const p = best.b.translation(); return { kind: "loose", o: best, x: p.x, z: p.z, r: 1.7, label: `${LABEL[best.kind]} 들기`, low: 1 }; }
  lift(o) { this.held = o; o.b.wakeUp(); for (let i = 0; i < o.b.numColliders(); i++) o.b.collider(i).setSensor(true); }
  drop(v) { const h = this.held; if (!h) return; this.held = null; for (let i = 0; i < h.b.numColliders(); i++) h.b.collider(i).setSensor(false); h.b.setLinvel(v || { x: 0, y: 0, z: 0 }, true); if (v) h.b.setAngvel({ x: (Math.random() - 0.5) * 9, y: (Math.random() - 0.5) * 9, z: (Math.random() - 0.5) * 9 }, true); return h; }
  /** 발로 찬다 */
  kick(x, z, fx, fz, k) { let n = 0; if (!this.on) return 0; for (const o of this.list) { const p = o.b.translation(), dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d > 1.5 || p.y > 0.9 || (dx * fx + dz * fz) / (d || 1) < 0.25) continue; const q = Math.min(k, (k * 5) / (1 + o.kg)); o.b.setLinvel({ x: fx * q, y: q * 0.36, z: fz * q }, true); o.b.setAngvel({ x: fz * q * 2, y: (Math.random() - 0.5) * 4, z: -fx * q * 2 }, true); n++; } return n; }
}
