/* 인물 모델을 지어 public/kit/folk 에 넣는다.  node tools/folk/build.cjs <원본 VRM 폴더> [이름,이름]
   원본(README의 표): A.vrm B.vrm C.vrm(AvatarSample_A~C) BF.vrm BM.vrm(Base_Female/Male) HF.vrm HM.vrm(HairSample_Female/Male)
   개발 서버(npm run dev)와 playwright 가 필요하다. */
const fs = require("fs"), path = require("path"), { chromium } = require("playwright"), [, , dir, only] = process.argv, out = path.join(__dirname, "../../public/kit/folk");
(async () => {
  const b = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), ids = only ? only.split(",") : await import("../../src/kit/who.js").then(m => Object.keys({ ...m.WHO, ...m.TOWN })), N = Math.min(3, ids.length);
  await Promise.all([...Array(N)].map(async (_, k) => {
    const p = await b.newPage(); p.on("pageerror", e => console.error(e.message)); await p.route("**/raw/*.vrm", r => r.fulfill({ body: fs.readFileSync(path.join(dir, path.basename(new URL(r.request().url()).pathname))), contentType: "application/octet-stream" })); await p.goto("http://localhost:4321/folk.html"); await p.waitForFunction(() => window.ready2, null, { timeout: 90000 });
    for (let i = k; i < ids.length; i += N) { const r = await p.evaluate(id => bench.save(id), ids[i]), g = Buffer.from(r.gz, "base64"), m = Buffer.from(r.im, "base64"); fs.writeFileSync(path.join(out, `${ids[i]}.bin`), g); fs.writeFileSync(path.join(out, `${ids[i]}.webp`), m); console.log(ids[i], r.tris, "면", r.size.join("x"), `${Math.round(g.length / 1024)}KB + ${Math.round(m.length / 1024)}KB`); }
  })); await b.close();
})();
