/* Island Kingdoms simulation. The browser and Node harness share this API. */
const Sim = (() => {
  const directions = [
    [1, 0],
    [1, -1],
    [0, -1],
    [-1, 0],
    [-1, 1],
    [0, 1],
  ];
  // Basic resources stay useful forever; era resources arrive with castle ranks.
  const resources = ["wood", "stone", "food", "gold", "ore", "bronze", "iron"];
  const eraResources = ["ore", "bronze", "iron"];
  // Retired in the Bronze/Iron simplification. Old saves still load: their
  // buildings become the nearest survivor and the stores are dropped.
  const retired = {
    resources: ["coal", "steel", "gunpowder"],
    tech: ["steel", "gunpowder"],
    buildings: { coalpit: "mine", steelworks: "bloomery", powdermill: "foundry" },
  };
  const buildings = {
    farm: {
      name: "Farm",
      cost: { wood: 20, stone: 5, gold: 0 },
      desc: "Grows food. Nearby homes improve the harvest.",
    },
    lumber: {
      name: "Woodcutter",
      cost: { wood: 18, stone: 0, gold: 0 },
      desc: "Harvests forest timber. Markets improve production.",
    },
    quarry: {
      name: "Quarry",
      cost: { wood: 22, stone: 0, gold: 0 },
      desc: "Cuts rock into stone. Markets improve production.",
    },
    house: {
      name: "Cottage",
      cost: { wood: 35, stone: 15, gold: 0 },
      desc: "Makes room for four villagers. Villagers pay taxes.",
    },
    mine: {
      name: "Mine",
      cost: { wood: 40, stone: 20, gold: 10 },
      desc: "Digs ore from rocky hills. Shares rock tiles with quarries.",
    },
    foundry: {
      name: "Foundry",
      cost: { wood: 60, stone: 45, gold: 20 },
      desc: "Smelts 2 ore and 1 timber into 1 bronze.",
    },
    bloomery: {
      name: "Bloomery",
      cost: { wood: 80, stone: 70, gold: 30, bronze: 15 },
      desc: "Burns timber into charcoal to forge 2 ore into 1 iron.",
    },
    school: {
      name: "School",
      cost: { wood: 60, stone: 50, gold: 40 },
      desc: "Your best school cuts upgrade and castle costs by 8% per level (up to 40%).",
    },
    temple: {
      name: "Temple",
      cost: { wood: 50, stone: 90, gold: 60 },
      desc: "Faith lifts happiness by 5 per level (up to 25).",
    },
    tower: {
      name: "Watchtower",
      cost: { wood: 40, stone: 80, gold: 20 },
      desc: "Adds 3 defence per level, up to your army's own power.",
    },
    barracks: {
      name: "Barracks",
      cost: { wood: 70, stone: 60, gold: 25 },
      desc: "Houses and drills six soldiers (+3 per level).",
    },
    market: {
      name: "Market",
      cost: { wood: 55, stone: 30, gold: 15 },
      desc: "Earns gold and improves neighboring workshops.",
    },
    port: {
      name: "Harbor",
      cost: { wood: 65, stone: 45, gold: 30 },
      desc: "Launches trading voyages from the coast.",
    },
    lighthouse: {
      name: "Lighthouse",
      cost: { wood: 140, stone: 120, gold: 90 },
      desc: "Guides your ships home after three voyages. A Capital needs one.",
    },
  };
  // Seconds of building work per building, and per castle rank (Town first).
  const buildTime = {
    farm: 15, lumber: 12, quarry: 15, house: 20, mine: 30, foundry: 40, market: 35, school: 45,
    port: 60, temple: 60, barracks: 45, tower: 45, bloomery: 60, lighthouse: 120,
  };
  const rankTime = [0, 45, 75, 120, 180, 240];
  // Everything but food is gathered at this share of its base rate.
  const pace = 0.7;
  // Ages and their gifts. A castle rank grants them (rank), except the
  // beacon plans, which three voyages bring home. Older saves may hold one
  // earlier than its rank: it stays theirs.
  const tech = {
    tools: {
      name: "Bronze Working",
      rank: 2,
      desc: "Bronze Age: +30% timber and stone. Mines, foundries, markets and schools.",
    },
    sailing: {
      name: "Navigation",
      rank: 3,
      desc: "Harbors and voyages, temples and barracks.",
    },
    iron: {
      name: "Ironworking",
      rank: 4,
      desc: "Iron Age: iron ploughs (+25% food), +20% ore. Bloomeries, watchtowers and swordsmen.",
    },
    beacon: {
      name: "Beacon Engineering",
      desc: "Learned from your sailors after three voyages. Unlocks the lighthouse.",
    },
  };
  // Which age opens each building.
  const unlockOf = {
    mine: "tools", foundry: "tools", market: "tools", school: "tools",
    port: "sailing", temple: "sailing", barracks: "sailing",
    bloomery: "iron", tower: "iron",
  };
  // "Upgrade your castle to Town first." while an age has not begun.
  function locked(s, key) {
    if (!key || s.tech[key]) return "";
    if (key === "beacon") return "Complete three trading voyages first.";
    return "Upgrade your castle to " + ranks[tech[key].rank - 1].name + " first.";
  }
  const routes = {
    coastal: {
      name: "Coastal Exchange",
      desc: "Trade provisions for timber, stone and gold.",
      cost: { wood: 0, stone: 0, gold: 5, food: 15 },
      time: 45,
      reward: { wood: 25, stone: 15, gold: 22 },
    },
    spice: {
      name: "Spice Islands",
      desc: "A longer voyage with a generous gold return.",
      cost: { wood: 0, stone: 0, gold: 20, food: 35 },
      time: 70,
      reward: { wood: 0, stone: 20, gold: 65 },
    },
    royal: {
      name: "Royal Fleet",
      desc: "Supply distant kingdoms for a rich reward.",
      cost: { wood: 0, stone: 0, gold: 40, food: 60 },
      time: 100,
      reward: { wood: 0, stone: 35, gold: 120 },
    },
  };
  // Tile positions never change once placed, so a "q,r" lookup per tile list
  // (rebuilt when land is added) keeps neighbour queries O(1). Invariant: tile
  // objects are mutated in place, never replaced inside the same array.
  const lookups = new WeakMap();
  function lookup(s) {
    let entry = lookups.get(s.tiles);
    if (!entry || entry.size !== s.tiles.length) {
      entry = { size: s.tiles.length, map: new Map() };
      for (const tile of s.tiles) entry.map.set(tile.q + "," + tile.r, tile);
      lookups.set(s.tiles, entry);
    }
    return entry.map;
  }
  function neighbors(s, tile) {
    const map = lookup(s);
    const result = [];
    for (const [q, r] of directions) {
      const other = map.get(tile.q + q + "," + (tile.r + r));
      if (other) result.push(other);
    }
    return result;
  }
  function coastal(s, tile) {
    return neighbors(s, tile).length < 6;
  }
  function has(s, kind) {
    return s.tiles.some((tile) => tile.building === kind);
  }
  // Standing or still being built.
  function planned(s, kind) {
    return s.tiles.some((tile) => tile.building === kind || tile.work?.kind === kind);
  }
  function affordability(s, cost) {
    for (const resource of resources) {
      if ((s[resource] || 0) + 1e-8 < (cost[resource] || 0))
        return "Need more " + resource + ".";
    }
    return "";
  }
  function pay(s, cost) {
    for (const resource of Object.keys(cost))
      s[resource] = Math.max(0, s[resource] - cost[resource]);
  }
  function generator(seed) {
    let randomState = Number(seed) >>> 0;
    return () => {
      randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
      return randomState / 4294967296;
    };
  }
  const distance = (q, r) => Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
  // New coastline granted by a castle rank: part of the ring at radius
  // rank + 2 that touches existing land. Appended, so old indices never move.
  // New coastline granted by a castle rank, appended so old indices never
  // move. Ranks 2-4 add part of one ring (radius rank + 2). Kingdom and
  // Empire raise a whole band outward (to radius 8, then 11) and fill bays,
  // turning the island into a continent.
  function ringFor(seed, rank, tiles) {
    const random = generator((Number(seed) >>> 0) ^ (0x9e3779b9 * rank));
    const band = rank >= 5;
    const radius = band ? (rank === 5 ? 8 : 11) : rank + 2;
    const inner = band ? 1 : radius;
    const chance = band ? 0.86 : 0.62;
    const taken = new Set(tiles.map((t) => t.q + "," + t.r));
    const ring = [];
    for (let d = inner; d <= radius; d++)
      for (let q = -d; q <= d; q++)
        for (let r = -d; r <= d; r++) {
          if (distance(q, r) !== d || taken.has(q + "," + r)) continue;
          const touches = directions.some(([dq, dr]) => taken.has(q + dq + "," + (r + dr)));
          const roll = random(),
            terrainRoll = random();
          if (!touches || roll > chance) continue;
          // Bands grow outward from tiles they just raised; single rings keep
          // the original rule so saved Town/City/Capital islands still match.
          if (band) taken.add(q + "," + r);
          ring.push({
            q,
            r,
            terrain: terrainRoll < 0.24 ? "forest" : terrainRoll < 0.42 ? "rock" : "grass",
            building: null,
          });
        }
    return ring;
  }
  function landFor(seed, rank) {
    const tiles = create(seed).tiles;
    for (let k = 2; k <= rank; k++) tiles.push(...ringFor(seed, k, tiles));
    return tiles;
  }
  function create(seed = 1) {
    const random = generator(seed);
    const tiles = [];
    const missing = new Set(["3,0", "0,-3", "-3,3", "-2,-1", "2,1"]);
    for (let q = -3; q <= 3; q++) {
      for (let r = -3; r <= 3; r++) {
        if (Math.abs(q + r) > 3 || missing.has(q + "," + r)) continue;
        const roll = random();
        tiles.push({
          q,
          r,
          terrain: roll < 0.25 ? "forest" : roll < 0.43 ? "rock" : "grass",
          building: null,
        });
      }
    }
    for (const tile of tiles) {
      if (tile.q === 0 && tile.r === 0) {
        tile.terrain = "grass";
        tile.building = "hall";
      }
      if (tile.q === 1 && tile.r === 0) tile.terrain = "forest";
      if (tile.q === 0 && tile.r === 1) tile.terrain = "rock";
      if (
        (tile.q === -1 && tile.r <= 0) ||
        (tile.q === 0 && tile.r === -1) ||
        (tile.q === -3 && tile.r === 0)
      )
        tile.terrain = "grass";
    }
    return {
      seed,
      tiles,
      wood: 65,
      stone: 25,
      food: 35,
      gold: 20,
      pop: 3,
      elapsed: 0,
      ore: 0,
      bronze: 0,
      iron: 0,
      tech: {},
      voyage: null,
      trades: 0,
      won: false,
      growth: 0,
    };
  }
  const growthTime = 55;
  const upgradable = [
    "farm", "lumber", "quarry", "market", "house", "mine", "foundry", "bloomery", "barracks",
    "school", "temple", "tower",
  ];
  // Castle ranks: the one ladder of progress. Each rank-up grants land,
  // housing, output, a higher level cap and the next age (tech[key].rank).
  // Empire is the goal of the game.
  const ranks = [
    { name: "Village", cap: 2 },
    { name: "Town", cap: 3, pop: 7, cost: { wood: 100, stone: 70, gold: 50 } },
    { name: "City", cap: 4, pop: 14, cost: { wood: 210, stone: 170, gold: 135, bronze: 35 } },
    { name: "Capital", cap: 5, pop: 22, lighthouse: true, cost: { wood: 420, stone: 360, gold: 300, bronze: 80 } },
    { name: "Kingdom", cap: 5, pop: 32, cost: { wood: 700, stone: 600, gold: 500, bronze: 150, iron: 60 } },
    { name: "Empire", cap: 5, pop: 45, cost: { wood: 1100, stone: 950, gold: 800, bronze: 250, iron: 160 } },
  ];
  // Ages granted up to the current rank, on promotion and for older saves.
  function grantAges(s) {
    for (const [key, t] of Object.entries(tech)) if (t.rank && rankOf(s) >= t.rank) s.tech[key] = true;
  }
  const maxLevel = 5;
  function rankOf(s) {
    return Number.isSafeInteger(s.rank) && s.rank >= 1 && s.rank <= ranks.length
      ? s.rank
      : 1;
  }
  function levelCap(s) {
    return ranks[rankOf(s) - 1].cap;
  }
  // All building output grows by 10% per rank above Village, plus perks.
  function rankBonus(s) {
    return 1 + 0.1 * (rankOf(s) - 1) + perk(s, "output");
  }
  // Schools: 8% off upgrades and castle ranks per level of your
  // best school (up to 40% at Lv5). Counting only the best school keeps
  // build-and-demolish tricks from stacking the discount cheaply.
  function discount(s) {
    let best = 0;
    for (const tile of s.tiles) if (tile.building === "school") best = Math.max(best, levelOf(tile));
    return Math.min(0.4, 0.08 * best);
  }
  // School discount and achievement perks together, never above half.
  function costCut(s) {
    return Math.min(0.5, discount(s) + perk(s, "discount") + (s.campaign?.trait === "study" ? 0.15 : 0));
  }
  function scaled(s, cost) {
    const off = 1 - costCut(s);
    const result = {};
    for (const [key, value] of Object.entries(cost)) result[key] = Math.ceil(value * off);
    return result;
  }
  function rankCost(s, rank) {
    return scaled(s, ranks[rank - 1].cost);
  }
  // Temples: +5 happiness target per level, up to +25.
  function faith(s) {
    let levels = 0;
    for (const tile of s.tiles) if (tile.building === "temple") levels += levelOf(tile);
    return Math.min(25, 5 * levels);
  }
  // Watchtowers: +3 defence per level.
  // Realms caps their share at the garrison's own power: towers need soldiers.
  function fortification(s) {
    let levels = 0;
    for (const tile of s.tiles) if (tile.building === "tower") levels += levelOf(tile);
    return 3 * levels;
  }
  // Achievements: milestones that grant a small lasting perk, kept once
  // earned. have(s) reads plain state, the realm's counters included.
  const realmOf = (s) => s.realm || {};
  const built = (s) => s.tiles.filter((t) => t.building && t.building !== "hall").length;
  const villagers = (s) => s.pop;
  const repelled = (s) => realmOf(s).raidsRepelled || 0;
  const kingdomsWhere = (test) => (s) => (realmOf(s).kingdoms || []).filter(test).length;
  const feats = [
    { id: "builder", name: "Builder", desc: "Have 25 buildings.", need: 25, have: built, perk: { output: 0.02 } },
    { id: "architect", name: "Architect", desc: "Have 60 buildings.", need: 60, have: built, perk: { output: 0.03 } },
    {
      id: "craftsman", name: "Master craftsman", desc: "Upgrade a building to level 5.", need: 5,
      have: (s) => Math.max(1, ...s.tiles.filter((t) => upgradable.includes(t.building)).map(levelOf)),
      perk: { output: 0.02 },
    },
    { id: "crowd", name: "Bustling streets", desc: "Reach 30 villagers.", need: 30, have: villagers, perk: { happiness: 5 } },
    { id: "metropolis", name: "Metropolis", desc: "Reach 60 villagers.", need: 60, have: villagers, perk: { output: 0.03 } },
    { id: "hoard", name: "Royal hoard", desc: "Hold 1000 gold at once.", need: 1000, have: (s) => s.gold, perk: { discount: 0.03 } },
    { id: "seafarer", name: "Seafarer", desc: "Complete 10 trading voyages.", need: 10, have: (s) => s.trades, perk: { discount: 0.02 } },
    { id: "merchant", name: "Merchant prince", desc: "Fulfil 5 contracts.", need: 5, have: (s) => realmOf(s).contracts || 0, perk: { discount: 0.02 } },
    {
      id: "explorer", name: "Explorer", desc: "Settle every outer island.", need: 3,
      have: (s) => (realmOf(s).islands || []).filter((i) => i.colonized).length,
      perk: { discount: 0.05 },
    },
    { id: "shield", name: "Shield of the realm", desc: "Repel 3 raids.", raids: true, need: 3, have: repelled, perk: { defence: 5 } },
    { id: "bulwark", name: "Bulwark", desc: "Repel 10 raids.", raids: true, need: 10, have: repelled, perk: { defence: 10 } },
    {
      id: "host", name: "Great host", desc: "Command 20 soldiers.", need: 20,
      have: (s) => Object.values(realmOf(s).army || {}).reduce((sum, n) => sum + n, 0),
      perk: { defence: 5 },
    },
    { id: "conqueror", name: "Conqueror", desc: "Conquer a kingdom.", need: 1, have: kingdomsWhere((k) => k.conquered), perk: { defence: 5 } },
    { id: "diplomat", name: "Diplomat", desc: "Hold trade pacts with 2 kingdoms.", need: 2, have: kingdomsWhere((k) => k.agreement), perk: { happiness: 5 } },
    {
      id: "overlord", name: "Lord of the seas", desc: "Make every kingdom a partner or vassal.", need: 3,
      have: kingdomsWhere((k) => k.agreement || k.conquered),
      perk: { output: 0.05 },
    },
    { id: "weathered", name: "Weathered", desc: "Live through 10 storms, droughts or famines.", need: 10, have: (s) => realmOf(s).eventNumber || 0, perk: { happiness: 5 } },
    { id: "emperor", name: "Emperor", desc: "Raise your castle to Empire.", need: ranks.length, have: rankOf, perk: { output: 0.03 } },
  ];
  const featIds = new Set(feats.map((f) => f.id));
  function earned(s) {
    return Array.isArray(s.feats) ? s.feats : [];
  }
  // Peaceful kingdoms are never raided, so raid feats are not on offer there.
  function featsFor(s) {
    return feats.filter((f) => !f.raids || s.campaign?.difficulty !== "peace" || earned(s).includes(f.id));
  }
  // How far along a feat is, capped at its goal.
  function featProgress(s, feat) {
    return Math.min(feat.need, Math.floor(feat.have(s) || 0));
  }
  // Total perk of one kind ("output", "discount", "defence", "happiness").
  function perk(s, kind) {
    let total = 0;
    for (const feat of feats) if (earned(s).includes(feat.id)) total += feat.perk[kind] || 0;
    return total;
  }
  // Marks newly reached feats as earned and returns them.
  function earn(s) {
    const fresh = feats.filter((f) => !earned(s).includes(f.id) && featProgress(s, f) >= f.need);
    if (fresh.length) s.feats = [...earned(s), ...fresh.map((f) => f.id)];
    return fresh;
  }
  const busy = "Builders are still at work here.";
  const castleOf = (s) => s.tiles.find((tile) => tile.building === "hall");
  // Work under way on a tile: { kind, left, total } in seconds. A new building
  // has no `building` until it is finished, so it does nothing yet; an upgraded
  // one keeps working at its old level.
  function workTime(s, index, kind) {
    const tile = s.tiles[index];
    if (tile?.building === "hall") return rankTime[rankOf(s)] || 0;
    const factor = tile?.building ? [1.5, 2, 3, 4][levelOf(tile) - 1] || 4 : 1;
    return Math.round(buildTime[tile?.building || kind] * factor);
  }
  function begin(s, index, kind) {
    const total = workTime(s, index, kind);
    s.tiles[index].work = { kind, left: total, total };
  }
  // Called by Realms outside economy(), which hides workplaces while it runs.
  function construct(s, seconds) {
    for (const tile of [...s.tiles]) {
      if (!tile.work) continue;
      tile.work.left -= seconds;
      if (tile.work.left > 1e-8) continue;
      const kind = tile.work.kind;
      delete tile.work;
      if (kind === "hall") raiseRank(s);
      else if (tile.building) tile.level = levelOf(tile) + 1;
      else {
        tile.building = kind;
        if (kind === "lighthouse") s.won = true;
      }
    }
  }
  function validWork(s, tile) {
    const work = tile.work;
    if (work === undefined) return true;
    if (!work || typeof work !== "object" || !Number.isFinite(work.total) || work.total > 3600) return false;
    if (!Number.isFinite(work.left) || work.left <= 0 || work.left > work.total) return false;
    if (tile.building === "hall") return work.kind === "hall" && rankOf(s) < ranks.length;
    if (tile.building) return work.kind === tile.building && upgradable.includes(work.kind) && levelOf(tile) < maxLevel;
    return Object.hasOwn(buildings, work.kind) && terrainFor(work.kind) === tile.terrain;
  }
  function rankReason(s) {
    const next = ranks[rankOf(s)];
    if (!next) return "Your castle already rules an empire.";
    if (castleOf(s)?.work) return busy;
    if (next.lighthouse && !has(s, "lighthouse")) return "Light the lighthouse first.";
    if (s.pop < next.pop) return "Need " + next.pop + " villagers.";
    return affordability(s, rankCost(s, rankOf(s) + 1));
  }
  function promote(s) {
    const error = rankReason(s);
    if (error) return error;
    pay(s, rankCost(s, rankOf(s) + 1));
    begin(s, s.tiles.indexOf(castleOf(s)), "hall");
    return "";
  }
  function raiseRank(s) {
    const rank = rankOf(s) + 1;
    s.tiles.push(...ringFor(s.seed, rank, s.tiles));
    s.rank = rank;
    grantAges(s);
  }
  function levelOf(tile) {
    return Number.isSafeInteger(tile.level) && tile.level > 1
      ? Math.min(maxLevel, tile.level)
      : 1;
  }
  // Each level above the first adds half of the base output.
  function boost(tile) {
    return 1 + 0.5 * (levelOf(tile) - 1);
  }
  function capacity(s) {
    let room = 5 + 3 * (rankOf(s) - 1);
    for (const tile of s.tiles)
      if (tile.building === "house") room += 4 + 2 * (levelOf(tile) - 1);
    return room;
  }
  // Soldiers live in barracks rather than cottages.
  function garrison(s) {
    let room = 0;
    for (const tile of s.tiles)
      if (tile.building === "barracks") room += 6 + 3 * (levelOf(tile) - 1);
    return room;
  }
  function upgradeCost(s, index) {
    const tile = s.tiles[index];
    if (!tile || !upgradable.includes(tile.building)) return null;
    const base = buildings[tile.building].cost;
    const level = levelOf(tile);
    const factor = [1.5, 3, 5, 8][level - 1] || 8;
    const cost = {};
    for (const resource of ["wood", "stone", "gold"])
      cost[resource] = Math.round((base[resource] || 0) * factor);
    cost.gold = Math.max(cost.gold, [10, 30, 60, 100][level - 1] || 100);
    if (level === 2) cost.bronze = 10;
    if (level === 3) cost.bronze = 25;
    if (level === 4) cost.iron = 20;
    return scaled(s, cost);
  }
  function upgradeReason(s, index) {
    const tile = s.tiles[index];
    if (!tile || !upgradable.includes(tile.building))
      return "This building cannot be upgraded.";
    if (s.won) return "Your kingdom is complete.";
    if (tile.work) return busy;
    const level = levelOf(tile);
    if (level >= maxLevel) return "Already at the highest level.";
    if (level >= levelCap(s))
      return "Upgrade your castle to " + ranks.find((r) => r.cap > level).name + " for level " + (level + 1) + ".";
    return affordability(s, upgradeCost(s, index));
  }
  function upgrade(s, index) {
    const error = upgradeReason(s, index);
    if (error) return error;
    pay(s, upgradeCost(s, index));
    begin(s, index, s.tiles[index].building);
    return "";
  }
  // What one building adds per second (negative values are inputs it burns).
  function tileOutput(s, tile) {
    const out = {};
    const kind = tile.building;
    if (!kind) return out;
    const tools = s.tech.tools ? 1.3 : 1;
    const ironAge = !!s.tech.iron;
    const level = boost(tile) * rankBonus(s);
    const adjacent = () => neighbors(s, tile);
    const nearMarket = () =>
      adjacent().some((other) => other.building === "market") ? 1.2 : 1;
    if (kind === "farm")
      out.food =
        (0.15 + adjacent().filter((o) => o.building === "house").length * 0.025) *
        level *
        (ironAge ? 1.25 : 1);
    else if (kind === "lumber") out.wood = 0.23 * tools * nearMarket() * level;
    else if (kind === "quarry") out.stone = 0.19 * tools * nearMarket() * level;
    else if (kind === "market") out.gold = 0.1 * level;
    else if (kind === "mine") out.ore = 0.16 * nearMarket() * level * (ironAge ? 1.2 : 1);
    else if (kind === "foundry") {
      out.bronze = 0.06 * level;
      out.ore = -2 * out.bronze;
      out.wood = -out.bronze;
    } else if (kind === "bloomery") {
      out.iron = 0.045 * level;
      out.ore = -2 * out.iron;
      out.wood = -2 * out.iron;
    }
    for (const key in out) if (key !== "food") out[key] *= pace;
    // Placement and trait bonuses (campaign.js) scale what a building makes.
    if (s.campaign) {
      const factor = Campaign.factor(s, tile);
      for (const key in out) if (out[key] > 0) out[key] *= factor;
    }
    return out;
  }
  // Note: converter flows appear here, but Sim.tick only applies the four basic
  // resources; Realms.economy runs workplaces (and converters) itself.
  function rates(s) {
    const result = {
      wood: 0.14 * pace,
      stone: 0.09 * pace,
      food: 0.08 - s.pop * 0.025,
      gold: (0.045 + s.pop * 0.02) * pace,
      ore: 0,
      bronze: 0,
      iron: 0,
    };
    for (const tile of s.tiles)
      for (const [resource, amount] of Object.entries(tileOutput(s, tile)))
        result[resource] += amount;
    return result;
  }
  // The one place that says which terrain each building needs.
  function terrainFor(kind) {
    return kind === "lumber"
      ? "forest"
      : kind === "quarry" || kind === "mine"
        ? "rock"
        : "grass";
  }
  function reason(s, index, kind) {
    const tile = s.tiles[index];
    const definition = buildings[kind];
    if (!definition) return "Choose a building.";
    if (!tile) return "Choose a land tile.";
    if (s.won) return "Your kingdom is complete.";
    if (tile.building || tile.work) return "This tile is occupied.";
    const terrain = terrainFor(kind);
    if (tile.terrain !== terrain) return "Requires " + terrain + ".";
    const age = locked(s, unlockOf[kind]);
    if (age) return age;
    if (kind === "lighthouse" && planned(s, "lighthouse"))
      return has(s, "lighthouse") ? "The beacon is already lit." : busy;
    if (kind === "lighthouse" && !s.tech.beacon)
      return "Complete three trading voyages first.";
    if ((kind === "port" || kind === "lighthouse") && !coastal(s, tile))
      return "Requires a coastal meadow.";
    if (kind === "port" && planned(s, "port"))
      return has(s, "port") ? "Your island already has a harbor." : busy;
    if (kind === "lighthouse" && s.trades < 3)
      return "Complete three trading voyages first.";
    if (!neighbors(s, tile).some((other) => other.building || other.work))
      return "Build beside an existing building.";
    return affordability(s, definition.cost);
  }
  function build(s, index, kind) {
    const error = reason(s, index, kind);
    if (error) return error;
    pay(s, buildings[kind].cost);
    begin(s, index, kind);
    return "";
  }
  function remove(s, index) {
    const tile = s.tiles[index];
    const kind = tile?.building || tile?.work?.kind;
    if (!kind) return "Choose a building to remove.";
    if (tile.building === "hall") return "The castle cannot be removed.";
    if (s.won) return "Your kingdom is complete.";
    if (tile.building === "port" && s.voyage)
      return "Wait for the voyage to return.";
    const cost = buildings[kind].cost;
    for (const resource of Object.keys(cost))
      s[resource] += cost[resource] * 0.5;
    tile.building = null;
    delete tile.level;
    delete tile.work;
    return "";
  }
  function trade(s, key) {
    if (!routes[key]) return "Choose a trade route.";
    if (s.won) return "Your kingdom is complete.";
    if (!s.tech.sailing || !has(s, "port")) return "Build a harbor first.";
    if (s.voyage) return "A voyage is already at sea.";
    const error = affordability(s, routes[key].cost);
    if (error) return error;
    pay(s, routes[key].cost);
    const duration = s.campaign ? Campaign.tradeTime(s, key) : routes[key].time;
    s.voyage = { key, left: duration, duration };
    return "";
  }
  function tick(s, seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0 || s.won) return;
    // One-second slices make growth, food and expedition boundaries independent
    // of browser frame rate, including a long resumed frame.
    let remaining = seconds;
    while (remaining > 1e-9) {
      const dt = Math.min(1, remaining);
      const income = rates(s);
      for (const resource of ["wood", "stone", "food", "gold"])
        s[resource] = Math.max(0, s[resource] + income[resource] * dt);
      s.elapsed += dt;
      if (s.pop < capacity(s) && s.food >= 12) {
        s.growth += dt;
        const interval = s.campaign ? Campaign.growth(s) : growthTime;
        if (s.growth >= interval) {
          s.pop++;
          s.food -= 8;
          s.growth %= interval;
        }
      } else s.growth = 0;
      if (s.voyage) {
        s.voyage.left -= dt;
        if (s.voyage.left <= 1e-8) {
          const reward = routes[s.voyage.key].reward;
          for (const resource of Object.keys(reward))
            s[resource] += reward[resource];
          s.trades++;
          // Three voyages bring home the beacon plans; no extra research step.
          if (s.trades >= 3) s.tech.beacon = true;
          s.voyage = null;
        }
      }
      remaining -= dt;
    }
  }
  // Older saves: fill in era resources, convert retired content and grant the
  // ages their castle rank (and finished voyages) already earned.
  function migrate(s) {
    for (const key of eraResources) s[key] ??= 0;
    // Steel and gunpowder are gone: their buildings turn into the nearest
    // surviving workshop (same tile, same level) and their stores vanish.
    for (const tile of s.tiles || [])
      if (Object.hasOwn(retired.buildings, tile.building)) tile.building = retired.buildings[tile.building];
    for (const key of retired.resources) delete s[key];
    if (s.tech) {
      for (const key of retired.tech) delete s.tech[key];
      grantAges(s);
    }
    // Feats removed in later versions are dropped, not kept as dead ids.
    if (Array.isArray(s.feats)) s.feats = [...new Set(s.feats)].filter((id) => featIds.has(id));
    if (s.trades >= 3 && s.tech?.sailing) s.tech.beacon = true;
    // Decrees are tracked by name in game.js (state.paid); old index fields are unused.
    return s;
  }
  function validSave(s) {
    if (!s || !Number.isSafeInteger(s.seed) || !Array.isArray(s.tiles))
      return false;
    const fields = [
      "wood",
      "stone",
      "gold",
      "food",
      "elapsed",
      "pop",
      "growth",
      "trades",
    ];
    if (fields.some((key) => !Number.isFinite(s[key]) || s[key] < 0))
      return false;
    if (
      eraResources.some(
        (key) => s[key] !== undefined && (!Number.isFinite(s[key]) || s[key] < 0),
      )
    )
      return false;
    if (
      !Number.isSafeInteger(s.pop) ||
      s.pop < 1 ||
      !Number.isSafeInteger(s.trades)
    )
      return false;
    if (!s.tech || typeof s.tech !== "object" || Array.isArray(s.tech))
      return false;
    if (
      !Object.keys(s.tech).every(
        (key) => (Object.hasOwn(tech, key) || retired.tech.includes(key)) && s.tech[key] === true,
      )
    )
      return false;
    if (s.voyage !== null) {
      const route = s.voyage;
      if (
        !route ||
        !Object.hasOwn(routes, route.key) ||
        !Number.isFinite(route.left) ||
        route.left <= 0 ||
        route.left > routes[route.key].time
      )
        return false;
    }
    if (s.feats !== undefined && (!Array.isArray(s.feats) || !s.feats.every((id) => typeof id === "string")))
      return false;
    if (s.rank !== undefined && (!Number.isSafeInteger(s.rank) || s.rank < 1 || s.rank > ranks.length))
      return false;
    const original = { tiles: landFor(s.seed, rankOf(s)) };
    // Village and Town caps were lowered: older buildings keep their level.
    const cap = maxLevel;
    return (
      typeof s.won === "boolean" &&
      s.tiles.length === original.tiles.length &&
      original.tiles.every((base, i) => {
        const tile = s.tiles[i];
        if (
          !tile ||
          tile.q !== base.q ||
          tile.r !== base.r ||
          tile.terrain !== base.terrain
        )
          return false;
        if (!validWork(s, tile)) return false;
        if (base.building === "hall")
          return tile.building === "hall" && tile.level === undefined;
        if (
          tile.level !== undefined &&
          (!Number.isSafeInteger(tile.level) ||
            tile.level < 1 ||
            tile.level > cap ||
            !(upgradable.includes(tile.building) || Object.hasOwn(retired.buildings, tile.building)))
        )
          return false;
        return (
          tile.building === null ||
          Object.hasOwn(buildings, tile.building) ||
          Object.hasOwn(retired.buildings, tile.building)
        );
      })
    );
  }
  // Game speeds open with castle ranks; the two fastest also cost gold.
  const speedPrices = Object.freeze({ 4: 150, 8: 400 });
  const speedRanks = Object.freeze({ 2: 2, 4: 3, 8: 4 });
  // A speed bought under earlier, easier rules stays unlocked.
  function speedLimit(s) {
    if ([4, 8].includes(s.speedLimit)) return s.speedLimit;
    return rankOf(s) >= speedRanks[2] ? 2 : 1;
  }
  function unlockSpeed(s, target) {
    if (
      target !== speedLimit(s) * 2 ||
      !Object.hasOwn(speedPrices, target) ||
      rankOf(s) < speedRanks[target] ||
      !(s.gold >= speedPrices[target])
    )
      return false;
    s.gold -= speedPrices[target];
    s.speedLimit = target;
    return true;
  }
  return {
    neighbors,
    growthTime,
    maxLevel,
    ranks,
    rankOf,
    levelCap,
    rankBonus,
    rankReason,
    promote,
    levelOf,
    upgradeCost,
    upgradeReason,
    upgrade,
    speedPrices,
    speedRanks,
    pace,
    planned,
    workTime,
    construct,
    speedLimit,
    unlockSpeed,
    validSave,
    migrate,
    buildings,
    tech,
    routes,
    create,
    tick,
    build,
    remove,
    trade,
    locked,
    unlockOf,
    reason,
    capacity,
    rates,
    tileOutput,
    resources,
    eraResources,
    garrison,
    terrainFor,
    discount,
    costCut,
    feats,
    featsFor,
    featProgress,
    perk,
    earn,
    scaled,
    rankCost,
    faith,
    fortification,
  };
})();
