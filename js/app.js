// =========================================================
// KONTROL PETA & INTERAKSI PENGGUNA
// File ini bertugas menghubungkan data lokasi/jalan dengan
// tampilan peta Leaflet dan panel di sebelah kiri.
// =========================================================

// Variabel global untuk menyimpan peta, graph, marker, dan pilihan pengguna
let peta = null;
let graphKampus = null;

// Menyimpan objek L.marker berdasarkan id lokasi agar ikonnya mudah diubah
const petaMarker = {};

// State pilihan pengguna: satu titik awal dan daftar tujuan berurutan
let titikAwal = null;
let daftarTujuan = [];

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
function cariIndeksTujuan(idDicari) {
  for (let i = 0; i < daftarTujuan.length; i++) {
    if (daftarTujuan[i] === idDicari) {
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
        opacity: 0.7,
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

    // Pasang event klik pada masing-masing marker
    marker.on("click", function () {
      tanganiKlikMarker(lokasi.id);
    });

    // Simpan referensi marker agar ikonnya bisa diganti-ganti tanpa membuat ulang marker
    petaMarker[lokasi.id] = marker;
  }
}

// Mengatur logika ketika pengguna mengklik salah satu marker di peta
function tanganiKlikMarker(idLokasi) {
  // Kasus 1: Belum ada titik awal, maka klik pertama menjadi titik awal
  if (titikAwal === null) {
    // Jika lokasi ini kebetulan sudah ada di daftarTujuan, keluarkan dulu agar tidak dobel
    const indeksLama = cariIndeksTujuan(idLokasi);
    if (indeksLama !== -1) {
      daftarTujuan.splice(indeksLama, 1);
    }
    titikAwal = idLokasi;
    perbaruiSemuaTampilan();
    return;
  }

  // Kasus 2: Pengguna mengklik marker titik awal lagi -> batalkan titik awal
  if (titikAwal === idLokasi) {
    titikAwal = null;
    perbaruiSemuaTampilan();
    return;
  }

  // Kasus 3: Pengguna mengklik marker tujuan yang sudah dipilih -> hapus (batal)
  const indeksTujuan = cariIndeksTujuan(idLokasi);
  if (indeksTujuan !== -1) {
    daftarTujuan.splice(indeksTujuan, 1);
  } else {
    // Kasus 4: Marker biasa diklik -> tambahkan ke akhir daftar tujuan
    daftarTujuan.push(idLokasi);
  }

  perbaruiSemuaTampilan();
}

// Menghapus satu tujuan berdasarkan posisinya di daftarTujuan (dipanggil oleh tombol ×)
function hapusTujuanPadaIndeks(indeks) {
  daftarTujuan.splice(indeks, 1);
  perbaruiSemuaTampilan();
}

// Menghapus titik awal (dipanggil oleh tombol × pada titik awal)
function hapusTitikAwal() {
  titikAwal = null;
  perbaruiSemuaTampilan();
}

// Mengembalikan seluruh pilihan ke kondisi kosong (dipanggil oleh tombol Reset)
function resetSemuaPilihan() {
  titikAwal = null;
  daftarTujuan = [];
  perbaruiSemuaTampilan();
}

// Memperbarui warna dan label semua marker di peta sesuai state terbaru
function perbaruiMarkerDiPeta() {
  for (let i = 0; i < daftarLokasi.length; i++) {
    const id = daftarLokasi[i].id;
    const marker = petaMarker[id];

    if (id === titikAwal) {
      marker.setIcon(buatIkonMarker("marker-awal", "S", 28));
    } else {
      const indeks = cariIndeksTujuan(id);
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

  // Kosongkan isi lama sebelum menggambar ulang daftar terbaru
  wadahAwal.innerHTML = "";
  wadahTujuan.innerHTML = "";

  // Tampilkan titik awal jika sudah dipilih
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

  // Tampilkan semua tujuan sesuai urutan pilih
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

// Satu fungsi pusat untuk menyinkronkan peta dan panel setiap kali ada perubahan pilihan
function perbaruiSemuaTampilan() {
  perbaruiMarkerDiPeta();
  perbaruiPanelPilihan();
}

// Fungsi utama yang dijalankan otomatis setelah seluruh halaman selesai dimuat
function mulaiAplikasi() {
  inisialisasiPeta();
  gambarJaringanJalan();
  gambarSemuaMarker();

  // Bangun graph di awal agar siap dipakai saat menghitung rute nanti
  graphKampus = buatGraph(daftarLokasi, daftarJalan);

  const tombolReset = document.getElementById("tombol-reset");
  tombolReset.addEventListener("click", resetSemuaPilihan);

  perbaruiSemuaTampilan();
}

// Jalankan mulaiAplikasi saat browser selesai membaca seluruh HTML
window.addEventListener("DOMContentLoaded", mulaiAplikasi);
