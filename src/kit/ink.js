/* 글씨가 들어간 그림. 웹 글꼴은 글자마다 조각이 나뉘어 오기 때문에, 쓴 글자의 조각이 다 왔는지 보고 늦으면 다시 그린다. */
const one = f => { const m = /^(.*?px)\s+("[^"]+"|[^,"]+)/.exec(f); return m ? `${m[1]} ${m[2].trim()}` : f; };
const add = (want, f, t) => want.set(one(f), (want.get(one(f)) || "") + t);
const missing = want => [...want].filter(([f, t]) => { try { return !document.fonts.check(f, t); } catch { return false; } });
const fetchAll = need => Promise.all(need.map(([f, t]) => document.fonts.load(f, [...new Set(t)].join("")).catch(() => {})));

/** draw(g, w, h) 로 그린 캔버스. 글꼴이 늦게 와서 다시 그리면 redo 를 부른다. */
export function ink(w, h, draw, redo) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"), want = new Map();
  g.fillText = function (t, ...a) { add(want, g.font, String(t)); return CanvasRenderingContext2D.prototype.fillText.call(g, t, ...a); };
  g.save(); const go = () => { g.restore(); g.save(); g.clearRect(0, 0, w, h); draw(g, w, h); }; go();
  const need = missing(want); if (need.length) fetchAll(need).then(() => { go(); redo?.(); });
  return c;
}
/** 큰 그림은 두 번 그리면 오래 걸리니, 어떤 글자를 쓰는지만 먼저 훑어 글꼴을 받아 둔다. */
export async function gather(list, limit = 5000) {
  const want = new Map(), stub = new Proxy({ font: "10px x" }, { get: (o, k) => (k === "fillText" ? t => add(want, o.font, String(t)) : k === "measureText" ? t => ({ width: String(t).length * 10 }) : k in o ? o[k] : () => ({ addColorStop() {} })), set: (o, k, v) => ((o[k] = v), true) });
  for (const [draw, w, h] of list) draw(stub, w, h);
  const need = missing(want); if (need.length) await Promise.race([fetchAll(need), new Promise(r => setTimeout(r, limit))]);
}
