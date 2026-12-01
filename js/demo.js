/* ============================================================
   SMAPATISPA NEXORA — MESIN DEMO (berjalan penuh di browser)
   - Menggantikan server Apps Script: semua fetch() ke "demo://nexora"
     dijawab fungsi lokal di berkas ini.
   - Data fiktif disimpan di localStorage browser pengunjung.
   - Tidak terhubung ke Google Sheets, Drive, WhatsApp, atau email.
   - Panel "DEMO": masuk cepat per peran + reset data.
   ============================================================ */
(function () {
  'use strict';

  var URL_DEMO = 'demo://nexora';
  var KUNCI_DB = 'nexora-demo:db:v1';
  var PREFIX_APP = 'nexora-demo:v1:';
  var VERSI_DATA = 3;

  // ============================================================ UTILITAS
  var p2 = function (n) { return String(n).padStart(2, '0'); };
  var fmt = function (d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); };
  var hariIni = function () { return fmt(new Date()); };
  var tambah = function (t, n) { var d = new Date(t + 'T12:00:00'); d.setDate(d.getDate() + n); return fmt(d); };
  var jamKini = function () { var d = new Date(); return p2(d.getHours()) + ':' + p2(d.getMinutes()); };
  var stamp = function () { return hariIni() + ' ' + jamKini(); };
  var dow = function (t) { return new Date(t + 'T12:00:00').getDay(); };
  var keMenit = function (j) { var a = String(j || '0:0').split(':'); return (+a[0]) * 60 + (+a[1] || 0); };
  var keJam = function (m) { return p2(Math.floor(m / 60)) + ':' + p2(m % 60); };
  var salinObj = function (o) { return JSON.parse(JSON.stringify(o)); };
  var acak = function (n) { var s = ''; var h = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; for (var i = 0; i < n; i++) s += h[Math.floor(Math.random() * h.length)]; return s; };
  var uid = function (p) { return p + '-' + Date.now().toString(36).toUpperCase().slice(-4) + acak(4); };
  var b64 = function (str) { return btoa(unescape(encodeURIComponent(str))); };
  var ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
  var BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  /** Hari kerja (Sen–Jum) ke-n mundur (n>0) atau maju (n<0) dari hari ini. */
  function hariKerja(n) {
    var t = hariIni(), langkah = n >= 0 ? -1 : 1, sisa = Math.abs(n);
    if (sisa === 0) { while (dow(t) === 0 || dow(t) === 6) t = tambah(t, -1); return t; }
    while (sisa > 0) { t = tambah(t, langkah); if (dow(t) !== 0 && dow(t) !== 6) sisa--; }
    return t;
  }
  function rng(seed) {
    return function () { seed |= 0; seed = seed + 0x6D2B79F5 | 0; var t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  }
  function awalPeriode() {
    var t = hariIni(), y = +t.slice(0, 4), m = +t.slice(5, 7);
    return m >= 7 ? y + '-07-13' : y + '-01-05';
  }

  // ============================================================ KONSTANTA SEKOLAH
  var LABEL_PERAN = { admin: 'Admin', bk: 'Guru BK', kesiswaan: 'Kesiswaan', wali: 'Wali Kelas', piket: 'Guru Piket', kepsek: 'Kepala Sekolah', siswa: 'Siswa', ortu: 'Orang Tua' };
  var LAYANAN = ['Konseling Individu', 'Konseling Kelompok', 'Konsultasi Karier & Studi Lanjut', 'Konsultasi Belajar', 'Bimbingan Pribadi & Sosial'];
  var KATEGORI_ADUAN = ['Perundungan', 'Kekerasan Fisik/Verbal', 'Pelecehan/Kekerasan Seksual', 'Konflik dengan Teman', 'Masalah Keluarga', 'Kecanduan Gim/Judi Online', 'Kedisiplinan', 'Tekanan Emosional', 'Pergaulan', 'Lainnya'];
  var KATEGORI_PRIORITAS = ['Perundungan', 'Kekerasan Fisik/Verbal', 'Pelecehan/Kekerasan Seksual'];
  var STATUS_KASUS = ['Baru', 'Ditinjau', 'Dalam Penanganan', 'Tindak Lanjut', 'Selesai'];
  var LABEL_SURAT = { SP1: 'Surat Peringatan 1', SP2: 'Surat Peringatan 2', SP3: 'Surat Peringatan 3', Pemanggilan: 'Surat Pemanggilan Orang Tua', Perjanjian: 'Surat Perjanjian Siswa', 'Rekap Bulanan': 'Rekap Bulanan' };
  var AKTIF = ['Menunggu', 'Dijadwalkan', 'Dijadwal Ulang'];
  var KODE_LACAK_CONTOH = 'NXR-7K2Q9A';

  var MASTER = [
    ['P01', 'Terlambat masuk sekolah', 'Kedisiplinan', 5], ['P02', 'Terlambat masuk kelas setelah istirahat', 'Kedisiplinan', 3],
    ['P03', 'Tidak mengikuti upacara bendera', 'Kedisiplinan', 5], ['P04', 'Tidak mengerjakan tugas piket kelas', 'Kedisiplinan', 3],
    ['P05', 'Atribut seragam tidak lengkap', 'Kerapian', 3], ['P06', 'Rambut tidak sesuai ketentuan', 'Kerapian', 5], ['P07', 'Memakai aksesori berlebihan', 'Kerapian', 3],
    ['P08', 'Keluar kelas tanpa izin', 'Ketertiban', 10], ['P09', 'Membolos jam pelajaran', 'Ketertiban', 15], ['P10', 'Menggunakan HP saat pelajaran tanpa izin', 'Ketertiban', 10],
    ['P11', 'Tidak masuk sekolah tanpa keterangan (alpa)', 'Ketertiban', 10], ['P12', 'Berkata kasar kepada teman', 'Ketertiban', 10],
    ['P13', 'Merokok di lingkungan sekolah', 'Pelanggaran Berat', 25], ['P14', 'Merusak fasilitas sekolah', 'Pelanggaran Berat', 30],
    ['P15', 'Berkelahi', 'Pelanggaran Berat', 50], ['P16', 'Melakukan perundungan', 'Pelanggaran Berat', 50]
  ].map(function (m) { return { kode: m[0], nama: m[1], kategori: m[2], poin: m[3], aktif: true }; });

  var AMBANG = [
    { batas: 25, jenis: 'SP1', pemeriksa: ['kesiswaan'], ttd: false },
    { batas: 50, jenis: 'SP2', pemeriksa: ['kesiswaan'], ttd: false },
    { batas: 75, jenis: 'Pemanggilan', pemeriksa: ['kesiswaan', 'bk'], ttd: true },
    { batas: 100, jenis: 'SP3', pemeriksa: ['kesiswaan'], ttd: true }
  ];

  var PEMBUKA = 'Kepada Yth.\n{{NAMA_ORTU}}\nOrang Tua/Wali dari {{NAMA_SISWA}}\ndi Tempat';
  var IDENTITAS = 'Nama: {{NAMA_SISWA}}\nNISN: {{NISN}}\nKelas: {{KELAS}}';
  var PENUTUP = 'Demikian surat ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu, kami ucapkan terima kasih.';
  var TEMPLAT = [
    { jenis: 'SP1', judul: 'SURAT PERINGATAN PERTAMA (SP-1)', kode_nomor: 'SP.1', isi: [PEMBUKA, 'Dengan hormat, berdasarkan catatan kedisiplinan sekolah, putra/putri Bapak/Ibu:', IDENTITAS, 'telah mengumpulkan {{TOTAL_POIN}} poin pelanggaran pada periode ini dengan rincian sebagai berikut:', '{{DAFTAR_PELANGGARAN}}', 'Melalui surat ini kami menyampaikan peringatan pertama. Mohon Bapak/Ibu membantu membimbing putra/putri agar lebih tertib.', '{{CATATAN}}', PENUTUP].join('\n\n') },
    { jenis: 'SP2', judul: 'SURAT PERINGATAN KEDUA (SP-2)', kode_nomor: 'SP.2', isi: [PEMBUKA, 'Dengan hormat, kami sampaikan bahwa putra/putri Bapak/Ibu:', IDENTITAS, 'masih melakukan pelanggaran tata tertib hingga mencapai {{TOTAL_POIN}} poin, dengan rincian:', '{{DAFTAR_PELANGGARAN}}', 'Ini merupakan peringatan kedua. Kami berharap ada perubahan sikap yang nyata dengan dukungan Bapak/Ibu di rumah.', '{{CATATAN}}', PENUTUP].join('\n\n') },
    { jenis: 'SP3', judul: 'SURAT PERINGATAN KETIGA (SP-3)', kode_nomor: 'SP.3', isi: [PEMBUKA, 'Dengan hormat, putra/putri Bapak/Ibu:', IDENTITAS, 'telah mencapai {{TOTAL_POIN}} poin pelanggaran dengan rincian:', '{{DAFTAR_PELANGGARAN}}', 'Ini merupakan peringatan ketiga (terakhir). Kami mengundang Bapak/Ibu untuk hadir di sekolah pada:', '{{JADWAL_BLOK}}', '{{CATATAN}}', PENUTUP].join('\n\n') },
    { jenis: 'Pemanggilan', judul: 'SURAT PEMANGGILAN ORANG TUA/WALI', kode_nomor: 'PGL', isi: [PEMBUKA, 'Dengan hormat, sehubungan dengan perkembangan putra/putri Bapak/Ibu:', IDENTITAS, 'dengan keterangan: {{PEMICU}}, kami mengundang Bapak/Ibu untuk hadir berdiskusi bersama pihak sekolah pada:', '{{JADWAL_BLOK}}', '{{CATATAN}}', 'Kehadiran Bapak/Ibu sangat kami harapkan. ' + PENUTUP].join('\n\n') },
    { jenis: 'Perjanjian', judul: 'SURAT PERJANJIAN SISWA', kode_nomor: 'PJ', isi: ['Yang bertanda tangan di bawah ini:', IDENTITAS, 'dengan ini berjanji untuk menaati tata tertib {{NAMA_SEKOLAH}} dan tidak mengulangi pelanggaran berikut: {{PEMICU}}. Apabila saya kembali melanggar, saya bersedia menerima sanksi sesuai ketentuan sekolah.', '{{CATATAN}}', 'Surat perjanjian ini dibuat dengan sadar tanpa paksaan dari pihak mana pun, diketahui orang tua/wali.'].join('\n\n') }
  ];

  var STAF = [
    ['admin', 'Admin Sistem (Demo)', 'admin', 'Admin#2026'],
    ['bk1', 'Dra. Siti Aminah, M.Pd.', 'bk'], ['bk2', 'Ahmad Fauzi, S.Pd.', 'bk'],
    ['kesiswaan', 'Drs. Bambang Sutrisno', 'kesiswaan'],
    ['wali1', 'Rina Marlina, S.Pd.', 'wali,piket'], ['wali2', 'Dedi Kurnia, S.Pd.', 'wali'], ['wali3', 'Euis Komariah, S.Pd.', 'wali'],
    ['wali4', 'Hendra Saputra, S.Pd.', 'wali'], ['wali5', 'Lilis Suryani, S.Si.', 'wali'], ['wali6', 'Ujang Sopandi, S.Pd.', 'wali'],
    ['wali7', 'Yeni Rahayu, S.Pd.', 'wali'], ['wali8', 'Agus Salim, S.Kom.', 'wali'], ['wali9', 'Nining Kartini, S.E.', 'wali'],
    ['piket', 'Asep Saepudin, S.Pd.', 'piket'], ['piket2', 'Neng Yuliani, S.Pd.', 'piket'],
    ['kepsek', 'H. Dedi Supriadi, M.Pd.', 'kepsek']
  ];
  var KELAS = [
    ['K-X-1', 'X-1', 'X', 'wali2'], ['K-X-2', 'X-2', 'X', 'wali3'], ['K-X-3', 'X-3', 'X', 'wali4'],
    ['K-XI-IPA-1', 'XI IPA 1', 'XI', 'wali5'], ['K-XI-IPA-2', 'XI IPA 2', 'XI', 'wali1'], ['K-XI-IPS-1', 'XI IPS 1', 'XI', 'wali6'],
    ['K-XII-IPA-1', 'XII IPA 1', 'XII', 'wali7'], ['K-XII-IPA-2', 'XII IPA 2', 'XII', 'wali8'], ['K-XII-IPS-1', 'XII IPS 1', 'XII', 'wali9']
  ];
  var NAMA_L = ['Dimas', 'Fajar', 'Rafi', 'Bayu', 'Ilham', 'Galih', 'Yoga', 'Arif', 'Reza', 'Taufik', 'Fikri', 'Gilang', 'Rendi', 'Akbar', 'Rangga', 'Iqbal', 'Wahyu', 'Ridwan', 'Dani', 'Sandi', 'Agung', 'Cecep', 'Hilman', 'Irfan', 'Lutfi', 'Raka', 'Fahmi', 'Naufal', 'Zaki', 'Haikal'];
  var NAMA_P = ['Nabila', 'Aulia', 'Rina', 'Dewi', 'Anisa', 'Intan', 'Fitri', 'Nurul', 'Ayu', 'Citra', 'Dinda', 'Elsa', 'Hana', 'Indah', 'Kiki', 'Laras', 'Mega', 'Nadia', 'Ratna', 'Tiara', 'Wulan', 'Yuni', 'Zahra', 'Euis', 'Lilis', 'Syifa', 'Alya', 'Keisha', 'Rahma', 'Shinta'];
  var BELAKANG_L = ['Pratama', 'Ramadhan', 'Saputra', 'Hidayat', 'Nugraha', 'Permana', 'Kurniawan', 'Setiawan', 'Firmansyah', 'Maulana', 'Gunawan', 'Suryana', 'Sopandi', 'Mulyadi', 'Kusnadi', 'Ardiansyah', 'Wijaya', 'Rizaldi'];
  var BELAKANG_P = ['Putri', 'Rahmawati', 'Lestari', 'Anggraeni', 'Wulandari', 'Puspitasari', 'Handayani', 'Fauziah', 'Nurhaliza', 'Maharani', 'Kartika', 'Safitri', 'Amelia', 'Oktaviani', 'Septiani'];
  var NAMA_IBU = ['Neneng', 'Euis', 'Iis', 'Yanti', 'Ela', 'Imas', 'Nining', 'Tati', 'Enok', 'Siti', 'Dedeh', 'Lia', 'Rohaeti', 'Popon'];
  var NAMA_AYAH = ['Hendra', 'Dadang', 'Asep', 'Iwan', 'Yayat', 'Ujang', 'Dodi', 'Rudi', 'Endang', 'Komar', 'Herman', 'Usep', 'Atang', 'Engkos', 'Mamat'];

  // ============================================================ DATA AWAL (SEED)
  function buatDataAwal() {
    var r = rng(4343);
    var pilih = function (a) { return a[Math.floor(r() * a.length)]; };
    var antara = function (a, b) { return a + Math.floor(r() * (b - a + 1)); };
    var H = hariIni(), periode = awalPeriode();
    var hariSemester = Math.max(30, Math.round((new Date(H + 'T12:00:00') - new Date(periode + 'T12:00:00')) / 864e5));
    var tglAcak = function (minMundur, maxMundur) { var t = tambah(H, -antara(minMundur, Math.min(maxMundur, hariSemester))); while (dow(t) === 0 || dow(t) === 6) t = tambah(t, -1); return t < periode ? periode : t; };
    var db = {
      v: VERSI_DATA, dibuat: H,
      pengaturan: {
        nama_app: 'SMAPATISPA NEXORA', nama_sekolah: 'SMA PGRI 43 Singaparna', slogan: 'Versi demo — seluruh data fiktif', npsn: '',
        warna_utama: '#4F46E5', warna_aksen: '#7C3AED', warna_akhir: '#3B82F6', jam_layanan: 'Senin – Jumat, 07.30 – 15.30 WIB', lokasi_bk: 'Ruang BK Lt. 1',
        url_aplikasi: '', kop_baris1: 'YAYASAN PEMBINA LEMBAGA PENDIDIKAN PGRI', kop_baris2: 'Alamat sekolah (contoh) · Singaparna, Kabupaten Tasikmalaya', kop_baris3: 'Telp. (contoh) · Email (contoh) · DATA DEMO',
        kota: 'Singaparna', alamat: '', periode_mulai: periode, pengurang_prestasi: '0', format_nomor: '{NO}/{KODE}/SMAPATISPA/{BULAN}/{TAHUN}', logo_data: '',
        wa_aktif: false, email_aktif: false, nomor_wa_pengirim: '', fonnte_token_mask: ''
      },
      users: STAF.map(function (s, i) { return { id_user: 'U' + p2(i + 1), nip: s[0], nama: s[1], peran: s[2], no_wa: '', email: '', aktif: true, wajib_ganti: false, sandi: s[3] || 'Nexora#2026', terakhir_masuk: i < 6 ? tambah(H, -i) + ' 07:' + p2(10 + i * 7) : '' }; }),
      kelas: KELAS.map(function (k) { return { kelas_id: k[0], nama_kelas: k[1], tingkat: k[2], nip_wali: k[3], tahun_ajaran: (+H.slice(5, 7) >= 7 ? H.slice(0, 4) + '/' + (+H.slice(0, 4) + 1) : (+H.slice(0, 4) - 1) + '/' + H.slice(0, 4)) }; }),
      siswa: [], master: salinObj(MASTER), ambang: salinObj(AMBANG), template: salinObj(TEMPLAT),
      pelanggaran: [], prestasi: [], kehadiran: [], slot: [], permintaan: [], pengaduan: [], catatan: [], surat: [], info: [], instrumen: [], notif: [], log: [],
      ttdKepsek: '', files: {}, antrean: { Menunggu: 0, Terkirim: 0, Gagal: 0, 'Gagal Permanen': 0 }, nomorUrut: {}
    };
    var namaPakai = {};
    var namaUnik = function (jk) {
      for (var i = 0; i < 50; i++) { var n = jk === 'L' ? pilih(NAMA_L) + ' ' + pilih(BELAKANG_L) : pilih(NAMA_P) + ' ' + pilih(BELAKANG_P); if (!namaPakai[n]) { namaPakai[n] = 1; return n; } }
      return (jk === 'L' ? pilih(NAMA_L) : pilih(NAMA_P)) + ' ' + antara(2, 99);
    };
    // ── Siswa: 20 per kelas; tiga siswa tetap untuk skenario demo di XI IPA 2 ──
    var tetap = [
      { nisn: '0081234567', nama: 'Rizky Pratama', jk: 'L', kelas_id: 'K-XI-IPA-2', nama_ortu: 'Bpk. Hendra Gunawan' },
      { nisn: '0081234568', nama: 'Salsabila Putri', jk: 'P', kelas_id: 'K-XI-IPA-2', nama_ortu: 'Ibu Neneng Rohaeti' },
      { nisn: '0081234569', nama: 'Dimas Ardiansyah', jk: 'L', kelas_id: 'K-XI-IPA-2', nama_ortu: 'Bpk. Dadang Suherman' }
    ];
    tetap.forEach(function (s) { namaPakai[s.nama] = 1; });
    var no = 1;
    KELAS.forEach(function (k) {
      var n = k[0] === 'K-XI-IPA-2' ? 17 : 20;
      if (k[0] === 'K-XI-IPA-2') tetap.forEach(function (s) { db.siswa.push(Object.assign({ no_wa_ortu: '', email_ortu: '', aktif: true, sandi_siswa: 'Siswa#2026', sandi_ortu: 'Ortu#2026', sandi_awal_siswa: false, sandi_awal_ortu: false }, s)); });
      for (var i = 0; i < n; i++) {
        var jk = r() < 0.5 ? 'L' : 'P', nama = namaUnik(jk);
        db.siswa.push({ nisn: '00999' + String(no++).padStart(5, '0'), nama: nama, jk: jk, kelas_id: k[0], nama_ortu: r() < 0.6 ? 'Bpk. ' + pilih(NAMA_AYAH) + ' ' + (jk === 'L' ? nama.split(' ')[1] : pilih(BELAKANG_L)) : 'Ibu ' + pilih(NAMA_IBU) + ' ' + pilih(BELAKANG_P), no_wa_ortu: '', email_ortu: '', aktif: true, sandi_siswa: 'Siswa#2026', sandi_ortu: 'Ortu#2026', sandi_awal_siswa: r() < 0.15, sandi_awal_ortu: r() < 0.3 });
      }
    });
    var M = {}; db.master.forEach(function (m) { M[m.kode] = m; });
    var stafNama = {}; db.users.forEach(function (u) { stafNama[u.nip] = u.nama; });
    var pencatat = function (nip, peran) { return { nip_pencatat: nip, nama_pencatat: stafNama[nip] + ' (' + LABEL_PERAN[peran] + ')' }; };
    var waliKelas = {}; KELAS.forEach(function (k) { waliKelas[k[0]] = k[3]; });
    var pcAcak = function (kid) { var x = r(); return x < 0.45 ? pencatat('piket', 'piket') : x < 0.65 ? pencatat('piket2', 'piket') : x < 0.85 ? pencatat('kesiswaan', 'kesiswaan') : pencatat(waliKelas[kid], 'wali'); };
    var jamAcak = function (a, b) { return keJam(antara(keMenit(a), keMenit(b))); };
    var tambahPel = function (nisn, kode, tanggal, jam, pc, ket, bukti) {
      var m = M[kode];
      db.pelanggaran.push(Object.assign({ id: 'PL-' + p2(db.pelanggaran.length + 1) + acak(3), tanggal: tanggal, jam: jam, nisn: nisn, kode: kode, nama: m.nama, kategori: m.kategori, poin: m.poin, keterangan: ket || '', bukti: bukti || '', dibuat: tanggal + ' ' + jam }, pc));
    };
    var tambahHadir = function (nisn, jenis, tanggal, jam, pc, alasan, jamKembali) {
      db.kehadiran.push(Object.assign({ id: 'KH-' + p2(db.kehadiran.length + 1) + acak(3), tanggal: tanggal, jam: jam, nisn: nisn, jenis: jenis, jam_kembali: jamKembali || '', alasan: alasan || '', dibuat: tanggal + ' ' + jam }, pc));
    };
    var KET = { P01: ['Datang pukul 07.20', 'Alasan ban motor bocor', ''], P08: ['Ke kantin saat jam pelajaran', ''], P09: ['Tidak kembali ke kelas setelah istirahat', ''], P10: ['Bermain gim saat pelajaran', ''], P13: ['Di belakang kantin saat istirahat', ''] };
    // ── Skenario tetap ──
    var RZ = '0081234567', SB = '0081234568', DM = '0081234569';
    tambahPel(RZ, 'P01', hariKerja(32), '07:18', pencatat('piket', 'piket'), 'Datang setelah gerbang ditutup');
    tambahHadir(RZ, 'Terlambat', hariKerja(32), '07:18', pencatat('piket', 'piket'), 'Bangun kesiangan');
    tambahPel(RZ, 'P09', hariKerja(22), '10:15', pencatat('wali1', 'wali'), 'Tidak kembali ke kelas setelah istirahat pertama');
    tambahPel(RZ, 'P08', hariKerja(15), '11:40', pencatat('kesiswaan', 'kesiswaan'), 'Berada di kantin saat jam pelajaran', 'gen:svg:Kantin sekolah saat jam pelajaran');
    tambahPel(RZ, 'P05', hariKerja(4), '07:05', pencatat('piket', 'piket'), 'Tidak memakai dasi');
    tambahHadir(RZ, 'Sakit', hariKerja(11), '07:00', pencatat('wali1', 'wali'), 'Demam, surat dari orang tua');
    tambahHadir(RZ, 'Izin Keluar', hariKerja(6), '10:30', pencatat('piket', 'piket'), 'Mengambil berkas lomba di dinas pendidikan', '12:00');
    db.prestasi.push({ id: 'PR-RZ1', tanggal: hariKerja(25), nisn: RZ, nama: 'Juara 2 Lomba Karya Tulis Ilmiah Remaja', tingkat: 'Kabupaten/Kota', keterangan: 'Tema energi terbarukan untuk desa', bukti: 'gen:svg:Sertifikat Juara 2 LKTI (ilustrasi)', nip_pencatat: 'kesiswaan', nama_pencatat: stafNama.kesiswaan + ' (Kesiswaan)' });
    db.prestasi.push({ id: 'PR-SB1', tanggal: hariKerja(18), nisn: SB, nama: 'Juara 1 Olimpiade Sains Nasional Matematika', tingkat: 'Kabupaten/Kota', keterangan: 'Melaju ke seleksi tingkat provinsi', bukti: 'gen:svg:Sertifikat OSN Matematika (ilustrasi)', nip_pencatat: 'kesiswaan', nama_pencatat: stafNama.kesiswaan + ' (Kesiswaan)' });
    db.prestasi.push({ id: 'PR-SB2', tanggal: hariKerja(48), nisn: SB, nama: 'Finalis Lomba Debat Bahasa Inggris', tingkat: 'Provinsi', keterangan: '', bukti: '', nip_pencatat: 'wali1', nama_pencatat: stafNama.wali1 + ' (Wali Kelas)' });
    [['P01', 40, '07:25'], ['P10', 34, '09:10'], ['P09', 27, '13:05'], ['P08', 19, '10:45'], ['P13', 1, '09:50'], ['P01', 0, '07:22']].forEach(function (x) { tambahPel(DM, x[0], hariKerja(x[1]), x[2], pcAcak('K-XI-IPA-2'), (KET[x[0]] || [''])[0]); if (x[0] === 'P01') tambahHadir(DM, 'Terlambat', hariKerja(x[1]), x[2], pencatat('piket', 'piket'), ''); });
    // ── Siswa lain: pelanggaran acak sepanjang semester ──
    var kodeRingan = ['P01', 'P01', 'P01', 'P02', 'P03', 'P04', 'P05', 'P05', 'P06', 'P07'], kodeSedang = ['P08', 'P09', 'P10', 'P11', 'P12'], kodeBerat = ['P13', 'P14', 'P15'];
    var berat = db.siswa.filter(function (s) { return s.nisn.indexOf('00999') === 0; });
    berat.forEach(function (s, i) {
      var x = r(), n = x < 0.6 ? antara(0, 1) : x < 0.88 ? antara(1, 3) : x < 0.97 ? antara(4, 6) : antara(6, 9);
      if (i === 150) n = 0;     // satu siswa kelas XII dibuat khusus di bawah
      for (var j = 0; j < n; j++) {
        var y = r(), kode = y < 0.75 ? pilih(kodeRingan) : y < 0.96 ? pilih(kodeSedang) : pilih(kodeBerat);
        var t = tglAcak(1, 140), jm = kode === 'P01' ? jamAcak('07:05', '07:40') : jamAcak('07:30', '14:30');
        tambahPel(s.nisn, kode, t, jm, kode === 'P01' ? pencatat(r() < 0.6 ? 'piket' : 'piket2', 'piket') : pcAcak(s.kelas_id), pilih(KET[kode] || ['']));
        if (kode === 'P01') tambahHadir(s.nisn, 'Terlambat', t, jm, pencatat('piket', 'piket'), pilih(['', 'Macet di jalan', 'Bangun kesiangan']));
      }
      if (r() < 0.25) tambahHadir(s.nisn, pilih(['Sakit', 'Sakit', 'Izin', 'Alpa']), tglAcak(0, 120), '07:00', pencatat(waliKelas[s.kelas_id], 'wali'), pilih(['Demam', 'Acara keluarga', 'Surat dokter', '']));
      if (r() < 0.12) tambahHadir(s.nisn, 'Izin Keluar', tglAcak(0, 100), jamAcak('09:00', '12:00'), pencatat('piket2', 'piket'), pilih(['Sakit, dijemput orang tua', 'Keperluan keluarga']), jamAcak('12:30', '14:00'));
      if (r() < 0.12) db.prestasi.push({ id: 'PR-' + p2(db.prestasi.length + 1) + acak(3), tanggal: tglAcak(0, 120), nisn: s.nisn, nama: pilih(['Juara 1 Lomba Pidato Bahasa Sunda', 'Juara 3 Futsal Antar-SMA', 'Juara 2 Lomba Desain Poster', 'Juara Harapan Lomba Cerdas Cermat', 'Juara 1 Pencak Silat Remaja', 'Juara 2 Lomba Tilawah']), tingkat: pilih(['Sekolah', 'Kecamatan', 'Kabupaten/Kota', 'Kabupaten/Kota', 'Provinsi']), keterangan: '', bukti: '', nip_pencatat: 'kesiswaan', nama_pencatat: stafNama.kesiswaan + ' (Kesiswaan)' });
    });
    // Siswa khusus kelas XII: poin tinggi → Pemanggilan menunggu tanda tangan
    var sk = berat[150];
    [['P09', 70], ['P13', 52], ['P10', 30], ['P14', 6], ['P01', 3]].forEach(function (x) { tambahPel(sk.nisn, x[0], hariKerja(x[1]), jamAcak('08:00', '13:00'), pcAcak(sk.kelas_id), pilih(KET[x[0]] || [''])); });
    // Catatan hari ini (beranda piket & kesiswaan tidak kosong)
    var jamNow = keMenit(jamKini());
    [0, 1, 2, 3].forEach(function (i) {
      var s = berat[antara(0, berat.length - 1)], jm = keJam(Math.min(jamNow, 7 * 60 + 8 + i * 6));
      if (keMenit(jm) < 7 * 60) return;
      tambahPel(s.nisn, 'P01', H, jm, pencatat('piket', 'piket'), 'Datang setelah bel masuk'); tambahHadir(s.nisn, 'Terlambat', H, jm, pencatat('piket', 'piket'), '');
    });
    if (jamNow >= 10 * 60) tambahPel(berat[33].nisn, 'P10', H, '09:40', pencatat('wali5', 'wali'), 'Bermain gim saat pelajaran');

    // ── Surat otomatis berdasarkan ambang (diproses kronologis per siswa) ──
    var nKepsek = stafNama.kepsek;
    db.siswa.forEach(function (s) {
      var pel = db.pelanggaran.filter(function (p) { return p.nisn === s.nisn && p.tanggal >= periode; }).sort(function (a, b) { return (a.tanggal + a.jam < b.tanggal + b.jam ? -1 : 1); });
      var total = 0, rinc = [];
      pel.forEach(function (p) {
        var lama = total; total += p.poin; rinc.push({ tanggal: p.tanggal, nama: p.nama, poin: p.poin });
        db.ambang.forEach(function (a) {
          if (lama >= a.batas || total < a.batas) return;
          var umur = Math.round((new Date(H + 'T12:00:00') - new Date(p.tanggal + 'T12:00:00')) / 864e5);
          var sr = { id: 'SR-' + p2(db.surat.length + 1) + acak(3), nomor: '', jenis: a.jenis, nisn: s.nisn, pemicu: 'Poin mencapai ' + a.batas + ' (total ' + total + ')', status: 'Draf', dibuat: p.tanggal + ' ' + p.jam, dibuat_oleh: 'Sistem (ambang poin)',
            pemeriksa: a.pemeriksa.slice(), perluTtd: a.ttd, poin: total, rincian: rinc.slice(), nip_pemeriksa: '', nama_pemeriksa: '', jabatan_pemeriksa: '', waktu_setuju: '', nama_ttd: '', metode_ttd: '', waktu_ttd: '', waktu_kirim: '', jadwal_pertemuan: '', tempat: '', catatan: '', catatan_revisi: '', konfirmasi: null, kode_verifikasi: '', galat: '' };
          if (/^(SP3|Pemanggilan)$/.test(a.jenis)) sr.tempat = 'Ruang BK Lt. 1';
          var periksa = a.jenis === 'Pemanggilan' ? ['bk1', 'Guru Bimbingan Konseling'] : ['kesiswaan', 'Wakasek Kesiswaan'];
          if (umur > 3) {
            var tSetuju = tambah(p.tanggal, 1);
            Object.assign(sr, { nip_pemeriksa: periksa[0], nama_pemeriksa: stafNama[periksa[0]], jabatan_pemeriksa: periksa[1], waktu_setuju: tSetuju + ' 09:' + p2(antara(10, 50)), kode_verifikasi: acak(8) });
            if (sr.tempat) sr.jadwal_pertemuan = (umur > 10 ? tambah(tSetuju, 3) : tambah(H, 3)) + 'T09:00';
            if (a.ttd && umur <= 10) sr.status = 'Menunggu TTD';
            else {
              sr.status = 'Terkirim';
              if (a.ttd) Object.assign(sr, { nama_ttd: nKepsek, metode_ttd: 'qr', waktu_ttd: tambah(tSetuju, 1) + ' 10:15' });
              sr.waktu_kirim = (a.ttd ? tambah(tSetuju, 1) + ' 10:16' : sr.waktu_setuju);
              if (sr.jadwal_pertemuan && r() < 0.7) sr.konfirmasi = { pilihan: r() < 0.8 ? 'hadir' : 'diwakilkan', nama: s.nama_ortu, no_wa: '', catatan: '', waktu: tambah(sr.waktu_kirim.slice(0, 10), 1) + ' 19:20' };
            }
          }
          db.surat.push(sr);
        });
      });
    });
    // Pemanggilan manual dari Guru BK untuk Rizky (orang tua belum konfirmasi)
    var rzPel = db.pelanggaran.filter(function (p) { return p.nisn === RZ; }).sort(function (a, b) { return a.tanggal < b.tanggal ? -1 : 1; });
    var tKirim = hariKerja(1);
    db.surat.push({ id: 'SR-RZPGL', nomor: '', jenis: 'Pemanggilan', nisn: RZ, pemicu: 'Koordinasi perkembangan belajar dan kehadiran', status: 'Terkirim', dibuat: hariKerja(3) + ' 13:10', dibuat_oleh: stafNama.bk1,
      pemeriksa: ['kesiswaan', 'bk'], perluTtd: true, poin: rzPel.reduce(function (a, p) { return a + p.poin; }, 0), rincian: rzPel.map(function (p) { return { tanggal: p.tanggal, nama: p.nama, poin: p.poin }; }),
      nip_pemeriksa: 'bk1', nama_pemeriksa: stafNama.bk1, jabatan_pemeriksa: 'Guru Bimbingan Konseling', waktu_setuju: hariKerja(2) + ' 08:30', nama_ttd: nKepsek, metode_ttd: 'qr', waktu_ttd: tKirim + ' 09:05', waktu_kirim: tKirim + ' 09:06',
      jadwal_pertemuan: hariKerja(-3) + 'T09:00', tempat: 'Ruang BK Lt. 1', catatan: 'Mohon membawa buku penghubung siswa.', catatan_revisi: '', konfirmasi: null, kode_verifikasi: 'DEMO' + acak(4), galat: '' });
    // Nomor surat berurutan menurut waktu persetujuan
    var tahun = H.slice(0, 4);
    db.surat.filter(function (x) { return x.waktu_setuju; }).sort(function (a, b) { return a.waktu_setuju < b.waktu_setuju ? -1 : 1; }).forEach(function (x) { x.nomor = nomorSurat(db, x.jenis, x.waktu_setuju.slice(0, 10)); });
    void tahun;

    // ── Slot & permintaan konseling ──
    var lok = 'Ruang BK Lt. 1';
    var JAM_BK = { bk1: [['08:00', '08:45'], ['10:00', '10:45'], ['13:00', '13:45']], bk2: [['09:00', '09:45'], ['11:00', '11:45'], ['14:00', '14:45']] };
    for (var d = -15; d <= 15; d++) {
      var t = tambah(H, d); if (dow(t) === 0 || dow(t) === 6) continue;
      ['bk1', 'bk2'].forEach(function (nip) { JAM_BK[nip].forEach(function (j, k) { if (d > 0 && (d + k) % 4 === 3) return; db.slot.push({ slot_id: 'SL-' + t.replace(/-/g, '') + '-' + nip + '-' + k, tanggal: t, jam_mulai: j[0], jam_selesai: j[1], lokasi: lok, nip_bk: nip, status: 'Tersedia', id_permintaan: '' }); }); });
    }
    var slotLama = function (t, nip, k) { var sl = { slot_id: 'SL-' + t.replace(/-/g, '') + '-' + nip + '-' + k + acak(3), tanggal: t, jam_mulai: JAM_BK[nip][k][0], jam_selesai: JAM_BK[nip][k][1], lokasi: lok, nip_bk: nip, status: 'Tersedia', id_permintaan: '' }; db.slot.push(sl); return sl; };
    /** Slot kosong pada tanggal itu (utamakan jam ke-k); buat baru bila semua terisi. */
    var slotPada = function (t, nip, k) {
      for (var q = 0; q < 3; q++) { var kk = (k + q) % 3, jm = JAM_BK[nip][kk][0]; var ada = db.slot.find(function (s) { return s.tanggal === t && s.nip_bk === nip && s.jam_mulai === jm; }); if (ada && ada.status === 'Tersedia') return ada; if (!ada) return slotLama(t, nip, kk); }
      return slotLama(t, nip, k);
    };
    var buatPerm = function (o) {
      var p = Object.assign({ id: 'PM-' + p2(db.permintaan.length + 1) + acak(3), dibuat: '', nisn: '', jenis_layanan: LAYANAN[0], topik: '', slot_id: '', sumber: 'siswa', nip_perujuk: '', nama_perujuk: '', urgensi: '', status: 'Menunggu', nip_bk: '', catatan_bk: '', ringkasan_wali: '', usul_slot_id: '', pesan: [], diperbarui: '' }, o);
      if (o.slot) { var sl = o.slot; delete p.slot; p.slot_id = sl.slot_id; sl.status = 'Terisi'; sl.id_permintaan = p.id; if (!p.nip_bk && p.status !== 'Menunggu') p.nip_bk = sl.nip_bk; }
      if (o.usul) { var su = o.usul; delete p.usul; p.usul_slot_id = su.slot_id; su.status = 'Terisi'; su.id_permintaan = p.id; }
      db.permintaan.push(p); return p;
    };
    var siswaAcak = function () { return berat[antara(0, berat.length - 1)]; };
    var TOPIK = {
      'Konseling Individu': ['Sulit fokus belajar karena masalah di rumah', 'Merasa minder di kelas', 'Ingin bercerita soal pertemanan'],
      'Konseling Kelompok': ['Konflik kecil di kelompok tugas', 'Ingin belajar mengatur waktu bersama teman'],
      'Konsultasi Karier & Studi Lanjut': ['Bingung memilih jurusan kuliah antara Teknik dan Kesehatan', 'Ingin tahu persiapan seleksi masuk PTN', 'Info beasiswa kuliah'],
      'Konsultasi Belajar': ['Nilai matematika turun', 'Cara belajar efektif menjelang ujian'],
      'Bimbingan Pribadi & Sosial': ['Sulit mengelola emosi', 'Tekanan dari teman sebaya']
    };
    var permTopik = function (l) { return pilih(TOPIK[l]); };
    // Riwayat 6 bulan (grafik layanan)
    for (var i = 0; i < 30; i++) {
      var tLalu = hariKerja(antara(15, 125)), nipB = r() < 0.6 ? 'bk1' : 'bk2', lay = pilih(LAYANAN), sLalu = slotLama(tLalu, nipB, antara(0, 2));
      var pp = buatPerm({ dibuat: tambah(tLalu, -antara(1, 4)) + ' ' + jamAcak('07:00', '15:00'), nisn: siswaAcak().nisn, jenis_layanan: lay, topik: permTopik(lay), status: 'Selesai', nip_bk: nipB, catatan_bk: pilih(['Sesi berjalan baik, siswa terbuka bercerita.', 'Disepakati rencana belajar mingguan.', 'Siswa diarahkan mengikuti layanan kelompok.']), slot: sLalu });
      pp.diperbarui = tLalu + ' 15:00';
    }
    for (var j2 = 0; j2 < 8; j2++) {
      var tB = hariKerja(antara(1, 14)), nipC = r() < 0.6 ? 'bk1' : 'bk2', s2 = slotPada(tB, nipC, antara(0, 2)), lay2 = pilih(LAYANAN);
      buatPerm({ dibuat: tambah(tB, -antara(1, 3)) + ' 0' + antara(7, 9) + ':' + p2(antara(0, 59)), nisn: siswaAcak().nisn, jenis_layanan: lay2, topik: permTopik(lay2), status: 'Selesai', nip_bk: nipC, catatan_bk: 'Sesi selesai sesuai rencana.', slot: s2 });
    }
    // Rizky: selesai, terjadwal, dijadwal ulang
    var slR = slotPada(hariKerja(20), 'bk1', 1);
    buatPerm({ dibuat: hariKerja(22) + ' 12:30', nisn: RZ, jenis_layanan: 'Konsultasi Karier & Studi Lanjut', topik: 'Bingung memilih jurusan kuliah antara Teknik Sipil dan Arsitektur', status: 'Selesai', nip_bk: 'bk1', catatan_bk: 'Siswa diberi asesmen minat; lanjut eksplorasi jurusan.', slot: slR });
    buatPerm({ dibuat: hariKerja(1) + ' 09:15', nisn: RZ, jenis_layanan: 'Konsultasi Belajar', topik: 'Ingin memperbaiki nilai Fisika sebelum ujian akhir semester', status: 'Dijadwalkan', nip_bk: 'bk1', slot: slotPada(hariKerja(-2), 'bk1', 1) });
    buatPerm({ dibuat: hariKerja(2) + ' 13:40', nisn: RZ, jenis_layanan: 'Bimbingan Pribadi & Sosial', topik: 'Ingin bercerita soal pertemanan di kelas', status: 'Dijadwal Ulang', nip_bk: 'bk1', catatan_bk: 'Ada rapat guru pada jam semula. Mohon pilih waktu baru ini.', usul: slotPada(hariKerja(-4), 'bk1', 2) });
    // Sesi hari ini (beranda Guru BK)
    var hk = hariKerja(0);
    if (hk === H) {
      buatPerm({ dibuat: hariKerja(2) + ' 08:10', nisn: berat[12].nisn, jenis_layanan: 'Konseling Individu', topik: 'Merasa minder di kelas', status: 'Dijadwalkan', nip_bk: 'bk1', slot: slotPada(H, 'bk1', 0) });
      buatPerm({ dibuat: hariKerja(1) + ' 10:20', nisn: berat[64].nisn, jenis_layanan: 'Konsultasi Karier & Studi Lanjut', topik: 'Ingin tahu persiapan seleksi masuk PTN', status: 'Dijadwalkan', nip_bk: 'bk1', slot: slotPada(H, 'bk1', 2) });
    }
    // Menunggu tindakan
    buatPerm({ dibuat: stamp().slice(0, 11) + '06:50', nisn: berat[5].nisn, jenis_layanan: 'Konseling Individu', topik: 'Sulit fokus belajar karena masalah di rumah', status: 'Menunggu', slot: slotPada(hariKerja(-1), 'bk1', 0) });
    buatPerm({ dibuat: hariKerja(1) + ' 14:05', nisn: berat[41].nisn, jenis_layanan: 'Konsultasi Karier & Studi Lanjut', topik: 'Info beasiswa kuliah', status: 'Menunggu' });
    buatPerm({ dibuat: hariKerja(1) + ' 09:30', nisn: berat[90].nisn, jenis_layanan: 'Konseling Kelompok', topik: 'Konflik kecil di kelompok tugas', status: 'Menunggu', slot: slotPada(hariKerja(-2), 'bk2', 0) });
    buatPerm({ dibuat: hariKerja(3) + ' 11:00', nisn: berat[120].nisn, jenis_layanan: 'Konsultasi Belajar', topik: 'Nilai matematika turun', status: 'Menunggu' });
    buatPerm({ dibuat: hariKerja(4) + ' 10:00', nisn: berat[77].nisn, jenis_layanan: 'Bimbingan Pribadi & Sosial', topik: 'Sulit mengelola emosi', status: 'Dijadwalkan', nip_bk: 'bk2', slot: slotPada(hariKerja(-3), 'bk2', 1) });
    buatPerm({ dibuat: hariKerja(5) + ' 12:10', nisn: berat[23].nisn, jenis_layanan: 'Konseling Individu', topik: 'Ingin bercerita soal pertemanan', status: 'Ditolak', nip_bk: 'bk2', catatan_bk: 'Topik sudah ditangani di layanan kelompok pekan ini. Silakan ajukan lagi bila masih perlu.' });
    buatPerm({ dibuat: hariKerja(6) + ' 08:45', nisn: berat[150].nisn, jenis_layanan: 'Konsultasi Belajar', topik: 'Cara belajar efektif menjelang ujian', status: 'Dibatalkan' });
    // Rujukan wali kelas
    var rjk = function (o) { return buatPerm(Object.assign({ sumber: 'rujukan', jenis_layanan: 'Konseling Individu' }, o)); };
    var pR1 = rjk({ dibuat: hariKerja(3) + ' 14:20', nisn: DM, nip_perujuk: 'wali1', nama_perujuk: stafNama.wali1, urgensi: 'Tinggi', topik: 'Sering terlambat dan beberapa kali kedapatan merokok. Nilai turun sejak pertengahan semester. Sudah ditegur di kelas.', status: 'Diproses', nip_bk: 'bk1' });
    pR1.pesan = [{ waktu: hariKerja(3) + ' 14:25', dari: stafNama.wali1, nip: 'wali1', isi: 'Mohon bantuan, Bu. Orang tua sulit dihubungi.' }, { waktu: hariKerja(2) + ' 08:05', dari: stafNama.bk1, nip: 'bk1', isi: 'Baik, Bu Rina. Saya panggil Dimas minggu ini dan koordinasikan dengan Kesiswaan.' }];
    rjk({ dibuat: hariKerja(1) + ' 15:10', nisn: db.siswa.filter(function (s) { return s.kelas_id === 'K-XI-IPA-2'; })[6].nisn, nip_perujuk: 'wali1', nama_perujuk: stafNama.wali1, urgensi: 'Sedang', topik: 'Terlihat murung dan menarik diri dari teman sekelas dua minggu terakhir.', status: 'Menunggu' });
    rjk({ dibuat: hariKerja(4) + ' 10:00', nisn: berat[64].nisn === berat[70].nisn ? berat[71].nisn : berat[70].nisn, nip_perujuk: 'wali5', nama_perujuk: stafNama.wali5, urgensi: 'Sedang', jenis_layanan: 'Konsultasi Belajar', topik: 'Kesulitan mengikuti pelajaran eksakta; perlu strategi belajar.', status: 'Dijadwalkan', nip_bk: 'bk2', slot: slotPada(hariKerja(-1), 'bk2', 2) });
    var pR4 = rjk({ dibuat: hariKerja(25) + ' 09:00', nisn: berat[130].nisn, nip_perujuk: 'wali7', nama_perujuk: stafNama.wali7, urgensi: 'Rendah', jenis_layanan: 'Konsultasi Karier & Studi Lanjut', topik: 'Belum punya rencana setelah lulus.', status: 'Selesai', nip_bk: 'bk2', slot: slotLama(hariKerja(21), 'bk2', 0) });
    pR4.ringkasan_wali = 'Siswa sudah mengikuti asesmen minat dan memilih fokus ke politeknik. Mohon dukungan wali untuk memantau persiapan berkas.';
    rjk({ dibuat: hariKerja(2) + ' 11:45', nisn: berat[30].nisn, nip_perujuk: 'wali3', nama_perujuk: stafNama.wali3, urgensi: 'Rendah', topik: 'Sering tidak membawa buku dan tugas tidak dikumpulkan.', status: 'Menunggu' });

    // ── Pengaduan / kasus ──
    var aduan = function (o) {
      var a = Object.assign({ id: 'AD-' + p2(db.pengaduan.length + 1), kode_lacak: 'NXR-' + acak(6), dibuat: '', nisn: '', kategori: 'Lainnya', peran: 'korban', mode: 'Terbatas', pihak: '', kronologi: '', prioritas: false, status: 'Baru', nip_bk: '', riwayat: [], bukti: [], dirujuk: false, ringkasan_rujukan: '', waktu_rujuk: '', status_rujukan: '' }, o);
      a.prioritas = KATEGORI_PRIORITAS.indexOf(a.kategori) > -1;
      if (!a.riwayat.length) a.riwayat = [{ status: 'Baru', waktu: a.dibuat, ket: 'Laporan diterima sistem.' }];
      db.pengaduan.push(a); return a;
    };
    var rw = function (st, t, ket) { return { status: st, waktu: t, ket: ket }; };
    var d1 = hariKerja(6);
    aduan({ dibuat: d1 + ' 12:40', nisn: RZ, kategori: 'Perundungan', peran: 'saksi', mode: 'Terbatas', pihak: 'Beberapa siswa kelas X', kronologi: 'Saya melihat seorang adik kelas diejek berulang kali di dekat kantin saat istirahat. Kejadian ini sudah beberapa kali minggu ini.', status: 'Ditinjau', nip_bk: 'bk1', riwayat: [rw('Baru', d1 + ' 12:40', 'Laporan diterima sistem.'), rw('Ditinjau', tambah(d1, 1) + ' 08:15', 'Laporan sedang dipelajari Guru BK.')] });
    aduan({ id: 'AD-02', kode_lacak: KODE_LACAK_CONTOH, dibuat: hariKerja(1) + ' 16:05', kategori: 'Kekerasan Fisik/Verbal', peran: 'korban', mode: 'Anonim', pihak: 'Teman satu ekstrakurikuler', kronologi: 'Saya sering dibentak dan didorong saat latihan ekstrakurikuler. Saya takut melapor langsung.', status: 'Baru' });
    var d3 = hariKerja(20);
    var a3 = aduan({ dibuat: d3 + ' 10:10', nisn: berat[45].nisn, kategori: 'Kecanduan Gim/Judi Online', peran: 'korban', mode: 'Terbuka', kronologi: 'Saya sulit berhenti bermain gim daring sampai larut malam dan sering mengantuk di kelas.', status: 'Dalam Penanganan', nip_bk: 'bk1', riwayat: [rw('Baru', d3 + ' 10:10', 'Laporan diterima sistem.'), rw('Ditinjau', tambah(d3, 1) + ' 09:00', ''), rw('Dalam Penanganan', tambah(d3, 3) + ' 13:00', 'Sesi konseling individu berjalan.')] });
    var d4 = hariKerja(28);
    var a4 = aduan({ dibuat: d4 + ' 14:00', nisn: berat[88].nisn, kategori: 'Masalah Keluarga', peran: 'korban', mode: 'Terbatas', kronologi: 'Orang tua sedang sering bertengkar sehingga saya sulit belajar di rumah.', status: 'Tindak Lanjut', nip_bk: 'bk2', riwayat: [rw('Baru', d4 + ' 14:00', 'Laporan diterima sistem.'), rw('Ditinjau', tambah(d4, 1) + ' 08:00', ''), rw('Dalam Penanganan', tambah(d4, 2) + ' 10:00', ''), rw('Tindak Lanjut', tambah(d4, 9) + ' 11:00', 'Pemantauan berkala bersama wali kelas.')] });
    var d5 = hariKerja(35);
    aduan({ dibuat: d5 + ' 09:30', nisn: berat[101].nisn, kategori: 'Kedisiplinan', peran: 'saksi', mode: 'Terbuka', pihak: 'Sekelompok siswa kelas XII', kronologi: 'Beberapa siswa merokok di belakang kantin saat jam istirahat kedua.', status: 'Selesai', nip_bk: 'bk2', dirujuk: true, ringkasan_rujukan: 'Laporan siswa merokok di belakang kantin pada jam istirahat kedua. Mohon penertiban area belakang kantin.', waktu_rujuk: tambah(d5, 1) + ' 10:00', status_rujukan: 'Selesai', riwayat: [rw('Baru', d5 + ' 09:30', 'Laporan diterima sistem.'), rw('Ditinjau', tambah(d5, 1) + ' 08:00', ''), rw('Selesai', tambah(d5, 6) + ' 14:00', 'Ditindaklanjuti Kesiswaan.')] });
    var d6 = hariKerja(45);
    aduan({ dibuat: d6 + ' 13:00', kategori: 'Konflik dengan Teman', peran: 'korban', mode: 'Anonim', kronologi: 'Saya bertengkar dengan sahabat karena salah paham di grup kelas.', status: 'Selesai', nip_bk: 'bk1', riwayat: [rw('Baru', d6 + ' 13:00', 'Laporan diterima sistem.'), rw('Dalam Penanganan', tambah(d6, 2) + ' 10:00', 'Mediasi dijadwalkan.'), rw('Selesai', tambah(d6, 7) + ' 11:30', 'Mediasi berhasil.')] });
    aduan({ dibuat: H + ' ' + keJam(Math.max(7 * 60, keMenit(jamKini()) - 70)), nisn: berat[57].nisn, kategori: 'Tekanan Emosional', mode: 'Terbatas', kronologi: 'Saya merasa sangat cemas menjelang ujian dan sulit tidur beberapa hari terakhir.', status: 'Baru' });
    var d8 = hariKerja(9);
    aduan({ dibuat: d8 + ' 11:20', nisn: berat[110].nisn, kategori: 'Pergaulan', peran: 'saksi', mode: 'Terbatas', pihak: 'Siswa kelas XI', kronologi: 'Ada ajakan bolos bersama ke warnet saat jam pelajaran terakhir.', status: 'Ditinjau', nip_bk: 'bk2', dirujuk: true, ringkasan_rujukan: 'Info ajakan membolos ke warnet pada jam pelajaran terakhir oleh siswa kelas XI. Mohon pengawasan gerbang belakang.', waktu_rujuk: tambah(d8, 1) + ' 09:00', status_rujukan: 'Diproses', riwayat: [rw('Baru', d8 + ' 11:20', 'Laporan diterima sistem.'), rw('Ditinjau', tambah(d8, 1) + ' 08:30', '')] });
    // Catatan rahasia (contoh) + pengingat
    var ctt = function (o) { db.catatan.push(Object.assign({ id: 'CT-' + p2(db.catatan.length + 1), ringkasan_masalah: '', analisis: '', tindak_lanjut: '', rencana_berikutnya: '', pengingat: '' }, o)); };
    ctt({ ref_tipe: 'pengaduan', ref_id: a3.id, sesi_ke: 1, tanggal: tambah(d3, 3), nip_bk: 'bk1', ringkasan_masalah: 'Siswa bermain gim daring hingga dini hari, mengantuk di kelas.', analisis: 'Pola tidur terganggu; gim menjadi pelarian dari kebosanan.', tindak_lanjut: 'Menyusun jadwal harian bersama siswa.', rencana_berikutnya: 'Evaluasi jadwal pekan depan.' });
    ctt({ ref_tipe: 'pengaduan', ref_id: a3.id, sesi_ke: 2, tanggal: tambah(d3, 10), nip_bk: 'bk1', ringkasan_masalah: 'Jadwal mulai dijalankan, durasi bermain berkurang.', analisis: 'Kemajuan baik; perlu dukungan orang tua.', tindak_lanjut: 'Komunikasi dengan orang tua.', rencana_berikutnya: 'Sesi lanjutan.', pengingat: H });
    ctt({ ref_tipe: 'pengaduan', ref_id: a4.id, sesi_ke: 1, tanggal: tambah(d4, 2), nip_bk: 'bk2', ringkasan_masalah: 'Siswa merasa tertekan oleh situasi di rumah.', analisis: 'Butuh ruang aman untuk belajar.', tindak_lanjut: 'Diberi akses belajar di perpustakaan sepulang sekolah.', rencana_berikutnya: 'Pantau nilai & kehadiran.', pengingat: tambah(H, 3) });
    ctt({ ref_tipe: 'permintaan', ref_id: pR1.id, sesi_ke: 1, tanggal: hariKerja(2), nip_bk: 'bk1', ringkasan_masalah: 'Wawancara awal dengan Dimas.', analisis: 'Pengaruh teman sebaya cukup kuat.', tindak_lanjut: 'Koordinasi dengan Kesiswaan & wali kelas.', rencana_berikutnya: 'Sesi lanjutan dan pemanggilan orang tua bila perlu.', pengingat: tambah(H, 1) });

    // ── Pusat informasi ──
    var art = function (o) { db.info.push(Object.assign({ id: 'IF-' + p2(db.info.length + 1), ringkasan: '', penulis: stafNama.bk1, terbit: true, unggulan: false, lampiran: '', lampiran_nama: '' }, o)); };
    art({ kategori: 'Karier & Kuliah', judul: 'Persiapan Seleksi Masuk Perguruan Tinggi untuk Kelas XII', tanggal: hariKerja(2), unggulan: true, ringkasan: 'Langkah umum menyiapkan jalur prestasi dan jalur tes: cek nilai rapor, pilih program studi, dan siapkan dokumen.', isi: 'Kelas XII sebaiknya mulai menyiapkan seleksi masuk perguruan tinggi sejak awal semester.\n\n1. Periksa konsistensi nilai rapor semester 1–5.\n2. Kenali minat dan kemampuan melalui asesmen bersama Guru BK.\n3. Susun daftar program studi pilihan beserta cadangannya.\n4. Siapkan dokumen pendukung (sertifikat prestasi, portofolio bila diperlukan).\n5. Pantau pengumuman resmi panitia seleksi untuk jadwal terbaru.\n\nKonsultasikan pilihanmu ke Guru BK melalui menu Ajukan Konseling.', lampiran: 'gen:pdf:Panduan Persiapan Seleksi PTN (contoh)', lampiran_nama: 'Panduan-Persiapan-Seleksi.pdf' });
    art({ kategori: 'Karier & Kuliah', judul: 'Mengenal Beasiswa untuk Calon Mahasiswa', tanggal: hariKerja(12), penulis: stafNama.bk2, ringkasan: 'Jenis beasiswa yang umum dan dokumen yang biasanya diminta.', isi: 'Beasiswa dapat berasal dari pemerintah, perguruan tinggi, maupun lembaga swasta.\n\nDokumen yang sering diminta: rapor, surat keterangan penghasilan orang tua, sertifikat prestasi, dan esai motivasi.\n\nCatat tenggat setiap beasiswa dan minta bantuan Guru BK untuk menyusun esai.' });
    art({ kategori: 'Kesehatan Mental', judul: 'Mengelola Cemas Menjelang Ujian', tanggal: hariKerja(5), ringkasan: 'Teknik sederhana: napas 4-7-8, jadwal belajar realistis, dan tidur cukup.', isi: 'Cemas sebelum ujian itu wajar. Coba langkah berikut:\n\n• Tarik napas 4 detik, tahan 7 detik, hembuskan 8 detik.\n• Bagi materi menjadi target harian kecil.\n• Tidur 7–9 jam; hindari begadang.\n• Ceritakan perasaanmu pada orang yang kamu percaya.\n\nBila cemas terasa berat dan mengganggu aktivitas, temui Guru BK.' });
    art({ kategori: 'Anti-Perundungan', judul: 'Kenali Perundungan dan Cara Melaporkannya', tanggal: hariKerja(15), penulis: stafNama.bk2, ringkasan: 'Perundungan bisa verbal, fisik, sosial, atau daring. Kamu bisa melapor secara anonim.', isi: 'Perundungan adalah perilaku menyakiti yang dilakukan berulang dan ada ketimpangan kekuatan.\n\nJika kamu mengalami atau melihatnya, gunakan menu Lapor Kasus. Pilih mode Anonim bila tidak ingin identitasmu tersimpan, lalu simpan kode lacaknya.' });
    art({ kategori: 'Layanan BK', judul: 'Cara Mengajukan Sesi Konseling', tanggal: hariKerja(30), ringkasan: 'Pilih layanan, pilih slot jadwal, tunggu konfirmasi Guru BK.', isi: 'Buka menu Ajukan Konseling, pilih jenis layanan, lalu pilih slot yang tersedia. Jika belum ada waktu yang cocok, pilih "Belum menemukan waktu" dan Guru BK akan menjadwalkan untukmu.\n\nJadwal yang tampil tidak menunjukkan nama siswa lain.' });
    art({ kategori: 'FAQ', judul: 'Apakah cerita saya ke Guru BK dirahasiakan?', tanggal: hariKerja(30), ringkasan: '', isi: 'Ya. Catatan konseling hanya dapat dibuka Guru BK. Admin, wali kelas, dan kepala sekolah tidak dapat membacanya.' });
    art({ kategori: 'FAQ', judul: 'Bagaimana jika saya lupa kode lacak laporan anonim?', tanggal: hariKerja(30), ringkasan: '', isi: 'Kode lacak laporan anonim tidak tersimpan bersama identitasmu, sehingga tidak dapat dipulihkan. Kamu bisa membuat laporan baru atau menemui Guru BK langsung.' });
    art({ kategori: 'FAQ', judul: 'Bagaimana poin pelanggaran dihitung?', tanggal: hariKerja(30), penulis: stafNama.kesiswaan, ringkasan: '', isi: 'Poin dijumlahkan sejak awal periode (semester). Saat mencapai ambang tertentu, sistem membuat draf surat yang diperiksa Kesiswaan sebelum dikirim ke orang tua.' });
    art({ kategori: 'Layanan BK', judul: 'Jadwal Layanan Klasikal Semester Genap (draf)', tanggal: hariKerja(1), terbit: false, ringkasan: 'Masih disusun.', isi: 'Draf jadwal layanan klasikal per kelas.' });

    // ── Bank instrumen ──
    var ins = function (o) { db.instrumen.push(Object.assign({ id: 'IN-' + p2(db.instrumen.length + 1), mime: 'application/pdf', ukuran: 48000 + db.instrumen.length * 23117, pengunggah: stafNama.bk1 }, o)); };
    ins({ judul: 'Angket Kebutuhan Peserta Didik (AKPD)', jenis: 'Angket', label: 'Semua kelas', nama_file: 'AKPD-2026.pdf', tanggal: hariKerja(60), file: 'gen:pdf:Angket Kebutuhan Peserta Didik (contoh)' });
    ins({ judul: 'Format Laporan Konseling Individu', jenis: 'Format Laporan', label: 'Internal BK', nama_file: 'Format-Laporan-Konseling.pdf', tanggal: hariKerja(40), pengunggah: stafNama.bk2, file: 'gen:pdf:Format Laporan Konseling Individu (contoh)' });
    ins({ judul: 'Asesmen Minat Karier Kelas XII', jenis: 'Asesmen', label: 'Kelas XII, Karier', nama_file: 'Asesmen-Minat-Karier.pdf', tanggal: hariKerja(25), file: 'gen:pdf:Asesmen Minat Karier (contoh)' });
    ins({ judul: 'RPL Layanan Klasikal: Manajemen Waktu', jenis: 'Modul/RPL', label: 'Kelas X', nama_file: 'RPL-Manajemen-Waktu.pdf', tanggal: hariKerja(10), file: 'gen:pdf:RPL Manajemen Waktu (contoh)' });

    // ── Notifikasi contoh ──
    var nf = function (untuk, judul, isi, kat, tautan, waktu, dibaca) { db.notif.push({ id: 'NF-' + p2(db.notif.length + 1), untuk: untuk, judul: judul, isi: isi, kategori: kat, tautan: tautan || '', waktu: waktu, dibaca: !!dibaca }); };
    nf('siswa:' + RZ, 'Jadwal konseling diusulkan ulang', 'Guru BK mengusulkan jadwal baru untuk Bimbingan Pribadi & Sosial.', 'jadwal', '#/jadwal', hariKerja(1) + ' 10:05');
    nf('siswa:' + RZ, 'Konseling dijadwalkan', 'Konsultasi Belajar dijadwalkan. Lihat detail di Jadwal Saya.', 'jadwal', '#/jadwal', hariKerja(1) + ' 09:40');
    nf('siswa:' + RZ, 'Catatan pelanggaran', 'Atribut seragam tidak lengkap (+3 poin).', 'poin', '#/poin', hariKerja(4) + ' 07:06', true);
    nf('siswa:' + RZ, 'Prestasi tercatat', 'Selamat! Juara 2 Lomba Karya Tulis Ilmiah Remaja.', 'prestasi', '#/poin', hariKerja(25) + ' 13:00', true);
    nf('ortu:' + RZ, 'Surat pemanggilan orang tua', 'Mohon konfirmasi kehadiran untuk pertemuan di sekolah.', 'surat', '#/surat/SR-RZPGL/konfirmasi', tKirim + ' 09:06');
    nf('ortu:' + RZ, 'Catatan pelanggaran', 'Rizky Pratama: Atribut seragam tidak lengkap (+3 poin).', 'poin', '#/poin', hariKerja(4) + ' 07:06');
    nf('ortu:' + RZ, 'Kehadiran: Izin Keluar', 'Rizky Pratama izin keluar pukul 10:30 s.d. 12:00.', 'hadir', '#/poin/hadir', hariKerja(6) + ' 10:31', true);
    nf('staf:bk1', 'Laporan baru · PRIORITAS', 'Kekerasan Fisik/Verbal (anonim) menunggu ditinjau.', 'kasus', '#/kasus/AD-02', hariKerja(1) + ' 16:05');
    nf('staf:bk1', 'Rujukan baru dari wali kelas', 'Rina Marlina, S.Pd. merujuk siswa XI IPA 2.', 'rujukan', '#/rujukan', hariKerja(1) + ' 15:10');
    nf('staf:bk1', 'Permintaan konseling baru', 'Ada permintaan Konseling Individu menunggu persetujuan.', 'jadwal', '#/permintaan', H + ' 06:50');
    nf('staf:bk2', 'Permintaan konseling baru', 'Konseling Kelompok menunggu persetujuan.', 'jadwal', '#/permintaan', hariKerja(1) + ' 09:30');
    nf('staf:kesiswaan', 'Draf surat menunggu pemeriksaan', 'Ada draf surat otomatis dari ambang poin.', 'surat', '#/surat', hariKerja(1) + ' 07:25');
    nf('staf:kesiswaan', 'Rujukan kasus dari BK', 'Guru BK merujuk kasus Pergaulan.', 'rujukan', '#/rujukan-kasus', tambah(d8, 1) + ' 09:00', true);
    nf('staf:kepsek', 'Surat menunggu tanda tangan', 'Surat yang sudah diperiksa menunggu tanda tangan Anda.', 'surat', '#/surat', hariKerja(2) + ' 09:00');
    nf('staf:wali1', 'Balasan rujukan', 'Guru BK membalas rujukan Dimas Ardiansyah.', 'rujukan', '#/rujukan', hariKerja(2) + ' 08:05');
    nf('staf:admin', 'Selamat datang di mode demo', 'Semua data di aplikasi ini fiktif dan hanya tersimpan di browser Anda.', 'info', '#/beranda', H + ' 06:00');

    // ── Log aktivitas ──
    var lg = function (w, nip, peran, aksi, objek) { db.log.push({ waktu: w, nama: stafNama[nip] || nip, peran: peran, aksi: aksi, objek: objek }); };
    db.pelanggaran.slice().sort(function (a, b) { return a.dibuat < b.dibuat ? 1 : -1; }).slice(0, 40).forEach(function (p) { lg(p.dibuat, p.nip_pencatat, (/\((.*)\)$/.exec(p.nama_pencatat) || [])[1] === 'Wali Kelas' ? 'wali' : (/Kesiswaan/.test(p.nama_pencatat) ? 'kesiswaan' : 'piket'), 'catat', 'Pelanggaran ' + p.nama); });
    db.surat.filter(function (x) { return x.waktu_setuju; }).forEach(function (x) { lg(x.waktu_setuju, x.nip_pemeriksa, x.nip_pemeriksa === 'bk1' ? 'bk' : 'kesiswaan', 'suratAksi', 'setujui ' + x.jenis); });
    db.users.slice(0, 6).forEach(function (u) { if (u.terakhir_masuk) lg(u.terakhir_masuk, u.nip, u.peran.split(',')[0], 'login', u.nama); });
    db.log.sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; });
    db.antrean = { Menunggu: 0, Terkirim: 0, Gagal: 0, 'Gagal Permanen': 0 };
    return db;
  }

  // ============================================================ PENYIMPANAN
  var DB = null, FILE_MEM = {}, IDEM = {}, simpanGagal = false;
  function muatDb() {
    try { var t = localStorage.getItem(KUNCI_DB); if (t) { var o = JSON.parse(t); if (o && o.v === VERSI_DATA) return o; } } catch (e) {}
    return null;
  }
  function simpanDb() {
    try { localStorage.setItem(KUNCI_DB, JSON.stringify(DB)); simpanGagal = false; return; } catch (e) {}
    try {   // penuh: pindahkan berkas unggahan ke memori lalu coba lagi
      Object.keys(DB.files).forEach(function (k) { FILE_MEM[k] = DB.files[k]; }); DB.files = {};
      localStorage.setItem(KUNCI_DB, JSON.stringify(DB)); simpanGagal = false;
    } catch (e2) { simpanGagal = true; }
  }
  function siapkanDb() {
    DB = muatDb();
    if (!DB) { DB = buatDataAwal(); simpanDb(); }
  }
  function resetDb() {
    try { localStorage.removeItem(KUNCI_DB); } catch (e) {}
    FILE_MEM = {}; IDEM = {};
    DB = buatDataAwal(); simpanDb();
  }

  // ============================================================ HELPER DOMAIN
  function ok(data, msg) { return { success: true, data: data === undefined ? null : data, message: msg || 'Berhasil.' }; }
  function gagal(msg, data) { return { success: false, message: msg, data: data || null }; }
  function siswaBy(nisn) { nisn = String(nisn || ''); for (var i = 0; i < DB.siswa.length; i++) if (DB.siswa[i].nisn === nisn) return DB.siswa[i]; return null; }
  function userBy(nip) { nip = String(nip || '').toLowerCase(); for (var i = 0; i < DB.users.length; i++) if (DB.users[i].nip.toLowerCase() === nip) return DB.users[i]; return null; }
  function userById(id) { return DB.users.find(function (u) { return u.id_user === id; }) || null; }
  function kelasBy(id) { return DB.kelas.find(function (k) { return k.kelas_id === id; }) || null; }
  function namaKelas(id) { var k = kelasBy(id); return k ? k.nama_kelas : ''; }
  function namaStaf(nip) { var u = userBy(nip); return u ? u.nama : ''; }
  function periode() { return DB.pengaturan.periode_mulai || awalPeriode(); }
  function poinSiswa(nisn) {
    var per = periode(), t = 0;
    DB.pelanggaran.forEach(function (p) { if (p.nisn === nisn && p.tanggal >= per) t += +p.poin || 0; });
    var kurang = +DB.pengaturan.pengurang_prestasi || 0;
    if (kurang) DB.prestasi.forEach(function (p) { if (p.nisn === nisn && p.tanggal >= per) t -= kurang; });
    return Math.max(0, t);
  }
  function spUrut() { return DB.ambang.filter(function (a) { return /^SP/.test(a.jenis); }).sort(function (a, b) { return a.batas - b.batas; }); }
  function levelKode(poin) {
    var sp = spUrut(), idx = -1;
    sp.forEach(function (a, i) { if (poin >= a.batas) idx = i; });
    return idx < 0 ? 'aman' : idx === 0 ? 'waspada' : idx === sp.length - 1 ? 'kritis' : 'peringatan';
  }
  function levelObj(poin) {
    var kode = levelKode(poin), sp = spUrut(), berikut = null;
    for (var i = 0; i < sp.length; i++) if (poin < sp[i].batas) { berikut = { jenis: sp[i].jenis, sisa: sp[i].batas - poin }; break; }
    var lewat = sp.filter(function (a) { return poin >= a.batas; }).pop();
    return { kode: kode, label: lewat ? 'Melewati ambang ' + (LABEL_SURAT[lewat.jenis] || lewat.jenis) : 'Belum mencapai ambang surat', berikut: berikut };
  }
  function hitungJenis(nisn, jenis) { var per = periode(); return DB.kehadiran.filter(function (k) { return k.nisn === nisn && k.jenis === jenis && k.tanggal >= per; }).length; }
  function waliDari(kelasId) { var k = kelasBy(kelasId); var u = k && userBy(k.nip_wali); return u ? { nama: u.nama, nip: u.nip, no_wa: u.no_wa } : null; }
  function kelasWali(nip) { return DB.kelas.filter(function (k) { return k.nip_wali === nip; }); }
  function rolesUser(u) { return String(u.peran || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); }
  function pencatatTeks(ctx) { return ctx.nama + ' (' + LABEL_PERAN[ctx.role] + ')'; }
  function catatLog(ctx, aksi, objek) { DB.log.unshift({ waktu: stamp(), nama: ctx ? ctx.nama : 'Sistem', peran: ctx ? ctx.role : '', aksi: aksi, objek: objek || '' }); if (DB.log.length > 400) DB.log.length = 400; }
  function nomorSurat(db, jenis, tanggal) {
    var th = tanggal.slice(0, 4);
    db.nomorUrut[th] = (db.nomorUrut[th] || 0) + 1;
    var tpl = (db.template.find(function (t) { return t.jenis === jenis; }) || {}).kode_nomor || jenis;
    return String(db.pengaturan.format_nomor || '{NO}/{KODE}/{BULAN}/{TAHUN}').replace('{NO}', String(db.nomorUrut[th]).padStart(3, '0')).replace('{KODE}', tpl).replace('{BULAN}', ROMAWI[+tanggal.slice(5, 7) - 1]).replace('{TAHUN}', th);
  }
  /** Kirim notifikasi aplikasi. untuk: 'siswa:NISN' | 'ortu:NISN' | 'staf:NIP' | 'peran:bk' | 'wali:KELAS_ID'. */
  function notif(untuk, judul, isi, kategori, tautan) {
    var tujuan = [];
    if (/^peran:/.test(untuk)) { var r = untuk.slice(6); DB.users.forEach(function (u) { if (u.aktif && rolesUser(u).indexOf(r) > -1) tujuan.push('staf:' + u.nip); }); }
    else if (/^wali:/.test(untuk)) { var k = kelasBy(untuk.slice(5)); if (k && k.nip_wali) tujuan.push('staf:' + k.nip_wali); }
    else tujuan.push(untuk);
    tujuan.forEach(function (t) { DB.notif.unshift({ id: uid('NF'), untuk: t, judul: judul, isi: isi, kategori: kategori || 'info', tautan: tautan || '', waktu: stamp(), dibaca: false }); });
    if (DB.notif.length > 600) DB.notif.length = 600;
  }

  // ── Tampilan (bentuk data yang dibaca frontend) ──
  function vSiswaStaf(s) {
    var poin = poinSiswa(s.nisn);
    return { nisn: s.nisn, nama: s.nama, jk: s.jk, kelas: namaKelas(s.kelas_id), kelas_id: s.kelas_id, poin: poin, level: levelKode(poin), terlambat: hitungJenis(s.nisn, 'Terlambat'),
      nama_ortu: s.nama_ortu, no_wa_ortu: s.no_wa_ortu, email_ortu: s.email_ortu, aktif: s.aktif, sandi_awal_siswa: !!s.sandi_awal_siswa, sandi_awal_ortu: !!s.sandi_awal_ortu };
  }
  function infoSiswa(nisn) { var s = siswaBy(nisn) || {}; return { nama: s.nama || '(siswa dihapus)', kelas: namaKelas(s.kelas_id), kelas_id: s.kelas_id || '' }; }
  function vPelStaf(p) { var s = infoSiswa(p.nisn); return { id: p.id, nisn: p.nisn, nama: s.nama, kelas: s.kelas, kelas_id: s.kelas_id, tanggal: p.tanggal, jam: p.jam, pelanggaran: p.nama, kategori: p.kategori, poin: p.poin, pencatat: p.nama_pencatat, keterangan: p.keterangan, bukti: !!p.bukti }; }
  function vPresStaf(p) { var s = infoSiswa(p.nisn); return { id: p.id, nisn: p.nisn, nama: s.nama, kelas: s.kelas, kelas_id: s.kelas_id, tanggal: p.tanggal, prestasi: p.nama, tingkat: p.tingkat, keterangan: p.keterangan, bukti: !!p.bukti }; }
  function vHadirStaf(k) { var s = infoSiswa(k.nisn); return { id: k.id, nisn: k.nisn, nama: s.nama, kelas: s.kelas, kelas_id: s.kelas_id, tanggal: k.tanggal, jam: k.jam, jenis: k.jenis, jam_kembali: k.jam_kembali, alasan: k.alasan, pencatat: k.nama_pencatat }; }
  var urutBaru = function (a, b) { var x = a.tanggal + (a.jam || ''), y = b.tanggal + (b.jam || ''); return x < y ? 1 : x > y ? -1 : 0; };
  function slotBy(id) { return id ? DB.slot.find(function (s) { return s.slot_id === id; }) || null : null; }
  function vPermintaan(p) {
    var s = infoSiswa(p.nisn), sl = slotBy(p.slot_id), us = slotBy(p.usul_slot_id);
    var pakaiSlot = sl && p.status !== 'Dijadwal Ulang' && p.status !== 'Ditolak' && p.status !== 'Dibatalkan';
    var nipBk = p.nip_bk || (sl ? sl.nip_bk : '');
    return { id: p.id, dibuat: p.dibuat, nisn: p.nisn, nama: s.nama, kelas: s.kelas, jenis_layanan: p.jenis_layanan, topik: p.topik, status: p.status, slot_id: pakaiSlot ? p.slot_id : '',
      tanggal: pakaiSlot ? sl.tanggal : '', jam_mulai: pakaiSlot ? sl.jam_mulai : '', jam_selesai: pakaiSlot ? sl.jam_selesai : '', lokasi: pakaiSlot ? sl.lokasi : '',
      nip_bk: p.status === 'Menunggu' && !p.nip_bk ? '' : nipBk, nama_bk: (p.status === 'Menunggu' && !p.nip_bk) ? (sl ? namaStaf(sl.nip_bk) : '') : namaStaf(nipBk), catatan_bk: p.catatan_bk,
      usul: us && p.status === 'Dijadwal Ulang' ? { tanggal: us.tanggal, jam_mulai: us.jam_mulai, jam_selesai: us.jam_selesai, lokasi: us.lokasi } : null,
      sumber: p.sumber, nama_perujuk: p.nama_perujuk, urgensi: p.urgensi, ringkasan_wali: p.ringkasan_wali, pesan: p.pesan || [] };
  }
  function vSlot(sl) {
    var p = sl.id_permintaan ? DB.permintaan.find(function (x) { return x.id === sl.id_permintaan; }) : null, s = p ? infoSiswa(p.nisn) : null;
    return { slot_id: sl.slot_id, tanggal: sl.tanggal, jam_mulai: sl.jam_mulai, jam_selesai: sl.jam_selesai, lokasi: sl.lokasi, nip_bk: sl.nip_bk, nama_bk: namaStaf(sl.nip_bk), status: sl.status,
      id_permintaan: sl.id_permintaan, siswa: s ? s.nama : '', kelas: s ? s.kelas : '', layanan: p ? p.jenis_layanan : '', status_permintaan: p ? p.status : '' };
  }
  function vPengaduan(a, lengkap) {
    var s = a.nisn && a.mode !== 'Anonim' ? siswaBy(a.nisn) : null;
    var o = { id: a.id, kode_lacak: a.kode_lacak, kategori: a.kategori, prioritas: a.prioritas, status: a.status, mode: a.mode, pelapor: s ? { nama: s.nama, kelas: namaKelas(s.kelas_id), nisn: s.nisn } : null,
      pihak: a.pihak, dibuat: a.dibuat, nama_bk: namaStaf(a.nip_bk), dirujuk: a.dirujuk, riwayat: a.riwayat };
    if (lengkap) Object.assign(o, { peran_pelapor: a.peran === 'saksi' ? 'Saksi' : 'Korban', kronologi: a.kronologi, bukti: (a.bukti || []).length, ringkasan_rujukan: a.ringkasan_rujukan });
    return o;
  }
  function vSurat(x, role) {
    var s = siswaBy(x.nisn) || {};
    return Object.assign({}, x, { nama_siswa: s.nama || '', kelas: namaKelas(s.kelas_id), nama_ortu: s.nama_ortu || '', bisaPeriksa: (x.pemeriksa || []).indexOf(role) > -1, ada_pdf: x.status === 'Terkirim' ? 1 : 0 });
  }
  function vInfo(a) { return { id: a.id, kategori: a.kategori, judul: a.judul, ringkasan: a.ringkasan, isi: a.isi, penulis: a.penulis, tanggal: a.tanggal, unggulan: a.unggulan, terbit: a.terbit, lampiran: !!a.lampiran, lampiran_nama: a.lampiran_nama }; }
  function infoTerbit() { return DB.info.filter(function (a) { return a.terbit; }).sort(function (a, b) { return a.tanggal < b.tanggal ? 1 : -1; }).map(vInfo); }

  function cfg() {
    var pg = DB.pengaturan, tpl = {};
    DB.template.forEach(function (t) { tpl[t.jenis] = { judul: t.judul, isi: t.isi, kode_nomor: t.kode_nomor }; });
    var kp = DB.users.find(function (u) { return rolesUser(u).indexOf('kepsek') > -1 && u.aktif; });
    return {
      nama_app: pg.nama_app, nama_sekolah: pg.nama_sekolah, slogan: pg.slogan, versi: '1.0.0-demo', logo: pg.logo_data || '', warna_utama: pg.warna_utama, warna_aksen: pg.warna_aksen, warna_akhir: pg.warna_akhir,
      lokasi_bk: pg.lokasi_bk, jam_layanan: pg.jam_layanan, url_aplikasi: pg.url_aplikasi || '',
      kop: { nama: pg.nama_sekolah, kop1: pg.kop_baris1, kop2: pg.kop_baris2, kop3: pg.kop_baris3, kota: pg.kota },
      kepsek: kp ? { nama: kp.nama, nip: '19700512 199503 1 002' } : {},
      ambang: salinObj(DB.ambang), labelSurat: LABEL_SURAT, suratTpl: tpl, statusKasus: STATUS_KASUS, layanan: LAYANAN, kategoriAduan: KATEGORI_ADUAN, kategoriPrioritas: KATEGORI_PRIORITAS,
      periode: periode(), kelas: DB.kelas.map(function (k) { return { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas }; }).sort(function (a, b) { return a.nama_kelas < b.nama_kelas ? -1 : 1; }), waText: true, demo: true
    };
  }
  function publik() { var c = cfg(); return { nama_app: c.nama_app, nama_sekolah: c.nama_sekolah, slogan: c.slogan, versi: c.versi, logo: c.logo, warna_utama: c.warna_utama, warna_aksen: c.warna_aksen, warna_akhir: c.warna_akhir, lokasi_bk: c.lokasi_bk, jam_layanan: c.jam_layanan }; }
  function notifUntuk(ctx) {
    var k = ctx.tipe === 'staf' ? 'staf:' + ctx.nip : ctx.tipe + ':' + ctx.id;
    var list = DB.notif.filter(function (n) { return n.untuk === k; }).sort(function (a, b) { return a.waktu < b.waktu ? 1 : -1; }).slice(0, 60)
      .map(function (n) { return { id: n.id, judul: n.judul, isi: n.isi, kategori: n.kategori, tautan: n.tautan, waktu: n.waktu, dibaca: n.dibaca }; });
    return { list: list, belum: list.filter(function (n) { return !n.dibaca; }).length };
  }

  // ── Grafik ──
  function bulanTerakhir(n) { var out = [], d = new Date(); d.setDate(1); for (var i = n - 1; i >= 0; i--) { var x = new Date(d.getFullYear(), d.getMonth() - i, 1); out.push(x.getFullYear() + '-' + p2(x.getMonth() + 1)); } return out; }
  function labelBulan(ym) { return BLN[+ym.slice(5, 7) - 1]; }
  function perBulan(rows, field, bulan) { var m = {}; rows.forEach(function (r) { var k = String(r[field] || '').slice(0, 7); m[k] = (m[k] || 0) + 1; }); return bulan.map(function (b) { return { label: labelBulan(b), nilai: m[b] || 0 }; }); }
  function hitung(rows, fn) { var m = {}; rows.forEach(function (r) { var k = fn(r); if (k) m[k] = (m[k] || 0) + 1; }); return Object.keys(m).map(function (k) { return { label: k, nilai: m[k] }; }).sort(function (a, b) { return b.nilai - a.nilai; }); }
  function poinPerKelas(pel, kelasIds) {
    var m = {}; pel.forEach(function (p) { var s = siswaBy(p.nisn); if (!s) return; if (kelasIds && kelasIds.indexOf(s.kelas_id) < 0) return; m[s.kelas_id] = (m[s.kelas_id] || 0) + (+p.poin || 0); });
    return Object.keys(m).map(function (k) { return { label: namaKelas(k), nilai: m[k] }; }).sort(function (a, b) { return b.nilai - a.nilai; });
  }

  // ============================================================ BOOTSTRAP PER PERAN
  function bootDasar(ctx) { return { cfg: cfg(), notif: notifUntuk(ctx), info: infoTerbit() }; }
  function bootSiswaOrtu(ctx) {
    var s = siswaBy(ctx.id), b = bootDasar(ctx), poin = poinSiswa(s.nisn), per = periode();
    var w = waliDari(s.kelas_id);
    b.siswa = { nisn: s.nisn, nama: s.nama, kelas: namaKelas(s.kelas_id), kelas_id: s.kelas_id, poin: poin, level: levelObj(poin), nama_ortu: s.nama_ortu, wali: w ? { nama: w.nama, no_wa: w.no_wa } : null };
    b.pelanggaran = DB.pelanggaran.filter(function (p) { return p.nisn === s.nisn && p.tanggal >= per; }).sort(urutBaru).map(function (p) { return { id: p.id, tanggal: p.tanggal, jam: p.jam, nama: p.nama, poin: p.poin, kategori: p.kategori, keterangan: p.keterangan, pencatat: p.nama_pencatat, bukti: !!p.bukti }; });
    b.prestasi = DB.prestasi.filter(function (p) { return p.nisn === s.nisn && p.tanggal >= per; }).sort(urutBaru).map(function (p) { return { id: p.id, tanggal: p.tanggal, nama: p.nama, tingkat: p.tingkat, keterangan: p.keterangan, bukti: !!p.bukti }; });
    b.kehadiran = DB.kehadiran.filter(function (k) { return k.nisn === s.nisn && k.tanggal >= per; }).sort(urutBaru).map(function (k) { return { id: k.id, tanggal: k.tanggal, jam: k.jam, jenis: k.jenis, jam_kembali: k.jam_kembali, alasan: k.alasan }; });
    b.rekapHadir = {}; b.kehadiran.forEach(function (k) { b.rekapHadir[k.jenis] = (b.rekapHadir[k.jenis] || 0) + 1; });
    b.surat = DB.surat.filter(function (x) { return x.nisn === s.nisn && x.status === 'Terkirim'; }).sort(function (a, c) { return a.waktu_kirim < c.waktu_kirim ? 1 : -1; }).map(function (x) { return vSurat(x, ctx.role); });
    if (ctx.role === 'siswa') {
      b.permintaan = DB.permintaan.filter(function (p) { return p.nisn === s.nisn && p.sumber === 'siswa'; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; }).map(vPermintaan);
      b.pengaduan = DB.pengaduan.filter(function (a) { return a.nisn === s.nisn && a.mode !== 'Anonim'; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; }).map(function (a) { return { id: a.id, kode_lacak: a.kode_lacak, kategori: a.kategori, status: a.status, mode: a.mode, dibuat: a.dibuat }; });
    }
    return b;
  }
  function siswaSemua() { return DB.siswa.filter(function (s) { return s.aktif; }).map(vSiswaStaf).sort(function (a, b) { return a.nama < b.nama ? -1 : 1; }); }
  function periodeFilter(rows) { var per = periode(); return rows.filter(function (r) { return r.tanggal >= per; }); }
  function bootBk(ctx) {
    var b = bootDasar(ctx), H = hariIni(), j30 = tambah(H, -30);
    var perm = DB.permintaan.map(vPermintaan);
    b.permintaan = perm.filter(function (p) { return p.sumber === 'siswa'; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; });
    b.rujukan = perm.filter(function (p) { return p.sumber === 'rujukan'; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; });
    b.jadwal = DB.slot.filter(function (s) { return s.tanggal >= tambah(H, -60); }).map(vSlot);
    b.pengaduan = DB.pengaduan.map(function (a) { return vPengaduan(a, false); }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; });
    b.surat = DB.surat.filter(function (x) { return (x.pemeriksa || []).indexOf('bk') > -1; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; }).map(function (x) { return vSurat(x, 'bk'); });
    b.instrumen = DB.instrumen.slice().sort(function (a, c) { return a.tanggal < c.tanggal ? 1 : -1; }).map(function (x) { return { id: x.id, judul: x.judul, jenis: x.jenis, label: x.label, nama_file: x.nama_file, mime: x.mime, ukuran: x.ukuran, pengunggah: x.pengunggah, tanggal: x.tanggal }; });
    b.infoSemua = DB.info.slice().sort(function (a, c) { return a.tanggal < c.tanggal ? 1 : -1; }).map(vInfo);
    b.siswa = siswaSemua();
    b.pengingat = DB.catatan.filter(function (c) { return c.nip_bk === ctx.nip && c.pengingat && c.pengingat >= tambah(H, -7); }).sort(function (a, c) { return a.pengingat < c.pengingat ? -1 : 1; }).map(function (c) {
      var nama = '';
      if (c.ref_tipe === 'permintaan') { var p = DB.permintaan.find(function (x) { return x.id === c.ref_id; }); nama = p ? infoSiswa(p.nisn).nama : ''; }
      else { var a = DB.pengaduan.find(function (x) { return x.id === c.ref_id; }); nama = a ? (a.nisn && a.mode !== 'Anonim' ? infoSiswa(a.nisn).nama : 'Pelapor anonim') + ' · ' + a.kategori : ''; }
      return { ref_tipe: c.ref_tipe, ref_id: c.ref_id, siswa: nama, pengingat: c.pengingat };
    });
    var hariIniSesi = b.jadwal.filter(function (s) { return s.tanggal === H && s.status === 'Terisi' && s.nip_bk === ctx.nip; });
    var layanan30 = DB.permintaan.filter(function (p) { var sl = slotBy(p.slot_id); return (p.status === 'Selesai' || p.status === 'Dijadwalkan') && sl && sl.tanggal >= j30 && sl.tanggal <= H; });
    b.stats = {
      sesiHariIni: hariIniSesi.length,
      permintaanBaru: b.permintaan.filter(function (p) { return p.status === 'Menunggu'; }).length + b.rujukan.filter(function (r) { return r.status === 'Menunggu'; }).length,
      layananBulanIni: layanan30.length,
      prioritasAktif: DB.pengaduan.filter(function (a) { return a.prioritas && a.status !== 'Selesai'; }).length,
      kasusAktif: DB.pengaduan.filter(function (a) { return a.status !== 'Selesai'; }).length,
      tindakLanjut: b.pengingat.filter(function (c) { return c.pengingat <= tambah(H, 7); }).length
    };
    var bulan = bulanTerakhir(6);
    var selesai = DB.permintaan.filter(function (p) { return p.status !== 'Dibatalkan' && p.status !== 'Ditolak'; }).map(function (p) { var sl = slotBy(p.slot_id); return { t: sl ? sl.tanggal : p.dibuat.slice(0, 10), j: p.jenis_layanan }; });
    b.grafik = { layananPerBulan: perBulan(selesai, 't', bulan), layananPerJenis: hitung(selesai.filter(function (x) { return x.t >= j30; }), function (x) { return x.j; }) };
    return b;
  }
  function bootKesiswaan(ctx) {
    var b = bootDasar(ctx), H = hariIni(), j30 = tambah(H, -30);
    b.siswa = siswaSemua();
    b.pelanggaran = periodeFilter(DB.pelanggaran).sort(urutBaru).map(vPelStaf);
    b.kehadiran = periodeFilter(DB.kehadiran).sort(urutBaru).map(vHadirStaf);
    b.prestasi = periodeFilter(DB.prestasi).sort(urutBaru).map(vPresStaf);
    b.surat = DB.surat.slice().sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; }).map(function (x) { return vSurat(x, 'kesiswaan'); });
    b.rujukanKasus = DB.pengaduan.filter(function (a) { return a.dirujuk; }).map(function (a) { return { id: a.id, kategori: a.kategori, status: a.status_rujukan || 'Baru', ringkasan: a.ringkasan_rujukan, dibuat: a.waktu_rujuk || a.dibuat, nama_bk: namaStaf(a.nip_bk) }; });
    b.master = salinObj(DB.master);
    b.kelas = cfg().kelas;
    b.stats = {
      pelanggaranHariIni: b.pelanggaran.filter(function (p) { return p.tanggal === H; }).length,
      terlambatHariIni: b.kehadiran.filter(function (k) { return k.tanggal === H && k.jenis === 'Terlambat'; }).length,
      suratMenunggu: b.surat.filter(function (s) { return s.bisaPeriksa && (s.status === 'Draf' || s.status === 'Diperiksa'); }).length,
      prestasiBulanIni: b.prestasi.filter(function (p) { return p.tanggal >= j30; }).length,
      siswaPoinTinggi: b.siswa.filter(function (s) { return s.poin >= 50; }).length
    };
    var bulan = bulanTerakhir(6), pelSem = periodeFilter(DB.pelanggaran);
    b.grafik = { trenBulanan: perBulan(DB.pelanggaran, 'tanggal', bulan), perKategori: hitung(pelSem, function (p) { return p.kategori; }), kelasTop: poinPerKelas(pelSem) };
    return b;
  }
  function bootWali(ctx) {
    var b = bootDasar(ctx), H = hariIni(), kelas = kelasWali(ctx.nip), ids = kelas.map(function (k) { return k.kelas_id; });
    var dalam = function (nisn) { var s = siswaBy(nisn); return s && ids.indexOf(s.kelas_id) > -1; };
    b.kelas = kelas.map(function (k) { return { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, tahun_ajaran: k.tahun_ajaran }; });
    b.siswa = DB.siswa.filter(function (s) { return s.aktif && ids.indexOf(s.kelas_id) > -1; }).map(vSiswaStaf).sort(function (a, c) { return a.nama < c.nama ? -1 : 1; });
    b.pelanggaran = periodeFilter(DB.pelanggaran).filter(function (p) { return dalam(p.nisn); }).sort(urutBaru).map(vPelStaf);
    b.kehadiran = periodeFilter(DB.kehadiran).filter(function (p) { return dalam(p.nisn); }).sort(urutBaru).map(vHadirStaf);
    b.prestasi = periodeFilter(DB.prestasi).filter(function (p) { return dalam(p.nisn); }).sort(urutBaru).map(vPresStaf);
    b.master = salinObj(DB.master);
    b.rujukan = DB.permintaan.filter(function (p) { return p.sumber === 'rujukan' && p.nip_perujuk === ctx.nip; }).map(vPermintaan).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; });
    b.surat = DB.surat.filter(function (x) { return x.status === 'Terkirim' && dalam(x.nisn); }).sort(function (a, c) { return a.waktu_kirim < c.waktu_kirim ? 1 : -1; }).map(function (x) { return vSurat(x, 'wali'); });
    b.stats = { jumlahSiswa: b.siswa.length, terlambatMinggu: b.kehadiran.filter(function (k) { return k.jenis === 'Terlambat' && k.tanggal >= tambah(H, -7); }).length,
      rujukanAktif: b.rujukan.filter(function (r) { return ['Selesai', 'Ditolak', 'Dibatalkan'].indexOf(r.status) < 0; }).length, suratBulanIni: b.surat.filter(function (s) { return (s.waktu_kirim || '') >= tambah(H, -30); }).length,
      totalPoin: b.siswa.reduce(function (a, s) { return a + s.poin; }, 0) };
    return b;
  }
  function bootPiket(ctx) {
    var b = bootDasar(ctx), H = hariIni();
    b.siswa = siswaSemua(); b.master = salinObj(DB.master);
    var pel = DB.pelanggaran.filter(function (p) { return p.tanggal === H; }).sort(urutBaru), hdr = DB.kehadiran.filter(function (k) { return k.tanggal === H && (k.jenis === 'Terlambat' || k.jenis === 'Izin Keluar'); }).sort(urutBaru);
    b.hariIni = { pelanggaran: pel.map(vPelStaf), kehadiran: hdr.map(vHadirStaf) };
    b.stats = { olehSaya: pel.filter(function (p) { return p.nip_pencatat === ctx.nip; }).length + hdr.filter(function (k) { return k.nip_pencatat === ctx.nip; }).length,
      terlambat: hdr.filter(function (k) { return k.jenis === 'Terlambat'; }).length, izinKeluar: hdr.filter(function (k) { return k.jenis === 'Izin Keluar'; }).length, pelanggaran: pel.length };
    return b;
  }
  function bootKepsek(ctx) {
    var b = bootDasar(ctx), H = hariIni(), j30 = tambah(H, -30);
    b.surat = DB.surat.filter(function (x) { return ['Menunggu TTD', 'Terkirim'].indexOf(x.status) > -1 && x.perluTtd; }).sort(function (a, c) { return a.dibuat < c.dibuat ? 1 : -1; }).map(function (x) { return vSurat(x, 'kepsek'); });
    b.ttdKepsek = DB.ttdKepsek || ''; b.adaTtd = !!DB.ttdKepsek;
    var kasus30 = DB.pengaduan.filter(function (a) { return a.dibuat.slice(0, 10) >= j30; });
    var pel30 = DB.pelanggaran.filter(function (p) { return p.tanggal >= j30; });
    var lay30 = DB.permintaan.filter(function (p) { var sl = slotBy(p.slot_id); return (p.status === 'Selesai' || p.status === 'Dijadwalkan') && sl && sl.tanggal >= j30 && sl.tanggal <= H; });
    b.stats = { siswaAktif: DB.siswa.filter(function (s) { return s.aktif; }).length, layanan: lay30.length, kasus: kasus30.length, kasusSelesai: kasus30.filter(function (a) { return a.status === 'Selesai'; }).length, kasusPrioritas: kasus30.filter(function (a) { return a.prioritas; }).length,
      pelanggaran: pel30.length, terlambat: DB.kehadiran.filter(function (k) { return k.tanggal >= j30 && k.jenis === 'Terlambat'; }).length, prestasi: DB.prestasi.filter(function (p) { return p.tanggal >= j30; }).length };
    var bulan = bulanTerakhir(6), selesai = DB.permintaan.filter(function (p) { return p.status !== 'Dibatalkan' && p.status !== 'Ditolak'; }).map(function (p) { var sl = slotBy(p.slot_id); return { t: sl ? sl.tanggal : p.dibuat.slice(0, 10) }; });
    b.grafik = { kasusPerJenis: hitung(periodeFilter(DB.pengaduan.map(function (a) { return { tanggal: a.dibuat.slice(0, 10), k: a.kategori }; })), function (x) { return x.k; }), trenPelanggaran: perBulan(DB.pelanggaran, 'tanggal', bulan), layananPerBulan: perBulan(selesai, 't', bulan), kelasTop: poinPerKelas(periodeFilter(DB.pelanggaran)) };
    return b;
  }
  function vPengaturan() {
    var pg = DB.pengaturan;
    return Object.assign({}, pg, { fonnte_token_terisi: !!pg.fonnte_token_mask, ada_ttd_kepsek: !!DB.ttdKepsek, sisa_kuota_email: null });
  }
  function bootAdmin(ctx) {
    var b = bootDasar(ctx);
    b.pengaturan = vPengaturan();
    b.antrean = { jumlah: Object.assign({}, DB.antrean), galatTerakhir: '' };
    b.kelas = DB.kelas.map(function (k) { return { kelas_id: k.kelas_id, nama_kelas: k.nama_kelas, tingkat: k.tingkat, nip_wali: k.nip_wali, nama_wali: namaStaf(k.nip_wali), jumlah: DB.siswa.filter(function (s) { return s.aktif && s.kelas_id === k.kelas_id; }).length, tahun_ajaran: k.tahun_ajaran }; });
    b.pengguna = DB.users.map(function (u) { return { id_user: u.id_user, nip: u.nip, nama: u.nama, peran: u.peran, no_wa: u.no_wa, email: u.email, aktif: u.aktif, wajib_ganti: u.wajib_ganti, terakhir_masuk: u.terakhir_masuk }; });
    b.siswa = DB.siswa.map(vSiswaStaf);
    b.master = salinObj(DB.master);
    b.template = salinObj(DB.template);
    b.stats = { siswa: DB.siswa.filter(function (s) { return s.aktif; }).length, guru: DB.users.filter(function (u) { return u.aktif; }).length, kelas: DB.kelas.length };
    return b;
  }
  function boot(ctx) {
    if (ctx.tipe !== 'staf') return bootSiswaOrtu(ctx);
    return ({ bk: bootBk, kesiswaan: bootKesiswaan, wali: bootWali, piket: bootPiket, kepsek: bootKepsek, admin: bootAdmin }[ctx.role] || bootDasar)(ctx);
  }

  // ============================================================ SESI
  function buatToken(tipe, id) { return 'demo.' + b64(JSON.stringify({ t: tipe, id: id, n: acak(6) })); }
  function bacaToken(tok) { try { if (String(tok).indexOf('demo.') !== 0) return null; return JSON.parse(decodeURIComponent(escape(atob(tok.slice(5))))); } catch (e) { return null; } }
  function sesi(token, role) {
    var t = bacaToken(token); if (!t) return null;
    if (t.t === 'staf') {
      var u = userBy(t.id); if (!u || !u.aktif) return null;
      var roles = rolesUser(u); if (!roles.length) return null;
      return { tipe: 'staf', id: u.nip, nip: u.nip, nama: u.nama, roles: roles, role: roles.indexOf(role) > -1 ? role : roles[0], u: u };
    }
    var s = siswaBy(t.id); if (!s || !s.aktif) return null;
    return { tipe: t.t, id: s.nisn, nip: '', nama: t.t === 'ortu' ? (s.nama_ortu || 'Orang tua ' + s.nama) : s.nama, roles: [t.t], role: t.t, s: s };
  }
  function paketMasuk(tipe, id, tanpaWajib) {
    var ctx = sesi(buatToken(tipe, id), ''), wajib = false;
    if (tipe === 'staf') { wajib = !!ctx.u.wajib_ganti; ctx.u.terakhir_masuk = stamp(); }
    else wajib = tipe === 'siswa' ? !!ctx.s.sandi_awal_siswa : !!ctx.s.sandi_awal_ortu;
    if (tanpaWajib) wajib = false;
    var me = { id: ctx.id, nip: ctx.nip, nama: ctx.nama, tipe: tipe, role: ctx.role, roles: ctx.roles, labelPeran: LABEL_PERAN[ctx.role] };
    return { token: buatToken(tipe, ctx.id), me: me, exp: Date.now() + 12 * 3600e3, wajibGanti: wajib, boot: wajib ? null : boot(ctx) };
  }

  // ============================================================ AKSI PUBLIK
  var PUBLIK = {
    login: function (d) {
      var tipe = String(d.tipe || ''), id = String(d.id || '').trim(), sandi = String(d.sandi || '');
      if (tipe === 'staf') {
        var u = userBy(id);
        if (!u || u.sandi !== sandi) return gagal('NIP/username atau kata sandi salah.');
        if (!u.aktif) return gagal('Akun tidak aktif. Hubungi admin.');
        catatLog({ nama: u.nama, role: rolesUser(u)[0] }, 'login', u.nama);
        return ok(paketMasuk('staf', u.nip), 'Berhasil masuk.');
      }
      if (tipe === 'siswa' || tipe === 'ortu') {
        var s = siswaBy(id.padStart(10, '0')) || siswaBy(id);
        if (!s || (tipe === 'siswa' ? s.sandi_siswa : s.sandi_ortu) !== sandi) return gagal('NISN atau kata sandi salah.');
        if (!s.aktif) return gagal('Akun siswa tidak aktif.');
        return ok(paketMasuk(tipe, s.nisn), 'Berhasil masuk.');
      }
      return gagal('Pilih jenis akun.');
    },
    demoMasuk: function (d) {
      var tipe = d.tipe, id = d.id;
      if (tipe === 'staf') { var u = userBy(id); if (!u) return gagal('Akun demo tidak ditemukan. Reset data demo.'); u.aktif = true; }
      else { var s = siswaBy(id); if (!s) return gagal('Akun demo tidak ditemukan. Reset data demo.'); s.aktif = true; }
      return ok(paketMasuk(tipe, id, true), 'Berhasil masuk.');
    },
    lacakLaporan: function (d) {
      var k = String(d.kode || '').trim().toUpperCase();
      var a = DB.pengaduan.find(function (x) { return x.kode_lacak === k; });
      if (!a) return gagal('Kode lacak tidak ditemukan. Periksa kembali penulisannya.');
      return ok({ kode: a.kode_lacak, status: a.status, kategori: a.kategori, prioritas: a.prioritas, dibuat: a.dibuat, mode: a.mode, nama_bk: namaStaf(a.nip_bk), riwayat: a.riwayat });
    },
    verifikasiSurat: function (d) {
      var k = String(d.kode || '').trim().toUpperCase();
      var x = DB.surat.find(function (s) { return s.kode_verifikasi === k && s.status === 'Terkirim'; });
      if (!x) return gagal('Kode verifikasi tidak dikenal atau surat belum terbit.');
      var s = siswaBy(x.nisn) || {};
      return ok({ nomor: x.nomor, jenis: LABEL_SURAT[x.jenis] || x.jenis, siswa: s.nama, kelas: namaKelas(s.kelas_id), tanggal: (x.waktu_kirim || '').slice(0, 10), ditandatangani: x.nama_ttd || x.nama_pemeriksa });
    }
  };

  // ============================================================ AKSI BERSESI
  function cekSiswaScope(ctx, nisn) {
    var s = siswaBy(nisn); if (!s || !s.aktif) return null;
    if (ctx.role === 'wali' && kelasWali(ctx.nip).map(function (k) { return k.kelas_id; }).indexOf(s.kelas_id) < 0) return null;
    return s;
  }
  function simpanBerkas(f, maks) {
    if (!f || !f.data) return '';
    var id = uid('FL');
    var o = { nama: String(f.nama || 'berkas'), mime: String(f.mime || 'application/octet-stream'), data: String(f.data) };
    if (o.data.length > (maks || 450000)) FILE_MEM[id] = o; else DB.files[id] = o;
    return id;
  }
  function cekAmbang(nisn, lama, baru, ctx) {
    var out = [];
    DB.ambang.forEach(function (a) {
      if (lama >= a.batas || baru < a.batas) return;
      var sudah = DB.surat.some(function (x) { return x.nisn === nisn && x.jenis === a.jenis && x.status !== 'Dibatalkan' && x.dibuat >= periode(); });
      if (sudah) return;
      var x = draftSurat(nisn, a.jenis, 'Poin mencapai ' + a.batas + ' (total ' + baru + ')', 'Sistem (ambang poin)', a.pemeriksa, a.ttd);
      out.push({ id: x.id, jenis: a.jenis });
      a.pemeriksa.forEach(function (r) { notif('peran:' + r, 'Draf surat baru: ' + a.jenis, (infoSiswa(nisn).nama) + ' mencapai ' + baru + ' poin. Periksa sebelum dikirim.', 'surat', '#/surat/' + x.id); });
    });
    void ctx;
    return out;
  }
  function draftSurat(nisn, jenis, pemicu, oleh, pemeriksa, ttd) {
    var per = periode();
    var rinc = DB.pelanggaran.filter(function (p) { return p.nisn === nisn && p.tanggal >= per; }).sort(function (a, b) { return a.tanggal + a.jam < b.tanggal + b.jam ? -1 : 1; }).map(function (p) { return { tanggal: p.tanggal, nama: p.nama, poin: p.poin }; });
    var x = { id: uid('SR'), nomor: '', jenis: jenis, nisn: nisn, pemicu: pemicu, status: 'Draf', dibuat: stamp(), dibuat_oleh: oleh, pemeriksa: pemeriksa, perluTtd: !!ttd, poin: poinSiswa(nisn), rincian: rinc,
      nip_pemeriksa: '', nama_pemeriksa: '', jabatan_pemeriksa: '', waktu_setuju: '', nama_ttd: '', metode_ttd: '', waktu_ttd: '', waktu_kirim: '', jadwal_pertemuan: '', tempat: /^(SP3|Pemanggilan)$/.test(jenis) ? DB.pengaturan.lokasi_bk : '', catatan: '', catatan_revisi: '', konfirmasi: null, kode_verifikasi: '', galat: '' };
    DB.surat.push(x);
    return x;
  }
  function kirimSurat(x) {
    x.status = 'Terkirim'; x.waktu_kirim = stamp();
    var s = siswaBy(x.nisn) || {}, lbl = LABEL_SURAT[x.jenis] || x.jenis;
    notif('ortu:' + x.nisn, lbl, 'Surat resmi untuk ' + s.nama + (x.jadwal_pertemuan ? '. Mohon konfirmasi kehadiran.' : '.'), 'surat', '#/surat/' + x.id + (x.jadwal_pertemuan ? '/konfirmasi' : ''));
    notif('siswa:' + x.nisn, lbl, 'Surat resmi diterbitkan sekolah.', 'surat', '#/surat/' + x.id);
    notif('wali:' + s.kelas_id, lbl + ' terkirim', s.nama + ' · ' + x.pemicu, 'surat', '#/surat/' + x.id);
  }
  function lepasSlot(id, idPerm) { var sl = slotBy(id); if (sl && (!idPerm || sl.id_permintaan === idPerm)) { sl.status = 'Tersedia'; sl.id_permintaan = ''; } }
  function pakaiSlot(id, idPerm) {
    var sl = slotBy(id);
    if (!sl) return 'Slot tidak ditemukan.';
    if (sl.status !== 'Tersedia' && sl.id_permintaan !== idPerm) return 'Slot sudah terisi. Pilih slot lain.';
    var H = hariIni();
    if (sl.tanggal < H || (sl.tanggal === H && sl.jam_mulai <= jamKini())) return 'Slot sudah lewat. Pilih slot lain.';
    sl.status = 'Terisi'; sl.id_permintaan = idPerm; return '';
  }
  function permBy(id) { return DB.permintaan.find(function (p) { return p.id === id; }) || null; }
  function aduanBy(id) { return DB.pengaduan.find(function (a) { return a.id === id; }) || null; }
  function hasilCatat(nisn, lama) { var s = siswaBy(nisn), p = poinSiswa(nisn); return { nisn: nisn, nama: s.nama, kelas: namaKelas(s.kelas_id), poin: p, level: levelObj(p), poinLama: lama }; }

  var A = {};
  function aksi(nama, peran, fn, o) { A[nama] = Object.assign({ peran: peran, f: fn, baca: false }, o || {}); }

  aksi('bootstrap', null, function (ctx) { return ok(boot(ctx)); }, { baca: true });
  aksi('gantiSandi', null, function (ctx, d) {
    var lama = String(d.lama || ''), baru = String(d.baru || '');
    var sekarang = ctx.tipe === 'staf' ? ctx.u.sandi : ctx.tipe === 'siswa' ? ctx.s.sandi_siswa : ctx.s.sandi_ortu;
    if (lama !== sekarang) return gagal('Kata sandi saat ini salah.');
    if (baru.length < 8 || !/[A-Za-z]/.test(baru) || !/\d/.test(baru)) return gagal('Kata sandi baru minimal 8 karakter dan berisi huruf serta angka.');
    if (baru === lama) return gagal('Kata sandi baru harus berbeda dari yang lama.');
    if (ctx.tipe === 'staf') { ctx.u.sandi = baru; ctx.u.wajib_ganti = false; }
    else if (ctx.tipe === 'siswa') { ctx.s.sandi_siswa = baru; ctx.s.sandi_awal_siswa = false; } else { ctx.s.sandi_ortu = baru; ctx.s.sandi_awal_ortu = false; }
    catatLog(ctx, 'gantiSandi', ctx.nama);
    return ok(paketMasuk(ctx.tipe, ctx.id), 'Kata sandi berhasil diganti.');
  });
  aksi('notifDibaca', null, function (ctx, d) {
    var k = ctx.tipe === 'staf' ? 'staf:' + ctx.nip : ctx.tipe + ':' + ctx.id;
    DB.notif.forEach(function (n) { if (n.untuk === k && (d.ids === 'semua' || (Array.isArray(d.ids) && d.ids.indexOf(n.id) > -1))) n.dibaca = true; });
    return ok({});
  });
  aksi('berkas', null, function (ctx, d) {
    var jenis = d.jenis, id = d.id, fid = '', nama = 'berkas';
    if (jenis === 'pelanggaran' || jenis === 'prestasi') { var r = DB[jenis].find(function (x) { return x.id === id; }); if (r) { fid = r.bukti; nama = 'Bukti-' + (r.nama || '').replace(/\W+/g, '-'); } }
    else if (jenis === 'pengaduan') { if (ctx.role !== 'bk') return gagal('Hanya Guru BK yang dapat membuka bukti laporan.'); var a = aduanBy(id); if (a) { fid = (a.bukti || [])[+d.idx || 0]; nama = 'Bukti-' + a.kode_lacak; } }
    else if (jenis === 'instrumen') { var ins = DB.instrumen.find(function (x) { return x.id === id; }); if (ins) { fid = ins.file; nama = ins.nama_file; } }
    else if (jenis === 'info') { var inf = DB.info.find(function (x) { return x.id === id; }); if (inf) { fid = inf.lampiran; nama = inf.lampiran_nama || 'Lampiran'; } }
    else if (jenis === 'surat') { return gagal('Surat dibuka sebagai halaman cetak. Gunakan tombol Unduh PDF.'); }
    var f = ambilBerkas(fid, nama);
    if (!f) return gagal('Berkas demo tidak tersedia lagi (mungkin terhapus saat memuat ulang halaman).');
    return ok(f);
  }, { baca: true });

  // ── Siswa ──
  aksi('slotTersedia', ['siswa'], function (ctx, d) {
    var H = hariIni(), sampai = tambah(H, +d.hari || 21), j = jamKini();
    return ok(DB.slot.filter(function (s) { return s.status !== 'Ditutup' && s.tanggal >= H && s.tanggal <= sampai && (s.tanggal > H || s.jam_mulai > j); })
      .sort(function (a, b) { return a.tanggal + a.jam_mulai < b.tanggal + b.jam_mulai ? -1 : 1; })
      .map(function (s) { return { slot_id: s.slot_id, tanggal: s.tanggal, jam_mulai: s.jam_mulai, jam_selesai: s.jam_selesai, lokasi: s.lokasi, nama_bk: namaStaf(s.nip_bk), status: s.status === 'Tersedia' ? 'Tersedia' : 'Terisi' }; }));
  }, { baca: true });
  aksi('ajukanKonseling', ['siswa'], function (ctx, d) {
    var aktif = DB.permintaan.filter(function (p) { return p.nisn === ctx.id && AKTIF.indexOf(p.status) > -1; }).length;
    if (aktif >= 3) return gagal('Kamu sudah memiliki 3 permintaan aktif.');
    if (LAYANAN.indexOf(d.jenis_layanan) < 0) return gagal('Pilih jenis layanan.');
    var p = { id: uid('PM'), dibuat: stamp(), nisn: ctx.id, jenis_layanan: d.jenis_layanan, topik: String(d.topik || '').slice(0, 250), slot_id: '', sumber: 'siswa', nip_perujuk: '', nama_perujuk: '', urgensi: '', status: 'Menunggu', nip_bk: '', catatan_bk: '', ringkasan_wali: '', usul_slot_id: '', pesan: [], diperbarui: stamp() };
    if (d.slot_id) { var e = pakaiSlot(d.slot_id, p.id); if (e) return gagal(e); p.slot_id = d.slot_id; }
    DB.permintaan.push(p);
    var sl = slotBy(p.slot_id);
    notif(sl ? 'staf:' + sl.nip_bk : 'peran:bk', 'Permintaan konseling baru', ctx.nama + ' · ' + p.jenis_layanan + (sl ? ' · ' + sl.tanggal + ' ' + sl.jam_mulai : ' · belum pilih waktu'), 'jadwal', '#/permintaan/id/' + p.id);
    return ok(vPermintaan(p), 'Permintaan terkirim.');
  });
  aksi('responJadwalUlang', ['siswa'], function (ctx, d) {
    var p = permBy(d.id); if (!p || p.nisn !== ctx.id || p.status !== 'Dijadwal Ulang') return gagal('Permintaan tidak ditemukan atau sudah berubah.');
    var bk = p.nip_bk;
    if (d.setuju) { p.slot_id = p.usul_slot_id; p.usul_slot_id = ''; p.status = 'Dijadwalkan'; notif('staf:' + bk, 'Jadwal baru disetujui siswa', ctx.nama + ' menyetujui jadwal ' + p.jenis_layanan + '.', 'jadwal', '#/permintaan/id/' + p.id); }
    else { lepasSlot(p.usul_slot_id, p.id); p.usul_slot_id = ''; p.status = 'Menunggu'; p.catatan_bk = 'Siswa meminta waktu lain.'; notif('staf:' + bk, 'Siswa meminta waktu lain', ctx.nama + ' · ' + p.jenis_layanan, 'jadwal', '#/permintaan/id/' + p.id); }
    p.diperbarui = stamp();
    return ok({}, d.setuju ? 'Jadwal baru disetujui.' : 'Permintaan waktu lain dikirim ke Guru BK.');
  });
  aksi('batalPermintaan', ['siswa'], function (ctx, d) {
    var p = permBy(d.id); if (!p || p.nisn !== ctx.id || AKTIF.indexOf(p.status) < 0) return gagal('Permintaan tidak dapat dibatalkan.');
    lepasSlot(p.slot_id, p.id); lepasSlot(p.usul_slot_id, p.id); p.usul_slot_id = '';
    p.status = 'Dibatalkan'; p.diperbarui = stamp();
    if (p.nip_bk) notif('staf:' + p.nip_bk, 'Permintaan dibatalkan siswa', ctx.nama + ' · ' + p.jenis_layanan, 'jadwal', '#/permintaan');
    return ok({}, 'Permintaan dibatalkan.');
  });
  aksi('kirimPengaduan', ['siswa'], function (ctx, d) {
    if (KATEGORI_ADUAN.indexOf(d.kategori) < 0) return gagal('Pilih kategori kejadian.');
    var kr = String(d.kronologi || '').trim(); if (kr.length < 15) return gagal('Kronologi minimal 15 karakter.');
    var mode = ['Terbuka', 'Terbatas', 'Anonim'].indexOf(d.mode) > -1 ? d.mode : 'Terbatas';
    var a = { id: uid('AD'), kode_lacak: 'NXR-' + acak(6), dibuat: stamp(), nisn: mode === 'Anonim' ? '' : ctx.id, kategori: d.kategori, peran: d.peran === 'saksi' ? 'saksi' : 'korban', mode: mode, pihak: String(d.pihak || '').slice(0, 200), kronologi: kr.slice(0, 3000),
      prioritas: KATEGORI_PRIORITAS.indexOf(d.kategori) > -1, status: 'Baru', nip_bk: '', riwayat: [{ status: 'Baru', waktu: stamp(), ket: 'Laporan diterima sistem.' }], bukti: (d.berkas || []).slice(0, 2).map(function (f) { return simpanBerkas(f); }), dirujuk: false, ringkasan_rujukan: '', waktu_rujuk: '', status_rujukan: '' };
    DB.pengaduan.push(a);
    notif('peran:bk', (a.prioritas ? 'Laporan baru · PRIORITAS' : 'Laporan kasus baru'), a.kategori + (mode === 'Anonim' ? ' (anonim)' : '') + ' menunggu ditinjau.', 'kasus', '#/kasus/' + a.id);
    return ok({ id: a.id, kode_lacak: a.kode_lacak, mode: mode, prioritas: a.prioritas }, 'Laporan terkirim.');
  });

  // ── Orang tua & penerima surat ──
  aksi('konfirmasiKehadiran', ['ortu'], function (ctx, d) {
    var x = DB.surat.find(function (s) { return s.id === d.id && s.nisn === ctx.id && s.status === 'Terkirim'; });
    if (!x || !x.jadwal_pertemuan) return gagal('Surat tidak ditemukan.');
    if (['hadir', 'jadwal_ulang', 'diwakilkan'].indexOf(d.pilihan) < 0) return gagal('Pilih salah satu opsi kehadiran.');
    if (!String(d.nama || '').trim()) return gagal('Isi nama orang tua/wali yang hadir.');
    if (d.pilihan !== 'hadir' && !String(d.catatan || '').trim()) return gagal(d.pilihan === 'diwakilkan' ? 'Tuliskan nama & hubungan wakil yang hadir.' : 'Tuliskan alasan & usulan hari pengganti.');
    x.konfirmasi = { pilihan: d.pilihan, nama: String(d.nama).trim(), no_wa: String(d.no_wa || '').trim(), catatan: String(d.catatan || '').trim(), waktu: stamp() };
    var lbl = { hadir: 'bersedia hadir', jadwal_ulang: 'meminta jadwal ulang', diwakilkan: 'diwakilkan' }[d.pilihan];
    if (x.nip_pemeriksa) notif('staf:' + x.nip_pemeriksa, 'Konfirmasi orang tua', infoSiswa(x.nisn).nama + ': ' + lbl + '.', 'surat', '#/surat/' + x.id);
    return ok(x.konfirmasi, 'Konfirmasi terkirim. Terima kasih.');
  });

  // ── Surat (staf) ──
  aksi('suratAksi', ['kesiswaan', 'bk', 'kepsek'], function (ctx, d) {
    var x = DB.surat.find(function (s) { return s.id === d.id; }); if (!x) return gagal('Surat tidak ditemukan.');
    var lbl = LABEL_SURAT[x.jenis] || x.jenis, nmS = infoSiswa(x.nisn).nama;
    var isiForm = function () { if (d.jadwal_pertemuan !== undefined) x.jadwal_pertemuan = String(d.jadwal_pertemuan || ''); if (d.tempat !== undefined) x.tempat = String(d.tempat || ''); if (d.catatan !== undefined) x.catatan = String(d.catatan || '').slice(0, 1500); };
    if (d.aksi === 'simpan' || d.aksi === 'setujui' || d.aksi === 'batal') {
      if ((x.pemeriksa || []).indexOf(ctx.role) < 0) return gagal('Anda bukan pemeriksa surat ini.');
      if (x.status !== 'Draf' && x.status !== 'Diperiksa') return gagal('Surat sudah diproses.');
    }
    if (d.aksi === 'simpan') { isiForm(); catatLog(ctx, 'suratAksi', 'simpan ' + x.jenis + ' ' + nmS); return ok({}, 'Draf disimpan.'); }
    if (d.aksi === 'setujui') {
      isiForm();
      if (/^(Pemanggilan|SP3)$/.test(x.jenis) && !x.jadwal_pertemuan) return gagal('Isi jadwal pertemuan dengan orang tua.');
      x.nip_pemeriksa = ctx.nip; x.nama_pemeriksa = ctx.nama; x.jabatan_pemeriksa = ctx.role === 'bk' ? 'Guru Bimbingan Konseling' : 'Wakasek Kesiswaan';
      x.waktu_setuju = stamp(); if (!x.nomor) x.nomor = nomorSurat(DB, x.jenis, hariIni()); x.kode_verifikasi = x.kode_verifikasi || acak(8); x.catatan_revisi = '';
      catatLog(ctx, 'suratAksi', 'setujui ' + x.jenis + ' ' + nmS);
      if (x.perluTtd) { x.status = 'Menunggu TTD'; notif('peran:kepsek', 'Surat menunggu tanda tangan', lbl + ' · ' + nmS, 'surat', '#/surat/' + x.id); return ok({}, 'Disetujui. Nomor ' + x.nomor + ' terbit; menunggu tanda tangan Kepala Sekolah.'); }
      kirimSurat(x); return ok({}, 'Surat ' + x.nomor + ' terkirim ke orang tua (mode demo: notifikasi aplikasi saja).');
    }
    if (d.aksi === 'batal') { x.status = 'Dibatalkan'; x.catatan_revisi = String(d.catatan || ''); catatLog(ctx, 'suratAksi', 'batal ' + x.jenis + ' ' + nmS); return ok({}, 'Surat dibatalkan.'); }
    if (d.aksi === 'ttd' || d.aksi === 'kembalikan') {
      if (ctx.role !== 'kepsek') return gagal('Hanya Kepala Sekolah yang dapat menandatangani.');
      if (x.status !== 'Menunggu TTD') return gagal('Surat tidak menunggu tanda tangan.');
      if (d.aksi === 'kembalikan') { x.status = 'Diperiksa'; x.catatan_revisi = String(d.catatan || ''); if (x.nip_pemeriksa) notif('staf:' + x.nip_pemeriksa, 'Surat dikembalikan Kepala Sekolah', lbl + ' · ' + nmS + ': ' + x.catatan_revisi, 'surat', '#/surat/' + x.id); catatLog(ctx, 'suratAksi', 'kembalikan ' + x.jenis + ' ' + nmS); return ok({}, 'Surat dikembalikan ke pemeriksa.'); }
      if (d.metode === 'gambar' && !DB.ttdKepsek) return gagal('Tanda tangan elektronik belum diatur.');
      x.nama_ttd = ctx.nama; x.metode_ttd = d.metode === 'gambar' ? 'gambar' : 'qr'; x.waktu_ttd = stamp();
      kirimSurat(x); catatLog(ctx, 'suratAksi', 'ttd ' + x.jenis + ' ' + nmS);
      return ok({}, 'Surat ditandatangani dan terkirim.');
    }
    return gagal('Aksi surat tidak dikenal.');
  });
  aksi('suratPdfUlang', ['kesiswaan', 'bk', 'kepsek'], function () { return ok({}, 'Mode demo: surat dibuka sebagai halaman cetak — pilih "Simpan sebagai PDF".'); });
  aksi('buatSurat', ['kesiswaan', 'bk'], function (ctx, d) {
    var s = siswaBy(d.nisn); if (!s) return gagal('Siswa tidak ditemukan.');
    if (!String(d.pemicu || '').trim()) return gagal('Isi alasan/pemicu surat.');
    var a = DB.ambang.find(function (x) { return x.jenis === d.jenis; });
    var pem = a ? a.pemeriksa.slice() : [ctx.role]; if (pem.indexOf(ctx.role) < 0) pem.push(ctx.role);
    var x = draftSurat(s.nisn, d.jenis, String(d.pemicu).trim(), ctx.nama, pem, a ? a.ttd : /^(SP3|Pemanggilan)$/.test(d.jenis));
    x.jadwal_pertemuan = String(d.jadwal_pertemuan || ''); if (d.tempat) x.tempat = d.tempat; x.catatan = String(d.catatan || '');
    catatLog(ctx, 'buatSurat', d.jenis + ' ' + s.nama);
    return ok({ id: x.id }, 'Draf surat dibuat.');
  });
  aksi('ttdSimpan', ['kepsek'], function (ctx, d) { if (!/^data:image\//.test(String(d.data || ''))) return gagal('Gambar tanda tangan tidak valid.'); DB.ttdKepsek = d.data; catatLog(ctx, 'ttdSimpan', ''); return ok({}, 'Tanda tangan tersimpan.'); });

  // ── Catat (kesiswaan, wali, piket) ──
  aksi('catat', ['kesiswaan', 'wali', 'piket'], function (ctx, d) {
    var jenis = String(d.jenis || ''), s = cekSiswaScope(ctx, d.nisn);
    if (!s) return gagal('Siswa tidak ditemukan atau bukan anggota kelas Anda.');
    var H = hariIni(), tanggal = /^\d{4}-\d{2}-\d{2}$/.test(d.tanggal || '') ? d.tanggal : H;
    if (tanggal > H) return gagal('Tanggal tidak boleh di masa depan.');
    var jam = /^\d{2}:\d{2}$/.test(d.jam || '') ? d.jam : jamKini(), ket = String(d.keterangan || '').slice(0, 300);
    var pc = { nip_pencatat: ctx.nip, nama_pencatat: pencatatTeks(ctx) };
    var lama = poinSiswa(s.nisn), pesan = '';
    if (['terlambat', 'izin_keluar', 'kehadiran'].indexOf(jenis) > -1) {
      var jh = jenis === 'terlambat' ? 'Terlambat' : jenis === 'izin_keluar' ? 'Izin Keluar' : String(d.status || '');
      if (['Terlambat', 'Izin Keluar', 'Sakit', 'Izin', 'Alpa'].indexOf(jh) < 0) return gagal('Status kehadiran tidak valid.');
      if (jh === 'Izin Keluar' && !String(d.alasan || '').trim()) return gagal('Alasan izin keluar wajib diisi.');
      if (jh !== 'Izin Keluar' && DB.kehadiran.some(function (k) { return k.nisn === s.nisn && k.tanggal === tanggal && k.jenis === jh; })) return gagal(s.nama + ' sudah tercatat "' + jh + '" pada tanggal ini.');
      DB.kehadiran.push(Object.assign({ id: uid('KH'), tanggal: tanggal, jam: jam, nisn: s.nisn, jenis: jh, jam_kembali: /^\d{2}:\d{2}$/.test(d.jam_kembali || '') ? d.jam_kembali : '', alasan: String(d.alasan || ket || '').slice(0, 300), dibuat: stamp() }, pc));
      var teks = jh === 'Izin Keluar' ? s.nama + ' izin keluar pukul ' + jam + (d.jam_kembali ? ' s.d. ' + d.jam_kembali : '') + '. Alasan: ' + d.alasan + '.' : s.nama + ' tercatat ' + jh.toLowerCase() + (jh === 'Terlambat' ? ' pukul ' + jam : '') + ' pada ' + tanggal + '.';
      if (!(jenis === 'terlambat' && d.kode)) notif('ortu:' + s.nisn, 'Kehadiran: ' + jh, 'Ananda ' + teks, 'hadir', '#/poin/hadir');
      notif('siswa:' + s.nisn, 'Kehadiran: ' + jh, teks, 'hadir', '#/poin');
      catatLog(ctx, 'catat', jh + ' ' + s.nama);
      pesan = jh + ' tercatat untuk ' + s.nama + '.';
      if (jenis !== 'terlambat' || !d.kode) return ok(hasilCatat(s.nisn, lama), pesan);
    }
    if (jenis === 'pelanggaran' || (jenis === 'terlambat' && d.kode)) {
      var m = DB.master.find(function (x) { return x.kode === d.kode && x.aktif !== false; }); if (!m) return gagal('Pilih jenis pelanggaran.');
      DB.pelanggaran.push(Object.assign({ id: uid('PL'), tanggal: tanggal, jam: jam, nisn: s.nisn, kode: m.kode, nama: m.nama, kategori: m.kategori, poin: m.poin, keterangan: ket, bukti: simpanBerkas(d.berkas), dibuat: stamp() }, pc));
      var baru = poinSiswa(s.nisn);
      notif('ortu:' + s.nisn, 'Catatan pelanggaran', s.nama + ': ' + m.nama + ' (+' + m.poin + ' poin). Total ' + baru + ' poin.', 'poin', '#/poin');
      notif('siswa:' + s.nisn, 'Catatan pelanggaran', m.nama + ' (+' + m.poin + ' poin).', 'poin', '#/poin');
      catatLog(ctx, 'catat', 'Pelanggaran ' + m.nama + ' · ' + s.nama);
      var sb = cekAmbang(s.nisn, lama, baru, ctx), h = hasilCatat(s.nisn, lama); h.suratBaru = sb;
      return ok(h, (pesan ? pesan + ' ' : '') + m.nama + ' (+' + m.poin + ') tercatat untuk ' + s.nama + '. Total ' + baru + ' poin.' + (sb.length ? ' Draf ' + sb.map(function (x) { return x.jenis; }).join(', ') + ' dibuat untuk diperiksa.' : ''));
    }
    if (jenis === 'prestasi') {
      if (ctx.role === 'piket') return gagal('Guru piket tidak mencatat prestasi.');
      var np = String(d.nama_prestasi || '').trim(); if (!np) return gagal('Isi nama prestasi.');
      DB.prestasi.push(Object.assign({ id: uid('PR'), tanggal: tanggal, nisn: s.nisn, nama: np.slice(0, 150), tingkat: d.tingkat || 'Sekolah', keterangan: ket, bukti: simpanBerkas(d.berkas), dibuat: stamp() }, pc));
      notif('ortu:' + s.nisn, 'Prestasi tercatat', 'Selamat! ' + s.nama + ': ' + np + ' (' + (d.tingkat || 'Sekolah') + ').', 'prestasi', '#/poin');
      notif('siswa:' + s.nisn, 'Prestasi tercatat', 'Selamat! ' + np + '.', 'prestasi', '#/poin');
      catatLog(ctx, 'catat', 'Prestasi ' + np + ' · ' + s.nama);
      return ok(hasilCatat(s.nisn, lama), 'Prestasi tercatat untuk ' + s.nama + '.');
    }
    return gagal('Jenis catatan tidak dikenal.');
  });
  aksi('hapusCatatan', ['kesiswaan'], function (ctx, d) {
    var key = { pelanggaran: 'pelanggaran', prestasi: 'prestasi', kehadiran: 'kehadiran' }[d.jenis]; if (!key) return gagal('Jenis tidak dikenal.');
    var r = DB[key].find(function (x) { return x.id === d.id; }); if (!r) return gagal('Catatan tidak ditemukan.');
    DB[key] = DB[key].filter(function (x) { return x.id !== d.id; });
    catatLog(ctx, 'hapusCatatan', d.jenis + ' ' + infoSiswa(r.nisn).nama);
    return ok({ poin: poinSiswa(r.nisn) }, 'Catatan dihapus. Poin dihitung ulang.');
  });
  aksi('masterSimpan', ['kesiswaan', 'admin'], function (ctx, d) {
    var nama = String(d.nama || '').trim(), poin = Math.round(+d.poin || 0);
    if (!nama) return gagal('Isi nama pelanggaran.'); if (!(poin >= 1 && poin <= 1000)) return gagal('Poin harus 1–1000.');
    var m = d.kode ? DB.master.find(function (x) { return x.kode === d.kode; }) : null;
    if (m) Object.assign(m, { nama: nama, kategori: String(d.kategori || 'Lainnya').trim(), poin: poin, aktif: !!d.aktif });
    else { var n = DB.master.reduce(function (a, x) { return Math.max(a, +String(x.kode).replace(/\D/g, '') || 0); }, 0) + 1; m = { kode: 'P' + p2(n), nama: nama, kategori: String(d.kategori || 'Lainnya').trim(), poin: poin, aktif: d.aktif !== false }; DB.master.push(m); }
    catatLog(ctx, 'masterSimpan', m.kode + ' ' + m.nama);
    return ok({ kode: m.kode }, 'Jenis pelanggaran disimpan.');
  });
  aksi('ambangSimpan', ['kesiswaan', 'admin'], function (ctx, d) {
    var rows = (d.rows || []).map(function (a) { return { batas: Math.round(+a.batas), jenis: String(a.jenis), pemeriksa: (a.pemeriksa || []).filter(function (p) { return p === 'kesiswaan' || p === 'bk'; }), ttd: !!a.ttd }; });
    if (rows.some(function (a) { return !(a.batas > 0) || !a.pemeriksa.length || !LABEL_SURAT[a.jenis]; })) return gagal('Setiap ambang wajib memiliki batas poin, jenis surat, dan pemeriksa.');
    DB.ambang = rows.sort(function (a, b) { return a.batas - b.batas; });
    catatLog(ctx, 'ambangSimpan', rows.length + ' ambang');
    return ok(salinObj(DB.ambang), 'Ambang surat disimpan.');
  });

  // ── Guru BK ──
  aksi('prosesPermintaan', ['bk'], function (ctx, d) {
    var p = permBy(d.id); if (!p) return gagal('Permintaan tidak ditemukan.');
    var cat = String(d.catatan || '').trim(), s = infoSiswa(p.nisn), lbl = p.jenis_layanan, e;
    var beriTahu = function (judul, isi) { notif('siswa:' + p.nisn, judul, isi, 'jadwal', '#/jadwal'); if (p.sumber === 'rujukan' && p.nip_perujuk) notif('staf:' + p.nip_perujuk, judul + ' · ' + s.nama, isi, 'rujukan', '#/rujukan'); };
    if (d.aksi === 'setujui') {
      if (['Menunggu', 'Dijadwal Ulang', 'Diproses'].indexOf(p.status) < 0) return gagal('Permintaan sudah diproses.');
      if (d.slot_id) {
        if (d.slot_id !== p.slot_id) { e = pakaiSlot(d.slot_id, p.id); if (e) return gagal(e); lepasSlot(p.slot_id, p.id); lepasSlot(p.usul_slot_id, p.id); p.slot_id = d.slot_id; p.usul_slot_id = ''; }
      } else if (!p.slot_id) return gagal('Pilih slot jadwal terlebih dahulu.');
      var sl = slotBy(p.slot_id);
      p.status = 'Dijadwalkan'; p.nip_bk = sl.nip_bk || ctx.nip; if (cat) p.catatan_bk = cat; p.diperbarui = stamp();
      beriTahu('Konseling dijadwalkan', lbl + ': ' + sl.tanggal + ', ' + sl.jam_mulai + ' WIB di ' + sl.lokasi + '.');
      catatLog(ctx, 'prosesPermintaan', 'setujui ' + s.nama);
      return ok({}, 'Permintaan disetujui dan dijadwalkan.');
    }
    if (d.aksi === 'jadwalUlang') {
      if (AKTIF.indexOf(p.status) < 0) return gagal('Permintaan sudah selesai.');
      if (!d.slot_id) return gagal('Pilih slot usulan.'); if (!cat) return gagal('Isi alasan penjadwalan ulang.');
      e = pakaiSlot(d.slot_id, p.id); if (e) return gagal(e);
      if (p.slot_id !== d.slot_id) lepasSlot(p.slot_id, p.id);
      if (p.usul_slot_id && p.usul_slot_id !== d.slot_id) lepasSlot(p.usul_slot_id, p.id);
      p.usul_slot_id = d.slot_id; p.slot_id = ''; p.status = 'Dijadwal Ulang'; p.nip_bk = ctx.nip; p.catatan_bk = cat; p.diperbarui = stamp();
      beriTahu('Jadwal konseling diusulkan ulang', 'Guru BK mengusulkan jadwal baru untuk ' + lbl + '. Setujui atau minta waktu lain.');
      catatLog(ctx, 'prosesPermintaan', 'jadwalUlang ' + s.nama);
      return ok({}, 'Usulan jadwal dikirim ke siswa.');
    }
    if (d.aksi === 'selesai') {
      if (['Dijadwalkan', 'Diproses'].indexOf(p.status) < 0) return gagal('Hanya sesi terjadwal/diproses yang dapat diselesaikan.');
      p.status = 'Selesai'; if (cat) p.catatan_bk = cat; p.nip_bk = p.nip_bk || ctx.nip; p.diperbarui = stamp();
      beriTahu('Sesi konseling selesai', lbl + ' telah selesai. Terima kasih.');
      catatLog(ctx, 'prosesPermintaan', 'selesai ' + s.nama);
      return ok({}, 'Sesi ditandai selesai.');
    }
    if (d.aksi === 'tolak') {
      if (['Menunggu', 'Dijadwal Ulang'].indexOf(p.status) < 0) return gagal('Permintaan tidak dapat ditolak.');
      if (!cat) return gagal('Isi alasan penolakan.');
      lepasSlot(p.slot_id, p.id); lepasSlot(p.usul_slot_id, p.id); p.usul_slot_id = '';
      p.status = 'Ditolak'; p.catatan_bk = cat; p.nip_bk = ctx.nip; p.diperbarui = stamp();
      beriTahu('Permintaan konseling ditolak', cat);
      catatLog(ctx, 'prosesPermintaan', 'tolak ' + s.nama);
      return ok({}, 'Permintaan ditolak.');
    }
    if (d.aksi === 'proses') {
      if (p.status !== 'Menunggu') return gagal('Rujukan sudah diproses.');
      p.status = 'Diproses'; p.nip_bk = ctx.nip; p.diperbarui = stamp();
      beriTahu('Rujukan diproses Guru BK', ctx.nama + ' menangani rujukan ini.');
      catatLog(ctx, 'prosesPermintaan', 'proses rujukan ' + s.nama);
      return ok({}, 'Rujukan diterima dan diproses.');
    }
    return gagal('Aksi tidak dikenal.');
  });
  aksi('slotSimpan', ['bk'], function (ctx, d) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.tanggal || '') || !d.jam_mulai || !d.jam_selesai) return gagal('Lengkapi tanggal dan jam.');
    if (d.jam_selesai <= d.jam_mulai) return gagal('Jam selesai harus setelah jam mulai.');
    if (d.tanggal < hariIni()) return gagal('Tanggal sudah lewat.');
    var n = Math.min(12, Math.max(0, +d.ulang_minggu || 0)), dibuat = [], lewat = 0;
    for (var i = 0; i <= n; i++) {
      var t = tambah(d.tanggal, i * 7);
      var bentrok = DB.slot.some(function (s) { return s.nip_bk === ctx.nip && s.tanggal === t && s.status !== 'Ditutup' && !(s.jam_selesai <= d.jam_mulai || s.jam_mulai >= d.jam_selesai); });
      if (bentrok) { lewat++; continue; }
      var sl = { slot_id: uid('SL'), tanggal: t, jam_mulai: d.jam_mulai, jam_selesai: d.jam_selesai, lokasi: String(d.lokasi || DB.pengaturan.lokasi_bk).slice(0, 60), nip_bk: ctx.nip, status: 'Tersedia', id_permintaan: '' };
      DB.slot.push(sl); dibuat.push(vSlot(sl));
    }
    if (!dibuat.length) return gagal('Semua slot bertabrakan dengan jadwal Anda.');
    catatLog(ctx, 'slotSimpan', dibuat.length + ' slot');
    return ok({ slots: dibuat }, dibuat.length + ' slot dibuka' + (lewat ? ', ' + lewat + ' dilewati karena bentrok.' : '.'));
  });
  aksi('slotHapus', ['bk'], function (ctx, d) {
    var sl = slotBy(d.slot_id); if (!sl || sl.nip_bk !== ctx.nip) return gagal('Slot tidak ditemukan.');
    if (sl.status !== 'Tersedia') return gagal('Slot sudah terisi.');
    DB.slot = DB.slot.filter(function (s) { return s.slot_id !== d.slot_id; });
    return ok({}, 'Slot dihapus.');
  });
  function detailKasus(tipe, id) {
    if (tipe === 'pengaduan') { var a = aduanBy(id); if (!a) return null; return { kasus: vPengaduan(a, true), catatan: catatanUntuk('pengaduan', id) }; }
    var p = permBy(id); if (!p) return null;
    return { kasus: vPermintaan(p), catatan: catatanUntuk('permintaan', id) };
  }
  function catatanUntuk(tipe, id) { return DB.catatan.filter(function (c) { return c.ref_tipe === tipe && c.ref_id === id; }).sort(function (a, b) { return a.sesi_ke - b.sesi_ke; }).map(function (c) { return Object.assign({}, c, { nama_bk: namaStaf(c.nip_bk) }); }); }
  aksi('kasusDetail', ['bk'], function (ctx, d) {
    var r = detailKasus(d.tipe, d.id); if (!r) return gagal('Kasus tidak ditemukan.');
    catatLog(ctx, 'bukaCatatanRahasia', (d.tipe === 'pengaduan' ? r.kasus.kode_lacak : r.kasus.nama));
    return ok(r);
  }, { baca: false });
  aksi('kasusStatus', ['bk'], function (ctx, d) {
    var a = aduanBy(d.id); if (!a) return gagal('Kasus tidak ditemukan.');
    if (STATUS_KASUS.indexOf(d.status) < 0) return gagal('Status tidak valid.');
    var ket = String(d.ket || '').trim().slice(0, 200);
    if (d.status === a.status && !ket) return gagal('Status tidak berubah.');
    a.status = d.status; a.nip_bk = a.nip_bk || ctx.nip;
    a.riwayat.push({ status: d.status, waktu: stamp(), ket: ket });
    if (a.nisn && a.mode !== 'Anonim') notif('siswa:' + a.nisn, 'Status laporan: ' + d.status, a.kategori + (ket ? ' · ' + ket : ''), 'kasus', '#/lacak/' + a.kode_lacak);
    catatLog(ctx, 'kasusStatus', a.kode_lacak + ' → ' + d.status);
    return ok(vPengaduan(a, true), 'Status kasus diperbarui.');
  });
  aksi('catatanSimpan', ['bk'], function (ctx, d) {
    var isi = ['ringkasan_masalah', 'analisis', 'tindak_lanjut', 'rencana_berikutnya'].some(function (k) { return String(d[k] || '').trim(); });
    if (!isi) return gagal('Isi minimal satu bagian catatan.');
    var c = d.id ? DB.catatan.find(function (x) { return x.id === d.id; }) : null;
    var nilai = { ringkasan_masalah: String(d.ringkasan_masalah || '').slice(0, 5000), analisis: String(d.analisis || '').slice(0, 5000), tindak_lanjut: String(d.tindak_lanjut || '').slice(0, 5000), rencana_berikutnya: String(d.rencana_berikutnya || '').slice(0, 5000), pengingat: /^\d{4}-\d{2}-\d{2}$/.test(d.pengingat || '') ? d.pengingat : '' };
    if (c) Object.assign(c, nilai);
    else DB.catatan.push(Object.assign({ id: uid('CT'), ref_tipe: d.ref_tipe === 'permintaan' ? 'permintaan' : 'pengaduan', ref_id: d.ref_id, sesi_ke: DB.catatan.filter(function (x) { return x.ref_tipe === d.ref_tipe && x.ref_id === d.ref_id; }).length + 1, tanggal: hariIni(), nip_bk: ctx.nip }, nilai));
    catatLog(ctx, 'catatanSimpan', d.ref_tipe + ' ' + d.ref_id);
    return ok({}, 'Catatan rahasia tersimpan.');
  });
  aksi('rujukKesiswaan', ['bk'], function (ctx, d) {
    var a = aduanBy(d.id); if (!a) return gagal('Kasus tidak ditemukan.');
    var t = String(d.ringkasan || '').trim(); if (!t) return gagal('Isi ringkasan.');
    Object.assign(a, { dirujuk: true, ringkasan_rujukan: t.slice(0, 600), waktu_rujuk: stamp(), status_rujukan: 'Baru' });
    notif('peran:kesiswaan', 'Rujukan kasus dari BK', a.kategori + ': ' + t.slice(0, 80), 'rujukan', '#/rujukan-kasus');
    catatLog(ctx, 'rujukKesiswaan', a.kode_lacak);
    return ok({}, 'Ringkasan dirujuk ke Kesiswaan.');
  });
  aksi('rujukanPesan', ['bk', 'wali'], function (ctx, d) {
    var p = permBy(d.id_permintaan); if (!p || p.sumber !== 'rujukan') return gagal('Rujukan tidak ditemukan.');
    if (ctx.role === 'wali' && p.nip_perujuk !== ctx.nip) return gagal('Bukan rujukan Anda.');
    var t = String(d.isi || '').trim(); if (!t) return gagal('Pesan kosong.');
    p.pesan = p.pesan || []; p.pesan.push({ waktu: stamp(), dari: ctx.nama, nip: ctx.nip, isi: t.slice(0, 1000) });
    var ke = ctx.role === 'wali' ? (p.nip_bk ? 'staf:' + p.nip_bk : 'peran:bk') : 'staf:' + p.nip_perujuk;
    notif(ke, 'Pesan koordinasi rujukan', ctx.nama + ': ' + t.slice(0, 80), 'rujukan', '#/rujukan');
    return ok({}, 'Pesan terkirim.');
  });
  aksi('rujukanRingkasan', ['bk'], function (ctx, d) {
    var p = permBy(d.id); if (!p || p.sumber !== 'rujukan') return gagal('Rujukan tidak ditemukan.');
    p.ringkasan_wali = String(d.ringkasan || '').slice(0, 1000);
    notif('staf:' + p.nip_perujuk, 'Ringkasan tindak lanjut rujukan', infoSiswa(p.nisn).nama + ': ringkasan dari Guru BK tersedia.', 'rujukan', '#/rujukan');
    return ok({}, 'Ringkasan dibagikan ke wali kelas.');
  });
  aksi('rujuk', ['wali'], function (ctx, d) {
    var s = cekSiswaScope(ctx, d.nisn); if (!s) return gagal('Siswa bukan anggota kelas Anda.');
    var al = String(d.alasan || '').trim(); if (al.length < 10) return gagal('Tuliskan alasan rujukan (minimal 10 karakter).');
    var p = { id: uid('PM'), dibuat: stamp(), nisn: s.nisn, jenis_layanan: LAYANAN.indexOf(d.jenis_layanan) > -1 ? d.jenis_layanan : LAYANAN[0], topik: al.slice(0, 800), slot_id: '', sumber: 'rujukan', nip_perujuk: ctx.nip, nama_perujuk: ctx.nama, urgensi: ['Rendah', 'Sedang', 'Tinggi'].indexOf(d.urgensi) > -1 ? d.urgensi : 'Sedang', status: 'Menunggu', nip_bk: '', catatan_bk: '', ringkasan_wali: '', usul_slot_id: '', pesan: [], diperbarui: stamp() };
    DB.permintaan.push(p);
    notif('peran:bk', 'Rujukan baru dari wali kelas', ctx.nama + ' merujuk ' + s.nama + ' (urgensi ' + p.urgensi + ').', 'rujukan', '#/rujukan');
    catatLog(ctx, 'rujuk', s.nama);
    return ok({ id: p.id }, 'Rujukan terkirim ke Guru BK.');
  });
  aksi('instrumenUnggah', ['bk'], function (ctx, d) {
    if (!String(d.judul || '').trim() || !d.berkas) return gagal('Isi judul dan pilih berkas.');
    var x = { id: uid('IN'), judul: String(d.judul).trim().slice(0, 150), jenis: d.jenis || 'Lainnya', label: String(d.label || '').slice(0, 120), nama_file: d.berkas.nama, mime: d.berkas.mime, ukuran: Math.round(String(d.berkas.data).length * 0.75), pengunggah: ctx.nama, tanggal: hariIni(), file: simpanBerkas(d.berkas, 300000) };
    DB.instrumen.push(x);
    catatLog(ctx, 'instrumenUnggah', x.judul);
    var v = Object.assign({}, x); delete v.file;
    return ok(v, 'Instrumen diunggah.');
  });
  aksi('instrumenHapus', ['bk'], function (ctx, d) { DB.instrumen = DB.instrumen.filter(function (x) { return x.id !== d.id; }); catatLog(ctx, 'instrumenHapus', d.id); return ok({}, 'Instrumen dihapus.'); });
  aksi('infoSimpan', ['bk'], function (ctx, d) {
    if (!String(d.judul || '').trim() || !String(d.isi || '').trim() || !String(d.kategori || '').trim()) return gagal('Isi kategori, judul, dan isi artikel.');
    var a = d.id ? DB.info.find(function (x) { return x.id === d.id; }) : null;
    if (!a) { a = { id: uid('IF'), penulis: ctx.nama, tanggal: hariIni(), lampiran: '', lampiran_nama: '' }; DB.info.push(a); }
    Object.assign(a, { kategori: String(d.kategori).trim().slice(0, 40), judul: String(d.judul).trim().slice(0, 150), ringkasan: String(d.ringkasan || '').slice(0, 300), isi: String(d.isi).slice(0, 20000), terbit: !!d.terbit, unggulan: !!d.unggulan });
    if (a.unggulan) DB.info.forEach(function (x) { if (x !== a) x.unggulan = false; });
    if (d.hapus_lampiran) { a.lampiran = ''; a.lampiran_nama = ''; }
    if (d.lampiran) { a.lampiran = simpanBerkas(d.lampiran, 300000); a.lampiran_nama = d.lampiran.nama; }
    catatLog(ctx, 'infoSimpan', a.judul);
    return ok({}, 'Artikel disimpan.');
  });
  aksi('infoHapus', ['bk'], function (ctx, d) { DB.info = DB.info.filter(function (x) { return x.id !== d.id; }); catatLog(ctx, 'infoHapus', d.id); return ok({}, 'Artikel dihapus.'); });

  // ── Laporan ──
  aksi('laporan', ['bk', 'kesiswaan', 'kepsek', 'admin', 'wali'], function (ctx, d) {
    var dari = /^\d{4}-\d{2}-\d{2}$/.test(d.dari || '') ? d.dari : tambah(hariIni(), -30), sampai = /^\d{4}-\d{2}-\d{2}$/.test(d.sampai || '') ? d.sampai : hariIni();
    var ids = ctx.role === 'wali' ? kelasWali(ctx.nip).map(function (k) { return k.kelas_id; }) : (d.kelas_id ? [d.kelas_id] : null);
    var dalam = function (nisn) { if (!ids) return true; var s = siswaBy(nisn); return s && ids.indexOf(s.kelas_id) > -1; };
    var rng2 = function (t) { t = String(t || '').slice(0, 10); return t >= dari && t <= sampai; };
    var pel = DB.pelanggaran.filter(function (p) { return rng2(p.tanggal) && dalam(p.nisn); }).sort(urutBaru);
    var pres = DB.prestasi.filter(function (p) { return rng2(p.tanggal) && dalam(p.nisn); }).sort(urutBaru);
    var hdr = DB.kehadiran.filter(function (k) { return rng2(k.tanggal) && dalam(k.nisn); }).sort(urutBaru);
    var siswaS = DB.siswa.filter(function (s) { return s.aktif && (!ids || ids.indexOf(s.kelas_id) > -1); });
    var rekap = siswaS.map(function (s) {
      var ps = pel.filter(function (p) { return p.nisn === s.nisn; });
      return { nama: s.nama, kelas: namaKelas(s.kelas_id), pelanggaran: ps.length, poin: ps.reduce(function (a, p) { return a + p.poin; }, 0), terlambat: hdr.filter(function (k) { return k.nisn === s.nisn && k.jenis === 'Terlambat'; }).length, prestasi: pres.filter(function (p) { return p.nisn === s.nisn; }).length };
    }).sort(function (a, b) { return b.poin - a.poin || (a.nama < b.nama ? -1 : 1); });
    var bolehKasus = ['bk', 'kepsek', 'admin', 'kesiswaan'].indexOf(ctx.role) > -1;
    var kasus = bolehKasus ? DB.pengaduan.filter(function (a) { return rng2(a.dibuat); }) : [];
    var lay = bolehKasus ? DB.permintaan.filter(function (p) { return rng2(p.dibuat) && dalam(p.nisn); }) : [];
    var bulan = [], t0 = dari.slice(0, 7), t1 = sampai.slice(0, 7), x = new Date(dari.slice(0, 7) + '-01T12:00:00');
    while (bulan.length < 13) { var ym = x.getFullYear() + '-' + p2(x.getMonth() + 1); bulan.push(ym); if (ym >= t1) break; x.setMonth(x.getMonth() + 1); }
    if (bulan.length < 2) bulan = bulanTerakhir(6).filter(function (b) { return b <= t1; });
    void t0;
    return ok({
      dari: dari, sampai: sampai,
      ringkas: { layanan: lay.filter(function (p) { return p.status !== 'Dibatalkan' && p.status !== 'Ditolak'; }).length, kasus: kasus.length, kasusSelesai: kasus.filter(function (a) { return a.status === 'Selesai'; }).length, kasusPrioritas: kasus.filter(function (a) { return a.prioritas; }).length,
        siswaAktif: siswaS.length, poin: pel.reduce(function (a, p) { return a + p.poin; }, 0), pelanggaran: pel.length, terlambat: hdr.filter(function (k) { return k.jenis === 'Terlambat'; }).length, prestasi: pres.length, izinKeluar: hdr.filter(function (k) { return k.jenis === 'Izin Keluar'; }).length },
      grafik: { kasusPerJenis: hitung(kasus, function (a) { return a.kategori; }), trenPelanggaran: perBulan(pel, 'tanggal', bulan), kelasTop: poinPerKelas(pel, ids), layananPerBulan: perBulan(lay.map(function (p) { return { t: p.dibuat }; }), 't', bulan) },
      tabel: {
        rekapSiswa: rekap,
        pelanggaran: pel.map(function (p) { var s = infoSiswa(p.nisn); return { tanggal: p.tanggal, nama: s.nama, kelas: s.kelas, pelanggaran: p.nama, poin: p.poin, pencatat: p.nama_pencatat }; }),
        prestasi: pres.map(function (p) { var s = infoSiswa(p.nisn); return { tanggal: p.tanggal, nama: s.nama, kelas: s.kelas, prestasi: p.nama, tingkat: p.tingkat }; }),
        kehadiran: hdr.map(function (k) { var s = infoSiswa(k.nisn); return { tanggal: k.tanggal, jam: k.jam, nama: s.nama, kelas: s.kelas, jenis: k.jenis, alasan: k.alasan }; }),
        kasus: kasus.map(function (a) { return { kode: a.kode_lacak, tanggal: a.dibuat.slice(0, 10), kategori: a.kategori, prioritas: a.prioritas ? 'Ya' : 'Tidak', status: a.status, penangan: namaStaf(a.nip_bk) || '-' }; }),
        layanan: lay.map(function (p) { return { tanggal: p.dibuat.slice(0, 10), layanan: p.jenis_layanan, sumber: p.sumber === 'rujukan' ? 'Rujukan wali' : 'Pengajuan siswa', kelas: infoSiswa(p.nisn).kelas, status: p.status }; })
      }
    });
  }, { baca: true });

  // ── Admin ──
  var sandiAcak = function () { return 'Demo' + acak(3).toLowerCase() + Math.floor(100 + Math.random() * 900); };
  aksi('penggunaSimpan', ['admin'], function (ctx, d) {
    var nip = String(d.nip || '').trim(), nama = String(d.nama || '').trim(), peran = String(d.peran || '').split(',').filter(function (r) { return ['admin', 'bk', 'kesiswaan', 'wali', 'piket', 'kepsek'].indexOf(r) > -1; }).join(',');
    if (!nip || !nama) return gagal('Isi NIP dan nama.'); if (!peran) return gagal('Pilih minimal satu peran.');
    var u = d.id_user ? userById(d.id_user) : null, lain = userBy(nip);
    if (lain && lain !== u) return gagal('NIP/username sudah dipakai ' + lain.nama + '.');
    if (u) { Object.assign(u, { nip: nip, nama: nama, peran: peran, no_wa: String(d.no_wa || ''), email: String(d.email || ''), aktif: !!d.aktif }); catatLog(ctx, 'penggunaSimpan', nama); return ok({}, 'Data staf disimpan.'); }
    var sandi = String(d.sandi || '').trim() || sandiAcak();
    DB.users.push({ id_user: uid('U'), nip: nip, nama: nama, peran: peran, no_wa: String(d.no_wa || ''), email: String(d.email || ''), aktif: d.aktif !== false, wajib_ganti: true, sandi: sandi, terakhir_masuk: '' });
    catatLog(ctx, 'penggunaSimpan', 'baru ' + nama);
    return ok({ akun: [{ id: nip, nip: nip, nama: nama, sandi: sandi }] }, 'Akun staf dibuat.');
  });
  aksi('siswaSimpan', ['admin'], function (ctx, d) {
    var nisn = String(d.nisn || '').trim(); if (!/^\d{6,12}$/.test(nisn)) return gagal('NISN harus 6–12 digit angka.');
    if (!String(d.nama || '').trim() || !kelasBy(d.kelas_id)) return gagal('Isi nama dan kelas.');
    var s = siswaBy(nisn), data = { nama: String(d.nama).trim(), jk: d.jk === 'P' ? 'P' : 'L', kelas_id: d.kelas_id, nama_ortu: String(d.nama_ortu || ''), no_wa_ortu: String(d.no_wa_ortu || ''), email_ortu: String(d.email_ortu || ''), aktif: !!d.aktif };
    if (d.edit) { if (!s) return gagal('Siswa tidak ditemukan.'); Object.assign(s, data); catatLog(ctx, 'siswaSimpan', s.nama); return ok({}, 'Data siswa disimpan.'); }
    if (s) return gagal('NISN sudah terdaftar atas nama ' + s.nama + '.');
    var a = sandiAcak(), b = sandiAcak();
    DB.siswa.push(Object.assign({ nisn: nisn, sandi_siswa: a, sandi_ortu: b, sandi_awal_siswa: true, sandi_awal_ortu: true }, data));
    catatLog(ctx, 'siswaSimpan', 'baru ' + data.nama);
    return ok({ akun: [{ nisn: nisn, nama: data.nama, kelas: namaKelas(d.kelas_id), sandi_siswa: a, sandi_ortu: b }] }, 'Siswa ditambahkan.');
  });
  aksi('kelasSimpan', ['admin'], function (ctx, d) {
    var nama = String(d.nama_kelas || '').trim(); if (!nama) return gagal('Isi nama kelas.');
    var k = d.kelas_id ? kelasBy(d.kelas_id) : null, dup = DB.kelas.find(function (x) { return x.nama_kelas.toLowerCase() === nama.toLowerCase(); });
    if (dup && dup !== k) return gagal('Nama kelas sudah ada.');
    if (d.nip_wali) { var w = userBy(d.nip_wali); if (w && rolesUser(w).indexOf('wali') < 0) w.peran = rolesUser(w).concat('wali').join(','); }
    if (k) Object.assign(k, { nama_kelas: nama, tingkat: d.tingkat || k.tingkat, nip_wali: d.nip_wali || '', tahun_ajaran: String(d.tahun_ajaran || '') });
    else DB.kelas.push({ kelas_id: 'K-' + nama.toUpperCase().replace(/[^A-Z0-9]+/g, '-'), nama_kelas: nama, tingkat: d.tingkat || 'X', nip_wali: d.nip_wali || '', tahun_ajaran: String(d.tahun_ajaran || '') });
    catatLog(ctx, 'kelasSimpan', nama);
    return ok({}, 'Kelas disimpan.');
  });
  aksi('kelasHapus', ['admin'], function (ctx, d) {
    if (DB.siswa.some(function (s) { return s.aktif && s.kelas_id === d.kelas_id; })) return gagal('Kelas masih berisi siswa aktif.');
    DB.kelas = DB.kelas.filter(function (k) { return k.kelas_id !== d.kelas_id; });
    catatLog(ctx, 'kelasHapus', d.kelas_id);
    return ok({}, 'Kelas dihapus.');
  });
  aksi('kenaikanKelas', ['admin'], function (ctx, d) {
    var map = d.mapping || [], n = 0, lulus = 0;
    var anggota = {}; map.forEach(function (m) { anggota[m.dari] = DB.siswa.filter(function (s) { return s.aktif && s.kelas_id === m.dari; }); });
    map.forEach(function (m) { anggota[m.dari].forEach(function (s) { if (m.ke === 'LULUS') { s.aktif = false; lulus++; } else if (kelasBy(m.ke)) { s.kelas_id = m.ke; n++; } }); });
    if (d.tahun_ajaran) DB.kelas.forEach(function (k) { k.tahun_ajaran = d.tahun_ajaran; });
    catatLog(ctx, 'kenaikanKelas', n + ' naik, ' + lulus + ' lulus');
    return ok({}, n + ' siswa dipindahkan, ' + lulus + ' siswa lulus (dinonaktifkan).');
  });
  aksi('impor', ['admin'], function (ctx, d) {
    var rows = d.rows || [], hasil = { baru: 0, ubah: 0, gagal: [], akun: [] };
    rows.forEach(function (r, i) {
      var baris = i + 2;
      try {
        if (d.tipe === 'kelas') {
          if (!r.nama_kelas) throw new Error('nama_kelas kosong');
          var k = DB.kelas.find(function (x) { return x.nama_kelas.toLowerCase() === String(r.nama_kelas).toLowerCase(); });
          if (k) { Object.assign(k, { tingkat: r.tingkat || k.tingkat, nip_wali: r.nip_wali || k.nip_wali, tahun_ajaran: r.tahun_ajaran || k.tahun_ajaran }); hasil.ubah++; }
          else { DB.kelas.push({ kelas_id: 'K-' + String(r.nama_kelas).toUpperCase().replace(/[^A-Z0-9]+/g, '-'), nama_kelas: r.nama_kelas, tingkat: r.tingkat || 'X', nip_wali: r.nip_wali || '', tahun_ajaran: r.tahun_ajaran || '' }); hasil.baru++; }
        } else if (d.tipe === 'guru') {
          if (!r.nip || !r.nama) throw new Error('nip/nama kosong');
          var u = userBy(r.nip), peran = String(r.peran || 'piket').replace(/\s/g, '');
          if (u) { Object.assign(u, { nama: r.nama, peran: peran, no_wa: r.no_wa || '', email: r.email || '' }); hasil.ubah++; }
          else { var sd = r.sandi || sandiAcak(); DB.users.push({ id_user: uid('U'), nip: r.nip, nama: r.nama, peran: peran, no_wa: r.no_wa || '', email: r.email || '', aktif: true, wajib_ganti: true, sandi: sd, terakhir_masuk: '' }); hasil.akun.push({ id: r.nip, nip: r.nip, nama: r.nama, peran: peran, sandi: sd }); hasil.baru++; }
        } else {
          if (!/^\d{6,12}$/.test(r.nisn || '')) throw new Error('NISN tidak valid');
          var kl = DB.kelas.find(function (x) { return x.nama_kelas.toLowerCase() === String(r.kelas || '').toLowerCase(); });
          if (!kl) throw new Error('kelas "' + (r.kelas || '') + '" tidak ditemukan');
          var s = siswaBy(r.nisn), data = { nama: r.nama, jk: r.jk === 'P' ? 'P' : 'L', kelas_id: kl.kelas_id, nama_ortu: r.nama_ortu || '', no_wa_ortu: r.no_wa_ortu || '', email_ortu: r.email_ortu || '', aktif: true };
          if (s) { Object.assign(s, data); hasil.ubah++; }
          else { var a = r.sandi_siswa || sandiAcak(), b = r.sandi_ortu || sandiAcak(); DB.siswa.push(Object.assign({ nisn: r.nisn, sandi_siswa: a, sandi_ortu: b, sandi_awal_siswa: true, sandi_awal_ortu: true }, data)); hasil.akun.push({ nisn: r.nisn, nama: r.nama, kelas: kl.nama_kelas, sandi_siswa: a, sandi_ortu: b }); hasil.baru++; }
        }
      } catch (e) { hasil.gagal.push({ baris: baris, alasan: e.message }); }
    });
    catatLog(ctx, 'impor', d.tipe + ' ' + rows.length + ' baris');
    return ok(hasil, 'Impor selesai: ' + hasil.baru + ' baru, ' + hasil.ubah + ' diperbarui, ' + hasil.gagal.length + ' gagal.');
  });
  aksi('resetSandi', ['admin'], function (ctx, d) {
    var sandi = sandiAcak();
    if (d.tipe === 'staf') { var u = userById(d.id) || userBy(d.id); if (!u) return gagal('Akun tidak ditemukan.'); u.sandi = sandi; u.wajib_ganti = true; catatLog(ctx, 'resetSandi', u.nama); return ok({ id: u.nip, nama: u.nama, sandi: sandi }, 'Kata sandi direset.'); }
    var s = siswaBy(d.id); if (!s) return gagal('Siswa tidak ditemukan.');
    if (d.tipe === 'ortu') { s.sandi_ortu = sandi; s.sandi_awal_ortu = true; } else { s.sandi_siswa = sandi; s.sandi_awal_siswa = true; }
    catatLog(ctx, 'resetSandi', (d.tipe === 'ortu' ? 'ortu ' : '') + s.nama);
    return ok({ id: s.nisn, nama: d.tipe === 'ortu' ? 'Orang tua ' + s.nama : s.nama, sandi: sandi }, 'Kata sandi direset.');
  });
  aksi('pengaturanSimpan', ['admin'], function (ctx, d) {
    var pg = DB.pengaturan, boleh = ['nama_app', 'nama_sekolah', 'slogan', 'npsn', 'warna_utama', 'warna_aksen', 'warna_akhir', 'jam_layanan', 'lokasi_bk', 'url_aplikasi', 'kop_baris1', 'kop_baris2', 'kop_baris3', 'kota', 'alamat', 'periode_mulai', 'pengurang_prestasi', 'format_nomor', 'logo_data', 'nomor_wa_pengirim'];
    boleh.forEach(function (k) { if (d[k] !== undefined) pg[k] = String(d[k]); });
    if (d.wa_aktif !== undefined) pg.wa_aktif = !!d.wa_aktif;
    if (d.email_aktif !== undefined) pg.email_aktif = !!d.email_aktif;
    if (d.fonnte_token !== undefined) pg.fonnte_token_mask = d.fonnte_token ? String(d.fonnte_token).slice(0, 4) + '••••••' + String(d.fonnte_token).slice(-2) + ' (demo, tidak dipakai)' : '';
    if (!pg.fonnte_token_mask) pg.wa_aktif = false;
    catatLog(ctx, 'pengaturanSimpan', Object.keys(d).join(', '));
    return ok({ pengaturan: vPengaturan(), cfg: cfg() }, 'Pengaturan disimpan.');
  });
  aksi('notifTes', ['admin'], function (ctx, d) { return gagal('Mode demo: pesan uji tidak dikirim ke ' + (d.tujuan || 'tujuan') + '. Di aplikasi asli, pesan dikirim lewat ' + (d.kanal === 'wa' ? 'WhatsApp (Fonnte)' : 'email') + '.'); }, { baca: true });
  aksi('prosesAntreanSekarang', ['admin'], function () { return ok({ jumlah: Object.assign({}, DB.antrean), galatTerakhir: '' }, 'Mode demo: tidak ada pesan WA/email yang dikirim.'); }, { baca: true });
  aksi('templateSimpan', ['admin'], function (ctx, d) {
    var t = DB.template.find(function (x) { return x.jenis === d.jenis; }); if (!t) return gagal('Templat tidak ditemukan.');
    if (!String(d.judul || '').trim() || !String(d.isi || '').trim()) return gagal('Judul dan isi tidak boleh kosong.');
    Object.assign(t, { judul: String(d.judul).slice(0, 150), kode_nomor: String(d.kode_nomor || '').slice(0, 40), isi: String(d.isi).slice(0, 20000) });
    catatLog(ctx, 'templateSimpan', d.jenis);
    return ok({}, 'Templat disimpan.');
  });
  aksi('logList', ['admin'], function () { return ok(DB.log.slice(0, 300)); }, { baca: true });

  // ============================================================ DISPATCHER
  function proses(body) {
    var act = body.action, d = body.data || {};
    if (PUBLIK[act]) { var rp = PUBLIK[act](d); if (rp.success && act !== 'lacakLaporan' && act !== 'verifikasiSurat') simpanDb(); return rp; }
    var ctx = sesi(body.token, body.role);
    if (!ctx) return gagal('Sesi berakhir. Silakan masuk kembali.', { code: 'AUTH' });
    var def = A[act];
    if (!def) return gagal('Aksi tidak tersedia di mode demo: ' + act);
    if (def.peran && def.peran.indexOf(ctx.role) < 0) return gagal('Akses ditolak untuk peran ' + LABEL_PERAN[ctx.role] + '.', { code: 'FORBIDDEN' });
    if (body.reqId && IDEM[body.reqId]) return IDEM[body.reqId];
    var res;
    try { res = def.f(ctx, d); } catch (e) { console.error('[demo]', act, e); res = gagal('Galat demo: ' + (e && e.message || e)); }
    if (res.success && !def.baca) simpanDb();
    if (body.reqId) IDEM[body.reqId] = res;
    return res;
  }
  function jawab(obj, tunda) {
    return new Promise(function (ok2) {
      setTimeout(function () { ok2(new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } })); }, tunda);
    });
  }
  var fetchAsli = window.fetch ? window.fetch.bind(window) : null;
  window.fetch = function (url, opt) {
    var u = typeof url === 'string' ? url : (url && url.url) || '';
    if (u.indexOf(URL_DEMO) !== 0) return fetchAsli ? fetchAsli(url, opt) : Promise.reject(new Error('fetch tidak tersedia'));
    if (!DB) siapkanDb();
    if (opt && String(opt.method || '').toUpperCase() === 'POST') {
      var body = {}; try { body = JSON.parse(opt.body || '{}'); } catch (e) {}
      var t0 = Date.now(), res = proses(body);
      res.ms = Date.now() - t0;
      var baca = /^(bootstrap|slotTersedia|laporan|logList|kasusDetail|berkas|lacakLaporan|verifikasiSurat|notifDibaca)$/.test(body.action);
      return jawab(res, (baca ? 120 : 260) + Math.floor(Math.random() * 140));
    }
    if (/action=publicConfig/.test(u)) return jawab(ok(publik()), 60);
    return jawab({ success: true, ping: true }, 10);
  };

  // ============================================================ BERKAS DEMO (dibuat saat diminta)
  function asciiAman(s) { return String(s).replace(/[–—]/g, '-').replace(/[·•]/g, '-').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7E]/g, '?'); }
  function pdfMini(judul, baris) {
    var es = function (s) { return asciiAman(s).replace(/[\\()]/g, function (m) { return '\\' + m; }); };
    var y = 780, teks = 'BT /F1 18 Tf 56 ' + y + ' Td (' + es(judul) + ') Tj ET\n';
    baris.forEach(function (b, i) { y -= i === 0 ? 34 : 18; teks += 'BT /F1 11 Tf 56 ' + y + ' Td (' + es(b) + ') Tj ET\n'; });
    var objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      '<< /Length ' + teks.length + ' >>\nstream\n' + teks + 'endstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'];
    var out = '%PDF-1.4\n', off = [];
    objs.forEach(function (o, i) { off.push(out.length); out += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var xref = out.length;
    out += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + off.map(function (o) { return String(o).padStart(10, '0') + ' 00000 n \n'; }).join('');
    out += 'trailer\n<< /Size ' + (objs.length + 1) + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF';
    return btoa(out);
  }
  function svgIlustrasi(teks) {
    var t = String(teks).replace(/[<&>]/g, '');
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="520" viewBox="0 0 800 520"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#EEF2FF"/><stop offset="1" stop-color="#E0E7FF"/></linearGradient></defs>' +
      '<rect width="800" height="520" rx="24" fill="url(#g)"/><rect x="40" y="40" width="720" height="440" rx="18" fill="none" stroke="#A5B4FC" stroke-width="3" stroke-dasharray="12 10"/>' +
      '<g transform="translate(400 210)" fill="none" stroke="#6366F1" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"><rect x="-80" y="-60" width="160" height="120" rx="16"/><circle cx="0" cy="0" r="30"/><path d="M-50 -60l14-24h72l14 24"/></g>' +
      '<text x="400" y="340" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="26" font-weight="700" fill="#312E81">' + t + '</text>' +
      '<text x="400" y="380" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-size="18" fill="#4F46E5">Gambar ilustrasi · mode demo, bukan foto asli</text></svg>';
    return b64(svg);
  }
  function ambilBerkas(fid, nama) {
    if (!fid) return null;
    if (DB.files[fid]) return DB.files[fid];
    if (FILE_MEM[fid]) return FILE_MEM[fid];
    if (fid.indexOf('gen:svg:') === 0) return { nama: (nama || 'bukti') + '.svg', mime: 'image/svg+xml', data: svgIlustrasi(fid.slice(8)) };
    if (fid.indexOf('gen:pdf:') === 0) return { nama: /\.pdf$/i.test(nama) ? nama : (nama || 'dokumen') + '.pdf', mime: 'application/pdf', data: pdfMini(fid.slice(8), ['SMAPATISPA NEXORA - berkas contoh mode demo.', '', 'Dokumen ini hanya contoh dan tidak berisi data sungguhan.', 'Di aplikasi asli, berkas yang diunggah Guru BK tersimpan di Google Drive sekolah.']) };
    return null;
  }

  // ============================================================ SURAT → HALAMAN CETAK (pengganti unduh PDF)
  function bukaCetak(judul, html) {
    var dok = '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>' + judul.replace(/</g, '') + '</title>' +
      '<style>@page{size:A4;margin:14mm}body{margin:0;background:#E2E8F0;font-family:Inter,system-ui,sans-serif}.bar{position:sticky;top:0;display:flex;gap:10px;align-items:center;justify-content:center;flex-wrap:wrap;padding:10px 16px;background:#0F172A;color:#fff;font-size:13px}' +
      '.bar button{border:0;border-radius:10px;padding:9px 16px;font:600 13px Inter,system-ui,sans-serif;cursor:pointer;background:#6366F1;color:#fff}.wrap{overflow:auto;padding:16px}.lembar{width:794px;margin:0 auto;background:#fff;padding:48px 56px;box-shadow:0 10px 30px rgba(15,23,42,.15)}' +
      '@media print{body{background:#fff}.bar{display:none}.wrap{padding:0}.lembar{box-shadow:none;margin:0;padding:0;width:auto}}</style></head><body>' +
      '<div class="bar"><span>Mode demo · pilih printer <b>Simpan sebagai PDF</b> untuk mengunduh</span><button onclick="window.print()">Cetak / Simpan PDF</button></div><div class="wrap"><div class="lembar">' + html + '</div></div>' +
      '<script>window.addEventListener("load",function(){setTimeout(function(){window.print()},400)});<\/script></body></html>';
    var w = null;
    try { w = window.open('', '_blank'); } catch (e) { w = null; }
    if (w) { w.document.open(); w.document.write(dok); w.document.close(); return; }
    var m = Modal.open({ title: judul, size: 'lg', body: '<iframe title="Pratinjau surat" style="width:100%;height:70vh;border:1px solid var(--border);border-radius:12px;background:#fff"></iframe>', foot: '<button class="btn btn-primary" data-act="cetak">Cetak / Simpan PDF</button>',
      handlers: { cetak: function () { var f = m.el.querySelector('iframe'); f.contentWindow.focus(); f.contentWindow.print(); } } });
    m.el.querySelector('iframe').srcdoc = dok.replace('setTimeout(function(){window.print()},400)', '0');
  }
  function pasangOverride() {
    var asli = window.unduhBerkas;
    if (typeof asli !== 'function' || asli._demo) return;
    var baru = function (jenis, id, btn, idx) {
      if (jenis !== 'surat') return asli(jenis, id, btn, idx);
      var s = null;
      try { s = (S.boot && S.boot.surat || []).find(function (x) { return x.id === id; }); } catch (e) {}
      if (!s) { toast('Surat tidak ditemukan. Muat ulang data.', 'error'); return Promise.resolve(null); }
      var data = dataSurat(s, { pelanggaran: s.rincian || [], nama_ortu: s.nama_ortu || '' });
      if (s.metode_ttd === 'gambar' && DB.ttdKepsek) data.ttd.gambar = DB.ttdKepsek;
      bukaCetak((LABEL_SURAT[s.jenis] || s.jenis) + ' · ' + s.nama_siswa, renderSurat(data));
      return Promise.resolve({ nama: s.nomor });
    };
    baru._demo = true;
    window.unduhBerkas = baru;
  }

  // ============================================================ PANEL DEMO
  var AKUN = [
    { k: 'Admin', d: 'Pengguna, identitas sekolah, templat surat', tipe: 'staf', id: 'admin', c: '#334155' },
    { k: 'Guru BK', d: 'Konseling, kasus, jadwal, rujukan', tipe: 'staf', id: 'bk1', c: '#4F46E5' },
    { k: 'Kesiswaan', d: 'Poin, surat otomatis, laporan', tipe: 'staf', id: 'kesiswaan', c: '#F97316' },
    { k: 'Wali Kelas', d: 'Kelas XI IPA 2 (juga Guru Piket)', tipe: 'staf', id: 'wali1', c: '#14B8A6' },
    { k: 'Guru Piket', d: 'Catat terlambat & izin keluar', tipe: 'staf', id: 'piket', c: '#10B981' },
    { k: 'Kepala Sekolah', d: 'Ringkasan & tanda tangan surat', tipe: 'staf', id: 'kepsek', c: '#8B5CF6' },
    { k: 'Siswa', d: 'Rizky Pratama · XI IPA 2', tipe: 'siswa', id: '0081234567', c: '#3B82F6' },
    { k: 'Orang Tua', d: 'Orang tua Rizky Pratama', tipe: 'ortu', id: '0081234567', c: '#F43F5E' }
  ];
  var CSS = '' +
    '#dm-tab{position:fixed;right:0;top:40%;z-index:95;border:0;border-radius:12px 0 0 12px;padding:14px 8px;background:linear-gradient(160deg,#7C3AED,#4F46E5);color:#fff;font:700 12px/1 Inter,system-ui,sans-serif;letter-spacing:.16em;writing-mode:vertical-rl;cursor:pointer;box-shadow:-6px 8px 20px rgba(79,70,229,.35)}' +
    '#dm-tab:focus-visible{outline:3px solid #fff;outline-offset:-5px}' +
    '#dm-scrim{position:fixed;inset:0;z-index:96;background:rgba(15,23,42,.45);display:none}#dm-scrim.on{display:block}' +
    '#dm-panel{position:fixed;top:0;right:0;bottom:0;width:min(372px,100vw);z-index:97;background:var(--surface,#fff);color:var(--text,#0F172A);box-shadow:-16px 0 40px rgba(15,23,42,.22);transform:translateX(104%);transition:transform .22s ease;display:flex;flex-direction:column;font-family:var(--f-body,Inter,sans-serif);font-size:14px}' +
    '#dm-panel.on{transform:none}' +
    '#dm-panel .hd{display:flex;gap:10px;align-items:flex-start;padding:16px 16px 12px;border-bottom:1px solid var(--border,#E2E8F0)}' +
    '#dm-panel .tag{display:inline-block;background:#F59E0B;color:#1F2937;font:700 10px/1 Inter,sans-serif;letter-spacing:.12em;padding:4px 7px;border-radius:6px;margin-bottom:6px}' +
    '#dm-panel h2{font:700 17px/1.25 var(--f-head,Poppins,sans-serif);margin:0}#dm-panel .sub{font-size:12px;color:var(--muted,#64748B);margin-top:3px;line-height:1.45}' +
    '#dm-panel .x{margin-left:auto;flex:none;width:40px;height:40px;border:0;border-radius:12px;background:var(--muted-bg,#F1F5F9);color:inherit;font-size:20px;cursor:pointer}' +
    '#dm-panel .bd{flex:1;overflow-y:auto;padding:12px 14px 18px}' +
    '#dm-panel .lbl{font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--muted,#64748B);margin:6px 2px 8px}' +
    '#dm-panel .row{display:flex;align-items:center;gap:12px;width:100%;min-height:58px;text-align:left;margin-bottom:8px;padding:10px 12px;border:1px solid var(--border,#E2E8F0);border-radius:14px;background:var(--surface,#fff);color:inherit;font:inherit;cursor:pointer;transition:border-color .15s,background .15s}' +
    '#dm-panel .row:hover{border-color:var(--primary,#4F46E5);background:var(--primary-soft,#EEF2FF)}#dm-panel .row[disabled]{opacity:.55;cursor:progress}' +
    '#dm-panel .dot{flex:none;width:38px;height:38px;border-radius:12px;display:grid;place-items:center;color:#fff;font-weight:700}' +
    '#dm-panel .row b{display:block;font-size:14px}#dm-panel .row .d{display:block;font-size:12px;color:var(--muted,#64748B);line-height:1.35}' +
    '#dm-panel .note{font-size:12.5px;line-height:1.55;color:var(--text-2,#334155);background:var(--muted-bg,#F1F5F9);border-radius:12px;padding:10px 12px;margin-top:8px}' +
    '#dm-panel table{width:100%;border-collapse:collapse;font-size:12px;margin-top:2px}#dm-panel td{padding:5px 4px;border-top:1px solid var(--border,#E2E8F0);vertical-align:top}#dm-panel td:first-child{color:var(--muted,#64748B);width:34%}' +
    '#dm-panel code{font-family:var(--f-mono,monospace);font-size:11.5px;background:var(--surface,#fff);border:1px solid var(--border,#E2E8F0);padding:1px 5px;border-radius:6px;white-space:nowrap}' +
    '#dm-panel .reset{width:100%;margin-top:10px;padding:12px;border:1.5px solid #FCA5A5;border-radius:12px;background:transparent;color:#B91C1C;font:600 13px Inter,sans-serif;cursor:pointer}#dm-panel .reset[disabled]{opacity:.6;cursor:progress}' +
    '#dm-panel .msg{margin-top:8px;font-size:12.5px;color:#B91C1C}' +
    '[data-theme=dark] #dm-panel .reset{color:#FCA5A5;border-color:#7F1D1D}' +
    '@media (max-width:1023px){#dm-tab{top:auto;bottom:calc(84px + env(safe-area-inset-bottom,0px));padding:10px 7px;font-size:11px}}';

  function panelHtml() {
    return '<button id="dm-tab" type="button" aria-label="Buka panel akun demo" aria-controls="dm-panel">DEMO</button><div id="dm-scrim"></div>' +
      '<aside id="dm-panel" role="dialog" aria-modal="true" aria-labelledby="dm-judul" aria-hidden="true">' +
      '<div class="hd"><div><span class="tag">MODE DEMO</span><h2 id="dm-judul">Akun &amp; data demo</h2><div class="sub">Semua data fiktif dan hanya tersimpan di browser ini. Tidak terhubung ke server, WhatsApp, atau email sekolah.</div></div><button class="x" type="button" data-dm="tutup" aria-label="Tutup panel">×</button></div>' +
      '<div class="bd"><div class="lbl">Masuk cepat sebagai</div>' +
      AKUN.map(function (a, i) { return '<button class="row" type="button" data-dm="masuk" data-i="' + i + '"><span class="dot" style="background:' + a.c + '">' + a.k.charAt(0) + '</span><span><b>' + a.k + '</b><span class="d">' + a.d + '</span></span></button>'; }).join('') +
      '<div class="msg" data-dm-msg hidden></div>' +
      '<div class="lbl" style="margin-top:14px">Masuk manual (formulir login)</div><div class="note"><table>' +
      '<tr><td>Guru & Staf</td><td><code>admin</code> / <code>Admin#2026</code><br><code>bk1</code> <code>bk2</code> <code>kesiswaan</code> <code>wali1</code> <code>piket</code> <code>kepsek</code> / <code>Nexora#2026</code></td></tr>' +
      '<tr><td>Siswa</td><td>NISN <code>0081234567</code> / <code>Siswa#2026</code></td></tr><tr><td>Orang tua</td><td>NISN anak <code>0081234567</code> / <code>Ortu#2026</code></td></tr>' +
      '<tr><td>Lacak laporan</td><td>Kode anonim <code>' + KODE_LACAK_CONTOH + '</code></td></tr></table></div>' +
      '<div class="lbl" style="margin-top:14px">Data demo</div><div class="note">Silakan coba bebas: catat pelanggaran, setujui surat, ajukan konseling. Untuk mengembalikan semua data ke kondisi awal, tekan tombol di bawah.</div>' +
      '<button class="reset" type="button" data-dm="reset">Reset data demo</button></div></aside>';
  }
  function pasangPanel() {
    var st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    var w = document.createElement('div'); w.innerHTML = panelHtml();
    while (w.firstChild) document.body.appendChild(w.firstChild);
    var panel = document.getElementById('dm-panel'), scrim = document.getElementById('dm-scrim'), tab = document.getElementById('dm-tab'), msg = panel.querySelector('[data-dm-msg]');
    var buka = function (b, fokus) {
      panel.classList.toggle('on', b); scrim.classList.toggle('on', b); panel.setAttribute('aria-hidden', b ? 'false' : 'true');
      if (fokus !== false) (b ? panel.querySelector('.x') : tab).focus();
    };
    tab.addEventListener('click', function () { buka(true); });
    scrim.addEventListener('click', function () { buka(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && panel.classList.contains('on')) { e.stopPropagation(); buka(false); } }, true);
    panel.addEventListener('click', function (e) {
      var b = e.target.closest('[data-dm]'); if (!b) return;
      var k = b.dataset.dm;
      if (k === 'tutup') return buka(false);
      if (k === 'masuk') {
        var a = AKUN[+b.dataset.i], semua = panel.querySelectorAll('.row');
        semua.forEach(function (x) { x.disabled = true; }); msg.hidden = true;
        if (S.token) App.logout(true);
        api('demoMasuk', { tipe: a.tipe, id: a.id }).then(function (r) {
          semua.forEach(function (x) { x.disabled = false; });
          if (!r.success) { msg.hidden = false; msg.textContent = r.message; return; }
          buka(false, false); App.terimaSesi(r.data);
        });
      }
      if (k === 'reset') {
        buka(false, false);
        konfirmasi({ title: 'Reset data demo?', text: 'Semua perubahan di browser ini dihapus dan data contoh dibuat ulang. Anda akan keluar dari akun.', ok: 'Ya, reset', danger: true }).then(function (y) {
          if (!y) return;
          b.disabled = true; b.textContent = 'Mengatur ulang…';
          resetDb();
          try { Object.keys(localStorage).forEach(function (x) { if (x.indexOf(PREFIX_APP) === 0 && x !== PREFIX_APP + 'tema') localStorage.removeItem(x); }); } catch (e2) {}
          location.hash = '#/masuk';
          location.reload();
        });
      }
    });
    // Kunjungan pertama tanpa sesi: tampilkan panel agar pengunjung langsung melihat akun demo
    var pernah = false; try { pernah = !!sessionStorage.getItem('nexora-demo:panel'); sessionStorage.setItem('nexora-demo:panel', '1'); } catch (e) {}
    var sesiAda = false; try { sesiAda = !!localStorage.getItem(PREFIX_APP + 'sesi'); } catch (e) {}
    if (!pernah && !sesiAda && !/^#\/(lacak|verifikasi)/.test(location.hash)) setTimeout(function () { buka(true, false); }, 500);
  }

  siapkanDb();
  document.addEventListener('DOMContentLoaded', function () {
    pasangOverride();
    pasangPanel();
    if (simpanGagal) setTimeout(function () { try { toast('Penyimpanan browser diblokir: data demo hanya bertahan sampai halaman ditutup.', 'warn'); } catch (e) {} }, 1500);
  });
  window.NexoraDemo = { reset: resetDb, db: function () { return DB; } };
})();
