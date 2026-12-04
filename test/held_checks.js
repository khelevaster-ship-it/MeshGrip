// Sorting a dropped zip (node): held items by the shared labels, each Handle paired with its item, worn pieces left out.
//   node test/held_checks.js
"use strict";
const { check, done } = require("./check.js");
const BREAKS = { handlepair: "no Handle is paired with its item" };
module.exports = { BREAKS };
if (require.main !== module) return;
const H = require("../held_core.js");

// 1. a MeshShears zip: the figure, a Sword and its Handle, a Belt and a Tunic, the all-in-one file and the paint file
{ const r = H.sortPieces([{ name: "Tobb.glb", figure: true }, { name: "Tobb_Sword.glb" }, { name: "Tobb_Handle.glb" }, { name: "Tobb_Belt.glb" }, { name: "Tobb_Tunic.glb" },
    { name: "Tobb_all_pieces.glb" }, { name: "Tobb.paint.json" }], [{ a: "Sword", b: "Handle" }]);
  check("zip: the figure, one held Sword with its Handle; the Belt and Tunic are worn and left out; the all-in-one and paint files skipped",
    r.figure === "Tobb.glb" && r.items.length === 1 && r.items[0].label === "Sword" && r.items[0].grip === "sword" && r.items[0].handle === "Tobb_Handle.glb" &&
    r.worn.join() === "Tobb_Belt.glb,Tobb_Tunic.glb" && r.skipped.includes("Tobb_all_pieces.glb") && r.skipped.includes("Tobb.paint.json") && !r.loose.length, JSON.stringify(r)); }

// 2. two held items: each Handle goes to the item MeshShears kept it joined to (numbered handles, an Axe and a Dagger);
//    a Dagger sheath is worn, not held
{ const r = H.sortPieces([{ name: "Kit_Axe.glb" }, { name: "Kit_Dagger.glb" }, { name: "Kit_Handle_1.glb" }, { name: "Kit_Handle_2.glb" }, { name: "Kit_Dagger sheath.glb" }],
    [{ a: "Handle 1", b: "Dagger" }, { a: "Axe", b: "Handle 2" }]);
  const by = Object.fromEntries(r.items.map(i => [i.label, i.handle]));
  check("pair: with two held items each Handle goes to the item it was kept joined to; a Dagger sheath is worn",
    by.Dagger === "Kit_Handle_1.glb" && by.Axe === "Kit_Handle_2.glb" && r.worn.join() === "Kit_Dagger sheath.glb" && !r.loose.length, JSON.stringify(r)); }

// 3. two held items and a Handle with no join: it is not guessed (left loose, so the page can say so)
{ const r = H.sortPieces([{ name: "Cup.glb" }, { name: "Torch.glb" }, { name: "Handle.glb" }], []);
  check("pair: a Handle with two items and no join is not guessed", r.items.length === 2 && r.items.every(i => !i.handle) && r.loose.join() === "Handle.glb", JSON.stringify(r)); }

// 4. MeshShears' all-in-one file alone is kept (nothing else to take)
{ const r = H.sortPieces([{ name: "Kit_all_pieces.glb" }], []);
  check("zip: an all-in-one file alone is not skipped", r.worn.join() === "Kit_all_pieces.glb" && !r.skipped.length, JSON.stringify(r)); }
done();
