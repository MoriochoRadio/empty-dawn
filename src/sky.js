import * as THREE from "three";
import { U, skyMat } from "./materials.js";
import { smooth, lerp } from "./util.js";

// [시각, 하늘 위, 지평선, 밝기, 안개]
const KEYS = [
  [0, "#0c2230", "#25484f", 0.62, 0.0072], [3.6, "#0f2a38", "#2f565b", 0.62, 0.0074], [4.8, "#264e5c", "#7f9a92", 0.8, 0.0074],
  [5.7, "#5d8c96", "#eec39c", 0.95, 0.0076], [7.2, "#9cc0c0", "#f0dfc6", 1.05, 0.0072], [12, "#a5c6bf", "#e6e8da", 1.1, 0.0062],
  [16.5, "#95b9b6", "#f0ddb8", 1.05, 0.0062], [18.3, "#54808c", "#f0a47c", 0.92, 0.0068], [19.4, "#24505f", "#a8887a", 0.78, 0.007],
  [20.6, "#0f2c3a", "#2c5258", 0.64, 0.0072], [24, "#0c2230", "#25484f", 0.62, 0.0072],
].map(([h, a, b, c, d]) => [h, new THREE.Color(a), new THREE.Color(b), c, d]);

export function makeSky() {
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), skyMat);
  m.frustumCulled = false;
  m.renderOrder = -10;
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
  U.uDens.value = lerp(a[4], b[4], t);
  U.uNight.value = h < 12 ? 1 - smooth(4.6, 6.3, h) : smooth(17.9, 19.8, h);
  // 해는 동쪽(+x)에서 떠서 남쪽(+z)을 지나 서쪽으로 진다.
  const s = ((h - 6) / 12.6) * Math.PI;
  U.uSun.value.set(Math.cos(s), Math.max(Math.sin(s) * 0.62, -0.05) + 0.02, 0.55).normalize();
  const m = (((h + 6) % 24) - 0) / 12.5 * Math.PI;
  U.uMoon.value.set(Math.cos(m) * 0.75, 0.3 + 0.28 * Math.sin(m), 0.62).normalize();
  U.uMoon2.value = moon2;
}
export const clock = h => {
  const t = ((h % 24) + 24) % 24, H = Math.floor(t), M = Math.floor((t - H) * 60);
  return `${H < 5 || H >= 23 ? (H < 5 ? "새벽" : "밤") : H < 12 ? "아침" : H < 18 ? "낮" : "저녁"} ${H % 12 || 12}:${String(M).padStart(2, "0")}`;
};
