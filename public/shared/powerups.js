(function registerPowerups(root) {
  function skill(id, name, glyph, color, description, trigger, gameplay = {}) {
    return { id, name, glyph, color, description, trigger, ...gameplay };
  }

  const powers = {
    tank: [
      skill("shield", "Tameng", "shield", "#89eacb", "Menahan tembakan selama 5 detik.", "Otomatis"),
      skill("confusing", "Confusion", "spiral", "#eab4ff", "Membalik kontrol lawan selama 3 detik.", "Otomatis"),
      skill("triple", "Tiga Laras", "triple", "#a9d9ff", "Tembakan A menyebar menjadi tiga peluru.", "A"),
      skill("speed", "Turbo", "bolt", "#eafa7d", "Menambah kecepatan gerak dan laju tembak.", "Otomatis"),
      skill("damage", "Peluru Berat", "burst", "#ff9e70", "Tembakan A memberi damage lebih besar.", "A"),
      skill("heal", "Pulih", "heart", "#ffa4ae", "Memulihkan hingga 3 HP.", "Otomatis"),
      skill("meteor", "Meteor Shot", "meteor", "#ffb96b", "Tembakan A menjadi peluru besar yang bisa melumpuhkan lawan.", "A"),
      skill("cruise", "Roket Pelacak", "rocket", "#88eac6", "Menyiapkan dua roket yang mengejar tank lawan.", "A"),
      skill("circle", "Tembak Melingkar", "orbit", "#facafb", "Tembakan A menyebar ke segala arah.", "A")
    ],
    dodge: [
      skill("shockwave", "Gelombang", "wave", "#66ccff", "Mendorong lawan di sekitar titik gelombang.", "B", { type: "attack", duration: 3000 }),
      skill("freeze_pulse", "Beku", "flake", "#88e0ff", "Membekukan lawan di sekitar selama 3 detik.", "B", { type: "attack", duration: 3000 }),
      skill("reverse_control", "Balik Arah", "turn", "#ff9cba", "Membalik arah gerak lawan terdekat.", "B", { type: "attack", duration: 3000 }),
      skill("trap_mine", "Ranjau", "mine", "#ff8a61", "Memasang jebakan yang meledak saat didekati lawan.", "B", { type: "attack", duration: 5000 }),
      skill("gravity_push", "Magnet", "magnet", "#80dbad", "Membuat zona yang menarik lawan.", "B", { type: "attack", duration: 4000 }),
      skill("chain_dash", "Dash Rantai", "chain", "#ffaa44", "Mengisi ulang dash dan memperpendek jedanya.", "B", { type: "attack", duration: 6000 }),
      skill("speed_boost", "Sprint", "boot", "#44ff99", "Berlari lebih cepat selama 5 detik.", "A", { type: "buff", duration: 5000 }),
      skill("ghost_mode", "Hantu", "ghost", "#d9fff1", "Menembus dinding dan menghindari hazard selama 3 detik.", "A", { type: "buff", duration: 3000 }),
      skill("tiny_body", "Mungil", "shrink", "#ffee88", "Mengecilkan badan selama 7 detik.", "A", { type: "buff", duration: 7000 }),
      skill("heal_core", "Pulih", "heart", "#55ff99", "Memulihkan hingga 3 HP.", "Otomatis", { type: "heal", duration: 0 })
    ],
    push: [
      skill("rocket", "Roket", "rocket", "#ff9d68", "Sundulan mendorong lebih jauh.", "A", { duration: 5000, force: 1.45 }),
      skill("anchor", "Jangkar", "anchor", "#83cfff", "Mengurangi kekuatan dorongan lawan.", "B", { duration: 5000, resistance: 0.45 }),
      skill("rubber", "Karet", "spring", "#ff9cc3", "Memantulkan sebagian dorongan ke penyerang.", "B", { duration: 4000, reflect: 0.55 }),
      skill("sprint", "Sepatu", "boot", "#caff75", "Meningkatkan laju gerak selama 6 detik.", "A", { duration: 6000, speed: 1.32 }),
      skill("turbo", "Turbo", "bolt", "#ffd979", "Memperpendek jeda sundulan.", "A", { duration: 6000, recharge: 0.53 }),
      skill("ice", "Es Licin", "flake", "#bdf5ff", "Membuat lawan yang tersundul sulit mengerem.", "A", { duration: 5000, ice: true }),
      skill("vortex", "Pusaran", "spiral", "#89f4ba", "Menarik pemain di sekitar selama 4 detik.", "B", { duration: 4000, pull: true }),
      skill("guard", "Benteng", "tower", "#f8f2b9", "Memperpanjang durasi pertahanan.", "B", { duration: 6000, guard: 1.9 }),
      skill("rescue", "Tali Aman", "ring", "#ffcb9a", "Menarikmu kembali sekali jika terlempar keluar.", "B", { duration: 7000, rescue: true }),
      skill("reset", "Isi Ulang", "battery", "#d7ff95", "Mengisi ulang sundulan dan pertahanan.", "Otomatis", { duration: 0 })
    ],
    comet: [
      skill("pulse", "Gelombang", "wave", "#ffa87c", "Mendorong kurir lain dan menjatuhkan satu muatan mereka.", "A"),
      skill("magnet", "Magnet", "magnet", "#9aebef", "Menarik komet lepas dari jarak jauh selama 3 detik.", "B"),
      skill("nova", "Supernova", "burst", "#ff9f83", "Gelombang lebih lebar dan dapat menjatuhkan dua komet.", "A"),
      skill("tractor", "Magnet Raksasa", "orbit", "#98ebd4", "Menarik komet dari jarak lebih jauh selama 5 detik.", "B"),
      skill("gold", "Komet Emas", "gem", "#ffcf64", "Bernilai 3 poin ketika disetor ke portal.", "Setor")
    ]
  };

  function drawPowerIcon(ctx, power, x, y, size) {
    if (!power) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(size / 44, size / 44);
    ctx.lineWidth = 2.5;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#182c25";
    ctx.fillStyle = power.color;
    ctx.beginPath();
    ctx.roundRect(-20, -20, 40, 40, 10);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#182c25";

    const line = (...points) => {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.stroke();
    };
    const shape = (...points) => {
      ctx.beginPath();
      ctx.moveTo(points[0], points[1]);
      for (let i = 2; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
      ctx.closePath();
      ctx.fill();
    };
    const circle = (cx, cy, radius, fill = false) => {
      ctx.beginPath();
      ctx.arc(cx, cy, radius, 0, Math.PI * 2);
      if (fill) ctx.fill();
      else ctx.stroke();
    };

    switch (power.glyph) {
      case "shield": shape(-11, -9, 0, -13, 11, -9, 10, 3, 5, 10, 0, 13, -6, 9, -10, 3); break;
      case "spiral": {
        const points = [];
        for (let i = 0; i <= 28; i++) {
          const angle = i * 0.37;
          points.push(Math.cos(angle) * i * 0.44, Math.sin(angle) * i * 0.44);
        }
        line(...points);
        break;
      }
      case "triple":
        for (const dx of [-8, 0, 8]) shape(dx - 2, 10, dx - 2, -3, dx, -9 - (dx === 0 ? 4 : 0), dx + 2, -3, dx + 2, 10);
        break;
      case "bolt": shape(1, -13, 10, -13, 3, -3, 10, -3, -3, 14, -2, 3, -10, 3); break;
      case "burst": shape(0, -14, 4, -6, 13, -9, 8, -1, 14, 5, 5, 6, 3, 14, -3, 7, -12, 10, -8, 1, -14, -5, -5, -6); break;
      case "heart": circle(-5, -4, 6, true); circle(5, -4, 6, true); shape(-10, -1, 10, -1, 0, 12); break;
      case "meteor": circle(4, 4, 7, true); line(-12, -12, -3, -3); line(-13, -5, -8, 0); line(-4, -13, 1, -8); break;
      case "rocket": shape(-9, 5, -7, -3, 7, -13, 13, -12, 12, -5, 2, 8, -6, 9); line(-7, 10, -12, 14); break;
      case "orbit":
        circle(0, 0, 10); circle(0, 0, 3, true);
        for (const [cx, cy] of [[0, -10], [9, 5], [-9, 5]]) circle(cx, cy, 3, true);
        break;
      case "wave": circle(0, 0, 12); circle(0, 0, 7); circle(0, 0, 2, true); break;
      case "flake":
        for (let i = 0; i < 6; i++) {
          ctx.save(); ctx.rotate(i * Math.PI / 3); line(0, 0, 0, -12); line(-3, -9, 0, -6, 3, -9); ctx.restore();
        }
        break;
      case "turn": line(-11, -5, 11, -5, 5, -11); line(11, 5, -11, 5, -5, 11); break;
      case "mine": circle(0, 2, 8, true); line(-12, 3, 12, 3); line(0, -13, 0, -5); line(7, -9, 4, -6); break;
      case "magnet": line(-9, -10, -9, 6, -4, 11, 4, 11, 9, 6, 9, -10); line(-12, -5, -6, -5); line(6, -5, 12, -5); break;
      case "chain": circle(-5, 5, 5); circle(5, -5, 5); line(-3, 3, 3, -3); break;
      case "boot": shape(-8, -11, 0, -10, 1, -2, 10, 1, 12, 8, -11, 8); line(-10, 12, 11, 12); break;
      case "ghost": circle(0, -3, 9); line(-9, -3, -9, 11, -4, 7, 0, 11, 4, 7, 9, 11, 9, -3); circle(-3, -3, 1, true); circle(3, -3, 1, true); break;
      case "shrink": line(-11, -11, -4, -4, -4, -10); line(11, 11, 4, 4, 4, 10); shape(-4, 4, 4, -4, -4, -4); break;
      case "anchor": circle(0, -9, 3); line(0, -6, 0, 11); line(-11, 3, -8, 9, 0, 12, 8, 9, 11, 3); line(-6, -2, 6, -2); break;
      case "spring": line(-11, -10, 11, -10, -9, -4, 9, 2, -9, 8, 11, 11); break;
      case "tower": shape(-11, 11, -9, -3, -11, -11, -5, -11, -5, -6, 4, -6, 4, -11, 10, -11, 8, -3, 11, 11); break;
      case "ring": circle(0, 0, 12); circle(0, 0, 5); line(-10, -7, -4, -3); line(10, 7, 4, 3); break;
      case "battery": ctx.strokeRect(-11, -7, 20, 14); ctx.fillRect(11, -3, 3, 6); ctx.fillRect(-8, -4, 10, 8); break;
      case "gem": shape(0, -13, 10, -3, 0, 12, -10, -3); break;
    }
    ctx.restore();
  }

  if (typeof module === "object" && module.exports) module.exports = powers;
  else {
    root.partyPowers = powers;
    root.drawPowerIcon = drawPowerIcon;
  }
})(globalThis);
