/** 인물마다의 몸집과 몸가짐. key는 부르는 이름에 들어 있는 말 */
export const WHO = {
  hanmiyeong: { key: "한미영", idle: "coffee", size: 1.06, arms: ["down", "down"], mood: { fun: 0.25 } },
  laundry: { key: "세탁소", idle: "stretch", size: 1.03, arms: ["hold", "hold"], mood: { fun: 0.35 } },
  sailor: { key: "뱃사람", idle: "smoke", size: 1.0, arms: ["down", "down"], mood: { angry: 0.12 } },
  cinema: { key: "극장", idle: "coffee", size: 0.985, arms: ["down", "down"], mood: { fun: 0.3 } },
  guard: { key: "경비원", idle: "coffee", size: 1.02, arms: ["down", "down"], mood: {} },
  grandma: { key: "할머니", idle: "back", size: 0.97, arms: ["hold", "hold"], stoop: 0.42, mood: { joy: 0.18 } },
  bung: { key: "붕어빵", size: 0.99, arms: ["front", "front"], mood: { fun: 0.5 } },
  post: { key: "우체부", idle: "letter", size: 1.04, arms: ["down", "strap"], mood: { fun: 0.45 } },
  student: { key: "학생", idle: "phone", size: 1.02, arms: ["side", "down"], mood: { sorrow: 0.18 } },
  photo: { key: "사진", idle: "camera", size: 1.04, arms: ["hold", "hold"], mood: { fun: 0.2 } },
  grandpa: { key: "할아버지", idle: "back", size: 0.95, arms: ["down", "down"], stoop: 0.3, mood: { joy: 0.2 } },
  kid: { key: "아이", idle: "hop", size: 1.0, arms: ["side", "side"], mood: { fun: 0.35 } },
};
/** 마지막 새벽에 모이는 동네 사람들 */
export const TOWN = {
  c1: { size: 1.01, arms: ["down", "down"] },
  c2: { size: 1.04, idle: "phone", arms: ["down", "down"] },
  c3: { size: 0.97, idle: "stretch", arms: ["side", "down"], mood: { fun: 0.3 } },
  c4: { size: 1.02, arms: ["hold", "hold"] },
  c5: { size: 0.99, arms: ["down", "side"], mood: { wow: 0.15 } },
  c6: { size: 0.96, arms: ["hold", "hold"], stoop: 0.22, mood: { fun: 0.25 } },
};
