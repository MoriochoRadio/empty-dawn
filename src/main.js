import * as THREE from "three";
import { CITYMATS } from "./kit/city.js";
import { Stage, Sun, sunNow } from "./kit/stage.js";
import { Lamps } from "./kit/light.js";
import { groundMat } from "./kit/ground.js";
import { K } from "./kit/core.js";
import { World, TYPE_NAME } from "./world.js";
import { U } from "./materials.js";
import { makeSky, setSky, clock, noon } from "./sky.js";
import { makeInterior, decorate } from "./interior.js";
import { Phenomena, catMesh, warmPeople } from "./phenomena.js";
import { Walk } from "./walk.js";
import { Folk, Stand, folk, onFolk, warmTown } from "./folk.js";
import { pictureOf, hasThing, thing, THINGS } from "./kit/things.js";
import { ITEMS, lootTable } from "./items.js";
import { PLACES, PHENOMENA, dayPlan, PHONE_LINES, NPCS, VEND, FINALE, BUNG } from "./story.js";
import { Sound } from "./audio.js";
import { clamp, hash, rng, lerp } from "./util.js";
import { buildUI } from "./ui.js";
import { opts, onOpts } from "./opts.js";
import { Body } from "./body.js";
import { Puffs } from "./puffs.js";
import { Phys } from "./phys.js";
import { Self } from "./self.js";
import { Car, Skids, openCar, carName } from "./drive.js";
import { GONE } from "./kit/car.js";
import { Tale, TAPES } from "./tale.js";

/** 게임 한 시간이 실제 몇 초인지. 하루가 20분이다. */
const HOUR = 50;
const SAVE = "empty-dawn-v1";
const $ = s => document.querySelector(s);

const canvas = $("#c");
const stage = new Stage(canvas), renderer = stage.r, fx = stage.post.f;
const scene = new THREE.Scene();
const inScene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(62, 1, 0.1, 900);
cam.rotation.order = "YXZ"; cam.layers.enable(1);
const sun = new Sun(scene), inLamps = new Lamps(1.25);
let view = scene;
/** 눈꺼풀(0 뜸 ~ 1 감음)은 화면 위에 덮은 그림으로 처리한다 */
const lidEl = document.createElement("div"); lidEl.className = "lids"; lidEl.innerHTML = "<i></i><i></i>"; document.body.append(lidEl);
const lid = v => { lidEl.style.display = v > 0.001 ? "" : "none"; lidEl.style.setProperty("--l", v); };
lid(0);
let dim = 0;

const sky = makeSky();
scene.add(sky);
/** 만들어 둔 칸 바깥의 먼 땅 */
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), groundMat);
ground.geometry.setAttribute("aS", new THREE.Float32BufferAttribute(new Float32Array(12).fill(-1), 3));
ground.position.y = -0.06; ground.layers.set(1); ground.renderOrder = -5; ground.receiveShadow = true;
scene.add(ground);
const world = new World(scene);
const phen = new Phenomena(scene, world);
const sound = new Sound(); phen.snow.onStep = d => sound.step2(d);
phen.ball.onKick = v => { const k = Math.min(1, 0.35 + v * 0.12); sound.burst(150, 0.16, 0.3 * k, "lowpass"); sound.burst(1100, 0.04, 0.05 * k); };
phen.ball.onBack = async () => { if (S?.ball || talk || mode !== "street") return; S.ball = 1; talk = true; await say(["공이 발밑으로 돌아왔다. 찬 사람을 기억하는 모양이다."]); talk = null; };
const ui = buildUI($("#ui"));
ui.pictures(pictureOf);

const me = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, bike: false, eye: 1.62 };
let S = null;
let mode = "title"; // title | street | room | busy
let room = null, panel = null, shooting = false, npc = null, cat = null, talk = null;
const keys = new Set();
/** 지금 몰거나 세워 둔 내 차, 운전 중인지, 뒤지는 중인 일 */
let car = null, driving = false, digging = null, shift = null;
const body = new Body(), puffs = new Puffs(); let drunk = 0, emberT = 0;
const phys = new Phys(scene, world, sound), self = new Self(), skids = new Skids(); scene.add(skids.o);
const MV = new THREE.Vector3(), up = (x, y, z) => MV.set(x, y, z).applyQuaternion(cam.quaternion);
/** 먹고 마시고 피우는 동안 나는 소리와 김, 연기 */
body.on = (n, v) => {
  if (n === "bite" || n === "chew" || n === "last") sound.munch(); else if (n === "gulp") sound.gulp(); else if (n === "pop") { sound.canPop(); const p = body.held.R?.getWorldPosition(new THREE.Vector3()); if (p) for (let i = 0; i < 5; i++) puffs.add(p, { x: (Math.random() - 0.5) * 0.25, y: 0.35 + Math.random() * 0.2, z: (Math.random() - 0.5) * 0.25 }, { s: 0.008, to: 0.05, life: 0.5, a: 0.3, up: -0.5 }); }
  else if (n === "twist") sound.capTwist(); else if (n === "cap") { sound.burst(1900, 0.05, 0.2, "bandpass", 3); body.held.R?.traverse(o => { if (o.userData.cap) o.visible = false; }); } else if (n === "glass") sound.burst(3100, 0.05, 0.08, "bandpass", 8); else if (n === "pour") sound.pour(1.35);
  else if (n === "slurp") sound.slurp(); else if (n === "blow") { sound.breath(1); const d = up(0, -0.25, -1).clone(); for (let i = 0; i < 4; i++) puffs.add(cam.position.clone().addScaledVector(d, 0.3), { x: d.x * 0.7, y: 0.12, z: d.z * 0.7 }, { s: 0.03, to: 0.16, life: 0.9, a: 0.12, late: i * 0.08 }); }
  else if (n === "steam") puffs.add(v, { x: (Math.random() - 0.5) * 0.06, y: 0.14, z: (Math.random() - 0.5) * 0.06 }, { s: 0.022, to: 0.1, life: 1.5, a: 0.13, up: 0.1, drag: 0.8 });
  else if (n === "spark") sound.spark(); else if (n === "exhale") body.exhale(puffs, cam, v); else if (n === "stub") sound.burst(600, 0.12, 0.08, "lowpass"); else if (n === "ah" || n === "kyah") sound.breath(1);
  else if (n === "ash") { const p = body.ember(new THREE.Vector3()); if (p) for (let i = 0; i < 4; i++) puffs.add(p, { x: (Math.random() - 0.5) * 0.1, y: -0.2, z: (Math.random() - 0.5) * 0.1 }, { s: 0.003, to: 0.006, life: 0.9, a: 0.8, up: -2.5, drag: 0.5, col: [0.5, 0.49, 0.47] }); }
};
/** 사람들이 내는 연기와 김 */
function folkFx(n, p, d) { if (n === "smoke") for (let i = 0; i < 9; i++) puffs.add(p, { x: d.x * (0.5 + Math.random() * 0.4), y: 0.05 + Math.random() * 0.1, z: d.z * (0.5 + Math.random() * 0.4) }, { s: 0.02, to: 0.3, life: 2.4, a: 0.15, up: 0.1, late: i * 0.07, col: [0.95, 0.97, 1.02] }); else if (n === "ember") puffs.add(p, { x: 0, y: 0.1, z: 0 }, { s: 0.004, to: 0.07, life: 1.8, a: 0.15, up: 0.05, drag: 0.5 }); else if (n === "steam") puffs.add(p, { x: 0, y: 0.1, z: 0 }, { s: 0.015, to: 0.07, life: 1.1, a: 0.1, up: 0.08 }); else if (n === "flash") sound.shutter(); }
/** 미끄러지는 바퀴: 자국, 연기, 물보라 */
let tyT = 0;
function tyres(dt) {
  const v = Math.abs(car.v), wetR = phen.tideLevel > 0.3 || phen.snow.k > 0.4, k = Math.min(1, car.slip / 4), [fx, fz] = car.f, puff = (tyT -= dt) < 0; if (puff) tyT = 0.035;
  for (const [i, a, b] of [[0, -car.s.base / 2, -car.s.hw * 0.82], [1, -car.s.base / 2, car.s.hw * 0.82], [2, car.s.base / 2, -car.s.hw * 0.82], [3, car.s.base / 2, car.s.hw * 0.82]]) { const [x, z] = car.at(a, b), q = k * (i < 2 ? 1 : car.lock && !held("Space") ? 0.8 : 0.45); skids.put(i, x, z, Math.cos(car.h + car.beta), -Math.sin(car.h + car.beta), v > 2 && !wetR ? q * 0.62 : 0); if (!puff || v < 3) continue; if (!wetR && q > 0.35 && i < 2) puffs.add({ x, y: 0.12, z }, { x: fx * car.v * 0.25 + (Math.random() - 0.5), y: 0.5, z: fz * car.v * 0.25 + (Math.random() - 0.5) }, { s: 0.16, to: 1.1 + Math.random() * 0.7, life: 1.7 + Math.random(), a: 0.42 * q, up: 0.35, col: [0.86, 0.87, 0.9] }); if (wetR && i < 2) puffs.add({ x, y: 0.1, z }, { x: -fx * v * 0.12 + (Math.random() - 0.5), y: 0.7 + v * 0.05, z: -fz * v * 0.12 + (Math.random() - 0.5) }, { s: 0.1, to: 0.7, life: 0.7, a: Math.min(0.2, v * 0.012), up: -1.6, col: [0.9, 0.95, 1.05] }); }
  if (puff && v < 3 && car.fuel > 0 && Math.random() < 0.35) { const [x, z] = car.at(-car.s.half - 0.02, 0.5); puffs.add({ x, y: 0.3, z }, { x: -fx * 0.5, y: 0.08, z: -fz * 0.5 }, { s: 0.05, to: 0.55, life: 1.8, a: 0.07, up: 0.14 }); }
}
/** 담배 연기, 술기운 */
function vices(dt) {
  const s = body.smoke; if (s) { const w = !panel && !talk && keys.has("KeyQ"); if (w && !s.want) sound.breath(0); s.want = w; if ((emberT -= dt) < 0) { emberT = 0.055; const p = body.ember(new THREE.Vector3()); if (p) puffs.add(p, { x: me.vx * 0.3, y: 0.11, z: me.vz * 0.3 }, { s: 0.004, to: 0.075, life: 2.1, a: 0.15 + s.glow * 0.12, up: 0.06, drag: 0.55, col: [0.86, 0.91, 1.04] }); } }
  if (body.flame) { const l = body.held.L?.children[0].userData.flame; if (l) { l.getWorldPosition(K.uBeam.value); K.uBeamD.value.set(0, 1, 0); K.uBeamR.value.set(0, 0, 0); K.uBeamK.value.set(0.16 + Math.random() * 0.03, -1.2, 1.6, 0); } }
  drunk = Math.max(0, drunk - dt / 170); const L = stage.post.look; L.drunk += (Math.min(1.3, drunk) - L.drunk) * Math.min(1, dt * 0.8); if (L.drunk < 0.004) L.drunk = 0;
  if (L.drunk && !driving && !panel && !talk) { const v = Math.hypot(me.vx, me.vz); me.yaw += Math.sin(T * 0.83) * 0.05 * L.drunk * dt * (0.5 + v); cam.rotation.z += Math.sin(T * 0.7) * 0.02 * L.drunk; cam.rotation.x += Math.sin(T * 0.47 + 1) * 0.01 * L.drunk; }
}
const looted = b => (S.looted[b] ||= []);

const fresh = p => ({
  v: 1, place: p, day: 0, hour: 4.733, full: 72, warm: 78, rest: 70, bag: ["gimbap", "hotpack"], bases: [], looted: {}, odd: [],
  found: {}, alerts: {}, npc: 0, cat: 0, tips: {}, pos: null,
});
function save() {
  if (!S || mode === "title") return;
  const p = mode === "room" && room.back ? room.back : me;
  const [lon, lat] = world.lonLat(p.x, p.z);
  S.pos = { lat, lon, yaw: me.yaw };
  if (car) { const [o, a] = world.lonLat(car.x, car.z); S.car = { ...car.data, lat: a, lon: o }; } S.gone = [...GONE].slice(-160);
  try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { ui.toast("브라우저 저장 공간이 가득 차 기록을 남기지 못했습니다."); }
}
const load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s?.v === 1 && s.pos ? s : null; } catch { return null; } };

function resize() {
  const w = innerWidth, h = innerHeight;
  stage.size(w, h, devicePixelRatio);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
addEventListener("resize", resize);
onOpts((o, k) => { sound.set(o); if (!k || k === "gfx") { stage.grade(o.gfx); resize(); } });

/** 지금 마주 보고 이야기하는 사람 */
let facing = null; const speaker = who => Folk.of([npc?.mesh, tale.actor?.mesh, phen.cart.man], who);
const say = async (lines, who = "", to) => { const m = to || speaker(who); if (m && mode !== "busy") facing = m; for (const l of lines) { m?.talk(l); await ui.say(l, who); } m?.talk(""); facing = null; ui.say(""); };
/** 걸음을 멈추지 않는 말: 라디오, 테이프, 옆자리 사람 */
let airing = 0;
async function radio(lines, who, quiet) { const me1 = ++airing; if (!quiet) sound.static(true); for (const l of lines) { while (talk || panel || mode === "busy") { await wait(250); if (me1 !== airing) return; } if (tale.rider) speaker(who)?.talk(l); await ui.say(l, who); if (me1 !== airing) return; } ui.say(""); if (!quiet) sound.static(false); }
const tip = (id, text) => { if (S.tips[id]) return; S.tips[id] = 1; ui.toast(text, 6500); };

async function waitWorld(ms = 25000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const left = world.update(me.x, me.z, 60);
    if (!left) return true;
    if (world.live.size > 8 && performance.now() > end - ms + 9000) return true;
    if (world.error && !world.live.size && performance.now() > end - ms + 6500) return false; // 다시 받아 봐도 한 장도 안 온다
    await new Promise(r => setTimeout(r, 16));
  }
  return world.live.size > 0;
}

/** 새 지역으로 옮긴다. */
async function goRegion(lat, lon, yaw, here) {
  dropCar(); tale.drop(); world.setRegion(lat, lon);
  phen.clear();
  if (npc) { scene.remove(npc.mesh); npc = null; }
  if (cat && S?.cat !== 2) { cat = null; phen.cat.visible = false; }
  Object.assign(me, { x: 0, z: 0, bike: false });
  if (!(await waitWorld())) throw world.error || new Error("지도를 받지 못했습니다.");
  const p = here ? { x: 0, z: 0, yaw: 0 } : yaw == null ? world.startPoint(0, 0) : world.roadPoint(0, 0, 0, 30, 0);
  if (p) { me.x = p.x; me.z = p.z; if (yaw == null) me.yaw = p.yaw; }
  if (yaw != null) me.yaw = yaw;
  me.pitch = 0;
  await waitWorld(6000); parkMine();
}

async function begin(place, saved) {
  if (mode !== "title") return;
  mode = "busy";
  sound.start(); ui.title(false);
  if (!ready) await ui.black(true, "");
  await boot.done;
  S = saved || fresh(place); GONE.clear(); for (const k of S.gone || []) GONE.add(k);
  // 첫 문장을 읽는 동안 지도를 펼친다. 지도가 늦으면 그때만 기다린다고 알린다.
  let cut = false; const tale = async () => { await ui.black(true, "어느 새벽,<br>사람들이 거의 다 사라졌습니다."); await wait(3400); if (cut) return; await ui.black(true, "불은 켜 두고 갔습니다."); await wait(2400); };
  try {
    if (saved) { await ui.black(true, ""); await goRegion(saved.pos.lat, saved.pos.lon, saved.pos.yaw); }
    else { let here = false; const go = goRegion(place.lat, place.lon, null, place.here).then(() => { here = true; }), told = tale(); await Promise.race([go, told]); await told; if (!here) await ui.black(true, "지도를 펼치는 중"); await go; }
  } catch (e) {
    cut = true; mode = "title";
    ui.black(false);
    ui.title(true);
    return ui.titleMessage(`${e.message} 인터넷 연결을 확인하고 다시 골라 주세요.`);
  }
  lid(1);
  mode = "street";
  lock();
  ui.black(false);
  ui.hud(true);
  lids(1, 0, saved ? 1200 : 3600);
  if (!saved) setTimeout(() => ui.toast("<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 걷기 · 마우스로 둘러보기", 7000), 1800);
  if (!saved) setTimeout(() => ui.chapter(1, "켜진 라디오"), 9500);
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function lids(a, b, ms) {
  const t0 = performance.now();
  return new Promise(done => {
    const f = () => { const t = clamp((performance.now() - t0) / ms, 0, 1); lid(lerp(a, b, t * t * (3 - 2 * t))); t < 1 ? requestAnimationFrame(f) : done(); };
    f();
  });
}
function lock() { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* 창이 뒤에 있으면 잠글 수 없다 */ } }

/* ---------- 이야기 ---------- */
const tale = new Tale({
  S: () => S, me, world, scene, ui, body, sound, save, toast: (t, ms) => ui.toast(t, ms), car: () => car, driving: () => driving, busy: () => !!(talk || panel || mode === "busy"),
  say: async (l, who) => { airing++; sound.static(false); talk = true; await say(l, who); talk = null; }, radio,
  give: (k, force) => { if (k === "tape" ? S.odd.includes("tape") : ITEMS[k].odd && S.odd.includes(k) && !ITEMS[k].keep) return ui.got(k, ITEMS[k]); if (k === "tape") { S.odd.push("tape"); ui.got(k, ITEMS[k]); return true; } return give(k, force); },
  take: k => { const i = S.bag.indexOf(k); if (i >= 0) S.bag.splice(i, 1); },
  ending: dawnTogether,
});
/** 속초 바닷가에서 해 뜨는 것을 함께 본다. */
async function dawnTogether(who) {
  ui.hud(false); await wait(500); mode = "busy"; await lids(0, 1, 1500); passTime((6.9 - S.hour + 24) % 24); setSky(S.hour, 0); let k = 0, at = null; for (const d of [30, 60, 100, 130]) { for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; if (world.seaToward(me.x, me.z, Math.cos(a), Math.sin(a)) <= d) { at = a; k++; break; } } if (k) break; }
  const yaw = at == null ? me.yaw : Math.atan2(-Math.cos(at), -Math.sin(at)); me.yaw = yaw; me.pitch = 0.04; who.position.set(me.x - Math.sin(yaw) * 1.6 + Math.cos(yaw) * 1.3, 0.05, me.z - Math.cos(yaw) * 1.6 - Math.sin(yaw) * 1.3); who.rotation.y = yaw + Math.PI + 0.25; await lids(1, 0, 2200); await wait(3600);
  await say(["불은 제가 끌게요. 오늘은 끄는 것도 해 보고 싶었어요."], "한미영"); await wait(1600); await lids(0, 1, 1800); await ui.black(true, "그날 뒤로 라디오에서는<br>여러 사람의 목소리가 났다."); lid(0); await wait(4200); await ui.black(true, "당번표 맨 아래 칸에<br>내 이름도 있었다."); await wait(3600); mode = "street"; ui.black(false); ui.hud(true); S.rest = Math.max(S.rest, 70); S.warm = Math.max(S.warm, 70);
  setTimeout(() => ui.toast("이야기는 여기까지입니다. 동네도, 이상한 일들도 그대로 남아 있습니다. 기록장을 마저 채워 보세요.", 8000), 1500);
}

/* ---------- 차 ---------- */
/** 눈의 자리를 부드럽게 옮긴다. */
const glide = () => { shift = { p: cam.position.clone(), q: cam.quaternion.clone(), t: 0 }; };
/** 이 동네에 세워 둔 내 차를 불러온다. */
function parkMine() {
  if (car || !S?.car) return; const p = world.fromLonLat(S.car.lon, S.car.lat); if (Math.hypot(p.x - me.x, p.z - me.z) > 1800) return; car = new Car(scene, world, { ...S.car, ...p });
}
function dropCar() { if (!car) return; if (driving) { driving = false; sound.engine(false); } car.drop(); car = null; }
async function getIn(a) {
  if (driving) return; if (a.kind === "car" && !openCar(a.id)) { body.play("pick"); sound.locked(); return ui.toast("잠겨 있다. 안쪽에 방향제만 흔들린다."); }
  if (drunk > 0.12) return ui.toast("술을 마셨다. 깰 때까지 운전대는 잡지 않는다.");
  body.stub(); me.bike = false; glide(); sound.carDoor(); if (a.kind === "car") { const old = car; car = Car.from(scene, world, a); if (old) { if (old.rider) car.rider = old.rider; old.rider = null; } } car.enter(); car.lights = U.uNight.value > 0.3; driving = true; shooting = false; ui.finder(false); car.lights = U.uNight.value > 0.3; setTimeout(() => driving && sound.ignite(), 380);
  me.vx = me.vz = 0; save(); tip("drive", "<kbd>W</kbd><kbd>S</kbd> 가고 서기 · <kbd>A</kbd><kbd>D</kbd> 꺾기 · <kbd>Space</kbd> 손 브레이크 · <kbd>L</kbd> 전조등 · <kbd>V</kbd> 차 밖에서 보기");
}
function getOut() {
  if (!driving || Math.abs(car.v) > 2.5) return driving && ui.toast("먼저 차를 세워야 한다.", 1800); glide(); const p = car.side(); car.leave(); driving = false; sound.engine(false); sound.carDoor(); me.x = p.x; me.z = p.z; me.yaw = cam.rotation.y; me.pitch = 0; me.vx = me.vz = 0; save();
}
function refuel(n, text) { car.fuel = Math.min(100, car.fuel + n); ui.toast(`${text} 기름 ${Math.round(car.fuel)}%.`); save(); }
const KM = (a, b) => { const p = Math.PI / 180, q = Math.sin(((b.lat - a.lat) * p) / 2) ** 2 + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.sin(((b.lon - a.lon) * p) / 2) ** 2; return 12742 * Math.asin(Math.sqrt(q)) * 1.3; };
function driveAway() {
  const [lon, lat] = world.lonLat(me.x, me.z);
  ui.travel(PLACES, S.place, "car", async p => {
    const km = KM({ lon, lat }, p), need = km * 0.16; if (car.fuel < need) { close(); return ui.toast(`${p.name}까지 ${Math.round(km)}km. 기름이 모자란다. 주유소나 기름통을 찾아보자.`, 5200); }
    close(); mode = "busy"; await ui.black(true, `${Math.round(km)}km를 달렸다.<br>마주 오는 차는 한 대도 없었다.`); const d = { ...car.data, fuel: car.fuel - need }, rider = car.rider; dropCar(); S.place = p; S.car = null; passTime(km / 78);
    try { await Promise.all([goRegion(p.lat, p.lon, null, p.here), wait(2600)]); } catch (e) { ui.toast(e.message); }
    const r = world.roadPoint(me.x, me.z, 0, 120, 0, 5) || world.roadPoint(me.x, me.z, 0, 200, 0), s = r && world.clear(r.x, r.z, r.ux, r.uz) >= world.clear(r.x, r.z, -r.ux, -r.uz) ? 1 : -1, o = r ? Math.max(0, r.w / 4 - 0.1) : 0, x = r ? r.x - r.uz * s * o : me.x, z = r ? r.z + r.ux * s * o : me.z;
    car = new Car(scene, world, { ...d, x, z, h: r ? Math.atan2(-r.uz * s, r.ux * s) : 0 }); void rider; car.enter(); car.lights = U.uNight.value > 0.3; driving = true; shift = null; mode = "street"; me.x = car.x; me.z = car.z; ui.black(false); save();
  });
  open("travel");
}

/* ---------- 하루와 재난문자 ---------- */
function planNow() {
  const out = [];
  for (const d of [S.day - 1, S.day]) {
    if (d < 0) continue;
    const want = ((S.want ||= {})[d] ||= Object.keys(PHENOMENA).filter(k => !S.found[k]));
    const plan = dayPlan(d, rng(`${S.place.id || S.place.name}-${d}`), want), h = S.hour + (S.day - d) * 24;
    plan.forEach((e, i) => out.push({ ...e, h, key: `${d}.${i}` }));
  }
  if (S.fin != null) {
    const h = S.hour + (S.day - S.fin) * 24;
    out.push({ id: "whale", from: 4.7, to: 6.5, h, key: "2.3" }, { id: "all", from: 4.76, to: 6.5, at: 4.72, alert: FINALE.now, h, key: `fin${S.fin}` });
  }
  return out;
}
/* ---------- 마지막 새벽 ---------- */
let blinking = false, finT = 0, crowdOk = null;
/** 모인 사람들은 뒤에서 미리 빚어 둔다. 다 되기 전에는 나타나지 않는다. */
const readyCrowd = () => (crowdOk ||= warmTown().then(() => (crowdOk = true)));
/** 나머지를 모두 찍었으면 다음 새벽을 예약한다. */
function checkFinale() {
  if (S.end || S.fin != null || Object.keys(PHENOMENA).some(k => k !== "all" && !S.found[k])) return;
  S.fin = S.hour < 3.7 ? S.day : S.day + 1;
  readyCrowd();
  setTimeout(() => { ui.alert(FINALE.call, clock(S.hour)); sound.alert(); }, 7500);
}
function finale(dt, now) {
  if (S.fin == null) return;
  if (crowdOk !== true) { readyCrowd(); delete now.all; }
  const h = S.hour + (S.day - S.fin) * 24;
  if (now.all && !active.all && !blinking && mode === "street") { blinking = true; lids(0, 1, 240).then(() => { blinking = "open"; setTimeout(() => lids(1, 0, 900).then(() => (blinking = false)), 160); }); }
  if (blinking === true) delete now.all;
  if (now.all && mode === "street") { finT += dt; if (finT > 9) tip("finshot", "<kbd>F</kbd>를 눌러 이 장면을 남기세요."); }
  if (S.found.all && mode === "street" && !panel && !shooting && ((S.shotAll += dt) > 26 || h >= 6.42)) return ending();
  if (h >= 6.5 && !S.found.all) { S.fin = S.day + 1; ui.alert(FINALE.again, clock(S.hour)); sound.alert(); finT = 0; }
}
async function ending() {
  mode = "busy"; close(); ui.hud(false);
  await lids(0, 1, 2200);
  await ui.black(true, "해가 뜨자 사람들은<br>아무 일 없었다는 듯 출근했다."); lid(0);
  await wait(3600);
  await ui.black(true, "사진만 남았다."); await wait(2000);
  await ui.film(Object.keys(PHENOMENA).filter(k => S.found[k]).sort((a, b) => (S.found[a].t || 0) - (S.found[b].t || 0)).map(k => ({ img: S.found[k].img, name: PHENOMENA[k].name, place: S.found[k].place })), S.day + 1);
  S.fin = null; S.end = 1; S.day++; S.hour = 4.733; S.full = Math.max(S.full, 60); S.warm = Math.max(S.warm, 60); S.rest = Math.max(S.rest, 70);
  active = {}; phen.set("all", 0); phen.set("whale", 0);
  await ui.black(true, "다음 새벽,<br>거리는 다시 비어 있었다."); await wait(3400);
  lid(1); mode = "street"; ui.black(false); ui.hud(true); save(); lids(1, 0, 3200);
}
let active = {};
function runDay(dt) {
  const now = {};
  for (const e of planNow()) {
    if (e.alert && e.h >= e.at && !S.alerts[e.key]) {
      S.alerts[e.key] = 1;
      // 자는 동안 지나간 문자는 가장 최근 것만 울린다.
      if (e.h - e.at < 3) { ui.alert(e.alert, clock(S.hour)); sound.alert(); }
    }
    if (e.id && e.h >= e.from && e.h < e.to) now[e.id] = { q: (e.h - e.from) / (e.to - e.from), last: e.key === "2.3" };
  }
  finale(dt, now); if (mode === "busy") return;
  for (const id of new Set([...Object.keys(active), ...Object.keys(now)])) if (id !== "moon2") phen.set(id, now[id] ? (now[id].last ? 2 : 1) : 0);
  active = now;
}
const moonAmt = () => { const m = active.moon2; return m ? Math.min(1, m.q * 12, (1 - m.q) * 12) : 0; };

function passTime(h) {
  S.hour += h;
  while (S.hour >= 24) { S.hour -= 24; S.day++; }
}

/** 수레는 저녁에 나와 새벽에 들어간다. 그 하룻밤을 한 번으로 센다. */
const bungDay = () => (S.hour < 12 ? S.day - 1 : S.day);

/* ---------- 거리 ---------- */
function streetActs() {
  const out = []; if (driving) { for (const c of world.cellsNear(me.x, me.z, 12)) for (const a of c.act) if (a.kind === "fuel" && Math.hypot(a.x - me.x, a.z - me.z) < 6.5 && car.fuel < 97 && Math.abs(car.v) < 1) return [{ ...a, r: 9, always: 1 }]; return [{ kind: "out", x: me.x, z: me.z, r: 2, always: 1 }]; }
  if (car) { const d = Math.hypot(car.x - me.x, car.z - me.z); if (d < 5) { const [x, z] = car.at(-car.s.half - 0.35, 0), t = Math.hypot(x - me.x, z - me.z) < 1.3; if (t && !car.trunk) out.push({ kind: "trunk", car, id: car.id, x, z, r: 1.6 }); else out.push({ kind: "mine", x: car.x, z: car.z, r: 3.6 }); } }
  tale.acts(out);
  for (const c of world.cellsNear(me.x, me.z, 12)) for (const a of c.act) if (Math.abs(a.x - me.x) < 6 && Math.abs(a.z - me.z) < 6) out.push(a);
  if (phen.door.visible) out.push({ kind: "gate", x: phen.door.position.x, z: phen.door.position.z, r: 2.4 });
  if (phen.busState?.here) out.push({ kind: "board", x: phen.bus.position.x, z: phen.bus.position.z, r: 6 });
  if (npc) out.push({ kind: "npc", x: npc.mesh.position.x, z: npc.mesh.position.z, r: 2.6 });
  if (phen.cart.o.visible) out.push({ kind: "cart", x: phen.cart.x, z: phen.cart.z, r: 2.9 });
  if (phen.crowd.o.visible) { const m = phen.crowd.near(me.x, me.z); if (m) out.push({ kind: "one", m, x: m.position.x, z: m.position.z, r: 2.2 }); }
  { const q = mode === "street" && !out.some(a => Math.hypot(a.x - me.x, a.z - me.z) < Math.min(2.4, a.r || 2)) && phys.reach(me.x, me.z); if (q) out.push(q); }
  if (cat?.shown) out.push({ kind: "cat", x: phen.cat.position.x, z: phen.cat.position.z, r: 2.2 });
  return out;
}
const isBase = id => S.bases.find(b => b.id === id);
function label(a) {
  if (a.item) return `${ITEMS[a.item].name} 집기`;
  switch (a.kind) {
    case "car": return `${carName(a.q.type)} 문 열어 보기`;
    case "mine": return "내 차에 타기";
    case "out": return Math.abs(car.v) < 1 ? "내리기" : "";
    case "trunk": return "트렁크 뒤지기";
    case "fuel": return driving ? "기름 넣기" : car ? "차를 대면 기름을 넣을 수 있다" : "";
    case "door": return isBase(a.b.id) ? `${placeName(a.b)} · 내 거점에 들어가기` : `${placeName(a.b)}에 들어가기`;
    case "stop": return phen.busState ? "" : "버스 기다리기";
    case "board": return "버스 타기";
    case "vending": return "자판기 눌러 보기";
    case "phone": return ringing(a) ? "전화 받기" : "수화기 들어 보기";
    case "bike": return me.bike ? "" : "자전거 타기";
    case "subway": return `${a.name ? `${a.name} ` : ""}지하철역으로 내려가기`;
    case "gate": return "문 열어 보기";
    case "npc": return `${npc.def.who}에게 말 걸기`;
    case "cart": return S.tips[`bung-${bungDay()}`] ? "수레 앞에서 불 쬐기" : "붕어빵 받기";
    case "one": return "말 걸기";
    case "cat": return S.cat === 2 ? "쓰다듬기" : S.bag.includes("tuna") ? "참치캔 주기" : "가만히 앉아 보기";
    default: return a.label || "";
  }
}
let target = null;
function findTarget(list) {
  const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw);
  let best = null, bs = 1e9;
  for (const a of list) {
    const dx = a.x - me.x, dz = a.z - me.z, d = Math.hypot(dx, dz);
    if (a.always) return label(a) ? a : null;
    if (d > a.r) continue;
    const dot = d < 0.5 ? 1 : (dx * fx + dz * fz) / d;
    if (dot < 0.25) continue;
    const s = d * (1.6 - dot) * (["tale", "find", "post"].includes(a.kind) ? 0.4 : a.kind === "car" ? 1.5 : 1);
    if (s < bs && label(a)) { bs = s; best = a; }
  }
  return best;
}

const ringing = a => (Math.floor((S.day * 24 + S.hour) * 2) + Math.floor(hash(a.id) * 5)) % 5 < 2 && !S.tips[`call-${a.id}-${S.day}`];
let ringT = 0;
function phones(dt) {
  ringT -= dt;
  if (ringT > 0) return;
  for (const c of world.cellsNear(me.x, me.z, 40)) for (const a of c.act) if (a.kind === "phone" && ringing(a) && Math.hypot(a.x - me.x, a.z - me.z) < 34) { sound.ring(); ringT = 3.2; return; }
}

function give(k, force) {
  if (S.bag.length >= 16 && !force) { ui.toast("가방이 가득 찼습니다. <kbd>Tab</kbd>으로 정리하세요."); return false; }
  S.bag.push(k);
  sound.pick();
  const it = ITEMS[k];
  ui.got(k, it);
  if (it.decor) tip("decor", "거점에 놓을 수 있는 물건입니다. 마음에 드는 건물 안에서 <kbd>B</kbd>를 눌러 보세요.");
  else if (it.full || it.warm) tip("bag", "<kbd>Tab</kbd>을 눌러 가방에서 먹거나 쓸 수 있습니다.");
  return true;
}

async function interact() {
  const a = target;
  if (!a || talk || digging) return;
  switch (a.kind) {
    case "loose": body.play("pick"); phys.lift(a.o); tip("carry", "<kbd>E</kbd> 내려놓기 · 마우스 왼쪽 단추로 던지기"); return;
    case "car": case "mine": return getIn(a);
    case "out": return getOut();
    case "trunk": { if (!(await dig("트렁크를 뒤지는 중", 2.2))) return; a.car.trunk = 1; const r = rng(`trunk-${a.id}`), k = r.pick(lootTable("car")); if (r() < 0.2) return ui.toast("돗자리 하나와 마른 낙엽뿐이다."); if (!give(k)) a.car.trunk = 0; else if (ITEMS[k].odd && !S.odd.includes(k)) S.odd.push(k); return save(); }
    case "fuel": if (driving) { if (await dig("기름을 넣는 중", 2.6)) refuel(100, "가득 넣었다."); } return;
    case "tale": case "post": return tale.interact(a);
    case "find": return tale.found(room);
    case "door": body.play("push"); await wait(260); return enter(a.b.type, a.b.id, a.b, { x: a.x, z: a.z, yaw: Math.atan2(-a.nx, -a.nz) });
    case "subway": return enter("subway", `sub${a.name}`, null, { x: a.x, z: a.z, yaw: Math.atan2(-a.nx, -a.nz) }, a.name ? `${a.name}` : "지하철역");
    case "gate": return enter("pool", "pool", null, { x: a.x + Math.sin(phen.door.rotation.y) * 1.2, z: a.z + Math.cos(phen.door.rotation.y) * 1.2, yaw: me.yaw + Math.PI }, "수영장");
    case "exit": return leave();
    case "stop": phen.callBus(a); ui.toast("멀리서 불빛이 하나 다가옵니다."); return;
    case "board": case "train": return travel(a.kind);
    case "bike": if (drunk > 0.12) return ui.toast("술을 마셨다. 자전거도 깬 다음에 타자."); body.stub(); me.bike = true; ui.toast("<kbd>R</kbd>을 누르면 자전거에서 내립니다."); return;
    case "vending": {
      if (S.tips[`v-${a.id}-${S.day}`]) return ui.toast("“오늘은 품절입니다.” 자판기가 말했다.");
      S.tips[`v-${a.id}-${S.day}`] = 1;
      const [k, t] = VEND[Math.floor(hash(a.id, S.day) * VEND.length)];
      sound.burst(140, 0.3, 0.3, "lowpass");
      ui.toast(t, 2600);
      return void setTimeout(() => give(k), 1500);
    }
    case "phone": {
      if (!ringing(a)) return ui.toast("신호음 대신 파도 소리가 난다.");
      S.tips[`call-${a.id}-${S.day}`] = 1;
      S.calls = (S.calls || 0) + 1;
      talk = true;
      await say(PHONE_LINES[(S.calls - 1) % PHONE_LINES.length], "수화기");
      talk = null;
      return;
    }
    case "npc": {
      talk = true;
      const n = npc;
      if (!n.done) { await say(n.def.lines, n.def.who); give(n.def.gift); n.done = true; S.npc++; await tale.ask(n.def.who); } else await say([n.def.lines[n.def.lines.length - 1]], n.def.who);
      talk = null;
      return;
    }
    case "cart": {
      const k = `bung-${bungDay()}`;
      if (S.tips[k]) { S.warm = Math.min(100, S.warm + 12); return ui.toast("틀 위로 손을 내밀었다. 손끝부터 따뜻해졌다."); }
      talk = true; S.bung = (S.bung || 0) + 1;
      await say(BUNG[(S.bung - 1) % BUNG.length], "붕어빵 굽는 사람");
      if (give("bungeo")) S.tips[k] = 1;
      talk = null;
      return;
    }
    case "one": { talk = true; await say([a.m.userData.line], "", a.m); talk = null; return; }
    case "cat": {
      sound.pluck(1568, sound.ctx?.currentTime || 0, 0.05);
      if (S.cat === 2) { S.rest = Math.min(100, S.rest + 3); return ui.toast("골골거린다."); }
      const i = S.bag.indexOf("tuna");
      if (i < 0) return ui.toast("고양이가 눈을 천천히 깜빡인다. 배가 고파 보인다.");
      S.bag.splice(i, 1);
      S.cat = 2;
      return ui.toast("고양이가 다 먹고 뒤를 따라오기 시작했다.", 5000);
    }
    case "loot": {
      const l = looted(room.id);
      if (l.includes(a.i)) return ui.toast("더는 없다.");
      if (!a.item && !(await dig(`${a.label} 중`.replace(/기 중$/, "는 중"), 1.1))) return; if (!room) return; if (a.item) body.play("pick");
      const { r, k, empty } = lootOf(a);
      if (empty) { l.push(a.i); return ui.toast(r.pick(["비어 있다. 방금까지 누가 쓴 것처럼 따뜻하다.", "메모만 한 장. “다녀올게.”", "아무것도 없다. 대신 노랫소리가 났다."])); }
      if (give(k)) { l.push(a.i); a.item = null; const o = room.seen?.get(a.i); if (o) { room.group.remove(o); room.dirty = true; } if (ITEMS[k].odd && !S.odd.includes(k)) S.odd.push(k); }
      return;
    }
    case "sleep": return openSleep();
  }
}

/** 시간이 걸리는 일. 움직이거나 창을 열면 그만둔다. 끝까지 하면 참 */
function dig(text, sec) {
  return new Promise(done => { body.play("search"); digging = { text, sec, t: 0, n: 0, x: me.x, z: me.z, done: ok => { digging = null; ui.progress(null); if (body.act?.name === "search") body.stop(); done(ok); } }; });
}
function digStep(dt) {
  const d = digging; if (!d) return; d.t += dt; if (panel || talk || mode === "busy" || (Math.hypot(me.x - d.x, me.z - d.z) > 0.45 && !driving) || (driving && Math.abs(car.v) > 1)) return d.done(false); if (d.t > d.n) { d.n = d.t + 0.16 + Math.random() * 0.2; sound.rustle(); } if (d.t >= d.sec) return d.done(true); ui.progress(d.t / d.sec, d.text);
}

/* ---------- 건물 안 ---------- */
let roomHour = -9;
/** 찾는 곳마다 무엇이 나오는지. 같은 건물 같은 자리는 늘 같다. */
function lootOf(a) { const r = rng(`${room.id}-${a.i}`), k = r.pick(lootTable(room.type)); return { r, k, empty: r() < 0.12 }; }
const placeName = b => b.loc && (b.loc.k === "a" ? [b.loc.name, b.loc.dong && `${b.loc.dong}동`].filter(Boolean).join(" ") : b.loc.shops.length === 1 && b.shop ? b.loc.shops[0].name : b.loc.name) || (b.hanok ? (b.type === "eat" ? "찻집" : "한옥") : TYPE_NAME[b.type]);
async function enter(type, id, b, back, name) {
  if (mode !== "street") return;
  mode = "busy";
  sound.door();
  await ui.black(true);
  await Promise.race([roomsReady, wait(9000)]);
  me.bike = false; body.stop();
  room = makeInterior(type, id, b, name || (b ? placeName(b) : TYPE_NAME[type]));
  room.id = id;
  room.back = back;
  while (inScene.children.length) inScene.remove(inScene.children[0]);
  inScene.add(room.group);
  const base = isBase(id);
  if (base) decorate(room, base.decor);
  if (S.cat === 2 && room.slots.length) { const c = catMesh(); c.position.set(room.slots[2][0] + 0.7, 0, room.slots[2][1]); room.group.add(c); }
  // 눈에 보이는 물건은 실제로 놓아 둔다.
  room.seen = new Map();
  for (const a of room.act) if (a.kind === "loot" && room.items[a.i] && !looted(id).includes(a.i)) { const q = lootOf(a); if (q.empty) continue; const [x, y, z, r = 0] = room.items[a.i], o = thing(q.k); o.position.set(x, y, z); o.rotation.y = r; room.group.add(o); room.seen.set(a.i, o); a.item = q.k; }
  tale.room(room);
  roomHour = -9;
  me.x = room.door.x; me.z = room.door.z;
  // 문에서 방 안쪽을 보고 선다.
  const b2 = room.bounds, dx = me.x > b2.x1 - 0.6 ? -1 : me.x < b2.x0 + 0.6 ? 1 : 0, dz = dx ? 0 : me.z > 0 ? -1 : 1;
  me.x += dx * 1.1; me.z += dz * 1.1; me.yaw = Math.atan2(-dx, -dz); me.pitch = 0;
  view = inScene;
  mode = "room";
  S.last = { id, type, name: room.name };
  save();
  ui.where(room.name, base ? "내 거점" : "");
  await ui.black(false);
  if (type === "pool") tip("poolshot", "이런 곳은 찍어 둘 만합니다. <kbd>F</kbd>를 눌러 폰을 꺼내세요.");
  else if (room.slots.length && !S.bases.length) tip("base", "<kbd>B</kbd>를 누르면 이곳을 거점으로 삼을 수 있습니다.");
}
async function leave(at) {
  if (mode !== "room") return;
  mode = "busy";
  sound.door();
  await ui.black(true);
  const b = at || room.back;
  room.dispose(); room = null;
  me.x = b.x; me.z = b.z; me.yaw = b.yaw + Math.PI; me.pitch = 0;
  view = scene;
  mode = "street";
  save();
  await ui.black(false);
}

function openBase() {
  if (mode !== "room" || !room.slots.length) return ui.toast(mode === "room" ? "여기서는 오래 못 있을 것 같다." : "건물 안에서만 할 수 있습니다.");
  const base = isBase(room.id);
  if (!base) {
    if (S.bases.length >= 4) return ui.toast("거점은 네 곳까지입니다. 다른 거점을 비우고 오세요.");
    const [lon, lat] = world.lonLat(room.back.x, room.back.z);
    const seed = findSeed(room.id);
    S.bases.push({ id: room.id, name: room.name, type: room.type, decor: [], lat, lon, seed });
    ui.where(room.name, "내 거점");
    ui.toast("이제 이곳이 거점입니다. 밤에 밖에서 보면 창에 불이 켜져 있을 겁니다.", 6000);
    save();
  }
  ui.base(room, isBase(room.id), S, ITEMS, {
    put(k) { const b = isBase(room.id); if (b.decor.length >= room.slots.length) return ui.toast("더 놓을 자리가 없습니다."); S.bag.splice(S.bag.indexOf(k), 1); b.decor.push(k); decorate(room, b.decor); openBase(); save(); },
    take(i) { const b = isBase(room.id); if (S.bag.length >= 16) return ui.toast("가방이 가득 찼습니다."); S.bag.push(b.decor.splice(i, 1)[0]); decorate(room, b.decor); openBase(); save(); },
    quit() { const b = isBase(room.id); S.bases = S.bases.filter(q => q !== b); for (const k of b.decor) if (S.bag.length < 16) S.bag.push(k); decorate(room, []); ui.where(room.name, ""); close(); save(); },
  });
  open("base");
}
function findSeed(id) {
  for (const c of world.live.values()) for (const b of c.cell.buildings) if (b.id === id) return b.seed;
  return -1;
}

function openSleep() {
  ui.sleep(S, h => { close(); sleep(h); });
  open("sleep");
}
async function sleep(to) {
  const before = mode;
  mode = "busy";
  await lids(0, 1, 1500);
  const h = (to - S.hour + 24) % 24 || 24, base = room && isBase(room.id), cozy = base ? base.decor.reduce((a, k) => a + ITEMS[k].cozy, 0) : 0;
  passTime(h);
  S.rest = Math.min(100, S.rest + h * (9 + cozy));
  S.warm = Math.min(100, S.warm + h * (6 + cozy));
  S.full = Math.max(12, S.full - h * 2);
  await ui.black(true, cozy >= 5 ? "꿈에서 모두 식탁에 둘러앉아 있었다." : cozy ? "멀리서 누가 불을 끄는 소리를 들었다." : "꿈을 꾸지 않았다.");
  await wait(1900);
  ui.black(false);
  await lids(1, 0, 1600);
  mode = before;
  save();
}
/** 지치면 죽지 않고 잠든다. 깨어나면 누군가 덮어 준 담요가 있다. */
async function faint() {
  if (mode === "busy") return;
  const before = mode;
  mode = "busy"; close();
  await lids(0, 1, 1800);
  passTime(7);
  S.full = Math.max(S.full, 45); S.warm = Math.max(S.warm, 55); S.rest = 60;
  await ui.black(true, "눈을 떠 보니 누가 담요를 덮어 두었다.<br>머리맡에 따뜻한 보리차가 있었다.");
  await wait(3400);
  if (S.bag.length < 16) S.bag.push("tea");
  ui.black(false);
  await lids(1, 0, 1800);
  mode = before;
  save();
}

function travel(kind) {
  ui.travel(PLACES, S.place, kind, async p => {
    close();
    mode = "busy";
    await ui.black(true, kind === "train" ? "열차가 물 위를 달리는 소리가 났다." : "창밖으로 아는 동네가 거꾸로 지나갔다.");
    if (kind !== "train") photoHint = null;
    S.place = p;
    if (room) { room.dispose(); room = null; view = scene; }
    passTime(1.5);
    const old = me.yaw; save();
    try { await Promise.all([goRegion(p.lat, p.lon, null, p.here), wait(2600)]); } catch (e) { ui.toast(e.message); me.yaw = old; }
    mode = "street";
    ui.black(false);
    save();
  });
  open("travel");
}
let photoHint = null;

/* ---------- 사진 ---------- */
function shoot() {
  sound.shutter(); if (mode === "street") tale.shot();
  const got = mode === "room" ? (room.type === "pool" ? ["pool"] : []) : phen.inShot(cam, moonAmt());
  if (mode === "street") for (const c of world.cellsNear(me.x, me.z, 20)) for (const a of c.act) if (a.kind === "phone" && ringing(a)) {
    const v = new THREE.Vector3(a.x, 1.3, a.z);
    if (v.distanceTo(cam.position) < 14 && (v.project(cam), v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.95)) got.push("phone");
  }
  draw();
  const w = 880, h = 550, c = document.createElement("canvas");
  c.width = w; c.height = h;
  const sw = canvas.width, sh = canvas.height, k = Math.max(w / sw, h / sh);
  c.getContext("2d").drawImage(canvas, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
  const url = c.toDataURL("image/jpeg", 0.8);
  ui.flash(); ui.lastShot(url);
  const news = got.filter(id => !S.found[id]);
  const place = `${S.place.name} · ${S.day + 1}일째 ${clock(S.hour)}`;
  // 마지막 사진이 앞서 찍은 고래 사진을 덮지 않게 한다.
  for (const id of got) if (!(got.includes("all") && id !== "all" && S.found[id])) S.found[id] = { img: url, place, day: S.found[id]?.day ?? S.day, t: S.found[id]?.t ?? S.day * 24 + S.hour };
  if (got.includes("all")) S.shotAll = 0;
  const free = got.length ? null : url;
  if (free) S.free = [{ img: free, place }, ...(S.free || [])].slice(0, 6);
  if (news.length) { ui.toast(`<b>${PHENOMENA[news[0]].name}</b> · ${PHENOMENA[news[0]].text}`, 7000); tip("album", "찍은 것은 <kbd>J</kbd> 기록장에 남습니다."); }
  else ui.toast(got.length ? "사진을 새로 바꿔 두었습니다." : "평범한 사진 한 장.", 2200);
  checkFinale();
  save();
}

/* ---------- 창 ---------- */
function open(id) { panel = id; ui.open(id); document.exitPointerLock?.(); keys.clear(); shooting = false; ui.finder(false); }
function close() { if (!panel) return; panel = null; ui.open(null); if (mode !== "title") lock(); }
ui.onClose(close);
function openPause() { ui.pause({ out: () => { save(); location.reload(); } }); open("pause"); }
document.addEventListener("pointerlockchange", () => { if (!document.pointerLockElement && !panel && (mode === "street" || mode === "room") && document.hasFocus() && !shooting) openPause(); });
/** 먹고 마시고 손에 쥐는 모습 */
/** 먹고 마시고 피우는 동작을 물건에 맞게 고른다 */
const HOW = { ramen: "ramen", coffee: "can", sikhye: "can", beer: "can", soju: "soju", tea: "drink", banana: "drink", cig: "light" };
async function use(k, it) {
  const how = HOW[k] || (it.full ? "eat" : "rub"); if (driving && ["ramen", "rub", "light"].includes(how)) return sound.pick();
  if (how === "rub") for (const t of [350, 650, 950, 1250]) setTimeout(() => sound.rustle(), t);
  if (how === "light") tip("smoke", "<kbd>Q</kbd>를 누르고 있으면 빨아들이고, 떼면 내뿜습니다. <kbd>X</kbd> 끄기");
  await body.play(how, k); if (it.drunk) { drunk = Math.min(1.6, drunk + it.drunk); if (drunk > 0.3) tip("drunk", "술기운은 몇 분 지나면 가십니다."); }
}
const book = () => { ui.album(PHENOMENA, S, ITEMS, tale.book(), { tape: n => { close(); radio(TAPES[n], `테이프 ${n}, 한미영`); }, quit: () => { tale.quit(); book(); }, pin: () => { const q = tale.q; q.pin = q.pin === "main" ? "side" : "main"; tale.t = 0; book(); } }); open("album"); };
function openBag(sel) {
  ui.bag(S, ITEMS, {
    use(i) {
      const k = S.bag[i], it = ITEMS[k];
      if (it.drunk && (driving || me.bike)) { close(); return ui.toast("운전 중에는 마시지 않는다."); }
      if (k === "cig" && (room || me.bike)) { close(); return ui.toast(room ? "안에서는 피우지 않는다." : "자전거에서 내린 다음에 피우자."); }
      if (it.cups) { const q = (S.left ||= {}), n = (q[k] ?? it.cups) - 1; if (n > 0) { q[k] = n; S.bag.splice(i + 1, 0, k); } else delete q[k]; }
      S.full = Math.min(100, S.full + (it.full || 0)); S.warm = Math.min(100, S.warm + (it.warm || 0)); S.rest = Math.min(100, S.rest + (it.rest || 0));
      if (it.fuel) { if (!car || Math.hypot(car.x - me.x, car.z - me.z) > 7) return ui.toast("내 차 옆에서 써야 한다."); S.bag.splice(i, 1); close(); return refuel(it.fuel, "기름통을 비웠다."); }
      S.bag.splice(i, 1); close(); save(); use(k, it);
    },
    drop(i, k) { S.bag.splice(i, 1); openBag(k); save(); },
  }, typeof sel === "string" ? sel : undefined);
  open("bag");
}

addEventListener("keydown", e => {
  if (mode === "title" || e.target.tagName === "INPUT" && e.target.type !== "range") return;
  if (["Tab", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Escape" || (panel && ["Tab", "KeyJ", "KeyM", "KeyB", "KeyE"].includes(e.code))) { if (shooting) { shooting = false; ui.finder(false); return; } if (panel) return close(); if (mode === "street" || mode === "room") return openPause(); return; }
  if (talk && (e.code === "KeyE" || e.code === "Space")) return ui.next();
  if (panel || (mode !== "street" && mode !== "room")) return;
  if (e.code === "KeyE") { if (phys.held) { phys.drop(); sound.rustle(); } else interact(); }
  if (e.code === "KeyG" && mode === "street" && !driving && !me.bike && !digging) kick();
  if (e.code === "KeyF" && !digging) { const on = !shooting; if (on) body.play("phone", "phone"); else body.stop(); if (!on || driving) { shooting = on; ui.finder(on); } else setTimeout(() => { if (panel || talk || mode === "busy") return; shooting = true; ui.finder(true); }, 300); }
  if (e.code === "Space") { if (shooting) shoot(); else if (!driving && !me.bike && body.jump()) sound.rustle(); }
  if (e.code === "KeyC" && !driving) body.crouch = !body.crouch;
  if (e.code === "KeyL") { sound.click(); if (driving) car.lights = !car.lights; else body.light = !body.light; }
  if (e.code === "KeyX" && body.smoking) body.stub();
  if (e.code === "KeyH") { if (driving) sound.horn(); else if (!me.bike) { body.play("wave"); Folk.greet(me); } }
  if (e.code === "KeyV" && driving) { car.far = !car.far; glide(); }
  if (e.code === "KeyT" && mode === "street") { if (!driving) ui.toast(car ? "차에 타면 다른 동네로 갈 수 있다." : "차가 있으면 다른 동네로 갈 수 있다."); else if (Math.abs(car.v) > 2.5) ui.toast("먼저 차를 세워야 한다.", 1800); else driveAway(); }
  if (e.code === "Tab") openBag();
  if (e.code === "KeyJ") book();
  if (e.code === "KeyM" && mode === "street") { const g = tale.goal(), c = car && world.lonLat(car.x, car.z), l = g && !g.none && world.lonLat(g.x, g.z); ui.map(world, driving ? { ...me, yaw: cam.rotation.y } : me, S, l && { lon: l[0], lat: l[1], text: g.text }, c && !driving && { lon: c[0], lat: c[1] }); open("map"); }
  if (e.code === "KeyB") openBase();
  if (e.code === "KeyR" && me.bike) me.bike = false;
  if (e.code === "KeyN") { S.mute = !S.mute; sound.mute(S.mute); ui.toast(S.mute ? "소리를 껐습니다." : "소리를 켰습니다."); }
});
addEventListener("keyup", e => keys.delete(e.code));
addEventListener("blur", () => keys.clear());
let drag = false;
canvas.addEventListener("mousedown", () => {
  if (mode === "title" || panel) return;
  if (talk) return ui.next();
  if (document.pointerLockElement !== canvas) { lock(); drag = true; if (!shooting) return; }
  if (shooting) shoot(); else if (phys.held) throwIt();
});
function throwIt() { const h = phys.held, d = MV.set(0, 0.16, -1).applyQuaternion(cam.quaternion), k = Math.min(11, 15 / Math.sqrt(1 + h.kg)); phys.drop({ x: d.x * k + me.vx, y: d.y * k + 1.2, z: d.z * k + me.vz }); body.play("toss"); sound.breath(1); }
let kickT = 0; function kick() { if (T - kickT < 0.5) return; kickT = T; body.dip = 0.04; sound.rustle(); setTimeout(() => { if (phys.kick(me.x, me.z, -Math.sin(me.yaw), -Math.cos(me.yaw), 9)) sound.burst(120, 0.12, 0.3, "lowpass", 2); }, 90); self.kick = 1; }
addEventListener("mouseup", () => (drag = false));
addEventListener("mousemove", e => {
  if (panel || mode === "title" || (document.pointerLockElement !== canvas && !drag)) return;
  const k = (shooting ? 0.0011 : 0.0021) * (opts.sens / 100);
  if (driving) { car.free = 0; car.look = clamp(car.look - clamp(e.movementX, -120, 120) * k, -2.6, 2.6); car.pitch = clamp(car.pitch - clamp(e.movementY, -120, 120) * k, -0.9, 0.7); return; }
  me.yaw -= clamp(e.movementX, -120, 120) * k;
  me.pitch = clamp(me.pitch - clamp(e.movementY, -120, 120) * k, -1.45, 1.5);
});
addEventListener("visibilitychange", () => document.hidden && save());
addEventListener("pagehide", save);

/* ---------- 매 화면 ---------- */
let foot = 0, hurt = 0;
const held = (...k) => k.some(q => keys.has(q));
function steer(dt) {
  const stop = panel || talk || mode !== "street", wetRoad = phen.tideLevel > 0.3 || phen.snow.k > 0.4, hit = car.drive(dt, stop ? { hand: Math.abs(car.v) > 0.1 } : { up: held("KeyW", "ArrowUp"), down: held("KeyS", "ArrowDown"), left: held("KeyA", "ArrowLeft"), right: held("KeyD", "ArrowRight"), hand: held("Space") && !shooting }, wetRoad), v = Math.abs(car.v);
  for (const m of [npc?.mesh, !tale.rider && tale.actor?.mesh]) if (m) { const dx = car.x - m.position.x, dz = car.z - m.position.z, d = Math.hypot(dx, dz); if (d < 2.3) { car.x += (dx / d) * (2.3 - d); car.z += (dz / d) * (2.3 - d); car.v *= 0.3; } }
  hurt -= dt; if (hit > 1.6 && hurt < 0) { hurt = 0.35; sound.crash(Math.min(1, hit / 11)); } if (world.pending && !world.cellsNear(car.x, car.z, 0).length) car.v *= 0.9;
  const g = [0, 7, 13, 20, 40], n = g.findIndex((q, i) => v < g[i + 1]), rpm = car.v < 0 ? 0.2 + v / 14 : 0.12 + ((v - g[n]) / (g[n + 1] - g[n])) * (n ? 0.5 : 0.66) + (n ? 0.22 : 0); sound.engine(mode !== "busy" && car.fuel > 0, { rpm, load: !stop && held("KeyW", "KeyS", "ArrowUp", "ArrowDown") ? 1 : 0, v, slip: car.slip, wet: wetRoad, inside: !car.far }); if (car.fuel <= 0) tip(`dry${S.day}`, "기름이 떨어졌다. 기름통을 찾거나 다른 차를 구해 보자."); else if (car.fuel < 12) tip(`low${S.day}`, "기름이 얼마 없다. 지도에서 주유소를 찾아보자.");
  me.x = car.x; me.z = car.z; me.vx = me.vz = 0;
}
function move(dt) {
  if (driving) return steer(dt);
  if (panel || talk || (mode !== "street" && mode !== "room")) { me.vx *= 0.8; me.vz *= 0.8; return; }
  const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const r = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const run = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const tired = Math.min(S.full, S.warm, S.rest) < 12 ? 0.7 : 1;
  const sp = (shooting ? 1.3 : me.bike ? (run ? 11 : 7.5) : mode === "room" ? (run ? 3.8 : 2.5) : run ? 6.2 : 3.3) * tired * (body.crouch ? 0.45 : 1) * (digging ? 0.3 : 1) * (phen.tideLevel > 0.5 && mode === "street" ? 0.8 : 1);
  const l = Math.hypot(f, r) || 1, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  const tx = ((-s * f + c * r) / l) * sp * (f || r ? 1 : 0), tz = ((-c * f - s * r) / l) * sp * (f || r ? 1 : 0);
  const k = 1 - Math.exp(-dt * (me.bike ? 2.2 : body.air ? 1.5 : 9));
  me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
  const n = Math.max(1, Math.ceil((Math.hypot(me.vx, me.vz) * dt) / 0.25));
  for (let i = 0; i < n; i++) { me.x += (me.vx * dt) / n; me.z += (me.vz * dt) / n; if (mode === "room") room.collide(me); else { phen.collide(me); world.collide(me); } }
  const v = Math.hypot(me.vx, me.vz);
  if (!me.bike && !body.air) { me.bob += v * dt; foot += v * dt; if (foot > (run ? 1.9 : 1.35)) { foot = 0; sound.foot(mode === "room" ? room.wet || (["home", "sauna", "school"].includes(room.type) ? "wood" : "tile") : phen.snow.k > 0.4 ? "snow" : wet || (soft ? "grass" : false)); } }
}
let wet = false, soft = false, slow = 0; const seaD = Array(8).fill(200);

function stats(dt) {
  const h = dt / HOUR;
  passTime(h);
  S.full = Math.max(0, S.full - h * 3.4);
  S.rest = Math.max(0, S.rest - h * 3.6 * (keys.has("ShiftLeft") && !me.bike ? 1.6 : 1));
  if (driving) S.warm = Math.min(100, S.warm + h * 18);
  else if (mode === "room") S.warm = Math.min(100, S.warm + h * (room.warm ? 85 : 26));
  else { const n = U.uNight.value; S.warm = clamp(S.warm + h * (n > 0.5 ? -7 : S.hour > 9 && S.hour < 17 ? 3 : -2.5), 0, 100); }
  const m = Math.min(S.full, S.warm, S.rest);
  dim += ((m < 14 ? 1 - m / 14 : 0) - dim) * Math.min(1, dt);
  if (m <= 0) faint();
  if (m < 20) tip("low", S.warm === m ? "몸이 식고 있습니다. 불 켜진 건물에 들어가면 따뜻해집니다." : S.full === m ? "배가 고픕니다. 편의점 불빛을 찾아보세요." : "졸립니다. 건물 안에서 누울 곳을 찾아보세요.");
}

/** 다른 사람의 발소리 */
function stepBy(p) { const d = Math.hypot(p.x - me.x, p.z - me.z); if (d < 16 && mode === "street") sound.burst(300 + Math.random() * 90, 0.07, 0.11 * (1 - d / 16) ** 2, "lowpass", 1.1); }
function people(dt, t) {
  if (!npc && S.day + S.hour / 24 > 0.27) {
    const spots = [];
    for (const c of world.cellsNear(me.x, me.z, 150)) for (const a of c.act) if (a.kind === "stop") spots.push(a);
    const s = spots.map(a => ({ a, d: Math.hypot(a.x - me.x, a.z - me.z) })).filter(q => q.d > 45 && q.d < 190).sort((a, b) => a.d - b.d)[0];
    const r = s ? { x: s.a.x + s.a.nx * 0.95 + s.a.ux * 0.9, z: s.a.z + s.a.nz * 0.95 + s.a.uz * 0.9 } : world.roadPoint(me.x, me.z, 60, 150, 0.4);
    if (r) { const def = NPCS[S.npc % NPCS.length]; const mesh = folk(def.who); mesh.position.set(r.x, 0.05, r.z); scene.add(mesh); npc = { def, mesh, done: false, walk: new Walk(mesh, world, { foot: stepBy }) }; }
  }
  if (npc) {
    const p = npc.mesh.position, d = Math.hypot(p.x - me.x, p.z - me.z);
    const going = npc.walk.update(dt, !!talk || (d < 7 && !npc.walk.gone)); if (npc.done && !talk && !npc.walk.gone && (npc.bye = (npc.bye ?? 5) - dt) < 0) { npc.bye = 8; npc.walk.leave(me); }
    if (!going && d < 9) { const w = Math.atan2(me.x - p.x, me.z - p.z); let k = w - npc.mesh.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); npc.mesh.rotation.y += k * Math.min(1, dt * 2); }
    npc.mesh.scale.y = 1 + Math.sin(t * 1.4) * 0.006;
    if (d > 240 || (npc.done && d > 55)) { scene.remove(npc.mesh); npc = null; }
  }
  const g = phen.cat;
  if (!cat) { const r = world.roadPoint(me.x, me.z, 25, 110, 0.35); if (r) { cat = { shown: true }; g.position.set(r.x - r.uz * (r.w / 2 - 0.3), 0.06, r.z + r.ux * (r.w / 2 - 0.3)); g.visible = true; } }
  if (cat) {
    const dx = me.x - g.position.x, dz = me.z - g.position.z, d = Math.hypot(dx, dz);
    if (d < 12) g.rotation.y = Math.atan2(dx, dz);
    if (S.cat === 2) { if (d > 40) g.position.set(me.x + Math.sin(me.yaw) * 6, 0.06, me.z + Math.cos(me.yaw) * 6); else if (d > 2.4) { const v = Math.min(d - 2.2, (d > 6 ? 7 : 3.2) * dt); g.position.x += (dx / d) * v; g.position.z += (dz / d) * v; g.position.y = 0.06 + Math.abs(Math.sin(t * 11)) * 0.05; } else g.position.y = 0.06; }
    else if (d > 220) cat = null;
  }
}

let last = performance.now(), T = 0, tick = 0, fps = 60, fpsT = 0;
function frame(now) {
  requestAnimationFrame(frame);
  step(Math.min(0.05, (now - last) / 1000), (now - last) / 1000);
  last = now;
}
function step(dt, real) {
  T += dt;
  U.uTime.value = T;
  // 느린 컴퓨터에서는 해상도를 낮춘다.
  if (real > 0 && real < 0.5) { fps += (1 / real - fps) * 0.03; fpsT += real; }
  if (fpsT > 6 && stage.auto && !document.hidden) { fpsT = 0; if (fps < 40) { if (stage.q > 0.6) { stage.q -= 0.15; resize(); } else stage.mirrorOn = false; } else if (fps > 57 && stage.q < 1 && slow++ > 4) { stage.q = Math.min(1, stage.q + 0.15); slow = 0; resize(); } }

  if (mode === "title") {
    me.yaw = titleYaw + Math.sin(T * 0.05) * 0.3; me.pitch = 0.1;
    if (world.M) world.update(me.x, me.z, 8);
    setSky(5.1, 0);
    if (world.live.size) { phen.set("whale", 1); phen.update(T, dt, { x: me.x, z: me.z, fx: -Math.sin(titleYaw), fz: -Math.cos(titleYaw), sx: me.x, sz: me.z }, () => 0.12 + ((T * 0.011) % 0.76), 1); }
  } else if (S) {
    move(dt);
    if (mode === "street" || mode === "room") { if (!panel && !talk) stats(dt); if (mode !== "busy") runDay(dt); }
    setSky(S.hour, moonAmt()); U.uDay.value = S.day * 24 + S.hour;
    U.uFollow.value += ((active.follow ? 1 : 0) - U.uFollow.value) * Math.min(1, dt);
    if (mode === "street") {
      const ahead = driving ? Math.sign(car.v) * Math.min(70, Math.abs(car.v) * 3) : 0, fa = driving ? car.f : [0, 0]; world.eye = me; world.keep = phys.held?.cell; world.update(me.x + fa[0] * ahead, me.z + fa[1] * ahead, driving ? 6 : 4);
      people(dt, T); tale.update(dt, T);
      phones(dt);
      phen.update(T, dt, { x: me.x, z: me.z, fx: -Math.sin(me.yaw), fz: -Math.cos(me.yaw), sx: Math.round(me.x / 40) * 40, sz: Math.round(me.z / 40) * 40 }, id => active[id]?.q ?? 0, U.uNight.value);
      if (active.whale && Math.random() < dt / 11) sound.whale();
      if (active.boom && Math.random() < dt / 2.2) sound.boom();
      target = panel || talk ? null : findTarget(streetActs());
    } else if (mode === "room") {
      room.tick(T, dt, U.uHor.value);
      target = panel || talk ? null : findTarget(room.act);
    } else target = null;
    if (++tick % 12 === 0) {
      const outside = mode === "street";
      soft = outside && !driving && world.green(me.x, me.z); wet = outside && (phen.tideLevel > 0.4 || world.onWater(me.x, me.z));
      ui.stats(S);
      ui.time(clock(S.hour), S.day + 1);
      if (outside && tick % 36 === 0) { const p = world.placeName(me.x, me.z); ui.street = p.street || p.name; ui.where(p.street || p.name || S.place.name, p.street ? p.name : ""); }
      const near = outside && world.cellsNear(me.x, me.z, 8).some(c => c.act.some(a => a.kind === "vending" && Math.hypot(a.x - me.x, a.z - me.z) < 6));
      const k = (tick / 12) & 7; seaD[k] = outside ? world.seaToward(me.x, me.z, Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)) : 200;
      const h = S.hour % 24, still = outside && !active.snow && phen.tideLevel < 0.2, sea = Math.max(0, 1 - Math.min(...seaD) / 135);
      sound.mix({ sea: sea * sea, night: still ? (h > 18.6 || h < 4.6 ? 1 : 0) * (1 - sea * 0.8) : room ? 0.06 : 0, morn: still && h > 5.2 && h < 9.5 ? 1 : 0, wind: outside ? 0.055 : 0.01, water: wet ? 0.05 : room?.type === "pool" ? 0.045 : 0, hum: near ? 0.5 : room && ["store", "mart"].includes(room.type) ? 0.35 : 0.04 });
      const b = U.uBase.value; S.bases.forEach((q, i) => b.setComponent(i, q.seed)); for (let i = S.bases.length; i < 4; i++) b.setComponent(i, -1);
    }
    digStep(dt); if (!digging) ui.prompt(target && !shooting && !talk ? `<kbd>E</kbd> ${label(target)}` : "");
  }

  if (facing && !driving) { const p = facing.eyes(), dx = p.x - me.x, dz = p.z - me.z, k = Math.min(1, dt * 3.2); let a = Math.atan2(-dx, -dz) - me.yaw; a = Math.atan2(Math.sin(a), Math.cos(a)); me.yaw += a * k; me.pitch += (Math.atan2(p.y - 0.06 - me.eye, Math.hypot(dx, dz)) - me.pitch) * k; }
  const fov = shooting ? 40 : facing && !driving ? 42 : driving ? 64 + Math.min(8, Math.abs(car.v) * 0.3) : me.bike ? 70 : 62 + body.run * 4;
  if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
  const eye = (me.bike ? 1.75 : me.eye) + (room?.wet ? -0.1 : 0);
  if (driving) car.view(cam, dt, T, { clock: S ? clock(S.hour) : "", night: U.uNight.value > 0.4, goal: navTo, street: ui.street, oneHand: !!body.act || body.smoking });
  else {
    const amp = me.bike ? 0 : 0.022 + body.run * 0.03; cam.position.set(me.x + Math.cos(me.yaw) * Math.sin(me.bob * 2.2) * amp * 0.5, eye + body.lift + Math.sin(me.bob * 4.4) * amp, me.z - Math.sin(me.yaw) * Math.sin(me.bob * 2.2) * amp * 0.5);
    cam.rotation.set(me.pitch - body.dip * 0.25, me.yaw, Math.sin(me.bob * 2.2) * (0.003 + body.run * 0.006) - (me.bike ? (lean += (clamp((me.yaw - yaw0) / Math.max(dt, 0.004), -2, 2) * 0.05 - lean) * Math.min(1, dt * 4)) : (lean = 0)));
  }
  turn = clamp((me.yaw - yaw0) / Math.max(dt, 0.004), -2, 2); yaw0 = me.yaw;
  if (shift) { shift.t += dt / 0.55; if (shift.t >= 1) shift = null; else { const k = shift.t * shift.t * (3 - 2 * shift.t); cam.position.lerpVectors(shift.p, cam.position, k); cam.quaternion.copy(shift.q.clone().slerp(cam.quaternion, k)); } }
  Folk.tick(dt, cam, mode === "street"); if (S) hand(dt); document.body.classList.toggle("driving", driving);
  U.uPlayer.value.set(me.x, 0, me.z);
  ground.position.set(me.x, -0.06, me.z);
  draw();
}
let moonUp = 0, lean = 0, yaw0 = 0, turn = 0, tw = 0, navTo = null, navT = 0;
const P3 = new THREE.Vector3();
/** 손과 숨, 갈 곳 표시, 손전등 */
function hand(dt) {
  const v = Math.hypot(me.vx, me.vz), on = (mode === "street" || mode === "room") && !shooting && !cam.userData.bare; if (body.g.parent !== view) view.add(body.g); tw += ((me.bike ? turn * 0.12 : 0) - tw) * Math.min(1, dt * 6);
  body.update(dt, T, { v, run: held("ShiftLeft", "ShiftRight"), bob: me.bob, mode: driving ? "drive" : me.bike ? "bike" : "walk", turn: tw, cam, land: () => sound.foot(mode === "room" ? "tile" : wet) }); body.g.visible = on && !(driving && car.far); if (body.low > 0.02 && (driving || me.bike)) body.crouch = false;
  if (puffs.o.parent !== view) view.add(puffs.o); body.puff(puffs, dt, { on: mode === "street" && !driving && !shooting && !facing && (S.hour < 9 || S.hour > 18.5), cam, v });
  if (!(driving ? car.beam() : body.beam(cam, body.light && mode !== "busy"))) K.uBeamK.value.x = 0; vices(dt); puffs.update(dt, T, cam);
  const dl = body.air ? body.y : 0; if (driving && !car.far && car.cab) { if (self.g.parent !== car.cab.g) car.cab.g.add(self.g); self.g.rotation.set(0, Math.PI, 0); } else if (self.g.parent !== view) view.add(self.g);
  self.update(dt, T, { x: me.x, y: dl, z: me.z, yaw: me.yaw, pitch: me.pitch, vx: me.vx, vz: me.vz, bob: me.bob, low: body.low, air: body.air, sit: driving, show: (mode === "street" || mode === "room") && !me.bike && !(driving && car.far) && !cam.userData.bare }); if (driving && !car.far) self.g.position.set(0, -car.cab.seat.ey + 0.02, 0.1);
  K.uCab.value = driving && !car.far ? (0.04 + 0.34 * U.uNight.value) * (car.type === "truck" ? 1.5 : 1) : 0; if (driving) tyres(dt);
  const ph = phys.held, lk = MV.set(0, -0.1, -1).applyQuaternion(cam.quaternion); body.carry = !!ph; if (ph && (driving || me.bike || room || (body.act && body.act.name !== "pick") || body.smoking)) phys.drop(); phys.update(dt, { x: me.x, y: dl, z: me.z, yaw: me.yaw, walk: mode === "street" && !me.bike, driving, car, hx: cam.position.x + lk.x * 0.62, hy: Math.max(0.35, cam.position.y - 0.36 + lk.y * 0.4), hz: cam.position.z + lk.z * 0.62 }); if (phys.hitCar > 2 && driving) car.shake = Math.max(car.shake, Math.min(0.5, phys.hitCar / 60));
  if ((navT -= dt) < 0) { navT = 0.3; const g = mode === "street" ? tale.goal() : null; navTo = g && !g.none ? g : null; }
  if (!navTo || mode !== "street" || shooting || panel || talk) ui.mark(null); else { const d = Math.hypot(navTo.x - me.x, navTo.z - me.z); if (d < 5) ui.mark(null); else { P3.set(navTo.x, Math.min(9, 1.9 + d * 0.016), navTo.z); cam.updateMatrixWorld(); P3.project(cam); let x = P3.x, y = P3.y, edge = false; if (P3.z > 1) { x = -x; y = -1; const k = Math.max(Math.abs(x), 0.001); x = (x / k) * Math.max(Math.abs(x), 0.93); } if (Math.abs(x) > 0.93 || y < -0.8 || y > 0.86) { edge = true; x = clamp(x, -0.93, 0.93); y = clamp(y, -0.2, 0.5); } ui.mark({ x: x / 2 + 0.5, y: 0.5 - y / 2, d, edge }); } }
}
function draw() {
  const inside = view === inScene && room, follow = U.uFollow.value;
  K.uIn.value = inside ? 1 : 0; K.uCaus.value = (inside && room.caus) || 0; K.uMirrorY.value = room?.water && inside ? room.water.position.y : 0;
  if (inside) {
    U.uFollow.value = 0; U.uDens.value = room.haze ? room.haze[1] : 0.0004; if (room.haze) U.uHor.value.set(room.haze[0]);
    inLamps.use(); if (roomHour < -1 || room.dirty) { room.dirty = false; inLamps.set(room.lamps, 0, 0); room.sun.l.shadow.needsUpdate = true; }
    if (Math.abs(S.hour - roomHour) > (room.shafts ? 0.35 : 99)) { const first = roomHour < -1; roomHour = S.hour; room.light2(S.hour); if (first || room.shafts) room.bake(renderer, inScene); }
  } else { world.lamps.use(); moonUp += ((active.shadow && S ? 1 : 0) - moonUp) * 0.02; sunNow(sun, me.x, me.z, moonUp, phen.shDir); stage.env.update(scene, U.uHour.value + U.uMoon2.value); scene.environmentIntensity = lerp(1.3 - 0.22 * noon.v, 1.7, U.uNight.value); }
  K.uLampK.value = inside ? 1 : U.uNight.value;
  const n = U.uNight.value;
  fx.uExp.value = inside ? room.exp : lerp(1.22, 1.55, n);
  fx.uSat.value = 1 - dim * 0.6; fx.uVig.value = 0.3 + dim * 0.9; fx.uCon.value = inside ? 1.06 : 1.06 + 0.07 * noon.v;
  const P = stage.post, sl = inside ? room.sun.l : sun.l; P.light = { light: sl, dir: LD.copy(sl.position).sub(sl.target.position).normalize(), k: inside ? 0.25 : Math.min(0.55, sl.intensity * 0.16) };
  P.f.uKey.value = inside ? -1.9 : lerp(-1.55, -3.05, U.uNight.value); lens(P.look, inside); stage.render(view, cam, T); U.uFollow.value = follow;
}

/** 초점, 움직임 번짐, 공기의 짙기를 그때그때 고른다 */
const LD = new THREE.Vector3(); let lensT = 0;
const rigM = new THREE.Matrix4();
function lens(L, inside) {
  const dt = Math.min(0.1, T - lensT), k = Math.min(1, dt * 4); lensT = T; let dof = 0, focus = L.focus, near = 0;
  if (facing && !driving) { dof = 11; focus = Math.hypot(facing.eyes().x - cam.position.x, facing.eyes().z - cam.position.z); near = 0.4; } else if (shooting) { dof = 5; focus = 6; }
  L.dof += (dof - L.dof) * k; if (dof) L.focus += (focus - L.focus) * (L.dof < 1 ? 1 : k); L.near = near;
  L.blur = mode === "title" || opts.gfx === "low" ? 0 : driving ? (car.far ? 0 : 0.85) : 0.4; L.nearCut = driving ? 2.7 : 0.9; L.far = driving && car.far ? car.s.half + 0.35 : 0; L.rig = driving ? rigM.makeRotationY(car.h).setPosition(car.x, 0, car.z) : null;
  L.air = inside ? (room.haze ? 0.02 : 0.008) : 0.016 + 0.016 * U.uNight.value - 0.0105 * noon.v;
}
let titleYaw = 0, ready = false;
async function boot() {
  resize();
  ui.start(PLACES, load(), {
    pick: p => begin(p),
    resume: () => begin(null, load()),
  });
  ui.load(0);
  const p = PLACES[0]; world.setRegion(p.lat, p.lon); world.loadTile(Math.floor(world.ox), Math.floor(world.oy)); setSky(5.1, 0); stage.env.update(scene, 5.1); stage.early(scene, cam, CITYMATS);
  await Promise.all([stage.load(v => ui.load(v * 0.3)), document.fonts?.load('700 20px "Gothic A1"', "가").catch(() => {})]);
  Folk.fx = folkFx; phen.folk = folk; phen.crowd.make = (i, k) => new Stand(i, k); onFolk(async (o, d) => { renderer.initTexture(d.hard.map); await renderer.compileAsync(o, cam, scene); });
  body.load(); setTimeout(() => { phys.load(); self.load(async (o, d) => { renderer.initTexture(d.hard.map); await renderer.compileAsync(o, cam, scene); }).catch(e => console.warn(e)); }, 300); warmPeople(); const saved0 = load(); if (saved0?.fin != null) readyCrowd();
  await Promise.race([waitWorld(12000), wait(12000)]); const bar = setInterval(() => ui.load(0.35 + stage.built * 0.6), 120);
  const r = world.startPoint(0, 0); if (r) { me.x = r.x; me.z = r.z; titleYaw = r.yaw; phen.anchor = {}; }
  cam.position.set(me.x, 1.6, me.z); setSky(5.1, 0); stage.env.update(scene, 5.1); await stage.warm(scene, cam, THINGS.map(thing));
  clearInterval(bar); ready = true; ui.load(1); requestAnimationFrame(frame);
  roomsReady = warmRooms().catch(() => {});
}
/** 시작 화면이 떠 있는 동안 건물 안을 그릴 준비를 해 둔다. 처음 문을 열 때 멎지 않는다. */
let roomsReady = null;
async function warmRooms() {
  await wait(400); const made = [];
  for (const t of ["store", "sauna", "pool"]) {
    if (room) return; const R = makeInterior(t, `warm-${t}`, null, ""), g = new THREE.Group(); g.add(R.group); if (t === "store") g.add(...THINGS.map(thing)); inScene.add(g); R.light2(10); made.push([R, g]);
    await stage.compile(inScene, cam); if (room) return;
    if (t === "store") { R.bake(renderer, inScene, 1); await stage.compile(inScene, cam); if (room) return; }
    const old = renderer.getRenderTarget(); renderer.setRenderTarget(stage.post.main); renderer.render(inScene, cam); renderer.setRenderTarget(old); inScene.remove(g); await wait(60);
  }
}
boot.done = new Promise(r => { const t = setInterval(() => ready && (clearInterval(t), r()), 60); });
boot();

// 자동 시험에서 쓰는 통로
window.__game = { body, puffs, phys, self, skids, kick, throwIt, use, ITEMS, get drunk() { return drunk; }, set drunk(v) { drunk = v; }, get nowCar() { return car; }, tale, getIn, getOut, radio, get car() { return car; }, get driving() { return driving; }, get digging() { return digging; }, get talking() { return !!talk; }, set panelOff(v) { void v; close(); }, sound, cam, stage, scene, K, U, me, world, phen, ui, keys, step, get S() { return S; }, get mode() { return mode; }, get room() { return room; }, get target() { return target; }, interact, enter, leave, shoot, begin, PLACES, renderer, setHour(h, d) { S.hour = h; if (d != null) S.day = d; } };
