// Efek arena
const dodgeEffects = [];

function createExplosionEffect(x, y, radius, color) {
  dodgeEffects.push({ x, y, radius, color, age: 0, duration: 450 });
}

function createShockwaveEffect(x, y, radius, color) {
  createExplosionEffect(x, y, radius, color);
}

function createDamageTextEffect(x, y, damage) {
  dodgeEffects.push({ x, y, text: `−${damage}`, color: "#ff9f79", age: 0, duration: 700 });
}

function createHealTextEffect(x, y, hp) {
  dodgeEffects.push({ x, y, text: `+${hp}`, color: "#baff66", age: 0, duration: 700 });
}

function updateDodgeEffects(delta) {
  for (let i = dodgeEffects.length - 1; i >= 0; i--) {
    const effect = dodgeEffects[i];
    effect.age += delta;
    if (effect.age >= effect.duration) dodgeEffects.splice(i, 1);
  }
}

function renderDodgeEffects(ctx) {
  ctx.save();
  ctx.font = "bold 25px system-ui";
  ctx.textAlign = "center";
  for (const effect of dodgeEffects) {
    const progress = effect.age / effect.duration;
    ctx.globalAlpha = 1 - progress;
    ctx.strokeStyle = ctx.fillStyle = effect.color;
    if (effect.text) ctx.fillText(effect.text, effect.x, effect.y - progress * 32);
    else {
      ctx.beginPath();
      ctx.arc(effect.x, effect.y, effect.radius * (0.2 + progress * 0.8), 0, Math.PI * 2);
      ctx.lineWidth = 7 * (1 - progress);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function clearDodgeEffects() {
  dodgeEffects.length = 0;
}
