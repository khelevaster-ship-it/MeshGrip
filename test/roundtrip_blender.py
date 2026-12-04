"""Round trip in Blender (run where Blender's Python module or Blender is installed):
    python3 -I test/roundtrip_blender.py          (with `pip install bpy`)   or   blender -b -P test/roundtrip_blender.py
Makes a gripped file from the test figure and the test sword (node, glb_core.graft), opens it in Blender's own glTF
importer, and checks: it opens; the prop hangs on the hand bone; turning the hand bone carries the prop; the body keeps
its point count and its eight weights. Then a second file with the grip clip (a fist on the right hand, pose_core +
glb_core.addClip): the clip comes in as an action on the armature, and played to its end it puts the finger bones where
the tool's own pose puts them (within 1 mm). Prints PASS/FAIL lines like the node checks. MESHGRIP_BREAK=proproot,
keymove or clipframe must fail."""
import json, os, subprocess, sys, tempfile
import bpy
from mathutils import Euler

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
out = os.path.join(tempfile.mkdtemp(), "gripped.glb")
js = """const G=require('./glb_core.js'),F=require('./test/fixtures.js'),fs=require('fs'),path=require('path');
const b=G.parse(F.read(F.TOBB)),p=G.parse(F.read(path.join(F.DATA,'test_sword.glb'))),h=b.json.nodes.findIndex(n=>n.name==='hand_r');
const M=Float64Array.from([1,0,0,0,0,1,0,0,0,0,1,0,0.01,0.05,0.02,1]);fs.writeFileSync(process.argv[1],G.graft(b,p,{parent:h,matrix:M,name:'grip_r'}).bytes);"""
subprocess.run(["node", "-e", js, out], cwd=here, check=True)
fails = 0
def check(name, ok, info=""):
    global fails
    fails += 0 if ok else 1
    print(("PASS " if ok else "FAIL ") + name + (("  " + str(info)) if info else ""))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=out)
objs = {o.name: o for o in bpy.data.objects}
arm = next((o for o in objs.values() if o.type == "ARMATURE"), None)
check("the file opens in Blender with its armature", arm is not None and "hand_r" in arm.data.bones, len(objs))
sword = next((o for o in objs.values() if o.type == "MESH" and o.name.startswith("Sword")), None)
def on_hand(o):
    while o is not None:
        if o.parent_type == "BONE" and o.parent_bone == "hand_r": return True
        o = o.parent
    return False
check("the prop hangs on the hand bone (hand_r)", sword is not None and on_hand(sword), sword and (sword.parent and sword.parent.name, sword.parent_type, sword.parent_bone))
body = next((o for o in objs.values() if o.type == "MESH" and len(o.data.vertices) >= 13000 and o.vertex_groups), None)
check("the body keeps its 13,380 points", body is not None and len(body.data.vertices) == 13380, body and len(body.data.vertices))
if body:
    most = max(sum(1 for g in v.groups if g.weight > 0) for v in body.data.vertices)
    check("the body keeps up to eight weights a point", most == 8, most)
if arm and sword:
    bpy.context.view_layer.update(); before = sword.matrix_world.translation.copy()
    pb = arm.pose.bones["hand_r"]; pb.rotation_mode = "XYZ"; pb.rotation_euler = Euler((0.6, 0, 0)); bpy.context.view_layer.update()
    moved = (sword.matrix_world.translation - before).length
    check("turning the hand bone carries the prop", moved > 0.005, "%.1f mm" % (moved * 1000))

# the grip clip: a fist on the right hand. Where the bones should be comes from the turns themselves, not from the file.
clip = os.path.join(os.path.dirname(out), "clip.glb")
js2 = """const G=require('./glb_core.js'),H=require('./hand_core.js'),P=require('./pose_core.js'),T=require('./grip_table.js'),F=require('./test/fixtures.js'),fs=require('fs');
const body=H.readBody(F.read(F.TOBB),require('./skeleton_rules.json')),fist=P.poseHand(body,'r','fist',T),keys=P.clipKeys(body,fist.turns);
fs.writeFileSync(process.argv[1],G.addClip(body.g,{name:'grip',keys:keys.map(k=>({node:k.node,rotation:k.rotation})),extras:{}}));
const jp=JSON.parse(JSON.stringify(body.g.json));for(const [j,M] of fist.turns){const n=jp.nodes[body.skel.nodes[j]],L=G.nodeLocal(n);delete n.translation;delete n.rotation;delete n.scale;n.matrix=Array.from(G.mul(L,M));}
const w=G.nodeWorlds(jp).world,out={};for(const [j] of fist.turns){const m=w[body.skel.nodes[j]];out[body.skel.names[j]]=[m[12],m[13],m[14]];}
fs.writeFileSync(process.argv[2],JSON.stringify(out));"""
want_path = clip + ".json"
subprocess.run(["node", "-e", js2, clip, want_path], cwd=here, check=True)
want = json.load(open(want_path))
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=clip)
arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
act = arm and arm.animation_data and arm.animation_data.action
check("the grip clip comes in as an action on the armature", act is not None and act.name.startswith("grip"), act and act.name)
if act:
    sc = bpy.context.scene; sc.frame_set(int(round(act.frame_range[1])))
    worst, moved = 0.0, 0.0
    for name, p in want.items():
        pb = arm.pose.bones[name]; h = arm.matrix_world @ pb.head; e = (p[0], -p[2], p[1])  # glTF Y up -> Blender Z up
        worst = max(worst, sum((h[i] - e[i]) ** 2 for i in range(3)) ** 0.5)
        r = arm.matrix_world @ pb.bone.head_local; moved = max(moved, sum((h[i] - r[i]) ** 2 for i in range(3)) ** 0.5)
    check("played to its end, the clip puts the %d finger bones where the tool poses them (within 1 mm)" % len(want), worst < 1e-3, "%.3f mm off" % (worst * 1000))
    check("the clip really closes the hand (a fingertip bone moves over 2 cm)", moved > 0.02, "%.1f mm" % (moved * 1000))
print("%d fail" % fails)
sys.exit(1 if fails else 0)
