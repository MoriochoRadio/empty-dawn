/* 진짜 건물 이름, 층수, 가게 이름을 따로 모아 둔 동네. 자료는 tools/local.mjs 로 만든다. */
/** 이름, 네모(남, 서, 북, 동), 전봇대가 남아 있는 옛 시가지면 1 */
const LIST = [
  ["bojeong", 37.308, 127.094, 37.334, 127.128],
  ["yangpyeong", 37.515, 126.873, 37.535, 126.900, 1],
  ["gangnam", 37.489, 127.016, 37.507, 127.039, 1],
  ["hongdae", 37.547, 126.912, 37.566, 126.935, 1],
  ["euljiro", 37.558, 126.979, 37.575, 127.003, 1],
  ["incheon", 37.464, 126.592, 37.484, 126.634, 1],
  ["dongtan", 37.195, 127.060, 37.215, 127.087],
  ["daejeon", 36.321, 127.418, 36.339, 127.441, 1],
  ["gwangju", 35.139, 126.906, 35.157, 126.929, 1],
  ["mokpo", 34.780, 126.372, 34.800, 126.396, 1],
  ["yeosu", 34.730, 127.725, 34.749, 127.752, 1],
  ["daecheon", 36.300, 126.500, 36.325, 126.530, 1],
  ["taean", 36.485, 126.325, 36.512, 126.352, 1],
  ["sokcho", 38.184, 128.578, 38.214, 128.612, 1],
  ["daegu", 35.860, 128.584, 35.878, 128.606, 1],
  ["haeundae", 35.152, 129.150, 35.172, 129.176, 1],
];
const got = new Map();
const load = id => { if (!got.has(id)) got.set(id, fetch(new URL(`local/${id}.json`, document.baseURI)).then(r => (r.ok ? r.json() : null)).catch(() => { got.delete(id); return null; })); return got.get(id); };
/** 이 지도 조각에 걸친 동네 자료. 없으면 null */
export async function localAt(w, s, e, n) { const l = LIST.find(([, a, b, c, d]) => a < n && c > s && b < e && d > w); if (!l) return null; const d = await load(l[0]); return d && { ...d, old: !!l[5] }; }

/** 종류: a 아파트, c 카페거리 상가주택, v 빌라, m 상가, d 백화점, e 마트, s 학교, p 관공서, k 주차장, r 교회, t 역, i 공장, x 모름, f 빈 곳을 채운 것 */
export const KINDS = {
  a: { lv: r => 15 + Math.floor(r * 6), style: 1, type: "home" }, c: { lv: r => (r < 0.4 ? 4 : 3), style: 0, type: "eat", shop: true }, v: { lv: r => 3 + Math.floor(r * 2), style: 0, type: "home" },
  m: { lv: (r, ar) => (ar < 160 ? 2 : ar < 420 ? 4 : 7) + Math.floor(r * 3), style: 2, type: "office", shop: true }, d: { lv: () => 10, style: 2, type: "dept", shop: true }, e: { lv: () => 5, style: 2, type: "mart", shop: true },
  s: { lv: (r, ar) => (ar < 250 ? 1 : 5), style: 2, type: "school" }, p: { lv: () => 3, style: 2, type: "office" }, k: { lv: () => 5, style: 2, type: "office" }, r: { lv: () => 4, style: 2, type: "office" }, t: { lv: () => 4, style: 2, type: "office" }, i: { lv: () => 3, style: 2, type: "office" },
  x: { lv: (r, ar) => (ar < 90 ? 1 : ar < 260 ? 2 + Math.floor(r * 2) : 3 + Math.floor(r * 3)), style: 0, type: "home" }, f: { lv: r => 3 + Math.floor(r * 3), style: 2, type: "office", shop: true },
};
