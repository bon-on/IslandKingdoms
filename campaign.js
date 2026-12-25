// Kingdom choices layered over the simulation: a trait picked as a Town,
// difficulty, merchant gifts and how villagers are assigned to jobs.
// Saves from before the campaign get one on load (pre-campaign job vacancies
// are kept as manual choices).
const Campaign = (() => {
  const traits = ["farm", "industry", "sail", "army", "study"];
  const difficulties = ["peace", "normal", "hard"];
  const pick = (v, list) => (list.includes(v) ? v : "");
  const subset = (a, list) =>
    Array.isArray(a) ? [...new Set(a.filter((k) => list.includes(k)))] : [];
  // New games pick a seed whose island has room for every basic building.
  function start(seed) {
    for (let n = 0; n < 32; n++) {
      const candidate = Sim.create(seed + n);
      const count = (k) => candidate.tiles.filter((t) => t.terrain === k).length;
      if (count("rock") >= 3 && count("forest") >= 3 && count("grass") >= 12) return candidate;
    }
    return Sim.create(1);
  }
  // Merchants help a new village along: a gift at 2, 4 and 6 minutes, then no
  // more. They bridge the wait before the first Town.
  const visitGap = 120,
    maxVisits = 3;
  // Rebuilds s.campaign from whatever was saved, dropping retired fields
  // (policies, wonders, sea chart, tactics, roads, queues, scenarios...).
  function init(s) {
    const c = s.campaign || {};
    const jobs = Object.keys(Sim.buildings);
    // Old saves have no explicit manual flag. Preserve existing vacancies.
    const legacy = !s.campaign && s.realm?.jobs && s.realm?.jobSlots;
    s.campaign = {
      held: Number.isSafeInteger(c.held) ? Math.max(0, Math.min(s.pop, c.held)) : 0,
      auto: c.auto !== false,
      manual: legacy
        ? jobs.filter((k) => s.realm.jobSlots[k] > s.realm.jobs[k])
        : subset(c.manual, jobs),
      trait: pick(c.trait, traits),
      difficulty: pick(c.difficulty, difficulties) || "normal",
      next: Number.isSafeInteger(c.next) ? c.next : Math.floor(s.elapsed) + visitGap,
      // Older saves did not count visits: judge by the kingdom's age.
      visits: Number.isSafeInteger(c.visits) && c.visits >= 0
        ? Math.min(maxVisits, c.visits)
        : Math.min(maxVisits, Math.floor(s.elapsed / visitGap)),
      gifts: Number.isSafeInteger(c.gifts) && c.gifts >= 0 ? c.gifts : c.gift ? 1 : 0,
      alerts: subset(c.alerts, ["gift"]),
    };
  }
  // Seconds between new villagers: quick while the village is small.
  function growth(s) {
    if (!s.campaign) return 55;
    return Math.ceil(
      (s.pop < 8 ? 22 : s.pop < 15 ? 35 : s.pop < 30 ? 50 : 60) *
        (s.food >= 60 && s.realm.happiness >= 75 ? 0.8 : 1),
    );
  }
  const industry = ["mine", "foundry", "bloomery"];
  // Output multiplier for one building: placement (neighbours) and trait.
  function factor(s, t) {
    const c = s.campaign,
      k = t.building;
    if (!c || !k) return 1;
    const near = Sim.neighbors(s, t).map((n) => n.building);
    let m = 1;
    // A Town's first industry gets going faster.
    if (Sim.rankOf(s) === 2 && ["mine", "foundry", "quarry"].includes(k)) m += 0.25;
    if (k === "farm") {
      if (near.filter((b) => b === "farm").length >= 2) m += 0.25;
      if (c.trait === "farm") m += 0.35;
    }
    if (k === "market" && near.includes("port")) m += 0.25;
    if (industry.includes(k)) {
      if (c.trait === "industry") m += 0.3;
      if (near.includes("mine") && k !== "mine") m += 0.2;
    }
    return m;
  }
  function tradeTime(s, key) {
    return Math.ceil(Sim.routes[key].time * (s.campaign?.trait === "sail" ? 0.7 : 1));
  }
  function step(s) {
    const c = s.campaign;
    if (c.visits < maxVisits && s.elapsed >= c.next) {
      c.visits++;
      c.gifts++;
      if (!c.alerts.includes("gift")) c.alerts.push("gift");
      c.next = Math.floor(s.elapsed) + visitGap;
    }
  }
  return { traits, difficulties, start, init, growth, factor, tradeTime, step };
})();
