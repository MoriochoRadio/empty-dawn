import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { KINDS } from "../src/local.js";
import { PLACES } from "../src/story.js";

const at = p => new URL(p, import.meta.url), read = p => JSON.parse(readFileSync(at(p), "utf8")), src = f => readFileSync(at(`../src/${f}`), "utf8");
const towns = read("../tools/towns.json"), list = src("local.js");

for (const [id, t] of Object.entries(towns)) test(`${id} 자료가 온전하다`, () => {
  const j = read(`../public/local/${id}.json`), [s, w, n, e] = t.box.split(",").map(Number), near = (a, o) => a > s - 0.012 && a < n + 0.012 && o > w - 0.012 && o < e + 0.012;
  assert.ok(list.includes(`"${id}"`), "src/local.js 목록에 있다"); assert.ok(j.buildings.length > 100); assert.ok(j.shops.length > 20);
  for (const b of j.buildings) { assert.ok(KINDS[b[2]], b[2]); assert.ok(near(b[0], b[1])); assert.ok(b[6].length >= 4 && b[6].length % 2 === 0); }
  for (const q of j.shops) { assert.ok(q[3]); assert.ok(near(q[0], q[1]), q[3]); }
});

test("이야기에 나오는 곳은 모두 갈 수 있다", () => { const ids = new Set(PLACES.map(p => p.id)), t = src("tale.js"); const use = [...t.matchAll(/\b(?:go|place|in): "([a-z]+)"/g)].map(m => m[1]); assert.ok(use.length > 5); for (const u of use) assert.ok(ids.has(u), u); });
test("물건마다 가방 그림이 있다", () => { const pics = new Set(readdirSync(at("../public/kit/pic")).map(f => f.replace(".webp", ""))); for (const k of ["tape", "coat", "parcel", "mail", "gascan"]) assert.ok(pics.has(k), k); });
test("집 주소를 화면에 쓰지 않는다", () => { for (const f of ["story.js", "tale.js", "ui.js", "main.js"]) assert.ok(!/영등포로\s?3길\s?\d/.test(src(f)), f); assert.ok(existsSync(at("../public/local/yangpyeong.json"))); });
