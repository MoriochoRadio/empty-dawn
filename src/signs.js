import * as THREE from "three";
import { signMat } from "./materials.js";

/** 가게 종류마다 정해 둔 간판. 모두 지어낸 이름이다. */
export const KIND_SIGNS = {
  store: ["새벽편의점 24", "달토끼마트 24시"],
  pharm: ["행운약국", "은하수약국"],
  mart: ["큰별마트", "온누리식자재마트"],
  dept: ["구름백화점", "한빛백화점"],
  sauna: ["백년탕 찜질방", "솔잎불가마 24시"],
  subway: ["지하철 타는 곳"],
};
const GENERAL = [
  "별밤노래방", "달빛분식", "은하세탁소", "새벽김밥", "구름PC방", "우주전파사", "미래이용원", "안개다방",
  "소라문구", "오로라당구장", "행복부동산", "고래횟집", "무지개사진관", "물결미용실", "보름달해장국", "나비수선",
];
const VERTICAL = ["노래방", "약국", "세탁소", "분식", "이용원", "PC방", "당구장", "사진관", "여관", "다방", "전파사", "해장국", "찜질방", "미용실", "문구점", "학원"];
const PAL = [
  ["#f4ead0", "#b3261e"], ["#1f5c4d", "#f7f1dc"], ["#c8452c", "#fff3d6"], ["#f2c14e", "#2b2a27"],
  ["#e9efe9", "#1c4e80"], ["#234a78", "#f4efe0"], ["#fbf7ea", "#22613f"], ["#7c2f2a", "#f6dfae"],
];

const rects = { h: {}, v: [], g: [] };
export let atlasReady = false;

export async function buildAtlas() {
  const S = 2048;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d");
  const fonts = ["Do Hyeon", "Black Han Sans", "Jua"];
  await Promise.race([
    Promise.all(fonts.map(f => document.fonts.load(`80px "${f}"`, "새벽편의점").catch(() => {}))),
    new Promise(r => setTimeout(r, 4000)),
  ]);
  g.textAlign = "center";
  g.textBaseline = "middle";
  let row = 0;
  const horizontal = (text, i) => {
    const [bg, fg] = PAL[i % PAL.length];
    const y = row * 80;
    row++;
    g.fillStyle = bg;
    g.fillRect(0, y, 1024, 80);
    g.fillStyle = fg;
    g.globalAlpha = 0.25;
    g.fillRect(0, y + 74, 1024, 3);
    g.globalAlpha = 1;
    let size = 62;
    g.font = `${size}px "${fonts[i % 3]}", "Malgun Gothic", sans-serif`;
    while (g.measureText(text).width > 900) g.font = `${--size}px "${fonts[i % 3]}", "Malgun Gothic", sans-serif`;
    g.fillText(text, 512, y + 43);
    return [2 / S, 1 - (y + 78) / S, 1022 / S, 1 - (y + 2) / S];
  };
  let i = 0;
  for (const [k, list] of Object.entries(KIND_SIGNS)) rects.h[k] = list.map(t => horizontal(t, i++));
  rects.g = GENERAL.slice(0, 25 - row).map(t => horizontal(t, i++));
  VERTICAL.forEach((t, n) => {
    const x = 1024 + (n % 8) * 128, y = Math.floor(n / 8) * 512;
    const [bg, fg] = PAL[(n * 3 + 1) % PAL.length];
    g.fillStyle = bg;
    g.fillRect(x, y, 128, 512);
    g.fillStyle = fg;
    const ch = [...t];
    const step = Math.min(118, 460 / ch.length);
    g.font = `${Math.min(100, step)}px "${fonts[n % 3]}", "Malgun Gothic", sans-serif`;
    ch.forEach((c, k) => g.fillText(c, x + 64, y + 256 + (k - (ch.length - 1) / 2) * step));
    rects.v.push([(x + 2) / S, 1 - (y + 510) / S, (x + 126) / S, 1 - (y + 2) / S]);
  });
  // 아파트 동 번호
  rects.n = [];
  for (let k = 0; k < 12; k++) {
    const x = 1024 + (k % 4) * 256, y = 1100 + Math.floor(k / 4) * 160;
    g.fillStyle = "#b9b8ae";
    g.fillRect(x, y, 256, 160);
    g.fillStyle = "#39444a";
    g.font = `120px "Do Hyeon", "Malgun Gothic", sans-serif`;
    g.fillText(String(101 + k), x + 128, y + 86);
    rects.n.push([(x + 2) / S, 1 - (y + 158) / S, (x + 254) / S, 1 - (y + 2) / S]);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.generateMipmaps = true;
  signMat.uniforms.uMap.value = tex;
  atlasReady = true;
  return tex;
}

export const signRect = {
  kind: (k, r) => rects.h[k][Math.floor(r * rects.h[k].length)],
  general: r => rects.g[Math.floor(r * rects.g.length)],
  vertical: r => rects.v[Math.floor(r * rects.v.length)],
  number: i => rects.n[i % rects.n.length],
};
