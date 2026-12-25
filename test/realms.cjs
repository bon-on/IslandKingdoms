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
  // Bronze Age and the sea, as a City would have them (land stays a village).
  s.tech.tools = s.tech.sailing = true;
  const coast = s.tiles.findIndex((tile) => tile.q === -1 && tile.r === -1);
  const road = s.tiles.findIndex((tile) => tile.q === -1 && tile.r === 0);
  assert.equal(Sim.build(s, road, "house"), "");
  Sim.construct(s, Infinity);
  assert.equal(Sim.build(s, coast, "port"), "");
  Sim.construct(s, Infinity);
  return s;
}
const s = newRealm();
assert.equal(Realms.level(s), 0);
assert.equal(Realms.happiness(s), 75);
const forest = s.tiles.findIndex((tile) => tile.q === 1 && tile.r === 0);
assert.equal(Sim.build(s, forest, "lumber"), "");
Sim.construct(s, Infinity);
Realms.init(s);
assert.equal(s.realm.jobs.lumber, 1);
const startingWood = s.wood;
Realms.tick(s, 1);
assert.ok(
  Math.abs(s.wood - startingWood - 0.14 * Sim.pace) < 1e-8,
  "Workshop output must remain in freight before delivery.",
);
assert.ok(s.realm.pending[forest + ":wood"] > 0);
Realms.tick(s, 7);
assert.ok(s.realm.deliveries.some((cargo) => cargo.resource === "wood"));
Realms.tick(s, 3);
assert.ok(
  Math.abs(s.wood - startingWood - 11 * 0.14 * Sim.pace) < 1e-8,
  "Cargo is still in transit at second eleven.",
);
Realms.tick(s, 1);
assert.ok(
  s.wood > startingWood + 12 * 0.14 * Sim.pace,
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
Realms.tick(prepared, 180);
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
assert.equal(Realms.action(fleet, "explore"), "Upgrade your castle to Kingdom first.");
assert.equal(Realms.action(fleet, "pact:rose"), "Upgrade your castle to Kingdom first.");
fleet.rank = 5; // islands, pacts and conquest belong to a Kingdom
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
Sim.construct(stormRun, Infinity);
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

// Upgraded workplaces are staffed first.
const crew = newRealm();
Object.assign(crew, { wood: 3000, stone: 3000, gold: 3000, food: 300, pop: 1 });
crew.tech.tools = true;
const woodlands = crew.tiles
  .map((tile, i) => i)
  .filter((i) => crew.tiles[i].terrain === "forest" && !Sim.reason(crew, i, "lumber"));
assert.equal(Sim.build(crew, woodlands[0], "lumber"), "");
Sim.construct(crew, Infinity);
const second = crew.tiles.findIndex(
  (tile, i) => i > woodlands[0] && !Sim.reason(crew, i, "lumber"),
);
assert.ok(second > woodlands[0]);
assert.equal(Sim.build(crew, second, "lumber"), "");
Sim.construct(crew, Infinity);
Realms.init(crew);
assert.equal(crew.realm.jobs.lumber, 1);
const oneCrew = Realms.rates(crew).wood;
assert.equal(Sim.upgrade(crew, second), "");
Sim.construct(crew, Infinity);
assert.ok(Realms.rates(crew).wood > oneCrew + 1e-6);
console.log("Staffing order checks passed.");

// Bronze and Iron Age chains: mines dig ore, converters burn inputs.
const smith = newRealm();
Object.assign(smith, { wood: 500, stone: 500, gold: 500, food: 500, pop: 10 });
const rockIndex = smith.tiles.findIndex((t) => t.q === 0 && t.r === 1); // rock beside the castle
assert.equal(Sim.build(smith, rockIndex, "mine"), "Upgrade your castle to Town first.");
smith.tech.tools = true;
assert.equal(Sim.build(smith, rockIndex, "mine"), "");
Sim.construct(smith, Infinity);
const spot = smith.tiles.findIndex((t, i) => !t.building && t.terrain === "grass" && Sim.reason(smith, i, "foundry") === "");
assert.equal(Sim.build(smith, spot, "foundry"), "");
Sim.construct(smith, Infinity);
Realms.init(smith);
smith.realm.jobs.mine = 1;
smith.realm.jobs.foundry = 1;
const smithRates = Realms.rates(smith);
assert.ok(smithRates.bronze > 0, "foundry makes bronze");
assert.ok(Realms.rates(smith).ore < 0.16, "foundry burns ore");
// With no ore in stock and no miner, the foundry idles and burns nothing.
smith.realm.jobs.mine = 0;
smith.ore = 0;
const woodBefore = smith.wood;
Realms.tick(smith, 20);
assert.equal(smith.bronze, 0);
assert.ok(smith.wood >= woodBefore, "an idle foundry burns no timber");
// With ore it produces bronze that reaches the castle by cart.
smith.ore = 50;
Realms.tick(smith, 30);
assert.ok(smith.bronze > 0, "bronze delivered");
assert.ok(smith.ore < 50, "ore consumed");
assert.equal(Sim.build(smith, smith.tiles.findIndex((t, i) => Sim.reason(smith, i, "bloomery") !== "This tile is occupied." && !t.building && t.terrain === "grass"), "bloomery"), "Upgrade your castle to Capital first.");
// Saves without the new workplaces or resources still load.
const old = JSON.parse(JSON.stringify(newRealm()));
for (const key of ["mine", "foundry", "bloomery"]) {
  delete old.realm.jobs[key];
  delete old.realm.jobSlots[key];
}
delete old.ore;
delete old.bronze;
delete old.iron;
assert.equal(Sim.validSave(old), true);
old.realm.message = "kept";
Realms.init(old);
assert.equal(old.realm.message, "kept", "realm survives without new job keys");
console.log("Era chain checks passed.");

// War: recruiting, raids and conquest.
const war = newRealm();
Object.assign(war, { wood: 5000, stone: 5000, gold: 5000, food: 5000, bronze: 500, iron: 500, pop: 20 });
war.tech.tools = war.tech.sailing = true;
Realms.init(war);
assert.equal(Realms.action(war, "recruit:spear"), "Build barracks first.");
const yard2 = war.tiles.findIndex((t, i) => Sim.reason(war, i, "barracks") === "");
assert.equal(Sim.build(war, yard2, "barracks"), "");
Sim.construct(war, Infinity);
assert.equal(Realms.action(war, "recruit:sword"), "Upgrade your castle to Capital first.");
for (let i = 0; i < 6; i++) assert.equal(Realms.action(war, "recruit:spear"), "");
assert.equal(war.pop, 14, "soldiers come from the villagers");
assert.equal(Realms.action(war, "recruit:spear"), "Your barracks are full. Build or upgrade barracks.");
assert.equal(Realms.armyPower(war), 6);
// Upkeep shows in the rates and is paid over time.
assert.ok(Realms.rates(war).gold < Realms.rates({ ...war, realm: { ...war.realm, army: { spear: 0, sword: 0 } } }).gold);
// No raids below City rank.
war.realm.nextRaid = undefined;
Realms.tick(war, 600);
assert.equal(war.realm.raid, null);
assert.equal(war.realm.nextRaid, undefined);
// Raids start at City rank against the strongest hostile kingdom.
war.rank = 3;
war.tiles = Sim.create(42).tiles; // land check is not needed for the realm logic
war.tiles[yard2].building = "barracks";
Realms.tick(war, 1);
assert.ok(war.realm.nextRaid > war.elapsed + 400, "the first raid comes seven minutes after reaching City");
war.realm.nextRaid = war.elapsed;
Realms.tick(war, 1);
assert.ok(war.realm.raid, "a raid is announced");
const raider = war.realm.kingdoms.find((k) => k.id === war.realm.raid.id);
assert.equal(raider.power, Math.max(...war.realm.kingdoms.map((k) => k.power)), "the strongest hostile kingdom raids");
assert.ok(war.realm.raid.strength <= 3 * 3 + 2, "the first raid at City is small");
const stores = war.wood;
war.realm.raid.strength = 1; // weak raiders
Realms.tick(war, 26);
assert.equal(war.realm.lastRaid.won, true);
assert.ok(war.wood >= stores - 1, "a repelled raid takes nothing");
war.realm.nextRaid = war.elapsed;
Realms.tick(war, 1);
war.realm.raid.strength = 999; // overwhelming raiders
const woodBefore2 = war.wood;
Realms.tick(war, 26);
assert.equal(war.realm.lastRaid.won, false);
assert.ok(war.wood < woodBefore2 * 0.85, "a lost raid plunders stores");
// Pact partners never raid and cannot be attacked.
for (const k of war.realm.kingdoms) k.agreement = true;
war.realm.nextRaid = war.elapsed;
Realms.tick(war, 2);
assert.equal(war.realm.raid, null);
assert.equal(Realms.action(war, "attack:rose"), "You have a trade pact with Rosehaven.");
// A raid called off when its kingdom signs a pact during the warning.
const ironK = war.realm.kingdoms.find((k) => k.id === "iron");
ironK.agreement = false;
ironK.relation = -10;
war.realm.nextRaid = war.elapsed;
Realms.tick(war, 1);
assert.equal(war.realm.raid.id, "iron");
ironK.agreement = true;
const woodCalm = war.wood;
Realms.tick(war, 26);
assert.equal(war.realm.raid, null);
assert.ok(war.wood >= woodCalm - 1, "an allied kingdom does not plunder");
// Kingdom power is capped by your rank, so old long saves stay winnable.
ironK.power = 500;
Realms.tick(war, 1);
assert.equal(ironK.power, 12 + 8 * 3);
// Conquest needs a harbor; then a strong army defeats a weak kingdom.
const rose = war.realm.kingdoms.find((k) => k.id === "rose");
rose.agreement = false;
war.realm.army = { spear: 40, sword: 0 };
assert.equal(Realms.action(war, "attack:rose"), "Upgrade your castle to Kingdom first.");
war.rank = 5;
assert.equal(Realms.action(war, "attack:rose"), "Your army needs a harbor to sail to war.");
war.tech.sailing = true;
const dock = war.tiles.findIndex((t, i) => Sim.reason(war, i, "port") === "");
assert.equal(Sim.build(war, dock, "port"), "");
Sim.construct(war, Infinity);
war.realm.army = { spear: 0, sword: 0 };
assert.equal(Realms.action(war, "attack:rose"), "Recruit soldiers first.");
war.realm.army = { spear: 40, sword: 0 };
rose.power = 10;
assert.equal(Realms.action(war, "attack:rose"), "");
assert.equal(rose.conquered, true);
assert.ok(war.realm.army.spear < 40, "victory costs soldiers");
assert.ok(Realms.rates(war).food > Realms.rates({ ...war, realm: { ...war.realm, kingdoms: war.realm.kingdoms.map((k) => ({ ...k, conquered: false })) } }).food);
assert.equal(Realms.action(war, "attack:rose"), "Rosehaven already serves your crown.");
// Defeat: a weak army loses most of its soldiers.
const sun = war.realm.kingdoms.find((k) => k.id === "sun");
sun.agreement = false;
sun.power = 500;
war.realm.army = { spear: 10, sword: 0 };
assert.equal(Realms.action(war, "attack:sun"), "");
assert.ok(!sun.conquered);
assert.equal(war.realm.army.spear, 4);
// War state survives a save round-trip.
const saved = JSON.parse(JSON.stringify(war));
saved.realm.message = "kept";
Realms.init(saved);
assert.equal(saved.realm.message, "kept");
assert.equal(saved.realm.kingdoms.find((k) => k.id === "rose").conquered, true);
// Conquered kingdoms never raid.
for (const k of war.realm.kingdoms) {
  k.agreement = false;
  k.relation = -20;
  k.conquered = true;
}
war.realm.nextRaid = war.elapsed;
Realms.tick(war, 2);
assert.equal(war.realm.raid, null);
// Attacking is blocked while a raid is under way.
war.realm.kingdoms[2].conquered = false;
war.realm.raid = { id: "sun", left: 10, strength: 1 };
assert.equal(Realms.action(war, "attack:sun"), "Defend your lands first.");
war.realm.raid = null;
// Unfed soldiers desert.
war.food = 0;
war.gold = 0;
const troopsBefore = Realms.soldiers(war);
Realms.tick(war, 21);
assert.ok(Realms.soldiers(war) < troopsBefore, "hungry soldiers desert");
console.log("War checks passed.");

// Trade: moving prices, lots, routes and contracts.
const shop = newRealm();
Object.assign(shop, { wood: 1000, stone: 1000, gold: 1000, food: 1000, pop: 12 });
const roseK = shop.realm.kingdoms.find((k) => k.id === "rose");
const ironK2 = shop.realm.kingdoms.find((k) => k.id === "iron");
assert.equal(Realms.action(shop, "sell:rose:stone"), "Build a harbor to trade overseas.");
shop.tech.tools = shop.tech.sailing = true;
// Place a harbor directly on a shore meadow (placement rules are tested elsewhere).
shop.tiles.find((t) => !t.building && t.terrain === "grass" && Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r)) === 3).building = "port";
// Rosehaven pays more for stone than for food; Iron Coast sells ore cheap.
// (Averaged over a full seasonal cycle, since prices drift ±20%.)
const seasonAverage = (k, good, side) => {
  const elapsed = shop.elapsed;
  let sum = 0;
  for (let t = 0; t < 1885; t += 5) {
    shop.elapsed = t;
    sum += Realms.price(shop, k, good)[side] / Realms.price(shop, k, good).base;
  }
  shop.elapsed = elapsed;
  return sum;
};
assert.ok(seasonAverage(roseK, "stone", "sell") > seasonAverage(roseK, "food", "sell"));
assert.ok(seasonAverage(ironK2, "ore", "buy") < seasonAverage(roseK, "ore", "buy"));
// Selling pays gold and pushes the price down; it recovers over time.
const quote = Realms.price(shop, roseK, "stone").sell;
const goldBefore = shop.gold;
const lotQuote = Realms.quote(shop, roseK, "stone").sell;
assert.equal(Realms.action(shop, "sell:rose:stone"), "");
assert.equal(shop.stone, 990);
assert.equal(shop.gold, goldBefore + lotQuote);
assert.ok(Realms.price(shop, roseK, "stone").sell < quote);
shop.realm.market.rose.stone = 0.08;
Realms.tick(shop, 60);
assert.ok(shop.realm.market.rose.stone < 0.08, "prices recover");
// Buying costs more than selling earns.
const q2 = Realms.price(shop, ironK2, "ore");
assert.ok(q2.buy > q2.sell);
assert.equal(Realms.action(shop, "buy:iron:ore"), "");
assert.equal(shop.ore, 10);
// Era goods stay off the market until their age.
assert.equal(Realms.action(shop, "buy:iron:iron"), "Your people do not know iron yet.");
// Hostile kingdoms refuse trade.
ironK2.relation = -15;
assert.equal(Realms.action(shop, "sell:iron:wood"), "Iron Coast refuses to trade until relations recover above -10.");
// Export routes were retired; the action no longer exists.
assert.equal(Realms.action(shop, "route:rose:wood"), "Choose a kingdom action.");
// Contracts appear, can be filled for gold and relations, or expire.
shop.realm.nextContract = shop.elapsed;
Realms.tick(shop, 1);
const contract = shop.realm.contract;
assert.ok(contract, "a contract is offered");
const asker = shop.realm.kingdoms.find((k) => k.id === contract.id);
const rel = asker.relation;
shop[contract.good] = contract.amount + 5;
const g0 = shop.gold;
assert.equal(Realms.action(shop, "deliver"), "");
assert.equal(shop.gold, g0 + contract.reward);
assert.equal(asker.relation, Math.min(100, rel + 10));
assert.equal(shop.realm.contracts, 1);
shop.realm.nextContract = shop.elapsed;
Realms.tick(shop, 1);
const expiring = shop.realm.kingdoms.find((k) => k.id === shop.realm.contract.id);
expiring.relation = 50;
Realms.tick(shop, 181);
assert.equal(shop.realm.contract, null);
assert.ok(shop.realm.message.includes("expired"));
assert.ok(expiring.relation <= 45 && expiring.relation > 44, "a missed contract costs 5 relations");
// Conquered kingdoms post no contracts; conquest cancels their open one.
for (const k of shop.realm.kingdoms) k.conquered = true;
shop.realm.contract = null;
shop.realm.nextContract = shop.elapsed;
Realms.tick(shop, 1);
assert.equal(shop.realm.contract, null);
// No contracts before a harbor.
const dry = newRealm();
dry.realm.nextContract = 0;
Realms.tick(dry, 300);
assert.ok(!dry.realm.contract);
assert.equal(dry.realm.nextContract, 0);
// Trade state survives a save round-trip.
const kept = JSON.parse(JSON.stringify(shop));
kept.realm.message = "kept";
Realms.init(kept);
assert.equal(kept.realm.message, "kept");
// No money pump: buying then selling the same lot never gains gold, even with
// a vassal's best prices, for every good and kingdom.
const pump = newRealm();
Object.assign(pump, { gold: 100000, wood: 0, stone: 0, food: 0, ore: 0, bronze: 0, iron: 0, pop: 12 });
pump.tech.tools = pump.tech.sailing = pump.tech.iron = true;
pump.tiles.find((t) => !t.building && t.terrain === "grass" && Math.max(Math.abs(t.q), Math.abs(t.r), Math.abs(t.q + t.r)) === 3).building = "port";
Realms.init(pump);
for (const vassal of [false, true])
  for (const k of pump.realm.kingdoms) {
    k.conquered = vassal;
    k.relation = 50;
    for (const good of Realms.goods) {
      const start = pump.gold;
      for (let i = 0; i < 20; i++) {
        assert.equal(Realms.action(pump, "buy:" + k.id + ":" + good), "");
        assert.equal(Realms.action(pump, "sell:" + k.id + ":" + good), "");
      }
      assert.ok(pump.gold <= start, "no profit from " + good + " at " + k.id + (vassal ? " (vassal)" : ""));
    }
  }
// Nor does buying several lots first, which raises the price, and then cycling:
// neither the cycle nor selling everything back may profit.
for (const favour of ["none", "agreement", "conquered"])
  for (const k of pump.realm.kingdoms)
    for (const good of Realms.goods)
      for (const lots of [1, 2, 4, 6]) {
        k.agreement = favour === "agreement";
        k.conquered = favour === "conquered";
        pump.realm.market = {};
        pump[good] = 0;
        const label = [good, k.id, favour, lots].join(" ");
        const act = (type) => assert.equal(Realms.action(pump, type + ":" + k.id + ":" + good), "");
        const start = pump.gold;
        for (let i = 0; i < lots; i++) act("buy");
        const held = pump.gold;
        for (let i = 0; i < 20; i++) {
          act("buy");
          act("sell");
        }
        assert.ok(pump.gold <= held, "cycle profit: " + label);
        for (let i = 0; i < lots; i++) act("sell");
        assert.ok(pump.gold <= start, "round-trip profit: " + label);
      }
for (const k of pump.realm.kingdoms) k.agreement = k.conquered = false;
// Carrying goods between kingdoms earns only a modest margin: buying 10 lots
// in the cheapest market and selling them in the dearest gains < 25%.
for (const good of Realms.goods) {
  for (const k of pump.realm.kingdoms) k.conquered = false;
  pump.realm.market = {};
  const start = pump.gold;
  const cheap = pump.realm.kingdoms.reduce((a, b) => (Realms.price(pump, a, good).buy < Realms.price(pump, b, good).buy ? a : b));
  const dear = pump.realm.kingdoms.reduce((a, b) => (Realms.price(pump, a, good).sell > Realms.price(pump, b, good).sell ? a : b));
  let spent = 0;
  for (let i = 0; i < 10; i++) {
    const g = pump.gold;
    Realms.action(pump, "buy:" + cheap.id + ":" + good);
    spent += g - pump.gold;
  }
  for (let i = 0; i < 10; i++) Realms.action(pump, "sell:" + dear.id + ":" + good);
  assert.ok(pump.gold - start < spent * 0.25, "arbitrage margin for " + good);
}
console.log("Trade checks passed.");

// Schools, temples, watchtowers and barracks.
const late = newRealm();
Object.assign(late, { wood: 9000, stone: 9000, gold: 9000, food: 9000, ore: 500, bronze: 500, iron: 500, pop: 20 });
late.tech.tools = late.tech.sailing = late.tech.iron = true;
Realms.init(late);
const grassAt = () => late.tiles.findIndex((t, i) => !t.building && t.terrain === "grass" && Sim.reason(late, i, "school") === "");
// Schools discount castle costs, capped at 40%.
const fullCity = Sim.rankCost(late, 3).gold;
assert.equal(Sim.build(late, grassAt(), "school"), "");
Sim.construct(late, Infinity);
assert.equal(Sim.discount(late), 0.08);
assert.equal(Sim.rankCost(late, 3).gold, Math.ceil(fullCity * 0.92));
// Temples raise the happiness target.
assert.equal(Sim.faith(late), 0);
assert.equal(Sim.build(late, grassAt(), "temple"), "");
Sim.construct(late, Infinity);
assert.equal(Sim.faith(late), 5);
// Watchtowers add defence, but never more than the army's own power.
const baseDefence = Realms.defense(late);
const towerAt = grassAt();
assert.equal(Sim.build(late, towerAt, "tower"), "");
Sim.construct(late, Infinity);
assert.equal(Sim.fortification(late), 3);
assert.equal(Realms.defense(late), baseDefence, "a tower without soldiers adds nothing");
const camp = grassAt();
assert.equal(Sim.build(late, camp, "barracks"), "");
Sim.construct(late, Infinity);
assert.equal(Realms.action(late, "recruit:sword"), "");
assert.equal(Realms.armyPower(late), 2.5);
assert.equal(Realms.defense(late), 2.5 + 3 * Sim.rankOf(late) + 2.5, "towers back a garrison up to its power");
assert.equal(Realms.action(late, "recruit:knight"), "Choose a unit.");
assert.equal(Sim.validSave(JSON.parse(JSON.stringify(late))), true);
// Schools: the best school counts, capped at 40%, and it discounts upgrades and ranks.
const campus = newRealm();
Object.assign(campus, { wood: 1e5, stone: 1e5, gold: 1e5, bronze: 1e4, iron: 1e4, pop: 60 });
campus.tech.tools = campus.tech.sailing = campus.tech.iron = true;
const spotFor = () => campus.tiles.findIndex((t, i) => Sim.reason(campus, i, "school") === "");
const fullRank = Sim.rankCost(campus, 2).wood;
const s1 = spotFor();
assert.equal(Sim.build(campus, s1, "school"), "");
Sim.construct(campus, Infinity);
assert.equal(Sim.build(campus, spotFor(), "school"), "");
Sim.construct(campus, Infinity);
assert.equal(Sim.discount(campus), 0.08, "a second Lv1 school adds nothing");
campus.rank = 4; // allow Lv5 (land is not validated in this check)
for (let i = 0; i < 4; i++) {
  assert.equal(Sim.upgrade(campus, s1), "");
  Sim.construct(campus, Infinity);
}
assert.equal(Sim.levelOf(campus.tiles[s1]), 5);
assert.equal(Sim.discount(campus), 0.4);
assert.equal(Sim.rankCost(campus, 2).wood, Math.ceil(fullRank * 0.6));
const farmAt = campus.tiles.findIndex((t, i) => Sim.reason(campus, i, "farm") === "");
assert.equal(Sim.build(campus, farmAt, "farm"), "");
Sim.construct(campus, Infinity);
assert.equal(Sim.upgradeCost(campus, farmAt).wood, Math.ceil(30 * 0.6));
// Temples cannot comfort the starving.
campus.tiles[spotFor()].building = "temple";
Realms.init(campus);
campus.food = 0;
Realms.tick(campus, 400);
assert.ok(campus.realm.happiness < 40, "hunger still shows in happiness");
// The Empire needs iron and a large population.
const crown = Sim.create(3);
Object.assign(crown, { wood: 1e5, stone: 1e5, gold: 1e5, bronze: 1e5, iron: 0, pop: 40, rank: 5 });
crown.tiles = Sim.create(3).tiles; // rank checks only read stores here
assert.equal(Sim.rankReason(crown), "Need 45 villagers.");
crown.pop = 45;
assert.equal(Sim.rankReason(crown), "Need more iron.");
console.log("Civic checks passed.");

// Achievements: earned once, kept, and their perks feed output, costs,
// defence and happiness.
{
  const s = newRealm();
  assert.equal(Sim.earn(s).length, 0);
  const base = { output: Sim.rankBonus(s), cut: Sim.costCut(s), defence: Realms.defense(s) };
  s.realm.raidsRepelled = 3;
  s.trades = 10;
  assert.deepEqual([...Sim.earn(s).map((f) => f.id)], ["seafarer", "shield"]);
  assert.equal(Sim.earn(s).length, 0, "earned only once");
  s.realm.raidsRepelled = 0;
  assert.equal(Realms.defense(s), base.defence, "defence perk needs soldiers");
  s.realm.army = { spear: 10 };
  assert.equal(Realms.defense(s), base.defence + 10 + 5, "kept after the count drops");
  s.realm.army = { spear: 2 };
  assert.equal(Realms.defense(s), base.defence + 2 + 2, "never more than the army");
  s.realm.army = {};
  assert.ok(Math.abs(Sim.costCut(s) - base.cut - 0.02) < 1e-9);
  s.feats.push("builder");
  assert.ok(Math.abs(Sim.rankBonus(s) - base.output - 0.02) < 1e-9);
  // Costs never fall below half, whatever the perks.
  s.feats = Sim.feats.map((f) => f.id);
  assert.ok(Sim.costCut(s) <= 0.5);
  // Saves: unknown ids are dropped on load, malformed lists are refused.
  s.feats = ["shield", "retired", "shield"];
  Sim.migrate(s);
  assert.deepEqual([...s.feats], ["shield"]);
  assert.equal(Sim.validSave({ ...Sim.create(42), feats: [1] }), false);
  assert.equal(Sim.validSave({ ...Sim.create(42), feats: ["shield"] }), true);
  for (const feat of Sim.feats) assert.ok(feat.need > 0 && Object.keys(feat.perk).length, feat.id);
}

// A staffed foundry without ore reports the shortage; with ore it works.
{
  const s = newRealm();
  Object.assign(s, { wood: 500, stone: 500, gold: 500, food: 500, pop: 6, ore: 0 });
  s.tech.tools = true;
  const spot = (terrain, kind) =>
    s.tiles.findIndex((t, n) => t.terrain === terrain && !t.building && Sim.reason(s, n, kind) === "");
  const foundry = spot("grass", "foundry");
  assert.equal(Sim.build(s, foundry, "foundry"), "");
  Sim.construct(s, Infinity);
  Realms.tick(s, 1);
  assert.equal(s.realm.jobs.foundry, 1);
  assert.deepEqual([...Realms.supply(s)[foundry].short], ["ore"]);
  assert.equal(Realms.supply(s)[foundry].share, 0);
  s.ore = 50;
  assert.deepEqual([...Realms.supply(s)[foundry].short], []);
}
// Two converters short of the same ore share what the mines supply.
{
  const s = newRealm();
  Object.assign(s, { wood: 1e4, stone: 1e4, gold: 1e4, food: 1e4, pop: 20, ore: 0, bronze: 1e4 });
  s.tech = { tools: true, sailing: true, iron: true };
  const spot = (kind) => s.tiles.findIndex((t, n) => Sim.reason(s, n, kind) === "");
  const foundry = spot("foundry");
  assert.equal(Sim.build(s, foundry, "foundry"), "");
  Sim.construct(s, Infinity);
  const bloom = spot("bloomery");
  assert.equal(Sim.build(s, bloom, "bloomery"), "");
  Sim.construct(s, Infinity);
  Realms.tick(s, 1);
  s.ore = 0;
  const flows = Realms.supply(s);
  assert.deepEqual([...flows[foundry].short], ["ore"]);
  assert.deepEqual([...flows[bloom].short], ["ore"]);
  assert.equal(flows[foundry].share, 0);
  // Happiness perks lift the target, but not while people starve.
  const calm = newRealm();
  const plain = newRealm();
  calm.feats = ["crowd", "diplomat", "weathered"];
  for (let i = 0; i < 300; i++) {
    Realms.tick(calm, 1);
    Realms.tick(plain, 1);
  }
  assert.ok(Realms.happiness(calm) > Realms.happiness(plain));
}
console.log("Achievement and supply checks passed.");

// A realm saved in the Steel/Gunpowder era keeps its diplomacy, islands and
// army: retired units become swordsmen, retired goods and routes vanish.
{
  const s = newRealm();
  s.realm.kingdoms[0].relation = 55;
  s.realm.kingdoms[1].conquered = true;
  s.realm.islands[0].discovered = s.realm.islands[0].colonized = true;
  s.realm.contracts = 4;
  s.realm.message = "kept";
  const old = JSON.parse(JSON.stringify(s));
  Object.assign(old.realm.jobs, { coalpit: 1, steelworks: 0 });
  Object.assign(old.realm.jobSlots, { coalpit: 1, steelworks: 1 });
  old.realm.army = { spear: 2, sword: 1, knight: 3, guard: 1, musket: 2 };
  old.realm.pending["3:coal"] = 2;
  old.realm.deliveries.push({ resource: "steel", amount: 1, from: { q: 0, r: 1 }, left: 2, total: 4 });
  old.realm.market = { rose: { coal: 0.1, wood: 0.2 } };
  old.realm.contract = { id: "rose", good: "steel", amount: 5, reward: 90, left: 100 };
  old.realm.routes = { rose: "coal" };
  old.realm.routeClock = 12;
  Realms.init(old);
  assert.equal(old.realm.message, "kept", "the realm is converted, not reset");
  assert.equal(old.realm.kingdoms[0].relation, 55);
  assert.equal(old.realm.kingdoms[1].conquered, true);
  assert.equal(old.realm.islands[0].colonized, true);
  assert.equal(old.realm.contracts, 4);
  assert.deepEqual({ ...old.realm.army }, { spear: 2, sword: 7 });
  assert.equal(old.realm.contract, null);
  assert.deepEqual({ ...old.realm.market.rose }, { wood: 0.2 });
  assert.equal(old.realm.routes, undefined);
  assert.equal(old.realm.jobs.coalpit, undefined);
}
console.log("Legacy realm checks passed.");
