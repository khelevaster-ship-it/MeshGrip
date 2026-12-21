# MeshGrip v1 build plan

> **Changed since this plan was written (4 Dec 2026, stages 2 to 6; details in docs/findings.md 6 to 10):**
> - **No photo session.** The hand numbers come from measured hands: ContactPose (2,306 grasps, 21 measured joints
>   each, MIT data) for the held grips, Lee and Jung 2014 for the resting hand, the AAOS ranges for the limits.
>   `tools/measure_contactpose.py` replaces `measure_grips.py`. Pistol and shield have no free measured source yet: greyed.
> - **Export is a zip** (the section 10 fallback, made the default after the Unreal test): the figure untouched with
>   the clip, the prop on its own with its origin at the grip, the socket's place, and the figure with the prop hung on
>   its hand for Blender. Unreal turned a hung prop's nodes into extra bones.
> - **Keyed bones are written as TRS**: MeshTailor writes bones as matrices, and glTF only animates TRS nodes. The
>   rest place is unchanged (checked to a millionth).
> - **The Export facing +X switch is not built in MeshGrip**: MeshTailor already has it, and MeshGrip copies the
>   file's facing through. The breaks `nofacex` and `facexlossy` go with it.
> - **The fist is tight (the owner, 4 Dec: "the finger tips touch the palm and the thumb bends down over the finger
>   knuckles")**: the fingers close to their limits and stop where the skin meets the palm, another finger, or their own
>   first bone; the thumb's base bone folds it across the palm (moved forward from stage 6, measured from ContactPose),
>   and its last joint stops at 62 degrees, the most real grasps bend it (80, the textbook range, stretched its skin).
> - **Seating is measured, not set by hand (stage 5)**: each recipe's line across the palm, its place and the handle's
>   thickness come from ContactPose grasps of a like object (a hammer for the Sword and Staff grips, a knife for the
>   Dagger, a cup for Wrap; `grips/reference/contactpose_seat.json`, docs/findings.md 13). The fingers stay open in
>   stage 5 and close on the prop in stage 6. The turn about the handle's own line is not measured yet.
> - **Closing on a prop (stage 6)** shares each finger's curl over its joints as measured hands holding the recipe's
>   reference objects do (ContactPose medians) and tests every bone's skin against the prop, the first bone's too
>   (docs/findings.md 14). The breaks `nolimit` and `nopalmstop` stay with the fist's checks (pose_checks), where they
>   already are; `test_model_checks` waits for the final test model (stage 9).

> - **Stage 7 (4 Dec, docs/findings.md 16 to 19):** the pistol and shield recipes, the automatic repairs (slide, then
>   turn a round handle; easing the spread is not built, as the closing never moves the spread), the plain message for
>   each miss, the per-finger rows with Curl, Spread, Automatic and Drag the fingertip, and the thin and thick notes.
>   The thick handle's thumb straightens out of the way first; the short sword is freed by the turn. Breaks added beyond
>   the plan's list: `pistolroll`, `norepair`, `thumbinside`, `facefill`, `bigfaces` (grip_checks). The buckler is not
>   solved (stage 9).

## 1. Summary for the owner

**What v1 does.** You open a dressed figure from MeshTailor and drop a prop. The prop's name says what it is (Sword, Dagger, Pistol and so on). You pick it up and click a hand. MeshGrip turns the handle into the palm the way that kind of thing is held, sizes it if it came in far too big or small, and closes each finger until its skin touches. The thumb goes last, on its own path. With no prop, the card gives Open, Relaxed and Fist.

**What you get out.** The same file you put in, with three additions:

- the prop, hanging on the hand bone;
- a small pose clip on main bones only;
- a `grip.json` with the same pose as numbers.

The body's points, weights, bones and pictures are not rewritten. They are copied through byte for byte.

**What v1 does not do.**

- No animation and no full-body solver.
- No new hand for a mitten, and no re-skin.
- No drawing a knife from the belt.
- Two-hand grips are kept small: the second hand reaches one point on the prop with one elbow control.

**When it is unsure.** It says what it guessed and offers one repair: click the handle. Sliders appear only for a finger that missed.

**Size.** Nine stages, each about one session, 65 to 85 hours of helper work in all. The new code is about the size of MeshTailor's bones and fitting files together, far below the cloth solver. You judge one thing by eye at the end of each stage. Stage 1 gives you a live page that opens your figure and lights up both hands.

**Two things I need from you early.** ~~One half-hour photo session of your own hand holding real objects (the reference for the grip table, section 5), and~~ one import test in Unreal after stage 2. (Replaced: measured hands from published data, see the note at the top. The Unreal test was run by script on 4 Dec.)

### What this plan assumes, to be confirmed in stage 1

I could not see these in the material, so the helper confirms them first and writes the answers in `docs/findings.md`:

1. **MeshShears' export.** How it writes label names and Keep joined pairs. I assume one mesh or file per label, and that joined pairs share points.
2. **The three.js loader and weights.** I believe the r128 loader rescales the first four weights to add up to 1 when it opens a file. If so, an eight-weight body is wrong in memory. The plan avoids this either way by reading weights from the file's own bytes.
3. **Helper bones and fingers.** I assume no helper bone in `skeleton_rules.json` is driven by a finger bone, and none carries weight on finger skin. If true, a one-hand grip preview is exact.
4. **A prop under a bone in Unreal.** Blender keeps a mesh that hangs on a bone. Unreal may not. Stage 2 finds out (section 10 has the fallback).

## 2. Repo and page layout

A separate repo and page, **MeshGrip**, in the same shell as MeshTailor: top bar, drop zone, right-hand cards, File menu, toast, the "How it works" box, light and dark look, phone layout. It runs offline from `index.html`, uploads nothing, and uses three.js r128 with no build step.

### Files

| File | Source | What it is |
|---|---|---|
| `index.html` | New, on MeshTailor's shell | Bar, stage, cards. Its own additions sit in a `<style>` block, as MeshTailor does |
| `style.css` | Copied from MeshTailor, unchanged | The shared look |
| `pin_notes.js` | Copied, unchanged | Pin notes |
| `coi-serviceworker.js`, `vendor/` | Copied, unchanged | three.js, loaders, fflate, GLTFExporter (used for the prop only) |
| `skeleton_rules.json`, `SKELETON.md` | Copied from MeshTailor | Bone names, parents and kinds. The list of the 54 main bones is read from here, never typed by hand |
| `labels.js` | New, shared by all three tools | Worn labels, held labels, Handle words (section 4) |
| `app.js` | New | The page: view, place gesture, cards, undo, save |
| `glb_core.js` | New | Reads a GLB's raw bytes (all eight weights) and writes additions to it without rewriting what is there |
| `hand_core.js` | New | Recognises the skeleton, finds hands and finger chains, builds the palm frame, skins with eight weights, tests for mittens |
| `prop_core.js` | New | Reads a prop: handle axis, thickness, ends, the guess and its confidence, distance and swept-line tests |
| `grip_core.js` | New | Seat, tighten, thumb, limits, the fit score |
| `reach_core.js` | New | The two-bone arm reach for the second hand |
| `grip_table.js` | Generated by `tools/make_grip_table.py` | The recipes the page loads. Not edited by hand |
| `grips/reference/` | New | Measured angles, their sources, the photos' numbers |
| `test_model/` | New | A dressed Tobb and one prop, as script files |
| `README.md`, `GUIDE.md`, `AGENTS.md`, `THIRD_PARTY.md`, `LICENSE` | Same layout as MeshTailor | README has Start, What it does, Pin notes, Proof table, Limits, Folder, Disclosure, Credits |
| `test/` | New | The checks (section 11) |

The cores are plain JavaScript with no libraries, so the same file runs in the page and in the Node checks, as in MeshTailor. Each core reads its break name the way MeshTailor's cores do; stage 1 copies that convention exactly.

`rig_core.js` is **not** copied. It holds the weight-copy code, and this tool must never re-skin. `hand_core.js` has its own short skinning function, and a check proves it gives the same numbers as MeshTailor's on a fixture.

### Keeping shared files from drifting

- `test/shared_pins.txt` lists each shared file with a hash. The same pins file sits in all three repos.
- `test/shared_checks.js` hashes the files and compares. If the sister repos sit beside this one on disk, it also compares bytes directly; if not, it says it skipped that part.
- `tools/sync_shared.py` copies each shared file from its home repo. Home is MeshTailor for all but `pin_notes.js`, which keeps its present home.
- `BREAK=shareddrift` changes one byte in memory; the check must fail.
- AGENTS.md says: a shared file is changed in its home repo, synced, and re-pinned in all three in the same piece of work.

### Controls

- View controls are MeshTailor's, unchanged: right drag, wheel, middle drag, W A S D, arrows, R.
- The place gesture is MeshTailor's: click to pick up, click to put down, Q and E, Shift to roll.
- v1 adds **no keys**, only buttons and sliders on the cards.
- `test/pin_checks.js` (copied and adapted) proves every shared control still works with pin notes on.

## 3. Input

**The body.** One `.glb` with a skin, such as MeshTailor's `dressed.glb`. v1 takes a single `.glb` only, not `.gltf` with side files and not Draco-packed, because the export copies the file through. The refusal names the repair: "Export it from MeshTailor as dressed.glb."

**The prop.** Any format the loaders read (`.glb`, `.gltf`, `.obj`, `.fbx`, `.stl`, `.ply`), or a MeshShears zip.

### Recognising the skeleton

`hand_core.js` reads the skin's joint names and parents from the file and compares them with `skeleton_rules.json`.

| What it finds | What it says and does |
|---|---|
| All 121 names with the same parents | "The game skeleton: 121 bones, both hands, 30 finger bones." Full use |
| The 54 main names, with twist or helper bones missing or extra bones present | Accepted. "Main bones found; the grip only needs these." Extra bones are left alone. One extra bone between the hand and a finger's first bone is allowed |
| A known other family (Mixamo, Rigify, VRM...) | Refused. "This is a Mixamo skeleton. MeshGrip works on the game skeleton. Put the figure on a MakeHuman body in MeshTailor (New body) and export again." |
| No skin at all | Refused. "This file has no bones. In MeshTailor, tick Export with the body's bones." |
| Bones but no skin on the hands | Refused. "The hands have no skin in this file. In MeshTailor, tick Export includes the body." |

### Finding the hands

- **Chains.** `hand_l` and `hand_r`, then for each finger a chain hand → `_01` → `_02` → `_03`, checked by parent links, not by name alone.
- **Finger skin.** For each of the 30 bones, the skin points that mostly follow it, read from all eight weights across every skinned mesh in the file.
- **Fingertip.** The far end of bone 3's skin, since the skeleton has no tip bone.
- **Units.** The hand's width must be a believable size. A uniform scale (a file in centimetres) is accepted and all millimetre limits scale with it. An uneven scale on any bone is refused, with the same MeshTailor repair.

### Mitten test

A real hand has no faces joining two fingers beyond the knuckle web. The tool counts faces whose corners follow the outer bones (`_02`, `_03`) of two different fingers. It also checks that each finger bone has skin of its own.

If the hand fails: "The fingers on the right hand are joined (214 faces bridge index and middle). A grip needs separate fingers. Repair: in MeshTailor, use a body with a game-skeleton hand, then export again."

The tool still offers **Seat only**: the prop rides the hand and the fingers stay as they are.

## 4. Labels

### One shared list

`labels.js` holds three lists and is the same file in all three tools:

- **worn**: today's `KNOWN_LABELS`, unchanged (Tunic ... Knife, Sheath, Pouch, Bag, Buckle, Beads).
- **held**: Sword, Dagger, Axe, Mace, Hammer, Spear, Staff, Pistol, Shield, Cup, Torch, Bottle. Each has its grip type.
- **handle**: Handle (also read: hilt, grip, haft).

### MeshShears changes

- `KNOWN_LABELS` is built from `labels.js`. The held labels appear in the suggestions with the hint "held, sword grip" and so on.
- Handle appears with the hint "the grip of a held item: tick Keep joined with it".
- Nothing else changes. Painting, naming and Keep joined already do the work.
- `test/label_checks.js` gains checks: held labels are suggested (`BREAK=heldlabels`); a Handle joined to a Sword exports as two named pieces that share points (`BREAK=handlejoin`).

### MeshTailor changes

**`fit_core.js`**

- A new kind, **held** ("Held item: for MeshGrip"), is added to `KINDS` and `KIND_TEXT`.
- `NAME_RULES` gets a held rule tested first, built from `labels.js`.
- The words dagger, axe, hammer and cup move out of the gear rule into the held rule.
- Exception: a name that also has a worn word (sheath, scabbard, hanger, holster, belt, pouch) stays gear. "Dagger sheath" is still belt gear.
- Knife stays gear, as today.

**`app.js`**

- Held pieces stay Solid. `SOLID_WORDS` gains pistol, gun, mace, torch, bottle, cup, lantern, handle, hilt.
- Held pieces wait beside the body. **Get dressed** and **Fit all accessories** skip them. They are not in `dressed.glb` unless you put one on by hand; a sword carried onto the back by hand exports as any Solid does today.
- The piece card says: "Held item. Put it in a hand in MeshGrip."
- The kind chooser gets one more option. No key, mouse or touch control changes.

**Old projects.** When a saved project from before this version opens, any piece whose kind-by-name would change keeps its old kind, written in as "set by you". No fitted dagger jumps off its belt.

**Checks.** `fit_kind_checks.js` gains:

- held names give held (`BREAK=kindheld`);
- "Dagger sheath" stays gear (`BREAK=heldworn`);
- an old project keeps its kinds (`BREAK=kindmigrate`);
- Get dressed leaves a Sword beside the body (`BREAK=heldfit`).

### How MeshGrip finds the Handle

When a prop opens, a piece named Handle is paired with the held piece it shares points with (or the nearest, if stage 1 shows the export differs). The pair moves as one prop. The Handle part is what the hand aligns to and curls against.

### An old file labelled Knife

- **In MeshShears and MeshTailor:** nothing changes. Knife means belt.
- **Dropped alone into MeshGrip:** it is held, because you dropped it there. It gets the Dagger grip, and the card says "Knife is a belt label. Holding it with the Dagger grip. Your file is not renamed."
- **Inside a whole MeshShears zip dropped into MeshGrip:** held-labelled pieces become props. Worn pieces (Knife, Pouch, Belt, Tunic) are listed as "worn: MeshTailor's job", each with a **Hold it anyway** button.
- **Already on the belt inside `dressed.glb`:** it is part of the body file and is copied through untouched. Taking it off the belt is out of scope.

## 5. The grip table as data

The tool is a table. `grips/grip_table.json` holds one recipe per grip; `tools/make_grip_table.py` builds `grip_table.js` from it and from the reference.

### Recipe fields

| Field | Meaning |
|---|---|
| `id`, `labels`, `hands` | Name, which labels pick it, one or two hands |
| `seat.line` | Where the handle lies on the palm: two points in palm units (fractions of palm width and length), so it fits a child's hand and a man's |
| `seat.slide` | Where along the handle the hand sits: to the guard, to the butt, the middle, or a set point |
| `seat.end` | Which side the working end leaves the fist: thumb side or little-finger side |
| `seat.roll` | How the prop turns about its handle: edge with the knuckles, barrel along the index, opening up, face away from the forearm |
| `fingers.<name>.ratio` | How the curl is shared over the three bones |
| `fingers.<name>.limit` | The furthest each bone may bend |
| `fingers.<name>.spread` | Sideways angle at the knuckle |
| `fingers.<name>.out` | This finger does not wrap (the pistol's index), and the pose it takes instead |
| `thumb.across_path` | The thumb's own path, as a few measured points |
| `thumb.curl`, `thumb.lands_on` | Thumb bend ratio and what it should touch: handle, fingers or frame |
| `second_hand` | For two-hand grips: where on the prop, how far from the first hand, default elbow direction |
| `sources` | For every number, where it came from. A number with no source fails the check |

Angles are stored against the hand's own shape (the palm plane and each finger's line), not against one skeleton's rest pose. The tool measures where each finger stands at rest and turns it from there, so a body with a different rest hand gets the same grip. Recipes are written for the right hand and mirrored for the left.

### The recipes in v1

| Grip | Labels | Shape |
|---|---|---|
| `open` | (no prop) | Flat hand |
| `relaxed` | (no prop) | Resting curl |
| `fist` | (no prop) | Closed until the fingers meet the palm |
| `sword` | Sword, Axe, Mace, Hammer, Mallet, Club | Handle across the palm on the slant, four fingers together, thumb across. Sword slides to the guard; Axe and Mace to the butt; a Hammer or Mallet is held low, about a quarter of the way up from the butt (owner, 4 Dec, on his Meshy mallet) |
| `dagger` | Dagger (and Knife when held) | The same grip. The shorter, thinner handle makes the fingers travel further |
| `staff` | Staff, Spear | Two hands, the shaft along the line between them (in use). Carried: one hand near the middle (owner, 4 Dec: "spears are gripped in one hand while carrying but two while using") |
| `pistol` | Pistol | Grip in the palm, index out along the frame, thumb high |
| `wrap` | Cup, Torch, Bottle | Round wrap, thumb opposed |
| `shield` | Shield | Handle in the fist, back of the shield along the forearm |
| `two_hand` | Offered when a Sword or Axe handle has room for two hands | The main recipe plus a second hand |

### Where the numbers come from

Nothing is made up.

1. **Limits** come from published range-of-motion tables for finger, thumb and wrist joints. The helper records the exact source of each number in the data.
2. **Shapes** (ratios, spread, the thumb's path, the seat line) come from your own hand: about 30 photos in half an hour.
   - Eleven poses: three empty hands (open, relaxed, fist) and eight objects of known thickness (broom handle, knife, hammer, a toy or drill pistol grip, cup, bottle, torch, a bar for the shield).
   - Each pose is shot from three fixed sides.
   - `tools/measure_grips.py` reads the joint positions offline with MediaPipe Hands (Apache 2.0 by my memory; the helper confirms the licence) and writes angles to `grips/reference/`.
   - The photos stay on your computer. Only the numbers go in the repo.
3. **A cross-check that needs no photo.** A finger of known bone lengths wrapped round a cylinder of known thickness has one answer. A photo's angles must agree with it within 15 degrees or the photo is thrown out.

A caution: photo reading is weak where fingers hide behind the handle. That is why there are three views and a cross-check. A grip whose reference fails is **not shipped**. Its button is greyed with "reference missing", rather than filled with a guess.

Contact does most of the work in any case. The recipe sets the path and the limits; the handle's real shape sets where each finger stops.

### How the table is checked

`test/table_checks.js`:

- every number has a source (`BREAK=nosource`);
- no recipe passes a limit (`BREAK=overlimit`);
- the mirrored left hand matches the right (`BREAK=nomirror`);
- for each reference object, the fixture hand gripping a test solid of the same thickness lands within 12 degrees a joint of the measured hand (`BREAK=ratioflat` gives all bones the same share).

`tools/reference_sheet.py` makes one picture per grip, your photo beside the tool's result. You see it before any grip is switched on.

## 6. Seating

**The gesture.** The same as MeshTailor: click the prop to pick it up, click a hand to seat it. The click only chooses the hand. The hand under the cursor lights up while you carry the prop. Clicking anywhere else puts the prop down beside the body.

### What happens on the click

1. **Type.** From the prop's label. The card shows "Sword: sword grip", and you can change it. With no known name, the tool guesses from the shape and says so.
2. **Handle.** The Handle piece if there is one. Its long axis, length, and its two thicknesses (handles are often oval) are measured.
3. **Size check.** If the handle is far outside what this hand can hold (more than about three times off), the prop is sized so the handle matches the reference handle for that type. The card says so: "This sword came in 40 times too big. Sized so its handle is 3.1 cm thick." A Size slider is on the prop's card. Within range, nothing is resized.
4. **Align.** The handle's axis goes onto the recipe's palm line. The working end goes to the recipe's side. The prop is rolled as the recipe says.
5. **Slide.** The hand slides along the handle as the recipe says. For a sword, it slides toward the blade until the hand's skin meets the guard, then backs off 2 mm.
6. **Depth.** The prop is pushed toward the palm until the palm skin touches it, with half a millimetre of air.
7. **Tighten** runs at once (section 7). The button on the card runs it again.

### With no Handle piece

`prop_core.js` guesses from the type:

- **Long weapon:** the narrow end, where the thickness fits a hand for at least most of a hand's width. For an axe or mace, the end away from the fat head.
- **Staff or spear:** the middle of the shaft.
- **Cup, bottle, torch:** the round body, at the height that fits the hand best.
- **Pistol:** the part that leaves the long axis at an angle.
- **Shield:** no safe guess. It always asks.

The guess has a confidence, built from how different the two ends are and how well the guessed part fits a hand.

### When it is unsure

The guessed handle is lit on the prop and the card says: "I took this end for the handle, but I am not sure. If it is wrong, click the handle." One click on the prop sets the handle there, and the seat and tighten run again. That is the only repair. The click is kept with your work.

### Checks

`test/seat_checks.js`:

- the handle axis lies on the palm line within 3 degrees and 2 mm (`BREAK=seataxis`);
- the blade leaves the right side of the fist (`BREAK=seatflip`);
- the palm touches and nothing is inside it (`BREAK=seatdepth`);
- the guess finds the handle on the labelled fixtures with the Handle name hidden (`BREAK=guessend`);
- an ambiguous bar gives the unsure message (`BREAK=alwayssure`);
- one click repairs it (`BREAK=clickrepair`);
- an oversized prop is sized and the card says so (`BREAK=nosize`).

## 7. Tighten

### What moves

Each finger is a 3-bone hinge. Bone 1 bends and spreads; bones 2 and 3 only bend. One **Curl** number per finger drives all three bones in the recipe's ratio. One **Spread** number turns bone 1 sideways.

### How contact is measured

Contact is measured on the skinned skin, not on bones or capsules.

- After each small step, the points that follow that finger are placed by linear blend skinning with all eight weights. This is the same sum MeshTailor's pose check uses, and a check pins it to MeshTailor's numbers.
- The points come from every skinned mesh that follows the finger, so a glove with finger weights simply makes the finger thicker.
- The view draws these same computed points. What you see is what was measured.

### Collision method

- The prop's faces near the hand go into a bucket grid with 1 cm cells. For any skin point this gives the distance to the nearest face. It needs no inside or outside, so props with holes or bad joins still work.
- Between two steps, each point's short path is also tested as a line against the prop's faces, so a thin wall (a blade, a cup's rim) cannot be skipped.
- Contact means a point within 0.5 mm of the prop.

### Steps

- 2 degrees of curl a step while nothing is near.
- When any point comes within 5 mm, or a path crosses a face, the tool goes back one step and halves the step six times. The last free position is found to about 0.03 degrees.

### Order and stopping

1. **Spread first.** Fingers are set to the recipe's spread while open. If two neighbours overlap more than they already did at rest (plus 0.5 mm), the spread is eased until they just touch.
2. **Four fingers, index to little finger.**
   - When the skin of bone 1 touches, bone 1 stops, and bones 2 and 3 carry on in their ratio.
   - When bone 2's skin touches, it stops, and bone 3 carries on.
   - When bone 3's skin touches, the finger is done.
3. **A finger that touches nothing** stops at the recipe's limit. It also stops at the palm: its outer two bones are tested against the palm's skin and stop 0.5 mm short. It stops at the neighbouring finger the same way.
4. **Fingers marked `out`** (the pistol's index) take the recipe's pose and close only until they rest on the frame.
5. **The thumb goes last.** It travels along its across-path until its skin touches or the path ends, then curls its outer two bones until they touch. It stops on whatever comes first: the handle, or the fingers already closed (the sword grip's thumb lies over them).

One point differs from the brief's wording, and I recommend it. The brief freezes the whole finger at the first touch. If the knuckle bone touches first, that leaves the fingertip in the air. Freezing bone by bone from the knuckle outward gives the same result when the tip touches first, and a closed hand when it does not. This is open question 1.

### The fit score

After tightening, the tool measures:

- which fingers touch;
- the deepest any skin point sits in the prop (must be under 0.3 mm);
- the gap at each finger that should touch;
- palm contact and thumb contact;
- that every joint is inside its limit.

A good score shows nothing. A miss shows a message (section 9).

### Speed budget

- Seat and tighten together: under 1 second for a 100,000-face prop on an ordinary laptop, on the main thread. The aim is half that.
- The check allows 2 seconds in Node, so a slow test machine does not give false alarms.
- A prop with more than 50,000 faces near the hand is measured on a thinned copy. The full prop is still what is shown and exported.

### Checks

`test/tighten_checks.js`:

- on test cylinders of five thicknesses, every wrapping finger touches and none is deeper than 0.3 mm (`BREAK=nofreeze` runs to the limit; `BREAK=bigstep` uses 10-degree steps with no halving);
- a thin plate is not skipped (`BREAK=nosweep`);
- a finger with nothing to touch stops at its limit and outside the palm (`BREAK=nolimit`, `BREAK=nopalmstop`);
- neighbours do not pass through each other (`BREAK=noneighbour`);
- the thumb lands on the fingers in the sword grip and on the handle in the wrap (`BREAK=thumbasfinger`);
- skinning uses eight weights (`BREAK=skin4`);
- the time is inside the budget (`BREAK=slowgrid`).

## 8. Two-hand

Kept small, as the brief says.

A staff held in an arm that hangs at the side often cannot be reached by the other hand, or only through the body. So the staff recipe carries a measured **ready pose** for the main arm, taken from the same photo session and written as directions the way MeshTailor's poses are. It turns only the main arm's own main bones.

### What happens

1. The main hand seats and tightens as in sections 6 and 7. For `staff`, the main arm first takes the ready pose.
2. The recipe gives the second point: along the shaft, a set distance from the first hand, scaled to the body's arm length.
3. The off arm reaches it with a two-bone reach: upper arm and forearm, solved exactly from their lengths, with the hand turned so its palm line lies on the shaft.
4. **Elbow** is the one control. It swings the elbow round the line from shoulder to wrist. Its default comes from the recipe.
5. A round shaft lets the hand turn about it freely. The tool picks the turn that bends the wrist least and keeps the wrist inside its limits.
6. The off hand's fingers then tighten like any others.

### Automatic fixes

- **Target too far:** the second point slides along the shaft toward the first hand, down to the recipe's smallest gap.
- **Forearm or shaft crosses the body:** the elbow swing is searched for the nearest clear angle.
- **Still no good:** the prop stays as a one-hand grip, the off arm stays at rest, and the card says: "The left hand cannot reach the staff from here (4 cm short). Held in one hand. The second grip point is still saved for your game."

### Export

The moved arm bones are main bones and go in the clip. The prop also gets an empty node, `grip_off`, at the second point. Your game's own hand reach can pull the off hand to it at run time, which is the more useful output for animation.

### Deferred

Clavicle and spine help, both arms solved together, hands that slide along the shaft, any body lean. Twist and helper bones ride with their parents in the preview, as in MeshTailor's pose check, so the forearm looks a little stiffer here than in your engine.

### Built (21 Dec)

`reach_core.js`, held by `test/twohand_checks.js` and `test/twohand_page_checks.js`. What differs from the plan above: the
first arm takes its ready pose from the pose the owner liked (17 Dec: the hand in front of the hip, the shaft up 20
degrees and in 30), not from the photo session; the second fist is made for the shaft where that hand is, so a bent or
thinning shaft still fits; the thumbs are laid onto the shaft harder than on a sword (`firm`, `wrap` in `fist_core.js`).
The Elbow slider starts from the best place found. `grip.json` also says how far the second hand's bone is from
`grip_off`. Only main bones are keyed.

### Checks

First planned as (now in the two files above):

- the off palm line lies on the shaft within 3 mm and 3 degrees (`BREAK=reachshort`);
- the Elbow control moves the elbow and nothing else (`BREAK=elbowwrist`);
- an unreachable point slides, then falls back with the message (`BREAK=noreachlimit`);
- the wrist stays in its limits (`BREAK=wristfree`);
- `grip_off` is in the file at the right place (`BREAK=nogripoff`).

## 9. Sliders only on a miss

A good grip shows no sliders. The card shows the prop, its type and grip, the hand, and one line: "Held. All fingers touch."

On a miss the tool first tries its own repairs, in this order:

1. slide the hand along the handle, within the handle's length;
2. turn a round handle;
3. ease the spread.

Only if a finger still misses does the card open that finger's row, and only that finger's. The message names the repair.

| Miss | Message | What is offered |
|---|---|---|
| A finger reached its limit in the air | "The ring finger closed fully without touching (gap 6 mm)." | That finger's **Curl** and **Spread** |
| The handle ends before the little finger | "The handle is shorter than the hand. The little finger closed beside it." | Nothing needed; its row is offered |
| The thumb missed | "The thumb did not reach the handle." | Thumb **Curl** and **Across** |
| The handle may be wrong | "I am not sure which end is the handle. Click the handle." | The one click |

- A slider moves the finger at once and marks it "set by you". Tighten then leaves that finger alone until you press **Automatic** on its row.
- **Drag a fingertip** is the last resort. It appears as a small link under an opened finger row. The drag only moves that finger's Curl and Spread toward the cursor. There is no separate solver, and the result is still two slider numbers.
- Everything is undoable with Ctrl+Z, and kept with the work.

`test/page_checks.js` (Chromium):

- no slider is visible after a good grip (`BREAK=alwayssliders`);
- a planted miss opens only that finger's row, with its message (`BREAK=missquiet`);
- a set finger is kept through Tighten (`BREAK=overrideset`);
- the drag changes only the two sliders (`BREAK=dragbones`).

## 10. Export rules

### The method

MeshGrip does not rebuild the file. It **copies the input GLB through and adds to it**. `glb_core.js` keeps every existing accessor, buffer view, picture, material, skin and node as it was, and appends new data at the end. So the rules below hold because the old data is never rewritten. Pictures are not re-packed either, so the file does not grow or lose quality.

Export gives `gripped.glb`, with `grip.json` both inside it (as glTF extras) and beside it in a zip.

### The rules and their proof

`test/export_checks.js` reads the exported file back with `glb_core.js` alone, not three.js.

| Rule | How it is written | Read-back check | BREAK |
|---|---|---|---|
| No re-skin; all eight weights untouched | `JOINTS_0/1` and `WEIGHTS_0/1` are copied | Every input accessor has the same bytes in the output; the eight still add up to 1 | `glbtouch`, `weights4` |
| Vertex order stays | Positions and indices are copied | Same bytes | `reorder` |
| No rest-matrix or inverse-bind change | Bone nodes and inverse-bind matrices are copied. The pose lives only in the clip | Every joint's rest values and matrices are the same; the joint list has the same length and order | `bakepose`, `ibmmove` |
| Pose on main bones only | One clip, `grip`, with rotation keys only, on the bones the grip moved | Every keyed bone is kind `main` in `skeleton_rules.json`. No translation or scale keys | `keytwist`, `keyhelper`, `keymove` |
| Twist and helper bones unkeyed | Never written | Covered by the row above | (same) |
| Prop on the hand bone, not skinned, not merged | A plain mesh node, child of `hand_r` or `hand_l`. Its place is the seat | The prop has no skin, its own mesh, and the hand as parent. Its world place matches the page within 0.1 mm | `propskin`, `propmerge`, `proproot` |
| The pose in the file is the pose on screen | Keys are parent-relative rotations, as glTF stores them | The clip is applied in the check with eight-weight skinning. Finger skin lands within 0.1 mm of the page's result and the contacts still hold | `clipframe` |
| Rest-relative pose as data | `grip.json`: grip type, hand, each moved bone's turn from rest, each finger's Curl and Spread, the seat | Matches the clip | `jsonstale` |

### Details

- **Which bones are keyed.** Only the ones the grip moves: 15 for one hand, more for two hands. A body that came posed keeps its pose. This is open question 2.
- **Two keys, not one.** The same pose at time 0 and one thirtieth of a second later, because some importers drop a clip of no length. The round-trip confirms or removes this.
- **A viewer that plays no clips** shows an open hand with the prop in place. That is correct, and the guide says so.
- **Clips already in the file** are kept. `grip` is added after them.
- **Bone scale.** MeshTailor writes bones at scale 1. If another file's bones carry a scale, the prop's own node undoes it, so the prop keeps its size.

### Frames

- All work is done in the file's own glTF frame: Y up, metres.
- Recipes are stored against the hand's own shape, so no world axis is baked into them.
- A seat is stored relative to the hand bone. Its turn is the same in glTF and in the rules' frame, because each bone keeps its own axes. Its shift is in metres in the file and in centimetres under the rules' 0.01 bone scale. `grip.json` gives both and says which is which.
- Check: the seat from the file, taken to the rules' frame with `C4` and `S` from SKELETON.md, puts the prop in the same place (`BREAK=seatscale`).

### Export facing +X

The switch is on the Display card, as in MeshTailor. MeshGrip reads which way the file faces from the two hands and sets the switch to match.

- **Left as loaded:** the file is copied through, as above.
- **Flipped:** the figure is turned a quarter round the up axis the way MeshTailor does it, with points, bones and inverse-bind matrices turned together. A quarter turn only swaps two axes and changes a sign, so it loses nothing. Turning it back in the check gives the input's bytes again. Weights and vertex order are still identical bytes.
- The grip itself does not change, because the clip's rotations and the seat are relative to parent bones.
- This is the one case where points and matrices are rewritten. It is whole-figure and exact.
- Checks: the turned file faces +X (`BREAK=nofacex`) and turns back to the input (`BREAK=facexlossy`).

### If Unreal drops the prop's parent

The fallback is already in the file's design: the prop sits under an empty node `grip_r` or `grip_l` on the hand, and the zip also holds `prop_seated.glb` (the prop alone, its origin at the grip). The game then attaches the prop to a socket at that place. Stage 2 decides whether this is needed by default.

## 11. Tests

### Check files

| File | Runs in | Measures |
|---|---|---|
| `test/glb_checks.js` | Node | A file read and written with nothing added comes back the same; raw eight weights are read; additions never move old data |
| `test/skeleton_checks.js` | Node | Recognise, accept, refuse (each case in section 3); finger chains; mitten test (`BREAK=namesloose`, `nomitten`, `chainbyname`) |
| `test/skin_checks.js` | Node | Eight-weight skinning equals numbers pinned from MeshTailor; rest pose moves nothing (`BREAK=skin4`, `skinrest`) |
| `test/table_checks.js` | Node | Section 5 |
| `test/seat_checks.js` | Node | Section 6 |
| `test/tighten_checks.js` | Node | Section 7, with the time per grip |
| `test/reach_checks.js` | Node | Section 8 |
| `test/export_checks.js` | Node | Section 10 |
| `test/label_checks.js` | Node, all three repos | Section 4 |
| `test/shared_checks.js` | Node, all three repos | Section 2 |
| `test/page_checks.js` | Chromium (Playwright) | Drop, place gesture, the card, messages, sliders on a miss, undo, save and reopen |
| `test/pin_checks.js`, `test/phone_guide_checks.js` | Chromium | Copied from MeshTailor: pins change no control; the guide fits a phone |
| `test/test_model_checks.js` | Chromium | Load the test model opens Tobb and his prop; the prop seats and every finger touches |
| `test/roundtrip_blender.py` | Blender, when installed | The exported file opens; the prop is a child of the hand bone; the clip plays; twist and helper bones have no keys; the body's vertex count and order are unchanged |

Every check has its break, and the README's Proof table lists passes and breaks, as in MeshTailor.

### Fixtures

| Fixture | Source | Licence |
|---|---|---|
| Bodies: man, woman, child, elder, with the game skeleton, exported as `dressed.glb` | Made by MeshTailor's New body through `tools/make_fixtures.js`. Two are kept in the repo; the rest are made on demand | MakeHuman shapes, CC0 |
| Broken bodies: bones renamed to Mixamo, finger bones removed, fingers welded into a mitten, scaled by 100, saved in a pose, body skin left out | Made by code from the bodies above, inside the checks | Same |
| Test solids: cylinders of five thicknesses, an oval grip, a thin plate, an L-shaped "pistol", a disc with a bar, a plain bar | Made by code. They are measuring tools, not art, and are never shown to users | Ours, MIT |
| Real props with a painted Handle: sword, dagger, axe, staff, pistol, shield, cup, torch | Yours, generated and cut in MeshShears as Tobb's pieces were (open question 4) | Yours |
| Extra props without a Handle, for the guess | Free CC0 packs. The helper confirms each licence on its download page and records it in `THIRD_PARTY.md`. None is added unconfirmed | CC0 only |
| Reference angles | Your photos, measured (section 5). Only numbers go in the repo | Yours |
| Tobb dressed | MeshTailor's test model, exported | As in MeshTailor's credits |

### Round trip

- **Blender:** the script above, run by the helper where Blender is present. Otherwise the helper says it was skipped.
- **Unreal:** done by you, twice (after stages 2 and 3), from a five-step sheet in `docs/roundtrip.md`: import, open the skeleton, check the prop rides the hand, play the clip, check the forearm twist still follows. Screenshots go in `docs/`. This is a test of the file, not a step in using the tool.

### Speed

`tighten_checks.js` prints the time per grip for each prop and fails over 2 seconds. The page shows the time in the Display card's speed note.

## 12. Known failure cases

| Case | How it is noticed | What the tool does |
|---|---|---|
| Mitten or fused hands | Faces bridge two fingers; a finger bone has no skin of its own | Refuses the curl with the MeshTailor repair as the message. Offers Seat only |
| Skeleton missing or not the game skeleton | Names and parents | Refuses, naming the family it found and the repair |
| No Handle and an ambiguous shape | Low confidence in the guess | Seats on its best guess, lights it, says it is unsure, asks for one click |
| Handle too thin (a wand, an arrow) | Fingers meet the palm before the prop | Closes to a fist round it and says: "The handle (9 mm) is thinner than this hand can close on. It may look loose." |
| Handle too thick | Its thickness is beyond the hand's opening | Up to the hand's span, contact gives an open wrap. Beyond it, the prop rests on the flat palm and the message gives both numbers and offers Size or two hands |
| Prop far too big or small | Handle against hand size | Sized to fit, and the card says by how much (section 6) |
| Props with holes or bad joins | No test needed | Distance and line tests need no closed surface. A prop with no faces near the hand says so |
| Very heavy prop | Face count near the hand | Measured on a thinned copy; exported whole |
| Scaled skeleton | Hand size, bone scales | Even scale is accepted and limits scale with it. Uneven scale is refused with the repair |
| Body already posed | Joint nodes differ from their bind matrices, or the fingers are bent | Works from the pose in the file. The gripping hand's fingers start from their bind shape, and the card says so. Other bones are left alone and not keyed |
| Fingers already touching at rest | Overlap measured before any move | That overlap is the baseline. The grip never makes it worse by more than 0.5 mm |
| Left-handed seats | The clicked hand | The recipe is mirrored. A check proves left equals right mirrored. Shields default to the left hand in the hint only; the click decides |
| Shields | Type | Handle in the fist, the shield turned so its back lies along the forearm with a small gap, its face away from the body. No strap fitting. A handle at the centre of a small shield (a buckler) skips the forearm rule. The shield still hangs on the hand bone, and the guide notes some games prefer the forearm |
| Two-hand reach out of range | Shoulder to target against arm length | Slides the second point, searches the elbow, then falls back to one hand with the message. `grip_off` is still saved |
| Very long prop hitting the body | The prop tested against all skin in the standing pose | Tries the freedoms the recipe allows (slide, turn a round shaft). If it still crosses, marks the place in red and says: "The staff passes through the left thigh in this standing pose. In the game the arm's animation decides this. The grip is unchanged." The body is never moved to hide it |
| Gloves | A mesh that follows the finger bones | Counted as finger skin, so the fingers stop on the glove's surface. A glove that bridges fingers is a mitten |
| Sleeves and loose cloth over the hand | Cloth points inside the seated prop | Not fixed in v1. Counted and marked red, with: "The sleeve crosses the sword's guard. Shorten or pin it in MeshTailor." |
| Body file without body skin, or Draco-packed | Read from the file | Refused with the MeshTailor export setting to change |
| The prop is clicked onto something that is not a hand | The hit | "Click a hand." The prop goes back beside the body |

Each row has a check with a break in the file that owns it (skeleton, seat, tighten, reach or page).

## 13. Stages

Each stage ends with all earlier checks still passing, the README Proof table updated, and something for you to judge.

**Before stage 3, from you:** the photo session (section 5). **After stage 2:** the Unreal test.

### Stage 1: the page opens a figure and finds its hands (6 to 8 hours)

- **Builds:** the repo and shell, the shared files and their pins, `glb_core.js` (read only), `hand_core.js` (recognise, chains, finger skin, mitten test), the fixtures tool, a first Load the test model (Tobb alone), and `docs/findings.md` with the four answers from section 1.
- **Checks:** `shared_checks`, `glb_checks` (read), `skeleton_checks`, `skin_checks`, `pin_checks`, `phone_guide_checks`.
- **Breaks:** `shareddrift`, `weights4`, `namesloose`, `nomitten`, `chainbyname`, `skin4`.
- **You see:** the live page. Drop `dressed.glb`: the figure appears, both hands glow, and the card reads "The game skeleton: 121 bones, both hands, 30 finger bones." Drop a wrong file and read the refusal.
- **You judge:** does it look and feel like the other two tools, and are the refusals clear?

### Stage 2: a prop in the hand, and a file out (6 to 8 hours)

- **Builds:** prop loading, the place gesture, a plain seat (palm centre, no alignment yet), `glb_core.js` writing (prop grafted under the hand bone, nothing else touched), Export, undo, keep-in-browser.
- **Checks:** `export_checks` (the copy-through rows), `page_checks` (drop, pick up, click a hand), `roundtrip_blender.py`.
- **Breaks:** `glbtouch`, `reorder`, `ibmmove`, `propskin`, `propmerge`, `proproot`.
- **You see:** pick up a sword, click the right hand, and it sticks to the palm (crooked, fingers open). Export and open in Blender: move the hand and the sword follows.
- **You judge:** the Unreal sheet, run once. Its result settles the socket fallback.

### Stage 3: Open, Relaxed, Fist, and the pose clip (8 to 10 hours)

- **Builds:** `tools/measure_grips.py`, the reference numbers from your photos, the table builder, the three empty-hand recipes, the finger hinge, spread, the palm and neighbour stops, the clip and `grip.json` in the export, the facing switch.
- **Checks:** `table_checks`, first `tighten_checks` (limits, palm, neighbours), `export_checks` (clip rows, facing).
- **Breaks:** `nosource`, `overlimit`, `nomirror`, `nolimit`, `nopalmstop`, `noneighbour`, `keytwist`, `keyhelper`, `keymove`, `bakepose`, `clipframe`, `jsonstale`, `nofacex`, `facexlossy`.
- **You see:** click a hand, press Fist: a fist, fingers on the palm, not through it. Relaxed and Open likewise, on a man and a child. The reference sheet shows your photos beside the result.
- **You judge:** do the three hands look like your hand? Then play the clip in Unreal on the imported skeleton.

### Stage 4: labels in all three tools (4 to 6 hours)

- **Builds:** `labels.js`; the MeshShears and MeshTailor changes from section 4, including the old-project rule; pairing a Handle with its weapon in MeshGrip; the worn and held sorting of a dropped zip.
- **Checks:** `label_checks` in each repo, MeshTailor's `fit_kind_checks` additions, `shared_checks` in all three.
- **Breaks:** `heldlabels`, `handlejoin`, `kindheld`, `heldworn`, `kindmigrate`, `heldfit`.
- **You see:** in MeshShears, type "Sw" and Sword is offered; paint a Handle and keep it joined. In MeshTailor, the sword waits beside Tobb and Get dressed leaves it there, while his Knife still goes to his belt. In MeshGrip, the zip opens with the sword as a prop and its handle lit.
- **You judge:** that nothing in the two live tools behaves differently for your existing work.

### Stage 5: seating by type (8 to 10 hours)

- **Builds:** `prop_core.js` (axis, thickness, ends, guess, confidence); the seat (align, end, roll, slide, depth); the size check; the unsure message and the one-click repair; the seat parts of the `sword`, `dagger` and `wrap` recipes.
- **Checks:** `seat_checks`, `page_checks` (unsure and click).
- **Breaks:** `seataxis`, `seatflip`, `seatdepth`, `guessend`, `alwayssure`, `clickrepair`, `nosize`.
- **You see:** click a hand with the sword, and it turns into the palm the right way round, blade up out of the fist, hand at the guard, fingers still open. A sword with no Handle seats and says when it is unsure; one click corrects it.
- **You judge:** is each prop the right way round and in the right place, with no help from you?

### Stage 6: Tighten (10 to 14 hours)

- **Builds:** the bucket grid and line test, stepping and halving, the bone-by-bone freeze, the thumb's path, the fit score, the finger parts of `sword`, `dagger` and `wrap`, the speed note.
- **Checks:** `tighten_checks` in full, `table_checks` against the reference objects, `test_model_checks`.
- **Breaks:** `nofreeze`, `bigstep`, `nosweep`, `thumbasfinger`, `ratioflat`, `slowgrid`.
- **You see:** click a hand with a sword and it is held. The same with a dagger, an axe, a cup, a torch and a bottle, on a man and a child. Thick and thin handles change how far the fingers go. Export, and the grip plays in Blender.
- **You judge:** the core of the tool. Do the hands look like hands holding things?

### Stage 7: pistol, shield, and what happens on a miss (8 to 10 hours)

- **Builds:** the `pistol` recipe (index out, thumb high), the `shield` recipe (fist and forearm), the automatic repairs, the miss messages, the per-finger rows, the last-resort fingertip drag, and the thin, thick and short-handle cases.
- **Checks:** additions to `seat_checks` and `tighten_checks` for both recipes, `page_checks` for misses.
- **Breaks:** `indexwraps`, `shieldcurl`, `alwayssliders`, `missquiet`, `overrideset`, `dragbones`.
- **You see:** a pistol held with the index along the frame; a shield on the forearm; a deliberately awkward prop that opens one finger's row with a plain message.
- **You judge:** are the messages ones you would understand with no rigging knowledge?

### Stage 8: two hands (8 to 10 hours)

- **Builds:** `reach_core.js`, the `staff` recipe with its ready arm pose, `two_hand` for long sword and axe handles, the Elbow control, the slide and fall-back, `grip_off`, the long-prop body test.
- **Checks:** `reach_checks`, `export_checks` (arm bones are main bones; `grip_off`).
- **Breaks:** `reachshort`, `elbowwrist`, `noreachlimit`, `wristfree`, `nogripoff`, `nobodytest`.
- **You see:** click a hand with a staff: both hands on it, the shaft between them. Move Elbow and only the elbow swings. A greatsword offers Two hands.
- **You judge:** is it believable as a still pose, and is the fall-back message clear?

### Stage 9: failure sweep, guide and release (6 to 8 hours)

- **Builds:** every row of section 12 run on its fixture and fixed where it fails; Save project and reopen; GUIDE.md, README.md with the Proof table, AGENTS.md, THIRD_PARTY.md; the final test model (Tobb and his prop); the shared top bar (suite.js, done 21 Dec); the phone layout.
- **Checks:** all of them, plus one named check for each row of section 12.
- **Breaks:** one for each row.
- **You see:** the finished page from Load the test model to an exported file, on a computer and a phone.
- **You judge:** the whole run on a figure of your own, once, start to finish.

## 14. Out of scope for v1, and the order after it

**Not in v1:**

- Animation clips longer than one pose.
- Full-body IK.
- Moving the body to clear a long prop.
- Glove fitting.
- Strap fitting on shields.
- Other skeletons and retargeting.
- Running the twist and helper rules in the preview.
- Reverse and special grips.
- Bows.
- Taking a belt knife into the hand.
- Fixing mitten hands (MeshTailor's job).

**Later, in this order:**

0. **Other skeletons first (the owner, 4 Dec):** Mixamo, AccuRIG and VRM figures, and the common humanoid rigs, found by
   their hand and finger chains (by parents, as the game skeleton's are) so their hands can grip; the grip table is the
   same. MeshTailor already reads these skeletons by their bone names (`rig_core.js`: MakeHuman, Mixamo, Unreal, Rigify,
   VRM, Character Creator, 3ds Max), so MeshGrip shares that reader (synced and pinned like `labels.js`) and adds only
   the finger chains, which MeshTailor does not need. This comes straight after the v1 release, ahead of everything below (it was item 7).
1. **More recipes from the same table:** reverse dagger, bow, two pistols, lantern. This is data and photos, little code.
2. **Twist and helper rules in the page.** `tools/skeleton_rules.py` ported and checked against it, so the two-hand preview matches the engine.
3. **Draw and sheath.** A belt Knife from the dressed file moved to the hand and back, as two seats on one prop.
4. **Short clips.** Open to grip and grip to open, as a few keys on the same main bones.
5. **Gloves and sleeves.** Cloth cleared from the prop.
6. **Arm and body help for two hands.** Clavicle and spine share; hands that slide.
7. (Other skeletons: moved to the top, item 0.)

## 15. Open questions for the owner

1. **Freeze per bone, or the whole finger at first touch?** The brief says the finger freezes at its first touch. *Recommended:* per bone, from the knuckle outward (section 7). It is the same when the tip touches first and closes the hand when it does not.
2. **Which bones does the clip key?** *Recommended:* only the main bones the grip moves, so a posed body keeps its pose and your game can layer the grip on any animation. The other choice is all 54, with rest values on the bones not moved.
3. **Where do the grip shapes come from?** *Recommended:* your own hand, photographed once and measured, with published tables for the joint limits. Open hand-and-object data sets exist, but many are for research use only. None goes in without its licence being confirmed first.
4. **Which props go in the test set?** *Recommended:* eight of your own, cut in MeshShears with a Handle painted (sword, dagger, axe, staff, pistol, shield, cup, torch), with the sword as Tobb's test prop. CC0 props serve only as extra handle-guess tests.
5. **Dagger moves from belt gear to held in MeshTailor.** A piece named Dagger will no longer hang on the belt by its name alone; Knife will. Old projects keep their fit. *Recommended:* yes. It is what keeps worn and held apart.
6. **A prop that comes in far too big or small is sized to fit the hand, and the card says so.** *Recommended:* yes. Without it, a prop cut from a model of another scale could never be held without hand work.
7. **Shields hang on the hand bone, as the brief says, though the forearm carries them.** *Recommended:* keep the hand bone in v1 and add a forearm choice only if your game needs it.