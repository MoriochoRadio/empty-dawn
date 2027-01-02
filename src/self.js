/* 내 몸: 내려다보면 보이는 다리와 몸통, 그리고 땅에 지는 내 그림자. 머리와 팔은 눈앞의 팔과 겹치지 않게 접어 둔다. */
import * as THREE from "three";
import { Doll, fetchDoll } from "./kit/doll.js";
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
export class Self {
  constructor() { this.g = new THREE.Group(); this.k = 0; this.run = 0; this.air = 0; this.face = 0; }
  async load(prep) {
    const d = await fetchDoll("c1"); this.see = new Doll(d, { arms: ["down", "down"], calm: 1 }); this.cast = new Doll(d, { arms: ["down", "down"] });
    for (const n of ["C_Head", "L_UpperArm", "R_UpperArm"]) this.see.b[n].scale.setScalar(0.0001); this.see.traverse(o => { if (o.isMesh) { o.castShadow = false; o.frustumCulled = false; } }); this.cast.traverse(o => { if (o.isMesh) { if (o.material === d.soft) { o.visible = false; return; } o.material = ghost; o.castShadow = true; o.receiveShadow = false; o.frustumCulled = false; } });
    for (const q of [this.see, this.cast]) { q.gait = { ph: 0, k: 0, run: 0, back: 0, low: 0, air: 0 }; this.g.add(q); } await prep?.(this.see, d);
  }
  /** s: {x, y, z, yaw, vx, vz, bob, run, low, air, seat: 차 안 그룹, show} */
  update(dt, T, s) {
    const a = this.see; if (!a) return; this.g.visible = s.show; if (!s.show) return; const v = Math.hypot(s.vx, s.vz), f = Math.min(1, dt * 8), G = a.gait; this.k += (Math.min(1, v / 2.4) - this.k) * f; this.run += (Math.max(0, Math.min(1, (v - 3.8) / 2)) - this.run) * f; this.air += ((s.air ? 1 : 0) - this.air) * f;
    const fw = -(Math.sin(s.yaw) * s.vx + Math.cos(s.yaw) * s.vz), sd = Math.cos(s.yaw) * s.vx - Math.sin(s.yaw) * s.vz, back = fw < -0.3; let tw = v > 0.4 ? Math.atan2(-sd, Math.abs(fw) + 0.001) * (back ? -1 : 1) * 0.6 : 0; this.face += (tw - this.face) * f;
    if (s.sit !== this.sit) { this.sit = s.sit; a.pose({ ...a.o, sit: s.sit, arms: ["down", "down"] }); this.cast.visible = !s.sit; if (s.sit) a.gait = null; else a.gait = G || this.cast.gait; }
    for (const d of [a, this.cast]) { if (!s.sit) { Object.assign(d.gait, { ph: s.bob * 2.2 + Math.PI / 2, k: this.k, run: this.run, back, low: s.low, air: this.air }); } d.apply(0, T); }
    if (s.sit) { this.g.position.set(0, 0, 0); return; } const look = Math.max(0, -s.pitch); this.g.rotation.set(0, s.yaw + Math.PI + this.face, 0); const o = 0.1 + 0.1 * look + 0.16 * s.low; this.g.position.set(s.x + Math.sin(s.yaw) * o, s.y, s.z + Math.cos(s.yaw) * o);
  }
}
