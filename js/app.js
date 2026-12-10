// KONTROL PETA & INTERAKSI PENGGUNA (KupuRute)

//Palet warna tiap ruas rute di peta
const WARNA_RUAS = [
  "#2563eb",
  "#c69e4a",
  "#0891b2",
  "#7c3aed",
  "#059669",
  "#d97706",
  "#db2777",
  "#1d4ed8"
];

//Variabel global untuk menyimpan peta, graph, marker, dan lapisan garis rute
let peta = null;
let graphKampus = null;
let grupGarisRute = null;

//Menyimpan objek L.marker berdasarkan id lokasi agar ikonnya mudah diperbarui
const petaMarker = {};

//State pilihan pengguna: satu titik awal dan daftar tujuan berurutan
let titikAwal = null;
let daftarTujuan = [];
let modeTerpilih = "urutan";

//Menyimpan urutan kunjungan dan ruas hasil perhitungan rute terakhir
let urutanHasilTerakhir = null;
let daftarRuasTerakhir = null;

//Menyimpan marker dan timer animasi kupu-kupu biru di sepanjang rute
let markerKupu = null;
let timerAnimasiKupu = null;

//Menyimpan ID timer animasi penelusuran jaringan jalan (BFS/DFS)
let timerAnimasiJelajah = null;

//Fungsi bantu untuk mencari objek lokasi berdasarkan id-nya
function cariLokasiBerdasarkanId(idDicari) {
  for (let i = 0; i < daftarLokasi.length; i++) {
    if (daftarLokasi[i].id === idDicari) {
      return daftarLokasi[i];
    }
  }
  return null;
}

//Fungsi bantu untuk mencari posisi indeks suatu id di dalam array
//Mengembalikan -1 jika id tidak ditemukan
function cariIndeksDalamArray(daftar, idDicari) {
  for (let i = 0; i < daftar.length; i++) {
    if (daftar[i] === idDicari) {
      return i;
    }
  }
  return -1;
}

//Membuat ikon marker sesuai status lokasi biasa (biru safir), awal (hijau S), atau tujuan (oranye angka)
function buatIkonMarker(kelasTambahan, teksLabel, ukuran) {
  const setengahUkuran = ukuran / 2;
  return L.divIcon({
    className: "",
    html: '<div class="marker-lokasi ' + kelasTambahan + '">' + teksLabel + "</div>",
    iconSize: [ukuran, ukuran],
    iconAnchor: [setengahUkuran, setengahUkuran]
  });
}

//Membuat peta Leaflet yang berpusat di Kampus ITS Sukolilo
function inisialisasiPeta() {
  peta = L.map("peta").setView(KOORDINAT_TENGAH_ITS, ZOOM_AWAL_PETA);

  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; OpenStreetMap contributors"
  }).addTo(peta);

  //Layer group khusus garis rute agar mudah dihapus sekaligus saat hitung ulang atau Reset
  grupGarisRute = L.layerGroup().addTo(peta);
}

//Menggambar semua garis jalan (edge) sebagai garis abu-abu kebiruan putus-putus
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
        color: "#64748b",
        weight: 2.5,
        opacity: 0.6,
        dashArray: "6, 6"
      }).addTo(peta);
    }
  }
}

//Menggambar semua titik lokasi (node) di atas peta dan memasang aksi klik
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

//Memformat angka jarak menjadi ribuan Indonesia yang rapi (contoh: 1.085 m)
function formatMeter(angka) {
  return angka.toLocaleString("id-ID") + " m";
}

// Menghentikan animasi kupu-kupu biru dan menghapusnya dari peta
function hentikanAnimasiKupu() {
  if (timerAnimasiKupu !== null) {
    clearInterval(timerAnimasiKupu);
    timerAnimasiKupu = null;
  }
  if (markerKupu !== null && peta !== null) {
    peta.removeLayer(markerKupu);
    markerKupu = null;
  }
}

// Menghentikan animasi penelusuran BFS/DFS jika sedang berjalan
function hentikanAnimasiJelajah() {
  if (timerAnimasiJelajah !== null) {
    clearInterval(timerAnimasiJelajah);
    timerAnimasiJelajah = null;
  }
}

//Menghapus garis rute lama dan menyembunyikan kartu hasil setiap kali pilihan berubah
function bersihkanHasilRute() {
  hentikanAnimasiKupu();
  hentikanAnimasiJelajah();
  urutanHasilTerakhir = null;
  daftarRuasTerakhir = null;
  if (grupGarisRute !== null) {
    grupGarisRute.clearLayers();
  }
  document.getElementById("kartu-hasil").hidden = true;
  sembunyikanPeringatan();
}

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

//Menambah atau membatalkan pilihan titik (dipakai baik oleh klik peta maupun kotak pencarian)
function pilihLokasiDariPencarian(idLokasi) {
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

  //Jika sudah menjadi titik awal atau sudah ada di tujuan, jangan ditambahkan dua kali
  if (titikAwal === idLokasi) {
    return;
  }

  const indeksTujuan = cariIndeksDalamArray(daftarTujuan, idLokasi);
  if (indeksTujuan === -1) {
    daftarTujuan.push(idLokasi);
    perbaruiSemuaTampilan();
  }
}

//Mengatur logika ketika pengguna mengklik salah satu marker di peta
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

//Menampilkan daftar hasil pencarian lokasi sesuai teks yang diketik pengguna
function tampilkanHasilPencarian(kataKunci) {
  const dropdown = document.getElementById("daftar-hasil-cari");
  const teksDicari = kataKunci.trim().toLowerCase();

  if (teksDicari === "") {
    dropdown.innerHTML = "";
    dropdown.hidden = true;
    return;
  }

  dropdown.innerHTML = "";
  let jumlahCocok = 0;

  for (let i = 0; i < daftarLokasi.length; i++) {
    const lokasi = daftarLokasi[i];
    const namaKecil = lokasi.nama.toLowerCase();

    //Cocokkan substring sederhana seperti pencarian biasa
    if (namaKecil.indexOf(teksDicari) !== -1) {
      jumlahCocok = jumlahCocok + 1;

      const tombolItem = document.createElement("button");
      tombolItem.type = "button";
      tombolItem.className = "item-cari";

      const spanNama = document.createElement("span");
      spanNama.textContent = lokasi.nama;
      tombolItem.appendChild(spanNama);

      //Beri label status kecil jika lokasi sudah dipilih sebelumnya
      let statusTeks = "";
      if (lokasi.id === titikAwal) {
        statusTeks = "Titik Awal";
      } else if (cariIndeksDalamArray(daftarTujuan, lokasi.id) !== -1) {
        statusTeks = "Tujuan";
      }

      if (statusTeks !== "") {
        const spanStatus = document.createElement("span");
        spanStatus.className = "item-cari-status";
        spanStatus.textContent = statusTeks;
        tombolItem.appendChild(spanStatus);
      }

      tombolItem.addEventListener("click", function () {
        pilihLokasiDariPencarian(lokasi.id);
        document.getElementById("input-cari-lokasi").value = "";
        dropdown.innerHTML = "";
        dropdown.hidden = true;
      });

      dropdown.appendChild(tombolItem);
    }
  }

  if (jumlahCocok === 0) {
    const kosong = document.createElement("div");
    kosong.className = "item-cari-kosong";
    kosong.textContent = "Lokasi tidak ditemukan.";
    dropdown.appendChild(kosong);
  }

  dropdown.hidden = false;
}

//Menghapus satu tujuan berdasarkan posisinya di daftarTujuan (tombol ×)
function hapusTujuanPadaIndeks(indeks) {
  bersihkanHasilRute();
  daftarTujuan.splice(indeks, 1);
  perbaruiSemuaTampilan();
}

//Menghapus titik awal (tombol ×)
function hapusTitikAwal() {
  bersihkanHasilRute();
  titikAwal = null;
  perbaruiSemuaTampilan();
}

//Mengembalikan seluruh pilihan ke kondisi kosong (tombol Reset)
function resetSemuaPilihan() {
  titikAwal = null;
  daftarTujuan = [];
  document.getElementById("input-cari-lokasi").value = "";
  document.getElementById("daftar-hasil-cari").hidden = true;
  bersihkanHasilRute();
  setTombolJelajahAktif(null);
  document.getElementById("wadah-hasil-jelajah").hidden = true;
  perbaruiSemuaTampilan();
}

//Memperbarui warna dan label semua marker di peta sesuai pilihan atau hasil rute
function perbaruiMarkerDiPeta() {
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

//Membuat elemen baris HTML untuk satu lokasi di panel kiri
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

//Memperbarui isi daftar Titik Awal dan Daftar Tujuan di panel kiri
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

  //Perbarui label titik awal untuk bagian Jelajahi Jaringan Jalan
  const lokasiMulaiJelajah = cariLokasiBerdasarkanId(ambilAkarJelajah());
  if (lokasiMulaiJelajah !== null) {
    document.getElementById("label-mulai-jelajah").textContent = lokasiMulaiJelajah.nama;
  }
}

//Menyinkronkan peta dan panel setiap kali ada perubahan pilihan
function perbaruiSemuaTampilan() {
  perbaruiMarkerDiPeta();
  perbaruiPanelPilihan();
}

//Mengubah daftar id jalur menjadi kumpulan koordinat [lat, lng] untuk Leaflet polyline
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

//Menggambar garis rute semua garis putih dulu, lalu garis berwarna di atasnya
//Ruas lebih awal lebih tebal agar dua ruas pada jalan yang sama tetap terlihat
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

  if (semuaTitikRute.length > 0) {
    peta.fitBounds(semuaTitikRute, { padding: [45, 45] });
  }
}

//Mengganti mode perjalanan (Sesuai urutan vs Rute tercepat) dan keterangan di panel
function ubahModeRute(modeBaru) {
  modeTerpilih = modeBaru;

  const labelUrutan = document.getElementById("label-mode-urutan");
  const labelGreedy = document.getElementById("label-mode-greedy");
  const keterangan = document.getElementById("keterangan-mode");

  if (modeBaru === "urutan") {
    labelUrutan.classList.add("aktif");
    labelGreedy.classList.remove("aktif");
    keterangan.textContent =
      "Mengunjungi tujuan persis sesuai urutan yang Anda pilih.";
  } else {
    labelUrutan.classList.remove("aktif");
    labelGreedy.classList.add("aktif");
    keterangan.textContent =
      "Menyusun urutan otomatis dengan selalu menuju titik terdekat lewat jalan.";
  }

  bersihkanHasilRute();
  perbaruiMarkerDiPeta();
}

//Membuat satu kalimat perbandingan antara mode yang dipilih dan mode pembanding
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

//Menampilkan chip urutan, rincian jarak tiap ruas, dan total jarak pada Ringkasan Rute
function tampilkanPanelHasilRute(hasilRute, kalimatPerbandingan) {
  const wadahChip = document.getElementById("wadah-chip-urutan");
  const wadahRuas = document.getElementById("wadah-rincian-ruas");
  const teksTotal = document.getElementById("teks-total-jarak");
  const teksPerbandingan = document.getElementById("teks-perbandingan");

  wadahChip.innerHTML = "";
  wadahRuas.innerHTML = "";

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

  for (let i = 0; i < hasilRute.ruas.length; i++) {
    const ruas = hasilRute.ruas[i];
    const lokasiDari = cariLokasiBerdasarkanId(ruas.dari);
    const lokasiKe = cariLokasiBerdasarkanId(ruas.ke);
    const warnaStrip = WARNA_RUAS[i % WARNA_RUAS.length];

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

  teksTotal.textContent = formatMeter(hasilRute.total);
  teksPerbandingan.textContent = kalimatPerbandingan;

  document.getElementById("kartu-hasil").hidden = false;
}

//Memecah seluruh rute menjadi titik-titik rapat agar gerakan kupu-kupu mulus
function bangunTitikAnimasiRute(daftarRuas) {
  const urutanNodeLengkap = [];

  for (let i = 0; i < daftarRuas.length; i++) {
    const jalur = daftarRuas[i].jalur;
    for (let j = 0; j < jalur.length; j++) {
      if (i > 0 && j === 0) {
        continue;
      }
      urutanNodeLengkap.push(jalur[j]);
    }
  }

  const titikHalus = [];

  //Gunakan interpolasi linear (LERP) di antara setiap dua node yang berdekatan
  for (let i = 0; i < urutanNodeLengkap.length - 1; i++) {
    const lokasiA = cariLokasiBerdasarkanId(urutanNodeLengkap[i]);
    const lokasiB = cariLokasiBerdasarkanId(urutanNodeLengkap[i + 1]);
    const jarakSegmen = hitungJarakMeter(lokasiA, lokasiB);

    const jumlahLangkah = Math.max(12, Math.round(jarakSegmen / 12));

    for (let langkah = 0; langkah < jumlahLangkah; langkah++) {
      const t = langkah / jumlahLangkah;
      const latBaru = lokasiA.lat + (lokasiB.lat - lokasiA.lat) * t;
      const lngBaru = lokasiA.lng + (lokasiB.lng - lokasiA.lng) * t;
      titikHalus.push([latBaru, lngBaru]);
    }
  }

  if (urutanNodeLengkap.length > 0) {
    const lokasiAkhir = cariLokasiBerdasarkanId(
      urutanNodeLengkap[urutanNodeLengkap.length - 1]
    );
    titikHalus.push([lokasiAkhir.lat, lokasiAkhir.lng]);
  }

  return titikHalus;
}

//Membuat HTML SVG kupu-kupu biru dengan garis emas yang mengepak di peta
function buatHtmlKupuTerbang() {
  return (
    '<div class="marker-kupu-terbang">' +
    '<svg class="svg-kupu-terbang" viewBox="0 0 48 48" aria-hidden="true">' +
    '<path d="M24 23 C12 6, 2 12, 7 25 C11 33, 19 30, 24 25 Z" fill="#3b82f6" stroke="#f5deb3" stroke-width="1.6"/>' +
    '<path d="M24 23 C36 6, 46 12, 41 25 C37 33, 29 30, 24 25 Z" fill="#1d4ed8" stroke="#f5deb3" stroke-width="1.6"/>' +
    '<path d="M24 25 C15 29, 10 40, 17 43 C22 45, 24 36, 24 26 Z" fill="#93c5fd" stroke="#f5deb3" stroke-width="1.4"/>' +
    '<path d="M24 25 C33 29, 38 40, 31 43 C26 45, 24 36, 24 26 Z" fill="#60a5fa" stroke="#f5deb3" stroke-width="1.4"/>' +
    '<line x1="24" y1="15" x2="24" y2="37" stroke="#162b52" stroke-width="2.4" stroke-linecap="round"/>' +
    "</svg>" +
    "</div>"
  );
}

//Menjalankan animasi kupu-kupu biru terbang dari titik awal hingga tujuan akhir
function jalankanAnimasiKupu(daftarRuas) {
  hentikanAnimasiKupu();

  const daftarTitik = bangunTitikAnimasiRute(daftarRuas);
  if (daftarTitik.length === 0) {
    return;
  }

  const ikonKupu = L.divIcon({
    className: "",
    html: buatHtmlKupuTerbang(),
    iconSize: [36, 36],
    iconAnchor: [18, 18]
  });

  markerKupu = L.marker(daftarTitik[0], {
    icon: ikonKupu,
    zIndexOffset: 1000
  }).addTo(peta);

  let indeks = 0;
  timerAnimasiKupu = setInterval(function () {
    indeks = indeks + 1;
    if (indeks >= daftarTitik.length) {
      clearInterval(timerAnimasiKupu);
      timerAnimasiKupu = null;
      return;
    }
    markerKupu.setLatLng(daftarTitik[indeks]);
  }, 35);
}

//Menjalankan validasi, pengecekan konektivitas BFS, lalu menghitung dan menggambar rute
function tanganiHitungRute() {
  sembunyikanPeringatan();
  hentikanAnimasiJelajah();
  setTombolJelajahAktif(null);

  if (titikAwal === null) {
    tampilkanPeringatan("Pilih Titik Awal (S) terlebih dahulu di peta atau pencarian.");
    return;
  }

  if (daftarTujuan.length === 0) {
    tampilkanPeringatan("Pilih minimal 1 titik tujuan terlebih dahulu.");
    return;
  }

  //Cek dengan BFS apakah semua tujuan bisa dicapai dari titik awal
  if (semuaTerhubung(graphKampus, titikAwal, daftarTujuan) === false) {
    tampilkanPeringatan("Sebagian tujuan tidak terhubung dengan jaringan jalan.");
    return;
  }

  //Hitung kedua mode sekaligus agar total jaraknya bisa langsung dibandingkan
  const hasilUrutan = ruteSesuaiUrutan(graphKampus, titikAwal, daftarTujuan);
  const hasilGreedy = ruteGreedy(graphKampus, titikAwal, daftarTujuan);

  const hasilRute = modeTerpilih === "urutan" ? hasilUrutan : hasilGreedy;

  const kalimatPerbandingan =
    modeTerpilih === "urutan"
      ? buatKalimatPerbandingan(hasilUrutan.total, hasilGreedy.total, "Rute tercepat")
      : buatKalimatPerbandingan(hasilGreedy.total, hasilUrutan.total, "Sesuai urutan");

  urutanHasilTerakhir = hasilRute.urutan;
  daftarRuasTerakhir = hasilRute.ruas;

  perbaruiMarkerDiPeta();
  gambarRuteDiPeta(hasilRute.ruas);
  tampilkanPanelHasilRute(hasilRute, kalimatPerbandingan);
  jalankanAnimasiKupu(hasilRute.ruas);
}

//Menyorot tombol Jelajahi Jaringan Jalan yang sedang aktif
function setTombolJelajahAktif(idTombolAktif) {
  const daftarIdTombol = [
    "tombol-jelajah-bfs",
    "tombol-jelajah-dfs",
    "tombol-pohon-rute"
  ];
  for (let i = 0; i < daftarIdTombol.length; i++) {
    const tombol = document.getElementById(daftarIdTombol[i]);
    if (daftarIdTombol[i] === idTombolAktif) {
      tombol.classList.add("aktif");
    } else {
      tombol.classList.remove("aktif");
    }
  }
}

//Menentukan titik awal penelusuran jaringan jalan (Titik Awal S jika ada, atau Gerbang Utama)
function ambilAkarJelajah() {
  if (titikAwal !== null) {
    return titikAwal;
  }
  return "gerbang";
}

//Menyalakan marker satu per satu dengan nomor langkah sesuai urutan BFS atau DFS
function jalankanAnimasiJelajah(jenisAlgoritma) {
  hentikanAnimasiJelajah();
  hentikanAnimasiKupu();
  perbaruiMarkerDiPeta();

  const idTombol =
    jenisAlgoritma === "BFS" ? "tombol-jelajah-bfs" : "tombol-jelajah-dfs";
  setTombolJelajahAktif(idTombol);

  const idMulai = ambilAkarJelajah();
  const lokasiMulai = cariLokasiBerdasarkanId(idMulai);

  const urutanKunjungan =
    jenisAlgoritma === "BFS"
      ? bfs(graphKampus, idMulai)
      : dfs(graphKampus, idMulai);

  const wadahJelajah = document.getElementById("wadah-hasil-jelajah");
  const judulJelajah = document.getElementById("judul-hasil-jelajah");
  const isiJelajah = document.getElementById("isi-hasil-jelajah");

  judulJelajah.textContent =
    "Urutan penelusuran " + jenisAlgoritma + " dari " + lokasiMulai.nama + ":";
  isiJelajah.textContent = "Memulai penelusuran...";
  wadahJelajah.hidden = false;

  const barisTeksUrutan = [];
  let langkah = 0;

  timerAnimasiJelajah = setInterval(function () {
    if (langkah >= urutanKunjungan.length) {
      hentikanAnimasiJelajah();
      return;
    }

    const idNode = urutanKunjungan[langkah];
    const nomorLangkah = langkah + 1;
    const lokasi = cariLokasiBerdasarkanId(idNode);

    petaMarker[idNode].setIcon(
      buatIkonMarker("marker-jelajah", String(nomorLangkah), 28)
    );

    barisTeksUrutan.push(nomorLangkah + ". " + lokasi.nama);
    isiJelajah.textContent = barisTeksUrutan.join("\n");

    langkah = langkah + 1;
  }, 450);
}

//Menyusun teks pohon berindentasi secara rekursif dari struktur Tree buatPohon()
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

//Menampilkan struktur Tree (Pohon Rute) hasil BFS di panel
function tampilkanPohonRute() {
  hentikanAnimasiJelajah();
  hentikanAnimasiKupu();
  perbaruiMarkerDiPeta();
  setTombolJelajahAktif("tombol-pohon-rute");

  const idAkar = ambilAkarJelajah();
  const lokasiAkar = cariLokasiBerdasarkanId(idAkar);
  const pohon = buatPohon(graphKampus, idAkar);

  const wadahJelajah = document.getElementById("wadah-hasil-jelajah");
  const judulJelajah = document.getElementById("judul-hasil-jelajah");
  const isiJelajah = document.getElementById("isi-hasil-jelajah");

  judulJelajah.textContent =
    "Pohon rute dari " + lokasiAkar.nama + ":";

  if (pohon !== null) {
    const barisPohon = susunTeksPohon(pohon, pohon.akar, "", true, true);
    isiJelajah.textContent = barisPohon.join("\n");
  } else {
    isiJelajah.textContent = "Pohon rute gagal dibuat.";
  }

  wadahJelajah.hidden = false;
}

//Fungsi utama yang dijalankan otomatis setelah seluruh halaman selesai dimuat
function mulaiAplikasi() {
  inisialisasiPeta();
  gambarJaringanJalan();
  gambarSemuaMarker();

  graphKampus = buatGraph(daftarLokasi, daftarJalan);

  const tombolHitung = document.getElementById("tombol-hitung");
  const tombolReset = document.getElementById("tombol-reset");
  const tombolPutarUlang = document.getElementById("tombol-putar-ulang");
  const inputCari = document.getElementById("input-cari-lokasi");
  const dropdownCari = document.getElementById("daftar-hasil-cari");

  tombolHitung.addEventListener("click", tanganiHitungRute);
  tombolReset.addEventListener("click", resetSemuaPilihan);
  tombolPutarUlang.addEventListener("click", function () {
    if (daftarRuasTerakhir !== null) {
      jalankanAnimasiKupu(daftarRuasTerakhir);
    }
  });

  //Event kotak pencarian lokasi
  inputCari.addEventListener("input", function () {
    tampilkanHasilPencarian(this.value);
  });

  //Tutup dropdown pencarian bila pengguna mengklik area di luar kotak pencarian
  document.addEventListener("click", function (event) {
    if (event.target !== inputCari && dropdownCari.contains(event.target) === false) {
      dropdownCari.hidden = true;
    }
  });

  window.addEventListener("resize", function () {
    if (peta !== null) {
      peta.invalidateSize();
    }
  });

  const daftarRadioMode = document.querySelectorAll('input[name="mode-rute"]');
  for (let i = 0; i < daftarRadioMode.length; i++) {
    daftarRadioMode[i].addEventListener("change", function () {
      ubahModeRute(this.value);
    });
  }

  document.getElementById("tombol-jelajah-bfs").addEventListener("click", function () {
    jalankanAnimasiJelajah("BFS");
  });
  document.getElementById("tombol-jelajah-dfs").addEventListener("click", function () {
    jalankanAnimasiJelajah("DFS");
  });
  document.getElementById("tombol-pohon-rute").addEventListener("click", tampilkanPohonRute);

  perbaruiSemuaTampilan();
}

window.addEventListener("DOMContentLoaded", mulaiAplikasi);
