const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const context = vm.createContext({});
for (const name of ["sim", "realms"]) {
  vm.runInContext(
    fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8") +
      "\nthis." +
      (name === "sim" ? "Sim" : "Realms") +
      " = " +
      (name === "sim" ? "Sim" : "Realms") +
      ";",
    context,
  );
}
const { Sim, Realms } = context;
function newRealm() {
  return Realms.init(Sim.create(42));
}
function wealthyRealm() {
  const s = newRealm();
  for (const resource of ["wood", "stone", "food", "gold"]) s[resource] = 2000;
  assert.equal(Sim.research(s, "tools"), "");
  assert.equal(Sim.research(s, "sailing"), "");
  const coast = s.tiles.findIndex((tile) => tile.q === -1 && tile.r === -1);
  const road = s.tiles.findIndex((tile) => tile.q === -1 && tile.r === 0);
  assert.equal(Sim.build(s, road, "house"), "");
  assert.equal(Sim.build(s, coast, "port"), "");
  return s;
}
const s = newRealm();
assert.equal(Realms.level(s), 0);
assert.equal(Realms.happiness(s), 75);
const forest = s.tiles.findIndex((tile) => tile.q === 1 && tile.r === 0);
assert.equal(Sim.build(s, forest, "lumber"), "");
Realms.init(s);
assert.equal(s.realm.jobs.lumber, 1);
const startingWood = s.wood;
Realms.tick(s, 1);
assert.ok(
  Math.abs(s.wood - startingWood - 0.14) < 1e-8,
  "Workshop output must remain in freight before delivery.",
);
assert.ok(s.realm.pending[forest + ":wood"] > 0);
Realms.tick(s, 7);
assert.ok(s.realm.deliveries.some((cargo) => cargo.resource === "wood"));
Realms.tick(s, 3);
assert.ok(
  Math.abs(s.wood - startingWood - 11 * 0.14) < 1e-8,
  "Cargo is still in transit at second eleven.",
);
Realms.tick(s, 1);
assert.ok(
  s.wood > startingWood + 12 * 0.14,
  "Cargo credits resources on arrival.",
);
const staffed = Realms.rates(s).wood;
assert.equal(Realms.action(s, "job:lumber:-"), "");
assert.ok(Realms.rates(s).wood < staffed);
assert.equal(Realms.action(s, "job:lumber:-"), "No villagers work here.");
assert.equal(Realms.action(s, "job:lumber:+"), "");
assert.equal(
  Realms.action(s, "job:lumber:+"),
  "Build another workplace first.",
);
const restored = JSON.parse(JSON.stringify(s));
Realms.init(restored);
assert.equal(restored.realm.jobs.lumber, 1);
assert.equal(Sim.validSave(restored), true);
const large = newRealm();
const frames = newRealm();
Realms.tick(large, 180);
for (let i = 0; i < 180 * 60; i++) Realms.tick(frames, 1 / 60);
assert.equal(large.elapsed, frames.elapsed);
assert.equal(
  JSON.stringify(large.realm.event),
  JSON.stringify(frames.realm.event),
);
assert.ok(Math.abs(large.wood - frames.wood) < 1e-6);
const prepared = wealthyRealm();
assert.equal(Realms.action(prepared, "prepare"), "");
assert.equal(
  Realms.action(prepared, "prepare"),
  "Your kingdom is already prepared.",
);
Realms.tick(prepared, 120);
assert.equal(prepared.realm.event.type, "drought");
assert.equal(prepared.realm.event.protected, true);
assert.equal(prepared.realm.prepared, false);
Realms.tick(prepared, 31);
assert.equal(prepared.realm.event, null);
const hungry = newRealm();
hungry.pop = 8;
hungry.food = 0;
Realms.tick(hungry, 135);
assert.ok(hungry.pop < 8);
assert.ok(Realms.happiness(hungry) < 40);
assert.equal(hungry.growth, 0);
const fleet = wealthyRealm();
assert.equal(Realms.level(fleet), 2);
assert.equal(
  Realms.action(fleet, "colonize:cedar"),
  "Discover this island first.",
);
assert.equal(Realms.action(fleet, "explore"), "");
assert.equal(Realms.action(fleet, "explore"), "Scouts are already at sea.");
Realms.tick(fleet, 40);
assert.equal(fleet.realm.islands[0].discovered, true);
const priorWood = fleet.wood;
assert.equal(Realms.action(fleet, "colonize:cedar"), "");
assert.equal(fleet.wood, priorWood - 70);
assert.ok(Realms.rates(fleet).wood > 0.14);
assert.equal(
  Realms.action(fleet, "colonize:cedar"),
  "This island already has a colony.",
);
assert.equal(
  Realms.action(fleet, "pact:rose"),
  "Send envoys to reach 40 relations first.",
);
assert.equal(Realms.action(fleet, "envoy:rose"), "");
assert.equal(Realms.action(fleet, "envoy:rose"), "");
assert.equal(Realms.action(fleet, "pact:rose"), "");
assert.equal(fleet.realm.kingdoms[0].agreement, true);
const power = fleet.realm.kingdoms[0].power;
const gold = fleet.gold;
Realms.tick(fleet, 30);
assert.ok(fleet.realm.kingdoms[0].power > power);
assert.ok(fleet.gold > gold);
assert.ok(
  Realms.sections(fleet).every(
    (section) =>
      section.title &&
      section.text &&
      section.actions.every((action) => typeof action.disabled === "boolean"),
  ),
);
const legacy = Sim.create(7);
legacy.won = true;
Realms.init(legacy);
assert.equal(legacy.won, false);
assert.equal(legacy.beaconLit, true);
assert.equal(Realms.level(legacy), 3);
Realms.tick(legacy, 1);
assert.equal(legacy.elapsed, 1);
for (const corrupt of [
  { version: 1 },
  { ...JSON.parse(JSON.stringify(fleet.realm)), jobs: null },
  { ...JSON.parse(JSON.stringify(fleet.realm)), islands: [{ id: "cedar" }] },
  {
    ...JSON.parse(JSON.stringify(fleet.realm)),
    deliveries: [{ resource: "gold", amount: Infinity }],
  },
  { ...JSON.parse(JSON.stringify(fleet.realm)), clock: NaN },
  { ...JSON.parse(JSON.stringify(fleet.realm)), clock: 1e30 },
  { ...JSON.parse(JSON.stringify(fleet.realm)), cargoClock: 1e30 },
  {
    ...JSON.parse(JSON.stringify(fleet.realm)),
    scouting: { id: "missing", left: 20 },
  },
]) {
  const saved = Sim.create(19);
  saved.wood = 121;
  saved.tech.tools = true;
  saved.realm = corrupt;
  Realms.init(saved);
  assert.equal(saved.wood, 121, "Invalid extensions preserve core resources.");
  assert.equal(saved.tech.tools, true);
  assert.equal(saved.realm.islands.length, 3);
  assert.doesNotThrow(() => Realms.sections(saved));
  assert.doesNotThrow(() => Realms.tick(saved, 1));
}
const poor = newRealm();
poor.gold = 0;
const before = JSON.stringify(poor);
assert.equal(Realms.action(poor, "envoy:rose"), "Need more gold.");
assert.equal(JSON.stringify(poor), before);
assert.equal(Realms.action(poor, "bogus"), "Choose a kingdom action.");
console.log(
  "Realms checks passed: staffed production, delivered cargo, saved-state migration, fixed-step timing, disasters, shortages, diplomacy, discovery and colony payments.",
);
vm.runInContext(
  fs.readFileSync(path.join(__dirname, "..", "workers.js"), "utf8"),
  context,
);
const stormRun = newRealm();
Sim.build(stormRun, forest, "lumber");
Realms.init(stormRun);
stormRun.realm.event = { type: "storm", protected: false, left: 30 };
Realms.tick(stormRun, 8);
const cargo = stormRun.realm.deliveries[0];
for (let frame = 0; frame < 64; frame++) {
  const remaining = context.freightRemaining(
    cargo,
    stormRun.realm,
    stormRun.elapsed,
  );
  assert.ok(Math.abs(remaining - (1 - frame / 64)) < 1e-7);
  Realms.tick(stormRun, 1 / 8);
}
assert.ok(!stormRun.realm.deliveries.includes(cargo));
const fast = structuredClone(stormRun),
  normal = structuredClone(stormRun);
for (let i = 0; i < 80; i++) Realms.tick(fast, 4);
for (let i = 0; i < 320; i++) Realms.tick(normal, 1);
assert.equal(JSON.stringify(fast), JSON.stringify(normal));
