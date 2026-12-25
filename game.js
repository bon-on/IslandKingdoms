const $ = (id) => document.getElementById(id);
const slot = "islandkingdoms.save.v1";
const panel = $("panel");
let state = Campaign.start(Date.now()),
  speed = 1,
  paused = false,
  portalPaused = false,
  portalMute = false,
  started = false;
let selected = null,
  last = performance.now(),
  time = 0,
  noticeUntil = 0;
let rawSave = null,
  loaded = false,
  savedRealm = null;
try {
  rawSave = localStorage.getItem(slot);
  const saved = JSON.parse(rawSave);
  if (Sim.validSave(saved)) {
    state = saved;
    loaded = true;
    savedRealm = saved.realm;
  }
} catch {}
function prepareKingdom() {
  // Migrate first: retired buildings become survivors before jobs are set.
  Sim.migrate(state);
  Campaign.init(state);
  Realms.init(state);
  delete state.inventions; // retired with the research screen
}
// Autosave soon overwrites the slot. Copy a save aside first if it could not be
// read, or if its realm (army, diplomacy...) was invalid and had to be reset.
function backupSave() {
  const lost = !loaded || (savedRealm && state.realm !== savedRealm);
  try {
    if (rawSave && lost) localStorage.setItem(slot + ".backup", rawSave);
  } catch {}
}
try {
  prepareKingdom();
} finally {
  backupSave();
}
function save() {
  try {
    localStorage.setItem(slot, JSON.stringify(state));
    $("saveError").hidden = true;
  } catch {
    $("saveError").hidden = false;
  }
}
function chime(name = "build") {
  Sound.play(name);
}
// Away: the window lost focus (another app or tab). The kingdom waits.
let away = false;
function setAway(value) {
  away = value;
  document.body.classList.toggle("away", away && started);
  syncAudio();
}
addEventListener("blur", () => setAway(true));

// The click that wakes the game only resumes it; it must not build or open
// panels. Focus may arrive just before the pointer, so treat a pointer within
// 400 ms of waking as the wake click too, and swallow its click as well.
let wokeAt = -1e9,
  swallowClick = false;
addEventListener("focus", () => {
  if (away) wokeAt = performance.now();
  setAway(false);
});
addEventListener(
  "pointerdown",
  (e) => {
    swallowClick = false; // a stale flag from a drag must not eat this press
    if (!away && performance.now() - wokeAt > 400) return;
    wokeAt = -1e9;
    setAway(false);
    swallowClick = true;
    e.stopPropagation();
    e.preventDefault();
  },
  true,
);
for (const type of ["pointerup", "click"])
  addEventListener(
    type,
    (e) => {
      if (!swallowClick) return;
      if (type === "click") swallowClick = false;
      e.stopPropagation();
      e.preventDefault();
    },
    true,
  );
function syncAudio() {
  Sound.block(portalMute || portalPaused || document.hidden || away || !started);
}
document.addEventListener("visibilitychange", syncAudio);
// kind: "" (info), "error" (shake and buzz) or "good" (green).
function notice(message, seconds = 3, kind = "") {
  const box = $("notice");
  box.textContent = message;
  box.className = kind;
  if (kind === "error") {
    void box.offsetWidth; // restart the shake animation
    box.classList.add("shake");
    Sound.play("error");
  }
  noticeUntil = performance.now() + seconds * 1000;
}
function fail(message) {
  notice(message, 3, "error");
}
// Floating "+N" over a resource counter.
function gain(resource, amount) {
  if (!(amount >= 1) || !$(resource)) return;
  const anchor = $(resource).closest("button").getBoundingClientRect();
  const pop = document.createElement("div");
  pop.className = "gain " + resource;
  pop.textContent = "+" + Math.round(amount);
  pop.style.left = anchor.left + anchor.width / 2 + "px";
  pop.style.top = anchor.bottom + 2 + "px";
  document.body.append(pop);
  setTimeout(() => pop.remove(), 1400);
  const counter = $(resource).closest("button");
  counter.classList.remove("bump");
  void counter.offsetWidth;
  counter.classList.add("bump");
}
const costText = (cost) =>
  Object.entries(cost)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => v + " " + k)
    .join(" · ");
const has = (kind) => state.tiles.some((t) => t.building === kind);
// Work under way on the castle or on a new building of this kind.
const workOn = (kind) => state.tiles.find((t) => t.work?.kind === kind && (kind === "hall" || !t.building))?.work;
const seconds = (n) => Math.ceil(n) + "s";
const labels = {
  wood: "Timber",
  stone: "Stone",
  food: "Food",
  gold: "Gold",
  pop: "Villagers",
  ore: "Ore",
  bronze: "Bronze",
  iron: "Iron",
};
// Large stocks read better as 12.3k on a narrow header.
const amount = (n) =>
  n >= 1e5 ? Math.floor(n / 1000) + "k" : n >= 1e4 ? (Math.floor(n / 100) / 10).toFixed(1) + "k" : String(Math.floor(n));
// Era resources join the header once their age begins.
const eraOf = { ore: "tools", bronze: "tools", iron: "iron" };
const known = (resource) => !eraOf[resource] || !!state.tech[eraOf[resource]];
function emblem(canvas, key) {
  const c = canvas.getContext("2d");
  const icons = {
    crest: ["#194964", "M10 14 L50 5 90 14 86 64 Q80 82 50 96 Q20 82 14 64Z"],
    wood: ["#a95529", "M10 52 L63 12 Q84 12 87 40 L34 85 Q8 90 10 52Z"],
    stone: ["#a6b9c6", "M6 68 L22 28 56 12 80 30 94 68 58 84 24 82Z"],
    food: [
      "#ef6344",
      "M50 28 C10 7 -1 55 33 88 L50 84 67 88 C101 55 90 6 50 28Z",
    ],
    gold: ["#ffbd34", "M50 8 A42 42 0 1 1 49.9 8Z"],
    ore: ["#7d6a63", "M10 70 L24 30 52 14 80 28 92 66 60 88 26 86Z"],
    bronze: ["#d0843c", "M8 62 L30 36 H92 L70 62Z M8 62 H70 V76 H8Z M70 62 L92 36 V50 L70 76Z"],
    iron: ["#8fa1ad", "M8 60 L30 34 H92 L70 60Z M8 60 H70 V76 H8Z M70 60 L92 34 V50 L70 76Z"],
    pop: [
      "#ffce8f",
      "M50 12 A21 21 0 1 1 49.9 12 M11 89 Q14 55 50 56 Q86 55 89 89Z",
    ],
  };
  const [fill, path] = icons[key];
  c.fillStyle = fill;
  c.strokeStyle = key === "crest" ? "#f1c36d" : "#51351e";
  c.lineWidth = 5;
  c.fill(new Path2D(path));
  c.stroke(new Path2D(path));
  c.fillStyle = {
    crest: "#ffd064",
    wood: "#f5bc76",
    food: "#94c94f",
    stone: "#e1ebec",
    gold: "#d88b19",
    ore: "#e07a3c",
    bronze: "#f3b878",
    iron: "#dbe6ec",
    pop: "#4ba3b0",
  }[key];
  c.fill(
    new Path2D(
      {
        crest:
          "M19 31 L36 42 50 23 64 42 81 31 71 61 29 61Z M31 65 H69 V71 H31Z",
        wood: "M22 48 C-1 49 15 95 34 79 Q45 65 22 48 M33 43 L68 18 73 21 37 49Z",
        stone: "M22 32 L54 18 74 32 45 46Z M15 64 L23 39 41 50 36 70Z",
        food: "M47 26 Q42 3 78 4 Q75 23 47 26",
        gold: "M50 20 A30 30 0 1 1 49.9 20 M50 30 L35 50 50 70 65 50Z",
        ore: "M30 40 L42 34 46 44 36 50Z M56 56 L70 50 72 62 60 66Z M48 24 L58 22 58 30 50 32Z",
        bronze: "M32 40 H86 L78 48 H26Z",
        iron: "M32 38 H86 L78 46 H26Z",
        pop: "M17 84 Q50 36 83 84Z",
      }[key],
    ),
  );
}
emblem($("crest"), "crest");
for (const [key, label] of Object.entries(labels)) {
  const b = document.createElement("button");
  b.title = label;
  b.setAttribute("aria-label", label);
  b.innerHTML =
    '<canvas width="100" height="100"></canvas><span><b id="' +
    key +
    '"></b><small id="' +
    key +
    'Rate"></small></span>';
  emblem(b.firstChild, key);
  b.onclick = economy;
  b.dataset.resource = key;
  $("resources").append(b);
}
const dockItems = {
  farm: "Farm",
  lumber: "Lumber",
  quarry: "Quarry",
  house: "Cottage",
  mine: "Mine",
  foundry: "Foundry",
  bloomery: "Bloomery",
  school: "School",
  temple: "Temple",
  barracks: "Barracks",
  tower: "Tower",
  market: "Market",
  port: "Harbor",
  lighthouse: "Lighthouse",
  trade: "Trade",
};
for (const [key, label] of Object.entries(dockItems)) {
  const b = document.createElement("button");
  b.id = "tool-" + key;
  const c = document.createElement("canvas");
  c.width = 150;
  c.height = 110;
  drawArt(c.getContext("2d"), key === "trade" ? "ship" : key, 75, 80, 108, 0);
  const name = document.createElement("span");
  name.className = "name";
  name.textContent = label;
  b.append(c, name);
  // Digits keep their original slots; the era buildings use letters.
  const hotkey =
    {
      mine: "M",
      foundry: "F",
      bloomery: "B",
      school: "S",
      temple: "T",
      barracks: "A",
      tower: "W",
    }[key] ||
    ["farm", "lumber", "quarry", "house", "market", "port", "lighthouse", "trade"].indexOf(key) + 1;
  b.dataset.hotkey = hotkey;
  b.title = label + " (" + hotkey + ")";
  const keycap = document.createElement("kbd");
  keycap.textContent = hotkey;
  b.append(keycap);
  if (Sim.buildings[key]) {
    // Cost chips, refreshed with affordability in refresh().
    const price = document.createElement("span");
    price.className = "price";
    for (const [resource, amount] of Object.entries(Sim.buildings[key].cost)) {
      if (!amount) continue;
      const chip = document.createElement("i");
      chip.className = resource;
      chip.dataset.resource = resource;
      chip.dataset.amount = amount;
      chip.textContent = amount;
      price.append(chip);
    }
    b.append(price);
  } else b.className = "special";
  b.onclick = () => {
    Sound.play("click");
    if (key === "trade") market(state.realm.contract ? 2 : marketTab);
    else choose(selected === key ? null : key);
  };
  $("dock").append(b);
}
// The age that opens each building (castle ranks grant ages).
const locks = { ...Sim.unlockOf, lighthouse: "beacon" };
// Era buildings stay hidden until their age begins.
const groups = {
  Basics: ["farm", "lumber", "quarry", "house", "market", "port", "lighthouse"],
  Industry: ["mine", "foundry", "bloomery"],
  Civic: ["school", "temple"],
  Military: ["barracks", "tower"],
};
const groupOf = (key) => Object.keys(groups).find((g) => groups[g].includes(key));
const eraBuildings = [...groups.Industry, ...groups.Civic, ...groups.Military];
let dockGroup = "Basics";
function showGroup(group) {
  dockGroup = group;
  // A tool from another tab would keep building while its button is hidden.
  if (selected && groupOf(selected) !== group) choose(null);
  refreshDock(lastHint);
}
let lastHint = null;
let castleHint = false; // the castle tile glows when it is the next step
function lockText(lock) {
  return lock === "beacon"
    ? "Complete three trading voyages first (" + state.trades + "/3)."
    : Sim.locked(state, lock);
}
const freeRock = () => state.tiles.some((t) => t.terrain === "rock" && !t.building && !t.work);
// A reason that holds no matter which tile is tapped (won, harbor exists...).
function blocker(kind) {
  if (kind === "port" && Sim.planned(state, "port")) return has("port") ? "Your island already has a harbor." : "Builders are still at work here.";
  // Some islands start with a single rock tile: point at the quarry to swap.
  const terrain = Sim.terrainFor(kind);
  if (terrain === "rock" && !freeRock())
    return "Every rocky ridge is in use. Tap a quarry and demolish it to make room.";
  for (let i = 0; i < state.tiles.length; i++) {
    const r = Sim.reason(state, i, kind);
    if (r && !/^(Requires|Build beside|This tile|Need more)/.test(r)) return r;
  }
  return "";
}
// Tiles where a building fits, ignoring cost (shortages are shown on the dock).
function spots(kind) {
  let n = 0;
  for (let i = 0; i < state.tiles.length; i++) {
    const r = Sim.reason(state, i, kind);
    if (!r || r.startsWith("Need more")) n++;
  }
  return n;
}
function refreshDock(hintKey) {
  lastHint = hintKey;
  // Category tabs appear once there is more than one category to show.
  const open = Object.keys(groups).filter((g) =>
    groups[g].some((key) => !eraBuildings.includes(key) || state.tech[locks[key]]),
  );
  if (!open.includes(dockGroup)) dockGroup = "Basics";
  const tabs = $("dockTabs");
  tabs.hidden = open.length < 2;
  document.body.classList.toggle("tabbed", !tabs.hidden);
  if (tabs.dataset.open !== open.join()) {
    tabs.dataset.open = open.join();
    tabs.replaceChildren(
      ...open.map((g) => {
        const b = document.createElement("button");
        b.textContent = g;
        b.dataset.group = g;
        b.onclick = () => {
          Sound.play("click");
          showGroup(g);
        };
        return b;
      }),
    );
  }
  for (const b of tabs.children) {
    b.setAttribute("aria-pressed", String(b.dataset.group === dockGroup));
    b.classList.toggle(
      "hint",
      b.dataset.group !== dockGroup && groups[b.dataset.group].includes(hintKey),
    );
  }
  for (const b of $("dock").children) {
    const key = b.id.slice(5);
    const lock = locks[key];
    b.classList.toggle("locked", !!lock && !state.tech[lock]);
    const group = groupOf(key);
    b.hidden =
      (eraBuildings.includes(key) && !state.tech[lock]) || (group && group !== dockGroup);
    b.classList.toggle(
      "hint",
      (key === hintKey && selected !== key) || (key === "trade" && !!state.realm.contract),
    );
    for (const chip of b.querySelectorAll(".price i"))
      chip.classList.toggle(
        "short",
        state[chip.dataset.resource] + 1e-8 < Number(chip.dataset.amount),
      );
  }
  $("council").classList.toggle("hint", hintKey === "council");
  castleHint = hintKey === "castle" || !Sim.rankReason(state);
  const rank = Sim.rankOf(state);
  // Wait for other notices (decree rewards) to finish before announcing.
  if (
    started &&
    !Sim.rankReason(state) &&
    state.rankHint !== rank &&
    performance.now() >= noticeUntil
  ) {
    state.rankHint = rank;
    notice("🏰 Your castle can grow into a " + Sim.ranks[rank].name + "! Tap the castle.", 6, "good");
  }
}
function choose(kind) {
  selected = kind;
  for (const b of $("dock").children)
    b.classList.toggle("selected", b.id === "tool-" + kind);
  notice("", 0);
  if (!kind) return;
  Sound.play("select");
  const d = Sim.buildings[kind];
  const where = {
    lumber: "a forest tile",
    quarry: "a rock tile",
    mine: "a rock tile",
    port: "a grass tile on the shore",
    lighthouse: "a grass tile on the shore",
  }[kind] || "a grass tile";
  const lock = locks[kind];
  const help =
    lock && !state.tech[lock]
      ? lockText(lock)
      : spots(kind) === 0
        ? blocker(kind) ||
          "No free spot: it needs " + where + " next to your buildings. Build outward that way first."
        : "Tap a glowing tile (" + where + " next to your buildings).";
  notice(d.name + " · " + costText(d.cost) + " · " + seconds(Sim.workTime(state, -1, kind)) + " — " + help, 8);
}
function show(title, html) {
  $("content").innerHTML = "<h2>" + title + "</h2>" + html;
  if (!panel.open) panel.showModal();
}
function action(text, fn, disabled = false) {
  const b = document.createElement("button");
  b.className = "action";
  b.textContent = text;
  b.disabled = disabled;
  b.onclick = fn;
  $("content").append(b);
}
function paragraph(text) {
  const p = document.createElement("p");
  p.textContent = text;
  $("content").append(p);
}
function projectedRates() {
  return Realms.rates(state);
}
let motionTime = 0,
  studyUntil = 0;
function row(parent, html) {
  const item = document.createElement("div");
  item.className = "row";
  item.innerHTML = html;
  parent.append(item);
  return item;
}
function rowButton(parent, text, key, disabled, tab, title) {
  const b = document.createElement("button");
  b.className = "mini";
  b.textContent = text;
  b.disabled = disabled;
  if (title) b.title = title;
  b.onclick = () => councilAction(key, tab);
  parent.append(b);
  return b;
}
const featNews = []; // earned achievements not announced yet
// Good news that would hide a notice still on screen (a rank-up's unlocks)
// waits its turn: [message, seconds].
const newsQueue = [];
function announce(message, seconds) {
  if (performance.now() >= noticeUntil) notice(message, seconds, "good");
  else newsQueue.push([message, seconds]);
}
// "+2% output, +5 defence": what a feat grants, or the sum of all earned.
function perkText(perk) {
  const words = {
    output: (v) => "+" + Math.round(v * 100) + "% output",
    discount: (v) => "−" + Math.round(v * 100) + "% upgrade costs",
    defence: (v) => "+" + v + " defence",
    happiness: (v) => "+" + v + " happiness",
  };
  return Object.entries(perk)
    .filter(([, v]) => v)
    .map(([kind, v]) => words[kind](v))
    .join(", ");
}
function achievementsTab() {
  const earned = state.feats || [];
  const title = document.createElement("h3");
  title.textContent = "Achievements · " + earned.length + "/" + Sim.featsFor(state).length;
  $("content").append(title);
  const total = perkText(
    Object.fromEntries(["output", "discount", "defence", "happiness"].map((k) => [k, Sim.perk(state, k)])),
  );
  paragraph(total ? "Perks earned: " + total + "." : "No perks earned yet.");
  const list = document.createElement("div");
  list.className = "rows";
  $("content").append(list);
  for (const feat of Sim.featsFor(state)) {
    const done = earned.includes(feat.id);
    const have = Sim.featProgress(state, feat);
    const item = row(
      list,
      "<div class=grow><b>" +
        feat.name +
        "</b><small>" +
        feat.desc +
        " · " +
        perkText(feat.perk) +
        '</small><div class=bar><i style="width:' +
        Math.round((have / feat.need) * 100) +
        '%"></i></div></div><span class=meter>' +
        (done ? "✓" : have + " / " + feat.need) +
        "</span>",
    );
    item.classList.toggle("earned", done);
  }
}
// "Power 12.5 (±15%) vs 20.0 · Losses (win / defeat) 2 / 5 · Conquer +40 gold · Tribute ..."
function battleReport(plan, k, tribute) {
  return (
    "Power " + plan.power.toFixed(1) + " (±15%) vs " + k.power.toFixed(1) +
    " · Losses (win / defeat) " + plan.wonLoss + " / " + plan.lostLoss +
    " · Conquer +" + plan.gold + " gold · Tribute " + tribute + "/min"
  );
}
function armyTab(list, disabled) {
  const realm = state.realm;
  const troops = Realms.soldiers(state);
  paragraph(
    "Upkeep per soldier: " +
      (Realms.upkeep.food * 60).toFixed(1) +
      " food · " +
      (Realms.upkeep.gold * 60).toFixed(2) +
      " gold/min",
  );
  if (realm.raid) {
    const foe = realm.kingdoms.find((k) => k.id === realm.raid.id);
    const p = document.createElement("p");
    p.className = "herald";
    p.textContent =
      "⚔ " + foe.name + " attacks in " + Math.ceil(realm.raid.left) + "s with strength " + realm.raid.strength +
      ". Your defence: " + Realms.defense(state).toFixed(1) +
      (Realms.defense(state) >= realm.raid.strength ? " — you will hold." : " — recruit now!");
    $("content").append(p);
  }
  $("content").append(list);
  row(
    list,
    "<b>Army</b><span class=meter>" + troops + " / " + Sim.garrison(state) + " soldiers</span>",
  );
  row(
    list,
    "<b>Power / defence</b><span class=meter>" +
      Realms.armyPower(state).toFixed(1) + " / " + Realms.defense(state).toFixed(1) +
      "</span>",
  );
  for (const [key, unit] of Object.entries(Realms.units)) {
    const item = row(
      list,
      "<div class=grow><b>" + unit.name + " · " + (realm.army[key] || 0) + "</b><small>Power " + unit.power + " · " +
        (state.tech[unit.tech] ? costText(unit.cost) : Sim.locked(state, unit.tech)) + "</small></div>",
    );
    rowButton(item, "Recruit", "recruit:" + key, disabled["recruit:" + key], 4);
  }
  if (!has("barracks")) paragraph("Build barracks (key A) to train soldiers.");
  const h = document.createElement("h3");
  h.textContent = "Conquest";
  $("content").append(h);
  if (Sim.rankOf(state) < 5) return paragraph("Opens at castle rank Kingdom.");
  const wars = document.createElement("div");
  wars.className = "rows";
  $("content").append(wars);
  for (const kingdom of realm.kingdoms) {
    // Commas, not dots: the row already uses " · " between its parts.
    const tribute = costText(
      Object.fromEntries(
        Object.entries(Realms.tributes[kingdom.id]).map(([k, v]) => [k, +(v * 60).toFixed(1)]),
      ),
    ).replaceAll(" · ", ", ");
    const plan=Realms.battle(state,kingdom);
    const item=row(wars,"<div class=grow><b></b><small></small></div>");
    item.querySelector("b").textContent=kingdom.name;
    const info=item.querySelector("small");
    if(kingdom.conquered){
      info.textContent="Conquered · tribute "+tribute+" per minute";
    }else if(kingdom.agreement){
      info.textContent="🤝 "+I18n.t("Trade pact");
    }else{
      const report=battleReport(plan,kingdom,tribute);
      info.textContent=report;
      rowButton(item,"Attack","attack:"+kingdom.id,disabled["attack:"+kingdom.id],4,report);
    }
  }
}
function councilAction(key, tab) {
  const error = Realms.action(state, key);
  if (error) {
    panel.close();
    fail(error);
    return;
  }
  const type = key.split(":")[0];
  chime(
    {
      job: "click",
      envoy: "coin",
      pact: "coin",
      colonize: "build",
      explore: "ship",
      recruit: "build",
      attack: state.realm.kingdoms.find((k) => k.id === key.split(":")[1])?.conquered ? "victory" : "error",
    }[type] || "select",
  );
  save();
  refresh();
  if(type==="attack"){
    show(I18n.t("Naval battle"),'<div id="battle"><span>⛵</span>⚔<span>⛵</span></div>');
    paragraph(state.realm.message);
    action("Army",()=>council(4));
    return;
  }
  council(tab, type === "job" || type === "recruit" ? "" : state.realm.message);
}
const jobInfo = {
  farm: ["Farms", "food"],
  lumber: ["Woodcutters", "wood"],
  quarry: ["Quarries", "stone"],
  market: ["Markets", "gold"],
  mine: ["Mines", "ore"],
  foundry: ["Foundries", "bronze"],
  bloomery: ["Bloomeries", "iron"],
};
// Who makes each converter input, for "short of ore" hints.
const suppliers = { ore: "mines", wood: "woodcutters", iron: "bloomeries" };
function shortText(keys) {
  return keys.map((k) => labels[k].toLowerCase()).join(", ");
}
// The castle and the council share one window. Tab -1 is the castle itself.
function councilTabs(tab) {
  const realm = state.realm;
  const tabs = document.createElement("nav");
  tabs.className = "council-tabs";
  ["Castle", "Jobs", "Seasons", "Diplomacy", "Islands", "Army", "Achievements"].forEach((name, n) => {
    const index = n - 1;
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("aria-pressed", String(index === tab));
    button.onclick = () => {
      Sound.play("click");
      if (index < 0) castle();
      else council(index);
    };
    tabs.append(button);
  });
  $("content").append(tabs);
  if (realm.raid || (realm.event && !realm.event.protected)) action("Crisis response", crisis);
  if (state.campaign.gifts) action("🎁 Merchant gift", gift);
}
// What an unsheltered disaster does while it lasts.
const disasterEffects = {
  drought: "Harvests are down.",
  storm: "Ships and freight are slow.",
  famine: "Reserves run down faster.",
};
// result: what the player's last action here did, shown once.
function council(tab = 0, result = "") {
  if (!Number.isInteger(tab)) tab = 0;
  show("Royal council", "");
  const realm = state.realm;
  councilTabs(tab);
  if (result) {
    const p = document.createElement("p");
    p.className = "herald";
    p.textContent = result;
    $("content").append(p);
  }
  if (tab === 5) {
    achievementsTab();
    return;
  }
  const section = Realms.sections(state)[tab];
  const disabled = Object.fromEntries(
    section.actions.map((item) => [item.key, item.disabled]),
  );
  const list = document.createElement("div");
  list.className = "rows";
  const harbor = state.tech.sailing && has("port");
  if (tab === 0) {
    const employed = Object.values(realm.jobs).reduce((a, b) => a + b, 0);
    paragraph(
      employed +
        " / " +
        state.pop +
        " working" +
        (employed < state.pop ? " · " + (state.pop - employed) + " idle" : "") +
        " · Happiness " +
        Math.round(Realms.happiness(state)) +
        "%",
    );
    $("content").append(list);
    let any = false;
    const flows = Realms.supply(state);
    for (const [kind, [label, resource]] of Object.entries(jobInfo)) {
      const slots = state.tiles.filter((t) => t.building === kind).length;
      if (!slots) continue;
      any = true;
      const short = new Set();
      state.tiles.forEach((t, n) => {
        if (t.building === kind) for (const k of flows[n]?.short || []) short.add(k);
      });
      const item = row(
        list,
        '<span class="dot ' +
          resource +
          '"></span><b>' +
          label +
          "</b>" +
          (short.size ? "<small class=warn>⚠ Short of " + shortText([...short]) + "</small>" : "") +
          "<span class=meter>" +
          realm.jobs[kind] +
          " / " +
          slots +
          "</span>",
      );
      rowButton(item, "−", "job:" + kind + ":-", disabled["job:" + kind + ":-"], 0, "Remove a worker");
      rowButton(item, "+", "job:" + kind + ":+", disabled["job:" + kind + ":+"], 0, "Assign a worker");
    }
    if (!any) paragraph("Build farms, woodcutters, quarries or markets to create jobs.");
    const c = state.campaign;
    action((c.auto ? "✓ " : "○ ") + "Fill open jobs automatically", () => {
      c.auto = !c.auto;
      if (c.auto) {
        c.held = 0;
        c.manual = [];
      }
      Realms.init(state);
      save();
      council(0);
    });
  } else if (tab === 1) {
    paragraph(
      realm.event
        ? section.text
        : "Next disaster in " + Math.max(0, Math.ceil(realm.nextEvent - state.elapsed)) + "s",
    );
    if (realm.event && !realm.event.protected) paragraph(disasterEffects[realm.event.type]);
    $("content").append(list);
    const prep = row(
      list,
      "<b>Prepare shelters</b><span class=meter>20 wood · 10 stone · 15 food</span>",
    );
    rowButton(prep, realm.prepared ? "Ready" : "Prepare", "prepare", disabled.prepare, 1);
    const fest = row(
      list,
      "<b>Harvest festival</b><span class=meter>+20 happiness · 20 food · 15 gold</span>",
    );
    rowButton(fest, "Celebrate", "festival", disabled.festival, 1);
    paragraph("Shelters block the next disaster.");
  } else if (tab === 2) {
    paragraph("Relations 20: no raids · 40: trade pact" + (Sim.rankOf(state) < 5 ? " (from Kingdom rank)" : ""));
    $("content").append(list);
    for (const kingdom of realm.kingdoms) {
      const pact = Math.round(20 + kingdom.power / 5);
      const width = Math.max(0, Math.min(100, ((kingdom.relation + 20) / 120) * 100));
      const item = row(
        list,
        "<div class=grow><b>" +
          kingdom.name +
          "</b><small>Power " +
          Math.floor(kingdom.power) +
          (kingdom.conquered
            ? " · conquered, pays tribute 👑"
            : kingdom.agreement
              ? " · trade partner ✓"
              : " · relations " + Math.floor(kingdom.relation) + (kingdom.relation < 20 ? " · hostile" : "")) +
          '</small><div class=bar><i style="width:' +
          width +
          '%"></i><em></em></div></div>',
      );
      if (!kingdom.conquered) {
        if(kingdom.agreement) item.querySelector("small").append(" · 🤝 "+Math.floor(kingdom.relation));
        rowButton(item, "Envoy 12g", "envoy:" + kingdom.id, disabled["envoy:" + kingdom.id], 2);
        if(!kingdom.agreement)rowButton(item, "Pact " + pact + "g 20f", "pact:" + kingdom.id, disabled["pact:" + kingdom.id], 2);
      }
    }
  } else if (tab === 4) {
    armyTab(list, disabled);
  } else {
    if (Sim.rankOf(state) < 5) paragraph("Opens at castle rank Kingdom.");
    else if (!harbor) paragraph("Build a harbor to explore.");
    $("content").append(list);
    const scout = row(
      list,
      "<div class=grow><b>Send scouts</b><small>" +
        (realm.scouting
          ? "Scouts return in " + Math.ceil(realm.scouting.left) + "s"
          : "Chart a new island · 20 food · 15 gold") +
        "</small></div>",
    );
    rowButton(scout, "Explore", "explore", disabled.explore, 3);
    const yields = { wood: "timber", stone: "stone", food: "food", gold: "gold" };
    for (const island of realm.islands) {
      const item = row(
        list,
        '<span class="dot ' +
          (island.discovered ? island.resource : "unknown") +
          '"></span><div class=grow><b>' +
          (island.discovered ? island.name : "Uncharted island") +
          "</b><small>" +
          (island.colonized
            ? "Colony · +" + (Realms.islandYield(island) * 60).toFixed(1) + " " + yields[island.resource] + "/min"
            : island.discovered
              ? "Unclaimed · rich in " + yields[island.resource]
              : "Beyond the fog") +
          "</small></div>",
      );
      if (island.discovered && !island.colonized)
        rowButton(item, "Settle", "colonize:" + island.id, disabled["colonize:" + island.id], 3, "70 wood · 35 stone · 30 food · 30 gold");
    }
    if (realm.islands.some((i) => i.discovered && !i.colonized))
      paragraph("Settle: 70 wood · 35 stone · 30 food · 30 gold");
  }
  panel.scrollTop = 0;
}
$("council").onclick = () => {
  Sound.play("click");
  const realm = state.realm;
  if (realm.raid) return council(4);
  if (realm.event || realm.nextEvent - state.elapsed <= 25) return council(1);
  // Open the tab the current decree is about.
  const next = decrees().find(t=>!t[0]&&!state.paid.includes(t[1].split(" · ")[0]));
  const tabFor = {
    "Allies overseas": 2,
    "Beyond the horizon": 3,
    "Raise an army": 4,
  };
  council(tabFor[next?.[1]?.split(" · ")[0]] ?? 0);
};
$("turn").hidden = !diorama;
$("turn").onclick = () => diorama.rotate(1);
$("home").onclick = () => {
  scale = 1;
  panX = panY = 0;
  diorama?.reset();
};
function economy() {
  show("Royal treasury", "<p>Net production per game minute, after jobs and happiness.</p>");
  const rates = projectedRates();
  const list = document.createElement("div");
  list.className = "rows";
  $("content").append(list);
  for (const [key, v] of Object.entries(rates))
    if (known(key)) row(
      list,
      '<span class="dot ' +
        key +
        '"></span><b>' +
        labels[key] +
        "</b><span class=meter>" +
        Math.floor(state[key]) +
        '</span><span class="rate ' +
        (v < 0 ? "neg" : "") +
        '">' +
        (v >= 0 ? "+" : "") +
        (60 * v).toFixed(1) +
        "/min</span>",
    );
  paragraph(
    "Population " +
      state.pop +
      " / " +
      Sim.capacity(state) +
      ". A new villager arrives every " +
      Campaign.growth(state) +
      " seconds while there is room, 12 food and happiness above 40%. Arrival costs 8 food.",
  );
  const troops = Realms.soldiers(state);
  if (troops)
    paragraph(
      "Army upkeep: " + troops + " soldiers eat " + (troops * Realms.upkeep.food * 60).toFixed(1) +
        " food and cost " + (troops * Realms.upkeep.gold * 60).toFixed(1) + " gold per minute (included above).",
    );
  if (rates.food < 0)
    paragraph("⚠ Food is running out. Build farms beside cottages and staff them in Council.");
}
// Trading voyages, shown in the Trade window's first tab.
function projects(type, embedded = false) {
  if (!embedded) show("Trading voyages", "");
  paragraph(
    state.voyage
      ? "⛵ " + Sim.routes[state.voyage.key].name + " at sea · returns in " + Math.ceil(state.voyage.left) + "s"
      : has("port")
        ? "Choose a cargo to send. Voyages so far: " + state.trades
        : "Build a harbor (City) to send ships.",
  );
  for (const [k, d] of Object.entries(Sim.routes)) {
    const card = document.createElement("div");
    card.className = "discovery";
    card.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 64 64"><path fill="#f6e7bf" stroke="#243d4c" stroke-width="2" d="M30 8V44H12Z"/><path fill="#fff6dc" stroke="#243d4c" stroke-width="2" d="M34 12V44H52Z"/><path fill="#a0603b" stroke="#243d4c" stroke-width="2" d="M6 46H58L50 56H14Z"/></svg><div><strong></strong><span></span></div>';
    card.querySelector("strong").textContent = d.name;
    card.querySelector("span").textContent =
      d.desc + " Returns " + costText(d.reward) + " in " + Campaign.tradeTime(state, k) + "s.";
    $("content").append(card);
    action(
      !has("port") ? "Build a harbor first" : costText(d.cost),
      () => {
        const error = Sim.trade(state, k);
        panel.close();
        if (error) {
          fail(error);
          return;
        }
        notice("⛵ Ship dispatched", 3, "good");
        chime("ship");
        save();
        refresh();
      },
      !has("port") || !!state.voyage,
    );
  }
}
// Trade hub: voyages, the overseas market and kingdom contracts.
let marketTab = 0,
  marketKingdom = "rose";
function market(tab = marketTab) {
  marketTab = tab;
  const realm = state.realm;
  show("Trade", "");
  const tabs = document.createElement("nav");
  tabs.className = "council-tabs";
  ["Voyages", "Market", "Contracts" + (realm.contract ? " ❗" : "")].forEach((name, index) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("aria-pressed", String(index === tab));
    button.onclick = () => {
      Sound.play("click");
      market(index);
    };
    tabs.append(button);
  });
  $("content").append(tabs);
  if (tab === 0) return projects("trade", true);
  const harbor = state.tech.sailing && has("port");
  if (!harbor) {
    paragraph("Build a harbor (City) to trade overseas.");
    return;
  }
  if (tab === 2) return contracts();
  const chips = document.createElement("nav");
  chips.className = "council-tabs";
  for (const k of realm.kingdoms) {
    const b = document.createElement("button");
    b.textContent = k.name + (k.conquered ? " 👑" : k.agreement ? " ✓" : "");
    b.setAttribute("aria-pressed", String(k.id === marketKingdom));
    b.onclick = () => {
      marketKingdom = k.id;
      market(1);
    };
    chips.append(b);
  }
  $("content").append(chips);
  const kingdom = realm.kingdoms.find((k) => k.id === marketKingdom);
  const profile = Realms.markets[kingdom.id];
  paragraph(
    kingdom.name +
      " sells " + profile.cheap.join(" and ") + " cheaply and pays well for " + profile.dear.join(" and ") + "." +
      (kingdom.conquered ? " Vassal prices: 10% better." : kingdom.agreement ? " Partner prices: 5% better." : "") +
      " Each sale lowers that price for a while.",
  );
  const blocked = Realms.tradeBlock(state, kingdom);
  if (blocked) paragraph("⚠ " + blocked);
  const list = document.createElement("div");
  list.className = "rows";
  $("content").append(list);
  for (const good of Realms.goods) {
    if (!known(good)) continue;
    const q = Realms.price(state, kingdom, good);
    const lotPrice = Realms.quote(state, kingdom, good);
    const n = Realms.lot[good];
    const trend = q.sell > q.base * 1.05 ? " ▲" : q.sell < q.base * 0.7 ? " ▼" : "";
    const item = row(
      list,
      '<span class="dot ' + good + '"></span><div class=grow><b>' + labels[good] + " ×" + n + trend +
        "</b><small>Sell " + lotPrice.sell + "g · Buy " + lotPrice.buy + "g · you have " +
        amount(state[good] || 0) + "</small></div>",
    );
    const act = (type) => () => {
      const error = Realms.action(state, type + ":" + kingdom.id + ":" + good);
      if (error) return fail(error);
      chime("coin");
      save();
      refresh();
      market(1);
    };
    for (const [type, text, off] of [
      ["sell", "Sell", !!blocked || (state[good] || 0) < n],
      ["buy", "Buy", !!blocked || state.gold < lotPrice.buy],
    ]) {
      const b = document.createElement("button");
      b.className = "mini";
      b.textContent = text;
      b.disabled = off;
      b.onclick = act(type);
      item.append(b);
    }
  }
}
function contracts() {
  const realm = state.realm;
  const c = realm.contract;
  paragraph("Kingdoms post one contract at a time. Fill it for gold and +10 relations; a missed deadline costs 5 relations. Fulfilled so far: " + (realm.contracts || 0) + ".");
  if (!c) {
    paragraph(
      realm.kingdoms.every((k) => k.conquered)
        ? "Every kingdom serves your crown: no one is left to post contracts."
        : realm.nextContract === undefined
          ? "The first contract arrives about a minute after your harbor opens."
          : "No contract right now. The next one arrives in about " +
            Math.max(0, Math.ceil(realm.nextContract - state.elapsed)) +
            "s.",
    );
    return;
  }
  const kingdom = realm.kingdoms.find((k) => k.id === c.id);
  const list = document.createElement("div");
  list.className = "rows";
  $("content").append(list);
  const item = row(
    list,
    '<span class="dot ' + c.good + '"></span><div class=grow><b>' + kingdom.name + " wants " + c.amount + " " + labels[c.good].toLowerCase() +
      "</b><small>Reward " + c.reward + " gold · " + Math.ceil(c.left) + "s left · you have " + amount(state[c.good] || 0) + "</small></div>",
  );
  const b = document.createElement("button");
  b.className = "mini";
  b.textContent = "Deliver";
  b.disabled = (state[c.good] || 0) < c.amount;
  b.onclick = () => {
    const error = Realms.action(state, "deliver");
    if (error) return fail(error);
    chime("victory");
    save();
    refresh();
    market(2);
  };
  item.append(b);
  if ((state[c.good] || 0) < c.amount)
    paragraph("Short of " + labels[c.good].toLowerCase() + "? Another kingdom's market may sell it.");
}
function stats() {
  const colonies = state.realm.islands.filter((i) => i.colonized).length;
  const allies = state.realm.kingdoms.filter((k) => k.agreement).length;
  const list = document.createElement("div");
  list.className = "stats";
  for (const [value, label] of [
    [state.pop, "villagers"],
    [state.trades, "voyages"],
    [colonies + "/3", "colonies"],
    [allies, "allies"],
    ["Day " + (1 + Math.floor(state.elapsed / 60)), "reign"],
  ]) {
    const item = document.createElement("div");
    item.innerHTML = "<b></b><small></small>";
    item.querySelector("b").textContent = value;
    item.querySelector("small").textContent = label;
    list.append(item);
  }
  $("content").append(list);
}
// Shown once, when the castle becomes an Empire: the goal of the game.
function victory() {
  chime("victory");
  show(
    "🏆 Empire!",
    "<p>From a village of three to an empire across the sea. Your reign is complete, and you can keep ruling as long as you like.</p>",
  );
  stats();
  action("Continue ruling", () => panel.close());
  action("Found a new kingdom", confirmNewGame);
}
function newGame(options = {}) {
  state = Campaign.start(Date.now());
  state.campaign = { difficulty: options.difficulty };
  studyUntil = 0;
  prepareKingdom();
  diorama?.reset();
  scale = 1;
  panX = panY = 0;
  paused = false;
  speed = 1;
  choose(null);
  panel.close();
  save();
  refresh();
}
function confirmNewGame() {
  show("Start over?", "<p>This replaces your saved kingdom.</p>");
  action("Keep playing", () => panel.close());
  action("Replace kingdom", () => configure());
}
function menu() {
  show(
    "Island Kingdoms",
    "<p>Build beside your castle and tap the castle to grow it. Each castle rank opens a new age: Town brings bronze, City the sea, Capital iron, Kingdom the wider world. Raise an Empire to win. Your island saves automatically.</p><p class=keys>Keys: 1–7 basics · M mine · F foundry · B bloomery · S school · T temple · A barracks · W tower · 8 trade · C council · Space pause · Esc cancel · Shift-click to build repeatedly</p>",
  );
  action("Sound effects: " + (Sound.settings.sfx ? "on" : "off"), () => {
    Sound.toggle("sfx");
    Sound.play("click");
    menu();
  });
  action("Music: " + (Sound.settings.music ? "on" : "off"), () => {
    Sound.toggle("music");
    menu();
  });
  // Both names, so a player in the wrong language can still find their own.
  // Switching saves and reloads the page.
  action("🌐 English / 한국어", () => {
    save();
    I18n.set(I18n.lang === "ko" ? "en" : "ko");
  });
  action("Return to island", () => panel.close());
  action("New island", confirmNewGame);
}
// What each castle rank opens, shown before and after the upgrade.
const rankUnlocks = {
  2: "Bronze Age · mines, foundries, markets, schools · a kingdom trait",
  3: "harbors and voyages, temples, barracks and spearmen · raids begin",
  4: "Iron Age · bloomeries, watchtowers, swordsmen",
  5: "outer islands, trade pacts and conquest",
  6: "the Empire: the goal of your reign",
};
// The castle grows the whole kingdom: land, housing, output, level caps.
function castle() {
  const rank = Sim.rankOf(state);
  const now = Sim.ranks[rank - 1];
  const next = Sim.ranks[rank];
  show(
    "Castle · " + now.name,
    "",
  );
  councilTabs(-1);
  const ladder = document.createElement("div");
  ladder.className = "ranks";
  Sim.ranks.forEach((r, n) => {
    const step = document.createElement("span");
    step.textContent = r.name;
    step.className = n < rank ? "done" : n === rank ? "next" : "";
    ladder.append(step);
  });
  $("content").append(ladder);
  const list = document.createElement("div");
  list.className = "rows";
  $("content").append(list);
  row(list, "<b>Buildings up to</b><span>Lv " + Sim.levelCap(state) + "</span>");
  row(list, "<b>Kingdom output</b><span>+" + Math.round((Sim.rankBonus(state) - 1) * 100) + "%</span>");
  row(list, "<b>Castle housing</b><span>" + (5 + 3 * (rank - 1)) + " villagers</span>");
  if (Sim.discount(state))
    row(list, "<b>School discount</b><span>−" + Math.round(Sim.discount(state) * 100) + "% on upgrades and ranks</span>");
  if (Sim.perk(state, "discount"))
    row(list, "<b>Achievement discount</b><span>−" + Math.round(Sim.perk(state, "discount") * 100) + "% on upgrades and ranks</span>");
  if (rank >= 2)
    action(
      state.campaign.trait ? "👑 Kingdom trait · " + traitInfo[state.campaign.trait][0] : "👑 Choose a kingdom trait",
      traits,
    );
  if (next) {
    const h = document.createElement("h3");
    h.textContent = "Next: " + next.name;
    $("content").append(h);
    const needs = document.createElement("div");
    needs.className = "rows";
    $("content").append(needs);
    const check = (ok, text) =>
      row(needs, '<b>' + (ok ? "✓ " : "✗ ") + text + "</b>").classList.toggle("missing", !ok);
    if (next.lighthouse) check(has("lighthouse"), "Lighthouse lit (3 voyages, then build it on the coast)");
    check(state.pop >= next.pop, next.pop + " villagers (" + state.pop + " now)");
    const price = Sim.rankCost(state, rank + 1);
    check(!Object.entries(price).some(([k, v]) => state[k] + 1e-8 < v), costText(price));
    const perks = document.createElement("p");
    perks.className = "perks";
    perks.textContent =
      "Rewards: new coastline to build on · +3 housing · +10% output" +
      (next.cap > now.cap ? " · buildings up to Lv " + next.cap : "");
    $("content").append(perks);
    const opens = rankUnlocks[rank + 1];
    if (opens) {
      const p = document.createElement("p");
      p.className = "unlocks";
      p.textContent = "Unlocks: " + opens;
      $("content").append(p);
    }
    const error = Sim.rankReason(state);
    const hall = state.tiles.findIndex((t) => t.building === "hall");
    const work = state.tiles[hall].work;
    if (work) paragraph("🔨 Under construction · " + seconds(work.left) + " left");
    else action(
      "Upgrade to " + next.name + (error ? "" : " · " + costText(price) + " · " + seconds(Sim.workTime(state, hall))),
      () => {
        const problem = Sim.promote(state);
        panel.close();
        if (problem) {
          fail(problem);
          return;
        }
        underway("Castle", hall);
      },
      !!error,
    );
  } else paragraph("👑 Your castle rules an empire. Long may it reign.");
  action("Royal treasury", economy);
}
function underway(name, i) {
  chime();
  notice("🔨 " + name + " · " + seconds(state.tiles[i].work.left), 3);
  save();
  refresh();
}
// The builders finished tile i. fresh: a new building rather than an upgrade;
// land: how many tiles there were before.
function finished(i, fresh, land) {
  const tile = state.tiles[i];
  diorama?.celebrate(i);
  if (tile.building === "hall") {
    const rank = Sim.rankOf(state);
    for (let n = land; n < state.tiles.length; n++) diorama?.raise?.(n);
    chime("victory");
    notice(
      "🏰 Your castle is now a " + Sim.ranks[rank - 1].name + "! " + (rankUnlocks[rank] ? "New: " + rankUnlocks[rank] : "New land rises from the sea."),
      8,
      "good",
    );
  } else if (tile.building === "lighthouse") {
    chime("victory");
    notice("🗼 The lighthouse is lit! Your castle can now become a Capital.", 6, "good");
  } else {
    const name = Sim.buildings[tile.building].name;
    chime(fresh ? "build" : "upgrade");
    // Routine news must not hide a message still being read.
    if (performance.now() >= noticeUntil)
      notice(fresh ? "✓ " + name + " is ready." : "★ " + name + " upgraded to level " + Sim.levelOf(tile), 3, "good");
  }
}
// A tile whose new building is still going up.
function site(i) {
  const { kind, left } = state.tiles[i].work;
  show(Sim.buildings[kind].name, "<p>" + Sim.buildings[kind].desc + "</p>");
  paragraph("🔨 Under construction · " + seconds(left) + " left");
  demolish(i, "Cancel · recover 50%");
}
function demolish(i, label) {
  action(label, () => {
    const error = Sim.remove(state, i);
    panel.close();
    if (error) {
      fail(error);
      return;
    }
    chime("demolish");
    notice("Materials recovered");
    save();
    refresh();
  });
}
function describe(i) {
  const tile = state.tiles[i];
  const d = Sim.buildings[tile.building];
  const level = Sim.levelOf(tile);
  show(
    d.name + (Sim.upgradeCost(state, i) ? " · Lv " + level : ""),
    "<p>" + d.desc + "</p>",
  );
  const yields = Sim.tileOutput(state, tile);
  const output = Object.keys(yields).find((k) => yields[k] > 0) || null;
  if (output) {
    const burns = Object.entries(yields)
      .filter(([, v]) => v < 0)
      .map(([k, v]) => (-v * 60).toFixed(1) + " " + labels[k].toLowerCase());
    paragraph(
      "Base output +" +
        (yields[output] * 60).toFixed(1) +
        " " +
        labels[output].toLowerCase() +
        "/min when staffed" +
        (burns.length ? ", using " + burns.join(" and ") + "/min" : "") +
        ".",
    );
  }
  if (output) {
    // Mirrors Realms staffing: highest level first, then tile order.
    const kind = tile.building;
    const rank = state.tiles
      .map((t, n) => n)
      .filter((n) => state.tiles[n].building === kind)
      .sort((a, b) => Sim.levelOf(state.tiles[b]) - Sim.levelOf(state.tiles[a]) || a - b)
      .indexOf(i);
    const staffed = rank < (state.realm.jobs[kind] || 0);
    paragraph(
      staffed
        ? "✓ Staffed by a villager."
        : "⚠ Unstaffed: assign a worker in Council → Jobs, or this building produces nothing.",
    );
    const flow = staffed && Realms.supply(state)[i];
    if (!staffed || flow?.short.length) action("Jobs", () => council(0));
    if (flow?.short.length && has("port")) action("Market", () => market(1));
    if (flow?.short.length)
      paragraph(
        "⚠ Short of " + shortText(flow.short) + ": working at " + Math.floor(flow.share * 100) +
          "% speed. Staff or build more " + flow.short.map((k) => suppliers[k]).join(", ") + ".",
      );
  }
  if (tile.building === "house")
    paragraph("Houses " + (4 + 2 * (level - 1)) + " villagers.");
  if (tile.building === "school")
    paragraph("Your best school sets the discount: −" + Math.round(Sim.discount(state) * 100) + "% (8% per level, max 40% at Lv 5).");
  if (tile.building === "temple")
    paragraph("This temple adds " + 5 * level + " happiness. All temples: +" + Sim.faith(state) + " (max 25).");
  if (tile.building === "tower")
    paragraph(
      "All towers add up to " + Sim.fortification(state) +
        " defence, but never more than your army's own power (" + Realms.armyPower(state).toFixed(1) + "): towers need soldiers.",
    );
  if (tile.building === "barracks")
    paragraph("Houses " + (6 + 3 * (level - 1)) + " soldiers. Recruit in Council → Army.");
  if (tile.work)
    paragraph("🔨 Upgrading to Lv " + (level + 1) + " · " + seconds(tile.work.left) + " left");
  else if (Sim.upgradeCost(state, i)) {
    const error = Sim.upgradeReason(state, i);
    const maxed = level >= Sim.maxLevel;
    action(
      maxed
        ? "★ Highest level"
        : "Upgrade to Lv " +
            (level + 1) +
            " · " +
            (error && !error.startsWith("Need")
              ? error
              : costText(Sim.upgradeCost(state, i)) + " · " + seconds(Sim.workTime(state, i))),
      () => {
        const problem = Sim.upgrade(state, i);
        panel.close(); // time stands still while a window is open
        if (problem) {
          fail(problem);
          return;
        }
        underway(d.name, i);
      },
      maxed || (!!error && !error.startsWith("Need")),
    );
  }
  if (tile.building === "port")
    action("Trade overseas", () => market(0));
  // Rock is scarce: once every ridge is taken, a quarry can make way for a mine.
  if (tile.building === "quarry" && !tile.work && state.tech.tools && !freeRock())
    action(
      "Replace with a mine · " + costText(Sim.buildings.mine.cost),
      () => {
        // Try the mine on the empty tile first; keep the quarry if it fails.
        const level = tile.level;
        tile.building = null;
        delete tile.level;
        const blocked = Sim.reason(state, i, "mine");
        tile.building = "quarry";
        if (level) tile.level = level;
        panel.close();
        if (blocked) {
          fail(blocked);
          return;
        }
        Sim.remove(state, i);
        Sim.build(state, i, "mine");
        underway(Sim.buildings.mine.name, i);
      },
      !canAfford("mine"),
    );
  if (tile.building === "lighthouse") stats();
  if (tile.building !== "lighthouse") demolish(i, "Demolish · recover 50%");
}
function interact(i) {
  if (i <= -2) {
    council(3);
    return;
  }
  if (i < 0) {
    choose(null);
    return;
  }
  const tile = state.tiles[i];
  if (selected) {
    const kind = selected;
    const error = Sim.build(state, i, kind);
    if (error) {
      fail(error);
      return;
    }
    // Shift keeps the tool for repeated placement while it stays affordable.
    if (!shiftHeld || kind === "lighthouse" || !canAfford(kind)) choose(null);
    underway(Sim.buildings[kind].name, i);
    return;
  }
  if (tile.building === "hall") {
    castle();
    return;
  }
  if (tile.building) {
    describe(i);
    return;
  }
  if (tile.work) {
    site(i);
    return;
  }
  show(
    { grass: "Meadow", forest: "Forest", rock: "Rocky ridge" }[tile.terrain],
    "<p>Choose a building for this tile.</p>",
  );
  for (const [k, d] of Object.entries(Sim.buildings)) {
    if (
      Sim.terrainFor(k) !== tile.terrain
    )
      continue;
    const error = Sim.reason(state, i, k);
    const gain = error ? "" : preview(i, k);
    action(
      d.name + " · " + (error || costText(d.cost) + " · " + seconds(Sim.workTime(state, i, k)) + (gain ? " · " + gain : "")),
      () => {
        panel.close();
        choose(k);
        interact(i);
      },
      !!error,
    );
  }
}
function canAfford(kind) {
  const cost = Sim.buildings[kind].cost;
  return Object.keys(cost).every((k) => state[k] + 1e-8 >= cost[k]);
}
function decreeReward(i) {
  return { wood: 12 + 4 * i, stone: 8 + 3 * i, food: 8 + 2 * i, gold: 8 + 3 * i };
}
// Royal decrees walk the player up the castle ladder, one age at a time.
// Each pays a reward once done, in any order; the quest box shows the first
// unfinished one. [done, title, tip, dock button, "castle" or "council"]
function decrees() {
  const rock = freeRock();
  return [
    // Village · Stone Age
    [has("farm"), "Feed the village", "Build a farm on grass beside the castle.", "farm"],
    [has("lumber"), "Gather timber", "Place a woodcutter in a nearby forest.", "lumber"],
    [has("quarry"), "Cut stone", "Build a quarry on a rocky ridge.", "quarry"],
    [has("house"), "Make room", "Build a cottage: more villagers, more taxes.", "house"],
    rankDecree(2, "Raise a town"),
    // Town · Bronze Age
    [!!state.campaign.trait, "Choose a specialty", "Tap the castle and choose what your kingdom is known for.", "castle"],
    [
      has("mine"),
      "Dig for ore",
      rock ? "Build a mine on a rock tile (key M)." : "All rock tiles are taken: demolish a quarry, then build a mine there.",
      "mine",
    ],
    [
      state.bronze >= 15 || Sim.rankOf(state) >= 3,
      "Cast bronze · " + Math.min(15, Math.floor(state.bronze)) + "/15",
      has("foundry")
        ? "Staff the foundry in Council → Jobs. It needs ore and timber."
        : "Build a foundry (key F): it turns ore and timber into bronze.",
      has("foundry") ? "council" : "foundry",
    ],
    [has("school"), "Open a school", "Build a school (key S): upgrades and castle ranks get cheaper.", "school"],
    rankDecree(3, "Found a city"),
    // City · the sea
    [has("port"), "Reach the sea", "Build a harbor on a coastal meadow.", "port"],
    [
      state.trades >= 3,
      "Trade abroad · " + Math.min(3, state.trades) + "/3",
      state.voyage ? "Ship returns in " + Math.ceil(state.voyage.left) + "s" : "Send a ship from Trade.",
      state.voyage ? null : "trade",
    ],
    [
      state.beaconLit,
      "Light the coast",
      spots("lighthouse")
        ? "Pick Lighthouse in the dock, then tap a glowing shore tile."
        : "Build toward the shore: the lighthouse needs free grass at the water's edge.",
      "lighthouse",
    ],
    [
      // Sticky: losing soldiers in battle must not undo the decree.
      (state.mustered ||= has("barracks") && Realms.soldiers(state) >= 5),
      "Raise an army · " + Math.min(5, Realms.soldiers(state)) + "/5",
      has("barracks")
        ? "Recruit spearmen in Council → Army. Raids have begun."
        : "Build barracks (key A). Cities attract raiders.",
      has("barracks") ? "council" : "barracks",
    ],
    [
      (state.realm.contracts || 0) > 0,
      "Strike a bargain",
      state.realm.contract
        ? "A kingdom wants goods: open Trade → Contracts and deliver them."
        : "Trade in Trade → Market while you wait for a kingdom's contract.",
      "trade",
    ],
    rankDecree(4, "Crown the capital"),
    // Capital · Iron Age
    [
      state.iron >= 25 || Sim.rankOf(state) >= 5,
      "Forge iron · " + Math.min(25, Math.floor(state.iron)) + "/25",
      has("bloomery")
        ? "Staff the bloomery: 2 ore and 2 timber make 1 iron."
        : "Build a bloomery (key B) to forge iron.",
      has("bloomery") ? "council" : "bloomery",
    ],
    [has("tower"), "Guard the walls", "Build a watchtower (key W): it adds defence against raids.", "tower"],
    rankDecree(5, "Proclaim a kingdom"),
    // Kingdom · the wider world
    [
      state.realm.kingdoms.some((k) => k.agreement || k.conquered),
      "Allies overseas",
      (() => {
        // Spell out the two steps: envoys raise relations, then the pact.
        const best = Math.max(...state.realm.kingdoms.map((k) => k.relation));
        return best >= 40
          ? "Council → Diplomacy: relations are high enough, sign a trade pact."
          : "Council → Diplomacy: send envoys (12 gold, +25 relations) until one kingdom reaches 40, then sign a pact.";
      })(),
      "council",
    ],
    [
      state.realm.islands.some((i) => i.colonized),
      "Beyond the horizon",
      "Open Council → Islands to discover and settle another island.",
      "council",
    ],
    rankDecree(6, "Found an empire"),
  ];
}
function rankDecree(rank, title) {
  const reason = Sim.rankOf(state) === rank - 1 && !workOn("hall") ? Sim.rankReason(state) : "";
  return [
    Sim.rankOf(state) >= rank,
    title,
    "Tap your castle and upgrade it to " + Sim.ranks[rank - 1].name + "." + (reason ? " " + reason : ""),
    "castle",
  ];
}
function refresh() {
  const rates = projectedRates();
  for (const k of Object.keys(labels)) {
    $(k).closest("button").hidden = !known(k);
    $(k).textContent = amount(state[k]);
    $(k + "Rate").textContent =
      k === "pop"
        ? "of " + Sim.capacity(state)
        : (rates[k] >= 0 ? "+" : "") + (rates[k] * 60).toFixed(1) + "/m";
  }
  $("age").textContent =
    Sim.ranks[Sim.rankOf(state) - 1].name + " · " + Realms.age(state) + " · Day " + (1 + Math.floor(state.elapsed / 60));
  $("council").textContent =
    "Council · " + Math.round(Realms.happiness(state)) + "%";
  const event = state.realm.event;
  document.body.dataset.weather =
    event && !event.protected ? event.type : "";
  if (state.realm.raid) {
    document.body.dataset.weather = "raid";
    $("council").textContent = "⚔ RAID · " + Math.ceil(state.realm.raid.left) + "s";
  } else if (event)
    $("council").textContent =
      event.type.toUpperCase() + " · " + Math.ceil(event.left) + "s";
  else if (state.realm.nextEvent - state.elapsed <= 25 && !state.realm.prepared && state.campaign.difficulty !== "peace")
    $("council").textContent =
      "Prepare · " + Math.ceil(state.realm.nextEvent - state.elapsed) + "s";
  $("council").dataset.gift=String(state.campaign.gifts>0&&!state.realm.raid);
  const tasks = decrees();
  // Rewards are remembered by decree name. Saves from before names were
  // kept (or from before this list) count what is already done as paid.
  const ids = tasks.map((t) => t[1].split(" · ")[0]);
  if (!Array.isArray(state.paid) || !state.paid.every((id) => typeof id === "string"))
    state.paid = ids.filter((id, i) => tasks[i][0]);
  // Decree list v7 (castle ladder): decrees new to this list that an older
  // kingdom has already done count as paid, so loading pays nothing extra.
  if (state.decreeList !== 7) {
    for (const [i, id] of ids.entries())
      if (tasks[i][0] && !state.paid.includes(id) && ["Make room", "Choose a specialty"].includes(id)) state.paid.push(id);
    state.decreeList = 7;
  }
  for (const [i, id] of ids.entries()) if (state.paid.includes(id)) tasks[i][0] = true;
  const due = ids.filter((id, i) => tasks[i][0] && !state.paid.includes(id));
  if (due.length) {
    const total = { wood: 0, stone: 0, food: 0, gold: 0 };
    const names = [];
    for (const id of due) {
      for (const [k, v] of Object.entries(decreeReward(ids.indexOf(id)))) {
        state[k] += v;
        total[k] += v;
      }
      names.push(id);
      state.paid.push(id);
    }
    for (const [k, v] of Object.entries(total)) gain(k, v);
    const unlocked = names.includes("Trade abroad")
      ? " — 🗼 Lighthouse unlocked: your sailors brought home beacon plans!"
      : "";
    announce("👑 Decree fulfilled: " + names.join(", ") + " · royal reward " + costText(total) + unlocked, unlocked ? 8 : 5);
    chime("decree");
    $("quest").classList.remove("flash");
    void $("quest").offsetWidth;
    $("quest").classList.add("flash");
    save();
  }
  // Achievements are earned at once, so a brief milestone (1000 gold) is
  // never missed; only the announcement waits for other notices to end.
  if (started) {
    const fresh = Sim.earn(state);
    if (fresh.length) {
      featNews.push(...fresh);
      save();
    }
    if (newsQueue.length && performance.now() >= noticeUntil) notice(newsQueue[0][0], newsQueue.shift()[1], "good");
    if (featNews.length && performance.now() >= noticeUntil) {
      notice(
        "🏆 " + featNews.map((f) => "Achievement: " + f.name + " · " + perkText(f.perk)).join(" — "),
        6,
        "good",
      );
      featNews.length = 0;
      chime("victory");
    }
  }
  // The quest box: the final goal on top, then the next decree.
  const index = tasks.findIndex((t) => !t[0]);
  const current = tasks[index];
  const rank = Sim.rankOf(state);
  $("objective").textContent = "GOAL · EMPIRE " + rank + "/" + Sim.ranks.length;
  $("goal").textContent = current ? current[1] : "👑 Empire";
  // Already being built: nothing to do but wait.
  const pending = current && workOn(current[3] === "castle" && current[1] !== "Choose a specialty" ? "hall" : current[3]);
  $("tip").textContent = pending ? "Under construction · " + seconds(pending.left) + " left" : current ? current[2] : "Your empire is complete. Keep ruling as long as you like.";
  $("reward").textContent = current ? "Reward: " + costText(decreeReward(index)) : "";
  $("progress").innerHTML = Sim.ranks.map((r, n) => '<i class="' + (n < rank ? "done" : "") + '"></i>').join("");
  refreshDock(current && !pending ? current[3] : null);
  // The Empire's victory screen, once per kingdom.
  if (started && rank === Sim.ranks.length && !state.crowned && !panel.open) {
    state.crowned = true;
    save();
    victory();
  }
  $("pause").textContent = paused ? "▶" : "Ⅱ";
  $("pause").ariaLabel = paused ? "Resume" : "Pause";
  for (const b of $("speeds").children) {
    const value = Number(b.dataset.speed);
    b.classList.toggle("active", value === speed);
    b.classList.toggle("locked", value > Sim.speedLimit(state));
    b.ariaPressed = String(value === speed);
  }
}
$("pause").onclick = () => {
  paused = !paused;
  refresh();
};
function setSpeed(target) {
  if (target === speed) return;
  if (target <= Sim.speedLimit(state)) {
    speed = target;
    Sound.play("click");
    notice("⏩ Speed " + speed + "×", 1.5);
    refresh();
    return;
  }
  const price = Sim.speedPrices[target];
  const needed = Sim.speedLimit(state) * 2;
  show(
    "Unlock " + target + "× speed",
    "<p>Faster speeds open as your castle grows: 2× at Town, 4× at City, 8× at Capital. 4× and 8× also cost gold, once per kingdom.</p>",
  );
  if (target !== needed) {
    paragraph("Unlock " + needed + "× first.");
    action("Close", () => panel.close());
    return;
  }
  if (Sim.rankOf(state) < Sim.speedRanks[target]) {
    paragraph("Upgrade your castle to " + Sim.ranks[Sim.speedRanks[target] - 1].name + " first.");
    action("Close", () => panel.close());
    return;
  }
  paragraph("Treasury · " + Math.floor(state.gold) + " gold");
  if (state.gold < price)
    paragraph(
      "Collect " + (price - Math.floor(state.gold)) + " more gold to unlock.",
    );
  action(
    "Unlock " + target + "× · " + price + " gold",
    () => {
      if (!Sim.unlockSpeed(state, target)) return;
      speed = target;
      save();
      panel.close();
      chime("coin");
      refresh();
    },
    state.gold < price,
  );
  action("Keep " + speed + "×", () => panel.close());
}
for (const b of $("speeds").children)
  b.onclick = () => setSpeed(Number(b.dataset.speed));
$("menu").onclick = menu;
$("custom").textContent=I18n.t("New game options");
$("custom").onclick=()=>configure();
$("close").onclick = () => panel.close();
function zoom(by) {
  scale = Math.min(4, Math.max(0.65, scale * by));
  if (scale <= 1) panX = panY = 0;
}
$("plus").onclick = () => zoom(1.2);
$("minus").onclick = () => zoom(1 / 1.2);
sea.onwheel = (e) => zoom(e.deltaY < 0 ? 1.1 : 0.91);
let drag, pinch;
const touches = new Map();
function resetTouch() {
  touches.clear();
  drag = null;
  pinch = 0;
  hover = -1;
}
window.addEventListener("blur", resetTouch);
document.addEventListener("visibilitychange", resetTouch);
function distance() {
  const [a, b] = touches.values();
  return Math.hypot(a.x - b.x, a.y - b.y);
}
sea.onpointerdown = (e) => {
  sea.setPointerCapture(e.pointerId);
  touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size > 1) {
    drag = null;
    pinch = distance();
    return;
  }
  drag = { x: e.clientX, y: e.clientY, px: panX, py: panY, moved: false };
};
sea.onpointermove = (e) => {
  if (touches.has(e.pointerId))
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (touches.size > 1) {
    const next = distance();
    if (pinch && next) zoom(next / pinch);
    pinch = next;
    return;
  }
  if (!drag) {
    if (e.pointerType === "mouse") hover = pick(e.clientX, e.clientY);
    return;
  }
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (Math.hypot(dx, dy) > 7) drag.moved = true;
  if (drag.moved) {
    // Bigger islands can be panned further.
    const reach = unit * Math.max(4, ...state.tiles.map((t) => Math.abs(t.q + t.r / 2) + 1));
    panX = Math.max(-reach, Math.min(reach, drag.px + dx));
    panY = Math.max(-reach, Math.min(reach, drag.py + dy));
  }
};
sea.onpointerup =
  sea.onpointercancel =
  sea.onlostpointercapture =
    (e) => {
      if (!touches.delete(e.pointerId)) return;
      if (e.type === "pointerup" && drag && !drag.moved && !portalPaused) {
        shiftHeld = e.shiftKey;
        interact(pick(e.clientX, e.clientY));
      }
      drag = null;
      hover = -1;
    };
sea.onpointerleave = () => {
  hover = -1;
};
let shiftHeld = false;
// A clicked button keeps the focus, and Space would press it again instead of
// pausing. Runs before the click handler, so a dialog opened by it does not
// return the focus either. Keyboard clicks (detail 0) keep their focus.
window.addEventListener(
  "click",
  (e) => {
    if (e.detail && !panel.open) e.target.closest?.("button")?.blur();
  },
  true,
);
// The letter or digit of a key press. In Hangul (or another non-Latin) input
// mode e.key is not a Latin letter, so fall back to the physical key.
function hotkeyOf(e) {
  if (/^[\x20-\x7e]$/.test(e.key)) return e.key.toUpperCase();
  if (e.key.length > 1 && e.key !== "Process") return "";
  if (/^\p{Script=Latin}$/u.test(e.key)) return ""; // é, š: a Latin layout
  return /^(?:Key|Digit)(.)$/.exec(e.code)?.[1] || "";
}
window.addEventListener("keyup", (e) => (shiftHeld = e.shiftKey));
window.addEventListener("blur", () => (shiftHeld = false));
window.addEventListener("keydown", (e) => {
  shiftHeld = e.shiftKey;
  if (portalPaused || !started || panel.open || e.metaKey || e.ctrlKey || e.altKey)
    return;
  if (e.key === "Escape") choose(null);
  const hotkey = hotkeyOf(e);
  const slot = [...$("dock").children].find(
    (b) => b.dataset.hotkey === hotkey && !(eraBuildings.includes(b.id.slice(5)) && !state.tech[locks[b.id.slice(5)]]),
  );
  if (slot) {
    const group = groupOf(slot.id.slice(5));
    if (group && group !== dockGroup) showGroup(group);
    slot.click();
  }
  if (hotkey === "C") $("council").click();
  if (e.key === "+" || e.key === "=") zoom(1.2);
  if (e.key === "-") zoom(1 / 1.2);
  if (e.code === "Space" && e.target === document.body) {
    e.preventDefault();
    $("pause").click();
  }
});
let refreshAt = 0,
  lastDraw = -100;
function frame(now) {
  const dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (started && !paused && !away && !portalPaused && !panel.open && !document.hidden) {
    const trades = state.trades;
    const voyage = state.voyage;
    const previous = state.realm.message;

    const event = state.realm.event;
    const raid = state.realm.raid;
    const elapsed = dt * speed;
    const cargo = new Set(state.realm.deliveries);
    const land = state.tiles.length;
    const works = [];
    state.tiles.forEach((t, i) => t.work && works.push([i, !t.building]));
    Realms.tick(state, elapsed);
    const arrived = {};
    for (const item of cargo)
      if (!state.realm.deliveries.includes(item))
        arrived[item.resource] = (arrived[item.resource] || 0) + item.amount;
    if (state.trades > trades && voyage)
      for (const [k, v] of Object.entries(Sim.routes[voyage.key].reward))
        arrived[k] = (arrived[k] || 0) + v;
    for (const [k, v] of Object.entries(arrived)) gain(k, v);
    if ((!raid && state.realm.raid) || (!event && state.realm.event && !state.realm.event.protected)) {
      crisis();
      save();
    }

    if (!event && state.realm.event) chime("alarm");
    if (!raid && state.realm.raid) chime("alarm");
    if (raid && !state.realm.raid)
      chime(state.realm.lastRaid?.calledOff ? "decree" : state.realm.lastRaid?.won ? "victory" : "error");
    if (previous !== state.realm.message && state.realm.message)
      notice(state.realm.message, 6);
    const ready = works.filter(([i]) => !state.tiles[i].work);
    for (const [i, fresh] of ready) finished(i, fresh, land);
    if (ready.length) {
      save();
      refresh();
    }
    time += dt * speed;
    motionTime += dt * Math.min(2, speed);
    if (state.trades > trades) {
      // The third voyage's lighthouse unlock is announced by its decree.
      notice("⛵ Your ship returned with cargo!", 3, "good");
      chime("coin");
      save();
    }
  }
  if (started && !panel.open && !paused && !away && !portalPaused && !document.hidden) showNextAlert();
  if (now >= refreshAt) {
    refresh();
    refreshAt = now + 350;
  }
  $("notice").style.display = now < noticeUntil ? "block" : "none";
  if (
    !document.hidden &&
    !panel.open &&
    (!compactDevice || now - lastDraw >= 31)
  ) {
    drawWorld(state, time, selected, castleHint);
    overlay(now);
    lastDraw = now;
  }
  requestAnimationFrame(frame);
}
setInterval(save, 5000);
window.addEventListener("pagehide", save);
refresh();
requestAnimationFrame(frame);
emblem($("titleCrest"), "crest");
const returning = state.elapsed > 5;
$("play").textContent = returning ? "Continue" : "Play";
$("saved").textContent = returning
  ? Sim.ranks[Sim.rankOf(state) - 1].name + " · " + Realms.age(state) + " · Day " + (1 + Math.floor(state.elapsed / 60))
  : "Your island saves automatically.";
const behindTitle = document.querySelectorAll(
  "header, #quest, #council, #clock, #zoom, footer",
);
behindTitle.forEach((el) => (el.inert = true));
$("play").onclick = () => {
  if (started) return;
  started = true;
  behindTitle.forEach((el) => (el.inert = false));
  last = performance.now();
  Sound.unlock();
  syncAudio();
  Sound.play("select");
  $("title").classList.add("gone");
  if(state.realm.raid||state.realm.event&&!state.realm.event.protected)crisis();
  setTimeout(() => $("title")?.remove(), 600);
};
const sdk = window.GamePix;
if (sdk) {
  const suspend = (value) => {
    portalPaused = value;
    document.body.inert = value;
    syncAudio();
    resetTouch();
    if (value) save();
  };
  const handlers = {
    pause: () => suspend(true),
    resume: () => suspend(false),
    soundOff: () => {
      portalMute = true;
      syncAudio();
    },
    soundOn: () => {
      portalMute = false;
      syncAudio();
    },
  };
  for (const [key, fn] of Object.entries(handlers)) {
    sdk[key] = fn;
    sdk.events.on(key, fn);
  }
  requestAnimationFrame(() =>
    Promise.resolve(sdk.lifecycle.loaded())
      .then(() => sdk.lifecycle.gameStart())
      .catch(() => {}),
  );
}
