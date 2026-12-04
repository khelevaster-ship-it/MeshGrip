# What stage 1 found out (4 Dec 2026)

The plan (docs/plan.md, section 1) listed four things to confirm before building on them.

1. **MeshShears' export.** One mesh per kept label, named after it; a label whose parts do not touch becomes
   "Label 1", "Label 2". Each triangle has its own three points (the export is not welded), so pieces never share
   points. Keep joined pairs are written separately: `scene.userData.meshshearsJoins` in the .glb and a
   `<name>.joins.json` in the zip, each pair as two **label ids** with up to 3,000 shared border points. So MeshGrip
   pairs a Handle with its weapon from the joins list (by the label ids and the label list), or by nearness, never by
   shared points. (meshshears `index.html`, `exportPieces`, `exportJoins`.)
2. **three.js r128 and weights.** Confirmed: GLTFLoader reads only `JOINTS_0`/`WEIGHTS_0`, and calls
   `normalizeSkinWeights()` on float weights, so an eight-weight body is wrong in memory. MeshGrip reads the skin
   from the file's own bytes (`glb_core.js`); the page uses three.js only to draw. Guarded by `skin_checks` (break `skin4`).
3. **Helper bones and fingers.** Confirmed: no helper bone in `skeleton_rules.json` is driven by a finger bone or the
   hand, and none hangs from one. A one-hand grip preview is exact.
4. **A prop under a bone in Unreal.** Not yet: stage 2 makes the file, and an Unreal import test of it settles it.

Also found:

5. **Tobb's MeshTailor export of 2 Dec has weights that add up to more than 1.** 3,980 of the body's 13,380 points
   (spine, head, twist bones, pelvis) have eight weights adding up to between 1.002 and 1.30. The child figure's
   export adds up to 1 everywhere. MeshGrip divides by the sum (as engines do), so it is unaffected; an engine that
   does not would swell those points when posed. A MeshTailor check for "the eight weights add up to 1" would find
   where it comes from. Pinned in `glb_checks`.
