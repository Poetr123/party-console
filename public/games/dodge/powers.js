const dodgePowerCatalog = window.partyPowers.dodge;

const dodgeSpawnedPowers = [];
const dodgePowerZones = [];

function spawnDodgePowerup(map, power = dodgePick(dodgePowerCatalog), life = dodgeRandomInt(4000, 7000)) {
  for (let i = 0; i < 24; i++) {
    const x = dodgeRandom(65, map.width - 65);
    const y = dodgeRandom(65, map.height - 65);
    if (map.walls.some((wall) =>
      x > wall.x - 45 && x < wall.x + wall.w + 45 && y > wall.y - 45 && y < wall.y + wall.h + 45
    )) continue;
    if (dodgeSpawnedPowers.some((other) => dodgeDistance(other.x, other.y, x, y) < 100)) continue;
    const drop = { ...power, x, y, radius: 28, life, maxLife: life };
    dodgeSpawnedPowers.push(drop);
    return drop;
  }
  return null;
}

function updateDodgePowerups(delta, players) {
  for (let i = dodgeSpawnedPowers.length - 1; i >= 0; i--) {
    const power = dodgeSpawnedPowers[i];
    power.life -= delta;
    if (power.life <= 0) dodgeSpawnedPowers.splice(i, 1);
  }
  for (let i = dodgePowerZones.length - 1; i >= 0; i--) {
    const zone = dodgePowerZones[i];
    zone.left -= delta;
    if (zone.left <= 0) {
      dodgePowerZones.splice(i, 1);
      continue;
    }
    for (const target of players) {
      if (!target.alive || target.id === zone.owner || zone.hit.has(target.id)) continue;
      const distance = dodgeDistance(target.x, target.y, zone.x, zone.y);
      if (distance > zone.radius) continue;
      const angle = dodgeAngle(zone.x, zone.y, target.x, target.y);
      const force = zone.id === "gravity_push" ? -0.65 : 19;
      target.vx += Math.cos(angle) * force;
      target.vy += Math.sin(angle) * force;
      if (zone.id === "gravity_push") continue;
      zone.hit.add(target.id);
      if (zone.id === "trap_mine") {
        damageDodgePlayer(target, 3);
        createExplosionEffect(zone.x, zone.y, zone.radius, zone.color);
        dodgePowerZones.splice(i, 1);
        break;
      }
    }
  }
}

function updateDodgePlayerPower(player, now) {
  if (player.activePower?.until <= now) player.activePower = null;
  if (player.queuedPower?.until <= now) player.queuedPower = null;
  if (player.queuedDashPower?.until <= now) player.queuedDashPower = null;
  const id = player.activePower?.id;
  player.speedMultiplier = id === "speed_boost" ? 1.5 : 1;
  player.sizeMultiplier = id === "tiny_body" ? 0.65 : 1;
  player.ghostMode = id === "ghost_mode";
}

function useDodgeAttackPower(player, players) {
  const power = player.queuedPower;
  if (!power) return;
  player.queuedPower = null;
  const now = performance.now();
  if (power.id === "freeze_pulse" || power.id === "reverse_control") {
    createShockwaveEffect(player.x, player.y, 250, power.color);
    for (const target of players) {
      if (target === player || !target.alive || dodgeDistance(target.x, target.y, player.x, player.y) > 250) continue;
      const key = power.id === "freeze_pulse" ? "freezeUntil" : "reverseUntil";
      target[key] = now + power.duration;
    }
    player.attackStatus = { ...power, until: now + power.duration };
  } else if (power.id === "chain_dash") {
    player.activePower = { ...power, until: now + power.duration };
    player.dashCooldown = 0;
  } else {
    const radius = power.id === "trap_mine" ? 95 : 230;
    dodgePowerZones.push({ ...power, x: player.x, y: player.y, radius, owner: player.id, left: power.duration, hit: new Set() });
    player.attackStatus = { ...power, until: now + power.duration };
  }
}

function collectDodgePowerup(player, now) {
  const index = dodgeSpawnedPowers.findIndex((power) =>
    dodgeDistance(player.x, player.y, power.x, power.y) <= power.radius + 24
  );
  if (index < 0) return;
  const [power] = dodgeSpawnedPowers.splice(index, 1);
  if (power.type === "heal") {
    const heal = Math.min(3, DODGE_CONSTANTS.PLAYER_MAX_HP - player.hp);
    player.hp += heal;
    createHealTextEffect(player.x, player.y - 40, heal);
  } else if (power.type === "attack") {
    player.queuedPower = { ...power, until: now + 7000 };
    player.hitCooldown = 0;
  } else {
    player.queuedDashPower = { ...power, until: now + 7000 };
    player.dashCooldown = 0;
  }
}

function renderDodgePowerZones(ctx) {
  ctx.save();
  ctx.lineWidth = 5;
  for (const zone of dodgePowerZones) {
    ctx.strokeStyle = zone.color;
    ctx.globalAlpha = 0.35 + (zone.left / zone.duration) * 0.55;
    ctx.beginPath();
    ctx.arc(zone.x, zone.y, zone.radius, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function clearDodgePowerups() {
  dodgeSpawnedPowers.length = 0;
  dodgePowerZones.length = 0;
}
