import * as THREE from "three";
import { folk } from "./folk.js";
import { Walk } from "./walk.js";
import { thing } from "./kit/things.js";
import { PLACES } from "./story.js";
import { hash } from "./util.js";

/* 줄거리와 부탁. 한 단계에 할 일이 하나씩 있고, 갈 곳은 그 동네의 진짜 건물과 길에서 고른다. */
const HAN = "한미영";
/**
 * 단계의 종류
 *  find  건물에 들어가 물건을 찾는다 {type, at, item(보이는 물건), label, lines, who, gives}
 *  talk  길에 서 있는 사람을 만난다 {who, at, lines, gives, takes, hour}
 *  ride  태워서 데려다준다 {who, at, to, lines(타기 전), road(가는 길), lines2(내리며), gives}
 *  photo 그 자리에서 사진을 찍는다 {at, r}
 *  car   차를 구한다
 *  go    다른 동네로 간다 (장소 id)
 */
export const MAIN = [
  { title: "켜진 라디오", steps: [
    { text: "불 켜진 편의점에 들어가 보기", find: { type: "store", item: "radio", label: "켜져 있는 라디오 듣기", who: `라디오, ${HAN}`, lines: ["들리세요? 막차 다음 방송, 한미영입니다.", "지금 듣는 분이 계시면 아마 혼자 남으셨을 거예요. 저도 그랬어요.", "다닌 길에 테이프를 하나씩 두고 왔습니다. 첫 번째는 서울 양평동, 역에서 가까운 편의점이에요.", "걷기엔 머니까 차를 타세요. 열쇠는 다들 꽂아 두고 갔더라고요."] } },
    { text: "열쇠가 꽂힌 차 찾아서 타기", car: true },
    { text: "차에서 T를 눌러 서울 양평동으로 가기", go: "yangpyeong" },
  ] },
  { title: "첫 번째 테이프", steps: [
    { text: "양평역 근처 편의점에서 테이프 찾기", find: { type: "store", at: [37.5255, 126.8851], item: "tape", label: "테이프 집기", tape: 1 } },
    { text: "세탁소 주인 만나기", talk: { who: "세탁소 주인", at: [37.5246, 126.8862], gives: "coat", lines: ["한미영? 방송하는 사람 말이지.", "가을에 코트를 맡기고 안 찾아갔어. 주머니에 대전 빵집 영수증이 있더라고. 날짜가 내일이야.", "만나거든 전해 줘요. 다려 놨으니까 구기지 말고.", "인천에 배 모는 사람이 그 사람을 태워 줬다던데. 월미도 가서 물어봐요."] } },
    { text: "인천 개항장으로 가기", go: "incheon" },
  ] },
  { title: "물때", steps: [
    { text: "월미도에서 뱃사람 만나기", talk: { who: "뱃사람", at: [37.47447, 126.59725], lines: ["배는 멀쩡한데 탈 사람이 없지.", "그 사람, 물이 제일 멀리 나갔을 때 혼자 서 있었어. 하늘만 보면서.", "큰 게 지나가면 다들 따라 올라간다고 하데. 한 명만 빼고.", "여기 바다 한 장 찍어다 줘요. 나는 늘 등지고 있어서 잘 몰라."] } },
    { text: "F를 눌러 월미도 바닷가 찍기", photo: { at: [37.47447, 126.59725], r: 90, done: ["잘 나왔네. 바다가 이렇게 생겼구먼.", "두 번째 테이프는 대천 바닷가 식당에 맡겼댔어."], who: "뱃사람" } },
    { text: "보령 대천해수욕장으로 가기", go: "daecheon" },
  ] },
  { title: "창문이 많은 배", steps: [
    { text: "바닷가 식당에서 두 번째 테이프 찾기", find: { type: "eat", at: [36.3106, 126.5141], item: "tape", label: "테이프 집기", tape: 2 } },
    { text: "대전으로 가기", go: "daejeon" },
  ] },
  { title: "빵 봉투", steps: [
    { text: "은행동 빵집에 들러 보기", find: { type: "eat", at: [36.32773, 127.42729], item: "parcel", label: "봉투에 붙은 쪽지 읽기", who: "쪽지", gives: "parcel", lines: ["“야간 경비 서는 분께 하나 가져다주세요. 대전역에 계십니다.”", "“값은 냈습니다. 한미영.”"] } },
    { text: "대전역 경비원에게 빵 전하기", talk: { who: "야간 경비원", at: [36.3316, 127.4331], takes: "parcel", tape: 3, lines: ["아, 빵이네요. 그분이 자주 사다 주셨어요.", "당번 얘기는 들으셨죠? 학교에서 칠판 지우던 당번이랑 같아요. 하룻밤씩 돌아가며 남아서 불을 봅니다.", "그런데 한미영 씨는 하룻밤이 아니었어요. 제가 센 것만 쉰 날이 넘습니다.", "다음 사람이 안 오면 계속 서는 거거든요. 이거, 오는 분께 드리라고 했어요."] } },
    { text: "광주 충장로로 가기", go: "gwangju" },
  ] },
  { title: "두 장 끊은 표", steps: [
    { text: "극장 골목에서 극장 주인 만나기", talk: { who: "극장 주인", at: [35.1487, 126.9160], gives: "ticket", lines: ["상영은 매일 해요. 볼 사람이 없어서 그렇지.", "한미영 씨가 표를 두 장 끊어 놓고 갔어요. 한 장은 다음에 오는 사람 거라고.", "목포역에 가시면 할머니가 한 분 계실 거예요. 바다까지 태워 드리기로 해 놓고 못 지켰다고, 걱정을 많이 하더라고요."] } },
    { text: "목포로 가기", go: "mokpo" },
  ] },
  { title: "약속한 길", steps: [
    { text: "목포역 앞 할머니를 차에 태우기", ride: { who: "할머니", at: [34.7912, 126.3868], to: [34.7812, 126.3836], toText: "할머니를 바다 앞까지 모셔다드리기", tape: 4, lines: ["바다까지만 태워 줘요. 걸어가면 한나절이야."], road: ["방송하는 사람이 태워 준다더니, 다른 사람이 왔네.", "나는 안 올라가고 남았어. 무릎이 아파서 계단을 못 올라가.", "당번이 한 명이라고들 하지. 세어 본 사람이 없어서 그래."], lines2: ["여기면 됐어요. 바람 냄새가 그대로네.", "그 사람은 속초에 있어. 해 뜨는 것만 보고 그만두겠다고 했는데, 여태 못 그만뒀지.", "이거 가져가요. 내가 들을 데가 있어야지."] } },
    { text: "속초로 가기", go: "sokcho" },
  ] },
  { title: "교대", steps: [
    { text: "해 뜨기 전 속초 바닷가에서 한미영 만나기", talk: { who: HAN, at: [38.18939, 128.60449], hour: [3, 7.2], wait: "새벽 3시와 7시 사이에만 나와 있습니다", takes: "coat", end: true, lines: ["왔네요. 코트까지 들고.", "아무도 안 들으면 방송이 아니라 혼잣말이잖아요. 그래서 매일, 오늘만 하고 그만두자고 했어요.", "당번은 한 명이라고 들었는데, 오면서 보셨죠? 세탁소, 배, 역, 극장, 목포 할머니까지.", "다들 남아서 자기 앞 불을 켜고 있었어요. 저만 몰랐어요. 혼자 다 켜야 하는 줄 알고.", "오늘은 해 뜨는 거 같이 봐요. 내일부터는 돌아가면서 켜고요."] } },
  ] },
];
export const TAPES = {
  1: ["첫 번째. 저는 이 동네 공장 골목에서 컸어요. 밤에도 쇠 깎는 소리가 나던 데예요.", "그날은 막차를 놓치고 걸어오는데 아무 소리도 안 났어요. 불은 다 켜져 있는데.", "사흘쯤 지나서 알았어요. 저절로 켜져 있는 게 아니라 누가 켜고 다닌다는 걸.", "역 건너 세탁소에 코트를 맡겼어요. 주인이 아직 계시면 제 얘기를 해 보세요."],
  2: ["두 번째. 여기는 물이 빠지면 한참을 걸어 나갈 수 있어요.", "거기 서서 처음 봤어요. 배에 창문이 잔뜩 난 큰 것. 창문마다 사람이 있었어요.", "엄마가 손을 흔들었어요. 밥은 먹었냐는 얼굴로.", "올라간 사람들은 하룻밤 자고 내려온대요. 그동안 여기는 시간이 안 가고요. 그래서 누가 하나 남아 불을 봐야 한대요.", "대전에 가면 빵집에 들러 주세요. 부탁할 게 있어요."],
  3: ["세 번째. 어제 대전역에서 불 하나가 나갔어요. 가락국수 집 간판이요.", "사다리를 못 찾아서 못 갈았어요. 고작 간판 하나인데 한참 서 있었네요.", "광주에 가면 극장이 하나 열려 있어요. 저는 맨 뒷자리 표를 샀어요."],
  4: ["네 번째. 이건 좀 부끄러운 얘기예요.", "그만둘 수 있는 날이 몇 번 있었어요. 그런데 제가 안 켜면 다들 깜깜한 데로 내려올 것 같아서요.", "이 테이프를 들은 분이 계시면, 속초로 와 주세요. 해 뜨기 전에 바닷가에 있을게요."],
};
/** 차 안 라디오에서 이따금 나오는 말. 이야기를 끝내면 여러 사람이 돌아가며 진행한다. */
const AIR = ["지금 지나는 길, 가로등이 몇 개인지 세어 보세요. 저는 늘 중간에 까먹어요.", "편의점에 가면 온수기 옆에 앉아 보세요. 거기가 제일 따뜻해요.", "신호는 안 지켜도 되는데, 이상하게 다들 지켜요.", "창문에 손 흔드는 사람이 보이면 같이 흔들어 주세요. 안 그러면 서운해해요.", "문자가 오면 너무 놀라지 마세요. 보내는 사람도 혼자거든요.", "오늘 신청곡은 없습니다. 어제도 없었어요. 그래서 제가 좋아하는 걸 틀게요."];
const AFTER = [["세탁소 주인", "오늘은 내가 하라고 해서 왔는데, 이거 켜진 거 맞아요?"], ["뱃사람", "물때 알려 드립니다. 지금 들어오는 중. 이상."], ["극장 주인", "맨 뒷자리 비었습니다. 앞자리도 비었고요."], ["야간 경비원", "대전역 간판 갈았습니다. 사다리는 창고에 있었습니다."], [HAN, "저는 오늘 듣는 쪽이에요. 이것도 좋네요."]];

const SIDE = {
  우체부: { title: "편지 배달", text: n => `편지를 대문에 넣기 (${3 - n}통 남음)`, n: 3, ask: ["혹시 시간 있어요? 이 동네 세 통만 부탁해요.", "받는 사람은 없어도 편지함은 있으니까요."], give: "mail", thank: "다 넣었다. 마지막 편지함 안에 빵이 하나 들어 있었다.", gift: "bread" },
  경비원: { title: "순찰", text: n => `표시된 곳 둘러보기 (${4 - n}곳 남음)`, n: 4, ask: ["마침 잘 왔어요. 네 군데만 대신 둘러봐 줄래요?", "이상한 게 있어도 괜찮아요. 있다는 것만 알면 됩니다."], thank: "네 곳 모두 이상 없었다. 마지막 자리에 핫팩이 놓여 있었다.", gift: "hotpack" },
  사진: { title: "공중전화 사진", text: () => "공중전화나 자판기 앞에서 사진 찍기", n: 1, ask: ["저는 사람 있던 자리를 찍어요.", "공중전화나 자판기 하나만 대신 찍어 줄래요? 저는 이 골목을 못 벗어나요."], thank: "찍은 자리에 누가 두고 간 스노볼이 있었다.", gift: "globe" },
};
export const TAPE_N = Object.keys(TAPES).length;

export class Tale {
  /** g: {S(), me, world, scene, ui, say, radio, give, toast, car(), mode(), ending()} */
  constructor(g) { this.g = g; this.actor = null; this.t = 0; this.air = 50; this.rider = null; }
  get q() { const S = this.g.S(); return (S.q ||= { c: 0, s: 0, tapes: [], t: null, side: null, sides: 0, end: 0 }); }
  get step() { const q = this.q; return q.end ? null : MAIN[q.c]?.steps[q.s]; }
  clear() { this.drop(); this.q.t = null; const s = this.q.side; if (s) this.q.side = null; }
  drop() { if (this.actor) { this.actor.mesh.parent?.remove(this.actor.mesh); this.actor = null; } this.rider = null; }
  next() {
    const q = this.q; this.drop(); q.t = null; q.ride = 0; if (++q.s >= MAIN[q.c].steps.length) { q.s = 0; q.c++; if (!MAIN[q.c]) { q.end = 1; this.g.ui.quest(null); return; } this.g.ui.chapter(q.c + 1, MAIN[q.c].title); } this.g.sound.pick(); this.t = 0; this.g.save();
  }
  tape(n) { const q = this.q; if (!q.tapes.includes(n)) q.tapes.push(n); this.g.radio(TAPES[n], `테이프 ${n}, ${HAN}`); }

  /* ---------- 갈 곳 ---------- */
  doorNear(at, type, far = 420) {
    const w = this.g.world; let best = null; for (const c of w.cellsNear(at.x, at.z, far)) for (const a of c.act) if (a.kind === "door") { const d = Math.hypot(a.x - at.x, a.z - at.z) + (type && a.b.type !== type ? 900 : 0); if (!best || d < best.d) best = { a, d }; } return best && best.d < 900 + far ? best.a : null;
  }
  /** 길가의 빈자리 */
  curb(at, far = 90) { const w = this.g.world; for (const k of [0, 0.1, 0.2, 0.35, 0.5]) { const r = w.roadPoint(at.x, at.z, 0, far, k, 0); if (!r) continue; for (const s of [1, -1]) for (const o of [0.9, 0.3, -0.6]) { const x = r.x - r.uz * s * (r.w / 2 + o), z = r.z + r.ux * s * (r.w / 2 + o); if (w.free(x, z, 0.75)) return { x, z, yaw: Math.atan2(r.x - x, r.z - z) }; } } const r = w.roadPoint(at.x, at.z, 0, 300, 0); return r && { x: r.x, z: r.z, yaw: 0 }; }
  spot(o, want) {
    const { world: w, me } = this.g, q = this.q; if (q.t && q.t.place === this.g.S().place.id) { const p = w.fromLonLat(q.t.lon, q.t.lat); return { ...q.t, ...p }; }
    const at = o.at ? w.fromLonLat(o.at[1], o.at[0]) : { x: me.x, z: me.z }, far = Math.hypot(at.x - me.x, at.z - me.z); if (far > 190 || w.pending) return { ...at, loose: true };
    const p = want === "door" ? this.doorNear(at, o.type) : want === "curb" ? this.curb(at) : at; if (!p) return { ...at, loose: true }; const [lon, lat] = w.lonLat(p.x, p.z); q.t = { lat, lon, yaw: p.yaw || 0, id: p.b?.id, place: this.g.S().place.id }; return { ...q.t, x: p.x, z: p.z };
  }
  /** 지금 표시할 곳. 없으면 null */
  goal() {
    const s = this.side(); if (s && this.q.pin !== "main") return s; const st = this.step; if (!st) return s || null;
    if (st.find) return { ...this.spot(st.find, "door"), text: st.text }; if (st.talk) return { ...this.spot(st.talk, "curb"), text: this.open(st.talk) ? st.text : `${st.text}. ${st.talk.wait}` };
    if (st.photo) return { ...this.spot(st.photo, "at"), text: st.text }; if (st.ride) { if (this.q.ride) { const p = this.g.world.fromLonLat(st.ride.to[1], st.ride.to[0]), r = this.g.world.roadPoint(p.x, p.z, 0, 160, 0); return { ...(r || p), text: st.ride.toText }; } return { ...this.spot(st.ride, "curb"), text: this.g.car() ? st.text : "할머니를 태울 차 구하기" }; }
    return { text: st.text, none: true };
  }
  side() { const q = this.q.side; if (!q) return null; const D = SIDE[q.who], p = q.at[q.n]; return { text: D.text(q.n), none: !p, ...(p ? this.g.world.fromLonLat(p[0], p[1]) : {}) }; }
  open(o) { if (!o.hour) return true; const h = this.g.S().hour % 24; return h >= o.hour[0] && h < o.hour[1]; }

  /* ---------- 매 화면 ---------- */
  update(dt, T) {
    const { me, world: w, ui } = this.g, st = this.step, car = this.g.car(), driving = this.g.driving(); this.t -= dt;
    if (this.actor) { const m = this.actor.mesh, dx = me.x - m.position.x, dz = me.z - m.position.z, going = !this.rider && this.actor.walk?.update(dt, this.g.busy() || Math.hypot(dx, dz) < 8); if (!going && !this.rider && Math.hypot(dx, dz) < 9) { let k = Math.atan2(dx, dz) - m.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); m.rotation.y += k * Math.min(1, dt * 2); } if (!this.rider) m.scale.y = 1 + Math.sin(T * 1.4) * 0.006; }
    if (this.t > 0) return; this.t = 0.3; const at = this.goal();
    if (st) {
      if (st.go) { const p = PLACES.find(q => q.id === st.go), a = w.fromLonLat(p.lon, p.lat); if (Math.hypot(a.x - me.x, a.z - me.z) < 2600) return this.next(); }
      if (st.car && driving) return this.next();
      const who = st.talk || (st.ride && !this.q.ride && st.ride) || (st.photo?.who && { who: st.photo.who, at: st.photo.at }); if (who) { const p = this.spot(who, "curb"), near = Math.hypot(p.x - me.x, p.z - me.z) < 170; if (!p.loose && near && this.open(who)) { if (!this.actor) { const mesh = folk(who.who); mesh.position.set(p.x, 0.05, p.z); mesh.rotation.y = p.yaw; this.g.scene.add(mesh); this.actor = { mesh, who: who.who, walk: st.talk && !st.talk.end ? new Walk(mesh, w, { range: 5, pace: 0.95 }) : null }; } } else if (this.actor && !near) this.drop(); }
      if (st.ride && this.q.ride && car && driving) { const d = Math.hypot(at.x - me.x, at.z - me.z); if (!this.rider) this.seat(); if (d < 26 && Math.abs(car.v) < 0.8) this.arrive(st.ride); }
    }
    const q = this.q.side; if (q) { const D = SIDE[q.who], p = q.at[q.n]; if (q.who === "경비원" && p) { const a = w.fromLonLat(...p); if (Math.hypot(a.x - me.x, a.z - me.z) < 5) this.tick(); } void D; }
    const d = at && !at.none ? Math.hypot(at.x - me.x, at.z - me.z) : 0; ui.quest(at && { title: this.q.side && this.q.pin !== "main" ? SIDE[this.q.side.who].title : MAIN[this.q.c]?.title, text: at.text, d: at.none ? null : d });
    if (driving && !this.g.busy() && (this.air -= 0.3) < 0) { this.air = 75 + Math.random() * 60; const n = (this.q.air = (this.q.air || 0) + 1); if (this.q.end) { const [who, l] = AFTER[n % AFTER.length]; this.g.radio([l], `라디오, ${who}`); } else if (this.q.c || this.q.s) this.g.radio([AIR[n % AIR.length]], `라디오, ${HAN}`); }
  }
  tick() { const q = this.q.side, D = SIDE[q.who]; this.g.sound.pick(); if (++q.n >= D.n) { if (D.give) this.g.take(D.give); this.q.side = null; this.q.sides++; this.g.toast(D.thank, 5200); this.g.give(D.gift, true); } this.t = 0; this.g.save(); }

  /* ---------- 만나기 ---------- */
  /** 거리에서 할 수 있는 일을 보탠다. */
  acts(out) {
    const st = this.step, m = this.actor?.mesh; if (m && !this.rider && m.parent === this.g.scene && (st?.talk || st?.ride || st?.photo)) out.push({ kind: "tale", x: m.position.x, z: m.position.z, r: 2.8, label: st.ride ? (this.g.car() ? "할머니 태우기" : "할머니에게 말 걸기") : `${this.actor.who}${/[가-힣]$/.test(this.actor.who) ? "에게" : ""} 말 걸기` });
    const q = this.q.side; if (q?.who === "우체부") { const p = q.at[q.n], a = p && this.g.world.fromLonLat(...p); if (a && Math.hypot(a.x - this.g.me.x, a.z - this.g.me.z) < 6) out.push({ kind: "post", x: a.x, z: a.z, r: 3.4, label: "편지 넣기" }); }
  }
  async interact(a) {
    if (a.kind === "post") { this.g.body.play("give", "letter"); this.g.sound.rustle(); return this.tick(); }
    const st = this.step, who = this.actor.who; if (st.photo) return this.g.say(["바다 쪽으로 한 장 부탁해요."], who);
    if (st.ride) { const c = this.g.car(), m = this.actor.mesh.position; await this.g.say(st.ride.lines, who); if (!c) return this.g.toast("태울 차가 없다. 열쇠가 꽂힌 차를 찾아 몰고 오자."); if (Math.hypot(c.x - m.x, c.z - m.z) > 16) return this.g.toast("차를 더 가까이 대야 할 것 같다."); this.q.ride = 1; this.seat(); this.g.sound.carDoor(); this.g.toast("할머니가 옆자리에 탔다. 운전석에 앉으세요."); this.t = 0; return this.g.save(); }
    const o = st.talk; await this.g.say(o.lines, who); if (o.takes) { this.g.take(o.takes); this.g.body.play("give", o.takes); } if (o.gives) { this.g.body.play("take", o.gives); this.g.give(o.gives, true); } if (o.end) { await this.g.ending(this.actor.mesh); return this.next(); } if (o.tape) { this.g.body.play("take", "tape"); this.g.give("tape", true); this.tape(o.tape); } this.next();
  }
  seat() { const c = this.g.car(); if (!c) return; const m = this.actor?.mesh || folk(this.step.ride.who); m.parent?.remove(m); m.sit(); m.scale.y = 1; this.actor = { mesh: m, who: this.step.ride.who }; this.rider = m; c.rider = m; if (c.cab) c.seat(m); if (!this.q.said) { this.q.said = 1; setTimeout(() => this.q.ride && this.g.radio(this.step.ride.road, "할머니", true), 9000); } }
  async arrive(r) { const c = this.g.car(); this.q.ride = 2; this.t = 99; c.rider = null; const m = this.rider; await this.g.say(r.lines2, r.who); m?.parent?.remove(m); this.g.sound.carDoor(); this.g.give("tape", true); this.q.said = 0; this.tape(r.tape); this.next(); }
  /** 방에 들어갔을 때: 찾을 물건을 눈에 띄는 자리에 놓는다. */
  room(R) {
    const st = this.step, f = st?.find; if (!f) return; const p = this.q.t; if (p?.id !== R.id && (f.at || R.type !== f.type)) return; const i = Object.keys(R.items)[0], L = R.act.find(a => a.kind === "loot" && String(a.i) === i) || R.act.find(a => a.kind === "loot"); let [x, y, z, r = 0] = R.items[i] || [0, 0, 0]; if (!R.items[i]) { x = (L?.x ?? 0) * 0.7; z = (L?.z ?? 0) * 0.7; y = 0; } const o = thing(f.item); o.position.set(x, y, z); o.rotation.y = r; R.group.add(o); if (L) { L.done = true; R.act.splice(R.act.indexOf(L), 1); } R.taleItem = o; R.act.push({ kind: "find", x: L?.x ?? x, z: L?.z ?? z, r: 2.4, label: f.label }); R.dirty = true;
  }
  async found(R) {
    const f = this.step?.find; if (!f) return; R.act = R.act.filter(a => a.kind !== "find"); this.g.body.play("pick"); if (f.item !== "radio") { R.group.remove(R.taleItem); R.dirty = true; }
    if (f.tape) { this.g.give("tape", true); this.tape(f.tape); } else { if (f.item === "radio") this.g.sound.static(true); await this.g.say(f.lines, f.who); this.g.sound.static(false); if (f.gives) this.g.give(f.gives, true); } this.next();
  }
  shot() {
    const st = this.step, q = this.q.side, { me, world: w } = this.g; if (q?.who === "사진" && w.cellsNear(me.x, me.z, 16).some(c => c.act.some(a => ["phone", "vending"].includes(a.kind) && Math.hypot(a.x - me.x, a.z - me.z) < 13))) this.tick();
    if (st?.photo) { const a = w.fromLonLat(st.photo.at[1], st.photo.at[0]); if (Math.hypot(a.x - me.x, a.z - me.z) < st.photo.r) { let sea = 999; for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) sea = Math.min(sea, w.seaToward(me.x, me.z, -Math.sin(me.yaw + k), -Math.cos(me.yaw + k))); if (sea > 150) return void setTimeout(() => this.g.toast("바다가 안 들어왔다. 바다 쪽을 보고 다시 찍어 보자."), 1300); const s = st.photo; setTimeout(async () => { if (this.step !== st) return; await this.g.say(s.done, s.who); this.next(); }, 1500); } }
  }
  /** 길에서 만난 사람이 부탁을 한다. */
  async ask(name) {
    const k = Object.keys(SIDE).find(k => name.includes(k)); if (!k || this.q.side) return; const D = SIDE[k], { me, world: w } = this.g, at = [], S = this.g.S(); if (this.q.did?.[k] === S.day) return;
    if (k === "우체부") { const d = []; for (const c of w.cellsNear(me.x, me.z, 320)) for (const a of c.act) if (a.kind === "door") d.push(a); const L = d.map(a => ({ a, d: Math.hypot(a.x - me.x, a.z - me.z), h: hash(a.b.id, S.day) })).filter(q => q.d > 45 && q.d < 320).sort((a, b) => a.h - b.h).slice(0, 3).sort((a, b) => a.d - b.d); if (L.length < 3) return; for (const { a } of L) at.push(w.lonLat(a.x, a.z)); }
    if (k === "경비원") for (let i = 0; i < 4; i++) { const r = w.roadPoint(me.x, me.z, 50 + i * 30, 130 + i * 50, hash(S.day, i)); if (!r) return; at.push(w.lonLat(r.x, r.z)); }
    await this.g.say(D.ask, name); (this.q.did ||= {})[k] = S.day; this.q.side = { who: k, n: 0, at }; if (D.give) this.g.give(D.give, true); this.g.toast(`${D.title}을 맡았다. 하기 싫으면 <kbd>J</kbd> 기록장에서 그만둘 수 있다.`.replace("사진을", "사진을"), 5200); this.t = 0;
  }
  quit() { const q = this.q.side; if (q) { if (SIDE[q.who].give) this.g.take(SIDE[q.who].give); this.q.side = null; this.t = 0; } }
  /** 기록장에 보일 내용 */
  book() { const q = this.q, st = this.step; return { main: st && { title: MAIN[q.c].title, no: q.c + 1, of: MAIN.length, text: this.goal()?.text && q.side && q.pin !== "main" ? st.text : this.goal()?.text || st.text }, done: MAIN.slice(0, q.end ? MAIN.length : q.c).map(c => c.title), side: q.side && { title: SIDE[q.side.who].title, text: SIDE[q.side.who].text(q.side.n) }, pin: q.pin || "side", tapes: [...q.tapes].sort(), sides: q.sides, end: q.end }; }
}
