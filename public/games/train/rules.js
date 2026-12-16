(function registerTrain(root) {
  const tasks = root.trainTasks || require("./tasks");
  const stations = [
    { id: "cab", x: -14, z: -1.6, role: "Masinis", action: "Kemudi", color: "#ffd775" },
    { id: "signal", x: -7, z: 1.6, role: "Pengintai", action: "Teropong", color: "#9ee7f2" },
    { id: "engine", x: 0, z: -1.6, role: "Mekanik", action: "Mesin", color: "#ffae8a" },
    { id: "dock", x: 16.2, z: 1.65, role: "Penjaga kargo", action: "Panel bongkar", color: "#cef17e" }
  ];
  const maps = [
    { id: "valley", name: "Lembah Kabut", description: "Jalur sejuk dengan tanjakan panjang dan sentuhan kabut.", distance: 530 },
    { id: "canyon", name: "Ngarai Jingga", description: "Tebing hangat dengan jalur pintas yang lebih tajam.", distance: 550 }
  ];
  const getMap = (id) => maps.find((map) => map.id === id) || maps[0];
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const colors = ["#ffd775", "#9ee7f2", "#ffae8a", "#cef17e"];
  const roles = ["Topi masinis", "Kacamata pengintai", "Helm mekanik", "Bandana kargo"];
  const routeSide = (route) => route === 0 ? 1 : -1;
  const near = (p, object) => Math.hypot(p.x - object.x, p.z - object.z);

  function junctionInfo(state) {
    if (state.junction >= 2) return null;
    const marker = state.map.distance * [0.31, 0.66][state.junction];
    return { marker, remaining: marker - state.distance,
      safe: state.safeRoutes[state.junction] };
  }

  function create(mapId, roster, helpers, random = Math.random) {
    const map = getMap(mapId);
    const state = {
      map, random, taskSerial: 0, taskDeck: {}, safeRoutes: [random() < .5 ? 0 : 1, random() < .5 ? 0 : 1],
      singleSlipAt: 15, groupSlipAt: 70, brakeAt: -10, drivingHazard: 0,
      players: roster.map((p, i) => ({
        id: p.id, name: p.name, x: [-13, -6, 1, 9][i], z: 0, color: colors[i],
        costume: i, role: roles[i], seenA: p.input?.shootQueue || 0, seenB: p.input?.altQueue || 0
      })),
      cargo: Array.from({ length: 5 }, (_, i) => ({
        id: i + 1, x: 6.35 + i * 2.04, z: i % 2 ? 1.48 : -1.48, hp: 2, tied: true, vx: 0, y: 0, vy: 0, looseAt: 0, impactAt: 0
      })),
      time: 0, deadline: 540, distance: 0, throttle: 0.73, speed: 0,
      heat: 22, cooling: 0, coolingReady: 0, failedEngine: false, parts: 3,
      bots: Array.from({ length: Math.min(3, Math.max(roster.length === 1 ? 1 : 0, helpers || 0)) }, (_, i) => ({
        name: ["Ucil Bot", "Obeng Bot", "Pita Bot"][i], x: -2 + i * 5, z: 0, color: colors[(i + 2) % 4],
        costume: (i + 2) % 4, bot: true, ready: 0
      })),
      humans: roster.length, brakedBy: null, dockReady: false, coolant: 12, turn: 0, route: null, routeBy: null, junction: 0, report: null, engineSecured: false, shortcut: 0, penalty: 0, warning: "", warningUntil: 0,
      shake: 0, slide: 0, result: null, autoBrake: false, roughIndex: 0, roughWarning: false
    };
    return state;
  }

  function visibleStations(state) {
    return stations.filter((station) => station.id !== "dock" || state.distance > state.map.distance - 45);
  }

  function blocked(state, x, z) {
    const hits = (item, w, d) => Math.hypot(
      Math.max(0, Math.abs(x - item.x) - w),
      Math.max(0, Math.abs(z - item.z) - d)
    ) < 0.39;
    return state.cargo.some((item) => hits(item, 0.65, 0.58)) ||
      visibleStations(state).some((item) => hits(item, 0.8, 0.55));
  }

  function move(state, person, dx, dz) {
    const x = clamp(person.x + dx, -16, 17);
    const z = clamp(person.z + dz, -2.35, 2.35);
    if (!blocked(state, x, person.z)) person.x = x;
    if (!blocked(state, person.x, z)) person.z = z;
  }

  function validReport(state) {
    return state.report?.junction === state.junction ? state.report : null;
  }

  function target(state, player) {
    if (player.mode) return null;
    const objects = [...visibleStations(state), ...state.cargo.filter((c) => c.hp > 0)];
    return objects.reduce((best, item) => near(player, item) < (best ? near(player, best) : 1.9) ? item : best, null);
  }

  function controls(state, player) {
    if (player.task) {
      const { id, kind, title, instruction, progress, answers } = player.task;
      return { a: kind === "knot" ? "Cek simpul" : "Konfirmasi", b: "Batal",
        hint: player.task.feedback || "Ikuti indikator pada layar utama",
        task: { id, kind, title, instruction, progress, total: answers?.length } };
    }
    if (player.mode === "cab") {
      const switchInfo = junctionInfo(state);
      const report = validReport(state);
      return { a: state.distance >= state.map.distance ? "Berhenti" : switchInfo?.remaining < 105 ? "Pilih jalur" : null,
        b: "Lepas kemudi", hint: switchInfo?.remaining < 105 ?
          `Wesel ${Math.ceil(switchInfo.remaining)} m · ${report ? "Aman: " + (report.safe ? "kanan" : "kiri") : "Tunggu laporan pengintai"}` :
          "Joystick atas/bawah · Gas dan rem" };
    }
    if (player.mode === "signal") {
      const available = junctionInfo(state)?.remaining < 105 && !validReport(state);
      return { a: available ? "Tugas teropong" : null, b: "Tutup teropong",
        hint: available ? "Selesaikan kode untuk mengirim rambu" : "Menunggu wesel berikutnya" };
    }
    if (player.mode === "dock") return { a: "Sahkan muatan", b: "Tutup panel", hint: "Tunggu masinis berhenti sebelum mengesahkan peti" };
    if (player.mode === "engine") return { a: state.failedEngine ? "Perbaiki mesin" : state.distance >= state.map.distance && state.speed < .28 ? "Amankan mesin" : "Tugas pendingin", b: "Tutup panel", hint: state.failedEngine ? `Suku cadang: ${state.parts}` : `Pendingin: ${state.coolant} isi · Panas ${Math.round(state.heat)}%` };
    const item = target(state, player);
    return {
      a: item?.role ? item.action : item ? (item.tied ? null : "Ikat peti") : null,
      b: "Beri aba-aba",
      hint: item?.role || (item ? `Peti ${item.id} · ${item.hp === 2 ? "Utuh" : "Retak"}` : "Joystick · Jalan di gerbong")
    };
  }

  function notice(state, text) {
    state.warning = text;
    state.warningUntil = state.time + 4;
  }

  function damageCargo(state, message) {
    const crate = state.cargo.find((c) => !c.tied && c.hp > 0);
    state.shake = 0.6;
    state.slide = 0.9;
    if (crate) {
      crate.hp--;
      notice(state, `${message} · Peti ${crate.id} ${crate.hp ? "retak" : "rusak"}`);
    } else notice(state, message + " · Muatan aman");
  }

  function beginTask(state, player, kind, cargo) {
    player.task = tasks.create(state, player, kind, cargo);
    player.taskInput = null;
  }

  function submitTask(state, playerId, input) {
    const player = state.players.find((entry) => entry.id === playerId);
    if (player?.task?.id !== input.id) return;
    player.taskInput = input;
  }

  function checkTask(state, player, junction) {
    const task = player.task;
    const input = player.taskInput;
    player.taskInput = null;
    if (task.kind === "knot") {
      const score = tasks.similarity(input?.points, task.pattern);
      if (score < .50) {
        task.feedback = `Kemiripan ${Math.round(score * 100)}% · Gambar ulang`;
        return;
      }
      const crate = state.cargo.find((item) => item.id === task.cargo && item.hp > 0);
      if (crate && near(player, crate) < 2.6) {
        crate.tied = true;
        crate.vx = crate.vy = crate.y = 0;
        notice(state, `Peti ${crate.id} terikat · ${Math.round(score * 100)}%`);
      } else notice(state, "Peti bergeser. Dekati kembali.");
    } else {
      if (!Number.isInteger(input?.choice)) {
        task.feedback = "Pilih warna di HP, lalu tekan A";
        return;
      }
      if (input.choice !== task.answers[task.progress]) {
        task.progress = 0;
        task.feedback = "Kode salah · Ulang dari awal";
        return;
      }
      task.progress++;
      task.feedback = "";
      if (task.progress < task.answers.length) return;
      if (task.kind === "engine" && state.coolant > 0) {
        state.coolant--;
        state.cooling = state.time + 29;
        state.coolingReady = state.time + 33;
        notice(state, "Kode benar · Pendingin aktif");
      } else if (task.kind === "signal" && junction) {
        state.report = { junction: state.junction, safe: junction.safe, by: player.id };
        notice(state, "Pengintai mengirim laporan ke kabin");
      }
    }
    player.task = null;
  }

  function loosen(state, crate) {
    crate.tied = false;
    crate.looseAt = state.time;
  }

  function rollLoose(state, count) {
    const tied = state.cargo.filter((crate) => crate.tied && crate.hp > 0);
    const loose = [];
    while (tied.length && loose.length < count) {
      const [crate] = tied.splice(Math.floor(state.random() * tied.length), 1);
      loosen(state, crate);
      loose.push(crate.id);
    }
    if (loose.length) notice(state, `Tali lepas · Peti ${loose.join(", ")}`);
  }

  function brakeShock(state) {
    state.shake = .85;
    state.slide = .9;
    state.brakeAt = state.time;
    for (const player of state.players) {
      player.task = null;
      player.taskInput = null;
    }
    let number = null;
    const load = state.cargo.filter((crate) => crate.hp > 0);
    if (load.length && state.random() < .35) {
      const crate = load[Math.floor(state.random() * load.length)];
      if (crate.tied && state.random() < .5) loosen(state, crate);
      else crate.hp--;
      number = crate.id;
    }
    for (const crate of load) {
      if (crate.tied) continue;
      crate.vx -= 4.8;
      crate.vy = 2.1;
    }
    notice(state, number ? `Rem mendadak · Tugas batal · Peti ${number} terdampak` : "Rem mendadak · Tugas kru dibatalkan");
  }

  function moveCargo(state, dt) {
    for (const crate of state.cargo) {
      if (crate.tied || !crate.hp) continue;
      if (!crate.worn && state.time - crate.looseAt > 42) {
        crate.worn = true;
        crate.hp--;
        notice(state, `Peti ${crate.id} retak karena lama tak terikat`);
        if (!crate.hp) continue;
      }
      if (state.speed > 1.53) crate.vx += (state.speed - 1.5) * dt * 2;
      crate.vx *= Math.exp(-dt * 2.2);
      const next = clamp(crate.x + crate.vx * dt, 5.95, crate.z > 0 ? 14.7 : 16.65);
      const struck = state.cargo.find((other) => other !== crate && Math.abs(other.z - crate.z) < 1.12 && Math.abs(other.x - next) < 1.31);
      if (struck || next === crate.x && Math.abs(crate.vx) > .1) {
        if (struck && !struck.tied) struck.vx += crate.vx * .44;
        crate.vx *= -.28;
      } else crate.x = next;
      if (crate.y > 0 || crate.vy > 0) {
        crate.vy -= 9.8 * dt;
        crate.y = Math.max(0, crate.y + crate.vy * dt);
        if (crate.y === 0) crate.vy = Math.abs(crate.vy) > 1 ? -crate.vy * .22 : 0;
      }
    }
  }

  function step(state, dt, roster) {
    if (state.result) return;
    state.time += dt;
    state.shake = Math.max(0, state.shake - dt);
    state.slide = Math.max(0, state.slide - dt);
    const junction = junctionInfo(state);
    const nextJunction = junction?.remaining < 105;
    const recommended = junction?.safe;
    state.humans = roster.length;

    const driver = state.players.find((player) => player.mode === "cab");
    const turnOrder = driver ? [driver, ...state.players.filter((player) => player !== driver)] : state.players;
    for (const player of turnOrder) {
      const input = roster.find((p) => p.id === player.id)?.input;
      if (!input) { player.mode = null; player.task = null; continue; }
      const a = (input.shootQueue || 0) > player.seenA && state.time - state.brakeAt > .4;
      const b = (input.altQueue || 0) > player.seenB;
      player.seenA = input.shootQueue || 0;
      player.seenB = input.altQueue || 0;
      const x = input.x || 0;
      const y = input.y || 0;

      if (player.task) {
        if (b || player.task.until <= state.time) {
          player.task = null;
          player.taskInput = null;
        } else if (a) checkTask(state, player, junction);
        continue;
      }
      if (player.mode) {
        if (b) { player.mode = null; continue; }
        if (player.mode === "cab") {
          if (y > .91 && state.throttle > .78 && state.speed > 1.52 && !state.autoBrake) {
            state.throttle = 0;
            brakeShock(state);
            state.autoBrake = true;
          } else state.throttle = clamp(state.throttle - y * dt * 1.14, 0, 1);
          if (y > 0.2 && state.distance >= state.map.distance) state.brakedBy = player.id;
          if (a && nextJunction) {
            state.route = (state.route ?? 0) === 0 ? 1 : 0;
            state.routeBy = player.id;
            notice(state, state.route === 0 ? "Wesel ke kiri" : "Wesel ke kanan");
          } else if (a && state.distance >= state.map.distance) {
            if (state.speed > 1.35 && !state.autoBrake) {
              brakeShock(state);
              state.autoBrake = true;
            }
            state.throttle = 0;
            state.brakedBy = player.id;
          } else if (a) notice(state, "Wesel belum terlihat");
        } else if (player.mode === "signal" && a) {
          if (nextJunction && !validReport(state)) beginTask(state, player, "signal");
        } else if (player.mode === "dock" && a) {
          if (state.distance < state.map.distance || state.speed >= 0.28) notice(state, "Tunggu kereta berhenti di peron");
          else if (state.humans > 1 && !state.brakedBy) notice(state, "Masinis perlu mengerem di area bongkar");
          else if (state.humans > 1 && !state.engineSecured) notice(state, "Tunggu mekanik mengamankan mesin");
          else if (state.humans > 1 && player.id === state.brakedBy) notice(state, "Minta rekan mengesahkan muatan");
          else {
            state.dockReady = true;
            notice(state, "Muatan disahkan!");
          }
        } else if (player.mode === "engine" && a) {
          if (!state.failedEngine && state.distance >= state.map.distance && state.speed < .28) {
            state.engineSecured = true;
            notice(state, "Mekanik mengamankan mesin");
          } else if (state.failedEngine && state.parts > 0 && state.speed < 0.3) {
            state.parts--;
            state.failedEngine = false;
            state.heat = 45;
            notice(state, "Mesin hidup kembali!");
          } else if (state.failedEngine) notice(state, state.parts > 0 ? "Tunggu kereta melambat" : "Suku cadang habis");
          else if (state.coolant > 0 && state.coolingReady <= state.time) {
            beginTask(state, player, "engine");
          } else notice(state, state.coolant ? "Pendingin belum siap" : "Isi pendingin habis");
        }
        continue;
      }

      const item = target(state, player);
      if (a && item?.role && !state.players.some((p) => p.mode === item.id)) {
        player.mode = item.id;
        continue;
      }
      if (a && item?.hp > 0) {
        if (!item.tied) beginTask(state, player, "knot", item);
      }
      if (b) notice(state, `${player.name}: ${item?.hp ? "Tunggu, muatan!" : "Cek gerbong!"}`);
      const oldX = player.x;
      const oldZ = player.z;
      move(state, player, x * dt * 8.5, y * dt * 6);
      player.walk = Math.hypot(player.x - oldX, player.z - oldZ) > 0.001;
      if (player.walk) player.facing = Math.atan2(y, x);
    }

    const cabBusy = state.players.some((p) => p.mode === "cab");
    const solo = roster.length === 1;
    const relief = solo && state.bots.length > 0;
    const hill = state.junction === 1;
    if (relief && !cabBusy && !state.failedEngine && !state.brakedBy) {
      const automatic = state.distance >= state.map.distance - 12 ? 0 : 0.72;
      state.throttle += (automatic - state.throttle) * Math.min(1, dt * 2);
    }
    if (relief && !cabBusy && nextJunction && state.route === null) state.route = recommended;
    const engineBusy = state.players.some((p) => p.mode === "engine");
    const cargo = state.cargo.find((c) => c.hp > 0 && !c.tied);
    for (const [index, bot] of state.bots.entries()) {
      const duty = index === 0 ? stations[2] : index === 1 ? cargo : stations[1];
      if (!duty) { bot.walk = false; bot.task = "Muatan aman"; continue; }
      const spot = { x: duty.x, z: Math.sign(duty.z) * 0.33 };
      const waypoint = Math.abs(bot.x - spot.x) > 0.65 && Math.abs(bot.z) > 0.4 ?
        { x: bot.x, z: 0 } : spot;
      const range = near(bot, waypoint);
      bot.walk = range > 0.16;
      if (bot.walk) {
        const speed = Math.min(range, dt * 6.5);
        move(state, bot, (waypoint.x - bot.x) / range * speed, (waypoint.z - bot.z) / range * speed);
        bot.task = index === 0 ? "Ke mesin" : index === 1 ? "Ke peti" : "Ke teropong";
        continue;
      }
      if (index === 0) {
        bot.task = state.cooling > state.time ? "Mendinginkan" : "Pantau suhu";
        if (!engineBusy && !state.failedEngine && state.heat > (solo ? 66 : 81) && state.coolingReady <= state.time && state.coolant > 0) {
          state.coolant--;
          state.cooling = state.time + 25;
          state.coolingReady = state.time + 28;
          notice(state, `${bot.name}: pendingin menyala`);
        } else if (solo && !engineBusy && state.failedEngine && state.parts > 0 && state.speed < 0.23 && bot.ready <= state.time) {
          state.parts--;
          state.failedEngine = false;
          state.heat = 52;
          bot.ready = state.time + 24;
          notice(state, `${bot.name}: mesin diperbaiki`);
        }
      } else if (index === 1) {
        bot.task = "Jaga muatan";
        if (cargo && bot.ready <= state.time && (solo || (bot.tied || 0) < 2)) {
          cargo.tied = true;
          bot.tied = (bot.tied || 0) + 1;
          bot.ready = state.time + 24;
          bot.task = "Mengikat peti";
          notice(state, `${bot.name}: peti ${cargo.id} terikat`);
        }
      } else {
        bot.task = "Awasi rel";
        if (nextJunction && bot.ready <= state.time) {
          bot.ready = state.time + 18;
          if (solo) state.report = { junction: state.junction, safe: recommended, by: "bot" };
          notice(state, `${bot.name}: wesel ${Math.ceil(junction.remaining)} m lagi!`);
        }
      }
    }
    const emergency = state.throttle < 0.15 && state.speed > 1.35 && !state.autoBrake;
    if (emergency) {
      brakeShock(state);
      state.autoBrake = true;
    }
    if (state.speed < 1.2) state.autoBrake = false;
    const drive = state.failedEngine ? 0 : state.throttle;
    const expected = drive * (hill ? 1.50 : 1.88);
    state.speed += (expected - state.speed) * Math.min(1, dt * (drive < 0.17 ? 3.4 : 1.25));
    state.distance += state.speed * dt;
    const diverted = state.time < state.penalty;
    if (diverted) state.distance -= state.speed * dt * 0.45;
    if (state.time < state.shortcut) state.distance += state.speed * dt * 0.2;
    const heatGain = state.cooling > state.time ? -2.65 / 3 :
      drive > 0.60 ? (hill ? 1.32 : 0.90) + (drive > 0.84 ? 0.80 : 0) : drive > .25 ? .23 : -.16 / 3;
    state.heat = clamp(state.heat + heatGain * dt, 12, 100);
    if (state.heat >= 100 && !state.failedEngine) {
      state.failedEngine = true;
      state.throttle = 0;
      damageCargo(state, "Mesin mogok!");
    }

    if (nextJunction && state.distance >= junction.marker) {
      const route = state.route ?? 0;
      const report = validReport(state);
      const cleared = state.humans <= 1 || (report && report.by !== state.routeBy && state.routeBy !== null);
      const rough = route !== recommended || !cleared;
      state.turn = routeSide(route);
      state.turnUntil = state.distance + 65;
      if (rough && state.speed > 1.3) {
        damageCargo(state, cleared ? "Tikungan tajam!" : "Wesel belum dikonfirmasi pengintai!");
        state.penalty = state.time + 30;
      } else if (rough) {
        state.shortcut = state.time + 32;
        notice(state, "Jalan pintas berhasil");
      } else notice(state, "Jalur aman");
      for (const player of state.players) if (player.task?.kind === "signal") player.task = null;
      state.route = null;
      state.report = null;
      state.routeBy = null;
      state.junction++;
    }

    const roughTrack = [0.21, 0.53, 0.81][state.roughIndex] * state.map.distance;
    if (!state.roughWarning && state.distance >= roughTrack - 27) {
      state.roughWarning = true;
      notice(state, "Rel bergelombang di depan · Pelankan laju");
    }
    if (state.distance >= roughTrack) {
      if (state.speed > (state.map.id === "canyon" ? 1.4 : 1.48)) damageCargo(state, "Rel bergelombang!");
      state.roughIndex++;
      state.roughWarning = false;
    }

    if (state.time >= state.singleSlipAt) {
      state.singleSlipAt += 15;
      if (state.random() < .20) rollLoose(state, 1);
    }
    if (state.time >= state.groupSlipAt) {
      state.groupSlipAt += 70;
      if (state.random() < .10) rollLoose(state, 2 + Math.floor(state.random() * 2));
    }
    moveCargo(state, dt);
    const restrictions = [
      { at: .16, limit: 1.17, name: "Jembatan kayu" },
      { at: .42, limit: 1.22, name: "Terowongan sempit" },
      { at: .74, limit: 1.20, name: "Turunan licin" },
      { at: .92, limit: .92, name: "Zona stasiun" }
    ];
    const challenge = restrictions[state.drivingHazard];
    state.restriction = null;
    if (challenge) {
      const gap = challenge.at * state.map.distance - state.distance;
      if (gap < 33) state.restriction = { ...challenge, gap };
      if (gap <= 0) {
        if (state.speed > challenge.limit) {
          damageCargo(state, challenge.name + " · Laju terlalu tinggi");
          state.penalty = state.time + 13;
        } else notice(state, challenge.name + " · Dilalui aman");
        state.drivingHazard++;
      }
    }

    const intact = state.cargo.filter((crate) => crate.hp > 0).length;
    const overtime = state.time >= state.deadline;
    const docked = state.distance >= state.map.distance && state.speed < 0.16;
    const passedStation = state.distance > state.map.distance + 22;
    if (docked && state.humans === 1 && state.brakedBy && state.bots.length) state.dockReady = true;
    if (overtime || (docked && state.dockReady) || passedStation || intact < 3 || (state.failedEngine && state.parts === 0)) {
      state.result = { success: !overtime && !passedStation && docked && state.dockReady && intact >= 3, intact, overtime, passedStation };
    }
  }

  const api = { maps, getMap, create, step, controls, stations, target, junctionInfo, visibleStations, submitTask, brakeShock, routeSide };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.trainRules = api;
})(globalThis);
