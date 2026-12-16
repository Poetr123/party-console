<div align="center">
  <img src="docs/party-banner.svg" width="900" alt="Party Console. Satu layar. Rame-rame!">
  <p>HP jadi controller untuk 1–4 pemain lewat LAN atau hotspot.</p>
  <p><a href="#setup">Cara main</a> · <a href="#preview-aplikasi">Lihat tampilan</a> · <a href="#game">Game</a> · <a href="CONTRIBUTE.md">Kontribusi</a></p>
</div>

## Kenapa aku bikin ini?

Aku pengin main bareng di satu layar, pakai HP masing-masing buat controller. Yang aku temuin kebanyakan bayar. Giliran nemu yang gratis, lag-nya parah banget. Jadi aku bikin lah nih platform.

Di Party Console, laptop jadi layar utama. Teman-teman tinggal scan QR dari HP yang nyambung ke jaringan yang sama.

## Preview aplikasi

### Layar utama

![Lobby Party Console dengan katalog game, daftar pemain, dan contoh QR room](docs/party-screen.webp)

### Controller HP

![Controller Party Console dengan joystick, tombol A dan B, serta tombol siap](docs/party-controller.webp)

## Setup

Di komputer yang jadi layar utama, pasang Node.js 20 atau lebih baru beserta npm. Pakai Git untuk clone proyek. Internet diperlukan saat mengunduh proyek dan dependensi. Setelah itu, kamu bisa main lewat LAN atau hotspot.

```sh
git clone https://github.com/Poetr123/party-console.git
cd party-console
npm ci
npm start
```

1. Buka alamat **Party Console** yang muncul di terminal pada komputer atau layar utama. Biarkan terminal server tetap berjalan.
2. Sambungkan HP atau tablet ke LAN, Wi-Fi lokal, atau hotspot yang sama. Pindai QR di layar utama atau buka alamat **Jaringan lokal** dari terminal. Jika memindai QR tidak bisa, buka **Alamat manual** di kartu QR.
3. Masukkan nama, pilih **Gabung lobby**, lalu tandai siap. Pemain pertama menjadi host.
4. Host memilih game dengan joystick, lalu menekan **A** untuk membuka panduan. Kalau panduannya punya beberapa halaman, host bisa geser joystick kiri/kanan.
5. Tekan **A** untuk melewati panduan. Untuk 1–2 pemain cukup satu persetujuan. Untuk 3–4 pemain, dua pemain berbeda harus menekan **A**. Host lalu mengatur jumlah bot dan memilih arena. Semua pemain harus siap sebelum host memulai pertandingan.

Alamat utama `/` memilih mode sesuai perangkat. Jika deteksi browser keliru, buka `/screen/` untuk layar utama atau `/controller/` untuk controller. Satu proses server menjalankan satu room dengan maksimal empat peserta, termasuk bot.

### Kode room dan koneksi lokal

Angka port itu sekalian jadi **kode room**. Tiap server dinyalakan, sistem memilih port kosong secara acak. Misalnya, di `http://192.0.2.10:34890/`, kode room-nya **34890**. Kalau masuk manual, tetap buka alamat lengkapnya. Pindai QR kalau nggak mau ketik IP dan kode room.

Kalau mau alamat yang sama setiap kali server dimulai ulang, kamu bisa memilih port tetap.

| Terminal | Perintah |
| --- | --- |
| Linux / macOS | `PORT=8080 npm start` |
| Windows PowerShell | `$env:PORT = "8080"; npm start` |
| Windows Command Prompt | `set "PORT=8080" && npm start` |

Jika HP tidak bisa terhubung, cek apakah kedua perangkat berada di jaringan yang sama. Gunakan IP jaringan lokal komputer saat membuka controller dari HP. `localhost` hanya berlaku pada perangkat yang menjalankan server. Jika terminal menampilkan beberapa IP, coba IP lain yang sesuai dengan jaringan HP. Cek juga apakah firewall mengizinkan port server dan apakah Wi-Fi atau hotspot mengizinkan perangkat saling terhubung.

## Game

Sementara ada **5 game**. Langsung cobain sendiri dari lobby. Nanti bisa nambah pas update, kalau aku inget dan nggak lagi males. Kalau ada yang mau nyumbang game baru, gas aja.

Nemu bug atau ada yang pengin dibenerin? Ikut [kontribusi](CONTRIBUTE.md) dan kirim fix-nya wkwkw.

Host bisa mengakhiri match lewat menu controller. Jika koneksi HP terputus saat match, biarkan halaman controller terbuka agar bisa menyambung kembali sebelum slot dilepas. Kalau tab layar utama ditutup atau koneksinya ke server putus, pertandingan berakhir. Selama server dan controller masih terhubung, pemain kembali ke lobby dan bisa mulai pertandingan baru setelah layar utama tersambung lagi.

## Pengembangan

Jalankan `npm run dev` agar Node.js memulai ulang server ketika modul server yang dipantau berubah. Muat ulang browser setelah mengubah HTML, CSS, atau skrip di `public/`. Saat mengubah katalog game atau data map yang dibaca server, pastikan server memuat versi terbaru. Perubahan server di tengah match akan menutup sesi yang sedang berjalan.

Jalankan `npm test` untuk menguji alur room dan runtime game. Panduan struktur kode, pengujian manual, dan pengiriman pull request tersedia di [CONTRIBUTE.md](CONTRIBUTE.md).
