// Runs the parts of game.js that need no page: loading (and backing up) the
// save, and turning key presses into shortcuts.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const read = (name) => fs.readFileSync(path.join(__dirname, "..", name + ".js"), "utf8");
const game = read("game");
function slice(from, to) {
  const start = game.indexOf(from),
    end = game.indexOf(to, start);
  assert.ok(start >= 0 && end > start, "game.js still contains " + from);
  return game.slice(start, end);
}
const rules = ["sim", "realms", "campaign"].map(read).join("\n");
const key = "islandkingdoms.save.v1";
const boot = Function(
  "localStorage",
  rules + '\nlet state = Campaign.start(1);\nconst slot = "' + key + '";\n' +
    slice("let rawSave", "function save()") + "\nreturn { state, Sim, Realms };",
);
function load(raw) {
  const store = new Map(raw === undefined ? [] : [[key, raw]]);
  const result = boot({ getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) });
  return { ...result, backup: store.get(key + ".backup") };
}
const first = load();
assert.equal(first.backup, undefined, "nothing to back up on a first visit");
first.state.wood = 77;
first.Realms.tick(first.state, 100);
const good = JSON.stringify(first.state);
const again = load(good);
assert.equal(again.backup, undefined, "a good save needs no backup");
assert.equal(again.state.elapsed, 100);
for (const bad of ["{oops", '{"broken":1}']) assert.equal(load(bad).backup, bad);
// A valid island with a damaged realm keeps the island but resets the realm.
const damaged = JSON.parse(good);
damaged.realm.happiness = null;
const reset = load(JSON.stringify(damaged));
assert.equal(reset.backup, JSON.stringify(damaged));
assert.equal(reset.state.elapsed, 100);
// Saves from before realms existed simply gain one.
delete damaged.realm;
assert.equal(load(JSON.stringify(damaged)).backup, undefined);

const hotkeyOf = Function(slice("function hotkeyOf", "window.addEventListener") + "return hotkeyOf;")();
for (const [pressed, code, want] of [
  ["m", "KeyM", "M"],
  ["M", "KeyM", "M"],
  ["1", "Digit1", "1"],
  ["ㅊ", "KeyC", "C"],
  ["Process", "KeyF", "F"],
  ["a", "KeyQ", "A"], // AZERTY: the letter wins over the position
  ["é", "Digit2", ""],
  ["š", "Digit3", ""],
  ["Escape", "Escape", ""],
])
  assert.equal(hotkeyOf({ key: pressed, code }), want, pressed);
console.log("Startup checks passed");
