const DODGE_CONSTANTS = {

  ARENA_WIDTH: 1800,
  ARENA_HEIGHT: 1000,

  TARGET_FPS: 60,

  PLAYER_SIZE: 64,
  PLAYER_SPEED: 5.2,
  PLAYER_MAX_HP: 10,

  DASH_SPEED: 17,
  DASH_DURATION: 180,
  DASH_COOLDOWN: 10000,

  HIT_RANGE: 110,
  HIT_FORCE: 8,
  HIT_COOLDOWN: 10000,

  STUN_DURATION: 1200,

  TOTAL_ROUNDS: 5,

  WAVE_DURATION: 20000,
  WAVE_TRANSITION: 5000,

  MAX_OBSTACLE_COMBO: 4,




  BOT_MIN_REACTION: 180,
  BOT_MAX_REACTION: 450,

  WARNING_ALPHA: 0.28,
  EXPLOSION_DURATION: 700,

  MAX_WAVE_SPEED_MULTIPLIER: 2.8,

  COLORS: {

    BACKGROUND: "#0f1117",
    GRID: "rgba(255,255,255,0.04)",

    PLAYER: "#ffffff",

    DAMAGE: "#ff5a5a",
    HEAL: "#44ff99",

    WARNING: "rgba(255,80,80,0.35)",
    HEAVY_WARNING: "rgba(255,0,0,0.45)",

    POWERUP: "#ffd84d",

    TEXT: "#ffffff",
    SUBTEXT: "#bbbbbb"

  }

};

const BOT_COLORS = [

  "#4da6ff",
  "#ff5ad1",
  "#4dff88",
  "#ffd84d",
  "#ff7a4d",
  "#a86cff",
  "#ff4d4d"

];

const OBSTACLE_IDS = [

  "meteor",
  "laser_sweep",
  "bounce_ball",
  "spike_line",
  "fire_zone",

  "push_wave",
  "rotating_beam",
  "mine_circle",
  "collapse_tile",
  "dash_drone",

  "giant_meteor",
  "death_laser",
  "black_hole",
  "chaos_rain",
  "arena_crusher"

];

const HEAVY_OBSTACLE_IDS = [

  "giant_meteor",
  "death_laser",
  "black_hole",
  "chaos_rain",
  "arena_crusher"

];

function dodgeRandom(min, max) {

  return Math.random() * (max - min) + min;

}

function dodgeRandomInt(min, max) {

  return Math.floor(
    dodgeRandom(min, max + 1)
  );

}

function dodgeClamp(value, min, max) {

  return Math.max(
    min,
    Math.min(max, value)
  );

}

function dodgeDistance(x1, y1, x2, y2) {

  const dx = x2 - x1;
  const dy = y2 - y1;

  return Math.sqrt(dx * dx + dy * dy);

}

function dodgeAngle(x1, y1, x2, y2) {

  return Math.atan2(
    y2 - y1,
    x2 - x1
  );

}

function dodgePick(array) {

  return array[
    Math.floor(
      Math.random() * array.length
    )
  ];

}
