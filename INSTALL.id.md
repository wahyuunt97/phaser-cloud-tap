# Cara memasang Cloud Tap

Cloud Tap jalan di komputer Anda sendiri. Komputer jadi server sekaligus layar besar. HP ikut main dengan memindai kode QR. Tidak perlu memasang program lain.

English: [INSTALL.md](INSTALL.md)

## 1. Unduh

Buka [rilis terbaru](https://github.com/wahyuunt97/phaser-cloud-tap/releases/latest), lalu unduh satu file:

| Komputer Anda | File |
|---|---|
| Mac chip Apple (M1 atau lebih baru) | `cloud-tap-mac-apple-silicon.zip` |
| Mac chip Intel | `cloud-tap-mac-intel.zip` |
| Windows 64-bit | `cloud-tap-windows.zip` |

Tidak tahu jenis Mac Anda? Klik menu Apple, lalu **About This Mac**. "Chip: Apple M..." berarti chip Apple. "Processor: ... Intel" berarti Intel.

## 2. Menjalankan di Mac

1. Klik dua kali file zip untuk membukanya.
2. Buka foldernya, klik dua kali **start.command**.
3. Pertama kali biasanya diblokir macOS, karena file tidak ditandatangani. Klik **Done**.
4. Buka **System Settings**, lalu **Privacy & Security**. Gulir ke bawah, klik **Open Anyway** di pesan tentang `start.command`.
5. Klik dua kali **start.command** lagi.
6. Kalau ditanya soal koneksi jaringan masuk, klik **Allow** supaya HP bisa ikut.

Jendela Terminal hitam terbuka, lalu browser menampilkan layar besar.

## 2. Menjalankan di Windows

1. Klik kanan file zip, pilih **Extract All**. Jangan jalankan dari dalam zip.
2. Buka foldernya, klik dua kali **start.bat**.
3. Kalau muncul "Windows protected your PC", klik **More info**, lalu **Run anyway**.
4. Kalau firewall bertanya, izinkan **private networks** supaya HP bisa ikut.

Jendela hitam terbuka, lalu browser menampilkan layar besar.

Paket Windows belum pernah diuji di komputer Windows. Kalau gagal, [buat issue](https://github.com/wahyuunt97/phaser-cloud-tap/issues) berisi tulisan dari jendela hitam.

## 3. Main

**Pakai HP**

1. Sambungkan HP ke Wi-Fi yang sama dengan komputer.
2. Pindai kode QR di layar besar.
3. Ketik nama, ketuk **Play**.
4. Tembak awan yang terbang. Jangan tembak matahari atau awan badai.

**Membidik dengan menggerakkan HP (Mac):** game menampilkan link "Aim by moving your phone". HP akan memperingatkan koneksi tidak pribadi, karena sertifikatnya dibuat komputer Anda sendiri. Buka detailnya, lanjutkan, lalu izinkan akses gerak.

**Di Windows**, membidik dengan gerakan hanya jalan kalau pakai alamat publik (lihat di bawah). Tanpa itu, ring diam di tengah dan Anda mengetuk saat awan melewatinya.

**Tanpa HP:** klik **Play on this laptop**, lalu tekan Spasi atau klik.

## 4. Berhenti

Tutup jendela hitam.

## Kalau ada masalah

| Masalah | Coba |
|---|---|
| HP tidak bisa membuka halaman | Pastikan Wi-Fi sama. Wi-Fi tamu atau kantor sering memblokir antar perangkat; pakai hotspot HP untuk komputer biasanya berhasil |
| Browser menampilkan "tidak bisa terhubung" | Tunggu beberapa detik, muat ulang |
| Pesan port sudah dipakai | Cloud Tap sudah jalan. Tutup jendela hitam yang lain |
| Alamat di kode QR salah | Atur `JOIN_URL` ke alamat Wi-Fi komputer sebelum menjalankan, misalnya `http://192.168.1.20:5080/` |
| HP tidak pernah minta izin gerak | Pakai link "Aim by moving your phone", bukan alamat biasa |

## Alamat publik (opsional)

Supaya HP bisa ikut dari jaringan mana pun. Pasang [cloudflared](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/), buka file start dengan editor teks, tambahkan `--public` setelah `server.mjs`. Siapa pun yang punya alamatnya bisa membuka game selama menyala.

Skor disimpan di folder `data` di samping file start.
