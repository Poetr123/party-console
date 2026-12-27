const socket = io();

window.socket = socket;
window.currentGameStartData = null;
window.currentGameFinishData = null;

let activeSessionKey = null;
let winnerFallbackTimer = null;
let activeGameId = null;
let catalog = [];
let primaryScreen = false;

const screenRoot =
  document.getElementById("screen");

const headerRoot =
  document.getElementById("header");

socket.on("connect", () => socket.emit("device:register", { type: "screen" }));
socket.on("disconnect", () => {
  primaryScreen = false;
  leaveGame();
  document.getElementById("connectionStatus").textContent = "Menyambung kembali…";
});

function sessionKeyOf(gameId, matchId, mapId) {
  return `${gameId || "none"}:${matchId || "none"}:${mapId || "none"}`;
}

function enterGameMode() {
  document.body.classList.add("game-mode");
}

function leaveGameMode() {
  document.body.classList.remove("game-mode");
}

function clearWinnerFallback() {
  if (winnerFallbackTimer) {
    clearTimeout(winnerFallbackTimer);
    winnerFallbackTimer = null;
  }
}

function setHeaderVisible(visible) {
  if (headerRoot) {
    headerRoot.style.display = visible ? "block" : "none";
  }
}

function setLobbyVisible(visible) {
  const lobbySection =
    document.getElementById("lobbySection");

  if (lobbySection) {
    lobbySection.style.display = visible ? "grid" : "none";
  }
}

function setGameVisible(visible) {
  const gameContainer =
    document.getElementById("gameContainer");

  if (gameContainer) {
    gameContainer.style.display = visible ? "block" : "none";
  }
}

function setSetupVisible(visible) {
  if (!visible) clearGameGuide(document.getElementById("setupBody"));
  const setupOverlay =
    document.getElementById("setupOverlay");

  if (setupOverlay) {
    setupOverlay.style.display = visible ? "flex" : "none";
  }
}

function setGameLayout(isGame) {
  if (screenRoot) {
    screenRoot.style.padding = isGame ? "0" : "";
  }

  if (isGame) {
    enterGameMode();
  } else {
    leaveGameMode();
  }

  setHeaderVisible(!isGame);
  setLobbyVisible(!isGame);
  setSetupVisible(false);
  setGameVisible(isGame);
}

function renderLobby(data) {
  const gameRow =
    document.getElementById("gameRow");

  const selectedGameIndex =
    data.selectedGameIndex || 0;

  document.getElementById("playerCount").textContent = `${data.players.length} / 4`;

  for (let i = 0; i < 4; i++) {
    const slot =
      document.getElementById(`slot-${i}`);

    if (!slot) continue;

    slot.className = "player-slot";

    const player = data.players[i];

    if (!player) {
      slot.textContent = "Slot kosong";
      slot.classList.add("empty");
      continue;
    }

    const name = document.createElement("span");
    name.textContent = player.name + (player.id === data.hostId ? " · Host" : "");
    const ready = document.createElement("span");
    ready.className = player.isReady ? "ready" : "not-ready";
    ready.textContent = player.isReady ? "Siap" : "Belum siap";
    slot.replaceChildren(name, ready);
  }

  if (data.games && gameRow) {
    gameRow.innerHTML = "";

    data.games.forEach((game, index) => {
      const card = document.createElement("div");
      card.className = "game-card";

      if (index === selectedGameIndex) {
        card.classList.add("game-selected");
      }

      card.dataset.game = game.id;
      const art = createGamePreview(game);
      const title = document.createElement("h3");
      title.textContent = game.name;
      const summary = document.createElement("p");
      summary.textContent = game.description;
      card.append(art, title, summary);
      if (index === selectedGameIndex) card.setAttribute("aria-current", "true");
      gameRow.appendChild(card);
    });
  }
}

function renderSetupOverlay(data) {
  const setup = data.setup || {};
  const phase = data.phase || "lobby";

  const setupOverlay =
    document.getElementById("setupOverlay");

  const setupTitle =
    document.getElementById("setupTitle");

  const setupSubtitle =
    document.getElementById("setupSubtitle");

  const setupBody =
    document.getElementById("setupBody");

  const setupHint =
    document.getElementById("setupHint");

  if (
    !setupOverlay ||
    !setupTitle ||
    !setupSubtitle ||
    !setupBody ||
    !setupHint
  ) return;

  setupOverlay.classList.toggle("show-guide", phase === "guide");
  if (phase === "guide") {
    const game = data.games.find((entry) => entry.id === setup.gameId);
    if (!game || !data.guide) return;
    setSetupVisible(true);
    setupTitle.textContent = `Cara bermain · ${game.name}`;
    setupSubtitle.textContent = "";
    renderGameGuide(setupBody, game, data.guide.page);
    const pages = game.guidePages?.length;
    const navigation = pages > 1 ? `Joystick kiri/kanan · Halaman ${data.guide.page + 1}/${pages} · ` : "";
    setupHint.textContent = `${navigation}A lanjut · ${data.guide.votes.length}/${data.guide.required} pemain · B kembali`;
    return;
  }

  clearGameGuide(setupBody);
  if (phase === "lobby" || phase === "inGame") {
    setSetupVisible(false);
    return;
  }

  if (phase === "botCount") {
    setSetupVisible(true);

    setupTitle.innerText = "Pilih jumlah bot";
    setupSubtitle.innerText = "Joystick kiri/kanan · Atur jumlah";
    setupHint.textContent = "A lanjut · B kembali";

    const botCount = Number(setup.botCount || 0);

    setupBody.innerHTML = `
      <div class="bot-counter">
        <div class="bot-count-number">${botCount}</div>
      </div>
    `;

    return;
  }

  if (phase === "mapSelect") {
    setSetupVisible(true);

    const choices = setup.mapChoices || [];
    const selectedMap = choices[setup.mapIndex] || choices[0];
    if (!selectedMap) return;

    setupTitle.textContent = "Pilih arena";
    setupSubtitle.textContent = choices.length > 1 ? "Joystick atas/bawah · Pilih arena" : "";
    setupHint.textContent = "A mulai · B kembali · Semua pemain harus siap";
    const miniMap = selectedMap.random ? null : selectedMap;
    const mapWidth = miniMap?.width || miniMap?.worldWidth || 1800;
    const mapHeight = miniMap?.height || miniMap?.worldHeight || 1000;

    setupBody.innerHTML = `
      <div class="map-preview-wrap">
        <div class="map-preview-card">
          <div class="map-preview-title">${selectedMap.name || "Map"}</div>
          <div class="map-preview-desc">${selectedMap.description || ""}</div>

          <div class="map-mini" style="aspect-ratio: ${mapWidth} / ${mapHeight}" data-shape="${miniMap?.shape || ""}" data-map="${selectedMap.id}">
            ${
              miniMap
                ? `
                  ${(miniMap.obstacles || miniMap.walls || []).map((o) => {
                    const left = (o.x / mapWidth) * 100;
                    const top = (o.y / mapHeight) * 100;
                    const width = (o.w / mapWidth) * 100;
                    const height = (o.h / mapHeight) * 100;

                    return `
                      <div
                        class="map-mini-obstacle"
                        style="
                          left:${left}%;
                          top:${top}%;
                          width:${width}%;
                          height:${height}%;
                        ">
                      </div>
                    `;
                  }).join("")}

                  ${(miniMap.spawns || []).map((s) => {
                    const left = (s.x / mapWidth) * 100;
                    const top = (s.y / mapHeight) * 100;

                    return `
                      <div
                        class="map-mini-spawn"
                        style="
                          left:${left}%;
                          top:${top}%;
                        ">
                      </div>
                    `;
                  }).join("")}
                `
                : `
                  <div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font-size:22px;font-weight:bold;letter-spacing:1px;">
                    ARENA ACAK
                  </div>
                `
            }
          </div>
        </div>

        <div class="map-list-row">
          ${choices.map((m, index) => `
            <div class="map-chip ${index === (setup.mapIndex || 0) ? "selected" : ""}">
              ${m.name}
            </div>
          `).join("")}
        </div>
      </div>
    `;

    if (setup.gameId === "train" && miniMap) {
      renderTrainRoutePreview(setupBody.querySelector(".map-mini"), miniMap);
    }

    return;
  }

  setSetupVisible(false);
}

socket.on("connect", async () => {
  const status = document.getElementById("inviteStatus");
  try {
    const response = await fetch("/room-invite");
    if (!response.ok) throw new Error("Undangan tidak tersedia");
    const { url, qr } = await response.json();
    const link = document.getElementById("controllerLink");
    const manual = document.getElementById("manualInvite");
    link.href = url;
    link.textContent = url;
    manual.hidden = false;

    const image = document.getElementById("roomQr");
    image.hidden = !qr;
    if (qr) image.src = qr;
    else manual.open = true;
    status.textContent = qr ? "" : "QR belum tersedia.";
  } catch {
    status.textContent = "Undangan belum tersedia. Muat ulang layar untuk mencoba lagi.";
  }
});

socket.on("lobby:update", (data) => {
  primaryScreen = data.screenId === socket.id;
  document.getElementById("connectionStatus").textContent = primaryScreen ? "Jaringan lokal" : "Layar pendamping";
  catalog = data.games;
  renderLobby(data);
  renderSetupOverlay(data);

  const inSetup =
    data.phase === "guide" ||
    data.phase === "botCount" ||
    data.phase === "mapSelect";

  const inGame =
    primaryScreen && data.phase === "inGame" &&
    !!data.currentGameId;

  if (inSetup) {
    setHeaderVisible(true);
    setLobbyVisible(true);
    setGameVisible(false);
    leaveGameMode();
    return;
  }

  if (inGame) {
    enterGame(
      data.currentGameId,
      data.players,
      data.currentGameBotCount || 0,
      data.currentGameMatchId || null,
      data.currentGameMapId || null
    );
    return;
  }

  if (activeSessionKey && data.phase === "lobby") {
    leaveGame();
    return;
  }

  setHeaderVisible(true);
  setLobbyVisible(true);
  setGameVisible(false);
  setSetupVisible(false);
  leaveGameMode();
});

socket.on("popup:message", (message) => {
  const notice = document.getElementById("notice");
  notice.textContent = message;
  setTimeout(() => { if (notice.textContent === message) notice.textContent = ""; }, 3500);
});

socket.on("game:start", (data) => {
  enterGame(
    data.gameId,
    data.players,
    data.botCount || 0,
    data.matchId || null,
    data.mapId || null
  );
});

function enterGame(gameId, players, botCount = 0, matchId = null, mapId = null) {
  if (!gameId || !primaryScreen) return;

  const normalizedPlayers = Array.isArray(players) ? players : [];
  const nextSessionKey = sessionKeyOf(gameId, matchId, mapId);

  window.currentGameStartData = {
    gameId: gameId,
    matchId: matchId,
    mapId: mapId,
    players: normalizedPlayers,
    botCount: Number(botCount) || 0
  };

  const shouldReload = activeSessionKey !== nextSessionKey;
  if (shouldReload) window.currentGameFinishData = null;

  activeGameId = gameId;
  activeSessionKey = nextSessionKey;

  setGameLayout(true);

  if (shouldReload && window.GameLoader) {
    window.GameLoader.loadGame(catalog.find((game) => game.id === gameId));
  }

  window.dispatchEvent(
    new CustomEvent("party-game-update", {
      detail: {
        gameId: gameId,
        matchId: matchId,
        mapId: mapId,
        players: normalizedPlayers,
        botCount: Number(botCount) || 0
      }
    })
  );
}

function leaveGame() {
  activeGameId = null;
  activeSessionKey = null;
  window.currentGameStartData = null;
  window.currentGameFinishData = null;

  clearWinnerFallback();
  leaveGameMode();

  if (window.GameLoader) {
    window.GameLoader.unloadGame();
  }

  setHeaderVisible(true);
  setLobbyVisible(true);
  setSetupVisible(false);
  setGameVisible(false);

  if (screenRoot) {
    screenRoot.style.padding = "";
  }
}

socket.on("game:update", (data) => {
  if (!data || !activeSessionKey || data.matchId !== window.currentGameStartData?.matchId) return;

  const currentId =
    window.currentGameStartData
      ? window.currentGameStartData.gameId
      : activeGameId;

  if (currentId && data.gameId !== currentId) return;

  window.currentGameStartData = {
    gameId: data.gameId,
    matchId: data.matchId || window.currentGameStartData?.matchId || null,
    mapId: data.mapId || window.currentGameStartData?.mapId || null,
    players: Array.isArray(data.players) ? data.players : [],
    botCount: Number(data.botCount) || window.currentGameStartData?.botCount || 0
  };

  window.dispatchEvent(
    new CustomEvent("party-game-update", {
      detail: {
        gameId: data.gameId,
        matchId: data.matchId || null,
        mapId: data.mapId || null,
        players: Array.isArray(data.players) ? data.players : [],
        botCount: Number(data.botCount) || window.currentGameStartData?.botCount || 0
      }
    })
  );
});

socket.on("game:finish", (data) => {
  if (!activeSessionKey || data?.matchId !== window.currentGameStartData?.matchId) return;
  window.currentGameFinishData = {
    reason: data?.reason || "winner",
    matchId: data?.matchId || window.currentGameStartData?.matchId || null,
    winnerId: data?.winnerId || null,
    winnerName: data?.winnerName || null
  };

  window.dispatchEvent(
    new CustomEvent("party-game-finish", {
      detail: window.currentGameFinishData
    })
  );

  clearWinnerFallback();

  winnerFallbackTimer = setTimeout(() => {
    if (activeSessionKey) {
      leaveGame();
    }
  }, 5600);
});

socket.on("game:end", () => {
  clearWinnerFallback();
  leaveGame();
});
