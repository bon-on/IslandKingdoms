// Building work takes time: nothing counts until it is finished, upgrades keep
// the old level running, and work survives saving and loading.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { Sim, Realms, Campaign } = Function(
  ["sim", "realms", "campaign"]
    .map((k) => fs.readFileSync(path.join(__dirname, "..", k + ".js"), "utf8"))
    .join("\n") + "\nreturn {Sim,Realms,Campaign}",
)();
function fresh() {
  const s = Campaign.start(5);
  Campaign.init(s);
  Realms.init(s);
  s.campaign.difficulty = "peace";
  Object.assign(s, { wood: 1e4, stone: 1e4, gold: 1e4, food: 1e4, bronze: 1e3, iron: 1e3 });
  return s;
}
const reload = (s) => {
  const copy = JSON.parse(JSON.stringify(s));
  assert.equal(Sim.validSave(copy), true);
  return copy;
};
const spot = (s, kind) => s.tiles.findIndex((t, i) => Sim.reason(s, i, kind) === "");
for (const kind of Object.keys(Sim.buildings)) assert.ok(Sim.workTime(fresh(), -1, kind) >= 10, kind + " takes time");

// A cottage gives no room until it is done, across a save and a reload.
let s = fresh();
const home = spot(s, "house");
const room = Sim.capacity(s);
assert.equal(Sim.build(s, home, "house"), "");
const wait = s.tiles[home].work.total;
assert.equal(Sim.reason(s, home, "farm"), "This tile is occupied.");
Realms.tick(s, wait - 1);
s = reload(s);
assert.equal(s.tiles[home].building, null);
assert.equal(Sim.capacity(s), room);
Realms.tick(s, 1);
assert.equal(s.tiles[home].building, "house");
assert.equal(s.tiles[home].work, undefined);
assert.equal(Sim.capacity(s), room + 4);
reload(s);

// A workshop offers no job until it is done; an upgrade never stops it.
const woods = spot(s, "lumber");
Sim.build(s, woods, "lumber");
Realms.tick(s, 1);
assert.equal(s.realm.jobs.lumber, 0);
Realms.tick(s, s.tiles[woods].work.total);
assert.equal(s.realm.jobs.lumber, 1);
const before = Realms.rates(s).wood;
assert.equal(Sim.upgrade(s, woods), "");
assert.match(Sim.upgradeReason(s, woods), /still at work/);
Realms.tick(s, 1);
assert.ok(Realms.rates(s).wood > before * 0.95, "works on at the old level");
assert.equal(Sim.levelOf(s.tiles[woods]), 1);
Realms.tick(s, 60);
assert.equal(Sim.levelOf(s.tiles[woods]), 2);

// Cancelling returns half of the materials and frees the tile.
const plot = spot(s, "farm");
const wood = s.wood;
Sim.build(s, plot, "farm");
assert.equal(Sim.remove(s, plot), "");
assert.equal(s.wood, wood - 10);
assert.equal(s.tiles[plot].work, undefined);
assert.equal(Sim.reason(s, plot, "farm"), "");

// The castle is work too: rank, land and age arrive together at the end.
s.pop = 7;
const land = s.tiles.length;
assert.equal(Sim.promote(s), "");
assert.match(Sim.promote(s), /still at work/);
Realms.tick(s, 10);
s = reload(s);
assert.equal(Sim.rankOf(s), 1);
assert.equal(s.tiles.length, land);
Realms.tick(s, 60);
assert.equal(Sim.rankOf(s), 2);
assert.ok(s.tiles.length > land && s.tech.tools);
reload(s);

// One harbor and one lighthouse, counting those still being built.
s.tech.sailing = s.tech.beacon = true;
s.trades = 3;
assert.equal(Sim.build(s, spot(s, "port"), "port"), "");
assert.equal(spot(s, "port"), -1);
const meadow = s.tiles.findIndex((t) => t.terrain === "grass" && !t.building && !t.work);
assert.match(Sim.reason(s, meadow, "port"), /still at work/);
assert.equal(Sim.trade(s, "coastal"), "Build a harbor first.");
assert.equal(Sim.build(s, spot(s, "lighthouse"), "lighthouse"), "");
assert.equal(spot(s, "lighthouse"), -1);
assert.ok(!s.beaconLit);
Realms.tick(s, 130);
assert.equal(s.beaconLit, true);
assert.equal(s.won, false, "the kingdom plays on");
reload(s);

// Broken work entries make a save invalid instead of breaking the game.
for (const work of [
  null, 5, { kind: "farm" }, { kind: "castle", left: 1, total: 2 }, { kind: "farm", left: 5, total: 2 },
  { kind: "farm", left: 0, total: 2 }, { kind: "quarry", left: 1, total: 2 }, { kind: "hall", left: 1, total: 2 },
]) {
  const bad = fresh();
  bad.tiles.find((t) => t.terrain === "grass" && !t.building).work = work;
  assert.equal(Sim.validSave(bad), false, JSON.stringify(work));
}
console.log("Construction checks passed");
