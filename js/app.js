// =========================================================
// KONTROL PETA & INTERAKSI PENGGUNA
// File ini bertugas menghubungkan data lokasi/jalan dengan
// tampilan peta Leaflet dan panel di sebelah kiri.
// =========================================================

// Daftar warna berbeda untuk membedakan tiap ruas perjalanan di peta
const WARNA_RUAS = [
  "#7c3aed",
  "#ec4899",
  "#0284c7",
  "#ea580c",
  "#059669",
  "#dc2626",
  "#4f46e5",
  "#0d9488"
];

// Variabel global untuk menyimpan peta, graph, marker, dan lapisan garis rute
let peta = null;
let graphKampus = null;
let grupGarisRute = null;

// Menyimpan objek L.marker berdasarkan id lokasi agar ikonnya mudah diubah
const petaMarker = {};

// State pilihan pengguna: satu titik awal dan daftar tujuan berurutan
let titikAwal = null;
let daftarTujuan = [];
let modeTerpilih = "urutan";

// Menyimpan urutan kunjungan dan ruas hasil perhitungan rute terakhir
let urutanHasilTerakhir = null;
let daftarRuasTerakhir = null;

// Menyimpan ID timer animasi Mode Belajar agar bisa dihentikan sebelum animasi baru
let timerAnimasiBelajar = null;

// Menyimpan marker dan timer animasi kendaraan di sepanjang rute
let markerKendaraan = null;
let timerAnimasiKendaraan = null;

// Fungsi bantu untuk mencari objek lokasi berdasarkan id-nya.
// Pakai loop for biasa agar mirip perulangan di C++ atau Python.
function cariLokasiBerdasarkanId(idDicari) {
  for (let i = 0; i < daftarLokasi.length; i++) {
    if (daftarLokasi[i].id === idDicari) {
      return daftarLokasi[i];
    }
  }
  return null;
}

// Fungsi bantu untuk mencari posisi indeks suatu id di dalam daftarTujuan.
// Mengembalikan -1 jika id tidak ditemukan.
function cariIndeksDalamArray(daftar, idDicari) {
  for (let i = 0; i < daftar.length; i++) {
    if (daftar[i] === idDicari) {
      return i;
    }
  }
  return -1;
}

// Membuat ikon marker sesuai status lokasi: biasa (ungu), awal (hijau S), atau tujuan (oranye angka)
function buatIkonMarker(kelasTambahan, teksLabel, ukuran) {
  const setengahUkuran = ukuran / 2;
  return L.divIcon({
    className: "",
    html: '<div class="marker-lokasi ' + kelasTambahan + '">' + teksLabel + "</div>",
    iconSize: [ukuran, ukuran],
    iconAnchor: [setengahUkuran, setengahUkuran]
  });
}

// Membuat peta Leaflet yang berpusat di Kampus ITS Sukolilo
function inisialisasiPeta() {
  peta = L.map("peta").setView(KOORDINAT_TENGAH_ITS, ZOOM_AWAL_PETA);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(peta);

  // Buat satu layerGroup khusus untuk menampung garis rute berwarna
  // supaya mudah dihapus sekaligus saat Reset atau hitung ulang
  grupGarisRute = L.layerGroup().addTo(peta);
}

// Menggambar semua garis jalan (edge) sebagai garis abu-abu putus-putus.
// Garis jalan digambar lebih dulu sebelum marker agar posisi marker berada di atas garis.
function gambarJaringanJalan() {
  for (let i = 0; i < daftarJalan.length; i++) {
    const idAsal = daftarJalan[i][0];
    const idTujuan = daftarJalan[i][1];

    const lokasiAsal = cariLokasiBerdasarkanId(idAsal);
    const lokasiTujuan = cariLokasiBerdasarkanId(idTujuan);

    if (lokasiAsal !== null && lokasiTujuan !== null) {
      const titikGaris = [
        [lokasiAsal.lat, lokasiAsal.lng],
        [lokasiTujuan.lat, lokasiTujuan.lng]
      ];

      L.polyline(titikGaris, {
        color: "#6b7280",
        weight: 3,
        opacity: 0.65,
        dashArray: "6, 6"
      }).addTo(peta);
    }
  }
}

// Menggambar semua titik lokasi (node) di atas peta dan memasang aksi klik
function gambarSemuaMarker() {
  for (let i = 0; i < daftarLokasi.length; i++) {
    const lokasi = daftarLokasi[i];
    const ikonAwal = buatIkonMarker("", "", 16);

    const marker = L.marker([lokasi.lat, lokasi.lng], {
      icon: ikonAwal
    }).addTo(peta);

    marker.bindTooltip(lokasi.nama, {
      direction: "top",
      offset: [0, -10]
    });

    marker.on("click", function () {
      tanganiKlikMarker(lokasi.id);
    });

    petaMarker[lokasi.id] = marker;
  }
}

// Memformat angka jarak menjadi ribuan Indonesia yang rapi (contoh: 1.085 m)
function formatMeter(angka) {
  return angka.toLocaleString("id-ID") + " m";
}

// Menghentikan animasi penelusuran BFS/DFS jika sedang berjalan
function hentikanAnimasiBelajar() {
  if (timerAnimasiBelajar !== null) {
    clearInterval(timerAnimasiBelajar);
    timerAnimasiBelajar = null;
  }
}

// Menghentikan animasi kendaraan dan menghapus ikon kendaraan dari peta
function hentikanAnimasiKendaraan() {
  if (timerAnimasiKendaraan !== null) {
    clearInterval(timerAnimasiKendaraan);
    timerAnimasiKendaraan = null;
  }
  if (markerKendaraan !== null && peta !== null) {
    peta.removeLayer(markerKendaraan);
    markerKendaraan = null;
  }
}

// Menghapus garis rute lama dan menyembunyikan kartu hasil setiap kali pilihan berubah
function bersihkanHasilRute() {
  hentikanAnimasiBelajar();
  hentikanAnimasiKendaraan();
  urutanHasilTerakhir = null;
  daftarRuasTerakhir = null;
  if (grupGarisRute !== null) {
    grupGarisRute.clearLayers();
  }
  document.getElementById("kartu-hasil").hidden = true;
  sembunyikanPeringatan();
}

// Menampilkan atau menyembunyikan pesan peringatan validasi
function tampilkanPeringatan(pesan) {
  const elemenPesan = document.getElementById("pesan-peringatan");
  elemenPesan.textContent = pesan;
  elemenPesan.hidden = false;
}

function sembunyikanPeringatan() {
  const elemenPesan = document.getElementById("pesan-peringatan");
  elemenPesan.textContent = "";
  elemenPesan.hidden = true;
}

// Mengatur logika ketika pengguna mengklik salah satu marker di peta
function tanganiKlikMarker(idLokasi) {
  bersihkanHasilRute();

  if (titikAwal === null) {
    const indeksLama = cariIndeksDalamArray(daftarTujuan, idLokasi);
    if (indeksLama !== -1) {
      daftarTujuan.splice(indeksLama, 1);
    }
    titikAwal = idLokasi;
    perbaruiSemuaTampilan();
    return;
  }

  if (titikAwal === idLokasi) {
    titikAwal = null;
    perbaruiSemuaTampilan();
    return;
  }

  const indeksTujuan = cariIndeksDalamArray(daftarTujuan, idLokasi);
  if (indeksTujuan !== -1) {
    daftarTujuan.splice(indeksTujuan, 1);
  } else {
    daftarTujuan.push(idLokasi);
  }

  perbaruiSemuaTampilan();
}

// Menghapus satu tujuan berdasarkan posisinya di daftarTujuan (dipanggil oleh tombol ×)
function hapusTujuanPadaIndeks(indeks) {
  bersihkanHasilRute();
  daftarTujuan.splice(indeks, 1);
  perbaruiSemuaTampilan();
}

// Menghapus titik awal (dipanggil oleh tombol × pada titik awal)
function hapusTitikAwal() {
  bersihkanHasilRute();
  titikAwal = null;
  perbaruiSemuaTampilan();
}

// Mengembalikan seluruh pilihan ke kondisi kosong (dipanggil oleh tombol Reset)
function resetSemuaPilihan() {
  titikAwal = null;
  daftarTujuan = [];
  bersihkanHasilRute();
  setTombolBelajarAktif(null);
  document.getElementById("wadah-hasil-belajar").hidden = true;
  perbaruiSemuaTampilan();
}

// Memperbarui warna dan label semua marker di peta sesuai pilihan atau hasil rute
function perbaruiMarkerDiPeta() {
  // Jika rute sudah dihitung, nomor marker tujuan mengikuti urutan kunjungan sebenarnya
  const daftarNomorTujuan =
    urutanHasilTerakhir !== null ? urutanHasilTerakhir.slice(1) : daftarTujuan;

  for (let i = 0; i < daftarLokasi.length; i++) {
    const id = daftarLokasi[i].id;
    const marker = petaMarker[id];

    if (id === titikAwal) {
      marker.setIcon(buatIkonMarker("marker-awal", "S", 28));
    } else {
      const indeks = cariIndeksDalamArray(daftarNomorTujuan, id);
      if (indeks !== -1) {
        marker.setIcon(buatIkonMarker("marker-tujuan", String(indeks + 1), 28));
      } else {
        marker.setIcon(buatIkonMarker("", "", 16));
      }
    }
  }
}

// Membuat elemen baris HTML untuk satu lokasi di panel kiri (dengan lencana dan tombol ×)
function buatElemenItemLokasi(teksLencana, kelasLencana, namaLokasi, aksiHapus) {
  const baris = document.createElement("div");
  baris.className = "item-lokasi";

  const lencana = document.createElement("span");
  lencana.className = "lencana-titik " + kelasLencana;
  lencana.textContent = teksLencana;

  const nama = document.createElement("span");
  nama.className = "nama-item-lokasi";
  nama.textContent = namaLokasi;

  const tombolHapus = document.createElement("button");
  tombolHapus.className = "tombol-hapus";
  tombolHapus.type = "button";
  tombolHapus.title = "Hapus lokasi ini";
  tombolHapus.textContent = "×";
  tombolHapus.addEventListener("click", aksiHapus);

  baris.appendChild(lencana);
  baris.appendChild(nama);
  baris.appendChild(tombolHapus);
  return baris;
}

// Memperbarui isi daftar Titik Awal dan Daftar Tujuan di panel kiri
function perbaruiPanelPilihan() {
  const wadahAwal = document.getElementById("wadah-titik-awal");
  const wadahTujuan = document.getElementById("wadah-daftar-tujuan");

  wadahAwal.innerHTML = "";
  wadahTujuan.innerHTML = "";

  if (titikAwal === null) {
    const teksKosong = document.createElement("p");
    teksKosong.className = "teks-kosong";
    teksKosong.textContent = "Belum dipilih (klik titik di peta)";
    wadahAwal.appendChild(teksKosong);
  } else {
    const lokasiAwal = cariLokasiBerdasarkanId(titikAwal);
    const itemAwal = buatElemenItemLokasi("S", "lencana-awal", lokasiAwal.nama, hapusTitikAwal);
    wadahAwal.appendChild(itemAwal);
  }

  if (daftarTujuan.length === 0) {
    const teksKosong = document.createElement("p");
    teksKosong.className = "teks-kosong";
    teksKosong.textContent = "Belum ada tujuan (klik titik lain di peta)";
    wadahTujuan.appendChild(teksKosong);
  } else {
    for (let i = 0; i < daftarTujuan.length; i++) {
      const lokasiTujuan = cariLokasiBerdasarkanId(daftarTujuan[i]);
      const itemTujuan = buatElemenItemLokasi(
        String(i + 1),
        "lencana-tujuan",
        lokasiTujuan.nama,
        function () {
          hapusTujuanPadaIndeks(i);
        }
      );
      wadahTujuan.appendChild(itemTujuan);
    }
  }
}

// Satu fungsi pusat untuk menyinkronkan peta dan panel setiap kali ada perubahan
function perbaruiSemuaTampilan() {
  perbaruiMarkerDiPeta();
  perbaruiPanelPilihan();
}

// Mengubah daftar id jalur menjadi kumpulan koordinat [lat, lng] untuk Leaflet polyline
function ubahJalurKeKoordinat(jalurId) {
  const daftarKoordinat = [];
  for (let i = 0; i < jalurId.length; i++) {
    const lokasi = cariLokasiBerdasarkanId(jalurId[i]);
    if (lokasi !== null) {
      daftarKoordinat.push([lokasi.lat, lokasi.lng]);
    }
  }
  return daftarKoordinat;
}

// Menggambar garis rute di peta: semua garis putih dulu, lalu garis berwarna di atasnya.
// Ruas lebih awal dibuat lebih tebal agar jika dua ruas melewati jalan yang sama,
// tepi garis yang lebih awal tetap terlihat di bawah garis berikutnya.
function gambarRuteDiPeta(daftarRuas) {
  grupGarisRute.clearLayers();

  const daftarKoordinatPerRuas = [];
  const semuaTitikRute = [];

  for (let i = 0; i < daftarRuas.length; i++) {
    const koordinatRuas = ubahJalurKeKoordinat(daftarRuas[i].jalur);
    daftarKoordinatPerRuas.push(koordinatRuas);

    for (let j = 0; j < koordinatRuas.length; j++) {
      semuaTitikRute.push(koordinatRuas[j]);
    }
  }

  // Langkah 1: Gambar SEMUA garis putih terlebih dahulu sebagai alas kontras
  for (let i = 0; i < daftarRuas.length; i++) {
    const tebalWarna = Math.max(4, 10 - i * 1.5);
    L.polyline(daftarKoordinatPerRuas[i], {
      color: "#ffffff",
      weight: tebalWarna + 4,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(grupGarisRute);
  }

  // Langkah 2: Gambar SEMUA garis berwarna di atas lapisan putih
  for (let i = 0; i < daftarRuas.length; i++) {
    const tebalWarna = Math.max(4, 10 - i * 1.5);
    const warnaRuas = WARNA_RUAS[i % WARNA_RUAS.length];

    L.polyline(daftarKoordinatPerRuas[i], {
      color: warnaRuas,
      weight: tebalWarna,
      opacity: 0.95,
      lineCap: "round",
      lineJoin: "round"
    }).addTo(grupGarisRute);
  }

  // Otomatis zoom peta agar seluruh rute terlihat pas di layar
  if (semuaTitikRute.length > 0) {
    peta.fitBounds(semuaTitikRute, { padding: [45, 45] });
  }
}

// Mengganti mode perhitungan rute dan memperbarui border aktif kartu mode
function ubahModeRute(modeBaru) {
  modeTerpilih = modeBaru;

  const labelUrutan = document.getElementById("label-mode-urutan");
  const labelGreedy = document.getElementById("label-mode-greedy");

  if (modeBaru === "urutan") {
    labelUrutan.classList.add("aktif");
    labelGreedy.classList.remove("aktif");
  } else {
    labelUrutan.classList.remove("aktif");
    labelGreedy.classList.add("aktif");
  }

  bersihkanHasilRute();
  perbaruiMarkerDiPeta();
}

// Membuat satu kalimat perbandingan antara mode yang dipilih dan mode pembanding
function buatKalimatPerbandingan(totalAktif, totalPembanding, namaModePembanding) {
  const selisih = totalPembanding - totalAktif;

  if (selisih > 0) {
    return (
      "Lebih hemat " +
      formatMeter(selisih) +
      " dibanding mode " +
      namaModePembanding +
      " (" +
      formatMeter(totalPembanding) +
      ")."
    );
  }

  if (selisih < 0) {
    return (
      "Lebih jauh " +
      formatMeter(Math.abs(selisih)) +
      " dibanding mode " +
      namaModePembanding +
      " (" +
      formatMeter(totalPembanding) +
      ")."
    );
  }

  return (
    "Total jaraknya sama persis dengan mode " +
    namaModePembanding +
    " (" +
    formatMeter(totalPembanding) +
    ")."
  );
}

// Menampilkan chip urutan, rincian jarak tiap ruas, dan total jarak pada Kartu Hasil
function tampilkanPanelHasilRute(hasilRute, kalimatPerbandingan) {
  const wadahChip = document.getElementById("wadah-chip-urutan");
  const wadahRuas = document.getElementById("wadah-rincian-ruas");
  const teksTotal = document.getElementById("teks-total-jarak");
  const teksPerbandingan = document.getElementById("teks-perbandingan");

  wadahChip.innerHTML = "";
  wadahRuas.innerHTML = "";

  // 1. Tampilkan chip urutan kunjungan: S Awal -> 1 Tujuan -> 2 Tujuan ...
  for (let i = 0; i < hasilRute.urutan.length; i++) {
    if (i > 0) {
      const panah = document.createElement("span");
      panah.className = "panah-chip";
      panah.textContent = "→";
      wadahChip.appendChild(panah);
    }

    const lokasi = cariLokasiBerdasarkanId(hasilRute.urutan[i]);
    const chip = document.createElement("span");
    chip.className = "chip-lokasi";

    const lencana = document.createElement("span");
    if (i === 0) {
      lencana.className = "chip-lencana lencana-awal";
      lencana.textContent = "S";
    } else {
      lencana.className = "chip-lencana lencana-tujuan";
      lencana.textContent = String(i);
    }

    const nama = document.createElement("span");
    nama.textContent = lokasi.nama;

    chip.appendChild(lencana);
    chip.appendChild(nama);
    wadahChip.appendChild(chip);
  }

  // 2. Tampilkan rincian tiap ruas perjalanan dengan strip warna sesuai garis di peta
  for (let i = 0; i < hasilRute.ruas.length; i++) {
    const ruas = hasilRute.ruas[i];
    const lokasiDari = cariLokasiBerdasarkanId(ruas.dari);
    const lokasiKe = cariLokasiBerdasarkanId(ruas.ke);
    const warnaStrip = WARNA_RUAS[i % WARNA_RUAS.length];

    // Ubah array id jalur menjadi teks nama lokasi yang dilewati
    const daftarNamaJalur = [];
    for (let j = 0; j < ruas.jalur.length; j++) {
      const titikLewat = cariLokasiBerdasarkanId(ruas.jalur[j]);
      daftarNamaJalur.push(titikLewat.nama);
    }

    const kartuRuas = document.createElement("div");
    kartuRuas.className = "kartu-ruas";
    kartuRuas.style.borderLeftColor = warnaStrip;

    const kepala = document.createElement("div");
    kepala.className = "kepala-ruas";

    const judul = document.createElement("span");
    judul.className = "judul-ruas";
    judul.textContent = lokasiDari.nama + " → " + lokasiKe.nama;

    const jarak = document.createElement("span");
    jarak.className = "jarak-ruas";
    jarak.textContent = formatMeter(ruas.jarak);

    kepala.appendChild(judul);
    kepala.appendChild(jarak);

    const teksJalur = document.createElement("p");
    teksJalur.className = "jalur-ruas";
    teksJalur.textContent = "Lewat: " + daftarNamaJalur.join(" → ");

    kartuRuas.appendChild(kepala);
    kartuRuas.appendChild(teksJalur);
    wadahRuas.appendChild(kartuRuas);
  }

  // 3. Tampilkan total jarak dan kalimat perbandingan di kotak gelap
  teksTotal.textContent = formatMeter(hasilRute.total);
  teksPerbandingan.textContent = kalimatPerbandingan;

  // Munculkan kartu hasil rute
  document.getElementById("kartu-hasil").hidden = false;
}

// Memecah seluruh rute menjadi titik-titik rapat agar gerakan kendaraan terlihat mulus
function bangunTitikAnimasiRute(daftarRuas) {
  const urutanNodeLengkap = [];

  for (let i = 0; i < daftarRuas.length; i++) {
    const jalur = daftarRuas[i].jalur;
    for (let j = 0; j < jalur.length; j++) {
      // Hindari menduplikasi titik sambungan antara akhir ruas i dan awal ruas i+1
      if (i > 0 && j === 0) {
        continue;
      }
      urutanNodeLengkap.push(jalur[j]);
    }
  }

  const titikHalus = [];

  // Gunakan interpolasi linear (LERP) di antara setiap dua node yang berdekatan
  for (let i = 0; i < urutanNodeLengkap.length - 1; i++) {
    const lokasiA = cariLokasiBerdasarkanId(urutanNodeLengkap[i]);
    const lokasiB = cariLokasiBerdasarkanId(urutanNodeLengkap[i + 1]);
    const jarakSegmen = hitungJarakMeter(lokasiA, lokasiB);

    // Makin jauh jarak segmen, makin banyak langkahnya agar kecepatan kendaraan stabil
    const jumlahLangkah = Math.max(12, Math.round(jarakSegmen / 12));

    for (let langkah = 0; langkah < jumlahLangkah; langkah++) {
      const t = langkah / jumlahLangkah;
      const latBaru = lokasiA.lat + (lokasiB.lat - lokasiA.lat) * t;
      const lngBaru = lokasiA.lng + (lokasiB.lng - lokasiA.lng) * t;
      titikHalus.push([latBaru, lngBaru]);
    }
  }

  // Pastikan titik paling akhir juga ikut dimasukkan
  if (urutanNodeLengkap.length > 0) {
    const lokasiAkhir = cariLokasiBerdasarkanId(
      urutanNodeLengkap[urutanNodeLengkap.length - 1]
    );
    titikHalus.push([lokasiAkhir.lat, lokasiAkhir.lng]);
  }

  return titikHalus;
}

// Menjalankan animasi ikon kendaraan kecil bergerak dari titik awal hingga tujuan akhir
function jalankanAnimasiKendaraan(daftarRuas) {
  hentikanAnimasiKendaraan();

  const daftarTitik = bangunTitikAnimasiRute(daftarRuas);
  if (daftarTitik.length === 0) {
    return;
  }

  const ikonKendaraan = L.divIcon({
    className: "",
    html: '<div class="marker-kendaraan">🛵</div>',
    iconSize: [34, 34],
    iconAnchor: [17, 17]
  });

  // zIndexOffset: 1000 agar ikon kendaraan selalu tampil di atas garis dan marker lokasi
  markerKendaraan = L.marker(daftarTitik[0], {
    icon: ikonKendaraan,
    zIndexOffset: 1000
  }).addTo(peta);

  let indeks = 0;
  timerAnimasiKendaraan = setInterval(function () {
    indeks = indeks + 1;
    if (indeks >= daftarTitik.length) {
      clearInterval(timerAnimasiKendaraan);
      timerAnimasiKendaraan = null;
      return;
    }
    markerKendaraan.setLatLng(daftarTitik[indeks]);
  }, 35);
}

// Menjalankan validasi, pengecekan konektivitas BFS, lalu menghitung dan menggambar rute
function tanganiHitungRute() {
  sembunyikanPeringatan();
  hentikanAnimasiBelajar();
  setTombolBelajarAktif(null);

  if (titikAwal === null) {
    tampilkanPeringatan("Pilih Titik Awal (S) terlebih dahulu di peta.");
    return;
  }

  if (daftarTujuan.length === 0) {
    tampilkanPeringatan("Pilih minimal 1 titik tujuan di peta.");
    return;
  }

  // Cek terlebih dahulu dengan BFS apakah semua tujuan bisa dijangkau dari titik awal
  if (semuaTerhubung(graphKampus, titikAwal, daftarTujuan) === false) {
    tampilkanPeringatan("Sebagian tujuan tidak terhubung dengan jaringan jalan.");
    return;
  }

  // Hitung kedua mode sekaligus agar total jaraknya bisa langsung dibandingkan
  const hasilUrutan = ruteSesuaiUrutan(graphKampus, titikAwal, daftarTujuan);
  const hasilGreedy = ruteGreedy(graphKampus, titikAwal, daftarTujuan);

  const hasilRute =
    modeTerpilih === "urutan" ? hasilUrutan : hasilGreedy;

  const kalimatPerbandingan =
    modeTerpilih === "urutan"
      ? buatKalimatPerbandingan(
          hasilUrutan.total,
          hasilGreedy.total,
          "Otomatis (Greedy)"
        )
      : buatKalimatPerbandingan(
          hasilGreedy.total,
          hasilUrutan.total,
          "Sesuai Urutan"
        );

  urutanHasilTerakhir = hasilRute.urutan;
  daftarRuasTerakhir = hasilRute.ruas;

  perbaruiMarkerDiPeta();
  gambarRuteDiPeta(hasilRute.ruas);
  tampilkanPanelHasilRute(hasilRute, kalimatPerbandingan);
  jalankanAnimasiKendaraan(hasilRute.ruas);
}

// Menyorot tombol Mode Belajar yang sedang aktif
function setTombolBelajarAktif(idTombolAktif) {
  const daftarIdTombol = ["tombol-bfs", "tombol-dfs", "tombol-pohon"];
  for (let i = 0; i < daftarIdTombol.length; i++) {
    const tombol = document.getElementById(daftarIdTombol[i]);
    if (daftarIdTombol[i] === idTombolAktif) {
      tombol.classList.add("aktif");
    } else {
      tombol.classList.remove("aktif");
    }
  }
}

// Menentukan titik awal untuk Mode Belajar: pakai titikAwal jika ada, atau default "gerbang"
function ambilAkarModeBelajar() {
  if (titikAwal !== null) {
    return titikAwal;
  }
  return "gerbang";
}

// Menyalakan marker satu per satu dengan nomor langkah sesuai urutan BFS atau DFS
function jalankanAnimasiPenelusuran(jenisAlgoritma) {
  hentikanAnimasiBelajar();
  hentikanAnimasiKendaraan();
  perbaruiMarkerDiPeta();

  const idTombol = jenisAlgoritma === "BFS" ? "tombol-bfs" : "tombol-dfs";
  setTombolBelajarAktif(idTombol);

  const idMulai = ambilAkarModeBelajar();
  const lokasiMulai = cariLokasiBerdasarkanId(idMulai);

  const urutanKunjungan =
    jenisAlgoritma === "BFS"
      ? bfs(graphKampus, idMulai)
      : dfs(graphKampus, idMulai);

  const wadahBelajar = document.getElementById("wadah-hasil-belajar");
  const judulBelajar = document.getElementById("judul-hasil-belajar");
  const isiBelajar = document.getElementById("isi-hasil-belajar");

  judulBelajar.textContent =
    "Urutan " + jenisAlgoritma + " (mulai dari " + lokasiMulai.nama + "):";
  isiBelajar.textContent = "Memulai penelusuran...";
  wadahBelajar.hidden = false;

  const barisTeksUrutan = [];
  let langkah = 0;

  // Jalankan satu langkah penelusuran setiap 450 milidetik
  timerAnimasiBelajar = setInterval(function () {
    if (langkah >= urutanKunjungan.length) {
      hentikanAnimasiBelajar();
      return;
    }

    const idNode = urutanKunjungan[langkah];
    const nomorLangkah = langkah + 1;
    const lokasi = cariLokasiBerdasarkanId(idNode);

    // Nyalakan marker menjadi ungu terang bernomor langkah
    petaMarker[idNode].setIcon(
      buatIkonMarker("marker-belajar", String(nomorLangkah), 28)
    );

    // Tambahkan nama lokasi ke daftar teks urutan di panel
    barisTeksUrutan.push(nomorLangkah + ". " + lokasi.nama);
    isiBelajar.textContent = barisTeksUrutan.join("\n");

    langkah = langkah + 1;
  }, 450);
}

// Menyusun teks pohon berindentasi secara rekursif dari struktur pohon buatPohon()
function susunTeksPohon(pohon, idNode, awalan, apakahTerakhir, apakahAkar) {
  const simpul = pohon.node[idNode];
  const lokasi = cariLokasiBerdasarkanId(idNode);
  const daftarBaris = [];

  if (apakahAkar === true) {
    daftarBaris.push(lokasi.nama + " (akar)");
  } else {
    const cabang = apakahTerakhir === true ? "└── " : "├── ";
    daftarBaris.push(awalan + cabang + lokasi.nama);
  }

  // Hitung indentasi untuk anak-anak dari simpul ini
  let awalanAnak = awalan;
  if (apakahAkar === false) {
    awalanAnak = awalan + (apakahTerakhir === true ? "    " : "│   ");
  }

  for (let i = 0; i < simpul.anak.length; i++) {
    const idAnak = simpul.anak[i];
    const anakTerakhir = i === simpul.anak.length - 1;
    const barisAnak = susunTeksPohon(pohon, idAnak, awalanAnak, anakTerakhir, false);

    for (let j = 0; j < barisAnak.length; j++) {
      daftarBaris.push(barisAnak[j]);
    }
  }

  return daftarBaris;
}

// Membangun Tree dari hasil BFS lalu menampilkannya sebagai pohon berindentasi
function tampilkanPohonBFS() {
  hentikanAnimasiBelajar();
  hentikanAnimasiKendaraan();
  perbaruiMarkerDiPeta();
  setTombolBelajarAktif("tombol-pohon");

  const idAkar = ambilAkarModeBelajar();
  const lokasiAkar = cariLokasiBerdasarkanId(idAkar);
  const pohon = buatPohon(graphKampus, idAkar);

  const wadahBelajar = document.getElementById("wadah-hasil-belajar");
  const judulBelajar = document.getElementById("judul-hasil-belajar");
  const isiBelajar = document.getElementById("isi-hasil-belajar");

  judulBelajar.textContent =
    "Struktur Tree dari BFS (akar: " + lokasiAkar.nama + "):";

  if (pohon !== null) {
    const barisPohon = susunTeksPohon(pohon, pohon.akar, "", true, true);
    isiBelajar.textContent = barisPohon.join("\n");
  } else {
    isiBelajar.textContent = "Pohon gagal dibuat.";
  }

  wadahBelajar.hidden = false;
}

// Fungsi utama yang dijalankan otomatis setelah seluruh halaman selesai dimuat
function mulaiAplikasi() {
  inisialisasiPeta();
  gambarJaringanJalan();
  gambarSemuaMarker();

  // Bangun graph di awal agar siap dipakai saat menghitung rute
  graphKampus = buatGraph(daftarLokasi, daftarJalan);

  const tombolHitung = document.getElementById("tombol-hitung");
  const tombolReset = document.getElementById("tombol-reset");
  const tombolPutarUlang = document.getElementById("tombol-putar-ulang");

  tombolHitung.addEventListener("click", tanganiHitungRute);
  tombolReset.addEventListener("click", resetSemuaPilihan);
  tombolPutarUlang.addEventListener("click", function () {
    if (daftarRuasTerakhir !== null) {
      jalankanAnimasiKendaraan(daftarRuasTerakhir);
    }
  });

  // Menjaga ukuran kanvas Leaflet tetap pas saat ukuran jendela diubah (desktop <-> HP)
  window.addEventListener("resize", function () {
    if (peta !== null) {
      peta.invalidateSize();
    }
  });

  // Pasang event listener untuk kedua radio pilihan mode rute
  const daftarRadioMode = document.querySelectorAll('input[name="mode-rute"]');
  for (let i = 0; i < daftarRadioMode.length; i++) {
    daftarRadioMode[i].addEventListener("change", function () {
      ubahModeRute(this.value);
    });
  }

  // Pasang event listener untuk ketiga tombol Mode Belajar
  document.getElementById("tombol-bfs").addEventListener("click", function () {
    jalankanAnimasiPenelusuran("BFS");
  });
  document.getElementById("tombol-dfs").addEventListener("click", function () {
    jalankanAnimasiPenelusuran("DFS");
  });
  document.getElementById("tombol-pohon").addEventListener("click", tampilkanPohonBFS);

  perbaruiSemuaTampilan();
}

// Jalankan mulaiAplikasi saat browser selesai membaca seluruh HTML
window.addEventListener("DOMContentLoaded", mulaiAplikasi);
