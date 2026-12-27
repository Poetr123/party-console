(function (root) {
  const { W, H, clock } = root.BolaRules;
  const { teams } = root.BolaRoster;
  const ink = "#18332e", paper = "#fff4ca";
  const colors = ["#fff0b1", "#faacde", "#cff67d", "#cfbefd"];

  function rect(ctx, x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function box(ctx, x, y, w, h, color, radius = 12) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
  }

  function dot(ctx, x, y, r, color, ry = r) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function write(ctx, value, x, y, size, color = paper, align = "left", weight = 800) {
    ctx.font = weight + " " + size + "px system-ui, sans-serif";
    ctx.fillStyle = color;
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(value, x, y);
  }

  function line(ctx, points, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
    ctx.stroke();
  }

  function mini(ctx, s, players, b) {
    const x = 550, y = 725, w = 180, h = 86;
    box(ctx, x - 8, y - 3, w + 16, h + 6, "#112822");
    rect(ctx, x, y, w, h, "#406c4a");
    ctx.strokeStyle = "#aec8a2"; ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    line(ctx, [[x + w / 2, y], [x + w / 2, y + h]], "#aec8a2", 1);
    const xx = (p) => x + p.x / W * w;
    const yy = (p) => y + p.y / H * h;
    for (const p of players) {
      const t = p.player.team;
      if (t === 0) rect(ctx, xx(p) - 2, yy(p) - 2, 4, 4, teams[0].color);
      else dot(ctx, xx(p), yy(p), 2.6, teams[1].color);
      const i = s.people.findIndex((c) => c.connected && c.focus === p.player);
      if (i >= 0) {
        ctx.strokeStyle = colors[i]; ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.arc(xx(p), yy(p), 4.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    dot(ctx, xx(b), yy(b), 4, ink);
    dot(ctx, xx(b), yy(b), 2.6, "#fff");
  }

  function create(ctx) {
    const stadium = root.BolaStadium.create(ctx);
    const setup = root.BolaSetup.create(ctx);
    return (s) => {
      ctx.save();
      if (["settings", "formation", "countdown"].includes(s.phase)) {
        setup(s);
        ctx.restore();
        return;
      }
      const r = s.phase === "replay" ? s.replay : null;
      const playhead = r ? Math.min(r.frames.length - 1, s.phaseTime * 14) : 0;
      const frame = r?.frames[Math.floor(playhead)], next = r?.frames[Math.ceil(playhead)];
      const sample = (i) => frame[i] + (next[i] - frame[i]) * (playhead % 1);
      const sorted = s.players.flatMap((player, i) => (frame ? frame[i*2] < 0 : player.red) ? [] : [{
        player, x: frame ? sample(i*2) : player.x, y: frame ? sample(i*2+1) : player.y,
        angle: frame?.[47+i*3], stride: frame ? sample(48+i*3) : player.stride, speed: frame?.[49+i*3]
      }]).sort((a,b) => a.y-b.y);
      const b = frame ? {x:sample(44), y:sample(45), z:sample(46)} : s.ball;
      stadium(s,sorted,b,r);
      ctx.scale(ctx.canvas.width / 1280, ctx.canvas.height / 820);
      box(ctx, 22, 21, 376, 47, "#102d34", 6);
      rect(ctx, 22, 25, 5, 39, teams[0].color);
      rect(ctx, 296, 25, 5, 39, teams[1].color);
      write(ctx, "KANCIL", 40, 45, 19, teams[0].color);
      write(ctx, s.score.join(" : "), 154, 44, 24, "#fffbe6", "center");
      write(ctx, "BANGAU", 282, 45, 19, teams[1].color, "right");
      write(ctx, clock(s), 351, 45, 21, "#f3f8e7", "center");
      for (let team=0; team<2; team++) {
        const reds=s.teams[team].filter((p)=>p.red).length;
        for (let n=0;n<reds;n++) rect(ctx, (team ? 205 : 41)+n*7,59,5,7,"#ff655e");
      }
      mini(ctx, s, sorted, b);
      s.people.forEach((c, i) => {
        const p = c.focus;
        if (!p || !c.connected) return;
        const x = i < 2 ? 22 + i * 255 : 757 + (i - 2) * 255;
        box(ctx, x - 7, 727, 194, 77, "#102d34df", 5);
        write(ctx, c.name, x, 746, 15, colors[i]);
        write(ctx, p.name + " · " + p.role + (p.yellow && !p.red ? "  ▪" : ""), x, 772, 22, teams[p.team].color);
        rect(ctx, x, 790, 137, 5, "#456658");
        rect(ctx, x, 790, 137 * p.energy, 5, colors[i]);
      });
      if (r) {
        box(ctx, 346, 121, 588, 66, ink);
        write(ctx, r.title, 640, 142, 25, paper, "center", 950);
        const votes = teams.map((t, i) => t.name + " " + (r.votes.has(i) || !s.people.some((c) => c.team === i && c.connected) ? "✓" : "○"));
        write(ctx, "× skip   " + votes.join("  /  "), 640, 172, 16, "#c0dcb1", "center");
      } else if (s.phase === "restart") {
        box(ctx, 439, 119, 402, 41, ink);
        write(ctx, s.wall < s.noticeUntil ? s.notice + " · " + s.restart.kind : s.restart.kind + " · " + teams[s.restart.team].name, 640, 139, 22, paper, "center");
      } else if (s.phase === "halftime" || s.phase === "fulltime") {
        box(ctx, 390, 277, 500, 219, ink, 26);
        const full = s.phase === "fulltime";
        const title = full ? s.score[0] === s.score[1] ? "Seri" : teams[s.score[0] > s.score[1] ? 0 : 1].name + " menang" : "Jeda babak";
        write(ctx, title, 640, 330, 42, paper, "center", 950);
        write(ctx, s.score.join("  –  "), 640, 389, 38, paper, "center", 950);
        const total = s.possession[0] + s.possession[1];
        const pct = total ? Math.round(s.possession[0] / total * 100) : 50;
        if (full) {
          write(ctx, "Tembakan  " + s.shots.join("  –  "), 640, 437, 19, "#c0dcb1", "center");
          write(ctx, "Penguasaan bola  " + pct + "%  –  " + (100 - pct) + "%", 640, 466, 19, "#c0dcb1", "center");
        } else {
          const status = teams.map((team, i) => team.name + (root.BolaRules.teamReady(s, i) ? " ✓" : " ○"));
          write(ctx, status.join("   /   "), 640, 437, 19, "#d8eec2", "center");
          write(ctx, "△ siap · × formasi (host)", 640, 466, 17, paper, "center");
        }
      } else if (s.wall < s.noticeUntil) {
        box(ctx, 509, 121, 262, 39, ink);
        write(ctx, s.notice, 640, 140, 20, paper, "center");
      }
      ctx.restore();
    };
  }

  function thumbnail(ctx) {
    ctx.save();
    ctx.scale(ctx.canvas.width/440,ctx.canvas.height/275);
    ctx.lineCap = ctx.lineJoin = "round";
    rect(ctx,0,0,440,275,"#20483d");
    for (let i=-100;i<530;i+=28) line(ctx,[[i,0],[i-95,275]],"#285143",2);
    function shape(points,fill,edge=ink,width=4) {
      ctx.beginPath();
      points.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));
      ctx.closePath();
      ctx.fillStyle=fill; ctx.fill();
      ctx.strokeStyle=edge; ctx.lineWidth=width; ctx.stroke();
    }
    function oval(x,y,rx,ry,color,w=4) {
      dot(ctx,x,y,rx,color,ry);
      ctx.lineWidth=w; ctx.strokeStyle=ink; ctx.stroke();
    }
    // Lapangan saku dan dua garis kapur.
    shape([[-55,149],[350,44],[478,159],[57,287]],"#355e46");
    shape([[-55,137],[350,32],[478,147],[57,275]],"#79b967");
    line(ctx,[[-16,137],[346,47],[445,144],[62,253],[-16,137]],"#dcf6a4",3);
    line(ctx,[[179,88],[255,202]],"#dcf6a4",3);
    ctx.save(); ctx.translate(217,147); ctx.rotate(-0.24);
    ctx.beginPath(); ctx.ellipse(0,0,49,25,0,0,2*Math.PI); ctx.stroke(); ctx.restore();
    // Jaring gawang di belakang kiper.
    shape([[303,88],[309,40],[390,28],[403,73]],"#588f7b");
    for (let i=1;i<6;i++) line(ctx,[[310+i*13,41-i*2],[305+i*16,86-i*2]],"#acd7a6",2);
    for (let i=1;i<4;i++) line(ctx,[[309-i,41+i*11],[390+i*3,29+i*11]],"#acd7a6",2);
    line(ctx,[[302,87],[309,40],[390,28],[404,74]],ink,8);
    line(ctx,[[302,87],[309,40],[390,28],[404,74]],paper,4);
    function mascot(x,y,k,tilt,color,pose) {
      ctx.save(); ctx.translate(x,y); ctx.scale(k,k);
      dot(ctx,3,38,29,"#426c4b",7);
      ctx.rotate(tilt);
      oval(-19,28,12,8,color);
      oval(pose==="kick"?36:18,pose==="kick"?12:29,13,8,color);
      oval(-34,8,9,8,color);
      oval(0,0,36,34,color);
      ctx.save(); ctx.clip();
      // Kelim kaus mengikuti perut bulat.
      ctx.fillStyle=pose==="kick"?"#e8ad44":"#55adaa";
      ctx.beginPath(); ctx.ellipse(0,36,40,15,-0.12,0,2*Math.PI); ctx.fill();
      ctx.restore();
      dot(ctx,-17,-16,6,"#ffffff85",3);
      if (pose==="kick") {
        line(ctx,[[-11,-5],[-5,-8],[0,-5]],ink,3.8);
        oval(13,-4,3.4,5,ink,1);
        line(ctx,[[2,7],[8,11],[15,9],[19,5]],ink,3.2);
        dot(ctx,-11,5,5,"#f3a579",2.7);
      } else {
        oval(-10,-5,3,5,ink,1); oval(5,-6,3,5,ink,1);
        oval(-3,8,5,5.5,ink,1);
        line(ctx,[[-15,-14],[-6,-12]],ink,3);
        line(ctx,[[1,-13],[10,-17]],ink,3);
      }
      ctx.restore();
    }
    mascot(350,80,0.51,-0.13,"#ffa575","keeper");
    line(ctx,[[42,201],[71,195]],"#e9fac4",4);
    line(ctx,[[39,213],[59,210]],"#e9fac4",3);
    mascot(104,182,1.08,-0.29,"#80e0db","slip");
    // Tetes keringat bek yang salah langkah.
    shape([[65,137],[58,130],[57,136],[60,140]],"#a9f4eb",ink,1.8);
    mascot(205,139,1.44,-0.17,"#ffe077","kick");
    line(ctx,[[267,152],[287,146]],"#fff4ca",4);
    line(ctx,[[275,159],[293,154]],"#fff4ca",3);
    ctx.save(); ctx.translate(316,131); ctx.rotate(-0.22);
    oval(0,0,22,22,"#fff6d8",3.5);
    shape([[-5,-8],[4,-9],[9,-1],[3,6],[-6,3]],ink,ink,1.5);
    shape([[-20,-7],[-15,-11],[-13,-3],[-19,2]],ink,ink,1);
    shape([[10,-17],[16,-13],[17,-7],[11,-10]],ink,ink,1);
    shape([[5,16],[14,12],[13,17],[7,20]],ink,ink,1);
    ctx.restore();
    ctx.restore();
  }
  root.BolaRender = { create, thumbnail };
})(window);
