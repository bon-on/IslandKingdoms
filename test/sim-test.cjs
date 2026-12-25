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
assert.equal(Sim.locked(state, "sailing"), "Upgrade your castle to City first.");
assert.equal(Sim.reason(state, state.tiles.findIndex((t) => t.terrain === "rock"), "mine"), "Upgrade your castle to Town first.");
assert.equal(Sim.trade(state, "coastal"), "Build a harbor first.");
const hall = state.tiles.findIndex((tile) => tile.building === "hall");
assert.equal(Sim.remove(state, hall), "The castle cannot be removed.");
const forest = state.tiles.findIndex((tile) => tile.q === 1 && tile.r === 0);
assert.equal(Sim.build(state, forest, "farm"), "Requires grass.");
assert.equal(Sim.build(state, forest, "lumber"), "");
Sim.construct(state, Infinity);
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
console.log("Simulation checks passed.");
assert.equal(Sim.validSave(restored), true);
assert.equal(Sim.validSave({ tiles: [{ building: "hall" }], tech: {} }), false);
assert.equal(Sim.validSave({ ...restored, gold: null }), false);
assert.equal(
  Sim.validSave({ ...restored, voyage: { key: "unknown", left: 10 } }),
  false,
);
const kingdom = Sim.create(81);
assert.equal(Sim.speedLimit(kingdom), 1, "a Village plays at 1x");
kingdom.gold = 5000;
for (const target of [2, 4, 8]) assert.equal(Sim.unlockSpeed(kingdom, target), false);
kingdom.rank = 2;
assert.equal(Sim.speedLimit(kingdom), 2, "2x comes with the Town");
assert.equal(Sim.unlockSpeed(kingdom, 4), false, "4x waits for the City");
kingdom.rank = 3;
assert.equal(Sim.unlockSpeed(kingdom, 8), false);
kingdom.gold = 149;
assert.equal(Sim.unlockSpeed(kingdom, 4), false);
kingdom.gold = 550;
assert.equal(Sim.unlockSpeed(kingdom, 4), true);
assert.equal(Sim.unlockSpeed(kingdom, 4), false);
assert.equal(kingdom.gold, 400);
assert.equal(Sim.speedLimit(kingdom), 4);
assert.equal(Sim.unlockSpeed(kingdom, 8), false, "8x waits for the Capital");
kingdom.rank = 4;
assert.equal(Sim.unlockSpeed(kingdom, 8), true);
assert.equal(kingdom.gold, 0);
assert.equal(Sim.unlockSpeed(kingdom, 16), false);
assert.equal(Sim.speedLimit({ speedLimit: 8 }), 8, "a speed bought in an older save stays");
assert.equal(Sim.speedLimit({ speedLimit: 16 }), 1);
// Building upgrades: capped by castle rank, scale output and housing, persist.
const town = Sim.create(11);
Object.assign(town, { wood: 5000, stone: 5000, gold: 5000, food: 500, bronze: 500, iron: 500 });
const woods = town.tiles.findIndex((tile) => tile.q === 1 && tile.r === 0);
assert.equal(Sim.build(town, woods, "lumber"), "");
Sim.construct(town, Infinity);
const baseWood = Sim.rates(town).wood;
assert.equal(Sim.upgrade(town, woods), "");
Sim.construct(town, Infinity);
assert.equal(Sim.levelOf(town.tiles[woods]), 2);
assert.ok(Sim.rates(town).wood > baseWood);
assert.equal(Sim.upgradeReason(town, woods), "Upgrade your castle to Town for level 3.");
const hallIndex = town.tiles.findIndex((tile) => tile.building === "hall");
assert.equal(
  Sim.upgradeReason(town, hallIndex),
  "This building cannot be upgraded.",
);
const yard = town.tiles.findIndex((tile) => tile.q === -1 && tile.r === 0);
assert.equal(Sim.build(town, yard, "house"), "");
Sim.construct(town, Infinity);
const room = Sim.capacity(town);
assert.equal(Sim.upgrade(town, yard), "");
Sim.construct(town, Infinity);
assert.equal(Sim.capacity(town), room + 2);
assert.ok(Sim.validSave(JSON.parse(JSON.stringify(town))));
assert.equal(
  Sim.validSave({
    ...JSON.parse(JSON.stringify(town)),
    tiles: town.tiles.map((t, i) => (i === woods ? { ...t, level: 9 } : t)),
  }),
  false,
);
assert.equal(Sim.remove(town, woods), "");
assert.equal(town.tiles[woods].level, undefined);
const broke = Sim.create(11);
assert.equal(Sim.build(broke, woods, "lumber"), "");
Sim.construct(broke, Infinity);
broke.wood = broke.stone = broke.gold = 0;
const frozen = JSON.stringify(broke);
assert.match(Sim.upgrade(broke, woods), /^Need more/);
assert.equal(JSON.stringify(broke), frozen);
console.log("Upgrade checks passed.");
// The third returning voyage unlocks the lighthouse with no extra research.
const sailor = Sim.create(12);
sailor.tech.tools = sailor.tech.sailing = true;
sailor.trades = 2;
sailor.voyage = { key: "coastal", left: 1 };
assert.equal(sailor.tech.beacon, undefined);
Sim.tick(sailor, 2);
assert.equal(sailor.trades, 3);
assert.equal(sailor.tech.beacon, true);
assert.equal(Sim.validSave(JSON.parse(JSON.stringify(sailor))), true);
// Legacy saves with three voyages done get the beacon plans.
const legacy = (extra = {}) => Sim.migrate({ trades: 3, tech: { tools: true, sailing: true }, ...extra });
assert.equal(legacy().tech.beacon, true);
assert.equal(legacy().bronze, 0);
assert.equal(Sim.migrate({ trades: 1, tech: {} }).tech.beacon, undefined);
console.log("Beacon unlock checks passed.");

// Castle ranks: requirements, land growth, caps, bonuses and saves.
const realm = Sim.create(21);
Object.assign(realm, { wood: 9000, stone: 9000, gold: 9000, food: 900, bronze: 900, iron: 900 });
assert.equal(Sim.rankOf(realm), 1);
assert.equal(Sim.rankReason(realm), "Need 7 villagers.");
realm.pop = 7;
const land = realm.tiles.length;
const roomBefore = Sim.capacity(realm);
const firstTiles = JSON.stringify(realm.tiles);
assert.equal(Sim.promote(realm), "");
Sim.construct(realm, Infinity);
assert.equal(realm.rank, 2);
assert.equal(realm.tech.tools, true, "a Town begins the Bronze Age");
assert.equal(realm.tech.sailing, undefined);
assert.ok(realm.tiles.length > land, "rank-up adds land");
assert.equal(JSON.stringify(realm.tiles.slice(0, land)), firstTiles);
assert.equal(Sim.capacity(realm), roomBefore + 3);
assert.equal(Sim.levelCap(realm), 3);
assert.ok(realm.wood < 9000 && realm.gold < 9000);
// Same seed and rank always give the same coastline.
const twin = Sim.create(21);
Object.assign(twin, { wood: 9000, stone: 9000, gold: 9000, bronze: 900, iron: 900, pop: 7 });
Sim.promote(twin);
Sim.construct(twin, Infinity);
assert.equal(JSON.stringify(twin.tiles), JSON.stringify(realm.tiles));
assert.equal(Sim.validSave(JSON.parse(JSON.stringify(realm))), true);
assert.equal(Sim.validSave({ ...JSON.parse(JSON.stringify(realm)), rank: 1 }), false);
assert.equal(Sim.validSave({ ...JSON.parse(JSON.stringify(realm)), rank: 9 }), false);
// New land is buildable and new tiles sit on the ring at radius 4.
const fresh = realm.tiles.slice(land);
assert.ok(fresh.every((t) => Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r)) === 4));
// Level 3 unlocks at Town; output gets the rank bonus.
const shop = realm.tiles.findIndex((t) => t.q === 1 && t.r === 0);
assert.equal(Sim.build(realm, shop, "lumber"), "");
Sim.construct(realm, Infinity);
for (let i = 0; i < 2; i++) {
  assert.equal(Sim.upgrade(realm, shop), "");
  Sim.construct(realm, Infinity);
}
assert.equal(Sim.levelOf(realm.tiles[shop]), 3);
assert.equal(Sim.upgradeReason(realm, shop), "Upgrade your castle to City for level 4.");
assert.equal(Sim.validSave(JSON.parse(JSON.stringify(realm))), true);
realm.pop = 14;
assert.equal(Sim.promote(realm), "");
Sim.construct(realm, Infinity);
assert.equal(realm.tech.sailing, true, "a City opens the sea");
assert.equal(realm.tech.iron, undefined);
assert.equal(Sim.rankReason(realm), "Light the lighthouse first.");
assert.equal(Sim.rankBonus(realm), 1.2);
const tooHigh = JSON.parse(JSON.stringify(realm));
tooHigh.rank = 2;
tooHigh.tiles = Sim.create(21).tiles; // land must match the rank
assert.equal(Sim.validSave(tooHigh), false);
// Saves keep levels above today's cap (caps were lowered), never above 5.
const capped = JSON.parse(JSON.stringify(realm));
capped.tiles[shop].level = 5;
assert.equal(Sim.validSave(capped), true);
capped.tiles[shop].level = 6;
assert.equal(Sim.validSave(capped), false);
const hallLevel = JSON.parse(JSON.stringify(realm));
hallLevel.tiles[hallLevel.tiles.findIndex((t) => t.building === "hall")].level = 2;
assert.equal(Sim.validSave(hallLevel), false);
// Rank 4 saves round-trip across many seeds.
for (let seed = 1; seed <= 40; seed++) {
  const k = Sim.create(seed);
  Object.assign(k, { wood: 1e5, stone: 1e5, gold: 1e5, bronze: 1e5, iron: 1e5, pop: 50 });
  k.tiles.find((t) => !t.building && t.terrain === "grass").building = "lighthouse";
  for (let r = 0; r < 5; r++) {
    assert.equal(Sim.promote(k), "");
    Sim.construct(k, Infinity);
  }
  assert.equal(Sim.rankOf(k), 6);
  assert.ok(k.tech.tools && k.tech.sailing && k.tech.iron, "every age granted on the way");
  assert.equal(Sim.promote(k), "Your castle already rules an empire.");
  assert.equal(Sim.validSave(JSON.parse(JSON.stringify(k))), true);
}
// Golden fingerprints: Town/City/Capital land must never change, or saved
// kingdoms would fail validation and be replaced by a new game.
const golden = { 1: "d0e1cacb89fd7ac5:84", 42: "adf3c32454770a19:67", 1234: "b0df331d58b8fd92:70" };
for (const [seed, print] of Object.entries(golden)) {
  const k = Sim.create(Number(seed));
  Object.assign(k, { wood: 1e6, stone: 1e6, gold: 1e6, bronze: 1e6, iron: 1e6, pop: 99, tech: { tools: true, sailing: true, iron: true } });
  k.tiles[5].building = "lighthouse";
  for (let i = 0; i < 3; i++) {
    Sim.promote(k);
    Sim.construct(k, Infinity);
  }
  const hash = require("node:crypto")
    .createHash("sha256")
    .update(JSON.stringify(k.tiles.map((t) => [t.q, t.r, t.terrain])))
    .digest("hex")
    .slice(0, 16);
  assert.equal(hash + ":" + k.tiles.length, print, "rank 4 land for seed " + seed);
}
console.log("Castle rank checks passed.");

// Saves from the Steel/Gunpowder era still load: retired buildings become
// their nearest survivor and retired stores and ages are dropped.
{
  const old = Sim.create(31);
  Object.assign(old, { rank: 1, coal: 40, steel: 12, gunpowder: 3, tech: { tools: true, steel: true } });
  const rock = old.tiles.findIndex((t) => t.terrain === "rock" && !t.building);
  const grass = old.tiles.findIndex((t) => t.terrain === "grass" && !t.building);
  old.tiles[rock].building = "coalpit";
  old.tiles[rock].level = 2;
  old.tiles[grass].building = "steelworks";
  const loaded = JSON.parse(JSON.stringify(old));
  assert.equal(Sim.validSave(loaded), true);
  Sim.migrate(loaded);
  assert.equal(loaded.tiles[rock].building, "mine");
  assert.equal(loaded.tiles[rock].level, 2);
  assert.equal(loaded.tiles[grass].building, "bloomery");
  assert.equal(loaded.steel, undefined);
  assert.equal(loaded.tech.steel, undefined);
  assert.equal(loaded.tech.tools, true, "an age learned early stays");
  assert.equal(Sim.validSave(loaded), true);
  // A City save without the sailing flag gets its ages on load.
  const city = Sim.create(32);
  Object.assign(city, { rank: 3, tiles: (() => { const k = Sim.create(32); Object.assign(k, { wood: 1e5, stone: 1e5, gold: 1e5, bronze: 1e5, pop: 50 }); for (let i = 0; i < 2; i++) { Sim.promote(k); Sim.construct(k, Infinity); } return k.tiles; })(), tech: {} });
  Sim.migrate(city);
  assert.ok(city.tech.tools && city.tech.sailing && !city.tech.iron);
}
console.log("Legacy save checks passed.");
