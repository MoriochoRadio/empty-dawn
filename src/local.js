/* 진짜 건물 이름, 층수, 가게 이름을 따로 모아 둔 동네. 자료는 tools/local.mjs 로 만든다. */
const LIST = [["bojeong", 37.308, 127.094, 37.334, 127.128]];
const got = new Map();
const load = id => { if (!got.has(id)) got.set(id, fetch(new URL(`local/${id}.json`, document.baseURI)).then(r => (r.ok ? r.json() : null)).catch(() => { got.delete(id); return null; })); return got.get(id); };
/** 이 지도 조각에 걸친 동네 자료. 없으면 null */
export async function localAt(w, s, e, n) { const l = LIST.find(([, a, b, c, d]) => a < n && c > s && b < e && d > w); return l ? load(l[0]) : null; }

/** 종류: a 아파트, c 카페거리 상가주택, v 빌라, m 상가, d 백화점, e 마트, s 학교, p 관공서, k 주차장, r 교회, t 역, i 공장, x 모름, f 빈 곳을 채운 것 */
export const KINDS = {
  a: { lv: r => 15 + Math.floor(r * 6), style: 1, type: "home" }, c: { lv: r => (r < 0.4 ? 4 : 3), style: 0, type: "eat", shop: true }, v: { lv: r => 3 + Math.floor(r * 2), style: 0, type: "home" },
  m: { lv: (r, ar) => (ar < 160 ? 2 : ar < 420 ? 4 : 7) + Math.floor(r * 3), style: 2, type: "office", shop: true }, d: { lv: () => 10, style: 2, type: "dept", shop: true }, e: { lv: () => 5, style: 2, type: "mart", shop: true },
  s: { lv: (r, ar) => (ar < 250 ? 1 : 5), style: 2, type: "school" }, p: { lv: () => 3, style: 2, type: "office" }, k: { lv: () => 5, style: 2, type: "office" }, r: { lv: () => 4, style: 2, type: "office" }, t: { lv: () => 4, style: 2, type: "office" }, i: { lv: () => 3, style: 2, type: "office" },
  x: { lv: (r, ar) => (ar < 90 ? 1 : ar < 260 ? 2 + Math.floor(r * 2) : 3 + Math.floor(r * 3)), style: 0, type: "home" }, f: { lv: r => 3 + Math.floor(r * 3), style: 2, type: "office", shop: true },
};
