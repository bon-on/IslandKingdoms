// Idle villagers stroll along tile borders: never through a building, never
// into the sea, and spread over the village instead of circling the castle.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { Sim, Campaign, villageLanes, stroll } = Function(
  ["sim", "realms", "campaign", "workers"]
    .map((k) => fs.readFileSync(path.join(__dirname, "..", k + ".js"), "utf8"))
    .join("\n") + "\nreturn { Sim, Campaign, villageLanes, stroll }",
)();
let seed = 1;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const s = Campaign.start(5);
const centre = (t) => [t.q + t.r / 2, (t.r * Math.sqrt(3)) / 2];
for (const built of [0, 4]) {
  for (const tile of s.tiles.filter((t) => !t.building && t.terrain === "grass").slice(0, built)) tile.building = "house";
  const lanes = villageLanes(s);
  assert.ok(lanes.size > 6, "more lanes than the castle's own six corners");
  for (const [id, corner] of lanes) for (const n of corner.next) assert.ok(lanes.get(n).next.includes(id));
  // Feet stay on top of every tile that touches a corner.
  const ground = { rock: 0.11, forest: 0.055, grass: 0.01 };
  for (const corner of lanes.values()) {
    const touching = s.tiles.filter((t) => Math.hypot(corner.x - centre(t)[0], corner.z - centre(t)[1]) < 0.6);
    assert.equal(corner.y, Math.max(...touching.map((t) => ground[t.terrain])));
  }
  const visited = new Set();
  let rested = 0,
    frames = 0;
  for (let i = 0; i < 6; i++) {
    const walker = {};
    let last = null;
    for (let t = 0; t < 300; t += 0.1) {
      const at = stroll(walker, lanes, t, random);
      const gaps = s.tiles.map((tile) => Math.hypot(at.x - centre(tile)[0], at.z - centre(tile)[1])).sort((a, b) => a - b);
      // A border point is at least half a tile from every centre, and has land
      // on both sides.
      assert.ok(gaps[0] > 0.499, "inside a tile: " + gaps[0]);
      assert.ok(gaps[1] < 0.578, "off the island");
      if (last) assert.ok(Math.hypot(at.x - last.x, at.z - last.z) < 0.06, "no jumps");
      last = at;
      frames++;
      if (!at.walking) rested++;
      visited.add(walker.to);
    }
  }
  assert.ok(visited.size > lanes.size / 2, "they spread out");
  assert.ok(rested / frames > 0.15 && rested / frames < 0.7, "they rest now and then");
}
// A new island drops the old position instead of walking across the sea.
const walker = { from: "9999,0", to: "9999,1", start: 0, arrive: 1, leave: 9 };
assert.ok(stroll(walker, villageLanes(s), 5, random));
assert.equal(stroll({}, new Map(), 0, random), null);
console.log("Stroller checks passed");
