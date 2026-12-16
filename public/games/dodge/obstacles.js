const dodgeObstacles = [];

function spawnMeteorObstacle(
  map,
  heavy = false,
  delay = 0
) {

  const radius =
    heavy
      ? dodgeRandomInt(120, 180)
      : dodgeRandomInt(60, 110);

  const damage =
    heavy
      ? dodgeRandomInt(4, 8)
      : dodgeRandomInt(1, 4);

  const x =
    dodgeRandom(
      radius,
      map.width - radius
    );

  const y =
    dodgeRandom(
      radius,
      map.height - radius
    );

  dodgeObstacles.push({

    type: "meteor",

    warning: true,

    heavy: heavy,

    x: x,
    y: y,

    radius: radius,

    damage: damage,

    createdAt: performance.now() + delay,

    triggerAfter:
      heavy ? 1800 : 1200

  });

}

function spawnLaserObstacle(
  map,
  heavy = false
) {

  const vertical =
    Math.random() > 0.5;

  const size =
    heavy ? 220 : 120;

  const damage =
    heavy
      ? dodgeRandomInt(4, 8)
      : dodgeRandomInt(1, 4);

  dodgeObstacles.push({

    type: "laser",

    warning: true,

    heavy: heavy,

    vertical: vertical,

    x: vertical
      ? dodgeRandom(
          120,
          map.width - 120
        )
      : 0,

    y: vertical
      ? 0
      : dodgeRandom(
          120,
          map.height - 120
        ),

    w: vertical
      ? size
      : map.width,

    h: vertical
      ? map.height
      : size,

    damage: damage,

    createdAt:
      performance.now(),

    triggerAfter:
      heavy ? 1800 : 1100

  });

}

function spawnBlackHoleObstacle(
  map
) {

  const x =
    dodgeRandom(
      240,
      map.width - 240
    );

  const y =
    dodgeRandom(
      240,
      map.height - 240
    );

  dodgeObstacles.push({

    type: "blackhole",

    warning: true,

    heavy: true,

    x: x,
    y: y,

    radius: 200,

    damage:
      dodgeRandomInt(4, 8),

    createdAt:
      performance.now(),

    triggerAfter: 2200

  });
}

function spawnBounceBallObstacle(
  map
) {

  dodgeObstacles.push({

    type: "ball",

    warning: false,

    heavy: false,

    x:
      dodgeRandom(
        120,
        map.width - 120
      ),

    y:
      dodgeRandom(
        120,
        map.height - 120
      ),

    radius: 42,

    vx:
      dodgeRandom(-8, 8),

    vy:
      dodgeRandom(-8, 8),

    damage:
      dodgeRandomInt(1, 3)

  });

}

function spawnChaosRainObstacle(map) {
  for (let i = 0; i < 12; i++) {
    spawnMeteorObstacle(map, true, i * 180);
  }
}

function spawnArenaCrusherObstacle(
  map
) {
  dodgeObstacles.push({

    type: "crusher",

    warning: false,

    heavy: true,

    side:
      Math.random() > 0.5
        ? "left"
        : "top",

    progress: 0,

    damage:
      dodgeRandomInt(5, 8)

  });

}

function spawnRandomObstacle(
  map,
  wave = 1,
  announce = () => {}
) {

  const obstaclePool = [

    "meteor",
    "laser",
    "ball"

  ];

  if (wave >= 3) {

    obstaclePool.push(
      "blackhole"
    );

  }

  if (wave >= 3) {

    obstaclePool.push(
      "chaosRain"
    );

  }

  if (wave >= 4) {

    obstaclePool.push(
      "crusher"
    );

  }

  const selected =
    dodgePick(
      obstaclePool
    );

  if (
    selected ===
    "meteor"
  ) {

    spawnMeteorObstacle(
      map,
      Math.random() > 0.78
    );

  }

  if (
    selected ===
    "laser"
  ) {

    spawnLaserObstacle(
      map,
      Math.random() > 0.8
    );

  }

  if (
    selected ===
    "ball"
  ) {

    spawnBounceBallObstacle(
      map
    );

  }

  if (
    selected ===
    "blackhole"
  ) {

    announce("Pusaran muncul!");
    spawnBlackHoleObstacle(
      map
    );

  }

  if (
    selected ===
    "chaosRain"
  ) {

    announce("Hujan meteor!");
    spawnChaosRainObstacle(
      map
    );

  }

  if (
    selected ===
    "crusher"
  ) {

    announce("Dinding bergerak!");
    spawnArenaCrusherObstacle(
      map
    );

  }

}

function updateDodgeObstacles(
  delta,
  players,
  map
) {

  for (
    let i =
      dodgeObstacles.length - 1;
    i >= 0;
    i--
  ) {

    const obstacle =
      dodgeObstacles[i];

    if (
      obstacle.type ===
        "meteor" &&
      obstacle.warning
    ) {

      const elapsed =
        performance.now() -
        obstacle.createdAt;

      if (
        elapsed >=
        obstacle.triggerAfter
      ) {

        obstacle.warning =
          false;

        obstacle.life = 0;

        createExplosionEffect(
          obstacle.x,
          obstacle.y,
          obstacle.radius *
            1.8,
          obstacle.heavy
            ? "#ff3333"
            : "#ff8844"
        );

        triggerDodgeShake(
          obstacle.heavy
            ? 26
            : 12
        );

      }

    }

    if (
      obstacle.type ===
        "laser" &&
      obstacle.warning
    ) {

      const elapsed =
        performance.now() -
        obstacle.createdAt;

      if (
        elapsed >=
        obstacle.triggerAfter
      ) {

        obstacle.warning =
          false;

        obstacle.life = 0;

      }

    }

    if (
      obstacle.type ===
        "blackhole" &&
      obstacle.warning
    ) {

      const elapsed =
        performance.now() -
        obstacle.createdAt;

      if (
        elapsed >=
        obstacle.triggerAfter
      ) {

        obstacle.warning =
          false;

        obstacle.life = 0;

      }

    }

    if (
      obstacle.type ===
      "ball"
    ) {

      obstacle.x +=
        obstacle.vx;

      obstacle.y +=
        obstacle.vy;

      if (
        obstacle.x <
          obstacle.radius ||
        obstacle.x >
          map.width -
            obstacle.radius
      ) {

        obstacle.vx *= -1;

      }

      if (
        obstacle.y <
          obstacle.radius ||
        obstacle.y >
          map.height -
            obstacle.radius
      ) {

        obstacle.vy *= -1;

      }

    }

    if (
      obstacle.type ===
      "crusher"
    ) {

      obstacle.progress +=
        delta * 0.0004;

    }

    if (obstacle.type === "ball") {
      obstacle.life = (obstacle.life || 0) + delta;
      obstacle.x = dodgeClamp(obstacle.x, obstacle.radius, map.width - obstacle.radius);
      obstacle.y = dodgeClamp(obstacle.y, obstacle.radius, map.height - obstacle.radius);
    }
    if ((obstacle.type === "ball" && obstacle.life > 11000) ||
        (obstacle.type === "crusher" && obstacle.progress >= 1)) {
      dodgeObstacles.splice(i, 1);
      continue;
    }

    // Benturan dengan hazard

    players.forEach(
      player => {

        if (!player.alive)
          return;

        if (player.ghostMode)
          return;

        if (
          obstacle.type ===
            "meteor" &&
          !obstacle.warning
        ) {

          const dist =
            dodgeDistance(
              player.x,
              player.y,
              obstacle.x,
              obstacle.y
            );

          if (
            dist <
            obstacle.radius +
              30
          ) {

            damageDodgePlayer(
              player,
              obstacle.damage
            );

          }

        }

        if (
          obstacle.type ===
          "ball"
        ) {

          const dist =
            dodgeDistance(
              player.x,
              player.y,
              obstacle.x,
              obstacle.y
            );

          if (
            dist <
            obstacle.radius +
              30
          ) {

            damageDodgePlayer(
              player,
              obstacle.damage
            );

          }

        }

        if (
          obstacle.type ===
            "laser" &&
          !obstacle.warning
        ) {

          const hit =
            player.x >
              obstacle.x &&
            player.x <
              obstacle.x +
                obstacle.w &&
            player.y >
              obstacle.y &&
            player.y <
              obstacle.y +
                obstacle.h;

          if (hit) {

            damageDodgePlayer(
              player,
              obstacle.damage
            );

          }

        }

        if (obstacle.type === "crusher" && obstacle.progress > 0.2) {
          const horizontal = obstacle.side === "left";
          const coordinate = horizontal ? player.x : player.y;
          const limit = horizontal ? map.width : map.height;
          if (coordinate < crusherDepth(obstacle, limit)) damageDodgePlayer(player, obstacle.damage);
        }

        // Tarikan pusaran

        if (
          obstacle.type ===
            "blackhole" &&
          !obstacle.warning
        ) {

          const dist =
            dodgeDistance(
              player.x,
              player.y,
              obstacle.x,
              obstacle.y
            );

          if (
            dist <
            obstacle.radius
          ) {

            const angle =
              dodgeAngle(
                player.x,
                player.y,
                obstacle.x,
                obstacle.y
              );

            player.vx +=
              Math.cos(angle) *
              0.5;

            player.vy +=
              Math.sin(angle) *
              0.5;

            if (
              dist < 70
            ) {

              damageDodgePlayer(
                player,
                obstacle.damage
              );

            }

          }

        }

      }
    );

    if (
      obstacle.type ===
        "meteor" &&
      !obstacle.warning
    ) {

      obstacle.life +=
        delta;

      if (
        obstacle.life >
        260
      ) {

        dodgeObstacles.splice(
          i,
          1
        );

      }

    }

    if (
      obstacle.type ===
        "laser" &&
      !obstacle.warning
    ) {

      obstacle.life +=
        delta;

      if (
        obstacle.life >
        1200
      ) {

        dodgeObstacles.splice(
          i,
          1
        );

      }

    }

    if (
      obstacle.type ===
        "blackhole" &&
      !obstacle.warning
    ) {

      obstacle.life +=
        delta;

      if (
        obstacle.life >
        5000
      ) {

        dodgeObstacles.splice(
          i,
          1
        );

      }

    }

  }

}

function damageDodgePlayer(
  player,
  damage
) {

  if (!player.alive)
    return;

  if (
    player.invulnerableUntil &&
    performance.now() <
      player.invulnerableUntil
  ) {

    return;

  }

  player.hp -= damage;

  player.invulnerableUntil =
    performance.now() + 420;

  createDamageTextEffect(
    player.x,
    player.y - 40,
    damage
  );

  triggerDodgeShake(
    8
  );

  if (
    player.hp <= 0
  ) {

    player.hp = 0;

    player.alive =
      false;

    player.spectating =
      true;

    createExplosionEffect(
      player.x,
      player.y,
      180,
      "#ff4444"
    );

  }

}

function clearDodgeObstacles() {

  dodgeObstacles.length =
    0;

}

function crusherDepth(obstacle, limit) {
  return Math.max(0, obstacle.progress - 0.2) * limit * 0.65;
}
