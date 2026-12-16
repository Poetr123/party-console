// Loop pertandingan
window.createArcadeMatch = function createArcadeMatch(start, { width = 1800, height = 1000 } = {}) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.className = "arcade-canvas";
  canvas.style?.setProperty("--arena-ratio", width / height);
  document.getElementById("gameContainer").appendChild(canvas);
  const ctx = canvas.getContext("2d");
  const events = new AbortController();
  const match = {
    canvas, ctx, width, height,
    players: start.players,
    result: window.currentGameFinishData,
    listen(type, handler) {
      window.addEventListener(type, handler, { signal: events.signal });
    },
    finish(winner) {
      if (this.result) return;
      this.result = { matchId: start.matchId, winnerId: winner?.id, winnerName: winner?.name };
      window.socket.emit("game:finish", this.result);
    }
  };

  match.listen("party-game-update", ({ detail }) => {
    if (detail.matchId === start.matchId) match.players = detail.players;
  });
  match.listen("party-game-finish", ({ detail }) => {
    if (detail.matchId === start.matchId) match.result = detail;
  });

  match.run = (update, draw, cleanup = () => {}) => {
    const step = 1000 / 60;
    let previous = performance.now();
    let accumulated = 0;
    let frame;
    function loop(now) {
      accumulated += Math.min(100, now - previous);
      previous = now;
      while (accumulated >= step) {
        if (!match.result) update(step);
        accumulated -= step;
      }
      draw();
      frame = requestAnimationFrame(loop);
    }
    frame = requestAnimationFrame(loop);
    window.currentGameCleanup = () => {
      events.abort();
      cancelAnimationFrame(frame);
      cleanup();
    };
  };

  return match;
};

// Undian power-up
function createPowerDropCycle(catalog, spawn) {
  let deck;
  let delay;
  const randomTime = (min, max) => min + Math.random() * (max - min);
  function reset() {
    deck = [...catalog];
    delay = randomTime(1000, 3000);
  }
  reset();
  return {
    reset,
    update(delta) {
      if (!deck.length) return;
      delay -= delta;
      if (delay > 0) return;

      const index = Math.floor(Math.random() * deck.length);
      if (spawn(deck[index], randomTime(4000, 7000))) {
        deck.splice(index, 1);
        delay = randomTime(1000, 3000);
      } else delay = 180;
    }
  };
}

function skillTimerText(ms, fallback = "siap") {
  if (!(ms > 0)) return fallback;
  return (Math.ceil(ms / 100) / 10).toFixed(1) + "s";
}
