const assert = require("node:assert/strict");
const test = require("node:test");
const { BolaRules: rules } = require("../public/games/bola/rules");
const { BolaRoster: roster } = require("../public/games/bola/roster");

const pool = ["ari", "dita", "jalu", "nisa"].map((id, i) => ({ id, name: id, isHost: i === 0 }));
const create = (size) => rules.create(pool.slice(0, size), () => 0.4);
const tap = (s, id, key) => {
  rules.button(s, id, key, true);
  rules.button(s, id, key, false);
};

test("Bola Ribut memakai 22 nama unik, 4-3-3, dan separuh bonus di posisi lain", () => {
  const s = create(4);
  assert.equal(new Set(s.players.map((p) => p.name)).size, 22);
  assert.deepEqual(s.teams.map((team) => [2, 5, 8].map((col) => team.filter((p) => p.cell.col === col).length)), [[4, 3, 3], [4, 3, 3]]);
  const striker = s.teams[0].find((p) => p.natural === "ST");
  roster.assign(striker, { col: 2, row: 3 });
  assert.equal(striker.role, "CB");
  assert.equal(striker.stats[2], 39 + Math.round(striker.bonus / 2));
});

test("Host mengatur durasi dan keempat pemain harus siap", () => {
  const s = create(4);
  s.people[1].stick.x = 1;
  rules.step(s, 0.2);
  assert.equal(s.minutes, 3);
  s.people[0].stick.x = 1;
  for (let i = 0; i < 8; i++) rules.step(s, 0.2);
  assert.equal(s.minutes, 7);
  assert.equal(rules.clock(s), "00:00");
  tap(s, "ari", "a");
  pool.slice(0, 3).forEach((p) => tap(s, p.id, "b"));
  rules.step(s, 0.1);
  assert.equal(s.phase, "formation");
  tap(s, "nisa", "b");
  rules.step(s, 0.1);
  assert.equal(s.phase, "countdown");
  tap(s, "dita", "y");
  assert.equal(s.phase, "formation");
  s.elapsed = 420;
  assert.equal(rules.clock(s), "45:00");
  s.half = 2;
  assert.equal(rules.clock(s), "90:00");
});

function goal(size) {
  const s = create(size);
  rules.restart(s, "Kickoff", 0, rules.W / 2, rules.H / 2);
  tap(s, "ari", "a");
  Object.assign(s.ball, { owner: null, x: rules.W - 1, y: rules.H / 2, z: 0, vx: 200, vy: 0 });
  rules.step(s, 1 / 60);
  assert.equal(s.phase, "replay");
  assert.deepEqual(s.score, [1, 0]);
  return s;
}

test("Replay bisa langsung di-skip dengan satu suara dari tiap tim", () => {
  const s = goal(4);
  const clock = rules.clock(s);
  tap(s, "ari", "a");
  tap(s, "jalu", "a");
  rules.step(s, 0.1);
  assert.equal(s.phase, "replay");
  assert.equal(rules.clock(s), clock);
  tap(s, "dita", "a");
  rules.step(s, 0.1);
  assert.equal(s.phase, "restart");
  assert.equal(s.restart.team, 1);
  const solo = goal(1);
  tap(solo, "ari", "a");
  rules.step(solo, 0.1);
  assert.equal(solo.phase, "restart");
});

test("Jeda bisa membuka formasi dan kickoff kedua menunggu satu suara dari tiap tim", () => {
  const s = create(4);
  rules.restart(s, "Kickoff", 0, rules.W / 2, rules.H / 2);
  tap(s, "ari", "a");
  s.elapsed = 179.99;
  rules.step(s, 1 / 60);
  rules.step(s, 6);
  assert.equal(s.phase, "halftime");
  tap(s, "jalu", "a");
  assert.equal(s.phase, "halftime");
  tap(s, "ari", "a");
  assert.equal(s.phase, "formation");
  tap(s, "jalu", "b");
  tap(s, "ari", "x");
  assert.equal(s.people[2].ready, false);
  tap(s, "ari", "y");
  assert.equal(s.phase, "halftime");
  tap(s, "ari", "b");
  tap(s, "jalu", "b");
  rules.step(s, 1 / 60);
  assert.equal(s.phase, "halftime");
  tap(s, "nisa", "b");
  rules.step(s, 1 / 60);
  assert.equal(s.phase, "countdown");
  rules.step(s, 3);
  assert.equal(s.half, 2);
  assert.equal(s.restart.team, 1);
  assert.equal(rules.clock(s), "45:00");
});

test("Kickoff pertama bisa dimulai Bangau dan babak kedua bergantian", () => {
  const s = rules.create(pool.slice(0, 2), () => 0.8);
  tap(s, "ari", "a");
  tap(s, "ari", "b");
  tap(s, "dita", "b");
  rules.step(s, 0.01);
  rules.step(s, 3);
  assert.equal(s.restart.team, 1);
  tap(s, "dita", "a");
  s.elapsed = s.minutes * 60;
  rules.step(s, 0.01);
  tap(s, "ari", "b");
  tap(s, "dita", "b");
  rules.step(s, 0.01);
  rules.step(s, 3);
  assert.equal(s.half, 2);
  assert.equal(s.restart.team, 0);
});

test("Offside dinilai saat bola dilepas dan hanya saat penerima ikut bermain", () => {
  const s = create(2);
  const kicker = s.teams[0][7], receiver = s.teams[0][8];
  for (const p of s.players) Object.assign(p, { x: 550, y: 100 });
  Object.assign(kicker, { x: 930, y: 320 });
  Object.assign(receiver, { x: 1120, y: 320 });
  s.teams[1][0].x = 1300;
  s.teams[1][1].x = 1080;
  const offside = rules.offsideAtKick(s, kicker, false);
  assert.equal(offside.line, 1080);
  assert.ok(offside.candidates.has(receiver.id));
  assert.equal(rules.offsideAtKick(s, kicker, true), null);
  s.phase = "play";
  s.offside = offside;
  Object.assign(s.ball, { x: 1119, y: 320, vx: 100, last: kicker, kicked: s.wall });
  rules.step(s, 1 / 60);
  assert.equal(s.phase, "restart");
  assert.match(s.notice, /^Offside/);
  assert.equal(s.restart.offsideLine, offside.line);
});

test("Sliding dari belakang di kotak penalti memberi merah dan penalti", () => {
  const s = create(2);
  const attacker = s.teams[0][9], defender = s.teams[1][2];
  s.phase = "play";
  s.people[1].focus = defender;
  s.people[1].stick = { x: 1, y: 0 };
  Object.assign(attacker, { x: rules.W - 62, y: rules.H / 2, vx: 60 });
  Object.assign(defender, { x: rules.W - 86, y: rules.H / 2 });
  Object.assign(s.ball, { owner: attacker, x: rules.W - 62, y: rules.H / 2 });
  rules.button(s, "dita", "y", true);
  s.wall += 0.35;
  rules.button(s, "dita", "y", false);
  assert.equal(defender.red, true);
  assert.notEqual(s.people[1].focus, defender);
  assert.equal(s.replay.next[0], "Penalti");
});

test("Pemain yang kehilangan bola masih bisa langsung berbelok", () => {
  const s = create(2);
  const c = s.people[0], defender = s.people[1];
  const p = s.teams[0][9], q = s.teams[1][2];
  s.phase = "play";
  c.focus = p;
  defender.focus = q;
  c.stick = { x: 0, y: 1 };
  defender.stick = { x: -1, y: 0 };
  for (const player of s.players) if (player !== p && player !== q) player.red = true;
  Object.assign(p, { x: 700, y: 570 });
  Object.assign(q, { x: 723, y: 570 });
  Object.assign(s.ball, { owner: p, x: p.x, y: p.y });
  tap(s, "dita", "a");
  s.wall += 0.12;
  tap(s, "dita", "a");
  assert.equal(s.ball.kind, "tackle");
  assert.equal(s.ball.owner, null);
  rules.step(s, 1 / 60);
  assert.equal(s.ball.owner, null);
  for (let i = 0; i < 11; i++) rules.step(s, 1 / 60);
  assert.equal(c.focus, p);
  assert.deepEqual(c.stick, { x: 0, y: 1 });
  assert.ok(p.y > 585);
});

test("Dua pemain yang berhadapan bisa saling melewati tanpa tersangkut", () => {
  const s = create(2);
  const p = s.teams[0][9], q = s.teams[1][9];
  s.phase = "play";
  for (const player of s.players) if (player !== p && player !== q) player.red = true;
  Object.assign(p, { x: 700, y: 570, vx: 140 });
  Object.assign(q, { x: 727, y: 570, vx: -140 });
  Object.assign(s.people[0], { focus: p, stick: { x: 1, y: 0 } });
  Object.assign(s.people[1], { focus: q, stick: { x: -1, y: 0 } });
  Object.assign(s.ball, { x: 950, y: 450 });
  for (let i = 0; i < 35; i++) rules.step(s, 1 / 60);
  assert.ok(p.x > q.x + 25);
  assert.ok(Math.abs(p.y - q.y) > 16);
});

test("Komposisi 1 lawan bot, 1 lawan 1, 1 lawan 2, dan 2 lawan 2 tetap mengisi 22 pemain", () => {
  for (const size of [1, 2, 3, 4]) {
    const s = create(size);
    assert.equal(s.people.filter((p) => p.team === 0).length, Math.ceil(size / 2));
    assert.equal(s.people.filter((p) => p.team === 1).length, Math.floor(size / 2));
    tap(s, "ari", "a");
    s.people.forEach((p) => tap(s, p.id, "b"));
    rules.step(s, 0.01);
    rules.step(s, 3);
    assert.equal(s.phase, "restart");
    assert.equal(s.players.filter((p) => !p.red).length, 22);
    assert.equal(new Set(s.people.map((p) => p.focus)).size, size);
  }
  const s = create(4);
  tap(s, "jalu", "y");
  tap(s, "nisa", "y");
  assert.deepEqual(s.people.map((p) => p.team), [0, 1, 1, 0]);
});

test("Tembakan yang membentur mistar kembali ke lapangan", () => {
  const s = create(2);
  s.phase = "play";
  Object.assign(s.ball, { x: rules.W-1, y: rules.H/2, z: 44, vx: 260, vy: 0, vz: 2 });
  rules.step(s, 1/60);
  assert.equal(s.phase, "play");
  assert.deepEqual(s.score, [0,0]);
  assert.ok(s.ball.vx < 0 && s.ball.vz < 0);
});

test("Umpan lambung memantul lebih rendah setelah menyentuh rumput", () => {
  const s = create(2);
  s.phase = "play";
  Object.assign(s.ball, {x:rules.W/2,y:rules.H/2,z:1,vz:-120,vx:200,vy:0});
  rules.step(s,1/60);
  assert.ok(s.ball.vz > 0 && s.ball.vz < 120);
  assert.ok(s.ball.vx > 0 && s.ball.vx < 200);
});

test("Bar dan tenaga umpan bertambah sampai 0,85 detik", () => {
  assert.deepEqual([0, 0.2125, 0.425, 0.85, 2].map(rules.chargePower), [0, 0.25, 0.5, 1, 1]);
});

function pass(key, seconds, receiverY) {
  const s = create(1);
  rules.restart(s, "Kickoff", 0, rules.W / 2, rules.H / 2);
  const c = s.people[0];
  for (const p of s.players) {
    if (p !== c.focus) Object.assign(p, { x: 100, y: 100 });
  }
  Object.assign(s.teams[0][0], {x: c.focus.x + 110, y: c.focus.y + receiverY});
  c.stick = {x: 1, y: 0};
  rules.button(s,c.id,key,true);
  s.wall += seconds;
  rules.button(s,c.id,key,false);
  return s;
}

test("Arah umpan tetap mengikuti joystick saat posisi penerima berubah", () => {
  for (const key of ["a", "b", "y"]) {
    const left = pass(key, 0.4, -50), right = pass(key, 0.4, 50);
    assert.deepEqual([left.ball.vx,left.ball.vy], [right.ball.vx,right.ball.vy]);
    assert.ok(left.ball.vx > 0 && Math.abs(left.ball.vy / left.ball.vx) < 0.03);
    assert.ok(pass(key,0.85,50).ball.vx > left.ball.vx);
  }
});

test("Tiga jenis umpan bisa ditahan dan dilepas saat sprint", () => {
  for (const key of ["a", "b", "y"]) {
    const s = pass(key, 0, 200);
    const c = s.people[0], runner = c.focus;
    for (const p of s.players) if (p !== runner) p.red = true;
    Object.assign(s.ball, { owner: runner, last: runner });
    rules.button(s, c.id, "sprint", true);
    rules.button(s, c.id, key, true);
    const startX = runner.x;
    for (let i = 0; i < 36; i++) rules.step(s, 1 / 60);
    assert.ok(runner.x > startX + 75);
    rules.button(s, c.id, key, false);
    assert.equal(s.ball.owner, null);
    assert.ok(s.ball.vx > 350);
    const releaseX = runner.x;
    for (let i = 0; i < 14; i++) rules.step(s, 1 / 60);
    assert.ok(runner.x > releaseX + 35);
    assert.ok(s.ball.x > runner.x);
    assert.ok(c.held.sprint);
  }
});

test("Joystick tetap mengarahkan pemain ketika A ditahan dan bola belum dikuasai", () => {
  const s = pass("a", 0, 200);
  const c = s.people[0], runner = c.focus;
  c.stick = { x: 0, y: 1 };
  rules.button(s, c.id, "a", true);
  const startY = runner.y;
  for (let i = 0; i < 13; i++) rules.step(s, 1 / 60);
  assert.ok(runner.y > startY + 12);
});

test("Tap A saat kickoff mengirim bola ke rekan di belakang", () => {
  const s = create(1);
  rules.restart(s, "Kickoff", 0, rules.W / 2, rules.H / 2);
  const kicker = s.ball.owner;
  tap(s, "ari", "a");
  assert.equal(s.phase, "play");
  assert.equal(s.ball.owner, null);
  assert.ok(s.ball.vx < -200);
  assert.equal(s.ball.receiver.team, kicker.team);
  for (let i = 0; i < 120 && !s.ball.owner; i++) rules.step(s, 1 / 60);
  assert.equal(s.ball.owner, s.ball.receiver);
});

test("Umpan tap mengoreksi arah sedikit dan bisa dilepas tepat sesudah menerima bola", () => {
  const s = pass("a", 0, 200);
  const c = s.people[0], kicker = c.focus, receiver = s.teams[0][5];
  Object.assign(receiver, { x: kicker.x + 155, y: kicker.y + 30 });
  rules.button(s, c.id, "a", true);
  s.ball.owner = kicker;
  c.stick = { x: 0, y: 0 };
  rules.button(s, c.id, "a", false);
  assert.equal(s.ball.owner, null);
  assert.equal(s.ball.receiver, receiver);
  assert.equal(c.focus, receiver);
  assert.ok(s.ball.vx > 200 && s.ball.vy / s.ball.vx > 0.14);
});

test("Penerima umpan langsung bergerak mengikuti analog yang masih ditahan", () => {
  const s = create(1);
  const c = s.people[0], passer = s.teams[0][7], receiver = s.teams[0][5];
  s.phase = "play";
  c.focus = passer;
  c.stick = { x: 0, y: 1 };
  for (const p of s.players) if (p !== passer && p !== receiver) p.red = true;
  Object.assign(passer, { x: 420, y: 570 });
  Object.assign(receiver, { x: 600, y: 570, vx: -55, vy: -65 });
  Object.assign(s.ball, { x: 590, y: 570, vx: 300, kind: "a", receiver, last: passer, kicked: -0.5 });
  rules.button(s, c.id, "sprint", true);
  rules.step(s, 1 / 60);
  assert.equal(s.ball.owner, receiver);
  assert.equal(c.focus, receiver);
  assert.deepEqual(c.stick, { x: 0, y: 1 });
  assert.ok(c.held.sprint);
  assert.ok(receiver.vy > 80);
  const receptionY = receiver.y;
  for (let i = 0; i < 10; i++) rules.step(s, 1 / 60);
  assert.ok(receiver.y > receptionY + 16);
});

test("L1 mendahulukan jarak ke posisi bola tanpa mengambil fokus milik rekan", () => {
  const s = create(4);
  const c = s.people[0], partner = s.people[2];
  s.phase = "play";
  Object.assign(s.ball, { x: 600, y: 320, vx: 400 });
  s.teams[0].forEach((p, i) => Object.assign(p, { x: 600 + 30 * i, y: 320 }));
  c.focus = s.teams[0][3];
  partner.focus = s.teams[0][1];
  tap(s, "ari", "switch");
  assert.equal(c.focus, s.teams[0][2]);
  assert.equal(partner.focus, s.teams[0][1]);
  s.ball.x = 756;
  tap(s, "ari", "switch");
  assert.equal(c.focus, s.teams[0][5]);
});

test("Tembakan tenaga penuh lebih cepat dan bisa melewati mistar", () => {
  const shoot = (seconds) => {
    const s = create(1);
    rules.restart(s, "Kickoff", 0, rules.W / 2, rules.H / 2);
    const c = s.people[0];
    s.phase = "play";
    for (const p of s.players) if (p !== c.focus) p.red = true;
    Object.assign(c.focus, { x: rules.W - 260, y: rules.H / 2 });
    rules.button(s, c.id, "x", true);
    s.wall += seconds;
    rules.button(s, c.id, "x", false);
    return s;
  };
  const tapShot = shoot(0), fullShot = shoot(0.85);
  assert.ok(fullShot.ball.vx > tapShot.ball.vx * 1.6);
  for (let i = 0; i < 23; i++) rules.step(fullShot, 1 / 60);
  assert.ok(fullShot.ball.z > 44 || fullShot.restart?.kind === "Tendangan gawang");
  assert.equal(fullShot.score[0], 0);
});

test("Umpan datar bisa dipotong dan umpan lambung bisa melewati bek yang sama", () => {
  for (const key of ["a","y"]) {
    const s = pass(key, 1.5, 200);
    const defender = s.teams[1][3];
    Object.assign(defender, {x:s.ball.x + 83, y:s.ball.y});
    // HP kedua menjaga posisi bek selama bola lewat.
    s.people.push({...s.people[0],id:"bek",team:1,focus:defender,stick:{x:0,y:0},held:{}});
    s.people[0].stick = {x:0,y:0};
    for (let i=0;i<24;i++) rules.step(s,1/60);
    if (key === "a") assert.equal(s.ball.owner,defender);
    else {
      assert.equal(s.ball.owner,null);
      assert.ok(s.ball.x > defender.x && s.ball.z > 43);
    }
  }
});

test("Sprint yang kehabisan tenaga memerlukan pemulihan sebelum aktif lagi", () => {
  const s = pass("a", 1, 50);
  const c = s.people[0], runner = c.focus;
  c.stick = {x:0, y:1};
  runner.energy = 0.079;
  rules.button(s,c.id,"sprint",true);
  for (let i=0;i<45;i++) rules.step(s,1/60);
  assert.ok(runner.winded);
  assert.ok(runner.energy > 0.18);
  for (let i=0;i<48;i++) rules.step(s,1/60);
  assert.equal(runner.winded,false);
});
