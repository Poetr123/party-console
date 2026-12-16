let dodgeCameraShake = 0;

function updateDodgeCameraShake() {

  if (dodgeCameraShake > 0) {

    dodgeCameraShake *= 0.9;

    if (dodgeCameraShake < 0.2) {

      dodgeCameraShake = 0;

    }

  }

}

function triggerDodgeShake(
  power = 10
) {

  dodgeCameraShake =
    Math.max(
      dodgeCameraShake,
      power
    );

}

function renderDodgeArena(
  ctx,
  map
) {

  if (!map) return;

  ctx.fillStyle =
    map.background;

  ctx.fillRect(
    0,
    0,
    map.width,
    map.height
  );

  ctx.strokeStyle =
    map.gridColor;

  ctx.lineWidth = 1;

  const gridSize = 60;

  for (
    let x = 0;
    x <= map.width;
    x += gridSize
  ) {

    ctx.beginPath();

    ctx.moveTo(x, 0);

    ctx.lineTo(
      x,
      map.height
    );

    ctx.stroke();

  }

  for (
    let y = 0;
    y <= map.height;
    y += gridSize
  ) {

    ctx.beginPath();

    ctx.moveTo(0, y);

    ctx.lineTo(
      map.width,
      y
    );

    ctx.stroke();

  }

  ctx.strokeStyle =
    map.borderColor;

  ctx.lineWidth = 8;

  ctx.strokeRect(
    0,
    0,
    map.width,
    map.height
  );

}

function renderDodgeWalls(
  ctx,
  map
) {

  if (!map) return;

  if (!map.walls) return;

  map.walls.forEach(
    wall => {

      ctx.fillStyle =
        map.obstacleTheme;

      ctx.fillRect(
        wall.x,
        wall.y,
        wall.w,
        wall.h
      );

      ctx.strokeStyle = "#17281d";

      ctx.lineWidth = 3;

      ctx.strokeRect(
        wall.x,
        wall.y,
        wall.w,
        wall.h
      );

    }
  );

}

function renderDodgePlayer(ctx, player) {
  if (!player.alive) return;
  const scale = player.sizeMultiplier;
  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.globalAlpha = player.ghostMode ? 0.55 : 1;

  ctx.fillStyle = "#091b16aa";
  ctx.beginPath();
  ctx.ellipse(0, 24, 35 * scale, 12 * scale, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.scale(scale, scale);
  if (player.dashing) {
    ctx.strokeStyle = "#d5ff7e";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 43, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = player.botColor;
  ctx.beginPath();
  ctx.roundRect(-30, -30, 60, 60, player.isBot ? 12 : 24);
  ctx.fill();
  ctx.strokeStyle = "#13282a";
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = "#13282a";
  const eyeX = player.facingX * 6;
  const eyeY = player.facingY * 7;
  for (const x of [-11, 9]) ctx.fillRect(x + eyeX, -6 + eyeY, 5, player.stunned ? 4 : 12);

  if (player.isBot) {
    ctx.strokeStyle = "#eaffcf";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -27);
    ctx.lineTo(7, -42);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#faffcc";
    ctx.beginPath();
    ctx.ellipse(0, -29, 11, 5, -0.65, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  ctx.fillStyle = "#12241b";
  ctx.fillRect(-29, -49, 58, 6);
  ctx.fillStyle = "#e3ff85";
  ctx.fillRect(-29, -49, 58 * player.hp / DODGE_CONSTANTS.PLAYER_MAX_HP, 6);
  ctx.fillStyle = "#f4ffe8";
  ctx.font = "bold 20px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(player.name, 0, 61, 190);
  ctx.restore();
}

function renderDodgePowerup(ctx, power) {
  if (!power) return;
  drawPowerIcon(ctx, power, power.x, power.y, 49);
  ctx.fillStyle = "#f3ffdc";
  ctx.font = "bold 16px system-ui";
  ctx.textAlign = "center";
  ctx.fillText(power.name, power.x, power.y + 42);
}

function renderDodgeObstacle(
  ctx,
  obstacle,
  map
) {

  if (!obstacle || obstacle.createdAt > performance.now()) return;

  if (
    obstacle.warning
  ) {

    ctx.save();

    ctx.globalAlpha =
      0.32;

    ctx.fillStyle =
      obstacle.heavy
        ? "rgba(255,0,0,0.45)"
        : "rgba(255,120,120,0.28)";

    ctx.beginPath();

    ctx.arc(
      obstacle.x,
      obstacle.y,
      obstacle.radius,
      0,
      Math.PI * 2
    );

    ctx.fill();

    ctx.restore();

    return;

  }

  if (
    obstacle.type ===
    "meteor"
  ) {

    ctx.beginPath();

    ctx.arc(
      obstacle.x,
      obstacle.y,
      obstacle.radius,
      0,
      Math.PI * 2
    );

    ctx.fillStyle =
      obstacle.heavy
        ? "#ff4444"
        : "#ff8844";

    ctx.fill();

  }

  if (
    obstacle.type ===
    "laser"
  ) {

    ctx.fillStyle =
      obstacle.heavy
        ? "#ff3333"
        : "#ff6666";

    ctx.fillRect(
      obstacle.x,
      obstacle.y,
      obstacle.w,
      obstacle.h
    );

  }

  if (
    obstacle.type ===
    "blackhole"
  ) {

    const pulse =
      Math.sin(
        Date.now() * 0.01
      ) * 10;

    ctx.beginPath();

    ctx.arc(
      obstacle.x,
      obstacle.y,
      obstacle.radius +
        pulse,
      0,
      Math.PI * 2
    );

    ctx.fillStyle =
      "#2fc994";

    ctx.fill();

  }

  if (obstacle.type === "crusher") {
    const horizontal = obstacle.side === "left";
    const limit = horizontal ? map.width : map.height;
    const depth = crusherDepth(obstacle, limit);
    ctx.fillStyle = "#e76e4388";
    ctx.fillRect(0, 0, horizontal ? Math.max(depth, 20) : map.width,
      horizontal ? map.height : Math.max(depth, 20));
  }

  if (
    obstacle.type ===
    "ball"
  ) {

    ctx.beginPath();

    ctx.arc(
      obstacle.x,
      obstacle.y,
      obstacle.radius,
      0,
      Math.PI * 2
    );

    ctx.fillStyle =
      "#4da6ff";

    ctx.fill();

  }

}

function applyDodgeCameraShake(
  ctx
) {

  if (
    dodgeCameraShake <= 0
  ) return;

  const offsetX =
    (Math.random() - 0.5) *
    dodgeCameraShake;

  const offsetY =
    (Math.random() - 0.5) *
    dodgeCameraShake;

  ctx.translate(
    offsetX,
    offsetY
  );

}

