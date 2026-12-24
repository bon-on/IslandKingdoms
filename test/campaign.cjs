// Campaign layer: villager growth, job assignment, traits, difficulty,
// merchant gifts, placement bonuses and loading older campaign saves.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { Sim, Realms, Campaign } = Function(
  ["sim", "realms", "campaign"]
    .map((k) => fs.readFileSync(path.join(__dirname, "..", k + ".js"), "utf8"))
    .join("\n") + "\nreturn {Sim,Realms,Campaign}",
)();
function fresh() {
  const s = Sim.create(88);
  Campaign.init(s);
  Realms.init(s);
  return s;
}

// Quick growth while small; workers fill new jobs unless removed by hand.
const s = fresh();
assert.equal(Campaign.growth(s), 22);
for (const [i, k] of ["farm", "lumber", "quarry", "market"].entries()) s.tiles[i].building = k;
Realms.init(s);
assert.equal(s.realm.jobs.market, 0);
Realms.tick(s, 23);
assert.equal(s.realm.jobs.market, 1);
Realms.action(s, "job:market:-");
Realms.tick(s, 2);
assert.equal(s.realm.jobs.market, 0, "a worker removed by hand stays off");
// Filling every place again hands the job back to automatic staffing.
const refill = fresh();
refill.pop = 10;
const meadows = refill.tiles.filter((t) => t.terrain === "grass" && !t.building);
meadows[0].building = meadows[1].building = "farm";
Realms.init(refill);
for (const step of ["-", "-", "+"]) assert.equal(Realms.action(refill, "job:farm:" + step), "");
assert.deepEqual(refill.campaign.manual, ["farm"], "partly filled stays manual");
Realms.action(refill, "job:farm:+");
assert.deepEqual(refill.campaign.manual, []);
meadows[2].building = "farm";
Realms.tick(refill, 1);
assert.equal(refill.realm.jobs.farm, 3);
// Pre-campaign saves keep their vacancies as manual choices.
const manual = fresh();
for (const [i, k] of ["farm", "lumber", "quarry", "market", "mine"].entries()) manual.tiles[i].building = k;
Realms.init(manual);
assert.equal(Realms.action(manual, "job:quarry:-"), "");
delete manual.campaign;
manual.pop++;
Campaign.init(manual);
Realms.init(manual);
assert.equal(manual.realm.jobs.quarry, 0);

// Older campaign saves drop retired fields and keep what remains.
const legacy = fresh();
legacy.campaign = {
  trait: "industry", policy: "food", wonder: "garden", roads: [1, 2], queue: [{ kind: "farm", i: 3 }],
  scenario: "daily", tactics: "charge", extra: { key: "coastal", left: 5 }, difficulty: "hard", gifts: 2,
  alerts: ["gift", "discovery"],
};
Campaign.init(legacy);
assert.deepEqual(Object.keys(legacy.campaign).sort(), ["alerts", "auto", "difficulty", "gifts", "held", "manual", "next", "trait", "visits"]);
assert.equal(legacy.campaign.trait, "industry");
assert.equal(legacy.campaign.difficulty, "hard");
assert.deepEqual(legacy.campaign.alerts, ["gift"]);
const loaded = JSON.parse(JSON.stringify(legacy));
assert.ok(Sim.validSave(loaded));
const realm = loaded.realm;
Campaign.init(loaded);
Realms.init(loaded);
assert.equal(loaded.realm, realm, "the realm survives a reload");
assert.deepEqual(loaded.campaign, legacy.campaign);

// Difficulty: peace shelters every disaster and stops raids; hard raids hit harder.
const calm = fresh();
calm.campaign.difficulty = "peace";
calm.rank = 3;
Realms.tick(calm, 900);
assert.ok(!calm.realm.event || calm.realm.event.protected);
assert.equal(calm.realm.raid, null);
// The arrival message must not claim harm, and raid feats are not on offer.
calm.realm.event = null;
calm.realm.nextEvent = calm.elapsed + 1;
Realms.tick(calm, 1);
assert.equal(calm.realm.event.protected, true);
assert.match(calm.realm.message, /unharmed/);
Realms.tick(calm, 30);
assert.equal(calm.realm.message, "The weather has cleared.");
calm.realm.nextEvent = calm.elapsed + 10;
Realms.tick(calm, 1);
assert.match(calm.realm.message, /forecast\. Your peaceful kingdom will be safe/);
assert.ok(!Sim.featsFor(calm).some((f) => ["shield", "bulwark"].includes(f.id)));
assert.equal(Sim.featsFor(fresh()).length, Sim.feats.length);
// Two pacts and one conquest use up the three kingdoms: every feat about
// kingdoms must be reachable together.
const crowned = fresh();
crowned.realm.kingdoms[0].agreement = crowned.realm.kingdoms[1].agreement = true;
crowned.realm.kingdoms[2].conquered = true;
const won = Sim.earn(crowned).map((f) => f.id);
for (const id of ["conqueror", "diplomat", "overlord"]) assert.ok(won.includes(id), id);
const harsh = fresh();
harsh.campaign.difficulty = "hard";
harsh.rank = 3;
harsh.realm.nextRaid = 0;
Realms.tick(harsh, 1);
const normal = fresh();
normal.rank = 3;
normal.realm.nextRaid = 0;
Realms.tick(normal, 1);
assert.ok(harsh.realm.raid.strength > normal.realm.raid.strength);

// Traits: one lasting specialty.
const sail = fresh();
assert.equal(Campaign.tradeTime(sail, "coastal"), 45);
sail.campaign.trait = "sail";
assert.equal(Campaign.tradeTime(sail, "coastal"), 32);
const army = fresh();
army.realm.army.spear = 10;
assert.equal(Realms.armyPower(army), 10);
army.campaign.trait = "army";
assert.equal(Realms.armyPower(army), 12.5);
const study = fresh();
const full = Sim.rankCost(study, 2).wood;
study.campaign.trait = "study";
assert.equal(Sim.rankCost(study, 2).wood, Math.ceil(full * 0.85));
const smith = fresh();
smith.tech.tools = true;
const rock = smith.tiles.find((t) => t.terrain === "rock");
rock.building = "mine";
const ore = Sim.tileOutput(smith, rock).ore;
smith.campaign.trait = "industry";
assert.ok(Math.abs(Sim.tileOutput(smith, rock).ore - ore * 1.3 / 1) < 1e-9);

// Placement: two neighbouring farms lift a farm by 25%.
const district = fresh();
const center = district.tiles.find((t) => t.q === 0 && t.r === 0);
const farm = Sim.neighbors(district, center)[0];
farm.building = "farm";
const baseline = Sim.tileOutput(district, farm).food;
Sim.neighbors(district, farm)
  .filter((t) => !t.building)
  .slice(0, 2)
  .forEach((t) => (t.building = "farm"));
assert.equal(Sim.tileOutput(district, farm).food, baseline * 1.25);

// Merchants bring three gifts in the first minutes, then stop for good.
const early = fresh();
early.campaign.difficulty = "peace";
const visits = [];
for (let t = 1; t <= 1800; t++) {
  const before = early.campaign.gifts;
  Realms.tick(early, 1);
  if (early.campaign.gifts > before) visits.push(t);
}
assert.equal(visits.length, 3);
visits.forEach((t, i) => assert.ok(Math.abs(t - 120 * (i + 1)) <= 3, "visit at " + t));
Campaign.init(early); // reloading must not start the visits again
Realms.tick(early, 600);
assert.equal(early.campaign.gifts, 3, "unclaimed gifts wait, no new ones come");
// A long-running save from before visits were counted gets no more.
delete early.campaign.visits;
Campaign.init(early);
Realms.tick(early, 600);
assert.equal(early.campaign.gifts, 3);
const guest = fresh();
guest.campaign.next = 1;
Realms.tick(guest, 1);
assert.equal(guest.campaign.gifts, 1);
assert.deepEqual(guest.campaign.alerts, ["gift"]);
assert.equal(guest.campaign.next, 121);

// New games start on land with room for every basic building.
for (let seed = 1; seed <= 2000; seed++) {
  const start = Campaign.start(seed);
  for (const k of ["rock", "forest"]) assert.ok(start.tiles.filter((t) => t.terrain === k).length >= 3);
}
const old = Sim.create(26);
Campaign.init(old);
assert.ok(Sim.validSave(old));
console.log("Campaign checks passed");
