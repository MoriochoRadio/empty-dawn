import { ink } from "./ink.js";
import * as THREE from "three";
import { kitModel } from "./core.js";
import { hash } from "../util.js";

/* 글자가 적힌 판: 역 이름, 정류장 표지, 광고. 같은 그림은 한 번만 그려 나눠 쓴다. */
const mats = new Map(), plane = new THREE.PlaneGeometry(1, 1);
export const F = (w, s, f = "Gothic A1") => `${w} ${s}px "${f}","Malgun Gothic",sans-serif`;
export function mat(key, w, h, draw, glow) {
  if (mats.has(key)) return mats.get(key); const t = new THREE.CanvasTexture(ink(w, h, g => { g.textBaseline = "middle"; draw(g, w, h); }, () => { t.needsUpdate = true; })); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = kitModel(new THREE.MeshStandardMaterial({ map: t, roughness: 0.35, emissive: "#ffffff", emissiveMap: t, emissiveIntensity: glow })); mats.set(key, m); return m;
}
export function put(group, m, x, y, z, w, h, nx, nz) { const o = new THREE.Mesh(plane, m); o.userData.shared = true; o.position.set(x, y, z); o.rotation.y = Math.atan2(nx, nz); o.scale.set(w, h, 1); o.receiveShadow = true; group.add(o); return o; }
const fit = (g, s, max, w, size, f) => { do g.font = F(w, size, f); while (g.measureText(s).width > max && (size -= 2) > 10); };

/** 지하철 입구 이마 */
export function stationSign(group, name, x, y, z, nx, nz) {
  const nm = (name || "").replace(/역$/, "") || "이름 없는 역", no = 1 + Math.floor(hash(nm, "exit") * 8);
  put(group, mat(`st:${nm}`, 1480, 224, (g, w, h) => {
    g.fillStyle = "#1c2122"; g.fillRect(0, 0, w, h); g.fillStyle = "#f2b92c"; g.fillRect(28, 28, 168, 168); g.fillStyle = "#17191a"; g.textAlign = "center"; g.font = F(700, 138); g.fillText(no, 112, 120);
    g.textAlign = "left"; g.fillStyle = "#f4f5f2"; fit(g, nm, 800, 700, 116); g.fillText(nm, 236, 118); const e = 236 + g.measureText(nm).width; g.font = F(600, 60); g.fillStyle = "#aab2b0"; g.fillText("역", e + 14, 134);
    g.textAlign = "right"; g.font = F(600, 56); g.fillStyle = "#e8ebe8"; g.fillText("타는 곳", w - 126, 118); g.lineWidth = 12; g.strokeStyle = "#f2b92c"; g.beginPath(); g.moveTo(w - 72, 70); g.lineTo(w - 72, 158); g.moveTo(w - 104, 124); g.lineTo(w - 72, 158); g.lineTo(w - 40, 124); g.stroke();
  }, 0.75), x + nx * 0.066, y, z + nz * 0.066, 3.7, 0.56, nx, nz);
}

const BUS = ["새벽 1", "0", "88", "4", "밤 3", "24", "빈차", "100-0", "7-1", "새벽 9"];
/** 정류장 기둥 표지와 노선표 */
export function busSign(group, id, x, z, ux, uz) {
  const k = Math.floor(hash(id, "bus") * 6);
  for (const s of [-1, 1]) {
    put(group, mat("bus:flag", 300, 420, (g, w, h) => { g.fillStyle = "#1d5fa8"; g.fillRect(0, 0, w, h); g.fillStyle = "#fff"; g.beginPath(); g.roundRect(70, 84, 160, 158, 24); g.fill(); g.fillStyle = "#1d5fa8"; g.beginPath(); g.roundRect(88, 104, 124, 74, 8); g.fill(); for (const q of [106, 194]) { g.beginPath(); g.arc(q, 210, 13, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(q - 14, 240, 28, 20); g.fillStyle = "#1d5fa8"; } g.fillStyle = "#fff"; g.textAlign = "center"; g.font = F(700, 66); g.fillText("정류장", 150, 334); }, 0.35), x + ux * s * 0.03, 2.6, z + uz * s * 0.03, 0.5, 0.7, ux * s, uz * s);
    put(group, mat(`bus:${k}`, 300, 620, (g, w, h) => { g.fillStyle = "#f3f4f1"; g.fillRect(0, 0, w, h); g.fillStyle = "#1d5fa8"; g.fillRect(0, 0, w, 74); g.fillStyle = "#fff"; g.font = F(700, 38); g.textAlign = "left"; g.fillText("버스 노선", 22, 40); for (let i = 0; i < 6; i++) { const y = 126 + i * 78, on = i === 1; g.fillStyle = "#1a1d1f"; g.font = F(700, 42); g.fillText(BUS[(k * 3 + i * 7) % BUS.length], 22, y); g.textAlign = "right"; g.font = F(600, 28); g.fillStyle = on ? "#c8371f" : "#8b9194"; g.fillText(on ? "곧 도착" : "운행 종료", w - 20, y); g.textAlign = "left"; g.fillStyle = "#d8dbd7"; g.fillRect(20, y + 38, w - 40, 2); } }, 0.28), x + ux * s * 0.03, 1.675, z + uz * s * 0.03, 0.36, 0.75, ux * s, uz * s);
  }
}

const LOTS = ["공영주차장", "유료주차", "거주자 우선", "빈터 주차장"], FEE = [["10분 300원", "사람 없으면 무료"], ["1시간 1,000원", "아무도 안 받음"], ["밤 11시부터", "누구나 주차"], ["주인을 찾습니다", "차 빼지 마세요"]];
/** 주차장 안내판 */
export function lotSign(group, p, x, y, z, nx, nz) {
  const i = Math.floor(hash(p.r, "sign") * 3.999), j = Math.floor(hash(p.r, "fee") * 3.999), m = mat(`lot:${i}${j}`, 380, 500, (g, w, h) => { g.fillStyle = "#f1f3f0"; g.fillRect(0, 0, w, h); g.fillStyle = "#1d5fa8"; g.fillRect(0, 0, w, 262); g.fillStyle = "#fff"; g.textAlign = "center"; g.font = F(700, 176); g.fillText("P", w / 2, 108); fit(g, LOTS[i], 330, 700, 52); g.fillText(LOTS[i], w / 2, 220); g.fillStyle = "#1a1d1f"; g.font = F(700, 42); g.fillText(FEE[j][0], w / 2, 332); g.fillStyle = "#565d60"; g.font = F(600, 36); g.fillText(FEE[j][1], w / 2, 412); }, 0.12);
  put(group, m, x + nx * 0.03, y, z + nz * 0.03, 0.74, 0.97, nx, nz);
}

const ADS = [
  g => { g.fillStyle = "#123a52"; g.fillRect(0, 0, 570, 960); const s = g.createLinearGradient(0, 300, 0, 960); s.addColorStop(0, "#1d5a78"); s.addColorStop(1, "#e7c9a4"); g.fillStyle = s; g.fillRect(0, 300, 570, 660); g.fillStyle = "#0d2737"; g.beginPath(); g.moveTo(40, 560); g.bezierCurveTo(90, 420, 330, 400, 440, 520); g.bezierCurveTo(470, 548, 500, 530, 540, 470); g.bezierCurveTo(552, 540, 530, 600, 470, 606); g.bezierCurveTo(360, 690, 120, 690, 40, 560); g.fill(); g.fillStyle = "#f4efe4"; g.beginPath(); g.arc(112, 556, 7, 0, 7); g.fill(); g.textAlign = "left"; g.font = F(700, 74); g.fillText("하늘에서", 44, 116); g.fillText("보셨나요", 44, 206); g.font = F(600, 30); g.fillStyle = "#0d2737"; g.fillText("고래를 보신 분은 손을 흔들어 주세요", 44, 890); },
  g => { g.fillStyle = "#efe6d2"; g.fillRect(0, 0, 570, 960); g.fillStyle = "#c33d28"; g.beginPath(); g.arc(285, 520, 196, 0, 7); g.fill(); g.fillStyle = "#efe6d2"; g.beginPath(); g.arc(285, 520, 150, 0, 7); g.fill(); g.fillStyle = "#e7a23a"; g.beginPath(); g.arc(285, 520, 128, 0, 7); g.fill(); g.strokeStyle = "#fff4d8"; g.lineWidth = 9; for (let i = 0; i < 9; i++) { g.beginPath(); for (let x = -110; x <= 110; x += 10) { const y = 440 + i * 20 + Math.sin(x * 0.07 + i) * 9; if (Math.hypot(x, y - 520) < 116) g.lineTo(285 + x, y); } g.stroke(); } g.fillStyle = "#2a1c16"; g.textAlign = "center"; g.font = F(800, 82, "Black Han Sans"); g.fillText("혼자여도 끓인다", 285, 130); g.font = F(600, 32); g.fillText("새벽라면", 285, 226); g.font = F(500, 28); g.fillText("물 550ml, 3분 30초", 285, 830); },
  g => { g.fillStyle = "#e9ecea"; g.fillRect(0, 0, 570, 960); g.fillStyle = "#20302c"; g.fillRect(0, 0, 570, 250); g.fillStyle = "#fff"; g.textAlign = "left"; g.font = F(700, 68); g.fillText("빈집을", 44, 86); g.fillText("돌봐 드립니다", 44, 170); g.fillStyle = "#3a4d47"; g.beginPath(); g.moveTo(96, 560); g.lineTo(285, 390); g.lineTo(474, 560); g.lineTo(474, 780); g.lineTo(96, 780); g.fill(); g.fillStyle = "#ffcf57"; g.fillRect(236, 600, 98, 98); g.fillStyle = "#3a4d47"; g.fillRect(281, 600, 8, 98); g.fillRect(236, 645, 98, 8); g.fillStyle = "#20302c"; g.font = F(600, 31); g.fillText("불 켜 두기, 화분 물 주기, 안부 묻기", 44, 862); },
  g => { g.fillStyle = "#0e1a2a"; g.fillRect(0, 0, 570, 960); g.fillStyle = "#f3e9c8"; for (const [x, y, r] of [[196, 330, 118], [398, 470, 74]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = "#dcd0a8"; for (const [x, y, r] of [[160, 300, 22], [230, 372, 30], [214, 270, 12], [384, 450, 14], [416, 492, 10]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } g.fillStyle = "#fff"; g.textAlign = "left"; g.font = F(700, 64); g.fillText("달이 두 개인 밤", 44, 700); g.font = F(500, 32); g.fillStyle = "#b9c6d6"; g.fillText("시민천문대는 오늘도 엽니다", 44, 776); g.fillText("입장료 없음, 직원 없음", 44, 822); },
];
export function adPanel(group, id, x, y, z, nx, nz) { const i = Math.floor(hash(id, "ad") * 3.999); put(group, mat(`ad:${i}`, 570, 960, ADS[i], 0.95), x, y, z, 0.95, 1.6, nx, nz); }
