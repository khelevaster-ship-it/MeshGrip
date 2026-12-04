// Skeleton checks (node): recognise the game skeleton, accept, refuse with the repair as the message, find both hands'
// finger chains, and tell a hand with separate fingers from a mitten.   node test/skeleton_checks.js
"use strict";
const fs = require("fs"), path = require("path");
const H = require("../hand_core.js"), F = require("./fixtures.js"), { check, done } = require("./check.js");
const rules = JSON.parse(fs.readFileSync(path.join(__dirname, "..", "skeleton_rules.json"), "utf8"));
const BREAKS = { namesloose: "names matched loosely, no family test", chainbyname: "finger bones taken by name, parents unchecked", nomitten: "no mitten test" };
module.exports = { BREAKS };
if (require.main !== module) return;

for (const [who, file] of [["child", F.BOY], ["man (Tobb)", F.TOBB]]) {
  const r = H.readBody(F.read(file), rules);
  check(who + ": the game skeleton is recognised", r.ok && r.level === "game" && r.say[0] === "The game skeleton: 121 bones, both hands, 30 finger bones.", r.title);
  const chains = r.hands ? Object.keys(r.hands.l.chains).length + Object.keys(r.hands.r.chains).length : 0;
  check(who + ": both hands have five finger chains of three bones (30 bones)", chains === 10 && ["l", "r"].every(s => Object.values(r.hands[s].chains).every(c => c.length === 3)), chains + " chains");
  check(who + ": every finger bone has skin of its own, and no hand is a mitten", r.hands && !r.hands.l.mitten && !r.hands.r.mitten, r.hands && JSON.stringify(r.hands.r.skin));
  check(who + ": all eight weights are read", r.maxWeights === 8, "weights per point " + r.maxWeights);
  check(who + ": a fingertip is found for each finger", r.hands && ["l", "r"].every(s => Object.keys(r.hands[s].tips).length === 5));
  check(who + ": the hand is a believable size (3.5 to 10 cm between the index and little-finger knuckle joints; a child's are about 4)", r.hands && r.hands.r.width > 0.035 && r.hands.r.width < 0.1, r.hands && (r.hands.r.width * 100).toFixed(1) + " cm");
}
const say = (name, file) => H.readBody(F.broken[name](file || F.BOY), rules);
let r = say("mixamo");
check("a Mixamo skeleton is refused and named, with the MeshTailor repair", !r.ok && r.title === "This is a Mixamo skeleton" && /New body/.test(r.repair), r.title);
r = say("nothumb");
check("a hand missing its thumb bones is refused, naming them", !r.ok && /thumb_01_l/.test(r.repair), r.repair);
r = say("chain");
check("a finger whose bones are not one chain is refused", !r.ok && /index on the right hand is not one chain|index_02_r has the wrong parent/.test(r.repair), r.title + ": " + r.repair);
r = say("mitten");
check("welded fingers are found: a mitten on the right hand, the left hand fine", r.ok && r.hands.r.mitten && !r.hands.l.mitten && /index and middle/.test(r.hands.r.message || ""), r.hands && (r.hands.r.message || "no message"));
check("the mitten message gives the repair (MeshTailor), not a rigging panel", r.ok && /Repair: in MeshTailor/.test(r.hands.r.message || ""));
r = say("scaled");
check("a figure in centimetres (scaled by 100) is accepted and the units noted", r.ok && r.say.some(s => /other units/.test(s)), r.say && r.say.join(" | "));
r = say("uneven");
check("a bone scaled unevenly is refused, naming it", !r.ok && /hand_r/.test(r.repair), r.repair);
r = say("noskinhands");
check("a file whose hands have no skin is refused (Export includes the body)", !r.ok && /Export includes the body/.test(r.repair), r.title);
r = say("noskin");
check("a file with no bones is refused (Export with the body's bones)", !r.ok && /Export with the body's bones/.test(r.repair), r.title);
r = say("draco");
check("a packed (Draco) file is refused with the export to use", !r.ok && /packed/.test(r.repair), r.repair);
r = say("notglb");
check("a file that is not a .glb is refused", !r.ok && /not a \.glb/.test(r.repair), r.repair);
{ const src = require("fs").readFileSync(path.join(__dirname, "..", "skeleton_names.js"), "utf8"), w = {}; new Function("window", src)(w);
  const same = w.MeshGripSkeleton.bones.length === rules.bones.length && rules.bones.every((b, i) => { const c = w.MeshGripSkeleton.bones[i]; return c.name === b.name && c.parent === b.parent && c.kind === b.kind; });
  check("the page's bone list (skeleton_names.js) is skeleton_rules.json's 121 bones", same); }
done();
