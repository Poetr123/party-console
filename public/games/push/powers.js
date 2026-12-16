const pushPowerCatalog = window.partyPowers.push;

function drawPushDrop(ctx, drop) {
  drawPowerIcon(ctx, drop, drop.x, drop.y, 47);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f7ffdc";
  ctx.font = "bold 17px system-ui";
  ctx.fillText(drop.name, drop.x, drop.y + 42);
  ctx.restore();
}


function armPushPower(player, power, now) {
  if (!power.duration) {
    player.dashReady = player.shieldReady = now;
    return;
  }
  player.queuedPower = { ...power, until: now + 7000 };
  if (power.trigger === "A") player.dashReady = now;
  else player.shieldReady = now;
}

function activatePushPower(player, button, now) {
  const power = player.queuedPower;
  if (!power || power.until <= now || power.trigger !== button) return;
  player.power = { ...power, until: now + power.duration };
  player.queuedPower = null;
}
