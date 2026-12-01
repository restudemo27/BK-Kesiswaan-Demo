# SMAPATISPA NEXORA — Versi Demo (GitHub Pages)

Ini adalah **situs demo** aplikasi BK & Kesiswaan SMAPATISPA NEXORA. Tampilannya sama dengan aplikasi asli, tetapi:

- **Tidak terhubung** ke Google Apps Script, Google Sheets, Drive, WhatsApp, atau email sekolah.
- "Server"-nya berjalan **di dalam browser** pengunjung (berkas `js/demo.js`).
- Semua data (180 siswa, 9 kelas, 16 akun guru/staf, surat, kasus, jadwal) adalah **data fiktif**.
- Cukup diunggah ke GitHub. **Tidak ada kode yang perlu ditempel ke Apps Script.**

Aplikasi asli dan datanya tidak tersentuh sama sekali.

---

## Cara memasang ke GitHub Pages (± 10 menit)

> Buat **repository baru** khusus demo. Jangan diunggah ke repository aplikasi asli (`smapatispa-nexora`).

1. Ekstrak `nexora-demo.zip`. Buka foldernya. Isinya harus terlihat seperti ini:
   ```
   index.html   README.md   manifest.webmanifest   .nojekyll
   assets/      css/        js/
   ```
2. Buka https://github.com/new
   - **Repository name:** `nexora-demo`
   - Pilih **Public**
   - **Jangan** centang "Add a README file"
   - Klik **Create repository**
3. Di halaman repository yang baru, klik tautan **uploading an existing file**.
4. Seret **isi** folder (semua berkas dan folder di langkah 1, bukan folder induknya) ke area unggah. Tunggu sampai semua berkas terdaftar, lalu klik **Commit changes**.
5. Periksa daftar berkas di repository. Harus ada `index.html`, folder `css`, `js`, `assets`, dan berkas `.nojekyll`.
   Jika `.nojekyll` tidak ikut (Windows menyembunyikan berkas berawalan titik): klik **Add file → Create new file**, beri nama `.nojekyll`, biarkan isinya kosong, lalu **Commit changes**.
6. Buka **Settings → Pages**:
   - **Source:** Deploy from a branch
   - **Branch:** `main` · folder `/ (root)` → **Save**
7. Tunggu 1–2 menit, lalu muat ulang halaman Settings → Pages. Alamat demo akan muncul:
   **https://restuputram2710.github.io/nexora-demo/**

### Lebih suka lewat terminal (seperti saat memasang aplikasi asli)?

Buka PowerShell di folder hasil ekstrak (yang berisi `index.html`), lalu:

```bash
git init
git add .
git commit -m "Demo NEXORA"
git branch -M main
git remote add origin https://github.com/restuputram2710/nexora-demo.git
git push -u origin main
```

Lalu lanjutkan langkah 6 di atas.

---

## Akun demo

Buka alamat demo. Panel **Akun & data demo** langsung terbuka. Klik salah satu peran untuk masuk tanpa mengetik sandi. Panel bisa dibuka lagi kapan saja lewat tab **DEMO** di tepi kanan layar.

Untuk mencoba formulir login biasa:

| Peran | Pilih tab | Username / NISN | Kata sandi |
|---|---|---|---|
| Admin | Guru & Staf | `admin` | `Admin#2026` |
| Guru BK | Guru & Staf | `bk1` atau `bk2` | `Nexora#2026` |
| Kesiswaan | Guru & Staf | `kesiswaan` | `Nexora#2026` |
| Wali Kelas XI IPA 2 (juga Guru Piket) | Guru & Staf | `wali1` | `Nexora#2026` |
| Wali kelas lain | Guru & Staf | `wali2` … `wali9` | `Nexora#2026` |
| Guru Piket | Guru & Staf | `piket` atau `piket2` | `Nexora#2026` |
| Kepala Sekolah | Guru & Staf | `kepsek` | `Nexora#2026` |
| Siswa (Rizky Pratama) | Siswa | `0081234567` | `Siswa#2026` |
| Orang Tua Rizky | Orang Tua | `0081234567` | `Ortu#2026` |

**Lacak laporan anonim tanpa login:** di halaman masuk, klik **Lacak laporan anonim**, lalu masukkan kode `NXR-7K2Q9A`.

---

## Skenario yang bisa dicoba

- **Siswa:** ajukan konseling dan pilih slot jadwal, setujui jadwal baru yang diusulkan Guru BK, atau kirim laporan kasus secara anonim lalu simpan kode lacaknya.
- **Guru BK:** setujui permintaan konseling, buka kasus, tulis catatan rahasia, ubah status kasus, lalu cek perubahannya di halaman lacak.
- **Kesiswaan:** catat pelanggaran sampai poin siswa melewati 25. Draf SP1 akan muncul otomatis di Antrean Surat. Setujui, lalu buka suratnya.
- **Kepala Sekolah:** tanda tangani surat yang menunggu TTD (pakai QR, atau buat tanda tangan gambar di menu Lainnya).
- **Orang Tua:** isi konfirmasi kehadiran untuk surat pemanggilan.
- **Wali Kelas:** rujuk siswa ke Guru BK dan berkirim pesan koordinasi.
- **Admin:** ubah warna dan identitas aplikasi, tambah siswa atau guru, lihat log aktivitas.

## Mengembalikan data awal

Buka tab **DEMO**, lalu klik **Reset data demo**. Semua perubahan di browser itu terhapus dan data contoh dibuat ulang.

---

## Batasan versi demo

- **Data hanya tersimpan di browser tempat demo dibuka.** Perangkat atau browser lain akan menampilkan data awal. Perubahan seorang pengunjung tidak terlihat oleh pengunjung lain.
- **Tidak terhubung ke database atau layanan asli.** WhatsApp dan email tidak dikirim; notifikasi hanya muncul di dalam aplikasi.
- **Surat PDF** dibuka sebagai halaman cetak. Pilih printer **Simpan sebagai PDF** untuk mengunduhnya.
- **Kamera:** foto bukti yang diunggah hanya tersimpan di browser. Bukti pada data contoh berupa gambar ilustrasi, bukan foto asli. Aplikasi ini tidak memakai GPS.
- **Kode QR** pada surat memakai layanan gambar QR publik, jadi butuh internet. Ekspor Excel/PDF juga memuat pustaka dari internet.
- Login Google tidak dipakai. Gunakan akun demo.
- **Jangan memasukkan data siswa asli.** Siapa pun yang memegang tautan demo bisa melihat isinya di browsernya sendiri.

## Catatan teknis

- `js/demo.js` menjawab semua permintaan ke alamat `demo://nexora` (diatur di `js/config.js`). Semua berkas lain adalah salinan frontend aplikasi asli, dengan tiga penyesuaian kecil: awalan penyimpanan browser `nexora-demo:`, service worker dimatikan, dan judul halaman bertanda "Demo".
- Karena demo dan aplikasi asli sama-sama berada di `restuputram2710.github.io`, awalan penyimpanan yang berbeda menjaga sesi dan data keduanya tidak tercampur.
- Untuk menjalankan di komputer sendiri: buka terminal di folder ini, jalankan `python -m http.server 8000`, lalu buka `http://localhost:8000` di Chrome atau Edge. Membuka `index.html` dengan klik dua kali tidak akan berfungsi.

---

site by **Restu Putra Mulyana**
