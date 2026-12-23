<p align="center"><img src="docs/img/stage1_hand_closeup.png" width="800" alt="MeshGrip with Tobb, a figure dressed in MeshTailor, opened. The right hand is lit, each finger's skin in its own colour, and the card says: the game skeleton, both hands, 30 finger bones."></p>

<p align="center">A browser tool that puts a prop in a 3D character's hand and closes the fingers on it.<br>The third step after <a href="https://github.com/khelevaster-ship-it/Meshshears">MeshShears</a> (cut) and <a href="https://github.com/khelevaster-ship-it/MeshTailor">MeshTailor</a> (dress).</p>

<p align="center"><img src="https://img.shields.io/badge/version-1.0%20candidate-39c5cf" alt="Version 1.0 candidate"> <img src="https://img.shields.io/badge/checks-proven%20by%20breaking-39c5cf" alt="Every check proven by breaking its feature"> <img src="https://img.shields.io/badge/runs%20in-your%20browser-8b949e" alt="Runs in your browser"> <img src="https://img.shields.io/badge/uploads-none-8b949e" alt="Your model is never uploaded"> <img src="https://img.shields.io/badge/licence-MIT-8b949e" alt="MIT licence"></p>

> [!NOTE]
> **AI-made.** Claude (Anthropic) writes the code and the checks, with the developer directing and
> judging the results by eye. Version 1 is live (plan: docs/plan.md): a prop goes into a hand turned the way that kind of thing is held, the fingers close on it until their skin touches, a pistol and a shield have their own holds, a finger that misses gets a plain message and its own sliders, and the file comes out ready for a game engine. A spear, a staff, a long sword or an axe can be held in two hands.

## Start

Grab a copy (the green **Code** button, then **Download ZIP**), unzip it and double-click `index.html`. It works
offline, and your model is never uploaded anywhere.

Drop a **dressed.glb** from MeshTailor on the page (or any `.glb` on the same game skeleton), or press **Load the test
model** to open Tobb, a character from our game, dressed in MeshTailor, with a steel sword beside him.
Click the sword to pick it up, click his hand to put it there, and press **Export**.

**[GUIDE.md](GUIDE.md)** goes through it step by step: your own figure, your own prop, what each message means, and getting the
result into Blender or Unreal.

## What it does

- Reads the figure's own bytes, with all **eight** bone weights a point (`JOINTS_0`/`WEIGHTS_0` and `JOINTS_1`/`WEIGHTS_1`).
  The file is only read; nothing in it is changed.
- Checks it is the **game skeleton** (121 bones, or at least the 54 main ones; see [SKELETON.md](SKELETON.md)), finds
  `hand_l` and `hand_r` and the 30 finger bones as chains (hand → `_01` → `_02` → `_03`, by their parents, not by
  name alone), and lights up each finger's skin in its own colour, with the fingertips.
- Tells a hand with separate fingers from a **mitten** (fingers fused into one lump, as AI-made models often have).
- Refuses what it cannot grip, and the message is the repair: another skeleton family (Mixamo, Rigify, VRM…), missing
  finger bones, a broken finger chain, no bones, no skin on the hands, a packed (Draco) file, a bone scaled unevenly.

- Opens a prop (`.glb`, `.gltf`, `.obj`, `.stl`, `.ply`, `.fbx`) beside the figure. Click it to pick it up and click a
  hand to put it there (by its **Handle** piece if it has one); Ctrl+Z and Ctrl+Y undo and redo. Your work is kept in
  the browser (**Continue where you left off**).
- Seats a held prop the way that kind of thing is held (stage 5): the prop's name says its grip (shared labels: a
  Hammer or Axe takes the Sword grip, a Spear the Staff grip, a Cup the Wrap grip). Its handle turns onto the line a
  measured hand holds it on (ContactPose, `grips/reference/contactpose_seat.json`), its working end out past the index
  side, the handle at the measured place in the palm, resting on the palm's skin, not inside it. A prop more than 3
  times too big or small is sized to the measured handle thickness, and the card says so. With no Handle piece the
  handle is guessed (the narrower end, or the middle of a staff); when both ends look alike the card says it is not
  sure, and one click on the handle puts it right.
- Closes the fingers on the prop (stage 6). Each finger closes, bone by bone from the knuckle out, until its skin
  touches the prop, the palm or the finger beside it, sharing its curl over its joints as measured hands holding that
  kind of thing do (ContactPose); the thumb goes last, folding across and stopping on the prop or the fingers. Contact
  is measured on the skinned skin (all eight weights) against the prop's own faces, a bucket grid and a line test, so
  a thin blade or a cup's rim cannot be stepped through. The card says which fingers are on the prop. A prop with more
  than 50,000 faces near the hand is measured on a thinned copy; the full prop is what is shown and exported.
- **Hand shapes:** pick a hand and press **Open**, **Relaxed** or **Fist** (Ctrl+Z undoes). The numbers come from
  measured hands, each with its source in `grips/`: the resting hand from a motion-capture study of 20 people, the
  joint ranges from the clinical tables, and, for the grips to come, 2,306 measured grasps from
  [ContactPose](https://contactpose.cc.gatech.edu/). A fist is tight: the fingers close to their limits until the skin meets
  the palm, another finger or the fingertip meets its own finger (measured on the skin with all eight weights); then the
  thumb's base folds it across the palm, as far as measured hands fold it, and the thumb bends down onto the middle bones
  of the index and middle fingers, its last joint no further than real grasps bend it (62 degrees).
- **Export** gives a zip: your figure's own file, with nothing added to its skeleton, and the hand shape as a clip named
  `grip` (rotation keys on the finger bones only); the prop on its own, with its origin at the grip; where to put a
  socket on the hand bone (`grip.json` and the README); and the figure with the prop hung on its hand, for Blender and
  viewers. Nothing already in the file is rewritten: every accessor keeps its bytes (points, order, eight weights,
  joints, bind matrices, pictures). Unreal does not keep a prop hung on a bone (it makes extra bones), hence the socket.

- **Send to MeshPoses** passes the figure and its prop on, once MeshPoses is public. The next tool opens in its own tab with the work in it. Nothing is uploaded: the file waits in your browser. Opened from disk, **Send to** saves the zip instead, and you drop it on the next tool. The export zip is the same file: it holds what came in
  from the tools before as it came, and `pipeline.json`, which says what is what.

- **Pistol and shield** (stage 7). A Pistol's grip goes in the palm at the slant (within the range measured hands hold a
  handle) that lets its frame lie along the index finger; the middle, ring and little fingers close round the grip, the
  index finger stays straight and lies along the frame, off the trigger (the gun-safety rule), and the thumb stays high
  on the other side. A Shield's handle goes in the fist and the shield turns so its back lies along the forearm, its face
  away from the body (a handle at the shield's middle, a buckler, turns it square to the forearm instead).
- **When a finger misses** (stage 7). A good grip shows no sliders: the card says "Held. All fingers touch." When a
  finger is stopped or misses, the tool first tries its own repairs, in order: it slides the hand along the handle
  (within the handle), then turns a round handle about its own line, and says what it did ("I turned the prop 90
  degrees about its handle"). Only a finger that still misses gets a row, with a plain message ("The handle is shorter
  than the hand. The little finger closed beside it.") and its own **Curl** and **Spread** sliders. A finger you set
  is marked "set by you" and the grip leaves it alone until you press **Automatic** on its row; **Drag the fingertip**
  moves only those two sliders. A very thin or very thick handle gets one note saying so. On a thick handle the thumb
  first straightens out of the way, then closes on it.

- **The new hands' fist.** On a body with the palm's two bones (a current MeshTailor export) a handle sits along the palm's
  creases, nested in the web of the thumb, and every finger is fitted to it. With no Handle piece it is guessed, a prop in
  the wrong units is sized, the hand slides back on a handle too short for it, and gloves count as finger skin.
- **Files as they really come.** A figure in centimetres, a hundred times too big, or already posed is read as it stands. A
  scanned or generated prop with cracks between its faces is told inside from outside all the same.
- **Said, not hidden.** A prop through the figure's own body, a sleeve caught in it, a finger that does not reach, skin that
  goes into the prop: the card says each in plain words.
- **Look at the hand** brings the view close to it. **Save project** keeps the figure, the prop and the grip in one file.
- **On a phone** the Grip card comes first, the buttons are big enough for a thumb, and the help is folded away.

## Proof

Every feature has automatic checks, and each check is proven by breaking its feature on purpose
(`MESHGRIP_BREAK=<name>`) and watching that check fail. `node test/prove.js` runs them all and every break.

| Checks | Run | Result |
|---|---|---|
| Reading the file's own bytes (eight weights as stored; a file written back reads the same) | `node test/glb_checks.js` | 9 pass; 1 break fails |
| The skeleton, the hands, the finger chains, mittens, and every refusal | `node test/skeleton_checks.js` | 24 pass; 3 breaks each fail |
| Skinning with all eight weights matches an independent reference (numpy, `tools/skin_ref.py`) | `node test/skin_checks.js` | 3 pass; 3 breaks each fail |
| The bar with the five tools (order, links, this tool's step, one line, phone, no key or mouse taken) | `node test/bar_page_checks.js` | 15 pass; 7 breaks each fail |
| A zip that has been through the tools (pipeline.json names the figure; its steps ticked and kept; a newer tool's zip refused; what other tools put in it sent on as it came, after Continue too) | `node test/pipeline_page_checks.js` | 12 pass; 9 breaks each fail |
| The files shared with MeshTailor and MeshShears are the same, byte for byte (the shared labels, `labels.js`, among them) | `node test/shared_checks.js` | 3 pass; 1 break fails |
| A dropped zip sorted by the shared labels: held items each with its Handle, worn pieces left out | `node test/held_checks.js` | 4 pass; 1 break fails |
| Export: the figure's file copied through, the prop added on the hand bone, unskinned and separate | `node test/export_checks.js` | 27 pass; 6 breaks each fail |
| The grip table: every number has a source, no recipe passes a limit, the left hand mirrors the right, the fingers take the bends asked for | `node test/table_checks.js` | 18 pass; 3 breaks each fail |
| Closing on a prop: on handles 16 to 50 mm thick on both bodies every finger touches and none sinks in more than 0.3 mm, a thinner handle closes further; a sheet with no thickness stops the fingers; the line test; the thumb folds over the fingers on a thin handle and lands on a cup; the measured curl ratio; a 100,000-face prop in under 2 s | `node test/tighten_checks.js` | 9 pass; 6 breaks each fail |
| Seating: on both test bodies and both hands a hammer's handle lies on the measured line across the palm (within 3 degrees and 2 mm), its head out past the index side, resting on the palm's skin (within 1.5 mm, under it by 1 mm at most); the guessed handle (narrow end, a spear's middle), an even bar unsure, the click, a prop 40 times too big sized, the hand slid down a sword's grip clear of its cross | `node test/seat_checks.js` | 10 pass; 7 breaks each fail |
| Hand shapes: the fist stops at the palm, other fingers and its own finger, and no skin passes through (replayed in small steps); limits; speed; the clip (main finger bones only, rotation only, rest untouched, played back it matches the page within 0.1 mm), grip.json | `node test/pose_checks.js` | 36 pass; 13 breaks each fail |
| The page (from disk): the test model, the card, the lit hands, picking up the prop and putting it in a hand, Fist and its undo, the export zip (figure untouched, the prop on a socket lands where it is in the hand), kept in the browser, refusals, the view controls with pin notes on, the phone layout (nothing off the edge, the help folded, buttons 40 px high, the Grip card on screen), Look at the hand, a project file opened in another browser, a sword with no Handle piece, a figure a hundred times too big, a zip of pieces (the figure, a Sword with its Handle, a Belt left out), a Sword seated by its grip, an even Club unsure and put right by one click, the hand closing on the Sword; a good grip with no sliders, a short dagger opening only the little finger's row with its message, a finger set by hand kept when the hand closes again, the fingertip drag moving only that finger | `node test/page_checks.js` | 49 pass; 36 breaks each fail |
| Two hands on a spear or staff: on the man (either hand first) and the boy, on a straight and a bent shaft: the second palm on the shaft, both thumbs laid on it, wrists within 45 degrees, the shaft clear of the body, the Elbow slider moving the elbow alone, a point out of reach sliding in or one hand with a message | `node test/twohand_checks.js` | 37 pass; 7 breaks each fail |
| Two hands in the page: the button, Elbow, undo, the export (both arms in the clip, `grip_off` on the prop where the second hand is), kept in the browser | `node test/twohand_page_checks.js` | 16 pass; 8 breaks each fail |
| Two hands on a long sword or an axe: both fists on its own handle, clear of each other, the edge in the plane of the swing, an axe's head forward, wrists within 45 degrees, the butt off the belly, a short handle refused; the man (either hand first) and the boy | `node test/twohandle_checks.js` | 59 pass; 5 breaks each fail |
| The same in the page: offered only when the handle has room, the hand moving up it and back, Elbow, export, undo, after a reload | `node test/twohandle_page_checks.js` | 11 pass; 4 breaks each fail |
| The pistol on the new hands: three fingers and the thumb on the grip, the index finger at the trigger or along the frame, both hands | `node test/pistol_checks.js` | 29 pass; 4 breaks each fail |
| The pistol in the page: held high in the web of the hand, Finger along the frame / Finger at the trigger, undo, coming back after a reload, `index_finger` in grip.json, a hand too small keeps the older grip | `node test/pistol_page_checks.js` | 10 pass; 7 breaks each fail |
| The fist round a handle: nested in the web of the thumb and pressed into the palm, every finger and the thumb on it, the edge along the forearm, nothing deep or torn; thin and thick handles; a detailed prop in time; a prop full of cracks; the man and the boy | `node test/fist_checks.js` | 36 pass; 13 breaks each fail |
| The failure sweep (docs/plan.md 12): round, flat, oval and square handles from 16 to 80 mm, a handle shorter than the hand, a wand, a post too thick; no Handle piece; the wrong units; a figure in centimetres, too big, or already posed; a glove; a prop through the thigh; a sleeve caught in it; the left hand like the right | `node test/sweep_checks.js` | 26 pass; 12 breaks each fail |
| Shields on the new hands: a strap shield's handle in the fist, its flat back along the forearm; a buckler square to it in front of the fist; the man (both hands) and the boy | `node test/shield_checks.js` | 30 pass; 6 breaks each fail |
| Shields in the page: held, exported, back after a reload, and a handle too close to the shield's back said in mm | `node test/shield_page_checks.js` | 7 pass; 2 breaks each fail |
| Holding (stage 7): the short sword's index finger bends round the grip after the automatic turn, on both bodies; a thick handle's thumb stands out of the way and ends on it, not in it; the pistol's index finger straight along the frame (within 35 degrees of its line) with the other three round the grip, on both bodies; the strap shield's back along the forearm (within 15 degrees, under 6 cm away) with four fingers on its handle; a low-poly handle still meets the palm; a flat 60 cm back in under 10 s; a 6 cm dagger handle names only the fingers past its end, in plain words; the thin and thick notes; a tight fist on the test sword (all four fingers round the handle) and the thumb over to the index finger on a plain handle, on both bodies; the sword's edges along the forearm; the grip along the line of the closed fingers' middle joints; the thumb wrapping the handle the other way from the fingers, its end over the handle just past the index finger; the fingers a hair tighter (closed from the knuckle); the little finger closed on the handle beside the ring finger, pressing at most 2 mm into the pommel; on a 60 mm handle the fist opened from the one on a handle of the hands' own thickness, all five touching, the thumb round the other way toward the fingertips, even when pulled toward the knuckles | `node test/grip_checks.js` | 18 pass; 19 breaks each fail |
| Blender opens the export with the prop riding the hand, and plays the grip clip | `python3 -I test/roundtrip_blender.py` | 8 pass; 3 breaks fail |

The page checks run in Chromium through Playwright (`npm i playwright`).

## Limits

- The figure is one `.glb` with its skin (not `.gltf` with side files, not Draco-packed), because the export copies it through.
- Two hands move the arms only: the back, the shoulders' own bones and the legs stay as in the file. A handle needs about
  20 cm for a man's two hands; a shorter one is held in one hand. A sword needs its Handle piece for two hands.
- A body without the palm's two bones keeps the older, simpler grip.
- On the MakeHuman body the finger skin creases at a full fist (the body's weights; docs/findings.md 9).
- The game skeleton only. Other skeletons are refused with the repair: put the figure on a MakeHuman body in MeshTailor.
- A mitten hand is found and named, but not fixed here: that is MeshTailor's job.

## Folder

- `index.html` and `app.js` are the page; `style.css`, `pin_notes.js`, `vendor/` are shared with the sister tools
  (`test/shared_pins.txt`, `tools/sync_shared.py`).
- `glb_core.js` reads a `.glb`'s own bytes and appends to it; `hand_core.js` reads the skeleton, the hands and the
  finger skin; `pose_core.js` bends the fingers (the hinge, the stops on the skin, the clip's keys); `prop_core.js`
  seats a prop (the handle's line, its working end, the palm's skin, the size, the guessed handle and the click);
  `fist_core.js` holds a prop on the new hands (the fist, the pistol, the shield, the sizing and the notes) and
  `reach_core.js` brings the second hand to it; `grip_core.js` is the older hold (seat, close, the automatic repairs, and
  the plain message for each miss);
  `held_core.js` sorts a zip of pieces by the shared labels.
- `grips/grip_table.json` and `grips/reference/` are the grip table and its measured numbers; `grip_table.js` is made
  from them by `tools/make_grip_table.py`, `grips/reference/contactpose.json` by
  `tools/measure_contactpose.py`, and `grips/reference/contactpose_seat.json` (where a handle lies in the palm) by
  `tools/measure_seat.py`.
- `skeleton_rules.json` and `SKELETON.md` come from MeshTailor; `skeleton_names.js` is made from them by
  `tools/make_skeleton_names.py`.
- `test_model/` is Tobb, dressed in MeshTailor (`tools/make_test_model.py`), and his sword (`tools/make_sword.py`, shape and
  surface all made by code); `test/` holds the checks, `test/data`
  two test figures and the test props (`tools/make_test_prop.js`: a sword, a pistol, a strap shield and a buckler,
  measuring shapes at real sizes).
- `docs/findings.md`: what each stage found out (file formats, the Unreal import, the hand data).

## Disclosure and credits

AI-made (Claude, Anthropic), directed and judged by the developer. three.js (MIT), the MakeHuman body and skeleton
weights (CC0, through MeshTailor). Measured grasps from ContactPose (Brahmbhatt et al., ECCV 2020; MIT data); the
resting hand from Lee and Jung (2014); joint ranges from the AAOS tables. Tobb is a character from our game (a Meshy model, cut in MeshShears and dressed in
MeshTailor). See [THIRD_PARTY.md](THIRD_PARTY.md). Code: MIT.
