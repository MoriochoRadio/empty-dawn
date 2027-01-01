import * as THREE from "three";
import { armGeo, POSES } from "./kit/arms.js";
import { Forge } from "./kit/forge.js";
import { solidMat, K } from "./kit/core.js";
import { thing } from "./kit/things.js";
import { clamp, lerp } from "./util.js";

/* 내 몸의 움직임: 두 손, 손에 든 것, 걸음과 숨. 자리는 눈을 기준으로 [오른쪽, 위, 뒤, 도는 각 x, y, z] 로 적는다. */
const ease = t => t * t * (3 - 2 * t);
const REST = { R: [0.27, -0.66, -0.3, 0.5, 0.1, 0], L: [-0.27, -0.66, -0.3, 0.5, -0.1, 0] };
/** 동작마다 [시각(초), 자리, 손 모양] 을 차례로 적는다. end 는 모두 걸리는 시간, hit 은 물건이 손에 잡히는 때 */
const ACT = {
  pick: { end: 0.72, hit: 0.3, R: [[0, null], [0.28, [0.09, -0.2, -0.66, 0.1, 0.18, -0.25], "open"], [0.4, [0.1, -0.23, -0.6, 0.25, 0.15, -0.3], "grip"], [0.72, null]] },
  search: { end: 1.0, loop: true, R: [[0, [0.12, -0.27, -0.6, -0.2, 0.2, -0.2], "open"], [0.25, [0.02, -0.31, -0.66, -0.35, 0.35, -0.1], "rest"], [0.5, [0.15, -0.3, -0.63, -0.3, 0, -0.3], "open"], [0.75, [0.07, -0.25, -0.58, -0.1, 0.25, -0.2], "rest"], [1.0, [0.12, -0.27, -0.6, -0.2, 0.2, -0.2], "open"]], L: [[0, [-0.14, -0.3, -0.58, -0.2, -0.2, 0.2], "rest"], [0.5, [-0.07, -0.27, -0.64, -0.3, -0.35, 0.1], "open"], [1.0, [-0.14, -0.3, -0.58, -0.2, -0.2, 0.2], "rest"]] },
  push: { end: 0.62, hit: 0.24, R: [[0, null], [0.22, [0.17, -0.13, -0.5, 1.15, 0.1, 0], "open"], [0.42, [0.14, -0.12, -0.68, 1.2, 0.1, 0], "open"], [0.62, null]] },
  eat: { end: 2.3, hit: 0, hold: 1, R: [[0, null], [0.4, [0.17, -0.2, -0.44, 0.5, 0.5, -1.15], "hold"], [0.75, [0.1, -0.15, -0.3, 0.7, 0.85, -1.2], "hold"], [1.05, [0.16, -0.2, -0.42, 0.5, 0.5, -1.15], "hold"], [1.45, [0.1, -0.145, -0.29, 0.7, 0.85, -1.2], "hold"], [1.8, [0.18, -0.24, -0.44, 0.5, 0.5, -1.15], "hold"], [2.3, null]] },
  drink: { end: 2.3, hit: 0, hold: 1, R: [[0, null], [0.45, [0.18, -0.2, -0.44, 0.25, 0.5, -1.35], "hold"], [0.9, [0.11, -0.13, -0.32, 0.6, 0.75, -1.3], "hold"], [1.65, [0.1, -0.1, -0.31, 0.95, 0.75, -1.3], "hold"], [2.0, [0.19, -0.24, -0.44, 0.25, 0.5, -1.35], "hold"], [2.3, null]] },
  rub: { end: 2.0, hit: 0, hold: 1, R: [[0, null], [0.35, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [0.65, [0.115, -0.215, -0.47, 0.85, 0.75, -0.75], "open"], [0.95, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [1.25, [0.115, -0.215, -0.47, 0.85, 0.75, -0.75], "open"], [1.55, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [2.0, null]], L: [[0, null], [0.35, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [0.65, [-0.115, -0.19, -0.44, 0.85, -0.75, 0.75], "open"], [0.95, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [1.25, [-0.115, -0.19, -0.44, 0.85, -0.75, 0.75], "open"], [1.55, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [2.0, null]] },
  give: { end: 1.3, hit: 0.65, hold: 1, R: [[0, null], [0.4, [0.13, -0.22, -0.48, 0.3, 0.3, -1.9], "hold"], [0.65, [0.08, -0.17, -0.62, 0.25, 0.2, -2.3], "hold"], [0.9, [0.08, -0.17, -0.6, 0.25, 0.2, -2.5], "open"], [1.3, null]] },
  take: { end: 1.2, hit: 0.5, hold: 2, R: [[0, null], [0.4, [0.08, -0.2, -0.62, 0.2, 0.2, -2.5], "open"], [0.8, [0.11, -0.2, -0.5, 0.25, 0.3, -2.0], "hold"], [1.2, null]] },
  wave: { end: 1.9, R: [[0, null], [0.35, [0.27, -0.02, -0.5, 1.45, 0.1, 0.2], "open"], [0.6, [0.3, -0.01, -0.5, 1.45, 0.1, -0.35], "open"], [0.85, [0.25, -0.02, -0.5, 1.45, 0.1, 0.3], "open"], [1.1, [0.3, -0.01, -0.5, 1.45, 0.1, -0.35], "open"], [1.35, [0.25, -0.02, -0.5, 1.45, 0.1, 0.25], "open"], [1.9, null]] },
  phone: { end: 0.42, R: [[0, null], [0.42, [0.1, -0.12, -0.36, 0.9, 0.35, 0.2], "hold"]] },
};
/** 손에 쥔 물건이 놓이는 자리 */
const GRIP = [-0.004, -0.058, -0.095];

const torch = () => { const F = new Forge(), m = [-1, 0.45]; F.add(new THREE.CylinderGeometry(0.0135, 0.0135, 0.13, 24), [0, 0, 0, Math.PI / 2], "#1c1e20", m); for (let i = 0; i < 7; i++) F.add(new THREE.TorusGeometry(0.0138, 0.0011, 6, 24), [0, 0, 0.04 - i * 0.012], "#111", m); F.add(new THREE.CylinderGeometry(0.021, 0.0145, 0.04, 28), [0, 0, -0.082, -Math.PI / 2], "#1c1e20", m); F.add(new THREE.CircleGeometry(0.0185, 28), [0, 0, -0.1025, 0, Math.PI], "#fff3d2", m, 9); return new THREE.Mesh(F.geometry(), solidMat); };
const phone = () => { const F = new Forge(); F.box(0, 0, 0, 0.073, 0.15, 0.0085, "#16181a", { mat: [-1, 0.25], r: 0.004, n: 4 }); F.box(0, 0, 0.0045, 0.066, 0.14, 0.001, "#9db4bd", { r: 0.0004, emi: 0.5 }); for (const y of [0.05, 0.03]) F.add(new THREE.CylinderGeometry(0.0075, 0.0075, 0.003, 20), [0.02, y, -0.005, Math.PI / 2], "#050607", [-1, 0.1]); return new THREE.Mesh(F.geometry(), solidMat); };
/** 자전거 손잡이, 앞바구니, 앞바퀴 */
const bars = () => {
  const F = new Forge(), M = [-1, 1.28], g = new THREE.Group(), turn = new THREE.Group(); F.pipe([[-0.29, 0, 0.1], [-0.2, 0.015, -0.01], [-0.06, -0.015, -0.06], [0.06, -0.015, -0.06], [0.2, 0.015, -0.01], [0.29, 0, 0.1]], 0.0115, "#c7cbca", { mat: M, s: 50 }); for (const q of [-1, 1]) { F.rod([q * 0.235, 0.006, 0.03], [q * 0.3, -0.001, 0.115], 0.0165, "#1b1a19", { mat: [-1, 0.9] }); F.pipe([[q * 0.2, -0.005, -0.02], [q * 0.24, -0.035, 0.02], [q * 0.285, -0.035, 0.085]], 0.005, "#b9bdbc", { mat: M }); F.pipe([[q * 0.2, 0, -0.03], [q * 0.13, 0.05, -0.16], [q * 0.03, -0.1, -0.12]], 0.0035, "#101112"); }
  F.rod([0, -0.02, -0.06], [0, -0.42, 0.03], 0.016, "#3f6a62", { mat: [-1, 0.3] }); F.add(new THREE.SphereGeometry(0.024, 20, 12, 0, 6.3, 0, 1.6), [-0.13, 0.015, -0.035], "#d6d8d6", M);
  for (let i = 0; i <= 8; i++) { const x = -0.17 + i * 0.0425; F.rod([x, -0.05, -0.4], [x * 0.86, -0.28, -0.36], 0.0022, "#a9aeac", { n: 5, mat: M }); F.rod([x, -0.05, -0.13], [x * 0.86, -0.28, -0.14], 0.0022, "#a9aeac", { n: 5, mat: M }); F.rod([x * 0.86, -0.28, -0.36], [x * 0.86, -0.28, -0.14], 0.0022, "#a9aeac", { n: 5, mat: M }); } for (const y of [-0.05, -0.16, -0.28]) { const k = 1 - (-0.05 - y) * 0.6, a = 0.17 * k; F.pipe([[-a, y, -0.4], [a, y, -0.4], [a, y, -0.13], [-a, y, -0.13], [-a, y, -0.4]], y === -0.05 ? 0.0045 : 0.0024, "#a9aeac", { mat: M, s: 80, n: 6 }); }
  F.box(0, -0.12, -0.425, 0.05, 0.05, 0.04, "#20262a", { mat: [-1, 0.3] }); F.add(new THREE.TorusGeometry(0.31, 0.02, 12, 64), [0, -0.78, -0.26, 0, Math.PI / 2], "#141414", [-1, 0.95]); F.add(new THREE.TorusGeometry(0.288, 0.008, 8, 64), [0, -0.78, -0.26, 0, Math.PI / 2], "#c9cccb", M); for (const q of [-1, 1]) F.pipe([[q * 0.02, -0.42, 0.0], [q * 0.05, -0.47, -0.05], [q * 0.055, -0.78, -0.26]], 0.011, "#3f6a62", { mat: [-1, 0.3] }); const m = new THREE.Mesh(F.geometry(), solidMat); m.castShadow = true; turn.add(m); g.add(turn); g.userData.turn = turn; return g;
};

export class Body {
  constructor() {
    this.g = new THREE.Group(); this.rig = new THREE.Group(); this.g.add(this.rig); this.hands = {};
    for (const [k, s] of [["R", 1], ["L", -1]]) { const o = new THREE.Group(), m = new THREE.Mesh(undefined, solidMat); m.receiveShadow = true; m.frustumCulled = false; o.add(m); this.rig.add(o); this.hands[k] = { o, m, s, at: [...REST[k]], pose: "", want: "rest" }; }
    this.held = null; this.act = null; this.t = 0; this.run = 0; this.air = 0; this.vy = 0; this.y = 0; this.dip = 0; this.low = 0; this.crouch = false; this.breath = []; this.breathT = 2; this.light = false; this.mode = "walk"; this.warm = 0;
  }
  /** 손 모양을 미리 빚어 둔다. 한 번에 하나씩 나눠 첫 화면이 멎지 않게 한다. */
  async load() { for (const p of POSES) for (const s of [1, -1]) { armGeo(p, s); await new Promise(r => setTimeout(r, 12)); } this.torch = torch(); this.phone = phone(); this.bars = bars(); this.ready = true; this.pose("R", "rest"); this.pose("L", "rest"); this.torch.visible = this.bars.visible = false; this.hands.L.o.add(this.torch); this.torch.position.set(0.012, -0.03, -0.07); this.g.add(this.bars); }
  pose(k, p) { const h = this.hands[k]; if (h.pose === p || !this.ready) return; h.pose = p; h.m.geometry = armGeo(p, h.s); }
  /** 동작을 시작한다. item 이 있으면 손에 들고, 끝나면 풀리는 약속을 돌려준다. */
  play(name, item) {
    this.stop(); const A = ACT[name]; if (!this.ready || !A) return Promise.resolve(); this.t = 0; this.act = { name, A };
    if (item) { const o = item === "phone" ? this.phone : thing(item); this.held = new THREE.Group(); const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3()), k = item === "phone" ? 1 : Math.min(1, 0.15 / Math.max(s.x, s.y, s.z)); o.position.sub(c); const w = new THREE.Group(); w.add(o); w.scale.setScalar(k); this.held.add(w); this.held.position.set(...GRIP); this.held.rotation.set(0, 0.2, 1.25); this.held.visible = A.hold !== 2; this.hands.R.o.add(this.held); }
    return new Promise(r => { this.act.done = r; });
  }
  stop() { const d = this.act?.done; this.act = null; if (this.held) { this.hands.R.o.remove(this.held); this.held = null; } d?.(); }
  jump() { if (this.air || this.crouch) return false; this.air = 1; this.vy = 3.5; return true; }
  key(list, k) { const H = this.hands[k], t = this.t; let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], q = ease(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)), A = a[1] || REST[k], B = b[1] || REST[k]; for (let n = 0; n < 6; n++) H.at[n] = lerp(A[n], B[n], q); H.want = (q > 0.45 ? b[2] : a[2]) || "rest"; }
  /** s: {v 빠르기, run, bob, mode: walk|bike|drive, turn, indoor, cold, cam} */
  update(dt, T, s) {
    if (this.air) { this.vy -= 9.8 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.dip = Math.min(0.16, -this.vy * 0.035); this.y = 0; this.air = 0; this.vy = 0; s.land?.(); } }
    this.dip += (0 - this.dip) * Math.min(1, dt * 9); this.low += ((this.crouch ? 1 : 0) - this.low) * Math.min(1, dt * 9); this.run += ((s.run && s.v > 4 ? 1 : 0) - this.run) * Math.min(1, dt * 6);
    if (!this.ready) return; const { R, L } = this.hands, k = 1 - Math.exp(-dt * 13), sw = Math.sin(s.bob * 2.2), A = this.act;
    const go = (H, to) => { for (let i = 0; i < 6; i++) H.at[i] += (to[i] - H.at[i]) * k; };
    this.bars.visible = s.mode === "bike"; this.torch.visible = this.light && s.mode === "walk" && !A?.A.L;
    if (A) { this.t += dt; if (this.t > A.A.end) { if (A.A.loop) this.t %= A.A.end; else this.stop(); } }
    if (this.act) { const a = this.act.A; this.key(a.R, "R"); if (a.L) this.key(a.L, "L"); if (this.held && a.hit && this.t > a.hit) this.held.visible = a.hold === 2; }
    const busyR = !!this.act, busyL = !!this.act?.A.L, r = this.run;
    if (!busyR) { R.want = "rest"; go(R, s.mode === "bike" ? [0.27, -0.335, -0.5, 0.3, 0.28, 0.1] : r > 0.02 ? [0.25 - 0.05 * sw, lerp(-0.66, -0.36 + 0.07 * sw, r), lerp(-0.3, -0.42 - 0.1 * sw, r), 0.75 + 0.3 * sw, 0.35, -0.9] : [0.27, -0.6 + 0.012 * sw, -0.33, 0.35, 0.1, -0.2]); if (s.mode === "bike" || r > 0.3) R.want = "grip"; }
    if (!busyL) { L.want = "rest"; const lit = this.torch.visible; go(L, s.mode === "bike" ? [-0.27, -0.335, -0.5, 0.3, -0.28, -0.1] : lit ? [-0.2, -0.26 + 0.008 * sw, -0.44, 0.06, -0.05, -0.15] : r > 0.02 ? [-0.25 - 0.05 * sw, lerp(-0.66, -0.36 - 0.07 * sw, r), lerp(-0.3, -0.42 + 0.1 * sw, r), 0.75 - 0.3 * sw, -0.35, 0.9] : [-0.27, -0.6 - 0.012 * sw, -0.33, 0.35, -0.1, 0.2]); if (s.mode === "bike" || lit || r > 0.3) L.want = "grip"; }
    for (const [n, H] of [["R", R], ["L", L]]) { this.pose(n, H.want); H.o.position.set(H.at[0], H.at[1], H.at[2]); H.o.rotation.set(H.at[3], H.at[4], H.at[5], "YXZ"); H.o.visible = s.mode !== "drive" && H.at[1] > -0.57; }
    this.g.position.copy(s.cam.position); this.g.rotation.set(0, s.cam.rotation.y, 0, "YXZ"); this.rig.rotation.set(s.mode === "bike" ? s.cam.rotation.x * 0.25 : s.cam.rotation.x, 0, 0); this.rig.position.y = Math.sin(T * 1.3) * 0.003; if (this.bars.visible) { this.bars.position.set(0, -0.385, -0.66); this.bars.userData.turn.rotation.y = s.turn || 0; }
  }
  /** 추운 밖에서는 숨이 하얗게 보인다. */
  puff(scene, dt, T, { on, cam, v }) {
    if (!this.pool) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d"), q = g.createRadialGradient(32, 32, 2, 32, 32, 31); q.addColorStop(0, "rgba(255,255,255,.55)"); q.addColorStop(0.5, "rgba(255,255,255,.2)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); this.pool = Array.from({ length: 9 }, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, opacity: 0, toneMapped: false })); m.visible = false; m.renderOrder = 7; scene.add(m); return { m, a: 9 }; }); }
    this.breathT -= dt * (v > 4 ? 2.1 : 1); if (on && this.breathT < 0) { this.breathT = 3.4; const f = new THREE.Vector3(0, -0.12, -1).applyQuaternion(cam.quaternion); let n = 0; for (const p of this.pool) if (p.a > 1 && n < 3) { p.a = -n * 0.11; n++; p.m.position.copy(cam.position).addScaledVector(f, 0.36).add({ x: 0, y: -0.07, z: 0 }); p.v = f.clone().multiplyScalar(0.34 + n * 0.08).add(new THREE.Vector3((Math.random() - 0.5) * 0.07, 0.07, (Math.random() - 0.5) * 0.07)); } }
    for (const p of this.pool) { p.a += dt * 0.62; p.m.visible = p.a > 0 && p.a < 1; if (!p.m.visible) continue; p.m.position.addScaledVector(p.v, dt * (1 - p.a * 0.8)); p.m.scale.setScalar(0.07 + p.a * 0.34); p.m.material.opacity = Math.sin(Math.min(1, p.a * 1.15) * Math.PI) * 0.17; }
  }
  /** 눈높이에 더할 값 */
  get lift() { return this.y - this.dip - this.low * 0.68; }
  /** 손전등이 비추는 곳을 셰이더에 알린다. */
  beam(cam, on) { if (!on) return false; const f = new THREE.Vector3(0, -0.03, -1).applyQuaternion(cam.quaternion), r = new THREE.Vector3(-0.2, -0.22, -0.4).applyQuaternion(cam.quaternion); K.uBeam.value.copy(cam.position).add(r); K.uBeamD.value.copy(f); K.uBeamR.value.set(0, 0, 0); K.uBeamK.value.set(15, 0.86, 30, 0); return true; }
}
