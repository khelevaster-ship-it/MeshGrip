// MeshGrip: put a prop in a figure's hand and close the fingers on it. Stage 1: open a dressed figure (a .glb on the
// game skeleton), check its skeleton, find both hands and their 30 finger bones, light them up, and refuse with the
// repair when it cannot be gripped. Stage 2: open a prop, pick it up and click a hand to put it there, and export the
// figure's own file with the prop added on the hand bone (nothing already in the file is rewritten). Stage 3: the hand
// shapes Open, Relaxed and Fist (from the grip table: measured hands, every number with its source), written into the
// exported file as a clip on the finger bones.
// Everything stays in the browser.
(function () {
  "use strict";
  const $ = id => document.getElementById(id);
  const canvas = $("view"), stage = $("stage");
  const FINGER_COLOURS = { thumb: "#e8590c", index: "#f2c200", middle: "#2f9e44", ring: "#1c7ed6", pinky: "#ae3ec9" };
  const NAMES = { thumb: "Thumb", index: "Index", middle: "Middle", ring: "Ring", pinky: "Little" };

  /* ---------- renderer and scene (Y is up), the same as MeshTailor ---------- */
  Suite.mount({ tool: "meshgrip" });   // the bar with the five tools (suite.js)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, 0.01, 200);
  scene.add(camera); scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8f96, 0.8));
  const headLight = new THREE.DirectionalLight(0xffffff, 0.6);
  headLight.position.set(0.6, 0.8, 0.4); camera.add(headLight); camera.add(headLight.target); headLight.target.position.set(0, 0, -1);
  const root = new THREE.Group(), marks = new THREE.Group(), props = new THREE.Group(); scene.add(root); scene.add(marks); scene.add(props);
  const grid = new THREE.GridHelper(3, 12, 0x8a919a, 0xb8bec6); grid.material.transparent = true; grid.material.opacity = 0.5; scene.add(grid);
  function cssToken(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim() || "#dde1e6"; }
  function applyTheme() { renderer.setClearColor(new THREE.Color(cssToken("--stage")), 1); kick(); }
  try { matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme); } catch (e) {}
  new MutationObserver(applyTheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  /* ---------- state ---------- */
  const S = {
    figure: null,          // { name, bytes, report, object }
    unit: 1, orbit: { target: new THREE.Vector3(0, 0.9, 0), az: 0, el: 0.1, dist: 3.2 }, home: null, zoomMax: 12,
    showHands: true, readMs: 0,
    prop: null,            // { name, bytes, object, seat: null | { side, local: Matrix4 (the prop on the hand bone) } }
    hold: null, hover: null, undo: [], redo: [],
  };
  window.__meshgrip = S; // for the checks

  /* ---------- camera (MeshTailor's, unchanged) ---------- */
  function placeCamera() {
    const o = S.orbit, ce = Math.cos(o.el);
    camera.position.set(o.target.x + o.dist * ce * Math.sin(o.az), o.target.y + o.dist * Math.sin(o.el), o.target.z + o.dist * ce * Math.cos(o.az));
    camera.lookAt(o.target); camera.updateMatrixWorld(); kick();
  }
  function rotateBy(dx, dy) { S.orbit.az -= dx * 0.008; S.orbit.el = Math.max(-1.5, Math.min(1.5, S.orbit.el + dy * 0.008)); placeCamera(); }
  function panBy(dx, dy) {
    const h = stage.clientHeight || 1, scale = 2 * S.orbit.dist * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h;
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    S.orbit.target.addScaledVector(right, -dx * scale).addScaledVector(up, dy * scale); placeCamera();
  }
  function zoomAt(cssX, cssY, factor) {
    const o = S.orbit, lim = S.unit;
    const nd = Math.max(0.12 * lim, Math.min(S.zoomMax || 12 * lim, o.dist * factor)), f = nd / o.dist;
    const rect = canvas.getBoundingClientRect();
    const p = new THREE.Vector3((cssX / rect.width) * 2 - 1, -(cssY / rect.height) * 2 + 1, 0.5).unproject(camera);
    const dir = p.sub(camera.position).normalize(), fwd = new THREE.Vector3(); camera.getWorldDirection(fwd);
    const q = camera.position.clone().addScaledVector(dir, o.dist / Math.max(0.2, dir.dot(fwd)));
    o.target.sub(q).multiplyScalar(f).add(q); o.dist = nd; placeCamera();
  }
  function setView(name) { const o = S.orbit, h = S.home; if (!h) return; if (name === "reset") { if (S.near) { S.near = false; showCloseUp(); } o.target.copy(h.target); o.dist = h.dist; o.az = 0; o.el = 0.1; } placeCamera(); }
  // close to a hand, seen from its fingers' side, and back to the whole figure (break closeup)
  function closeUp(on) {
    const side = S.prop && S.prop.seat ? S.prop.seat.side : S.poseSide, r = S.figure && S.figure.report, b = r && r.ok && S.figure.bones.get(r.hands[side].chains.middle[0]); S.near = !!(on && b);
    if (S.near) { S.figure.object.updateMatrixWorld(true); b.getWorldPosition(S.orbit.target); S.orbit.dist = 0.55 * (S.unit || 1); S.orbit.az = side === "r" ? -0.45 : 0.45; S.orbit.el = 0.05; placeCamera(); } else setView("reset");
    showCloseUp();
  }
  function showCloseUp() { const e = $("closeUp"); e.hidden = !(S.figure && S.figure.report.ok && ((S.prop && S.prop.seat) || (S.pose && (S.pose.r || S.pose.l)))); if (e.hidden) S.near = false; e.textContent = S.near ? "Whole figure" : "Look at the hand"; e.setAttribute("aria-pressed", String(!!S.near)); }
  $("closeUp").addEventListener("click", () => closeUp(!S.near));
  function resize() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); kick(); }
  new ResizeObserver(resize).observe(stage);
  let kickUntil = 0;
  function kick(ms) { kickUntil = Math.max(kickUntil, performance.now() + (ms || 300)); }
  function frame(t) { if (t < kickUntil) renderer.render(scene, camera); requestAnimationFrame(frame); }

  /* ---------- opening a figure ---------- */
  function rules() { return window.MeshGripSkeleton; }
  async function openFigure(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    showLoading("Reading " + file.name + "…");
    await new Promise(r => setTimeout(r, 20));
    const t0 = performance.now(), report = HandCore.readBody(bytes, rules());
    S.readMs = performance.now() - t0;
    clearFigure();
    S.figure = { name: file.name, bytes, report, object: null, bones: new Map() }; S.pose = { r: null, l: null }; S.two = null; S.twoNote = null;
    $("modelInfo").textContent = file.name;
    try {
      const gltf = await new Promise((res, rej) => new THREE.GLTFLoader().parse(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), "", res, rej));
      S.figure.object = gltf.scene; if (report.unit) gltf.scene.scale.multiplyScalar(1 / report.unit); root.add(gltf.scene); // (a figure in other units stands at its true size)
      gltf.scene.traverse(o => { if (o.isMesh) { o.frustumCulled = false; if (o.material) o.material.side = THREE.DoubleSide; } });
      if (report.ok) { // the bones the poses turn, found by name, with their rest turn kept
        const byName = new Map(); gltf.scene.traverse(o => { if (o.isBone && !byName.has(o.name)) byName.set(o.name, o); });
        S.figure.bones = new Map(); report.skel.names.forEach((n, j) => { const b = byName.get(n); if (b) { b.userData.restQ = b.quaternion.clone(); S.figure.bones.set(j, b); } });
      }
    } catch (e) { /* the card still says what is wrong with the file */ }
    setPack(null); showSteps(report.ok ? stepsOf(report.g) : []); frameFigure(); showReport(); applyPose(); drawHands(); showPose(); if (S.prop) { besideFigure(true); showProp(); }
    $("empty").hidden = true; $("app").classList.remove("nomodel");
    S.figure.done = true; hideLoading(); firstGuide(); kick(800); remember();
    return report;
  }
  function clearFigure() {
    while (root.children.length) root.remove(root.children[0]);
    if (S.prop) { S.prop.seat = null; besideFigure(); }
    while (marks.children.length) { const m = marks.children[0]; marks.remove(m); if (m.geometry) m.geometry.dispose(); }
    S.figure = null; if (pinNotes) pinNotes.set(null);
  }
  function frameFigure() {
    const box = new THREE.Box3(); if (S.figure && S.figure.object) box.setFromObject(S.figure.object);
    if (box.isEmpty()) box.set(new THREE.Vector3(-0.3, 0, -0.3), new THREE.Vector3(0.3, 1.8, 0.3));
    const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    S.unit = Math.max(size.y, size.x, size.z) / 1.8 || 1; S.zoomMax = Math.max(12 * S.unit, 4 * size.length());
    grid.scale.setScalar(S.unit); grid.position.set(c.x, box.min.y, c.z);
    camera.near = 0.005 * S.unit; camera.far = 200 * S.unit; camera.updateProjectionMatrix();
    S.orbit.target.copy(c); S.orbit.dist = 1.9 * size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) || 3.2; S.orbit.az = 0; S.orbit.el = 0.1;
    S.home = { target: S.orbit.target.clone(), dist: S.orbit.dist }; placeCamera();
  }

  /* ---------- the card: what was found, or the refusal with its repair ---------- */
  function esc(t) { return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;"); }
  function showReport() {
    const r = S.figure.report, v = $("verdict");
    if (!r.ok) {
      v.className = "verdict no"; v.innerHTML = "<b>" + esc(r.title) + "</b><div class=\"repair\">" + esc(r.repair) + "</div>";
      $("handBoxes").hidden = true; $("fingerKey").hidden = true; $("speedNote").textContent = ""; return;
    }
    v.className = "verdict ok"; v.innerHTML = "<b>" + esc(r.say[0]) + "</b>" + r.say.slice(1).filter(s => !/^The fingers on/.test(s)).map(s => "<div class=\"repair\">" + esc(s) + "</div>").join("");
    const hb = $("handBoxes"); hb.innerHTML = ""; hb.hidden = false;
    for (const s of ["r", "l"]) {
      const h = r.hands[s], el = document.createElement("div"); el.className = "hand" + (h.mitten ? " mitten" : ""); el.id = "hand-" + s;
      const n = Object.keys(h.chains).length;
      el.innerHTML = "<b>" + (s === "r" ? "Right" : "Left") + " hand</b>" + (h.mitten ? esc(h.message) + "<div class=\"repair\">This hand can still carry a prop without closing (coming next).</div>"
        : n + " fingers, " + n * 3 + " bones, each finger separate.");
      hb.appendChild(el);
    }
    const fk = $("fingerKey"); fk.hidden = false; fk.innerHTML = Object.entries(NAMES).map(([f, nm]) => "<span style=\"--c:" + FINGER_COLOURS[f] + "\">" + nm + "</span>").join("");
    $("speedNote").textContent = "Read in " + Math.round(S.readMs) + " ms: " + r.meshes.length + " skinned mesh" + (r.meshes.length > 1 ? "es" : "") + ", " + r.maxWeights + " weights a point.";
  }

  /* ---------- the hands lit: each finger's own skin, in its colour, and the fingertips ---------- */
  function drawHands() {
    while (marks.children.length) { const m = marks.children[0]; marks.remove(m); if (m.geometry) m.geometry.dispose(); }
    const r = S.figure && S.figure.report; if (!r || !r.ok || !S.showHands) { kick(); return; }
    const sk = r.skel, pos = [], col = [], c = new THREE.Color(), tips = [];
    const boneFinger = new Map(); for (const s of ["l", "r"]) for (const [f, ch] of Object.entries(r.hands[s].chains)) ch.forEach(j => boneFinger.set(j, f));
    const worlds = HandCore.poseWorlds(sk, PoseCore.turnsArray(sk, allTurns()));
    for (const m of r.meshes) {
      const P = HandCore.skinPoints(m, sk, worlds), lead = (m.lead || HandCore.leadBones(m)).lead;
      for (let v = 0; v < m.n; v++) { const f = boneFinger.get(lead[v]); if (!f) continue; pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); c.set(FINGER_COLOURS[f]); col.push(c.r, c.g, c.b); }
    }
    for (const s of ["l", "r"]) for (const t of Object.values(r.hands[s].tips)) { const m = r.meshes.find(x => x.name === t.mesh); if (!m) { tips.push(t.at); continue; } const one = { n: 1, k: m.k, P: m.P.subarray(t.v * 3, t.v * 3 + 3), J: m.J.subarray(t.v * m.k, t.v * m.k + m.k), W: m.W.subarray(t.v * m.k, t.v * m.k + m.k) }; tips.push(Array.from(HandCore.skinPoints(one, sk, worlds))); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.006 * S.unit, vertexColors: true, depthTest: false, transparent: true, opacity: 0.95 }));
    pts.renderOrder = 2; pts.name = "fingerSkin"; marks.add(pts);
    const tg = new THREE.BufferGeometry(); tg.setAttribute("position", new THREE.Float32BufferAttribute(tips.flat(), 3));
    const tp = new THREE.Points(tg, new THREE.PointsMaterial({ size: 0.014 * S.unit, color: 0xffffff, depthTest: false, transparent: true }));
    tp.renderOrder = 3; tp.name = "fingertips"; marks.add(tp);
    S.handPoints = pos.length / 3; kick();
  }
  $("showHands").addEventListener("change", e => { S.showHands = e.target.checked; drawHands(); });
  $("showFigure").addEventListener("change", e => { root.visible = e.target.checked; kick(); });

  /* ---------- the prop: opened, waiting beside the figure, carried, put in a hand ---------- */
  const PROP_EXT = /\.(glb|gltf|obj|stl|ply|fbx)$/i;
  function loadObject(name, bytes) {
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), ext = (name.match(/\.([^.]+)$/) || [, ""])[1].toLowerCase();
    if (ext === "glb" || ext === "gltf") return new Promise((res, rej) => new THREE.GLTFLoader().parse(buf, "", g => res(g.scene), rej));
    const text = () => new TextDecoder().decode(bytes);
    if (ext === "obj") return Promise.resolve(new THREE.OBJLoader().parse(text()));
    if (ext === "fbx") return Promise.resolve(new THREE.FBXLoader().parse(buf, ""));
    const geo = ext === "stl" ? new THREE.STLLoader().parse(buf) : new THREE.PLYLoader().parse(buf);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x9aa0a8, roughness: 0.6 }))); return Promise.resolve(g);
  }
  // (handle: the item's Handle piece from MeshShears, as its own file: it goes in the same prop, named Handle, so the hand
  // knows where to close)
  // a metal prop needs something to reflect, or it looks black: a plain grey room with bright windows, made here once
  let room = null;
  function reflections() {
    if (room) return room;
    const s = new THREE.Scene(), slab = (w, h, d, x, y, z, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k), side: THREE.DoubleSide })); m.position.set(x, y, z); s.add(m); };
    slab(20, 12, 20, 0, 0, 0, 0.32); slab(7, 0.2, 7, 0, 5.8, 0, 1.7); slab(0.2, 8, 5, -9.5, 0, 3, 1.5); slab(0.2, 8, 4, 9.5, 0, -2, 1.3); slab(4, 7, 0.2, 3, 0, 9.5, 1.2); slab(4, 7, 0.2, -3, 0, -9.5, 1.2);
    const p = new THREE.PMREMGenerator(renderer); room = p.fromScene(s, 0.01).texture; p.dispose(); s.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); return room;
  }
  async function openProp(file, handle) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let object; try { object = await loadObject(file.name, bytes); } catch (e) { toast("That prop could not be opened: " + ((e && e.message) || "unknown format") + ".", 5000); return null; }
    const g = new THREE.Group(); g.name = "prop"; g.add(object);
    let handleKept = null;
    if (handle) { try { const hb = new Uint8Array(await handle.arrayBuffer()), h = await loadObject(handle.name, hb); handleKept = { name: handle.name, bytes: hb }; h.name = "Handle"; h.traverse(o => { if (o.isMesh && !/handle|hilt|grip|haft/i.test(o.name)) o.name = "Handle"; }); g.add(h); } catch (e) { toast("Its handle could not be opened, so the hand goes to the middle of the item.", 4000); } }
    object.traverse(o => { if (o.isMesh) { o.frustumCulled = false; o.userData.prop = true; for (const m of [].concat(o.material)) if (m && m.isMeshStandardMaterial && m.metalness > 0 && (m.metalnessMap || m.metalness > 0.3)) { m.envMap = reflections(); for (const k of ["map", "normalMap", "roughnessMap"]) if (m[k]) m[k].anisotropy = 8; } if (o.isSkinnedMesh) o.bindMode = "detached"; } });
    if (S.two) dropTwo(); S.twoNote = null;
    while (props.children.length) props.remove(props.children[0]);
    props.add(g); S.prop = { name: file.name, bytes, object: g, seat: null, handleFile: handleKept };
    pushUndo(); besideFigure(true); showProp(); remember(); kick();
    return S.prop;
  }
  // where a hand holds the prop for now (stage 2's plain seat): the centre of its Handle piece if it has one, else of the whole prop
  function propHandle() {
    let h = null; S.prop.object.traverse(o => { if (!h && o.isMesh && /handle|hilt|grip|haft/i.test(o.name || (o.parent && o.parent.name) || "")) h = o; });
    S.prop.object.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(h || S.prop.object);
    return { centre: b.getCenter(new THREE.Vector3()), named: !!h };
  }
  // the prop waits an arm's length beside the figure's right hand, standing as it came
  function besideFigure(force) {
    if (!S.prop || (S.prop.seat && !force)) return;
    const g = S.prop.object; g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root.children.length ? root : g), handle = propHandle().centre;
    const at = new THREE.Vector3(box.isEmpty() ? -0.6 : box.min.x - 0.25 * S.unit, box.isEmpty() ? 1 : box.min.y + 0.45 * (box.max.y - box.min.y), 0);
    g.position.copy(at.sub(handle)); g.updateMatrixWorld(true); S.prop.seat = null;
  }
  // the hands as places to click: each hand's palm (the centre of the skin that follows the hand bone) and its size
  function handPlaces() {
    const r = S.figure && S.figure.report; if (!r || !r.ok) return [];
    const out = [];
    for (const s of ["r", "l"]) {
      const h = r.hands[s]; if (h.hand < 0) continue; const c = new THREE.Vector3(); let n = 0;
      for (const m of r.meshes) { const lead = (m.lead || HandCore.leadBones(m)).lead; for (let v = 0; v < m.n; v++) if (lead[v] === h.hand) { c.x += m.P[v * 3]; c.y += m.P[v * 3 + 1]; c.z += m.P[v * 3 + 2]; n++; } }
      if (!n) continue; c.divideScalar(n); out.push({ side: s, palm: c, reach: 1.4 * (h.width || 0.08), bone: r.skel.nodes[h.hand], world: new THREE.Matrix4().fromArray(r.skel.world[h.hand]) });
    }
    return out;
  }
  function handNear(point) { let best = null, bd = Infinity; for (const h of handPlaces()) { const d = h.palm.distanceTo(point); if (d < h.reach && d < bd) { bd = d; best = h; } } return best; }
  // the prop's grip recipe: by its label (the shared labels.js) or the name it came with
  // where the user clicked the handle, kept on the prop itself (it moves and may be sized), in the world as it now stands
  function clickWorld() { const c = S.prop && S.prop.clickAt; if (!c) return undefined; S.prop.object.updateMatrixWorld(true); return S.prop.object.localToWorld(new THREE.Vector3(...c)).toArray(); }
  function propRecipe() {
    const p = S.prop, T = window.MeshGripTable; if (!p || !T) return null;
    const nm = (p.label || p.name.replace(/\.[^.]+$/, "")).replace(/buckler/i, "Shield").replace(/(long|great|broad|short|battle|war)(?=sword|axe|hammer)/i, ""), h = window.MeshLabels && MeshLabels.heldByName(nm); // (a buckler is a shield, a longsword a sword, a battleaxe an axe: the shared labels know the plain names)
    return h ? T.recipes.find(r => r.id === h[1] && r.seat) || null : null;
  }
  // the prop's world points, and which of them are its Handle piece
  function propPoints() {
    const g = S.prop.object, P = [], handle = [], faces = [], v = new THREE.Vector3(); g.updateMatrixWorld(true);
    g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, ix = o.geometry.index, base = P.length / 3, isH = /handle|hilt|grip|haft/i.test(o.name || (o.parent && o.parent.name) || "");
      for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(o.matrixWorld); if (isH) handle.push(P.length / 3); P.push(v.x, v.y, v.z); }
      const n = ix ? ix.count : a.count; for (let i = 0; i < n; i++) faces.push(base + (ix ? ix.getX(i) : i)); });
    // (no Handle piece: points along its faces too, so a guess or a click finds a low-poly handle)
    const rc = propRecipe(); if (!handle.length && rc && rc.id !== "staff" && window.PropCore) { if (!S.prop.fill) { const T = []; g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count; for (let i = 0; i < n; i++) { const j = ix ? ix.getX(i) : i; T.push(a.getX(j), a.getY(j), a.getZ(j)); } }); S.prop.fill = PropCore.fill(T); }
      const W = []; for (const i of faces) W.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); for (const x of PropCore.filled(W, S.prop.fill)) P.push(x); }
    return { P: new Float32Array(P), handle, faces, full: true };
  }
  // the prop's faces in the world, 9 numbers a face (what the fingers close on)
  function propTris() {
    const g = S.prop.object, out = [], v = new THREE.Vector3(); g.updateMatrixWorld(true);
    g.traverse(o => { if (!o.isMesh) return; const a = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : a.count;
      for (let i = 0; i < n; i++) { v.fromBufferAttribute(a, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld); out.push(v.x, v.y, v.z); } });
    return out;
  }
  // close the hand the prop is in on it (stage 6): the prop's grip, each finger closing until its skin touches the prop,
  // the palm or the finger beside it; the thumb last (break closepage: the hand stays open)
  function closeOn(side) {
    const rec = S.prop && S.prop.recipe && window.MeshGripTable.recipes.find(r => r.id === S.prop.recipe);
    if (!rec || rec.missing || !rec.toward || S.noClose) return;
    const t0 = performance.now(), hd = S.prop.held;
    if (hd && hd.side === side) { const p = hd.pose; S.pose[side] = { recipe: rec.id, turns: p.turns, bends: p.bends, stops: p.stops, fit: p.fit, misses: hd.misses, repairs: hd.repairs, notes: hd.notes, set: hd.set }; }
    else S.pose[side] = computePose(side, rec.id, { prop: { tris: propTris() } });
    S.poseMs = performance.now() - t0;
    S.poseSide = side; applyPose(); drawHands(); showPose(); updateExport();
  }
  function openHand(side) { if (S.pose && S.pose[side] && S.pose[side].fit) { S.pose[side] = null; applyPose(); drawHands(); showPose(); updateExport(); } }
  // the hand as the seat reads it: the knuckles and the palm's skin, at rest
  function seatHand(side) {
    const r = S.figure.report, rep = r.hands[side], W = r.skel.world, at = j => [W[j][12], W[j][13], W[j][14]], sh = PoseCore.handShape(r, side);
    if (!rep.palmSkin) rep.palmSkin = PropCore.palmSkinOf(r.meshes, rep.hand, m => (m.lead || (m.lead = HandCore.leadBones(m))).lead);
    const el = r.skel.names.indexOf(side === "r" ? "lowerarm_r" : "lowerarm_l");
    return { wrist: at(rep.hand), elbow: el >= 0 ? at(el) : null, indexTip: rep.tips.index ? rep.tips.index.at : null, middleTip: rep.tips.middle ? rep.tips.middle.at : null, index: at(rep.chains.index[0]), middle: at(rep.chains.middle[0]), pinky: at(rep.chains.pinky[0]), normal: sh.normal, palmSkin: rep.palmSkin, side };
  }
  /* ---------- two hands on a spear or a staff, or on a handle with room for both (reach_core.js) ---------- */
  const canTwo = () => { const p = S.prop, rec = p && p.seat && propRecipe(), r = S.figure && S.figure.report; return !!(rec && (rec.id === "staff" || rec.id === "sword") && window.ReachCore && r && r.ok && !S.noTwo && ReachCore.ready(r) && (rec.id === "staff" || handleRoom())); };
  // a long sword, an axe, a long hammer: both hands on its own handle, when that has room for them
  const onHandle = () => { const rec = propRecipe(); return !!rec && rec.id === "sword"; };
  function propSolid() { const pp = propPoints(), tris = []; for (const i of pp.faces) tris.push(pp.P[i * 3], pp.P[i * 3 + 1], pp.P[i * 3 + 2]); return { P: pp.P, handle: onHandle() && pp.handle.length >= 8 ? pp.handle : S.prop.handleIdx || (pp.handle.length >= 8 ? pp.handle : null), tris }; }
  function handleRoom() {
    const p = S.prop, key = [p.seat.side, p.object.scale.x, p.label, p.clickAt].join("|"), was = p.room; if (was && was.key === key && was.figure === S.figure) return was.ok;
    let ok = false; try { ok = ReachCore.roomFor(S.figure.report, p.seat.side, propSolid()); } catch (e) { ok = false; } p.room = { key, figure: S.figure, ok }; return ok;
  }
  const sideTurns = (turns, side) => { const names = S.figure.report.skel.names; return new Map([...turns].filter(([j]) => names[j].endsWith("_" + side))); };
  // the prop drawn where the first hand now is (its place on the hand bone never changes)
  function propToHand(turns) {
    const r = S.figure.report, W = HandCore.poseWorlds(r.skel, PoseCore.turnsArray(r.skel, turns || new Map())), g = S.prop.object;
    new THREE.Matrix4().fromArray(W[r.hands[S.prop.seat.side].hand]).multiply(S.prop.seat.local).decompose(g.position, g.quaternion, g.scale); g.updateMatrixWorld(true);
  }
  function showTwo() {
    const on = canTwo(); $("twoHands").hidden = !on; if (!on) return;
    $("twoBtn").setAttribute("aria-pressed", String(!!S.two)); $("twoBtn").textContent = S.two ? "Hold it in one hand" : "Hold it in two hands";
    $("elbowRow").hidden = !S.two; if (S.two) $("elbow").value = S.two.asked;
    const t = S.two && S.two.result;
    $("twoStatus").textContent = t ? "Held in both hands, " + Math.round(t.gap * 100) + " cm apart." + (t.slid > 0.001 ? " The " + SIDE_NAME[t.off.side] + " hand was moved " + Math.round(t.slid * 100) + " cm nearer, to where it reaches." : "") +
      (t.elbow !== S.two.asked ? " The elbow stops here: further, the wrist would bend too far." : "") : S.twoNote ? S.twoNote.message : "";
  }
  function setTwo(result, asked) {
    S.two = { result, asked }; for (const s of ["r", "l"]) { const p = result.hold[s].pose; S.pose[s] = { recipe: propRecipe().id, turns: sideTurns(result.turns, s), bends: p.bends, stops: p.stops, fit: p.fit, misses: [], repairs: [], notes: [], set: {} }; }
    propToHand(result.turns); applyPose(); drawHands(); showPose(); showTwo(); updateExport(); kick();
  }
  async function holdTwo(asked) {
    if (!canTwo() || S.two) return; pushUndo(); showLoading("The other hand reaches for it… (about 15 seconds)"); await new Promise(res => setTimeout(res, 30));
    const t0 = performance.now(); propToHand(null); const side = S.prop.seat.side, hilt = onHandle(), fig = S.figure.report;
    let r = null; try { r = ReachCore.twoHand(fig, side, propSolid(), { elbow: asked || 0, handle: hilt }); } catch (e) { r = { ok: false, message: "The second hand could not be worked out for this prop. Held in one hand." }; }
    // the second point, kept on the prop whether or not the hand gets there
    if (r.grip2) S.prop.grip2 = new THREE.Vector3().fromArray(r.grip2).applyMatrix4(S.prop.object.matrixWorld.clone().invert());
    // on a handle the first hand moves up it to make room, so the prop's place on the hand bone is a new one
    if (r.ok && hilt) { const W = HandCore.poseWorlds(fig.skel, PoseCore.turnsArray(fig.skel, r.turns)); S.prop.seat = { side, local: new THREE.Matrix4().fromArray(W[fig.hands[side].hand]).invert().multiply(new THREE.Matrix4().fromArray(r.prop)).multiply(S.prop.object.matrixWorld) }; }
    S.twoMs = performance.now() - t0; hideLoading();
    if (r.ok) setTwo(r, asked || 0); else { S.twoNote = r; showTwo(); }
    remember(); return r;
  }
  // back to one hand: both arms as they came, the first hand's own grip
  function holdOne() {
    if (!S.two) return; const side = S.prop.seat.side; S.two = null; S.twoNote = null; S.pose = { r: null, l: null }; propToHand(null);
    if (onHandle()) { const h = handPlaces().find(x => x.side === side); besideFigure(true); seatIn(h, clickWorld()); closeOn(side); }
    else if (S.prop.held && S.prop.held.side === side) closeOn(side); else { const h = handPlaces().find(x => x.side === side); if (h) { seatIn(h); closeOn(side); } }
    applyPose(); drawHands(); showPose(); showProp(); remember();
  }
  function dropTwo() { if (!S.two) return; S.two = null; S.pose = { r: null, l: null }; applyPose(); drawHands(); showPose(); }
  function setElbow(deg) { if (!S.two) return; const base = S.two.result; setTwo(ReachCore.elbowTo(base, deg), deg); }
  $("twoBtn").addEventListener("click", () => { if (S.two) { pushUndo(); holdOne(); } else holdTwo(0); });
  $("elbow").addEventListener("pointerdown", () => pushUndo()); $("elbow").addEventListener("keydown", e => { if (/^(Arrow|Home|End|Page)/.test(e.key)) pushUndo(); });
  $("elbow").addEventListener("input", e => setElbow(+e.target.value)); $("elbow").addEventListener("change", () => remember());

  // a pistol in the new hands: the index finger along the frame, or at the trigger. Shown only while it is held that way
  function showIndex() {
    const p = S.prop, r = p && p.seat && p.seatReport, at = r && r.indexAt; $("pistolIndex").hidden = !(at || (r && r.tooBig)); $("indexRow").hidden = !at;
    for (const [id, k] of [["indexFrame", "frame"], ["indexTrigger", "trigger"]]) { $(id).setAttribute("aria-pressed", String(at === k)); $(id).classList.toggle("on", at === k); }
    $("indexStatus").textContent = r && r.tooBig ? "This hand does not reach round this pistol with the finger at the trigger, so it holds it in the simpler way." : "";
  }
  function setIndex(at) {
    const p = S.prop, r = p && p.seat && p.seatReport; if (!r || !r.indexAt || r.indexAt === at) return; const side = p.seat.side, h = handPlaces().find(x => x.side === side); if (!h) return;
    pushUndo(); p.indexAt = at; besideFigure(true); seatIn(h, clickWorld()); closeOn(h.side); showProp(); remember(); kick();
  }
  $("indexFrame").addEventListener("click", () => setIndex("frame")); $("indexTrigger").addEventListener("click", () => setIndex("trigger"));

  // put the prop in a hand. With a recipe (stage 5): turned so its handle lies on the measured line across the palm,
  // working end out past the index side, the hand at the handle, resting on the palm's skin. With none: its handle's
  // centre on the palm, turned as it is (break seatpage: always the plain seat)
  function seatIn(hand, clicked) {
    const g = S.prop.object, recipe = propRecipe(); S.prop.seatReport = null; S.two = null; S.twoNote = null;
    if (recipe && !S.noSeat && window.PropCore) {
      const pp = propPoints(); let idx = pp.handle.length >= 8 ? pp.handle : null;
      if (clicked) idx = PropCore.handleAt(pp.P, clicked, seatHand(hand.side).palmSkin.length ? PropCore.palmFrame(seatHand(hand.side)).L : 0.09);
      else if (!idx && S.prop.clickAt) idx = PropCore.handleAt(pp.P, clickWorld(), PropCore.palmFrame(seatHand(hand.side)).L);
      S.prop.handleIdx = idx;
      const isClick = !!(clicked || (!pp.handle.length && S.prop.clickAt)); let r; S.prop.held = null;
      // stage 7: seat and close together, with the automatic repairs (slide along the handle, turn a round handle); what
      // still misses is named finger by finger. Fingers set by hand on this hand stay as they were set
      // hands stage 6 (the owner's approved sword, 16 Dec): on the new hands (the palm's two bones) the sword is held in
      // the fist along the palm's knuckle creases (fist_core.js); the hammer's thick handle (17 Dec) and a spear carried in
      // one hand the same fist, and a shield's handle; a pistol high in the web of the hand with the thumb forward (the owner's yes, 21 Dec);
      // other grips and older figures keep the grip below
      const fistOn = window.FistCore && !S.noFist && FistCore.ready(S.figure.report, hand.side); let pistol = null, tooSmall = false, sz = null;
      if (recipe.id === "pistol" && fistOn && idx) {
        const tris = []; for (const i of pp.faces) tris.push(pp.P[i * 3], pp.P[i * 3 + 1], pp.P[i * 3 + 2]);
        const how = S.prop.indexAt || "frame"; sz = FistCore.sized({ P: pp.P, handle: idx, tris }, recipe); pistol = FistCore.hold(S.figure.report, hand.side, sz.prop, { pistol: { index: how } });
        if (!pistol.fits) { pistol = null; tooSmall = true; } else pistol.how = how;
      }
      if (pistol) {
        r = { M: pistol.M, report: { from: isClick ? "click" : "piece", sure: true, why: "", scale: sz.scale, thick: sz.thick, fist: true, indexAt: pistol.how } };
        S.prop.held = { side: hand.side, pose: pistol.pose, misses: [], repairs: [], notes: [], set: {} };
      } else if (recipe.id === "shield" && fistOn && idx) {
        // a shield: the same fist on its handle, its plate along the forearm (held by its middle: square to it, before the fist)
        const tris = []; for (const i of pp.faces) tris.push(pp.P[i * 3], pp.P[i * 3 + 1], pp.P[i * 3 + 2]);
        sz = FistCore.sized({ P: pp.P, handle: idx, tris }, recipe); const fh = FistCore.hold(S.figure.report, hand.side, sz.prop, { shield: true }), past = fh.shield && fh.shield.past || 0;
        r = { M: fh.M, report: { from: isClick ? "click" : "piece", sure: true, why: "", scale: sz.scale, thick: sz.thick, fist: true } };
        S.prop.held = { side: hand.side, pose: fh.pose, misses: [], repairs: [], notes: past > 0.004 ? [{ text: "The handle is " + Math.ceil(past * 1000) + " mm too close to the shield's back for this hand, so the back of the hand goes into it. Move the handle out that far." }] : [], set: {} };
      } else if ((recipe.id === "sword" || recipe.id === "staff") && window.FistCore && !S.noFist && FistCore.ready(S.figure.report, hand.side)) {
        const tris = []; for (const i of pp.faces) tris.push(pp.P[i * 3], pp.P[i * 3 + 1], pp.P[i * 3 + 2]);
        const fg = FistCore.grip(S.figure.report, hand.side, { P: pp.P, handle: idx, tris, full: pp.full }, recipe, { clicked: isClick });
        r = { M: fg.M, report: fg.report }; if (fg.handle) S.prop.handleIdx = fg.handle;
        S.prop.held = { side: hand.side, pose: fg.hold.pose, misses: [], repairs: [], notes: fg.notes, set: {} };
      } else if (recipe.toward && window.GripCore) {
        const tris = []; for (const i of pp.faces) tris.push(pp.P[i * 3], pp.P[i * 3 + 1], pp.P[i * 3 + 2]);
        const set = S.pose && S.pose[hand.side] && S.pose[hand.side].set && Object.keys(S.pose[hand.side].set).length ? S.pose[hand.side].set : undefined;
        const h = GripCore.hold(S.figure.report, hand.side, seatHand(hand.side), { P: pp.P, handle: idx, tris, faces: pp.faces }, recipe, window.MeshGripTable, { clicked: isClick, set });
        r = h.seat; S.prop.held = { side: hand.side, pose: h.pose, misses: h.misses, repairs: h.repairs, notes: h.notes, set: set ? Object.assign({}, set) : {} };
      } else r = PropCore.seat(seatHand(hand.side), pp.P, idx, recipe, { clicked: isClick, faces: pp.faces });
      if (sz && sz.scale !== 1 && r.report.fist) r.M = GlbCore.mul(r.M, [sz.scale, 0, 0, 0, 0, sz.scale, 0, 0, 0, 0, sz.scale, 0, 0, 0, 0, 1]);
      if (tooSmall) r.report.tooBig = true;
      const M = new THREE.Matrix4().fromArray(r.M).multiply(g.matrixWorld); M.decompose(g.position, g.quaternion, g.scale); g.updateMatrixWorld(true);
      S.prop.seatReport = r.report; S.prop.recipe = recipe.id;
    } else { const handle = propHandle().centre; g.position.add(hand.palm.clone().sub(handle)); g.updateMatrixWorld(true); }
    S.prop.seat = { side: hand.side, local: hand.world.clone().invert().multiply(g.matrixWorld) };
  }
  function putDown(hand) {
    const h = S.hold; S.hold = null; $("holding").hidden = true; setHover(null);
    if (!h) return;
    if (hand) { seatIn(hand); closeOn(hand.side); toast("In the " + (hand.side === "r" ? "right" : "left") + " hand" + (S.pose[hand.side] && S.pose[hand.side].fit ? ", held." : "."), 3000); }
    else S.prop.seat = null;
    showProp(); remember(); kick();
  }
  function setHover(h) {
    S.hover = h; const old = marks.getObjectByName("handHover"); if (old) { marks.remove(old); old.geometry.dispose(); }
    if (h) { const m = new THREE.Mesh(new THREE.SphereGeometry(h.reach * 0.6, 24, 16), new THREE.MeshBasicMaterial({ color: 0x39c5cf, transparent: true, opacity: 0.22, depthTest: false })); m.position.copy(h.palm); m.name = "handHover"; m.renderOrder = 4; marks.add(m); }
    kick();
  }
  function showProp() {
    const p = S.prop, el = $("propStatus");
    showTwo(); showIndex(); if (!p) { el.textContent = "No prop yet. Open one, or drop it on the view."; $("propBeside").disabled = true; updateExport(); return; }
    const named = propHandle().named, rec = propRecipe(), sr = p.seat && p.seatReport;
    const how = sr ? (sr.from === "piece" ? "Held by its Handle piece." : sr.from === "click" ? "Held where you clicked." : sr.sure ? "No Handle piece: held by " + sr.why + "." : "")
      : named ? "Held by its Handle piece." : "No Handle piece: held by its middle for now.";
    el.innerHTML = "<b>" + esc(p.name) + "</b>" + (rec ? " <span class=\"sub\">" + esc(rec.label) + " grip</span> " : " ") + (p.seat ? "In the " + (p.seat.side === "r" ? "right" : "left") + " hand." : "Beside the figure. Click it to pick it up, then click a hand.") +
      (sr && sr.scale !== 1 ? "<div class=\"repair\" id=\"sizeNote\">This prop came in " + (sr.scale < 1 ? Math.round(1 / sr.scale) + " times too big" : Math.round(sr.scale) + " times too small") + ". Sized so its handle is " + (sr.thick * sr.scale * 100).toFixed(1) + " cm thick.</div>" : "") +
      (sr && !sr.sure ? "<div class=\"repair\" id=\"unsureNote\">I took this end for the handle, but I am not sure (" + esc(sr.why) + "). If it is wrong, click the handle.</div>" : "") +
      "<div class=\"repair\">" + esc(how) + "</div>";
    $("propBeside").disabled = !p.seat; updateExport();
  }
  function updateExport() {
    showCloseUp();
    const posed = !!(S.pose && (S.pose.r || S.pose.l)), seated = !!(S.prop && S.prop.seat);
    $("export").disabled = !(S.figure && S.figure.report.ok && (seated || posed));
    $("export").title = $("export").disabled ? "Put a prop in a hand or shape a hand first" : "Export the figure" + (seated ? " with the prop on its hand" : "") + (posed ? " and the hand shape as a clip" : "") + " (.glb)";
  }

  /* ---------- hand shapes: Open, Relaxed, Fist (pose_core.js, the grip table) ---------- */
  const SIDE_NAME = { r: "right", l: "left" }, RECIPE_NAME = { open: "Open", relaxed: "Relaxed", fist: "Fist" };
  S.poseSide = "r";
  function allTurns() { const t = new Map(); for (const s of ["r", "l"]) if (S.pose && S.pose[s]) for (const [j, m] of S.pose[s].turns) t.set(j, m); return t; }
  function applyPose() {
    if (!S.figure || !S.figure.bones) return; const t = allTurns();
    for (const [j, b] of S.figure.bones) { b.quaternion.copy(b.userData.restQ); const T = t.get(j); if (T) { const q = PoseCore.quatOf(T); b.quaternion.multiply(new THREE.Quaternion(q[0], q[1], q[2], q[3])); } }
    if (S.figure.object) S.figure.object.updateMatrixWorld(true); kick();
  }
  function computePose(side, recipe, opts) {
    if (!recipe) return null; const r = S.figure.report;
    const p = PoseCore.poseHand(r, side, recipe, window.MeshGripTable, null, opts);
    return { recipe, turns: p.turns, bends: p.bends, stops: p.stops, fit: p.fit || null };
  }
  async function setPose(side, recipe) {
    const r = S.figure && S.figure.report; if (!r || !r.ok || r.hands[side].mitten) return;
    pushUndo(); if (S.two) holdOne();
    if (recipe === "fist") { showLoading("Closing the " + SIDE_NAME[side] + " hand…"); await new Promise(res => setTimeout(res, 20)); }
    const t0 = performance.now(); S.pose[side] = computePose(side, recipe); S.poseMs = performance.now() - t0;
    hideLoading(); applyPose(); drawHands(); showPose(); updateExport(); remember();
  }
  function showPose() {
    const r = S.figure && S.figure.report, ok = !!(r && r.ok), side = S.poseSide, h = ok && r.hands[side], p = S.pose && S.pose[side];
    $("poseR").classList.toggle("on", side === "r"); $("poseL").classList.toggle("on", side === "l");
    $("poseR").setAttribute("aria-pressed", String(side === "r")); $("poseL").setAttribute("aria-pressed", String(side === "l"));
    for (const id of ["poseOpen", "poseRelaxed", "poseFist", "poseRest"]) $(id).disabled = !ok || !h || h.mitten;
    const el = $("poseStatus");
    if (!ok) { el.textContent = ""; return; }
    if (h.mitten) { el.textContent = "This hand's fingers are joined, so it cannot change shape."; return; }
    if (!p) { el.textContent = "The " + SIDE_NAME[side] + " hand is as it came in the file."; return; }
    const rec = window.MeshGripTable.recipes.find(x => x.id === p.recipe);
    let line = (RECIPE_NAME[p.recipe] || (rec ? rec.label + " grip" : p.recipe)) + " on the " + SIDE_NAME[side] + " hand.";
    const misses = p.misses || [];
    if (p.fit) {
      const on = PoseCore.FINGERS.filter(f => p.fit.touch[f]).map(f => NAMES[f].toLowerCase());
      if (!misses.length && !(p.notes || []).some(n => n.kind !== "body" && n.kind !== "cloth")) line += p.stops && p.stops.index === "at the trigger" ? " Held, with the index finger at the trigger." : on.length >= 4 ? " Held. All fingers touch." : " Held.";
      line += on.length ? " Touching the prop: " + on.join(", ") + "." : " No finger reaches the prop.";
      if ((p.repairs || []).length) line += " " + p.repairs.join(", and ") + ".";
    }
    if (p.recipe === "fist") {
      const touched = Object.entries(p.stops).filter(([, w]) => w.includes("touch")).map(([f]) => NAMES[f].toLowerCase());
      line += touched.length ? " Stopped where the skin meets: " + touched.join(", ") + "." : " Every finger closed to its limit.";
    }
    el.textContent = line;
    showRows(side, p, rec, misses);
  }
  /* ---------- a miss: only the missed finger's row, with its message (stage 7) ---------- */
  // A good grip shows no sliders. A finger that missed (or one set by you) gets a row: the message, Curl and Spread, and
  // Automatic; under it, Drag the fingertip moves only those two sliders.
  function showRows(side, p, rec, misses) {
    const box = $("missRows"); box.innerHTML = "";
    const notes = (p && p.notes) || []; for (const n of notes) { const d = document.createElement("div"); d.className = "repair"; d.textContent = n.text; box.appendChild(d); }
    if (!p || !p.fit) return;
    const missed = new Map(misses.map(m => [m.finger, m])), setBy = new Set(Object.keys(p.set || {}));
    const rowsFor = PoseCore.FINGERS.filter(f => missed.has(f) || setBy.has(f));
    for (const f of rowsFor) {
      const r = S.figure.report, set = (p.set || {})[f], curl = set ? set.curl : PoseCore.curlOf(r, side, p.recipe, window.MeshGripTable, f, p.bends[f]), spread = set ? set.spread || 0 : 0;
      const row = document.createElement("div"); row.className = "missRow"; row.id = "row-" + f; row.dataset.finger = f;
      row.innerHTML = "<div class=\"missText\">" + esc(set ? NAMES[f] + ": set by you." : missed.get(f).text) + "</div>" +
        "<label>Curl <input type=\"range\" id=\"curl-" + f + "\" min=\"0\" max=\"100\" value=\"" + Math.round(curl * 100) + "\"></label>" +
        (f === "thumb" ? "" : "<label>Spread <input type=\"range\" id=\"spread-" + f + "\" min=\"-20\" max=\"20\" value=\"" + Math.round(spread) + "\"></label>") +
        "<div class=\"row\"><button id=\"auto-" + f + "\"" + (set ? "" : " disabled") + " title=\"Let the grip close this finger again\">Automatic</button><a href=\"#\" id=\"drag-" + f + "\" class=\"dragLink\">Drag the fingertip</a></div>";
      box.appendChild(row);
      const read = () => ({ curl: $("curl-" + f).value / 100, spread: $("spread-" + f) ? +$("spread-" + f).value : 0 });
      for (const id of ["curl-" + f, "spread-" + f]) { const inp = $(id); if (!inp) continue;
        inp.addEventListener("pointerdown", () => pushUndo()); inp.addEventListener("keydown", () => pushUndo());
        inp.addEventListener("input", () => { const v = read(); setByHand(side, f, v.curl, v.spread); });
        inp.addEventListener("change", () => { showPose(); remember(); }); }
      $("auto-" + f).addEventListener("click", () => automatic(side, f));
      $("drag-" + f).addEventListener("click", e => { e.preventDefault(); S.dragTip = { side, f }; toast("Drag on the view: the " + NAMES[f].toLowerCase() + " fingertip follows. Let go to finish.", 3500); });
    }
  }
  // a finger set by hand: only its bones move, and the grip leaves it alone until Automatic
  function setByHand(side, f, curl, spread) {
    const p = S.pose[side]; if (!p) return; const turns = new Map(p.turns), set = Object.assign({}, p.set || {}, { [f]: { curl, spread } }), bends = Object.assign({}, p.bends);
    bends[f] = PoseCore.setFinger(S.figure.report, side, p.recipe, window.MeshGripTable, f, curl, spread, turns);
    S.pose[side] = Object.assign({}, p, { turns, bends, set }); applyPose(); drawHands();
  }
  // Automatic on a row: that finger closes on the prop again; fingers still set by hand stay as set
  function automatic(side, f) {
    const p = S.pose[side], rec = window.MeshGripTable.recipes.find(x => x.id === p.recipe); if (!p || !S.prop || !S.prop.seat) return; pushUndo();
    const rest = Object.assign({}, p.set || {}); delete rest[f]; const keepSet = rest;
    const np = PoseCore.poseHand(S.figure.report, side, p.recipe, window.MeshGripTable, null, { prop: { tris: propTris() }, set: keepSet });
    const rv = GripCore.review(S.figure.report, side, np, { report: S.prop.seatReport }, rec, window.MeshGripTable, { set: keepSet });
    S.pose[side] = { recipe: p.recipe, turns: np.turns, bends: np.bends, stops: np.stops, fit: np.fit, misses: rv.misses, notes: rv.notes, repairs: p.repairs, set: keepSet };
    applyPose(); drawHands(); showPose(); remember();
  }
  // the fingertip drag: the Curl and Spread that bring the tip nearest the cursor on screen, set through the sliders
  function dragTip(cx, cy) {
    const d = S.dragTip, p = d && S.pose[d.side]; if (!p) return; const r = S.figure.report, rect = canvas.getBoundingClientRect();
    let best = null; const v = new THREE.Vector3();
    for (let c = 0; c <= 20; c++) for (let sp = -20; sp <= 20; sp += d.f === "thumb" ? 100 : 4) {
      const t = new Map(p.turns); PoseCore.setFinger(r, d.side, p.recipe, window.MeshGripTable, d.f, c / 20, sp, t);
      const q = PoseCore.tipAt(r, d.side, d.f, t); if (!q) return; v.set(q[0], q[1], q[2]).project(camera);
      const sx = rect.left + (v.x + 1) / 2 * rect.width, sy = rect.top + (1 - v.y) / 2 * rect.height, e = Math.hypot(sx - cx, sy - cy);
      if (!best || e < best.e) best = { e, curl: c / 20, spread: d.f === "thumb" ? 0 : sp };
    }
    if ($("curl-" + d.f)) $("curl-" + d.f).value = Math.round(best.curl * 100); if ($("spread-" + d.f)) $("spread-" + d.f).value = best.spread;
    setByHand(d.side, d.f, best.curl, best.spread);
  }
  $("poseR").addEventListener("click", () => { S.poseSide = "r"; showPose(); });
  $("poseL").addEventListener("click", () => { S.poseSide = "l"; showPose(); });
  $("poseOpen").addEventListener("click", () => setPose(S.poseSide, "open"));
  $("poseRelaxed").addEventListener("click", () => setPose(S.poseSide, "relaxed"));
  $("poseFist").addEventListener("click", () => setPose(S.poseSide, "fist"));
  $("poseRest").addEventListener("click", () => setPose(S.poseSide, null));
  function gripJson() {
    const out = PoseCore.describe(S.figure.report, S.pose);
    if (S.prop && S.prop.seat) out.prop = { name: S.prop.name, hand: S.prop.seat.side, node: "grip_" + S.prop.seat.side, seat: S.prop.seat.local.toArray() };
    if (out.prop && S.prop.seatReport && S.prop.seatReport.indexAt) out.prop.index_finger = S.prop.seatReport.indexAt;
    return out;
  }

  /* ---------- undo (Ctrl+Z, Ctrl+Y: MeshTailor's keys) ---------- */
  function snap() { return { prop: S.prop ? { m: S.prop.object.matrix.clone(), seat: S.prop.seat ? { side: S.prop.seat.side, local: S.prop.seat.local.clone() } : null, report: S.prop.seatReport || null, clickAt: S.prop.clickAt || null } : null, pose: S.pose ? { r: S.pose.r, l: S.pose.l } : null, two: S.two || null }; }
  function restore(x) {
    if (!x) return; S.two = x.two || null; S.twoNote = null;
    if (S.prop && x.prop) { x.prop.m.decompose(S.prop.object.position, S.prop.object.quaternion, S.prop.object.scale); S.prop.object.updateMatrixWorld(true); S.prop.seat = x.prop.seat; S.prop.seatReport = x.prop.report; S.prop.clickAt = x.prop.clickAt; if (x.prop.report && x.prop.report.indexAt) S.prop.indexAt = x.prop.report.indexAt; showProp(); }
    if (x.pose && S.figure) { S.pose = { r: x.pose.r, l: x.pose.l }; applyPose(); drawHands(); showPose(); }
    updateExport(); remember(); kick();
  }
  function pushUndo() { S.undo.push(snap()); if (S.undo.length > 50) S.undo.shift(); S.redo = []; updateUndo(); }
  function undo() { if (!S.undo.length || S.hold) return; S.redo.push(snap()); restore(S.undo.pop()); updateUndo(); }
  function redo() { if (!S.redo.length || S.hold) return; S.undo.push(snap()); restore(S.redo.pop()); updateUndo(); }
  function updateUndo() { $("undo").disabled = !S.undo.length; $("redo").disabled = !S.redo.length; }
  $("undo").addEventListener("click", undo); $("redo").addEventListener("click", redo);

  /* ---------- export: the figure's own file, the prop added on the hand bone ---------- */
  async function propGlb() {
    const p = S.prop;
    if (/\.glb$/i.test(p.name)) return GlbCore.parse(p.bytes);
    const copy = p.object.children[0].clone(true), g = new THREE.Group(); g.add(copy);
    const bytes = await new Promise((res, rej) => { try { new THREE.GLTFExporter().parse(g, r => res(new Uint8Array(r)), { binary: true }); } catch (e) { rej(e); } });
    return GlbCore.parse(bytes);
  }
  // the second hand's place on the prop, from the grip point (the socket): an empty node there, turned as the second
  // hand's bone is, and in grip.json how far that bone is from it
  function secondPoint(socket) {
    const p = S.prop; if (!p || !p.seat || !p.grip2 || !canTwo() || (onHandle() && !S.two)) return null;
    const at = p.grip2.clone().applyMatrix4(p.seat.local).applyMatrix4(socket.clone().invert()), M = new THREE.Matrix4().setPosition(at), r = S.figure.report, off = p.seat.side === "r" ? "l" : "r";
    const j = { node: "grip_off", bone: r.skel.names[r.hands[off].hand], held: !!S.two, location_m: at.toArray().map(x => Math.round(x * 1e6) / 1e6) };
    if (S.two) { const W = HandCore.poseWorlds(r.skel, PoseCore.turnsArray(r.skel, allTurns())), m = s => new THREE.Matrix4().fromArray(W[r.hands[s].hand]), H = m(p.seat.side).multiply(socket).invert().multiply(m(off)), q = new THREE.Quaternion(), b = new THREE.Vector3();
      H.decompose(b, q, new THREE.Vector3()); M.compose(at, q, new THREE.Vector3(1, 1, 1)); j.rotation_xyzw = q.toArray().map(x => Math.round(x * 1e7) / 1e7);
      j.bone_from_node_m = b.applyMatrix4(M.clone().invert()).toArray().map(x => Math.round(x * 1e6) / 1e6);
      j.how = "Attach nothing here: reach with the arm. Put " + j.bone + " at bone_from_node_m from the prop's grip_off node, in that node's own axes, turned as it is."; }
    else j.how = "The second hand's place on the shaft, for your game's own reach. This file holds the prop in one hand.";
    return { matrix: M, json: j };
  }
  function secondOnProp(local) { const s = secondPoint(new THREE.Matrix4().extractRotation(S.prop.seat.local)); return s ? [{ name: "grip_off", matrix: local.clone().invert().multiply(new THREE.Matrix4().extractRotation(S.prop.seat.local)).multiply(s.matrix).toArray() }] : []; }
  // the figure's file with the prop on its hand, no clip yet
  async function figureWithProp() {
    const p = S.prop, r = S.figure.report; let bytes = S.figure.bytes;
    if (p && p.seat) {
      const h = handPlaces().find(x => x.side === p.seat.side);
      // the seat is kept against the hand bone; the prop's own file goes under it as it came (its inside places kept)
      const inner = p.object.children[0]; inner.updateMatrix();
      const local = p.seat.local.clone().multiply(/\.glb$/i.test(p.name) ? inner.matrix : new THREE.Matrix4());
      bytes = GlbCore.graft(r.g, await propGlb(), { parent: h.bone, matrix: local.toArray(), name: "grip_" + p.seat.side, points: secondOnProp(local) }).bytes;
    }
    return bytes;
  }
  async function exportBytes() {
    const r = S.figure.report, bytes = await figureWithProp();
    // the hand shapes: one clip, "grip", rotation keys on the finger bones that moved; the grip described in the extras
    const t = allTurns();
    return GlbCore.addClip(GlbCore.parse(bytes), { name: "grip", keys: t.size ? PoseCore.clipKeys(r, t).map(k => ({ node: k.node, rotation: k.rotation })) : [], extras: gripJson() });
  }
  // The export the game uses. Unreal does not keep a mesh hung on a bone: it makes the prop a separate mesh and turns
  // its place into extra bones (docs/findings.md, 6). So the zip holds the figure with nothing added to its skeleton
  // (the hand shape as a clip), the prop on its own with its origin at the grip, and where to put a socket on the hand
  // bone. The figure with the prop hung on its hand is kept too, for Blender and viewers.
  async function exportFiles() {
    const r = S.figure.report, base = baseName(), t = allTurns(), json = gripJson();
    const keys = t.size ? PoseCore.clipKeys(r, t).map(k => ({ node: k.node, rotation: k.rotation })) : [];
    const files = {}; files[base + "_gripped.glb"] = GlbCore.addClip(r.g, { name: "grip", keys, extras: json });
    const p = S.prop;
    if (p && p.seat) {
      const h = handPlaces().find(x => x.side === p.seat.side), inner = p.object.children[0]; inner.updateMatrix();
      const innerM = /\.glb$/i.test(p.name) ? inner.matrix : new THREE.Matrix4(), place = p.seat.local.clone().multiply(innerM);
      // the socket: on the hand bone, at the handle's centre, turned as the prop is
      const grip = propHandle().centre.clone().applyMatrix4(p.object.matrixWorld.clone().invert()).applyMatrix4(p.seat.local);
      const rot = new THREE.Quaternion(); p.seat.local.decompose(new THREE.Vector3(), rot, new THREE.Vector3());
      const socket = new THREE.Matrix4().compose(grip, rot, new THREE.Vector3(1, 1, 1));
      const second = secondPoint(socket);
      const pg = await propGlb(), pbase = p.name.replace(/\.[^.]+$/, "");
      files[pbase + "_seated.glb"] = GlbCore.seated(pg, socket.clone().invert().multiply(place).toArray(), pbase, second ? [{ name: "grip_off", matrix: second.matrix.toArray() }] : []);
      const bone = r.skel.names[r.hands[p.seat.side].hand];
      json.socket = { name: "grip_" + p.seat.side, bone, prop: pbase + "_seated.glb",
        location_m: grip.toArray().map(x => Math.round(x * 1e6) / 1e6), location_cm: grip.toArray().map(x => Math.round(x * 1e4) / 100),
        rotation_xyzw: rot.toArray().map(x => Math.round(x * 1e7) / 1e7),
        how: "Add a socket named " + "grip_" + p.seat.side + " on " + bone + " at this place, in the bone's own axes, and attach " + pbase + "_seated.glb to it." };
      if (second) json.second_hand = second.json;
      files[base + "_with_prop.glb"] = GlbCore.addClip(GlbCore.parse(await figureWithProp()), { name: "grip", keys, extras: json });
      files[base + "_gripped.glb"] = GlbCore.addClip(r.g, { name: "grip", keys, extras: json }); // again, now the extras carry the socket
    }
    files["grip.json"] = new TextEncoder().encode(JSON.stringify(json, null, 1));
    files["README.txt"] = new TextEncoder().encode(readmeFor(files, json));
    // what came with the figure goes along as it came, and pipeline.json says what is what; the figure's older copies and an
    // earlier grip's files are replaced
    const pack = S.pack || { files: {}, manifest: null }, m = pack.manifest, was = (m && m.grips) || {}, main = base + "_gripped.glb", drop = Object.keys(pack.files).filter(n => (was.files || []).includes(n) || (m && m.figure && n === m.figure.path));
    const hands = ["r", "l"].filter(s => S.pose[s] || (p && p.seat && (p.seat.side === s || S.two))), out = PipelineCore.write(pack.files, m, { add: files, drop, step: { id: "grip", tool: "MeshGrip", version: String(json.version || 1) }, steps: (S.steps || []).filter(x => x !== "grip"), figure: { path: main, info: { bones: r.skel.names.length } },
      part: "grips", value: { path: "grip.json", clip: "grip", hands, ...(p && p.seat ? { holds: [{ label: p.label || null, path: json.socket.prop, hand: p.seat.side, two_hands: !!S.two, ...(p.from ? { from: p.from } : {}) }] } : {}), files: Object.keys(files) } });
    return { files: out.files, json };
  }
  const baseName = () => S.figure.name.replace(/(_gripped|_with_prop)?\.glb$/i, "");
  function readmeFor(files, json) {
    const names = Object.keys(files), L = ["Made with MeshGrip.", ""];
    for (const n of names) {
      if (/_gripped\.glb$/.test(n)) L.push(n + ": your figure, with nothing added to its skeleton. The hand shape is a clip named grip.");
      else if (/_seated\.glb$/.test(n)) L.push(n + ": the prop on its own; its origin is the grip point.");
      else if (/_with_prop\.glb$/.test(n)) L.push(n + ": the figure with the prop hung on its hand bone (for Blender and viewers; Unreal does not keep this).");
      else if (n === "grip.json") L.push("grip.json: the grip as data: each hand's shape and, with a prop, the socket.");
    }
    if (json.second_hand) L.push("", "Two hands: the prop's file has an empty node, grip_off, where the second hand holds the shaft" + (json.second_hand.held ? ", and the clip turns both arms to it (only the main bones; the forearms' twist bones are left to your game's own rule, as in SKELETON.md)" : "; the clip holds it in one hand") + ". grip.json, second_hand, says where the hand bone goes.");
    if (json.socket) L.push("", "In Unreal: import " + names.find(n => /_gripped\.glb$/.test(n)) + " as a Skeletal Mesh and the prop as a Static Mesh, then " + json.socket.how.charAt(0).toLowerCase() + json.socket.how.slice(1) + " Location (cm): " + json.socket.location_cm.join(", ") + ".");
    return L.join("\n") + "\n";
  }
  function download(bytes, name) {
    const url = URL.createObjectURL(new Blob([bytes], { type: /\.zip$/.test(name) ? "application/zip" : "model/gltf-binary" })), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  async function gripZip() { showLoading("Making the file…"); try { await new Promise(r => setTimeout(r, 20)); return { name: baseName() + "_gripped.zip", bytes: fflate.zipSync((await exportFiles()).files, { level: 1 }) }; } finally { hideLoading(); } }
  Suite.mountSend({ make: gripZip, say: toast, save: download, follow: $("export") });
  $("export").addEventListener("click", async () => {
    if ($("export").disabled) return;
    showLoading("Making the file…");
    try {
      const { files } = await exportFiles();
      download(fflate.zipSync(files, { level: 6 }), baseName() + "_gripped.zip");
      const posed = S.pose.r || S.pose.l, seated = S.prop && S.prop.seat;
      toast("Exported a zip: your figure" + (posed ? " with the hand shape as a clip" : "") + (seated ? ", the prop on its own and where to attach it" : "") + ". Its README says what each file is.", 4500);
    }
    catch (e) { toast("The file could not be made: " + ((e && e.message) || e), 6000); }
    hideLoading();
  });
  $("propOpen").addEventListener("click", () => $("modelInput").click());
  $("propBeside").addEventListener("click", () => { if (!S.prop || !S.prop.seat) return; pushUndo(); dropTwo(); besideFigure(true); showProp(); remember(); kick(); });

  /* ---------- kept in this browser: the figure, the prop and where it is ---------- */
  function idb() { return new Promise((res, rej) => { const q = indexedDB.open("meshgrip", 1); q.onupgradeneeded = () => q.result.createObjectStore("work"); q.onsuccess = () => res(q.result); q.onerror = () => rej(q.error); }); }
  // the work as it stands: the files as they came, and what was done with them (kept in the browser, and in a project file)
  const kept = () => ({ figure: S.figure ? { name: S.figure.name, bytes: S.figure.bytes } : null, pack: S.pack || null, steps: S.steps, prop: S.prop ? { name: S.prop.name, bytes: S.prop.bytes, handle: S.prop.handleFile || null, label: S.prop.label || null, from: S.prop.from || null, clickAt: S.prop.clickAt || null, report: S.prop.seatReport ? JSON.parse(JSON.stringify(S.prop.seatReport)) : null, m: S.prop.object.matrix.toArray(), seat: S.prop.seat ? { side: S.prop.seat.side, local: S.prop.seat.local.toArray() } : null, two: S.two ? { elbow: S.two.asked } : null } : null, pose: S.pose ? { r: S.pose.r && S.pose.r.recipe, l: S.pose.l && S.pose.l.recipe } : null, set: { r: S.pose && S.pose.r && S.pose.r.set || null, l: S.pose && S.pose.l && S.pose.l.set || null }, at: Date.now() });
  let rememberTimer = 0;
  function remember() {
    if (S.noRemember) return; clearTimeout(rememberTimer);
    rememberTimer = setTimeout(async () => {
      try {
        const db = await idb(), t = db.transaction("work", "readwrite");
        t.objectStore("work").put(kept(), "last");
        await new Promise(r => { t.oncomplete = r; t.onerror = r; }); S.savedAt = Date.now();
      } catch (e) { /* a private window: nothing is kept, and nothing breaks */ }
    }, 400);
  }
  async function recall() { try { const db = await idb(); return await new Promise(res => { const q = db.transaction("work").objectStore("work").get("last"); q.onsuccess = () => res(q.result || null); q.onerror = () => res(null); }); } catch (e) { return null; } }
  async function resume() {
    const w = await recall(); if (!w || !w.figure) { toast("Nothing was kept in this browser.", 2500); return; }
    await bringBack(w);
  }
  // the work put back as it was, from the browser or from a project file
  async function bringBack(w) {
    await openFigure(new File([w.figure.bytes], w.figure.name)); setPack(w.pack || null); if (w.steps) showSteps(w.steps);
    if (w.prop) {
      await openProp(new File([w.prop.bytes], w.prop.name), w.prop.handle ? new File([w.prop.handle.bytes], w.prop.handle.name) : null); S.undo = []; updateUndo();
      S.prop.label = w.prop.label || undefined; S.prop.from = w.prop.from || undefined; S.prop.clickAt = w.prop.clickAt || null; S.prop.seatReport = w.prop.report || null; S.prop.recipe = w.prop.report && w.prop.report.recipe || undefined; S.prop.indexAt = w.prop.report && w.prop.report.indexAt || undefined;
      new THREE.Matrix4().fromArray(w.prop.m).decompose(S.prop.object.position, S.prop.object.quaternion, S.prop.object.scale); S.prop.object.updateMatrixWorld(true);
      S.prop.seat = w.prop.seat ? { side: w.prop.seat.side, local: new THREE.Matrix4().fromArray(w.prop.seat.local) } : null; showProp(); kick();
    }
    // the new hands' fist: made again as it was (and the second hand with it)
    if (w.prop && w.prop.seat && w.prop.report && w.prop.report.fist && S.figure.report.ok) {
      const h = handPlaces().find(x => x.side === w.prop.seat.side); besideFigure(true); seatIn(h, clickWorld()); closeOn(h.side); if (w.prop.two) await holdTwo(w.prop.two.elbow);
      const o = h.side === "r" ? "l" : "r"; if (!w.prop.two && w.pose && w.pose[o]) S.pose[o] = computePose(o, w.pose[o]); if (!w.prop.two && w.pose && w.pose[h.side] && w.pose[h.side] !== S.prop.recipe) S.pose[h.side] = computePose(h.side, w.pose[h.side]); applyPose(); drawHands(); showProp(); showPose(); updateExport(); S.undo = []; updateUndo();
    } else if (w.pose && S.figure.report.ok) { for (const s of ["r", "l"]) { const held = S.prop && S.prop.seat && S.prop.seat.side === s && w.pose[s] === S.prop.recipe; S.pose[s] = computePose(s, w.pose[s], held ? { prop: { tris: propTris() } } : undefined); } applyPose(); drawHands(); showPose(); updateExport(); }
    if (w.set) for (const side of ["r", "l"]) for (const [f, x] of Object.entries(w.set[side] || {})) if (S.pose[side]) setByHand(side, f, x.curl, x.spread);
    showPose(); updateExport(); S.undo = []; updateUndo();
  }
  // ---------- a project file: the figure, the prop and the work, in one zip that opens here again ----------
  const PROJECT = "meshgrip_project.json";
  function projectFile() {
    const w = kept(), files = {}, put = (dir, f) => { if (!f) return null; files[dir + "/" + f.name] = f.bytes; return { name: f.name, file: dir + "/" + f.name }; };
    const doc = Object.assign({ format: "meshgrip-project", version: 1 }, w, { figure: put("figure", w.figure), prop: w.prop ? Object.assign({}, w.prop, { bytes: undefined }, put("prop", w.prop), { handle: put("handle", w.prop.handle) }) : null });
    if (w.pack) { doc.pack = { manifest: w.pack.manifest, files: Object.keys(w.pack.files) }; for (const n of doc.pack.files) files["others/" + n] = w.pack.files[n]; }   // what other tools put in the zip
    files[PROJECT] = new TextEncoder().encode(JSON.stringify(doc, null, 1)); return fflate.zipSync(files, { level: 1 });
  }
  async function openProject(ent) {
    let d; try { d = JSON.parse(new TextDecoder().decode(ent[PROJECT])); } catch (e) { toast("That project file can't be read. Save it again from MeshGrip.", 5000); return null; }
    if (d.format !== "meshgrip-project" || !(d.version <= 1)) { toast("This project was saved by a newer MeshGrip. Reload the page to get the latest one, then open it again.", 6000); return null; }
    const get = f => f && ent[f.file] ? { name: f.name, bytes: ent[f.file] } : null, fig = get(d.figure); if (!fig) { toast("The figure is missing from that project file. Save it again from MeshGrip.", 5000); return null; }
    const p = get(d.prop), pack = d.pack ? { manifest: d.pack.manifest, files: {} } : null; if (pack) for (const n of d.pack.files) if (ent["others/" + n]) pack.files[n] = ent["others/" + n];
    await bringBack(Object.assign({}, d, { figure: fig, pack, prop: p ? Object.assign({}, d.prop, p, { handle: get(d.prop.handle) }) : null })); remember(); toast("Opened the project.", 2500); return S.figure;
  }
  $("saveProject").addEventListener("click", () => { closeMenu(); if (!S.figure) { toast("Open a figure first.", 2500); return; } download(projectFile(), S.figure.name.replace(/\.glb$/i, "") + "_project.zip"); });
  $("openProject").addEventListener("click", () => { closeMenu(); $("modelInput").click(); });
  $("resume").addEventListener("click", resume);
  recall().then(w => { if (w && w.figure) $("resume").hidden = false; });

  /* ---------- pointer: MeshTailor's view moves; a plain click drops a pin note while Pin a note is on ---------- */
  const pointers = new Map(); let drag = null, spaceDown = false, pinNotes = null;
  canvas.addEventListener("contextmenu", e => e.preventDefault());
  function cssXY(e) { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height }; }
  canvas.addEventListener("pointerdown", e => {
    if (!S.figure) return;
    canvas.focus({ preventScroll: true }); canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (e.pointerType === "touch" && pointers.size === 2) { drag = { kind: "two" }; return; }
    if (e.button === 1 || (e.button === 2 && e.shiftKey)) { drag = { kind: "pan" }; e.preventDefault(); return; }
    if (e.button === 2 || (e.button === 0 && spaceDown)) { drag = { kind: "rotate" }; return; }
    if (e.button !== 0) return;
    if (S.dragTip && S.pose[S.dragTip.side]) { pushUndo(); drag = { kind: "tip" }; dragTip(e.clientX, e.clientY); return; }
    // a click while carrying the prop puts it down: in the hand under the cursor, or where it is
    if (S.hold) { putDown(S.hover); drag = { kind: "none" }; return; }
    if (pinNotes && !S.noPinNotes && pinNotes.active()) { drag = e.pointerType === "touch" ? { kind: "pintap", x: e.clientX, y: e.clientY } : pinNotes.tryDrop(e.clientX, e.clientY) && { kind: "none" }; return; }
    // a click on the prop picks it up (it then follows the cursor until the next click); elsewhere a left drag turns the view
    const ph = propHit(e.clientX, e.clientY);
    // while the seat is unsure, one click on the prop says where its handle is (the only repair; kept with the work)
    if (ph && S.prop.seat && S.prop.seatReport && !S.prop.seatReport.sure && !S.noClickRepair) { clickHandle(ph.point); drag = { kind: "none" }; return; }
    if (ph) { pickUp(ph, e); drag = { kind: "none" }; return; }
    drag = { kind: "rotate" };
  });
  canvas.addEventListener("pointermove", e => {
    if (S.hold) carry(e.clientX, e.clientY);
    const prev = pointers.get(e.pointerId); if (!prev || !drag) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    if (drag.kind === "two") {
      const pts = [...pointers.values()], before = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const q = [...pointers.values()], after = Math.hypot(q[0].x - q[1].x, q[0].y - q[1].y);
      panBy(dx / 2, dy / 2); if (before > 0 && after > 0) { const r = canvas.getBoundingClientRect(); zoomAt((q[0].x + q[1].x) / 2 - r.left, (q[0].y + q[1].y) / 2 - r.top, before / after); }
      return;
    }
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (drag.kind === "tip") { dragTip(e.clientX, e.clientY); return; }
    if (drag.kind === "rotate") rotateBy(dx, dy); else if (drag.kind === "pan") panBy(dx, dy);
    else if (drag.kind === "pintap" && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag = { kind: "rotate" };
  });
  function rayAt(cx, cy) { const r = canvas.getBoundingClientRect(); const rc = new THREE.Raycaster(); rc.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera); return rc; }
  function propHit(cx, cy) { if (!S.prop) return null; const h = rayAt(cx, cy).intersectObject(S.prop.object, true).find(x => x.object.isMesh); return h || null; }
  function pickUp(hit, e) {
    pushUndo(); const g = S.prop.object, rc = rayAt(e.clientX, e.clientY);
    if (S.two) dropTwo(); else if (S.prop.seat) openHand(S.prop.seat.side);
    S.hold = { dist: hit.distance, offset: g.position.clone().sub(hit.point) }; S.prop.seat = null;
    $("holding").textContent = "Holding " + S.prop.name + ": click a hand to put it there, or anywhere to let go"; $("holding").hidden = false; void rc;
    showProp();
  }
  function clickHandle(point) {
    const h = handPlaces().find(x => x.side === S.prop.seat.side); if (!h) return; pushUndo();
    S.prop.object.updateMatrixWorld(true); S.prop.clickAt = S.prop.object.worldToLocal(point.clone()).toArray(); seatIn(h, clickWorld()); closeOn(h.side); showProp(); remember(); kick(); toast("The handle is where you clicked.", 2500);
  }
  function carry(cx, cy) {
    const rc = rayAt(cx, cy), at = rc.ray.origin.clone().addScaledVector(rc.ray.direction, S.hold.dist);
    S.prop.object.position.copy(at.add(S.hold.offset)); S.prop.object.updateMatrixWorld(true);
    // the hand under the cursor lights up: the figure's skin under it, near a palm
    let h = null; if (S.figure && S.figure.object) { const f = rc.intersectObject(S.figure.object, true).find(x => x.object.isMesh); if (f) h = handNear(f.point); }
    if (!h) { const p = rc.ray.origin.clone().addScaledVector(rc.ray.direction, S.hold.dist); h = handNear(p); }
    if ((h && h.side) !== (S.hover && S.hover.side)) setHover(h); kick();
  }
  function endPointer(e) {
    pointers.delete(e.pointerId);
    if (drag && drag.kind === "pintap" && pinNotes) pinNotes.tryDrop(drag.x, drag.y);
    if (drag && drag.kind === "tip") { S.dragTip = null; showPose(); remember(); }
    if (!pointers.size) drag = null;
  }
  canvas.addEventListener("pointerup", endPointer); canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", e => { if (!S.figure) return; e.preventDefault(); const p = cssXY(e); zoomAt(p.x, p.y, Math.exp(e.deltaY * 0.0012)); }, { passive: false });

  /* ---------- keys: MeshTailor's view keys, unchanged; MeshGrip adds none ---------- */
  const MOVE_KEYS = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", ArrowLeft: "ArrowLeft", ArrowRight: "ArrowRight", ArrowUp: "ArrowUp", ArrowDown: "ArrowDown", Equal: "+", NumpadAdd: "+", Minus: "-", NumpadSubtract: "-" };
  const held = new Set(); let moving = false, lastMoveT = 0;
  document.addEventListener("keydown", e => {
    const t = e.target;
    if (t && (t.tagName === "INPUT" && t.type !== "checkbox" && t.type !== "range" || t.tagName === "TEXTAREA" || t.tagName === "SELECT")) return;
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && (k === "z" || k === "Z")) { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === "y" || k === "Y")) { e.preventDefault(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === "Escape") { if (S.hold) { putDown(null); return; } closeMenu(); $("guide").hidden = true; return; }
    if (k === " ") { spaceDown = true; if (t === canvas || t === document.body) e.preventDefault(); return; }
    if (MOVE_KEYS[e.code]) { held.add(MOVE_KEYS[e.code]); startMoving(); e.preventDefault(); return; }
    if (k === "r" || k === "R") { setView("reset"); return; }
  });
  document.addEventListener("keyup", e => { if (e.key === " ") spaceDown = false; if (MOVE_KEYS[e.code]) held.delete(MOVE_KEYS[e.code]); });
  window.addEventListener("blur", () => { spaceDown = false; held.clear(); });
  function startMoving() { if (moving) return; moving = true; lastMoveT = performance.now(); requestAnimationFrame(moveStep); }
  function moveStep(t) {
    if (!held.size) { moving = false; return; }
    const dt = Math.min(0.05, (t - lastMoveT) / 1000); lastMoveT = t;
    const px = 420 * dt, rot = 1.6 * dt; let sx = 0, sy = 0;
    if (held.has("a")) sx += px; if (held.has("d")) sx -= px; if (held.has("w")) sy += px; if (held.has("s")) sy -= px;
    if (sx || sy) panBy(sx, sy);
    if (held.has("ArrowLeft")) S.orbit.az += rot; if (held.has("ArrowRight")) S.orbit.az -= rot;
    if (held.has("ArrowUp")) S.orbit.el = Math.min(1.5, S.orbit.el + rot); if (held.has("ArrowDown")) S.orbit.el = Math.max(-1.5, S.orbit.el - rot);
    if (held.has("+") || held.has("-")) S.orbit.dist = Math.max(0.12 * S.unit, Math.min(S.zoomMax || 12 * S.unit, S.orbit.dist * Math.exp((held.has("-") ? 1 : -1) * 1.4 * dt)));
    placeCamera(); requestAnimationFrame(moveStep);
  }

  /* ---------- menus, toasts, files ---------- */
  function closeMenu() { $("fileMenu").hidden = true; $("fileMenuBtn").setAttribute("aria-expanded", "false"); }
  $("fileMenuBtn").addEventListener("click", e => { e.stopPropagation(); const m = $("fileMenu"); m.hidden = !m.hidden; $("fileMenuBtn").setAttribute("aria-expanded", String(!m.hidden)); });
  document.addEventListener("click", e => { if (!$("fileMenu").hidden && !$("fileMenu").contains(e.target)) closeMenu(); });
  $("showGuide").addEventListener("click", () => { closeMenu(); $("guide").hidden = false; });
  $("guideOk").addEventListener("click", () => { $("guide").hidden = true; try { localStorage.setItem("meshgrip:guide", "1"); } catch (e) {} });
  $("guideX").addEventListener("click", () => $("guideOk").click());
  let toastTimer = 0;
  function toast(msg, ms) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms || 2500); }
  function showLoading(msg) { $("loading").textContent = msg; $("loading").hidden = false; }
  function hideLoading() { $("loading").hidden = true; }
  function firstGuide() { let seen = false; try { seen = !!localStorage.getItem("meshgrip:guide"); } catch (e) {} if (!seen && S.figure) $("guide").hidden = false; }
  // a .glb with bones (or a skeleton's bone names) is a figure; anything else is a prop (the first file is always the figure)
  async function isFigure(f) {
    if (!/\.glb$/i.test(f.name)) return false;
    try { const g = GlbCore.parse(new Uint8Array(await f.arrayBuffer())); return !!(g.json.skins && g.json.skins.length) || (g.json.nodes || []).some(n => /^(hand_[lr]|pelvis|spine_01|mixamorig)/i.test(n.name || "")) || !S.figure; } catch (e) { return !S.figure; }
  }
  // a zip from MeshShears or MeshTailor: sorted by the labels the three tools share (held_core.js, labels.js); the figure
  // opens, then the first held item with its Handle; worn pieces stay out (they are fitted in MeshTailor)
  async function openZip(f) {
    let ent; try { ent = fflate.unzipSync(new Uint8Array(await f.arrayBuffer())); } catch (e) { toast("That zip could not be opened.", 4000); return null; }
    if (ent[PROJECT]) return openProject(ent);
    const pipe = PipelineCore.read(ent); if (!pipe.ok) { toast(pipe.say, 7000); return null; }
    if (pipe.figure) for (const n of Object.keys(ent)) if (/\.glb$/i.test(n) && n !== pipe.figure && isRigged(ent[n])) delete ent[n];   // pipeline.json says which file is the figure
    // pipeline.json names what is there to be held; without that, the file names say it
    const held = pipe.figure && pipe.manifest.props ? (pipe.manifest.props.held || []).map(h => h.path) : null, whole = Object.assign({}, ent), from = {};
    if (held) for (const n of Object.keys(ent)) if (PROP_EXT.test(n) && n !== pipe.figure && !held.includes(n)) delete ent[n];
    for (const n in ent) from[n.split("/").pop()] = n;
    const files = {}; for (const n in ent) if (!/\/$/.test(n)) files[n.split("/").pop()] = new File([ent[n]], n.split("/").pop());
    const entries = []; for (const n in files) entries.push({ name: n, figure: /\.glb$/i.test(n) && await hasBones(files[n]) });
    let joins = []; const jn = Object.keys(files).find(n => /\.joins\.json$/i.test(n)); if (jn) { try { joins = JSON.parse(await files[jn].text()).joins || []; } catch (e) {} }
    const r = HeldCore.sortPieces(entries, joins); let done = null;
    if (r.figure) { done = await openFigure(files[r.figure]); if (pipe.manifest) { delete whole[PipelineCore.FILE]; setPack({ files: whole, manifest: pipe.manifest }); } if (pipe.manifest) showSteps((pipe.manifest.steps || []).map(s => s.id)); }
    const it = r.items[0]; if (it) { await openProp(files[it.name], it.handle ? files[it.handle] : null); S.prop.label = it.label; S.prop.grip = it.grip; S.prop.from = from[it.name]; remember(); }
    const nm = n => n.replace(/\.[^.]+$/, "").replace(/^.*?_(?=[^_]+$)/, "");
    toast((it ? "Opened " + it.label + (it.handle ? " with its handle" : "") + "." : held ? "The figure is open. Now open a prop, or shape a hand." : "No held item in that zip (a Sword, Cup...: label it in MeshShears).") +
      (r.items.length > 1 ? " Also held: " + r.items.slice(1).map(x => x.label).join(", ") + " (one at a time for now)." : "") +
      (r.worn.length ? " Left out as worn (fitted in MeshTailor): " + r.worn.map(nm).join(", ") + "." : "") + (r.loose.length ? " A handle with no item: " + r.loose.map(nm).join(", ") + "." : ""), 7000);
    return done || (it && S.prop) || null;
  }
  // what the open zip holds from the other tools: kept, and sent on
  function setPack(p) { S.pack = p; const t = p && p.manifest ? PipelineCore.carries(p.manifest) : ""; $("carries").textContent = t ? "This file carries: " + t : ""; $("carries").hidden = !t; }
  function isRigged(bytes) { try { const g = GlbCore.parse(bytes); return !!(g.json.skins && g.json.skins.length); } catch (e) { return false; } }
  async function hasBones(f) { return isRigged(new Uint8Array(await f.arrayBuffer())); }
  // the steps this figure has been through, ticked in the bar at the top (suite.js); a file that doesn't say: Dress, when it wears something
  function showSteps(list) { S.steps = list; Suite.setDone(list); }
  function stepsOf(g) { return new Set(GlbCore.skinnedMeshes(g).map(m => m.node)).size > 1 ? ["dress"] : []; }
  async function openFiles(files) {
    let done = null;
    for (const f of files) {
      if (/\.zip$/i.test(f.name) && !S.noZip) { done = await openZip(f); continue; }
      if (!PROP_EXT.test(f.name)) { toast("MeshGrip opens a figure (.glb from MeshTailor), props (.glb, .gltf, .obj, .stl, .ply, .fbx) and a zip of pieces from MeshShears or MeshTailor.", 4000); continue; }
      try { done = (await isFigure(f)) ? await openFigure(f) : await openProp(f); } catch (e) { hideLoading(); toast((e && e.message) || "That file could not be opened.", 5000); }
    }
    return done;
  }
  $("openModel").addEventListener("click", () => $("modelInput").click());
  $("emptyOpen").addEventListener("click", () => $("modelInput").click());
  $("modelInput").addEventListener("change", e => { const f = [...e.target.files]; e.target.value = ""; if (f.length) openFiles(f); });
  let dragDepth = 0;
  stage.addEventListener("dragenter", e => { e.preventDefault(); dragDepth++; $("dropzone").hidden = false; });
  stage.addEventListener("dragover", e => e.preventDefault());
  stage.addEventListener("dragleave", () => { if (--dragDepth <= 0) { dragDepth = 0; $("dropzone").hidden = true; } });
  stage.addEventListener("drop", e => { e.preventDefault(); dragDepth = 0; $("dropzone").hidden = true; const f = [...e.dataTransfer.files]; if (f.length) openFiles(f); });
  $("theme").addEventListener("click", () => {
    const r = document.documentElement, cur = r.getAttribute("data-theme"), next = cur === "dark" ? "light" : cur === "light" ? null : "dark";
    if (next) r.setAttribute("data-theme", next); else r.removeAttribute("data-theme");
    try { localStorage.setItem("meshgrip:theme", next || ""); } catch (e) {}
  });
  try { const t = localStorage.getItem("meshgrip:theme"); if (t) document.documentElement.setAttribute("data-theme", t); } catch (e) {}

  // the test model: Tobb dressed in MeshTailor, as a script so it opens from disk too
  function testScript(src) { return new Promise((res, rej) => { const s = document.createElement("script"); s.src = src; s.onload = res; s.onerror = () => rej(new Error("The test model could not be loaded.")); document.head.appendChild(s); }); }
  async function loadTestModel() {
    showLoading("Loading the test model (Tobb, about 10 MB)…");
    try {
      if (!(window.MeshGripTestModel && window.MeshGripTestModel["tobb_dressed.glb"])) await testScript("test_model/tobb_dressed.js");
      if (!(window.MeshGripTestModel && window.MeshGripTestModel["Sword.glb"])) await testScript("test_model/sword.js");
      const bytesOf = n => { const b = atob(window.MeshGripTestModel[n]), u8 = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); return u8; };
      const r = await openFigure(new File([bytesOf("tobb_dressed.glb")], "tobb_dressed.glb")); showSteps(["cut", "dress"]);
      await openProp(new File([bytesOf("Sword.glb")], "Sword.glb")); S.undo = []; updateUndo();
      return r;
    } catch (e) { hideLoading(); toast((e && e.message) || "The test model could not be loaded.", 6000); return null; }
  }
  $("emptyTest").addEventListener("click", loadTestModel);
  $("loadTestModel").addEventListener("click", () => { closeMenu(); loadTestModel(); });

  /* ---------- the legend: every key and mouse move ---------- */
  const LEGEND = [["View", [["Right drag", "turn"], ["Middle drag", "slide"], ["Wheel", "zoom"], ["W A S D / arrows", "slide / turn"], ["R", "reset"]]],
    ["Prop", [["Click", "pick up / put down"], ["Click a hand", "put it in the hand"], ["Esc", "let go"]]], ["Undo", [["Ctrl Z / Ctrl Y", "undo / redo"]]]];
  const TOUCH_LEGEND = [["Touch", [["Tap the prop", "pick up"], ["Tap a hand", "put it there"], ["One finger", "turn"], ["Two fingers", "slide"], ["Pinch", "zoom"]]]];
  function setHelp() {
    const touch = matchMedia("(pointer: coarse)").matches, el = $("help");
    el.innerHTML = '<button class="lg-head" id="helpHead" aria-expanded="true">Keys and mouse ▾</button><div class="lg-body">' +
      (touch ? TOUCH_LEGEND : LEGEND).map(([g, rows]) => '<div class="lg-group">' + esc(g) + "</div>" + rows.map(([k, v]) => '<div class="lg-row"><kbd>' + esc(k) + "</kbd><span>" + esc(v) + "</span></div>").join("")).join("") + "</div>";
    let folded = matchMedia("(max-width: 760px)").matches; try { const kept = localStorage.getItem("meshgrip:legend"); if (kept !== null) folded = kept === "folded"; } catch (e) {}
    const apply = () => { el.classList.toggle("folded", folded); $("helpHead").setAttribute("aria-expanded", String(!folded)); $("helpHead").textContent = (touch ? "Touch " : "Keys and mouse ") + (folded ? "▸" : "▾"); };
    $("helpHead").addEventListener("click", () => { folded = !folded; try { localStorage.setItem("meshgrip:legend", folded ? "folded" : "open"); } catch (e) {} apply(); });
    apply();
  }
  setHelp();

  /* ---------- pin notes (pin_notes.js, the same file as MeshTailor's and MeshShears') ---------- */
  const ray = new THREE.Raycaster();
  function hitAt(cx, cy) {
    if (!S.figure || !S.figure.object) return null;
    const r = canvas.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), camera);
    const h = ray.intersectObject(S.figure.object, true).find(x => x.object.isMesh && x.object.visible); return h ? { point: h.point, object: h.object, info: { piece: h.object.name || "figure" } } : null;
  }
  pinNotes = window.PinNotes && $("pinNotes") ? PinNotes.create({
    tool: "MeshGrip", panel: $("pinNotes"), stage, canvas, camera,
    pick: (cx, cy) => hitAt(cx, cy),
    objectId: o => o.name || null,
    findObject: nm => { let f = null; if (S.figure && S.figure.object) S.figure.object.traverse(o => { if (!f && o.name === nm) f = o; }); return f; },
    toModel: pt => [pt.x, pt.y, pt.z],
    lookAt: () => S.orbit.target.toArray().map(v => Math.round(v * 1e4) / 1e4),
    snapshot: () => { renderer.render(scene, camera); return canvas; },
    modelName: () => (S.figure ? S.figure.name : "").replace(/\.[^.]+$/, ""),
    onChange: () => {}, render: () => kick(),
  }) : null;

  /* ---------- start ---------- */
  resize(); placeCamera(); applyTheme(); requestAnimationFrame(frame);
  showProp(); updateUndo(); showPose();
  Suite.receive(f => openFiles([f]));   // what another tool sent here (Send to)
  window.__meshgripApi = { clickHandle, holdTwo, holdOne, setElbow, projectFile, setByHand, automatic, dragTip, startDrag: (side, f) => { S.dragTip = { side, f }; }, openFigure, openProp, loadTestModel, pinNotes: () => pinNotes, camera, legend: LEGEND, rotateBy, orbit: () => S.orbit, handPlaces, exportBytes, exportFiles, seat: side => { const h = handPlaces().find(x => x.side === side); if (h && S.prop) { pushUndo(); seatIn(h); closeOn(side); showProp(); remember(); kick(); } }, undo, redo, resume, recall, setPose, pose: () => S.pose,
    screenOf: v => { const p = v.clone().project(camera), r = canvas.getBoundingClientRect(); return { x: r.left + (p.x + 1) / 2 * r.width, y: r.top + (1 - p.y) / 2 * r.height }; } };
})();
