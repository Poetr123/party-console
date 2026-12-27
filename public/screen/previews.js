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

function drawTankPreview(canvas) {
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#162a22";
  ctx.fillRect(0, 0, 440, 275);
  ctx.strokeStyle = "#233b2d";
  ctx.lineWidth = 1;
  for (let x = 28; x < 440; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 275);
    ctx.stroke();
  }
  for (let y = 28; y < 275; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(440, y);
    ctx.stroke();
  }

  function obstacle(x, y, w, h) {
    ctx.fillStyle = "#101c16";
    ctx.fillRect(x + 4, y + 5, w, h);
    ctx.fillStyle = "#73985b";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#18271b";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "#a4bd76";
    ctx.fillRect(x + 4, y + 4, w - 8, 4);
  }

  obstacle(172, 128, 98, 24);
  obstacle(56, 40, 24, 66);
  obstacle(356, 120, 24, 64);
  obstacle(338, 44, 54, 22);
  obstacle(52, 214, 54, 22);

  function tank(x, y, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(1.3, 1.3);
    ctx.fillStyle = "#0b1712";
    ctx.fillRect(-17, -14, 34, 7);
    ctx.fillRect(-17, 7, 34, 7);
    ctx.fillStyle = "#476653";
    for (let tx = -14; tx < 16; tx += 7) {
      ctx.fillRect(tx, -12, 4, 3);
      ctx.fillRect(tx, 9, 4, 3);
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-15, -10, 30, 20, 5);
    ctx.fill();
    ctx.strokeStyle = "#142519";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#ecffb7";
    ctx.fillRect(11, -3, 21, 6);
    ctx.fillStyle = "#162a22";
    ctx.beginPath();
    ctx.arc(-2, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  tank(124, 112, 0.3, "#ff4d4d");
  tank(324, 194, Math.PI + 0.3, "#ffd24d");

  ctx.strokeStyle = "#ffce5c";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(168, 126);
  ctx.lineTo(196, 139);
  ctx.stroke();
  ctx.fillStyle = "#f4f4f4";
  ctx.beginPath();
  ctx.arc(202, 141, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const [dx, dy] of [[-10, -8], [0, -12], [10, -8], [12, 2], [-12, 2]]) {
    ctx.beginPath();
    ctx.moveTo(210, 146);
    ctx.lineTo(210 + dx, 146 + dy);
    ctx.stroke();
  }

  drawPowerIcon(ctx, { glyph: "shield", color: "#89eacb" }, 398, 232, 32);

  ctx.strokeStyle = "#ff6b6b";
  ctx.lineWidth = 4;
  ctx.strokeRect(7, 7, 426, 261);
}

function drawDodgePreview(canvas) {
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#183725";
  ctx.fillRect(0, 0, 440, 275);
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  for (let x = 28; x < 440; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 275);
    ctx.stroke();
  }
  for (let y = 28; y < 275; y += 28) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(440, y);
    ctx.stroke();
  }

  function wall(x, y, w, h) {
    ctx.fillStyle = "#3f7350";
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = "#17281d";
    ctx.lineWidth = 3;
    ctx.strokeRect(x, y, w, h);
    ctx.fillStyle = "rgba(182,255,95,0.28)";
    ctx.fillRect(x + 4, y + 4, w - 8, 6);
  }

  wall(186, 66, 68, 20);
  wall(186, 190, 68, 20);
  wall(104, 120, 28, 36);
  wall(308, 120, 28, 36);

  ctx.lineCap = "round";
  for (const [x1, y1, x2, y2, width, alpha] of [
    [410, 18, 364, 60, 5, 0.35],
    [402, 10, 358, 55, 9, 0.55],
    [394, 4, 352, 50, 5, 0.3]
  ]) {
    ctx.strokeStyle = `rgba(255,122,80,${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.fillStyle = "#ff8a61";
  ctx.beginPath();
  ctx.arc(348, 62, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#17281d";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#c75b39";
  ctx.beginPath();
  ctx.arc(343, 58, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(353, 68, 3, 0, Math.PI * 2);
  ctx.fill();

  function player(x, y, color, isBot, hpRatio) {
    ctx.fillStyle = "rgba(9,27,22,0.55)";
    ctx.beginPath();
    ctx.ellipse(x, y + 25, 25, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(-23, -23, 46, 46, isBot ? 10 : 18);
    ctx.fill();
    ctx.strokeStyle = "#13282a";
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = "#13282a";
    ctx.fillRect(-10, -5, 5, 11);
    ctx.fillRect(6, -5, 5, 11);
    if (isBot) {
      ctx.strokeStyle = "#eaffcf";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -23);
      ctx.lineTo(7, -34);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#faffcc";
      ctx.beginPath();
      ctx.ellipse(0, -26, 9, 4, -0.65, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.fillStyle = "#12241b";
    ctx.fillRect(x - 22, y - 40, 44, 5);
    ctx.fillStyle = "#e3ff85";
    ctx.fillRect(x - 22, y - 40, 44 * hpRatio, 5);
  }

  player(88, 192, "#ffdf6b", false, 0.75);
  player(324, 204, "#77efda", true, 0.55);
  player(362, 126, "#ff9ca8", true, 1);

  drawPowerIcon(ctx, { glyph: "ghost", color: "#d9fff1" }, 220, 138, 46);

  ctx.strokeStyle = "#b6ff5f";
  ctx.lineWidth = 6;
  ctx.strokeRect(5, 5, 430, 265);
}

function drawPushPreview(canvas) {
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#102c25";
  ctx.fillRect(0, 0, 440, 275);
  ctx.strokeStyle = "#244c3c";
  ctx.lineWidth = 2;
  for (let i = -120; i < 440; i += 36) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(440, i + 150);
    ctx.stroke();
  }

  ctx.fillStyle = "#6b4839";
  ctx.fillRect(14, 178, 142, 82);
  ctx.strokeStyle = "#1f261a";
  ctx.lineWidth = 6;
  ctx.strokeRect(14, 178, 142, 82);
  ctx.strokeStyle = "#ccef83";
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 188, 122, 62);
  ctx.fillStyle = "#54382a";
  for (const [x, y] of [[52, 212], [96, 234], [126, 204]]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#77efda";
  ctx.beginPath();
  ctx.arc(138, 220, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#18271b";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#14231a";
  ctx.fillRect(134, 217, 3, 6);
  ctx.fillRect(141, 217, 3, 6);

  ctx.fillStyle = "#0b1b16";
  ctx.beginPath();
  ctx.arc(272, 150, 102, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#355c3b";
  ctx.beginPath();
  ctx.arc(262, 138, 102, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#1f261a";
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = "#ccef83";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(262, 138, 86, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#43734a";
  for (const [x, y, r] of [[212, 94, 5], [304, 84, 4], [330, 152, 4], [264, 204, 5]]) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.lineCap = "round";
  ctx.strokeStyle = "#d9f7b7";
  ctx.lineWidth = 3;
  for (const [x1, y1, x2, y2] of [[166, 132, 196, 138], [162, 150, 196, 150], [166, 168, 196, 162]]) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function blob(x, y, color, angle, guarded) {
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#12241a";
    ctx.beginPath();
    ctx.ellipse(0, 25, 27, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, 25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#18271b";
    ctx.lineWidth = 4;
    ctx.stroke();
    if (guarded) {
      ctx.strokeStyle = "#e5fff3";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#14231a";
    ctx.fillRect(3, -6, 5, 10);
    ctx.fillRect(13, -6, 5, 10);
    ctx.restore();
  }

  blob(342, 190, "#ffaf72", 0.9, false);
  blob(218, 150, "#d0ff64", 0.4, true);

  drawPowerIcon(ctx, { glyph: "rocket", color: "#ff9d68" }, 248, 84, 32);
}

function createGamePreview(game) {
  const art = document.createElement("div");
  art.className = "game-art";
  art.dataset.art = game.id;
  art.setAttribute("aria-hidden", "true");
  if (["train", "bola"].includes(game.id)) {
    const image = document.createElement("img");
    image.src = `/games/${game.id}/thumbnail.jpg`;
    image.alt = "";
    art.append(image);
  }
  const previewDrawers = {
    tank: drawTankPreview,
    dodge: drawDodgePreview,
    push: drawPushPreview,
    comet: drawCometPreview
  };
  const drawPreview = previewDrawers[game.id];
  if (drawPreview) {
    const canvas = document.createElement("canvas");
    canvas.width = 440;
    canvas.height = 275;
    drawPreview(canvas);
    art.append(canvas);
  }
  return art;
}

function clearGameGuide(container) {
  if (!container?.dataset.guideGame) return;
  const video = container.querySelector("video");
  container.replaceChildren();
  delete container.dataset.guideGame;
  if (video) {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

function renderGameGuide(container, game, pageIndex = 0) {
  const key = game.id + ":" + pageIndex;
  if (container.dataset.guideGame === key) return;
  clearGameGuide(container);
  container.dataset.guideGame = key;
  container.replaceChildren();
  const page = game.guidePages?.[pageIndex];
  if (page) {
    const frame = document.createElement("div");
    frame.className = "guide-video-page";
    const media = document.createElement("div");
    media.className = "guide-video-media";
    const video = document.createElement("video");
    video.poster = game.id === "bola" ? "/games/bola/thumbnail.jpg" : "/games/train/preview.jpg";
    video.autoplay = video.defaultMuted = video.muted = video.loop = video.playsInline = video.controls = true;
    video.preload = "auto";
    video.setAttribute("aria-label", page.title);

    const play = document.createElement("button");
    play.type = "button";
    play.className = "secondary guide-video-play";
    play.textContent = "Putar video";
    const feedback = document.createElement("p");
    feedback.className = "guide-video-feedback";
    feedback.setAttribute("role", "status");
    feedback.hidden = true;
    let triedFallback = false;

    function playVideo() {
      video.play().catch(() => { play.hidden = !video.paused; });
    }

    video.addEventListener("playing", () => {
      play.hidden = true;
      feedback.hidden = true;
    });
    video.addEventListener("pause", () => { play.hidden = false; });
    video.addEventListener("error", () => {
      if (!video.isConnected) return;
      if (!triedFallback && page.videoFallback) {
        triedFallback = true;
        video.src = page.videoFallback;
        playVideo();
        return;
      }
      play.textContent = "Coba putar lagi";
      play.hidden = false;
      feedback.textContent = "Video belum bisa dimuat. Panduan tertulis tetap tersedia.";
      feedback.hidden = false;
    });
    play.addEventListener("click", () => {
      if (video.error) {
        triedFallback = false;
        video.src = page.video;
      }
      playVideo();
    });
    media.append(video, play, feedback);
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
    frame.append(media, body);
    container.append(frame);
    video.src = page.video;
    playVideo();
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
