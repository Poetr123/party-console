const socket = io();
const byId = (id) => document.getElementById(id);
const form = byId("nameScreen");
const nameInput = byId("nameInput");
const panel = byId("controllerScreen");
const menu = byId("menuPanel");
const base = byId("joystickBase");
const stick = byId("joystickStick");
let playerId = null;
let resumeToken = null;
let playerName = "";
let lobby = null;
let joystickInput = null;
let previousDirection = "";
let moveTimer = null;
let pendingMove;
let contextControls = null;

const taskPanel = byId("trainTask");
let taskId = null;
let selectedColor = null;
let drawing = [];
let taskCanvas = null;
let taskProgress;

function renderTrainTask(task) {
  const id = task?.id ?? null;
  taskPanel.hidden = !task;
  if (id !== taskId) {
    taskId = id;
    selectedColor = null;
    drawing = [];
    taskCanvas = null;
    taskPanel.replaceChildren();
    if (task) {
      const title = document.createElement("strong");
      title.textContent = task.title;
      const details = document.createElement("small");
      details.textContent = task.instruction || "Salin simpul di layar utama";
      taskProgress = document.createElement("output");
      taskPanel.append(title, details, taskProgress);
      if (task.kind === "knot") {
        taskCanvas = document.createElement("canvas");
        taskCanvas.width = 240;
        taskCanvas.height = 150;
        taskCanvas.setAttribute("aria-label", "Bidang gambar simpul");
        bindTaskDrawing(taskCanvas);
        taskPanel.append(taskCanvas);
      } else {
        const pads = document.createElement("div");
        pads.className = "train-task-pads";
        ["Biru", "Kuning", "Hijau", "Merah"].forEach((name, index) => {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent = name;
          button.setAttribute("aria-pressed", "false");
          button.addEventListener("click", () => {
            selectedColor = index;
            [...pads.children].forEach((pad, position) => pad.setAttribute("aria-pressed", String(position === index)));
          });
          pads.append(button);
        });
        taskPanel.append(pads);
      }
    }
  }
  if (task) taskProgress.textContent = task.total ? `${task.progress}/${task.total} · A konfirmasi` : "A periksa · Gambar ulang dengan sentuhan baru";
}

function bindTaskDrawing(canvas) {
  const ctx = canvas.getContext("2d");
  let drawingPointer = null;
  function drawPoint(event) {
    const rect = canvas.getBoundingClientRect();
    const point = [
      Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height))
    ];
    if (drawing.length >= 180) return;
    const last = drawing[drawing.length - 1];
    if (last && Math.hypot(point[0] - last[0], point[1] - last[1]) < .008) return;
    drawing.push(point);
    if (!last) return;
    ctx.strokeStyle = "#235e51";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(last[0] * canvas.width, last[1] * canvas.height);
    ctx.lineTo(point[0] * canvas.width, point[1] * canvas.height);
    ctx.stroke();
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (drawingPointer !== null) return;
    drawingPointer = event.pointerId;
    canvas.setPointerCapture(event.pointerId);
    drawing = [];
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    drawPoint(event);
  });
  canvas.addEventListener("pointermove", (event) => {
    if (event.pointerId === drawingPointer) drawPoint(event);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(event, (pointerEvent) => {
      if (pointerEvent.pointerId === drawingPointer) drawingPointer = null;
    });
  }
}

function sendAction(action) {
  if (action === "controller:buttonA" && taskId !== null) {
    socket.emit("controller:train-task", {
      matchId: lobby.currentGameMatchId, id: taskId, choice: selectedColor, points: taskCanvas ? drawing : null
    });
  }
  socket.emit(action);
}

function setAction(id, label) {
  const button = byId(id);
  button.disabled = (!label || !socket.connected) && !button.classList.contains("football-held");
  button.querySelector("span").textContent = label || "";
}

const footballExtraKeys = ["x", "y", "switch", "sprint"];
const footballSymbols = [...document.querySelectorAll("#actionButtons [data-football]")];

function footballActive() {
  return lobby?.phase === "inGame" && lobby.currentGameId === "bola";
}

function footballButton(key, down, matchId = lobby?.currentGameMatchId, cancel = false) {
  if (!socket.connected) return;
  if (moveTimer !== null) flushJoystick();
  socket.emit("controller:football", { key, down, matchId, cancel });
}

function render() {
  const player = lobby?.players.find((entry) => entry.id === playerId);
  if (!player) return;
  const host = player.id === lobby.hostId;
  const phase = lobby.phase;
  const inGame = phase === "inGame";
  const game = lobby.games.find((entry) => entry.id === lobby.currentGameId);
  const context = inGame && contextControls?.matchId === lobby.currentGameMatchId ? contextControls : null;
  const hasGuidePages = lobby.games.find((entry) => entry.id === lobby.setup?.gameId)?.guidePages?.length > 1;
  const voted = lobby.guide?.votes.includes(playerId);
  byId("controllerHint").textContent = !socket.connected ? "Menyambung kembali…" : ({
    guide: voted ? "Menunggu pemain lain…" : (host && hasGuidePages ? "Joystick kiri/kanan · Halaman panduan" : "Baca panduan di layar. A untuk lanjut."),
    lobby: host ? "Joystick kiri/kanan · Pilih game" : "Menunggu pilihan host.",
    botCount: host ? "Joystick kiri/kanan · Atur bot" : "Host sedang mengatur bot.",
    mapSelect: host ? "Joystick atas/bawah · Pilih arena" : "Host sedang memilih arena.",
    inGame: context?.hint || game?.name
  })[phase];
  setAction("btn-a", inGame ? (context ? context.a : game?.controls[0]) : phase === "guide" ? (voted ? null : "Lanjut") : host ? "Lanjut" : null);
  setAction("btn-b", inGame ? (context ? context.b : game?.controls[1]) : host && phase !== "lobby" ? "Kembali" : null);

  const football = footballActive();
  if (panel.classList.contains("football-controller") !== football) {
    panel.classList.toggle("football-controller", football);
    for (const symbol of footballSymbols) symbol.textContent = football ? symbol.dataset.football : symbol.dataset.default;
  }
  for (const key of footballExtraKeys) {
    byId("btn-" + key).hidden = !football;
    setAction("btn-" + key, football ? context?.[key] : null);
  }

  renderTrainTask(context?.task);

  const ready = byId("readyBtn");
  ready.hidden = inGame;
  ready.disabled = !socket.connected;
  ready.textContent = player.isReady ? "✓ Siap" : "Tandai siap";
  ready.setAttribute("aria-pressed", player.isReady);
  byId("backToLobbyBtn").hidden = !host || !inGame;

  if (menu.open) renderPlayers(host);
}

function renderPlayers(host) {
  const list = byId("menuPlayers");
  list.replaceChildren();
  for (const player of lobby.players) {
    const row = document.createElement("div");
    row.className = "menuPlayerRow";
    const label = document.createElement("span");
    label.textContent = player.name + (player.id === lobby.hostId ? " · Host" : "");
    row.append(label);
    if (host && player.id !== playerId) {
      const kick = document.createElement("button");
      kick.type = "button";
      kick.className = "secondary";
      kick.textContent = "Keluarkan";
      kick.addEventListener("click", () => socket.emit("controller:kickPlayer", { playerId: player.id }));
      row.append(kick);
    }
    list.append(row);
  }
}

function register() {
  if (!playerName || !socket.connected) return;
  byId("nameBtn").disabled = true;
  byId("joinStatus").textContent = "Menghubungkan controller…";
  socket.emit("device:register", { type: "controller", name: playerName, resumeToken });
}

function showJoin(message) {
  resetJoystick();
  renderTrainTask(null);
  if (menu.open) menu.close();
  panel.hidden = true;
  form.hidden = false;
  playerId = null;
  resumeToken = null;
  byId("nameBtn").disabled = !socket.connected;
  byId("joinStatus").textContent = message;
}

socket.on("connect", () => {
  if (playerId) register();
  else showJoin("");
});
socket.on("disconnect", () => {
  resetJoystick();
  if (playerId) render();
  else showJoin("Koneksi terputus. Menyambung kembali…");
});
socket.on("player:assigned", (player) => {
  playerId = player.id;
  resumeToken = player.resumeToken;
  form.hidden = true;
  panel.hidden = false;
  render();
});
socket.on("lobby:update", (data) => {
  if (data.phase !== lobby?.phase) resetJoystick();
  lobby = data;
  render();
});
socket.on("game:controls", (data) => {
  if (lobby?.phase !== "inGame" || data.matchId !== lobby.currentGameMatchId) return;
  contextControls = data;
  render();
});
socket.on("popup:message", (message) => {
  if (!playerId || form.hidden === false) showJoin(message);
  else byId("controllerHint").textContent = message;
});
socket.on("controller:joinRejected", showJoin);
socket.on("controller:kicked", () => showJoin("Host mengeluarkanmu dari room."));
socket.on("controller:disconnected", () => showJoin("Kamu sudah keluar dari room."));

function enterFullscreen() {
  const root = document.documentElement;
  if (document.fullscreenElement || document.webkitFullscreenElement) return;
  const request = root.requestFullscreen || root.webkitRequestFullscreen;
  if (!request) return;

  // Fullscreen saat gabung
  try {
    Promise.resolve(request.call(root)).catch(() => {});
  } catch {
    return;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  playerName = nameInput.value.trim();
  if (!playerName || !socket.connected) return;
  enterFullscreen();
  register();
});
byId("nameBtn").disabled = true;
byId("readyBtn").addEventListener("click", () => socket.emit("player:toggleReady"));
for (const [id, action] of [["btn-a", "controller:buttonA"], ["btn-b", "controller:buttonB"]]) {
  const button = byId(id);
  button.addEventListener("pointerdown", (event) => {
    if (footballActive()) return;
    if (lobby?.phase !== "inGame" || button.disabled || !socket.connected || event.button !== 0) return;

    // Tembak sambil bergerak
    event.preventDefault();
    sendAction(action);
  });
  button.addEventListener("click", (event) => {
    if (footballActive()) return;
    if (button.disabled || !socket.connected) return;
    if (lobby?.phase === "inGame" && (event.pointerType || event.detail > 0)) return;
    sendAction(action);
  });
}
const footballReleases = [];
for (const key of ["a", "b", ...footballExtraKeys]) {
  const button = byId("btn-" + key);
  let pointerId = null;
  let matchId;
  function release(event) {
    if (pointerId === null || (event && event.pointerId !== pointerId)) return;
    pointerId = null;
    button.classList.remove("football-held");
    footballButton(key, false, matchId, event?.type !== "pointerup");
    render();
  }
  footballReleases.push(release);
  button.addEventListener("pointerdown", (event) => {
    if (!footballActive() || button.disabled || pointerId !== null || event.button !== 0) return;
    event.preventDefault();
    pointerId = event.pointerId;
    matchId = lobby.currentGameMatchId;
    button.classList.add("football-held");
    button.setPointerCapture(pointerId);
    footballButton(key, true, matchId);
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(event, release);
  button.addEventListener("click", (event) => {
    if (!footballActive() || button.disabled || event.detail || event.pointerType) return;
    footballButton(key, true);
    footballButton(key, false);
  });
}
window.addEventListener("blur", () => footballReleases.forEach((release) => release()));
socket.on("disconnect", () => footballReleases.forEach((release) => release()));

byId("menuBtn").addEventListener("click", () => {
  resetJoystick();
  footballReleases.forEach((release) => release());
  menu.showModal();
  byId("menuBtn").setAttribute("aria-expanded", "true");
  render();
});
byId("closeMenuBtn").addEventListener("click", () => menu.close());
menu.addEventListener("close", () => byId("menuBtn").setAttribute("aria-expanded", "false"));
byId("backToLobbyBtn").addEventListener("click", () => {
  socket.emit("controller:requestBackToLobby");
  menu.close();
});
byId("disconnectBtn").addEventListener("click", () => socket.emit("controller:disconnectSelf"));

function resetJoystick() {
  if (!joystickInput) return;
  joystickInput = null;
  clearTimeout(moveTimer);
  moveTimer = null;
  previousDirection = "";
  stick.style.transform = "";
  if (socket.connected) socket.emit("controller:move", { x: 0, y: 0 });
}

function flushJoystick() {
  clearTimeout(moveTimer);
  moveTimer = null;
  if (socket.connected) socket.emit("controller:move", pendingMove);
}

function moveJoystick({ clientX, clientY }) {
  const { x: centerX, y: centerY, travel } = joystickInput;
  const x = (clientX - centerX) / travel;
  const y = (clientY - centerY) / travel;
  const scale = Math.max(1, Math.hypot(x, y));
  const dx = x / scale;
  const dy = y / scale;
  stick.style.transform = `translate(${dx * travel}px, ${dy * travel}px)`;
  if (lobby?.phase === "inGame") {
    pendingMove = { x: dx, y: dy };
    if (moveTimer === null) moveTimer = setTimeout(flushJoystick, 16);
    return;
  }

  const vertical = lobby?.phase === "mapSelect";
  const axis = vertical ? dy : dx;
  const direction = Math.abs(axis) > 0.45 ? Math.sign(axis) : 0;
  if (direction && previousDirection !== direction) {
    socket.emit("controller:move", { x: vertical ? 0 : direction, y: vertical ? direction : 0 });
  }
  previousDirection = direction;
}

function startJoystick(type, id, point) {
  const rect = base.getBoundingClientRect();
  joystickInput = { type, id, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2, travel: rect.width * 0.31 };
  moveJoystick(point);
}

// Jari analog tetap sama walau jari lain menekan tombol.
base.addEventListener("touchstart", (event) => {
  if (!socket.connected || joystickInput || event.changedTouches.length === 0) return;
  event.preventDefault();
  const touch = event.changedTouches[0];
  startJoystick("touch", touch.identifier, touch);
}, { passive: false });
window.addEventListener("touchmove", (event) => {
  if (joystickInput?.type !== "touch") return;
  const touch = Array.from(event.changedTouches).find((entry) => entry.identifier === joystickInput.id);
  if (!touch) return;
  event.preventDefault();
  moveJoystick(touch);
}, { capture: true, passive: false });
for (const event of ["touchend", "touchcancel"]) {
  window.addEventListener(event, (e) => {
    if (joystickInput?.type === "touch" && Array.from(e.changedTouches).some((touch) => touch.identifier === joystickInput.id)) {
      resetJoystick();
    }
  }, true);
}

base.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" || !socket.connected || joystickInput || event.button !== 0) return;
  event.preventDefault();
  base.setPointerCapture(event.pointerId);
  startJoystick("pointer", event.pointerId, event);
});
window.addEventListener("pointermove", (event) => {
  if (joystickInput?.type !== "pointer" || joystickInput.id !== event.pointerId) return;
  if (!event.buttons) resetJoystick();
  else moveJoystick(event);
}, true);
for (const event of ["pointerup", "pointercancel"]) {
  window.addEventListener(event, (e) => {
    if (joystickInput?.type === "pointer" && e.pointerId === joystickInput.id) resetJoystick();
  }, true);
}
window.addEventListener("blur", () => { if (joystickInput?.type === "pointer") resetJoystick(); });
document.addEventListener("visibilitychange", () => { if (document.hidden) resetJoystick(); });
