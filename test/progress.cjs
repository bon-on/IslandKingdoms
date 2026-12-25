// Plays whole games with a simple greedy ruler: every new kingdom must reach
// Empire through the castle ladder, and the time to each rank is reported.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { Sim, Realms, Campaign } = Function(
  ["sim", "realms", "campaign"]
    .map((k) => fs.readFileSync(path.join(__dirname, "..", k + ".js"), "utf8"))
    .join("\n") + "\nreturn {Sim,Realms,Campaign}",
)();
const count = (s, kind) => s.tiles.filter((t) => t.building === kind || t.work?.kind === kind).length;
function build(s, kind) {
  const spots = s.tiles.map((t, i) => i).filter((i) => Sim.reason(s, i, kind) === "");
  if (!spots.length) return false;
  // Keep the shore free for the harbor and the lighthouse.
  const inland = spots.filter((i) => Sim.neighbors(s, s.tiles[i]).length === 6);
  const shore = kind === "port" || kind === "lighthouse";
  if (["farm", "house"].includes(kind) && !inland.length && spots.length < 5 && !count(s, "lighthouse")) return false;
  const pick = shore || !inland.length ? spots[0] : inland[0];
  return Sim.build(s, pick, kind) === "";
}
function play(seed) {
  const s = Campaign.start(seed);
  Campaign.init(s);
  Realms.init(s);
  const reached = {};
  for (let t = 0; t < 4 * 3600 && Sim.rankOf(s) < 6; t++) {
    const rank = Sim.rankOf(s);
    const rates = Realms.rates(s);
    // Food first, then room for villagers, then this age's workshops.
    const coming = (kind) => s.tiles.some((t) => !t.building && t.work?.kind === kind);
    if (rates.food < 0.03 && !coming("farm")) build(s, "farm");
    if (s.pop >= Sim.capacity(s) - 1 && !coming("house")) build(s, "house");
    for (const [kind, n, from] of [
      ["lumber", 2, 1], ["quarry", 2, 1], ["farm", 2, 1], ["house", 1, 1],
      ["mine", 2, 2], ["foundry", 1, 2], ["market", 1, 2], ["school", 1, 2],
      ["lumber", 4, 2],
      ["port", 1, 3], ["barracks", 1, 3], ["foundry", 2, 3], ["mine", 3, 3], ["temple", 1, 3],
      ["bloomery", 2, 4], ["mine", 4, 4], ["tower", 1, 4],
    ])
      if (rank >= from && count(s, kind) < n) build(s, kind);
    if (rank >= 2 && !s.campaign.trait) s.campaign.trait = "industry";
    // Rock is scarce: a third quarry only once two mines are dug.
    if (count(s, "mine") >= 2 && count(s, "quarry") < 3) build(s, "quarry");
    // No rock left for a mine: turn a quarry into one, as the panel offers.
    if (rank >= 2 && !count(s, "mine") && !s.tiles.some((t) => t.terrain === "rock" && !t.building && !t.work)) {
      const q = s.tiles.findIndex((t) => t.building === "quarry" && !t.work);
      if (q >= 0 && s.wood >= 40 && s.stone >= 20 && s.gold >= 10) {
        Sim.remove(s, q);
        Sim.build(s, q, "mine");
      }
    }
    if (count(s, "port") && !s.voyage && s.food > 40 && s.gold > 20) Sim.trade(s, s.trades < 3 ? "coastal" : "spice");
    if (s.tech.beacon && !count(s, "lighthouse")) build(s, "lighthouse");
    // Soldiers once raids begin; envoys keep the strongest kingdom friendly.
    if (rank >= 3 && Realms.soldiers(s) < 4 + 2 * rank) Realms.action(s, "recruit:" + (s.tech.iron && s.iron > 10 ? "sword" : "spear"));
    if (rank >= 3) {
      const foe = s.realm.kingdoms.filter((k) => !k.agreement && !k.conquered).sort((a, b) => a.relation - b.relation)[0];
      if (foe && foe.relation < 25 && s.gold > 60) Realms.action(s, "envoy:" + foe.id);
    }
    if (s.campaign.gifts) {
      s.gold += 30;
      s.campaign.gifts--;
    }
    Sim.promote(s);
    reached[rank] ??= t;
    // Spare stores go into upgrades, keeping bronze and iron for the castle.
    const next = rank < 6 ? Sim.rankCost(s, rank + 1) : {};
    for (let i = 0; i < s.tiles.length; i++) {
      const cost = Sim.upgradeCost(s, i);
      if (!cost || Object.keys(cost).some((k) => cost[k] && s[k] - cost[k] < (next[k] || 0))) continue;
      if (Sim.upgrade(s, i) === "") break;
    }
    if (count(s, "lumber") < 2 + rank) build(s, "lumber");
    Realms.tick(s, 1);
  }
  reached[Sim.rankOf(s)] ??= s.elapsed;
  return { reached, lit: s.beaconLit || count(s, "lighthouse") > 0, s };
}
const minutes = (v) => (v / 60).toFixed(0);
const results = [];
for (let seed = 1; seed <= 12; seed++) {
  const r = play(seed * 1000 + 7);
  assert.equal(Sim.rankOf(r.s), 6, "seed " + seed + " reached Empire: " + JSON.stringify(r.reached) + " pop " + r.s.pop);
  results.push(r.reached);
}
const median = (rank) => {
  const v = results.map((r) => r[rank]).sort((a, b) => a - b);
  return v[Math.floor(v.length / 2)];
};
const line = Sim.ranks.slice(1).map((r, i) => r.name + " " + minutes(median(i + 2)) + "m").join(" · ");
// Pacing guard (game time at 1x): the first rank comes quickly and the
// Empire is a session-sized goal, neither a sprint nor a grind.
assert.ok(median(2) < 14 * 60, "Town within 14 minutes");
assert.ok(median(6) > 60 * 60 && median(6) < 100 * 60, "Empire in 60-100 minutes");
console.log("Progress checks passed. Median time to " + line);
