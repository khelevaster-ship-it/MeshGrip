// The pistol in the page (Chromium): on the new hands it is held high in the web with the index finger along the frame,
// two buttons move that finger to the trigger and back, undo and a reload keep the choice, grip.json says it, and a hand
// too small for the pistol keeps the older grip and says why.   node test/pistol_page_checks.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), G = require("../glb_core.js"), { check, done } = require("./check.js");
const BREAKS = { pistolpage: "the page holds the pistol with the older grip", indexbtn: "Finger at the trigger does nothing", undoindex: "moving the finger cannot be undone", rememberindex: "the finger's place is not kept in the browser", indexjson: "grip.json does not say where the index finger is", smallhand: "a child's hand is given the man's hold, its fingers off the grip", buttonsall: "the finger buttons show for a sword too" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  pistolpage: ["app.js", "if (recipe.id === \"pistol\" && fistOn && idx) {", "if (false) {"], indexbtn: ["app.js", "() => setIndex(\"trigger\"));", "() => {});"],
  undoindex: ["app.js", "pushUndo(); p.indexAt = at;", "p.indexAt = at;"], rememberindex: ["app.js", "S.prop.indexAt = w.prop.report && w.prop.report.indexAt || undefined;", ""],
  indexjson: ["app.js", "out.prop.index_finger = S.prop.seatReport.indexAt;", ";"], smallhand: ["app.js", "if (!pistol.fits) {", "if (false) {"],
  buttonsall: ["app.js", "$(\"pistolIndex\").hidden = !(at || (r && r.tooBig)); $(\"indexRow\").hidden = !at;", "$(\"pistolIndex\").hidden = false; $(\"indexRow\").hidden = false;"],
};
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
    const look = side => page.evaluate(side => { const S = window.__meshgrip, at = n => { let v = null; S.figure.object.updateMatrixWorld(true); S.figure.object.traverse(o => { if (o.isBone && o.name === n && !v) v = o.matrixWorld.toArray(); }); return v; }; S.prop.object.updateMatrixWorld(true);
      const r = S.prop.seatReport || {}, p = S.pose[side], pressed = id => document.getElementById(id).getAttribute("aria-pressed") === "true"; return { at: r.indexAt || null, fist: !!r.fist, on: p && p.fit ? Object.keys(p.fit.touch).filter(f => p.fit.touch[f]) : [], tip: at("index_03_" + side), mid: at("middle_03_" + side), prop: S.prop.object.matrixWorld.toArray(), shown: !document.getElementById("pistolIndex").hidden, row: !document.getElementById("indexRow").hidden, frame: pressed("indexFrame"), trigger: pressed("indexTrigger"), says: document.getElementById("indexStatus").textContent, text: document.getElementById("poseStatus").textContent }; }, side);
    const pos = m => [m[12], m[13], m[14]], gap = (a, b) => Math.hypot(...pos(a).map((x, i) => x - pos(b)[i])) * 1000, same = (a, b, e) => a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-4));
    await figure("tobb_palm.glb"); await put("test_sword.glb", "r"); check("a sword shows no finger buttons (break buttonsall)", !(await look("r")).shown);
    await put("test_pistol.glb", "r"); const one = await look("r");
    check("the pistol is held the new way: every finger and the thumb on it, the index finger along the frame (break pistolpage)", one.fist && one.at === "frame" && one.on.length === 5 && one.frame && !one.trigger, one.at + "; " + one.on.join(" ") + "; " + one.text);
    if (one.row) {
      await page.click("#indexTrigger"); const two = await look("r");
      check("Finger at the trigger moves the index finger only; the pistol and the other fingers stay (break indexbtn)", two.at === "trigger" && two.trigger && gap(two.tip, one.tip) > 15 && gap(two.mid, one.mid) < 0.5 && same(two.prop, one.prop, 5e-4), "index " + gap(two.tip, one.tip).toFixed(0) + " mm, middle " + gap(two.mid, one.mid).toFixed(2) + " mm");
      check("the hand card says so", /at the trigger/.test(two.text), two.text);
      const js = await page.evaluate(async () => { const { json } = await window.__meshgripApi.exportFiles(); return json; }); check("grip.json says where the index finger is (break indexjson)", !!js.prop && js.prop.index_finger === "trigger", js.prop && js.prop.index_finger);
      await page.evaluate(() => window.__meshgripApi.undo()); const u = await look("r"); await page.evaluate(() => window.__meshgripApi.redo()); const re = await look("r");
      check("undo and redo move the finger back and forth, the buttons with it (break undoindex)", u.at === "frame" && u.frame && gap(u.tip, one.tip) < 0.5 && re.at === "trigger" && gap(re.tip, two.tip) < 0.5, u.at + ", " + re.at);
      await page.waitForTimeout(900); await page.reload(); await page.waitForSelector("#resume:not([hidden])", { timeout: 20000 }); await page.click("#resume");
      await page.waitForFunction(() => { const S = window.__meshgrip; return S.prop && S.prop.seatReport && S.prop.seatReport.fist && S.pose && S.pose.r && document.getElementById("loading").hidden; }, null, { timeout: 60000 }).catch(() => {}); const back = await look("r").catch(() => null);
      check("after a reload, Continue brings the pistol back with the finger where it was (break rememberindex)", !!back && back.at === "trigger" && gap(back.tip, two.tip) < 0.5, back && back.at + ", " + gap(back.tip, two.tip).toFixed(1) + " mm");
    }
    await put("test_pistol.glb", "l"); const left = await look("l"); check("the left hand holds it the same way (break pistolpage)", left.fist && left.at === "frame" && left.on.length === 5, left.on.join(" "));
    await figure("boy_palm.glb"); await put("test_pistol.glb", "r"); const boy = await look("r");
    check("a child's hand keeps the older grip on a man's pistol, and the page says why (break smallhand)", !boy.fist && !boy.at && boy.shown && !boy.row && /does not reach/.test(boy.says) && boy.on.length >= 2, boy.on.join(" ") + "; " + boy.says);
    check("no script errors", !errors.length, errors.join(" | "));
    if (process.env.SHOT) { await figure("tobb_palm.glb"); await put("test_pistol.glb", "r"); await page.click("#indexTrigger"); await page.screenshot({ path: process.env.SHOT }); }
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the pistol page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
