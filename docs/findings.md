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
13. **Where a handle lies in the palm (stage 5, 4 Dec).** ContactPose gives each grasp's joints and the object's mesh in
    one frame, so the handle's line can be read in the hand's own frame (`tools/measure_seat.py`, 44 to 50 hands an
    object). Across the palm from the little finger to the index, a hammer's handle slants 31 degrees up toward the
    fingers (5th to 95th percentile 14 to 43), leaves the palm plane by 4, and its working end points past the index
    side; a knife slants 39, a cup 8. The handle's line passes 0.14 hand lengths toward the little finger and 0.19 up
    from the palm's centre. The measured thickness where the hand holds it (hammer 29 mm, knife 20, cup 74) is what a
    prop more than 3 times off is sized to. The mug and the water bottle are held by the body or a side handle, so
    their slant spreads over half a circle: they are kept as data and no recipe takes them.
    The depth is not taken from the data (its palm is a joint line, not skin): the prop is pushed in along the palm's
    normal until it is within 1 mm of the figure's own palm skin, sampled from the hand bone's triangles every 2 mm
    (its points alone are too far apart: the handle sank 10 mm between them).
    **Not measured yet: the turn about the handle's own line** (which way a hammer's head faces). The seat takes the
    shortest turn onto the measured line, so a head can face up or down. Stage 6 can read it from the same grasps
    (the head's direction against the palm's normal) if the closed fingers show it matters.
14. **Closing on a prop (stage 6, 4 Dec).** The fingers close by the fist's own engine (bone by bone from the knuckle
    out, 2 degree steps, halved six times at a touch), with the prop's faces added to what they stop on. Three things
    differ from the fist:
    - **The ratio is measured.** Each finger shares its curl over its joints as the measured hands holding the recipe's
      reference objects do (the ContactPose medians), not by each joint's range, so a sword grip bends the middle joint
      most, as real grips do.
    - **Every bone's skin meets the prop**, the first bone's too (it does not meet the palm, which it is joined to).
    - **A line test.** Between two steps, each skin point's path is tested against the prop's faces, so a blade or a
      cup's rim cannot be stepped over. On the test figures the skin points are so close together that a sheet with no
      thickness is caught even without it; the line test is checked on its own (a 3 mm step through a sheet).
    On a round 30 mm handle the man's right hand bends middle, ring and little fingers within about 10 degrees of the
    measured hammer grips' medians at the first two joints (middle 60 and 83 against 61 and 86); the index closes less
    (20 and 27 against 43 and 65), because the handle's measured slant brings it to the index side first and that
    finger stops where its skin meets it. Thicker handles close the fingers less: summed over the four fingers, 815
    degrees on a 16 mm handle down to 503 on a 50 mm one. A 100,000-face prop is seated and held in about 1.2 to 1.5 s
    in node: its faces near the hand are thinned to under 50,000 (corners merged at about the faces' own size) and put
    in a 2 mm grid; the seat's push toward the palm now steps by the gap left instead of half a millimetre at a time.
15. **Two cases left for stage 7's short and thick handles (4 Dec).**
    - **A guard on a short grip.** The hand slides down a sword's grip until the cross is past the index finger's side,
      as far as that finger reaches round the grip (the finger lies slanted to the grip, at the measured 31 degrees).
      On the test sword (a 10 cm grip) that leaves the little finger at the pommel and the index finger still against
      the cross, a few millimetres into it from the start, so it stays straight. Real hands hold a short grip squarer
      across the palm, or with the index finger over the cross; that is the short-handle case.
    - **The thumb in a thick handle's way.** On the owner's mallet (a 58 mm handle) the resting thumb's tip already sits
      3.5 mm inside the handle when the handle meets the palm, so closing cannot take it out. The thumb needs to stand
      out of the way first; that is the thick-handle case. The four fingers close on it as they should.

# What stage 7 found out (4 Dec 2026)

16. **The two stage 6 cases, closed.**
    - **The thick handle's thumb.** Straightening the thumb's own two joints (to 0, the AAOS extension) takes it out of
      the owner's mallet handle by itself (6.9 mm inside at rest, 6.5 mm clear after); its base then folds 21 degrees
      across and the thumb closes onto the handle (0.7 mm off it, nothing inside). If straightening is not enough, the
      base turns back toward the palm's plane, at most to the least palmar angle measured hands hold (13.4 degrees,
      ContactPose 5th percentile). A plain round 58 mm bar does not put the thumb inside on the test bodies; the check
      makes the case by moving the seated bar until the resting thumb tip is 3.5 mm inside it, as on the mallet.
    - **The short sword grip.** Sliding the hand further down or holding the grip squarer did not free the index
      finger: the resting index finger already reaches past the cross's plane (its tip 1.5 mm from the cross), so it
      stops at its first step. Turning the sword 90 degrees about its round grip puts the cross's narrow side to the
      finger, and the index finger then bends round the grip below it (knuckle +12, middle joint +18 degrees, as on a
      plain handle). On the boy the slide alone frees it. These are the automatic repairs of plan section 9 (slide, then
      turn a round handle); the third, easing the spread, is not built: the closing does not move the spread, so there
      is nothing to ease. A finger beside the end of a handle shorter than the hand gets no repair (none can help).
17. **The pistol (no measured pistol grip is free to use).** The grip is held as measured hands hold a handle (the
    hammer's seat and curl, ContactPose); the index finger follows the first rule of safe gun handling (NRA: keep the
    finger off the trigger; it rests straight along the frame): its outer joints stay at 0 and only its knuckle closes,
    until its skin meets the frame. The frame's angle to the grip is the pistol's own (70 degrees on the test pistol),
    so the frame can lie along the index finger only at one slant of the grip across the palm; the seat takes that
    slant from within the measured range (14.5 to 42.6 degrees). On the test bodies the index finger then lies 26
    (man) and 34 (boy) degrees off the frame's line: its knuckle closes 30 to 40 degrees before it meets the frame's
    side. The thumb is not folded over the fingers; it stays high and closes onto the grip.
18. **The shield.** A strap shield's back lies along the forearm (5 degrees off it, 1.5 to 2.7 cm from the wrist to
    mid-forearm on the test shield), its plate behind the back of the hand, its long side running back along the arm.
    Read on the shield without its handle, by the middle of its outline (a finely cut handle pulled the mean of the
    points to itself). Two things the test shield showed: a handle cut with points only at its ends (17 cm apart)
    never met the palm, as both ends lay past it, so a handle's long faces are now filled with points every 5 mm for
    that test; and the shield's flat back as two 60 cm triangles overflowed the fingers' face grid, so faces far bigger
    than the grid's cells are cut into quarters (only the pieces in reach kept).
    **Not solved: the buckler** (a 30 cm shield held by a bar across the hole behind its boss). Turned square to the
    forearm, its plate passes through the man's knuckles at the 13 cm hole, and the index, ring and little fingers are
    stopped. The card says so plainly ("stopped by another part of the prop"). Left for stage 9's failure sweep.
19. **Speed.** A clean hold is one try (0.5 to 3 s in node on the test props); a repair adds a try for each step,
    at most five; the test sword takes two (7 s on the man). The shield is measured on its faces near the hand only.
20. **A tight fist on every handle (the owner's review of stage 7, with photos of his own grip).** The sword sat out on
    the fingertips, not in the palm, its handle slanted and the thumb lying along it. Two causes: (a) the depth was taken
    on every point of the prop, so the test sword's pommel (4 cm across, the grip 3.2 cm) met the palm first and held the
    handle 17 mm out; (b) the line across the palm was the median of measured hammer grasps (31 degrees), which slants a
    short grip into its own cross. Now a handle held in a fist (sword, knife, spear; not the shield, whose strap handle seated so put the ring fingertip 3.9 mm into the plate) is seated at the tight end of
    the measured range (its 5th percentile) with its depth taken on the handle alone, and the handle is then turned
    square to the closed middle finger (the fingers stack straight round it, as in the photos). A blade (sword, dagger)
    is also turned about its handle so its cross and edges run along the forearm (the owner's drawing; 0 degrees on
    both bodies). The thumb is no longer swept across until it touches: its first bone is set to the clear pose (no skin
    in the prop, the palm or the fingers) that puts its tip nearest the closed index finger's middle bone, its two
    joints part bent, then they close as before. On the man this first found nothing near: every pose near the index
    put the thumb's middle bone 2 to 6 mm into the handle. The cause was his rig's resting twist of the thumb: a real
    thumb turns on its own length as it opposes (Kapandji), and once the search may turn it up to 60 degrees either way
    the man's thumb tip comes to 9 mm from the index on a plain 32 mm handle (was 42), the boy's to 14. On the man the
    sword's four middle joints now bend 57 to 79 degrees (were 9 to 68); a 6 cm dagger handle now covers about three
    fingers, so the ring finger may be named as past its end too. **Still open:** on the test sword itself the man's
    thumb still stops about 5 cm short beside the cross (the hand sits right under it, and any pose over the index puts
    the thumb 2 to 5 mm into the grip there or 4 to 10 mm into the index finger), and the boy's about 3 cm; the owner's
    mallet (its handle thickens toward the head: the index lies along it); and the pistol notes (the middle finger runs
    under the trigger guard instead of round the grip; the thumb should go round the far side below the slide; a second
    hold with the finger on the trigger).
21. **The grip along the fingers' middle joints (the owner's pins on sword try 2).** Seen from the little finger's side,
    the little finger stood off the grip: the handle, square to the middle finger, ran 11 degrees (man) and 14 (boy) off
    the line joining the closed little and index fingers' middle joints, which is the line a real fist's handle lies
    along. The hold now measures that line after closing and turns the handle across the palm toward it (by the whole
    difference, half or a third; where the turned index finger then meets the cross, the hand slides further down the
    handle), keeping a try only where nothing is worse and the thumb, if it was over the index finger, still is. On the
    test sword: man 5 degrees (hand 15 mm further from the cross), boy 9. Each try closes the hand again, so to keep a
    hold quick the skin obstacle a closing finger rebuilds at every step now fills its grid cells only when asked (the
    same faces, found lazily) and each joint's rest frame is worked out once per skeleton: a hold takes about half as
    long, and a sword hold with the line-up 5 to 9 s.
22. **The thumb on the outside of the index finger (the owner's pin on sword try 3).** Aimed at the closed index finger's
    middle bone, the man's thumb found its nearest clear way there round the handle, between the index finger and the
    cross: its tip 20 mm past the index finger along the handle (the boy's 10). The thumb's search now counts any part
    of its tip more than 4 mm past the index finger, along the handle toward the guard, three times over, so it settles
    across the outside of the index finger instead: tip 4 mm short of it (man) and 1 mm past (boy). Its tip then ends
    further from the middle bone's centre (40 mm on the man's plain 32 mm handle, was 16), so check 7 now allows half the
    hand's length there, not a third; check 10 holds the side. The grip checks reuse a hold asked for twice (34 s, was 88).
    (Replaced by 23: the thumb now wraps the other way, and this penalty is gone.)
23. **The fist's last pose (the owner's photos and pins on sword tries 4 to 10).** A real fist's thumb envelops the handle
    the opposite way to the fingers, its end lying over the handle just above the index finger. Moving the hand to get
    there (try 5) undid everything that was right, so the hold now keeps the fist exactly where it put it and poses the
    hand once more: seen down the handle, the thumb's last joint must lie outside the arc the fingers wrap, and its goal
    is just past the index finger's last bone (30 mm toward the index side and 10 mm out, for an 8 cm hand), with the
    thumb's base allowed 20 degrees further out of the palm; few directions are clear there, so that search is finer
    (6-degree steps, turned on its own length, three more bends, eight starts). The four fingers close from the knuckle
    first (shares 1, 0.6, 0.3) on a handle squeezed 2 mm deeper into the palm: a hair tighter. The man's hand is wide for
    the test sword's 100 mm handle once his index finger sits by the cross, and his little finger reached the pommel and
    rested on its edge, open; sliding the hand even 3 mm toward the cross put the index finger into the cross. So the
    little finger turns 8 degrees in toward the ring finger and only the handle stops it, not the pommel past the handle's
    end: it closes as the ring finger does, its side pressing 1.3 mm into the pommel as flesh would. The last pose is kept
    where nothing is blocked or missed and no skin is 2 mm in (checks 1 and 9 allow that 2 mm too). A sword hold takes
    about 15 s (the grip checks about 90 s; their budget is now two minutes). Checks 10 (the other way, the end past the
    index, and where the owner approved it: the thumb's turn on its own length now moves its end only 4 mm, so that
    pin is what holds it), 11 (tighter) and 12 (the little finger). A finger set by hand keeps its own curl shares.
24. **A fist on a thick handle (the owner on the mallet, 5 Dec, and mallet tries 1 to 3).** "When a handle is wide the
    fist just opens a bit and the thumb and fingers start in the same positions relative to each other, they just widen
    the gap." Where the handle's median thickness (its Handle piece's points from its line) is over 1.4 times the
    measured hands' (29 mm, so over 41 mm: the 52 mm mallet yes, the 37 mm spear no), the fist is first made on a round
    handle of the hands' own thickness lying on the same line and touching the palm where the real one does; each finger
    then opens back toward rest, a fiftieth at a time, until clear of the real handle, closes again until it touches it,
    and opens while more than 0.5 mm in. The thumb is aimed where it lay on the thin handle, moved straight out onto the
    real skin (6 mm off it for an 8 cm hand), with its last joint and tip kept near the skin, and its base allowed 15
    degrees more out of the palm, 60 more to the side and 30 more on its own length. Seen down the handle its tip must
    be nearer round it to the index fingertip than to the index knuckle, and its last joint not 30 degrees further
    toward the knuckle: on the owner's mallet without that rule it came over the knuckles, the same way as the fingers
    (tries 1 and 2). The boy's small hand cannot reach that far round a 60 mm handle; then the tip and last joint only
    keep to the arc from the thumb's base the other way round to the index fingertip, the tip further along it (a
    second search, about 15 s more). Checks 13 (the 60 mm handle, both bodies: opened, all five touching, nothing
    blocked, under 2 mm in, the thumb round the other way; on the man nearer the fingertip) and 14 (the man's thumb laid
    again pulled toward the knuckle stays round the other way: on a plain handle the thumb goes the right way even
    without the rule, so this is what proves it). The grip checks take about two to three minutes; their budget is now
    three and a half.

25. **The fist along the knuckle creases (the owner's cylinder photos and sword try 4, 16 Dec).** On the new hands
    (stages 1 to 5) the old fist seat left the first finger bones 6 to 18 mm off the handle. Laying the handle at the
    measured ContactPose slants (25 to 39 degrees from the knuckles' line), or on the diagonal of the owner's photos,
    made it worse: the index finger's first bone swept through the handle as it curled (13 mm deep at 70 degrees), or
    the ring and little fingers' first bones stayed 8 to 18 mm off. Along the knuckles' line, 12 mm toward the wrist (the
    palm's creases), every finger bone reached the handle (within 0.5 mm) with nothing deeper than 2 mm in it. The thumb
    could not reach over the index finger cleanly there (22 mm off at best) but rests on the middle finger's middle
    bone, as in the owner's thin-tube photo. Built as `fist_core.js` with `test/fist_checks.js` (17 checks, 6 breaks);
    source `grips/reference/owner_cylinder_grips.md`. On the page (17 Dec): a figure with the palm's two bones
    holds the sword with `fist_core.js` (about 3 s in the browser; made faster by posing only the thumb's own bones while
    ranking thumb poses and searching the fingers every 8 degrees, then every 4 round the best: the same grip, 29 s to
    4 s in node). Other grips, and figures without the palm bones (the built-in test model), keep `grip_core.js` until
    each grip is redone on the new hands and approved (the hammer next). Page check: break fistpage.
    Big props (17 Dec): the inside test bins the prop's faces by where they lie across each ray (5 mm cells) and the
    nearest-face search bins them into 10 mm cubes, searching only cubes nearer than the best face so far. Same grips;
    a 12,000-face mallet 29 s to 8 s, the sword split into 8,192 faces 185 s to 10 s. Check in fist_checks, break nogrid.
    Thick handles (17 Dec, the owner's hammer try 3, approved 17:13 UTC): the thumb's target blends from over the
    middle finger (32 mm, the sword) to a wrap round the handle (60 mm, ContactPose's water bottle), the handle slants up
    to 15 degrees across the palm, and the thumb is eased to bring its outer bones onto the handle without tearing its
    web. Sword unchanged; real mallet: thumb 12.7 mm off its wrap, index first bone 3.2 mm, stretch 2.94. Source note
    grips/reference/contactpose_thick.md. Checks on generated 58 and 45 mm handles; breaks noblend, noslant, nohug, nostretch.
    Spear carried in one hand (17 Dec): the page holds the "staff" grip (Staff, Spear, Hoe) in the same fist, with the
    thickness rule (try 3 showed the owner's 40 mm spear). Test prop test/data/test_spear.glb (1.8 m shaft, 36 mm thick);
    page check, break fistspear. Its middle and ring first bones sit 1.7 mm off the shaft. Two-handed: `reach_core.js` (21 Dec; docs/plan.md, section 8).
    Pistol (try 2, 21 Dec): try 1 left the palm hollow round the grip, the thumb short and the index finger 12.7 mm from
    the trigger. A search over 450 seats (four starts agreed) put the web higher and further round behind the grip: every
    finger and the thumb on it, the index finger 5 mm from its place, nothing deeper than 2 mm. A child's hand cannot
    hold a man's pistol so; the older grip stays for that.
    Pistol (try 3, 21 Dec): the owner saw that the back of the hand stood off the grip. Measured: the palm was 11.7 mm
    from it on average, because the grip's flat side faced the palm. The grip is now turned 39 degrees on its own length, so
    its back edge sits in the palm: 7.3 mm on average, the thumb forward along the side, still nothing deeper than 2.5 mm.
    Approved by the owner on 21 Dec and in the page since, with a button for each place of the index finger; the hold
    counts only if every finger and the thumb are on the grip and the index finger is where it was asked to be (`fits`).
    Two hands on a handle (22 Dec): the first fist moves up to the working end, the second goes toward the butt, 17.6 cm
    apart on a 28 cm grip. The prop's turn is chosen so that its edge lies in the upright plane of the swing (within 8
    degrees; wrists 19 and 27 degrees). An index finger lying across the handle but pointing away touched it at all three
    bones and so passed as closed: with `even`, it closes at most 24 degrees behind the middle finger. The butt is kept off
    the belly by holding a long handle further out. The boy's second hand slides up to 9 cm from the first.
    The palm and the thumb round a handle (22 Dec): the owner saw that they did not close right round it. Measured with rays
    from the handle's middle line: the palm stood 10 mm off on average and the web of the thumb 14 mm, because the handle
    was only moved out until the open palm was clear, and never back. Now it lies about 20 mm toward the wrist from the
    knuckles (was 12), its thumb end tipped 4 degrees into the palm, and is moved in until the palm is pressed 1.3 mm; the
    thumb is laid on it as on the shaft: 5 and 6 to 8 mm, the thumb within 3 mm on the test handles. Deeper still (30 mm)
    closed the web more but left the fingers' first bones 6 to 12 mm off. The creases at the finger roots turn up to 17
    tiny faces over (was 8). Shields and pistols keep the holds the owner approved.
    Shields (21 Dec): the same fist. The palm is cleared of the handle alone (cleared of the plate too, the search pushed the
    handle 2 cm out of the hand). The strap shield is turned the least that keeps its back off the fist and forearm: 12
    degrees on the man, 6 to 8 on the boy; 5.5 cm from the handle's middle to the back is 1.6 mm short for the man. The buckler of note 18
    is solved: its boss is an open shell, whose hollow a ray count takes for solid, so pieces with a wide open rim are not
    counted. `tobb_palm.glb`'s arm weights add up to as much as 1.3, so the forearm's points are brought back to their share.
26. **The index finger on thicker handles** (the owner, 22 Dec: "index finger is off on thicker handles", "it just hovers off the item just a hair"). Sunk as
    deep into the web of the thumb as a thin handle, a thick one met the side of the index finger's root first: its first joint stopped at
    16 degrees beside the middle finger's 56 (58 mm handle), and on a swelling mallet handle at 4. The old measure called that "touching", since the
    finger's side was. Now fingers are judged by their pad (the skin on the palm's side of each bone), and from 32.5 mm of
    thickness the seat moves, by 45 mm all the way, to a shallower one with no tip into the palm and less slant (10 degrees at 60 mm, was 15).
    The middle bone's pad is 2 to 3 mm off on average (was 6 to 8), and the first joint is at 40 beside 56. The thumb's tip lies further from its measured
    wrap (25 mm, was 18) but its middle bone is nearer the handle (5 mm, was 7.5). Handles up to 32.5 mm, the pistol and
    the shields are held as before. Check: fist_checks, break indexhover. Tried and dropped: judging inside or outside by the solid
    angle where rays disagree (cracked meshes): the same fingers, five times slower.
