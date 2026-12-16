function applyPushImpact(attacker, defender, nx, ny, elapsed) {
  // Benturan sundulan
  const charging = attacker.dash > elapsed && !attacker.dashSpent &&
    attacker.dashX * nx + attacker.dashY * ny > 0.24;
  const force = charging ? 15 * (attacker.power?.force || 1) : 0.9;
  const resistance = (defender.power?.resistance || 1) * (defender.shield > elapsed ? 0.28 : 1);
  if (charging) {
    attacker.dashSpent = true;
    if (attacker.power?.ice && defender.shield <= elapsed) defender.slipUntil = elapsed + 800;
    attacker.vx -= nx * force * (defender.power?.reflect || 0);
    attacker.vy -= ny * force * (defender.power?.reflect || 0);
  }
  defender.vx += nx * force * resistance;
  defender.vy += ny * force * resistance;
}

window.gameMounts.push = function mountPush() {
  const start = window.currentGameStartData;
  const match = createArcadeMatch(start);
  const { ctx, width, height } = match;
  const square = start.mapId === "terrace";
  const centerX = width / 2;
  const centerY = height / 2 + 44;
  const colors = ["#d0ff64", "#ffaf72", "#77efda", "#ff9ca8"];
  const bots = Array.from({ length: start.botCount }, (_, index) => ({
    id: `bot-${index}`, name: `Bot ${index + 1}`, bot: true
  }));
  let players = [];
  let elapsed = 0;
  let countdown = 1800;
  let round = 1;
  let roundWinner = null;
  let pause = 0;
  let drops = [];
  const powerCycle = createPowerDropCycle(pushPowerCatalog, spawnDrop);

  function spawnDrop(power, life) {
    const limit = radius() - 52;
    for (let attempt = 0; attempt < 24; attempt++) {
      const x = centerX + (Math.random() * 2 - 1) * limit;
      const y = centerY + (Math.random() * 2 - 1) * limit;
      if (edgeDistance(x, y) > limit) continue;
      if (drops.some((drop) => Math.hypot(drop.x - x, drop.y - y) < 75)) continue;
      drops.push({ ...power, x, y, expiresAt: elapsed + life });
      return true;
    }
    return false;
  }

  function collectDrop(player) {
    const index = drops.findIndex((drop) => Math.hypot(drop.x - player.x, drop.y - player.y) <= 50);
    if (index < 0) return;
    const [power] = drops.splice(index, 1);
    armPushPower(player, power, elapsed);
  }

  function resetRound() {
    const scores = new Map(players.map(({ id, score }) => [id, score]));
    const roster = [...match.players, ...bots];
    players = roster.map((player, index) => {
      const angle = (index / roster.length) * Math.PI * 2 - Math.PI / 4;
      return {
        id: player.id, name: player.name, bot: !!player.bot, alive: true,
        color: colors[index % colors.length], score: scores.get(player.id) || 0,
        x: centerX + Math.cos(angle) * 255, y: centerY + Math.sin(angle) * 255,
        vx: 0, vy: 0, dx: -Math.cos(angle), dy: -Math.sin(angle),
        dash: 0, shield: 0, dashReady: 0, shieldReady: 0,
        seenA: player.input?.shootQueue || 0, seenB: player.input?.altQueue || 0
      };
    });
    elapsed = 0;
    countdown = 1800;
    roundWinner = null;
    drops = [];
    powerCycle.reset();
  }

  function edgeDistance(x, y) {
    return square ? Math.max(Math.abs(x - centerX), Math.abs(y - centerY)) :
      Math.hypot(x - centerX, y - centerY);
  }

  function radius() {
    return Math.max(108, 408 - elapsed * 0.010);
  }

  function update(delta) {
    const humans = new Map(match.players.map((p) => [p.id, p.input || {}]));
    players = players.filter((p) => p.bot || humans.has(p.id));
    if (pause > 0) {
      pause -= delta;
      if (pause > 0) return;
      if (roundWinner?.score >= 3 && players.includes(roundWinner)) match.finish(roundWinner);
      else {
        round++;
        resetRound();
      }
      return;
    }
    if (countdown > 0) {
      countdown -= delta;
      return;
    }

    elapsed += delta;
    drops = drops.filter((drop) => drop.expiresAt > elapsed && edgeDistance(drop.x, drop.y) < radius() - 15);
    powerCycle.update(delta);
    const living = players.filter((p) => p.alive);
    for (const player of living) {
      if (player.power?.until <= elapsed) player.power = null;
      if (player.queuedPower?.until <= elapsed) player.queuedPower = null;
      const input = humans.get(player.id) || {};
      let x = input.x || 0;
      let y = input.y || 0;
      let dash = input.shootQueue > player.seenA;
      let shield = input.altQueue > player.seenB;
      player.seenA = input.shootQueue || 0;
      player.seenB = input.altQueue || 0;
      if (player.bot) {
        const nearest = living.filter((other) => other !== player)
          .reduce((best, other) => {
            const distance = Math.hypot(other.x - player.x, other.y - player.y);
            return distance < best.distance ? { other, distance } : best;
          }, { distance: Infinity });
        const retreat = edgeDistance(player.x, player.y) > radius() * 0.72;
        const nearbyDrop = !player.power && !player.queuedPower && drops.find((drop) => Math.hypot(player.x - drop.x, player.y - drop.y) < 180);
        const target = retreat ? { x: centerX, y: centerY } : nearbyDrop || nearest.other || { x: centerX, y: centerY };
        x = target.x - player.x;
        y = target.y - player.y;
        if (!retreat && !nearbyDrop && nearest.distance < 150 && elapsed >= player.dashReady) {
          player.botWindup ??= elapsed + 260 + Math.random() * 210;
          dash = elapsed >= player.botWindup;
        } else player.botWindup = null;
        shield = retreat && nearest.distance < 115 && Math.hypot(player.vx, player.vy) > 6;
        if (player.queuedPower?.trigger === "B" && nearest.distance < 160) shield = true;
      }
      const length = Math.hypot(x, y);
      if (length > 0.1) {
        player.dx = x / length;
        player.dy = y / length;
      }
      if (shield && elapsed >= player.shieldReady) {
        activatePushPower(player, "B", elapsed);
        player.shield = elapsed + 900 * (player.power?.guard || 1);
        player.shieldReady = elapsed + 4500;
      }
      if (dash && elapsed >= player.dashReady && elapsed >= player.shield) {
        activatePushPower(player, "A", elapsed);
        player.dash = elapsed + 285;
        player.dashReady = elapsed + 2050 * (player.power?.recharge || 1);
        player.dashSpent = false;
        player.botWindup = null;
        player.dashX = player.dx;
        player.dashY = player.dy;
        player.vx = player.vx * 0.45 + player.dx * 19;
        player.vy = player.vy * 0.45 + player.dy * 19;
      }
      const guarding = player.shield > elapsed;
      const slipping = player.slipUntil > elapsed;
      const acceleration = length > 0.1 ?
        (guarding ? 0.27 : 0.82) * Math.min(1, length) * (player.power?.speed || 1) * (slipping ? 0.35 : 1) : 0;
      const friction = slipping ? 0.94 : 0.87;
      player.vx = player.vx * friction + player.dx * acceleration;
      player.vy = player.vy * friction + player.dy * acceleration;
      if (player.power?.pull) {
        for (const target of living) {
          const dx = player.x - target.x;
          const dy = player.y - target.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 65 || distance > 205) continue;
          target.vx += dx / distance * 0.38;
          target.vy += dy / distance * 0.38;
        }
      }
      player.x += player.vx;
      player.y += player.vy;
    }

    for (let i = 0; i < living.length; i++) {
      const a = living[i];
      for (const b of living.slice(i + 1)) {
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const distance = Math.hypot(dx, dy);
        if (distance >= 62) continue;
        const nx = distance ? dx / distance : 1;
        const ny = distance ? dy / distance : 0;
        const separation = (62 - distance) / 2;
        a.x -= nx * separation;
        a.y -= ny * separation;
        b.x += nx * separation;
        b.y += ny * separation;
        applyPushImpact(a, b, nx, ny, elapsed);
        applyPushImpact(b, a, -nx, -ny, elapsed);
      }
    }
    for (const p of living) {
      if (edgeDistance(p.x, p.y) <= radius() + 16) {
        collectDrop(p);
      } else if (p.power?.rescue) {
        p.x = centerX + (p.x - centerX) * 0.44;
        p.y = centerY + (p.y - centerY) * 0.44;
        p.vx = p.vy = 0;
        p.power = null;
      } else p.alive = false;
    }
    const survivors = living.filter((p) => p.alive);
    if (survivors.length <= 1 || elapsed > 42000) {
      [roundWinner] = survivors.sort((a, b) => edgeDistance(a.x, a.y) - edgeDistance(b.x, b.y));
      if (roundWinner) roundWinner.score++;
      pause = 2300;
    }
  }

  function draw() {
    ctx.fillStyle = square ? "#362319" : "#102c25";
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = square ? "#694534" : "#244c3c";
    for (let i = -500; i < 1300; i += 44) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(width, i + 440);
      ctx.stroke();
    }

    const r = radius();
    ctx.beginPath();
    if (square) ctx.rect(centerX - r, centerY - r, r * 2, r * 2);
    else ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
    ctx.fillStyle = square ? "#6b4839" : "#355c3b";
    ctx.fill();
    ctx.lineWidth = 20;
    ctx.strokeStyle = "#1f261a";
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.strokeStyle = r < 180 ? "#ff936d" : "#ccef83";
    ctx.stroke();

    drops.forEach((drop) => drawPushDrop(ctx, drop));
    ctx.textAlign = "center";
    for (const p of players.filter((entry) => entry.alive)) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = "#12241a";
      ctx.beginPath();
      ctx.ellipse(0, 26, 34, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#18271b";
      ctx.lineWidth = 4;
      ctx.stroke();
      if (p.shield > elapsed || p.dash > elapsed || p.power || p.botWindup) {
        ctx.strokeStyle = p.shield > elapsed ? "#e5fff3" : p.botWindup ? "#ffe47d" : p.power?.color || "#ffe47d";
        ctx.lineWidth = 5;
        ctx.stroke();
      }
      ctx.fillStyle = "#14231a";
      ctx.fillRect(-12 + p.dx * 5, -6 + p.dy * 4, 6, 10);
      ctx.fillRect(6 + p.dx * 5, -6 + p.dy * 4, 6, 10);
      ctx.fillStyle = "#fff";
      ctx.font = "bold 22px system-ui";
      ctx.fillText(p.name, 0, 57);
      ctx.restore();
    }
    ctx.fillStyle = "#13291f";
    ctx.fillRect(0, 0, width, 130);
    ctx.textAlign = "left";
    ctx.fillStyle = "#f4ffd8";
    ctx.font = "bold 26px system-ui";
    ctx.fillText("PUSH ARENA", 28, 41);
    ctx.font = "21px system-ui";
    ctx.fillText(`${square ? "Teras Apel" : "Pulau Lumut"} · Ronde ${round}`, 28, 75);
    const cardWidth = (width - 350) / 4;
    players.forEach((p, index) => {
      const x = 330 + index * cardWidth;
      ctx.fillStyle = "#26473a";
      ctx.fillRect(x, 15, cardWidth - 10, 102);
      ctx.fillStyle = p.color;
      ctx.font = "bold 21px system-ui";
      ctx.fillText(`${p.name} · ${p.score}/3`, x + 12, 42, cardWidth - 25);
      const a = p.dash > elapsed ? "aktif " + skillTimerText(p.dash - elapsed) : skillTimerText(p.dashReady - elapsed);
      const b = p.shield > elapsed ? "aktif " + skillTimerText(p.shield - elapsed) : skillTimerText(p.shieldReady - elapsed);
      ctx.fillStyle = "#f4ffd8";
      ctx.font = "18px system-ui";
      ctx.fillText(p.alive ? `A ${a} · B ${b}` : "Gugur", x + 12, 69, cardWidth - 25);
      const power = p.queuedPower || p.power;
      if (power) {
        ctx.fillStyle = power.color;
        drawPowerIcon(ctx, power, x + 24, 92, 22);
        const prefix = p.queuedPower ? power.trigger + " " : "";
        ctx.fillText(`${prefix}${power.name} · ${skillTimerText(power.until - elapsed)}`, x + 41, 96, cardWidth - 53);
      }
    });
    ctx.textAlign = "center";

    const message = match.result ? `${match.result.winnerName || "Tidak ada pemenang"}` :
      pause > 0 ? (roundWinner ? `${roundWinner.name} menang ronde` : "Ronde seri") :
      countdown > 0 ? `Mulai dalam ${Math.ceil(countdown / 1000)}` : "";
    if (message) {
      ctx.fillStyle = "#102019ee";
      ctx.fillRect(centerX - 350, height / 2 - 55, 700, 110);
      ctx.fillStyle = "#ddff89";
      ctx.font = "bold 48px system-ui";
      ctx.fillText(message, centerX, height / 2 + 16);
    }
  }

  resetRound();
  match.run(update, draw);
};
