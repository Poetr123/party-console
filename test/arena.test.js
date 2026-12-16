const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const test = require("node:test");
const games = require("../games");

function createScreen(game, initialPlayers = [{ id: "human", name: "Pemain", input: {} }]) {
  const root = path.join(__dirname, "..", "public");
  const events = new EventTarget();
  const frames = new Map();
  const sent = [];
  let nextFrame = 0;
  let now = 0;
  const gradient = { addColorStop() {} };
  const storage = new Map();
  const context = vm.createContext({
    AbortController, console,
    performance: { now: () => now },
    Date: class extends Date { static now() { return now; } },
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
    requestAnimationFrame(fn) { frames.set(++nextFrame, fn); return nextFrame; },
    cancelAnimationFrame(id) { frames.delete(id); },
    setInterval() { return 1; },
    clearInterval() {},
    localStorage: { getItem: (key) => storage.get(key), setItem: (key, value) => storage.set(key, value), removeItem: (key) => storage.delete(key) },
    gameMounts: {},
    socket: { on() {}, off() {}, emit(type, data) { sent.push([type, data]); } },
    document: {
      getElementById: () => ({ appendChild() {} }),
      createElement() {
        const canvas = {};
        const ctx = new Proxy({
          canvas,
          measureText: (text) => ({ width: String(text).length * 12 }),
          createRadialGradient: () => gradient,
          createLinearGradient: () => gradient
        }, {
          get(target, key) { return target[key] ?? (() => {}); }
        });
        canvas.getContext = () => ctx;
        return canvas;
      }
    }
  });
  context.window = context;
  context.currentGameStartData = {
    matchId: "match-1", gameId: game.id, botCount: 1,
    mapId: game.mapChoices()[0].id, players: initialPlayers
  };
  for (const script of ["/shared/powerups.js", "/core/arcadeMatch.js", ...game.client.scripts]) {
    vm.runInContext(fs.readFileSync(path.join(root, script), "utf8"), context, { filename: script });
  }
  return {
    context, sent,
    mount() { context.gameMounts[game.id](); },
    update(...players) {
      const event = new Event("party-game-update");
      event.detail = { ...context.currentGameStartData, players };
      events.dispatchEvent(event);
    },
    run(ms) {
      const end = now + ms;
      while (now < end && frames.size) {
        now += 17;
        const pending = [...frames.values()];
        frames.clear();
        pending.forEach((frame) => frame(now));
      }
    },
    unload() {
      context.currentGameCleanup?.();
      context.currentGameCleanup = null;
      assert.equal(frames.size, 0);
    }
  };
}

for (const game of games) {
  test(`${game.name} dapat menerima input, berjalan, dan dimuat ulang`, () => {
    const screen = createScreen(game);
    screen.mount();
    screen.update({ id: "human", name: "Pemain", input: { x: 1, y: -0.5, shootQueue: 1, altQueue: 1 } });
    screen.run(18500);
    screen.unload();
    screen.context.currentGameStartData.matchId = "match-2";
    screen.mount();
    screen.run(1500);
    screen.unload();
  });
}

test("Dodge menutup match sekali setelah lima ronde saat satu kontestan tersisa", () => {
  const game = games.find(({ id }) => id === "dodge");
  const screen = createScreen(game);
  screen.mount();
  screen.update();
  screen.run(22000);
  assert.equal(screen.sent.length, 1);
  assert.equal(screen.sent[0][0], "game:finish");
  assert.equal(screen.sent[0][1].winnerId, "bot-0");
  assert.equal(screen.sent[0][1].matchId, "match-1");
  screen.unload();
});

test("Semua hazard Dodge bisa dibuat dan dirender pada HTTP lokal", () => {
  const game = games.find(({ id }) => id === "dodge");
  const screen = createScreen(game);
  screen.mount();
  vm.runInContext(`
    const testMap = getDodgeMapById("neon_core");
    spawnMeteorObstacle(testMap, true);
    spawnLaserObstacle(testMap, true);
    spawnBlackHoleObstacle(testMap);
    spawnBounceBallObstacle(testMap);
    spawnChaosRainObstacle(testMap);
    spawnArenaCrusherObstacle(testMap);
    spawnDodgePowerup(testMap);
  `, screen.context);
  screen.run(15000);
  screen.unload();
});

for (const [gameId, winner] of [["tank", "bot-1"], ["push", "bot-0"]]) {
  test(`${gameId} mengirim satu hasil ketika bot menjadi kontestan terakhir`, () => {
    const screen = createScreen(games.find(({ id }) => id === gameId));
    screen.mount();
    screen.update();
    screen.run(15000);
    assert.equal(screen.sent.length, 1);
    assert.equal(screen.sent[0][0], "game:finish");
    assert.equal(screen.sent[0][1].winnerId, winner);
    screen.unload();
  });
}

for (const [gameId, catalog] of [["dodge", "dodgePowerCatalog"], ["push", "pushPowerCatalog"]]) {
  test(`${gameId} mengacak sepuluh drop unik dengan jeda dan durasi yang ditentukan`, () => {
    const screen = createScreen(games.find(({ id }) => id === gameId));
    vm.runInContext(`
      let elapsed = 0;
      const samples = [];
      const cycle = createPowerDropCycle(${catalog}, (item, life) => {
        samples.push({ id: item.id, duration: item.duration, elapsed, life });
        return true;
      });
      for (; elapsed < 60000; elapsed++) cycle.update(1);
      window.samples = samples;
    `, screen.context);
    const samples = screen.context.samples;
    assert.equal(samples.length, 10);
    assert.equal(new Set(samples.map(({ id }) => id)).size, 10);
    let previous = -1;
    for (const sample of samples) {
      assert.ok(sample.elapsed - previous >= 1000 && sample.elapsed - previous <= 3000);
      assert.ok(sample.life >= 4000 && sample.life <= 7000);
      assert.ok(sample.duration === 0 || (sample.duration >= 3000 && sample.duration <= 7000));
      previous = sample.elapsed;
    }
  });
}

test("Kurir Komet mengakhiri pertandingan setelah batas waktu atau target skor", () => {
  const screen = createScreen(games.find(({ id }) => id === "comet"));
  screen.mount();
  screen.run(66000);
  assert.equal(screen.sent.length, 1);
  assert.equal(screen.sent[0][0], "game:finish");
  screen.unload();
});

test("Ruang kosong di Fortress terhubung dan spawn punya ruang untuk tank", () => {
  const map = games.find(({ id }) => id === "tank").resolveMap("fortress");
  const step = 20;
  const clear = new Map();
  for (let x = 60; x <= 1740; x += step) {
    for (let y = 160; y <= 940; y += step) {
      const blocked = map.obstacles.some((box) => {
        const dx = x - Math.max(box.x, Math.min(x, box.x + box.w));
        const dy = y - Math.max(box.y, Math.min(y, box.y + box.h));
        return Math.hypot(dx, dy) <= 42;
      });
      if (!blocked) clear.set(x + "," + y, [x, y]);
    }
  }
  map.spawns.forEach(({ x, y }) => assert.ok(clear.has(`${x},${y}`)));
  const visited = new Set();
  const queue = [[180, 180]];
  for (const [x, y] of queue) {
    const key = x + "," + y;
    if (visited.has(key) || !clear.has(key)) continue;
    visited.add(key);
    queue.push([x + step, y], [x - step, y], [x, y + step], [x, y - step]);
  }
  assert.equal(visited.size, clear.size);
});

test("Sundulan manusia dan bot memberi impuls yang sama, dan tameng menguranginya", () => {
  const screen = createScreen(games.find(({ id }) => id === "push"));
  const [human, bot, guarded, normal] = vm.runInContext(`
    [false, true, false, false].map((isBot, index) => {
      const attacker = { bot: isBot, dash: index === 3 ? 0 : 285, dashX: 1, dashY: 0, vx: 0, vy: 0 };
      const defender = { bot: !isBot, shield: index === 2 ? 250 : 0, vx: 0, vy: 0 };
      applyPushImpact(attacker, defender, 1, 0, 50);
      return defender.vx;
    })
  `, screen.context);
  assert.equal(human, bot);
  assert.ok(human > normal);
  assert.ok(guarded < human);
});

test("Power-up Push menunggu tombol yang sesuai, sedangkan Isi Ulang langsung bekerja", () => {
  const screen = createScreen(games.find(({ id }) => id === "push"));
  const state = vm.runInContext(`
    const player = { dashReady: 9000, shieldReady: 9000 };
    armPushPower(player, pushPowerCatalog.find((p) => p.id === "rocket"), 1000);
    activatePushPower(player, "B", 1100);
    const before = player.power;
    activatePushPower(player, "A", 1200);
    armPushPower(player, pushPowerCatalog.find((p) => p.id === "reset"), 1400);
    ({ before, player });
  `, screen.context);
  assert.equal(state.before, undefined);
  assert.equal(state.player.power.id, "rocket");
  assert.equal(state.player.power.until, 6200);
  assert.equal(state.player.dashReady, 1400);
  assert.equal(state.player.shieldReady, 1400);
});

test("Power-up Dodge memisahkan persiapan serangan dari Pulih otomatis", () => {
  const screen = createScreen(games.find(({ id }) => id === "dodge"));
  const result = vm.runInContext(`
    const player = { x: 100, y: 100, hp: 4 };
    const opponent = { x: 150, y: 100, alive: true };
    for (const id of ["heal_core", "speed_boost", "reverse_control"]) {
      dodgeSpawnedPowers.push({ ...dodgePowerCatalog.find((p) => p.id === id), x: 100, y: 100, radius: 28 });
      collectDodgePowerup(player, 0);
    }
    const before = opponent.reverseUntil;
    useDodgeAttackPower(player, [player, opponent]);
    ({ before, player, opponent });
  `, screen.context);
  assert.equal(result.player.hp, 7);
  assert.equal(result.player.queuedDashPower.id, "speed_boost");
  assert.equal(result.player.activePower, undefined);
  assert.equal(result.before, undefined);
  assert.equal(result.opponent.reverseUntil, 3000);
});

test("Kereta mengganti aksi saat mendekati dan memakai kemudi", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", name: "Momo", input: {} }];
  const state = rules.create("valley", crew, 0);
  const player = state.players[0];
  player.x = -10;
  assert.equal(rules.controls(state, player).a, null);
  player.x = -14;
  player.z = -0.4;
  assert.equal(rules.controls(state, player).a, "Kemudi");
  crew[0].input.shootQueue = 1;
  rules.step(state, 1 / 60, crew);
  assert.equal(rules.controls(state, player).a, null);
  assert.equal(rules.controls(state, player).b, "Lepas kemudi");
  state.distance = 140;
  assert.equal(rules.controls(state, player).a, "Pilih jalur");
  crew[0].input.altQueue = 1;
  rules.step(state, 1 / 60, crew);
  player.x = -10;
  assert.equal(rules.controls(state, player).a, null);
});

test("Tim kereta harus berhenti dengan tiga peti atau lebih", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", name: "Momo", input: {} }];
  const state = rules.create("valley", crew, 0);
  state.distance = state.map.distance;
  state.brakedBy = "a";
  state.cargo[3].hp = state.cargo[4].hp = 0;
  rules.step(state, 1 / 60, crew);
  assert.deepEqual(state.result, { success: true, intact: 3, overtime: false, passedStation: false });

  const late = rules.create("valley", crew, 0);
  late.distance = late.map.distance + 23;
  rules.step(late, 1 / 60, crew);
  assert.equal(late.result.success, false);
  assert.equal(late.result.passedStation, true);
});

test("Bongkar co-op membutuhkan masinis dan pengesah yang berbeda", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", name: "Masinis", input: {} }, { id: "b", name: "Kargo", input: {} }];
  const state = rules.create("valley", crew, 1);
  state.distance = state.map.distance;
  state.junction = 2;
  state.roughIndex = 3;
  state.throttle = 0;
  state.brakedBy = "a";
  state.players[0].mode = "dock";
  crew[0].input.shootQueue = 1;
  rules.step(state, 1 / 60, crew);
  assert.equal(state.result, null);
  state.players[1].mode = "engine";
  crew[1].input.shootQueue = 1;
  rules.step(state, 1 / 60, crew);
  assert.equal(state.engineSecured, true);
  crew[0].input.shootQueue = 2;
  rules.step(state, 1 / 60, crew);
  assert.equal(state.result, null);
  state.players[0].mode = null;
  state.players[1].mode = "dock";
  crew[1].input.shootQueue = 2;
  rules.step(state, 1 / 60, crew);
  assert.equal(state.result.success, true);
});

test("Mesin yang melaju tetap memanas dan kru bot benar-benar bergerak", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", input: {} }, { id: "b", input: {} }];
  const state = rules.create("canyon", crew, 2);
  const startX = state.bots[0].x;
  for (let i = 0; i < 60 * 15; i++) rules.step(state, 1 / 60, crew);
  assert.ok(state.heat > 27);
  assert.equal(state.bots.length, 2);
  assert.notEqual(state.bots[0].x, startX);
});

test("Pengintai perlu menyelesaikan kombo sebelum masinis mendapat info jalur", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", input: {} }, { id: "b", input: {} }];
  const state = rules.create("valley", crew, 0, () => .8);
  state.distance = 140;
  const [driver, lookout] = state.players;
  driver.mode = "cab";
  lookout.mode = "signal";
  crew[1].input.shootQueue = 1;
  rules.step(state, 1 / 60, crew);
  assert.ok(lookout.task);
  assert.match(rules.controls(state, driver).hint, /Tunggu laporan/);
  for (const choice of lookout.task.answers) {
    rules.submitTask(state, "b", { id: lookout.task.id, choice });
    crew[1].input.shootQueue++;
    rules.step(state, 1 / 60, crew);
  }
  assert.match(rules.controls(state, driver).hint, /Aman: kanan/);
});

test("Bank tugas punya sepuluh variasi per pos dan simpul menilai kemiripan", () => {
  const rules = require("../public/games/train/rules");
  const tasks = require("../public/games/train/tasks");
  const state = rules.create("valley", [], 0, () => .45);
  for (const kind of ["engine", "signal"]) {
    const names = Array.from({ length: 10 }, () => tasks.create(state, {}, kind).title);
    assert.equal(new Set(names).size, 10);
  }
  const pattern = tasks.knots[0][1];
  const points = pattern.flatMap(([x, y], i, ref) => i === 0 ? [[x, y]] : [
    [(x + ref[i - 1][0]) / 2, (y + ref[i - 1][1]) / 2], [x, y]
  ]);
  assert.ok(tasks.similarity(points, pattern) > .7);
  assert.ok(tasks.similarity(Array.from({ length: 12 }, (_, i) => [i / 12, .5]), pattern) < .7);
});

test("Rem mendadak membatalkan tugas, mengguncang peti dan memakai peluang 35 persen", () => {
  const rules = require("../public/games/train/rules");
  for (const [chance, expectedDamage] of [[.349, true], [.35, false]]) {
    const random = [0, 0, chance, 0, .8];
    const state = rules.create("valley", [{ id: "a" }, { id: "b" }], 0, () => random.shift() ?? .9);
    state.cargo[1].tied = false;
    state.players.forEach((player) => { player.task = { kind: "engine" }; });
    rules.brakeShock(state);
    assert.ok(state.players.every((player) => player.task === null));
    assert.equal(state.cargo.some((crate) => crate.hp < 2), expectedDamage);
    assert.ok(state.cargo[1].vx < 0 && state.cargo[1].vy > 0);
  }
});

test("Pemeriksaan tali berjalan pada batas 15 dan 70 detik", () => {
  const rules = require("../public/games/train/rules");
  for (const [time, count] of [[14.99, 1], [69.99, 3]]) {
    const state = rules.create("valley", [], 0, () => .05);
    state.time = time;
    state.singleSlipAt = time < 15 ? 15 : 75;
    state.random = () => time < 15 ? .19 : .095;
    if (time >= 15) {
      const values = [.095, .8, 0, 0, 0];
      state.random = () => values.shift();
    }
    rules.step(state, .02, []);
    assert.equal(state.cargo.filter((crate) => !crate.tied).length, count);
  }
});

test("Kru dan bot berhenti di tepi peti, dan panel bongkar punya jalur terpisah", () => {
  const rules = require("../public/games/train/rules");
  const crew = [{ id: "a", input: { y: -1 } }, { id: "b", input: {} }];
  const state = rules.create("valley", crew, 2);
  const crate = state.cargo[0];
  state.cargo[1].tied = false;
  state.players[0].x = crate.x;
  state.players[0].z = 0;
  for (let i = 0; i < 300; i++) rules.step(state, 1 / 60, crew);
  assert.ok(state.players[0].z > crate.z + 0.9);
  const porter = state.bots[1];
  assert.ok(Math.abs(porter.z) < 0.75);
  assert.ok(state.cargo.filter((item) => item.tied).length > 1);
  state.distance = state.map.distance;
  const panel = rules.visibleStations(state).find((entry) => entry.id === "dock");
  assert.ok(state.cargo.every((item) => Math.abs(panel.x - item.x) > 1.45 || Math.abs(panel.z - item.z) > 1.13));
});

test("Cabang kiri dan kanan mengikuti arah lokomotif", () => {
  const rules = require("../public/games/train/rules");
  assert.equal(rules.routeSide(0), 1);
  assert.equal(rules.routeSide(1), -1);
  assert.deepEqual(rules.create("valley", [], 0, () => .2).safeRoutes, [0, 0]);
  assert.deepEqual(rules.create("valley", [], 0, () => .8).safeRoutes, [1, 1]);
});

test("Simpul dengan kemiripan antara 50 dan 70 persen berhasil mengikat peti", () => {
  const rules = require("../public/games/train/rules");
  const tasks = require("../public/games/train/tasks");
  const crew = [{ id: "a", input: {} }];
  const state = rules.create("valley", crew, 0);
  const crate = state.cargo[0];
  crate.tied = false;
  state.players[0].x = crate.x;
  crew[0].input.shootQueue = 1;
  rules.step(state, 1 / 60, crew);
  const pattern = state.players[0].task.pattern;
  const points = pattern.map(([x, y]) => [x, y + .15]);
  const score = tasks.similarity(points, pattern);
  assert.ok(score >= .5 && score < .7);
  rules.submitTask(state, "a", { id: state.players[0].task.id, points });
  crew[0].input.shootQueue++;
  rules.step(state, 1 / 60, crew);
  assert.equal(crate.tied, true);
});

test("Pola simpul berubah tanpa pengulangan langsung setelah satu putaran", () => {
  const rules = require("../public/games/train/rules");
  const tasks = require("../public/games/train/tasks");
  const state = rules.create("valley", [], 0, () => 0);
  const patterns = Array.from({ length: 7 }, () => tasks.create(state, {}, "knot", state.cargo[0]).pattern);
  assert.equal(new Set(patterns.slice(0, 6)).size, 6);
  assert.notEqual(patterns[5], patterns[6]);
  assert.equal(tasks.similarity(patterns[0], patterns[0]), 1);
});

test("Tiga tugas Kereta berjalan bersamaan dengan panel terpisah dan posisi tetap", () => {
  const screen = createScreen(games.find((game) => game.id === "train"));
  const result = vm.runInContext(`
    const crew = ["Masinis", "Mekanik", "Pengintai", "Kargo"].map((name) => ({
      id: name, name, input: { shootQueue: 0 }
    }));
    const state = trainRules.create("valley", crew, 0, () => .8);
    state.distance = 125;
    const [driver, engineer, lookout, porter] = state.players;
    driver.mode = "cab";
    engineer.mode = "engine";
    lookout.mode = "signal";
    const crate = state.cargo[3];
    crate.tied = false;
    porter.x = crate.x;
    porter.z = .3;
    crew.slice(1).forEach((entry) => entry.input.shootQueue++);
    trainRules.step(state, 1 / 60, crew);

    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 800;
    const ctx = canvas.getContext("2d");
    let cards = [];
    ctx.roundRect = (x, y, w, h) => { if (h === 89) cards.push({ x, w, y }); };
    const paint = createTrainRenderer(ctx);
    paint(state);
    const before = cards;

    for (const choice of engineer.task.answers) {
      trainRules.submitTask(state, engineer.id, { id: engineer.task.id, choice });
      crew[1].input.shootQueue++;
      trainRules.step(state, 1 / 60, crew);
    }
    cards = [];
    paint(state);
    ({ before, after: cards, kinds: [lookout.task.kind, porter.task.kind], cooling: state.cooling > state.time });
  `, screen.context);

  assert.equal(result.before.length, 3);
  assert.equal(result.after.length, 2);
  for (let index = 1; index < result.before.length; index++) {
    const previous = result.before[index - 1];
    assert.ok(previous.x + previous.w < result.before[index].x);
    assert.equal(previous.y, result.before[index].y);
  }
  assert.equal(result.after[0].x, result.before[1].x);
  assert.equal(result.after[1].x, result.before[2].x);
  assert.equal(result.kinds.join(","), "signal,knot");
  assert.equal(result.cooling, true);
});
