# Thick handles: how far round the thumb goes (17 Dec 2026)

Source for the thickness rule in `fist_core.js` (`K.thin`, `K.thick`, `K.wrapTurn`, `K.wrapAlong`, `K.wrapOut`,
`K.slant`, `K.thumbPress`, `K.stretch`). The owner's own photos round a thin tube (about 25 mm) and a thick cylinder
(about 60 mm) set the two ends; he asked for the grip to be carried between and past them, not copied from them.
The measured shapes between come from ContactPose (MIT licence; joint positions of real people's grasps, read from the
annotations: the handle's axis fitted through the finger joints, median over every participant).

| Object (ContactPose) | Grasps | Handle radius from the joints | Thumb tip to the index finger's middle bone |
|---|---|---|---|
| toothbrush | all | 16 mm | 23 mm |
| knife | all | 14 mm | 26 mm |
| pan | all | 17 mm | 25 mm |
| flashlight | all | 18.6 mm | 33 mm |
| hammer | all | 19 mm | 38 mm |
| water bottle | 90 | 37 mm | 63 mm |

On the thickest (the water bottle, about 60 mm) the thumb does not come over the fingers: its tip sits about 140
degrees round the handle from the palm side, against the fingers' way round, 25 mm (on a 84 mm hand) along toward
the index finger's end, and its pad faces the handle. The handle there slants a median 14.4 degrees across the palm
(`contactpose_seat.json`). Our average man's thumb cannot reach over the fingers on a 58 mm handle (17 to 24 mm short,
measured), as the people in ContactPose do not.

| Rule in `fist_core.js` | Value |
|---|---|
| How thick: w = (thickness - 32 mm) / (60 - 32 mm), from 0 to 1 | the sword (32 mm) is 0, the bottle's 60 mm is 1 |
| The thumb's target | from over the middle finger's middle bone (w 0, the approved sword) to the wrap above (w 1), in proportion |
| The wrap's place | -140 degrees round from the palm side; 25/84 hand lengths toward the index end; the handle's surface + 4 mm |
| The handle's slant | 15 degrees times w toward the fingertips at the index end (sword 0, a 40 mm spear 4, a 58 mm mallet 14) |
| The thumb's press | its skin up to 2 mm (man's size) into the handle |
| The web at the thumb's base | no thumb pose may stretch any skin edge of the hand more than 2.95 times |
| Closing the ring round the top | the nearest clean pose is eased along to bring the thumb's two outer bones onto the handle |

Approved by the owner on the sheet "mallet, try 3" (17 Dec 2026, 17:13 UTC: "That looks good enough"), after
"try 2" (a bit tighter, the ring of thumb and index finger round the top of the handle). Checks in
`test/fist_checks.js` (58 mm and 45 mm handles), breaks noblend, noslant, nohug, nostretch.
