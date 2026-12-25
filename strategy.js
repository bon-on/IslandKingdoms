// Kingdom choices and emergencies: new-game setup, the Town trait, merchant
// gifts, the crisis window and the placement preview. Text is English;
// i18n.js translates it on screen.
function spend(cost, fn) {
  if (Object.entries(cost).some(([k, v]) => state[k] < v)) return;
  for (const [k, v] of Object.entries(cost)) state[k] -= v;
  fn();
  save();
}
function buy(label, cost, fn, locked = false) {
  action(
    label + " · " + costText(cost),
    () => spend(cost, fn),
    locked || Object.entries(cost).some(([k, v]) => state[k] < v),
  );
}
const difficultyNames = { peace: "Peace", normal: "Normal", hard: "Hard" };
function configure(difficulty = "normal") {
  show("New kingdom", "");
  paragraph("Peace protects against disasters and raids. Hard raids are 40% stronger.");
  const row = document.createElement("div");
  row.className = "choices";
  for (const v of Campaign.difficulties) {
    const b = document.createElement("button");
    b.textContent = difficultyNames[v];
    b.setAttribute("aria-pressed", String(v === difficulty));
    b.onclick = () => configure(v);
    row.append(b);
  }
  $("content").append(row);
  action("Replace saved kingdom and play", () => {
    newGame({ difficulty });
    if (!started) $("play").click();
  });
  action("Cancel", () => panel.close());
}
// The Town picks one lasting specialty for the rest of the game.
const traitInfo = {
  farm: ["Farmers", "Farms +35%"],
  industry: ["Smiths", "Mines, foundries and bloomeries +30%"],
  sail: ["Sailors", "Voyages 30% faster"],
  army: ["Warriors", "Army power +25%"],
  study: ["Scholars", "Upgrade and castle costs −15%"],
};
function traits() {
  const c = state.campaign;
  show("Kingdom trait", "");
  if (c.trait) {
    paragraph("Your kingdom is known for its " + traitInfo[c.trait][0].toLowerCase() + ": " + traitInfo[c.trait][1] + ".");
  } else {
    paragraph(
      Sim.rankOf(state) >= 2
        ? "Choose what your Town is known for. The choice lasts for the rest of the game."
        : "As a Town, your kingdom chooses one lasting specialty.",
    );
    for (const k of Campaign.traits)
      action(
        traitInfo[k][0] + " · " + traitInfo[k][1],
        () => {
          c.trait = k;
          save();
          chime("decree");
          notice("👑 " + traitInfo[k][0] + " · " + traitInfo[k][1], 5, "good");
          panel.close();
          refresh();
        },
        Sim.rankOf(state) < 2,
      );
  }
  paragraph(
    "Placement matters: a farm beside two farms makes 25% more, a mine lifts a neighbouring foundry or bloomery by 20%, and a harbor lifts a neighbouring market by 25%.",
  );
}
function showNextAlert() {
  const c = state.campaign;
  while (c.alerts.length) {
    const alert = c.alerts.shift();
    if (alert === "gift" && c.gifts) return gift();
  }
}
// Raids and unprotected disasters in one window, opened as they begin.
function crisis() {
  const r = state.realm;
  if (r.raid) {
    show("Incoming raid", "");
    paragraph("⚔ " + r.raid.strength + "  /  🛡 " + Realms.defense(state).toFixed(1));
    action("Army", () => council(4));
    action("Diplomacy", () => council(2));
  }
  if (r.event && !r.event.protected) {
    if (!r.raid) show("Disaster relief", "");
    else paragraph("Disaster relief");
    paragraph(r.event.type + " · " + Math.ceil(r.event.left) + "s · " + disasterEffects[r.event.type]);
    buy("Emergency shelters", { wood: 30, stone: 20 }, () => {
      r.event.protected = true;
      if (r.raid) crisis();
      else panel.close();
    });
    buy("Import 70 food", { gold: 50 }, () => {
      state.food += 70;
      if (r.raid) crisis();
      else panel.close();
    });
  } else if (!r.raid) return;
  action("Continue ruling", () => panel.close());
}
function gift() {
  const c = state.campaign;
  show("Merchants arrive", "");
  for (const [key, v] of [
    ["gold", 30],
    ["food", 60],
    ["wood", 50],
  ]) {
    action("+" + v + " " + labels[key], () => {
      state[key] += v;
      c.gifts--;
      if (c.gifts && !c.alerts.includes("gift")) c.alerts.push("gift");
      save();
      panel.close();
    });
  }
}
// "+9.3 Food/min": what placing `kind` on tile i would change nearby.
function preview(i, kind) {
  const tile = state.tiles[i],
    area = [tile, ...Sim.neighbors(state, tile)];
  const output = () =>
    area.reduce((sum, t) => {
      for (const [k, v] of Object.entries(Sim.tileOutput(state, t))) sum[k] = (sum[k] || 0) + v;
      return sum;
    }, {});
  const before = output(),
    prior = tile.building;
  tile.building = kind;
  try {
    return Object.entries(output())
      .map(([k, v]) => [k, 60 * (v - (before[k] || 0))])
      .filter(([, v]) => Math.abs(v) > 0.001)
      .map(([k, v]) => (v > 0 ? "+" : "") + v.toFixed(1) + " " + labels[k] + "/min")
      .join(" · ");
  } finally {
    tile.building = prior;
  }
}
// Floating preview beside the hovered tile while a building is chosen.
let overlayAt = 0;
function overlay(now) {
  if (now < overlayAt) return;
  overlayAt = now + 80;
  const root = $("layer");
  // A pill with the seconds left on every building site.
  const works = state.tiles.map((t, i) => [t.work, i]).filter(([work]) => work);
  const pills = [...root.querySelectorAll("i")];
  while (pills.length > works.length) pills.pop().remove();
  works.forEach(([work, i], n) => {
    const pill = pills[n] || root.appendChild(document.createElement("i"));
    const at = tilePoint(i);
    pill.hidden = !at;
    if (!at) return;
    pill.style.left = at.x + "px";
    pill.style.top = at.y + unit * 0.38 + "px";
    pill.style.setProperty("--done", Math.round(100 * (1 - work.left / work.total)) + "%");
    const text = Math.ceil(work.left) + "s";
    if (pill.dataset.text !== text) pill.textContent = pill.dataset.text = text;
  });
  root.querySelector("strong")?.remove();
  if (selected && hover >= 0 && !Sim.reason(state, hover, selected)) {
    const b = document.createElement("strong");
    b.textContent = preview(hover, selected);
    if (b.textContent) root.append(b);
  }
}
