# MeshGrip guide

MeshGrip puts a prop in a character's hand and closes the fingers on it. It runs in your browser. Your files stay on your
computer.

## Five minutes with the test model

1. Open the page and press **Load the test model**. A dressed figure opens with a sword beside him.
2. Click the sword. It follows the cursor. Click his right hand. The hand closes on the handle.
3. Press **Look at the hand** to see it close up. Press **Whole figure** to go back.
4. Press **Export**. You get a zip with everything a game engine or Blender needs.

On a phone, tap instead of clicking. One finger turns the view, two fingers slide it, a pinch zooms.

## Your own figure

Open the `dressed.glb` you exported from MeshTailor, or any `.glb` on the same game skeleton. The card says what it found.

| The card says | What to do |
|---|---|
| The game skeleton, both hands | Nothing. Carry on. |
| This is a Mixamo (or other) skeleton | Put the figure on a MakeHuman body in MeshTailor (**New body**) and export it again. |
| The fingers on the right hand are joined | The model's hand is one lump. In MeshTailor, use a body with a game-skeleton hand, then export again. |
| The hands have no skin in this file | In MeshTailor, tick **Export includes the body**, then export again. |
| This figure is already posed | Nothing. The hand closes from the pose in the file. |
| The fingers are already bent | Export the figure with its hands open, or the grip may look wrong. |
| The file is in other units | Nothing. It is read at its true size. |

The best grips need a body with the palm's two bones on each hand, which current MeshTailor exports have. An older export
still works, with an older and simpler grip. Exporting it again from MeshTailor gives it the new hands.

## Your own prop

Open a prop (`.glb`, `.gltf`, `.obj`, `.stl`, `.ply` or `.fbx`), or drop it on the view.

- **Its name says how it is held.** Name the file for what it is: Sword, Dagger, Axe, Hammer, Mace, Spear, Staff, Pistol,
  Shield, Buckler, Cup.
- **A piece named Handle is where the hand goes.** MeshShears makes one when you paint the handle and cut. With no Handle
  piece, MeshGrip guesses. If it is not sure it says so: click the handle once and the hand goes there.
- **A pistol and a shield** need their Handle piece.
- **The wrong size is put right.** A prop more than three times too big or small is sized to a real handle, and the card
  says by how much.
- **A zip of pieces** from MeshShears or MeshTailor opens the figure and the first thing to hold. Worn pieces are left out.

## The grip

A good grip shows no sliders. When something does not fit, the card says what, in plain words:

| The card says | What to do |
|---|---|
| The handle is thinner than this hand can close on | Fine for a wand or an arrow. Make the handle thicker if it looks loose. |
| The handle is thicker than this hand can wrap | Make the prop smaller. |
| The handle is shorter than this hand is wide | The hand slides back from the head and the little finger hangs off, as on any short tool. Lengthen the handle for a full grip. |
| A finger does not reach the handle | Click another place on the handle, if the card asks where it is, or change the handle's shape. |
| The hand goes some way into the prop | Something wide sits right at the hand. Mark the handle further from it. |
| The prop passes through the left thigh | Only this standing pose. In a game the arm's animation decides. |
| The tunic goes into the prop near the hand | Shorten or pin the garment in MeshTailor. |

- **Hold it in two hands** shows for a spear, a staff, or a sword, axe or hammer whose handle has room for both (about
  20 cm for a man). **Elbow** swings the second arm. A long sword needs its Handle piece for this.
- **Finger along the frame** or **Finger at the trigger** shows for a pistol.
- **Hand shape** sets either hand to **Open**, **Relaxed** or **Fist** with no prop.
- **Ctrl+Z** and **Ctrl+Y** undo and redo.

## Keeping your work

The page keeps your last work in this browser: press **Continue where you left off** next time. **File > Save project**
puts the figure, the prop and the grip in one zip. Open it later, or on another computer, with **File > Open a project**.

## Into a game or Blender

**Export** gives a zip. Its `README.txt` says what each file is, with the numbers for your prop.

- **Blender:** open the `_with_prop.glb`. The prop rides the hand and the clip named `grip` closes the fingers.
- **Unreal:** import the `_gripped.glb` (your figure, nothing added to its skeleton) and the `_seated.glb` (the prop). Add a
  socket on the hand bone at the place `README.txt` gives, and attach the prop to it. Play the clip `grip` on the hand.
  Unreal turns a prop hung on a bone into extra bones, which is why it comes on its own.
- **Two hands:** the prop carries an empty node, `grip_off`, where the second hand holds it. Point your engine's hand IK there.
- **Shields:** some games hang a shield on the forearm instead of the hand. If yours does, attach it there after import.

Nothing in your figure's file is rewritten: its points, weights, bones and pictures stay as they were.

## What it does not do yet

- Other skeletons (Mixamo, AccuRIG, VRM) are refused. They come next.
- One prop at a time.
- It never moves the body or the clothes to make room for a prop. It tells you instead.
