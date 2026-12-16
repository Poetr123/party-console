(function exposeCometMaps(root) {
  const maps = [
    {
      id: "orbit_garden", name: "Kebun Orbit", description: "Portal berpindah mengelilingi titik tengah.",
      spawns: [{ x: 900, y: 300 }, { x: 1430, y: 545 }, { x: 900, y: 810 }, { x: 370, y: 545 }]
    },
    {
      id: "storm_docks", name: "Dermaga Badai", description: "Kejar portal yang berpindah ke empat penjuru.",
      spawns: [{ x: 340, y: 290 }, { x: 1460, y: 290 }, { x: 1460, y: 810 }, { x: 340, y: 810 }]
    }
  ];
  const getMap = (id) => maps.find((map) => map.id === id) || maps[0];
  if (typeof module === "object" && module.exports) module.exports = { maps, getMap };
  else root.getCometMap = getMap;
})(globalThis);
