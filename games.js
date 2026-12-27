const tank = require("./public/shared/tankMaps");
const dodge = require("./public/games/dodge/maps");
const comet = require("./public/games/comet/maps");
const train = require("./public/games/train/rules");

module.exports = [
  {
    id: "tank",
    guide: "Arahkan tank dengan joystick. Tekan A untuk menembak. Ambil amunisi khusus, lalu tembak untuk menggunakannya.",
    name: "Tank Battle",
    description: "Bidik, tembak, dan jadilah tank terakhir.",
    controls: ["Tembak", null],
    playable: true,
    mapChoices: tank.getTankMapChoices,
    resolveMap: tank.resolveTankMapChoice,
    client: {
      styles: ["/games/tank/tank.css"],
      scripts: ["/shared/tankMaps.js", "/games/tank/tank.js"]
    }
  },
  {
    id: "dodge",
    guide: "Hindari hazard dan jadi yang terakhir bertahan. A untuk dash, B untuk mendorong. Ikuti tanda A atau B saat mendapat power-up.",
    name: "Dodge Arena",
    description: "Hindari hujan meteor dan bertahan lima ronde.",
    controls: ["Dash", "Dorong"],
    playable: true,
    mapChoices: dodge.getDodgeMapChoices,
    resolveMap: dodge.resolveDodgeMapChoice,
    client: {
      styles: ["/games/dodge/dodge.css"],
      scripts: ["maps", "constants", "effects", "renderer", "powers", "obstacles", "botAI", "ui", "dodge"]
        .map((name) => `/games/dodge/${name}.js`)
    }
  },
  {
    id: "push",
    guide: "Dorong lawan keluar dari arena yang menyusut. A untuk sundul, B untuk bertahan. Pemain pertama yang merebut tiga ronde menang.",
    name: "Push Arena",
    description: "Senggol lawan keluar dari pulau yang menyusut.",
    controls: ["Sundul", "Bertahan"],
    playable: true,
    mapChoices: () => [
      { id: "grove", name: "Pulau Lumut", description: "Arena lebar dengan tepi melingkar.", shape: "circle" },
      { id: "terrace", name: "Teras Apel", description: "Tepi persegi dengan tikungan tajam.", shape: "square" }
    ],
    resolveMap(id) { return this.mapChoices().find((map) => map.id === id) || this.mapChoices()[0]; },
    client: { styles: [], scripts: ["/games/push/powers.js", "/games/push/push.js"] }
  },
  {
    id: "comet",
    guide: "Bawa hingga tiga komet ke portal yang berpindah. A menjatuhkan muatan lawan, B menarik komet. Raih 15 poin atau pimpin saat waktu habis.",
    name: "Kurir Komet",
    description: "Rebut komet dan setor ke portal yang berpindah di tengah badai.",
    controls: ["Gelombang", "Magnet"],
    playable: true,
    mapChoices: () => comet.maps,
    resolveMap: comet.getMap,
    client: { styles: [], scripts: ["/games/comet/maps.js", "/games/comet/comet.js"] }
  },
  {
    id: "train",
    name: "Kereta Terakhir",
    description: "Kawal kereta bantuan. Selamatkan minimal tiga peti sebelum waktu habis.",
    controls: [null, "Beri aba-aba"],
    playable: true,
    guidePages: [
      {
        title: "01 · Misi bantuan",
        video: "/games/train/muatan.webm",
        text: "Antar minimal 3 dari 5 peti dalam 9 menit. Peti yang retak masih bisa disetor. Peti lepas bisa rusak saat rem mendadak atau menikung terlalu cepat.",
        steps: ["Joystick untuk jalan antargerbong.", "Dekati peti lepas, tekan A, lalu salin pola simpul yang muncul di layar dengan menggambar di HP. Tekan A untuk memeriksa. Kemiripan minimal 50%.", "Tekan B untuk memberi aba-aba ke tim."]
      },
      {
        title: "02 · Kabin, wesel, dan mesin",
        video: "/games/train/wesel.webm",
        text: "Indikator wesel menampilkan jarak menuju percabangan. Pengintai membuka dekode dengan A. Lihat urutan warna di layar, pilih di HP, lalu tekan A untuk tiap langkah. Masinis memilih cabang. Mekanik menjaga pendingin agar mesin tidak mogok.",
        steps: ["A membuka panel. B melepas panel agar bisa berjalan.", "Di kabin, joystick atas/bawah mengatur gas dan rem. A memilih kiri atau kanan saat wesel dekat.", "Pendingin juga memakai kombo A. Hindari rem mendadak karena guncangan membatalkan tugas kru dan bisa merusak peti."]
      },
      {
        title: "03 · Berhenti di stasiun",
        video: "/games/train/stasiun.webm",
        text: "Begitu mencapai stasiun, turunkan gas dan berhenti sebelum kereta melewati area bongkar. Setelah berhenti, penjaga kargo mengesahkan minimal tiga peti di panel belakang.",
        steps: ["Solo: kru bantu menjaga laju dan pendingin, tetapi kamu tetap harus mengambil kemudi untuk masuk stasiun.", "Co-op: masinis berhenti, mekanik mengamankan mesin, lalu penjaga kargo mengesahkan peti. Pemain yang mengerem dan mengesahkan peti harus berbeda.", "Di stasiun, A di kemudi menutup gas. Joystick bawah juga bisa dipakai untuk berhenti."]
      }
    ],
    mapChoices: () => train.maps,
    resolveMap: train.getMap,
    client: { styles: [], scripts: ["tasks", "rules", "render", "train"].map((name) => `/games/train/${name}.js`) }
  },
  {
    id: "bola",
    name: "Bola Ribut",
    description: "11 lawan 11, satu ruangan ribut.",
    controls: ["Umpan", "Terobosan"],
    playable: true,
    guidePages: [
      { title: "Pilih tim dan susun formasi", video: "/games/bola/formasi.mp4", videoFallback: "/games/bola/formasi.webm",
        text: "Main sendiri, 1 lawan 1, 1 lawan 2, atau 2 lawan 2. Bot mengisi pemain yang sedang lepas dari fokus.",
        steps: ["Host mengatur durasi. Kedua tim mulai dengan 4-3-3.", "Kapten memakai joystick dan × untuk memindahkan pemain. □ mengganti preset, ○ kembali.", "Semua pemain tekan △ sebelum kickoff. Saat jeda babak, host bisa buka formasi dan kedua tim tekan △ untuk lanjut."] },
      { title: "Atur arah dan tenaga umpan", video: "/games/bola/umpan.mp4", videoFallback: "/games/bola/umpan.webm",
        text: "Arahkan joystick ke rekan atau ruang kosong sambil mengumpan. Tap untuk umpan dekat. Bar penuh dalam 0,85 detik.",
        steps: ["× umpan pendek, △ terobosan, ○ umpan lambung.", "Tahan □ untuk mengisi tenaga tembakan. Tahan R1 sambil mengarahkan joystick untuk sprint.", "Fokus berpindah saat umpan dilepas. Pakai L1 untuk memilih rekan di dekat bola."] },
      { title: "Rebut bola dan jaga kaki", video: "/games/bola/tackle.mp4", videoFallback: "/games/bola/tackle.webm",
        text: "Tahan × untuk menekan, tekan × dua kali untuk merebut bola, atau tekan ○ untuk sliding.",
        steps: ["Tahan □ untuk meminta rekan ikut menekan. Tahan △ untuk memajukan kiper.", "Tackle telat bisa berbuah kartu. Pelanggaran di kotak sendiri bisa berujung penalti.", "Saat replay mulai, tekan × untuk skip. Kedua tim harus setuju."] }
    ],
    mapChoices: () => [{ id: "kampung", name: "Stadion Kampung" }],
    resolveMap() { return this.mapChoices()[0]; },
    client: { styles: [], scripts: ["roster", "rules", "stadium", "setup", "render", "bola"].map((name) => `/games/bola/${name}.js`) }
  }
];
