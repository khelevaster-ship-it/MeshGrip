# Round trip: does the exported file work in other tools?

## Blender (automatic)

`python3 -I test/roundtrip_blender.py` (with `pip install bpy`, or `blender -b -P test/roundtrip_blender.py`).
It makes a gripped file, opens it with Blender's own glTF importer and checks: it opens with its armature; the prop
hangs on `hand_r`; turning the hand bone carries the prop; the body keeps its 13,380 points and eight weights a point.
Then a file with the grip clip (a fist): it comes in as an action, and played to its end it puts the 14 finger bones where
the tool poses them (within 1 mm; measured 0.000 mm, the fingertip bones move 86 mm).
Run 4 Dec 2026 with Blender 5.3: 8 pass. Breaks: `proproot` (the prop left at the scene root) 2 fail; `keymove` (a keyed
bone moved) and `clipframe` (the turn applied on the wrong side) 1 fail each.

## Unreal (by hand, once after stage 2 and once after stage 3)

The test file: Tobb with the test sword in his right hand, exported by MeshGrip (`tobb_gripped_test.glb`).

1. **Import.** Drag the file into the Content Browser. Import it as a Skeletal Mesh (the defaults are fine).
2. **Open the skeletal mesh.** Is the sword there, at Tobb's right hand? Take a screenshot.
3. **Turn the hand.** In the Skeleton Tree, pick `hand_r` and turn it with the rotate tool. Does the sword turn with the hand?
4. **Look for the sword elsewhere.** Did the import also make a separate Static Mesh for the sword, or a socket? Note what you see.
5. **Write down the answers** to 2, 3 and 4 (yes or no, and the screenshots).

What the answers decide: if the sword rides the hand (3 is yes), the file stays as it is. If Unreal drops it, MeshGrip
adds the fallback from the plan (section 10): the prop also as its own file with its origin at the grip, and an empty
`grip_r` point to make a socket from.

**Stage 2 result (Unreal 5, 3 Dec 2026):** Unreal dropped the hung sword and added its node as a bone, so the fallback
went in as the default (finding 6): the export is now a zip.

### Stage 3 test (the zip)

1. Import `<name>_gripped.glb` as a Skeletal Mesh. Does it come in with no extra bones (121 joints)? Is there an
   animation asset `grip`, and does playing it close the hand?
2. In the Skeleton editor, add a socket on `hand_r` with the location and rotation `grip.json` gives (`socket`).
3. Import `<prop>_seated.glb` as a Static Mesh and attach it to that socket as a preview asset. Does it sit in the hand
   where MeshGrip showed it? Screenshot it from the palm side.
