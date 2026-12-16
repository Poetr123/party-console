function updateDodgeBotAI(
  bot,
  players,
  obstacles,
  powerups,
  map,
  delta
) {

  if (!bot) return;

  if (!bot.alive) return;

  if (!bot.isBot) return;

  if (!bot.ai) {

    bot.ai = {

      thinkTimer: 0,

      moveX: 0,
      moveY: 0,

      panic: false,

      targetPower:
        null,

      lastRandomTurn: 0,

      reactionDelay:
        dodgeRandomInt(
          DODGE_CONSTANTS
            .BOT_MIN_REACTION,
          DODGE_CONSTANTS
            .BOT_MAX_REACTION
        )

    };

  }

  bot.ai.thinkTimer +=
    delta;

  if (
    bot.ai.thinkTimer <
    bot.ai.reactionDelay
  ) {

    return;

  }

  bot.ai.thinkTimer = 0;

  let moveX = 0;
  let moveY = 0;

  const nearbyThreats =
    getNearbyDodgeThreats(
      bot,
      obstacles
    );

  if (
    nearbyThreats.length > 0
  ) {

    bot.ai.panic = true;

    nearbyThreats.forEach(
      threat => {

        const angle =
          dodgeAngle(
            threat.x,
            threat.y,
            bot.x,
            bot.y
          );

        moveX +=
          Math.cos(angle) *
          threat.priority;

        moveY +=
          Math.sin(angle) *
          threat.priority;

      }
    );

    const nearest =
      nearbyThreats[0];

    if (
      nearest &&
      nearest.priority > 2.4
    ) {

      tryBotDash(
        bot,
        moveX,
        moveY
      );

    }

  }

  else {

    bot.ai.panic =
      false;

    const targetPower =
      getNearestDodgePowerup(
        bot,
        powerups
      );

    if (targetPower) {

      const angle =
        dodgeAngle(
          bot.x,
          bot.y,
          targetPower.x,
          targetPower.y
        );

      moveX +=
        Math.cos(angle);

      moveY +=
        Math.sin(angle);

    }

    else {

      if (
        Math.random() > 0.72
      ) {

        moveX =
          dodgeRandom(-1, 1);

        moveY =
          dodgeRandom(-1, 1);

      }

      else {

        const centerAngle =
          dodgeAngle(
            bot.x,
            bot.y,
            map.width / 2,
            map.height / 2
          );

        moveX +=
          Math.cos(
            centerAngle +
              dodgeRandom(
                -1,
                1
              )
          ) * 0.5;

        moveY +=
          Math.sin(
            centerAngle +
              dodgeRandom(
                -1,
                1
              )
          ) * 0.5;

      }

    }

  }

  const avoid =
    getDodgeWallAvoidance(
      bot,
      map
    );

  moveX += avoid.x;
  moveY += avoid.y;

  const length =
    Math.sqrt(
      moveX * moveX +
      moveY * moveY
    );

  if (length > 0) {

    moveX /= length;
    moveY /= length;

  }

  if (
    Math.random() > 0.92
  ) {

    moveX +=
      dodgeRandom(
        -0.4,
        0.4
      );

    moveY +=
      dodgeRandom(
        -0.4,
        0.4
      );

  }

  bot.inputX = moveX;
  bot.inputY = moveY;

  tryBotHit(
    bot,
    players
  );

  tryBotPowerAttack(
    bot,
    players
  );

}

function getNearbyDodgeThreats(
  bot,
  obstacles
) {

  const threats = [];

  obstacles.forEach(
    obstacle => {
      if (obstacle.createdAt > performance.now()) return;

      if (
        obstacle.type ===
        "meteor"
      ) {

        const dist =
          dodgeDistance(
            bot.x,
            bot.y,
            obstacle.x,
            obstacle.y
          );

        const safeRadius =
          obstacle.radius +
          180;

        if (
          dist < safeRadius
        ) {

          threats.push({

            x: obstacle.x,
            y: obstacle.y,

            priority:
              obstacle.heavy
                ? 3.2
                : 1.8

          });

        }

      }

      if (
        obstacle.type ===
          "blackhole" &&
        !obstacle.warning
      ) {

        const dist =
          dodgeDistance(
            bot.x,
            bot.y,
            obstacle.x,
            obstacle.y
          );

        if (
          dist <
          obstacle.radius +
            120
        ) {

          threats.push({

            x: obstacle.x,
            y: obstacle.y,

            priority: 3.6

          });

        }

      }

      if (
        obstacle.type ===
          "laser" &&
        !obstacle.warning
      ) {

        const inside =
          bot.x >
            obstacle.x - 80 &&
          bot.x <
            obstacle.x +
              obstacle.w +
              80 &&
          bot.y >
            obstacle.y - 80 &&
          bot.y <
            obstacle.y +
              obstacle.h +
              80;

        if (inside) {

          threats.push({

            x:
              obstacle.x +
              obstacle.w / 2,

            y:
              obstacle.y +
              obstacle.h / 2,

            priority:
              obstacle.heavy
                ? 3.4
                : 2

          });

        }

      }

      if (
        obstacle.type ===
        "ball"
      ) {

        const dist =
          dodgeDistance(
            bot.x,
            bot.y,
            obstacle.x,
            obstacle.y
          );

        if (
          dist < 180
        ) {

          threats.push({

            x: obstacle.x,
            y: obstacle.y,

            priority: 1.5

          });

        }

      }

    }
  );

  return threats;

}

function getNearestDodgePowerup(
  bot,
  powerups
) {

  let nearest =
    null;

  let bestDist =
    Infinity;

  powerups.forEach(
    power => {

      const dist =
        dodgeDistance(
          bot.x,
          bot.y,
          power.x,
          power.y
        );

      if (
        dist < bestDist
      ) {

        bestDist =
          dist;

        nearest =
          power;

      }

    }
  );

  return nearest;

}

function getDodgeWallAvoidance(
  bot,
  map
) {

  const avoid = {

    x: 0,
    y: 0

  };

  const margin = 140;

  if (
    bot.x < margin
  ) {

    avoid.x += 1.2;

  }

  if (
    bot.x >
    map.width - margin
  ) {

    avoid.x -= 1.2;

  }

  if (
    bot.y < margin
  ) {

    avoid.y += 1.2;

  }

  if (
    bot.y >
    map.height - margin
  ) {

    avoid.y -= 1.2;

  }

  return avoid;

}

function tryBotDash(
  bot,
  moveX,
  moveY
) {

  if (
    bot.dashCooldown >
    0
  ) {

    return;

  }

  if (
    Math.random() > 0.74
  ) {

    return;

  }

  bot.wantDash =
    true;

  bot.dashDirectionX =
    moveX;

  bot.dashDirectionY =
    moveY;

}

function tryBotHit(
  bot,
  players
) {

  if (
    bot.hitCooldown >
    0
  ) {

    return;

  }

  let nearest =
    null;

  let bestDist =
    Infinity;

  players.forEach(
    target => {

      if (
        target.id ===
        bot.id
      ) return;

      if (!target.alive)
        return;

      const dist =
        dodgeDistance(
          bot.x,
          bot.y,
          target.x,
          target.y
        );

      if (
        dist < bestDist
      ) {

        bestDist =
          dist;

        nearest =
          target;

      }

    }
  );

  if (!nearest)
    return;

  if (
    bestDist <
      DODGE_CONSTANTS
        .HIT_RANGE &&
    Math.random() > 0.45
  ) {

    bot.wantHit =
      true;

  }

}

function tryBotPowerAttack(bot, players) {
  if (!bot.queuedPower) return;
  if (bot.queuedPower.id === "chain_dash" ||
    players.some((target) => target !== bot && target.alive && dodgeDistance(target.x, target.y, bot.x, bot.y) < 160)) {
    bot.wantHit = true;
  }
}

function resetDodgeBotAI(
  bot
) {

  bot.ai = null;

}
