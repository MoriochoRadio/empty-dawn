import * as THREE from "three";
import { U, skyBake } from "../materials.js";
import { K } from "./core.js";

const N = 64, MAX = 255;
/** 등불 수백 개를 5m 격자에 나눠 담아 픽셀마다 가까운 여덟 개만 계산하게 한다. */
export class Lamps {
  constructor(cell = 5) {
    this.cell = cell;
    this.d = new Float32Array(256 * 2 * 4); this.g = new Uint8Array(N * 2 * N * 4);
    this.tD = new THREE.DataTexture(this.d, 256, 2, THREE.RGBAFormat, THREE.FloatType); this.tG = new THREE.DataTexture(this.g, N * 2, N, THREE.RGBAFormat, THREE.UnsignedByteType);
    this.tD.needsUpdate = this.tG.needsUpdate = true; this.o = new THREE.Vector3(0, 0, cell); this.x = 1e9; this.z = 1e9; this.v = -1;
  }
  use() { K.tLamp.value = this.tD; K.tGrid.value = this.tG; K.uGrid.value = this.o; }
  /** list: [x,y,z, r,g,b, 닿는 거리, 깜빡임(0~1) + 2면 사방으로 퍼지는 빛] */
  set(list, px, pz) {
    this.x = px; this.z = pz; const c = this.cell, H = (N * c) / 2, ox = Math.round(px / c) * c - H, oz = Math.round(pz / c) * c - H; this.o.set(ox, oz, c);
    const near = list.map(l => [l, Math.hypot(l[0] - px, l[2] - pz)]).filter(q => q[1] < H + q[0][6]).sort((a, b) => a[1] - b[1]).slice(0, MAX);
    this.g.fill(0); const cnt = new Float32Array(N * N * 8).fill(1e9);
    near.forEach(([l], i) => {
      this.d.set([l[0], l[1], l[2], l[6]], i * 4); this.d.set([l[3], l[4], l[5], l[7]], (256 + i) * 4);
      const R = l[6], x0 = Math.max(0, Math.floor((l[0] - R - ox) / c)), x1 = Math.min(N - 1, Math.floor((l[0] + R - ox) / c)), z0 = Math.max(0, Math.floor((l[2] - R - oz) / c)), z1 = Math.min(N - 1, Math.floor((l[2] + R - oz) / c));
      for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) {
        const d = Math.hypot(l[0] - ox - (x + 0.5) * c, l[2] - oz - (z + 0.5) * c); if (d > R + c * 0.7) continue;
        const w = d / R, b = (z * N + x) * 8; let k = 7; if (w >= cnt[b + 7]) continue;
        while (k > 0 && cnt[b + k - 1] > w) { cnt[b + k] = cnt[b + k - 1]; this.slot(x, z, k, this.at(x, z, k - 1)); k--; }
        cnt[b + k] = w; this.slot(x, z, k, i + 1);
      }
    });
    this.tD.needsUpdate = this.tG.needsUpdate = true;
  }
  i(x, z, k) { return (z * N * 2 + x + (k > 3 ? N : 0)) * 4 + (k & 3); }
  at(x, z, k) { return this.g[this.i(x, z, k)]; }
  slot(x, z, k, v) { this.g[this.i(x, z, k)] = v; }
}

/** 해와 달. 그림자는 사람 둘레 네모 안에서만 진하게 계산한다. */
export class Sun {
  constructor(scene, size = 2048, half = 62) {
    const l = (this.l = new THREE.DirectionalLight(0xffffff, 1)); this.half = half; l.castShadow = true; l.shadow.mapSize.set(size, size); l.shadow.bias = -0.0006; l.shadow.normalBias = 0.05; l.shadow.radius = 2.2;
    const c = l.shadow.camera; c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 340; c.updateProjectionMatrix(); scene.add(l, l.target); this.m = new THREE.Matrix4(); this.v = new THREE.Vector3(); this.size = size;
  }
  /** 그림자를 계산할 네모의 반쪽 길이 */
  span(h) { if (h === this.half) return; this.half = h; const c = this.l.shadow.camera; c.left = c.bottom = -h; c.right = c.top = h; c.updateProjectionMatrix(); }
  aim(dir, x, z) {
    const l = this.l, px = (this.half * 2) / this.size; this.m.lookAt(dir, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); const inv = this.m.clone().invert(), v = this.v.set(x, 0, z).applyMatrix4(inv); v.x = Math.round(v.x / px) * px; v.y = Math.round(v.y / px) * px; v.applyMatrix4(this.m);
    l.target.position.copy(v); l.position.copy(v).addScaledVector(dir, 170); l.updateMatrixWorld(); l.target.updateMatrixWorld();
  }
}

/** 하늘을 구워 모든 재질이 받는 둘레 빛으로 쓴다. */
export class Env {
  constructor(renderer) {
    this.p = new THREE.PMREMGenerator(renderer); this.s = new THREE.Scene(); const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 16), skyBake); m.frustumCulled = false; this.s.add(m); this.h = -9; this.rt = null;
  }
  update(scene, hour) {
    if (Math.abs(hour - this.h) < 0.12 && this.rt) return; this.h = hour; const old = this.rt; this.rt = this.p.fromScene(this.s, 0.02, 0.1, 100); scene.environment = this.rt.texture; old?.dispose();
  }
}

/** 하늘 시각에 맞춘 해·달 빛의 색과 세기 */
const A = new THREE.Vector3(), C2 = new THREE.Vector3(), C = new THREE.Color(), D = new THREE.Color();
export function sunNow(sun, x, z, bright = 0, along) {
  sun.span(bright > 0.3 ? 34 : 62);
  const n = U.uNight.value, day = 1 - n; A.copy(n > 0.5 ? U.uMoon.value : U.uSun.value); if (A.y < 0.16) A.y = 0.16; if (along && bright > 0.01) A.lerp(C2.set(along[0], 0.95, along[1]), Math.min(1, bright * 1.5)); A.normalize(); sun.aim(A, x, z);
  if (n > 0.5) { sun.l.color.set("#a9cfe6"); sun.l.intensity = (1.7 + bright * 5) * (n - 0.5) * 2; } else { C.set("#ffc48a"); D.set("#fff1dc"); sun.l.color.copy(C).lerp(D, Math.min(1, A.y * 1.6)); sun.l.intensity = 7.8 * (day - 0.5) * 2; }
}
