// Page checks (Chromium through Playwright, the page opened from disk): open a figure, the card, the lit hands, the
// refusals, the view controls with pin notes on, and the phone layout.   node test/page_checks.js
// MESHGRIP_BREAK=<name> copies the page with one feature broken on purpose; each must fail a check.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = {
  handlight: "the hands are not lit", refusal: "a refusal is shown as a pass", mittencard: "the card ignores a mitten",
  testmodel: "Load the test model points at a missing file", pinsteal: "pin notes take every button, so right drag no longer turns",
  viewkeys: "R no longer resets the view", phonewide: "the panel too wide for a phone",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  handlight: ["app.js", "if (!r || !r.ok || !S.showHands) { kick(); return; }", "kick(); return;"],
  refusal: ["app.js", "v.className = \"verdict no\";", "v.className = \"verdict ok\";"],
  mittencard: ["app.js", "el.className = \"hand\" + (h.mitten ? \" mitten\" : \"\");", "el.className = \"hand\";"],
  testmodel: ["app.js", "await testScript(\"test_model/tobb_dressed.js\")", "await testScript(\"test_model/missing.js\")"],
  pinsteal: ["app.js", "    if (e.pointerType === \"touch\" && pointers.size === 2) { drag = { kind: \"two\" }; return; }\n", "    if (pinNotes && pinNotes.active()) { pinNotes.tryDrop(e.clientX, e.clientY); drag = { kind: \"none\" }; return; }\n    if (e.pointerType === \"touch\" && pointers.size === 2) { drag = { kind: \"two\" }; return; }\n"],
  viewkeys: ["app.js", "if (k === \"r\" || k === \"R\") { setView(\"reset\"); return; }", ""],
  phonewide: ["index.html", "/* what this tool adds to the shared look */", "#panel { min-width: 640px; }"],
};
// the page in a temporary folder, with the break's edit made there (the real files are never touched)
function copyPage() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "meshgrip-"));
  for (const f of ["index.html", "app.js", "style.css", "glb_core.js", "hand_core.js", "skeleton_names.js", "pin_notes.js", "coi-serviceworker.js"]) fs.copyFileSync(path.join(DIR, f), path.join(tmp, f));
  for (const d of ["vendor", "test_model"]) { fs.mkdirSync(path.join(tmp, d)); for (const f of fs.readdirSync(path.join(DIR, d))) fs.copyFileSync(path.join(DIR, d, f), path.join(tmp, d, f)); }
  if (B && EDITS[B]) { const [f, a, b] = EDITS[B], p = path.join(tmp, f), s = fs.readFileSync(p, "utf8"); if (!s.includes(a)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(p, s.replace(a, b)); }
  return tmp;
}
(async () => {
  const { chromium } = require("playwright");
  const tmp = copyPage(), url = "file://" + path.join(tmp, "index.html");
  const files = {}; for (const n of ["mixamo", "mitten", "noskin"]) { files[n] = path.join(tmp, n + ".glb"); fs.writeFileSync(files[n], F.broken[n](F.BOY)); }
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    await page.goto(url); await page.evaluate(() => localStorage.setItem("meshgrip:guide", "1"));
    check("the page opens with the drop card", await page.isVisible("#empty h1"), await page.textContent("#empty h1"));
    await page.click("#emptyTest"); await page.waitForFunction(() => (window.__meshgrip.figure && window.__meshgrip.figure.done) || document.querySelector("#toast:not([hidden])"), null, { timeout: 60000 });
    const v = await page.textContent("#verdict");
    check("Load the test model opens Tobb and the card says: the game skeleton, both hands, 30 finger bones", /The game skeleton: 121 bones, both hands, 30 finger bones\./.test(v), v.slice(0, 80));
    const hands = await page.$$eval(".hand", els => els.map(e => e.textContent));
    check("both hands are listed: 5 fingers, 15 bones each, separate", hands.length === 2 && hands.every(t => /5 fingers, 15 bones, each finger separate/.test(t)), hands.join(" | "));
    const lit = await page.evaluate(() => window.__meshgrip.handPoints || 0);
    check("the hands light up: each finger's skin drawn in its colour", lit > 1000, lit + " points");
    await page.screenshot({ path: path.join(tmp, "view.png") });
    // view controls (MeshTailor's), with Pin a note on as well
    const az0 = await page.evaluate(() => window.__meshgrip.orbit.az), box = await page.$eval("#view", e => { const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const rightDrag = async () => { await page.mouse.move(box.x, box.y); await page.mouse.down({ button: "right" }); await page.mouse.move(box.x + 120, box.y, { steps: 6 }); await page.mouse.up({ button: "right" }); };
    await rightDrag(); const az1 = await page.evaluate(() => window.__meshgrip.orbit.az);
    check("right drag turns the view", Math.abs(az1 - az0) > 0.3, (az1 - az0).toFixed(2));
    const d0 = await page.evaluate(() => window.__meshgrip.orbit.dist); await page.mouse.move(box.x, box.y); await page.mouse.wheel(0, 400); await page.waitForTimeout(100);
    const d1 = await page.evaluate(() => window.__meshgrip.orbit.dist);
    check("the wheel zooms", Math.abs(d1 - d0) > 0.01, d0.toFixed(2) + " → " + d1.toFixed(2));
    await page.focus("#view"); await page.keyboard.press("r"); const az2 = await page.evaluate(() => window.__meshgrip.orbit.az);
    check("R resets the view", Math.abs(az2) < 1e-9, az2.toFixed(3));
    await page.click("#pinNoteToggle"); const azp = await page.evaluate(() => window.__meshgrip.orbit.az); await rightDrag();
    check("with Pin a note on, right drag still turns the view", Math.abs((await page.evaluate(() => window.__meshgrip.orbit.az)) - azp) > 0.3);
    await page.mouse.click(box.x, box.y - 120); await page.waitForTimeout(100);
    const pins = await page.evaluate(() => (window.__meshgripApi.pinNotes().get() || { pins: [] }).pins.length);
    check("with Pin a note on, a left click on the figure drops a pin", pins === 1, pins + " pins");
    await page.click("#pinNoteToggle");
    // refusals and the mitten
    await page.setInputFiles("#modelInput", files.mixamo); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === "mixamo.glb");
    const vm = await page.$eval("#verdict", e => ({ cls: e.className, t: e.textContent }));
    check("a Mixamo figure is refused on the card, with the repair", /no/.test(vm.cls) && /Mixamo/.test(vm.t) && /MeshTailor/.test(vm.t), vm.t.slice(0, 90));
    await page.setInputFiles("#modelInput", files.noskin); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === "noskin.glb");
    const vn = await page.$eval("#verdict", e => ({ cls: e.className, t: e.textContent }));
    check("a figure with no bones is refused, naming the MeshTailor setting", /no/.test(vn.cls) && /Export with the body's bones/.test(vn.t), vn.t.slice(0, 90));
    await page.setInputFiles("#modelInput", files.mitten); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === "mitten.glb");
    const mr = await page.$eval("#hand-r", e => ({ cls: e.className, t: e.textContent })), ml = await page.$eval("#hand-l", e => e.className);
    check("welded fingers: the right hand is marked a mitten with the repair, the left hand is fine", /mitten/.test(mr.cls) && /Repair: in MeshTailor/.test(mr.t) && !/mitten/.test(ml), mr.t.slice(0, 90));
    check("no script errors", !errors.length, errors.join(" | "));
    if (!B) fs.copyFileSync(path.join(tmp, "view.png"), path.join(DIR, "docs", "img", "stage1_hands.png"));
    // the phone
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(url); await phone.evaluate(() => localStorage.removeItem("meshgrip:guide"));
    await phone.click("#emptyTest"); await phone.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 });
    const wide = await phone.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("#panel, #panel .card, #bar")].map(e => e.getBoundingClientRect().right), window.innerWidth) - 390);
    check("on a phone nothing reaches past the screen's edge (no sideways scrolling)", wide <= 1, Math.round(wide) + " px too wide");
    const g = await phone.$eval("#guide", e => { const r = e.getBoundingClientRect(); return { shown: !e.hidden, fits: r.left >= 0 && r.right <= window.innerWidth + 1 }; });
    check("on a phone How it works opens once and fits the screen", g.shown && g.fits, JSON.stringify(g));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
