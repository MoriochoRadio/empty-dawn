/* 동네 자료 만들기: OpenStreetMap 에서 진짜 건물 이름, 층수, 가게 이름을 모아 public/local/<이름>.json 으로 적는다.
   node tools/local.mjs bojeong 37.308,127.094,37.334,127.128 [미리 받아 둔 json ...]  (동네마다 네모는 tools/towns.json)  (자료: © OpenStreetMap 기여자, ODbL) */
import { readFileSync, writeFileSync } from "node:fs";

const [id, box, ...files] = process.argv.slice(2), B = `(${box})`;
const Q = `[out:json][timeout:90];(wr["building"]${B};nwr["shop"]${B};nwr["amenity"]${B};nwr["office"]${B};nwr["healthcare"]${B};nwr["railway"="station"]${B};way["landuse"]["name"]${B};way["highway"]["name"]${B};);out tags geom;`;
const read = files.map(f => JSON.parse(readFileSync(f, "utf8"))), open = read.filter(Array.isArray).flat();
const got = files.length ? read.filter(g => !Array.isArray(g)) : [await (await fetch("https://overpass-api.de/api/interpreter", { method: "POST", headers: { "User-Agent": "empty-dawn-tools" }, body: new URLSearchParams({ data: Q }) })).json()];
const E = [...new Map(got.flatMap(g => g.elements).map(e => [e.type + e.id, e])).values()];
const R = v => Math.round(v * 1e6) / 1e6, ring = e => (e.geometry || e.members?.find(m => m.role === "outer")?.geometry)?.filter(Boolean);
/** 넓이로 잰 무게중심. 게임에서 바닥 그림과 맞춰 볼 때 쓴다. */
const mid = e => { if (e.lat) return [e.lat, e.lon]; const g = ring(e); if (!g || g.length < 3) return null; let x = 0, y = 0; const p = g.slice(0, -1); for (const q of p) { x += q.lon; y += q.lat; } return [y / p.length, x / p.length]; };
const inside = (y, x, g) => { let k = false; for (let i = 0, j = g.length - 1; i < g.length; j = i++) if (g[i].lat > y !== g[j].lat > y && x < ((g[j].lon - g[i].lon) * (y - g[i].lat)) / (g[j].lat - g[i].lat) + g[i].lon) k = !k; return k; };
const zones = E.filter(e => e.tags?.landuse && e.tags.name && ring(e)).map(e => ({ name: e.tags["name:ko"] || e.tags.name, kind: e.tags.landuse, g: ring(e) }));
const schools = E.filter(e => ["school", "university"].includes(e.tags?.amenity) && ring(e)).map(e => ({ name: e.tags["name:ko"] || e.tags.name || "", g: ring(e) }));
const clean = s => (s || "").replace(/\(주\)|㈜/g, "").trim();

const buildings = [];
for (const e of E) {
  const t = e.tags || {}, c = mid(e); if (!t.building || !c || !(ring(e)?.length > 3) || t.layer < 0 || t["building:part"] || ["roof", "construction"].includes(t.building)) continue;
  const z = zones.find(q => inside(...c, q.g)), sc = schools.find(q => inside(...c, q.g)), lv = Math.round(+t["building:levels"] || 0), ht = +t.height || 0; let name = clean(t["name:ko"] || t.name), k = "x", dong = "";
  if (t.building === "apartments" || t.building === "residential") k = z?.name.includes("카페거리") ? "c" : lv && lv < 6 ? "v" : "a";
  else if (sc || t.building === "school" || t.building === "university") k = "s"; else if (["commercial", "retail", "office"].includes(t.building)) k = "m"; else if (["house", "detached"].includes(t.building)) k = "v"; else if (t.building === "supermarket") k = "e"; else if (t.building === "church") k = "r";
  else if (t.building === "public" || ["townhall", "police", "post_office", "fire_station"].includes(t.amenity)) k = "p"; else if (t.building === "parking" || /^주차/.test(name)) k = "k"; else if (t.building === "industrial") k = "i";
  if (/^\d+동?$/.test(name)) { dong = name.replace("동", ""); name = ""; if (k === "x") k = "a"; } if (k === "a" && z?.kind === "residential") name ||= z.name; if (k === "s") name ||= sc?.name || ""; if (k === "x" && lv >= 5) k = "m";
  const st = E.find(q => q.tags?.railway === "station" && q.lat && ring(e) && inside(q.lat, q.lon, ring(e))); if (st) { k = "t"; name = `${clean(st.tags["name:ko"] || st.tags.name).replace(/역$/, "")}역`; }
  if (/백화점$|^(AK플라자|NC백화점|타임스퀘어)/.test(name)) k = "d"; if (/^(shinsegae|신세계(백화점)?( 경기점)?)$/i.test(name)) { name = "신세계"; k = "d"; }
  // 윤곽은 첫 점에서 떨어진 거리(백만분의 몇 도)로 줄여 적는다.
  const g = ring(e).slice(0, -1), shape = g.slice(1).flatMap(p => [Math.round((p.lat - g[0].lat) * 1e6), Math.round((p.lon - g[0].lon) * 1e6)]);
  buildings.push([R(g[0].lat), R(g[0].lon), k, lv || (ht ? Math.round(ht / 3.2) : 0), name, dong, shape]);
}
const TYPE = { convenience: "store", supermarket: "mart", pharmacy: "pharm", cafe: "cafe", restaurant: "eat", fast_food: "eat", bar: "eat", pub: "eat", bakery: "cafe", beverages: "cafe", hospital: "clinic", clinic: "clinic", doctors: "clinic", dentist: "clinic", veterinary: "clinic" }, SKIP = new Set(["parking", "bicycle_parking", "shelter", "toilets", "parking_entrance", "bench", "charging_station", "recycling", "waste_basket", "school", "atm", "vending_machine", "parking_space", "motorcycle_parking", "drinking_water", "fountain", "logistics", "smoking_area", "taxi", "bus_station"]);
const shops = [];
for (const e of E) { const t = e.tags || {}, c = mid(e), what = t.shop || t.amenity || t.healthcare || t.office; if (!what || !c || SKIP.has(what) || t.tourism) continue; const n = clean(t["name:ko"] || t.name); if (!n) continue; shops.push([R(c[0]), R(c[1]), TYPE[what] || "shop", n, (/^\d+/.exec(t.level || "") || [0])[0] * 1]); }
// 소상공인시장진흥공단 상가(상권)정보: 길에 간판을 거는 업종만 쓴다. 집에서 하는 일, 아파트 안의 사업자는 뺀다.
const KIND = { 한식: "eat", 일식: "eat", 중식: "eat", 서양식: "eat", 동남아시아: "eat", "기타 간이": "eat", 주점: "eat", 비알코올: "cafe", 의원: "clinic", 병원: "clinic", 수의: "clinic", "이용·미용": "shop", "안경·정밀기기 소매": "shop", "식물 소매": "shop", 세탁: "shop", "스포츠 서비스": "shop", "일반 교육": "shop", "부동산 서비스": "shop", "시계·귀금속 소매": "shop", "애완동물·용품 소매": "shop" }, HIGH = new Set(["의원", "병원", "일반 교육", "스포츠 서비스"]);
const key = s => s.replace(/[^0-9A-Za-z가-힣]/g, "").toLowerCase(), have = new Set(shops.map(s => key(s[3]))), homes = E.filter(e => ["apartments", "residential"].includes(e.tags?.building) && ring(e) && !zones.find(q => q.name.includes("카페거리") && inside(...mid(e), q.g))).map(ring);
/** "○○치킨 양평역점" 처럼 뒤에 붙은 지점 이름을 떼어 낸다. */
const trim = (raw, d) => { if (!/점$/.test(raw)) return raw; const W = [d.시도명, d.시군구명, d.행정동명, d.법정동명].flatMap(v => (v || "").split(/\s+/)).flatMap(v => [v, v.replace(/(특별시|광역시|특별자치도|[시군구동읍면가로])$/, "").replace(/\d+$/, "")]).concat("용인", "수지", "기흥", "죽전", "보정", "단국대", "단대", "강남", "홍대", "신논현", "역삼", "서초", "합정", "상수", "서교", "동교", "연남", "명동", "을지로", "충무로", "종로", "목동", "문래", "당산", "영등포", "오목교", "차이나타운", "신포", "은행동", "중앙로", "충장로", "목포", "여수", "속초", "대천", "보령", "안면도", "꽃지", "동성로", "반월당", "해운대", "센텀", "동탄").filter(v => v.length > 1); return raw.replace(new RegExp(`\\s*(${[...new Set(W)].join("|")})+(구청|시청|입구|사거리|중앙|본|역|해변|시장)*\\d*(카페거리|카페|미래|누리)?(직영)?점$`), "").replace(/\s+(본|직영|[가-힣A-Za-z0-9]{1,8})점$/, ""); };
const more = [], spot = new Map();
for (const d of open) {
  const mk = d.상권업종중분류명.trim(), sm = d.상권업종소분류명; let t = KIND[mk]; if (/편의점/.test(sm)) t = "store"; else if (/슈퍼/.test(sm)) t = "mart"; else if (/약국/.test(sm)) t = "pharm"; if (!t || /구내식당|출장|방문|온라인/.test(sm)) continue;
  const raw = clean(d.상호명).replace(/주식회사|유한회사|\(주|업소명없음/g, "").replace(/\(.*?\)?$/, "").trim(), cut = trim(raw, d), n = cut.length > 1 ? cut : raw, y = +d.위도, x = +d.경도, f = d.층정보; if (!n || /점주$|개발$|디앤씨|에셋|컨설팅/.test(n) || (mk === "부동산 서비스" && !/부동산|중개/.test(n)) || n.length > 13 || /지하|^지|^B/.test(f) || have.has(key(n)) || homes.some(g => inside(y, x, g))) continue;
  const at = `${y.toFixed(5)},${x.toFixed(5)}`, q = spot.get(at) || 0; if (q >= 7) continue; spot.set(at, q + 1); have.add(key(n)); more.push([R(y), R(x), t, n, +f || (HIGH.has(mk) ? 2 : 0)]);
}
more.sort((a, b) => (a[4] || 1) - (b[4] || 1)); shops.push(...more);
const cafe = zones.filter(z => z.name.includes("카페거리")).map(z => z.g.map(p => [R(p.lat), R(p.lon)]));
const out = { id, box: box.split(",").map(Number), from: "© OpenStreetMap 기여자, ODbL" + (more.length ? " · 가게: 소상공인시장진흥공단 상가(상권)정보" : ""), date: new Date().toISOString().slice(0, 10), cafe, buildings, shops };
writeFileSync(new URL(`../public/local/${id}.json`, import.meta.url), JSON.stringify(out));
const n = {}; for (const b of buildings) n[b[2]] = (n[b[2]] || 0) + 1; console.log("건물", buildings.length, n, "층수", buildings.filter(b => b[3]).length, "이름", buildings.filter(b => b[4]).length, "가게", shops.length, "카페거리", cafe.length);
