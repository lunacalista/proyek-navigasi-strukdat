// =========================================================
// KONTROL PETA & INTERAKSI PENGGUNA
// File ini bertugas menghubungkan data lokasi/jalan dengan
// tampilan peta Leaflet dan panel di sebelah kiri.
// =========================================================

// Variabel global untuk menyimpan objek peta Leaflet dan graph kampus
let peta = null;
let graphKampus = null;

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

// Membuat peta Leaflet yang berpusat di Kampus ITS Sukolilo
function inisialisasiPeta() {
  // "peta" merujuk pada id="peta" di dalam index.html
  peta = L.map("peta").setView(KOORDINAT_TENGAH_ITS, ZOOM_AWAL_PETA);

  // Memuat gambar peta jalan dari layanan gratis OpenStreetMap
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(peta);
}

// Menggambar semua garis jalan (edge) sebagai garis abu-abu putus-putus.
// Garis jalan digambar lebih dulu sebelum marker agar posisi marker berada di atas garis.
function gambarJaringanJalan() {
  for (let i = 0; i < daftarJalan.length; i++) {
    const idAsal = daftarJalan[i][0];
    const idTujuan = daftarJalan[i][1];

    const lokasiAsal = cariLokasiBerdasarkanId(idAsal);
    const lokasiTujuan = cariLokasiBerdasarkanId(idTujuan);

    // Pastikan kedua lokasi valid sebelum menggambar garis
    if (lokasiAsal !== null && lokasiTujuan !== null) {
      const titikGaris = [
        [lokasiAsal.lat, lokasiAsal.lng],
        [lokasiTujuan.lat, lokasiTujuan.lng]
      ];

      L.polyline(titikGaris, {
        color: "#6b7280",
        weight: 3,
        opacity: 0.7,
        dashArray: "6, 6"
      }).addTo(peta);
    }
  }
}

// Menggambar semua titik lokasi (node) di atas peta
function gambarSemuaMarker() {
  for (let i = 0; i < daftarLokasi.length; i++) {
    const lokasi = daftarLokasi[i];

    // Pakai L.divIcon supaya bentuk marker bisa diatur bebas lewat CSS (.marker-lokasi)
    const ikonMarker = L.divIcon({
      className: "",
      html: '<div class="marker-lokasi"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8]
    });

    const marker = L.marker([lokasi.lat, lokasi.lng], {
      icon: ikonMarker
    }).addTo(peta);

    // Munculkan nama lokasi saat kursor diarahkan (hover) ke marker
    marker.bindTooltip(lokasi.nama, {
      direction: "top",
      offset: [0, -8]
    });
  }
}

// Menampilkan jumlah lokasi dan jalan pada kartu info di panel kiri
function tampilkanInfoRingkas() {
  const elemenJumlahLokasi = document.getElementById("jumlah-lokasi");
  const elemenJumlahJalan = document.getElementById("jumlah-jalan");

  elemenJumlahLokasi.textContent = daftarLokasi.length;
  elemenJumlahJalan.textContent = daftarJalan.length;
}

// Menjalankan pengujian fungsi Tahap 2 dan menampilkan hasilnya di panel + console
function jalankanTesTahap2() {
  const awalUji = "gerbang";
  const urutanBFS = bfs(graphKampus, awalUji);
  const urutanDFS = dfs(graphKampus, awalUji);

  // Ambil seluruh id lokasi lain untuk mengecek apakah semuanya terhubung
  const semuaIdTujuan = [];
  for (let i = 0; i < daftarLokasi.length; i++) {
    semuaIdTujuan.push(daftarLokasi[i].id);
  }
  const statusTerhubung = semuaTerhubung(graphKampus, awalUji, semuaIdTujuan);

  // Contoh jarak garis lurus (Haversine) dua pasang lokasi
  const jarakGerbangGraha = hitungJarakMeter(
    cariLokasiBerdasarkanId("gerbang"),
    cariLokasiBerdasarkanId("graha")
  );
  const jarakTower = hitungJarakMeter(
    cariLokasiBerdasarkanId("tower1"),
    cariLokasiBerdasarkanId("tower2")
  );

  // Susun teks ringkasan hasil tes
  const barisHasil = [
    "1. Adjacency List berhasil dibuat (" + Object.keys(graphKampus).length + " node)",
    "2. Haversine Gerbang <-> Graha : " + jarakGerbangGraha + " m",
    "   Haversine Tower 1 <-> Tower 2: " + jarakTower + " m",
    "3. BFS dari '" + awalUji + "':",
    "   " + urutanBFS.join(" -> "),
    "4. DFS dari '" + awalUji + "':",
    "   " + urutanDFS.join(" -> "),
    "5. semuaTerhubung(13 lokasi): " + statusTerhubung
  ];

  const kotakHasil = document.getElementById("hasil-tes-tahap2");
  kotakHasil.textContent = barisHasil.join("\n");
  kotakHasil.hidden = false;

  // Cetak juga ke Developer Console agar mudah diperiksa strukturnya
  console.log("=== HASIL TES TAHAP 2 ===");
  console.log("Graph (Adjacency List):", graphKampus);
  console.log("BFS dari gerbang:", urutanBFS);
  console.log("DFS dari gerbang:", urutanDFS);
  console.log("Semua terhubung:", statusTerhubung);
}

// Fungsi utama yang dijalankan otomatis setelah seluruh halaman selesai dimuat
function mulaiAplikasi() {
  inisialisasiPeta();
  gambarJaringanJalan();
  gambarSemuaMarker();
  tampilkanInfoRingkas();

  // Bangun graph di awal agar siap dipakai algoritma dan bisa diinspeksi lewat Console
  graphKampus = buatGraph(daftarLokasi, daftarJalan);

  const tombolTes = document.getElementById("tombol-tes-tahap2");
  tombolTes.addEventListener("click", jalankanTesTahap2);
}

// Jalankan mulaiAplikasi saat browser selesai membaca seluruh HTML
window.addEventListener("DOMContentLoaded", mulaiAplikasi);
