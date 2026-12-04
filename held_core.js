// Sorting a dropped zip (from MeshShears or MeshTailor) by the labels the three tools share (labels.js): the figure, the
// held items (a Sword, a Cup...: each with its grip) each paired with its Handle, and the worn pieces, which stay out
// (they are fitted in MeshTailor, not held). A Handle is paired with the item it was kept joined to in MeshShears (its
// joins file), or, when the zip holds one held item, with that one.
//   sortPieces(entries, joins) entries: [{ name, figure }] (file names; figure: the file has bones), joins: [{ a, b }]
//   returns { figure, items: [{ name, label, grip, handle }], worn: [names], loose: [handles with no item], skipped: [names] }
(function heldCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || "";
  const LB = (root && root.MeshLabels) || (typeof require === "function" ? require("./labels.js") : null);
  const MODEL = /\.(glb|gltf|obj|stl|ply|fbx)$/i;
  const stem = n => String(n).split(/[\\/]/).pop().replace(/\.[^.]+$/, "");
  // does this file stem end with this label ("Tobb_Sword" and "Sword"; "Tobb_Handle_2" and "Handle")
  const endsWith = (s, label) => new RegExp("(^|[ _\\-.])" + String(label).replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "[ _\\-.]") + "([ _\\-.]?\\d+)?$", "i").test(s);
  function sortPieces(entries, joins) {
    const out = { figure: null, items: [], worn: [], loose: [], skipped: [] };
    const models = entries.filter(e => MODEL.test(e.name)); out.skipped.push(...entries.filter(e => !MODEL.test(e.name)).map(e => e.name));
    // (MeshShears also writes every piece together in one "_all_pieces" file: left out when the pieces come one by one)
    const loose = models.filter(e => !e.figure && !/_all_pieces$/i.test(stem(e.name)));
    for (const e of models) if (!e.figure && /_all_pieces$/i.test(stem(e.name))) { if (loose.length) out.skipped.push(e.name); else loose.push(e); }
    for (const e of models) if (e.figure) { if (!out.figure) out.figure = e.name; else out.skipped.push(e.name); }
    const handles = [];
    for (const e of loose) {
      const s = stem(e.name);
      if (LB.isHandle(s)) { handles.push(e.name); continue; }
      const h = LB.heldByName(s); if (h) out.items.push({ name: e.name, label: h[0], grip: h[1], handle: null }); else out.worn.push(e.name);
    }
    // each handle to its item: the item MeshShears kept it joined to, else the only held item (break handlepair: none paired)
    for (const hn of handles) {
      const hs = stem(hn); let it = null;
      if (BRK !== "handlepair") {
        for (const j of joins || []) { const [hl, il] = LB.isHandle(j.a) ? [j.a, j.b] : LB.isHandle(j.b) ? [j.b, j.a] : [null, null]; if (!hl || !endsWith(hs, hl)) continue;
          it = out.items.find(x => !x.handle && endsWith(stem(x.name), il)); if (it) break; }
        if (!it && out.items.length === 1 && !out.items[0].handle) it = out.items[0];
      }
      if (it) it.handle = hn; else out.loose.push(hn);
    }
    return out;
  }
  const api = { sortPieces };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.HeldCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
