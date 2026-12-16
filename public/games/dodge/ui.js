function createDodgeHUD(ctx) {
  let alert = "";
  let alertTime = 0;
  let roundBanner = "";

  function draw(state, result) {
    const { width, height } = ctx.canvas;
    ctx.save();
    const now = performance.now();
    ctx.fillStyle = "#0e211b";
    ctx.fillRect(0, 0, width, 136);
    ctx.fillStyle = "#efffc9";
    ctx.font = "bold 28px system-ui";
    ctx.fillText(`DODGE ARENA  /  ${state.map.name}`, 30, 42);
    ctx.fillStyle = "#b7cab7";
    ctx.font = "22px system-ui";
    const seconds = Math.max(0, Math.ceil(state.waveTimer / 1000));
    ctx.fillText(`Ronde ${state.round}/${DODGE_CONSTANTS.TOTAL_ROUNDS} · Wave ${Math.min(4, state.wave)} · ${seconds} dtk`, 30, 83);

    const start = Math.min(535, width * 0.3);
    const cardWidth = (width - start - 24) / 4;
    state.players.forEach((player, index) => {
      const x = start + cardWidth * index;
      ctx.globalAlpha = player.alive ? 1 : 0.52;
      ctx.fillStyle = "#264638";
      ctx.fillRect(x, 18, cardWidth - 10, 104);
      ctx.fillStyle = player.botColor;
      ctx.fillRect(x, 18, 5, 104);
      ctx.fillStyle = "#f5fce4";
      ctx.font = "bold 20px system-ui";
      ctx.fillText(player.name, x + 15, 46, cardWidth - 28);
      ctx.fillStyle = "#b7cab7";
      ctx.font = "18px system-ui";
      ctx.fillText(`${player.hp} HP · ${player.points} ronde`, x + 15, 70, cardWidth - 28);
      ctx.fillStyle = player.dashCooldown > 0 ? "#b7cab7" : "#d8ff7d";
      const dash = player.dashUntil > now ? "aktif " + skillTimerText(player.dashUntil - now) : skillTimerText(player.dashCooldown);
      const hit = player.hitUntil > now ? "aktif " + skillTimerText(player.hitUntil - now) : skillTimerText(player.hitCooldown);
      ctx.fillText(`A ${dash}  ·  B ${hit}`, x + 15, 92, cardWidth - 28);
      const power = [player.queuedDashPower, player.queuedPower, player.activePower, player.attackStatus].find((item) => item?.until > now);
      if (power) {
        ctx.fillStyle = power.color;
        const prefix = power === player.queuedDashPower ? "A " : power === player.queuedPower ? "B " : "";
        drawPowerIcon(ctx, power, x + 24, 111, 20);
        ctx.fillText(`${prefix}${power.name} · ${skillTimerText(power.until - now)}`, x + 39, 114, cardWidth - 52);
      }
    });

    ctx.globalAlpha = 1;
    const title = result ? (result.winnerName ? `${result.winnerName} menang!` : "Match seri") : roundBanner;
    if (title) {
      ctx.fillStyle = "#0e211bf3";
      ctx.fillRect(width / 2 - 420, height / 2 - 80, 840, 160);
      ctx.fillStyle = "#d8ff7d";
      ctx.font = "bold 58px system-ui";
      ctx.textAlign = "center";
      ctx.fillText(title, width / 2, height / 2 + 20, 790);
    } else if (alertTime > 0) {
      ctx.textAlign = "center";
      ctx.font = "bold 32px system-ui";
      ctx.fillStyle = "#ffe792";
      ctx.fillText(alert, width / 2, 165, width - 30);
    }
    ctx.restore();
  }

  return {
    draw,
    update(delta) { alertTime -= delta; },
    showAlert(message) { alert = message; alertTime = 1800; },
    showRoundResult(winner) { roundBanner = winner ? `${winner.name} menang ronde` : "Ronde seri"; },
    reset() { alert = ""; alertTime = 0; roundBanner = ""; }
  };
}
