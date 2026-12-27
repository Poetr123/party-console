const os = require("node:os");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const express = require("express");
const http = require("node:http");
const { Server } = require("socket.io");
const QRCode = require("qrcode");
const games = require("./games");
const powers = require("./public/shared/powerups");

const app = express();
const server = http.createServer(app);
const io = new Server(server, { pingInterval: 6000, pingTimeout: 6000 });
const PORT = Number(process.env.PORT || 0);

function getLocalIPs() {
  const addresses = Object.values(os.networkInterfaces()).flat()
    .filter((net) => net && net.family === "IPv4" && !net.internal);
  // Prioritas IP jaringan lokal
  const priority = (ip) => ip.startsWith("192.168.") ? 0 : ip.startsWith("10.") ? 1 : 2;
  return [...new Set(addresses.map((net) => net.address))]
    .sort((a, b) => priority(a) - priority(b));
}

const mobileAgent = /Android|iPhone|iPad|iPod|Mobile|Tablet|Silk|Kindle|PlayBook|BlackBerry|HarmonyOS|Smart[- ]?TV|HbbTV|Tizen|Web[O0]S|PlayStation|Xbox|Nintendo/i;

app.get("/", (req, res) => {
  res.vary("User-Agent");
  res.vary("Sec-CH-UA-Mobile");
  const isController = req.get("Sec-CH-UA-Mobile") === "?1" || mobileAgent.test(req.get("User-Agent") || "");
  const page = isController ? "controller" : "screen";
  res.sendFile(path.join(__dirname, "public", page, "index.html"));
});
app.get("/room-invite", async (req, res) => {
  const host = req.hostname;
  const localScreen = /^(?:localhost|127\.|\[::1\]$)/i.test(host);
  // Alamat QR di layar utama
  const address = localScreen ? getLocalIPs()[0] || host : host;
  const origin = new URL(`http://${address}`);
  origin.port = server.address().port;
  const url = new URL("/controller/", origin).href;

  let qr = null;
  try {
    qr = await QRCode.toDataURL(url, { width: 320, color: { dark: "#23271b", light: "#ffffff" } });
  } catch (error) {
    console.warn("QR room gagal dibuat:", error.message);
  }
  res.json({ url, qr });
});
app.use(express.static(path.join(__dirname, "public")));

const catalog = games.map(({ id, name, description, guide, guidePages, controls, playable, client }) => (
  { id, name, description, guide, guidePages, controls, playable, client, powers: powers[id] || [] }
));
let screenId = null;
const screens = new Set();

const room = {
  players: [],
  hostId: null,
  selectedGameIndex: 0,
  phase: "lobby",
  guideVotes: new Set(),
  guidePage: 0,
  setup: {
    gameId: null,
    botCount: 0,
    mapIndex: 0
  },
  lastMoveTime: 0,
  currentGame: null,
  matchEnding: false,
  finishTimer: null
};

app.get("/players-state", (req, res) => {
  res.json(room.players.map(publicPlayer));
});

function generateId() {
  return randomUUID();
}

function cleanName(value) {
  return (typeof value === "string" ? value.trim().slice(0, 12) : "") || "Player";
}

function publicPlayer(player) {
  return {
    id: player.id,
    name: player.name,
    isHost: player.isHost,
    isReady: player.isReady,
    ...(room.currentGame?.id === "bola" && { connected: Boolean(player.socketId) }),
    input: {
      x: player.input?.x ?? 0,
      y: player.input?.y ?? 0,
      shootQueue: player.input?.shootQueue ?? 0,
      altQueue: player.input?.altQueue ?? 0
    }
  };
}

function allPlayersReady() {
  if (room.players.length === 0) return false;
  return room.players.every((p) => p.isReady && p.socketId);
}

function getBotLimits() {
  const humanCount = room.players.length;
  const minBotCount = humanCount === 1 ? 1 : 0;
  const maxBotCount = 4 - humanCount;
  return { minBotCount, maxBotCount };
}

function getDefaultBotCount() {
  const { minBotCount, maxBotCount } = getBotLimits();
  return Math.max(minBotCount, maxBotCount);
}

function getMapChoices() {
  return games.find((game) => game.id === room.setup.gameId)?.mapChoices() || [];
}

function getSetupState() {
  const { minBotCount, maxBotCount } = getBotLimits();
  const choices = getMapChoices();
  const safeMapIndex = Math.max(
    0,
    Math.min(room.setup.mapIndex || 0, choices.length - 1)
  );

  return {
    gameId: room.setup.gameId,
    botCount: Math.max(minBotCount, Math.min(maxBotCount, room.setup.botCount)),
    mapIndex: safeMapIndex,
    mapChoices: choices,
    minBotCount,
    maxBotCount
  };
}

const readyWarning = "Semua player harus READY!";

function broadcastLobby() {
  const required = room.players.length > 2 ? 2 : 1;
  const votes = room.players.filter((player) => room.guideVotes.has(player.id)).map((player) => player.id);
  if (room.phase === "guide" && votes.length >= required) {
    room.guideVotes.clear();
    room.phase = room.setup.gameId === "bola" ? "mapSelect" : "botCount";
  }
  io.emit("lobby:update", {
    players: room.players.map(publicPlayer),
    hostId: room.hostId,
    games: catalog,
    screenId,
    selectedGameIndex: room.selectedGameIndex,
    phase: room.phase,
    guide: room.phase === "guide" ? { required, votes, page: room.guidePage } : null,
    setup: getSetupState(),
    currentGameId: room.currentGame ? room.currentGame.id : null,
    currentGameMatchId: room.currentGame ? room.currentGame.matchId : null,
    currentGameBotCount: room.currentGame ? room.currentGame.botCount : 0,
    currentGameMapId: room.currentGame ? room.currentGame.mapId : null,
    currentGameMapName: room.currentGame ? room.currentGame.mapName : null,
    matchEnding: room.matchEnding
  });

}

let inputBroadcast = null;

function queueInputBroadcast() {
  inputBroadcast ||= setTimeout(broadcastGameState, 16);
}

function broadcastGameState() {
  if (inputBroadcast) clearTimeout(inputBroadcast);
  inputBroadcast = null;
  if (!room.currentGame || !screenId) return;

  io.to(screenId).emit("game:update", currentGameState());
}

function currentGameState() {
  const { id: gameId, matchId, botCount, mapId, mapName } = room.currentGame;
  return { gameId, matchId, botCount, mapId, mapName, players: room.players.map(publicPlayer) };
}

function resetControllerInputs() {
  room.players.forEach((player) => {
    player.input = {
      x: 0,
      y: 0,
      shootQueue: 0,
      altQueue: 0
    };
  });
}

function goLobby() {
  room.guideVotes.clear();
  room.phase = "lobby";
  room.setup = {
    gameId: null,
    botCount: 0,
    mapIndex: 0
  };
  room.lastMoveTime = 0;
  broadcastLobby();
}

function startSelectedGame() {
  const selectedGame = games.find((game) => game.id === room.setup.gameId);
  if (!selectedGame) return;

  if (!selectedGame.playable || !screenId) {
    io.emit("popup:message", "Buka layar utama sebelum mulai.");
    return;
  }

  const setup = getSetupState();
  const chosenMap = selectedGame.resolveMap(setup.mapChoices[setup.mapIndex]?.id);

  room.currentGame = {
    id: selectedGame.id,
    name: selectedGame.name,
    botCount: setup.botCount,
    mapId: chosenMap.id,
    mapName: chosenMap.name,
    matchId: generateId()
  };

  room.phase = "inGame";
  room.matchEnding = false;

  if (room.finishTimer) {
    clearTimeout(room.finishTimer);
    room.finishTimer = null;
  }

  resetControllerInputs();
  broadcastLobby();
  io.emit("game:start", currentGameState());
  broadcastGameState();
}

function backToLobby(reason, winner = null) {
  clearTimeout(room.finishTimer);
  const matchId = room.currentGame?.matchId;
  room.finishTimer = null;
  room.currentGame = null;
  room.matchEnding = false;
  room.players.forEach((player) => { player.isReady = false; });
  resetControllerInputs();
  io.emit("game:end", { reason, matchId, winnerId: winner?.winnerId, winnerName: winner?.winnerName });
  goLobby();
}

function removePlayerBySocket(socket) {
  const index = room.players.findIndex((p) => p.socketId === socket.id || p.id === socket.playerId);
  if (index === -1) return null;

  const removed = room.players[index];
  room.players.splice(index, 1);
  clearTimeout(removed.leaveTimer);

  if (removed.id === room.hostId) {
    if (room.players.length > 0) {
      room.players[0].isHost = true;
      room.hostId = room.players[0].id;
    } else {
      room.hostId = null;
    }

  }

  if (room.currentGame) {
    if (room.players.length === 0) {
      backToLobby("no_players");
      return removed;
    }

    broadcastLobby();
    broadcastGameState();
    return removed;
  }

  if (room.players.length === 0) {
    room.hostId = null;
    room.selectedGameIndex = 0;
    room.lastMoveTime = 0;
    goLobby();
    return removed;
  }

  broadcastLobby();
  return removed;
}

function endGameWithWinner(result) {
  room.matchEnding = true;
  io.emit("game:finish", result);
  room.finishTimer = setTimeout(() => backToLobby(result.reason, result), 5000);
}

io.on("connection", (socket) => {
  const addresses = getLocalIPs();

  socket.emit("server:info", {
    addresses,
    ip: addresses[0] || "localhost",
    port: server.address()?.port || 0
  });

  socket.on("device:register", (data) => {
    if (data?.type === "screen") {
      if (socket.data.role === "controller") return;
      socket.data.role = "screen";
      screens.add(socket.id);
      screenId ||= socket.id;
      broadcastLobby();

      return;
    }

    if (data?.type === "controller") {
      if (socket.data.role) return;
      const returning = typeof data.resumeToken === "string" && room.players.find((player) =>
        player.resumeToken === data.resumeToken && !player.socketId
      );
      if (returning) {
        clearTimeout(returning.leaveTimer);
        returning.leaveTimer = null;
        returning.socketId = socket.id;
        socket.data.role = "controller";
        socket.emit("player:assigned", { ...publicPlayer(returning), resumeToken: returning.resumeToken });
        broadcastLobby();
        if (room.currentGame?.id === "bola") broadcastGameState();
        return;
      }
      if (room.currentGame) {
        socket.emit("controller:joinRejected", "Game sedang berjalan. Coba lagi setelah match.");
        return;
      }

      if (room.players.length >= 4) {
        socket.emit("controller:joinRejected", "Room penuh.");
        return;
      }

      const playerId = generateId();
      const isHost = room.players.length === 0;

      const player = {
        id: playerId,
        socketId: socket.id,
        name: cleanName(data.name),
        resumeToken: generateId(),
        isHost: isHost,
        isReady: false,
        input: {
          x: 0,
          y: 0,
          shootQueue: 0,
          altQueue: 0
        }
      };

      socket.data.role = "controller";
      room.players.push(player);

      if (isHost) {
        room.hostId = playerId;
      }

      socket.emit("player:assigned", { ...publicPlayer(player), resumeToken: player.resumeToken });
      broadcastLobby();
    }
  });

  socket.on("player:toggleReady", () => {
    if (room.currentGame) return;

    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    player.isReady = !player.isReady;
    broadcastLobby();
  });

  socket.on("player:setName", (data) => {
    if (room.currentGame) return;

    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    player.name = cleanName(data?.name);
    broadcastLobby();
  });

  socket.on("controller:move", (data) => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    const axis = (value) => Number.isFinite(value) ? Math.max(-1, Math.min(1, value)) : 0;
    const x = axis(data?.x);
    const y = axis(data?.y);
    const now = Date.now();

    if (!room.currentGame) {
      if (player.id !== room.hostId) return;
      if (now - room.lastMoveTime < 150) return;

      if (room.phase === "guide" && Math.abs(x) > 0.45) {
        const count = games.find((game) => game.id === room.setup.gameId)?.guidePages?.length || 1;
        const next = Math.max(0, Math.min(count - 1, room.guidePage + Math.sign(x)));
        if (next !== room.guidePage) {
          room.guidePage = next;
          room.lastMoveTime = now;
          broadcastLobby();
        }
        return;
      }

      if (room.phase === "lobby") {
        if (x > 0.45) {
          room.selectedGameIndex++;
          if (room.selectedGameIndex >= games.length) room.selectedGameIndex = 0;
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }

        if (x < -0.45) {
          room.selectedGameIndex--;
          if (room.selectedGameIndex < 0) room.selectedGameIndex = games.length - 1;
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }
      }

      if (room.phase === "botCount") {
        const limits = getBotLimits();

        if (x > 0.45) {
          room.setup.botCount = Math.min(
            limits.maxBotCount,
            (room.setup.botCount ?? getDefaultBotCount()) + 1
          );
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }

        if (x < -0.45) {
          room.setup.botCount = Math.max(
            limits.minBotCount,
            (room.setup.botCount ?? getDefaultBotCount()) - 1
          );
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }
      }

      if (room.phase === "mapSelect") {
        const choices = getMapChoices();
        const maxIndex = choices.length - 1;

        if (y < -0.45) {
          room.setup.mapIndex = Math.max(0, (room.setup.mapIndex ?? 0) - 1);
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }

        if (y > 0.45) {
          room.setup.mapIndex = Math.min(maxIndex, (room.setup.mapIndex ?? 0) + 1);
          room.lastMoveTime = now;
          broadcastLobby();
          return;
        }
      }

      return;
    }

    if (room.matchEnding) return;

    if (player.input.x === x && player.input.y === y) return;
    player.input.x = x;
    player.input.y = y;
    queueInputBroadcast();
  });

  socket.on("controller:buttonA", () => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    if (room.currentGame) {
      if (room.matchEnding || room.currentGame.id === "bola") return;
      player.input.shootQueue++;
      broadcastGameState();
      return;
    }

    if (room.phase === "guide") {
      if (!room.guideVotes.has(player.id)) {
        room.guideVotes.add(player.id);
        broadcastLobby();
      }
      return;
    }

    if (player.id !== room.hostId) return;

    if (room.phase === "lobby") {
      const selectedGame = games[room.selectedGameIndex];
      if (!selectedGame) return;

      if (!selectedGame.playable) {
        io.emit("popup:message", "Game belum tersedia");
        return;
      }

      room.setup.gameId = selectedGame.id;
      room.setup.botCount = getDefaultBotCount();
      room.setup.mapIndex = 0;
      room.guideVotes.clear();
      room.guidePage = 0;
      room.phase = "guide";
      broadcastLobby();
      return;
    }

    if (room.phase === "botCount") {
      room.phase = "mapSelect";
      broadcastLobby();
      return;
    }

    if (room.phase === "mapSelect") {
      if (room.players.length === 0 || !allPlayersReady()) {
        io.emit("popup:message", readyWarning);
        return;
      }

      startSelectedGame();
      return;
    }
  });

  socket.on("controller:buttonB", () => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;
    if (room.currentGame) {
      if (!room.matchEnding && room.currentGame.id !== "bola" && games.find((game) => game.id === room.currentGame.id)?.controls[1]) {
        player.input.altQueue++;
        broadcastGameState();
      }
      return;
    }
    if (player.id !== room.hostId) return;

    if (room.phase === "mapSelect" && room.setup.gameId !== "bola") {
      room.phase = "botCount";
      broadcastLobby();
      return;
    }

    if (room.phase === "botCount" || room.phase === "mapSelect") {
      room.guideVotes.clear();
      room.guidePage = 0;
      room.phase = "guide";
      broadcastLobby();
      return;
    }

    if (room.phase === "guide") goLobby();
  });

  socket.on("controller:requestBackToLobby", () => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    if (!room.currentGame) {
      socket.emit("popup:message", "Belum ada game yang berjalan");
      return;
    }

    if (player.id !== room.hostId) {
      socket.emit("popup:message", "Hanya host yang bisa kembali ke lobby");
      return;
    }

    backToLobby("back_to_lobby");
  });

  socket.on("controller:kickPlayer", (data) => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;
    if (player.id !== room.hostId) return;

    const targetId = String(data?.playerId || "");
    const targetIndex = room.players.findIndex((p) => p.id === targetId);

    if (targetIndex === -1) return;

    const target = room.players[targetIndex];
    if (target.id === room.hostId) return;

    const targetSocket = target.socketId && io.sockets.sockets.get(target.socketId);
    room.players.splice(targetIndex, 1);
    clearTimeout(target.leaveTimer);
    if (targetSocket) {
      targetSocket.data.role = null;
      targetSocket.emit("controller:kicked", { by: player.id });
    }

    broadcastLobby();
    broadcastGameState();
  });

  socket.on("controller:disconnectSelf", () => {
    const player = room.players.find((p) => p.socketId === socket.id);
    if (!player) return;

    socket.emit("controller:disconnected", {
      reason: "left_room"
    });

    removePlayerBySocket(socket);
    socket.data.role = null;
  });

  socket.on("controller:train-task", (data) => {
    if (room.currentGame?.id !== "train" || room.matchEnding || data?.matchId !== room.currentGame.matchId ||
        !Number.isSafeInteger(data.id) || !screenId) return;
    const player = room.players.find((entry) => entry.socketId === socket.id);
    if (!player) return;
    const choice = Number.isInteger(data.choice) && data.choice >= 0 && data.choice < 4 ? data.choice : null;
    const points = Array.isArray(data.points) && data.points.length <= 180 && data.points.every((point) =>
      Array.isArray(point) && point.length === 2 && point.every((n) => Number.isFinite(n) && n >= 0 && n <= 1)
    ) ? data.points : null;
    if (choice === null && points === null) return;
    io.to(screenId).emit("train:task-input", { matchId: data.matchId, playerId: player.id, id: data.id, choice, points });
  });

  socket.on("controller:football", (data) => {
    if (room.currentGame?.id !== "bola" || room.matchEnding ||
        data?.matchId !== room.currentGame.matchId ||
        !["a", "b", "x", "y", "switch", "sprint"].includes(data.key) || typeof data.down !== "boolean") return;
    const player = room.players.find((entry) => entry.socketId === socket.id);
    if (!player) return;
    io.to(screenId).emit("football:button", { matchId: data.matchId, playerId: player.id, key: data.key, down: data.down, cancel: data.cancel === true, x: player.input.x, y: player.input.y });
  });

  socket.on("game:controls", (data) => {
    if (socket.id !== screenId || !["train", "bola"].includes(room.currentGame?.id) ||
        room.matchEnding || data?.matchId !== room.currentGame.matchId) return;
    const player = room.players.find((entry) => entry.id === data.playerId);
    if (!player?.socketId) return;
    const label = (value, max) => typeof value === "string" ? value.slice(0, max) : null;
    io.to(player.socketId).emit("game:controls", {
      matchId: data.matchId, a: label(data.a, 24), b: label(data.b, 24), hint: label(data.hint, 90),
      ...(room.currentGame.id === "bola" && { x: label(data.x, 24), y: label(data.y, 24),
        switch: label(data.switch, 24), sprint: label(data.sprint, 24) }),
      task: Number.isSafeInteger(data.task?.id) && ["engine", "signal", "knot"].includes(data.task.kind) ? {
        id: data.task.id, kind: data.task.kind, title: label(data.task.title, 36),
        instruction: label(data.task.instruction, 75), progress: data.task.progress, total: data.task.total
      } : null
    });
  });

  socket.on("game:finish", (data) => {
    if (!room.currentGame) return;
    if (room.matchEnding) return;

    if (socket.id !== screenId || data?.matchId !== room.currentGame.matchId) return;

    endGameWithWinner({
      matchId: room.currentGame.matchId,
      reason: data.reason === "no_winner" ? "no_winner" : "last_man_standing",
      winnerId: typeof data.winnerId === "string" ? data.winnerId.slice(0, 72) : null,
      winnerName: typeof data.winnerName === "string" ? data.winnerName.slice(0, 12) : null
    });
  });

  socket.on("disconnect", (reason) => {
    if (screens.delete(socket.id)) {
      if (screenId === socket.id) {
        screenId = screens.values().next().value || null;
        if (room.currentGame) backToLobby("screen_disconnected");
        else broadcastLobby();
      }
      return;
    }
    const player = room.players.find((entry) => entry.socketId === socket.id);
    if (player && room.currentGame && reason !== "server namespace disconnect") {
      // Jeda untuk sambung ulang
      player.socketId = null;
      player.input.x = player.input.y = 0;
      player.leaveTimer = setTimeout(() => removePlayerBySocket({ playerId: player.id }), 12000);
      broadcastGameState();
    } else {
      removePlayerBySocket(socket);
    }
  });
});

server.listen(PORT, "0.0.0.0", () => {
  const addresses = getLocalIPs();
  const actualPort = server.address()?.port || 0;

  console.log("");
  console.log("=== PARTY CONSOLE SERVER ===");
  console.log("");
  console.log(`Party Console: http://localhost:${actualPort}/`);
  console.log("");
  for (const ip of addresses.length ? addresses : ["localhost"]) {
    console.log(`Jaringan lokal: http://${ip}:${actualPort}/`);
  }
  console.log("");
});
