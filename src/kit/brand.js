/* 손으로 그린 제목 글자와 얇은 선 그림들 */
/** ㅂ은 창문이고, 끝 글자의 한 칸에만 불이 켜져 있다. */
export const LOGO_A = `<svg class="logo" viewBox="0 0 346 106" role="img" aria-label="빈 새벽" fill="none" stroke="currentColor" stroke-width="13"><path d="M10 2V57M52 2V57M10 28H52M3.500 57H58.500M85 0V68M20 72V97.500H94"/><path transform="translate(118)" d="M35 4C34 40 25 66 4 88M33 38C37 58 45 74 59 86M74 0V104M100 0V104M74 48H100"/><g transform="translate(246)"><path d="M10 2V55M50 2V55M10 27H50M3.500 55H56.500M92 0V66M62 20H92M62 42H92M22 78H92V104"/><rect class="lit" x="16.500" y="33.500" width="27" height="15" stroke="none"/></g></svg>`;
const J = `<path d="M4 9H64M35 9C34 32 24 48 5 60M33 28C38 42 48 52 64 60M84 0V68M84 34H106M22 72V97.500H96"/><path d="M160 2C159 26 150 44 130 56M158 24C163 38 173 49 188 56M208 0V62M208 30H230"/><circle cx="180" cy="84" r="17"/>`;
/** 글자가 옆으로 밀리며 자국을 남긴다. */
export const I = {
  food: "M4 11h16a8 8 0 0 1-5 7.400V20H9v-1.600A8 8 0 0 1 4 11ZM9 8c0-1.500 1.500-1.500 1.500-3M13.500 8c0-1.500 1.500-1.500 1.500-3",
  warm: "M12 3v10.500M9.500 5a2.500 2.500 0 0 1 5 0v8.300a4.500 4.500 0 1 1-5 0Z",
  rest: "M20 14.500A8 8 0 1 1 9.500 4 6.500 6.500 0 0 0 20 14.500Z",
  close: "M6 6l12 12M18 6 6 18",
  heart: "M12 20S4 15 4 9.200A4.200 4.200 0 0 1 12 7a4.200 4.200 0 0 1 8 2.200C20 15 12 20 12 20Z",
  torch: "M7 3h10l-2.500 5.500V21h-5V8.500ZM7.800 5.500h8.400M12 12v2",
  fuel: "M5 20V5.500A1.500 1.500 0 0 1 6.500 4h6A1.500 1.500 0 0 1 14 5.500V20M3.500 20h12M7.500 10h4M14 11h2a1.500 1.500 0 0 1 1.500 1.500V16a1.500 1.500 0 0 0 3 0V9L17.500 6",
  store: "M5 8h14l-1 12H6ZM9 10V7a3 3 0 0 1 6 0v3",
  mart: "M3 5h2.500l2 10H18l2-7H6.500M9 19.500v.1M16.500 19.500v.1",
  dept: "M5 20V5h9v15M14 10h5v10M3.500 20h17M8 9h3M8 13h3",
  sauna: "M5 14a7 4.500 0 1 0 14 0M9 12c-1.500-2 1.500-3 0-5.500M12.500 12c-1.500-2 1.500-3 0-5.500M16 12c-1.500-2 1.500-3 0-5.500",
  pharm: "M12 5v14M5 12h14",
  subway: "M7 4h10a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM5 11h14M8 17l-2 3M16 17l2 3M9 14v.1M15 14v.1",
  stop: "M6 5h12a1.500 1.500 0 0 1 1.500 1.500V17h-15V6.500A1.500 1.500 0 0 1 6 5ZM4.500 12h15M8 17v2M16 17v2M8 14.500v.1M16 14.500v.1",
  wind: "M3 9h11a2.700 2.700 0 1 0-2.500-3.700M3 13h15a2.700 2.700 0 1 1-2.500 3.700M3 17h7",
};
export const icon = (n, s = 18) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${I[n]}"/></svg>`;
export const CREDIT = `지도 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 기여자</a>, OpenFreeMap · 재질 Poly Haven · 건물 안은 모두 지어낸 것이고, 가게 이름은 양평동 · 홍대 · 대전 · 속초 등 열여섯 동네만 실제(소상공인시장진흥공단 상가정보)이며, 이야기는 실제 가게와 관계가 없습니다`;
