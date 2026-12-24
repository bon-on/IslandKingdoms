// Every upgrade must be visible on the map: each level adds to the building,
// and nothing grows out of its tile.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = (name) => fs.readFileSync(path.join(__dirname, "..", name), "utf8");
globalThis.THREE = require(path.join(__dirname, "..", "three.min.js"));
Function(read("models.js"))();
const Sim = Function(read("sim.js") + "\nreturn Sim")();
function measure(kind, level) {
  const model = makeModel(kind, level);
  model.updateMatrixWorld(true);
  let meshes = 0,
    radius = 0,
    low = 0;
  const v = new THREE.Vector3();
  model.traverse((node) => {
    if (!node.isMesh) return;
    meshes++;
    const at = node.geometry.attributes.position;
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(node.matrixWorld);
      assert.ok(Number.isFinite(v.x + v.y + v.z), kind + " " + level);
      radius = Math.max(radius, Math.hypot(v.x, v.z));
      low = Math.min(low, v.y);
    }
  });
  return { meshes, radius, low, height: new THREE.Box3().setFromObject(model).max.y };
}
const s = Sim.create(1);
let checked = 0;
for (const kind of Object.keys(Sim.buildings)) {
  s.tiles[0].building = kind;
  const upgradable = !!Sim.upgradeCost(s, 0);
  let last = measure(kind, 1);
  assert.equal(measure(kind).meshes, last.meshes, "level 1 is the default");
  const first = last;
  for (let level = 2; level <= Sim.maxLevel; level++) {
    const next = measure(kind, level);
    if (upgradable) assert.ok(next.meshes > last.meshes, kind + " looks the same at level " + level);
    else assert.equal(next.meshes, last.meshes, kind);
    assert.ok(next.radius < 0.4401, kind + " leaves its tile at level " + level);
    last = next;
  }
  if (upgradable) {
    assert.ok(last.height > first.height * 1.4, kind + " towers over its first level");
    checked++;
  }
}
assert.equal(checked, 12);
// Soldiers drill in front of the barracks (workers.js): keep that ground clear.
const down = new THREE.Raycaster();
for (let level = 1; level <= Sim.maxLevel; level++) {
  const barracks = makeModel("barracks", level);
  barracks.updateMatrixWorld(true);
  for (const x of [-0.18, -0.03, 0.12])
    for (const dx of [-0.05, 0, 0.05]) {
      down.set(new THREE.Vector3(x + dx, 3, 0.25), new THREE.Vector3(0, -1, 0));
      const hit = down.intersectObject(barracks, true)[0];
      // The weapon rack on the left has always stood among them.
      if (x > -0.1) assert.ok(!hit || hit.point.y < 0.07, "a soldier stands inside the level " + level + " barracks");
    }
}

// The real scene, with only the WebGL renderer stubbed out.
let scene;
THREE.WebGLRenderer = function () {
  return { setPixelRatio() {}, shadowMap: {}, setSize() {}, render: (s) => (scene = s) };
};
Object.assign(globalThis, { innerWidth: 1200, innerHeight: 800, devicePixelRatio: 1 });
globalThis.matchMedia = () => ({ matches: false });
globalThis.document = { querySelector: () => ({ offsetHeight: 60 }) };
let now = 1000;
performance.now = () => now;
const game = Function(
  "let unit = 0, scale = 1, panX = 0, panY = 0, hover = -1, motionTime = 1, studyUntil = 0;\n" +
    ["sim", "realms", "workers", "diorama"].map((k) => read(k + ".js")).join("\n") +
    "\nreturn { Sim, createDiorama };",
)();
const island = game.Sim.create(1);
island.rank = 4; // the castle flies its flag from City on
island.tech.tools = island.tech.sailing = true;
const spot = island.tiles.findIndex((t) => !t.building && t.terrain === "grass");
const view = game.createDiorama({});
const draw = () => {
  view.draw(island, 1, null, false);
  const found = {};
  scene.traverse((n) => {
    if (n.userData.index !== undefined) found[n.userData.index] = n;
  });
  return found;
};
const tile = island.tiles[spot];
tile.building = "market";
const colours = new Set();
const parts = [];
for (let level = 1; level <= 5; level++) {
  tile.level = level;
  const g = draw()[spot];
  parts.push(g.children.length);
  const plinth = g.children.find((n) => n.position.y === 0.022);
  colours.add(plinth.material.color.getHex());
  // The pop ends at the model's own size.
  const asset = g.children.find((n) => n.userData.size);
  const size = asset.scale.toArray();
  view.celebrate(spot);
  now += 100;
  draw();
  assert.notDeepEqual(asset.scale.toArray(), size, "it pops");
  now += 1000;
  draw();
  assert.deepEqual(asset.scale.toArray(), size, "and settles at level " + level);
}
assert.equal(colours.size, 5, "a plinth colour per level");
// A plain building carries no flag, whatever the castle's rank.
tile.level = 1;
const flags = (g) => g.children.filter((n) => n.scale.x === 0.15 && n.scale.y === 0.1).length;
const tiles = draw();
assert.equal(flags(tiles[spot]), 0);
assert.equal(flags(tiles[island.tiles.findIndex((t) => t.building === "hall")]), 1);
assert.deepEqual(parts.slice(1).map((n) => n - parts[1]), [0, 1, 2, 3], "one gem per upgrade");
console.log("Model checks passed");
