window.gameMounts.train = function mountTrain() {
  const start = window.currentGameStartData;
  const match = createArcadeMatch(start, { width: 1440, height: 800 });
  const state = trainRules.create(start.mapId, match.players, start.botCount);
  const draw = createTrainRenderer(match.ctx);
  const labels = new Map();
  let lastFeedback = -Infinity;
  let resultSent = false;

  function update(delta) {
    if (resultSent) return;
    trainRules.step(state, delta / 1000, match.players);
    const refresh = state.time - lastFeedback >= 2;
    if (refresh) lastFeedback = state.time;
    for (const player of state.players) {
      const controls = trainRules.controls(state, player);
      const key = JSON.stringify(controls);
      if (!refresh && labels.get(player.id) === key) continue;
      labels.set(player.id, key);
      window.socket.emit("game:controls", { matchId: start.matchId, playerId: player.id, ...controls });
    }
    if (state.result) {
      resultSent = true;
      window.socket.emit("game:finish", {
        matchId: start.matchId,
        reason: state.result.success ? "team_delivery" : "no_winner",
        winnerName: state.result.success ? "Tim Kereta" : null
      });
    }
  }
  function receiveTask(data) {
    if (data.matchId === start.matchId) trainRules.submitTask(state, data.playerId, data);
  }
  window.socket.on("train:task-input", receiveTask);
  match.run(update, () => draw(state), () => window.socket.off("train:task-input", receiveTask));
};
