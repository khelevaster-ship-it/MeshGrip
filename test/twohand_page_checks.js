// Two hands on a spear, in the page (Chromium): the button, the Elbow slider, undo, putting it back in one hand, the
// export (both arms in the clip, the prop's grip_off node at the second hand), and coming back after a reload. The
// figure's bones are read as the page poses them.   node test/twohand_page_checks.js
"use strict";
const fs = require("fs"), os = require("os"), path = require("path"), G = require("../glb_core.js"), { check, done } = require("./check.js");
const BREAKS = { twopage: "Hold it in two hands does nothing", elbowpage: "the Elbow slider does nothing", undotwo: "two hands cannot be undone", twoexport: "the clip leaves the arms out", cliptwice: "the figure with its prop carries the clip twice", nogripoff: "the prop has no grip_off node", remembertwo: "two hands are not kept in the browser", twosword: "the two-hand button shows for a short sword too" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  twopage: ["app.js", "else holdTwo(0); });", "});"], elbowpage: ["app.js", "input\", e => setElbow(+e.target.value));", "input\", e => {});"],
  undotwo: ["app.js", "if (!canTwo() || S.two) return; pushUndo();", "if (!canTwo() || S.two) return;"], twoexport: ["app.js", "const r = S.figure.report, base = S.figure.name.replace(/\\.glb$/i, \"\"), t = allTurns()", "const r = S.figure.report, base = S.figure.name.replace(/\\.glb$/i, \"\"), t = new Map([...allTurns()].filter(([j]) => !/arm/.test(S.figure.report.skel.names[j])))"],
  cliptwice: ["app.js", "GlbCore.parse(await figureWithProp()), {", "GlbCore.parse(await exportBytes()), {"],
  nogripoff: ["glb_core.js", "return BRK === \"nogripoff\" ? []", "return true ? []"], remembertwo: ["app.js", "two: S.two ? { elbow: S.two.asked } : null } : null, pose:", "two: null } : null, pose:"],
  twosword: ["app.js", "(rec.id === \"staff\" || handleRoom())", "true"],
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
    const put = async (file, side) => { await page.setInputFiles("#modelInput", path.join(__dirname, "data", file)); await page.waitForFunction(n => window.__meshgrip.prop && window.__meshgrip.prop.name === n, file, { timeout: 20000 }); await page.evaluate(s => window.__meshgripApi.seat(s), side); };
    // the posed bones and the prop, from the scene itself
    const look = () => page.evaluate(() => { const S = window.__meshgrip, at = n => { let v = null; S.figure.object.updateMatrixWorld(true); S.figure.object.traverse(o => { if (o.isBone && o.name === n && !v) v = o.matrixWorld.toArray(); }); return v; }; S.prop.object.updateMatrixWorld(true); return { r: at("hand_r"), l: at("hand_l"), elbow: at("lowerarm_l"), elbowR: at("lowerarm_r"), prop: S.prop.object.matrixWorld.toArray(), two: !!S.two, text: document.getElementById("twoStatus").textContent, shown: !document.getElementById("twoHands").hidden, slider: !document.getElementById("elbowRow").hidden }; });
    const pos = m => [m[12], m[13], m[14]], gap = (a, b) => Math.hypot(...pos(a).map((x, i) => x - pos(b)[i])) * 1000, same = (a, b, e) => a.every((x, i) => Math.abs(x - b[i]) < (e || 1e-4));
    await page.setInputFiles("#modelInput", path.join(__dirname, "data", "tobb_palm.glb")); await page.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done, null, { timeout: 60000 });
    await put("test_sword.glb", "r"); check("a sword with room for one hand shows no two-hand button (break twosword)", !(await look()).shown);
    await put("test_spear.glb", "r"); const one = await look(); check("a spear in a hand offers Hold it in two hands", one.shown && !one.slider && !one.two);
    const t0 = Date.now(); await page.click("#twoBtn"); await page.waitForFunction(() => window.__meshgrip.two || window.__meshgrip.twoNote, null, { timeout: 90000 }).catch(() => {}); const secs = (Date.now() - t0) / 1000, two = await look();
    check("the button puts both hands on it, in under 60 s, and the card says how far apart (break twopage)", two.two && gap(two.l, one.l) > 100 && two.slider && /^Held in both hands, \d+ cm apart\./.test(two.text) && secs < 60, two.text + " " + secs.toFixed(0) + " s");
    const rel = (h, p) => G.mul(G.invert(h), p); check("the prop keeps its place in the first hand as the arm moves", same(rel(one.r, one.prop), rel(two.r, two.prop), 2e-4));
    if (!B) { fs.mkdirSync(path.join(DIR, "docs", "img"), { recursive: true }); await page.screenshot({ path: path.join(DIR, "docs", "img", "two_hands.png") }); }
    const elbow = v => page.evaluate(x => { const e = document.getElementById("elbow"); if (!e) return; e.dispatchEvent(new PointerEvent("pointerdown")); e.value = x; e.dispatchEvent(new Event("input")); e.dispatchEvent(new Event("change")); }, v);
    await elbow(40); const bent = await look(); check("the Elbow slider swings the second elbow; both hands and the prop stay (break elbowpage)", gap(bent.elbow, two.elbow) > 10 && same(bent.l, two.l) && same(bent.r, two.r) && same(bent.prop, two.prop), "elbow " + gap(bent.elbow, two.elbow).toFixed(0) + " mm");
    // the export, read back: the clip on the figure and the empty node on the prop meet at the second hand
    const files = await page.evaluate(async () => { const { files, json } = await window.__meshgripApi.exportFiles(), o = {}; for (const n in files) { let s = ""; const b = files[n]; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); o[n] = btoa(s); } return { o, json }; });
    const glb = n => G.parse(new Uint8Array(Buffer.from(files.o[n], "base64"))), fig = glb(Object.keys(files.o).find(n => /_gripped\.glb$/.test(n))), pr = glb(Object.keys(files.o).find(n => /_seated\.glb$/.test(n))), both = glb(Object.keys(files.o).find(n => /_with_prop\.glb$/.test(n)));
    const posed = g => { const j = JSON.parse(JSON.stringify(g.json)), a = (j.animations || []).find(x => x.name === "grip"); for (const c of a ? a.channels : []) { const q = g.accessor(a.samplers[c.sampler].output), n = j.nodes[c.target.node]; if (n.matrix) { Object.assign(n, G.trsOf(n.matrix)); delete n.matrix; } n.rotation = Array.from(q.slice(0, 4)); } const W = G.nodeWorlds(j).world; return n => { const i = j.nodes.findIndex(x => x.name === n); return i < 0 ? null : W[i]; }; };
    const F = posed(fig), hl = F("hand_l"), hr = F("hand_r"); check("the exported clip poses both arms as the page shows them (break twoexport)", same(hl, bent.l, 1e-3) && same(hr, bent.r, 1e-3), "left hand " + gap(hl, bent.l).toFixed(1) + " mm off");
    const s = files.json.socket, two2 = files.json.second_hand, trs = (t, q) => { const [x, y, z, w] = q; return [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, ...t, 1]; };
    const go = pr.json.nodes.findIndex(n => n.name === "grip_off"), node = go < 0 ? null : G.mul(G.mul(hr, trs(s.location_m, s.rotation_xyzw)), G.nodeWorlds(pr.json).world[go]);
    const bone = node && two2 && two2.bone_from_node_m ? G.mul(node, trs(two2.bone_from_node_m, [0, 0, 0, 1])) : null;
    check("the prop's grip_off node, attached at the socket, leads to where the second hand is (break nogripoff)", !!bone && gap(bone, hl) < 1 && same(bone.slice(0, 11), hl.slice(0, 11), 2e-3), bone ? gap(bone, hl).toFixed(2) + " mm" : "no grip_off node");
    const w = posed(both)("grip_off"); check("the figure with its prop has grip_off in the same place", !!w && !!node && gap(w, node) < 1, w && node ? gap(w, node).toFixed(2) + " mm" : "missing");
    const clips = g => (g.json.animations || []).filter(a => a.name === "grip").length, keyed = g => (g.json.animations || []).flatMap(a => a.channels.map(c => g.json.nodes[c.target.node].name));
    check("each figure file carries the grip clip once (break cliptwice)", clips(fig) === 1 && clips(both) === 1, clips(fig) + " and " + clips(both));
    check("the clip turns main bones only: both arms, no twist or helper bone", ["upperarm_l", "upperarm_r", "lowerarm_l", "hand_l"].every(n => keyed(fig).includes(n)) && !keyed(fig).some(n => /_twist_|^h_/.test(n)), keyed(fig).length + " bones");
    check("the README and grip.json say how to use it", /grip_off/.test(Buffer.from(files.o["README.txt"], "base64").toString()) && !!two2 && two2.held === true);
    // back after a reload
    await page.waitForTimeout(900); await page.reload(); await page.waitForSelector("#resume:not([hidden])", { timeout: 20000 }); await page.click("#resume");
    await page.waitForFunction(() => window.__meshgrip.two && document.getElementById("loading").hidden, null, { timeout: 60000 }).catch(() => {}); const back = await look().catch(() => null);
    check("after a reload, Continue brings back both hands and the elbow (break remembertwo)", !!back && back.two && same(back.l, bent.l, 1e-3) && gap(back.elbow, bent.elbow) < 1, back && back.two ? gap(back.elbow, bent.elbow).toFixed(1) + " mm" : "one hand");
    // back to one hand, and undo
    if (back && back.two) { await page.click("#twoBtn"); const h1 = await look(); check("Hold it in one hand puts both arms back", !h1.two && gap(h1.l, one.l) < 0.5 && same(h1.prop, one.prop, 1e-3)); }
    await page.evaluate(() => window.__meshgripApi.seat("r")); const a = await look(); await page.evaluate(() => window.__meshgripApi.holdTwo(0)); const b = await look(); await page.evaluate(() => window.__meshgripApi.undo()); const c = await look(); await page.evaluate(() => window.__meshgripApi.redo()); const d = await look();
    check("undo puts it back in one hand and redo in two (break undotwo)", b.two && !c.two && gap(c.l, a.l) < 0.5 && same(c.prop, a.prop, 1e-3) && d.two && same(d.l, b.l, 1e-3));
    await page.click("#poseL"); await page.click("#poseRelaxed"); await page.waitForTimeout(100); const e = await look(); check("shaping a hand by itself takes the prop back to one hand", !e.two && gap(e.l, a.l) < 0.5 && same(e.prop, a.prop, 1e-3));
    check("no script errors", !errors.length, errors.join(" | "));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  done();
})().catch(e => { console.log("FAIL the page checks stopped: " + e.message.split("\n")[0]); process.exit(1); });
