window.gameMounts.dodge = function mountDodge() {
  const start = window.currentGameStartData;
  const map = getDodgeMapById(start.mapId);
  const hudHeight = 136;
  const match = createArcadeMatch(start, { width: map.width, height: map.height + hudHeight });
  const { ctx } = match;
  const hud = createDodgeHUD(ctx);
  const rules = DODGE_CONSTANTS;
  const state = { map, players: [], round: 1, wave: 1, waveTimer: rules.WAVE_DURATION };
  const bots = Array.from({ length: start.botCount }, (_, i) => ({
    id: `bot-${i}`, name: `Bot ${i + 1}`, isBot: true
  }));
  let roundBreak = 0;
  let hazardTimer;
  const drops = createPowerDropCycle(dodgePowerCatalog, (power, life) => spawnDodgePowerup(map, power, life));

  function startRound() {
    const previous = new Map(state.players.map((player) => [player.id, player]));
    state.players = [...match.players, ...bots].map((player, index) => {
      const last = previous.get(player.id);
      const spawn = map.spawns[index % map.spawns.length];
      return {
        id: player.id, name: player.name, isBot: !!player.isBot,
        ...spawn, safeX: spawn.x, safeY: spawn.y,
        alive: true, hp: rules.PLAYER_MAX_HP,
        points: last?.points || 0, totalWaves: last?.totalWaves || 0,
        botColor: BOT_COLORS[index % BOT_COLORS.length],
        inputX: 0, inputY: 0, vx: 0, vy: 0, facingX: index % 2 ? -1 : 1, facingY: 0,
        dashCooldown: 0, hitCooldown: 0, speedMultiplier: 1, sizeMultiplier: 1,
        seenA: player.input?.shootQueue || 0, seenB: player.input?.altQueue || 0
      };
    });
    clearDodgeObstacles();
    clearDodgePowerups();
    clearDodgeEffects();
    hud.reset();
    state.wave = 1;
    state.waveTimer = rules.WAVE_DURATION;
    hazardTimer = 2000;
    drops.reset();
    hud.showAlert(`RONDE ${state.round}`);
  }

  function move(player, axis, distance) {
    const edge = axis === "x" ? map.width : map.height;
    const radius = 28 * player.sizeMultiplier;
    const next = dodgeClamp(player[axis] + distance, radius, edge - radius);
    const x = axis === "x" ? next : player.x;
    const y = axis === "y" ? next : player.y;
    if (!touchesWall(x, y, radius) || player.ghostMode) player[axis] = next;
  }

  function touchesWall(x, y, radius) {
    return map.walls.some((wall) => {
      const dx = x - dodgeClamp(x, wall.x, wall.x + wall.w);
      const dy = y - dodgeClamp(y, wall.y, wall.y + wall.h);
      return dx * dx + dy * dy < radius * radius;
    });
  }

  function updatePlayer(player, input, delta, now) {
    player.dashCooldown = Math.max(0, player.dashCooldown - delta);
    player.hitCooldown = Math.max(0, player.hitCooldown - delta);
    const hadWallAccess = player.ghostMode || player.sizeMultiplier < 1;
    updateDodgePlayerPower(player, now);
    if (hadWallAccess && !player.ghostMode && player.sizeMultiplier === 1 && touchesWall(player.x, player.y, 28)) {
      player.x = player.safeX;
      player.y = player.safeY;
    }

    if (player.isBot) {
      updateDodgeBotAI(player, state.players, dodgeObstacles, dodgeSpawnedPowers, map, delta);
    } else {
      player.inputX = input.x || 0;
      player.inputY = input.y || 0;
      player.wantDash = input.shootQueue > player.seenA;
      player.wantHit = input.altQueue > player.seenB;
      player.seenA = input.shootQueue || 0;
      player.seenB = input.altQueue || 0;
    }

    const length = Math.hypot(player.inputX, player.inputY);
    if (length > 0.12) {
      const direction = player.reverseUntil > now ? -1 : 1;
      player.facingX = player.inputX / length * direction;
      player.facingY = player.inputY / length * direction;
    }

    player.stunned = player.stunUntil > now || player.freezeUntil > now;
    if (!player.stunned && player.wantDash && player.dashCooldown === 0) {
      if (player.queuedDashPower) {
        const power = player.queuedDashPower;
        player.activePower = { ...power, until: now + power.duration };
        player.queuedDashPower = null;
        updateDodgePlayerPower(player, now);
      }
      player.dashCooldown = player.activePower?.id === "chain_dash" ? 900 : rules.DASH_COOLDOWN;
      player.dashUntil = now + rules.DASH_DURATION;
      player.invulnerableUntil = player.dashUntil;
      player.dashX = player.facingX;
      player.dashY = player.facingY;
      createShockwaveEffect(player.x, player.y, 95, "#c5ff73");
    }
    if (!player.stunned && player.wantHit && player.hitCooldown === 0) {
      player.hitCooldown = rules.HIT_COOLDOWN;
      if (player.queuedPower) useDodgeAttackPower(player, state.players);
      else {
        player.hitUntil = now + 280;
        createShockwaveEffect(player.x, player.y, rules.HIT_RANGE, "#ffe783");
        for (const target of state.players) {
          if (target === player || !target.alive) continue;
          const distance = dodgeDistance(player.x, player.y, target.x, target.y);
          if (distance >= rules.HIT_RANGE) continue;
          const angle = dodgeAngle(player.x, player.y, target.x, target.y);
          target.vx += Math.cos(angle) * rules.HIT_FORCE;
          target.vy += Math.sin(angle) * rules.HIT_FORCE;
          damageDodgePlayer(target, 1);
        }
      }
    }
    player.wantDash = player.wantHit = false;
    player.dashing = player.dashUntil > now;
    const speed = player.stunned ? 0 : rules.PLAYER_SPEED * Math.min(1, length) * player.speedMultiplier;
    const walkingX = player.dashing ? player.dashX * rules.DASH_SPEED : player.facingX * speed;
    const walkingY = player.dashing ? player.dashY * rules.DASH_SPEED : player.facingY * speed;
    if (!touchesWall(player.x, player.y, 28)) {
      player.safeX = player.x;
      player.safeY = player.y;
    }
    move(player, "x", walkingX + player.vx);
    move(player, "y", walkingY + player.vy);
    player.vx *= 0.86;
    player.vy *= 0.86;
    collectDodgePowerup(player, now);
  }

  function update(delta) {
    const humans = new Map(match.players.map((player) => [player.id, player.input]));
    state.players = state.players.filter((player) => player.isBot || humans.has(player.id));
    updateDodgeEffects(delta);
    hud.update(delta);
    updateDodgeCameraShake();
    if (roundBreak > 0) {
      roundBreak -= delta;
      if (roundBreak > 0) return;
      if (state.round === rules.TOTAL_ROUNDS) {
        const [winner] = [...state.players].sort((a, b) => b.points - a.points || b.totalWaves - a.totalWaves);
        match.finish(winner);
      } else {
        state.round++;
        startRound();
      }
      return;
    }

    const now = performance.now();
    for (const player of state.players) {
      if (player.alive) updatePlayer(player, humans.get(player.id) || {}, delta, now);
    }
    updateDodgeObstacles(delta, state.players, map);
    updateDodgePowerups(delta, state.players);
    drops.update(delta);
    hazardTimer -= delta;
    state.waveTimer -= delta;
    if (hazardTimer <= 0) {
      const amount = Math.min(rules.MAX_OBSTACLE_COMBO, 1 + Math.floor(state.wave / 3));
      for (let i = 0; i < amount; i++) spawnRandomObstacle(map, state.wave, hud.showAlert);
      hazardTimer = Math.max(700, 2450 - state.wave * 160);
    }
    const survivors = state.players.filter((player) => player.alive);
    if (state.waveTimer <= 0) {
      survivors.forEach((player) => player.totalWaves++);
      state.waveTimer = rules.WAVE_DURATION;
      state.wave++;
      hud.showAlert(`WAVE ${state.wave}`);
    }
    // Batas waktu ronde
    if (survivors.length <= 1 || state.wave > 4) {
      const [winner] = survivors.sort((a, b) => b.hp - a.hp);
      if (winner) {
        winner.points++;
      }
      hud.showRoundResult(winner);
      roundBreak = 3800;
    }
  }

  function draw() {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, hudHeight, map.width, map.height);
    ctx.clip();
    ctx.translate(0, hudHeight);
    applyDodgeCameraShake(ctx);
    renderDodgeArena(ctx, map);
    renderDodgeWalls(ctx, map);
    dodgeSpawnedPowers.forEach((item) => renderDodgePowerup(ctx, item));
    dodgeObstacles.forEach((item) => renderDodgeObstacle(ctx, item, map));
    state.players.forEach((player) => renderDodgePlayer(ctx, player));
    renderDodgePowerZones(ctx);
    renderDodgeEffects(ctx);
    ctx.restore();
    hud.draw(state, match.result);
  }

  startRound();
  match.run(update, draw, () => {
    clearDodgeObstacles();
    clearDodgePowerups();
    clearDodgeEffects();
    hud.reset();
    dodgeCameraShake = 0;
  });
};
