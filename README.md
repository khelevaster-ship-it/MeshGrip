<p align="center"><img src="docs/img/stage1_hand_closeup.png" width="800" alt="MeshGrip with Tobb, a figure dressed in MeshTailor, opened. The right hand is lit, each finger's skin in its own colour, and the card says: the game skeleton, 121 bones, both hands, 30 finger bones."></p>

<p align="center">A browser tool that puts a prop in a 3D character's hand and closes the fingers on it.<br>The third step after <a href="https://github.com/khelevaster-ship-it/Meshshears">MeshShears</a> (cut) and <a href="https://github.com/khelevaster-ship-it/MeshTailor">MeshTailor</a> (dress).</p>

<p align="center"><img src="https://img.shields.io/badge/version-0.1%20stage%201-39c5cf" alt="Version 0.1, stage 1"> <img src="https://img.shields.io/badge/checks-proven%20by%20breaking-39c5cf" alt="Every check proven by breaking its feature"> <img src="https://img.shields.io/badge/runs%20in-your%20browser-8b949e" alt="Runs in your browser"> <img src="https://img.shields.io/badge/uploads-none-8b949e" alt="Your model is never uploaded"> <img src="https://img.shields.io/badge/licence-MIT-8b949e" alt="MIT licence"></p>

> [!NOTE]
> **Being built, and AI-made.** Claude (Anthropic) writes the code and the checks, with the developer directing and
> judging the results by eye. This is stage 1 of 9 (plan: docs/plan.md): the page opens a figure and finds its hands. Grips come next.

## Start

Grab a copy (the green **Code** button, then **Download ZIP**), unzip it and double-click `index.html`. It works
offline, and your model is never uploaded anywhere.

Drop a **dressed.glb** from MeshTailor on the page (or any `.glb` on the same game skeleton), or press **Load the test
model** to open Tobb, a character from our game, dressed in MeshTailor.

## What it does

Now (stage 1):

- Reads the figure's own bytes, with all **eight** bone weights a point (`JOINTS_0`/`WEIGHTS_0` and `JOINTS_1`/`WEIGHTS_1`).
  The file is only read; nothing in it is changed.
- Checks it is the **game skeleton** (121 bones, or at least the 54 main ones; see [SKELETON.md](SKELETON.md)), finds
  `hand_l` and `hand_r` and the 30 finger bones as chains (hand → `_01` → `_02` → `_03`, by their parents, not by
  name alone), and lights up each finger's skin in its own colour, with the fingertips.
- Tells a hand with separate fingers from a **mitten** (fingers fused into one lump, as AI-made models often have).
- Refuses what it cannot grip, and the message is the repair: another skeleton family (Mixamo, Rigify, VRM…), missing
  finger bones, a broken finger chain, no bones, no skin on the hands, a packed (Draco) file, a bone scaled unevenly.

Coming, in order: put a prop in a hand and export it hanging on the hand bone (2), open, relaxed and fist hands and
the pose clip (3), held-item labels in all three tools (4), seating by type (5), the fingers closing until they touch
(6), pistol and shield (7), two hands (8), the failure sweep and release (9).

## Proof

Every feature has automatic checks, and each check is proven by breaking its feature on purpose
(`MESHGRIP_BREAK=<name>`) and watching that check fail. `node test/prove.js` runs them all and every break.

| Checks | Run | Result |
|---|---|---|
| Reading the file's own bytes (eight weights as stored; a file written back reads the same) | `node test/glb_checks.js` | 9 pass; 1 break fails |
| The skeleton, the hands, the finger chains, mittens, and every refusal | `node test/skeleton_checks.js` | 24 pass; 3 breaks each fail |
| Skinning with all eight weights matches an independent reference (numpy, `tools/skin_ref.py`) | `node test/skin_checks.js` | 3 pass; 3 breaks each fail |
| The files shared with MeshTailor and MeshShears are the same, byte for byte | `node test/shared_checks.js` | 3 pass; 1 break fails |
| The page (from disk): the test model, the card, the lit hands, refusals, the view controls with pin notes on, the phone layout | `node test/page_checks.js` | 15 pass; 7 breaks each fail |

The page checks run in Chromium through Playwright (`npm i playwright`).

## Limits

- Opens one `.glb` with its skin (not `.gltf` with side files, not Draco-packed): later stages copy the file through.
- The game skeleton only. Other skeletons are refused with the repair: put the figure on a MakeHuman body in MeshTailor.
- A mitten hand is found and named, but not fixed here: that is MeshTailor's job.

## Folder

- `index.html` and `app.js` are the page; `style.css`, `pin_notes.js`, `vendor/` are shared with the sister tools
  (`test/shared_pins.txt`, `tools/sync_shared.py`).
- `glb_core.js` reads a `.glb`'s own bytes; `hand_core.js` reads the skeleton, the hands and the finger skin.
- `skeleton_rules.json` and `SKELETON.md` come from MeshTailor; `skeleton_names.js` is made from them by
  `tools/make_skeleton_names.py`.
- `test_model/` is Tobb, dressed in MeshTailor (`tools/make_test_model.py`); `test/` holds the checks and `test/data`
  two test figures.
- `docs/findings.md`: what stage 1 found out about the file formats.

## Disclosure and credits

AI-made (Claude, Anthropic), directed and judged by the developer. three.js (MIT), the MakeHuman body and skeleton
weights (CC0, through MeshTailor). Tobb is a character from our game (a Meshy model, cut in MeshShears and dressed in
MeshTailor). See [THIRD_PARTY.md](THIRD_PARTY.md). Code: MIT.
