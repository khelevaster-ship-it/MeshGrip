// A zip that has been through the tools (page, Chromium, opened from disk): its pipeline.json says which file is the
// figure; the prop in it opens too; its steps are ticked in the bar and kept; a zip from a newer tool is refused.
//   node test/pipeline_page_checks.js   MESHGRIP_BREAK=<name> edits a copy of the page; each must fail.
"use strict";
const fs = require("fs"), path = require("path"), os = require("os"), F = require("./fixtures.js"), P = require("../pipeline_core.js"), G = require("../glb_core.js"), { zipSync } = require("../vendor/fflate.min.js"), { check, done } = require("./check.js");
const BREAKS = { whichfigure: "the first figure in the zip opens, not the one pipeline.json names", newerok: "a newer tool's zip is opened anyway", steptick: "the bar does not follow the file", stepkeep: "the ticks are not kept in the browser", stepguess: "a dressed figure on its own ticks nothing" };
module.exports = { BREAKS };
if (require.main !== module) return;
const B = process.env.MESHGRIP_BREAK || "", DIR = path.join(__dirname, "..");
const EDITS = {
  whichfigure: ["app.js", "if (pipe.figure) for", "if (false) for"], newerok: ["app.js", "if (!pipe.ok) { toast(pipe.say, 7000); return null; }", ""], steptick: ["app.js", "S.steps = list; Suite.setDone(list);", "S.steps = list;"],
  stepkeep: ["app.js", "steps: S.steps, prop:", "prop:"], stepguess: ["app.js", ".size > 1 ? [\"dress\"] : []", ".size > 99 ? [\"dress\"] : []"],
};
(async () => {
  const { chromium } = require("playwright"), tmp = fs.mkdtempSync(path.join(os.tmpdir(), "pipe-")); fs.cpSync(DIR, tmp, { recursive: true, filter: f => !/^(\.git|test|docs|tools|grips)([\\/]|$)/.test(path.relative(DIR, f)) });
  if (B) { const [file, from, to] = EDITS[B], f = path.join(tmp, file), s = fs.readFileSync(f, "utf8"); if (!s.includes(from)) throw new Error("break " + B + " found nothing to change"); fs.writeFileSync(f, s.replace(from, () => to)); }
  const tobb = new Uint8Array(F.read(F.TOBB)), boy = new Uint8Array(F.read(F.BOY)), sword = new Uint8Array(F.read(path.join(F.DATA, "test_sword.glb"))), files = { "a_first.glb": boy, "tobb.glb": tobb, "tobb_Sword.glb": sword };
  const m = P.write(files, null, { step: { id: "pose", tool: "MeshPoses", version: "1" }, steps: ["cut", "dress"], figure: { path: "tobb.glb", info: {} } }), zip = (n, f) => { const p = path.join(tmp, n); fs.writeFileSync(p, zipSync(f, { level: 0 })); return p; };
  const good = zip("good.zip", m.files), newer = zip("newer.zip", Object.assign({}, files, { "pipeline.json": P.text(Object.assign({}, m.manifest, { version: 99 })) })); fs.writeFileSync(path.join(tmp, "tobb.glb"), tobb);
  const browser = await chromium.launch();
  try {
    const pg = await browser.newPage({ viewport: { width: 1280, height: 800 } }), errs = []; pg.on("pageerror", e => errs.push(e.message)); await pg.goto("file://" + path.join(tmp, "index.html")); await pg.evaluate(() => localStorage.setItem("meshgrip:guide", "1"));
    const ticks = () => pg.$$eval("#suite .done", e => e.map(x => x.dataset.step).join()), ready = () => pg.waitForFunction(() => window.__meshgrip.figure && window.__meshgrip.figure.done && document.getElementById("loading").hidden, null, { timeout: 60000 }), name = () => pg.evaluate(() => window.__meshgrip.figure && window.__meshgrip.figure.name);
    await pg.setInputFiles("#modelInput", newer); await pg.waitForTimeout(1500); check("a zip from a newer version of the tools is refused, and says so", !(await name()) && /newer version of the tools/.test(await pg.textContent("#toast")), await pg.textContent("#toast"));
    await pg.setInputFiles("#modelInput", good); await ready(); await pg.waitForFunction(() => window.__meshgrip.prop, null, { timeout: 30000 }).catch(() => {}); await pg.waitForTimeout(300);
    check("a zip with pipeline.json opens the figure it names, and its sword", await name() === "tobb.glb" && await pg.evaluate(() => !!window.__meshgrip.prop && window.__meshgrip.prop.label === "Sword"), await name());
    check("... and ticks the steps it has been through", await ticks() === "cut,dress,pose", await ticks());
    await pg.waitForTimeout(1200); await pg.reload(); await pg.waitForTimeout(500); await pg.evaluate(() => document.getElementById("resume").click()); await ready(); await pg.waitForTimeout(500); check("Continue brings the ticks back with the figure", await ticks() === "cut,dress,pose", await ticks());
    await pg.evaluate(() => { window.__meshgrip.figure.done = false; }); await pg.setInputFiles("#modelInput", path.join(tmp, "tobb.glb")); await ready(); check("a dressed figure on its own ticks Dress", await ticks() === "dress", await ticks());
    check("no page errors", !errs.length, errs.join(" | "));
  } finally { await browser.close(); fs.rmSync(tmp, { recursive: true, force: true }); }
  void G; done();
})().catch(e => { console.error(e); process.exit(2); });
