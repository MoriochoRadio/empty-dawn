import { ink, gather } from "./kit/ink.js";
import * as THREE from "three";
import { K } from "./kit/core.js";
import { rng } from "./util.js";

/** 가게 종류마다 정해 둔 간판. 모두 지어낸 이름이다. */
export const KIND_SIGNS = {
  store: ["새벽편의점", "달토끼24"], pharm: ["행운약국", "은하수약국"], mart: ["큰별마트", "온누리식자재마트"], dept: ["구름백화점", "한빛백화점"],
  sauna: ["백년탕 찜질방", "솔잎불가마 사우나"], subway: ["지하철 타는 곳"],
};
/** 간판과 유리 너머 가게 안이 맞도록 셋으로 나눈다. f 식탁이 있는 집, g 진열대가 있는 집, s 계산대와 의자만 있는 집 */
const GENERAL = {
  f: [["달빛분식", "떡볶이 · 김밥 · 라면"], ["새벽김밥", "새벽 5시부터"], ["안개다방", "커피 · 쌍화차"], ["고래횟집", "자연산 활어"], ["보름달해장국", "since 1987"], ["정다운식당", "백반 · 찌개 · 제육"], ["온달치킨", "포장 · 배달"], ["두물머리칼국수", "바지락 · 만두"]],
  g: [["소라문구", "학용품 · 복사 · 팩스"], ["한마음철물", "열쇠 · 도장 · 보일러"], ["첫눈제과", "매일 아침 굽습니다"], ["삼거리슈퍼", "담배 · 쌀 · 음료"], ["햇살반찬", "국 · 김치 · 도시락"], ["남쪽건어물", "멸치 · 김 · 오징어"], ["작은별책방", "새 책 · 헌책"], ["그림자그릇", "주방용품 도소매"]],
  s: [["별밤노래연습장", "3F · 최신곡 완비"], ["은하세탁소", "운동화 · 이불 · 수선"], ["구름PC방", "24시간"], ["우주전파사", "TV · 라디오 수리"], ["미래이용원", "남성 컷트"], ["오로라당구장", "국제식 대대"], ["행복공인중개사", "아파트 · 상가 · 토지"], ["무지개사진관", "증명 · 여권 · 가족"], ["물결헤어", "펌 · 염색 · 컷트"], ["나비수선", "바지 · 지퍼 · 기장"], ["바람태권도", "유치부 · 초등부"], ["까치부동산", "원룸 · 전세 · 월세"]],
};
const VERTICAL = ["노래방", "약국", "세탁소", "분식", "이용원", "PC방", "당구장", "사진관", "여관", "다방", "전파사", "해장국", "찜질방", "미용실", "문구점", "학원"];
// [바탕, 글자, 덧글자, 글꼴, 방식] 방식 led 는 어두운 판에 글자만 켜진다
const STYLE = [
  ["#17191a", "#fff4d8", "#a99b7c", "Do Hyeon", "led"], ["#f3efe4", "#c3261b", "#33443f", "Black Han Sans", "box"], ["#1d4a3c", "#f6efd8", "#d9c98f", "Jua", "box"], ["#2a211b", "#ffcf7a", "#b99a6b", "Song Myung", "led"],
  ["#f4c62c", "#23211c", "#7a1d14", "Black Han Sans", "box"], ["#e9eef0", "#174a86", "#c3261b", "Do Hyeon", "box"], ["#1a2430", "#e8fbff", "#7fb4c4", "Gugi", "led"], ["#b22c20", "#fff2d2", "#ffd98a", "Jua", "box"],
  ["#efe6d2", "#4a2f1c", "#8a5a36", "Yeon Sung", "box"], ["#141516", "#ff6f4a", "#ffd2a0", "Black Han Sans", "led"], ["#dfe7dc", "#1f6a42", "#33443f", "Do Hyeon", "box"], ["#312b28", "#f2ede2", "#a59a8a", "Nanum Myeongjo", "led"],
];
const rects = { h: {}, v: [], g: {}, n: [] };
export let atlasReady = false;

const ROWS = Math.ceil((Object.values(KIND_SIGNS).flat().length + Object.values(GENERAL).flat().length) / 2), W = 2048, H = ROWS * 128 + 512 + 320;
export async function buildAtlas() {
  await gather([[paintSigns, W, H], [paintGoods, 2048, 1536]]);
  const T = { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 }, mk = (w, h, f, o) => { const t = Object.assign(new THREE.CanvasTexture(ink(w, h, f, () => { t.needsUpdate = true; })), T, o); return t; };
  K.tSign.value = mk(W, H, paintSigns, { generateMipmaps: true }); K.tGoods.value = mk(2048, 1536, paintGoods, { wrapS: THREE.RepeatWrapping }); atlasReady = true; return K.tSign.value;
}
function paintSigns(g) {
  const R = rng("signs"); rects.v.length = rects.n.length = 0; g.textBaseline = "middle"; let n = 0;
  const R4 = (x, y, w, h) => [(x + 2) / W, 1 - (y + h - 2) / H, (x + w - 2) / W, 1 - (y + 2) / H], F = (px, f) => `${px}px "${f}", "Malgun Gothic", sans-serif`;
  const grime = (x, y, w, h, k = 1) => { for (let i = 0; i < 26 * k; i++) { const a = x + R() * w, l = h * (0.2 + R() * 0.8), q = g.createLinearGradient(0, y, 0, y + l); q.addColorStop(0, `rgba(40,34,26,${0.05 + R() * 0.12})`); q.addColorStop(1, "rgba(40,34,26,0)"); g.fillStyle = q; g.fillRect(a, y, 2 + R() * 14, l); } };
  const horizontal = (text, sub, st, brand) => {
    const x = (n % 2) * 1024, y = Math.floor(n / 2) * 128; n++; const [bg, fg, c2, f, how] = st; g.save(); g.beginPath(); g.rect(x, y, 1024, 128); g.clip();
    g.fillStyle = bg; g.fillRect(x, y, 1024, 128); const led = how === "led";
    if (led) { for (let i = 0; i < 16; i++) { g.fillStyle = `rgba(255,255,255,${0.012 + (i % 2) * 0.018})`; g.fillRect(x + i * 64, y, 63, 128); } }
    else { const q = g.createLinearGradient(0, y, 0, y + 128); q.addColorStop(0, "rgba(255,255,255,.16)"); q.addColorStop(0.5, "rgba(255,255,255,0)"); q.addColorStop(1, "rgba(0,0,0,.14)"); g.fillStyle = q; g.fillRect(x, y, 1024, 128); }
    if (brand) { const b = brand; g.fillStyle = b[0]; g.fillRect(x, y, 1024, 26); g.fillStyle = b[1]; g.fillRect(x, y + 26, 1024, 9); g.fillStyle = b[0]; g.fillRect(x, y + 112, 1024, 16); }
    let s = brand ? 68 : 84; g.font = F(s, f); while (g.measureText(text).width > 620) g.font = F(--s, f); const tw = g.measureText(text).width, cy = y + (brand ? 74 : 66); g.font = "600 " + F(29, "Gothic A1"); const sw = sub ? Math.min(300, g.measureText(sub).width) + 34 : 0, x0 = x + 512 - (tw + sw) / 2; g.font = F(s, f);
    if (led) { g.shadowColor = fg; g.shadowBlur = 16; g.fillStyle = fg; g.fillText(text, x0, cy); g.shadowBlur = 0; g.lineWidth = 2; g.strokeStyle = "rgba(255,255,255,.35)"; g.strokeText(text, x0, cy); }
    else { g.fillStyle = "rgba(0,0,0,.14)"; g.fillText(text, x0 + 2, cy + 3); g.fillStyle = fg; g.fillText(text, x0, cy); }
    if (sub) { g.font = "600 " + F(29, "Gothic A1"); g.fillStyle = c2; g.fillText(sub, x0 + tw + 34, cy + 14, 300); g.fillRect(x0 + tw + 16, cy - 26, 3, 54); }
    grime(x, y, 1024, 128, led ? 0.4 : 1); g.fillStyle = "rgba(0,0,0,.35)"; g.fillRect(x, y, 1024, 3); g.fillRect(x, y + 124, 1024, 4); g.restore(); return R4(x, y, 1024, 128);
  };
  const KS = { store: [["#f6f7f2", "#1c3f8f", "#e07a1f", "Black Han Sans", "box"], ["#fbfaf4", "#6a2a86", "#2c9a5b", "Jua", "box"]], pharm: [["#f4f8f2", "#13803f", "#13803f", "Do Hyeon", "box"], ["#0f6a3c", "#ffffff", "#d7f0df", "Black Han Sans", "box"]], mart: [["#d8321f", "#fff7e2", "#ffe08a", "Black Han Sans", "box"], ["#1f6b35", "#fff7e2", "#f6d24a", "Black Han Sans", "box"]], dept: [["#201c18", "#f3dfb4", "#b79f73", "Nanum Myeongjo", "led"], ["#1b2126", "#f4f1e8", "#9fb0b8", "Song Myung", "led"]], sauna: [["#2a1a12", "#ffb45e", "#e0c49a", "Yeon Sung", "led"], ["#5a2417", "#ffe4b0", "#ffbe72", "Black Han Sans", "box"]], subway: [["#e8ecea", "#14342c", "#14342c", "Do Hyeon", "box"]] };
  const KB = { store: [["#1c3f8f", "#e07a1f"], ["#2c9a5b", "#6a2a86"]] }, KT = { store: ["24시간 · 택배 · ATM", "24H · 도시락 · 커피"], pharm: ["처방 조제", "연중무휴"], mart: ["주차 무료", "대용량 도매가"], dept: ["1F – 9F", ""], sauna: ["불가마 · 수면실 · 식당", "24시간"], subway: [""] };
  for (const [k, l] of Object.entries(KIND_SIGNS)) rects.h[k] = l.map((t, i) => horizontal(t, KT[k][i], KS[k][i], KB[k]?.[i]));
  let gi = 0; for (const k in GENERAL) rects.g[k] = GENERAL[k].map(([t, s]) => horizontal(t, s, STYLE[(gi++ * 5 + 2) % STYLE.length]));
  const Y = Math.ceil(n / 2) * 128;
  VERTICAL.forEach((t, i) => {
    const x = i * 128, y = Y, st = STYLE[(i * 7 + 1) % STYLE.length], ch = [...t], step = Math.min(116, 430 / ch.length); g.fillStyle = st[0]; g.fillRect(x, y, 128, 512); const led = st[4] === "led";
    if (!led) { const q = g.createLinearGradient(x, 0, x + 128, 0); q.addColorStop(0, "rgba(0,0,0,.12)"); q.addColorStop(0.5, "rgba(255,255,255,.14)"); q.addColorStop(1, "rgba(0,0,0,.12)"); g.fillStyle = q; g.fillRect(x, y, 128, 512); g.fillStyle = st[1]; g.globalAlpha = 0.85; g.fillRect(x, y, 128, 12); g.fillRect(x, y + 500, 128, 12); g.globalAlpha = 1; }
    g.textAlign = "center"; g.fillStyle = st[1]; g.font = F(Math.min(98, step), st[3]); if (led) { g.shadowColor = st[1]; g.shadowBlur = 14; } ch.forEach((c, k) => g.fillText(c, x + 64, y + 258 + (k - (ch.length - 1) / 2) * step)); g.shadowBlur = 0; grime(x, y, 128, 512, 0.3); g.textAlign = "left"; rects.v.push(R4(x, y, 128, 512));
  });
  // 아파트 동 번호
  for (let k = 0; k < 12; k++) { const x = (k % 8) * 256, y = Y + 512 + Math.floor(k / 8) * 160; g.fillStyle = "#c9c7bb"; g.fillRect(x, y, 256, 160); grime(x, y, 256, 160, 0.4); g.fillStyle = "#2c3a42"; g.textAlign = "center"; g.font = F(128, "Do Hyeon"); g.fillText(String(101 + k), x + 128, y + 88); g.textAlign = "left"; rects.n.push(R4(x, y, 256, 160)); }
}

/** 물건이 가득한 진열대. 유리 너머 가게와 실내 선반이 함께 쓴다. 3m 너비, 2.3m 높이 */
function paintGoods(g, W, H) {
  const R = rng("goods"), T = 6, th = H / T;
  const C = [["#a8382a", "#ecdcbc"], ["#c39a3a", "#5e2016"], ["#3d6b4e", "#e3dfcc"], ["#38587f", "#e2e5e4"], ["#d8d0bf", "#94301f"], ["#b86f37", "#efe3c8"], ["#5d3f68", "#e0d2dd"], ["#22272a", "#c2a663"], ["#cfd5d4", "#254a72"], ["#96683c", "#2e1c10"], ["#7ea39c", "#1c4543"], ["#c08f91", "#632336"], ["#e5dfd0", "#2f5a3e"], ["#6b2a22", "#d8b46a"]], N = ["새벽", "달빛", "구수한", "바삭", "보리차", "매콤", "우유", "참깨", "벌꿀", "돌김", "감자칩", "라면", "커피", "식혜", "사이다", "쌀과자", "된장", "두부", "참치", "녹차", "약과", "호두", "국수", "초코"];
  g.fillStyle = "#2b2c2a"; g.fillRect(0, 0, W, H);
  for (let t = 0; t < T; t++) {
    const y0 = t * th, y1 = y0 + th - 20; let q = g.createLinearGradient(0, y0, 0, y1); q.addColorStop(0, "#22231f"); q.addColorStop(1, "#6a6b64"); g.fillStyle = q; g.fillRect(0, y0, W, th); let x = 3;
    for (const back of [1, 0]) for (x = back ? 12 : 3; x < W - 30; ) {
      const [bg, fg] = R.pick(C), name = R.pick(N), type = ["bottle", "cup", "bag", "box", "can", "bag"][t] === "bag" && R() < 0.25 ? "box" : ["bottle", "cup", "bag", "box", "can", "bag"][t], w = { box: 52, bag: 66, cup: 50, bottle: 30, can: 32 }[type] * (0.85 + R() * 0.4), h = { box: 128, bag: 118, cup: 62, bottle: 172, can: 74 }[type] * (0.86 + R() * 0.3), rows = type === "can" || type === "cup" ? 2 : 1, rep = R.int(2, 6);
      for (let i = 0; i < rep && x < W - w; i++, x += w + 1.5) for (let k = 0; k < rows; k++) {
        if (R() < (back ? 0 : 0.06)) continue; const y = y1 - h * (k + 1) + (back ? -6 : 0) + R() * 2, px = x + (back ? 9 : 0); g.fillStyle = "rgba(0,0,0,.42)"; g.fillRect(px + 2, y + 5, w + 1, h); g.fillStyle = bg; g.beginPath();
        if (type === "bottle") { g.roundRect(px + w * 0.33, y, w * 0.34, h * 0.26, 3); g.roundRect(px + 1, y + h * 0.2, w - 2, h * 0.8, 7); } else if (type === "cup") { g.moveTo(px, y); g.lineTo(px + w, y); g.lineTo(px + w * 0.86, y + h); g.lineTo(px + w * 0.14, y + h); } else if (type === "bag") { g.moveTo(px + 2, y + 5); for (let z = 0; z < 8; z++) g.lineTo(px + 2 + ((w - 4) * (z + 0.5)) / 8, y + (z % 2) * 4); g.lineTo(px + w - 2, y + 5); g.quadraticCurveTo(px + w + 1, y + h * 0.5, px + w - 3, y + h); g.lineTo(px + 3, y + h); g.quadraticCurveTo(px - 1, y + h * 0.5, px + 2, y + 5); } else g.roundRect(px + 0.5, y, w - 1, h, type === "can" ? 5 : 1.5); g.fill();
        g.save(); g.clip(); const v = (name.charCodeAt(0) + bg.charCodeAt(1)) % 4; g.fillStyle = fg; g.globalAlpha = 0.86; if (type === "bottle") { g.fillRect(px, y + h * 0.44, w, h * 0.3); g.fillStyle = "#1b1c1a"; g.fillRect(px, y, w, h * 0.07); } else if (v === 0) g.fillRect(px, y + h * 0.6, w, h * 0.22); else if (v === 1) { g.beginPath(); g.arc(px + w / 2, y + h * 0.68, w * 0.27, 0, 7); g.fill(); } else if (v === 2) { g.beginPath(); g.moveTo(px, y + h); g.lineTo(px + w, y + h * 0.55); g.lineTo(px + w, y + h); g.fill(); } else { g.fillRect(px, y + h * 0.08, w, h * 0.09); g.fillRect(px, y + h * 0.86, w, h * 0.05); }
        g.globalAlpha = 1; g.fillStyle = type === "bottle" ? bg : fg; g.textAlign = "center"; g.font = `${Math.min((w / name.length) * 1.02, 25)}px "Black Han Sans","Malgun Gothic"`; g.fillText(name, px + w / 2, y + h * (type === "bottle" ? 0.6 : 0.36)); g.globalAlpha = 0.5; for (let z = 0; z < 3; z++) g.fillRect(px + w * 0.2, y + h * (type === "bottle" ? 0.65 : 0.47) + z * 5, w * (0.35 + 0.25 * R()), 1.6); g.globalAlpha = 1;
        const s = g.createLinearGradient(px, 0, px + w, 0); s.addColorStop(0, "rgba(0,0,0,.5)"); s.addColorStop(0.28, "rgba(255,255,255,.12)"); s.addColorStop(0.62, "rgba(0,0,0,.02)"); s.addColorStop(1, "rgba(0,0,0,.52)"); g.fillStyle = s; g.fillRect(px, y, w + 2, h); if (back) { g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(px, y, w + 2, h); } g.restore();
      }
      x += R() * 9;
    }
    q = g.createLinearGradient(0, y0, 0, y0 + 110); q.addColorStop(0, "rgba(0,0,0,.86)"); q.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = q; g.fillRect(0, y0, W, 110);
    g.fillStyle = "#aeb0a9"; g.fillRect(0, y1, W, 20); g.fillStyle = "#6d6f69"; g.fillRect(0, y1 + 16, W, 4); for (let i = 0; i < W; i += 78 + R() * 60) { g.fillStyle = R() < 0.16 ? "#c9a03a" : "#e3e1d6"; g.fillRect(i, y1 + 2, 46, 13); g.fillStyle = "#33332f"; g.fillRect(i + 5, y1 + 5, 18, 3); g.fillRect(i + 5, y1 + 10, 30, 2); }
  }
}

export const signRect = {
  kind: (k, r) => rects.h[k][Math.floor(r * rects.h[k].length)],
  general: (r, k = "f") => rects.g[k][Math.floor(r * rects.g[k].length)],
  vertical: r => rects.v[Math.floor(r * rects.v.length)],
  number: i => rects.n[i % rects.n.length],
};
