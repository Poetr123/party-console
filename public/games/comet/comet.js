window.gameMounts.comet = function mountComet() {
  const start = window.currentGameStartData;
  const match = createArcadeMatch(start);
  const { ctx, width, height } = match;
  const map = window.getCometMap(start.mapId);
  const garden = map.id === "orbit_garden";
  const colors = ["#ddff8b", "#ffad70", "#72ecda", "#ffa9ca"];
  const bots = Array.from({ length: start.botCount }, (_, index) => ({
    id: `bot-${index}`, name: `Bot ${index + 1}`, bot: true
  }));
  const totalTime = 65000;
  const scoreTarget = 15;
  const deckTop = 130;
  const positions = map.spawns;
  let time = 0;
  let nextDrop = 1200;
  let nextGadget = 5500;
  let gadget = null;
  const gadgets = window.partyPowers.comet.filter(({ id }) => id === "nova" || id === "tractor");
  const comets = [];
  const pulses = [];
  const players = [...match.players, ...bots].map((entry, index) => {
    const { x, y } = positions[(index + 1) % positions.length];
    return {
      ...entry, x, y, vx: 0, vy: 0, color: colors[index], cargo: [],
      score: 0, nextPulse: 0, nextMagnet: 0, magnetUntil: 0, disturbedUntil: 0, pulseUntil: 0,
      seenA: entry.input?.shootQueue || 0, seenB: entry.input?.altQueue || 0
    };
  });

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function gateAt(now) {
    const index = Math.floor(now / 8000) % positions.length;
    const { x: startX, y: startY } = positions[index];
    const { x: nextX, y: nextY } = positions[(index + 1) % positions.length];
    const t = clamp((now % 8000 - 7200) / 800, 0, 1);
    return { x: startX + (nextX - startX) * t, y: startY + (nextY - startY) * t };
  }

  function spawnComet(value = Math.random() < 0.14 ? 3 : 1) {
    comets.push({
      x: 160 + Math.random() * (width - 320),
      y: deckTop + 95 + Math.random() * (height - deckTop - 190),
      value, readyAt: time
    });
  }

  function spill(player) {
    if (!player.cargo.length) return;
    const angle = Math.random() * Math.PI * 2;
    comets.push({
      x: clamp(player.x + Math.cos(angle) * 85, 50, width - 50),
      y: clamp(player.y + Math.sin(angle) * 85, deckTop + 40, height - 40),
      value: player.cargo.pop(), readyAt: time + 350
    });
  }

  function pulse(player, roster) {
    const nova = player.gadget?.id === "nova";
    if (nova) player.gadget = null;
    const reach = nova ? 245 : 150;
    player.nextPulse = time + 3100;
    player.pulseUntil = time + 340;
    pulses.push({ x: player.x, y: player.y, from: time, to: player.pulseUntil, color: player.color, reach });
    for (const target of roster) {
      const range = distance(player, target);
      if (target === player || range > reach || target.disturbedUntil > time) continue;
      const angle = Math.atan2(target.y - player.y, target.x - player.x);
      target.vx += Math.cos(angle) * 16;
      target.vy += Math.sin(angle) * 16;
      target.disturbedUntil = time + 820;
      spill(target);
      if (nova) spill(target);
    }
  }

  function stormAt() {
    const age = time % 11500;
    const vertical = Math.floor(time / 11500) % 2 === 0;
    if (age < 7900) return null;
    if (age < 9200) return { vertical, warning: true };
    const fraction = (age - 9200) / 2300;
    return { vertical, fraction, position: vertical ? fraction * width : deckTop + fraction * (height - deckTop) };
  }

  function update(delta) {
    time += delta;
    const humanInputs = new Map(match.players.map((player) => [player.id, player.input || {}]));
    const roster = players.filter((player) => player.bot || humanInputs.has(player.id));
    const gate = gateAt(time);
    const storm = stormAt();
    if (time >= nextDrop) {
      if (comets.length < 18) spawnComet();
      nextDrop = time + 700 + Math.random() * 430;
    }

    if (time >= nextGadget) {
      const power = gadgets[Math.floor(Math.random() * gadgets.length)];
      gadget = {
        ...power,
        x: 300 + Math.random() * (width - 600), y: deckTop + 150 + Math.random() * (height - deckTop - 300),
        until: time + 5500
      };
      nextGadget = time + 8500;
    }
    if (gadget?.until <= time) gadget = null;

    for (const player of roster) {
      if (player.gadget?.until <= time) player.gadget = null;
      const input = humanInputs.get(player.id) || {};
      let x = input.x || 0;
      let y = input.y || 0;
      let a = input.shootQueue > player.seenA;
      let b = input.altQueue > player.seenB;
      player.seenA = input.shootQueue || 0;
      player.seenB = input.altQueue || 0;
      if (player.bot) {
        const nearest = comets.reduce((best, item) => distance(player, item) / item.value < best.cost ?
          { cost: distance(player, item) / item.value, item } : best, { cost: Infinity, item: gate }).item;
        const deliver = player.cargo.length >= 2 ||
          (player.cargo.length > 0 && (distance(player, gate) < 240 || totalTime - time < 4500));
        const target = deliver ? gate : gadget && !player.gadget && distance(player, gadget) < 240 ? gadget : nearest;
        x = target.x - player.x;
        y = target.y - player.y;
        a = roster.some((other) => other !== player && other.cargo.length && distance(other, player) < 122);
        b = !deliver && distance(player, target) < 135;
      }

      if (a && player.nextPulse <= time) pulse(player, roster);
      if (b && player.nextMagnet <= time) {
        player.nextMagnet = time + 6800;
        const tractor = player.gadget?.id === "tractor";
        if (tractor) player.gadget = null;
        player.magnetUntil = time + (tractor ? 5000 : 3000);
        player.magnetReach = tractor ? 260 : 170;
      }
      const normal = Math.max(1, Math.hypot(x, y));
      const speed = 1.12 - player.cargo.length * 0.10;
      player.vx = player.vx * 0.83 + x / normal * speed;
      player.vy = player.vy * 0.83 + y / normal * speed;
      player.x = clamp(player.x + player.vx, 40, width - 40);
      player.y = clamp(player.y + player.vy, deckTop + 38, height - 38);

      if (gadget && distance(player, gadget) < 49) {
        player.gadget = { ...gadget, until: time + 8000 };
        if (gadget.trigger === "A") player.nextPulse = time;
        else player.nextMagnet = time;
        gadget = null;
      }
      if (storm && !storm.warning && player.disturbedUntil <= time) {
        const coord = storm.vertical ? player.x : player.y;
        if (Math.abs(coord - storm.position) < 40) {
          if (storm.vertical) player.vx += 16;
          else player.vy += 16;
          player.disturbedUntil = time + 1350;
          spill(player);
        }
      }
      for (let i = comets.length - 1; i >= 0 && player.cargo.length < 3; i--) {
        const item = comets[i];
        const range = distance(player, item);
        if (item.readyAt > time) continue;
        if (range < 38) {
          player.cargo.push(item.value);
          comets.splice(i, 1);
        } else if (range < player.magnetReach && player.magnetUntil > time) {
          item.x += (player.x - item.x) / range * 7;
          item.y += (player.y - item.y) / range * 7;
        }
      }
      if (player.cargo.length && distance(player, gate) < 76) {
        player.score += player.cargo.reduce((sum, value) => sum + value, 0);
        player.cargo.length = 0;
      }
    }

    while (pulses[0]?.to <= time) pulses.shift();
    const [leader, runnerUp] = [...roster].sort((a, b) => b.score - a.score);
    if (time >= totalTime || (leader?.score >= scoreTarget && leader.score !== runnerUp?.score)) {
      match.finish(leader && leader.score !== runnerUp?.score ? leader : null);
    }
  }

  function circle(x, y, radius, fill, stroke) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 5;
      ctx.stroke();
    }
  }

  function draw() {
    ctx.fillStyle = garden ? "#244939" : "#263747";
    ctx.fillRect(0, 0, width, height);
    for (let x = 36; x < width; x += 76) {
      for (let y = deckTop + 35; y < height; y += 76) {
        ctx.fillStyle = garden ? "#38634a" : "#354c61";
        ctx.fillRect(x, y, (x + y) % 5 === 0 ? 10 : 5, 5);
      }
    }

    const storm = stormAt();
    if (storm && !storm.warning) {
      ctx.fillStyle = "#ffb57188";
      if (storm.vertical) ctx.fillRect(storm.position - 35, deckTop, 70, height - deckTop);
      else ctx.fillRect(0, storm.position - 35, width, 70);
    }

    const gate = gateAt(time);
    circle(gate.x, gate.y, 89, "#263322", "#101f17");
    circle(gate.x, gate.y, 75, "#9cd78c", "#d5ffac");
    circle(gate.x, gate.y, 51, "#376f55", "#204536");
    ctx.textAlign = "center";
    ctx.fillStyle = "#ecffe5";
    ctx.font = "bold 20px system-ui";
    ctx.fillText("SETOR", gate.x, gate.y + 6);

    for (const item of comets) {
      ctx.save();
      ctx.translate(item.x, item.y);
      ctx.rotate(Math.PI / 4 + time / 1400);
      ctx.fillStyle = item.value === 3 ? "#ffcf64" : "#a8f0ff";
      ctx.strokeStyle = "#182c28";
      ctx.lineWidth = 4;
      ctx.fillRect(-13, -13, 26, 26);
      ctx.strokeRect(-13, -13, 26, 26);
      ctx.restore();
    }
    if (gadget) {
      drawPowerIcon(ctx, gadget, gadget.x, gadget.y, 47);
      ctx.fillStyle = "#faffdf";
      ctx.font = "bold 18px system-ui";
      ctx.fillText(gadget.name, gadget.x, gadget.y + 42);
    }
    for (const player of players) {
      if (!player.bot && !match.players.some(({ id }) => id === player.id)) continue;
      if (player.magnetUntil > time) circle(player.x, player.y, 90, null, "#a8f0ff88");
      circle(player.x, player.y, 28, player.color, "#152920");
      ctx.fillStyle = "#152920";
      ctx.fillRect(player.x - 11, player.y - 7, 5, 8);
      ctx.fillRect(player.x + 6, player.y - 7, 5, 8);
      player.cargo.forEach((value, index) => circle(player.x + (index - 1) * 15, player.y + 34, 6,
        value === 3 ? "#ffd265" : "#a8f0ff", null));
      ctx.fillStyle = "#f1ffdc";
      ctx.font = "bold 19px system-ui";
      ctx.fillText(player.name, player.x, player.y - 38, 140);
    }
    pulses.forEach((p) => circle(p.x, p.y, 45 + (p.reach - 45) * (time - p.from) / (p.to - p.from), null, p.color));

    ctx.textAlign = "left";
    ctx.fillStyle = "#13271e";
    ctx.fillRect(0, 0, width, deckTop);
    ctx.fillStyle = "#efffbd";
    ctx.font = "bold 28px system-ui";
    ctx.fillText("KURIR KOMET", 27, 42);
    ctx.font = "21px system-ui";
    ctx.fillText(`${Math.max(0, Math.ceil((totalTime - time) / 1000))} dtk · Target ${scoreTarget}`, 27, 77);
    if (storm?.warning) {
      ctx.fillStyle = "#ffd395";
      ctx.fillText(`Badai dari ${storm.vertical ? "kiri" : "atas"}!`, 27, 110);
    }
    const boxWidth = (width - 280) / 4;
    players.forEach((player, index) => {
      const x = 260 + index * boxWidth;
      ctx.fillStyle = "#2b4a3b";
      ctx.fillRect(x, 15, boxWidth - 12, 100);
      ctx.fillStyle = player.color;
      ctx.font = "bold 22px system-ui";
      ctx.fillText(`${player.name} · ${player.score} poin`, x + 13, 48, boxWidth - 34);
      ctx.fillStyle = "#edffd6";
      ctx.font = "18px system-ui";
      const a = player.pulseUntil > time ? "aktif " + skillTimerText(player.pulseUntil - time) : skillTimerText(player.nextPulse - time);
      const b = player.magnetUntil > time ? "aktif " + skillTimerText(player.magnetUntil - time) : skillTimerText(player.nextMagnet - time);
      ctx.fillText(`A ${a} · B ${b}  |  Muatan ${player.cargo.length}/3`, x + 13, 76, boxWidth - 34);
      if (player.gadget) {
        drawPowerIcon(ctx, player.gadget, x + 23, 99, 21);
        ctx.fillText(`${player.gadget.trigger} ${player.gadget.name} · ${skillTimerText(player.gadget.until - time)}`, x + 40, 105, boxWidth - 54);
      }
    });

    if (match.result) {
      ctx.fillStyle = "#14271ff2";
      ctx.fillRect(420, 425, 960, 150);
      ctx.textAlign = "center";
      ctx.fillStyle = "#e5ff9c";
      ctx.font = "bold 53px system-ui";
      ctx.fillText(match.result.winnerName ? `${match.result.winnerName} menang!` : "Seri!", width / 2, 519);
    }
  }

  for (let i = 0; i < 10; i++) spawnComet();
  match.run(update, draw);
};
