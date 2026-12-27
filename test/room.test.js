const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const vm = require("node:vm");
const { createRequire } = require("node:module");

const serverFile = path.join(__dirname, "../server.js");
const serverSource = fs.readFileSync(serverFile, "utf8");
const serverRequire = createRequire(serverFile);

function makeRoom() {
  const events = [];
  const routes = {};
  const sockets = new Map();
  const timers = new Set();
  let now = 1000;
  let connect;
  const io = {
    sockets: { sockets },
    on(type, handler) { if (type === "connection") connect = handler; },
    emit(type, data) { events.push({ type, data }); },
    to(id) { return { emit: (type, data) => events.push({ id, type, data }) }; }
  };
  const app = { get(url, handler) { routes[url] = handler; }, use() {} };
  const modules = {
    "node:os": { networkInterfaces: () => ({}) },
    "node:http": { createServer: () => ({ listen() {}, address: () => ({ port: 10000 }) }) },
    express: Object.assign(() => app, { static() {} }),
    "socket.io": { Server: class { constructor() { return io; } } },
    "./games": require("../games")
  };
  vm.runInNewContext(serverSource, {
    require: (name) => modules[name] || serverRequire(name),
    __dirname: path.join(__dirname, ".."),
    process: { env: {} },
    Date: class extends Date { static now() { return now; } },
    setTimeout(fn, delay) { const timer = { fn, delay }; timers.add(timer); return timer; },
    clearTimeout(timer) { timers.delete(timer); }
  }, { filename: "server.js" });

  return {
    homePage(userAgent, mobileHint) {
      let page;
      const headers = new Map([["User-Agent", userAgent], ["Sec-CH-UA-Mobile", mobileHint]]);
      routes["/"]({ get: (name) => headers.get(name) }, {
        vary() {},
        sendFile(file) { page = path.basename(path.dirname(file)); }
      });
      return page;
    },
    open(id) {
      const listeners = new Map();
      const client = {
        id, data: {},
        emit(type, data) { events.push({ id, type, data }); },
        on(type, listener) { listeners.set(type, listener); },
        receive(type, data) { listeners.get(type)?.(data); },
        disconnect(reason = "transport close") { client.receive("disconnect", reason); sockets.delete(id); }
      };
      sockets.set(id, client);
      connect(client);
      return client;
    },
    last(type, id) { return events.findLast((event) => event.type === type && (!id || event.id === id))?.data; },
    advance() { now += 200; },
    flush(delay) { for (const timer of [...timers]) if (timer.delay === delay) { timers.delete(timer); timer.fn(); } }
  };
}

const register = (client, type, extra = {}) => client.receive("device:register", { type, ...extra });
const pressA = (client) => client.receive("controller:buttonA");

for (const [gameIndex, gameId] of ["tank", "dodge", "push", "comet", "train"].entries()) {
  test(`Room menjalankan setup, input, hasil dan kembali ke lobby untuk ${gameId}`, () => {
    const room = makeRoom();
    const screen = room.open("screen");
    register(screen, "screen");
    const otherScreen = room.open("companion");
    register(otherScreen, "screen");
    const player = room.open("phone");
    register(player, "controller", { name: "Ari" });
    const assigned = room.last("player:assigned");
    register(player, "controller");
    assert.equal(room.last("lobby:update").players.length, 1);

    for (let index = 0; index < gameIndex; index++) {
      room.advance();
      player.receive("controller:move", { x: 1, y: 0 });
    }
    pressA(player);
    assert.equal(room.last("lobby:update").phase, "guide");
    const entry = room.last("lobby:update").games[gameIndex];
    assert.ok(entry.powers.length > 0 || entry.guidePages?.length > 0);
    pressA(player);
    assert.equal(room.last("lobby:update").phase, "botCount");
    pressA(player);
    const setup = room.last("lobby:update").setup;
    assert.equal(setup.gameId, gameId);
    pressA(player);
    assert.equal(room.last("lobby:update").phase, "mapSelect");
    player.receive("player:toggleReady");
    pressA(player);
    const start = room.last("game:start");
    assert.equal(start.gameId, gameId);
    assert.equal(start.mapId, setup.mapChoices[0].id);

    player.receive("controller:move", { x: 5, y: -0.7 });
    room.flush(16);
    assert.equal(room.last("game:update", screen.id).players[0].input.x, 1);
    assert.equal(room.last("game:update", screen.id).players[0].input.y, -0.7);
    pressA(player);
    player.receive("controller:buttonB");
    assert.equal(room.last("game:update", screen.id).players[0].input.shootQueue, 1);
    assert.equal(room.last("game:update", screen.id).players[0].input.altQueue, gameId === "tank" ? 0 : 1);
    player.disconnect();
    assert.equal(room.last("game:update", screen.id).players[0].input.x, 0);
    const returning = room.open("new-phone");
    register(returning, "controller", { resumeToken: assigned.resumeToken });
    assert.equal(room.last("player:assigned", returning.id).id, assigned.id);

    // Hasil dari layar utama
    const result = { matchId: start.matchId, winnerId: assigned.id, winnerName: assigned.name };
    otherScreen.receive("game:finish", result);
    assert.equal(room.last("game:finish"), undefined);
    screen.receive("game:finish", result);
    assert.equal(room.last("game:finish").winnerName, "Ari");
    room.flush(5000);
    assert.equal(room.last("lobby:update").phase, "lobby");
    assert.equal(room.last("lobby:update").players[0].isReady, false);
  });
}

test("Host berikutnya bisa mengatur room ketika host lama keluar", () => {
  const room = makeRoom();
  const first = room.open("first");
  const second = room.open("second");
  const third = room.open("third");
  register(first, "controller");
  register(second, "controller");
  const nextHost = room.last("player:assigned").id;
  register(third, "controller");
  const thirdId = room.last("player:assigned").id;
  first.receive("controller:disconnectSelf");
  assert.equal(room.last("lobby:update").hostId, nextHost);
  second.receive("controller:kickPlayer", { playerId: thirdId });
  assert.equal(room.last("lobby:update").players.length, 1);
  assert.ok(room.last("controller:kicked", third.id));
});

test("Alamat utama memilih halaman sesuai perangkat", () => {
  const room = makeRoom();
  assert.equal(room.homePage("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "?0"), "screen");
  assert.equal(room.homePage("Mozilla/5.0 (Macintosh; Intel Mac OS X)"), "screen");
  assert.equal(room.homePage("Mozilla/5.0 (X11; Linux x86_64)"), "screen");
  assert.equal(room.homePage("Mozilla/5.0 (Linux; Android 14; Pixel 8) Mobile", "?1"), "controller");
  assert.equal(room.homePage("Mozilla/5.0 (Linux; Android 13; Tablet) Chrome", "?0"), "controller");
  assert.equal(room.homePage("Mozilla/5.0 (iPad; CPU OS 18_0 like Mac OS X)"), "controller");
  assert.equal(room.homePage("Mozilla/5.0 (SMART-TV; Linux; Tizen 7.0)"), "controller");
  assert.equal(room.homePage(undefined, "?1"), "controller");
});

for (const size of [2, 3, 4]) {
  test(`Panduan menghitung suara dari pemain berbeda di room isi ${size} orang`, () => {
    const room = makeRoom();
    const players = Array.from({ length: size }, (_, i) => {
      const client = room.open("phone-" + i);
      register(client, "controller");
      return client;
    });
    pressA(players[0]);
    assert.equal(room.last("lobby:update").guide.votes.length, 0);
    assert.equal(room.last("lobby:update").guide.required, size > 2 ? 2 : 1);
    pressA(players[1]);
    if (size > 2) {
      pressA(players[1]);
      assert.equal(room.last("lobby:update").phase, "guide");
      assert.equal(room.last("lobby:update").guide.votes.length, 1);
      pressA(players[2]);
    }
    assert.equal(room.last("lobby:update").phase, "botCount");
    players[0].receive("controller:buttonB");
    assert.equal(room.last("lobby:update").phase, "guide");
    assert.equal(room.last("lobby:update").guide.votes.length, 0);
  });
}

test("Host membalik halaman video Kereta tanpa melewati persetujuan panduan", () => {
  const room = makeRoom();
  const player = room.open("driver");
  const crew = room.open("crew");
  register(player, "controller");
  register(crew, "controller");
  room.advance();
  player.receive("controller:move", { x: -1, y: 0 });
  pressA(player);
  assert.equal(room.last("lobby:update").guide.page, 0);
  room.advance();
  crew.receive("controller:move", { x: 1, y: 0 });
  assert.equal(room.last("lobby:update").guide.page, 0);
  player.receive("controller:move", { x: 1, y: 0 });
  assert.equal(room.last("lobby:update").guide.page, 1);
  assert.equal(room.last("lobby:update").guide.votes.length, 0);
  room.advance();
  player.receive("controller:move", { x: -1, y: 0 });
  assert.equal(room.last("lobby:update").guide.page, 0);
});

test("Bola Ribut masuk ke pengaturan sendiri dan meneruskan input hanya untuk pertandingan aktif", () => {
  const room = makeRoom();
  const screen = room.open("screen");
  const phone = room.open("phone");
  const stranger = room.open("stranger");
  register(screen, "screen");
  register(phone, "controller", { name: "Ari" });
  const playerId = room.last("player:assigned").id;
  const guest = room.open("guest");
  register(guest, "controller", { name: "Dita" });
  for (let i = 0; i < 5; i++) {
    room.advance();
    phone.receive("controller:move", { x: 1, y: 0 });
  }
  pressA(phone);
  assert.equal(room.last("lobby:update").phase, "guide");
  pressA(guest);
  assert.equal(room.last("lobby:update").phase, "mapSelect");
  pressA(phone);
  assert.equal(room.last("popup:message"), "Semua player harus READY!");
  assert.equal(room.last("game:start"), undefined);
  phone.receive("player:toggleReady");
  guest.receive("player:toggleReady");
  pressA(guest);
  assert.equal(room.last("game:start"), undefined);
  pressA(phone);
  const start = room.last("game:start");
  assert.equal(start.gameId, "bola");
  assert.equal(room.last("lobby:update").phase, "inGame");
  const payload = { matchId: start.matchId, key: "x", down: true };
  stranger.receive("controller:football", payload);
  phone.receive("controller:football", { ...payload, matchId: "lama" });
  assert.equal(room.last("football:button"), undefined);
  phone.receive("controller:move", { x: 0.5, y: -0.3 });
  phone.receive("controller:football", payload);
  const event = room.last("football:button", "screen");
  assert.equal(event.playerId, playerId);
  assert.equal(event.key, "x");
  assert.equal(event.down, true);
  assert.equal(event.y, -0.3);
  phone.receive("controller:football", { ...payload, down: false });
  assert.equal(room.last("football:button", "screen").down, false);
  screen.receive("game:controls", { matchId: start.matchId, playerId, switch: "Ganti pemain", sprint: "Sprint" });
  assert.equal(room.last("game:controls", "phone").switch, "Ganti pemain");
});
