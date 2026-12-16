# AAA hands: the plan (16 Dec 2026)

**The ask:** say yes to stages 1 to 4 below. Stage 5 adds bones to the shared skeleton, so it gets its own yes later, and only if the sheets show it is needed.

**What this is built on:** the deep research report, `meshgrip/research/hands_deep_research_2026-12-16.md`, and the owner's 12 thumb photos.

**The standard way, checked first:** AAA studios fix hands in this order: (1) point every joint's hinge the right way, (2) add limits and joints that move together, (3) only then add small helper bones for the skin. MetaHuman and AccuRig both work like this. We follow the same order. Blend shapes (hand-sculpted fixes for each pose) are what films use, but they are not worth it on a hand with about 600 points.

**Why the thumbs look wrong today:** each thumb joint can swivel any way and has no limits, and nothing ties the joints together. A real thumb has only 5 ways to move, and they move together. Its base rests turned about 80°, so the nail faces sideways, and it bends toward the little finger, never back toward the wrist.

## Stage 1: point every hinge the right way

| What | Detail |
|---|---|
| Thumb base | Two hinges at a slant to each other, like the real joint. The thumb's own roll is never set by hand; it comes out of the two hinges, so the nail turns to face the fingers as the thumb crosses the palm. |
| Thumb middle and tip | Bend about an axis square to the nail. The tip hinge is tilted a little, so the pad turns toward the fingers as it bends. My guess for the tilt: 5 to 15°, tuned against the owner's photos. |
| Fingers | Each finger bends in one flat plane. The planes lean a little more from index to little finger, so a fist closes toward the ball of the thumb instead of in four parallel rows. |
| Where | MeshGrip's pose engine and MeshTailor's body code. The hinges are found from each body's own skin, so they work on every body. |
| Done means | The thumb flexes toward the little-finger base on all four bodies and the boy, and never toward the wrist. |

## Stage 2: limits and joints that move together

| What | Detail |
|---|---|
| Controls | The thumb has three: bend, swing out, and reach across. Each finger has two: curl and spread. One "cup" control closes the palm. |
| Thumb linking | Reaching across bends the base, middle and tip joints in a measured ratio of about 1 : 0.8 : 0.9. The tip never bends on its own while the rest stays straight. |
| Finger linking | The tip joint follows the middle joint at a measured share: about half for the index and ring fingers, about three quarters for the middle and little fingers. Spread shrinks as the fingers close: up to 15° open, about 3° in a fist. The ring finger pulls its neighbours a little. |
| Limits | Each joint is stopped at measured ranges, for example the thumb middle joint bends back at most 10 to 15°. Full table in the report. |
| Palm cup | With no bones for the palm yet, stage 2 only stores the cup control. It moves the palm in stage 5. |
| Done means | 10,000 random settings all stay within the limits, with no fingers passing through each other. |

## Stage 3: automatic checks

The report lists 13 checks. Each one is proven by breaking its feature on purpose and recording the failure, as the repo rules require. The main ones:

| Check | What it guards |
|---|---|
| Thumb bend direction | The fault the owner saw: the thumb swinging toward the wrist. |
| Nail turn | As the thumb reaches across, the nail only ever turns toward the fingers, never back. |
| Thumb touch test | The thumb pad reaches the 10 standard touch spots: the side and tip of each finger, then the creases down to the little-finger base. A hand surgeon's thumb test (the Kapandji test) uses the same 10 spots. The pad must touch, never the nail. |
| No zig-zag | The thumb middle joint never bends far backward. |
| Fist | The fingertips close toward the ball of the thumb. |
| Skin volume | The knuckles and the ball of the thumb don't collapse. This check decides whether stage 5 is needed. |
| Same result | The same settings always give the same hand (lockstep rule). |

## Stage 4: sheets checked against the owner's own hand

On Sheet Notes:

| Sheet | What is judged |
|---|---|
| The owner's 12 photos | Each photo of the owner's thumb next to our hand posed the same way, seen from the same side. |
| Touch test | The thumb touching each of the 10 spots. |
| Everyday poses | Fist, relaxed hand, tip pinch, key pinch, thumbs-up, thumb to little finger. |

Each sheet opens with what to judge and what is a placeholder. The skin may still crease at the knuckles; that is stage 5. Marked poses are fixed and resent until the owner approves them.

## Stage 5 (own yes later): helper bones for the skin

| What | Detail |
|---|---|
| Change | About 10 small helper bones per hand: one at each knuckle and two at the thumb base. Each turns half as far as its joint, which keeps the skin full. The same trick is used in MetaHuman. Two more bones cup the palm: the ring-finger side moves 0 to 12° and the little-finger side 0 to 25°. |
| Why it waits | It adds bones to the shared 121-bone skeleton. That touches the figures' bodies, MeshTailor and MeshBarber. |
| When | Only if the skin check or the owner's sheets show collapse after stage 4. |

**Done 16 Dec (the owner's yes, 16 Dec).** Measured first: the half-turn helper bones gave no gain (a fist's squashed skin
went from 200 to 217 triangles; the thumb's web is natural), so they were left out. The two palm bones were built:
`ring_metacarpal` and `pinky_metacarpal` on each hand, in MeshTailor's skeleton (now 125 bones, the four new ones last
so no other bone's number changes; MeshTailor PR 22) and on the game's bodies. In MeshGrip the cup control turns them
(hand_frames.js: little 25 + 12 roll, ring 12 degrees at a full cup); the skin is read from the body's own skin (the
one with the most bones). With the cup, the base's two limits widened inside the measured arcs (flexion to 30, opening
to 60) and "across" reaching on to 1.2, the thumb's pad meets the little fingertip (test/reach_checks.js on
test/data/boy_palm.glb: the boy brought up to date by MeshTailor's tools/fix_knuckles.js).

## Stage 6: grips come back

| What | Detail |
|---|---|
| Hand shapes for grips | Built from ContactPose. Its data may be used commercially; most other hand data (MANO, GRAB, DexYCB and others) may not, so we avoid them. |
| How a grip forms | A grip blends toward a known hand shape for the prop, then closes each finger along its curl until it touches. It always stays inside the stage 2 limits. |
| Order | Sword, hammer, spear, pistol, shield, one at a time for the owner's yes. The owner's fist rules stand: thumb wraps the opposite way to the fingers, and a thick handle opens the fist without changing its shape. |

## Time

| Stage | First guess (cloud hours) | Owner looks |
|---|---|---|
| 1 Hinges | 4 to 6 | 0 |
| 2 Limits and linking | 5 to 8 | 0 |
| 3 Checks | 4 to 6 | 0 |
| 4 Sheets | 3 to 5 | 1 to 3 rounds |
| 5 Helper bones (if needed) | 6 to 10 | 1 |
| 6 Grips | 3 to 5 per weapon | 1 per weapon |

**Risk of waiting:** grips stay on hold, and every grip built before this would have to be redone.

**Where it fits:** MeshGrip tool work. The figures' bodies get the fixed hands together with the knuckle and thumb fixes at 72b GV.
