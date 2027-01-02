import * as THREE from "three";
import { oneCar, paintOf, CARS } from "./kit/car.js";
import { takeCar } from "./kit/city.js";
import { makeCockpit, drawDash, drawNav, SEAT } from "./kit/cockpit.js";
import { Limb } from "./kit/limb.js";
import { K } from "./kit/core.js";
import { clamp, hash, lerp } from "./util.js";

/* 차 한 대: 몰기, 부딪치기, 세워 두기. h 는 앞머리가 향하는 각이고 앞은 (cos h, -sin h) 이다. */
const SPEC = { sedan: { max: 31, acc: 4.4, base: 2.8, half: 2.3, hw: 0.93, name: "승용차" }, suv: { max: 29, acc: 4.0, base: 2.78, half: 2.25, hw: 0.95, name: "SUV" }, mini: { max: 25, acc: 3.5, base: 2.31, half: 1.8, hw: 0.82, name: "경차" }, truck: { max: 23, acc: 2.9, base: 3.26, half: 2.5, hw: 0.95, name: "트럭" } };
export const carName = t => SPEC[t]?.name || "차";
/** 세워 둔 차의 사정은 늘 같다: 문이 열려 있는지, 기름이 얼마나 남았는지 */
export const openCar = id => hash(id, "open") < 0.62;
/* 바퀴 자국: 땅에 눌어붙는 검은 띠. 오래된 것부터 지워진다 */
const SK = 900;
export class Skids {
  constructor() { const g = new THREE.BufferGeometry(); this.p = new THREE.BufferAttribute(new Float32Array(SK * 12), 3).setUsage(THREE.DynamicDrawUsage); this.a = new THREE.BufferAttribute(new Float32Array(SK * 4), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute("position", this.p); g.setAttribute("a", this.a); const I = []; for (let i = 0; i < SK; i++) I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3); g.setIndex(I); this.n = 0; this.last = {};
    this.o = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: "attribute float a;varying float k;varying vec3 w;void main(){k=a;w=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}", fragmentShader: "varying float k;varying vec3 w;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}void main(){gl_FragColor=vec4(vec3(.012),k*(.62+.38*h(floor(w.xz*90.)))*exp(-distance(w,cameraPosition)*.012));}" })); this.o.frustumCulled = false; this.o.renderOrder = 1; }
  /** 바퀴 하나의 자리. k 가 0이면 띠를 끊는다 */
  put(id, x, z, dx, dz, k) { const l = this.last[id]; if (k <= 0.02) { this.last[id] = null; return; } const c = { x, z, k, ax: x - dz * 0.09, az: z + dx * 0.09, bx: x + dz * 0.09, bz: z - dx * 0.09 }; if (!l) { this.last[id] = c; return; } if (Math.hypot(x - l.x, z - l.z) < 0.16) return; const i = (this.n++ % SK) * 4; if (Math.hypot(x - l.x, z - l.z) < 3) { this.p.setXYZ(i, l.ax, 0.045, l.az); this.p.setXYZ(i + 1, l.bx, 0.045, l.bz); this.p.setXYZ(i + 2, c.ax, 0.045, c.az); this.p.setXYZ(i + 3, c.bx, 0.045, c.bz); this.a.setX(i, l.k); this.a.setX(i + 1, l.k); this.a.setX(i + 2, k); this.a.setX(i + 3, k); this.p.needsUpdate = this.a.needsUpdate = true; } this.last[id] = c; }
}
const ALL = new Set();
/* 운전대 쥐는 법. 각은 테 위의 자리(오른쪽 0, 위 90도). 손마다 편한 범위를 벗어나면 떼었다가 반대쪽을 다시 잡는다. */
const D2 = Math.PI / 180, LOCK = 450 * D2, REST = { 1: 14 * D2, [-1]: 166 * D2 }, LO = { 1: -72 * D2, [-1]: 58 * D2 }, HI = { 1: 122 * D2, [-1]: 252 * D2 };
const P = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), SHO = new THREE.Vector3(), POL = new THREE.Vector3(), MM = new THREE.Matrix4();
const hide = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });

export class Car {
  /** d: {type, color, r, x, z, h, fuel, id} */
  constructor(scene, world, d) {
    Object.assign(this, { scene, world, type: d.type, color: d.color, r: d.r, x: d.x, z: d.z, h: d.h, fuel: d.fuel, id: d.id, v: 0, steer: 0, spin: 0, lights: false, on: false, brake: false, look: 0, pitch: -0.05, free: 0, roll: 0, nose: 0, shake: 0, far: false, slip: 0, trunk: d.trunk || 0, rider: null });
    this.s = SPEC[this.type]; this.mesh = oneCar(this.type, this.color, this.r); this.mat = this.mesh.material; scene.add(this.mesh); ALL.add(this); this.place(); this.edges();
  }
  static from(scene, world, a) { const q = a.q, c = a.cell, x = q.x + c.x0, z = q.z + c.z0; takeCar(c, q.id); world.dirty = true; return new Car(scene, world, { type: q.type, color: paintOf(q), r: q.r, x, z, h: q.rot, fuel: 24 + hash(q.id, "fuel") * 62, id: q.id }); }
  get data() { return { type: this.type, color: this.color, r: this.r, h: this.h, fuel: this.fuel, id: this.id, trunk: this.trunk }; }
  get f() { return [Math.cos(this.h), -Math.sin(this.h)]; }
  at(a, b) { const [fx, fz] = this.f; return [this.x + fx * a - fz * b, this.z + fz * a + fx * b]; }
  place() { this.mesh.set(this.x, 0, this.z, this.h, this.spin, this.on && this.brake ? 2 : this.on && this.lights ? 1 : 0, this.roll, this.nose); }
  /** 세워 둔 동안에는 걸을 때 몸이 걸린다. */
  edges() { const l = this.s.half, w = this.s.hw, c = [this.at(-l, -w), this.at(l, -w), this.at(l, w), this.at(-l, w)], [fx, fz] = this.f, n = [[fz, -fx], [fx, fz], [-fz, fx], [-fx, -fz]]; this.wall = c.map((p, i) => [...p, ...c[(i + 1) % 4], ...n[i]]); this.walls(); }
  walls() { this.world.extra.edges = [...ALL].flatMap(q => q.wall || []); }
  enter() {
    this.on = true; this.look = 0; this.pitch = -0.05; this.wall = null; this.walls(); const c = (this.cab = makeCockpit(this.type, this.color)); this.scene.add(c.g); this.navT = this.dashT = 0; if (this.rider) this.seat(this.rider);
    c.hands = {}; this.turn = 0; for (const q of [-1, 1]) { const l = new Limb(q); l.set("wheel"); c.g.add(l.o); c.hands[q] = { l, q, a: REST[q], g: REST[q], swap: 0, from: 0, to: 0 }; }
  }
  leave() { this.on = false; this.v = 0; this.brake = false; if (this.rider) this.rider.parent?.remove(this.rider); if (this.cab) { this.scene.remove(this.cab.g); this.cab.drop(); this.cab = null; } this.mesh.material = this.mat; this.place(); this.edges(); }
  drop() { this.leave(); this.scene.remove(this.mesh); this.mesh.drop(); ALL.delete(this); this.walls(); }
  /** 내려 설 자리. 운전석 쪽이 막혔으면 반대쪽 */
  side() { for (const b of [-1, 1]) for (const a of [0, 0.9, -1]) { const [x, z] = this.at(a, b * (this.s.hw + 0.65)), p = { x, z }; if (this.world.inside(x, z)) continue; this.world.collide(p); if (Math.hypot(p.x - x, p.z - z) < 0.3) return p; } const [x, z] = this.at(-this.s.half - 0.9, 0); return { x, z }; }
  /** k: 누르고 있는 것 {up, down, left, right, hand}. 부딪치면 그 세기를 돌려준다. */
  drive(dt, k, wet) {
    const s = this.s, dry = this.fuel <= 0, n = Math.max(1, Math.ceil((Math.abs(this.v) * dt) / 0.3)); let hit = 0;
    const go = (k.up ? 1 : 0) - (k.down ? 1 : 0); this.brake = (k.down && this.v > 0.4) || (k.up && this.v < -0.4) || !!k.hand; let a = 0;
    if (go > 0) a = this.v < -0.2 ? 8 : dry ? 0 : s.acc * (1 - (Math.max(0, this.v) / s.max) ** 1.5); else if (go < 0) a = this.v > 0.2 ? -8.5 : dry ? 0 : -2.6 * (1 - Math.min(1, -this.v / 6.5)); const v0 = this.v;
    this.v += a * dt; const roll = (go ? 0.1 : 0.75) + this.v * this.v * 0.0012 + (k.hand ? 5.5 : 0) + (wet ? 1.4 : 0); this.v -= Math.sign(this.v) * Math.min(Math.abs(this.v), roll * dt);
    const st = (k.left ? 1 : 0) - (k.right ? 1 : 0), lim = lerp(0.6, 0.075, Math.min(1, Math.abs(this.v) / 27) ** 0.55); const cap = (st ? 13 : 15) * (0.6 / LOCK) * dt; this.st = st; this.steer += clamp((st * lim - this.steer) * Math.min(1, dt * (st ? 7 : 5.5)), -cap, cap);
    // 차머리가 도는 것과 차가 실제로 미끄러져 가는 쪽(beta)을 따로 셈한다. 바퀴가 버티는 힘만큼만 가는 쪽이 머리를 따라온다
    const V0 = Math.abs(this.v), grip = k.hand ? 4.2 : wet ? 5.4 : 8.6; let w = (this.v / s.base) * Math.tan(this.steer); const side = Math.abs(w * this.v), most = k.hand ? 9.5 : grip * (wet ? 1.3 : 1.12); if (side > most) w *= most / side;
    this.yr = (this.yr || 0) + (w - (this.yr || 0)) * Math.min(1, dt * (V0 > 3 ? (wet || k.hand ? 5 : 9) : 30)); w = this.yr; this.beta = clamp((this.beta || 0) - w * dt, -1.15, 1.15); { const lim = V0 > 1 ? grip / V0 : 20, b = this.beta; this.beta -= clamp(b * 9, -lim, lim) * dt; if (Math.abs(this.beta) > Math.abs(b) || this.beta * b < 0) this.beta = 0; } const sl = Math.abs(Math.sin(this.beta)) * V0; if (sl > 0.3) this.v -= Math.sign(this.v) * Math.min(V0, sl * grip * 0.11 * dt * (k.hand ? 2 : 1)); this.lock = (k.hand && V0 > 2) || (k.down && this.v > 9); this.slip = Math.max(0, sl - 0.5) * 1.6 + (this.lock ? 2.4 : 0);
    const acc = (this.v - v0) / Math.max(dt, 1e-3); this.roll += (clamp(w * this.v * 0.0052, -0.05, 0.05) - this.roll) * Math.min(1, dt * 5); this.nose += (clamp(-acc * 0.0032, -0.022, 0.03) - this.nose) * Math.min(1, dt * 5);
    for (let i = 0; i < n; i++) {
      this.h += (w * dt) / n; const [fx, fz] = this.f, mx = Math.cos(this.h + this.beta), mz = -Math.sin(this.h + this.beta); this.x += (mx * this.v * dt) / n; this.z += (mz * this.v * dt) / n;
      for (const q of [s.half - s.hw * 0.9, 0, -s.half + s.hw * 0.9]) { const [x, z] = this.at(q, 0), p = { x, z }; this.world.collide(p, s.hw, s.hw * 0.82); const dx = p.x - x, dz = p.z - z, d = Math.hypot(dx, dz); if (d < 1e-4) continue; const m = Math.min(1, 0.7 / d); this.x += dx * m; this.z += dz * m; this.h += clamp((q * (fz * dx - fx * dz)) / 7, -0.05, 0.05); const into = -(this.v * (fx * dx + fz * dz)) / d; if (into > 0) { hit = Math.max(hit, into); this.v -= Math.sign(this.v) * into * Math.min(1, (Math.abs(fx * dx + fz * dz) / d) * 1.18); } }
    }
    this.spin += (this.v * dt) / 0.33; if (!dry) this.fuel = Math.max(0, this.fuel - dt * (0.006 + Math.abs(this.v) * 0.0011 + (go > 0 ? 0.008 : 0))); this.shake = Math.max(this.shake * Math.exp(-dt * 7), hit > 2 ? Math.min(1, hit / 12) : 0); return hit;
  }
  /** 눈을 둘 자리와 차 안 그림. info: {clock, day, night, goal, street} */
  view(cam, dt, T, info) {
    const s = SEAT[this.type], c = this.cab, v = Math.abs(this.v); this.free += dt; if (this.free > 1.6 && v > 3 && !this.far) { this.look += (this.steer * 0.35 - this.look) * Math.min(1, dt * 1.6); this.pitch += (-0.05 - this.pitch) * Math.min(1, dt * 1.6); }
    const buzz = (Math.sin(T * 47) * 0.0009 + Math.sin(T * 31) * 0.0012) * Math.min(1, v / 9) + Math.sin(T * 60) * this.shake * 0.05, yaw = this.h - Math.PI / 2; this.place(); c.g.visible = !this.far; this.mesh.material = this.far ? this.mat : hide;
    if (this.far) { const a = yaw + this.look, R = 6.6 + v * 0.05, H = 2.5 - this.pitch * 4; let d = R; for (let q = 2; q <= R; q += 0.5) if (this.world.inside(this.x + Math.sin(a) * q, this.z + Math.cos(a) * q)) { d = Math.max(1.5, q - 0.7); break; } this.back = lerp(this.back ?? d, d, Math.min(1, dt * 5)); cam.position.set(this.x + Math.sin(a) * this.back, Math.max(0.6, H) + buzz, this.z + Math.cos(a) * this.back); cam.rotation.set(-0.19 + this.pitch * 0.55, a, 0); return; }
    const [ex, ez] = this.at(-s.ez, -0.36), lean = clamp(-this.look / 2.6, -1, 1) * 0.06; cam.position.set(ex + -Math.sin(yaw - Math.PI / 2) * lean, s.ey + buzz - this.nose * 0.4, ez - Math.cos(yaw - Math.PI / 2) * lean); cam.rotation.set(this.pitch + buzz * 0.7, yaw + this.look, -this.roll * 0.5); c.g.position.set(ex, s.ey, ez); c.g.rotation.set(-this.nose * 0.6, yaw, this.roll * 0.35, "YXZ");
    const turn = this.steer * (LOCK / 0.6); c.wheel.rotation.z = turn; this.grip(c, turn, dt, info.oneHand);
    if ((this.dashT -= dt) < 0) { this.dashT = 0.1; drawDash(c.dash, { v: v * 3.6, gear: this.v < -0.3 ? "R" : v < 0.3 ? "P" : "D", fuel: this.fuel, clock: info.clock, lights: this.lights, day: !info.night }); }
    if ((this.navT -= dt) < 0) { this.navT = 0.2; drawNav(c.nav, { x: this.x, z: this.z, h: this.h, world: this.world, goal: info.goal, street: info.street, night: info.night }); }
  }
  /** 두 손으로 운전대를 끝까지 감는다. 한 손이 다시 잡는 동안 다른 손은 놓지 않는다. one 이면 왼손만 쓴다 */
  grip(c, turn, dt, one) {
    const d = turn - this.turn; this.turn = turn; this.still = Math.abs(d) < 0.004 ? (this.still || 0) + dt : 0; const back = !this.st && Math.abs(d) > 1e-5; c.tilt.updateMatrix(); N.set(0, 0, 1).transformDirection(c.tilt.matrix);
    for (const q of [1, -1]) {
      const h = c.hands[q], o = c.hands[-q]; h.l.o.visible = !(one && q > 0); const lo = one ? -60 * D2 : LO[q], hi = one ? 262 * D2 : HI[q]; let lift = 0;
      if (h.swap > 0) { h.swap = Math.max(0, h.swap - dt / 0.21); const e = 1 - h.swap, k = e * e * (3 - 2 * e); h.to += d * 0.6; h.a = lerp(h.from, h.to, k); lift = Math.sin(e * Math.PI); }
      else if (back || Math.abs(turn) < 0.25) h.a += clamp(REST[q] - h.a, -dt * 5, dt * 5); // 손을 풀어 저절로 돌아오게 둔다
      else { h.a += d; const out = h.a > hi ? 1 : h.a < lo ? -1 : 0; if (out && (o.swap <= 0 || (one && q < 0))) { h.swap = 1; h.from = h.a; h.to = out > 0 ? lo + 26 * D2 : hi - 26 * D2; if (!one && Math.abs(h.to - o.a) < 0.75) h.to = o.a - q * 0.75; }
        else if (this.still > 0.18 && o.swap <= 0 && Math.abs(h.a - REST[q]) > 0.6) { h.swap = 1; h.from = h.a; h.to = REST[q]; } // 다 감은 채로 있으면 편한 자리로 고쳐 쥔다
        else if (out) h.a = clamp(h.a, lo - 0.35, hi + 0.35); }
      h.l.set(lift > 0.3 ? "hold" : "wheel"); const a = h.a, r = c.r; P.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyMatrix4(c.tilt.matrix); X.set(Math.sin(a), -Math.cos(a), 0).transformDirection(c.tilt.matrix);
      const top = clamp((Math.sin(a) - 0.3) / 0.55, 0, 1); SHO.set(q * 0.2, -0.27 - 0.13 * top, 0.1 + 0.03 * top); Z.copy(SHO).sub(P).normalize().multiplyScalar(0.8 + 0.15 * top).add(N.clone().multiplyScalar(0.5 - 0.2 * top)).add(Y.set(Math.cos(a), Math.sin(a), 0).transformDirection(c.tilt.matrix).multiplyScalar(0.34)); Z.addScaledVector(X, -Z.dot(X)).normalize(); Y.crossVectors(Z, X); MM.makeBasis(X, Y, Z); h.l.hand.quaternion.setFromRotationMatrix(MM);
      h.l.hand.position.copy(P).addScaledVector(Y, 0.0285).addScaledVector(Z, 0.1).addScaledVector(N, lift * 0.055); h.l.solve(SHO, POL.set(q * (0.55 + 0.25 * top), -1, 0.1), 0.42 + 0.5 * top);
    }
  }
  /** 옆자리에 태운다. 없으면 null */
  seat(mesh) { if (this.rider && this.rider !== mesh) this.rider.parent?.remove(this.rider); this.rider = mesh; if (mesh && this.cab) { mesh.position.set(0.72, -SEAT[this.type].ey + 0.02, 0.1); mesh.rotation.set(0, Math.PI, 0); this.cab.g.add(mesh); } }
  beam() { if (!this.on || !this.lights) return false; const [fx, fz] = this.f, l = this.s.half - 0.1, y = this.type === "truck" ? 0.86 : 0.72; K.uBeam.value.set(this.x + fx * l, y, this.z + fz * l); K.uBeamD.value.set(fx, -0.045, fz).normalize(); K.uBeamR.value.set(-fz * 0.62, 0, fx * 0.62); K.uBeamK.value.set(46, 0.84, 62, 1); return true; }
}
export const hasCar = t => !!SPEC[t] && !!CARS[t];
