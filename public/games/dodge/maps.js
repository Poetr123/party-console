(function (root, factory) {
  const api = factory();

  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }

  else root.DODGE_MAPS = api.maps;
  if (typeof window === "undefined") return;
  root.getDodgeMaps = api.getDodgeMaps;
  root.getDodgeMapById = api.getDodgeMapById;
  root.getDodgeMapChoices = api.getDodgeMapChoices;
  root.resolveDodgeMapChoice = api.resolveDodgeMapChoice;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const maps = [
    {
      id: "neon_core",
      name: "Kebun Neon",
      description: "Arena balance dengan area terbuka luas.",
      width: 2040,
      height: 864,
      background: "#142e21",
      gridColor: "rgba(255,255,255,0.04)",
      borderColor: "#b6ff5f",
      obstacleTheme: "#345f43",
      spawns: [
        { x: 340, y: 173 },
        { x: 1700, y: 173 },
        { x: 340, y: 691 },
        { x: 1700, y: 691 }
      ],
      walls: [
        { x: 861, y: 216, w: 317, h: 60 },
        { x: 861, y: 588, w: 317, h: 60 },
        { x: 476, y: 397, w: 136, h: 104 },
        { x: 1428, y: 397, w: 136, h: 104 }
      ]
    },
    {
      id: "split_arena",
      name: "Lorong Pakis",
      description: "Arena terbelah dengan jalur sempit.",
      width: 2040,
      height: 864,
      background: "#152c30",
      gridColor: "rgba(255,255,255,0.035)",
      borderColor: "#65edcc",
      obstacleTheme: "#305955",
      spawns: [
        { x: 283, y: 138 },
        { x: 1757, y: 138 },
        { x: 283, y: 726 },
        { x: 1757, y: 726 }
      ],
      walls: [
        { x: 861, y: 0, w: 317, h: 276 },
        { x: 861, y: 588, w: 317, h: 276 },
        { x: 476, y: 363, w: 249, h: 138 },
        { x: 1315, y: 363, w: 249, h: 138 }
      ]
    },
    {
      id: "collapse_zone",
      name: "Reruntuhan Senja",
      description: "Arena kecil penuh obstacle chaos.",
      width: 2040,
      height: 864,
      background: "#2c2516",
      gridColor: "rgba(255,255,255,0.03)",
      borderColor: "#ffbb69",
      obstacleTheme: "#614a2c",
      spawns: [
        { x: 272, y: 190 },
        { x: 1768, y: 190 },
        { x: 272, y: 674 },
        { x: 1768, y: 674 }
      ],
      walls: [
        { x: 612, y: 225, w: 136, h: 363 },
        { x: 1292, y: 225, w: 136, h: 363 },
        { x: 929, y: 104, w: 181, h: 104 },
        { x: 929, y: 657, w: 181, h: 104 },
        { x: 861, y: 363, w: 317, h: 138 }
      ]
    }
  ];

  function getDodgeMaps() {
    return maps;
  }

  function getDodgeMapChoices() {
    return maps;
  }

  function getDodgeMapById(id) {
    return maps.find((map) => map.id === id) || maps[0];
  }

  function resolveDodgeMapChoice(choiceId) {
    return getDodgeMapById(choiceId);
  }

  return {
    maps,
    getDodgeMaps,
    getDodgeMapChoices,
    getDodgeMapById,
    resolveDodgeMapChoice
  };
});