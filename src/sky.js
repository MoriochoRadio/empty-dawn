import * as THREE from "three";
import { U, skyMat } from "./materials.js";
import { smooth, lerp } from "./util.js";

// [시각, 하늘 위, 지평선, 밝기, 안개]
const KEYS = [
  [0, "#0c1728", "#2a3a49", 0.62, 0.0068], [3.6, "#101f34", "#34474f", 0.62, 0.007], [4.8, "#2a4761", "#8c9a9e", 0.8, 0.007],
  [5.7, "#4f8298", "#f0bd96", 0.95, 0.0068], [7.2, "#78a9c2", "#f3dabb", 1.05, 0.005], [10, "#6ea2c6", "#e2e8e2", 1.12, 0.0034], [14, "#74a4c4", "#e4e6da", 1.12, 0.0034],
  [16.5, "#7fa6be", "#eeddbd", 1.05, 0.0042], [18.3, "#456a8c", "#e2a283", 0.92, 0.0052], [19.4, "#1f4259", "#6d687c", 0.74, 0.006],
  [20.6, "#121f36", "#3b4552", 0.64, 0.0068], [24, "#0c1728", "#2a3a49", 0.62, 0.0068],
].map(([h, a, b, c, d]) => [h, new THREE.Color(a), new THREE.Color(b), c, d]);

export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat);
  m.frustumCulled = false;
  m.renderOrder = 9;
  return m;
}

export function setSky(hour, moon2 = 0) {
  const h = ((hour % 24) + 24) % 24;
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1][0] <= h) i++;
  const a = KEYS[i], b = KEYS[i + 1], t = (h - a[0]) / (b[0] - a[0]);
  U.uTop.value.lerpColors(a[1], b[1], t);
  U.uHor.value.lerpColors(a[2], b[2], t);
  U.uAmb.value = lerp(a[3], b[3], t);
  // 한낮에는 안개가 걷힌다
  noon.v = smooth(6.8, 10, h) * (1 - smooth(16.2, 18.2, h)); U.uDens.value = lerp(a[4], b[4], t) * (1 - 0.38 * noon.v);
  U.uNight.value = h < 12 ? 1 - smooth(4.6, 6.3, h) : smooth(17.9, 19.8, h);
  // 해는 동쪽(+x)에서 떠서 남쪽(+z)을 지나 서쪽으로 진다.
  const s = ((h - 6) / 12.6) * Math.PI;
  U.uSun.value.set(Math.cos(s), Math.max(Math.sin(s) * 0.62, -0.05) + 0.02, 0.55).normalize();
  const m = (((h + 6) % 24) - 0) / 12.5 * Math.PI;
  U.uMoon.value.set(Math.cos(m) * 0.75, 0.3 + 0.28 * Math.sin(m), 0.62).normalize();
  U.uMoon2.value = moon2;
  U.uHour.value = h;
}
/** 한낮의 세기 0~1 */
export const noon = { v: 0 };
export const clock = h => {
  const t = ((h % 24) + 24) % 24, H = Math.floor(t), M = Math.floor((t - H) * 60);
  return `${H < 5 || H >= 23 ? (H < 5 ? "새벽" : "밤") : H < 12 ? "아침" : H < 18 ? "낮" : "저녁"} ${H % 12 || 12}:${String(M).padStart(2, "0")}`;
};
