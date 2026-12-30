const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

export function buildUI(root) {
  root.innerHTML = `
  <div id="play" style="opacity:0;transition:opacity 1s">
    <div id="clock" class="hud"><b></b><span></span></div>
    <div id="stats" class="hud"></div>
    <div id="keys" class="hud"><kbd>E</kbd>살펴보기<kbd>F</kbd>사진<kbd>Tab</kbd>가방<kbd>J</kbd>기록장<kbd>M</kbd>지도</div>
    <div id="dot" class="hud"></div><div id="prompt" class="hud"></div>
  </div>
  <div id="say" class="hud" aria-live="polite"></div>
  <div id="finder"><p>클릭해서 찍기 · <kbd>F</kbd> 넣기</p></div>
  <div id="alert" role="status"></div>
  <div class="panel" id="p-bag"><div class="sheet"></div></div>
  <div class="panel" id="p-album"><div class="sheet"></div></div>
  <div class="panel" id="p-map"><div class="sheet" id="map"></div></div>
  <div class="panel" id="p-base"><div class="sheet"></div></div>
  <div class="panel" id="p-sleep"><div class="sheet" style="width:min(460px,100%)"></div></div>
  <div class="panel" id="p-travel"><div class="sheet" style="width:min(520px,100%)"></div></div>
  <div id="black"></div>
  <div id="title"><div class="left"></div></div>
  <div id="flash"></div>`;
  const q = s => root.querySelector(s);
  let onClose = () => {}, sayDone = null, sayTimer = 0, toastTimer = 0, alertTimer = 0, talking = false;
  const sheet = (id, title, body) => {
    const el = q(`#p-${id} .sheet`);
    el.innerHTML = `<header><h2>${title}</h2><button type="button" data-close>닫기</button></header>${body}`;
    el.querySelector("[data-close]").onclick = () => onClose();
    return el;
  };
  for (const p of root.querySelectorAll(".panel")) p.addEventListener("mousedown", e => e.target === p && onClose());

  const api = {
    onClose(f) { onClose = f; },
    hud(v) { q("#play").style.opacity = v ? 1 : 0; },
    title(v) { q("#title").classList.toggle("off", !v); q("#title").inert = !v; },
    titleMessage(t) { q("#found").textContent = t; },
    start(places, saved, on) {
      const el = q("#title .left");
      el.innerHTML = `<h1>빈 새벽</h1>
      <p class="lead">사람들이 거의 다 사라진 한국을 걷습니다.<br>이상한 것을 찾아 찍고, 마음에 드는 곳에서 지내세요.</p>
      ${saved ? `<button id="resume" type="button">이어서 하기<span>${esc(saved.place.name)} · ${saved.day + 1}일째 · 찾은 것 ${Object.keys(saved.found).length}개</span></button>` : ""}
      <form><input name="q" placeholder="우리 동네, 학교, 역 이름으로 시작하기" aria-label="시작할 곳 검색" autocomplete="off"><button>찾기</button></form>
      <div id="found" aria-live="polite"></div><div id="hits"></div>
      <div>${places.map((p, i) => `<button class="place" type="button" data-i="${i}"><b>${p.name}</b><span>${p.line}</span></button>`).join("")}</div>
      <footer>지도 데이터 © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap 기여자</a> · OpenFreeMap<br>건물 안과 가게 이름은 지어낸 것입니다. 소리를 켜고 하면 더 좋습니다.</footer>`;
      for (const b of el.querySelectorAll("[data-i]")) b.onclick = () => on.pick(places[b.dataset.i]);
      if (saved) q("#resume").onclick = on.resume;
      el.querySelector("form").onsubmit = async e => {
        e.preventDefault();
        const v = e.target.q.value.trim();
        if (!v) return;
        q("#found").textContent = "찾는 중입니다.";
        q("#hits").innerHTML = "";
        try {
          const r = await on.search(v);
          q("#found").textContent = r.length ? "여기서 시작할까요?" : "찾지 못했습니다. 동네나 역 이름으로 다시 적어 주세요.";
          q("#hits").innerHTML = r.map((p, i) => `<button class="place" type="button" data-h="${i}"><b>${esc(p.name)}</b><span>${esc(p.line)}</span></button>`).join("");
          for (const b of q("#hits").querySelectorAll("button")) b.onclick = () => on.pick(r[b.dataset.h]);
        } catch (err) { q("#found").textContent = err.message; }
      };
    },
    time(t, d) { api._t = `${d}일째 ${t}`; q("#clock b").textContent = t; },
    where(a, b) { q("#clock span").textContent = b ? `${a} · ${b}` : a; },
    stats(s) {
      const row = (n, v) => `<div class="${v < 20 ? "low" : ""}"><span>${n}</span><i><u style="width:${Math.round(v)}%"></u></i></div>`;
      const h = row("허기", s.full) + row("온기", s.warm) + row("기운", s.rest);
      if (h !== api._s) q("#stats").innerHTML = api._s = h;
    },
    prompt(h) { if (h !== api._p) q("#prompt").innerHTML = api._p = h; },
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
      q("#say").innerHTML = `<span style="font:400 16px/1.7 'IBM Plex Sans KR',sans-serif">${html}</span>`;
      toastTimer = setTimeout(() => !talking && (q("#say").innerHTML = ""), ms);
    },
    alert(text, t) {
      clearTimeout(alertTimer);
      q("#alert").innerHTML = `<b>긴급재난문자<span>${t}</span></b>${esc(text)}`;
      q("#alert").classList.add("on");
      alertTimer = setTimeout(() => q("#alert").classList.remove("on"), 11000);
    },
    finder(v) { q("#finder").classList.toggle("on", v); q("#play").style.opacity = v ? 0 : 1; },
    flash() { const f = q("#flash"); f.style.transition = "none"; f.style.opacity = 0.85; requestAnimationFrame(() => { f.style.transition = "opacity .5s"; f.style.opacity = 0; }); },
    black(v, html) { const b = q("#black"); if (html != null) b.innerHTML = html; else if (v) b.innerHTML = ""; b.classList.toggle("on", v); return new Promise(r => setTimeout(r, 720)); },
    open(id) { for (const p of root.querySelectorAll(".panel")) p.classList.toggle("on", p.id === `p-${id}`); if (id) q(`#p-${id} [data-close]`)?.focus(); },
    bag(s, I, on) {
      const n = {};
      s.bag.forEach((k, i) => (n[k] ||= []).push(i));
      const el = sheet("bag", `가방 <span style="font-size:15px;color:var(--dim)">${s.bag.length} / 16</span>`, s.bag.length ? `<div class="items">${Object.entries(n).map(([k, l]) => {
        const it = I[k], e = [it.full && `허기 +${it.full}`, it.warm && `온기 +${it.warm}`, it.rest && `기운 +${it.rest}`, it.decor && `아늑함 ${it.cozy}`].filter(Boolean).join(" · ");
        return `<div><span>${it.name}${l.length > 1 ? ` ×${l.length}` : ""} <em>${e}</em></span>${it.full || it.warm || it.rest ? `<button class="btn" type="button" data-use="${l[0]}">쓰기</button>` : `<button class="plain" type="button" data-drop="${l[0]}">두고 가기</button>`}<p>${it.note}</p></div>`;
      }).join("")}</div>` : "<p>비어 있습니다. 불 켜진 건물에 들어가 보세요.</p>");
      for (const b of el.querySelectorAll("[data-use]")) b.onclick = () => on.use(+b.dataset.use);
      for (const b of el.querySelectorAll("[data-drop]")) b.onclick = () => on.drop(+b.dataset.drop);
    },
    album(P, s, I) {
      const ids = Object.keys(P), n = ids.filter(i => s.found[i]).length;
      sheet("album", `기록장 <span style="font-size:15px;color:var(--dim)">${n} / ${ids.length}</span>`, `<div class="album">${ids.map(id => {
        const f = s.found[id], p = P[id];
        return f ? `<figure><img src="${f.img}" alt="${p.name}"><figcaption><b>${p.name}</b><span>${p.text}</span><span>${esc(f.place)}</span><a href="${f.img}" download="빈새벽_${p.name}.jpg">사진 저장</a></figcaption></figure>` : `<figure><div class="none">?</div><figcaption><span style="margin-top:8px">${p.hint}</span></figcaption></figure>`;
      }).join("")}${(s.free || []).map(f => `<figure><img src="${f.img}" alt="거리 사진"><figcaption><span style="margin-top:8px">${esc(f.place)}</span><a href="${f.img}" download="빈새벽.jpg">사진 저장</a></figcaption></figure>`).join("")}</div>
      ${s.odd.length ? `<h2 style="font-size:20px;margin:30px 0 8px">주운 것들</h2><div class="items">${s.odd.map(k => `<div><span>${I[k].name}</span><p>${I[k].note}</p></div>`).join("")}</div>` : ""}`);
    },
    base(room, base, s, I, on) {
      const cozy = base.decor.reduce((a, k) => a + I[k].cozy, 0), have = [...new Set(s.bag.filter(k => I[k].decor))];
      const el = sheet("base", `${esc(base.name)}에서 지내기`, `<p style="color:var(--dim);margin-bottom:18px">아늑함 ${cozy}. 물건을 놓을수록 자고 난 뒤 더 개운합니다. 자리 ${base.decor.length} / ${room.slots.length}</p>
      <div class="items">${base.decor.map((k, i) => `<div><span>${I[k].name} <em>놓여 있음</em></span><button class="plain" type="button" data-take="${i}">가방에 넣기</button></div>`).join("")}${have.map(k => `<div><span>${I[k].name} <em>아늑함 ${I[k].cozy}</em></span><button class="btn" type="button" data-put="${k}">놓기</button></div>`).join("")}</div>
      ${have.length || base.decor.length ? "" : "<p>놓을 만한 물건이 없습니다. 담요, 스탠드, 라디오 같은 것을 찾아보세요.</p>"}<p style="margin-top:22px"><button class="plain" type="button" data-quit>이 거점 비우기</button></p>`);
      for (const b of el.querySelectorAll("[data-put]")) b.onclick = () => on.put(b.dataset.put);
      for (const b of el.querySelectorAll("[data-take]")) b.onclick = () => on.take(+b.dataset.take);
      el.querySelector("[data-quit]").onclick = on.quit;
    },
    sleep(s, go) {
      const el = sheet("sleep", "얼마나 잘까요?", [[4.6, "새벽까지"], [9, "아침까지"], [18.5, "해 질 녘까지"], [21.5, "밤까지"]].map(([h, t]) => `<button class="place" type="button" data-h="${h}"><b>${t}</b><span>${Math.round((h - s.hour + 24) % 24) || 24}시간</span></button>`).join(""));
      for (const b of el.querySelectorAll("[data-h]")) b.onclick = () => go(+b.dataset.h);
    },
    travel(places, cur, kind, go) {
      const list = places.filter(p => p.id !== cur.id);
      const el = sheet("travel", kind === "train" ? "이 열차는 어디로든 갑니다" : "기사님은 없고 노선표만 있다", list.map((p, i) => `<button class="place" type="button" data-i="${i}"><b>${p.name}</b><span>${p.line}</span></button>`).join(""));
      for (const b of el.querySelectorAll("[data-i]")) b.onclick = () => go(list[b.dataset.i]);
    },
    map(world, me, s) {
      const el = sheet("map", "둘레 지도", `<canvas width="900" height="900"></canvas><p style="color:var(--dim);margin-top:12px;font-size:13.5px">노란 점은 불 켜진 가게, 주황 집은 내 거점입니다.</p>`);
      const g = el.querySelector("canvas").getContext("2d"), K = 900 / 560, X = (x, c) => 450 + (x + c - me.x) * K, Y = (z, c) => 450 + (z + c - me.z) * K;
      g.fillStyle = "#1a2a2f"; g.fillRect(0, 0, 900, 900);
      const live = [...world.live.values()];
      const poly = (p, c, f) => { g.fillStyle = f; g.beginPath(); p.forEach((q, i) => g[i ? "lineTo" : "moveTo"](X(q[0], c.offX), Y(q[1], c.offZ))); g.closePath(); g.fill(); };
      for (const c of live) { for (const l of c.cell.land) poly(l.outer, c, l.kind === "sand" ? "#5a5340" : "#263d34"); for (const w of c.cell.water) poly(w.outer, c, "#2f5a68"); }
      g.lineCap = "round";
      for (const c of live) for (const r of c.cell.segs) { g.strokeStyle = r.w > 9 ? "#5d6f70" : "#43555a"; g.lineWidth = Math.max(1.5, r.w * K * 0.8); g.beginPath(); g.moveTo(X(r.ax, c.offX), Y(r.az, c.offZ)); g.lineTo(X(r.bx, c.offX), Y(r.bz, c.offZ)); g.stroke(); }
      for (const c of live) for (const b of c.cell.buildings) poly(b.poly, c, s.bases.some(q => q.id === b.id) ? "#f0914a" : "#7f8c86");
      for (const c of live) for (const a of c.act) if (a.kind === "door" && ["store", "mart", "dept", "sauna", "pharm"].includes(a.b.type)) { g.fillStyle = "#ffd27a"; g.beginPath(); g.arc(450 + (a.x - me.x) * K, 450 + (a.z - me.z) * K, 5, 0, 7); g.fill(); }
      for (const b of s.bases) { const p = world.fromLonLat(b.lon, b.lat), dx = (p.x - me.x) * K, dz = (p.z - me.z) * K, d = Math.max(Math.abs(dx), Math.abs(dz)), k = d > 425 ? 425 / d : 1; const m = Math.hypot(p.x - me.x, p.z - me.z); if (m > 30000) continue; g.fillStyle = "#ff9d52"; g.beginPath(); g.arc(450 + dx * k, 450 + dz * k, 10, 0, 7); g.fill(); if (k < 1) { g.font = "20px sans-serif"; g.textAlign = dx > 0 ? "right" : "left"; g.fillText(m > 1000 ? `${(m / 1000).toFixed(1)}km` : `${Math.round(m)}m`, 450 + dx * k + (dx > 0 ? -18 : 18), 457 + dz * k); } }
      g.save(); g.translate(450, 450); g.rotate(-me.yaw); g.fillStyle = "#fff"; g.beginPath(); g.moveTo(0, -17); g.lineTo(11, 13); g.lineTo(0, 7); g.lineTo(-11, 13); g.fill(); g.restore();
    },
  };
  return api;
}
