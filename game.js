const $ = (id) => document.getElementById(id);
const slot = "islandkingdoms.save.v1";
const panel = $("panel");
let state = Sim.create(Date.now()),
  speed = 1,
  paused = false,
  portalPaused = false,
  muted = false,
  portalMute = false;
let selected = null,
  last = performance.now(),
  time = 0,
  noticeUntil = 0,
  audio;
try {
  const saved = JSON.parse(localStorage.getItem(slot));
  if (Sim.validSave(saved)) state = saved;
} catch {}
function prepareKingdom() {
  Realms.init(state);
  state.inventions = Object.fromEntries(
    ["irrigation", "masonry", "guilds", "forestry", "charter"]
      .filter((k) => state.inventions?.[k] === true)
      .map((k) => [k, true]),
  );
}
prepareKingdom();
function save() {
  try {
    localStorage.setItem(slot, JSON.stringify(state));
    $("saveError").hidden = true;
  } catch {
    $("saveError").hidden = false;
  }
}
function chime() {
  if (muted || portalMute || portalPaused || !window.AudioContext) return;
  audio ??= new AudioContext();
  const tone = audio.createOscillator(),
    volume = audio.createGain();
  tone.frequency.value = 550;
  volume.gain.value = 0.035;
  volume.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + 0.32);
  tone.connect(volume).connect(audio.destination);
  tone.start();
  tone.stop(audio.currentTime + 0.33);
}
function notice(message, seconds = 3) {
  $("notice").textContent = message;
  noticeUntil = performance.now() + seconds * 1000;
}
const costText = (cost) =>
  Object.entries(cost)
    .filter(([, v]) => v > 0)
    .map(([k, v]) => v + " " + k)
    .join(" · ");
const has = (kind) => state.tiles.some((t) => t.building === kind);
const labels = {
  wood: "Timber",
  stone: "Stone",
  food: "Food",
  gold: "Gold",
  pop: "Villagers",
};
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
    pop: [
      "#ffce8f",
      "M50 12 A21 21 0 1 1 49.9 12 M11 89 Q14 55 50 56 Q86 55 89 89Z",
    ],
    research: [
      "#ffe4a1",
      "M8 23 Q29 14 50 28 Q71 14 92 23 L92 79 Q67 69 50 84 Q33 69 8 79Z",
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
    pop: "#4ba3b0",
    research: "#a16634",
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
        pop: "M17 84 Q50 36 83 84Z",
        research:
          "M48 28 H52 V82 H48Z M16 37 L40 40 V44 L16 41Z M60 40 L84 37 V41 L60 44Z",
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
  $("resources").append(b);
}
const dockItems = {
  farm: "Farm",
  lumber: "Lumber",
  quarry: "Quarry",
  house: "Cottage",
  market: "Market",
  port: "Harbor",
  lighthouse: "Beacon",
  research: "Research",
  trade: "Trade",
};
for (const [key, label] of Object.entries(dockItems)) {
  const b = document.createElement("button");
  b.id = "tool-" + key;
  const c = document.createElement("canvas");
  c.width = 150;
  c.height = 110;
  if (key === "research") {
    c.width = 100;
    c.height = 100;
    emblem(c, key);
    c.style.width = "65%";
  } else
    drawArt(c.getContext("2d"), key === "trade" ? "ship" : key, 75, 80, 108, 0);
  b.append(c, label);
  if (!Sim.buildings[key]) b.className = "special";
  b.onclick = () =>
    key === "trade" || key === "research"
      ? projects(key)
      : choose(selected === key ? null : key);
  $("dock").append(b);
}
function choose(kind) {
  selected = kind;
  for (const b of $("dock").children)
    b.classList.toggle("selected", b.id === "tool-" + kind);
  notice("", 0);
  if (!kind) return;
  const d = Sim.buildings[kind];
  const terrain =
    { lumber: "forest", quarry: "rock", port: "coast", lighthouse: "coast" }[
      kind
    ] || "grass";
  const lock = { market: "tools", port: "sailing", lighthouse: "beacon" }[kind];
  const help =
    lock && !state.tech[lock]
      ? "Research " + Sim.tech[lock].name + " first."
      : "Choose " + terrain + " beside a building.";
  notice(d.name + " · " + costText(d.cost) + " — " + help, 8);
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
const discoveries = {
  irrigation: {
    name: "Irrigation",
    requires: "tools",
    desc: "Each farm adds 2.4 food per minute.",
    cost: { wood: 35, stone: 25, gold: 15 },
  },
  masonry: {
    name: "Masonry",
    requires: "tools",
    desc: "Each quarry adds 3 stone per minute.",
    cost: { wood: 35, stone: 30, gold: 15 },
  },
  guilds: {
    name: "Merchant guilds",
    requires: "sailing",
    desc: "Each colony earns 5 extra gold per minute.",
    cost: { wood: 60, stone: 45, gold: 40 },
  },
  forestry: {
    name: "Reforestation",
    requires: "sailing",
    desc: "Each woodcutter adds 4.8 timber per minute.",
    cost: { wood: 50, stone: 30, gold: 25 },
  },
  charter: {
    name: "Royal charter",
    requires: "beacon",
    desc: "Trade partners each provide 6 food and 6 gold per minute.",
    cost: { wood: 90, stone: 80, gold: 65 },
  },
};
function bonuses() {
  const learned = state.inventions;
  const count = (k) => state.realm.jobs[k] || 0;
  const allies = learned.charter
    ? state.realm.kingdoms.filter((k) => k.agreement).length
    : 0;
  return {
    food: (learned.irrigation ? count("farm") * 0.04 : 0) + allies * 0.1,
    stone: learned.masonry ? count("quarry") * 0.05 : 0,
    wood: learned.forestry ? count("lumber") * 0.08 : 0,
    gold:
      (learned.guilds
        ? state.realm.islands.filter((i) => i.colonized).length / 12
        : 0) +
      allies * 0.1,
  };
}
function projectedRates() {
  const rates = Realms.rates(state);
  for (const [key, v] of Object.entries(bonuses())) rates[key] += v;
  return rates;
}
let motionTime = 0,
  studyUntil = 0;
function inventions() {
  show(
    "Advanced inventions",
    "<p>Research a discovery to unlock its branches.</p>",
  );
  for (const [key, d] of Object.entries(discoveries)) {
    const locked = !state.tech[d.requires];
    discoveryLabel(key, d);
    const learned = state.inventions[key];
    action(
      learned
        ? "Researched"
        : locked
          ? "Requires " + Sim.tech[d.requires].name
          : costText(d.cost),
      () => {
        if (Object.entries(d.cost).some(([k, v]) => state[k] < v)) {
          panel.close();
          notice("Gather more resources first.");
          return;
        }
        for (const [k, v] of Object.entries(d.cost)) state[k] -= v;
        state.inventions[key] = true;
        studyUntil = motionTime + 14;
        save();
        chime();
        inventions();
      },
      locked || learned,
    );
  }
}
function council(tab = 0) {
  if (!Number.isInteger(tab)) tab = 0;
  show("Royal council", "");
  paragraph(
    Realms.age(state) +
      " · Happiness " +
      Math.round(Realms.happiness(state)) +
      "%",
  );
  if (state.realm.message) paragraph(state.realm.message);
  const tabs = document.createElement("nav");
  tabs.className = "council-tabs";
  ["Jobs", "Seasons", "Diplomacy", "Islands"].forEach((name, index) => {
    const button = document.createElement("button");
    button.textContent = name;
    button.setAttribute("aria-pressed", String(index === tab));
    button.onclick = () => council(index);
    tabs.append(button);
  });
  $("content").append(tabs);
  const section = Realms.sections(state)[tab];
  {
    if (tab >= 2 && (!state.tech.sailing || !has("port")))
      paragraph("Research Navigation and build a harbor to explore and trade.");
    const title = document.createElement("h3");
    title.textContent = section.title;
    $("content").append(title);
    paragraph(section.text);
    for (const item of section.actions) {
      action(
        item.label,
        () => {
          const error = Realms.action(state, item.key);
          if (error) {
            panel.close();
            notice(error);
            return;
          }
          chime();
          save();
          refresh();
          council(tab);
        },
        item.disabled,
      );
    }
  }
  panel.scrollTop = 0;
}
$("council").onclick = () =>
  council(
    state.realm.event || state.realm.nextEvent - state.elapsed <= 25 ? 1 : 0,
  );
$("turn").hidden = !diorama;
$("turn").onclick = () => diorama.rotate(1);
$("home").onclick = () => {
  scale = 1;
  panX = panY = 0;
  diorama?.reset();
};
function economy() {
  show("Royal treasury", "<p>Net production per game minute</p>");
  const rates = projectedRates();
  for (const [key, v] of Object.entries(rates))
    paragraph(
      labels[key] +
        " · " +
        Math.floor(state[key]) +
        "  (" +
        (v >= 0 ? "+" : "") +
        (60 * v).toFixed(1) +
        "/min)",
    );
  paragraph(
    "Population " +
      state.pop +
      " / " +
      Sim.capacity(state) +
      ". A new villager arrives every 80 seconds with room and 12 food. Arrival costs 8 food.",
  );
}
function projects(type) {
  const trade = type === "trade";
  show(trade ? "Trading voyages" : "Royal research", "");
  if (!trade) action("Explore advanced inventions", inventions);
  if (trade)
    paragraph(
      state.voyage
        ? "Ship at sea · " + Math.ceil(state.voyage.left) + "s left"
        : has("port")
          ? "Choose a cargo to send."
          : "Research Navigation and build a harbor.",
    );
  for (const [k, d] of Object.entries(trade ? Sim.routes : Sim.tech)) {
    const owned = !trade && state.tech[k];
    if (trade) paragraph(d.name + " · " + d.desc);
    else discoveryLabel(k, d);
    if (trade)
      paragraph("Returns " + costText(d.reward) + " in " + d.time + "s");
    action(
      owned ? "Researched" : costText(d.cost),
      () => {
        const error = trade ? Sim.trade(state, k) : Sim.research(state, k);
        panel.close();
        notice(error || (trade ? "Ship dispatched" : d.name + " researched"));
        if (!error) {
          if (!trade) studyUntil = motionTime + 14;
          chime();
          save();
        }
      },
      owned || (trade && !!state.voyage),
    );
  }
}
function victory() {
  show(
    "The beacon is lit!",
    "<p>Your ships have connected the islands. Your kingdom flourishes.</p>",
  );
  paragraph(
    state.pop +
      " villagers · " +
      state.trades +
      " voyages · Day " +
      (1 + Math.floor(state.elapsed / 60)),
  );
  action("Open the royal council", council);
  action("Continue ruling", () => panel.close());
}
function newGame() {
  state = Sim.create(Date.now());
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
function menu() {
  show(
    "Island Kingdoms",
    "<p>Build beside your castle, then expand toward the coast. Tap a building to inspect it. Drag to pan and use + or − to zoom.</p><p>Research Navigation, send three voyages and raise the lighthouse. Open Council to assign workers, prepare for disasters and found colonies. The percentage shows happiness. Your island saves automatically.</p>",
  );
  action(muted ? "Sound on" : "Sound off", () => {
    muted = !muted;
    menu();
  });
  action("Return to island", () => panel.close());
  action("New island", () => {
    show("Start over?", "<p>This replaces your saved kingdom.</p>");
    action("Keep playing", () => panel.close());
    action("Replace kingdom", newGame);
  });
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
      notice(error);
      return;
    }
    if (state.won) {
      state.beaconLit = true;
      state.won = false;
    }
    choose(null);
    chime();
    save();
    refresh();
    if (kind === "lighthouse") victory();
    return;
  }
  if (tile.building === "hall") {
    economy();
    return;
  }
  if (tile.building) {
    const d = Sim.buildings[tile.building];
    show(d.name, "<p>" + d.desc + "</p>");
    if (tile.building === "port")
      action("Plan a voyage", () => projects("trade"));
    if (tile.building === "lighthouse") action("Kingdom results", victory);
    if (tile.building !== "lighthouse")
      action("Demolish · recover 50%", () => {
        const error = Sim.remove(state, i);
        panel.close();
        notice(error || "Materials recovered");
        save();
      });
    return;
  }
  show(
    { grass: "Meadow", forest: "Forest", rock: "Rocky ridge" }[tile.terrain],
    "<p>Choose a building for this tile.</p>",
  );
  for (const [k, d] of Object.entries(Sim.buildings)) {
    if (
      (k === "lumber" ? "forest" : k === "quarry" ? "rock" : "grass") !==
      tile.terrain
    )
      continue;
    const error = Sim.reason(state, i, k);
    action(
      d.name + " · " + (error || costText(d.cost)),
      () => {
        panel.close();
        choose(k);
        interact(i);
      },
      !!error,
    );
  }
}
function refresh() {
  const rates = projectedRates();
  for (const k of Object.keys(labels)) {
    $(k).textContent = Math.floor(state[k]);
    $(k + "Rate").textContent =
      k === "pop"
        ? "of " + Sim.capacity(state)
        : (rates[k] >= 0 ? "+" : "") + (rates[k] * 60).toFixed(1) + "/m";
  }
  $("age").textContent =
    Realms.age(state) + " · Day " + (1 + Math.floor(state.elapsed / 60));
  $("council").textContent =
    "Council · " + Math.round(Realms.happiness(state)) + "%";
  const event = state.realm.event;
  if (event)
    $("council").textContent =
      event.type.toUpperCase() + " · " + Math.ceil(event.left) + "s";
  else if (state.realm.nextEvent - state.elapsed <= 25 && !state.realm.prepared)
    $("council").textContent =
      "Prepare · " + Math.ceil(state.realm.nextEvent - state.elapsed) + "s";
  const tasks = [
    [
      has("farm"),
      "Feed the village",
      "Build a farm on grass beside the castle.",
    ],
    [has("lumber"), "Gather timber", "Place a woodcutter in a nearby forest."],
    [has("quarry"), "Cut stone", "Build a quarry on a rocky ridge."],
    [
      state.tech.tools,
      "Forge iron tools",
      "Open Research to improve production.",
    ],
    [
      state.tech.sailing,
      "Learn navigation",
      "Research Navigation. A market helps fund your fleet.",
    ],
    [
      has("port"),
      "Reach the sea",
      "Extend your settlement to a coastal meadow and build a harbor.",
    ],
    [
      state.trades >= 3,
      "Trade abroad · " + state.trades + "/3",
      state.voyage
        ? "Ship returns in " + Math.ceil(state.voyage.left) + "s"
        : "Send a ship from Trade.",
    ],
    [state.tech.beacon, "Engineer a beacon", "Research Beacon Engineering."],
    [
      state.beaconLit,
      "Light the coast",
      "Build a lighthouse on a coastal meadow.",
    ],
    [
      state.realm.islands.some((i) => i.colonized),
      "Beyond the horizon",
      "Open Council to discover and settle another island.",
    ],
    [
      state.realm.kingdoms.some((k) => k.agreement),
      "Allies overseas",
      "Send envoys and sign a trade pact in Council.",
    ],
    [
      state.realm.islands.every((i) => i.colonized),
      "Unite the archipelago",
      "Establish colonies on every island.",
    ],
  ];
  const current = tasks.find((t) => !t[0]);
  $("goal").textContent = current ? current[1] : "Kingdom united";
  $("tip").textContent = !current
    ? "Your light guides every ship."
    : current[2];
  $("progress").innerHTML = tasks
    .map((t) => '<i class="' + (t[0] ? "done" : "") + '"></i>')
    .join("");
  $("pause").textContent = paused ? "▶" : "Ⅱ";
  $("pause").ariaLabel = paused ? "Resume" : "Pause";
  $("speedReset").hidden = speed === 1;
  $("speed").textContent = speed + "×";
}
$("pause").onclick = () => {
  paused = !paused;
  refresh();
};
$("speedReset").onclick = () => {
  speed = 1;
  refresh();
};
$("speed").onclick = () => {
  const target = speed === 8 ? 1 : speed * 2;
  if (target <= Sim.speedLimit(state)) {
    speed = target;
    refresh();
    return;
  }
  const price = Sim.speedPrices[target];
  show(
    "Unlock " + target + "× speed",
    "<p>Pay once to keep this speed for the rest of this kingdom. You can always switch back to 1× or 2× for free.</p>",
  );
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
      refresh();
    },
    state.gold < price,
  );
  action("Keep " + speed + "×", () => panel.close());
};
$("menu").onclick = menu;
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
    panX = Math.max(-unit * 4, Math.min(unit * 4, drag.px + dx));
    panY = Math.max(-unit * 4, Math.min(unit * 4, drag.py + dy));
  }
};
sea.onpointerup =
  sea.onpointercancel =
  sea.onlostpointercapture =
    (e) => {
      if (!touches.delete(e.pointerId)) return;
      if (e.type === "pointerup" && drag && !drag.moved && !portalPaused)
        interact(pick(e.clientX, e.clientY));
      drag = null;
      hover = -1;
    };
sea.onpointerleave = () => {
  hover = -1;
};
window.addEventListener("keydown", (e) => {
  if (portalPaused || panel.open) return;
  if (e.key === "Escape") choose(null);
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
  if (!paused && !portalPaused && !panel.open && !document.hidden) {
    const trades = state.trades;
    const previous = state.realm.message;
    const seconds = dt * speed;
    Realms.tick(state, seconds);
    for (const [key, value] of Object.entries(bonuses()))
      state[key] += value * seconds;
    if (previous !== state.realm.message && state.realm.message)
      notice(state.realm.message, 6);
    time += dt * speed;
    motionTime += dt * Math.min(2, speed);
    if (state.trades > trades) {
      notice("Your ship returned with cargo!");
      save();
    }
  }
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
    drawWorld(state, time, selected);
    lastDraw = now;
  }
  requestAnimationFrame(frame);
}
setInterval(save, 5000);
window.addEventListener("pagehide", save);
refresh();
requestAnimationFrame(frame);
const sdk = window.GamePix;
if (sdk) {
  const suspend = (value) => {
    portalPaused = value;
    document.body.inert = value;
    resetTouch();
    if (value) save();
  };
  const handlers = {
    pause: () => suspend(true),
    resume: () => suspend(false),
    soundOff: () => {
      portalMute = true;
    },
    soundOn: () => {
      portalMute = false;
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
