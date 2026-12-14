// Headless tests for Emberfall Tactics: offline check, required markers,
// and game-logic sanity by loading the game's own script with a DOM stub.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "game/index.html"), "utf8");

let passed = 0;
function ok(cond, msg) {
  if (!cond) throw new Error("FAIL: " + msg);
  passed++; console.log("  ok -", msg);
}

// --- offline / self-contained ---
ok(!/https?:\/\//.test(html), "no external URLs (fully offline)");
ok(!/<script[^>]+src=/.test(html) && !/<link[^>]+href=/.test(html),
   "no external scripts or stylesheets");
ok(!/fetch\(|XMLHttpRequest|WebSocket/.test(html), "no network calls");

// --- required feature markers ---
for (const marker of ["Emberfall Tactics", "bfsRange", "forecast", "enemyPhase",
                      "aiPlan", "TURN ORDER", "DAMAGE FORECAST", "COMBAT LOG",
                      "keydown", "AudioContext", "shot", "VICTORY", "DEFEAT",
                      "Warlord Vex", "counter"]) {
  ok(html.includes(marker), "marker present: " + marker);
}

// --- load the game script with stubs ---
function loadGame(search) {
  const script = html.match(/<script>([\s\S]*)<\/script>/)[1];
  const grad = { addColorStop() {} };
  const ctxStub = new Proxy({}, {
    get: (t, p) => {
      if (p === "createLinearGradient" || p === "createRadialGradient")
        return () => grad;
      if (p === "measureText") return () => ({ width: 10 });
      return () => {};
    },
    set: () => true,
  });
  const elStub = () => ({
    width: 1280, height: 960, getContext: () => ctxStub,
    addEventListener() {}, focus() {},
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 960 }),
  });
  const sandbox = {
    console, setTimeout: (fn) => 0, clearTimeout, URLSearchParams,
    requestAnimationFrame: () => 0,
    document: { getElementById: elStub },
    addEventListener() {},
    location: { search },
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(script, sandbox);
  return sandbox.__game;
}

const g = loadGame("");
const { MAP, TERRAIN } = g;

// --- map sanity ---
ok(MAP.length === 9 && MAP.every(r => r.length === 12), "map is 12x9");
const counts = {};
for (const row of MAP) for (const ch of row) counts[ch] = (counts[ch] || 0) + 1;
for (const t of [".", "F", "H", "W", "T"])
  ok(counts[t] > 0, "terrain present: " + TERRAIN[t].name + " x" + counts[t]);
ok(TERRAIN.W.cost === Infinity, "water is impassable");
ok(TERRAIN.F.def > 0 && TERRAIN.T.heal > 0, "forest defends, fort heals");

// --- armies ---
const players = g.units.filter(u => u.team === "player");
const enemies = g.units.filter(u => u.team === "enemy");
ok(players.length === 5, "5 player units");
ok(enemies.length === 7, "7 enemy units");
ok(new Set(players.map(u => u.cls)).size === 5, "5 distinct player classes");
ok(enemies.some(u => u.cls === "boss" && u.maxHp >= 40), "boss present with big HP pool");
ok(players.some(u => u.heal > 0), "a healer is on the roster");
ok(g.units.every(u => MAP[u.y][u.x] !== "W"), "no unit starts in water");
ok(new Set(g.units.map(u => u.x + "," + u.y)).size === g.units.length,
   "no two units share a tile");

// --- BFS movement ---
const knight = players.find(u => u.cls === "knight");
const range = g.bfsRange(knight);
ok(range.size > 15, "knight move range is generous (" + range.size + " tiles)");
ok([...range.values()].every(n => n.cost <= knight.move),
   "no reachable tile exceeds movement points");
ok([...range.values()].every(n => MAP[n.y][n.x] !== "W"),
   "BFS never enters water");
const rogue = players.find(u => u.cls === "rogue");
ok(g.bfsRange(rogue).size > range.size, "rogue (move 6) outranges knight (move 4)");
// path reconstruction: consecutive steps are adjacent
const someNode = [...range.values()].sort((a, b) => b.cost - a.cost)[0];
const path = g.pathTo(range, someNode.x, someNode.y);
ok(path.length >= 2 && path[0].x === knight.x && path[0].y === knight.y,
   "path starts at the unit");
ok(path.every((p, i) => i === 0 ||
   Math.abs(p.x - path[i-1].x) + Math.abs(p.y - path[i-1].y) === 1),
   "path steps are adjacent");

// --- weapon ranges ---
const archer = players.find(u => u.cls === "archer");
const archerTiles = g.rangeFrom(archer, 5, 4);
ok(archerTiles.every(t => { const d = Math.abs(t.x-5)+Math.abs(t.y-4);
                             return d >= 2 && d <= 3; }),
   "archer range is exactly 2-3 on plain ground");
ok(g.rangeFrom(archer, 7, 0).some(t => Math.abs(t.x-7)+Math.abs(t.y-0) === 4),
   "hill extends archer reach to 4 (tile 7,0 is a hill)");

// --- combat maths ---
const boss = enemies.find(u => u.cls === "boss");
const f = g.forecast(knight, boss);
ok(f.dmg >= 1 && f.hit >= 55 && f.hit <= 98, "forecast damage/hit in sane bounds");
const mage = players.find(u => u.cls === "mage");
ok(g.forecastRaw(mage, boss).dmg > g.forecastRaw(knight, boss).dmg,
   "mage magic pierces the boss's armour better than the knight");
// counterattack: adjacent brigand counters the knight, archer at range 1 cannot
const brigand = enemies.find(u => u.cls === "brigand");
brigand.x = knight.x + 1; brigand.y = knight.y;
ok(g.forecast(knight, brigand).counter !== null, "adjacent foe counterattacks");
const darkArcher = enemies.find(u => u.cls === "darkarcher");
darkArcher.x = knight.x + 1; darkArcher.y = knight.y;
ok(g.forecast(knight, darkArcher).counter === null,
   "archer cannot counter at point-blank range");

// --- AI plans something legal for every enemy ---
g.reset();
for (const e of g.units.filter(u => u.team === "enemy")) {
  const plan = g.aiPlan(e);
  ok(plan && MAP[plan.node.y][plan.node.x] !== "W",
     "AI plan for " + e.name + " lands on legal ground");
}

// --- showcase states (?shot=1..4) ---
const s1 = loadGame("?shot=1");
ok(s1.selected && s1.mode === "move" && s1.moveTiles.size > 10 && s1.moveTiles.has("4,4"),
   "shot 1: opening with selected unit + move range");
const s2 = loadGame("?shot=2");
ok(s2.mode === "attack" && s2.forecastTarget && s2.turn === 3,
   "shot 2: mid-battle attack targeting with forecast");
const s3 = loadGame("?shot=3");
ok(s3.phase === "enemy" && s3.selected && s3.selected.cls === "boss",
   "shot 3: enemy phase focused on the boss");
const s4 = loadGame("?shot=4");
ok(s4.gameOver === "victory" && s4.units.every(u => u.team === "player" || !u.alive),
   "shot 4: victory screen state");

for (const [name, s] of [["shot1", s1], ["shot2", s2], ["shot3", s3], ["shot4", s4]]) {
  ok(s.units.filter(u => u.alive).every(u => MAP[u.y][u.x] !== "W"),
     name + ": no living unit stands in water");
  const alive = s.units.filter(u => u.alive);
  ok(new Set(alive.map(u => u.x + "," + u.y)).size === alive.length,
     name + ": no stacked units");
}

// --- screenshots present and within caps ---
const shots = readdirSync(join(root, "screenshots")).filter(f => f.endsWith(".png")).sort();
ok(shots.length === 4, "4 screenshots present: " + shots.join(", "));
for (const s of shots) {
  const buf = readFileSync(join(root, "screenshots", s));
  ok(buf.length < 262144, s + " under 256KB (" + buf.length + " bytes)");
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  ok(w === 1280 && h === 960, s + " is 1280x960");
}

console.log("\nOK: all " + passed + " checks passed.");
