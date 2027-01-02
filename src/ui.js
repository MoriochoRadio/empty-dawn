import { Atlas, LIGHT, chooser, esc } from "./kit/atlas.js";
import { LOGO_A, CREDIT, icon, I as SHAPES } from "./kit/brand.js";
import { TYPE_NAME } from "./world.js";
import { optsHtml, optsBind } from "./opts.js";

const NEED = [["full", "food", "배부름"], ["warm", "warm", "온기"], ["rest", "rest", "기운"]];
const need = (v, on = "on") => NEED.map(([k, i, n]) => `<div class="need ${v[k] < 20 ? "low" : ""} ${typeof on === "function" ? (on(k) ? "on" : "") : on}">${icon(i)}<span>${n}</span><i><u style="transform:scaleX(${Math.round(v[k]) / 100})"></u></i></div>`).join("");
const KEYS = [["W A S D", "걷기"], ["Shift", "뛰기"], ["Space", "뛰어오르기, 차에서는 손 브레이크"], ["C", "앉기"], ["E", "살펴보기, 말 걸기, 타고 내리기"], ["L", "손전등, 전조등"], ["H", "손 흔들기, 경적"], ["G", "발로 차기"], ["Q", "담배를 피울 때 빨아들이기, X로 끄기"], ["V", "운전석과 차 밖"], ["T", "차로 다른 동네 가기"], ["F", "사진 찍기"], ["Tab", "가방"], ["J", "기록장"], ["M", "지도"], ["B", "이 건물에서 지내기"], ["N", "소리 켜고 끄기"]];

const HUE = { store: "#2c6fd1", mart: "#2f8a4e", dept: "#6b4fa0", sauna: "#d4552a", pharm: "#1b9488", stop: "#4d5357", subway: "#1b1c1e" }, NAME = { ...TYPE_NAME, stop: "버스 정류장", subway: "지하철" }, PATH = {};
export function buildUI(root) {
  root.innerHTML = `
  <div id="play" style="opacity:0;transition:opacity 1s">
    <div id="place" class="hud"><b></b><span></span></div>
    <div id="quest" class="hud"></div><div id="mark" class="hud"><i></i><span></span></div><div id="chap" class="hud"></div>
    <div id="need" class="hud"></div><div id="area" class="hud"></div>
    <div id="dot" class="hud"></div><div id="prompt" class="hud"></div>
  </div>
  <div id="finder"><div class="bar"></div><div class="bar"><div class="last"></div><div class="ring"></div><span>클릭해서 찍기<br><kbd style="margin-top:8px">F</kbd> 넣기</span></div><div class="grid"></div><div class="zoomed">2×</div></div>
  <div id="say" class="hud" aria-live="polite"></div>
  <div id="got" role="status"></div>
  <div id="alert" role="status"></div>
  <div class="panel" id="p-bag"><div class="sheet"></div></div>
  <div class="panel" id="p-album"><div class="sheet"></div></div>
  <div class="panel map" id="p-map"><div class="full"></div><button type="button" class="back" data-close style="width:auto">닫기</button><div class="key"></div><p class="osm">지도 © OpenStreetMap 기여자, OpenFreeMap</p></div>
  <div class="panel" id="p-base"><div class="sheet"></div></div>
  <div class="panel" id="p-sleep"><div class="sheet" style="width:min(680px,100%)"></div></div>
  <div class="panel map" id="p-travel"></div>
  <div class="panel" id="p-pause"><div class="sheet" style="width:min(480px,100%)"></div></div>
  <div id="black"></div>
  <div id="film"></div>
  <div id="title"></div>
  <div class="panel map" id="p-where"></div>
  <div id="flash"></div>`;
  const q = s => root.querySelector(s);
  let onClose = () => {}, sayDone = null, sayTimer = 0, toastTimer = 0, alertTimer = 0, gotTimer = 0, areaTimer = 0, talking = false, chapTimer = 0, shot = "", tour = null, gmap = null, pic = () => "";
  const show = {}, last = {};
  const sheet = (id, title, body) => {
    const el = q(`#p-${id} .sheet`);
    el.innerHTML = `<header><h2>${title}</h2><button type="button" data-close aria-label="닫기">${icon("close", 20)}</button></header>${body}`;
    el.querySelector("[data-close]").onclick = () => onClose();
    return el;
  };
  for (const p of root.querySelectorAll(".panel:not(.map)")) p.addEventListener("mousedown", e => e.target === p && onClose());
  q("#p-map .back").onclick = () => onClose();
  const img = k => { const u = pic(k); return u ? `<img src="${u}" alt="">` : ""; };

  const api = {
    onClose(f) { onClose = f; },
    /** 물건 그림을 그려 주는 함수를 받는다. */
    pictures(f) { pic = f; },
    load(v) { let el = q("#load"); if (!el) { el = document.createElement("div"); el.id = "load"; el.innerHTML = "<i></i>"; q("#title").append(el); } el.firstChild.style.transform = `scaleX(${v})`; el.classList.toggle("off", v >= 1); if (v >= 1) q("#title .still")?.classList.add("off"); },
    hud(v) { q("#play").style.opacity = v ? 1 : 0; },
    title(v) { q("#title").classList.toggle("off", !v); q("#title").inert = !v; if (!v) api.where_(false); },
    titleMessage(t) { q("#title .msg").textContent = t; },
    where_(v) { q("#p-where").classList.toggle("on", v); },
    start(places, saved, on) {
      const el = q("#title");
      el.innerHTML = `<img class="still" src="${import.meta.env.BASE_URL}title-a.webp" alt=""><div class="low">${LOGO_A}<p class="lead">사람들이 거의 다 사라진 한국을 걷습니다.<br>이상한 것을 찾아 찍고, 마음에 드는 곳에서 지내세요.</p>
      <div class="menu">${saved ? `<button type="button" class="main" id="resume">이어서 하기<span>${esc(saved.place.name)}, ${saved.day + 1}일째</span></button>` : ""}<button type="button" class="${saved ? "plain" : "main"}" id="new">${saved ? "처음부터" : "시작하기"}</button></div>
      <p class="msg" aria-live="polite"></p><p class="pc">키보드와 마우스가 있는 PC에서 할 수 있습니다.</p></div>
      <div class="side">${CREDIT}</div>`;
      if (saved) q("#resume").onclick = on.resume;
      q("#new").onclick = () => { api.where_(true); if (!tour) tour = chooser(q("#p-where"), { theme: LIGHT, places, head: "어디서 눈을 뜰까요?", pick: p => { api.where_(false); on.pick(p); }, back: () => api.where_(false) }); };
    },
    time(t, d) { const h = `${d}일째 ${t}`; if (h !== last.time) q("#place span").textContent = last.time = h; },
    where(a, b) {
      if (last.where !== a) q("#place b").textContent = last.where = a;
      if (b && b !== last.area) { last.area = b; const el = q("#area"); el.innerHTML = `${esc(b)}${a !== b ? `<small>${esc(a)}</small>` : ""}`; el.classList.add("on"); clearTimeout(areaTimer); areaTimer = setTimeout(() => el.classList.remove("on"), 4200); }
    },
    /** 모자라거나 방금 채워졌을 때만 보인다. */
    stats(s) {
      const t = performance.now();
      for (const [k] of NEED) { if (s[k] < 35 || s[k] > (last[k] ?? 101) + 2) show[k] = t + 4500; last[k] = s[k]; }
      const h = need(s, k => show[k] > t); if (h !== last.need) q("#need").innerHTML = last.need = h;
    },
    /** 지금 할 일 한 줄과 남은 거리 */
    quest(o) { const h = o ? `<b>${esc(o.title)}</b><span>${esc(o.text)}</span>${o.d == null ? "" : `<em>${o.d > 950 ? `${(o.d / 1000).toFixed(1)}km` : `${Math.round(o.d / 5) * 5}m`}</em>`}` : ""; if (h !== last.q) q("#quest").innerHTML = last.q = h; },
    /** 갈 곳이 있는 쪽. x, y 는 화면 비율(0~1), 없으면 null */
    mark(p) { const m = q("#mark"); if (!p) { if (last.m) { m.style.display = "none"; last.m = 0; } return; } if (!last.m) { m.style.display = "block"; last.m = 1; } m.style.transform = `translate(${(p.x * root.offsetWidth).toFixed(1)}px,${(p.y * root.offsetHeight).toFixed(1)}px)`; m.classList.toggle("edge", !!p.edge); const t = p.d > 950 ? `${(p.d / 1000).toFixed(1)}km` : `${Math.round(p.d)}m`; if (t !== last.md) m.lastElementChild.textContent = last.md = t; },
    chapter(n, t) { clearTimeout(chapTimer); const el = q("#chap"); el.innerHTML = `<span>${n}장</span>${esc(t)}`; el.classList.add("on"); chapTimer = setTimeout(() => el.classList.remove("on"), 5200); },
    /** 뒤지는 동안 채워지는 줄 */
    progress(v, t) { const h = v == null ? "" : `<div class="dig">${t}<i><u style="transform:scaleX(${v.toFixed(2)})"></u></i></div>`; if (h !== last.p) q("#prompt").innerHTML = last.p = h; },
    prompt(h) { if (h !== last.p) q("#prompt").innerHTML = last.p = h; },
    /** 대사 한 줄. E 나 클릭, 또는 시간이 지나면 다음으로 넘어간다. */
    say(text, who) {
      clearTimeout(sayTimer);
      if (!text) { q("#say").innerHTML = ""; talking = false; return; }
      talking = true;
      q("#say").innerHTML = `${who ? `<small>${esc(who)}</small>` : ""}${esc(text)}`;
      return new Promise(r => { sayDone = r; sayTimer = setTimeout(r, 2600 + text.length * 90); });
    },
    next() { sayDone?.(); },
    toast(html, ms = 3600) {
      if (talking) return void setTimeout(() => api.toast(html, ms), 1200);
      clearTimeout(toastTimer);
      q("#say").innerHTML = `<span class="tip">${html}</span>`;
      toastTimer = setTimeout(() => !talking && (q("#say").innerHTML = ""), ms);
    },
    /** 주운 물건 */
    got(k, it) { clearTimeout(gotTimer); const el = q("#got"); el.innerHTML = `${img(k)}<div><b>${it.name}</b><span>${it.note}</span></div>`; el.classList.add("on"); gotTimer = setTimeout(() => el.classList.remove("on"), 4600); },
    alert(text, t) {
      clearTimeout(alertTimer);
      q("#alert").innerHTML = `<div class="bell"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4 21 19.500H3ZM12 10v4.500M12 17v.1"/></svg></div><b>긴급재난문자<span>${t}</span></b><p>${esc(text)}</p>`;
      q("#alert").classList.add("on");
      alertTimer = setTimeout(() => q("#alert").classList.remove("on"), 11000);
    },
    finder(v) { q("#finder").classList.toggle("on", v); q("#play").style.opacity = v ? 0 : 1; if (shot) q("#finder .last").style.backgroundImage = `url(${shot})`; },
    lastShot(u) { shot = u; q("#finder .last").style.backgroundImage = `url(${u})`; },
    flash() { const f = q("#flash"); f.style.transition = "none"; f.style.opacity = 0.85; requestAnimationFrame(() => { f.style.transition = "opacity .5s"; f.style.opacity = 0; }); },
    black(v, html) { const b = q("#black"); if (html != null) b.innerHTML = `<div>${html}</div>`; else if (v) b.innerHTML = ""; b.classList.toggle("on", v); return new Promise(r => setTimeout(r, 720)); },
    /** 찍은 사진을 찍은 차례대로 한 장씩 보여 준다. E 나 클릭으로 넘긴다. */
    async film(list, days) {
      const el = q("#film"); el.innerHTML = `<div class="pics"></div><p class="cap"></p><p class="no"></p>`; el.classList.add("on"); let go = null; const skip = e => { if (e.type === "keydown" && !["KeyE", "Space", "Enter"].includes(e.code)) return; go?.(); }; addEventListener("keydown", skip); el.addEventListener("click", skip);
      for (const [i, f] of list.entries()) { const im = new Image(); im.src = f.img; im.alt = f.name; await im.decode().catch(() => {}); q("#film .pics").append(im); void im.offsetWidth; im.classList.add("on"); q("#film .cap").innerHTML = `<b>${esc(f.name)}</b>${esc(f.place)}`; q("#film .no").textContent = `${i + 1} / ${list.length}`; await new Promise(r => { go = r; setTimeout(r, i === list.length - 1 ? 5200 : 2900); }); const old = q("#film .pics").children; while (old.length > 2) old[0].remove(); }
      void days; removeEventListener("keydown", skip); el.classList.remove("on"); await new Promise(r => setTimeout(r, 900)); el.innerHTML = "";
    },
    open(id) { for (const p of root.querySelectorAll(".panel")) p.classList.toggle("on", p.id === `p-${id}`); if (!id && gmap) { gmap.stop(); gmap = null; } if (id) { const f = q(`#p-${id} .sheet`) || q(`#p-${id}`); f.tabIndex = -1; f.focus({ preventScroll: true }); } },
    bag(s, I, on, sel) {
      const n = {}; s.bag.forEach((k, i) => (n[k] ||= []).push(i)); const ks = Object.keys(n); if (!ks.includes(sel)) sel = ks[0];
      const el = sheet("bag", `가방 <small>${s.bag.length} / 16</small>`, `<div class="two"><div class="slots">${ks.map(k => `<button type="button" class="slot ${k === sel ? "on" : ""}" data-k="${k}" aria-label="${I[k].name}">${img(k)}${n[k].length > 1 ? `<em>${n[k].length}</em>` : ""}</button>`).join("")}${Array.from({ length: Math.max(0, 12 - ks.length) }, () => `<div class="slot"></div>`).join("")}</div><div class="info"></div></div>`);
      const info = k => {
        const it = I[k], e = it && [it.full && `배부름 +${it.full}`, it.warm && `온기 +${it.warm}`, it.rest && `기운 +${it.rest}`, it.decor && `아늑함 +${it.cozy}`].filter(Boolean).join("   ");
        el.querySelector(".info").innerHTML = `${it ? `${img(k)}<h3>${it.name}</h3><p>${it.note}</p>${e ? `<p class="eff">${e}</p>` : ""}<div class="act">${it.full || it.warm || it.rest || it.fuel || it.cups ? `<button class="main" type="button" data-use="${n[k][0]}">${it.full ? "먹기" : it.fuel ? "차에 넣기" : it.cups ? "꺼내기" : "쓰기"}</button>` : ""}${it.keep ? "" : `<button class="plain" type="button" data-drop="${n[k][0]}">두고 가기</button>`}</div>` : `<p class="empty">비어 있습니다. 불 켜진 건물에 들어가 보세요.</p>`}<div class="now">${need(s)}</div>`;
        const u = el.querySelector("[data-use]"), d = el.querySelector("[data-drop]"); if (u) u.onclick = () => on.use(+u.dataset.use, k); if (d) d.onclick = () => on.drop(+d.dataset.drop, k);
        for (const b of el.querySelectorAll("[data-k]")) b.classList.toggle("on", b.dataset.k === k);
      };
      for (const b of el.querySelectorAll("[data-k]")) { b.onclick = () => info(b.dataset.k); b.ondblclick = () => { const it = I[b.dataset.k]; if (it.full || it.warm || it.rest) on.use(n[b.dataset.k][0], b.dataset.k); }; }
      info(sel);
    },
    album(P, s, I, book, on) {
      const B = book && `<div class="todo">${book.main ? `<div><h3 class="part">${book.main.title} <small>${book.main.no} / ${book.main.of}장</small></h3><p>${esc(book.main.text)}</p></div>` : book.end ? `<div><h3 class="part">교대</h3><p>이제 불은 돌아가면서 켠다. 차에서 라디오를 켜 보자.</p></div>` : ""}${book.side ? `<div><h3 class="part">${book.side.title} <small>부탁받은 일</small></h3><p>${esc(book.side.text)}</p><div class="row"><button type="button" class="plain" data-pin>${book.pin === "main" ? "이 일을 먼저 표시" : "이야기를 먼저 표시"}</button><button type="button" class="plain" data-quit>그만두기</button></div></div>` : ""}</div>${book.tapes.length ? `<h3 class="part">테이프</h3><div class="row tapes">${book.tapes.map(n => `<button type="button" class="plain" data-tape="${n}">${img("tape")}${n}번 다시 듣기</button>`).join("")}</div>` : ""}<h3 class="part">사진</h3>`;
      const ids = Object.keys(P).sort((a, b) => !!s.found[b] - !!s.found[a]), n = ids.filter(i => s.found[i]).length;
      sheet("album", `기록장 <small>사진 ${n} / ${ids.length}</small>`, `${B || ""}<div class="album">${ids.filter(i => s.found[i]).map(id => {
        const f = s.found[id], p = P[id];
        return `<figure><img class="pic" src="${f.img}" alt="${p.name}"><b>${p.name}</b><span>${p.text}</span><span>${esc(f.place)} · <a href="${f.img}" download="빈새벽_${p.name}.jpg">사진 저장</a></span></figure>`;
      }).join("")}</div>
      ${n < ids.length ? `<h3 class="part" ${n ? "" : 'style="margin-top:0"'}>들리는 이야기</h3><ul class="talk">${ids.filter(i => !s.found[i]).map(i => `<li>${P[i].hint}</li>`).join("")}</ul>` : ""}
      ${s.free?.length ? `<h3 class="part">그냥 찍은 것</h3><div class="album">${s.free.map(f => `<figure><img class="pic" src="${f.img}" alt="거리 사진"><span style="margin-top:8px">${esc(f.place)} · <a href="${f.img}" download="빈새벽.jpg">사진 저장</a></span></figure>`).join("")}</div>` : ""}
      ${s.odd.length ? `<h3 class="part">주운 것들</h3><div class="odd">${s.odd.map(k => `<div>${img(k)}<p><b>${I[k].name}</b><span>${I[k].note}</span></p></div>`).join("")}</div>` : ""}`);
      const el = q("#p-album .sheet"); for (const b of el.querySelectorAll("[data-tape]")) b.onclick = () => on.tape(+b.dataset.tape); el.querySelector("[data-quit]")?.addEventListener("click", on.quit); el.querySelector("[data-pin]")?.addEventListener("click", on.pin);
    },
    base(room, base, s, I, on) {
      const cozy = base.decor.reduce((a, k) => a + I[k].cozy, 0), have = {}; for (const k of s.bag) if (I[k].decor) have[k] = (have[k] || 0) + 1; const ks = Object.keys(have);
      const el = sheet("base", `${esc(base.name)}에서 지내기 <small>아늑함 ${cozy}</small>`, `<p class="empty" style="padding:0 0 20px">물건을 놓을수록 자고 난 뒤 더 개운합니다. 밤에 밖에서 보면 이곳 창에 불이 켜져 있습니다.</p>
      <div class="two" style="grid-template-columns:1fr 1fr"><div><h3 class="part" style="margin-top:0">놓아 둔 것 ${base.decor.length} / ${room.slots.length}</h3><div class="slots">${base.decor.map((k, i) => `<button type="button" class="slot" data-take="${i}" aria-label="${I[k].name} 가방에 넣기">${img(k)}</button>`).join("")}${Array.from({ length: Math.max(0, room.slots.length - base.decor.length) }, () => `<div class="slot"></div>`).join("")}</div></div>
      <div><h3 class="part" style="margin-top:0">가방에서 꺼내 놓기</h3>${ks.length ? `<div class="slots">${ks.map(k => `<button type="button" class="slot" data-put="${k}" aria-label="${I[k].name} 놓기">${img(k)}${have[k] > 1 ? `<em>${have[k]}</em>` : ""}</button>`).join("")}</div>` : `<p class="empty">놓을 만한 물건이 없습니다. 담요, 스탠드, 라디오 같은 것을 찾아보세요.</p>`}</div></div>
      <div class="row" style="margin-top:28px;justify-content:flex-end"><button class="plain" type="button" data-quit>이 거점 비우기</button></div>`);
      for (const b of el.querySelectorAll("[data-put]")) b.onclick = () => on.put(b.dataset.put);
      for (const b of el.querySelectorAll("[data-take]")) b.onclick = () => on.take(+b.dataset.take);
      el.querySelector("[data-quit]").onclick = on.quit;
    },
    sleep(s, go) {
      const el = sheet("sleep", "언제까지 잘까요?", `<div class="when">${[[4.6, "새벽", "04:36"], [9, "아침", "09:00"], [18.5, "해 질 녘", "18:30"], [21.5, "밤", "21:30"]].map(([h, t, c]) => `<button type="button" data-h="${h}"><span>${t}</span><b>${c}</b><span>${Math.round((h - s.hour + 24) % 24) || 24}시간</span></button>`).join("")}</div>`);
      for (const b of el.querySelectorAll("[data-h]")) b.onclick = () => go(+b.dataset.h);
    },
    travel(places, cur, kind, go) {
      const el = q("#p-travel"), list = places.filter(p => p.id !== cur.id);
      chooser(el, { theme: LIGHT, places: list, head: kind === "car" ? "어디로 몰고 갈까요?" : kind === "train" ? "이 열차는 어디로든 갑니다" : "기사님은 없고 노선도만 있습니다", button: kind === "car" ? "여기로 출발하기" : "여기서 내리기", pick: go, back: () => onClose() });
    },
    pause(on) {
      const el = sheet("pause", "잠시 멈춤", `<div class="keys">${KEYS.map(([k, t]) => `<div>${k.split(" ").map(x => `<kbd>${x}</kbd>`).join("")}</div><span>${t}</span>`).join("")}</div>${optsHtml(true)}<div class="row"><button type="button" class="main" data-go>계속하기</button><button type="button" class="plain" data-out>처음 화면으로</button></div>`);
      optsBind(el); el.querySelector("[data-go]").onclick = () => onClose(); el.querySelector("[data-out]").onclick = on.out;
    },
    map(world, me, s, goal, car) {
      const [lon, lat] = world.lonLat(me.x, me.z), SHOP = ["store", "mart", "dept", "sauna", "pharm"], el = q("#p-map .full"); gmap?.stop();
      const marks = [], at0 = a => world.lonLat(a.x, a.z), put = (k, a) => { const [o, l] = at0(a); marks.push({ k, lon: o, lat: l }); }; let shown = [];
      for (const c of world.live.values()) for (const a of c.act) { if (a.kind === "subway" || a.kind === "stop") put(a.kind, a); else if (a.kind === "door" && SHOP.includes(a.b.type)) put(a.b.type, a); }
      const RANK = { subway: 0, sauna: 1, dept: 1, mart: 2, pharm: 3, stop: 4, store: 5 }; marks.sort((a, b) => RANK[a.k] - RANK[b.k]);
      const near = p => { const hit = shown.some(q => Math.hypot(q[0] - p[0], q[1] - p[1]) < 27); if (!hit) shown.push(p); return hit; };
      const has = new Set(marks.map(m => m.k)); q("#p-map .key").innerHTML = Object.keys(HUE).filter(k => has.has(k)).map(k => `<span>${icon(k, 24).replace('class="ic"', `class="ic" style="background:${HUE[k]}"`)}${NAME[k]}</span>`).join("");
      gmap = new Atlas(el, { theme: LIGHT, pins: [...s.bases.map(b => ({ ...b, name: `내 거점: ${b.name}`, kind: "home" })), ...(goal ? [{ ...goal, name: goal.text, kind: "sel" }] : []), ...(car ? [{ ...car, name: "내 차", kind: "car" }] : [])], over: (g, at) => {
        shown = [];
        if (gmap?.z > 14.4) for (const [x, y, k] of marks.map(m => [...at(m.lon, m.lat), m.k]).filter(p => !near(p))) {
          g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 12, 0, 7); g.fill(); g.fillStyle = HUE[k]; g.beginPath(); g.arc(x, y, 10.5, 0, 7); g.fill();
          g.save(); g.translate(x - 7, y - 7); g.scale(0.583, 0.583); g.strokeStyle = "#fff"; g.lineWidth = 2.4; g.lineCap = g.lineJoin = "round"; g.stroke((PATH[k] ||= new Path2D(SHAPES[k]))); g.restore();
        }
        const [x, y] = at(lon, lat); g.save(); g.translate(x, y); g.rotate(-me.yaw); const q2 = g.createRadialGradient(0, 0, 6, 0, 0, 54); q2.addColorStop(0, "rgba(38,110,235,.42)"); q2.addColorStop(1, "rgba(38,110,235,0)"); g.fillStyle = q2; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 54, -Math.PI / 2 - 0.55, -Math.PI / 2 + 0.55); g.fill(); g.restore(); g.fillStyle = "#fff"; g.beginPath(); g.arc(x, y, 10, 0, 7); g.fill(); g.fillStyle = "#266eeb"; g.beginPath(); g.arc(x, y, 7, 0, 7); g.fill();
      } });
      gmap.view(lon, lat, 16);
    },
  };

  return api;
}
