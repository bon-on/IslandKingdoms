// Korean coverage: every phrase the game can show must translate fully.
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

const context = vm.createContext({});
vm.runInContext(read("i18n.js") + "\nthis.I18n = I18n;", context);
const { I18n } = context;
assert.equal(I18n.t("Farm"), "Farm", "English stays untouched");
I18n.use("ko");

// Every placeholder in a key appears in its Korean template, and only those.
for (const [key, value] of Object.entries(I18n.ko)) {
  const names = (s) => [...s.matchAll(/\{(\w+)(?:\|[^}]+)?\}/g)].map((m) => m[1]).sort().join();
  assert.equal(names(value), names(key), "placeholders of " + key);
}

// Particles follow the final consonant.
assert.equal(I18n.t("Need more stone."), "돌이 부족합니다.");
assert.equal(I18n.t("Need more food."), "식량이 부족합니다.");
assert.equal(I18n.t("Need more gold."), "금이 부족합니다.");
assert.equal(I18n.t("Need more ore."), "광석이 부족합니다.");
assert.equal(I18n.t("Need more iron."), "철이 부족합니다.");
assert.equal(I18n.t("Need more bronze."), "청동이 부족합니다.");
assert.equal(I18n.t("Upgrade to City"), "도시로 승급");
assert.equal(I18n.t("Upgrade to Town"), "읍으로 승급");
assert.equal(I18n.t("Upgrade to Capital"), "수도로 승급");
// The word 식민지 is not used; outer islands are 개척지.
assert.ok(!/식민/.test(fs.readFileSync(path.join(__dirname, "..", "i18n.js"), "utf8")), "no 식민 in Korean text");
// Markers, numbers and composite lines.
assert.equal(I18n.t("⚔ RAID · 12s"), "⚔ 습격 · 12초");
assert.equal(I18n.t("Farm · 20 wood · 5 stone"), "농장 · 목재 20 · 돌 5");
assert.equal(I18n.t("  Play  "), "  시작  ");
assert.equal(I18n.t("24s"), "24초");
assert.equal(I18n.t("Foundry · 60 wood · 40s · +2.5 Bronze/min · -5.0 Ore/min"), "주조소 · 목재 60 · 40초 · 분당 청동 +2.5 · 분당 광석 -5.0");
assert.equal(I18n.t("🔨 Farm · 15s"), "🔨 농장 · 15초");
assert.equal(I18n.t("🔨 Under construction · 9s left"), "🔨 건설 중 · 9초 남음");
assert.equal(I18n.t("🔨 Upgrading to Lv 3 · 9s left"), "🔨 Lv 3 업그레이드 중 · 9초 남음");
assert.equal(I18n.t("✓ Cottage is ready."), "✓ 오두막 완공.");
assert.equal(I18n.t("Upgrade to Lv 2 · 30 wood · 10 gold · 23s"), "Lv 2 업그레이드 · 목재 30 · 금 10 · 23초");
assert.equal(I18n.t("Farm · 20 wood · 5 stone · 15s · +9.3 Food/min"), "농장 · 목재 20 · 돌 5 · 15초 · 분당 식량 +9.3");
assert.equal(I18n.t("+1.5/m"), "+1.5/분");
assert.match(I18n.t("Iron Coast is marching on you with strength 18. Your defence is 3. Recruit soldiers in Council → Army, or calm them with an envoy."), /전투력 18로 /);
assert.match(I18n.t("Iron Coast is marching on you with strength 13. Your defence is 3. Recruit soldiers in Council → Army, or calm them with an envoy."), /전투력 13으로 /);
assert.equal(I18n.t("Power 20 vs your 0.0 · tribute if conquered: 2.4 food, 7.2 gold/min"), "상대 전투력 20 · 내 전투력 0.0 · 정복 시 분당 공물: 식량 2.4, 금 7.2");
assert.equal(I18n.t("Base output +1.2 bronze/min when staffed, using 2.4 ore and 1.2 timber/min."), "일꾼이 있으면 기본 생산량 분당 청동 +1.2, 분당 광석 2.4와 목재 1.2 소모.");
assert.equal(I18n.t("Rosehaven sells food cheaply and pays well for stone and iron."), "로즈헤이븐은 식량을 싸게 팔고 돌과 철을 비싸게 삽니다.");

// Short council lines, built from pieces.
assert.equal(I18n.t("3 / 12 working · 9 idle · Happiness 75%"), "12명 중 3명 일하는 중 · 9명 쉬는 중 · 행복도 75%");
assert.equal(I18n.t("Upkeep per soldier: 0.9 food · 0.36 gold/min"), "병사 1명 유지비: 분당 식량 0.9 · 금 0.36");
assert.equal(I18n.t("Relations 20: no raids · 40: trade pact (from Kingdom rank)"), "관계도 20: 습격 중단 · 40: 무역 조약(왕국 등급부터)");

const unsettled = (text) => /[A-Za-z]/.test(text.replace(/\bLv\b|Island Kingdoms|English|Shift|Space|Esc|\b[A-Z]\b/g, ""));
const failures = new Set();
function check(text, where) {
  if (typeof text !== "string" || !/[A-Za-z]/.test(text)) return;
  const out = I18n.t(text);
  if (unsettled(out)) failures.add(where + ": " + JSON.stringify(text) + " → " + JSON.stringify(out));
}

// Run the existing suites with Sim and Realms instrumented, collecting every
// message and refusal they produce.
const seen = new Set();
const record = (value) => {
  if (typeof value === "string" && value) seen.add(value);
};
const speaking = [
  "reason", "upgradeReason", "rankReason", "trade", "build", "remove",
  "upgrade", "promote", "action", "tradeBlock", "age",
];
const runInContext = vm.runInContext;
vm.runInContext = function (code, ctx, ...rest) {
  const result = runInContext.call(this, code, ctx, ...rest);
  for (const name of ["Sim", "Realms"]) {
    const api = runInContext.call(this, "typeof " + name + " === 'object' ? " + name + " : null", ctx);
    if (!api || api.__spoken) continue;
    api.__spoken = true;
    for (const key of speaking)
      if (typeof api[key] === "function") {
        const fn = api[key];
        api[key] = (...args) => {
          const out = fn(...args);
          record(out);
          const s = args[0];
          if (s && s.realm) record(s.realm.message);
          return out;
        };
      }
    for (const key of ["tick", "sections"])
      if (typeof api[key] === "function") {
        const fn = api[key];
        api[key] = (...args) => {
          const out = fn(...args);
          const s = args[0];
          if (s && s.realm) record(s.realm.message);
          // The council shows every section title but only the seasons text.
          if (key === "sections") {
            for (const section of out) record(section.title);
            record(out[1].text);
          }
          return out;
        };
      }
  }
  return result;
};
const log = console.log;
console.log = () => {};
require("./realms.cjs");
require("./sim-test.cjs");
require("./campaign.cjs");
require("./construction.cjs");
console.log = log;
vm.runInContext = runInContext;
for (const text of seen) check(text, "simulation");

// Names and descriptions defined by the simulation.
const sim = vm.createContext({});
vm.runInContext(read("sim.js") + "\n" + read("realms.js") + "\nthis.Sim = Sim; this.Realms = Realms;", sim);
for (const table of [sim.Sim.buildings, sim.Sim.tech, sim.Sim.routes, sim.Realms.units])
  for (const d of Object.values(table)) {
    check(d.name, "name");
    check(d.desc, "description");
  }
for (const r of sim.Sim.ranks) check(r.name, "rank");
for (const f of sim.Sim.feats) {
  check(f.name, "achievement");
  check(f.desc, "achievement");
}
const s = sim.Realms.init(sim.Sim.create(3));
for (const k of s.realm.kingdoms) check(k.name, "kingdom");
for (const i of s.realm.islands) check(i.name, "island");
for (const t of ["grass", "forest", "rock"]) check("Requires " + t + ".", "terrain");

// Complete literals in the interface: strings neither concatenated nor keys.
function literals(source) {
  const code = source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");
  const out = [];
  for (const m of code.matchAll(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g)) {
    if (m[0][0] !== '"') continue;
    const before = code.slice(0, m.index).trimEnd().slice(-1);
    const after = code.slice(m.index + m[0].length).trimStart()[0];
    if (before === "+" || after === "+" || after === ":") continue;
    out.push(m[0].slice(1, -1));
  }
  return out;
}
for (const name of ["game.js", "strategy.js", "index.html"]) {
  const source = read(name);
  const pieces = name.endsWith(".html")
    ? source
        .replace(/<script[\s\S]*?<\/script>/g, "")
        .replace(/<[^>]+>/g, "\n")
        .split("\n")
        .concat([...source.matchAll(/(?:title|aria-label)="([^"]+)"/g)].map((m) => m[1]))
    : literals(source);
  for (let piece of pieces) {
    piece = piece.replace(/^[\s·]+/, "").trim();
    // Skip identifiers, CSS classes, SVG paths, markup and key names.
    if (!/[A-Z]/.test(piece) || /[<>{}=#]|^M\d|^[A-Za-z][a-z]+[A-Z]|^(Escape|Space|Process|Need|Need more)$/.test(piece)) continue;
    check(piece, name);
  }
}

if (failures.size) {
  console.log([...failures].join("\n"));
  assert.fail(failures.size + " phrases are not fully translated");
}
console.log("i18n ok: " + seen.size + " simulation phrases, " + Object.keys(I18n.ko).length + " entries");
