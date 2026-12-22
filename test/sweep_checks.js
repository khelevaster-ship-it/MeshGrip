// The failure sweep (docs/plan.md section 12): props and bodies as they really come, made here by code. Handles from a
// wand to a post, flat, square, short; no Handle piece; the wrong size; a figure in centimetres, already posed, with
// gloves, with a sleeve in the way; a long prop through the body; the left hand against the right.
//   node test/sweep_checks.js [part ...]     (parts: shapes short plain units glove meets; a break runs its own part)
"use strict";
const H = require("../hand_core.js"), G = require("../glb_core.js"), FC = require("../fist_core.js"), F = require("./fixtures.js"), T0 = require("../grip_table.js"), { check, done } = require("./check.js"), path = require("path");
const rules = require("../skeleton_rules.json"), BRK = process.env.MESHGRIP_BREAK || "";
const BREAKS = {
  flattip: "a fingertip left standing off a flat handle's edge is not curled further round it",
  strictouch: "a finger touches only when every one of its bones does: one that bridges a flat handle is said to be off it",
  thumbthrough: "with no clean place near the fingers, the thumb (or a finger) stays where the fist put it, through the prop",
  silent: "what the hand cannot do is not said",
  noguess: "with no Handle piece the whole prop is taken for its handle: a sword is held by its blade",
  corners: "a low-poly handle, with corners only at its ends, gets no points between them: a guess or a click finds no handle there",
  noslide: "a hand wider than the handle stays at its middle, its index side in the head",
  gripfat: "the page's own sword has a grip as thick as a post",
  fistsize: "a prop in the wrong units is held at the size it came",
  rawpoints: "a body's points are read as they were bound, not where its scaled or posed joints now carry them",
  bareglove: "the fingers stop on the skin, not on the glove over it",
  nobody: "a prop through the figure's own body is not said", nocloth: "clothes caught in the prop are not said",
};
module.exports = { BREAKS };
if (require.main !== module) return;
const PARTOF = { flattip: "shapes", strictouch: "shapes", thumbthrough: "short", silent: "short", noguess: "plain", corners: "plain", noslide: "short", fistsize: "plain", gripfat: "sword", rawpoints: "units", bareglove: "glove", nobody: "meets", nocloth: "meets" };
const parts = process.argv.slice(2).length ? process.argv.slice(2) : PARTOF[BRK] ? [PARTOF[BRK]] : ["shapes", "short", "plain", "sword", "units", "glove", "meets"], on = p => parts.includes(p);
const recipes = (T0.recipes ? T0 : globalThis.MeshGripTable || T0.MeshGripTable).recipes, SWORD = recipes.find(r => r.id === "sword"), STAFF = recipes.find(r => r.id === "staff");
const file = who => path.join(F.DATA, who + "_palm.glb"), read = bytes => H.readBody(bytes, rules), mm = x => (x * 1000).toFixed(1);
// a handle along x with a head on its + end: half-widths a (toward the palm) and b, square or round
function handle(L, a, b, o = {}) {
  const P = [], tris = [], face = (...i) => { for (const k of i) tris.push(...P[k]); };
  const tube = (x0, x1, n, a, b, sq) => { const k0 = P.length, R = 20; for (let i = 0; i <= n; i++) for (let k = 0; k < R; k++) { const g = (k + 0.5) / R * 2 * Math.PI; let c = Math.cos(g), s = Math.sin(g); if (sq) { const m = Math.max(Math.abs(c), Math.abs(s)); c /= m; s /= m; } P.push([x0 + (x1 - x0) * i / n, a * c, b * s]); }
    const q = (i, k) => k0 + i * R + k % R; for (let i = 0; i < n; i++) for (let k = 0; k < R; k++) { face(q(i, k), q(i + 1, k), q(i, k + 1)); face(q(i + 1, k), q(i + 1, k + 1), q(i, k + 1)); }
    for (const [i, f] of [[0, 1], [n, 0]]) { const c = P.length; P.push([i ? x1 : x0, 0, 0]); for (let k = 0; k < R; k++) f ? face(c, q(i, k), q(i, k + 1)) : face(c, q(i, k + 1), q(i, k)); } };
  tube(-L / 2, L / 2, 16, a, b, o.square); const idx = P.map((_, i) => i); if (!o.bare) tube(L / 2, L / 2 + 0.1, 8, 0.03, 0.05, true); return { P, tris, handle: idx };
}
function propOf(name) {
  const g = G.parse(F.read(path.join(F.DATA, name))), W = G.nodeWorlds(g.json).world, P = [], tris = [], hd = [];
  g.json.nodes.forEach((n, ni) => { if (n.mesh === undefined) return; for (const p of g.json.meshes[n.mesh].primitives) { const A = g.accessor(p.attributes.POSITION), b = P.length, m = W[ni]; for (let i = 0; i < A.length; i += 3) { if (/handle/i.test(n.name || "")) hd.push(P.length); P.push([0, 1, 2].map(r => m[r] * A[i] + m[4 + r] * A[i + 1] + m[8 + r] * A[i + 2] + m[12 + r])); } for (const i of g.raw(p.indices)) tris.push(...P[b + i]); } });
  return { P, tris, handle: hd };
}
const FOUR = ["index", "middle", "ring", "pinky"], onIt = r => FOUR.filter(f => r.hold.pose.fit.touch[f]), kinds = r => r.notes.map(n => n.kind);
const say = r => onIt(r).length + " fingers on, " + mm(r.deep) + " mm deep; " + (r.notes.map(n => n.text).join(" ") || "no note");
const man = read(F.read(file("tobb"))), boy = read(F.read(file("boy")));
if (on("shapes")) {
  const set = [["a round stick 16 mm thick", handle(0.2, 0.008, 0.008)], ["a flat handle 20 by 45 mm", handle(0.2, 0.01, 0.0225)], ["an oval handle 25 by 38 mm", handle(0.2, 0.0125, 0.019)], ["a square post 45 mm", handle(0.2, 0.0225, 0.0225, { square: true })], ["a post 80 mm thick", handle(0.2, 0.04, 0.04)]];
  for (const [who, body] of [["man", man], ["boy", boy]]) for (const [name, p] of set) { if (BRK && !(who === "man" && /flat/.test(name))) continue; if (who === "boy" && /80 mm/.test(name)) continue; if (who === "man" && /square/.test(name)) continue;
    const r = FC.grip(body, "r", p, SWORD); check(who + ": " + name + " is held, all four fingers on it, no skin more than 2.6 mm deep, nothing to say (breaks flattip, strictouch)", onIt(r).length === 4 && r.deep < 0.0026 && !r.notes.some(n => n.kind !== "body" && n.kind !== "cloth"), say(r)); }
}
if (on("short")) {
  if (BRK !== "silent") { const r = FC.grip(boy, "r", handle(0.2, 0.0225, 0.0225, { square: true }), SWORD); check("the boy's thumb finds a clean place on a square post (no skin more than 2.6 mm deep; break thumbthrough)", r.deep < 0.0026, say(r)); }
  const s = FC.grip(man, "r", handle(0.05, 0.015, 0.015), SWORD); check("a handle shorter than the hand: no finger or thumb goes through the prop (at most 2.6 mm), the hand slid back from the head, and the card says why (breaks noslide, silent)", s.deep < 0.0026 && kinds(s).includes("short"), say(s));
  if (BRK !== "thumbthrough") { const t = FC.grip(boy, "r", handle(0.2, 0.04, 0.04), SWORD); check("an 80 mm post in a child's hand: the card says it is too thick and which fingers do not reach (break silent)", kinds(t).includes("thick") && /ring and little fingers do not reach/.test(t.notes[0].text), say(t)); 
    const w = FC.grip(man, "r", handle(0.2, 0.0052, 0.0052), SWORD); check("a wand 10 mm thick: the card says it is thin and may look loose (break silent)", kinds(w).includes("thin"), say(w)); }
}
if (on("plain")) {
  const sword = propOf("test_sword.glb"), at = r => { const M = r.M, c = r.hold.seat.centre, inv = G.invert(Array.from(M)); return [0, 1, 2].map(i => inv[i] * c[0] + inv[4 + i] * c[1] + inv[8 + i] * c[2] + inv[12 + i]); };
  const a = FC.grip(man, "r", sword, SWORD), y = at(a)[1];
  if (BRK !== "fistsize") { const b = FC.grip(man, "r", { P: sword.P, tris: sword.tris, handle: null }, SWORD); check("a sword with no Handle piece is held by its handle, within 3 cm of where the marked one is held (breaks noguess, corners)", Math.abs(at(b)[1] - y) < 0.03 && b.report.from === "guess", mm(at(b)[1]) + " against " + mm(y) + " mm up the sword, " + (b.report.sure ? "sure" : "not sure")); 
    const bar = handle(0.6, 0.015, 0.015, { bare: true }), u = FC.grip(man, "r", { P: bar.P, tris: bar.tris, handle: null }, SWORD); check("an even bar with no Handle: held, and said to be unsure (break noguess)", u.report.sure === false && !!u.report.why, u.report.why); }
  if (BRK !== "noguess") { const k = 100, big = { P: sword.P.map(p => p.map(x => x * k)), tris: sword.tris.map(x => x * k), handle: sword.handle }; let c = null; try { c = FC.grip(man, "r", big, SWORD); } catch (e) { /* far too big to hold as it came */ }
    const z = FC.sized(big, SWORD); check("the same sizing for a pistol or a shield, which are held their own way (break fistsize)", z.scale < 0.012 && Math.abs(Math.max(...z.prop.tris) / Math.max(...sword.tris) - k * z.scale) < 1e-6, String(z.scale)); check("a sword in centimetres is sized to the hand and held as the one in metres is, all four fingers on it (break fistsize)", c && c.report.scale < 0.012 && c.report.scale > 0.008 && onIt(c).length === 4 && c.deep < 0.0026, c ? "sized by " + c.report.scale.toFixed(4) + "; " + say(c) : "it cannot be held at all"); }
}
if (on("sword")) {
  // the sword the page opens with (tools/make_sword.py): a clean hold in a man's and a boy's hand, left and right
  const p = propOf(path.join("..", "..", "test_model", "sword.glb")), h = p.handle.map(i => p.P[i]), wide = k => Math.max(...h.map(q => q[k])) - Math.min(...h.map(q => q[k]));
  if (BRK === "gripfat") { for (const i of p.handle) { p.P[i] = [p.P[i][0] * 3.2, p.P[i][1], p.P[i][2] * 3.2]; } const near = q => Math.hypot(q[0], q[2]) < 0.0185 && q[1] > -0.0001 && q[1] < 0.1001; for (let i = 0; i < p.tris.length; i += 3) if (near(p.tris.slice(i, i + 3))) { p.tris[i] *= 3.2; p.tris[i + 2] *= 3.2; } }
  check("the page's sword: a grip 10 cm long and 25 to 35 mm thick, 80 to 95 cm in all", Math.abs(wide(1) - 0.1) < 1e-3 && wide(0) < 0.035 && wide(2) > 0.025 && (L => L > 0.8 && L < 0.95)(Math.max(...p.P.map(q => q[1])) - Math.min(...p.P.map(q => q[1]))), mm(wide(1)) + " long, " + mm(wide(0)) + " by " + mm(wide(2)));
  for (const [who, body] of [["man", man], ["boy", boy]]) for (const side of ["r", "l"]) { if (BRK && who + side !== "boyr") continue; const r = FC.grip(body, side, p, SWORD); check(who + ", " + (side === "r" ? "right" : "left") + " hand: the page's sword is held, all four fingers on it, no skin more than 2.6 mm deep, nothing to say (break gripfat)", onIt(r).length === 4 && r.deep < 0.0026 && !r.notes.length, say(r)); }
}
if (on("units")) {
  const p = handle(0.2, 0.015, 0.015), base = FC.grip(man, "r", p, SWORD), same = r => Math.max(...FOUR.concat("thumb").flatMap(f => r.hold.angles[f].map((x, i) => Math.abs(x - base.hold.angles[f][i]))));
  const setM = (n, M) => { n.matrix = Array.from(M); delete n.translation; delete n.rotation; delete n.scale; };
  // points in centimetres, bound that way, on joints in metres (Blender's and FBX converters' usual file)
  const cm = F.edit(file("tobb"), (json, { g, add }) => { const put = (i, A) => { const a = json.accessors[i], off = add(new Uint8Array(Float32Array.from(A).buffer)); json.bufferViews.push({ buffer: 0, byteOffset: off, byteLength: A.length * 4 }); a.bufferView = json.bufferViews.length - 1; a.byteOffset = 0; delete a.min; delete a.max; }, did = new Set();
    for (const m of json.meshes) for (const q of m.primitives) { const i = q.attributes.POSITION; if (did.has(i)) continue; did.add(i); put(i, g.accessor(i).map(x => x * 100)); }
    for (const s of json.skins) { const i = s.inverseBindMatrices; if (did.has(i)) continue; did.add(i); const A = Float64Array.from(g.accessor(i)); for (let j = 0; j < A.length; j += 16) for (let c = 0; c < 12; c++) A[j + c] /= 100; put(i, A); } });
  const big = F.broken.scaled(file("tobb"));
  // the right arm swung forward at the shoulder, its hand open
  const posed = F.edit(file("tobb"), json => { const n = json.nodes[F.jointNode(json, "upperarm_r")], M = G.nodeLocal(n), a = 0.6, c = Math.cos(a), s = Math.sin(a); setM(n, G.mul(M, [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); });
  for (const [name, bytes, line] of [["a figure whose points are in centimetres", cm], ["a figure a hundred times too big", big, /other units/], ["a figure with its arm already posed", posed, /already posed/]]) { const b = read(bytes), r = FC.grip(b, "r", p, SWORD); check(name + ": the hand closes as on the plain one (each joint within 4 degrees, no skin more than 2.6 mm deep)" + (line ? ", and the card says so" : "") + " (break rawpoints)", b.ok && same(r) <= 4 && r.deep < 0.0026 && (!line || b.say.some(x => line.test(x))), same(r).toFixed(1) + " degrees at most; " + say(r)); }
  if (!BRK) { const bent = F.edit(file("tobb"), json => { const n = json.nodes[F.jointNode(json, "index_02_r")], c = Math.cos(0.5), s = Math.sin(0.5); setM(n, G.mul(G.nodeLocal(n), [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1])); }), b = read(bent); check("a figure whose finger is already bent: the card says to export it with open hands", b.ok && b.bent && b.say.some(x => /already bent/.test(x)), b.say.join(" ")); 
    const plain = read(F.read(file("tobb"))); check("a plain figure is read as it was: not posed, no units, its points untouched", !plain.posed && !plain.bent && plain.unit === 1);
    const l = FC.grip(man, "l", p, SWORD), a = l.hold.angles, off = FOUR.map(f => Math.abs(a[f][0] + a[f][1] - base.hold.angles[f][0] - base.hold.angles[f][1])); check("the left hand closes as the right does: all four fingers on, each finger's bend within 16 degrees", onIt(l).length === 4 && l.deep < 0.0026 && Math.max(...off) <= 16, off.join(" ") + "; " + say(l)); }
}
if (on("glove")) {
  // a glove: the right hand's own skin 2 mm further out, as a mesh of its own on the same bones
  const m = man.meshes.find(x => /body/i.test(x.name)), lead = H.leadBones(m).lead, mine = new Set([man.hands.r.hand, ...Object.values(man.hands.r.chains).flat()]), N = new Float64Array(m.n * 3), keep = [];
  for (let t = 0; t < m.T.length; t += 3) { const [a, b, c] = [m.T[t], m.T[t + 1], m.T[t + 2]]; if (![a, b, c].every(v => mine.has(lead[v]))) continue; keep.push(a, b, c); const q = v => [m.P[v * 3], m.P[v * 3 + 1], m.P[v * 3 + 2]], A = q(a), u = q(b).map((x, i) => x - A[i]), w = q(c).map((x, i) => x - A[i]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; for (const v of [a, b, c]) for (let r = 0; r < 3; r++) N[v * 3 + r] += n[r]; }
  const ids = [...new Set(keep)], at = new Map(ids.map((v, i) => [v, i])), glove = { name: "Glove_r", n: ids.length, k: m.k, P: new Float64Array(ids.length * 3), J: new Uint16Array(ids.length * m.k), W: new Float64Array(ids.length * m.k), T: Uint32Array.from(keep, v => at.get(v)) };
  ids.forEach((v, i) => { const l = Math.hypot(N[v * 3], N[v * 3 + 1], N[v * 3 + 2]) || 1; for (let r = 0; r < 3; r++) glove.P[i * 3 + r] = m.P[v * 3 + r] + 0.002 * N[v * 3 + r] / l; for (let c = 0; c < m.k; c++) { glove.J[i * m.k + c] = m.J[v * m.k + c]; glove.W[i * m.k + c] = m.W[v * m.k + c]; } });
  const worn = Object.assign({}, man, { meshes: man.meshes.concat([glove]) }), r = FC.grip(worn, "r", handle(0.2, 0.015, 0.015), SWORD);
  // (measured on the glove alone, whatever the grip read)
  const only = Object.assign({}, man, { meshes: [Object.assign({}, glove, { name: "body" })] }), d = FC.measure(only, "r", r.hold.turns, r.hold.tris).deepest;
  check("a gloved hand: the glove rests on the handle and does not sink into it (at most 2.6 mm), all four fingers on (break bareglove)", d < 0.0026 && onIt(r).length === 4, mm(d) + " mm; " + say(r));
}
if (on("meets")) {
  const r = FC.grip(man, "r", handle(0.2, 0.015, 0.015), SWORD), kind = (tris, body = man) => FC.meets(body, "r", tris), box = (c, h) => { const o = []; for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const u = (ax + 1) % 3, v = (ax + 2) % 3, q = (a, b) => { const p = c.slice(); p[ax] += s * h[ax]; p[u] += a * h[u]; p[v] += b * h[v]; return p; }, f = s > 0 ? [q(-1, -1), q(1, -1), q(1, 1), q(-1, 1)] : [q(-1, 1), q(1, 1), q(1, -1), q(-1, -1)]; for (const i of [0, 1, 2, 0, 2, 3]) o.push(...f[i]); } return o; };
  const j = n => Array.from(man.skel.world[man.skel.byName.get(n)].slice(12, 15)), k = j("thigh_l"), c2 = j("calf_l"), mid = k.map((x, i) => (x + c2[i]) / 2), hand = j("hand_r"), arm = j("lowerarm_r");
  const thigh = kind(box(mid, [0.01, 0.01, 0.01].map((x, i) => i === 1 ? 0.01 : 0.4)));
  if (BRK !== "nocloth") check("a long prop through the left thigh: the card names the thigh and leaves the grip alone (break nobody)", thigh.some(n => n.kind === "body" && /left thigh/.test(n.text)), JSON.stringify(thigh.map(n => n.text)));
  if (BRK !== "nobody") { // a sleeve hanging over the hand: a cloth on the forearm's bone with points inside the handle
    const c = r.hold.seat.centre, d = r.hold.seat.dir, P = []; for (let i = -4; i <= 4; i++) P.push(...c.map((x, q) => x + d[q] * i * 0.005)); const n = P.length / 3, el = man.skel.byName.get("lowerarm_r");
    const sleeve = { name: "Tunic", n, k: 4, P: Float64Array.from(P), T: new Uint32Array(0), J: Uint16Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : el), W: Float64Array.from({ length: n * 4 }, (_, i) => i % 4 ? 0 : 1) };
    const caught = kind(r.hold.tris, Object.assign({}, man, { meshes: [man.meshes[0], sleeve] })); check("a sleeve caught in the prop: the card names the garment and MeshTailor (break nocloth)", caught.some(n => n.kind === "cloth" && /tunic goes into the prop.*MeshTailor/.test(n.text)), JSON.stringify(caught.map(n => n.text))); }
  if (!BRK) check("a short prop in the hand meets nothing else", !kind(r.hold.tris, Object.assign({}, man, { meshes: [man.meshes[0]] })).length, JSON.stringify(kind(r.hold.tris)));
  void hand; void arm;
}
done();
