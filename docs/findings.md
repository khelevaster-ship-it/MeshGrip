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
4. **A prop under a bone in Unreal.** Settled after stage 2 (finding 6): Unreal does not keep it.

Also found:

5. **Tobb's MeshTailor export of 2 Dec has weights that add up to more than 1.** 3,980 of the body's 13,380 points
   (spine, head, twist bones, pelvis) have eight weights adding up to between 1.002 and 1.30. The child figure's
   export adds up to 1 everywhere. MeshGrip divides by the sum (as engines do), so it is unaffected; an engine that
   does not would swell those points when posed. A MeshTailor check for "the eight weights add up to 1" would find
   where it comes from. Pinned in `glb_checks`.

# What stages 2 and 3 found out

6. **Unreal drops a prop hung on a bone, and makes its place into bones** (4 Dec 2026, Unreal 5.8, scripted import with
   the default glTF settings, run on the build PC). The stage 2 file imported as nine skeletal meshes on one skeleton,
   none holding the sword; the sword's two parts came in as separate static meshes, and the empty `grip_r` node and the
   prop's `Sword` and `Handle` nodes came in as three extra **bones** (124 instead of 121). No socket was made. So the
   plan's fallback is now the export: a zip with the figure untouched (121 bones, nothing added but the hand-shape clip),
   the prop on its own with its origin at the grip (`<prop>_seated.glb`), and the socket's place on the hand bone in
   `grip.json` and the README. The figure with the prop hung on the hand is kept in the zip for Blender and viewers.
   Proven: `page_checks` (breaks `zipbones`, `socketoff`). Not yet run: the same import of the zip, and the socket's
   axes as Unreal shows them.
7. **The hand numbers come from measured hands, not photos.** ContactPose (Brahmbhatt et al., ECCV 2020; data under
   the MIT licence) recorded 2,306 grasps: 50 people, 25 objects, every hand as 21 measured 3D joints.
   `tools/measure_contactpose.py` reads its joint files and writes the median and 5th to 95th percentile bend at each
   joint for each object to `grips/reference/contactpose.json` (only numbers; the joint files are not kept). The
   resting hand is from Lee and Jung 2014 (20 people, motion capture, arm hanging); the clinical joint ranges are the
   AAOS figures. Pistol and shield grips have no free measured source yet, so they ship greyed with "reference missing".
8. **MeshTailor writes every bone as one matrix.** glTF lets a clip move only a node written as translation, rotation
   and scale. So the export writes each keyed finger bone again as those three: the same rest place (checked to a
   millionth), spelled the other way. No other node is touched.
9. **The MakeHuman finger skin creases at a full fist.** At 80 to 90 degrees the skin over the knuckles folds into
   jagged facets, in the page and in Blender alike (all eight weights), so it is the body's finger weights, not the
   viewer. That is MeshTailor's to improve (its body's finger weights); MeshGrip never re-skins.
10. **The thumb's bend direction cannot be read from the palm's normal**: the thumb lies beside the palm, not over
    it. It is read from the hand instead: bending forward brings the tip toward the middle finger's knuckle. The thumb's
    base bone (`thumb_01`, the swing across the palm) is turned only in the fist (finding 11); the rest of its path is
    stage 6.
11. **The fist's thumb (4 Dec).** With its last joint at 80 degrees (the textbook range) the thumb's skin stretched by
    half across the joint, up to four times in spots, and looked longer; real grasps never bend it past 62 (ContactPose),
    so the fist stops there. A fist also needs the thumb's base turned: on this body the thumb's first bone points 43
    degrees out to the side at rest, where measured hands go at most 19. The fist keeps the palmar angle measured hands
    reach (43 degrees, their 95th percentile) and turns the base across until the thumb's bending plane passes over the
    middle bones of the closed index and middle fingers; the thumb then bends down until it touches them (2 to 3 mm on
    both test figures). The figure's two thumbs differ by half a degree at rest, and the thumb lands by a glancing touch,
    so the left and right thumbs' joint angles can differ by several degrees; where the tip ends, in each hand's own
    palm, matches within 3 mm.
12. **The test bodies' finger knuckle joints sit about 2 cm too far out (4 Dec).** On Tobb the index finger's bones
    from its first joint measure 28, 25 and 24 mm (to the skin's tip) against 116 mm from the wrist to that joint; the
    first bone is barely longer than the middle one (1.1 times; the child 1.1 to 1.4), where a real finger's first bone
    is close to twice its middle one and the finger nearly as long as the palm. So the fingers bend from inside
    themselves: at their full range the tips curl back only to 80 to 97% of the way from wrist to knuckles, never to the
    middle of the palm, and the skin tears where the joint is rather than where it creases (finding 9). MeshGrip never
    moves a rest or bind matrix; the fix is the body's (MeshTailor's skeleton fit). The owner's fist sketches become the
    check once it is fixed: fingertips in the middle of the palm, the thumb across the middle finger bones.
    **Fixed 4 Dec** in MeshTailor (its PR 16, `tools/fix_knuckles.js`): the knuckle joints moved back to where measured
    hands have them, and every finger joint sank 40% of the finger's depth in from the back skin (they had sat 4 to 9 mm
    outside it, so the fingers bent about a point above themselves). The test figures in `test/data/` and `test_model/`
    are the fixed ones. With them the fist's fingertips reach 58 to 83% of the way from wrist to knuckles (were 79 to
    100%), the fingers close to their limits, and the torn skin is gone. The thumb needs to stand further out of the palm
    to pass over the closed fingers: it may go to the thumb base's clinical limit (70 degrees, AAOS), and does (62 to 67).
