// Two hands on a long sword and an axe, in the page (Chromium): the button when the handle has room, the prop staying in
// the first hand as it moves up the handle, the Elbow slider, the export, coming back after a reload, one hand again and
// undo. The figure's bones are read as the page poses them.   node test/twohandle_page_checks.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), G = require("../glb_core.js"), { check, done } = require("./check.js");
const BREAKS = { nohandletwo: "the button is offered for spears and staffs only", oldseat: "the prop stays at its one-hand place on the hand bone", onehandseat: "back in one hand, the hand stays up by the guard", hiltpoint: "the one-hand export gives a second point where the first hand is" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  nohandletwo: ["(rec.id === \"staff\" || rec.id === \"sword\") && window.ReachCore", "rec.id === \"staff\" && window.ReachCore"], oldseat: ["if (r.ok && hilt) {", "if (false) {"],
  onehandseat: ["if (onHandle()) { const h = handPlaces()", "if (false) { const h = handPlaces()"], hiltpoint: [" || (onHandle() && !S.two)) return null;", ") return null;"],
};
(async () => {
  const { chromium } = require("playwright"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "meshgrip-"));
  for (const f of fs.readdirSync(DIR)) if (/\.(js|css|html)$/.test(f)) fs.copyFileSync(path.join(DIR, f), path.join(tmp, f));
  fs.cpSync(path.join(DIR, "vendor"), path.join(tmp, "vendor"), { recursive: true });
  if (B) { const [a, b] = EDITS[B], p = path.join(tmp, "app.js"), s = fs.readFileSync(p, "utf8"); if (!s.includes(a)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(p, s.replace(a, b)); }
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto("file://" + path.join(tmp, "index.html")); await page.evaluate(() => localStorage.setItem("meshgrip:guide", "1"));
    const put = async (file, side) => { await page.setInputFiles("#modelInput", path.join(__dirname, "data", file)); await page.waitForFunction(n => window.__meshgrip.prop && window.__meshgrip.prop.name === n, file, { timeout: 20000 }); await page.evaluate(s => window.__meshgripApi.seat(s), side); };
    const look = () => page.evaluate(() => { const S = window.__meshgrip, at = n => { let v = null; S.figure.object.updateMatrixWorld(true); S.figure.object.traverse(o => { if (o.isBone && o.name === n && !v) v = o.matrixWorld.toArray(); }); return v; }; S.prop.object.updateMatrixWorld(true); return { r: at("hand_r"), l: at("hand_l"), mr: at("middle_01_r"), ml: at("middle_01_l"), elbow: at("lowerarm_l"), prop: S.prop.object.matrixWorld.toArray(), two: !!S.two, fit: !!(S.pose.r && S.pose.r.fit), text: document.getElementById("twoStatus").textContent, shown: !document.getElementById("twoHands").hidden }; });
    const second = () => page.evaluate(async () => (await window.__meshgripApi.exportFiles()).json.second_hand || null);
    const pos = m => [m[12], m[13], m[14]], gap = (a, b) => Math.hypot(...pos(a).map((x, i) => x - pos(b)[i])) * 1000, same = (a, b, e) => a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-4));
    // the knuckles in the prop's own space (its handle on its own y axis): how far off the handle's line, how far up it
    const onProp = (m, p) => { const q = pos(G.mul(G.invert(p), m)); return { off: Math.hypot(q[0], q[2]) * 1000, up: q[1] * 1000 }; };
    const press = async () => { await page.click("#twoBtn"); await page.waitForFunction(() => window.__meshgrip.two || window.__meshgrip.twoNote, null, { timeout: 60000 }).catch(() => {}); return look(); };
    await page.setInputFiles("#modelInput", path.join(__dirname, "data", "tobb_palm.glb")); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 });
    await put("test_axe.glb", "r"); check("an axe with a long haft offers Hold it in two hands (break nohandletwo)", (await look()).shown);
    await put("test_longsword.glb", "r"); const one = await look(); check("so does a long sword (break nohandletwo)", one.shown && !one.two);
    if (one.shown) {
      const two = await press(), R = onProp(two.mr, two.prop), L = onProp(two.ml, two.prop);
      check("the button puts both hands on the handle and the card says how far apart", two.two && /^Held in both hands, \d+ cm apart\./.test(two.text), two.text);
      check("both hands are at the handle: the knuckles within 5 cm of its line, both on its 28 cm length, the first hand nearer the blade by 8 cm or more (break oldseat)", Math.min(R.up, L.up) > 20 && Math.max(R.up, L.up) < 260 && R.off < 50 && L.off < 50 && Math.abs(R.up - L.up) > 80 && Math.abs(R.off - onProp(one.mr, one.prop).off) < 4, "right " + R.off.toFixed(0) + ", left " + L.off.toFixed(0) + " mm off it, " + "at " + R.up.toFixed(0) + " and " + L.up.toFixed(0) + " mm");
      if (!B) { fs.mkdirSync(path.join(DIR, "docs", "img"), { recursive: true }); await page.screenshot({ path: path.join(DIR, "docs", "img", "two_hands_sword.png") }); }
      await page.evaluate(() => { const e = document.getElementById("elbow"); e.dispatchEvent(new PointerEvent("pointerdown")); e.value = 25; e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }); const bent = await look();
      check("the Elbow slider swings the second elbow; both hands and the sword stay", gap(bent.elbow, two.elbow) > 8 && same(bent.l, two.l) && same(bent.r, two.r) && same(bent.prop, two.prop), "elbow " + gap(bent.elbow, two.elbow).toFixed(0) + " mm");
      const j = await second(); check("the file names the second hand's place, held", !!j && j.held === true && j.bone === "hand_l");
      await page.waitForTimeout(900); await page.reload(); await page.waitForSelector("#resume:not([hidden])", { timeout: 20000 }); await page.click("#resume");
      await page.waitForFunction(() => window.__meshgrip.two && document.getElementById("loading").hidden, null, { timeout: 60000 }).catch(() => {}); const back = await look();
      check("after a reload, Continue brings back both hands, the elbow and the sword", back.two && same(back.l, bent.l, 1e-3) && same(back.prop, bent.prop, 1e-3) && gap(back.elbow, bent.elbow) < 1);
      await page.click("#twoBtn"); const h1 = await look(), up = onProp(h1.mr, h1.prop).up, up1 = onProp(one.mr, one.prop).up;
      check("Hold it in one hand puts both arms back and the hand where it was on the handle (break onehandseat)", !h1.two && h1.fit && gap(h1.l, one.l) < 0.5 && same(h1.r, one.r, 1e-3) && same(h1.prop, one.prop, 1e-3), Math.abs(up - up1).toFixed(1) + " mm along it");
      check("the one-hand file names no second point on the handle (break hiltpoint)", !(await second()));
      await page.evaluate(() => window.__meshgripApi.undo()); const u = await look(); await page.evaluate(() => window.__meshgripApi.redo()); const d = await look();
      check("undo puts it back in two hands and redo in one", u.two && same(u.prop, back.prop, 1e-3) && same(u.l, back.l, 1e-3) && !d.two && same(d.prop, one.prop, 1e-3));
    }
    check("no script errors", !errors.length, errors.join(" | "));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
