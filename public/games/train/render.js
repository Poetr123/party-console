window.createTrainRenderer = function createTrainRenderer(ctx) {
  const { width, height } = ctx.canvas;
  let unit = width / 53;
  let lookAhead = 0;
  let shake = 0;
  let centerX = width / 2;
  let centerY = height / 2;
  let current;
  const curve = (at) => {
    const valley = current.map.id === "valley";
    const sway = Math.sin(at / (valley ? 31 : 23)) * (valley ? 7 : 8.5) + Math.sin(at / 12) * 1.15;
    const progress = 1 - (current.turnUntil - at) / 65;
    return sway + (progress > 0 && progress < 1 ? Math.sin(progress * Math.PI) * current.turn * 8 : 0);
  };
  const project = (x, y, z) => {
    const lateral = z + curve(current.distance - x) - curve(current.distance);
    return [x - .45 * lateral, x * .24 + lateral * .59 - y];
  };
  const point = (x, y, z) => {
    const [px, py] = project(x, y, z);
    return [centerX + px * unit + shake, centerY + py * unit];
  };

  function frameTrain() {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    const front = -24 - 12 * lookAhead;
    for (let x = front; x <= 19.5; x += .55) {
      for (const z of [-3.2, 3.2]) {
        const [px, py] = project(x, 0, z);
        left = Math.min(left, px);
        right = Math.max(right, px);
        top = Math.min(top, py - (x < -17 ? 4.5 : 2.85));
        bottom = Math.max(bottom, py + 1.85);
      }
    }
    const hudBottom = width * .094;
    const reservedBottom = width * (current.players.some((p) => p.task) ? .153 : .085);
    unit = Math.min(width * .92 / (right - left + 1), (height - hudBottom - reservedBottom - width * .028) / (bottom - top + .6), width / 50);
    centerX = width / 2 - (left + right) * unit / 2;
    centerY = (hudBottom + height - reservedBottom) / 2 - (top + bottom) * unit / 2;
  }

  function polygon(points, color) {
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  }

  function box(x, y, z, w, h, d, colors) {
    const f = (a, b, c) => point(x + a, y + b, z + c);
    polygon([f(0, 0, d), f(w, 0, d), f(w, h, d), f(0, h, d)], colors[1]);
    polygon([f(w, 0, 0), f(w, h, 0), f(w, h, d), f(w, 0, d)], colors[2]);
    polygon([f(0, h, 0), f(w, h, 0), f(w, h, d), f(0, h, d)], colors[0]);
  }

  function disc(x, y, z, r, color) {
    const [sx, sy] = point(x, y, z);
    ctx.beginPath();
    ctx.arc(sx, sy, r * unit, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function rails(start, end, offset, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = unit * .16;
    ctx.lineCap = "round";
    for (const edge of [-1.8, 1.7]) {
      ctx.beginPath();
      for (let x = start; x <= end; x += .65) {
        const [sx, sy] = point(x, -2.04, edge + offset(x));
        if (x === start) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
  }

  function sign(x, z, label, color) {
    box(x, -2.05, z, .17, 3.7, .19, ["#a88757", "#4c5643", "#3e4334"]);
    const [sx, sy] = point(x, 2, z);
    ctx.font = `900 ${unit * .58}px system-ui`;
    const w = ctx.measureText(label).width + unit;
    ctx.fillStyle = "#253429";
    ctx.beginPath(); ctx.roundRect(sx - w / 2, sy - unit, w, unit * 1.3, 5); ctx.fill();
    ctx.fillStyle = color; ctx.textAlign = "center"; ctx.fillText(label, sx, sy - unit * .17);
  }

  function paint(state) {
    current = state;
    const upcoming = trainRules.junctionInfo(state);
    const targetLook = upcoming ? Math.max(0, Math.min(1, (48 - upcoming.remaining) / 38)) : 0;
    lookAhead += (targetLook - lookAhead) * .14;
    frameTrain();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    shake = Math.sin(state.time * 75) * state.shake * unit * .32;
    const valley = state.map.id === "valley";
    const nearGoal = state.distance > state.map.distance * .73;
    ctx.fillStyle = valley ? (nearGoal ? "#46686a" : "#abc67e") : (nearGoal ? "#946454" : "#e5ad70");
    ctx.fillRect(0, 0, width, height);

    for (let i = 0; i < 16; i++) {
      const x = ((i * 11 + state.distance) % 140) - 69;
      const z = i % 2 ? 11 + (i % 3) * 4.3 : -13 - (i % 4) * 3;
      if (valley) {
        box(x, -2.15, z, .42, 2, .42, ["#bc9161", "#776648", "#604d38"]);
        box(x - .8, -.6, z - .8, 2.1, 1.35, 2.1, ["#80ac61", "#527b55", "#426449"]);
      } else {
        box(x, -2.3, z, 1.8, 1.0 + (i % 3) * .67, 1.75, ["#e8bf82", "#c38355", "#a36145"]);
      }
    }

    for (let i = -21; i <= 21; i++) {
      const x = i * 2 + (state.distance % 2);
      box(x, -2.2, -2.25, .52, .14, 4.5, ["#725843", "#4e3e33", "#3f3430"]);
    }
    rails(-57, 53, () => 0, "#e6edda");
    const junction = trainRules.junctionInfo(state);
    if (junction?.remaining < 65) {
      const switchX = -junction.remaining - 17;
      for (const side of [-1, 1]) {
        const selected = side === trainRules.routeSide(state.route ?? 0);
        rails(Math.max(-70, switchX - 26), switchX, (x) => side * Math.sin(Math.min(1, (switchX - x) / 26) * 1.4) * 7,
          selected ? "#fff4a6" : "#a5b4b5");
      }
      sign(switchX - 13, 8, "KIRI", (state.route ?? 0) === 0 ? "#fff3a5" : "#b9cbb6");
      sign(switchX - 13, -7, "KANAN", state.route === 1 ? "#fff3a5" : "#b9cbb6");
    }

    if (state.distance > state.map.distance - 42) {
      const x = state.distance - state.map.distance;
      box(x - 19, -1.95, -10.6, 31, .63, 6.4, ["#ffe0a8", "#a26d51", "#81513c"]);
      box(x - 19, -1.31, -4.62, 31, .06, .32, ["#faf59b", "#e9b66e", "#9d8456"]);
      for (const post of [-16, -5, 6]) box(x + post, -1.3, -8.1, .32, 3.15, .32, ["#fcd99a", "#8a6451", "#694d44"]);
      box(x - 18, 1.85, -11, 27, .24, 4.3, ["#e89374", "#a95852", "#7a4844"]);
      sign(x - 4, -5.1, "STASIUN", "#fff1bf");
    }

    for (const [x, end, palette] of [
      [-17, -5.9, ["#ffd382", "#c17852", "#9c593e"]],
      [-5.7, 5.5, ["#96dcad", "#52866d", "#436d59"]],
      [5.7, 17.8, ["#f1ac86", "#b67563", "#98574b"]]
    ]) {
      for (const dx of [1.25, 3.3, 7.5, 9.45]) {
        disc(x + dx, -1.12, 2.38, .61, "#25363b");
        disc(x + dx, -1.12, 2.44, .29, "#889b8e");
      }
      box(x, -.8, -2.8, end - x, .8, 5.6, palette);
      for (let dx = 0; dx < end - x - .3; dx += 1.18) {
        polygon([point(x + dx, 0, -2.55), point(x + dx + .035, 0, -2.55),
          point(x + dx + .035, 0, 2.55), point(x + dx, 0, 2.55)], "#2b3b3236");
      }
      box(x, 0, -2.78, end - x, .55, .16, palette);
      for (let dx = .25; dx < end - x; dx += 1.45) box(x + dx, 0, 2.63, .15, .48, .15, palette);
      box(x, .43, 2.65, end - x, .12, .14, palette);
      box(end, -.55, -.52, .7, .24, 1.04, ["#9dabab", "#344d47", "#344d47"]);
    }

    for (const x of [-22.3, -20.6, -18.55]) {
      disc(x, -1.12, 2.0, .72, "#263838");
      disc(x, -1.12, 2.08, .39, "#e09668");
    }
    box(-23.5, -.8, -2.34, 6.45, .77, 4.66, ["#ffe19e", "#944f3c", "#693c31"]);
    box(-23.2, -.02, -1.6, 4.0, 2.1, 3.2, ["#ed8261", "#aa5345", "#7b433b"]);
    box(-22.8, 2.08, -1.12, 3.45, .42, 2.24, ["#ffad7d", "#cb694e", "#8a4c3d"]);
    box(-22.35, 2.44, -.45, .66, 1.22, .92, ["#c4d098", "#384c40", "#293f34"]);
    box(-22.54, 3.56, -.6, 1.04, .18, 1.2, ["#ffdb96", "#795244", "#594539"]);
    box(-19.1, 0, -1.9, 1.86, 2.45, 3.8, ["#fff4b6", "#508767", "#3a614f"]);
    box(-19.2, 2.42, -2.02, 2.02, .24, 4.05, ["#dff2a4", "#79a166", "#58865c"]);
    box(-18.8, 1.24, 1.91, .94, .72, .09, ["#c4e9df", "#add7d4", "#78948c"]);
    for (let i = 0; i < 3; i++) {
      const age = (state.time * 1.2 + i / 3) % 1;
      ctx.globalAlpha = (1 - age) * .55;
      disc(-22 + age * 4, 3.9 + age * 1.2, -.1, .32 + age * .48, "#fff8d2");
    }
    ctx.globalAlpha = 1;

    const objects = state.cargo.map((c) => ({ ...c, type: "crate" }))
      .concat(window.trainRules.visibleStations(state).map((s) => ({ ...s, type: "station" })))
      .concat([...state.players, ...state.bots].map((p) => ({ ...p, type: "player" })));
    objects.sort((a, b) => .24 * (a.x - b.x) + .62 * (a.z - b.z));
    for (const item of objects) {
      const { x, z } = item;
      if (item.type === "crate") {
        const lift = item.y || 0;
        const gold = item.hp ? (item.hp === 2 ? ["#f4d48a", "#bb8958", "#946345"] : ["#f4ae73", "#a15f43", "#854733"]) : ["#806e60", "#58463e", "#473b35"];
        box(x - .65, lift, z - .58, 1.3, item.hp ? 1.06 : .37, 1.16, gold);
        if (item.tied) box(x - .11, 1.064, z - .62, .22, .055, 1.25, ["#e9ffb3", "#547744", "#547744"]);
        if (item.hp) {
          const [sx, sy] = point(x, .67 + lift, z + .61);
          ctx.fillStyle = "#4a382a"; ctx.font = `900 ${unit * .5}px system-ui`; ctx.fillText(String(item.id), sx, sy);
        }
      } else if (item.type === "station") {
        const screen = item.id === "engine" && state.heat > 72 ? "#ff7054" : item.color;
        box(x - .8, 0, z - .55, 1.6, 1.11, 1.03, ["#4a6768", "#294343", "#243737"]);
        box(x - .7, 1.11, z - .45, 1.28, .18, .72, [screen, "#829473", "#54675a"]);
        box(x + .31, 1.27, z - .35, .13, .32, .14, ["#ffeeae", "#bb533c", "#71372d"]);
      } else {
        const bob = item.walk ? Math.abs(Math.sin(state.time * 15)) * .13 : Math.sin(state.time * 3) * .06;
        const feet = item.walk ? Math.sin(state.time * 14) * .21 : 0;
        box(x - .37 + feet, bob, z - .26, .24, .26, .35, ["#465a50", "#2a3b37", "#20302c"]);
        box(x + .12 - feet, bob, z - .26, .24, .26, .35, ["#465a50", "#2a3b37", "#20302c"]);
        box(x - .43, .24 + bob, z - .32, .86, .73, .64, [item.color, item.color, "#7b8964"]);
        disc(x, 1.2 + bob, z + .13, .5, "#ffdfae");
        disc(x - .17, 1.22 + bob, z + .31, .063, "#272b23");
        disc(x + .16, 1.22 + bob, z + .31, .063, "#272b23");
        disc(x - .27, 1.08 + bob, z + .29, .075, "#ffad98");
        disc(x + .26, 1.08 + bob, z + .29, .075, "#ffad98");
        const [mx, my] = point(x, 1.04 + bob, z + .42);
        ctx.beginPath();
        ctx.arc(mx, my, unit * .13, 0.05, Math.PI - 0.05);
        ctx.strokeStyle = "#43352e"; ctx.lineWidth = Math.max(1, unit * .045); ctx.stroke();
        if (item.costume === 1) {
          disc(x - .19, 1.22 + bob, z + .36, .12, "#599681");
          disc(x + .19, 1.22 + bob, z + .36, .12, "#599681");
        }
        if (item.costume === 2) disc(x, 1.6 + bob, z + .03, .42, "#f7a963");
        else if (item.costume === 3) box(x - .46, 1.39 + bob, z - .3, .92, .18, .61, ["#d1f087", "#6b9861", "#548354"]);
        else if (item.costume === 0) box(x - .44, 1.45 + bob, z - .31, .88, .26, .68, ["#465a55", "#293d38", "#20312e"]);
        const [sx, sy] = point(x, 2.12, z);
        ctx.font = `bold ${unit * .49}px system-ui`; ctx.textAlign = "center";
        ctx.fillStyle = "#253a32"; ctx.fillText(item.name, sx + 1, sy + 1);
        ctx.fillStyle = "#fff6d9"; ctx.fillText(item.name, sx, sy);
        if (item.bot) { ctx.fillStyle = "#fff09e"; ctx.font = `900 ${unit * .38}px system-ui`; ctx.fillText(item.task || "KRU", sx, sy - unit * .55); }
      }
    }

    drawHUD(state);
  }

  function drawHUD(state) {
    const scale = width / 1000;
    ctx.save();
    ctx.scale(scale, scale);
    ctx.textAlign = "left";
    ctx.fillStyle = "#23362e";
    ctx.fillRect(0, 0, 1000, 94);
    ctx.fillStyle = "#fff0c7"; ctx.font = "900 26px system-ui";
    ctx.fillText("KERETA TERAKHIR", 24, 33);
    ctx.fillStyle = "#b7d9a9"; ctx.font = "bold 13px system-ui";
    ctx.fillText(state.map.name.toUpperCase(), 25, 53);
    const j = trainRules.junctionInfo(state);
    ctx.fillStyle = "#ffda88"; ctx.font = "bold 12px system-ui";
    const direction = state.report?.junction === state.junction ? " · Laporan terkirim" : "";
    const status = state.distance >= state.map.distance ? "AREA BONGKAR" : j ? `WESEL ${state.junction + 1} · ${Math.max(0, Math.ceil(j.remaining))} m${direction}` : "MENUJU STASIUN";
    ctx.fillText(status, 25, 69);
    const secs = Math.max(0, Math.ceil(state.deadline - state.time));
    const clock = `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, "0")}`;
    ctx.fillStyle = secs < 50 ? "#ff9b85" : "#fff0c7"; ctx.font = "900 29px system-ui";
    ctx.fillText(clock, 905, 40);
    ctx.font = "bold 12px system-ui";
    ctx.fillText("SISA WAKTU", 905, 60);
    for (const [x, title, value, color] of [
      [340, "LAJU", state.speed / 1.88, "#98dae4"],
      [525, "PANAS MESIN", state.heat / 100, state.heat > 76 ? "#ff8d6d" : "#ffe185"],
      [710, "PETI SELAMAT", state.cargo.filter((c) => c.hp > 0).length / 5, "#bcf593"]
    ]) {
      ctx.fillStyle = "#fff0c7"; ctx.font = "bold 13px system-ui"; ctx.fillText(title, x, 31);
      ctx.fillStyle = "#50685b"; ctx.fillRect(x, 42, 142, 12);
      ctx.fillStyle = color; ctx.fillRect(x, 42, 142 * Math.min(value, 1), 12);
    }
    ctx.fillStyle = "#50685b"; ctx.fillRect(25, 76, 950, 5);
    ctx.fillStyle = "#ffe185"; ctx.fillRect(25, 76, 950 * Math.min(1, state.distance / state.map.distance), 5);

    const h = height / scale;
    const active = state.players.filter(({ task }) => task);
    if (state.restriction) {
      const r = state.restriction;
      ctx.font = "bold 13px system-ui";
      ctx.fillStyle = state.speed > r.limit ? "#ff9b85" : "#d4eea9";
      ctx.fillText(`${r.name} · ${Math.max(0, Math.ceil(r.gap))} m · Maks ${Math.round(r.limit / 1.88 * 100)}%`, 340, 67);
    }
    const slots = state.players.length;
    const cardWidth = Math.min(310, (970 - 10 * (slots - 1)) / slots);
    const firstSlot = (1000 - (cardWidth + 10) * slots + 10) / 2;
    for (const [index, { name, color, task }] of state.players.entries()) {
      if (!task) continue;
      const left = firstSlot + index * (cardWidth + 10);
      const top = h - 104;
      ctx.fillStyle = "#253e34";
      ctx.beginPath(); ctx.roundRect(left, top, cardWidth, 89, 12); ctx.fill();
      ctx.font = "bold 14px system-ui"; ctx.fillStyle = color; ctx.textAlign = "left";
      ctx.fillText(`${name} · ${task.title}`, left + 10, top + 19, cardWidth - 20);
      if (task.kind === "knot") {
        const drawingWidth = Math.min(100, cardWidth - 24);
        const x = left + cardWidth / 2 - drawingWidth / 2;
        ctx.fillStyle = "#fff4c7"; ctx.fillRect(x, top + 27, drawingWidth, 55);
        ctx.strokeStyle = "#285247"; ctx.lineWidth = 3; ctx.lineCap = "round"; ctx.beginPath();
        task.pattern.forEach(([px, py], i) => i ?
          ctx.lineTo(x + px * drawingWidth, top + 27 + py * 55) :
          ctx.moveTo(x + px * drawingWidth, top + 27 + py * 55));
        ctx.stroke();
      } else {
        const size = Math.min(48, (cardWidth - 60) / 4);
        ctx.font = "bold 11px system-ui";
        task.source.forEach((color, index) => {
          const x = left + 10 + index * (size + 4);
          ctx.fillStyle = trainTasks.colors[color]; ctx.fillRect(x, top + 29, size, 24);
          ctx.fillStyle = "#202e26"; ctx.fillText(trainTasks.symbols[color], x + 3, top + 45, size - 6);
        });
        ctx.fillStyle = "#eaf7c8";
        ctx.fillText(task.instruction, left + 10, top + 69, cardWidth - 20);
        ctx.font = "bold 12px system-ui";
        ctx.fillText(`A · ${task.progress}/${task.answers.length}`, left + 10, top + 83);
      }
    }
    let text = state.warningUntil > state.time ? state.warning : "";
    if (state.distance >= state.map.distance && !state.result) text = state.speed >= .28 ?
      "Stasiun! Masinis, berhenti di peron." :
      state.humans > 1 && !state.engineSecured ? "Mekanik, amankan mesin sebelum bongkar!" : "Penjaga kargo, sahkan muatan di panel belakang!";
    if (state.result) text = state.result.success ?
      `Misi berhasil · ${state.result.intact}/5 peti sampai!` :
      state.result.passedStation ? "Kereta melewati stasiun" : state.result.overtime ? "Waktu habis" : "Misi gagal";
    if (text) {
      ctx.font = "900 18px system-ui"; ctx.textAlign = "center";
      const textWidth = ctx.measureText(text).width + 38;
      ctx.fillStyle = "#24382e"; ctx.beginPath();
      const bannerY = h - (active.length ? 143 : 73);
      ctx.roundRect(500 - textWidth / 2, bannerY, textWidth, 35, 10); ctx.fill();
      ctx.fillStyle = state.result?.success ? "#c9f797" : "#ffdb8e";
      ctx.fillText(text, 500, bannerY + 23);
    }
    ctx.restore();
  }
  return paint;
};
