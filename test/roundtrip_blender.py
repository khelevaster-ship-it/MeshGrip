"""Round trip in Blender (run where Blender's Python module or Blender is installed):
    python3 -I test/roundtrip_blender.py          (with `pip install bpy`)   or   blender -b -P test/roundtrip_blender.py
Makes a gripped file from the test figure and the test sword (node, glb_core.graft), opens it in Blender's own glTF
importer, and checks: it opens; the prop hangs on the hand bone; turning the hand bone carries the prop; the body keeps
its point count and its eight weights. Prints PASS/FAIL lines like the node checks. MESHGRIP_BREAK=proproot must fail."""
import os, subprocess, sys, tempfile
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
print("%d fail" % fails)
sys.exit(1 if fails else 0)
