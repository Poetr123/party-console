# Kontribusi ke Party Console

Kontribusi bisa berupa perbaikan bug, penyempurnaan controller, map baru, aset, atau game baru. Untuk perubahan besar yang mengubah cara bermain atau alur room, buka issue agar rancangan bisa dibahas sebelum implementasi.

## Memulai kontribusi

1. Fork repositori, clone fork ke komputer, lalu buka folder proyek.
2. Ikuti [setup di README](README.md#setup), termasuk `npm ci` untuk memasang versi dependensi dari lockfile.
3. Buat branch untuk satu perubahan, misalnya `git switch -c fix/joystick-controller`.
4. Jalankan `npm run dev` untuk mengembangkan dan `npm test` sebelum mengirim pull request.
5. Commit perubahan, push branch ke fork, lalu buka pull request ke repositori utama.

Saat melaporkan bug, tuliskan game atau halaman yang terdampak, jumlah pemain dan bot, perangkat serta browser, langkah untuk memunculkannya, dan hasil yang diharapkan. Tangkapan layar atau log singkat bisa membantu jika masalahnya visual atau terkait koneksi.

## Tempat menaruh perubahan

| Lokasi | Isi |
| --- | --- |
| `server.js` | Room, host, input Socket.IO, setup, hasil match, dan informasi koneksi lokal. |
| `games.js` | Katalog game, label kontrol, panduan, pilihan map, dan urutan aset yang dimuat. |
| `public/screen/` dan `public/controller/` | Antarmuka layar utama dan controller HP. |
| `public/core/` | Pemuatan game, loop simulasi bersama, dan siklus match di browser. |
| `public/games/` dan `public/shared/` | Aturan, renderer, peta, aset lokal, serta komponen yang dipakai bersama. |
| `test/` | Tes alur room dan simulasi runtime game. |

## Menambahkan game atau map

- Untuk map baru, ikuti format data game yang sudah ada. Pastikan preview cocok dengan arena saat dimainkan, titik spawn dapat diakses, dan jalur penting tetap terbuka.
- Untuk game baru, buat folder di `public/games/<id>/` dan daftarkan game di `games.js`. Isi label A/B, pilihan map, panduan, dan daftar skrip dalam urutan pemuatannya.
- Daftarkan fungsi permainan di `window.gameMounts[gameId]`. Gunakan `public/core/arcadeMatch.js` jika sesuai, dan pastikan cleanup menghentikan loop serta melepas listener saat match selesai atau host kembali ke lobby.
- Simpan gambar, audio, font, atau video yang dibutuhkan untuk bermain di proyek agar bisa dimuat dari server lokal. Sertakan sumber dan izin penggunaannya jika aset berasal dari pihak lain.
- Pakai komentar singkat untuk menandai bagian yang perlu dikenali atau menjelaskan alasan yang belum terlihat dari kodenya.

## Sebelum membuka pull request

- Jalankan `npm test`. Untuk bug yang sebelumnya tidak tercakup, tambahkan tes yang mereproduksi masalah.
- Untuk perubahan gameplay atau controller, coba alur **gabung, siap, pilih game, pilih map, main, kembali ke lobby, lalu main ulang**. Uji sesi solo dengan bot dan sesi multiplayer jika perubahan memengaruhi keduanya.
- Untuk perubahan responsif atau sentuhan, cek ukuran layar HP dalam mode potret dan lanskap. Jika sempat, coba satu HP di LAN atau hotspot yang sama dengan layar utama.
- Jika menambah atau mengganti aset, cek bahwa browser memuatnya dari server lokal dan catat ukuran aset jika berpengaruh pada waktu loading.

Di pull request, jelaskan perubahan dan alasannya, sebutkan cara mengujinya, serta lampirkan tangkapan layar atau video pendek untuk perubahan visual. Cantumkan batas testing yang masih ada.
