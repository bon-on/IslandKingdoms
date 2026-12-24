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
      desc: "Unites the island after three successful voyages.",
    },
  };
  const tech = {
    tools: {
      name: "Iron Tools",
      desc: "Improves wood and stone production by 30%. Unlocks markets.",
      cost: { wood: 40, stone: 25, gold: 20 },
    },
    sailing: {
      name: "Navigation",
      desc: "Unlocks harbors and trading voyages.",
      cost: { wood: 60, stone: 45, gold: 35 },
    },
    beacon: {
      name: "Beacon Engineering",
      desc: "After three voyages, unlocks the lighthouse.",
      cost: { wood: 60, stone: 45, gold: 40 },
    },
  };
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
  function neighbors(s, tile) {
    return s.tiles.filter((other) =>
      directions.some(
        ([q, r]) => other.q === tile.q + q && other.r === tile.r + r,
      ),
    );
  }
  function coastal(s, tile) {
    return neighbors(s, tile).length < 6;
  }
  function has(s, kind) {
    return s.tiles.some((tile) => tile.building === kind);
  }
  function affordability(s, cost) {
    for (const resource of ["wood", "stone", "gold", "food"]) {
      if ((s[resource] || 0) + 1e-8 < (cost[resource] || 0))
        return "Need more " + resource + ".";
    }
    return "";
  }
  function pay(s, cost) {
    for (const resource of Object.keys(cost))
      s[resource] = Math.max(0, s[resource] - cost[resource]);
  }
  function create(seed = 1) {
    let randomState = Number(seed) >>> 0;
    const random = () => {
      randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
      return randomState / 4294967296;
    };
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
      tech: {},
      voyage: null,
      trades: 0,
      won: false,
      growth: 0,
    };
  }
  function capacity(s) {
    return 5 + s.tiles.filter((tile) => tile.building === "house").length * 4;
  }
  function rates(s) {
    const result = {
      wood: 0.14,
      stone: 0.09,
      food: 0.08 - s.pop * 0.025,
      gold: 0.045 + s.pop * 0.02,
    };
    const tools = s.tech.tools ? 1.3 : 1;
    for (const tile of s.tiles) {
      const adjacent = neighbors(s, tile);
      const marketBonus = adjacent.some((other) => other.building === "market")
        ? 1.2
        : 1;
      if (tile.building === "farm")
        result.food +=
          0.15 +
          adjacent.filter((other) => other.building === "house").length * 0.025;
      if (tile.building === "lumber") result.wood += 0.23 * tools * marketBonus;
      if (tile.building === "quarry")
        result.stone += 0.19 * tools * marketBonus;
      if (tile.building === "market") result.gold += 0.1;
    }
    return result;
  }
  function reason(s, index, kind) {
    const tile = s.tiles[index];
    const definition = buildings[kind];
    if (!definition) return "Choose a building.";
    if (!tile) return "Choose a land tile.";
    if (s.won) return "Your kingdom is complete.";
    if (tile.building) return "This tile is occupied.";
    const terrain =
      kind === "lumber" ? "forest" : kind === "quarry" ? "rock" : "grass";
    if (tile.terrain !== terrain) return "Requires " + terrain + ".";
    if (kind === "market" && !s.tech.tools) return "Research Iron Tools first.";
    if (kind === "port" && !s.tech.sailing) return "Research Navigation first.";
    if (kind === "lighthouse" && has(s, "lighthouse"))
      return "The beacon is already lit.";
    if (kind === "lighthouse" && !s.tech.beacon)
      return "Research Beacon Engineering first.";
    if ((kind === "port" || kind === "lighthouse") && !coastal(s, tile))
      return "Requires a coastal meadow.";
    if (kind === "port" && has(s, "port"))
      return "Your island already has a harbor.";
    if (kind === "lighthouse" && s.trades < 3)
      return "Complete three trading voyages first.";
    if (!neighbors(s, tile).some((other) => other.building))
      return "Build beside an existing building.";
    return affordability(s, definition.cost);
  }
  function build(s, index, kind) {
    const error = reason(s, index, kind);
    if (error) return error;
    pay(s, buildings[kind].cost);
    s.tiles[index].building = kind;
    if (kind === "lighthouse") s.won = true;
    return "";
  }
  function remove(s, index) {
    const tile = s.tiles[index];
    if (!tile || !tile.building) return "Choose a building to remove.";
    if (tile.building === "hall") return "The castle cannot be removed.";
    if (s.won) return "Your kingdom is complete.";
    if (tile.building === "port" && s.voyage)
      return "Wait for the voyage to return.";
    const cost = buildings[tile.building].cost;
    for (const resource of Object.keys(cost))
      s[resource] += cost[resource] * 0.5;
    tile.building = null;
    return "";
  }
  function research(s, key) {
    if (!tech[key]) return "Choose a research project.";
    if (s.won) return "Your kingdom is complete.";
    if (s.tech[key]) return "Already researched.";
    if (key === "sailing" && !s.tech.tools) return "Research Iron Tools first.";
    if (key === "beacon" && !s.tech.sailing)
      return "Research Navigation first.";
    if (key === "beacon" && s.trades < 3)
      return "Complete three trading voyages first.";
    const error = affordability(s, tech[key].cost);
    if (error) return error;
    pay(s, tech[key].cost);
    s.tech[key] = true;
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
    s.voyage = { key, left: routes[key].time };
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
        if (s.growth >= 80) {
          s.pop++;
          s.food -= 8;
          s.growth -= 80;
        }
      } else s.growth = 0;
      if (s.voyage) {
        s.voyage.left -= dt;
        if (s.voyage.left <= 1e-8) {
          const reward = routes[s.voyage.key].reward;
          for (const resource of Object.keys(reward))
            s[resource] += reward[resource];
          s.trades++;
          s.voyage = null;
        }
      }
      remaining -= dt;
    }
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
      !Number.isSafeInteger(s.pop) ||
      s.pop < 1 ||
      !Number.isSafeInteger(s.trades)
    )
      return false;
    if (!s.tech || typeof s.tech !== "object" || Array.isArray(s.tech))
      return false;
    if (
      !Object.keys(s.tech).every(
        (key) => Object.hasOwn(tech, key) && s.tech[key] === true,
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
    const original = create(s.seed);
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
        if (base.building === "hall") return tile.building === "hall";
        return (
          tile.building === null || Object.hasOwn(buildings, tile.building)
        );
      })
    );
  }
  const speedPrices = Object.freeze({ 4: 30, 8: 75 });
  function speedLimit(s) {
    return [4, 8].includes(s.speedLimit) ? s.speedLimit : 2;
  }
  function unlockSpeed(s, target) {
    if (
      target !== speedLimit(s) * 2 ||
      !Object.hasOwn(speedPrices, target) ||
      !(s.gold >= speedPrices[target])
    )
      return false;
    s.gold -= speedPrices[target];
    s.speedLimit = target;
    return true;
  }
  return {
    speedPrices,
    speedLimit,
    unlockSpeed,
    validSave,
    buildings,
    tech,
    routes,
    create,
    tick,
    build,
    remove,
    research,
    trade,
    reason,
    capacity,
    rates,
  };
})();
