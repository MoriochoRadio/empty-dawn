/* 눈앞에 보이는 팔 하나: 손, 아래팔, 위팔. 손목 자리를 정하면 팔꿈치는 어깨에서부터 스스로 맞는다. */
import * as THREE from "three";
import { handGeo, sleeveGeo } from "./arms.js";
import { solidMat } from "./core.js";
const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), D = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), M = new THREE.Matrix4(), UP = 0.3, LOW = 0.27;
export class Limb {
  constructor(side) {
    this.side = side; this.o = new THREE.Group(); const mk = g => { const m = new THREE.Mesh(g, solidMat); m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false; this.o.add(m); return m; };
    this.hand = new THREE.Group(); this.skin = new THREE.Mesh(undefined, solidMat); this.skin.receiveShadow = true; this.skin.frustumCulled = false; this.hand.add(this.skin); this.o.add(this.hand); this.low = mk(sleeveGeo(0)); this.up = mk(sleeveGeo(1)); this.pose = "";
  }
  set(p) { if (p === this.pose) return; this.pose = p; this.skin.geometry = handGeo(p, this.side); }
  /** 손목은 this.hand 의 자리와 도는 각. sh 는 어깨 자리, pole 은 팔꿈치가 처지는 쪽 */
  solve(sh, pole, bend = 0.42) {
    const w = this.hand.position; A.copy(w).sub(sh); let d = A.length(); const max = UP + LOW - 0.004; B.copy(sh); if (d > max) { B.copy(w).addScaledVector(A, -max / d); d = max; A.copy(w).sub(B); } A.normalize(); const a = (UP * UP - LOW * LOW + d * d) / (2 * d), h = Math.sqrt(Math.max(0, UP * UP - a * a));
    C.copy(pole).addScaledVector(A, -pole.dot(A)).normalize(); D.copy(B).addScaledVector(A, a).addScaledVector(C, h);
    // 손목이 꺾이는 데에는 끝이 있다. 아래팔은 손이 뻗은 쪽을 따라간다
    X.copy(D).sub(w).normalize(); Y.set(0, 0, 1).applyQuaternion(this.hand.quaternion); const t = X.angleTo(Y), m = bend; if (t > m) { C.copy(Y).lerp(X, m / t).normalize(); D.copy(w).addScaledVector(C, LOW); } this.up.scale.z = Math.max(1, D.distanceTo(B) / UP); this.aim(this.low, w, D); this.aim(this.up, D, B);
  }
  aim(m, from, to) { X.copy(to).sub(from).normalize(); Y.set(0, 1, 0); if (Math.abs(X.y) > 0.96) Y.set(1, 0, 0); M.lookAt(to, from, Y); m.quaternion.setFromRotationMatrix(M); m.position.copy(from); }
}
