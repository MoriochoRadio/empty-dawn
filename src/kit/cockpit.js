import * as THREE from "three";
import { Forge } from "./forge.js";
import { solidMat, kitModel } from "./core.js";

/* 운전석에서 보이는 차 안. 눈은 (0,0,0) 근처에 두고 앞은 -z, 오른쪽은 +x. 한국 차라 운전대가 왼쪽에 있다. */
/** 차마다 [눈 높이, 눈의 앞뒤 자리(차 가운데에서 뒤로), 안쪽 반폭, 보닛 길이, 보닛 높이] */
export const SEAT = { sedan: { ey: 1.17, ez: 0.16, hw: 0.72, hood: 1.02, hy: 0.93 }, suv: { ey: 1.42, ez: 0.1, hw: 0.75, hood: 0.96, hy: 1.1 }, mini: { ey: 1.24, ez: 0.06, hw: 0.64, hood: 0.5, hy: 0.97 }, truck: { ey: 1.66, ez: -1.25, hw: 0.7, hood: 0, hy: 0 } };
const X0 = 0.36; // 운전자가 가운데에서 왼쪽으로 벗어난 거리
const screen = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = kitModel(new THREE.MeshStandardMaterial({ color: "#000", emissive: "#fff", emissiveMap: t, emissiveIntensity: 0.9, roughness: 0.25 })); return { c, g: c.getContext("2d"), t, m }; };

export function makeCockpit(type, paint) {
  const s = SEAT[type], g = new THREE.Group(), F = new Forge(), dark = "#232527", mid = "#303336", soft = [-1, 0.86], hard = [-1, 0.5], cloth = [-1, 0.95], W = s.hw * 2, cx = X0, top = type === "truck" ? 0.5 : type === "mini" ? 0.27 : 0.31, back = type === "truck" ? 0.5 : 1.5;
  // 대시보드: 앞유리 아래에서 무릎까지 이어지는 한 장
  const tr = type === "truck", dz = tr ? 0.12 : 0;
  F.sweep([[-1.14 + dz, -0.275], [-0.98 + dz, -0.235], [-0.78 + dz, -0.235], [-0.69 + dz, -0.262], [-0.655 + dz, -0.32], [-0.66 + dz, -0.42], [-0.63 + dz, -0.5], [-0.6 + dz, -0.68]], W + 0.06, cx, dark, { mat: soft, crown: 0.012, bow: 0.05 });
  F.box(cx, -0.385, -0.668 + dz, W - 0.1, 0.026, 0.02, "#8b8f90", { mat: [-1, 1.35], r: 0.006 }); // 가로 장식
  // 계기판 덮개
  F.sweep([[-0.86 + dz, -0.24], [-0.79 + dz, -0.165], [-0.68 + dz, -0.15], [-0.6 + dz, -0.166], [-0.594 + dz, -0.18]], 0.35, 0, mid, { mat: soft, crown: 0.022 }); for (const q of [-1, 1]) F.box(q * 0.185, -0.235, -0.7 + dz, 0.02, 0.13, 0.19, mid, { mat: soft, rot: [0, 0, q * -0.12] }); F.box(0, -0.245, -0.708 + dz, 0.35, 0.15, 0.03, "#0c0d0e", { mat: [-1, 0.3] });
  // 가운데: 화면, 바람구멍, 기어
  F.box(cx + 0.01, -0.275, -0.665 + dz, 0.3, 0.185, 0.035, "#0b0c0d", { mat: [-1, 0.22], rot: [-0.14, -0.12, 0], r: 0.014 });
  for (const x of [cx - 0.12, cx + 0.05, cx + 0.56, -0.26]) { F.box(x, -0.43, -0.643 + dz, 0.145, 0.06, 0.02, "#0a0b0c", { mat: hard }); for (let i = 0; i < 4; i++) F.box(x, -0.45 + i * 0.0135, -0.636 + dz, 0.13, 0.003, 0.016, "#4a4e50", { mat: hard, r: 0.001, rot: [0.3, 0, 0] }); }
  for (const x of [-0.15, -0.04, 0.07]) { F.add(new THREE.CylinderGeometry(0.021, 0.024, 0.026, 28), [cx + x, -0.515, -0.62 + dz, Math.PI / 2], "#3a3d40", [-1, 0.45]); F.box(cx + x, -0.505, -0.606 + dz, 0.003, 0.012, 0.004, "#e8e8e4", { r: 0.001 }); }
  if (!tr) { F.box(cx, -0.71, -0.28, 0.23, 0.17, 0.86, dark, { mat: soft, r: 0.03 }); F.box(cx + 0.0, -0.57, 0.02, 0.2, 0.06, 0.34, mid, { mat: soft, r: 0.025 }); for (const z of [-0.2, -0.3]) F.add(new THREE.CylinderGeometry(0.038, 0.036, 0.03, 28, 1, true), [cx + 0.045, -0.618, z], "#101112", hard); }
  F.rod([cx - 0.05, -0.63, -0.42], [cx - 0.055, -0.505, -0.4], 0.009, "#9a9d9e", { mat: [-1, 1.3] }); F.add(new THREE.SphereGeometry(0.03, 22, 16), [cx - 0.055, -0.49, -0.398], "#151617", [-1, 0.4]);
  // 앞유리 기둥, 지붕, 햇빛 가리개, 거울
  const roofZ = tr ? -0.62 : -0.34, roofY = top; for (const q of [-1, 1]) { const x = cx + q * (s.hw + 0.02); F.pipe([[x, -0.27, -1.08 + dz], [x - q * 0.03, 0.02, (-1.08 + dz + roofZ) / 2 - 0.05], [x - q * 0.11, roofY - 0.01, roofZ]], 0.034, mid, { mat: cloth }); F.pipe([[x - q * 0.11, roofY - 0.015, roofZ], [x - q * 0.1, roofY - 0.01, 0.3], [x - q * 0.1, roofY - 0.04, back]], 0.036, mid, { mat: cloth }); }
  F.sweep([[roofZ - 0.06, roofY - 0.045], [roofZ, roofY], [0, roofY + 0.045], [back, roofY + 0.0]], W - 0.12, cx, "#8f8d86", { mat: cloth, crown: 0.03, flip: true }); F.box(cx, roofY + 0.07, back / 2 - 0.2, W + 0.02, 0.02, back + 0.5, paint, { mat: [-1, 0.25] });
  for (const q of [0, 2 * X0]) F.box(q, roofY - 0.035, roofZ + 0.035, 0.34, 0.016, 0.15, "#85837c", { mat: cloth, rot: [0.34, 0, 0], r: 0.007 });
  F.box(cx, roofY - 0.105, roofZ - 0.05, 0.245, 0.066, 0.022, "#121314", { mat: [-1, 0.4], rot: [0.04, 0.3, 0], r: 0.014 }); F.rod([cx, roofY - 0.05, roofZ - 0.05], [cx, roofY, roofZ - 0.055], 0.008, "#121314");
  // 문: 아래쪽 판, 창턱, 손잡이, 창 사이 기둥
  for (const q of [-1, 1]) {
    const x = cx + q * (s.hw + 0.035); F.box(x, -0.545, -0.02, 0.07, 0.56, 1.75, dark, { mat: soft, r: 0.03 }); F.box(x + q * 0.01, -0.262, -0.02, 0.095, 0.03, 1.8, mid, { mat: soft, r: 0.014 }); F.box(x - q * 0.05, -0.47, -0.12, 0.07, 0.04, 0.5, mid, { mat: soft, r: 0.018 }); F.box(x - q * 0.045, -0.37, -0.36, 0.02, 0.026, 0.12, "#a5a8a8", { mat: [-1, 1.3], r: 0.009 });
    F.add(new THREE.CylinderGeometry(0.075, 0.075, 0.01, 30), [x - q * 0.035, -0.66, -0.42, 0, 0, Math.PI / 2], "#15171a", [-1, 0.9]); F.box(x - q * 0.03, roofY / 2 - 0.13, 0.33, 0.05, roofY + 0.3, 0.1, mid, { mat: cloth, r: 0.02, rot: [-0.1, 0, q * 0.1] });
    // 바깥 거울
    F.box(x + q * 0.13, -0.205, -0.63, 0.19, 0.135, 0.085, paint, { mat: [-1, 0.25], r: 0.035 }); F.box(x + q * 0.125, -0.205, -0.583, 0.162, 0.108, 0.006, "#4b5960", { mat: [-1, 1.03], r: 0.003 }); F.box(x + q * 0.04, -0.235, -0.64, 0.08, 0.03, 0.05, dark, { mat: hard });
  }
  // 의자
  for (const x of tr ? [0.02, X0 * 2 - 0.02] : [0, X0 * 2]) { const o = { mat: cloth, n: 5 }; F.box(x, -0.66, 0.05, 0.5, 0.15, 0.52, "#3b3e42", { ...o, r: 0.06, rot: [0.1, 0, 0] }); F.box(x, -0.33, 0.37, 0.48, 0.64, 0.14, "#3b3e42", { ...o, r: 0.06, rot: [-0.2, 0, 0] }); for (const q of [-1, 1]) F.box(x + q * 0.2, -0.36, 0.33, 0.09, 0.54, 0.15, "#2c2f32", { ...o, r: 0.045, rot: [-0.2, 0, 0] }); F.box(x, 0.09, 0.455, 0.25, 0.17, 0.095, "#3b3e42", { ...o, r: 0.04, rot: [-0.14, 0, 0] }); }
  if (!tr) { F.box(cx, -0.64, 0.98, W - 0.16, 0.17, 0.5, "#373a3e", { mat: cloth, r: 0.06, n: 5 }); F.box(cx, -0.33, 1.27, W - 0.16, 0.58, 0.15, "#373a3e", { mat: cloth, r: 0.06, n: 5, rot: [-0.22, 0, 0] }); F.box(cx, -0.17, 1.52, W, 0.03, 0.34, dark, { mat: soft }); for (const q of [-1, 1]) F.box(cx + q * (s.hw - 0.02), 0, 1.42, 0.08, 0.5, 0.2, mid, { mat: cloth, r: 0.03, rot: [-0.5, 0, 0] }); } else F.box(cx, -0.2, 0.56, W + 0.1, 1.1, 0.05, mid, { mat: cloth });
  F.box(cx, -0.93, 0.2, W, 0.03, tr ? 1.6 : 2.6, "#17181a", { mat: [-1, 0.98] });
  // 발판
  for (const [x, w] of [[0.02, 0.1], [0.15, 0.06]]) F.box(x, -0.83, -0.72 + dz, w, 0.1, 0.02, "#0d0e0f", { mat: soft, rot: [-0.5, 0, 0] });
  // 앞유리 너머로 보이는 보닛
  if (s.hood) { const y = s.hy - s.ey, z0 = -1.13, z1 = z0 - s.hood; F.sweep([[z1 - 0.06, y - 0.2], [z1, y - 0.1], [z1 + 0.18, y - 0.045], [(z0 + z1) / 2, y + 0.0], [z0 - 0.05, y + 0.03], [z0 + 0.03, y - 0.0]], W + 0.16, cx, paint, { mat: [-1, 0.24], crown: 0.045, bow: 0.12, flip: false, s: 50 }); F.box(cx, y + 0.02, z0 + 0.0, W - 0.06, 0.02, 0.1, "#0c0d0e", { mat: hard }); }
  // 와이퍼
  for (const x of [cx - 0.42, cx + 0.2]) F.rod([x, -0.262, -1.13 + dz], [x + 0.5, -0.235, -1.115 + dz], 0.0065, "#0a0b0b");
  const body = new THREE.Mesh(F.geometry(), solidMat); body.castShadow = body.receiveShadow = true; g.add(body);

  // 운전대
  const H = new Forge(), r = tr ? 0.205 : 0.183; H.add(new THREE.TorusGeometry(r, 0.0155, 18, 72), [0, 0, 0], "#191a1c", [-1, 0.62]); H.box(0, -0.008, -0.024, 0.15, 0.1, 0.04, "#222427", { mat: soft, r: 0.03, n: 6 }); for (const q of [-1, 1]) { H.box(q * 0.12, 0.002, -0.014, 0.12, 0.034, 0.018, "#2b2e31", { mat: hard, r: 0.008, rot: [0, q * 0.1, 0] }); H.box(q * 0.098, 0.002, -0.003, 0.03, 0.022, 0.008, "#111", { mat: hard, r: 0.004 }); } H.box(0, -0.11, -0.014, 0.046, 0.14, 0.016, "#8b8f90", { mat: [-1, 1.35], r: 0.007 });
  const tilt = new THREE.Group(); tilt.position.set(0, -0.415, -0.44 + dz); tilt.rotation.x = tr ? -0.75 : -0.42; const wheel = new THREE.Mesh(H.geometry(), solidMat); wheel.castShadow = wheel.receiveShadow = true; tilt.add(wheel); g.add(tilt); const C = new Forge(); C.add(new THREE.CylinderGeometry(0.042, 0.05, 0.24, 24), [0, 0, -0.15, Math.PI / 2], dark, soft); for (const q of [-1, 1]) C.pipe([[q * 0.03, 0.01, -0.08], [q * 0.13, 0.03, -0.075], [q * 0.17, 0.035, -0.07]], 0.0065, "#101112"); tilt.add(new THREE.Mesh(C.geometry(), solidMat));

  // 계기판과 가운데 화면
  const a = screen(512, 200), b = screen(480, 288), A = new THREE.Mesh(new THREE.PlaneGeometry(0.325, 0.127), a.m), B = new THREE.Mesh(new THREE.PlaneGeometry(0.276, 0.1656), b.m); A.position.set(0, -0.242, -0.69 + dz); A.rotation.x = -0.1; B.position.set(cx + 0.0085, -0.2735, -0.6465 + dz); B.rotation.set(-0.14, -0.12, 0, "YXZ"); g.add(A, B);
  return { g, wheel, tilt, r, dash: a, nav: b, seat: s, drop() { g.traverse(o => o.geometry?.dispose()); for (const q of [a, b]) { q.t.dispose(); q.m.dispose(); } } };
}
/** 속도, 기어, 기름, 시각 */
export function drawDash({ g, t, c }, { v, gear, fuel, clock, lights, day }) {
  const { width: w, height: h } = c; g.fillStyle = "#07090a"; g.fillRect(0, 0, w, h); const ink = day ? "#f2f4f2" : "#dfe5e4";
  const dial = (x, k, max, step, big, unit) => { const R = 78, a0 = 2.42, a1 = 6.98; g.lineCap = "butt"; for (let i = 0; i <= max / step; i++) { const a = a0 + ((a1 - a0) * i * step) / max, m = i % 2 === 0; g.strokeStyle = m ? ink : "#6b7375"; g.lineWidth = m ? 3 : 2; g.beginPath(); g.moveTo(x + Math.cos(a) * R, 102 + Math.sin(a) * R); g.lineTo(x + Math.cos(a) * (R - (m ? 11 : 7)), 102 + Math.sin(a) * (R - (m ? 11 : 7))); g.stroke(); if (m && big) { g.fillStyle = "#aab1b2"; g.font = '600 13px "Gothic A1",sans-serif'; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(i * step, x + Math.cos(a) * (R - 24), 102 + Math.sin(a) * (R - 24)); } } const a = a0 + (a1 - a0) * Math.min(1, k / max); g.strokeStyle = "#ff5a3c"; g.lineWidth = 4; g.beginPath(); g.moveTo(x - Math.cos(a) * 12, 102 - Math.sin(a) * 12); g.lineTo(x + Math.cos(a) * (R - 14), 102 + Math.sin(a) * (R - 14)); g.stroke(); g.fillStyle = "#1d2223"; g.beginPath(); g.arc(x, 102, 11, 0, 7); g.fill(); g.fillStyle = "#7d8587"; g.font = '500 12px "Gothic A1",sans-serif'; g.textAlign = "center"; g.fillText(unit, x, 150); };
  dial(104, v, 160, 10, true, "km/h"); dial(408, 0.9 + (v % 42) * 0.062 + v * 0.008, 7, 0.5, true, "x1000"); g.textAlign = "center"; g.fillStyle = ink; g.font = '700 46px "Gothic A1",sans-serif'; g.fillText(Math.round(v), 256, 78); g.font = '600 20px "Gothic A1",sans-serif'; g.fillStyle = "#aab1b2"; g.fillText(`${gear}   ${clock}`, 256, 124);
  g.fillStyle = "#23292a"; g.fillRect(206, 152, 100, 8); g.fillStyle = fuel < 12 ? "#ffb02e" : "#9fb0ae"; g.fillRect(206, 152, fuel, 8); g.font = '500 12px "Gothic A1",sans-serif'; g.fillStyle = "#7d8587"; g.fillText("E", 196, 157); g.fillText("F", 316, 157); if (lights) { g.fillStyle = "#57c26a"; g.fillRect(246, 24, 20, 4); g.fillRect(246, 32, 20, 4); } t.needsUpdate = true;
}
/** 길안내 화면. 둘레의 진짜 길과 갈 곳을 그린다. */
export function drawNav({ g, t, c }, { x, z, h, world, goal, street, night }) {
  const { width: w, height: H } = c, k = 1.15, C = night ? ["#151b20", "#3a454c", "#56636b", "#dfe6e8"] : ["#e9ebe6", "#ffffff", "#ffe08a", "#23292c"]; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = C[0]; g.fillRect(0, 0, w, H); g.save(); g.translate(w / 2, H * 0.66); g.rotate(h - Math.PI / 2); g.scale(k, k); g.lineCap = "round";
  // rot=h 일 때 차 앞은 (cos h, -sin h). 화면 위가 앞이 되게 돌린다.
  const near = world.cellsNear(x, z, 190); g.fillStyle = night ? "#1f3540" : "#a9cfe2"; for (const q of near) for (const p of q.cell.water) { g.beginPath(); p.outer.forEach(([a, b], i) => (i ? g.lineTo(a + q.offX - x, b + q.offZ - z) : g.moveTo(a + q.offX - x, b + q.offZ - z))); g.fill(); }
  for (const big of [0, 1]) for (const q of near) for (const s of q.cell.segs) { if (!s.drive || (s.w >= 9.5) !== !!big) continue; g.strokeStyle = big ? C[2] : C[1]; g.lineWidth = Math.max(4, s.w * 0.9); g.beginPath(); g.moveTo(s.ax + q.offX - x, s.az + q.offZ - z); g.lineTo(s.bx + q.offX - x, s.bz + q.offZ - z); g.stroke(); }
  if (goal) { const dx = goal.x - x, dz = goal.z - z, d = Math.hypot(dx, dz), m = Math.min(1, 105 / d); g.strokeStyle = "#2f7df0"; g.lineWidth = 3; g.setLineDash([7, 7]); g.beginPath(); g.moveTo(0, 0); g.lineTo(dx * m, dz * m); g.stroke(); g.setLineDash([]); g.fillStyle = "#ee4a32"; g.beginPath(); g.arc(dx * m, dz * m, 8, 0, 7); g.fill(); }
  g.restore(); g.fillStyle = "#2f7df0"; g.strokeStyle = "#fff"; g.lineWidth = 3; g.beginPath(); g.moveTo(w / 2, H * 0.66 - 17); g.lineTo(w / 2 + 12, H * 0.66 + 13); g.lineTo(w / 2, H * 0.66 + 6); g.lineTo(w / 2 - 12, H * 0.66 + 13); g.closePath(); g.stroke(); g.fill();
  g.fillStyle = night ? "rgba(12,16,18,.88)" : "rgba(255,255,255,.92)"; g.fillRect(0, 0, w, 46); g.fillStyle = C[3]; g.font = '700 23px "Gothic A1","Malgun Gothic",sans-serif'; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText(street || "안내할 길이 없습니다", 16, 24, goal ? 300 : 440); if (goal) { g.textAlign = "right"; g.fillStyle = "#2f7df0"; const d = Math.hypot(goal.x - x, goal.z - z); g.fillText(d > 950 ? `${(d / 1000).toFixed(1)}km` : `${Math.round(d / 10) * 10}m`, w - 16, 24); } t.needsUpdate = true;
}

