/* Stateful kingdom systems layered over the original island simulation. */
const Realms = (() => {
  const resources = Sim.resources;
  const workplaces = [
    "farm", "lumber", "quarry", "market", "mine", "foundry", "bloomery",
  ];
  // Workplaces added after the first release; older saves simply lack them.
  const laterWorkplaces = ["mine", "foundry", "bloomery"];
  // Steel-age workplaces and units retired from older saves.
  const retiredJobs = ["coalpit", "steelworks", "powdermill"];
  const retiredUnits = ["knight", "guard", "musket"];
  const islandDefinitions = [
    { id: "cedar", name: "Cedar Cay", resource: "wood", yield: 0.13 },
    { id: "marble", name: "Marble Reach", resource: "stone", yield: 0.11 },
    { id: "orchard", name: "Orchard Atoll", resource: "food", yield: 0.16 },
  ];
  const kingdomDefinitions = [
    { id: "rose", name: "Rosehaven", power: 15 },
    { id: "iron", name: "Iron Coast", power: 20 },
    { id: "sun", name: "Sunward League", power: 12 },
  ];
  const eventTypes = ["drought", "storm", "famine"];
  // War. Soldiers are recruited from villagers and live in barracks.
  const units = {
    spear: { name: "Spearmen", power: 1, tech: "sailing", cost: { bronze: 4, food: 10 } },
    sword: { name: "Swordsmen", power: 2.5, tech: "iron", cost: { iron: 4, food: 12, gold: 6 } },
  };
  const upkeep = { food: 0.015, gold: 0.006 }; // per soldier per second
  // What each kingdom pays per second once conquered.
  const tributes = {
    rose: { food: 0.12, gold: 0.04 * Sim.pace },
    iron: { iron: 0.03 * Sim.pace, ore: 0.05 * Sim.pace },
    sun: { gold: 0.15 * Sim.pace },
  };
  // Passive income follows the island's own pace. Definitions keep their base
  // yields because saves are checked against them.
  const pactGold = 0.2 * Sim.pace; // per second and trade pact
  const islandYield = (island) => island.yield * (island.resource === "food" ? 1 : Sim.pace);
  const raidGap = 300;
  // Trade. Gold buys and sells goods at each kingdom's own, moving prices.
  const goods = ["wood", "stone", "food", "ore", "bronze", "iron"];
  const basePrice = { wood: 0.6, stone: 0.8, food: 0.7, ore: 1.2, bronze: 4, iron: 7 };
  const lot = { wood: 10, stone: 10, food: 10, ore: 10, bronze: 5, iron: 5 };
  const markets = {
    rose: { cheap: ["food"], dear: ["stone", "iron"] },
    iron: { cheap: ["ore", "iron"], dear: ["food", "wood"] },
    sun: { cheap: ["stone", "bronze"], dear: ["wood", "ore"] },
  };
  const eraOfGood = { ore: "tools", bronze: "tools", iron: "iron" };
  const contractGap = 240;
  // Prices in gold per unit. Each sale pushes that price down (pressure),
  // which eases back over a few minutes; prices also drift with the seasons.
  function price(s, kingdom, good) {
    const profile = markets[kingdom.id];
    let p = basePrice[good];
    // Kept close enough that carrying goods between kingdoms earns a modest
    // margin, which each trade's own pressure then erodes quickly.
    if (profile.cheap.includes(good)) p *= 0.75;
    if (profile.dear.includes(good)) p *= 1.3;
    const phase = goods.indexOf(good) * 1.7 + kingdomDefinitions.findIndex((k) => k.id === kingdom.id) * 2.3;
    p *= 1 + 0.2 * Math.sin(s.elapsed / 300 + phase);
    // Sales push the price down (positive pressure) both ways. Purchases push
    // it up only for the next buyer: if they raised the selling price too,
    // buying a few lots and selling them back would mint gold.
    const pressure = s.realm.market?.[kingdom.id]?.[good] || 0;
    const sellBase = p / (1 + Math.max(0, pressure));
    p /= 1 + pressure;
    const favour = kingdom.conquered ? 1.1 : kingdom.agreement ? 1.05 : 1;
    const buy = (p * 1.15) / favour;
    // Selling must always pay less than buying in the same market, or a
    // buy-and-sell loop could mint gold.
    const sell = Math.min(sellBase * 0.85 * favour, buy * 0.88);
    return { sell, buy, base: basePrice[good] };
  }
  // Whole-gold price of one lot: buying rounds up, selling rounds down.
  function quote(s, kingdom, good) {
    const q = price(s, kingdom, good);
    return { sell: Math.floor(q.sell * lot[good]), buy: Math.ceil(q.buy * lot[good]), unit: q };
  }
  function tradeBlock(s, kingdom) {
    if (!s.tech.sailing || !count(s, "port")) return "Build a harbor to trade overseas.";
    // Relations drift down slowly; only openly hostile kingdoms close markets.
    if (!kingdom.conquered && kingdom.relation < -10)
      return kingdom.name + " refuses to trade until relations recover above -10.";
    return "";
  }
  function press(realm, kingdom, good, amount) {
    realm.market ??= {};
    realm.market[kingdom.id] ??= {};
    const m = realm.market[kingdom.id];
    m[good] = Math.max(-0.5, Math.min(2, (m[good] || 0) + amount));
  }
  function trading(s, dt) {
    const realm = s.realm;
    // Market pressure eases back toward zero.
    for (const book of Object.values(realm.market || {}))
      for (const good of Object.keys(book))
        book[good] -= Math.sign(book[good]) * Math.min(Math.abs(book[good]), dt * 0.002);
    if (!s.tech.sailing || !count(s, "port")) return;
    // Contracts: one at a time, from any kingdom not under your crown.
    if (realm.contract) {
      realm.contract.left -= dt;
      if (realm.contract.left <= 0) {
        const kingdom = realm.kingdoms.find((k) => k.id === realm.contract.id);
        kingdom.relation = Math.max(-20, kingdom.relation - 5);
        realm.message = "The contract for " + kingdom.name + " expired unfilled. Relations cooled.";
        realm.contract = null;
      }
      return;
    }
    if (realm.nextContract === undefined) realm.nextContract = s.elapsed + 60;
    if (s.elapsed < realm.nextContract) return;
    realm.nextContract = s.elapsed + contractGap;
    const open = realm.kingdoms.filter((k) => !k.conquered);
    if (!open.length) return;
    const pick = Math.floor(luck(s, 7) * open.length);
    const kingdom = open[pick];
    const wants = markets[kingdom.id].dear.filter((g) => !eraOfGood[g] || s.tech[eraOfGood[g]]);
    const good = wants[Math.floor(luck(s, 11) * wants.length)] || "food";
    const scale = { bronze: 0.25, iron: 0.25 }[good] || 1;
    const amount = Math.round((30 + 20 * Sim.rankOf(s)) * scale);
    // Worth about a quarter more than buying the goods at the cheapest market,
    // so filling it from your own stores is the better deal.
    const cheapest = Math.min(...realm.kingdoms.map((k) => price(s, k, good).buy));
    const reward = Math.round(amount * cheapest * 1.25 + 15);
    realm.contract = { id: kingdom.id, good, amount, reward, left: 180 };
    realm.message =
      kingdom.name + " asks for " + amount + " " + (good === "wood" ? "timber" : good) +
      " within 3 minutes: " + reward + " gold and better relations.";
  }
  const soldiers = (realm) =>
    Object.keys(units).reduce((sum, kind) => sum + (realm.army?.[kind] || 0), 0);
  function armyPower(s) {
    const army = s.realm.army || {};
    const drill = s.campaign?.trait === "army" ? 1.25 : 1;
    return drill * Object.entries(units).reduce((sum, [kind, unit]) => sum + (army[kind] || 0) * unit.power, 0);
  }
  // Castle walls add 3 per rank; watchtowers add their own share.
  function defense(s) {
    const army = armyPower(s);
    // Like towers, achievement defence only backs up soldiers: walls of
    // honours alone must not beat every raid.
    return 3 * Sim.rankOf(s) + army + Math.min(Sim.fortification(s), army) + Math.min(Sim.perk(s, "defence"), army);
  }
  // Remove a share of the army, sword and spear alike (at least one if any).
  function losses(realm,share){
    return Object.keys(units).reduce((total,k)=> total+Math.ceil((realm.army[k]||0)*share),0);
  }
  // What an attack on kingdom k risks: soldiers lost on a win or a defeat,
  // the army's power and the gold seized on victory.
  function battle(s, k) {
    const win = 0.25, lose = 0.6;
    return {
      win, lose,
      wonLoss: losses(s.realm, win),
      lostLoss: losses(s.realm, lose),
      power: armyPower(s),
      gold: Math.round(k.power * 2),
    };
  }
  function casualties(realm, share) {
    let lost = 0;
    for (const kind of Object.keys(units)) {
      const n = realm.army[kind] || 0;
      const dead = Math.min(n, Math.ceil(n * share));
      realm.army[kind] = n - dead;
      lost += dead;
    }
    return lost;
  }
  // Deterministic battle luck from game time, so saves replay identically.
  function luck(s, salt) {
    const x = Math.sin(Math.floor(s.elapsed) * 12.9898 + salt * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }
  const count = (s, kind) =>
    s.tiles.filter((tile) => tile.building === kind).length;
  const spent = (s, cost) => {
    for (const [key, amount] of Object.entries(cost)) {
      if (s[key] + 1e-8 < amount) return "Need more " + key + ".";
    }
    for (const [key, amount] of Object.entries(cost)) s[key] -= amount;
    return "";
  };
  // Older realms from the Steel/Gunpowder era: drop retired jobs, goods and
  // export routes, and turn retired soldiers into swordsmen, before checking.
  function retire(realm) {
    if (!realm || typeof realm !== "object") return;
    const gone = new Set(["coal", "steel", "gunpowder"]);
    for (const key of retiredJobs) {
      if (realm.jobs) delete realm.jobs[key];
      if (realm.jobSlots) delete realm.jobSlots[key];
    }
    if (realm.pending && typeof realm.pending === "object")
      for (const key of Object.keys(realm.pending))
        if (gone.has(key.split(":")[1])) delete realm.pending[key];
    if (Array.isArray(realm.deliveries))
      realm.deliveries = realm.deliveries.filter((cargo) => !gone.has(cargo?.resource));
    if (realm.market && typeof realm.market === "object")
      for (const book of Object.values(realm.market))
        if (book && typeof book === "object") for (const good of gone) delete book[good];
    delete realm.routes;
    delete realm.routeClock;
    if (realm.contract && gone.has(realm.contract.good)) realm.contract = null;
    if (realm.army && typeof realm.army === "object")
      for (const key of retiredUnits) {
        if (Number.isSafeInteger(realm.army[key])) realm.army.sword = (realm.army.sword || 0) + realm.army[key];
        delete realm.army[key];
      }
  }
  function validRealm(realm, s) {
    const object = (value) =>
      value !== null && typeof value === "object" && !Array.isArray(value);
    const nonnegative = (value) => Number.isFinite(value) && value >= 0;
    const integer = (value) => Number.isSafeInteger(value) && value >= 0;
    if (!object(realm) || realm.version !== 1) return false;
    if (
      !["clock", "cargoClock", "hunger", "nextEvent"].every((key) =>
        nonnegative(realm[key]),
      )
    )
      return false;
    if (realm.clock >= 1 || realm.cargoClock >= 8) return false;
    if (
      !integer(realm.eventNumber) ||
      !Number.isFinite(realm.happiness) ||
      realm.happiness < 0 ||
      realm.happiness > 100
    )
      return false;
    if (
      typeof realm.message !== "string" ||
      typeof realm.prepared !== "boolean"
    )
      return false;
    if (
      !object(realm.jobs) ||
      !object(realm.jobSlots) ||
      !object(realm.pending)
    )
      return false;
    if (
      ![...Object.keys(realm.jobs), ...Object.keys(realm.jobSlots)].every(
        (key) => workplaces.includes(key),
      )
    )
      return false;
    if (
      !workplaces.every((key) =>
        laterWorkplaces.includes(key) &&
        realm.jobs[key] === undefined &&
        realm.jobSlots[key] === undefined
          ? true
          : integer(realm.jobs[key]) && integer(realm.jobSlots[key]),
      )
    )
      return false;
    if (
      !Object.entries(realm.pending).every(([key, value]) => {
        const match = /^(\d+):(\w+)$/.exec(key);
        if (match && !resources.includes(match[2])) return false;
        return match && Number(match[1]) < s.tiles.length && nonnegative(value);
      })
    )
      return false;
    if (
      !Array.isArray(realm.deliveries) ||
      !realm.deliveries.every(
        (cargo) =>
          object(cargo) &&
          resources.includes(cargo.resource) &&
          nonnegative(cargo.amount) &&
          nonnegative(cargo.left) &&
          cargo.total === 4 &&
          cargo.left <= cargo.total &&
          object(cargo.from) &&
          Number.isFinite(cargo.from.q) &&
          Number.isFinite(cargo.from.r),
      )
    )
      return false;
    if (
      !Array.isArray(realm.islands) ||
      realm.islands.length !== islandDefinitions.length ||
      !realm.islands.every(
        (island, i) =>
          object(island) &&
          island.id === islandDefinitions[i].id &&
          island.resource === islandDefinitions[i].resource &&
          island.yield === islandDefinitions[i].yield &&
          typeof island.name === "string" &&
          typeof island.discovered === "boolean" &&
          typeof island.colonized === "boolean" &&
          (!island.colonized || island.discovered),
      )
    )
      return false;
    if (
      !Array.isArray(realm.kingdoms) ||
      realm.kingdoms.length !== kingdomDefinitions.length ||
      !realm.kingdoms.every(
        (kingdom, i) =>
          object(kingdom) &&
          kingdom.id === kingdomDefinitions[i].id &&
          typeof kingdom.name === "string" &&
          nonnegative(kingdom.power) &&
          Number.isFinite(kingdom.relation) &&
          kingdom.relation >= -20 &&
          kingdom.relation <= 100 &&
          typeof kingdom.agreement === "boolean",
      )
    )
      return false;
    if (
      realm.event !== null &&
      (!object(realm.event) ||
        !eventTypes.includes(realm.event.type) ||
        !nonnegative(realm.event.left) ||
        realm.event.left > 30 ||
        typeof realm.event.protected !== "boolean")
    )
      return false;
    const army = realm.army;
    if (
      army !== undefined &&
      (!object(army) ||
        !Object.keys(army).every((key) => key in units && integer(army[key])))
    )
      return false;
    if (
      realm.raid != null &&
      (!object(realm.raid) ||
        !kingdomDefinitions.some((k) => k.id === realm.raid.id) ||
        !nonnegative(realm.raid.left) ||
        realm.raid.left > 30 ||
        !nonnegative(realm.raid.strength))
    )
      return false;
    if (realm.nextRaid !== undefined && !nonnegative(realm.nextRaid)) return false;
    if (
      realm.market !== undefined &&
      (!object(realm.market) ||
        !Object.entries(realm.market).every(
          ([id, book]) =>
            kingdomDefinitions.some((k) => k.id === id) &&
            object(book) &&
            Object.entries(book).every(
              ([good, v]) => goods.includes(good) && Number.isFinite(v) && v >= -0.5 && v <= 2,
            ),
        ))
    )
      return false;
    if (
      ["nextContract", "contracts"].some(
        (key) => realm[key] !== undefined && !nonnegative(realm[key]),
      )
    )
      return false;
    if (
      realm.contract != null &&
      (!object(realm.contract) ||
        !kingdomDefinitions.some((k) => k.id === realm.contract.id) ||
        !goods.includes(realm.contract.good) ||
        !integer(realm.contract.amount) ||
        !integer(realm.contract.reward) ||
        !nonnegative(realm.contract.left) ||
        realm.contract.left > 180)
    )
      return false;
    if (
      !realm.kingdoms.every(
        (k) => k.conquered === undefined || typeof k.conquered === "boolean",
      )
    )
      return false;
    if (
      realm.scouting !== null &&
      (!object(realm.scouting) ||
        !islandDefinitions.some((island) => island.id === realm.scouting.id) ||
        !nonnegative(realm.scouting.left) ||
        realm.scouting.left > 40)
    )
      return false;
    return true;
  }
  function init(s) {
    retire(s.realm);
    const fresh = !validRealm(s.realm, s);
    if (fresh) {
      s.realm = {
        version: 1,
        clock: 0,
        cargoClock: 0,
        happiness: 75,
        hunger: 0,
        jobs: {},
        jobSlots: {},
        pending: {},
        deliveries: [],
        message: "Assign villagers to workplaces. Goods travel to your castle.",
        islands: islandDefinitions.map((island) => ({
          ...island,
          discovered: false,
          colonized: false,
        })),
        kingdoms: kingdomDefinitions.map((kingdom) => ({
          ...kingdom,
          relation: 0,
          agreement: false,
        })),
        // New kingdoms get a calmer first season before the first disaster.
        nextEvent:
          s.elapsed < 60 ? 180 : Math.floor(s.elapsed / 120 + 1) * 120,
        eventNumber: 0,
        event: null,
        prepared: false,
        scouting: null,
      };
    }
    if (s.won) {
      s.beaconLit = true;
      s.won = false;
      s.realm.message =
        "Your beacon lights the sea. Your castle can now become a Capital.";
    }
    if (count(s, "lighthouse")) s.beaconLit = true;
    s.realm.army ??= { spear: 0, sword: 0 };
    for (const key of Sim.eraResources) if (!Number.isFinite(s[key])) s[key] = 0;
    s.realm.raid ??= null;
    allocate(s);
    return s;
  }
  function allocate(s) {
    const realm = s.realm;
    if (s.campaign) {
      const c=s.campaign;
      let free=s.pop;
      // Keep existing assignments first. Manual reductions persist across arrivals.
      for(const k of workplaces){
        const slots=count(s,k);
        realm.jobs[k]=Math.min(free,slots,realm.jobs[k]||0);
        free-=realm.jobs[k];
        realm.jobSlots[k]=slots;
      }
      c.held=Math.min(free,c.held);
      free-=c.held;
      if(c.auto) for(const k of workplaces){
        if(!workplaces.includes(k)||c.manual.includes(k))continue;
        const add=Math.min(free,realm.jobSlots[k]-realm.jobs[k]);
        realm.jobs[k]+=add;
        free-=add;
      }
      return;
    }
    let available = s.pop;
    for (const kind of workplaces) {
      const slots = count(s, kind);
      const previousSlots = realm.jobSlots[kind] || 0;
      const assigned = Math.max(
        0,
        Math.min(slots, Math.floor(realm.jobs[kind] || 0), available),
      );
      realm.jobs[kind] = assigned;
      available -= assigned;
      realm.jobSlots[kind] = slots;
      if (slots > previousSlots && available > 0) {
        const added = Math.min(slots - previousSlots, available);
        realm.jobs[kind] += added;
        available -= added;
      }
    }
  }
  function happiness(s) {
    init(s);
    return Math.round(s.realm.happiness);
  }
  function level(s) {
    init(s);
    if (s.beaconLit) return 3;
    if (s.tech.sailing) return 2;
    if (s.tech.tools) return 1;
    return 0;
  }
  function age(s) {
    init(s);
    return s.tech.iron ? "Iron Age" : s.tech.tools ? "Bronze Age" : "Stone Age";
  }
  function launch(s, resource, amount, from) {
    if (amount <= 0) return;
    s.realm.deliveries.push({
      resource,
      amount,
      from: { q: from.q, r: from.r },
      left: 4,
      total: 4,
    });
  }
  function weather(s, dt) {
    const realm = s.realm;
    // Peaceful kingdoms ride out every disaster.
    const peace = s.campaign?.difficulty === "peace";
    if (realm.event) {
      realm.event.left -= dt;
      if (realm.event.left <= 0) {
        realm.message = "The weather has cleared." + (peace ? "" : " Rebuild your reserves.");
        realm.event = null;
      }
    }
    if (
      s.elapsed + dt >= realm.nextEvent - 20 &&
      !realm.event &&
      !realm.warned
    ) {
      const type = eventTypes[realm.eventNumber % eventTypes.length];
      realm.warned = true;
      realm.message =
        type[0].toUpperCase() +
        type.slice(1) +
        " forecast. " +
        (peace ? "Your peaceful kingdom will be safe." : "Stock supplies or prepare shelters.");
    }
    if (s.elapsed + dt >= realm.nextEvent && !realm.event) {
      const type = eventTypes[realm.eventNumber % eventTypes.length];
      realm.event = { type, left: 30, protected: realm.prepared || peace };
      realm.prepared = false;
      realm.warned = false;
      realm.eventNumber++;
      realm.nextEvent += 120;
      realm.message =
        "A " +
        type +
        " has arrived. " +
        (peace
          ? "Your peaceful kingdom is unharmed."
          : realm.event.protected
          ? "Your preparations protect the kingdom."
          : "Production and morale are under strain.");
    }
  }
  // Output of each staffed workplace. Converters also list the inputs they
  // burn at full speed; economy() scales them down when stocks run short.
  function production(s) {
    const realm = s.realm;
    const assigned = { ...realm.jobs };
    const result = [];
    const pace = 0.65 + realm.happiness / 200;
    const drought = realm.event?.type === "drought" && !realm.event.protected;
    // Upgraded workplaces are staffed first so upgrades always pay off.
    const order = s.tiles
      .map((tile, index) => index)
      .sort((a, b) => Sim.levelOf(s.tiles[b]) - Sim.levelOf(s.tiles[a]) || a - b);
    for (const index of order) {
      const kind = s.tiles[index].building;
      if (!workplaces.includes(kind) || !(assigned[kind] > 0)) continue;
      assigned[kind]--;
      const out = Sim.tileOutput(s, s.tiles[index]);
      const inputs = {};
      let resource = null;
      for (const [key, value] of Object.entries(out)) {
        if (value < 0) inputs[key] = -value * pace;
        else resource = key;
      }
      if (!resource) continue;
      let amount = Math.max(0, out[resource]) * pace;
      if (drought && resource === "food") amount *= 0.35;
      result.push({ index, resource, amount, inputs });
    }
    return result;
  }
  function rates(s) {
    return flows(s).result;
  }
  // Converters short of an input: tile index -> { share, short: [resources] }.
  function supply(s) {
    return flows(s).shares;
  }
  function flows(s) {
    init(s);
    const hidden = [];
    for (const tile of s.tiles) {
      if (workplaces.includes(tile.building)) {
        hidden.push([tile, tile.building]);
        tile.building = null;
      }
    }
    let result;
    try {
      result = Sim.rates(s);
    } finally {
      for (const [tile, kind] of hidden) tile.building = kind;
    }
    // Show converters at the pace their inputs allow: stock on hand counts as
    // plenty, otherwise they can only use what the other workplaces supply.
    // Converters feeding other converters are settled first, so a chain
    // (none today, but cheap to keep) is judged on its full supply.
    const outputs = production(s);
    const consumed = new Set(outputs.flatMap((o) => Object.keys(o.inputs)));
    outputs.sort((a, b) => consumed.has(b.resource) - consumed.has(a.resource));
    const shares = {};
    for (const output of outputs)
      if (!Object.keys(output.inputs).length) result[output.resource] += output.amount;
    for (const output of outputs) {
      const entries = Object.entries(output.inputs);
      if (!entries.length) continue;
      let share = 1;
      const short = [];
      for (const [key, value] of entries)
        if (value > 0 && (s[key] || 0) < 1) {
          const part = Math.max(0, result[key]) / value;
          if (part < 0.99) short.push(key);
          share = Math.min(share, part);
        }
      shares[output.index] = { share, short };
      result[output.resource] += output.amount * share;
      for (const [key, value] of entries) result[key] -= value * share;
    }
    for (const island of s.realm.islands)
      if (island.colonized && count(s, "port"))
        result[island.resource] += islandYield(island);
    if (count(s, "port"))
      result.gold +=
        s.realm.kingdoms.filter((kingdom) => kingdom.agreement).length * pactGold;
    if (s.realm.event?.type === "famine" && !s.realm.event.protected)
      result.food -= s.pop * 0.035;
    for (const kingdom of s.realm.kingdoms)
      if (kingdom.conquered && count(s, "port"))
        for (const [key, value] of Object.entries(tributes[kingdom.id]))
          result[key] += value;
    const troops = soldiers(s.realm);
    result.food -= troops * upkeep.food;
    result.gold -= troops * upkeep.gold;
    return { result, shares };
  }
  function economy(s, dt) {
    const realm = s.realm;
    for (const output of production(s)) {
      // A converter works only as fast as its scarcest input allows.
      let share = 1;
      for (const [key, value] of Object.entries(output.inputs))
        if (value > 0) share = Math.min(share, Math.max(0, s[key]) / (value * dt));
      for (const [key, value] of Object.entries(output.inputs))
        s[key] = Math.max(0, s[key] - value * dt * share);
      if (share <= 0) continue;
      const key = output.index + ":" + output.resource;
      realm.pending[key] = (realm.pending[key] || 0) + output.amount * dt * share;
    }
    const producing = [];
    for (const tile of s.tiles) {
      if (workplaces.includes(tile.building)) {
        producing.push({ tile, kind: tile.building });
        tile.building = null;
      }
    }
    const grow = realm.happiness >= 40;
    if (!grow) s.growth = -1000;
    // Storms slow ships at sea.
    if (s.voyage && realm.event?.type === "storm" && !realm.event.protected)
      s.voyage.left += dt * 0.5;
    try {
      Sim.tick(s, dt);
    } finally {
      for (const entry of producing) entry.tile.building = entry.kind;
      if (!grow) s.growth = 0;
    }
    if (realm.event?.type === "famine" && !realm.event.protected)
      s.food = Math.max(0, s.food - s.pop * 0.035 * dt);
    const troops = soldiers(realm);
    if (troops) {
      s.food = Math.max(0, s.food - troops * upkeep.food * dt);
      s.gold = Math.max(0, s.gold - troops * upkeep.gold * dt);
      // Unfed or unpaid soldiers desert, one every 20 seconds.
      realm.desertion = s.food < 1 || s.gold < 1 ? (realm.desertion || 0) + dt : 0;
      if (realm.desertion >= 20) {
        realm.desertion = 0;
        const kind = Object.keys(units).find((k) => realm.army[k] > 0);
        realm.army[kind]--;
        realm.message = "Hungry, unpaid soldiers deserted. Keep food and gold in store.";
      }
    }
    const speed =
      realm.event?.type === "storm" && !realm.event.protected ? 0.5 : 1;
    for (const cargo of realm.deliveries) {
      cargo.left -= dt * speed;
      if (cargo.left <= 1e-8) s[cargo.resource] += cargo.amount;
    }
    realm.deliveries = realm.deliveries.filter((cargo) => cargo.left > 1e-8);
    realm.cargoClock += dt;
    if (realm.cargoClock >= 8) {
      realm.cargoClock -= 8;
      for (const [key, amount] of Object.entries(realm.pending)) {
        const [index, resource] = key.split(":");
        launch(s, resource, amount, s.tiles[Number(index)]);
      }
      realm.pending = {};
      for (const island of realm.islands) {
        if (island.colonized && count(s, "port"))
          launch(s, island.resource, islandYield(island) * 8, { q: 99, r: 0 }); // off-map: sea freight
      }
      for (const kingdom of realm.kingdoms) {
        if (kingdom.agreement && count(s, "port"))
          launch(s, "gold", pactGold * 8, { q: -99, r: 0 }); // off-map: sea freight
        if (kingdom.conquered && count(s, "port"))
          for (const [key, value] of Object.entries(tributes[kingdom.id]))
            launch(s, key, value * 8, { q: 0, r: -99 }); // tribute caravans
      }
    }
  }
  function step(s, dt) {
    const realm = s.realm;
    allocate(s);
    weather(s, dt);
    // Saves may hold a disaster from before it was sheltered at its start.
    if (s.campaign?.difficulty === "peace" && realm.event) realm.event.protected = true;
    economy(s, dt);
    Sim.construct(s, dt);
    const shortage = s.food < 1;
    realm.hunger = shortage ? realm.hunger + dt : 0;
    let target = 70 + Math.min(12, (Sim.capacity(s) - s.pop) * 2);
    if (shortage) target = 18;
    if (realm.event && !realm.event.protected) target -= 15;
    target += realm.kingdoms.filter((kingdom) => kingdom.agreement).length * 3;
    if (!shortage) target += Sim.faith(s) + Sim.perk(s, "happiness"); // nothing comforts the starving
    realm.happiness +=
      (Math.max(10, Math.min(100, target)) - realm.happiness) *
      Math.min(1, dt / 25);
    if (realm.hunger >= 120 && s.pop > 3) {
      s.pop--;
      realm.hunger = 0;
      realm.message =
        "Food shortages drove a villager away. Staff farms and build a reserve.";
    }
    // Neighbours grow with you, not with the clock: their power is capped by
    // your castle rank, so long or late games stay winnable.
    const ceiling = 12 + 8 * Sim.rankOf(s);
    for (const kingdom of realm.kingdoms) {
      if (kingdom.conquered) continue;
      kingdom.power = Math.min(
        Math.max(ceiling, kingdomDefinitions.find((k) => k.id === kingdom.id).power),
        kingdom.power + dt * (0.018 + (kingdom.agreement ? 0.005 : 0)),
      );
      if (!kingdom.agreement)
        kingdom.relation = Math.max(-20, kingdom.relation - dt * 0.003);
    }
    if (s.campaign?.difficulty !== "peace") raids(s, dt);
    if (s.campaign) Campaign.step(s);
    trading(s, dt);
    if (realm.scouting) {
      realm.scouting.left -= dt;
      if (realm.scouting.left <= 0) {
        const island = realm.islands.find(
          (item) => item.id === realm.scouting.id,
        );
        island.discovered = true;
        realm.message =
          "Scouts discovered " +
          island.name +
          ". Establish a colony to receive " +
          island.resource +
          ".";
        realm.scouting = null;
      }
    }
  }
  // Hostile kingdoms (no pact, relations under 20) raid cities and larger.
  function raids(s, dt) {
    const realm = s.realm;
    if (Sim.rankOf(s) < 3) return;
    // The first raid comes seven minutes after the city is founded (or after
    // an older save first loads as a city).
    if (realm.nextRaid === undefined) realm.nextRaid = s.elapsed + 420;
    if (realm.raid) {
      realm.raid.left -= dt;
      if (realm.raid.left > 0) return;
      const raid = realm.raid;
      const foe = realm.kingdoms.find((k) => k.id === raid.id);
      realm.raid = null;
      if (foe.agreement || foe.conquered) {
        realm.lastRaid = { id: foe.id, won: true, calledOff: true };
        realm.message = foe.name + " turned back: the raid was called off.";
        return;
      }
      realm.lastRaid = { id: foe.id, won: defense(s) >= raid.strength };
      if (realm.lastRaid.won) {
        casualties(realm, 0.1);
        const loot = Math.round(10 + raid.strength);
        s.gold += loot;
        foe.relation = Math.max(-20, foe.relation - 5);
        realm.raidsRepelled = (realm.raidsRepelled || 0) + 1;
        realm.message = "Your soldiers repelled " + foe.name + " and seized " + loot + " gold.";
      } else {
        for (const key of resources) s[key] = (s[key] || 0) * 0.8;
        if (s.pop > 3) s.pop--;
        casualties(realm, 0.3);
        realm.happiness = Math.max(0, realm.happiness - 15);
        realm.message =
          foe.name +
          " raided your lands: a fifth of your stores and a villager were lost. Recruit soldiers, or send envoys: kingdoms with relations of 20 or more do not raid.";
      }
      return;
    }
    if (s.elapsed < realm.nextRaid) return;
    realm.nextRaid = s.elapsed + raidGap;
    const foe = realm.kingdoms
      .filter((k) => !k.agreement && !k.conquered && k.relation < 20)
      .sort((a, b) => b.power - a.power)[0];
    if (!foe) return;
    // Raiding parties start small and grow a little with every raid, never
    // beyond a third of the kingdom or a ceiling set by your rank.
    const strength = Math.round(
      Math.min(foe.power * 0.35, 3 * Sim.rankOf(s) + 2 + 1.5 * (realm.raidCount || 0), 3 * Sim.rankOf(s) + 14),
    );
    realm.raidCount = (realm.raidCount || 0) + 1;
    realm.raid = { id: foe.id, left: 25, strength: s.campaign?.difficulty==="hard"?Math.ceil(strength*1.4):strength };
    realm.message =
      foe.name +
      " is marching on you with strength " +
      realm.raid.strength +
      ". Your defence is " +
      Math.floor(defense(s)) +
      ". Recruit soldiers in Council → Army, or calm them with an envoy.";
  }
  function tick(s, seconds) {
    init(s);
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    s.realm.clock += seconds;
    while (s.realm.clock >= 1) {
      step(s, 1);
      s.realm.clock -= 1;
    }
    if (s.won) init(s); // a lighthouse finished during this tick
  }
  // Outer islands, pacts and conquest belong to a Kingdom.
  const kingdomOnly = () => "Upgrade your castle to Kingdom first.";
  function action(s, key) {
    init(s);
    const realm = s.realm;
    const [type, id, direction] = String(key).split(":");
    if (type === "job") {
      if (!workplaces.includes(id) || !["+", "-"].includes(direction))
        return "Choose a workplace assignment.";
      if (direction === "-") {
        if (!realm.jobs[id]) return "No villagers work here.";
        realm.jobs[id]--;
        if(s.campaign){
          s.campaign.held++;
          if(!s.campaign.manual.includes(id))s.campaign.manual.push(id);
        }
      } else {
        const employed = Object.values(realm.jobs).reduce(
          (sum, value) => sum + value,
          0,
        );
        if (employed >= s.pop) return "Every villager already has a job.";
        if (realm.jobs[id] >= count(s, id))
          return "Build another workplace first.";
        realm.jobs[id]++;
        if(s.campaign?.held)s.campaign.held--;
        // Refilling every place hands the job back to automatic staffing.
        if(s.campaign&&realm.jobs[id]>=count(s,id))
          s.campaign.manual=s.campaign.manual.filter((k)=>k!==id);
      }
      return "";
    }
    if (type === "prepare") {
      if (realm.prepared || realm.event?.protected)
        return "Your kingdom is already prepared.";
      if (realm.event) return "Prepare before the next disaster arrives.";
      const error = spent(s, { wood: 20, stone: 10, food: 15 });
      if (error) return error;
      realm.prepared = true;
      realm.message = "Shelters and reserves are ready for the next disaster.";
      return "";
    }
    if (type === "festival") {
      const error = spent(s, { food: 20, gold: 15 });
      if (error) return error;
      realm.happiness = Math.min(100, realm.happiness + 20);
      realm.message = "A harvest festival lifts spirits across the island.";
      return "";
    }
    if (type === "explore") {
      if (Sim.rankOf(s) < 5) return kingdomOnly();
      if (!s.tech.sailing || !count(s, "port")) return "Build a harbor first.";
      if (realm.scouting) return "Scouts are already at sea.";
      const island = realm.islands.find((item) => !item.discovered);
      if (!island) return "Every outer island has been discovered.";
      const error = spent(s, { food: 20, gold: 15 });
      if (error) return error;
      realm.scouting = { id: island.id, left: 40 };
      realm.message = "Scouts set sail for new shores.";
      return "";
    }
    if (type === "colonize") {
      const island = realm.islands.find((item) => item.id === id);
      if (!island || !island.discovered) return "Discover this island first.";
      if (island.colonized) return "This island already has a colony.";
      if (Sim.rankOf(s) < 5) return kingdomOnly();
      if (!count(s, "port")) return "Build a harbor first.";
      const error = spent(s, { wood: 70, stone: 35, food: 30, gold: 30 });
      if (error) return error;
      island.colonized = true;
      realm.message =
        "A new colony on " + island.name + " now sends regular cargo home.";
      return "";
    }
    if (type === "sell" || type === "buy") {
      const kingdom = realm.kingdoms.find((item) => item.id === id);
      const good = direction;
      if (!kingdom || !goods.includes(good)) return "Choose a market and a good.";
      if (eraOfGood[good] && !s.tech[eraOfGood[good]]) return "Your people do not know " + good + " yet.";
      const blocked = tradeBlock(s, kingdom);
      if (blocked) return blocked;
      const amount = lot[good];
      const offer = quote(s, kingdom, good);
      if (type === "sell") {
        if ((s[good] || 0) + 1e-8 < amount) return "Need more " + good + ".";
        s[good] -= amount;
        s.gold += offer.sell;
        press(realm, kingdom, good, 0.12);
      } else {
        const cost = offer.buy;
        if (s.gold + 1e-8 < cost) return "Need more gold.";
        s.gold -= cost;
        s[good] = (s[good] || 0) + amount;
        press(realm, kingdom, good, -0.12);
      }
      return "";
    }
    if (type === "deliver") {
      const contract = realm.contract;
      if (!contract) return "No contract is open.";
      const kingdom = realm.kingdoms.find((item) => item.id === contract.id);
      if (!s.tech.sailing || !count(s, "port")) return "Build a harbor to ship the goods.";
      if ((s[contract.good] || 0) + 1e-8 < contract.amount) return "Need more " + contract.good + ".";
      s[contract.good] -= contract.amount;
      s.gold += contract.reward;
      kingdom.relation = Math.min(100, kingdom.relation + 10);
      realm.contracts = (realm.contracts || 0) + 1;
      realm.contract = null;
      realm.message = kingdom.name + " is grateful: " + contract.reward + " gold paid and relations improved.";
      return "";
    }
    if (type === "recruit") {
      const unit = units[id];
      if (!unit) return "Choose a unit.";
      const age = Sim.locked(s, unit.tech);
      if (age) return age;
      if (!count(s, "barracks")) return "Build barracks first.";
      if (soldiers(realm) >= Sim.garrison(s)) return "Your barracks are full. Build or upgrade barracks.";
      if (s.pop <= 3) return "Keep at least three villagers at home.";
      const error = spent(s, unit.cost);
      if (error) return error;
      realm.army[id] = (realm.army[id] || 0) + 1;
      s.pop--;
      allocate(s);
      return "";
    }
    if (type === "attack") {
      const kingdom = realm.kingdoms.find((item) => item.id === id);
      if (!kingdom) return "Choose a kingdom.";
      if (kingdom.conquered) return kingdom.name + " already serves your crown.";
      if (kingdom.agreement) return "You have a trade pact with " + kingdom.name + ".";
      if (Sim.rankOf(s) < 5) return kingdomOnly();
      if (!s.tech.sailing || !count(s, "port")) return "Your army needs a harbor to sail to war.";
      if (!soldiers(realm)) return "Recruit soldiers first.";
      if (realm.raid) return "Defend your lands first.";
      const roll = 0.85 + 0.3 * luck(s, kingdom.power);
      const plan=battle(s,kingdom);
      const attack=plan.power*roll;
      if (attack > kingdom.power) {
        kingdom.conquered = true;
        kingdom.relation = 0;
        if (realm.contract?.id === kingdom.id) realm.contract = null;
        const lost = casualties(realm, plan.win);
        const loot = plan.gold;
        s.gold += loot;
        for (const other of realm.kingdoms)
          if (other !== kingdom && !other.conquered)
            other.relation = Math.max(-20, other.relation - 15);
        realm.happiness = Math.min(100, realm.happiness + 10);
        realm.message =
          kingdom.name + " has fallen! " + loot + " gold looted, " + lost + " soldiers lost. It now pays tribute.";
      } else {
        const lost = casualties(realm, plan.lose);
        kingdom.relation = Math.max(-20, kingdom.relation - 30);
        realm.message =
          "Your army was beaten back by " + kingdom.name + " and lost " + lost + " soldiers.";
      }
      return "";
    }
    if (type === "envoy" || type === "pact") {
      const kingdom = realm.kingdoms.find((item) => item.id === id);
      if (!kingdom) return "Choose a neighboring kingdom.";
      if (type === "envoy") {
        if (kingdom.relation >= 90) return "Relations are already excellent.";
        if (kingdom.conquered) return kingdom.name + " already serves your crown.";
        const error = spent(s, { gold: 12 });
        if (error) return error;
        kingdom.relation = Math.min(100, kingdom.relation + 25);
        if(realm.raid?.id===kingdom.id&&kingdom.relation>=20){
          realm.raid=null;
          realm.lastRaid={id:kingdom.id,won:true,calledOff:true};
        }
        realm.message =
          "Your envoy improved relations with " + kingdom.name + ".";
      } else {
        if (kingdom.agreement) return "A trade agreement is already active.";
        if (kingdom.conquered) return kingdom.name + " already pays you tribute.";
        if (Sim.rankOf(s) < 5) return kingdomOnly();
        if (kingdom.relation < 40)
          return "Send envoys to reach 40 relations first.";
        if (!s.tech.sailing || !count(s, "port")) return "Build a harbor first.";
        const error = spent(s, {
          food: 20,
          gold: Math.round(20 + kingdom.power / 5),
        });
        if (error) return error;
        kingdom.agreement = true;
        realm.message =
          "Trade agreement signed with " +
          kingdom.name +
          ". Regular gold cargo will arrive.";
      }
      return "";
    }
    return "Choose a kingdom action.";
  }
  function sections(s) {
    init(s);
    const realm = s.realm;
    const employed = Object.values(realm.jobs).reduce(
      (sum, value) => sum + value,
      0,
    );
    const labor = [];
    for (const kind of workplaces) {
      labor.push({
        key: "job:" + kind + ":+",
        label: "+ " + Sim.buildings[kind].name,
        disabled: employed >= s.pop || realm.jobs[kind] >= count(s, kind),
      });
      labor.push({
        key: "job:" + kind + ":-",
        label: "− " + Sim.buildings[kind].name,
        disabled: realm.jobs[kind] === 0,
      });
    }
    return [
      {
        title: "Villagers & freight",
        text:
          "Happiness " +
          happiness(s) +
          "% · " +
          employed +
          "/" +
          s.pop +
          " working. Farms " +
          realm.jobs.farm +
          ", timber " +
          realm.jobs.lumber +
          ", stone " +
          realm.jobs.quarry +
          ", markets " +
          realm.jobs.market +
          ", mines " +
          (realm.jobs.mine || 0) +
          ", foundries " +
          (realm.jobs.foundry || 0) +
          ", bloomeries " +
          (realm.jobs.bloomery || 0) +
          ". Goods leave every 8s and arrive after 4s. " +
          realm.deliveries.length +
          " cargo in transit.",
        actions: labor,
      },
      {
        title: "Seasons & preparation",
        text: realm.event
          ? realm.event.type +
            " · " +
            Math.ceil(realm.event.left) +
            "s remaining" +
            (realm.event.protected ? " · protected" : " · exposed")
          : "Next disaster in " +
            Math.max(0, Math.ceil(realm.nextEvent - s.elapsed)) +
            "s. " +
            (realm.prepared
              ? "Supplies prepared."
              : "Shelters cost 20 wood, 10 stone, 15 food."),
        actions: [
          {
            key: "prepare",
            label: "Prepare shelters",
            disabled: realm.prepared || Boolean(realm.event),
          },
          {
            key: "festival",
            label: "Festival · 20 food, 15 gold",
            disabled: s.food < 20 || s.gold < 15,
          },
        ],
      },
      {
        title: "Neighboring kingdoms",
        text: realm.kingdoms
          .map(
            (kingdom) =>
              kingdom.name +
              " · power " +
              Math.floor(kingdom.power) +
              " · relations " +
              Math.floor(kingdom.relation) +
              (kingdom.agreement ? " · trade partner" : ""),
          )
          .join(" | "),
        actions: realm.kingdoms.flatMap((kingdom) => [
          {
            key: "envoy:" + kingdom.id,
            label: "Envoy to " + kingdom.name + " · 12 gold",
            disabled: s.gold < 12 || kingdom.relation >= 90,
          },
          {
            key: "pact:" + kingdom.id,
            label:
              "Trade pact · " +
              Math.round(20 + kingdom.power / 5) +
              " gold, 20 food",
            disabled:
              kingdom.agreement ||
              kingdom.relation < 40 ||
              Sim.rankOf(s) < 5 ||
              !s.tech.sailing ||
              !count(s, "port") ||
              s.food < 20 ||
              s.gold < Math.round(20 + kingdom.power / 5),
          },
        ]),
      },
      {
        title: "Outer islands",
        text:
          realm.islands
            .map((island) =>
              island.colonized
                ? island.name + " · colony · " + island.resource + " cargo"
                : island.discovered
                  ? island.name + " · unclaimed · " + island.resource
                  : "Uncharted island",
            )
            .join(" | ") +
          (realm.scouting
            ? " · Scouts return in " + Math.ceil(realm.scouting.left) + "s"
            : ""),
        actions: [
          {
            key: "explore",
            label: "Explore · 20 food, 15 gold",
            disabled:
              Sim.rankOf(s) < 5 ||
              !s.tech.sailing ||
              !count(s, "port") ||
              Boolean(realm.scouting) ||
              realm.islands.every((island) => island.discovered) ||
              s.food < 20 ||
              s.gold < 15,
          },
          ...realm.islands
            .filter((island) => island.discovered)
            .map((island) => ({
              key: "colonize:" + island.id,
              label:
                "Settle " +
                island.name +
                " · 70 wood, 35 stone, 30 food, 30 gold",
              disabled:
                island.colonized ||
                Sim.rankOf(s) < 5 ||
                !count(s, "port") ||
                s.wood < 70 ||
                s.stone < 35 ||
                s.food < 30 ||
                s.gold < 30,
            })),
        ],
      },
      {
        title: "Army & war",
        text:
          soldiers(realm) +
          "/" +
          Sim.garrison(s) +
          " soldiers · power " +
          armyPower(s).toFixed(1) +
          " · defence " +
          defense(s).toFixed(1) +
          (realm.raid ? " · raid in " + Math.ceil(realm.raid.left) + "s" : ""),
        actions: [
          ...Object.entries(units).map(([key, unit]) => ({
            key: "recruit:" + key,
            label: "Recruit " + unit.name,
            disabled:
              !s.tech[unit.tech] ||
              !count(s, "barracks") ||
              soldiers(realm) >= Sim.garrison(s) ||
              s.pop <= 3 ||
              Object.entries(unit.cost).some(([k, v]) => (s[k] || 0) < v),
          })),
          ...realm.kingdoms.map((kingdom) => ({
            key: "attack:" + kingdom.id,
            label: "Attack " + kingdom.name,
            disabled:
              kingdom.conquered ||
              kingdom.agreement ||
              Sim.rankOf(s) < 5 ||
              !soldiers(realm) ||
              Boolean(realm.raid) ||
              !s.tech.sailing ||
              !count(s, "port"),
          })),
        ],
      },
    ];
  }
  return {
    init,
    islandYield,
    tick,
    action,
    sections,
    age,
    level,
    happiness,
    rates,
    supply,
    production,
    units,
    tributes,
    goods,
    lot,
    markets,
    price,
    quote,
    tradeBlock,
    upkeep,
    battle,
    armyPower,
    defense,
    soldiers: (s) => soldiers(s.realm),
  };
})();
