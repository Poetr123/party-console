function drawCometPreview(canvas) {
  const ctx = canvas.getContext("2d");
  const circle = (x, y, radius, color, edge = "#172e26", weight = 5) => {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = weight;
    ctx.stroke();
  };

  ctx.fillStyle = "#366957";
  ctx.fillRect(0, 0, 440, 275);
  ctx.fillStyle = "#579077";
  for (let x = 14; x < 440; x += 24) {
    for (let y = 16; y < 275; y += 24) ctx.fillRect(x, y, 2, 2);
  }
  ctx.save();
  ctx.translate(287, 159);
  ctx.scale(1, 0.55);
  circle(0, 14, 81, "#213f36");
  circle(0, 0, 81, "#8de59a", "#172e26", 8);
  circle(0, 0, 57, "#52a47d", "#f1f7bb", 5);
  circle(0, 0, 29, "#457b64", "#d8fab2", 2);
  ctx.restore();

  function courier(x, y, tilt, color, eyebrows) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(tilt);
    circle(-20, 26, 10, color);
    circle(19, 26, 10, color);
    circle(0, 0, 37, color);
    ctx.fillStyle = "#172e26";
    ctx.fillRect(-12, -7, 5, 9);
    ctx.fillRect(8, -7, 5, 9);
    ctx.beginPath();
    ctx.arc(0, 7, 8, 0.1, Math.PI - 0.1);
    ctx.stroke();
    if (eyebrows) {
      ctx.beginPath();
      ctx.moveTo(-17, -15); ctx.lineTo(-6, -11);
      ctx.moveTo(7, -11); ctx.lineTo(17, -15);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.strokeStyle = "#d9f7b7";
  ctx.lineWidth = 4;
  for (const [x, y, length] of [[18, 176, 55], [29, 192, 35], [337, 90, 52], [358, 106, 49], [51, 71, 40]]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + length, y - 5);
    ctx.stroke();
  }
  courier(112, 175, -0.13, "#c0ec78", true);
  courier(356, 92, 0.18, "#ffa77e", false);
  courier(218, 200, 0.14, "#82e0eb", false);

  for (const [x, y, size] of [[165, 101, 28], [225, 68, 38], [297, 76, 24], [240, 131, 16]]) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = size > 30 ? "#ffdc71" : "#c2f9eb";
    ctx.fillRect(-size / 2, -size / 2, size, size);
    ctx.strokeStyle = "#182e21";
    ctx.lineWidth = 4;
    ctx.strokeRect(-size / 2, -size / 2, size, size);
    ctx.restore();
  }

  ctx.fillStyle = "#f7e4a1";
  ctx.font = "900 23px system-ui";
  ctx.fillText("+3", 250, 44);
}

function createGamePreview(game) {
  const art = document.createElement("div");
  art.className = "game-art";
  art.dataset.art = game.id;
  art.setAttribute("aria-hidden", "true");
  if (game.id === "train") {
    const image = document.createElement("img");
    image.src = "/games/train/thumbnail.jpg";
    image.alt = "";
    art.append(image);
  }
  if (game.id === "comet") {
    const canvas = document.createElement("canvas");
    canvas.width = 440;
    canvas.height = 275;
    drawCometPreview(canvas);
    art.append(canvas);
  }
  return art;
}

function renderGameGuide(container, game, pageIndex = 0) {
  const key = game.id + ":" + pageIndex;
  if (container.dataset.guideGame === key) {
    const currentVideo = container.querySelector("video");
    if (currentVideo?.paused && !currentVideo.dataset.started) currentVideo.play().catch(() => {});
    return;
  }
  container.dataset.guideGame = key;
  container.replaceChildren();
  const page = game.guidePages?.[pageIndex];
  if (page) {
    const frame = document.createElement("div");
    frame.className = "guide-video-page";
    const video = document.createElement("video");
    video.src = page.video;
    video.poster = "/games/train/preview.jpg";
    video.autoplay = video.muted = video.loop = video.playsInline = video.controls = true;
    video.setAttribute("aria-label", page.title);
    video.addEventListener("playing", () => { video.dataset.started = "1"; });
    const body = document.createElement("div");
    const title = document.createElement("h3");
    title.textContent = page.title;
    const rules = document.createElement("p");
    rules.textContent = page.text;
    const steps = document.createElement("ul");
    for (const step of page.steps) {
      const item = document.createElement("li");
      item.textContent = step;
      steps.append(item);
    }
    body.append(title, rules, steps);
    frame.append(video, body);
    container.append(frame);
    video.play().catch(() => {});
    return;
  }

  const lead = document.createElement("div");
  lead.className = "guide-lead";
  const instructions = document.createElement("div");
  const rules = document.createElement("p");
  rules.textContent = game.guide;
  const controls = document.createElement("p");
  controls.className = "guide-controls";
  controls.textContent = ["Joystick · Gerak", ...game.controls.map((label, i) => label && (i === 0 ? "A · " : "B · ") + label)]
    .filter(Boolean).join("  /  ");
  instructions.append(rules, controls);
  lead.append(createGamePreview(game), instructions);
  container.append(lead);

  if (!game.powers.length) return;
  const title = document.createElement("h3");
  title.textContent = game.id === "comet" ? "Skill & komet" : "Power-up";
  const grid = document.createElement("ul");
  grid.className = "guide-powers";
  for (const power of game.powers) {
    const entry = document.createElement("li");
    const icon = document.createElement("canvas");
    icon.width = icon.height = 52;
    icon.setAttribute("aria-hidden", "true");
    drawPowerIcon(icon.getContext("2d"), power, 26, 26, 49);
    const text = document.createElement("div");
    const name = document.createElement("strong");
    name.textContent = power.name;
    const trigger = document.createElement("span");
    trigger.textContent = power.trigger;
    const desc = document.createElement("p");
    desc.textContent = power.description;
    text.append(name, trigger, desc);
    entry.append(icon, text);
    grid.append(entry);
  }
  container.append(title, grid);
}

function renderTrainRoutePreview(container, map) {
  const canvas = document.createElement("canvas");
  const valley = map.id === "valley";
  canvas.width = 880;
  canvas.height = 490;
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", `${map.name}: rute kereta dari keberangkatan, melewati dua wesel, hingga stasiun bongkar.`);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = valley ? "#547f67" : "#ad6b48";
  ctx.fillRect(0, 0, 880, 490);

  for (let i = 0; i < 32; i++) {
    const x = 22 + (79 * i) % 839;
    const y = 20 + (117 * i) % 445;
    if (valley) {
      ctx.fillStyle = "#345c49";
      ctx.fillRect(x - 3, y + 3, 6, 16);
      ctx.beginPath();
      ctx.arc(x, y, 11 + i % 3, 0, 2 * Math.PI);
      ctx.fillStyle = "#77a97b";
      ctx.fill();
    } else {
      ctx.fillStyle = "#804934";
      ctx.fillRect(x, y, 16, 13);
      ctx.fillStyle = "#cc8d60";
      ctx.fillRect(x, y, 16, 5);
    }
  }

  const first = valley ? [252, 225] : [265, 276];
  const second = valley ? [543, 267] : [532, 215];
  const finish = valley ? [785, 152] : [785, 311];
  const start = valley ? [95, 320] : [95, 155];
  const mainRoute = [start, first, second, finish];

  function strokeRoute(points, color, thickness, dashed = false) {
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.setLineDash(dashed ? [9, 10] : []);
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i];
      const [px, py] = points[i - 1];
      ctx.bezierCurveTo((px + x) / 2, py, (px + x) / 2, y, x, y);
    }
    ctx.stroke();
  }

  const bypassOne = [first, [first[0] + 105, valley ? 133 : 389], second];
  const bypassTwo = [second, [second[0] + 100, valley ? 374 : 96], finish];
  for (const route of [mainRoute, bypassOne, bypassTwo]) {
    strokeRoute(route, "#24382d", 15);
    strokeRoute(route, "#f7daa0", 7);
    strokeRoute(route, "#615c45", 2, true);
  }

  function stop(point, title, color, offset) {
    const [x, y] = point;
    ctx.fillStyle = "#263b30";
    ctx.beginPath();
    ctx.arc(x, y, 16, 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, 2 * Math.PI);
    ctx.fill();

    ctx.font = "bold 24px system-ui";
    const width = ctx.measureText(title).width + 24;
    ctx.fillStyle = "#27392e";
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y + offset - 25, width, 34, 7);
    ctx.fill();
    ctx.textAlign = "center";
    ctx.fillStyle = "#ffefc7";
    ctx.fillText(title, x, y + offset);
  }
  stop(start, "Berangkat", "#a9e5aa", valley ? 52 : -28);
  stop(first, "Wesel 1", "#ffe292", valley ? 52 : -30);
  stop(second, "Wesel 2", "#ffe292", valley ? -30 : 52);
  stop(finish, "Stasiun", "#a9e5aa", valley ? -32 : 52);
  ctx.setLineDash([]);

  function legend(x, label, dashed) {
    strokeRoute([[x, 447], [x + 52, 447]], dashed ? "#f2b885" : "#f7daa0", 6, dashed);
    ctx.textAlign = "left";
    ctx.font = "bold 20px system-ui";
    ctx.fillStyle = "#fff3cb";
    ctx.fillText(label, x + 65, 454);
  }
  ctx.fillStyle = "#27392e";
  ctx.fillRect(0, 420, 880, 70);
  legend(80, "Lintasan dan cabang", false);
  ctx.fillStyle = "#fff3cb";
  ctx.fillText("Jalur aman dibaca saat bermain", 460, 454);
  container.replaceChildren(canvas);
}
