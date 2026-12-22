// A zip that has been through the tools (page, Chromium, opened from disk): its pipeline.json says which file is the
// figure; the prop in it opens too; its steps are ticked in the bar and kept; a zip from a newer tool is refused.
//   node test/pipeline_page_checks.js   MESHGRIP_BREAK=<name> edits a copy of the page; each must fail.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), F = require("./fixtures.js"), P = require("../pipeline_core.js"), G = require("../glb_core.js"), { zipSync } = require("../vendor/fflate.min.js"), { check, done } = require("./check.js");
const BREAKS = { projectpack: "a saved project drops what the other tools put in the file", whichfigure: "the first figure in the zip opens, not the one pipeline.json names", newerok: "a newer tool's zip is opened anyway", steptick: "the bar does not follow the file", stepkeep: "the ticks are not kept in the browser", stepguess: "a dressed figure on its own ticks nothing", carrylost: "what came with the figure is not sent on", carryforget: "Continue forgets what came with the figure", carrystay: "a new figure goes out with the last one's things", oldfigure: "the figure's older copy goes out beside the new one" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  projectpack: ["app.js", "{ figure: fig, pack,", "{ figure: fig,"],
  whichfigure: ["app.js", "if (pipe.figure) for", "if (false) for"], newerok: ["app.js", "if (!pipe.ok) { toast(pipe.say, 7000); return null; }", ""], steptick: ["app.js", "S.steps = list; Suite.setDone(list);", "S.steps = list;"],
  carrylost: ["app.js", "PipelineCore.write(pack.files, m,", "PipelineCore.write({}, null,"], carryforget: ["app.js", "setPack(w.pack || null);", ""], carrystay: ["app.js", "setPack(null); showSteps(report.ok", "showSteps(report.ok"], oldfigure: ["app.js", "|| (m && m.figure && n === m.figure.path)", ""],
  stepkeep: ["app.js", "steps: S.steps, prop:", "prop:"], stepguess: ["app.js", ".size > 1 ? [\"dress\"] : []", ".size > 99 ? [\"dress\"] : []"],
};
(async () => {
  const { chromium } = require("playwright"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pipe-")); fs.cpSync(DIR, tmp, { recursive: true, filter: f => !/^(\.git|test|docs|tools|grips)([\\/]|$)/.test(path.relative(DIR, f)) });
  if (B) { const [file, from, to] = EDITS[B], f = path.join(tmp, file), s = fs.readFileSync(f, "utf8"); if (!s.includes(from)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(f, s.replace(from, () => to)); }
  const tobb = new Uint8Array(F.read(F.TOBB)), boy = new Uint8Array(F.read(F.BOY)), sword = new Uint8Array(F.read(path.join(F.DATA, "test_sword.glb"))), files = { "a_first.glb": boy, "tobb.glb": tobb, "tobb_Sword.glb": sword };
  const m = P.write(files, null, { step: { id: "pose", tool: "MeshPoses", version: "1" }, steps: ["cut", "dress"], figure: { path: "tobb.glb", info: {} } }), zip = (n, f) => { const p = path.join(tmp, n); fs.writeFileSync(p, zipSync(f, { level: 0 })); return p; };
  m.manifest.paint = { path: "paint/colours.bin", odd: [1, null, { z: 0.1 }] }; m.files["paint/colours.bin"] = new Uint8Array(500).fill(9); m.manifest.props = { held: [{ path: "tobb_Sword.glb", label: "Sword" }] }; m.files["pipeline.json"] = P.text(m.manifest);   // a part and a file from a tool not made yet
  const plain = zip("plain.zip", Object.assign({}, m.files, { "pipeline.json": P.text(Object.assign({}, m.manifest, { props: undefined })) }));   // it names no held item
  const good = zip("good.zip", m.files), newer = zip("newer.zip", Object.assign({}, files, { "pipeline.json": P.text(Object.assign({}, m.manifest, { version: 99 })) })); fs.writeFileSync(path.join(tmp, "tobb.glb"), tobb);
  const browser = await chromium.launch();
  try {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; pg.on("pageerror", e => errs.push(e.message)); await pg.goto("file://" + path.join(tmp, "index.html")); await pg.evaluate(() => localStorage.setItem("meshgrip:guide", "1"));
    const ticks = () => pg.$$eval("#suite .done", e => e.map(x => x.dataset.step).join()), ready = () => pg.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && document.getElementById("loading").hidden, null, { timeout: 60000 }), name = () => pg.evaluate(() => window.__meshgrip.figure && window.__meshgrip.figure.name);
    await pg.setInputFiles("#modelInput", newer); await pg.waitForTimeout(1500); check("a zip from a newer version of the tools is refused, and says so", !(await name()) && /newer version of the tools/.test(await pg.textContent("#toast")), await pg.textContent("#toast"));
    await pg.setInputFiles("#modelInput", good); await ready(); await pg.waitForFunction(() => window.__meshgrip.prop, null, { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(300);
    check("a zip with pipeline.json opens the figure it names, and its sword", await name() === "tobb.glb" && await pg.evaluate(() => !!window.__meshgrip.prop && window.__meshgrip.prop.label === "Sword"), await name());
    check("... and ticks the steps it has been through", await ticks() === "cut,dress,pose", await ticks());
    const next = async () => { const z = await pg.evaluate(async () => { try { const { files: f } = await window.__meshgripApi.exportFiles(), o = {}; for (const n in f) o[n] = /\.(json|bin)$/.test(n) ? Array.from(f[n]) : f[n].length; return o; } catch (e) { return { err: String(e) }; } }); z.m = z["pipeline.json"] ? JSON.parse(Buffer.from(z["pipeline.json"]).toString()) : {}; return z; };
    const whole = z => JSON.stringify(z.m.paint) === JSON.stringify(m.manifest.paint) && !!z["paint/colours.bin"] && z["paint/colours.bin"].length === 500 && z["paint/colours.bin"].every(x => x === 9) && z["tobb_Sword.glb"] === sword.length, tell = z => z.err || Object.keys(z).join();
    { const z = await next(); check("what another tool put in the file is sent on as it came, unknown parts too", whole(z), tell(z)); check("... with the gripped figure as the figure, once, Grip added to the steps", !!z.m.figure && z.m.figure.path === "tobb_gripped.glb" && z["tobb_gripped.glb"] > 0 && !z["tobb.glb"] && z.m.steps.map(x => x.id).sort().join() === "cut,dress,grip,pose", tell(z)); }
    check("the panel says what the file carries", /^This file carries: figure/.test(await pg.textContent("#carries")), await pg.textContent("#carries"));
    await pg.waitForTimeout(1200); await pg.reload(); await pg.waitForTimeout(500); await pg.evaluate(() => document.getElementById("resume").click()); await ready(); await pg.waitForTimeout(500); check("Continue brings the ticks back with the figure", await ticks() === "cut,dress,pose", await ticks());
    { const z = await next(); check("Continue brings back what came with it too", whole(z), tell(z)); }
    { const b = await pg.evaluate(() => { const u8 = window.__meshgripApi.projectFile(); let s = ""; for (let i = 0; i < u8.length; i += 32768) s += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(s); }), f = path.join(tmp, "work_project.zip"); fs.writeFileSync(f, Buffer.from(b, "base64"));
      await pg.evaluate(() => { window.__meshgrip.figure.done = false; }); await pg.setInputFiles("#modelInput", f); await ready(); await pg.waitForFunction(() => /Opened the project/.test(document.getElementById("toast").textContent), null, { timeout: 30000 }).catch(() => {}); const z = await next(); check("a saved project brings back what came with it too (break projectpack)", whole(z), tell(z)); }
    await pg.evaluate(() => { window.__meshgrip.figure.done = false; }); await pg.setInputFiles("#modelInput", path.join(tmp, "tobb.glb")); await ready(); check("a dressed figure on its own ticks Dress", await ticks() === "dress", await ticks());
    { const z = await next(); check("... and nothing from the file before goes out with it", !!z.m.figure && !z["paint/colours.bin"] && !z.m.paint, tell(z)); }
    await pg.evaluate(() => { window.__meshgrip.figure.done = false; }); await pg.setInputFiles("#modelInput", plain); await ready(); check("a zip whose pipeline.json names no held item still opens the figure it names, not the first one", await name() === "tobb.glb", await name());
    check("no page errors", !errs.length, errs.join(" | "));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  void G; done();
})().catch(e => { console.error(e); process.exit(2); });
