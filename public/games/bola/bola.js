window.gameMounts.bola = function mountBolaRibut() {
  const start = window.currentGameStartData;
  const match = createArcadeMatch(start, { width: 1440, height: 810 });
  match.canvas.ariaLabel = "Bola Ribut, lapangan dan papan skor";
  const rules = window.BolaRules;
  const state = rules.create(start.players);
  const draw = window.BolaRender.create(match.ctx);
  const labels = new Map();
  let feedbackIn = 0, refreshIn = 0, lastPlayers;
  function syncPlayers() {
    if (lastPlayers === match.players) return;
    lastPlayers = match.players;
    rules.sync(state, lastPlayers);
  }
  function receive(data) {
    if (data.matchId === start.matchId && !match.result) {
      syncPlayers();
      const person = state.people.find((p) => p.id === data.playerId);
      if (person) person.stick = { x: data.x, y: data.y };
      rules.button(state, data.playerId, data.key, data.down, data.cancel);
    }
  }
  window.socket.on("football:button", receive);
  match.run((ms) => {
    syncPlayers();
    rules.step(state, ms / 1000);
    feedbackIn -= ms;
    refreshIn -= ms;
    if (feedbackIn <= 0) {
      feedbackIn = 65;
      for (const c of state.people) {
        if (!c.connected) continue;
        const controls = rules.controls(state, c);
        const key = JSON.stringify(controls);
        if (refreshIn > 0 && labels.get(c.id) === key) continue;
        labels.set(c.id, key);
        window.socket.emit("game:controls", { matchId: start.matchId, playerId: c.id, ...controls });
      }
      if (refreshIn <= 0) refreshIn = 1800;
    }
    if (state.phase === "fulltime" && state.phaseTime > 6) {
      const team = state.score[0] > state.score[1] ? 0 : 1;
      match.finish(state.score[0] === state.score[1] ? null : { name: window.BolaRoster.teams[team].name });
    }
  }, () => draw(state), () => window.socket.off("football:button", receive));
};
