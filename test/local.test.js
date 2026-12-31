import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { KINDS } from "../src/local.js";
import { PLACES } from "../src/story.js";

const j = JSON.parse(readFileSync(new URL("../public/local/bojeong.json", import.meta.url), "utf8")), [s, w, n, e] = j.box;
const near = (lat, lon) => lat > s - 0.01 && lat < n + 0.01 && lon > w - 0.01 && lon < e + 0.01;

test("보정동 건물은 아는 종류이고 상자 안에 있다", () => { assert.ok(j.buildings.length > 1500); for (const b of j.buildings) { assert.ok(KINDS[b[2]], b[2]); assert.ok(near(b[0], b[1])); assert.ok(b[6].length >= 4 && b[6].length % 2 === 0); } });
test("보정동 가게는 이름이 있고 겹치지 않게 다듬어졌다", () => { for (const q of j.shops) { assert.ok(q[3] && !/업소명없음|점주$/.test(q[3])); assert.ok(near(q[0], q[1])); } });
test("시작 장소는 한국 안에 있고 id 가 겹치지 않는다", () => { assert.equal(new Set(PLACES.map(p => p.id)).size, PLACES.length); for (const p of PLACES) assert.ok(p.lat > 33 && p.lat < 39 && p.lon > 124 && p.lon < 132, p.name); });
