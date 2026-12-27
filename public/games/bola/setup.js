// Ruang ganti dan papan taktik
(function (root) {
  const ink = "#173d33", grass = "#a2d779", cream = "#fff4ce";
  const kits = [
    { paint: "#ffda64", shade: "#df9d39", pale: "#fff0ad", name: "Kancil" },
    { paint: "#92e5dc", shade: "#56adae", pale: "#d5faf0", name: "Bangau" }
  ];
  const statNames = ["Lari", "Umpan", "Tembak", "Tackle", "Refleks"];
  const script = document.currentScript?.src;
  let fontRevision = 0;
  if (script && typeof FontFace === "function" && document.fonts) {
    for (const [file, weight, style] of [["Bold","700","normal"],["BlackItalic","900","italic"]]) {
      const url = new URL("fonts/Lato-" + file + ".woff2", script);
      const font = new FontFace("Bola Club", 'url("' + url.href + '")', { weight, style });
      font.load().then(() => { document.fonts.add(font); fontRevision++; }).catch(() => {});
    }
  }

  function create(g) {
    function text(str,x,y,size,color=ink,display=false,align="left",maxWidth) {
      g.font = (display ? "italic 900 " : "700 ") + size + 'px "Bola Club", sans-serif';
      g.fillStyle=color; g.textAlign=align; g.textBaseline="middle";
      if (maxWidth) g.fillText(str,x,y,maxWidth);
      else g.fillText(str,x,y);
    }
    function panel(x,y,w,h,color,r=12,edge=0) {
      g.beginPath(); g.roundRect(x,y,w,h,r); g.fillStyle=color; g.fill();
      if (edge) { g.lineWidth=edge; g.strokeStyle=ink; g.stroke(); }
    }
    function oval(x,y,rx,ry,color,edge=0,angle=0) {
      g.beginPath(); g.ellipse(x,y,rx,ry,angle,0,Math.PI*2); g.fillStyle=color; g.fill();
      if(edge) { g.strokeStyle=ink; g.lineWidth=edge; g.stroke(); }
    }
    function path(points,color,weight=2,fill=false) {
      g.beginPath(); points.forEach(([x,y],i)=> i ? g.lineTo(x,y) : g.moveTo(x,y));
      if(fill) { g.closePath(); g.fillStyle=color; g.fill(); }
      else { g.strokeStyle=color; g.lineWidth=weight; g.stroke(); }
    }

    function mascot(t,x,y,k,angle=0,number=0) {
      const kit=kits[t];
      g.save(); g.translate(x,y); g.scale(k,k); g.rotate(angle);
      if(t) g.scale(-1,1);
      oval(2,50,49,9,"#173d333b");
      oval(-23,38,18,12,kit.shade,4,-0.23);
      oval(26,34,18,11,kit.shade,4,-0.40);
      if(!t) {
        oval(-28,-40,11,23,kit.shade,4,-0.48); oval(-26,-43,4,11,kit.pale,0,-0.48);
        oval(16,-44,10,21,kit.paint,4,0.33);
      } else {
        path([[-30,-29],[-41,-51],[-22,-46],[-24,-59],[1,-40]],ink,2,true);
        path([[-29,-32],[-35,-46],[-17,-40],[-19,-51],[1,-38]],cream,2,true);
      }
      oval(0,0,49,44,t?"#fff8df":kit.paint,4);
      g.save(); g.clip();
      oval(-5,41,56,19,kit.shade,0,-0.15);
      path([[-53,17],[-47,27],[48,4],[50,-5]],kit.paint,1,true);
      g.restore();
      if(t) {
        path([[29,-3],[71,3],[34,12]],ink,2,true);
        path([[32,0],[61,3],[35,8]],"#ffb750",2,true);
        path([[-14,-18],[-5,-14]],ink,3);
        oval(-5,-6,3,5,ink); oval(19,-10,3,5,ink);
        oval(-30,5,13,7,kit.paint,0,-0.47);
      } else {
        oval(17,7,20,13,kit.pale);
        oval(32,1,5,3.5,ink);
        path([[-13,-4],[-7,-8],[-2,-5]],ink,3);
        oval(18,-10,3.2,5,ink);
        path([[12,8],[18,11],[24,8]],ink,2.5);
        oval(-18,4,6,3,"#ed9664");
        oval(-22,-19,5,3,cream,0,-0.5);
      }
      if(number) {
        if(number%3===0) {
          path([[-37,-26],[16,-37],[35,-27],[-37,-17]],kit.shade,1,true);
          path([[-37,-24],[13,-34]],cream,3);
        } else if(number%3===1) {
          oval(-19,-32,15,5,kit.shade,2,-0.28);
        }
        if(t) g.scale(-1,1);
        text(String(number),0,29,13,ink,true,"center");
      }
      g.restore();
    }

    function football(x,y,r) {
      g.save(); g.translate(x,y); g.scale(r/20,r/20);
      oval(0,0,20,20,cream,3);
      path([[-6,-4],[1,-8],[8,-3],[6,5],[-3,6]],ink,1,true);
      path([[-17,-6],[-11,-11],[-14,-15]],ink,1,true);
      path([[9,13],[15,8],[16,13],[11,16]],ink,1,true);
      g.restore();
    }

    function chip(x,y,key,label) {
      panel(x,y-17,34,34,"#ffda64",10,2);
      text(key,x+17,y+1,21,ink,true,"center");
      text(label,x+44,y,20,ink);
    }

    function backdrop() {
      panel(0,0,1440,810,"#e4f3b6",0);
      for(let x=-260;x<1500;x+=94)
        path([[x,810],[x+304,0]],"#d7eaa8",2);
      path([[1164,0],[1440,0],[1440,810],[954,810]],"#d1eaa1",1,true);
      for(let j=0;j<5;j++) path([[1280+j*24,0],[981+j*24,810]],"#c6e398",3);
    }
    function header(title, formation, s) {
      football(67,61,23);
      text("Bola Ribut",105,38,19,"#426544",true);
      text(title,101,83,54,ink,true);
      const ready=s.people.filter((c)=>c.ready && c.connected).length;
      const sides=kits.map((_,t)=>s.people.filter((c)=>c.team===t).length || "Bot");
      const label=s.breakTime ? [0,1].filter((team)=>root.BolaRules.teamReady(s,team)).length+" / 2 tim siap" :
        formation ? ready+" / "+s.people.length+" siap" : sides.join(" lawan ");
      panel(1041,35,351,54,formation?"#bee98d":cream,26,3);
      text(label,1216,62,28,ink,true,"center");
    }

    function rosterStrip(s,t,x,y,w,ready) {
      const people=s.people.filter((c)=>c.team===t);
      if (!people.length) { text(ready?"Bot siap":"Dikendalikan bot",x+18,y+24,21,ink,true); return; }
      const slot=w/people.length;
      people.forEach((c,i)=>{
        const left=x+slot*i;
        if(i) path([[left,y+3],[left,y+46]],"#aac6a9",2);
        const index=s.people.indexOf(c)+1;
        panel(left+10,y+7,37,35,ready&&c.ready?"#315f42":ink,10);
        text("P"+index,left+28,y+25,16,cream,true,"center");
        const tag=!c.connected?"Menyambung…":ready?(c.ready?"Siap":"Belum siap"):c.trade?"Minta tukar":c.host?"Host room":"Pemain";
        text(c.name,left+56,y+15,23,ink,true,"left",slot-70);
        text(tag,left+56,y+39,16,"#3a6150",false,"left",slot-70);
      });
    }

    function lobby(s) {
      for (let t=0;t<2;t++) {
        const kit=kits[t], x=44+690*t, y=152, w=662;
        panel(x+4,y+7,w,413,ink,24);
        panel(x,y,w,413,kit.paint,24,4);
        g.save(); g.clip();
        path([[x+273,y+414],[x+442,y],[x+662,y],[x+662,y+414]],kit.shade,1,true);
        // Garis kotak penalti pada panji klub.
        g.strokeStyle=kit.pale; g.lineWidth=3;
        g.strokeRect(x+466,y+80,241,190); g.strokeRect(x+548,y+126,159,100);
        for(let j=0;j<3;j++) path([[x-8+j*24,y+381],[x+91+j*24,y+287]],kit.shade,7);
        text(t?"Serang ke kiri":"Serang ke kanan",x+35,y+51,22);
        text(kit.name,x+28,y+118,78,ink,true);
        mascot(t,x+465,y+202,2.6,t?0.09:-0.12);
        football(x+(t?321:593),y+292,24);
        panel(x-2,y+325,w+4,100,cream,0);
        rosterStrip(s,t,x+15,y+347,w-30,false);
        g.restore();
      }
      oval(720,347,34,34,ink,4);
      text("VS",720,348,28,cream,true,"center");
      text("Menit per babak",52,630,29,ink,true);
      text("Host mengatur dengan joystick kiri atau kanan",52,669,22,"#3a6041");
      for(let n=1;n<=7;n++) {
        const x=816+(n-1)*83;
        panel(x,616,67,57,n===s.minutes?"#ffdc70":"#f0f7d5",12,2);
        text(String(n),x+33,645,29,ink,true,"center");
      }
      panel(0,735,1440,75,cream,0); path([[0,735],[1440,735]],ink,2);
      chip(48,773,"○","Ganti tim");
      chip(1110,773,"×","Host susun formasi");
    }

    function jersey(x,y,p,selected) {
      g.save(); g.translate(x,y);
      const shirt=p.role==="GK"?"#f5b6b4":kits[p.team].paint;
      const outline=[[-9,-10],[-17,-6],[-14,1],[-10,0],[-10,10],[10,10],[10,0],[14,1],[17,-6],[9,-10],[4,-11],[0,-8],[-4,-11]];
      path(outline,shirt,0,true); g.strokeStyle=ink; g.lineWidth=2.4; g.stroke();
      text(String(p.number),0,1,14,ink,true,"center");
      if(selected) { path([[-5,-19],[5,-19],[0,-14]],cream,0,true); }
      g.restore();
    }

    function playerCard(p,x,y,preview) {
      panel(x,y,662,129,cream,14,3);
      mascot(p.team,x+53,y+40,0.56,0,p.number);
      const role=root.BolaRoster.roles;
      const bonus=p.role===p.natural?p.bonus:Math.round(p.bonus/2);
      text(p.name,x+100,y+27,31,ink,true);
      text((preview?"Jika ditaruh: ":"")+role[p.role][0]+"   /   Bawaan "+role[p.natural][0],x+101,y+55,17);
      text(statNames[p.talent]+" +"+bonus,x+645,y+27,20,"#365f49",true,"right");
      for(let i=0;i<5;i++) {
        const left=x+18+i*128;
        text(statNames[i],left,y+88,16);
        text(String(p.stats[i]),left+106,y+88,20,ink,true,"right");
        panel(left,y+105,106,6,"#ccd7b7",3);
        panel(left,y+105,106*p.stats[i]/100,6,i===p.talent?"#a96820":"#357350",3);
      }
    }

    function formationPanel(s,t) {
      const x=44+t*690, kit=kits[t], boardY=182, width=662, boardH=326;
      const players=s.teams[t], captain=s.people.find((c)=>c.team===t && c.connected);
      const count=[0,0,0];
      players.forEach((p)=>{ if(p.role!=="GK") count[p.cell.col<=3?0:p.cell.col>=7?2:1]++; });
      panel(x,124,width,boardH+58,kit.paint,15,3);
      text(kit.name,x+20,153,32,ink,true);
      if(captain) text("Kapten "+captain.name,x+173,154,19,ink,false,"left",270);
      text(count.join("-"),x+width-18,154,29,ink,true,"right");
      panel(x+3,boardY,width-6,boardH-3,grass,10);
      g.save(); g.clip();
      for(let i=0;i<10;i+=2) panel(x+15+i*63,boardY,63,boardH,"#94cb70",0);
      g.strokeStyle="#e6f3bf"; g.lineWidth=2;
      g.strokeRect(x+14,boardY+8,width-28,boardH-16);
      g.strokeRect(x+14,boardY+89,75,148); g.strokeRect(x+width-89,boardY+89,75,148);
      path([[x+width/2,boardY+8],[x+width/2,boardY+boardH-8]],"#e6f3bf",2);
      g.beginPath(); g.ellipse(x+width/2,boardY+boardH/2,52,43,0,0,Math.PI*2); g.stroke();
      function point(cell) {
        return {x:x+40+(t?9-cell.col:cell.col)*64.6,y:boardY+24+(t?6-cell.row:cell.row)*45.5};
      }
      for(let col=0;col<10;col++) for(let row=0;row<7;row++) {
        const q=point({col,row}); oval(q.x,q.y,1.8,1.8,"#5c9453");
      }
      const hover=captain && players.find((p)=>p.cell.col===captain.cursor.col && p.cell.row===captain.cursor.row);
      if(captain?.picked) {
        const from=point(captain.picked.cell), to=point(captain.cursor);
        g.setLineDash([6,5]); path([[from.x,from.y],[to.x,to.y]],cream,2.5); g.setLineDash([]);
      }
      for(const p of players) {
        const q=point(p.cell);
        jersey(q.x,q.y,p,captain?.picked===p);
        g.font='700 15px "Bola Club", sans-serif';
        const tag=g.measureText(p.name);
        const len=Math.max(45,Math.min(68,tag.width+12));
        panel(q.x-len/2,q.y+12,len,17,ink,6);
        text(p.name,q.x,q.y+21,15,cream,false,"center",len-4);
      }
      if(captain) {
        const q=point(captain.cursor);
        g.beginPath(); g.roundRect(q.x-22,q.y-15,44,29,8);
        g.strokeStyle=ink; g.lineWidth=5; g.stroke();
        g.strokeStyle=captain.picked?"#ffd059":"#fff9dd"; g.lineWidth=2.6; g.stroke();
      }
      g.restore();
      const selected=captain?.picked || hover;
      if (selected || !captain) {
        const picked = captain?.picked;
        const preview = picked && picked !== hover && (hover || (picked.cell.col > 0 && captain.cursor.col > 0));
        const card = preview ? root.BolaRoster.assign({...picked}, captain.cursor) : selected || players[0];
        playerCard(card,x,520,preview);
      } else {
        panel(x,520,width,129,cream,14,3);
        text("Posisi kosong",x+22,565,29,ink,true);
        text("Pilih kaus dengan × untuk memindahkan pemain.",x+22,607,19);
      }
      panel(x,660,width,61,"#f2f8d8",12,3);
      rosterStrip(s,t,x+5,666,width-10,true);
    }

    let previousKey;
    return (s) => {
      // Panel diam sampai ada pilihan, perpindahan pemain, atau hitung mundur.
      const formation=s.phase!=="settings";
      const seconds=Math.max(1,Math.ceil(3-s.phaseTime));
      const key=JSON.stringify([fontRevision,s.phase,s.minutes,s.breakTime,
        s.phase==="countdown"?seconds:0,
        s.people.map((c)=>[c.id,c.name,c.connected,c.host,c.team,c.trade,c.ready,c.cursor.col,c.cursor.row,c.picked?.id]),
        formation?s.players.map((p)=>p.cell.col*7+p.cell.row):null]);
      if(key===previousKey) return;
      previousKey=key;
      g.save(); g.scale(g.canvas.width/1440,g.canvas.height/810);
      g.lineJoin=g.lineCap="round";
      backdrop(); header(s.breakTime?"Formasi jeda babak":formation?"Papan formasi":"Pilih tim",formation,s);
      if(formation) {
        formationPanel(s,0); formationPanel(s,1);
        panel(0,735,1440,75,cream,0); path([[0,735],[1440,735]],ink,2);
        chip(45,773,"×","Pilih / taruh"); chip(283,773,"○",s.breakTime?"Kembali (host)":"Batal");
        chip(451,773,"□","Ganti preset"); text("Joystick pilih posisi",715,773,19,"#436346"); chip(1128,773,"△","Siap / buka lagi");
        if(s.phase==="countdown") {
          panel(0,0,1440,810,"#deefaebe",0);
          panel(509,297,422,209,cream,25,4);
          text(s.breakTime?"Babak kedua dalam":"Kickoff dalam",720,346,33,ink,true,"center");
          text(seconds,720,434,100,ink,true,"center");
        }
      } else lobby(s);
      g.restore();
    };
  }

  root.BolaSetup = { create };
})(window);
