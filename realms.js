/* Stateful kingdom systems layered over the original island simulation. */
const Realms = (() => {
  const resources = ["wood", "stone", "food", "gold"];
  const workplaces = ["farm", "lumber", "quarry", "market"];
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
  const count = (s, kind) =>
    s.tiles.filter((tile) => tile.building === kind).length;
  const spent = (s, cost) => {
    for (const [key, amount] of Object.entries(cost)) {
      if (s[key] + 1e-8 < amount) return "Need more " + key + ".";
    }
    for (const [key, amount] of Object.entries(cost)) s[key] -= amount;
    return "";
  };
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
      !workplaces.every(
        (key) => integer(realm.jobs[key]) && integer(realm.jobSlots[key]),
      )
    )
      return false;
    if (
      !Object.entries(realm.pending).every(([key, value]) => {
        const match = /^(\d+):(wood|stone|food|gold)$/.exec(key);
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
        nextEvent: Math.floor(s.elapsed / 120 + 1) * 120,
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
        "Your beacon lights the sea. Discover and settle the outer islands.";
    }
    if (count(s, "lighthouse")) s.beaconLit = true;
    allocate(s);
    return s;
  }
  function allocate(s) {
    const realm = s.realm;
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
    return [
      "Founding Age",
      "Craft Age",
      "Seafaring Age",
      "Island Commonwealth",
    ][level(s)];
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
    if (realm.event) {
      realm.event.left -= dt;
      if (realm.event.left <= 0) {
        realm.message = "The weather has cleared. Rebuild your reserves.";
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
        " forecast. Stock supplies or prepare shelters.";
    }
    if (s.elapsed + dt >= realm.nextEvent && !realm.event) {
      const type = eventTypes[realm.eventNumber % eventTypes.length];
      realm.event = { type, left: 30, protected: realm.prepared };
      realm.prepared = false;
      realm.warned = false;
      realm.eventNumber++;
      realm.nextEvent += 120;
      realm.message =
        "A " +
        type +
        " has arrived. " +
        (realm.event.protected
          ? "Your preparations protect the kingdom."
          : "Production and morale are under strain.");
    }
  }
  function production(s) {
    const realm = s.realm;
    const original = Sim.rates(s);
    const assigned = { ...realm.jobs };
    const result = [];
    const resourceFor = {
      farm: "food",
      lumber: "wood",
      quarry: "stone",
      market: "gold",
    };
    for (let index = 0; index < s.tiles.length; index++) {
      const tile = s.tiles[index];
      const kind = tile.building;
      if (!workplaces.includes(kind) || assigned[kind] <= 0) continue;
      assigned[kind]--;
      tile.building = null;
      let without;
      try {
        without = Sim.rates(s);
      } finally {
        tile.building = kind;
      }
      const resource = resourceFor[kind];
      let amount =
        Math.max(0, original[resource] - without[resource]) *
        (0.65 + realm.happiness / 200);
      if (
        realm.event?.type === "drought" &&
        !realm.event.protected &&
        resource === "food"
      )
        amount *= 0.35;
      result.push({ index, resource, amount });
    }
    return result;
  }
  function rates(s) {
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
    for (const output of production(s))
      result[output.resource] += output.amount;
    for (const island of s.realm.islands)
      if (island.colonized && count(s, "port"))
        result[island.resource] += island.yield;
    if (count(s, "port"))
      result.gold +=
        s.realm.kingdoms.filter((kingdom) => kingdom.agreement).length * 0.2;
    if (s.realm.event?.type === "famine" && !s.realm.event.protected)
      result.food -= s.pop * 0.035;
    return result;
  }
  function economy(s, dt) {
    const realm = s.realm;
    for (const output of production(s)) {
      const key = output.index + ":" + output.resource;
      realm.pending[key] = (realm.pending[key] || 0) + output.amount * dt;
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
    const voyage = s.voyage;
    if (voyage && realm.event?.type === "storm" && !realm.event.protected)
      voyage.left += dt * 0.5;
    try {
      Sim.tick(s, dt);
    } finally {
      for (const entry of producing) entry.tile.building = entry.kind;
      if (!grow) s.growth = 0;
    }
    if (realm.event?.type === "famine" && !realm.event.protected)
      s.food = Math.max(0, s.food - s.pop * 0.035 * dt);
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
          launch(s, island.resource, island.yield * 8, { q: 4, r: 0 });
      }
      for (const kingdom of realm.kingdoms) {
        if (kingdom.agreement && count(s, "port"))
          launch(s, "gold", 1.6, { q: -4, r: 0 });
      }
    }
  }
  function step(s, dt) {
    const realm = s.realm;
    allocate(s);
    weather(s, dt);
    economy(s, dt);
    const shortage = s.food < 1;
    realm.hunger = shortage ? realm.hunger + dt : 0;
    let target = 70 + Math.min(12, (Sim.capacity(s) - s.pop) * 2);
    if (shortage) target = 18;
    if (realm.event && !realm.event.protected) target -= 15;
    target += realm.kingdoms.filter((kingdom) => kingdom.agreement).length * 3;
    realm.happiness +=
      (Math.max(10, Math.min(100, target)) - realm.happiness) *
      Math.min(1, dt / 25);
    if (realm.hunger >= 120 && s.pop > 3) {
      s.pop--;
      realm.hunger = 0;
      realm.message =
        "Food shortages drove a villager away. Staff farms and build a reserve.";
    }
    for (const kingdom of realm.kingdoms) {
      kingdom.power += dt * (0.018 + (kingdom.agreement ? 0.005 : 0));
      if (!kingdom.agreement)
        kingdom.relation = Math.max(-20, kingdom.relation - dt * 0.003);
    }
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
  function tick(s, seconds) {
    init(s);
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    s.realm.clock += seconds;
    while (s.realm.clock >= 1) {
      step(s, 1);
      s.realm.clock -= 1;
    }
  }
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
      } else {
        const employed = Object.values(realm.jobs).reduce(
          (sum, value) => sum + value,
          0,
        );
        if (employed >= s.pop) return "Every villager already has a job.";
        if (realm.jobs[id] >= count(s, id))
          return "Build another workplace first.";
        realm.jobs[id]++;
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
      if (!s.tech.sailing || !count(s, "port"))
        return "Build a harbor and research Navigation first.";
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
      if (!count(s, "port")) return "Build a harbor first.";
      const error = spent(s, { wood: 70, stone: 35, food: 30, gold: 30 });
      if (error) return error;
      island.colonized = true;
      realm.message =
        "A new colony on " + island.name + " now sends regular cargo home.";
      return "";
    }
    if (type === "envoy" || type === "pact") {
      const kingdom = realm.kingdoms.find((item) => item.id === id);
      if (!kingdom) return "Choose a neighboring kingdom.";
      if (type === "envoy") {
        if (kingdom.relation >= 90) return "Relations are already excellent.";
        const error = spent(s, { gold: 12 });
        if (error) return error;
        kingdom.relation = Math.min(100, kingdom.relation + 25);
        realm.message =
          "Your envoy improved relations with " + kingdom.name + ".";
      } else {
        if (kingdom.agreement) return "A trade agreement is already active.";
        if (kingdom.relation < 40)
          return "Send envoys to reach 40 relations first.";
        if (!s.tech.sailing || !count(s, "port"))
          return "Build a harbor and research Navigation first.";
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
                !count(s, "port") ||
                s.wood < 70 ||
                s.stone < 35 ||
                s.food < 30 ||
                s.gold < 30,
            })),
        ],
      },
    ];
  }
  return { init, tick, action, sections, age, level, happiness, rates };
})();
