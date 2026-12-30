import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { World, TYPE_NAME } from "./world.js";
import { U, groundMat } from "./materials.js";
import { buildAtlas } from "./signs.js";
import { makeSky, setSky, clock } from "./sky.js";
import { makeInterior, decorate } from "./interior.js";
import { Phenomena, personMesh, catMesh } from "./phenomena.js";
import { ITEMS, lootTable } from "./items.js";
import { PLACES, PHENOMENA, dayPlan, PHONE_LINES, NPCS, VEND } from "./story.js";
import { Sound } from "./audio.js";
import { clamp, hash, rng, lerp } from "./util.js";
import { buildUI } from "./ui.js";

/** 게임 한 시간이 실제 몇 초인지. 하루가 20분이다. */
const HOUR = 50;
const SAVE = "empty-dawn-v1";
const $ = s => document.querySelector(s);

const canvas = $("#c");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
const scene = new THREE.Scene();
const inScene = new THREE.Scene();
const cam = new THREE.PerspectiveCamera(68, 1, 0.12, 900);
cam.rotation.order = "YXZ";
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
const pass = new RenderPass(scene, cam);
const bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.5, 0.75, 0.86);
const film = new ShaderPass({
  uniforms: { tDiffuse: { value: null }, uT: { value: 0 }, uDim: { value: 0 }, uLid: { value: 0 } },
  vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uT,uDim,uLid;varying vec2 v;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uT)*43758.5453);}
void main(){vec2 q=v-.5;float r=dot(q,q);vec2 o=q*r*.0055;
 vec3 c=vec3(texture2D(tDiffuse,v+o).r,texture2D(tDiffuse,v).g,texture2D(tDiffuse,v-o).b);
 c*=1.-r*(.75+uDim*1.7);c=mix(c,vec3(dot(c,vec3(.3,.59,.11))),uDim*.5);
 c+=(h(v*917.)-.5)*.032;
 float lid=smoothstep(uLid*.56,uLid*.56-.16,.5-abs(q.y)-.02*cos(q.x*3.))*step(.001,uLid);c*=1.-lid;
 gl_FragColor=vec4(c,1.);}`,
});
composer.addPass(pass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(film);

const sky = makeSky();
scene.add(sky);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-Math.PI / 2), groundMat);
ground.renderOrder = -5;
scene.add(ground);
const world = new World(scene);
const phen = new Phenomena(scene, world);
const sound = new Sound();
const ui = buildUI($("#ui"));

const me = { x: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, bob: 0, bike: false, eye: 1.62 };
let S = null;
let mode = "title"; // title | street | room | busy
let room = null, panel = null, shooting = false, npc = null, cat = null, talk = null;
const keys = new Set();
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
  try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { ui.toast("브라우저 저장 공간이 가득 차 기록을 남기지 못했습니다."); }
}
const load = () => { try { const s = JSON.parse(localStorage.getItem(SAVE)); return s?.v === 1 && s.pos ? s : null; } catch { return null; } };

function resize() {
  const w = innerWidth, h = innerHeight, r = Math.min(devicePixelRatio, 1.5) * quality;
  renderer.setPixelRatio(r);
  renderer.setSize(w, h, false);
  composer.setPixelRatio(r);
  composer.setSize(w, h);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
let quality = 1;
addEventListener("resize", resize);

const say = async (lines, who = "") => { for (const l of lines) await ui.say(l, who); ui.say(""); };
const tip = (id, text) => { if (S.tips[id]) return; S.tips[id] = 1; ui.toast(text, 6500); };

async function waitWorld(ms = 25000) {
  const end = performance.now() + ms;
  while (performance.now() < end) {
    const left = world.update(me.x, me.z, 3);
    if (!left) return true;
    if (world.live.size > 8 && performance.now() > end - ms + 9000) return true;
    await new Promise(r => setTimeout(r, 16));
  }
  return world.live.size > 0;
}

/** 새 지역으로 옮긴다. */
async function goRegion(lat, lon, yaw) {
  world.setRegion(lat, lon);
  phen.clear();
  if (npc) { scene.remove(npc.mesh); npc = null; }
  if (cat && S?.cat !== 2) { cat = null; phen.cat.visible = false; }
  Object.assign(me, { x: 0, z: 0, bike: false });
  if (!(await waitWorld())) throw world.error || new Error("지도를 받지 못했습니다.");
  const p = yaw == null ? world.startPoint(0, 0) : world.roadPoint(0, 0, 0, 30, 0);
  if (p) { me.x = p.x; me.z = p.z; if (yaw == null) me.yaw = p.yaw; }
  if (yaw != null) me.yaw = yaw;
  me.pitch = 0;
  await waitWorld(6000);
}

async function begin(place, saved) {
  if (mode !== "title") return;
  mode = "busy";
  sound.start();
  S = saved || fresh(place);
  ui.title(false);
  await ui.black(true, saved ? "" : "지도를 펼치는 중");
  try {
    if (saved) await goRegion(saved.pos.lat, saved.pos.lon, saved.pos.yaw);
    else await goRegion(place.lat, place.lon);
  } catch (e) {
    mode = "title";
    ui.black(false);
    ui.title(true);
    return ui.titleMessage(`${e.message} 인터넷 연결을 확인하고 다시 골라 주세요.`);
  }
  if (!saved) {
    await ui.black(true, "어느 새벽,<br>사람들이 거의 다 사라졌습니다.");
    await wait(3400);
    await ui.black(true, "불은 켜 두고 갔습니다.");
    await wait(2400);
  }
  film.uniforms.uLid.value = 1;
  mode = "street";
  lock();
  ui.black(false);
  ui.hud(true);
  lids(1, 0, saved ? 1200 : 3600);
  if (!saved) setTimeout(() => ui.toast("<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> 걷기 · 마우스로 둘러보기", 7000), 1800);
}
const wait = ms => new Promise(r => setTimeout(r, ms));
function lids(a, b, ms) {
  const t0 = performance.now();
  return new Promise(done => {
    const f = () => { const t = clamp((performance.now() - t0) / ms, 0, 1); film.uniforms.uLid.value = lerp(a, b, t * t * (3 - 2 * t)); t < 1 ? requestAnimationFrame(f) : done(); };
    f();
  });
}
function lock() { try { const p = canvas.requestPointerLock?.(); p?.catch?.(() => {}); } catch { /* 창이 뒤에 있으면 잠글 수 없다 */ } }

/* ---------- 하루와 재난문자 ---------- */
function planNow() {
  const out = [];
  for (const d of [S.day - 1, S.day]) {
    if (d < 0) continue;
    const plan = dayPlan(d, rng(`${S.place.id || S.place.name}-${d}`)), h = S.hour + (S.day - d) * 24;
    plan.forEach((e, i) => out.push({ ...e, h, key: `${d}.${i}` }));
  }
  return out;
}
let active = {};
function runDay() {
  const now = {};
  for (const e of planNow()) {
    if (e.alert && e.h >= e.at && !S.alerts[e.key]) {
      S.alerts[e.key] = 1;
      // 자는 동안 지나간 문자는 가장 최근 것만 울린다.
      if (e.h - e.at < 3) { ui.alert(e.alert, clock(S.hour)); sound.alert(); }
    }
    if (e.id && e.h >= e.from && e.h < e.to) now[e.id] = { q: (e.h - e.from) / (e.to - e.from), last: e.key === "2.3" };
  }
  for (const id of new Set([...Object.keys(active), ...Object.keys(now)])) if (id !== "moon2") phen.set(id, now[id] ? (now[id].last ? 2 : 1) : 0);
  active = now;
}
const moonAmt = () => { const m = active.moon2; return m ? Math.min(1, m.q * 12, (1 - m.q) * 12) : 0; };

function passTime(h) {
  S.hour += h;
  while (S.hour >= 24) { S.hour -= 24; S.day++; }
}

/* ---------- 거리 ---------- */
function streetActs() {
  const out = [];
  for (const c of world.cellsNear(me.x, me.z, 12)) for (const a of c.act) if (Math.abs(a.x - me.x) < 6 && Math.abs(a.z - me.z) < 6) out.push(a);
  if (phen.door.visible) out.push({ kind: "gate", x: phen.door.position.x, z: phen.door.position.z, r: 2.4 });
  if (phen.busState?.here) out.push({ kind: "board", x: phen.bus.position.x, z: phen.bus.position.z, r: 6 });
  if (npc) out.push({ kind: "npc", x: npc.mesh.position.x, z: npc.mesh.position.z, r: 2.6 });
  if (cat?.shown) out.push({ kind: "cat", x: phen.cat.position.x, z: phen.cat.position.z, r: 2.2 });
  return out;
}
const isBase = id => S.bases.find(b => b.id === id);
function label(a) {
  switch (a.kind) {
    case "door": return isBase(a.b.id) ? `${TYPE_NAME[a.b.type]} · 내 거점에 들어가기` : `${TYPE_NAME[a.b.type]}에 들어가기`;
    case "stop": return phen.busState ? "" : "버스 기다리기";
    case "board": return "버스 타기";
    case "vending": return "자판기 눌러 보기";
    case "phone": return ringing(a) ? "전화 받기" : "수화기 들어 보기";
    case "bike": return me.bike ? "" : "자전거 타기";
    case "subway": return `${a.name ? `${a.name} ` : ""}지하철역으로 내려가기`;
    case "gate": return "문 열어 보기";
    case "npc": return `${npc.def.who}에게 말 걸기`;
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
    if (d > a.r) continue;
    const dot = d < 0.5 ? 1 : (dx * fx + dz * fz) / d;
    if (dot < 0.25) continue;
    const s = d * (1.6 - dot);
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

function give(k) {
  if (S.bag.length >= 16) { ui.toast("가방이 가득 찼습니다. <kbd>Tab</kbd>으로 정리하세요."); return false; }
  S.bag.push(k);
  sound.pick();
  const it = ITEMS[k];
  ui.toast(`<b>${it.name}</b> · ${it.note}`, 4200);
  if (it.decor) tip("decor", "거점에 놓을 수 있는 물건입니다. 마음에 드는 건물 안에서 <kbd>B</kbd>를 눌러 보세요.");
  else if (it.full || it.warm) tip("bag", "<kbd>Tab</kbd>을 눌러 가방에서 먹거나 쓸 수 있습니다.");
  return true;
}

async function interact() {
  const a = target;
  if (!a || talk) return;
  switch (a.kind) {
    case "door": return enter(a.b.type, a.b.id, a.b, { x: a.x, z: a.z, yaw: Math.atan2(-a.nx, -a.nz) });
    case "subway": return enter("subway", `sub${a.name}`, null, { x: a.x, z: a.z, yaw: Math.atan2(-a.nx, -a.nz) }, a.name ? `${a.name}` : "지하철역");
    case "gate": return enter("pool", "pool", null, { x: a.x + Math.sin(phen.door.rotation.y) * 1.2, z: a.z + Math.cos(phen.door.rotation.y) * 1.2, yaw: me.yaw + Math.PI }, "수영장");
    case "exit": return leave();
    case "stop": phen.callBus(a); ui.toast("멀리서 불빛이 하나 다가옵니다."); return;
    case "board": case "train": return travel(a.kind);
    case "bike": me.bike = true; ui.toast("<kbd>R</kbd>을 누르면 자전거에서 내립니다."); return;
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
      if (!n.done) { await say(n.def.lines, n.def.who); give(n.def.gift); n.done = true; S.npc++; } else await say([n.def.lines[n.def.lines.length - 1]], n.def.who);
      talk = null;
      return;
    }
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
      const r = rng(`${room.id}-${a.i}`), t = lootTable(room.type), k = r.pick(t);
      if (r() < 0.12) { l.push(a.i); return ui.toast(r.pick(["비어 있다. 방금까지 누가 쓴 것처럼 따뜻하다.", "메모만 한 장. “다녀올게.”", "아무것도 없다. 대신 노랫소리가 났다."])); }
      if (give(k)) { l.push(a.i); if (ITEMS[k].odd && !S.odd.includes(k)) S.odd.push(k); }
      return;
    }
    case "sleep": return openSleep();
  }
}

/* ---------- 건물 안 ---------- */
async function enter(type, id, b, back, name) {
  if (mode !== "street") return;
  mode = "busy";
  sound.door();
  await ui.black(true);
  me.bike = false;
  room = makeInterior(type, id, b, name || TYPE_NAME[type]);
  room.id = id;
  room.back = back;
  while (inScene.children.length) inScene.remove(inScene.children[0]);
  inScene.add(room.group);
  const f = new THREE.Color(room.fog);
  inScene.fog = new THREE.FogExp2(f, room.fogDens);
  inScene.background = f;
  const base = isBase(id);
  if (base) decorate(room, base.decor);
  if (S.cat === 2 && room.slots.length) { const c = catMesh(); c.material = room.group.children.find(m => m.isMesh)?.material || c.material; c.position.set(room.slots[2][0] + 0.7, 0, room.slots[2][1]); room.group.add(c); }
  me.x = room.door.x; me.z = room.door.z;
  // 문에서 방 안쪽을 보고 선다.
  const b2 = room.bounds, dx = me.x > b2.x1 - 0.6 ? -1 : me.x < b2.x0 + 0.6 ? 1 : 0, dz = dx ? 0 : me.z > 0 ? -1 : 1;
  me.x += dx * 1.1; me.z += dz * 1.1; me.yaw = Math.atan2(-dx, -dz); me.pitch = 0;
  pass.scene = inScene;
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
  pass.scene = scene;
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
    if (room) { room.dispose(); room = null; pass.scene = scene; }
    passTime(1.5);
    const old = me.yaw;
    try { await Promise.all([goRegion(p.lat, p.lon), wait(2600)]); } catch (e) { ui.toast(e.message); me.yaw = old; }
    mode = "street";
    ui.black(false);
    save();
  });
  open("travel");
}
let photoHint = null;

/* ---------- 사진 ---------- */
function shoot() {
  sound.shutter();
  const got = mode === "room" ? (room.type === "pool" ? ["pool"] : []) : phen.inShot(cam, moonAmt());
  if (mode === "street") for (const c of world.cellsNear(me.x, me.z, 20)) for (const a of c.act) if (a.kind === "phone" && ringing(a)) {
    const v = new THREE.Vector3(a.x, 1.3, a.z);
    if (v.distanceTo(cam.position) < 14 && (v.project(cam), v.z < 1 && Math.abs(v.x) < 0.9 && Math.abs(v.y) < 0.95)) got.push("phone");
  }
  composer.render();
  const w = 640, h = 400, c = document.createElement("canvas");
  c.width = w; c.height = h;
  const sw = canvas.width, sh = canvas.height, k = Math.max(w / sw, h / sh);
  c.getContext("2d").drawImage(canvas, (w - sw * k) / 2, (h - sh * k) / 2, sw * k, sh * k);
  const url = c.toDataURL("image/jpeg", 0.8);
  ui.flash();
  const news = got.filter(id => !S.found[id]);
  const place = `${S.place.name} · ${S.day + 1}일째 ${clock(S.hour)}`;
  for (const id of got) S.found[id] = { img: url, place, day: S.found[id]?.day ?? S.day };
  const free = got.length ? null : url;
  if (free) S.free = [{ img: free, place }, ...(S.free || [])].slice(0, 6);
  if (news.length) { ui.toast(`<b>${PHENOMENA[news[0]].name}</b> · ${PHENOMENA[news[0]].text}`, 7000); tip("album", "찍은 것은 <kbd>J</kbd> 기록장에 남습니다."); }
  else ui.toast(got.length ? "사진을 새로 바꿔 두었습니다." : "평범한 사진 한 장.", 2200);
  save();
}

/* ---------- 창 ---------- */
function open(id) { panel = id; ui.open(id); document.exitPointerLock?.(); keys.clear(); shooting = false; ui.finder(false); }
function close() { if (!panel) return; panel = null; ui.open(null); if (mode !== "title") lock(); }
ui.onClose(close);
function openBag() {
  ui.bag(S, ITEMS, {
    use(i) {
      const k = S.bag[i], it = ITEMS[k];
      S.full = Math.min(100, S.full + (it.full || 0)); S.warm = Math.min(100, S.warm + (it.warm || 0)); S.rest = Math.min(100, S.rest + (it.rest || 0));
      S.bag.splice(i, 1); sound.pick(); openBag(); save();
    },
    drop(i) { S.bag.splice(i, 1); openBag(); save(); },
  });
  open("bag");
}

addEventListener("keydown", e => {
  if (mode === "title" || e.target.tagName === "INPUT") return;
  if (["Tab", "Space"].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  if (e.code === "Escape" || (panel && ["Tab", "KeyJ", "KeyM", "KeyB", "KeyE"].includes(e.code))) { if (shooting) { shooting = false; ui.finder(false); } return close(); }
  if (talk && (e.code === "KeyE" || e.code === "Space")) return ui.next();
  if (panel || (mode !== "street" && mode !== "room")) return;
  if (e.code === "KeyE") interact();
  if (e.code === "KeyF") { shooting = !shooting; ui.finder(shooting); }
  if (e.code === "Space" && shooting) shoot();
  if (e.code === "Tab") openBag();
  if (e.code === "KeyJ") { ui.album(PHENOMENA, S, ITEMS); open("album"); }
  if (e.code === "KeyM" && mode === "street") { ui.map(world, me, S); open("map"); }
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
  if (shooting) shoot();
});
addEventListener("mouseup", () => (drag = false));
addEventListener("mousemove", e => {
  if (panel || mode === "title" || (document.pointerLockElement !== canvas && !drag)) return;
  const k = shooting ? 0.0011 : 0.0021;
  me.yaw -= clamp(e.movementX, -120, 120) * k;
  me.pitch = clamp(me.pitch - clamp(e.movementY, -120, 120) * k, -1.45, 1.5);
});
addEventListener("visibilitychange", () => document.hidden && save());
addEventListener("pagehide", save);

/* ---------- 매 화면 ---------- */
let foot = 0;
function move(dt) {
  if (panel || talk || (mode !== "street" && mode !== "room")) { me.vx *= 0.8; me.vz *= 0.8; return; }
  const f = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
  const r = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
  const run = keys.has("ShiftLeft") || keys.has("ShiftRight");
  const tired = Math.min(S.full, S.warm, S.rest) < 12 ? 0.7 : 1;
  const sp = (shooting ? 1.3 : me.bike ? (run ? 11 : 7.5) : mode === "room" ? (run ? 3.8 : 2.5) : run ? 6.2 : 3.3) * tired * (phen.tideLevel > 0.5 && mode === "street" ? 0.8 : 1);
  const l = Math.hypot(f, r) || 1, s = Math.sin(me.yaw), c = Math.cos(me.yaw);
  const tx = ((-s * f + c * r) / l) * sp * (f || r ? 1 : 0), tz = ((-c * f - s * r) / l) * sp * (f || r ? 1 : 0);
  const k = 1 - Math.exp(-dt * (me.bike ? 2.2 : 9));
  me.vx += (tx - me.vx) * k; me.vz += (tz - me.vz) * k;
  const n = Math.max(1, Math.ceil((Math.hypot(me.vx, me.vz) * dt) / 0.25));
  for (let i = 0; i < n; i++) { me.x += (me.vx * dt) / n; me.z += (me.vz * dt) / n; mode === "room" ? room.collide(me) : world.collide(me); }
  const v = Math.hypot(me.vx, me.vz);
  if (!me.bike) { me.bob += v * dt; foot += v * dt; if (foot > (run ? 1.9 : 1.35)) { foot = 0; sound.foot(mode === "room" ? room.wet : wet); } }
}
let wet = false, slow = 0;

function stats(dt) {
  const h = dt / HOUR;
  passTime(h);
  S.full = Math.max(0, S.full - h * 3.4);
  S.rest = Math.max(0, S.rest - h * 3.6 * (keys.has("ShiftLeft") && !me.bike ? 1.6 : 1));
  if (mode === "room") S.warm = Math.min(100, S.warm + h * (room.warm ? 85 : 26));
  else { const n = U.uNight.value; S.warm = clamp(S.warm + h * (n > 0.5 ? -7 : S.hour > 9 && S.hour < 17 ? 3 : -2.5), 0, 100); }
  const m = Math.min(S.full, S.warm, S.rest);
  film.uniforms.uDim.value += ((m < 14 ? 1 - m / 14 : 0) - film.uniforms.uDim.value) * Math.min(1, dt);
  if (m <= 0) faint();
  if (m < 20) tip("low", S.warm === m ? "몸이 식고 있습니다. 불 켜진 건물에 들어가면 따뜻해집니다." : S.full === m ? "배가 고픕니다. 편의점 불빛을 찾아보세요." : "졸립니다. 건물 안에서 누울 곳을 찾아보세요.");
}

function people(dt, t) {
  if (!npc && S.day + S.hour / 24 > 0.27) {
    const spots = [];
    for (const c of world.cellsNear(me.x, me.z, 150)) for (const a of c.act) if (a.kind === "stop") spots.push(a);
    const s = spots.map(a => ({ a, d: Math.hypot(a.x - me.x, a.z - me.z) })).filter(q => q.d > 45 && q.d < 190).sort((a, b) => a.d - b.d)[0];
    const r = s ? { x: s.a.x - s.a.nx * 0.1 + s.a.ux * 0.9, z: s.a.z - s.a.nz * 0.1 + s.a.uz * 0.9 } : world.roadPoint(me.x, me.z, 60, 150, 0.4);
    if (r) { const def = NPCS[S.npc % NPCS.length]; const mesh = personMesh(def.coat, def.who.includes("아이")); mesh.position.set(r.x, 0.05, r.z); scene.add(mesh); npc = { def, mesh, done: false }; }
  }
  if (npc) {
    const p = npc.mesh.position, d = Math.hypot(p.x - me.x, p.z - me.z);
    if (d < 9) { const w = Math.atan2(me.x - p.x, me.z - p.z); let k = w - npc.mesh.rotation.y; k = Math.atan2(Math.sin(k), Math.cos(k)); npc.mesh.rotation.y += k * Math.min(1, dt * 2); }
    npc.mesh.scale.y = 1 + Math.sin(t * 1.4) * 0.006;
    if (d > 240 || (npc.done && d > 70)) { scene.remove(npc.mesh); npc.mesh.geometry.dispose(); npc = null; }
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
  film.uniforms.uT.value = T % 10;
  // 느린 컴퓨터에서는 해상도를 낮춘다.
  if (real > 0 && real < 0.5) { fps += (1 / real - fps) * 0.03; fpsT += real; }
  if (fpsT > 6 && !document.hidden) { fpsT = 0; if (fps < 38 && quality > 0.56) { quality -= 0.15; resize(); } else if (fps > 58 && quality < 1 && slow++ > 3) { quality = Math.min(1, quality + 0.15); slow = 0; resize(); } }

  if (mode === "title") {
    me.yaw = titleYaw + Math.sin(T * 0.05) * 0.3; me.pitch = 0.1;
    if (world.M) world.update(me.x, me.z, 2);
    setSky(5.1, 0);
    if (world.live.size) { phen.set("whale", 1); phen.update(T, dt, { x: me.x, z: me.z, fx: -Math.sin(titleYaw), fz: -Math.cos(titleYaw), sx: me.x, sz: me.z }, () => 0.12 + ((T * 0.011) % 0.76), 1); }
  } else if (S) {
    move(dt);
    if (mode === "street" || mode === "room") { if (!panel && !talk) stats(dt); runDay(); }
    setSky(S.hour, moonAmt());
    U.uFollow.value += ((active.follow ? 1 : 0) - U.uFollow.value) * Math.min(1, dt);
    if (mode === "street") {
      world.update(me.x, me.z, 1);
      people(dt, T);
      phones(dt);
      phen.update(T, dt, { x: me.x, z: me.z, fx: -Math.sin(me.yaw), fz: -Math.cos(me.yaw), sx: Math.round(me.x / 40) * 40, sz: Math.round(me.z / 40) * 40 }, id => active[id]?.q ?? 0, U.uNight.value);
      if (active.whale && Math.random() < dt / 11) sound.whale();
      target = panel || talk ? null : findTarget(streetActs());
    } else if (mode === "room") {
      room.tick(T, dt, U.uHor.value);
      target = panel || talk ? null : findTarget(room.act);
    } else target = null;
    if (++tick % 12 === 0) {
      const outside = mode === "street";
      wet = outside && (phen.tideLevel > 0.4 || world.onWater(me.x, me.z));
      ui.stats(S);
      ui.time(clock(S.hour), S.day + 1);
      if (outside && tick % 36 === 0) { const p = world.placeName(me.x, me.z); ui.where(p.street || p.name || S.place.name, p.street ? p.name : ""); }
      const near = outside && world.cellsNear(me.x, me.z, 8).some(c => c.act.some(a => a.kind === "vending" && Math.hypot(a.x - me.x, a.z - me.z) < 6));
      sound.mix({ wind: outside ? 0.04 : 0.008, water: wet ? 0.05 : room?.type === "pool" ? 0.045 : 0, hum: near ? 0.5 : room && ["store", "mart"].includes(room.type) ? 0.35 : 0.04 });
      const b = U.uBase.value; S.bases.forEach((q, i) => b.setComponent(i, q.seed)); for (let i = S.bases.length; i < 4; i++) b.setComponent(i, -1);
    }
    ui.prompt(target && !shooting ? `<kbd>E</kbd> ${label(target)}` : "");
  }

  const fov = shooting ? 44 : me.bike ? 74 : 68;
  if (Math.abs(cam.fov - fov) > 0.1) { cam.fov += (fov - cam.fov) * Math.min(1, dt * 8); cam.updateProjectionMatrix(); }
  const eye = (me.bike ? 1.75 : me.eye) + (room?.wet ? -0.1 : 0);
  cam.position.set(me.x, eye + Math.sin(me.bob * 4.4) * 0.028, me.z);
  cam.rotation.set(me.pitch, me.yaw, Math.sin(me.bob * 2.2) * 0.003);
  U.uPlayer.value.set(me.x, 0, me.z);
  ground.position.set(me.x, 0, me.z);
  bloom.strength = mode === "room" || (mode === "busy" && room) ? 0.24 : 0.46;
  renderer.toneMappingExposure = room ? 1.05 : 1.28;
  composer.render();
}

let titleYaw = 0;
async function boot() {
  resize();
  await buildAtlas();
  ui.start(PLACES, load(), {
    pick: p => begin(p),
    resume: () => begin(null, load()),
    async search(q) {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=kr&limit=5&accept-language=ko&q=${encodeURIComponent(q)}`);
      if (!r.ok) throw new Error("검색 서버가 응답하지 않습니다.");
      return (await r.json()).map(d => ({ id: `s${d.place_id}`, name: d.name || q, lat: +d.lat, lon: +d.lon, line: d.display_name.split(", ").slice(1, 4).join(" ") }));
    },
  });
  requestAnimationFrame(frame);
  const p = PLACES[0];
  world.setRegion(p.lat, p.lon);
  await waitWorld(12000);
  if (mode === "title") { const r = world.startPoint(0, 0); if (r) { me.x = r.x; me.z = r.z; titleYaw = r.yaw; phen.anchor = {}; } }
}
boot();

// 자동 시험에서 쓰는 통로
window.__game = { me, world, phen, ui, keys, step, get S() { return S; }, get mode() { return mode; }, get room() { return room; }, get target() { return target; }, interact, enter, leave, shoot, begin, PLACES, renderer, setHour(h, d) { S.hour = h; if (d != null) S.day = d; } };
