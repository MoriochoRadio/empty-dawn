import * as THREE from "three";
import { handGeo, POSES } from "./kit/arms.js";
import { Limb } from "./kit/limb.js";
import { cigarette, lighter, sticks, noodles, shotGlass, cupOpen } from "./kit/holds.js";
import { K as KU } from "./kit/core.js";
import { Forge } from "./kit/forge.js";
import { solidMat, K } from "./kit/core.js";
import { thing } from "./kit/things.js";
import { clamp, lerp } from "./util.js";

/* 내 몸의 움직임: 두 팔, 손에 든 것, 걸음과 숨. 자리는 눈을 기준으로 [오른쪽, 위, 뒤, 도는 각 x, y, z] 이거나,
   [오른쪽, 위, 뒤, [아래팔이 뻗는 쪽], [손등이 향하는 쪽]] 으로 적는다. 끝에 손 안의 한 점을 더 적으면 그 점이 그 자리에 온다. */
const ease = t => t * t * (3 - 2 * t), V3 = THREE.Vector3, E0 = new THREE.Euler(), M0 = new THREE.Matrix4(), X0 = new V3(), Y0 = new V3(), Z0 = new V3();
const spot = new Map();
/** 적어 둔 자리를 벡터와 쿼터니언으로 바꾼다 */
function at(a) { let s = spot.get(a); if (s) return s; const p = new V3(a[0], a[1], a[2]), q = new THREE.Quaternion(); if (Array.isArray(a[3])) { Z0.set(...a[3]).normalize(); Y0.set(...a[4]); X0.crossVectors(Y0, Z0).normalize(); Y0.crossVectors(Z0, X0); q.setFromRotationMatrix(M0.makeBasis(X0, Y0, Z0)); if (a[5]) p.sub(X0.set(...a[5]).applyQuaternion(q)); } else q.setFromEuler(E0.set(a[3], a[4], a[5], "YXZ")); spot.set(a, (s = { p, q })); return s; }
const REST = { R: [0.27, -0.66, -0.3, 0.5, 0.1, 0], L: [-0.27, -0.66, -0.3, 0.5, -0.1, 0] };
/* 자주 쓰는 자리 */
const UPR = [0.18, -0.2, -0.44, 0.25, 0.5, -1.35], MOU = [0.11, -0.13, -0.32, 0.6, 0.75, -1.3], TIP = [0.1, -0.1, -0.31, 0.95, 0.75, -1.3], TIP2 = [0.095, -0.075, -0.3, 1.2, 0.75, -1.3];
const CUP = [-0.11, -0.25, -0.42, 0.15, -0.5, 1.35], CUPM = [-0.085, -0.15, -0.33, 0.5, -0.7, 1.3];
const CIG = [-0.0245, -0.0235, -0.148], FLM = [0.036, -0.053, -0.088];
const SM = { low: [0.2, -0.27, -0.46, [0.5, -0.62, 0.6], [-0.3, 0.72, 0.3]], mid: [0.13, -0.19, -0.36, [0.7, -0.5, 0.5], [-0.3, 0.8, 0.25]], lip: [0.012, -0.07, -0.165, [0.82, -0.5, 0.26], [-0.2, 0.42, -0.88], CIG], flick: [0.24, -0.29, -0.5, [0.35, -0.72, 0.6], [0.5, 0.5, -0.7]] };
const ND = [0.1, -0.16, -0.42, [0.52, -0.55, 0.66], [0.25, 0.82, 0.1]], NL = [0.085, -0.045, -0.37, [0.62, -0.6, 0.5], [0.2, 0.8, 0.2]], NM = [0.072, -0.075, -0.285, [0.72, -0.55, 0.42], [0.2, 0.75, 0.3]];
/** 동작마다 [시각(초), 자리, 손 모양] 을 차례로 적는다. end 는 모두 걸리는 시간, hit 은 물건이 손에 잡히는 때, ev 는 그때 일어나는 일 */
const ACT = {
  pick: { end: 0.72, hit: 0.3, R: [[0, null], [0.28, [0.09, -0.2, -0.66, 0.1, 0.18, -0.25], "open"], [0.4, [0.1, -0.23, -0.6, 0.25, 0.15, -0.3], "grip"], [0.72, null]] },
  search: { end: 1.0, loop: true, R: [[0, [0.12, -0.27, -0.6, -0.2, 0.2, -0.2], "open"], [0.25, [0.02, -0.31, -0.66, -0.35, 0.35, -0.1], "rest"], [0.5, [0.15, -0.3, -0.63, -0.3, 0, -0.3], "open"], [0.75, [0.07, -0.25, -0.58, -0.1, 0.25, -0.2], "rest"], [1.0, [0.12, -0.27, -0.6, -0.2, 0.2, -0.2], "open"]], L: [[0, [-0.14, -0.3, -0.58, -0.2, -0.2, 0.2], "rest"], [0.5, [-0.07, -0.27, -0.64, -0.3, -0.35, 0.1], "open"], [1.0, [-0.14, -0.3, -0.58, -0.2, -0.2, 0.2], "rest"]] },
  push: { end: 0.62, hit: 0.24, R: [[0, null], [0.22, [0.17, -0.13, -0.5, 1.15, 0.1, 0], "open"], [0.42, [0.14, -0.12, -0.68, 1.2, 0.1, 0], "open"], [0.62, null]] },
  // 한 입씩 세 번 베어 문다
  eat: { end: 5.6, R: [[0, null], [0.45, [0.17, -0.2, -0.44, 0.5, 0.5, -1.15], "hold"], [0.85, [0.085, -0.115, -0.27, 0.7, 0.85, -1.2], "hold"], [1.15, [0.085, -0.115, -0.265, 0.7, 0.85, -1.2], "hold"], [1.5, [0.16, -0.215, -0.42, 0.45, 0.5, -1.15], "hold"], [2.5, [0.155, -0.21, -0.42, 0.45, 0.55, -1.2], "hold"], [2.85, [0.085, -0.115, -0.265, 0.75, 0.85, -1.2], "hold"], [3.1, [0.085, -0.115, -0.262, 0.75, 0.85, -1.2], "hold"], [3.45, [0.16, -0.215, -0.42, 0.45, 0.5, -1.15], "hold"], [4.2, [0.15, -0.21, -0.41, 0.45, 0.6, -1.2], "hold"], [4.55, [0.08, -0.11, -0.25, 0.8, 0.9, -1.2], "hold"], [4.8, [0.08, -0.11, -0.245, 0.8, 0.9, -1.2], "open"], [5.6, null]],
    ev: [[1.0, "bite"], [1.35, "chew"], [1.7, "chew"], [2.05, "chew"], [3.0, "bite"], [3.35, "chew"], [3.7, "chew"], [4.0, "chew"], [4.7, "last"], [5.0, "chew"], [5.3, "chew"]] },
  // 꼭지를 따고 세 모금
  can: { end: 6.2, R: [[0, null], [0.5, UPR, "hold"], [1.5, [0.13, -0.19, -0.42, 0.2, 0.5, -1.35], "hold"], [2.0, MOU, "hold"], [2.3, TIP, "hold"], [3.3, TIP2, "hold"], [3.7, UPR, "hold"], [4.3, UPR, "hold"], [4.65, TIP, "hold"], [5.35, TIP2, "hold"], [5.7, UPR, "hold"], [6.2, null]],
    L: [[0, null], [0.75, [0.035, -0.095, -0.44, [-0.72, -0.62, 0.3], [-0.2, 0.75, 0.55]], "pinch"], [1.1, [0.045, -0.1, -0.45, [-0.72, -0.62, 0.3], [-0.2, 0.75, 0.55]], "pinch"], [1.28, [0.02, -0.075, -0.42, [-0.72, -0.62, 0.3], [-0.5, 0.6, 0.6]], "pinch"], [1.8, null], [6.2, null]], ev: [[1.14, "pop"], [2.5, "gulp"], [2.85, "gulp"], [3.2, "gulp"], [4.9, "gulp"], [5.25, "gulp"], [5.75, "ah"]] },
  drink: { end: 3.6, R: [[0, null], [0.45, UPR, "hold"], [0.9, MOU, "hold"], [1.2, TIP, "hold"], [2.4, TIP2, "hold"], [2.9, UPR, "hold"], [3.6, null]], ev: [[1.35, "gulp"], [1.75, "gulp"], [2.15, "gulp"], [2.95, "ah"]] },
  // 마개를 돌려 따고, 잔에 따라, 한 번에 비운다
  soju: { end: 8.6, R: [[0, null], [0.5, UPR, "hold"], [1.5, UPR, "hold"], [2.5, [0.17, -0.1, -0.44, 0.25, 0.5, -1.35], "hold"], [2.95, [0.145, -0.075, -0.43, 0.2, 0.62, 0.32], "hold"], [4.3, [0.14, -0.065, -0.43, 0.2, 0.62, 0.52], "hold"], [4.75, UPR, "hold"], [5.3, [0.25, -0.36, -0.46, 0.25, 0.4, -1.35], "hold"], [7.8, [0.25, -0.36, -0.46, 0.25, 0.4, -1.35], "hold"], [8.6, null]],
    L: [[0, null], [0.75, [0.035, -0.02, -0.45, [-0.66, -0.66, 0.34], [-0.2, 0.75, 0.55]], "pinch"], [1.0, [0.03, -0.015, -0.45, [-0.5, -0.8, 0.3], [0.2, 0.7, 0.6]], "pinch"], [1.2, [0.035, -0.02, -0.45, [-0.75, -0.55, 0.34], [-0.4, 0.75, 0.5]], "pinch"], [1.4, [0.0, 0.0, -0.42, [-0.5, -0.8, 0.3], [0.2, 0.7, 0.6]], "pinch"], [1.9, [-0.3, -0.5, -0.3, 0.3, -0.3, 0.6], "pinch"], [2.4, [-0.1, -0.235, -0.43, 0.1, -0.62, 1.38], "pinch"], [4.5, [-0.1, -0.235, -0.43, 0.1, -0.62, 1.38], "pinch"], [5.6, [-0.075, -0.16, -0.36, 0.3, -0.75, 1.35], "pinch"], [5.95, [-0.07, -0.105, -0.29, 0.75, -0.8, 1.3], "pinch"], [6.35, [-0.065, -0.07, -0.28, 1.35, -0.8, 1.3], "pinch"], [6.8, [-0.12, -0.2, -0.4, 0.3, -0.65, 1.38], "pinch"], [7.8, [-0.2, -0.3, -0.42, 0.2, -0.5, 1.3], "pinch"], [8.6, null]],
    ev: [[0.95, "twist"], [1.2, "twist"], [1.42, "cap"], [2.2, "glass"], [3.0, "pour"], [4.35, "poured"], [6.15, "shot"], [6.3, "gulp"], [6.75, "kyah"]] },
  // 왼손에 컵, 오른손에 젓가락. 후 불고 두 젓가락, 마지막은 국물
  ramen: { end: 10.4, R: [[0, null], [0.6, ND, "sticks"], [1.3, [0.095, -0.19, -0.42, [0.5, -0.5, 0.7], [0.3, 0.8, 0.1]], "sticks"], [1.55, [0.105, -0.18, -0.42, [0.55, -0.5, 0.66], [0.1, 0.85, 0.1]], "sticks"], [2.1, NL, "sticks"], [3.0, NL, "sticks"], [3.35, NM, "sticks"], [4.0, NM, "sticks"], [4.4, ND, "sticks"], [5.0, [0.095, -0.19, -0.42, [0.5, -0.5, 0.7], [0.3, 0.8, 0.1]], "sticks"], [5.5, NL, "sticks"], [6.0, NL, "sticks"], [6.3, NM, "sticks"], [6.95, NM, "sticks"], [7.35, [0.2, -0.36, -0.44, [0.5, -0.5, 0.7], [0.3, 0.8, 0.1]], "sticks"], [9.6, [0.2, -0.38, -0.44, [0.5, -0.5, 0.7], [0.3, 0.8, 0.1]], "sticks"], [10.4, null]],
    L: [[0, null], [0.5, CUP, "hold"], [7.1, CUP, "hold"], [7.6, CUPM, "hold"], [7.95, [-0.08, -0.115, -0.31, 0.85, -0.72, 1.3], "hold"], [9.1, [-0.08, -0.1, -0.3, 1.05, -0.72, 1.3], "hold"], [9.6, CUP, "hold"], [10.4, null]], ev: [[1.5, "stir"], [1.95, "lift"], [2.4, "blow"], [3.45, "slurp"], [3.95, "eaten"], [4.3, "chew"], [5.35, "lift"], [5.7, "blow"], [6.4, "slurp"], [6.9, "eaten"], [7.2, "chew"], [8.2, "gulp"], [8.6, "gulp"], [9.0, "gulp"], [9.65, "ah"]] },
  // 한 개비 꺼내 물고 불을 붙인다. 그 뒤는 들고 있는 동안 이어진다
  light: { end: 3.3, R: [[0, null], [0.55, SM.mid, "smoke"], [0.95, SM.lip, "smoke"], [2.6, SM.lip, "smoke"], [3.3, SM.mid, "smoke"]], L: [[0, null], [0.9, [-0.16, -0.22, -0.4, [-0.55, -0.35, 0.7], [-0.7, 0.1, -0.55]], "pinch"], [1.4, [-0.02, -0.1, -0.21, [-0.5, -0.5, 0.7], [-0.72, 0.1, -0.5], FLM], "pinch"], [2.45, [0.002, -0.083, -0.207, [-0.5, -0.5, 0.7], [-0.72, 0.1, -0.5], FLM], "pinch"], [3.0, null], [3.3, null]], ev: [[1.5, "spark"], [1.62, "flame"], [2.5, "flameout"]] },
  rub: { end: 2.0, hit: 0, hold: 1, R: [[0, null], [0.35, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [0.65, [0.115, -0.215, -0.47, 0.85, 0.75, -0.75], "open"], [0.95, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [1.25, [0.115, -0.215, -0.47, 0.85, 0.75, -0.75], "open"], [1.55, [0.115, -0.19, -0.44, 0.85, 0.75, -0.75], "open"], [2.0, null]], L: [[0, null], [0.35, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [0.65, [-0.115, -0.19, -0.44, 0.85, -0.75, 0.75], "open"], [0.95, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [1.25, [-0.115, -0.19, -0.44, 0.85, -0.75, 0.75], "open"], [1.55, [-0.115, -0.215, -0.47, 0.85, -0.75, 0.75], "open"], [2.0, null]] },
  give: { end: 1.3, hit: 0.65, hold: 1, R: [[0, null], [0.4, [0.13, -0.22, -0.48, 0.3, 0.3, -1.9], "hold"], [0.65, [0.08, -0.17, -0.62, 0.25, 0.2, -2.3], "hold"], [0.9, [0.08, -0.17, -0.6, 0.25, 0.2, -2.5], "open"], [1.3, null]] },
  take: { end: 1.2, hit: 0.5, hold: 2, R: [[0, null], [0.4, [0.08, -0.2, -0.62, 0.2, 0.2, -2.5], "open"], [0.8, [0.11, -0.2, -0.5, 0.25, 0.3, -2.0], "hold"], [1.2, null]] },
  pet: { end: 2.4, R: [[0, null], [0.45, [0.06, -0.24, -0.62, -0.5, 0.1, 0], "open"], [0.9, [0.06, -0.27, -0.5, -0.6, 0.1, 0], "open"], [1.2, [0.06, -0.24, -0.62, -0.5, 0.1, 0], "open"], [1.65, [0.06, -0.27, -0.5, -0.6, 0.1, 0], "open"], [2.4, null]] },
  toss: { end: 0.55, R: [[0, [0.2, -0.2, -0.42, 0.6, 0.1, 0], "open"], [0.16, [0.16, -0.12, -0.66, 0.9, 0.1, 0], "open"], [0.55, null]], L: [[0, [-0.2, -0.2, -0.42, 0.6, -0.1, 0], "open"], [0.16, [-0.16, -0.12, -0.66, 0.9, -0.1, 0], "open"], [0.55, null]] },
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

const BITE = { gimbap: [0.93, 0.9, 0.82], bread: [0.3, 0.09, 0.05], bungeo: [0.28, 0.08, 0.05], egg: [0.95, 0.8, 0.42], tuna: [0.8, 0.6, 0.45] };
const SH = { R: new V3(0.2, -0.3, 0.11), L: new V3(-0.2, -0.3, 0.11) }, POLE = { R: new V3(0.5, -1, 0.25), L: new V3(-0.5, -1, 0.25) }, W1 = new V3(), W2 = new V3(), QP = new THREE.Quaternion(), XA = new V3(1, 0, 0);
const DRINK = new Set(["can", "drink"]);
export class Body {
  constructor() {
    this.g = new THREE.Group(); this.rig = new THREE.Group(); this.g.add(this.rig); this.hands = {};
    for (const [k, s] of [["R", 1], ["L", -1]]) { const l = new Limb(s), r = at(REST[k]); this.rig.add(l.o); this.hands[k] = { l, o: l.hand, s, p: r.p.clone(), q: r.q.clone(), want: "rest" }; }
    this.held = { R: null, L: null }; this.act = null; this.t = 0; this.run = 0; this.air = 0; this.vy = 0; this.y = 0; this.dip = 0; this.low = 0; this.crouch = false; this.breathT = 2; this.light = false; this.mode = "walk"; this.warm = 0; this.smoke = null; this.sway = 0; this.carry = false; this.on = () => {};
  }
  /** 손 모양을 미리 빚어 둔다. 한 번에 하나씩 나눠 첫 화면이 멎지 않게 한다. */
  async load() { for (const p of POSES) for (const s of [1, -1]) { handGeo(p, s); await new Promise(r => setTimeout(r, 12)); } this.torch = torch(); this.phone = phone(); this.bars = bars(); this.ready = true; this.hands.R.l.set("rest"); this.hands.L.l.set("rest"); this.torch.visible = this.bars.visible = false; this.hands.L.o.add(this.torch); this.torch.position.set(0.012, -0.03, -0.07); this.g.add(this.bars); }
  /** 손에 물건을 쥐여 준다 */
  hold(k, o, pos = GRIP, rot = [0, 0.2, 1.25]) { this.free(k); if (!o) return null; const g = new THREE.Group(), s = k === "R" ? 1 : -1; g.add(o); g.position.set(pos[0] * s, pos[1], pos[2]); g.rotation.set(rot[0], rot[1] * s, rot[2] * s); this.held[k] = g; this.hands[k].o.add(g); return g; }
  free(k) { if (this.held[k]) { this.hands[k].o.remove(this.held[k]); this.held[k] = null; } if (k === "R") KU.uBiteN.value = 0; }
  /** 가방 속 물건을 손에 맞는 크기로 */
  fit(item, o = item === "phone" ? this.phone : thing(item)) { const b = new THREE.Box3().setFromObject(o), c = b.getCenter(new V3()), s = b.getSize(new V3()), k = item === "phone" ? 1 : Math.min(1, (item === "soju" ? 0.24 : 0.15) / Math.max(s.x, s.y, s.z)); o.position.sub(c); const w = new THREE.Group(); w.add(o); w.scale.setScalar(k); w.userData.h = s.y * k; return w; }
  /** 동작을 시작한다. item 이 있으면 손에 들고, 끝나면 풀리는 약속을 돌려준다. */
  play(name, item) {
    this.stop(); if (name !== "light") this.smoke && this.stub(); const A = ACT[name]; if (!this.ready || !A) return Promise.resolve(); this.t = 0; this.evI = 0; this.act = { name, A, item };
    if (name === "ramen") { this.hold("L", this.fit("ramen", cupOpen())); this.hold("R", sticks(), [0, 0, 0], [0, 0, 0]); this.nood = noodles(); this.nood.visible = false; this.held.R.add(this.nood); }
    else if (name === "light") { this.hold("R", cigarette(), [0, 0, 0], [0, 0, 0]); this.hold("L", lighter(), [0, 0, 0], [0, 0, 0]); }
    else if (item) { const h = this.hold("R", this.fit(item), item === "soju" ? [-0.004, -0.058, -0.095] : GRIP); h.visible = A.hold !== 2; if (name === "eat") { this.bites = []; h.quaternion.copy(at(A.R[1][1]).q).invert().multiply(QP.setFromEuler(E0.set(-0.5, -0.35, 0.12, "YXZ"))); h.position.set(-0.05, -0.06, -0.088); } }
    return new Promise(r => { this.act.done = r; });
  }
  stop() { const a = this.act, d = a?.done; this.act = null; if (a && a.name !== "light") { this.free("R"); this.free("L"); this.nood = null; } else if (a) { this.free("L"); } if (a && this.flame) { this.flame = 0; this.on("flameout"); } d?.(); }
  /** 동작 가운데 정해진 때에 일어나는 일. 소리와 연기는 바깥에서 받는다 */
  event(n) {
    const R = this.held.R; if (n === "bite" || n === "last") { if (n === "last") { if (R) R.visible = false; } else if (R) { const k = this.bites.length, h = R.children[0].userData.h || 0.1; this.bites.push(new V3((k % 2 ? 0.018 : -0.02), h * (0.5 - k * 0.24), k % 2 ? 0.008 : -0.006)); } }
    if (n === "lift" && this.nood) this.nood.visible = true; if (n === "eaten" && this.nood) this.nood.visible = false; if (n === "glass") this.hold("L", shotGlass(), [-0.012, -0.05, -0.1], [0, 0.3, 1.32]); if (n === "pour") this.pouring = 1; if (n === "poured") this.pouring = 0; if (n === "shot") this.shot = 1;
    if (n === "flame") this.flame = 1; if (n === "flameout") this.flame = 0; this.on(n);
  }
  /** 담배: 누르고 있으면 빨아들이고, 떼면 내뿜는다 */
  get smoking() { return !!this.smoke; }
  stub() { if (!this.smoke) return; this.smoke = null; this.free("R"); this.on("stub"); }
  smokeStep(dt) {
    const s = this.smoke, H = this.held.R; if (!s || !H) return null; const c = H.children[0].userData; s.t += dt; const drag = s.want && s.left > 0.04; s.k += ((drag ? 1 : 0) - s.k) * Math.min(1, dt * (drag ? 6 : 4.5)); const at1 = s.k > 0.93; if (at1 && drag) { s.air = Math.min(1, s.air + dt * 0.75); s.left -= dt * 0.055; s.glow += (1 - s.glow) * dt * 5; } else { s.glow += (0.16 - s.glow) * dt * 2.5; s.left -= dt * 0.0035; }
    if (!drag && s.air > 0.06 && s.k < 0.5) { s.out += dt; if (s.out > 0.25) { if (Math.random() < dt * 24) this.on("exhale", s.air); s.air -= dt * 0.62; if (s.air <= 0.06) { s.air = 0; s.out = 0; } } } s.ash += dt * (drag ? 0.12 : 0.012); if (!drag && s.ash > 0.5 && s.k < 0.05 && s.air <= 0) { s.fl = 0.5; s.ash = 0; this.on("ash"); } if (s.fl > 0) s.fl -= dt; c.set(Math.max(0.02, s.left), s.glow, s.ash); if (s.left <= 0.05 && !drag) { this.stub(); return null; }
    return s.fl > 0 ? SM.flick : s.k > 0.02 ? [SM.low, SM.lip, ease(clamp(s.k, 0, 1))] : SM.low;
  }
  jump() { if (this.air || this.crouch) return false; this.air = 1; this.vy = 3.5; return true; }
  key(list, k, dt) { const H = this.hands[k], t = this.t; let i = 0; while (i < list.length - 2 && t > list[i + 1][0]) i++; const a = list[i], b = list[i + 1], q = ease(clamp((t - a[0]) / (b[0] - a[0]), 0, 1)), A = at(a[1] || REST[k]), B = at(b[1] || REST[k]), f = Math.min(1, dt * 22 + (this.frozen ? 1 : 0)); W1.lerpVectors(A.p, B.p, q); QP.slerpQuaternions(A.q, B.q, q); H.p.lerp(W1, f); H.q.slerp(QP, f); H.want = (q > 0.45 ? b[2] : a[2]) || "rest"; }
  /** s: {v 빠르기, run, bob, mode: walk|bike|drive, turn, indoor, cold, cam} */
  update(dt, T, s) {
    if (this.air) { this.vy -= 9.8 * dt; this.y += this.vy * dt; if (this.y <= 0) { this.dip = Math.min(0.16, -this.vy * 0.035); this.y = 0; this.air = 0; this.vy = 0; s.land?.(); } }
    this.dip += (0 - this.dip) * Math.min(1, dt * 9); this.low += ((this.crouch ? 1 : 0) - this.low) * Math.min(1, dt * 9); this.run += ((s.run && s.v > 4 ? 1 : 0) - this.run) * Math.min(1, dt * 6);
    if (!this.ready) return; const { R, L } = this.hands, k = 1 - Math.exp(-dt * 13), sw = Math.sin(s.bob * 2.2), A = this.act, drive = s.mode === "drive";
    const go = (H, to, kk = k) => { const q = at(to); H.p.lerp(q.p, kk); H.q.slerp(q.q, kk); }, jog = (H, x, y, z, rx, ry, rz) => { W1.set(x, y, z); H.p.lerp(W1, k); H.q.slerp(QP.setFromEuler(E0.set(rx, ry, rz, "YXZ")), k); };
    this.bars.visible = s.mode === "bike"; this.torch.visible = this.light && s.mode === "walk" && !A?.A.L && !this.carry;
    if (A && !this.frozen) { this.t += dt; while (A.A.ev && this.act === A && this.evI < A.A.ev.length && this.t >= A.A.ev[this.evI][0]) this.event(A.A.ev[this.evI++][1]); if (this.act === A && this.t > A.A.end) { if (A.A.loop) this.t %= A.A.end; else { if (A.name === "light") { const d = A.done; this.act = null; this.free("L"); this.smoke = { left: 1, k: 0, t: 0, air: 0.55, out: 0.2, glow: 0.5, ash: 0, want: false, fl: 0 }; d?.(); } else this.stop(); } } }
    if (this.act) { const a = this.act.A; this.key(a.R, "R", dt); if (a.L && !drive) this.key(a.L, "L", dt); if (this.held.R && a.hit && this.t > a.hit && a.hold) this.held.R.visible = a.hold === 2; }
    const busyR = !!this.act, busyL = !!this.act?.A.L, r = this.run, sm = !busyR && this.smokeStep(dt);
    if (sm) { if (sm.length === 3) { const a = at(sm[0]), b = at(sm[1]); W1.lerpVectors(a.p, b.p, sm[2]); QP.slerpQuaternions(a.q, b.q, sm[2]); R.p.lerp(W1, k); R.q.slerp(QP, k); } else go(R, sm); R.p.y += sw * 0.0006; R.want = "smoke"; }
    else if (!busyR) { R.want = "rest"; if (this.carry) { jog(R, 0.19, -0.3 + 0.006 * sw, -0.42, 0.35, 0.3, 0.9); R.want = "open"; } else { if (s.mode === "bike") jog(R, 0.27, -0.335, -0.5, 0.3, 0.28, 0.1); else if (r > 0.02) jog(R, 0.25 - 0.05 * sw, lerp(-0.66, -0.36 + 0.07 * sw, r), lerp(-0.3, -0.42 - 0.1 * sw, r), 0.75 + 0.3 * sw, 0.35, -0.9); else jog(R, 0.27, -0.6 + 0.012 * sw, -0.33, 0.35, 0.1, -0.2); if (s.mode === "bike" || r > 0.3) R.want = "grip"; } }
    if (!busyL) { L.want = "rest"; const lit = this.torch.visible; if (this.carry) { jog(L, -0.19, -0.3 - 0.006 * sw, -0.42, 0.35, -0.3, -0.9); L.want = "open"; } else { if (s.mode === "bike") jog(L, -0.27, -0.335, -0.5, 0.3, -0.28, -0.1); else if (lit) jog(L, -0.2, -0.26 + 0.008 * sw, -0.44, 0.06, -0.05, -0.15); else if (r > 0.02) jog(L, -0.25 - 0.05 * sw, lerp(-0.66, -0.36 - 0.07 * sw, r), lerp(-0.3, -0.42 + 0.1 * sw, r), 0.75 - 0.3 * sw, -0.35, 0.9); else jog(L, -0.27, -0.6 - 0.012 * sw, -0.33, 0.35, -0.1, 0.2); if (s.mode === "bike" || lit || r > 0.3) L.want = "grip"; } }
    const px = s.mode === "bike" ? s.cam.rotation.x * 0.25 : s.cam.rotation.x; this.g.position.copy(s.cam.position); this.g.rotation.set(0, s.cam.rotation.y, 0, "YXZ"); this.rig.rotation.set(px, 0, 0); this.rig.position.y = Math.sin(T * 1.3) * 0.003; if (this.bars.visible) { this.bars.position.set(0, -0.385, -0.66); this.bars.userData.turn.rotation.y = s.turn || 0; }
    QP.setFromAxisAngle(XA, -px); for (const [n, H] of [["R", R], ["L", L]]) { H.l.set(H.want); H.o.position.copy(H.p); H.o.quaternion.copy(H.q); H.l.o.visible = (!drive || (n === "R" && (busyR || !!sm))) && H.p.y > -0.57; if (H.l.o.visible) H.l.solve(W1.copy(SH[n]).applyQuaternion(QP), W2.copy(POLE[n]).applyQuaternion(QP)); }
    this.props(dt, T);
  }
  /** 손에 든 것의 잔움직임: 베어 문 자국, 따르는 술, 면발, 김 */
  props(dt, T) {
    const a = this.act, R = this.held.R, L = this.held.L; if (!a) { this.pouring = 0; this.shot = 0; return; } this.g.updateMatrixWorld(true);
    if (a.name === "eat" && R && this.bites?.length) { const o = R.children[0]; this.bites.slice(0, 2).forEach((b, i) => { W1.copy(b); R.localToWorld(W1); KU.uBite.value[i].set(W1.x, W1.y, W1.z, 0.031 + i * 0.013); }); void o; KU.uBiteN.value = this.bites.length; KU.uBiteC.value.set(...(BITE[a.item] || [0.9, 0.86, 0.76])); }
    if (a.name === "soju" && L) { const g = L.children[0].userData; g.fill = clamp((g.fill || 0) + (this.pouring ? dt / 1.35 : this.shot ? -dt * 4 : 0), 0, 1); g.set(g.fill, this.pouring ? 1 : 0); if (this.shot && g.fill <= 0) this.shot = 0; }
    if (this.nood?.visible) this.nood.userData.swing(T, clamp(Math.min(this.t < 4.5 ? (4.05 - this.t) / 0.6 : (7 - this.t) / 0.6, 1), 0.15, 1)); if (a.name === "ramen" && L && this.t > 0.5 && this.t < 9.8 && (this.steamT = (this.steamT || 0) - dt) < 0) { this.steamT = 0.09; L.getWorldPosition(W1); W1.y += 0.05; this.on("steam", W1); }
    if (a.name === "light" && L) { const f = L.children[0].userData; f.set(this.flame ? 1 : 0, T); }
  }
  /** 추운 밖에서는 숨이 하얗게 보인다. 밖에서 puffs 에 연기를 넣는다 */
  puff(P, dt, { on, cam, v }) {
    this.breathT -= dt * (v > 4 ? 2.1 : 1); if (!on || this.breathT > 0) return; this.breathT = 3.4; const f = W1.set(0, -0.12, -1).applyQuaternion(cam.quaternion); for (let n = 0; n < 3; n++) P.add(W2.copy(cam.position).addScaledVector(f, 0.34).add({ x: 0, y: -0.08, z: 0 }), { x: f.x * (0.4 + n * 0.1), y: f.y * 0.4 + 0.05, z: f.z * (0.4 + n * 0.1) }, { s: 0.03, to: 0.26, life: 1.7, a: 0.16, up: 0.09, late: n * 0.1 });
  }
  /** 입 앞에서 내뿜는 연기 한 모금 */
  exhale(P, cam, k) { const f = W1.set((Math.random() - 0.5) * 0.12, -0.1 + (Math.random() - 0.5) * 0.08, -1).applyQuaternion(cam.quaternion), q = 0.75 + Math.random() * 0.5; P.add(W2.copy(cam.position).addScaledVector(f, 0.24).add({ x: 0, y: -0.085, z: 0 }), { x: f.x * q, y: f.y * q, z: f.z * q }, { s: 0.022, to: 0.34 + Math.random() * 0.2, life: 2.6 + Math.random() * 1.2, a: 0.2 * (0.4 + k), up: 0.1, drag: 1.5, col: [0.95, 0.97, 1.02] }); }
  /** 담배 끝의 자리 */
  ember(out) { const H = this.held.R; if (!H) return null; H.children[0].userData.tip.getWorldPosition(out); return out; }
  /** 눈높이에 더할 값 */
  get lift() { return this.y - this.dip - this.low * 0.68; }
  /** 손전등이 비추는 곳을 셰이더에 알린다. */
  beam(cam, on) { if (!on) return false; const f = new THREE.Vector3(0, -0.03, -1).applyQuaternion(cam.quaternion), r = new THREE.Vector3(-0.2, -0.22, -0.4).applyQuaternion(cam.quaternion); K.uBeam.value.copy(cam.position).add(r); K.uBeamD.value.copy(f); K.uBeamR.value.set(0, 0, 0); K.uBeamK.value.set(15, 0.86, 30, 0); return true; }
}
