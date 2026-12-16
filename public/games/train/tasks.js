(function registerTrainTasks(root) {
  const symbols = ["Biru", "Kuning", "Hijau", "Merah"];
  const colors = ["#75d8fb", "#ffe37e", "#b9ee8f", "#ffab93"];
  const forms = [
    ["Urut", "Ikuti dari awal", (v) => v],
    ["Balik", "Baca dari akhir", (v) => v.slice().reverse()],
    ["Ganjil", "Ambil posisi 1 dan 3", (v) => [v[0], v[2]]],
    ["Genap", "Ambil posisi 2 dan 4", (v) => [v[1], v[3]]],
    ["Putar", "Pindah urutan pertama ke akhir", (v) => [...v.slice(1), v[0]]],
    ["Tukar pasangan", "Tukar posisi 1 dengan 2, lalu 3 dengan 4", (v) => [v[1], v[0], v[3], v[2]]],
    ["Tepi", "Ikuti awal, akhir, lalu awal lagi", (v) => [v[0], v[3], v[0]]],
    ["Ulang", "Ulangi dua warna pertama", (v) => [v[0], v[1], v[0], v[1]]],
    ["Cermin warna", "Biru tukar Merah, Kuning tukar Hijau", (v) => v.map((n) => 3 - n)],
    ["Silang", "Baca posisi 2, 4, 1, lalu 3", (v) => [v[1], v[3], v[0], v[2]]]
  ];
  const families = {
    engine: ["Buka katup", "Balik aliran", "Saring oli", "Bilas selang", "Putar pompa", "Tukar pipa", "Kunci radiator", "Pompa cadangan", "Pasang penukar panas", "Reset kipas"],
    signal: ["Baca bendera", "Balik kode", "Sorot tiang", "Baca lampu", "Putar lensa", "Cocokkan penanda", "Tangkap gema", "Uji sinyal ulang", "Baca pantulan", "Sortir kode wesel"]
  };
  const knots = [
    ["Simpul silang", [[.16,.76],[.42,.30],[.66,.18],[.82,.36],[.66,.63],[.35,.63],[.22,.41],[.41,.24],[.62,.42],[.83,.78]]],
    ["Ombak", [[.12,.68],[.24,.37],[.34,.33],[.45,.64],[.54,.7],[.64,.41],[.75,.27],[.88,.56]]],
    ["Belah ketupat", [[.14,.48],[.34,.29],[.5,.13],[.68,.30],[.85,.48],[.68,.67],[.5,.85],[.32,.66],[.14,.48]]],
    ["Kait ganda", [[.12,.33],[.23,.18],[.38,.22],[.44,.39],[.32,.57],[.42,.76],[.61,.79],[.78,.64],[.85,.43],[.71,.3],[.62,.48]]],
    ["Kilat", [[.53,.13],[.27,.53],[.47,.53],[.31,.86],[.72,.41],[.52,.41],[.69,.13]]],
    ["Spiral", [[.12,.68],[.13,.43],[.29,.19],[.64,.15],[.86,.38],[.79,.71],[.49,.81],[.31,.64],[.33,.42],[.51,.34],[.65,.48],[.56,.59]]]
  ];

  function nextPattern(state, kind, count) {
    const deck = state.taskDeck[kind] ||= [];
    if (!deck.length) {
      deck.push(...Array.from({ length: count }, (_, index) => index));
      for (let i = deck.length - 1; i > 0; i--) {
        const j = Math.floor(state.random() * (i + 1));
        [deck[i], deck[j]] = [deck[j], deck[i]];
      }
      if (kind === "knot" && deck.at(-1) === state.lastKnot) {
        [deck[0], deck[count - 1]] = [deck[count - 1], deck[0]];
      }
    }
    return deck.pop();
  }

  function create(state, player, kind, cargo) {
    const id = ++state.taskSerial;
    if (kind === "knot") {
      const index = nextPattern(state, kind, knots.length);
      state.lastKnot = index;
      const [name, pattern] = knots[index];
      return { id, kind, title: name + " · Peti " + cargo.id, pattern, cargo: cargo.id, until: state.time + 38 };
    }
    const index = nextPattern(state, kind, forms.length);
    const source = [0, 1, 2, 3];
    for (let i = source.length - 1; i > 0; i--) {
      const j = Math.floor(state.random() * (i + 1));
      [source[i], source[j]] = [source[j], source[i]];
    }
    return {
      id, kind, title: families[kind][index], instruction: forms[index][1], source,
      answers: forms[index][2](source), progress: 0, until: state.time + 37
    };
  }

  function resample(points, count = 42) {
    const cumulated = [0];
    for (let i = 1; i < points.length; i++) {
      cumulated.push(cumulated[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
    }
    const length = cumulated[cumulated.length - 1];
    if (!(length > .25)) return [];
    let index = 1;
    return Array.from({ length: count }, (_, i) => {
      const dist = length * i / (count - 1);
      while (cumulated[index] < dist && index < points.length - 1) index++;
      const a = points[index - 1];
      const b = points[index];
      const interval = cumulated[index] - cumulated[index - 1];
      const ratio = interval ? (dist - cumulated[index - 1]) / interval : 0;
      return [a[0] + (b[0] - a[0]) * ratio, a[1] + (b[1] - a[1]) * ratio];
    });
  }

  function similarity(points, pattern) {
    if (!Array.isArray(points) || points.length < 5) return 0;
    const sample = resample(points);
    if (!sample.length) return 0;
    const reference = resample(pattern);
    const error = (path) => path.reduce((sum, [x, y], i) => sum + Math.hypot(x - reference[i][0], y - reference[i][1]), 0) / path.length;
    return Math.max(0, 1 - Math.min(error(sample), error(sample.slice().reverse())) / .34);
  }

  const api = { create, symbols, colors, knots, similarity };
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.trainTasks = api;
})(globalThis);
