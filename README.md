<p align="center"><img src="docs/img/stage1_hand_closeup.png" width="800" alt="MeshGrip with Tobb, a figure dressed in MeshTailor, opened. The right hand is lit, each finger's skin in its own colour, and the card says: the game skeleton, 121 bones, both hands, 30 finger bones."></p>

<p align="center">A browser tool that puts a prop in a 3D character's hand and closes the fingers on it.<br>The third step after <a href="https://github.com/khelevaster-ship-it/Meshshears">MeshShears</a> (cut) and <a href="https://github.com/khelevaster-ship-it/MeshTailor">MeshTailor</a> (dress).</p>

<p align="center"><img src="https://img.shields.io/badge/version-0.3%20stage%203-39c5cf" alt="Version 0.3, stage 3"> <img src="https://img.shields.io/badge/checks-proven%20by%20breaking-39c5cf" alt="Every check proven by breaking its feature"> <img src="https://img.shields.io/badge/runs%20in-your%20browser-8b949e" alt="Runs in your browser"> <img src="https://img.shields.io/badge/uploads-none-8b949e" alt="Your model is never uploaded"> <img src="https://img.shields.io/badge/licence-MIT-8b949e" alt="MIT licence"></p>

> [!NOTE]
> **Being built, and AI-made.** Claude (Anthropic) writes the code and the checks, with the developer directing and
> judging the results by eye. This is stage 3 of 9 (plan: docs/plan.md): a prop goes into a hand, the hands take three measured shapes (Open, Relaxed, Fist), and the file comes out ready for a game engine. Turning the prop the right way and closing the fingers on it come next.

## Start

Grab a copy (the green **Code** button, then **Download ZIP**), unzip it and double-click `index.html`. It works
offline, and your model is never uploaded anywhere.

Drop a **dressed.glb** from MeshTailor on the page (or any `.glb` on the same game skeleton), or press **Load the test
model** to open Tobb, a character from our game, dressed in MeshTailor, with a plain test sword beside him.
Click the sword to pick it up, click his hand to put it there, and press **Export**.

## What it does

Now (stages 1 to 3):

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

Coming, in order: held-item labels in all three tools (4), seating by type (5), the fingers closing until they touch
(6), pistol and shield (7), two hands (8), the failure sweep and release (9).

## Proof

Every feature has automatic checks, and each check is proven by breaking its feature on purpose
(`MESHGRIP_BREAK=<name>`) and watching that check fail. `node test/prove.js` runs them all and every break.

| Checks | Run | Result |
|---|---|---|
| Reading the file's own bytes (eight weights as stored; a file written back reads the same) | `node test/glb_checks.js` | 9 pass; 1 break fails |
| The skeleton, the hands, the finger chains, mittens, and every refusal | `node test/skeleton_checks.js` | 24 pass; 3 breaks each fail |
| Skinning with all eight weights matches an independent reference (numpy, `tools/skin_ref.py`) | `node test/skin_checks.js` | 3 pass; 3 breaks each fail |
| The files shared with MeshTailor and MeshShears are the same, byte for byte (the shared labels, `labels.js`, among them) | `node test/shared_checks.js` | 3 pass; 1 break fails |
| A dropped zip sorted by the shared labels: held items each with its Handle, worn pieces left out | `node test/held_checks.js` | 4 pass; 1 break fails |
| Export: the figure's file copied through, the prop added on the hand bone, unskinned and separate | `node test/export_checks.js` | 27 pass; 6 breaks each fail |
| The grip table: every number has a source, no recipe passes a limit, the left hand mirrors the right, the fingers take the bends asked for | `node test/table_checks.js` | 18 pass; 3 breaks each fail |
| Hand shapes: the fist stops at the palm, other fingers and its own finger, and no skin passes through (replayed in small steps); limits; speed; the clip (main finger bones only, rotation only, rest untouched, played back it matches the page within 0.1 mm), grip.json | `node test/pose_checks.js` | 36 pass; 13 breaks each fail |
| The page (from disk): the test model, the card, the lit hands, picking up the prop and putting it in a hand, Fist and its undo, the export zip (figure untouched, the prop on a socket lands where it is in the hand), kept in the browser, refusals, the view controls with pin notes on, the phone layout, a zip of pieces (the figure, a Sword with its Handle, a Belt left out) | `node test/page_checks.js` | 31 pass; 19 breaks each fail |
| Blender opens the export with the prop riding the hand, and plays the grip clip | `python3 -I test/roundtrip_blender.py` | 8 pass; 3 breaks fail |

The page checks run in Chromium through Playwright (`npm i playwright`).

## Limits

- The figure is one `.glb` with its skin (not `.gltf` with side files, not Draco-packed), because the export copies it through.
- The prop goes in the hand as it stands (its handle's centre on the palm): turning it the right way comes in stage 5,
  and the fingers closing on it in stage 6. Fist closes on the hand alone (no prop in it).
- On the MakeHuman body the finger skin creases at a full fist (the body's weights; docs/findings.md 9).
- The game skeleton only. Other skeletons are refused with the repair: put the figure on a MakeHuman body in MeshTailor.
- A mitten hand is found and named, but not fixed here: that is MeshTailor's job.

## Folder

- `index.html` and `app.js` are the page; `style.css`, `pin_notes.js`, `vendor/` are shared with the sister tools
  (`test/shared_pins.txt`, `tools/sync_shared.py`).
- `glb_core.js` reads a `.glb`'s own bytes and appends to it; `hand_core.js` reads the skeleton, the hands and the
  finger skin; `pose_core.js` bends the fingers (the hinge, the stops on the skin, the clip's keys).
- `grips/grip_table.json` and `grips/reference/` are the grip table and its measured numbers; `grip_table.js` is made
  from them by `tools/make_grip_table.py`, and `grips/reference/contactpose.json` by `tools/measure_contactpose.py`.
- `skeleton_rules.json` and `SKELETON.md` come from MeshTailor; `skeleton_names.js` is made from them by
  `tools/make_skeleton_names.py`.
- `test_model/` is Tobb, dressed in MeshTailor (`tools/make_test_model.py`); `test/` holds the checks and `test/data`
  two test figures.
- `docs/findings.md`: what each stage found out (file formats, the Unreal import, the hand data).

## Disclosure and credits

AI-made (Claude, Anthropic), directed and judged by the developer. three.js (MIT), the MakeHuman body and skeleton
weights (CC0, through MeshTailor). Measured grasps from ContactPose (Brahmbhatt et al., ECCV 2020; MIT data); the
resting hand from Lee and Jung (2014); joint ranges from the AAOS tables. Tobb is a character from our game (a Meshy model, cut in MeshShears and dressed in
MeshTailor). See [THIRD_PARTY.md](THIRD_PARTY.md). Code: MIT.
