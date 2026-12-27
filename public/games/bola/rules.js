(function (root) {
  const roster = typeof module === "object" ? require("./roster").BolaRoster : root.BolaRoster;
  const W = 1785, H = 1156, mouth = 64;
  const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const direction = (team) => team === 0 ? 1 : -1;
  const goalX = (team) => team === 0 ? W : 0;
  const active = (s, team) => s.teams[team].filter((p) => !p.red);
  const closest = (players, point) => players.reduce((best, p) =>
    !best || distance(p, point) < distance(best, point) ? p : best, null);
  const home = (p) => ({
    x: p.team === 0 ? 48 + p.cell.col * 90 : W - 48 - p.cell.col * 90,
    y: H * (0.08 + (p.team === 0 ? p.cell.row : 6 - p.cell.row) * 0.14)
  });
  const human = (s, p) => s.people.find((c) => c.connected && c.focus === p);
  const captain = (s, team) => s.people.find((c) => c.team === team && c.connected);
  const teamReady = (s, team) => !captain(s, team) || s.people.some((c) => c.connected && c.team === team && c.ready);
  const playerWithBall = (s) => s.ball.owner;
  const defensiveThird = (p) => Math.abs(p.x - goalX(1 - p.team)) < W / 3;
  const inBox = (p, team) => Math.abs(p.x - goalX(1 - team)) < 280 && Math.abs(p.y - H / 2) < 343;

  function create(players, random = Math.random) {
    const teams = roster.create(random);
    return {
      teams, players: teams.flat(), random,
      people: players.map((p, index) => ({
        id: p.id, name: p.name, host: Boolean(p.isHost ?? index === 0), connected: true,
        team: index % 2, trade: false, cursor: { col: 0, row: 3 }, picked: null, ready: false,
        held: {}, stick: { x: 0, y: 0 }, repeat: 0, focus: null
      })),
      phase: "settings", minutes: 3, half: 1, firstKickoff: 0, elapsed: 0, wall: 0, phaseTime: 0,
      presets: [0, 0], score: [0, 0], shots: [0, 0], possession: [0, 0],
      ball: { x: W / 2, y: H / 2, z: 0, vx: 0, vy: 0, vz: 0, owner: null, last: null },
      history: new Array(72), historyAt: 0, historyCount: 0, sampleIn: 0,
      replay: null, restart: null, advantage: null, offside: null, notice: "", noticeUntil: 0
    };
  }

  function phase(s, value) {
    s.phase = value;
    s.phaseTime = 0;
    for (const c of s.people) {
      c.held = {};
      c.pendingPass = null;
      c.lastPress = null;
      c.repeat = 0;
    }
  }

  function announce(s, text) {
    s.notice = text;
    s.noticeUntil = s.wall + 3.5;
  }

  function focus(s, c, point, exclude = null) {
    const free = focusOptions(s, c).filter((p) => p !== exclude &&
      (p.role !== "GK" || point === p || (point === s.ball && p === s.ball.owner)));
    c.focus = closest(free, point) || (exclude?.red ? null : exclude) || null;
    if (c.focus) c.focus.selectedAt = s.wall;
  }

  function focusOptions(s, c) {
    return active(s, c.team).filter((p) => !s.people.some((other) => other !== c && other.connected && other.focus === p));
  }

  function followStick(c, player) {
    const { x, y } = c.stick;
    const tilt = Math.hypot(x, y);
    if (tilt < 0.23 || player.recovery > 0) return;
    const dx = x / tilt, dy = y / tilt;
    const forward = player.vx * dx + player.vy * dy;
    const entrySpeed = (105 + player.stats[0] * 0.85) * 0.68 * Math.min(tilt, 1);
    if (forward >= entrySpeed) return;
    // Lanjutkan arah analog saat kendali pindah ke penerima.
    player.vx = player.vx * 0.25 + dx * (entrySpeed - forward * 0.25);
    player.vy = player.vy * 0.25 + dy * (entrySpeed - forward * 0.25);
  }

  function sync(s, players) {
    const present = new Map(players.map((p) => [p.id, p]));
    s.people = s.people.filter((c) => present.has(c.id));
    for (const c of s.people) {
      const p = present.get(c.id);
      c.host = Boolean(p.isHost);
      c.connected = p.connected !== false;
      c.stick = { x: p.input?.x ?? 0, y: p.input?.y ?? 0 };
      if (!c.connected) {
        c.held = {};
        c.ready = false;
        c.picked = null;
        c.trade = false;
      }
    }
    const claimed = new Set();
    for (const c of s.people) {
      if (!c.connected) continue;
      if (claimed.has(c.focus)) c.focus = null;
      if (s.phase === "play" && (!c.focus || c.focus.red)) focus(s, c, s.ball);
      if (c.focus) claimed.add(c.focus);
    }
  }

  function formationChanged(s, team) {
    for (const c of s.people) if (c.team === team) c.ready = false;
  }

  function settings(s, c, key) {
    if (key === "y") {
      const other = 1 - c.team;
      const teammates = s.people.filter((p) => p.team === other);
      const swap = teammates.find((p) => p.connected && p.trade);
      if (teammates.length < 2) {
        c.team = other;
        c.trade = false;
      } else if (swap) {
        [c.team, swap.team] = [swap.team, c.team];
        c.trade = swap.trade = false;
      } else {
        c.trade = !c.trade;
      }
    }
    if (key === "a" && c.host) phase(s, "formation");
  }

  function tactics(s, c, key) {
    if (key === "b") {
      if (!c.picked) c.ready = !c.ready;
      return;
    }
    if (key === "y") {
      if (c.picked) c.picked = null;
      else if (s.breakTime && c.host) {
        for (const person of s.people) person.picked = null;
        phase(s, "halftime");
      }
      else c.ready = false;
      return;
    }
    if (captain(s, c.team) !== c) return;
    if (key === "x") {
      s.presets[c.team] = (s.presets[c.team] + 1) % roster.presets.length;
      const cells = roster.formation(roster.presets[s.presets[c.team]]);
      s.teams[c.team].forEach((p, i) => roster.assign(p, cells[i]));
      c.picked = null;
      formationChanged(s, c.team);
      return;
    }
    if (key !== "a") return;
    const target = s.teams[c.team].find((p) => p.cell.col === c.cursor.col && p.cell.row === c.cursor.row);
    if (!c.picked) {
      c.picked = target || null;
      if (target) c.ready = false;
      return;
    }
    if (target === c.picked) {
      c.picked = null;
      return;
    }
    if (!target && (c.cursor.col === 0 || c.picked.cell.col === 0)) return;
    if (target) roster.assign(target, c.picked.cell);
    roster.assign(c.picked, c.cursor);
    c.picked = null;
    formationChanged(s, c.team);
  }

  function setOwner(s, p) {
    const b = s.ball;
    const receivedPass = b.last?.team === p.team && b.last !== p && ["a", "b", "y"].includes(b.kind);
    b.owner = b.last = p;
    p.controlledAt = s.wall;
    b.vx = b.vy = b.vz = b.z = 0;
    s.offside = null;
    const owner = human(s, p);
    if (owner) {
      if (receivedPass) followStick(owner, p);
      const pending = owner.pendingPass;
      owner.pendingPass = null;
      if (pending?.player === p && s.wall <= pending.until)
        kick(s, p, aim(s, owner, "a", pending.power, pending), "a");
      return;
    }
    const nearest = closest(s.people.filter((c) => c.team === p.team && c.connected)
      .map((c) => ({ x: c.focus?.x ?? -W, y: c.focus?.y ?? -H, c })), p);
    if (nearest && p.role !== "GK") {
      nearest.c.focus = p;
      if (receivedPass) {
        p.selectedAt = s.wall;
        followStick(nearest.c, p);
      }
    }
  }

  function restart(s, kind, team, x, y) {
    s.restart = { kind, team, x: clamp(x, 0, W), y: clamp(y, 0, H), kicker: null };
    s.offside = s.advantage = null;
    Object.assign(s.ball, { owner: null, receiver: null, x: s.restart.x, y: s.restart.y, vx: 0, vy: 0, vz: 0, z: 0 });
    phase(s, "restart");
    const candidates = active(s, team);
    const preferred = ["Tendangan gawang", "Penguasaan kiper"].includes(kind)
      ? candidates.find((p) => p.role === "GK")
      : kind === "Kickoff" ? candidates.find((p) => p.role === "ST") : null;
    const kicker = preferred || closest(candidates.filter((p) => p.role !== "GK"), s.ball) || candidates[0];
    if (!kicker) return;
    const dir = direction(team);
    for (const p of s.players) {
      if (p.red || p === kicker) continue;
      if (kind === "Kickoff" || kind === "Penalti") Object.assign(p, home(p));
      if (kind === "Penalti") {
        if (p.role === "GK" && p.team !== team) Object.assign(p, { x: goalX(team) - dir * 12, y: H / 2 });
        else if (inBox(p, 1 - team)) p.x = goalX(team) - dir * 295;
      }
      if (kind === "Kickoff" && Math.abs(p.x - W / 2) < 100) p.x = W / 2 - direction(p.team) * 100;
      if (p.team !== team && distance(p, s.ball) < 82 && kind !== "Penalti") {
        const dx = p.x - x, dy = p.y - y;
        const length = Math.hypot(dx, dy);
        p.x = clamp(x + (length ? dx / length : dir) * 90, 7, W - 7);
        p.y = clamp(y + (length ? dy / length : 0) * 90, 7, H - 7);
      }
    }
    Object.assign(kicker, { x: clamp(s.restart.x - dir * 12, 3, W - 3), y: s.restart.y, vx: 0, vy: 0 });
    setOwner(s, kicker);
    if (!human(s, kicker)) {
      const control = captain(s, team);
      if (control) control.focus = kicker;
    }
    s.restart.kicker = kicker;
    for (const c of s.people) if (c.connected && (!c.focus || c.focus.red)) focus(s, c, s.ball);
  }

  function capture(s) {
    const frame = s.history[s.historyAt] || new Float32Array(47 + 22 * 3);
    s.players.forEach((p, i) => {
      frame[i*2] = p.red ? -1 : p.x;
      frame[i*2+1] = p.y;
      frame[47+i*3] = p.facing ?? (p.team ? Math.PI : 0);
      frame[48+i*3] = p.stride || 0;
      frame[49+i*3] = Math.hypot(p.vx,p.vy);
    });
    frame[44] = s.ball.x;
    frame[45] = s.ball.y;
    frame[46] = s.ball.z;
    s.history[s.historyAt] = frame;
    s.historyAt = (s.historyAt + 1) % s.history.length;
    s.historyCount = Math.min(s.history.length, s.historyCount + 1);
  }

  function replay(s, title, next, line = null) {
    capture(s);
    const frames = Array.from({ length: s.historyCount }, (_, i) =>
      s.history[(s.historyAt - s.historyCount + i + s.history.length) % s.history.length]);
    s.lastReplayAt = s.wall;
    s.replay = { title, next, frames, line, votes: new Set() };
    s.historyCount = 0;
    phase(s, "replay");
  }

  function offsideAtKick(s, kicker, exempt) {
    if (exempt) return null;
    const dir = direction(kicker.team);
    const opponents = active(s, 1 - kicker.team).map((p) => p.x * dir).sort((a, b) => b - a);
    const line = Math.max(opponents[1] ?? goalX(kicker.team) * dir, kicker.x * dir, W / 2 * dir);
    const candidates = new Set(active(s, kicker.team)
      .filter((p) => p !== kicker && p.x * dir > line + 3).map((p) => p.id));
    return candidates.size ? { line: line * dir, candidates } : null;
  }

  const gravity = 480;
  const grassDrag = 135;
  const airDrag = 32;
  const chargePower = (seconds) => clamp(seconds / 0.85, 0, 1);

  function groundSpeed(range) {
    // Bola masih punya laju untuk diterima di ujung umpan.
    return Math.sqrt(2 * grassDrag * range + 114 ** 2);
  }

  function aim(s, c, key, power, held) {
    const p = c.focus;
    const dir = direction(p.team);
    let { x, y } = c.stick;
    const manual = Math.hypot(x, y) >= 0.23 || Boolean(held.aim);
    if (Math.hypot(x, y) < 0.23 && held.aim) ({ x, y } = held.aim);
    if (!manual) {
      if (key === "x") {
        x = dir;
        y = clamp((H / 2 - p.y) / 170, -0.8, 0.8);
      } else {
        const facing = p.facing ?? (p.team ? Math.PI : 0);
        x = Math.cos(facing);
        y = Math.sin(facing);
      }
    }
    const length = Math.hypot(x, y);
    x /= length; y /= length;
    if (key === "x") {
      if (defensiveThird(p)) return { x: clamp(p.x + dir * (280 + power * 350), 0, W),
        y: clamp(p.y + y * 290, 8, H - 8), speed: 430 + power * 330, loft: 170 + power * 160 };
      const height = 16 + power ** 1.65 * 54;
      const target = { x: goalX(p.team), y: H / 2 + y * (58 + power * 42), speed: 435 + power * 425 };
      const flight = clamp(distance(p, target) / target.speed, 0.07, 2.1);
      return { ...target, loft: Math.min(365, height / flight + gravity * flight / 2) };
    }

    // A menyusur rumput, B menembus sela bek, Y melewati kepala.
    const range = key === "y" ? 330 + 790 * power : key === "b" ? 310 + 720 * power : 255 + 620 * power;
    const restartPass = s.restart?.kind === "Kickoff" && !manual;
    let target = { x: p.x + x * range, y: p.y + y * range };
    let receiver, best = Infinity;
    for (const mate of active(s, p.team)) {
      if (mate === p || mate.role === "GK") continue;
      const gap = distance(p, mate);
      if (gap < 42 || gap > (restartPass ? Math.max(460, range) : range * 1.3)) continue;
      const lead = key === "a" ? 0.18 : key === "b" ? 0.52 : 0.37;
      const point = { x: clamp(mate.x + mate.vx * lead, 12, W - 12),
        y: clamp(mate.y + mate.vy * lead, 12, H - 12) };
      const d = distance(p, point) || 1;
      const alignment = ((point.x - p.x) * x + (point.y - p.y) * y) / d;
      if (!restartPass && alignment < (manual ? 0.92 : 0.64)) continue;
      const score = restartPass ? d + Math.abs(point.y - p.y) : (1 - alignment) * 3 + Math.abs(d - range * 0.82) / range;
      if (score >= best) continue;
      best = score;
      receiver = mate;
      target = point;
    }
    const travel = receiver ? clamp(distance(p, target), range * 0.68, restartPass ? Math.max(460, range) : range * 1.18) : range;
    if (key === "y") {
      const flight = 0.92 + 0.82 * power;
      return { ...target, receiver, loft: gravity * flight / 2, speed: 1.055 * travel / flight + airDrag * flight / 2 };
    }
    const loft = key === "b" ? 28 + 36 * power : 0;
    return { ...target, receiver, speed: groundSpeed(travel), loft };
  }

  function kick(s, p, target, key) {
    const b = s.ball;
    if (b.owner !== p) return;
    const was = s.restart?.kind;
    p.kickAt = s.wall;
    if (was === "Penalti" && key !== "x") return;
    if (was === "Lemparan ke dalam") {
      if (key === "x") return;
      target = { ...target, y: clamp(target.y, 38, H - 38), loft: Math.max(155, target.loft || 0) };
    }
    if (s.phase === "restart") {
      phase(s, "play");
      s.restart = null;
    }
    const length = distance(p, target) || 1;
    const accuracy = p.stats[key === "x" ? 2 : 1];
    const spread = (1 - accuracy / 110) * (key === "x" ? 0.19 + target.speed / 2200 : target.receiver ? 0.05 : 0.09);
    const angle = Math.atan2((target.y - p.y) / length, (target.x - p.x) / length) + (s.random() - 0.5) * spread;
    s.offside = offsideAtKick(s, p, ["Lemparan ke dalam", "Sepak pojok", "Tendangan gawang", "Kickoff", "Penalti"].includes(was));
    Object.assign(b, { x: clamp(p.x + Math.cos(angle) * 11, 2, W - 2),
      y: clamp(p.y + Math.sin(angle) * 11, 2, H - 2), owner: null, vx: Math.cos(angle) * target.speed,
      vy: Math.sin(angle) * target.speed, vz: target.loft || 0, z: 0, last: p, kicked: s.wall,
      kind: key, receiver: target.receiver ?? null });
    const control = human(s, p);
    if (control && key !== "x") {
      const point = target.receiver || interceptionPoint(b, 1.05);
      const next = closest(focusOptions(s, control).filter((mate) => mate !== p && mate.role !== "GK" &&
        !s.offside?.candidates.has(mate.id)), point);
      if (next) {
        control.focus = next;
        next.selectedAt = s.wall;
        followStick(control, next);
      }
    }
    if (key === "x" && !defensiveThird(p)) { s.shots[p.team]++; p.lastShot = s.wall; }
  }

  function foul(s, p, victim, slide, behind) {
    const penalty = inBox(victim, p.team);
    const lastDefender = active(s, p.team).every((q) => q === p || q.role === "GK" ||
      (q.x - victim.x) * direction(victim.team) < 0 || Math.abs(q.y - victim.y) > 110);
    const dangerous = slide && behind;
    const denial = lastDefender && Math.abs(goalX(victim.team) - victim.x) < 230 && behind;
    p.fouls++;
    const yellow = slide || behind || p.fouls % 3 === 0 || denial;
    const directRed = dangerous || (denial && !penalty);
    if (yellow && !directRed) p.yellow++;
    p.red = directRed || p.yellow >= 2;
    if (p.red) for (const c of s.people) if (c.focus === p) focus(s, c, s.ball, p);
    const card = p.red ? (directRed ? "Merah langsung" : "Kuning kedua") : yellow ? "Kartu kuning" : "Pelanggaran";
    const title = card + " · " + p.name + (penalty ? " · Penalti" : "");
    const next = penalty
      ? ["Penalti", victim.team, goalX(victim.team) - direction(victim.team) * 187, H / 2]
      : ["Tendangan bebas", victim.team, victim.x, victim.y];
    if (!penalty && !yellow && !p.red && playerWithBall(s)?.team === victim.team &&
        Math.abs(goalX(victim.team) - victim.x) < 420) {
      s.advantage = { next, until: s.wall + 1.6, team: victim.team };
      announce(s, "Advantage");
      return;
    }
    if ((p.red || penalty) && s.wall - (s.lastReplayAt ?? -Infinity) >= 35) replay(s, title, next);
    else {
      restart(s, ...next);
      announce(s, title);
    }
  }

  function tackle(s, p, slide, stick) {
    if (p.recovery > 0 || p.red) return;
    p.recovery = slide ? 0.82 : 0.28;
    const victim = playerWithBall(s);
    const dir = Math.hypot(stick.x, stick.y) > 0.25 ? stick :
      victim ? { x: victim.x - p.x, y: victim.y - p.y } : { x: direction(p.team), y: 0 };
    const d = Math.hypot(dir.x, dir.y) || 1;
    if (slide) {
      p.slideAt = s.wall;
      p.vx = dir.x / d * 260;
      p.vy = dir.y / d * 260;
    }
    if (!victim || victim.team === p.team) {
      const b = s.ball;
      const late = b.last;
      if (!victim && late && late.team !== p.team && s.wall - b.kicked < 0.28 &&
          distance(late, p) < (slide ? 37 : 20) && slide) {
        foul(s, p, late, true, (late.x - p.x) * direction(late.team) > 8);
      }
      return;
    }
    const gap = distance(p, victim);
    if (gap > (slide ? 57 : 32) || (victim.x - p.x) * dir.x / d + (victim.y - p.y) * dir.y / d < -4) return;
    const behind = (victim.x - p.x) * (Math.abs(victim.vx) > 16 ? Math.sign(victim.vx) : direction(victim.team)) > 12;
    if (behind && (slide || gap < 24) || slide && gap < 22 && p.stats[3] < 69) {
      foul(s, p, victim, slide, behind);
      return;
    }
    if (gap > p.stats[3] * 0.13 + (slide ? 37 : 18)) return;
    Object.assign(s.ball, { owner: null, last: p, receiver: null, tackled: victim, x: victim.x, y: victim.y,
      vx: dir.x / d * 140, vy: dir.y / d * 140, z: 0, vz: 0, kicked: s.wall, kind: "tackle" });
    s.offside = null;
  }

  function switchPlayer(s, c) {
    focus(s, c, s.ball, c.focus);
  }

  function button(s, id, key, down, cancel = false) {
    const c = s.people.find((p) => p.id === id && p.connected);
    if (!c) return;
    if (down) {
      if (c.held[key]) return;
      c.held[key] = { at: s.wall, player: c.focus,
        ball: s.ball.owner === c.focus && Boolean(c.focus), phase: s.phase,
        aim: Math.hypot(c.stick.x, c.stick.y) >= 0.23 ? { ...c.stick } : null };
      if (s.phase === "settings") settings(s, c, key);
      else if (s.phase === "formation") tactics(s, c, key);
      else if (s.phase === "halftime") {
        if (key === "a" && c.host) phase(s, "formation");
        if (key === "b") c.ready = !c.ready;
      } else if (s.phase === "countdown" && (key === "b" || key === "y")) {
        formationChanged(s, c.team);
        phase(s, "formation");
      }
      else if (s.phase === "replay" && key === "a") s.replay.votes.add(c.team);
      else if (s.phase === "play" && c.focus && s.ball.owner !== c.focus) {
        if (key === "switch") switchPlayer(s, c);
        if (key === "a" && s.ball.owner?.team === 1 - c.team) {
          if (c.lastPress?.player === c.focus && s.wall - c.lastPress.at <= 0.25) {
            tackle(s, c.focus, false, c.stick);
            c.lastPress = null;
          } else c.lastPress = { player: c.focus, at: s.wall };
        }
        if (key === "a" && s.ball.owner?.team === c.team && !human(s, s.ball.owner)) {
          const passer = s.ball.owner;
          const gap = distance(passer, c.focus);
          if (gap <= 825) kick(s, passer, { ...c.focus, receiver: c.focus, speed: groundSpeed(gap + 28) }, "a");
        }
        if (key === "x" && distance(c.focus, s.ball) < 31 && !s.ball.owner && s.ball.z < 24) {
          setOwner(s, c.focus);
          kick(s, c.focus, { x: goalX(c.team), y: H / 2, speed: 530, loft: 125 }, "x");
        }
      }
      return;
    }
    const held = c.held[key];
    delete c.held[key];
    if (cancel || !held || held.phase !== s.phase || !c.focus || c.focus !== held.player) return;
    const p = c.focus;
    const duration = s.wall - held.at;
    if ((held.ball || key === "a" || key === "b") && s.ball.owner === p && ["a", "b", "x", "y"].includes(key) &&
        (s.phase === "play" || s.phase === "restart")) {
      kick(s, p, aim(s, c, key, chargePower(duration), held), key);
    } else if (!held.ball && key === "a" && !s.ball.owner && s.phase === "play") {
      c.pendingPass = { player: p, power: chargePower(duration), aim: held.aim, until: s.wall + 0.22 };
    } else if (!held.ball && key === "y" && s.phase === "play" && s.ball.owner?.team !== p.team) {
      tackle(s, p, true, c.stick);
    }
  }

  function move(p, x, y, speed, dt) {
    const length = Math.max(1, Math.hypot(x, y));
    const ease = 1 - Math.exp(-dt * (p.recovery > 0 ? 4 : 8.5));
    p.vx += (x / length * speed - p.vx) * ease;
    p.vy += (y / length * speed - p.vy) * ease;
    const travel = Math.hypot(p.vx, p.vy);
    if (travel > 5) {
      const angle = Math.atan2(p.vy, p.vx);
      const facing = p.facing ?? angle;
      p.facing = facing + Math.atan2(Math.sin(angle - facing), Math.cos(angle - facing)) * (1 - Math.exp(-12 * dt));
      p.stride = (p.stride || 0) + travel * dt / 10;
    }
    p.x = clamp(p.x + p.vx * dt, 7, W - 7);
    p.y = clamp(p.y + p.vy * dt, 7, H - 7);
  }

  function interceptionPoint(b, horizon = 1.3) {
    const height = Math.max(0, b.z - 22);
    const descent = (b.vz + Math.sqrt(b.vz ** 2 + 2 * gravity * height)) / gravity;
    const seconds = clamp(Math.max(horizon * 0.58, descent), 0.2, horizon);
    const speed = Math.hypot(b.vx, b.vy);
    const drag = b.z > 0 || b.vz > 0 ? airDrag : grassDrag;
    const time = Math.min(seconds, speed / drag);
    const travel = time * (1 - drag * time / (2 * Math.max(1, speed)));
    return { x: clamp(b.x + b.vx * travel, 7, W - 7), y: clamp(b.y + b.vy * travel, 7, H - 7) };
  }

  function slipPast(s, p, nx, ny, push) {
    const c = human(s, p);
    if (!c) return;
    const into = c.stick.x * nx + c.stick.y * ny;
    if (into < 0.28) return;
    const slide = c.stick.y * nx - c.stick.x * ny;
    const side = Math.abs(slide) > 0.08 ? Math.sign(slide) : 1;
    const space = push * into * side * 0.72;
    p.x = clamp(p.x - ny * space, 7, W - 7);
    p.y = clamp(p.y + nx * space, 7, H - 7);
  }

  function moveTeam(s, dt) {
    const b = s.ball;
    const owner = b.owner;
    const chasePoint = owner ? { x: b.x + owner.vx * 0.13, y: b.y + owner.vy * 0.13 } : interceptionPoint(b);
    for (const team of [0, 1]) {
      const dir = direction(team);
      const players = active(s, team);
      const defenders = active(s, 1 - team);
      const lines = defenders.map((p) => p.x * dir).sort((a, b) => b - a);
      const offsideLimit = Math.max(dir * W / 2, b.x * dir, lines[1] ?? W) - 12;
      const runners = players.filter((p) => !human(s, p) && p.role !== "GK");
      const defending = owner?.team === 1 - team;
      const pressAssist = defending && s.people.some((c) => c.connected && c.team === team && c.held.x && !c.held.x.ball);
      const keeperRush = owner?.team !== team && s.people.some((c) => c.connected && c.team === team && c.held.b && !c.held.b.ball);
      const humanReceiver = !owner && b.receiver && human(s, b.receiver);
      const chase = humanReceiver ? null : !owner && runners.includes(b.receiver) && distance(b.receiver, chasePoint) <= 200
        ? b.receiver : closest(runners.filter((p) => p.recovery < 0.14), chasePoint);
      const cover = defending ? closest(runners.filter((p) => p !== chase), chasePoint) : null;
      const marked = new Set();
      for (const p of players) {
        p.recovery = Math.max(0, p.recovery - dt);
        const c = human(s, p);
        const base = 105 + p.stats[0] * 0.85;
        if (c) {
          if (p.energy >= 0.30) p.winded = false;
          if (p.energy <= 0.08) p.winded = true;
          const sprint = c.held.sprint && !p.winded && Math.hypot(c.stick.x, c.stick.y) > 0.2;
          p.energy = clamp(p.energy + dt * (sprint ? -0.21 : 0.16), 0, 1);
          const press = c.held.a && !c.held.a.ball && owner?.team !== team &&
            Math.hypot(c.stick.x, c.stick.y) < 0.23;
          const x = press ? (b.x - p.x) / 24 : c.stick.x;
          const y = press ? (b.y - p.y) / 24 : c.stick.y;
          const sliding = p.recovery > 0 && s.wall - (p.slideAt ?? -Infinity) < 0.82;
          move(p, x, y, base * (sprint ? 1.27 : 1) * (p === owner ? 0.87 : 1) * (sliding ? 0.58 : 1), dt);
          continue;
        }
        const target = home(p);
        if (p.role === "GK") {
          target.x = goalX(1 - team) + dir * (inBox(b, team) && !owner ? 55 : 15);
          target.y = clamp(b.y, H / 2 - mouth + 10, H / 2 + mouth - 10);
          if (inBox(b, team) && distance(p, b) < 94 && !owner && Math.hypot(b.vx, b.vy) < 260)
            Object.assign(target, { x: b.x, y: b.y });
          if (keeperRush) {
            target.x = goalX(1 - team) + dir * clamp(Math.abs(chasePoint.x - goalX(1 - team)), 15, 290);
            target.y = clamp(chasePoint.y, H / 2 - 300, H / 2 + 300);
            if (defending && inBox(b, team) && distance(p, b) < 19 && s.ball.owner === owner) {
              setOwner(s, p);
              return;
            }
          }
        } else if (p === owner) {
          const ahead = closest(defenders.filter((q) => (q.x - p.x) * dir > -8), p);
          target.x = p.x + dir * 180;
          target.y = p.y + clamp((H / 2 - p.y) * 0.62, -100, 100);
          if (ahead && distance(p, ahead) < 112) {
            const side = Math.abs(ahead.y - p.y) < 8 ? (p.y < H / 2 ? 1 : -1) : Math.sign(p.y - ahead.y);
            target.y = clamp(p.y + side * 105, 30, H - 30);
          }
        } else if (p === chase && owner?.team !== team) {
          target.x = chasePoint.x;
          target.y = chasePoint.y;
        } else if (p === cover && distance(p, chasePoint) < 245) {
          target.x = chasePoint.x - dir * (pressAssist ? 20 : 95);
          target.y = chasePoint.y + (p.y < chasePoint.y ? -1 : 1) * (pressAssist ? 14 : 64);
        } else {
          const attacking = (owner || b.last)?.team === team;
          const forward = ["W", "ST", "AM"].includes(p.role);
          const wide = p.role === "W" || p.role === "FB";
          const channel = Math.abs(target.y - b.y) / H;
          const run = Math.sin(s.wall * (0.73 + p.number * 0.025) + p.number * 1.7);
          target.x += (b.x - W / 2) * (0.43 + channel * 0.2) + dir *
            (attacking ? (forward ? 283 : wide ? 185 : 136) + run * (forward ? 62 : 27) : -45 - 50 * channel);
          target.y += (b.y - H / 2) * (wide ? 0.08 : 0.23);
          if (attacking && forward) {
            target.x = dir * Math.min(offsideLimit, dir * target.x);
            target.y += run * 30;
          } else if (!attacking && ["CB", "FB", "DM"].includes(p.role)) {
            const mark = closest(defenders.filter((q) => !marked.has(q) && q !== owner && q.role !== "GK"), target);
            if (mark && distance(mark, target) < 285) {
              marked.add(mark);
              target.x = target.x * 0.22 + (mark.x - dir * (wide ? 49 : 35) + mark.vx * 0.16) * 0.78;
              target.y = mark.y + mark.vy * 0.15 + (b.y - mark.y) * (wide ? 0.12 : 0.22);
            }
          }
          target.x = clamp(target.x, 25, W - 25);
          target.y = clamp(target.y, 25, H - 25);
        }
        const rush = (pressAssist && p === chase) || (keeperRush && p.role === "GK");
        move(p, (target.x - p.x) / 30, (target.y - p.y) / 30,
          base * (p.recovery ? 0.25 : p === owner ? 0.79 : rush ? 1.12 : 0.92), dt);
        if ((p === chase || p === cover) && defending && s.ball.owner === owner && distance(p, owner) < 28 &&
            p.recovery === 0 && (owner.x - p.x) * direction(owner.team) < 10 && s.random() < dt * 3)
          tackle(s, p, false, { x: owner.x - p.x, y: owner.y - p.y });
        if (s.phase !== "play") return;
      }
    }

    // Sedikit ruang supaya pemain tidak bertumpuk.
    for (let i = 0; i < s.players.length; i++) {
      const p = s.players[i];
      if (p.red) continue;
      for (let j = i + 1; j < s.players.length; j++) {
        const q = s.players[j];
        const dx = q.x - p.x, dy = q.y - p.y;
        if (q.red || Math.abs(dx) >= 25 || Math.abs(dy) >= 25) continue;
        const d = Math.hypot(dx, dy);
        if (d >= 25) continue;
        const endLine = Math.min(p.x, q.x, W - p.x, W - q.x) < 22;
        const sideLine = Math.min(p.y, q.y, H - p.y, H - q.y) < 22;
        const nx = sideLine ? Math.sign(dx || 1) : endLine ? 0 : d ? dx / d : 1;
        const ny = sideLine ? 0 : endLine ? Math.sign(dy || 1) : d ? dy / d : 0;
        const push = (25 - d) * 0.46;
        const bias = p === owner ? 0.62 : q === owner ? 1.38 : 1;
        p.x = clamp(p.x - nx * push * bias, 7, W - 7); q.x = clamp(q.x + nx * push * (2 - bias), 7, W - 7);
        p.y = clamp(p.y - ny * push * bias, 7, H - 7); q.y = clamp(q.y + ny * push * (2 - bias), 7, H - 7);
        if (p.team !== q.team) {
          slipPast(s, p, nx, ny, push);
          slipPast(s, q, -nx, -ny, push);
        }
      }
    }
  }

  function botKick(s, p) {
    const dir = direction(p.team);
    const goal = Math.abs(goalX(p.team) - p.x);
    const opponent = closest(active(s, 1 - p.team), p);
    const pressured = opponent && distance(p, opponent) < 78;
    if (!pressured && s.phase === "play" && s.wall - (p.controlledAt ?? 0) < 0.38) return;
    if (goal < 395 && Math.abs(p.y - H / 2) < 190 && s.wall - (p.lastShot ?? -100) > 3 && p.role !== "GK") {
      const keeper = s.teams[1 - p.team].find((q) => q.role === "GK" && !q.red);
      const side = (keeper?.y ?? H / 2) >= H / 2 ? -1 : 1;
      kick(s, p, { x: goalX(p.team), y: H / 2 + side * 33 + (s.random() - 0.5) * (120 - p.stats[2]),
        speed: 470 + p.stats[2] * 1.5, loft: 76 + goal * 0.21 }, "x");
      return;
    }
    let best, bestScore = -Infinity;
    const defenders = active(s, 1 - p.team);
    const offside = offsideAtKick(s, p, s.phase === "restart");
    for (const q of active(s, p.team)) {
      const gap = distance(p, q);
      if (q === p || gap < 45 || gap > 560 || offside?.candidates.has(q.id)) continue;
      const dx = q.x - p.x, dy = q.y - p.y;
      let lane = 130, space = 160;
      for (const d of defenders) {
        const t = clamp(((d.x - p.x) * dx + (d.y - p.y) * dy) / (gap * gap), 0, 1);
        if (t > 0.08) lane = Math.min(lane, Math.hypot(d.x - p.x - t * dx, d.y - p.y - t * dy));
        space = Math.min(space, distance(d, q));
      }
      const score = dx * dir * (dx * dir > 0 ? 0.76 : 0.48) + space * 0.64 + lane * 0.9 - Math.abs(gap - 245) * 0.19;
      if (score > bestScore) { bestScore = score; best = q; }
    }
    if (best && (pressured || s.phase === "restart" || p.role === "GK" ||
        (best.x - p.x) * dir > 145 && bestScore > 244 && goal > 425)) {
      const lead = Math.min(0.48, distance(p, best) / 760);
      const loft = pressured && distance(p, best) > 250 ? 105 : 0;
      kick(s, p, { x: best.x + best.vx * lead, y: best.y + best.vy * lead,
        receiver: best, speed: groundSpeed(distance(p, best) + 36), loft }, loft ? "b" : "a");
    }
  }

  function ballStep(s, dt) {
    const b = s.ball;
    if (b.owner) {
      const p = b.owner;
      const speed = Math.hypot(p.vx, p.vy);
      const px = speed > 12 ? p.vx / speed : direction(p.team);
      const py = speed > 12 ? p.vy / speed : 0;
      const touch = 11 + Math.min(speed/50, 4) * Math.sin(p.stride || 0);
      b.x = p.x + px * touch;
      b.y = p.y + py * touch;
      if (speed <= 12) b.x = clamp(b.x, 2, W - 2);
    } else {
      b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
      if (b.z > 0) b.vz -= gravity * dt;
      else if (b.vz < -64) {
        b.vz *= -0.32;
        b.vx *= 0.91;
        b.vy *= 0.91;
      } else b.vz = 0;
      b.z = Math.max(0, b.z);
      const speed = Math.hypot(b.vx, b.vy);
      const drag = Math.max(0, 1 - (b.z > 0 ? airDrag : grassDrag) * dt / Math.max(1, speed));
      b.vx *= drag; b.vy *= drag;
    }
    if (b.x <= 0 || b.x >= W) {
      const team = b.x >= W ? 0 : 1;
      const sideDistance = Math.abs(b.y - H / 2);
      const post = Math.abs(sideDistance-mouth) <= 4 && b.z < 47;
      const crossbar = sideDistance <= mouth+3 && Math.abs(b.z-44) <= 4;
      if (!b.owner && (post || crossbar)) {
        b.x = team === 0 ? W-5 : 5;
        b.vx = -direction(team) * Math.abs(b.vx) * 0.72;
        if (crossbar) b.vz = -Math.max(45, Math.abs(b.vz)*0.65);
        announce(s, crossbar ? "Kena mistar!" : "Kena tiang!");
        return;
      }
      if (sideDistance < mouth && b.z < 44) {
        s.score[team]++;
        const scorer = b.last ? b.last.name + (b.last.team !== team ? " (gol bunuh diri)" : "") : roster.teams[team].name;
        replay(s, "Gol! " + scorer, ["Kickoff", 1 - team, W / 2, H / 2]);
      } else if (b.last?.team === 1 - team) restart(s, "Sepak pojok", team, goalX(team), b.y < H / 2 ? 0 : H);
      else restart(s, "Tendangan gawang", 1 - team, goalX(team) - direction(team) * 68, H / 2);
      return;
    }
    if (b.y <= 0 || b.y >= H) {
      restart(s, "Lemparan ke dalam", 1 - (b.last?.team ?? 0), b.x, b.y <= 0 ? 0 : H);
      return;
    }
    if (b.owner || (["a", "b", "y"].includes(b.kind) && s.wall - b.kicked < 0.055)) return;
    const receivers = s.players.filter((p) => !p.red && p.recovery < 0.14 &&
      (p !== b.last || s.wall - b.kicked > 0.28) &&
      (b.kind !== "tackle" || p !== b.tackled || s.wall - b.kicked >= 0.18) &&
      (b.z < 25 || p.role === "GK" && b.z < 43 && inBox(p, p.team)));
    const p = closest(receivers, b);
    if (!p) return;
    const keeper = p.role === "GK" && inBox(p, p.team);
    if (distance(p, b) > (keeper ? 15 + p.stats[4] * 0.12 : 15)) return;
    if (s.offside?.candidates.has(p.id)) {
      const line = s.offside.line;
      restart(s, "Tendangan bebas", 1 - p.team, b.x, b.y);
      s.restart.offsideLine = line;
      announce(s, "Offside · " + p.name);
    } else if (keeper && b.kind === "x" && b.last?.team !== p.team && Math.hypot(b.vx, b.vy) > 290) {
      setOwner(s, p);
      announce(s, "Ditangkap " + p.name);
    } else setOwner(s, p);
  }

  function advanceClock(s, dt) {
    s.elapsed = Math.min(s.minutes * 60, s.elapsed + dt);
    if (s.elapsed < s.minutes * 60) return false;
    s.breakTime = s.half === 1;
    for (const c of s.people) {
      c.ready = false;
      c.picked = null;
    }
    phase(s, s.breakTime ? "halftime" : "fulltime");
    return true;
  }

  function readyToKickoff(s) {
    if (!s.breakTime) return s.people.length > 0 && s.people.every((c) => c.ready && c.connected);
    return s.people.some((c) => c.connected) && [0, 1].every((team) => teamReady(s, team)) &&
      s.people.every((c) => !c.picked);
  }

  function step(s, dt) {
    s.wall += dt;
    s.phaseTime += dt;
    if (s.phase === "settings" || s.phase === "formation") {
      for (const c of s.people) {
        const { x, y } = c.stick;
        if (!c.connected || Math.max(Math.abs(x), Math.abs(y)) < 0.5) { c.repeat = 0; continue; }
        if (s.wall < c.repeat) continue;
        c.repeat = s.wall + 0.19;
        if (s.phase === "settings" && c.host && Math.abs(x) > 0.5) s.minutes = clamp(s.minutes + Math.sign(x), 1, 7);
        if (s.phase === "formation" && c === captain(s, c.team) && !c.ready) {
          const leftRight = Math.abs(x) > Math.abs(y);
          if (leftRight) c.cursor.col = clamp(c.cursor.col + Math.sign(x) * direction(c.team), 0, 9);
          else c.cursor.row = clamp(c.cursor.row + Math.sign(y) * direction(c.team), 0, 6);
        }
      }
      if (s.phase === "formation" && readyToKickoff(s)) phase(s, "countdown");
    } else if (s.phase === "countdown") {
      if (!readyToKickoff(s)) phase(s, "formation");
      else if (s.phaseTime >= 3) {
        if (s.breakTime) {
          s.half = 2;
          s.elapsed = 0;
          s.historyCount = 0;
          s.players.forEach((p) => { p.energy = 1; p.winded = false; p.recovery = 0; });
          s.breakTime = false;
        }
        if (s.half === 1) s.firstKickoff = s.random() < 0.5 ? 0 : 1;
        restart(s, "Kickoff", s.half === 1 ? s.firstKickoff : 1 - s.firstKickoff, W / 2, H / 2);
      }
    } else if (s.phase === "replay") {
      const r = s.replay;
      if (s.phaseTime >= Math.max(2, r.frames.length / 14) ||
        [0, 1].every((team) => !captain(s, team) || r.votes.has(team))) {
        s.replay = null;
        restart(s, ...r.next);
      }
    } else if (s.phase === "restart") {
      if (!["Kickoff", "Penalti"].includes(s.restart.kind) && advanceClock(s, dt)) return;
      if (!human(s, s.restart.kicker) && s.phaseTime >= 0.8 || s.phaseTime >= 9) {
        const p = s.restart.kicker;
        if (p && !p.red) {
          if (s.restart.kind === "Penalti") kick(s, p, { x: goalX(p.team), y: H / 2 + (s.random() - 0.5) * 150, speed: 540, loft: 80 }, "x");
          else botKick(s, p);
          if (s.phase === "restart") kick(s, p, { x: p.x + direction(p.team) * 170, y: H / 2, speed: 290 }, "a");
        }
      }
    } else if (s.phase === "halftime") {
      if (readyToKickoff(s)) phase(s, "countdown");
    } else if (s.phase === "play") {
      if (advanceClock(s, dt)) return;
      const owner = s.ball.owner;
      if (owner) s.possession[owner.team] += dt;
      moveTeam(s, dt);
      if (s.phase !== "play") return;
      ballStep(s, dt);
      if (s.phase !== "play") return;
      if (s.advantage && s.ball.owner?.team !== s.advantage.team && s.ball.owner) {
        restart(s, ...s.advantage.next);
        return;
      }
      if (s.advantage && s.wall >= s.advantage.until) s.advantage = null;
      if (s.ball.owner && !human(s, s.ball.owner) && s.random() < dt * 4) botKick(s, s.ball.owner);
      s.sampleIn -= dt;
      if (s.sampleIn <= 0) { capture(s); s.sampleIn += 1 / 15; }
    }
  }

  function clock(s) {
    const seconds = (s.half - 1) * 2700 + Math.min(2700, Math.floor(s.elapsed * 45 / s.minutes));
    return [Math.floor(seconds / 60), seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
  }

  function controls(s, c) {
    if (s.phase === "settings") return { a: c.host ? "Formasi" : null, y: c.trade ? "Batal tukar" : "Ganti tim",
      hint: c.trade ? "Menunggu lawan tekan ○ untuk tukar tim" : c.host ? "Joystick kiri/kanan untuk durasi" : roster.teams[c.team].name };
    if (s.phase === "formation") {
      const editing = captain(s, c.team) === c;
      return { a: editing ? (c.picked ? "Taruh" : "Pilih") : null, y: "Batal",
        x: editing ? "Preset" : null, b: c.ready ? "Buka lagi" : "Siap", hint: roster.teams[c.team].name };
    }
    if (s.phase === "halftime") return { a: c.host ? "Formasi" : null,
      b: c.ready ? "Buka lagi" : "Siap", hint: "Jeda babak · " + roster.teams[c.team].name };
    if (s.phase === "countdown") return { y: "Batal", b: "Buka lagi", hint: "Kickoff sebentar lagi" };
    if (s.phase === "replay") return { a: s.replay.votes.has(c.team) ? null : "Skip", hint: roster.teams[c.team].name + " · Replay" };
    if (s.phase !== "play" && !(s.phase === "restart" && s.restart.kicker === c.focus)) return { hint: s.restart?.kind || "Bola Ribut" };
    const p = c.focus;
    if (!p) return {};
    if (s.phase === "restart" && s.restart.kind === "Penalti") return { x: "Tembak", hint: "Penalti · " + p.name };
    if (s.phase === "restart" && s.restart.kind === "Lemparan ke dalam") return { a: "Lempar", b: "Terobosan", y: "Lempar jauh", hint: p.name };
    const own = s.ball.owner === p;
    const attack = s.ball.owner?.team === c.team;
    return { a: own ? "Umpan" : attack ? "Minta bola" : "Tekan", b: own ? "Terobosan" : attack ? null : "Kiper maju",
      x: own ? (defensiveThird(p) ? "Sapu" : "Tembak") : attack ? null : s.ball.owner ? "Bantu tekan" : "Sapu",
      y: own ? "Lambung" : attack ? null : "Sliding", switch: s.phase === "play" && !own ? "Ganti pemain" : null,
      sprint: s.phase === "play" ? (p.winded ? "Pulihkan" : "Sprint") : null, hint: p.name + " · " + roster.roles[p.role][0] };
  }

  root.BolaRules = { W, H, mouth, create, sync, step, button, clock, controls, chargePower, clamp, home, restart, offsideAtKick, teamReady };
})(typeof module === "object" ? module.exports : window);
