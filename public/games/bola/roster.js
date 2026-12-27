(function (root) {
  const teams = [
    { name: "Kancil", code: "KNC", color: "#ffca48", dark: "#884520" },
    { name: "Bangau", code: "BNG", color: "#71d5f5", dark: "#235480" }
  ];
  const roles = {
    GK: ["Kiper", 49, 48, 27, 42, 86],
    CB: ["Bek tengah", 59, 60, 39, 86, 22],
    FB: ["Bek sayap", 76, 67, 44, 73, 20],
    DM: ["Gelandang bertahan", 64, 79, 50, 76, 19],
    CM: ["Gelandang", 71, 83, 63, 62, 18],
    AM: ["Gelandang serang", 74, 84, 75, 44, 17],
    W: ["Sayap", 88, 73, 70, 40, 16],
    ST: ["Striker", 81, 64, 86, 36, 15]
  };
  const names = ["Jaya", "Jalu", "Anjas", "Kiki", "Bagas", "Bimo", "Jodi", "Adit", "Ucup", "Deni", "Gilang", "Bayu", "Damar", "Tegar", "Panji", "Rangga", "Rudi", "Seno", "Wahyu", "Jojo", "Tomi", "Yoga", "Dika", "Niko", "Raka", "Cepi", "Ujang", "Rafi"];
  const presets = [[4, 3, 3], [4, 4, 2], [3, 5, 2], [5, 3, 2]];
  function formation(lines) {
    const cells = [{ col: 0, row: 3 }];
    lines.forEach((count, index) => {
      for (let n = 0; n < count; n++) cells.push({
        col: [2, 5, 8][index], row: count === 1 ? 3 : Math.round(1 + n * 4 / (count - 1))
      });
    });
    return cells;
  }
  function roleAt({ col, row }) {
    const wide = row <= 1 || row >= 5;
    if (col === 0) return "GK";
    if (col <= 3) return wide ? "FB" : "CB";
    if (col >= 7) return wide ? "W" : "ST";
    return col === 4 ? "DM" : col === 6 ? "AM" : "CM";
  }
  function assign(player, cell) {
    player.cell = { ...cell };
    player.role = roleAt(cell);
    const bonus = player.role === player.natural ? 1 : 0.5;
    player.stats = roles[player.role].slice(1).map((base, i) =>
      Math.min(99, Math.round(base + (i === player.talent ? player.bonus * bonus : 0))));
    return player;
  }
  function create(random = Math.random) {
    const pool = [...names];
    return teams.map((_, team) => formation(presets[0]).map((cell, index) => {
      const natural = roleAt(cell);
      const talent = { GK: 4, CB: 3, FB: 0, DM: 3, CM: 1, AM: 1, W: 0, ST: 2 }[natural];
      const id = team * 11 + index;
      return assign({
        id, team, number: index + 1,
        name: pool.splice(Math.floor(random() * pool.length), 1)[0],
        natural, talent, bonus: 8 + Math.floor(random() * 5),
        x: 0, y: 0, vx: 0, vy: 0, yellow: 0, fouls: 0, red: false, recovery: 0, energy: 1
      }, cell);
    }));
  }
  root.BolaRoster = { teams, roles, presets, formation, roleAt, assign, create };
})(typeof module === "object" ? module.exports : window);
