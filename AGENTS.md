# Notes for AI coding helpers

You are working in MeshGrip, a browser tool (three.js r128, no build step) that puts a prop in a figure's hand and
closes the fingers on it. It is built in stages; the plan is in `docs/plan.md`.

## Rules

- Read **[SKELETON.md](SKELETON.md)** first for anything about bones. Only the 54 main bones are ever keyed; twist and
  helper bones are worked out by the game. Read all eight weights.
- **Never re-skin, never move a rest or bind matrix, never reorder points.** The body file is read from its own bytes
  (`glb_core.js`), because three.js r128 keeps only four weights and rescales them.
- Every feature has a check, proven by breaking it: a check file lists its breaks in `BREAKS`, the feature reads
  `MESHGRIP_BREAK` (cores) or the page check copies the page with one edit (`test/page_checks.js`). `node test/prove.js`
  must say "all checks pass and every break is caught".
- New controls never change an existing one (keys, mouse, touch). The view controls are MeshTailor's.
- Files and `pipeline.json` parts this tool does not know go through as they came (`S.pack`, `exportFiles`).
- Shared files (`test/shared_pins.txt`) are changed only in their home repo, synced with `tools/sync_shared.py`, and
  re-pinned in every tool in the same piece of work.
- `skeleton_names.js`, `grip_table.js` and `test_model/` are generated (`tools/`); don't edit them by hand.
- Every grip number names its source (`grips/reference/`); `table_checks` refuses one without. Never invent a hand shape.
- The new hands' hold is `fist_core.js`: `grip` readies any prop (guess, size, slide, notes) and calls `hold`; `measure` is
  the hard check. A change there must leave the approved holds (the test sword, axe, spear, pistol, shields) as they were.
- `docs/plan.md` section 12 lists every known failure case; `test/sweep_checks.js` owns the ones about props and bodies.
- Messages to the user name the repair, in plain words, never a rigging panel.

## Pin notes

A user may hand you a zip from **Hand off to agent**: `notes_for_agent.md` lists numbered pins, each with the note, the
mesh it is on and where (in the model's own units), and `view.png` shows them. Fix each pin's note at that spot.
