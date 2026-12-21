// Shields in the page (Chromium): on the new hands a strap shield and a buckler are held in the fist (fist_core.js), the
// card says held, the export carries the shield, and a reload brings it back.   node test/shield_page_checks.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), G = require("../glb_core.js"), { check, done } = require("./check.js");
const BREAKS = { shieldpage: "the page holds the shield with the older grip", shieldclose: "a handle too close to the shield's back is not said" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = { shieldpage: ["app.js", "} else if (recipe.id === \"shield\" && fistOn && idx) {", "} else if (false) {"], shieldclose: ["app.js", "notes: past > 0.004 ?", "notes: false ?"] };
(async () => {
  const { chromium } = require("playwright"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "meshgrip-"));
  for (const f of fs.readdirSync(DIR)) if (/\.(js|css|html)$/.test(f)) fs.copyFileSync(path.join(DIR, f), path.join(tmp, f));
  fs.cpSync(path.join(DIR, "vendor"), path.join(tmp, "vendor"), { recursive: true });
  if (B) { const [f, a, b] = EDITS[B], p = path.join(tmp, f), s = fs.readFileSync(p, "utf8"); if (!s.includes(a)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(p, s.replace(a, b)); }
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto("file://" + path.join(tmp, "index.html")); await page.evaluate(() => localStorage.setItem("meshgrip:guide", "1"));
    const figure = async file => { await page.setInputFiles("#modelInput", path.join(__dirname, "data", file)); await page.waitForFunction(f => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === f, file, { timeout: 60000 }); };
    const put = async (file, side) => { await page.evaluate(() => { if (window.__meshgrip.prop) window.__meshgrip.prop.old = true; }); await page.setInputFiles("#modelInput", path.join(__dirname, "data", file)); await page.waitForFunction(n => window.__meshgrip.prop && !window.__meshgrip.prop.old && window.__meshgrip.prop.name === n, file, { timeout: 20000 }); await page.evaluate(s => window.__meshgripApi.seat(s), side); };
    const look = side => page.evaluate(side => { const S = window.__meshgrip, p = S.pose[side], r = S.prop.seatReport || {}; S.prop.object.updateMatrixWorld(true); return { fist: !!r.fist, recipe: r && S.prop.recipe, on: p && p.fit ? ["index", "middle", "ring", "pinky"].filter(f => p.fit.touch[f]) : [], prop: S.prop.object.matrixWorld.toArray(), text: document.getElementById("poseStatus").textContent, rows: document.getElementById("missRows").textContent }; }, side);
    await figure("tobb_palm.glb");
    for (const [f, side] of [["test_buckler.glb", "l"], ["test_shield.glb", "l"], ["test_shield.glb", "r"]]) { await put(f, side); const a = await look(side); check(f + " in the " + (side === "l" ? "left" : "right") + " hand is held in the fist, at least three fingers full on its handle, with no complaint (break shieldpage)", a.fist && a.recipe === "shield" && a.on.length >= 3 && /Held\./.test(a.text) && !a.rows, a.on.join(" ") + "; " + a.text + a.rows); }
    const one = await look("r"), files = await page.evaluate(async () => Object.keys((await window.__meshgripApi.exportFiles()).files)); check("the export carries the shield", files.some(n => /_seated\.glb$/.test(n)) && files.some(n => /_with_prop\.glb$/.test(n)), files.join(" "));
    await page.waitForTimeout(900); await page.reload(); await page.waitForSelector("#resume:not([hidden])", { timeout: 20000 }); await page.click("#resume");
    await page.waitForFunction(() => { const S = window.__meshgrip; return S.prop && S.prop.seatReport && S.prop.seatReport.fist && S.pose && S.pose.r && document.getElementById("loading").hidden; }, null, { timeout: 60000 }).catch(() => {}); const back = await look("r").catch(() => null);
    check("after a reload, Continue brings the shield back as it was", !!back && back.fist && back.prop.every((x, i) => Math.abs(x - one.prop[i]) < 1e-3));
    // the same shield with its handle 1.2 cm nearer its back: the page says how far to move it
    { const b = Buffer.from(fs.readFileSync(path.join(__dirname, "data", "test_shield.glb"))), jl = b.readUInt32LE(12), j = JSON.parse(b.slice(20, 20 + jl).toString()), h = j.nodes.find(n => /handle/i.test(n.name)); h.translation = [0, 0, 0.012].map((x, i) => x + ((h.translation || [])[i] || 0)); let js = Buffer.from(JSON.stringify(j)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const rest = b.slice(20 + jl), out = Buffer.concat([b.slice(0, 20), js, rest]); out.writeUInt32LE(out.length, 8); out.writeUInt32LE(js.length, 12); const f = path.join(tmp, "close_shield.glb"); fs.writeFileSync(f, out);
      await page.setInputFiles("#modelInput", f); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "close_shield.glb", null, { timeout: 20000 }); await page.evaluate(() => window.__meshgripApi.seat("l")); const c = await look("l"); check("a handle too close to the shield's back is said, with how far to move it (break shieldclose)", /1[0-9] mm too close to the shield's back/.test(c.rows), c.rows || "nothing said"); }
    check("no script errors", !errors.length, errors.join(" | "));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the shield page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
