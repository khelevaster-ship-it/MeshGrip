// Hand core: is this the game skeleton, where are its hands and their 30 finger bones, which skin follows each finger,
// and can these fingers grip at all (a mitten cannot). Reads only what GlbCore read from the file's own bytes: all
// eight weights, the joints' parents, the bind matrices. Nothing here changes the file.
// Plain JavaScript, no libraries: the same file runs in the page and in the checks (node).
(function handCoreSource(root) {
  "use strict";
  const BRK = (typeof process !== "undefined" && process.env && process.env.MESHGRIP_BREAK) || (root && root.MESHGRIP_BREAK) || "";
  const G = (typeof module !== "undefined" && module.exports) ? require("./glb_core.js") : root.GlbCore;
  const FINGERS = ["thumb", "index", "middle", "ring", "pinky"];
  const SIDES = { l: "left", r: "right" };

  // other skeleton families, known by their names, so a refusal can say what it found (checked before anything else)
  const FAMILIES = [
    ["Mixamo", /^mixamorig\d*[:_]/i],
    ["Rigify (Blender)", /^(DEF|ORG|MCH)-/],
    ["VRM", /^J_(Bip|Adj|Sec)_/],
    ["Character Creator", /^CC_Base_/],
    ["Daz", /^(lShldrBend|rShldrBend|lForearmBend|lHand|rHand)$/],
    ["Biped (3ds Max)", /^Bip0?\d/],
  ];

  // The skin's joints, read from the file: names, parents among the joints, the world matrix each has in the file and
  // the one it was bound at (the inverse of its inverse bind matrix)
  function skeletonOf(g) {
    const json = g.json, skins = json.skins || [];
    if (!skins.length) return null;
    const { parent: nodeParent, world } = G.nodeWorlds(json);
    // the skin with the most joints (a body brought up to date by MeshTailor carries its new bones, the palm's, at the
    // end of the body's own list; the clothes keep the first ones in the same order)
    const sk = BRK === "firstskin" ? skins[0] : skins.reduce((a, s) => (s.joints.length > a.joints.length ? s : a), skins[0]), jn = sk.joints, J = jn.length, ibmAll = sk.inverseBindMatrices !== undefined ? g.accessor(sk.inverseBindMatrices) : null;
    const index = new Map(); jn.forEach((n, i) => index.set(n, i));
    const names = jn.map(n => (json.nodes[n].name || "") + ""), parent = new Int32Array(J), worldM = [], ibm = [], bind = [];
    for (let i = 0; i < J; i++) {
      let p = nodeParent[jn[i]]; while (p >= 0 && !index.has(p)) p = nodeParent[p];
      parent[i] = p >= 0 ? index.get(p) : -1;
      worldM.push(world[jn[i]]);
      const m = ibmAll ? Float64Array.from(ibmAll.subarray(i * 16, i * 16 + 16)) : G.identity(); ibm.push(m); bind.push(G.invert(m) || G.identity());
    }
    const byName = new Map(); names.forEach((n, i) => byName.set(n, i));
    return { nodes: jn, names, parent, world: worldM, ibm, bind, byName, count: J, skins: skins.length };
  }

  function familyOf(names) {
    if (BRK === "namesloose") return null;
    for (const [fam, re] of FAMILIES) if (names.filter(n => re.test(n)).length >= 5) return fam;
    return null;
  }
  function nameOk(skel, want) {
    if (skel.byName.has(want)) return skel.byName.get(want);
    if (BRK === "namesloose") { // the break: names matched loosely (any bone whose name contains the part)
      const part = want.replace(/_0?(\d)_([lr])$/, "$1").replace(/_([lr])$/, "").toLowerCase();
      const i = skel.names.findIndex(n => n.toLowerCase().includes(part)); return i >= 0 ? i : -1;
    }
    return -1;
  }

  // the finger chains of one side: hand -> _01 -> _02 -> _03, by parent links (one extra bone between the hand and a
  // finger's _01 is allowed: Unreal's metacarpals). The break chainbyname takes the bones by name only.
  function chainsOf(skel, side) {
    const hand = nameOk(skel, "hand_" + side), out = { hand, fingers: {}, problems: [] };
    if (hand < 0) { out.problems.push("no hand_" + side); return out; }
    for (const f of FINGERS) {
      const b = [1, 2, 3].map(k => nameOk(skel, f + "_0" + k + "_" + side));
      if (b.some(x => x < 0)) { out.problems.push(f + " on the " + SIDES[side] + " hand is missing a bone"); continue; }
      if (BRK !== "chainbyname") {
        const p1 = skel.parent[b[0]], up1 = p1 === hand || (p1 >= 0 && skel.parent[p1] === hand);
        if (!up1 || skel.parent[b[1]] !== b[0] || skel.parent[b[2]] !== b[1]) { out.problems.push(f + " on the " + SIDES[side] + " hand is not one chain (" + skel.names[b[0]] + " → " + skel.names[b[1]] + " → " + skel.names[b[2]] + ")"); continue; }
      }
      out.fingers[f] = b;
    }
    return out;
  }

  // Linear blend skinning with every weight a point has (eight in a MeshTailor body). J: joint world matrices in the pose.
  // The break skin4 uses only the first four, rescaled to 1, as three.js r128 does.
  function skinPoints(m, skel, J) {
    const n = m.n, k = BRK === "skin4" ? 4 : m.k, out = new Float64Array(n * 3), M = skel.ibm.map((ibm, i) => BRK === "skinrest" ? J[i] : G.mul(J[i], ibm));
    for (let v = 0; v < n; v++) {
      const x = m.P[v * 3], y = m.P[v * 3 + 1], z = m.P[v * 3 + 2]; let sw = 0, ox = 0, oy = 0, oz = 0;
      for (let c = 0; c < k; c++) {
        const w = m.W[v * m.k + c]; if (!w) continue; const a = M[m.J[v * m.k + c]]; if (!a) continue; sw += w;
        ox += w * (a[0] * x + a[4] * y + a[8] * z + a[12]); oy += w * (a[1] * x + a[5] * y + a[9] * z + a[13]); oz += w * (a[2] * x + a[6] * y + a[10] * z + a[14]);
      }
      if (sw > 0 && (k < m.k || Math.abs(sw - 1) > 1e-6)) { ox /= sw; oy /= sw; oz /= sw; }
      out[v * 3] = ox; out[v * 3 + 1] = oy; out[v * 3 + 2] = oz;
    }
    return out;
  }
  // world matrices for a pose: local turns (joint -> 4x4 applied after its rest local) on top of the file's pose
  function poseWorlds(skel, turns) {
    const J = skel.count, local = [], out = new Array(J);
    // (each joint's rest local, worked out once per skeleton and kept: the same numbers every call)
    if (!skel._restLocal || skel._restLocal.of !== skel.world) { const R = []; for (let i = 0; i < J; i++) { const p = skel.parent[i]; R.push(p >= 0 ? G.mul(G.invert(skel.world[p]), skel.world[i]) : skel.world[i]); } R.of = skel.world; Object.defineProperty(skel, "_restLocal", { value: R, writable: true, configurable: true, enumerable: false }); }
    for (let i = 0; i < J; i++) { const L = skel._restLocal[i]; local.push(turns && turns[i] ? G.mul(L, turns[i]) : L); }
    const visit = i => out[i] || (out[i] = skel.parent[i] >= 0 ? G.mul(visit(skel.parent[i]), local[i]) : local[i]);
    for (let i = 0; i < J; i++) visit(i);
    return out;
  }

  // each point's leading bone (the joint with the most weight, all eight counted)
  function leadBones(m) {
    const lead = new Int32Array(m.n).fill(-1), share = new Float64Array(m.n);
    for (let v = 0; v < m.n; v++) {
      const acc = new Map(); let best = -1, bw = 0, sw = 0;
      for (let c = 0; c < m.k; c++) { const w = m.W[v * m.k + c]; if (!w) continue; sw += w; const j = m.J[v * m.k + c], t = (acc.get(j) || 0) + w; acc.set(j, t); if (t > bw) { bw = t; best = j; } }
      lead[v] = best; share[v] = sw > 0 ? bw / sw : 0;
    }
    return { lead, share };
  }

  // the skin that follows each finger bone, the fingertip, and the mitten test, for one side
  function handReport(meshes, skel, side) {
    const ch = chainsOf(skel, side), rep = { side, hand: ch.hand, chains: ch.fingers, problems: ch.problems.slice(), skin: {}, tips: {}, bridges: {}, mitten: false, skinned: 0 };
    if (ch.hand < 0) return rep;
    const boneOf = new Map(); // joint -> [finger, k]
    for (const f in ch.fingers) ch.fingers[f].forEach((j, k) => boneOf.set(j, [f, k + 1]));
    for (const f in ch.fingers) rep.skin[f] = [0, 0, 0];
    let handPts = 0; const tipBest = {};
    const bw = ch.hand >= 0 ? skel.world[ch.hand] : null;
    for (const m of meshes) {
      const { lead } = m.lead || (m.lead = leadBones(m));
      for (let v = 0; v < m.n; v++) {
        const j = lead[v]; if (j === ch.hand) handPts++;
        const fb = boneOf.get(j); if (!fb) continue; handPts++;
        rep.skin[fb[0]][fb[1] - 1]++;
        if (fb[1] === 3) { // the fingertip: the point of bone 3's skin farthest from the bone's joint
          const b = skel.world[j], x = m.P[v * 3] - b[12], y = m.P[v * 3 + 1] - b[13], z = m.P[v * 3 + 2] - b[14], d = x * x + y * y + z * z;
          if (!tipBest[fb[0]] || d > tipBest[fb[0]].d) tipBest[fb[0]] = { d, mesh: m.name, v, at: [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]] };
        }
      }
      // mitten test: triangles whose corners lead on the outer bones (_02, _03) of two different fingers
      if (BRK !== "nomitten") for (let t = 0; t < m.T.length; t += 3) {
        const fs = new Set(); let outer = 0;
        for (let c = 0; c < 3; c++) { const fb = boneOf.get(lead[m.T[t + c]]); if (fb && fb[1] >= 2) { outer++; fs.add(fb[0]); } }
        if (outer === 3 && fs.size > 1) { const key = [...fs].sort().join("+"); rep.bridges[key] = (rep.bridges[key] || 0) + 1; }
      }
    }
    rep.skinned = handPts;
    for (const f in tipBest) rep.tips[f] = tipBest[f];
    const bridged = Object.entries(rep.bridges).filter(([, n]) => n >= 3).sort((a, b) => b[1] - a[1]);
    const bare = [];
    if (BRK !== "nomitten") for (const f in rep.skin) rep.skin[f].forEach((n, k) => { if (n < 4) bare.push(f + "_0" + (k + 1)); });
    rep.mitten = bridged.length > 0 || bare.length > 0;
    rep.bridged = bridged; rep.bare = bare;
    // the hand's width across the knuckles (index to pinky), to see the file's units
    const i1 = ch.fingers.index && ch.fingers.index[0], p1 = ch.fingers.pinky && ch.fingers.pinky[0];
    if (i1 !== undefined && p1 !== undefined) { const a = skel.world[i1], b = skel.world[p1]; rep.width = Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]); }
    void bw; return rep;
  }

  // a joint matrix scaled unevenly (its three axes of different lengths) cannot be posed by turning fingers
  function unevenScale(skel) {
    for (let i = 0; i < skel.count; i++) {
      const m = skel.world[i], a = Math.hypot(m[0], m[1], m[2]), b = Math.hypot(m[4], m[5], m[6]), c = Math.hypot(m[8], m[9], m[10]);
      const lo = Math.min(a, b, c), hi = Math.max(a, b, c); if (lo <= 0 || hi / lo > 1.02) return skel.names[i];
    }
    return null;
  }

  // A file's points are kept as they were bound; its joints may since have been scaled (a figure in centimetres) or posed.
  // Everything after this reads the body as it stands, in metres: when they differ, the points are taken to where the
  // joints now are, and a figure a hundred times too big or small is read at its true size. Returns { unit (what the
  // figure's object is divided by), posed, bent (a finger is already bent) } (break rawpoints)
  function standing(skel, meshes, scale) {
    const out = { unit: 1, posed: false, bent: false }; if (BRK === "rawpoints") return out;
    if (scale > 3 || scale < 0.3) out.unit = Math.pow(10, Math.round(Math.log10(scale)));
    if (out.unit !== 1) { const u = 1 / out.unit, S = [u, 0, 0, 0, 0, u, 0, 0, 0, 0, u, 0, 0, 0, 0, 1]; skel.world = skel.world.map(m => G.mul(S, m)); }
    const D = skel.world.map((w, i) => G.mul(w, skel.ibm[i])), I = G.identity(), far = (a, b) => { let d = 0; for (let k = 0; k < 16; k++) d = Math.max(d, Math.abs(a[k] - b[k])); return d; };
    if (D.every(d => far(d, I) < 2e-4)) return out;
    // the turn between two joints' moves, in degrees
    const turn = (a, b) => { let t = 0; const la = Math.hypot(a[0], a[1], a[2]), lb = Math.hypot(b[0], b[1], b[2]); for (let c = 0; c < 3; c++) for (let r = 0; r < 3; r++) t += a[c * 4 + r] * b[c * 4 + r] / la / lb; return Math.acos(Math.max(-1, Math.min(1, (t - 1) / 2))) * 180 / Math.PI; };
    const main = n => !/^h_/.test(n), root = Math.max(0, skel.parent.findIndex(p => p < 0)); skel.names.forEach((n, i) => { if (main(n) && turn(D[i], D[root]) > 1) out.posed = true; const m = /^(thumb|index|middle|ring|pinky)_0\d_([lr])$/.exec(n); if (m && skel.byName.has("hand_" + m[2]) && turn(D[i], D[skel.byName.get("hand_" + m[2])]) > 5) out.bent = true; });
    for (const m of meshes) { m.P = skinPoints(m, skel, skel.world); delete m.lead; }
    skel.ibm = skel.world.map(w => G.invert(w)); skel.bind = skel.world; return out;
  }

  // The whole reading of a body file for the card. rules: skeleton_rules.json (the 121 bones, their parents and kinds).
  // Returns { ok, level: "game" | "main" | null, title, say: [lines], repair, hands: { l, r }, skel, meshes }
  function readBody(bytes, rules) {
    let g; try { g = G.parse(bytes); } catch (e) { return { ok: false, title: "Can't read this file", repair: e.message }; }
    const meshes = G.skinnedMeshes(g), skel = skeletonOf(g);
    if (!skel || !meshes.length) return { ok: false, title: "This file has no bones", repair: "In MeshTailor, tick Export with the body's bones (Display card), then export dressed.glb again.", g };
    const fam = familyOf(skel.names);
    if (fam) return { ok: false, title: "This is a " + fam + " skeleton", repair: "MeshGrip works on the game skeleton (the Unreal mannequin's names). Put the figure on a MakeHuman body in MeshTailor (New body) and export dressed.glb again.", g, skel };
    const bones = rules.bones, main = bones.filter(b => b.kind === "main"), want = new Map(bones.map(b => [b.name, b]));
    const missingMain = main.filter(b => nameOk(skel, b.name) < 0).map(b => b.name);
    if (missingMain.length) {
      const hands = missingMain.filter(n => /^(hand|thumb|index|middle|ring|pinky)/.test(n));
      return { ok: false, title: "Not the game skeleton", g, skel, missing: missingMain,
        repair: (hands.length ? "The hands are missing " + hands.length + " of their bones (" + hands.slice(0, 4).join(", ") + (hands.length > 4 ? "…" : "") + "). " : "It is missing " + missingMain.length + " of the 54 main bones (" + missingMain.slice(0, 4).join(", ") + (missingMain.length > 4 ? "…" : "") + "). ") +
          "Put the figure on a MakeHuman body in MeshTailor (New body) and export dressed.glb again." };
    }
    // the main bones' parents must be the skeleton's (an extra bone in between is allowed)
    const wrongParent = [];
    for (const b of main) {
      if (!b.parent) continue; const i = nameOk(skel, b.name), p = nameOk(skel, b.parent);
      let q = skel.parent[i], hops = 0; while (q >= 0 && q !== p && hops < 2) { q = skel.parent[q]; hops++; }
      if (q !== p) wrongParent.push(b.name);
    }
    const all = skel.names.filter(n => want.has(n)).length === bones.length && skel.count === bones.length && !wrongParent.filter(n => BRK !== "chainbyname" || !/^(thumb|index|middle|ring|pinky)/.test(n)).length;
    const uneven = unevenScale(skel);
    if (uneven) return { ok: false, title: "A bone is stretched unevenly", repair: "The bone " + uneven + " is scaled more one way than another, so fingers cannot be turned on it. Export dressed.glb from MeshTailor again (its bones are never scaled).", g, skel };
    const wide = s => { const a = skel.world[nameOk(skel, "index_01_" + s)], b = skel.world[nameOk(skel, "pinky_01_" + s)]; return a && b ? Math.hypot(a[12] - b[12], a[13] - b[13], a[14] - b[14]) : 0; }, scale = (wide("l") + wide("r")) / 2 / 0.075, stand = standing(skel, meshes, scale);
    const hands = { l: handReport(meshes, skel, "l"), r: handReport(meshes, skel, "r") };
    const chainProblems = hands.l.problems.concat(hands.r.problems).concat(BRK === "chainbyname" ? [] : wrongParent.filter(n => /^(thumb|index|middle|ring|pinky|hand)/.test(n)).map(n => n + " has the wrong parent"));
    if (chainProblems.length) return { ok: false, title: "The finger bones are not in chains", repair: chainProblems[0] + ". Export dressed.glb from MeshTailor again.", g, skel, hands };
    if (!hands.l.skinned && !hands.r.skinned) return { ok: false, title: "The hands have no skin in this file", repair: "In MeshTailor, tick Export includes the body (Display card), then export dressed.glb again.", g, skel, hands };
    const say = [];
    say.push(all ? "The game skeleton: 121 bones, both hands, 30 finger bones." : "Main bones found (54 of 54); the grip only needs these." + (wrongParent.length ? "" : ""));
    if (scale > 3 || scale < 0.3) say.push("The file is in other units (about " + (scale > 3 ? Math.round(scale) + " times" : "1/" + Math.round(1 / scale)) + " a metre figure's size). The grip scales with it.");
    if (stand.bent) say.push("The fingers are already bent in this file, so a grip may look wrong. Export the figure with its hands open.");
    else if (stand.posed) say.push("This figure is already posed. The hand closes from the pose in the file.");
    for (const s of ["r", "l"]) {
      const h = hands[s];
      if (h.mitten) {
        const why = h.bridged.length ? h.bridged[0][1] + " faces join " + h.bridged[0][0].replace("+", " and ") : "the " + h.bare[0] + " bone has no skin of its own";
        h.message = "The fingers on the " + SIDES[s] + " hand are joined (" + why + "). A grip needs separate fingers. Repair: in MeshTailor, use a body with a game-skeleton hand (New body), then export again.";
        say.push(h.message);
      }
    }
    return { ok: true, level: all ? "game" : "main", title: all ? "The game skeleton" : "Main bones found", say, hands, skel, meshes, g, scale, unit: stand.unit, posed: stand.posed, bent: stand.bent, maxWeights: Math.max(...meshes.map(m => m.k)) };
  }

  const api = { FINGERS, FAMILIES, skeletonOf, chainsOf, skinPoints, poseWorlds, leadBones, handReport, readBody, standing, unevenScale };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.HandCore = api;
})(typeof window !== "undefined" ? window : typeof globalThis !== "undefined" ? globalThis : this);
