// Page checks (Chromium through Playwright, the page opened from disk): open a figure, the card, the lit hands, the
// refusals, the view controls with pin notes on, and the phone layout.   node test/page_checks.js
// MESHGRIP_BREAK=<name> copies the page with one feature broken on purpose; each must fail a check.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os");
const F = require("./fixtures.js"), { check, done } = require("./check.js");
const BREAKS = {
  handlight: "the hands are not lit", refusal: "a refusal is shown as a pass", mittencard: "the card ignores a mitten",
  greysword: "Load the test model still brings the plain grey measuring sword", nomirror: "a metal prop gets nothing to reflect, so its blade is drawn nearly black",
  testmodel: "Load the test model points at a missing file", pinsteal: "pin notes take every button, so right drag no longer turns",
  viewkeys: "R no longer resets the view", phonewide: "the panel too wide for a phone",
  pickup: "a click on the prop does not pick it up", handclick: "a click on a hand does not put the prop in it", undoseat: "putting the prop in a hand cannot be undone",
  remember: "nothing is kept in the browser", exportside: "the export puts the prop on the other hand",
  poseclick: "the Fist button does nothing", undopose: "a hand shape cannot be undone", rememberpose: "the hand shape is not kept in the browser",
  fistpage: "on the new hands the page holds the sword with the old grip, not the approved fist along the knuckle creases",
  phonefold: "on a phone the view's help stays open over the figure", phonetap: "a phone's buttons stay as small as a mouse's", phoneorder: "on a phone the Grip card stays below the fold", closeup: "Look at the hand leaves the view where it was",
  projectwork: "a project file keeps the files but not what was done with them", clickroom: "the clicked handle is kept as a place in the room, not on the prop",
  wholeprop: "with no Handle piece the page takes the whole sword for its handle", bigfigure: "a figure a hundred times too big is shown at that size, away from where the grip is worked out",
  fistspear: "on the new hands the page carries a spear with the old grip, not the approved fist",
  seatpage: "the page seats the prop as it came (no recipe)", closepage: "the hand stays open on the prop", clickrepair: "a click on an unsure prop picks it up instead of setting its handle",
  zipsort: "a dropped zip is refused, not sorted", zipcopy: "the paired Handle is not put in the prop",
  zipbones: "the zip's figure carries the prop's nodes (Unreal makes them extra bones)", socketoff: "the prop's own file is not placed for the socket",
  alwayssliders: "every finger's row shows, even on a good grip", missquiet: "a missed finger's row and message are not shown", overrideset: "a finger set by hand is closed again when the hand closes", dragbones: "the fingertip drag moves another finger too",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  handlight: ["app.js", "if (!r || !r.ok || !S.showHands) { kick(); return; }", "kick(); return;"],
  refusal: ["app.js", "v.className = \"verdict no\";", "v.className = \"verdict ok\";"],
  mittencard: ["app.js", "el.className = \"hand\" + (h.mitten ? \" mitten\" : \"\");", "el.className = \"hand\";"],
  greysword: ["app.js", "await testScript(\"test_model/sword.js\")", "window.MeshGripTestModel[\"Sword.glb\"] = btoa(String.fromCharCode(...new Uint8Array(await (await fetch(\"data:model/gltf-binary;base64,GREY\")).arrayBuffer())))"],
  nomirror: ["app.js", "m.envMap = reflections();", ""],
  testmodel: ["app.js", "await testScript(\"test_model/tobb_dressed.js\")", "await testScript(\"test_model/missing.js\")"],
  pinsteal: ["app.js", "    if (e.pointerType === \"touch\" && pointers.size === 2) { drag = { kind: \"two\" }; return; }\n", "    if (pinNotes && pinNotes.active()) { pinNotes.tryDrop(e.clientX, e.clientY); drag = { kind: \"none\" }; return; }\n    if (e.pointerType === \"touch\" && pointers.size === 2) { drag = { kind: \"two\" }; return; }\n"],
  viewkeys: ["app.js", "if (k === \"r\" || k === \"R\") { setView(\"reset\"); return; }", ""],
  phonewide: ["index.html", "/* what this tool adds to the shared look */", "#panel { min-width: 640px; }"],
  pickup: ["app.js", "const ph = propHit(e.clientX, e.clientY);", "const ph = null;"],
  handclick: ["app.js", "if (S.hold) { putDown(S.hover);", "if (S.hold) { putDown(null);"],
  undoseat: ["app.js", "pushUndo(); const g = S.prop.object, rc", "const g = S.prop.object, rc"],
  remember: ["app.js", "if (S.noRemember) return;", "return;"],
  exportside: ["app.js", "h = handPlaces().find(x => x.side === p.seat.side)", "h = handPlaces().find(x => x.side !== p.seat.side)"],
  poseclick: ["app.js", "$(\"poseFist\").addEventListener(\"click\", () => setPose(S.poseSide, \"fist\"));", ""],
  undopose: ["app.js", "    pushUndo(); if (S.two) holdOne();\n    if (recipe === \"fist\")", "    if (recipe === \"fist\")"],
  rememberpose: ["app.js", "pose: S.pose ? { r: S.pose.r && S.pose.r.recipe, l: S.pose.l && S.pose.l.recipe } : null, set:", "pose: null, set:"],
  zipbones: ["app.js", "files[base + \"_gripped.glb\"] = GlbCore.addClip(r.g, { name: \"grip\", keys, extras: json }); // again", "files[base + \"_gripped.glb\"] = GlbCore.addClip(GlbCore.parse(await exportBytes()), { name: \"grip\", keys, extras: json }); // again"],
  seatpage: ["app.js", "if (recipe && !S.noSeat && window.PropCore) {", "if (false) {"],
  closepage: ["app.js", "if (!rec || rec.missing || !rec.toward || S.noClose) return;", "return;"],
  clickrepair: ["app.js", "if (ph && S.prop.seat && S.prop.seatReport && !S.prop.seatReport.sure && !S.noClickRepair) {", "if (false) {"],
  fistpage: ["app.js", "if ((recipe.id === \"sword\" || recipe.id === \"staff\") && window.FistCore && !S.noFist && FistCore.ready(S.figure.report, hand.side)) {", "if (false) {"],
  phonefold: ["app.js", "let folded = matchMedia(\"(max-width: 760px)\").matches;", "let folded = false;"], phonetap: ["index.html", "#panel button, #bar button, #closeUp, .emptycard button { min-height: 40px; }", ""], phoneorder: ["index.html", "#app:not(.nomodel) #gripCard { order: -1; }", ""],
  closeup: ["app.js", "b.getWorldPosition(S.orbit.target); S.orbit.dist = 0.55 * (S.unit || 1);", ""],
  projectwork: ["app.js", "JSON.stringify(doc, null, 1)", "JSON.stringify(Object.assign({}, doc, { set: null, pose: null, prop: doc.prop && Object.assign({}, doc.prop, { seat: null }) }), null, 1)"],
  clickroom: ["app.js", "return S.prop.object.localToWorld(new THREE.Vector3(...c)).toArray();", "return c.slice();"],
  wholeprop: ["app.js", "{ P: pp.P, handle: idx, tris, full: pp.full }", "{ P: pp.P, handle: Array.from({ length: pp.P.length / 3 }, (_, i) => i), tris, full: pp.full }"],
  bigfigure: ["app.js", "if (report.unit) gltf.scene.scale.multiplyScalar(1 / report.unit);", ""],
  fistspear: ["app.js", "if ((recipe.id === \"sword\" || recipe.id === \"staff\") && window.FistCore", "if (recipe.id === \"sword\" && window.FistCore"],
  zipsort: ["app.js", "if (/\\.zip$/i.test(f.name) && !S.noZip) {", "if (false) {"],
  zipcopy: ["app.js", "await openProp(files[it.name], it.handle ? files[it.handle] : null);", "await openProp(files[it.name], null);"],
  socketoff: ["app.js", "socket.clone().invert().multiply(place).toArray()", "place.toArray()"],
  alwayssliders: ["app.js", "const rowsFor = PoseCore.FINGERS.filter(f => missed.has(f) || setBy.has(f));", "const rowsFor = PoseCore.FINGERS.filter(f => p.misses && (missed.set(f, missed.get(f) || { text: \"\" }), true));"],
  missquiet: ["app.js", "const misses = p.misses || [];", "const misses = [];"],
  overrideset: ["app.js", "const set = S.pose && S.pose[hand.side] && S.pose[hand.side].set && Object.keys(S.pose[hand.side].set).length ? S.pose[hand.side].set : undefined;", "const set = undefined;"],
  dragbones: ["app.js", "    setByHand(d.side, d.f, best.curl, best.spread);\n", "    setByHand(d.side, d.f, best.curl, best.spread); if (d.f !== \"ring\") setByHand(d.side, \"ring\", best.curl, best.spread);\n"],
};
// the page in a temporary folder, with the break's edit made there (the real files are never touched)
function copyPage() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "meshgrip-"));
  for (const f of ["index.html", "app.js", "style.css", "suite.css", "suite.js", "pipeline_core.js", "glb_core.js", "hand_core.js", "pose_core.js", "grip_table.js", "skeleton_names.js", "pin_notes.js", "coi-serviceworker.js", "labels.js", "held_core.js", "prop_core.js", "grip_core.js", "hand_frames.js", "hand_model.js", "fist_core.js", "reach_core.js"]) fs.copyFileSync(path.join(DIR, f), path.join(tmp, f));
  for (const d of ["vendor", "test_model"]) { fs.mkdirSync(path.join(tmp, d)); for (const f of fs.readdirSync(path.join(DIR, d))) fs.copyFileSync(path.join(DIR, d, f), path.join(tmp, d, f)); }
  if (B && EDITS[B]) { const [f, a, b] = EDITS[B], p = path.join(tmp, f), s = fs.readFileSync(p, "utf8"); if (!s.includes(a)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(p, s.replace(a, () => b.replace("GREY", () => fs.readFileSync(path.join(__dirname, "data", "test_sword.glb")).toString("base64")))); }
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
    await page.click("#emptyTest"); await page.waitForFunction(() => (window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.prop) || document.querySelector("#toast:not([hidden])"), null, { timeout: 60000 });
    const v = await page.textContent("#verdict");
    check("Load the test model opens Tobb and the card says: the game skeleton, both hands, 30 finger bones", /The game skeleton: 125 bones, both hands, 30 finger bones\./.test(v), v.slice(0, 80));
    const hands = await page.$$eval(".hand", els => els.map(e => e.textContent));
    check("both hands are listed: 5 fingers, 15 bones each, separate", hands.length === 2 && hands.every(t => /5 fingers, 15 bones, each finger separate/.test(t)), hands.join(" | "));
    const lit = await page.evaluate(() => window.__meshgrip.handPoints || 0);
    check("the hands light up: each finger's skin drawn in its colour", lit > 1000, lit + " points");
    await page.screenshot({ path: path.join(tmp, "view.png") });
    // the sword: ours, painted, in a blade's and a handle's own materials, its steel lit by the room it reflects
    { const s = await page.evaluate(() => { const S = window.__meshgrip, A = window.__meshgripApi, o = A.orbit(), keep = Object.assign({}, o, { target: o.target.clone() }), out = { name: S.prop.name, parts: [], maps: 0 }, b = new THREE.Box3();
        S.prop.object.traverse(x => { if (x.isMesh) { out.parts.push(x.name); if (x.material.map && x.material.normalMap && x.material.roughnessMap) out.maps++; if (x.name === "Sword") b.expandByObject(x); } });
        const c = b.getCenter(new THREE.Vector3()), g = document.getElementById("view"), gl = g.getContext("webgl2") || g.getContext("webgl"), lum = []; o.target.copy(c); o.dist = 0.9 * (S.unit || 1); o.el = 0.1;
        return (async () => { for (const az of [-1.2, -0.4, 0.4, 1.2, 2.4]) { o.az = az; A.rotateBy(0, 0); await new Promise(r => setTimeout(r, 250)); const px = new Uint8Array(4), p = A.screenOf(c), r = g.getBoundingClientRect(), k = g.width / r.width; gl.readPixels(Math.round((p.x - r.left) * k), Math.round(g.height - (p.y - r.top) * k), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); lum.push(Math.round((px[0] + px[1] + px[2]) / 3)); }
          Object.assign(o, keep); A.rotateBy(0, 0); return Object.assign(out, { lum }); })(); });
      check("Load the test model brings our own sword: a Sword and a Handle, both painted (break greysword)", s.name === "Sword.glb" && s.parts.slice().sort().join() === "Handle,Sword" && s.maps === 2, s.name + ": " + s.parts.join(", ") + ", " + s.maps + " painted");
      check("its steel shows as steel from five sides: never near black, never burnt out white (break nomirror)", s.maps === 2 && s.lum.every(x => x > 70 && x < 252), "brightness " + s.lum.join(", ")); }
    // the prop: beside the figure, picked up, put in the right hand, exported on the hand bone
    check("the test sword waits beside the figure", await page.evaluate(() => !!(window.__meshgrip.prop && !window.__meshgrip.prop.seat)));
    const at = async v => page.evaluate(w => { const a = window.__meshgripApi; return a.screenOf(new THREE.Vector3(...w)); }, v);
    const handleAt = await page.evaluate(() => { const S = window.__meshgrip, b = new THREE.Box3(); S.prop.object.traverse(o => { if (o.isMesh && o.name === "Handle") b.expandByObject(o); }); return b.getCenter(new THREE.Vector3()).toArray(); });
    const palmR = await page.evaluate(() => window.__meshgripApi.handPlaces().find(h => h.side === "r").palm.toArray());
    const hs = await at(handleAt); await page.mouse.click(hs.x, hs.y);
    check("a click on the prop picks it up (it follows the cursor)", await page.isVisible("#holding"), await page.textContent("#holding"));
    const ps = await at(palmR); await page.mouse.move(ps.x, ps.y, { steps: 8 });
    check("carried over the right hand, the hand lights up", await page.evaluate(() => (window.__meshgrip.hover || {}).side === "r"));
    await page.mouse.click(ps.x, ps.y);
    const seat = await page.evaluate(() => window.__meshgrip.prop.seat && window.__meshgrip.prop.seat.side);
    check("a click on the hand puts the prop in the right hand, and Export turns on", seat === "r" && !(await page.isDisabled("#export")), "seat " + seat);
    const b64 = await page.evaluate(async () => { const u8 = await window.__meshgripApi.exportBytes(); let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); });
    const G = require("../glb_core.js"), ex = G.parse(new Uint8Array(Buffer.from(b64, "base64"))), ej = ex.json, grip = ej.nodes.findIndex(n => n.name === "grip_r"), par = ej.nodes.findIndex(n => (n.children || []).includes(grip));
    check("Export: the prop hangs on hand_r in the file, unskinned", grip >= 0 && ej.nodes[par] && ej.nodes[par].name === "hand_r" && ej.nodes[grip].children.every(i => ej.nodes[i].skin === undefined), "parent " + (ej.nodes[par] || {}).name);
    { const W = G.nodeWorlds(ej).world[grip], pw = await page.evaluate(() => { const S = window.__meshgrip; S.prop.object.children[0].updateMatrixWorld(true); return S.prop.object.children[0].matrixWorld.toArray(); });
      let d = 0; for (let k = 12; k < 15; k++) d = Math.max(d, Math.abs(W[k] - pw[k])); check("Export: the prop is in the file where it is on screen (within 0.1 mm)", d < 1e-4, (d * 1000).toFixed(4) + " mm"); }
    fs.writeFileSync(path.join(tmp, "gripped.glb"), Buffer.from(b64, "base64"));
    await page.focus("#view"); await page.keyboard.press("Control+z");
    const afterUndo = await page.evaluate(() => window.__meshgrip.prop.seat);
    await page.keyboard.press("Control+y");
    const afterRedo = await page.evaluate(() => window.__meshgrip.prop.seat && window.__meshgrip.prop.seat.side);
    check("Ctrl+Z takes the prop back out of the hand, Ctrl+Y puts it back", afterUndo === null && afterRedo === "r", "undo " + JSON.stringify(afterUndo) + ", redo " + afterRedo);
    // hand shapes: Fist on the right hand, on screen, undone and redone
    const turnedBones = () => page.evaluate(() => { let n = 0; for (const [, b] of window.__meshgrip.figure.bones) if (!b.quaternion.equals(b.userData.restQ)) n++; return n; });
    await page.click("#poseR"); await page.click("#poseFist");
    await page.waitForFunction(() => window.__meshgrip.pose && window.__meshgrip.pose.r && window.__meshgrip.pose.r.recipe === "fist", null, { timeout: 30000 }).catch(() => {});
    const st = await page.textContent("#poseStatus"), nT = await turnedBones();
    check("Fist on the right hand turns its 15 thumb and finger bones on screen, and the card says so", nT === 15 && /Fist on the right hand/.test(st), nT + " bones; " + st);
    const gripOf = () => page.evaluate(() => window.__meshgrip.pose.r && window.__meshgrip.pose.r.recipe);
    await page.focus("#view"); await page.keyboard.press("Control+z"); const nU = await turnedBones(), gU = await gripOf(), seatU = await page.evaluate(() => window.__meshgrip.prop.seat && window.__meshgrip.prop.seat.side);
    await page.keyboard.press("Control+y"); const nR = await turnedBones(), gR = await gripOf();
    check("Ctrl+Z gives the hand back its grip on the sword (the sword stays in it), Ctrl+Y makes the fist again", gU === "sword" && nU === 17 && seatU === "r" && gR === "fist" && nR === 15, gU + " " + nU + " then " + gR + " " + nR + ", sword in " + seatU);
    // the zip: the figure with nothing added (Unreal makes a hung prop into bones), the prop alone, where to attach it
    const z = await page.evaluate(async () => { const { files, json } = await window.__meshgripApi.exportFiles(); const b64 = u8 => { let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); };
      const out = { names: Object.keys(files), json }; for (const n of out.names) { const k = (n.match(/_(gripped|seated|with_prop)\.glb$/) || [])[1]; if (k) out[k] = b64(files[n]); } return out; });
    check("Export gives the figure, the prop on its own, the figure with the prop (for Blender), grip.json and a README", ["_gripped.glb", "_seated.glb", "_with_prop.glb", "grip.json", "README.txt"].every(e => z.names.some(n => n.endsWith(e))), z.names.join(", "));
    const zf = z.gripped ? G.parse(new Uint8Array(Buffer.from(z.gripped, "base64"))) : null, fig0 = G.parse(F.read(path.join(__dirname, "data", "tobb_palm.glb")));
    check("the zip's figure has nothing added to its skeleton or nodes (125 bones, no prop nodes) and carries the clip grip", zf && zf.json.nodes.length === fig0.json.nodes.length && zf.json.skins[0].joints.length === fig0.json.skins[0].joints.length && Math.max(...zf.json.skins.map(x => x.joints.length)) === 125 && !zf.json.nodes.some(n => /^grip_/.test(n.name || "")) && (zf.json.animations || []).some(a => a.name === "grip"), zf ? zf.json.nodes.length + " nodes" : "missing");
    if (zf && z.seated && z.with_prop) {
      const sj = G.parse(new Uint8Array(Buffer.from(z.seated, "base64"))).json, wj = G.parse(new Uint8Array(Buffer.from(z.with_prop, "base64"))).json, so = z.json.socket;
      const hw = G.nodeWorlds(zf.json).world[zf.json.nodes.findIndex(n => n.name === so.bone)], q = so.rotation_xyzw, [x, y, zq, w] = q;
      const S = Float64Array.from([1 - 2 * (y * y + zq * zq), 2 * (x * y + zq * w), 2 * (x * zq - y * w), 0, 2 * (x * y - zq * w), 1 - 2 * (x * x + zq * zq), 2 * (y * zq + x * w), 0, 2 * (x * zq + y * w), 2 * (y * zq - x * w), 1 - 2 * (x * x + y * y), 0, so.location_m[0], so.location_m[1], so.location_m[2], 1]);
      const root = sj.nodes[sj.scenes[sj.scene || 0].nodes[0]], viaSocket = G.mul(G.mul(hw, S), G.nodeLocal(root)), onHand = G.nodeWorlds(wj).world[wj.nodes.findIndex(n => n.name === "grip_r")];
      let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(viaSocket[k] - onHand[k]));
      check("the prop's own file on a socket at the given place lands where the prop is in the hand (within 0.1 mm)", d < 1e-4 && so.bone === "hand_r", (d * 1000).toFixed(4) + " mm, socket on " + so.bone);
    } else check("the prop's own file on a socket at the given place lands where the prop is in the hand (within 0.1 mm)", false, "files missing");
    await page.waitForTimeout(900); await page.reload(); await page.waitForTimeout(500);
    const canResume = await page.isVisible("#resume");
    if (canResume) { await page.click("#resume"); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 }); }
    check("kept in this browser: after a reload, Continue brings back the figure and the prop in its hand", canResume && await page.evaluate(() => !!(window.__meshgrip.prop && window.__meshgrip.prop.seat && window.__meshgrip.prop.seat.side === "r")));
    check("kept in this browser: the right hand comes back as a fist", canResume && await page.evaluate(() => !!(window.__meshgrip.pose && window.__meshgrip.pose.r && window.__meshgrip.pose.r.recipe === "fist")) && (await turnedBones()) === 15);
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
    await page.setInputFiles("#modelInput", path.join(tmp, "gripped.glb")); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === "gripped.glb");
    const vg = await page.textContent("#verdict"), gotProp = await page.evaluate(() => { let f = false; window.__meshgrip.figure.object.traverse(o => { if (o.name === "grip_r" && o.parent && o.parent.name === "hand_r") f = true; }); return f; });
    check("the exported file opens again: the game skeleton, with the prop on the hand bone", /The game skeleton/.test(vg) && gotProp, vg.slice(0, 50));
    // a zip of pieces (as MeshShears exports): the figure, a Sword and its Handle kept joined, a Belt; the figure and the Sword
    // with its Handle open, the Belt is left out as worn and the card says so
    { const FF = require("../vendor/fflate.min.js"), sw = new Uint8Array(F.read(path.join(__dirname, "data", "test_sword.glb")));
      const zip = FF.zipSync({ "Tobb.glb": new Uint8Array(F.read(F.TOBB)), "Tobb_Sword.glb": sw, "Tobb_Handle.glb": sw, "Tobb_Belt.glb": sw, "Tobb.joins.json": new TextEncoder().encode(JSON.stringify({ joins: [{ a: "Sword", b: "Handle" }] })) });
      fs.writeFileSync(path.join(tmp, "pieces.zip"), zip);
      await page.evaluate(() => { window.__meshgrip.prop = null; });
      await page.setInputFiles("#modelInput", path.join(tmp, "pieces.zip"));
      await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.name === "Tobb.glb", null, { timeout: 60000 }).catch(() => {});
      const zr = await page.evaluate(() => { const S = window.__meshgrip; let handles = 0; if (S.prop) S.prop.object.traverse(o => { if (o.isMesh && o.name === "Handle") handles++; });
        return { figure: S.figure && S.figure.name, prop: S.prop && S.prop.name, label: S.prop && S.prop.label, grip: S.prop && S.prop.grip, handles, kids: S.prop ? S.prop.object.children.length : 0, toast: document.getElementById("toast").textContent }; });
      check("a zip of pieces: the figure and the Sword open, its Handle in the same prop; the Belt is left out as worn and the card says so",
        zr.figure === "Tobb.glb" && zr.prop === "Tobb_Sword.glb" && zr.label === "Sword" && zr.grip === "sword" && zr.kids === 2 && zr.handles > 0 && /Opened Sword with its handle/.test(zr.toast) && /worn[^.]*Belt/.test(zr.toast), JSON.stringify(zr)); }
    // stage 5 seating: the zip's Sword went into the right hand turned onto the palm's line by its Handle piece; an even
    // Club with no Handle says it is unsure, and one click on it sets the handle there
    { await page.evaluate(() => window.__meshgripApi.seat("r"));
      const sw = await page.evaluate(() => { const p = window.__meshgrip.prop, r = p.seatReport; return r ? { recipe: r.recipe, from: r.from, sure: r.sure, text: document.getElementById("propStatus").textContent } : null; });
      check("seat: the Sword is seated by the sword recipe, by its Handle piece, and the card says the grip", !!sw && sw.recipe === "sword" && sw.from === "piece" && sw.sure && /Sword grip/.test(sw.text) && /Handle piece/.test(sw.text), JSON.stringify(sw));
      // stage 6: the test sword on its own (its own Handle piece; the zip's Handle above is a copy of the whole sword) goes in
      // the right hand, which closes on it, and the card names the fingers on the prop
      await page.setInputFiles("#modelInput", path.join(__dirname, "data", "test_sword.glb")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "test_sword.glb", null, { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => window.__meshgripApi.seat("r"));
      const hd = await page.evaluate(() => { const p = window.__meshgrip.pose.r; return p ? { recipe: p.recipe, on: p.fit ? Object.keys(p.fit.touch).filter(f => p.fit.touch[f]) : [], deep: p.fit && p.fit.deepest, text: document.getElementById("poseStatus").textContent } : null; });
      check("held: the right hand closes on the test sword, at least three fingers on it, and the card says which (break closepage)", !!hd && hd.recipe === "sword" && hd.on.length >= 3 && /Touching the prop/.test(hd.text), JSON.stringify(hd));
      const V = [], Fc = []; for (let x = 0; x <= 40; x += 2) for (let k = 0; k < 12; k++) { const a = k / 12 * 2 * Math.PI; V.push("v " + (x / 100).toFixed(3) + " " + (0.015 * Math.cos(a)).toFixed(4) + " " + (0.015 * Math.sin(a)).toFixed(4)); }
      for (let i = 0; i < 20; i++) for (let k = 0; k < 12; k++) { const a = i * 12 + k + 1, b = i * 12 + (k + 1) % 12 + 1; Fc.push("f " + a + " " + (b + 12) + " " + b, "f " + a + " " + (a + 12) + " " + (b + 12)); }
      fs.writeFileSync(path.join(tmp, "Club.obj"), "o Club\n" + V.join("\n") + "\n" + Fc.join("\n") + "\n");
      await page.setInputFiles("#modelInput", path.join(tmp, "Club.obj")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "Club.obj", null, { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => window.__meshgripApi.seat("r")); await page.waitForTimeout(200);
      const un = await page.evaluate(() => { const r = window.__meshgrip.prop.seatReport, el = document.getElementById("unsureNote"); return { sure: r && r.sure, note: el ? el.textContent : "" }; });
      // a click on the bar, near its end away from the hand
      const tgt = await page.evaluate(() => { const S = window.__meshgrip, box = new THREE.Box3().setFromObject(S.prop.object), h = window.__meshgripApi.handPlaces().find(x => x.side === "r");
        let best = null; S.prop.object.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); const d = v.distanceTo(h.palm); if (!best || d > best.d) best = { d, p: v.toArray() }; } });
        // aim between the far end and the bar's middle, on its line
        const c = box.getCenter(new THREE.Vector3()), q = new THREE.Vector3(...best.p).lerp(c, 0.35); const o = window.__meshgripApi.orbit(); o.target.copy(q); o.dist = 0.6; window.__meshgripApi.rotateBy(0, 0); return q.toArray(); });
      await page.waitForTimeout(200);
      // the point a little in from the very end, on the side facing the camera: aim at the bar's middle line there
      const sp = await page.evaluate(p => window.__meshgripApi.screenOf(new THREE.Vector3(...p)), tgt);
      await page.mouse.click(sp.x, sp.y); await page.waitForTimeout(300);
      const fx = await page.evaluate(() => { const p = window.__meshgrip.prop, r = p.seatReport; return { from: r && r.from, sure: r && r.sure, holding: !!window.__meshgrip.hold, note: !!document.getElementById("unsureNote"), at: p.clickAt }; });
      if (fx.holding) await page.keyboard.press("Escape");
      check("unsure: a Club with no Handle and both ends alike says it is not sure, on the card", un.sure === false && /not sure/.test(un.note), JSON.stringify(un));
      check("click: one click on the unsure prop sets its handle there and seats it again, sure (break clickrepair)", fx.from === "click" && fx.sure && !fx.note && !fx.holding, JSON.stringify(fx)); }
    // stage 7: a good grip shows no sliders; a planted miss opens only that finger's row with its plain message; a finger
    // set by hand stays as set when the hand closes again; the fingertip drag moves only that finger, through its sliders
    { await page.setInputFiles("#modelInput", path.join(__dirname, "data", "test_sword.glb")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "test_sword.glb", null, { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => window.__meshgripApi.seat("r"));
      const good = await page.evaluate(() => ({ sliders: document.querySelectorAll("#missRows input[type=range]").length, rows: document.querySelectorAll("#missRows .missRow").length, text: document.getElementById("poseStatus").textContent }));
      check("good grip: the test sword held shows no sliders and says \"Held. All fingers touch.\" (break alwayssliders)", good.sliders === 0 && good.rows === 0 && /Held\. All fingers touch\./.test(good.text), JSON.stringify(good));
      // a dagger whose handle (6 cm, a Handle piece) is shorter than the hand, with a cross and a blade
      const V = [], Fc = [], ring = (x, r, k) => { const a = k / 16 * 2 * Math.PI; return "v " + x.toFixed(4) + " " + (r * Math.cos(a)).toFixed(4) + " " + (r * Math.sin(a)).toFixed(4); };
      for (let i = 0; i <= 12; i++) for (let k = 0; k < 16; k++) V.push(ring(i * 0.005, 0.011, k));
      for (let i = 0; i < 12; i++) for (let k = 0; k < 16; k++) { const a = i * 16 + k + 1, b = i * 16 + (k + 1) % 16 + 1; Fc.push("f " + a + " " + b + " " + (a + 16), "f " + b + " " + (b + 16) + " " + (a + 16)); }
      const boxObj = (n0, x0, x1, y0, y1, z0, z1) => { const v = [], f = []; for (const x of [x0, x1]) for (const y of [y0, y1]) for (const z of [z0, z1]) v.push("v " + x + " " + y + " " + z); for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) f.push("f " + [a, b, c].map(i => i + n0).join(" "), "f " + [a, c, d].map(i => i + n0).join(" ")); return { v, f }; };
      const cr = boxObj(V.length + 1, 0.06, 0.075, -0.04, 0.04, -0.008, 0.008), bl = boxObj(V.length + 9, 0.075, 0.26, -0.015, 0.015, -0.002, 0.002);
      fs.writeFileSync(path.join(tmp, "Dagger.obj"), "o Handle\n" + V.join("\n") + "\n" + Fc.join("\n") + "\no Dagger\n" + cr.v.concat(bl.v).join("\n") + "\n" + cr.f.concat(bl.f).join("\n") + "\n");
      await page.setInputFiles("#modelInput", path.join(tmp, "Dagger.obj")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "Dagger.obj", null, { timeout: 20000 }).catch(() => {});
      await page.evaluate(() => window.__meshgripApi.seat("r"));
      const miss = await page.evaluate(() => ({ rows: [...document.querySelectorAll("#missRows .missRow")].map(r => r.dataset.finger), text: [...document.querySelectorAll("#missRows .missText")].map(e => e.textContent), sliders: document.querySelectorAll("#missRows input[type=range]").length }));
      // (held in a tight fist, the 6 cm handle is about three fingers wide: the fingers past its end get rows, no others)
      const NM = { pinky: "little finger", ring: "ring finger" };
      check("miss: a dagger handle shorter than the hand opens rows only for the fingers past its end (the little finger's among them), each saying \"The handle is shorter than the hand. The ... closed beside it.\" (break missquiet)",
        miss.rows.length >= 1 && miss.rows.length <= 2 && miss.rows.includes("pinky") && miss.rows.every((f, i) => NM[f] && miss.text[i] === "The handle is shorter than the hand. The " + NM[f] + " closed beside it.") && miss.sliders === 2 * miss.rows.length, JSON.stringify(miss));
      // the little finger set by hand (Curl 30), then the hand closed again: it stays at 30, marked set by you
      await page.evaluate(() => { const c = document.getElementById("curl-pinky"); if (!c) return; c.dispatchEvent(new Event("pointerdown")); c.value = 30; c.dispatchEvent(new Event("input")); c.dispatchEvent(new Event("change")); });
      const setB = await page.evaluate(() => window.__meshgrip.pose.r && window.__meshgrip.pose.r.bends.pinky.slice());
      await page.evaluate(() => window.__meshgripApi.seat("r"));
      const after = await page.evaluate(() => ({ b: window.__meshgrip.pose.r.bends.pinky.slice(), row: (document.querySelector("#row-pinky .missText") || {}).textContent || "", set: !!(window.__meshgrip.pose.r.set || {}).pinky }));
      check("set by you: the little finger set to Curl 30 stays there when the hand closes again, and its row says so (break overrideset)", !!setB && after.set && after.b.every((x, k) => Math.abs(x - setB[k]) < 0.01) && /set by you/.test(after.row), JSON.stringify({ setB, after }));
      // the fingertip drag: only the little finger's bones move, and its two sliders follow
      const bonesNow = () => page.evaluate(() => { const S = window.__meshgrip, ch = S.figure.report.hands.r.chains, out = {}; for (const f in ch) out[f] = ch[f].map(j => S.figure.bones.get(j).quaternion.toArray()); return out; });
      // (the view turned onto the right hand first, so its fingertip is on the open part of the screen, not under the panel)
      await page.evaluate(() => { const h = window.__meshgripApi.handPlaces().find(x => x.side === "r"), o = window.__meshgripApi.orbit(); o.target.copy(h.palm); o.dist = 0.5; window.__meshgripApi.rotateBy(0, 0); }); await page.waitForTimeout(200);
      const b0 = await bonesNow(), c0 = await page.evaluate(() => document.getElementById("curl-pinky") && +document.getElementById("curl-pinky").value);
      const tipS = await page.evaluate(() => { const S = window.__meshgrip, q = PoseCore.tipAt(S.figure.report, "r", "pinky", S.pose.r.turns); return window.__meshgripApi.screenOf(new THREE.Vector3(...q)); });
      await page.evaluate(() => window.__meshgripApi.startDrag("r", "pinky"));
      // (dragged 50 px toward the wrist, which opens or closes the finger whatever way the view faces)
      const wr = await page.evaluate(() => { const h = window.__meshgripApi.handPlaces().find(x => x.side === "r"); return window.__meshgripApi.screenOf(h.palm); });
      const dl = Math.hypot(wr.x - tipS.x, wr.y - tipS.y) || 1, dx = (wr.x - tipS.x) / dl * 50, dy = (wr.y - tipS.y) / dl * 50;
      await page.mouse.move(tipS.x, tipS.y); await page.mouse.down(); await page.mouse.move(tipS.x + dx, tipS.y + dy, { steps: 4 }); await page.mouse.up();
      const b1 = await bonesNow(), c1 = await page.evaluate(() => document.getElementById("curl-pinky") && +document.getElementById("curl-pinky").value);
      const movedF = Object.keys(b0).filter(f => b0[f].some((q, k) => q.some((x, i) => Math.abs(x - b1[f][k][i]) > 1e-6)));
      check("drag: dragging the little fingertip moves only the little finger, through its Curl and Spread sliders (break dragbones)", movedF.length === 1 && movedF[0] === "pinky" && c1 !== c0, "moved: " + movedF.join(", ") + "; curl " + c0 + " → " + c1 + "; tip on screen at " + Math.round(tipS.x) + ", " + Math.round(tipS.y)); }
    // hands stage 6: a figure with the new hands (the palm's two bones) holds the test sword in the approved fist: every
    // finger on the handle, the thumb over the fingers (break fistpage)
    { await page.setInputFiles("#modelInput", path.join(__dirname, "data", "tobb_palm.glb")); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.figure.report.skel.byName.has("ring_metacarpal_r"), null, { timeout: 60000 }).catch(() => {});
      await page.setInputFiles("#modelInput", path.join(__dirname, "data", "test_sword.glb")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "test_sword.glb", null, { timeout: 20000 }).catch(() => {});
      const t0 = Date.now(); await page.evaluate(() => window.__meshgripApi.seat("r")); const secs = (Date.now() - t0) / 1000;
      const fz = await page.evaluate(() => { const S = window.__meshgrip, p = S.pose.r; return p ? { recipe: p.recipe, fist: !!(S.prop.seatReport && S.prop.seatReport.fist), on: p.fit ? Object.keys(p.fit.touch).filter(f => p.fit.touch[f]) : [], text: document.getElementById("poseStatus").textContent } : null; });
      check("new hands: the test sword is held in the approved fist, all four fingers on the handle, in under 30 s (break fistpage)", !!fz && fz.recipe === "sword" && fz.fist && ["index", "middle", "ring", "pinky"].every(f => fz.on.includes(f)) && secs < 30, JSON.stringify(fz) + " " + secs.toFixed(1) + " s"); }
    // a spear carried in one hand: the same fist (break fistspear)
    { await page.setInputFiles("#modelInput", path.join(__dirname, "data", "test_spear.glb")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "test_spear.glb", null, { timeout: 20000 }).catch(() => {});
      const t0 = Date.now(); await page.evaluate(() => window.__meshgripApi.seat("r")); const secs = (Date.now() - t0) / 1000;
      const fz = await page.evaluate(() => { const S = window.__meshgrip, p = S.pose.r; return p ? { recipe: p.recipe, fist: !!(S.prop.seatReport && S.prop.seatReport.fist), on: p.fit ? Object.keys(p.fit.touch).filter(f => p.fit.touch[f]) : [] } : null; });
      check("new hands: the test spear is carried in the approved fist, in under 30 s (break fistspear)", !!fz && fz.recipe === "staff" && fz.fist && fz.on.length >= 2 && secs < 30, JSON.stringify(fz) + " " + secs.toFixed(1) + " s"); }
    check("no script errors", !errors.length, errors.join(" | "));
    if (!B) fs.copyFileSync(path.join(tmp, "view.png"), path.join(DIR, "docs", "img", "stage1_hands.png"));
    // a project file, saved here and opened in another browser: a sword whose handle was clicked, and a fist on the left
    { const palm = path.join(__dirname, "data", "tobb_palm.glb"), bar = path.join(tmp, "Sword_bar.obj"), V = [], Fc = []; for (let i = 0; i <= 40; i++) for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * Math.PI; V.push("v " + (0.014 * Math.cos(a)).toFixed(5) + " " + (i * 0.02).toFixed(4) + " " + (0.014 * Math.sin(a)).toFixed(5)); }
      for (let i = 0; i < 40; i++) for (let k = 0; k < 16; k++) { const a = i * 16 + k + 1, b = i * 16 + (k + 1) % 16 + 1; Fc.push("f " + a + " " + (a + 16) + " " + b, "f " + b + " " + (a + 16) + " " + (b + 16)); } fs.writeFileSync(bar, V.concat(Fc).join("\n"));
      const look = p => p.evaluate(() => { const S = window.__meshgrip, inv = S.prop.object.matrixWorld.clone(); S.figure.object.updateMatrixWorld(true); S.prop.object.updateMatrixWorld(true); inv.copy(S.prop.object.matrixWorld).invert(); let b = null; S.figure.object.traverse(o => { if (o.isBone && o.name === "middle_01_r" && !b) b = o; }); return { up: b.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).y, seat: S.prop.seat && S.prop.seat.side, left: S.pose.l && S.pose.l.recipe, right: S.pose.r && S.pose.r.recipe, from: S.prop.seatReport && S.prop.seatReport.from }; });
      const openIn = async (p, f, name) => { await p.setInputFiles("#modelInput", f); await p.waitForFunction(n => window.__meshgrip.prop && window.__meshgrip.prop.name === n && window.__meshgrip.figure.done, name, { timeout: 60000 }); };
      await page.evaluate(() => { window.__meshgrip.figure.done = false; }); await page.setInputFiles("#modelInput", palm); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 }); await openIn(page, bar, "Sword_bar.obj");
      await page.evaluate(() => { const S = window.__meshgrip, A = window.__meshgripApi; A.seat("r"); S.prop.object.updateMatrixWorld(true); A.clickHandle(S.prop.object.localToWorld(new THREE.Vector3(0, 0.62, 0))); }); await page.click("#poseL"); await page.click("#poseFist"); await page.waitForFunction(() => window.__meshgrip.pose.l, null, { timeout: 30000 });
      const was = await look(page), z = await page.evaluate(() => { const u8 = window.__meshgripApi.projectFile(); let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }), zf = path.join(tmp, "work_project.zip"); fs.writeFileSync(zf, Buffer.from(z, "base64"));
      const other = await (await browser.newContext()).newPage(); await other.goto(url); await other.evaluate(() => localStorage.setItem("meshgrip:guide", "1")); await openIn(other, zf, "Sword_bar.obj"); await other.waitForFunction(() => /Opened the project/.test(document.getElementById("toast").textContent), null, { timeout: 60000 }).catch(() => {}); const now = await look(other); await other.close();
      check("a click on the handle holds it where it was clicked", Math.abs(was.up - 0.62) < 0.05 && was.from === "click", JSON.stringify(was));
      check("a project file saved here opens in another browser with the prop in the same hand at the same place, and the other hand's fist (breaks projectwork, clickroom)", now.seat === "r" && now.left === "fist" && now.right === "sword" && Math.abs(now.up - was.up) < 0.001, JSON.stringify(now)); }
    // the failure sweep on the page: a sword with no Handle piece, then a figure in centimetres
    { const sw = path.join(tmp, "plain_sword.glb"), bigF = path.join(tmp, "big.glb"); fs.writeFileSync(sw, F.edit(path.join(__dirname, "data", "test_sword.glb"), json => { for (const o of [...json.nodes, ...json.meshes]) if (/handle/i.test(o.name || "")) o.name = "Part"; })); fs.writeFileSync(bigF, F.broken.scaled(path.join(__dirname, "data", "tobb_palm.glb")));
      const open = async f => { await page.evaluate(() => { window.__meshgrip.figure.done = false; }); await page.setInputFiles("#modelInput", f); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 }); };
      // the knuckles in the sword's own space: how far up its length, how far off its line (its handle is 0 to 0.1 m up)
      const at = () => page.evaluate(() => { const S = window.__meshgrip, v = new THREE.Vector3(); S.figure.object.updateMatrixWorld(true); S.prop.object.updateMatrixWorld(true); let m = null; S.prop.object.traverse(o => { if (o.isMesh && !m) m = o; }); let b = null; S.figure.object.traverse(o => { if (o.isBone && o.name === "middle_01_r" && !b) b = o; }); b.getWorldPosition(v); S.prop.object.children[0].worldToLocal(v); return { up: v.y, off: Math.hypot(v.x, v.z), from: S.prop.seatReport && S.prop.seatReport.from, text: document.getElementById("poseStatus").textContent }; });
      await open(path.join(__dirname, "data", "tobb_palm.glb")); await page.setInputFiles("#modelInput", sw); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "plain_sword.glb", null, { timeout: 20000 }); await page.evaluate(() => window.__meshgripApi.seat("r"));
      const a = await at(); check("a sword with no Handle piece is held at its handle, not by the blade (break wholeprop)", a.from === "guess" && a.up > -0.03 && a.up < 0.13 && a.off < 0.08, JSON.stringify(a));
      await open(bigF); await page.setInputFiles("#modelInput", path.join(__dirname, "data", "test_sword.glb")); await page.waitForFunction(() => window.__meshgrip.prop && window.__meshgrip.prop.name === "test_sword.glb", null, { timeout: 20000 }); await page.evaluate(() => window.__meshgripApi.seat("r"));
      const b = await at(); check("a figure a hundred times too big is shown at its true size with the sword in its hand (break bigfigure)", b.up > -0.03 && b.up < 0.13 && b.off < 0.08 && /All fingers touch/.test(b.text), JSON.stringify(b)); }
    // the phone
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    await phone.goto(url); await phone.evaluate(() => localStorage.removeItem("meshgrip:guide"));
    await phone.click("#emptyTest"); await phone.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && window.__meshgrip.prop, null, { timeout: 60000 });
    const wide = await phone.evaluate(() => Math.max(document.documentElement.scrollWidth, ...[...document.querySelectorAll("#panel, #panel .card, #bar")].map(e => e.getBoundingClientRect().right), window.innerWidth) - 390);
    check("on a phone nothing reaches past the screen's edge (no sideways scrolling)", wide <= 1, Math.round(wide) + " px too wide");
    const g = await phone.$eval("#guide", e => { const r = e.getBoundingClientRect(); return { shown: !e.hidden, fits: r.left >= 0 && r.right <= window.innerWidth + 1 }; });
    check("on a phone How it works opens once and fits the screen", g.shown && g.fits, JSON.stringify(g));
    // on a phone, with the guide put away: the figure in view, the Grip card on screen, everything big enough to tap
    { await phone.evaluate(() => { document.getElementById("guide").hidden = true; return window.__meshgripApi.seat("r"); }); await phone.waitForTimeout(300);
      const m = await phone.evaluate(() => { const box = q => document.querySelector(q).getBoundingClientRect(), v = box("#stage"), h = box("#help"), small = []; for (const e of document.querySelectorAll("#bar button, #panel button, #closeUp, #helpHead")) { const r = e.getBoundingClientRect(); if (r.width && !e.classList.contains("suite-fold") && r.height < 40) small.push(e.id || e.textContent.trim()); } return { help: h.width * h.height / v.width / v.height, grip: box("#gripCard").top, status: box("#propStatus").bottom, h: innerHeight, small }; });
      check("on a phone the view's help is folded away: under 6% of the view (break phonefold)", m.help < 0.06, (m.help * 100).toFixed(0) + "%");
      check("on a phone every button is at least 40 px high (break phonetap)", !m.small.length, m.small.join(", "));
      check("on a phone the Grip card, with what the hand holds, is on screen under the figure (break phoneorder)", m.status < m.h, Math.round(m.status) + " of " + m.h);
      // the hand on screen, before and after Look at the hand: its knuckles' width in pixels, and where they are
      const hand = () => phone.evaluate(() => { const S = window.__meshgrip, v = n => { let b = null; S.figure.object.traverse(o => { if (o.isBone && o.name === n && !b) b = o; }); return window.__meshgripApi.screenOf(b.getWorldPosition(new THREE.Vector3())); }, a = v("index_01_r"), b = v("index_03_r"), c = document.getElementById("view").getBoundingClientRect(); return { size: Math.hypot(a.x - b.x, a.y - b.y), in: a.x > c.left && a.x < c.right && a.y > c.top && a.y < c.bottom }; });
      const far = await hand(); await phone.tap("#closeUp"); const near = await hand(), word = await phone.textContent("#closeUp"); await phone.waitForTimeout(400); const [ink, paper] = await phone.$eval("#closeUp", e => { const c = getComputedStyle(e); return [c.color, c.backgroundColor]; }); if (!B) await phone.screenshot({ path: path.join(DIR, "docs", "img", "phone.png") }); await phone.tap("#closeUp"); const back = await hand();
      check("Look at the hand brings the view close to it, and Whole figure goes back (break closeup)", near.in && near.size > 3 * far.size && word === "Whole figure" && ink !== paper && Math.abs(back.size - far.size) < 1, far.size.toFixed(0) + " px, then " + near.size.toFixed(0) + ", then " + back.size.toFixed(0)); }
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
