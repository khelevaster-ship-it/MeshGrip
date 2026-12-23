"""Builds the test model from a MeshTailor export: test/data/tobb_dressed.glb (the checks) and test_model/tobb_dressed.js
(the page's Load the test model, base64 in a script so it opens from disk). Only the pictures change: each is made at most
1024 px and saved as JPEG, so the file is small. Points, weights, bones and their order are copied through unchanged.
  python3 -I tools/make_test_model.py <Tobb export from MeshTailor .glb>
  python3 -I tools/make_test_model.py --page        (only test_model/tobb_dressed.js, from test/data/tobb_palm.glb: the same
                                                     figure with the palm's two bones a hand, which the grips need)
Needs Pillow."""
import base64, io, json, struct, sys, os

here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def write_page(glb):
    with open(os.path.join(here, "test_model", "tobb_dressed.js"), "w") as f:
        f.write("// The test model (File > Load the test model): Tobb dressed in MeshTailor, as base64 so the page can read it opened from disk.\n")
        f.write("(window.MeshGripTestModel = window.MeshGripTestModel || {})['tobb_dressed.glb'] = \"" + base64.b64encode(glb).decode() + "\";\n")


if sys.argv[1] == "--page":
    write_page(open(os.path.join(here, "test", "data", "tobb_palm.glb"), "rb").read())
    sys.exit(0)
from PIL import Image

src = sys.argv[1]
b = open(src, "rb").read()
n = struct.unpack("<I", b[12:16])[0]
j = json.loads(b[20:20 + n])
o = 20 + n
bn = struct.unpack("<I", b[o:o + 4])[0]
binb = b[o + 8:o + 8 + bn]
imgview = {im["bufferView"]: k for k, im in enumerate(j.get("images", []))}
out = bytearray()
for vi, bv in enumerate(j["bufferViews"]):
    data = binb[bv.get("byteOffset", 0):bv.get("byteOffset", 0) + bv["byteLength"]]
    if vi in imgview:
        im = Image.open(io.BytesIO(data)).convert("RGB")
        im.thumbnail((1024, 1024))
        buf = io.BytesIO(); im.save(buf, "JPEG", quality=85); data = buf.getvalue()
        j["images"][imgview[vi]]["mimeType"] = "image/jpeg"
    while len(out) % 4: out.append(0)
    bv["byteOffset"] = len(out); bv["byteLength"] = len(data); out += data
while len(out) % 4: out.append(0)
j["buffers"][0]["byteLength"] = len(out)
j["asset"]["generator"] = (j["asset"].get("generator", "") + " (pictures made smaller by MeshGrip tools/make_test_model.py)").strip()
js = json.dumps(j, separators=(",", ":")).encode()
js += b" " * ((4 - len(js) % 4) % 4)
glb = struct.pack("<III", 0x46546C67, 2, 12 + 8 + len(js) + 8 + len(out)) + struct.pack("<II", len(js), 0x4E4F534A) + js + struct.pack("<II", len(out), 0x004E4942) + bytes(out)
open(os.path.join(here, "test", "data", "tobb_dressed.glb"), "wb").write(glb)
# (the page's own copy is made from the figure with the palm's bones: --page)
print(len(glb), "bytes")
