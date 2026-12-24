const fs = require("node:fs");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const path = require("node:path");
const context = vm.createContext({});
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "..", "sim.js"), "utf8") +
    "\nthis.Sim = Sim;",
  context,
);
const Sim = context.Sim;
const state = Sim.create(42);
assert.equal(state.tiles.length, 32);
assert.equal(JSON.stringify(Sim.create(42)), JSON.stringify(state));
assert.notEqual(
  JSON.stringify(Sim.create(43).tiles),
  JSON.stringify(state.tiles),
);
assert.equal(state.tiles.filter((tile) => tile.building === "hall").length, 1);
assert.equal(Sim.build(state, -1, "farm"), "Choose a land tile.");
assert.equal(Sim.research(state, "sailing"), "Research Iron Tools first.");
assert.equal(Sim.trade(state, "coastal"), "Build a harbor first.");
const hall = state.tiles.findIndex((tile) => tile.building === "hall");
assert.equal(Sim.remove(state, hall), "The castle cannot be removed.");
const forest = state.tiles.findIndex((tile) => tile.q === 1 && tile.r === 0);
assert.equal(Sim.build(state, forest, "farm"), "Requires grass.");
assert.equal(Sim.build(state, forest, "lumber"), "");
assert.equal(Sim.reason(state, forest, "lumber"), "This tile is occupied.");
const snapshot = JSON.stringify(state);
assert.equal(Sim.build(state, forest, "lumber"), "This tile is occupied.");
assert.equal(JSON.stringify(state), snapshot);
const restored = JSON.parse(JSON.stringify(state));
Sim.tick(restored, 10);
assert.equal(restored.elapsed, 10);
assert.ok(restored.wood > state.wood);
const whole = Sim.create(5);
const frames = Sim.create(5);
Sim.tick(whole, 240);
for (let i = 0; i < 240 * 60; i++) Sim.tick(frames, 1 / 60);
assert.equal(whole.pop, frames.pop);
for (const key of ["wood", "stone", "gold", "food"])
  assert.ok(Math.abs(whole[key] - frames[key]) < 0.01, key);
const trading = Sim.create(7);
trading.wood = trading.stone = trading.gold = trading.food = 1000;
trading.tech.tools = trading.tech.sailing = true;
const coast = trading.tiles.findIndex((tile) => tile.q === -1 && tile.r === -1);
trading.tiles[coast].building = "port";
assert.equal(Sim.trade(trading, "spice"), "");
assert.equal(Sim.trade(trading, "coastal"), "A voyage is already at sea.");
assert.equal(Sim.remove(trading, coast), "Wait for the voyage to return.");
Sim.tick(trading, 69);
assert.equal(trading.trades, 0);
Sim.tick(trading, 1);
assert.equal(trading.trades, 1);
assert.equal(trading.voyage, null);
assert.equal(Sim.remove(trading, coast), "");
assert.equal(trading.tiles[coast].building, null);
const noWorkers = Sim.create(3);
noWorkers.wood = noWorkers.stone = noWorkers.gold = noWorkers.food = 0;
Sim.tick(noWorkers, 500);
assert.ok(noWorkers.wood > 0 && noWorkers.stone > 0 && noWorkers.gold > 0);
function buildFirst(s, kind) {
  const candidates = s.tiles
    .map((tile, i) => i)
    .filter((i) => Sim.reason(s, i, kind) === "");
  // Keep coastal meadows available for the harbor and final beacon.
  if (kind === "farm" || kind === "market")
    candidates.sort((a, b) => {
      const adjacent = (tile) =>
        s.tiles.filter(
          (other) =>
            Math.abs(tile.q - other.q) +
              Math.abs(tile.r - other.r) +
              Math.abs(tile.q + tile.r - other.q - other.r) ===
            2,
        ).length;
      return adjacent(s.tiles[b]) - adjacent(s.tiles[a]);
    });
  const index = candidates.length ? candidates[0] : -1;
  return index >= 0 && Sim.build(s, index, kind) === "";
}
function count(s, kind) {
  return s.tiles.filter((tile) => tile.building === kind).length;
}
function play(seed) {
  const s = Sim.create(seed);
  for (let second = 0; second < 1500 && !s.won; second++) {
    // An ordinary player expands production before saving for new milestones.
    for (const [kind, target] of [
      ["lumber", 2],
      ["quarry", 2],
      ["farm", 2],
    ]) {
      if (count(s, kind) < target) buildFirst(s, kind);
    }
    if (!s.tech.tools) Sim.research(s, "tools");
    else if (!s.tech.sailing) Sim.research(s, "sailing");
    if (s.tech.tools && !count(s, "market")) buildFirst(s, "market");
    if (s.tech.sailing && !count(s, "port")) {
      // A meadow extension can connect the settlement to the shore.
      const canConnectHarbor = s.tiles.some((tile, i) =>
        ["Need more wood.", "Need more stone.", "Need more gold.", ""].includes(
          Sim.reason(s, i, "port"),
        ),
      );
      if (!buildFirst(s, "port") && !canConnectHarbor && count(s, "house") < 6)
        buildFirst(s, "house");
    }
    if (count(s, "port") && !s.voyage && s.trades < 3) Sim.trade(s, "coastal");
    if (s.trades >= 3) Sim.research(s, "beacon");
    if (s.tech.beacon && !buildFirst(s, "lighthouse")) {
      const coastalHouse = s.tiles.findIndex(
        (tile) =>
          tile.building === "house" &&
          s.tiles.filter(
            (other) =>
              Math.abs(tile.q - other.q) +
                Math.abs(tile.r - other.r) +
                Math.abs(tile.q + tile.r - other.q - other.r) ===
              2,
          ).length < 6,
      );
      if (coastalHouse >= 0) Sim.remove(s, coastalHouse);
      else if (s.wood >= 250 && s.stone >= 200 && count(s, "house") < 8)
        buildFirst(s, "house");
    }
    Sim.tick(s, 1);
  }
  assert.equal(
    s.won,
    true,
    "Victory reachable for seed " + seed + ": " + JSON.stringify(s),
  );
  assert.ok(
    s.elapsed >= 400 && s.elapsed <= 960,
    "Victory pacing seed " + seed + ": " + s.elapsed,
  );
  assert.ok(s.trades >= 3);
  for (const resource of ["wood", "stone", "food", "gold"])
    assert.ok(s[resource] >= 0 && Number.isFinite(s[resource]));
  return Math.round(s.elapsed);
}
const times = [];
for (let seed = 1; seed <= 30; seed++) times.push(play(seed));
console.log(
  "Simulation checks passed. Victory across 30 seeds in " +
    Math.min(...times) +
    "–" +
    Math.max(...times) +
    " seconds.",
);
assert.equal(Sim.validSave(restored), true);
assert.equal(Sim.validSave({ tiles: [{ building: "hall" }], tech: {} }), false);
assert.equal(Sim.validSave({ ...restored, gold: null }), false);
assert.equal(
  Sim.validSave({ ...restored, voyage: { key: "unknown", left: 10 } }),
  false,
);
const kingdom = Sim.create(81);
assert.equal(Sim.speedLimit(kingdom), 2);
assert.equal(Sim.unlockSpeed(kingdom, 4), false);
kingdom.gold = 105;
assert.equal(Sim.unlockSpeed(kingdom, 8), false);
assert.equal(Sim.unlockSpeed(kingdom, 4), true);
assert.equal(Sim.unlockSpeed(kingdom, 4), false);
assert.equal(kingdom.gold, 75);
const resumed = JSON.parse(JSON.stringify(kingdom));
assert.ok(Sim.validSave(resumed));
assert.equal(Sim.speedLimit(resumed), 4);
assert.ok(Sim.unlockSpeed(resumed, 8));
assert.equal(Sim.speedLimit(resumed), 8);
assert.equal(resumed.gold, 0);
resumed.gold = 300;
assert.equal(Sim.unlockSpeed(resumed, 16), false);
assert.equal(Sim.speedLimit({ speedLimit: 16 }), 2);
