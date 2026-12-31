/** 두 게임이 함께 쓰는 설정: 소리, 음악, 마우스, 화질. 브라우저에만 남는다. */
const KEY = "empty-dawn-set", GFX = [["auto", "자동"], ["high", "높음"], ["mid", "보통"], ["low", "낮음"]];
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const opts = { vol: 80, music: 1, sens: 100, gfx: "auto", ...read() };
const subs = [];
/** 바뀔 때마다 불린다. 등록할 때 한 번 먼저 부른다. */
export const onOpts = f => { subs.push(f); f(opts); };
const set = (k, v) => { opts[k] = v; try { localStorage.setItem(KEY, JSON.stringify(opts)); } catch { /* 저장이 막힌 브라우저 */ } for (const f of subs) f(opts, k); };

const range = (k, name, a, b, s) => `<label for="o-${k}">${name}</label><div class="slide"><input type="range" id="o-${k}" data-k="${k}" min="${a}" max="${b}" step="${s}" value="${opts[k]}"><output>${opts[k]}</output></div>`;
const pick = (k, name, list) => `<span id="o-${k}">${name}</span><div class="seg" role="group" aria-labelledby="o-${k}">${list.map(([v, t]) => `<button type="button" data-k="${k}" data-v="${v}" aria-pressed="${String(opts[k]) === String(v)}">${t}</button>`).join("")}</div>`;
/** mouse 가 참이면 마우스 감도도 보여 준다. */
export const optsHtml = mouse => `<div class="opts">${range("vol", "소리 크기", 0, 100, 5)}${pick("music", "음악", [[1, "켜기"], [0, "끄기"]])}${mouse ? range("sens", "마우스 감도", 20, 250, 5) : ""}${pick("gfx", "화질", GFX)}</div>`;
export function optsBind(el) {
  for (const i of el.querySelectorAll(".opts input")) { const paint = () => { i.style.setProperty("--p", `${((i.value - i.min) / (i.max - i.min)) * 100}%`); i.nextElementSibling.textContent = i.value; }; paint(); i.oninput = () => { paint(); set(i.dataset.k, +i.value); }; }
  for (const b of el.querySelectorAll(".opts button")) b.onclick = () => { const { k, v } = b.dataset; set(k, k === "music" ? +v : v); for (const o of b.parentNode.children) o.setAttribute("aria-pressed", String(o === b)); };
}
