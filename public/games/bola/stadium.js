// Stadion dan kamera pinggir lapangan
(function (root) {
  const { W, H, mouth, clamp, chargePower } = root.BolaRules;
  const ink = "#102d34";
  const skin = ["#d79565", "#9d5c40", "#f2b384", "#774531", "#b97750"];
  const focusColors = ["#fff3b0","#ffb3e5","#cafa96","#cfc0ff"];
  const hair = ["#292726", "#352b26", "#623d2d", "#221f23"];
  const rings = Array.from({ length: 9 }, (_, i) => [Math.cos(i * Math.PI / 4), Math.sin(i * Math.PI / 4)]);
  function texture(w, h, paint) {
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    paint(canvas.getContext("2d"));
    return canvas;
  }

  function turf() {
    const w = Math.ceil(W/2), h = Math.ceil(H/2);
    return texture(w, h, (g) => {
      g.scale(w/W, h/H);
      for (let x = 0; x < W; x += 70) {
        g.fillStyle = x % 140 ? "#54ad56" : "#60b95c";
        g.fillRect(x, 0, 70, H);
      }
      let seed = 9;
      const random = () => ((seed = Math.imul(seed, 1664525) + 1013904223 | 0) >>> 0) / 4294967296;
      for (let i = 0; i < 18000; i++) {
        g.fillStyle = i % 2 ? "#fffac416" : "#215b3826";
        g.fillRect(random() * W, random() * H, 1 + random() * 3, 2);
      }
      const sun = g.createLinearGradient(0, H, W, 0);
      sun.addColorStop(0, "#15483535"); sun.addColorStop(0.6, "#fff7ae05"); sun.addColorStop(1, "#fff5ad40");
      g.fillStyle = sun; g.fillRect(0, 0, W, H);

    });
  }

  function pitchLines() {
    const lines = [];
    function rect(x,y,w,h) {
      lines.push([[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]]);
    }
    function arc(x,y,r,a,b) {
      const steps = Math.ceil((b-a)*12);
      lines.push(Array.from({length:steps+1},(_,i)=>{
        const t=a+(b-a)*i/steps;
        return [x+r*Math.cos(t),y+r*Math.sin(t)];
      }));
    }
    rect(0,0,W,H);
    lines.push([[W/2,0],[W/2,H]]);
    arc(W/2,H/2,155,0,Math.PI*2);
    for (const side of [1,-1]) {
      const x=side===1?0:W, angle=side===1?0:Math.PI;
      rect(x,H/2-343,side*280,686);
      rect(x,H/2-156,side*93,312);
      arc(x+side*187,H/2,155,angle-0.927,angle+0.927);
      arc(x,0,17,side===1?0:Math.PI/2,side===1?Math.PI/2:Math.PI);
      arc(x,H,17,side===1?-Math.PI/2:Math.PI,side===1?0:1.5*Math.PI);
    }
    return lines;
  }

  function grandstand() {
    return texture(1024, 172, (g) => {
      g.fillStyle = "#294455"; g.fillRect(0, 0, 1024, 172);
      const shirts = ["#faad71","#fee78a","#79b7bf","#f6ebcb","#729b85","#253e55","#de8976"];
      for (let row = 0; row < 9; row++) {
        g.fillStyle = "#657d83"; g.fillRect(0, row * 18 + 14, 1024, 3);
        for (let i = 0; i < 94; i++) {
          const j = (i * 59 + row * 73 + i * row * 17) % 91;
          const x = i * 11 + row % 2 * 4, y = row * 18 + j % 5;
          if (i % 24 > 21 || j % 13 === 0) continue;
          g.fillStyle = skin[j % 5]; g.fillRect(x + 2, y, 5, 6);
          g.fillStyle = shirts[j % 7]; g.fillRect(x, y + 6, 9, 8);
        }
      }
      g.fillStyle = "#1e3948"; g.fillRect(0, 0, 1024, 5);
      g.fillRect(0, 163, 1024, 9);
    });
  }

  function create(ctx) {
    const grass = turf(), seats = grandstand(), markings = pitchLines();
    const cam = { x: W / 2, y: H / 2, last: null };
    const width = ctx.canvas.width, height = ctx.canvas.height;
    const focal = width * 0.94;
    function project(x, y, z = 0) {
      const dy = y - cam.y;
      const k = focal / Math.max(90, 1110 - dy * 0.8 - z * 0.6);
      return { x: width / 2 + (x - cam.x) * k, y: height * 0.49 + (dy * 0.6 - z * 0.8) * k, k };
    }
    function polygon(points, fill) {
      ctx.fillStyle = fill; ctx.beginPath();
      points.forEach((q, i) => i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y));
      ctx.closePath(); ctx.fill();
    }
    function stroke(a, b, color, size) {
      ctx.strokeStyle = color; ctx.lineWidth = size;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    function ellipse(p, rx, ry, color) {
      ctx.beginPath(); ctx.ellipse(p.x, p.y, rx * p.k, ry * p.k, 0, 0, 2 * Math.PI);
      ctx.fillStyle = color; ctx.fill();
    }
    function scenery() {
      ctx.fillStyle = "#bddedb"; ctx.fillRect(0, 0, width, height);
      // Atap bergerigi, kisi baja, dan tribun memanjang.
      const top = project(0, -92, 210), base = project(0, -92, 0);
      for (let x = -2100; x < W + 2100; x += 650) {
        const l = project(x, -92), r = project(x + 650, -92);
        if (r.x < 0 || l.x > width) continue;
        ctx.drawImage(seats, l.x, top.y, r.x - l.x + 1, base.y - top.y);
        polygon([project(x,-92,208),project(x+650,-92,208),project(x+650,-174,244),project(x,-174,244)], "#304b53");
        for (let j = 0; j < 650; j += 130) {
          stroke(project(x+j,-92,202),project(x+j+65,-92,177),"#ccd7c8",2);
          stroke(project(x+j+65,-92,177),project(x+j+130,-92,202),"#ccd7c8",2);
        }
      }
      ctx.fillStyle = "#418b63"; ctx.fillRect(0, base.y, width, height - base.y);
      for (let x = -1260, i = 0; x < W + 1260; x += 210, i++) {
        const l = project(x,-49), r = project(x+210,-49), top = project(x,-49,21);
        if (r.x < 0 || l.x > width) continue;
        ctx.fillStyle = ["#174e54","#ffd165","#ebf4df"][i % 3];
        ctx.fillRect(l.x,top.y,r.x-l.x+1,l.y-top.y);
        ctx.fillStyle = i % 3 ? "#194b4c" : "#f4f5ce";
        ctx.font = "900 " + Math.max(8,(l.y-top.y)*0.73) + "px system-ui";
        ctx.textAlign = "center"; ctx.textBaseline = "middle";
        ctx.fillText(["BOLA RIBUT","KANCIL FC","BANGAU FC"][i%3],(l.x+r.x)/2,(l.y+top.y)/2);
      }
      for (let y = 0; y < H; y += 16) {
        const next = Math.min(H, y + 16), l = project(0,y), r = project(W,y), bottom = project(0,next);
        if (l.y > height) break;
        if (bottom.y < 0) continue;
        const v = grass.height / H;
        ctx.drawImage(grass, 0, y*v, grass.width, (next-y)*v,
          l.x, l.y, r.x-l.x, bottom.y-l.y+0.6);
      }
      ctx.beginPath();
      for (const path of markings) for (let i=0;i<path.length;i++) {
        const p=project(...path[i]);
        if (i===0) ctx.moveTo(p.x,p.y);
        else ctx.lineTo(p.x,p.y);
      }
      ctx.strokeStyle="#e9f2d2"; ctx.lineWidth=2.1; ctx.stroke();
      for (const x of [W/2,187,W-187]) ellipse(project(x,H/2),2.6,1.7,"#e9f2d2");
      for (const x of [0, W]) {
        for (const y of [0,H]) {
          const flag = project(x,y,28);
          stroke(project(x,y),flag,"#fff5d1",2);
          polygon([flag,project(x+13,y,26),project(x,y,18)],"#ff895c");
        }
      }
    }
    function goal(x, side) {
      const near = H/2 + mouth, far = H/2 - mouth, back = x + side * 38;
      const edge = project(x, far);
      if ((side < 0 && edge.x < -8) || (side > 0 && edge.x > width+8)) return;
      function bar(x1,y1,z1,x2,y2,z2,col,w) { stroke(project(x1,y1,z1),project(x2,y2,z2),col,w); }
      polygon([project(back,far),project(back,near),project(back,near,39),project(back,far,39)],"#f3faff29");
      for (let y = far; y <= near; y += 8) {
        bar(back,y,0,back,y,39,"#ecffea9c",1); bar(back,y,39,x,y,44,"#e0efcf9c",1);
      }
      for (let z = 0; z <= 39; z += 7) bar(back,far,z,back,near,z,"#e5f6dbb0",1);
      for (const y of [near,far]) {
        bar(x,y,0,x,y,44,"#fbffe9",3.5); bar(x,y,44,back,y,39,"#dae6d6",2);
        bar(back,y,39,back,y,0,"#d5e7ce",2);
      }
      bar(x,far,44,x,near,44,"#fffbea",4);
    }

    function athlete(p, x, y, angle, stride, speed, wall) {
      const pos = project(x,y);
      if (pos.x < -60 || pos.x > width+60 || pos.y < -10 || pos.y > height+85) return;
      const fx = Math.cos(angle), fy = Math.sin(angle);
      const gait = Math.sin(stride) * Math.min(1,speed/115);
      const bob = Math.abs(gait)*1.7;
      const slide = Math.max(0,1-(wall-(p.slideAt ?? -10))/0.7);
      function foot(side, fore, z) {
        fore += slide*(22-z*0.77);
        return project(x-side*fy+fore*fx,y+side*fx+fore*fy,z*(1-slide*0.62));
      }
      const kit = p.role === "GK" ? ["#fa7b88","#c94768","#8d3557"] :
        p.team ? ["#51d9fa","#198ec3","#115b8b"] : ["#ffe675","#ffbd38","#d28426"];
      const shorts = p.team ? "#17304e" : "#284733", flesh = skin[p.id%5];
      const shoot = Math.max(0,1-Math.abs(wall-(p.kickAt ?? -10)-0.12)/0.28);
      function limb(side) {
        const swing = side*gait;
        const reach = side===1 ? shoot*12 : 0;
        const hip = foot(side*4,0,20+bob);
        const knee = foot(side*4,2+swing*6+reach*0.55,12+bob);
        const ankle = foot(side*4,swing*10+reach,3+Math.max(0,-swing)*4+reach*0.4);
        stroke(hip,knee,flesh,5.8*pos.k); stroke(knee,ankle,kit[0],4.4*pos.k);
        stroke(ankle,foot(side*4,swing*10+reach+4,2+Math.max(0,-swing)*4+reach*0.4),ink,4.2*pos.k);
      }
      ctx.lineCap = "round";
      limb(fx>0?-1:1); limb(fx>0?1:-1);
      function body(z1,z2,r1,r2,palette) {
        const faces = [];
        for (let i=0;i<8;i++) {
          const [ax,ay] = rings[i], [bx,by] = rings[i+1];
          const nx = (ax+bx)/2, ny = (ay+by)/2;
          const depth = nx*fx+ny*fy;
          if (depth < -0.25) continue;
          const light = (-nx*fy+ny*fx)*-0.64-depth*0.18;
          faces.push({ depth, color:palette[light>0.16?0:light< -0.35?2:1],
            points:[foot(ax*r1,ay*r1*0.68,z1+bob),foot(bx*r1,by*r1*0.68,z1+bob),
              foot(bx*r2,by*r2*0.68+1.5,z2+bob),foot(ax*r2,ay*r2*0.68+1.5,z2+bob)] });
        }
        faces.sort((a,b)=>a.depth-b.depth).forEach((f)=>polygon(f.points,f.color));
      }
      body(18,24,6.7,6.1,[shorts,shorts,"#192f32"]);
      body(24,36,6.1,8.1,kit);
      for (const side of [-1,1]) {
        const shoulder = foot(side*6.7,1,34+bob);
        const elbow = foot(side*9,-side*gait*5,28+bob);
        stroke(shoulder,elbow,kit[side===1?0:1],5*pos.k);
        stroke(elbow,foot(side*10,3-side*gait*7,24+bob),flesh,3.5*pos.k);
      }
      stroke(foot(-3.4,1,36+bob),foot(3.4,1,36+bob),shorts,1.8*pos.k);
      if (fy < -0.2 && pos.k > 0.8) {
        const back=foot(0,-4,30+bob);
        ctx.font="bold "+Math.round(7.6*pos.k)+"px system-ui";
        ctx.fillStyle=ink; ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.fillText(p.number,back.x,back.y);
      }
      const head = foot(0,2,42+bob);
      ellipse(head,5.6,6.6,flesh);
      ellipse(foot(0,1,46+bob),5.9,3.6+(p.id%3)*0.55,hair[p.id%4]);
      if (fy > -0.45) {
        ellipse(foot(-2.1,6,42+bob),0.75,0.95,ink);
        ellipse(foot(2.1,6,42+bob),0.75,0.95,ink);
      }
      ctx.lineCap = "butt";
    }

    function draw(s, players, b, replay) {
      const elapsed = clamp(s.wall-(cam.last ?? s.wall),0,0.1);
      const ease = cam.last===null || (s.phase==="restart" && Math.abs(b.x-cam.x)>650) ? 1 : 1-Math.exp(-5*elapsed);
      cam.last = s.wall;
      const lead = replay ? 0 : clamp((b.owner?.vx || b.vx || 0)*0.31,-100,100);
      cam.x += (clamp(b.x+lead,310,W-310)-cam.x)*ease;
      cam.y += (clamp(b.y*0.78+H*0.11,145,H-145)-cam.y)*ease;
      scenery();
      for (const x of [0,W]) goal(x,x===0?-1:1);
      if (s.phase === "restart" && Number.isFinite(s.restart.offsideLine) && s.wall < s.noticeUntil) {
        const x = s.restart.offsideLine;
        stroke(project(x,0),project(x,H),"#ffe99a",3);
      }
      for (const q of players) ellipse(project(q.x+9,q.y+4),15,4.8,"#194a3a55");
      ellipse(project(b.x+b.z*0.3,b.y+1),5,2.8,"#1f563a70");
      for (const [i,c] of s.people.entries()) {
        if (replay || !c.connected || !c.focus) continue;
        const p = c.focus, pos = project(p.x,p.y);
        const color = focusColors[i];
        ctx.strokeStyle=color; ctx.lineWidth=2.6; ctx.beginPath();
        ctx.ellipse(pos.x,pos.y,14*pos.k,5*pos.k,0,0,2*Math.PI); ctx.stroke();

      }
      for (const q of players) {
        const p = q.player;
        athlete(p,q.x,q.y,q.angle ?? p.facing ?? (p.team ? Math.PI : 0),q.stride ?? p.stride ?? 0,
          q.speed ?? Math.hypot(p.vx,p.vy),s.wall);
        if (!replay && s.people.some((c)=>c.connected && c.focus===p)) {
          const pos=project(q.x,q.y,57);
          ctx.font="bold 14px system-ui"; ctx.textAlign="center"; ctx.textBaseline="middle";
          const w=ctx.measureText(p.name).width+14;
          ctx.fillStyle="#10313be6"; ctx.fillRect(pos.x-w/2,pos.y-9,w,18);
          ctx.fillStyle="#fffde5"; ctx.fillText(p.name,pos.x,pos.y);
        }
      }
      // Tenaga tetap terbaca saat dua pemain berpapasan.
      const carrier = !replay && b.owner;
      if (carrier) {
        const index = s.people.findIndex((c) => c.connected && c.focus === carrier);
        if (index >= 0) {
          const controls = s.people[index];
          const hold = ["a","b","x","y"].map((key) => controls.held[key])
            .find((press) => press?.ball && press.player === carrier);
          if (hold) {
            const pos = project(carrier.x,carrier.y);
            const power = chargePower(s.wall-hold.at);
            ctx.fillStyle = ink;
            ctx.fillRect(pos.x-26,pos.y+9,52,8);
            ctx.fillStyle = focusColors[index];
            ctx.fillRect(pos.x-24,pos.y+11,48*power,4);
          }
        }
      }
      const bp=project(b.x,b.y,b.z+4.3);
      ellipse(bp,5,5,"#303d43"); ellipse(bp,4.2,4.2,"#fff9dc");
      ellipse({...bp,x:bp.x+bp.k},1.7,1.7,"#293447");
    }

    return draw;
  }
  root.BolaStadium = { create };
})(window);
