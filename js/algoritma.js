// =========================================================
// ALGORITMA GRAPH & PENCARIAN RUTE
// File ini HANYA berisi logika matematika & struktur data
// (tidak boleh ada kode tampilan DOM atau peta Leaflet di sini).
// =========================================================

// 1. Menghitung jarak garis lurus di permukaan bumi (satuan meter)
// memakai rumus Haversine karena bumi berbentuk bulat, bukan bidang datar.
function hitungJarakMeter(lokasiA, lokasiB) {
  const jariJariBumiMeter = 6371000;

  // Fungsi sin() dan cos() memakai satuan radian, jadi derajat harus dikonversi dulu
  const lat1Rad = (lokasiA.lat * Math.PI) / 180;
  const lat2Rad = (lokasiB.lat * Math.PI) / 180;
  const selisihLatRad = ((lokasiB.lat - lokasiA.lat) * Math.PI) / 180;
  const selisihLngRad = ((lokasiB.lng - lokasiA.lng) * Math.PI) / 180;

  // Hitung komponen rumus Haversine
  const a =
    Math.sin(selisihLatRad / 2) * Math.sin(selisihLatRad / 2) +
    Math.cos(lat1Rad) *
      Math.cos(lat2Rad) *
      Math.sin(selisihLngRad / 2) *
      Math.sin(selisihLngRad / 2);

  // c adalah sudut pusat bumi antara dua titik (dalam radian)
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  // Kalikan dengan jari-jari bumi lalu bulatkan ke meter terdekat agar rapi
  const jarakMeter = Math.round(jariJariBumiMeter * c);
  return jarakMeter;
}

// 2. Mengubah daftar lokasi dan daftar jalan menjadi struktur Adjacency List.
// Contoh hasil: { perpus: [{ ke: "rektorat", jarak: 95 }, ...], ... }
// Adjacency List dipilih karena hemat memori untuk graph yang tidak terlalu padat.
function buatGraph(daftarLokasi, daftarJalan) {
  const graph = {};
  const petaLokasi = {};

  // Langkah 1: Siapkan daftar tetangga kosong untuk setiap node
  // dan indeks lokasi berdasarkan id agar pencarian data koordinat cepat (O(1))
  for (let i = 0; i < daftarLokasi.length; i++) {
    const lokasi = daftarLokasi[i];
    graph[lokasi.id] = [];
    petaLokasi[lokasi.id] = lokasi;
  }

  // Langkah 2: Isi setiap jalan ke kedua arah (undirected graph)
  for (let i = 0; i < daftarJalan.length; i++) {
    const idAsal = daftarJalan[i][0];
    const idTujuan = daftarJalan[i][1];

    const lokasiAsal = petaLokasi[idAsal];
    const lokasiTujuan = petaLokasi[idTujuan];

    // Pastikan kedua node memang terdaftar sebelum membuat edge
    if (lokasiAsal !== undefined && lokasiTujuan !== undefined) {
      const jarak = hitungJarakMeter(lokasiAsal, lokasiTujuan);

      // Tambahkan arah A -> B dan B -> A karena semua jalan kampus dua arah
      graph[idAsal].push({ ke: idTujuan, jarak: jarak });
      graph[idTujuan].push({ ke: idAsal, jarak: jarak });
    }
  }

  return graph;
}

// 3. Breadth-First Search (BFS): menelusuri graph melebar lapis demi lapis.
// Memakai Queue (antrian FIFO) dengan array biasa dan .shift() untuk mengambil depan.
function bfs(graph, titikAwal) {
  // Jika titik awal tidak ada di graph, langsung kembalikan daftar kosong
  if (graph[titikAwal] === undefined) {
    return [];
  }

  const antrian = [];
  const sudahDikunjungi = {};
  const hasilUrutan = [];

  // Masukkan titik awal ke antrian dan langsung tandai sudah dikunjungi
  // agar node yang sama tidak masuk ke antrian lebih dari satu kali
  antrian.push(titikAwal);
  sudahDikunjungi[titikAwal] = true;

  // Ulangi selama masih ada node yang menunggu di antrian
  while (antrian.length > 0) {
    // shift() mengambil sekaligus menghapus elemen paling depan (konsep FIFO Queue)
    const nodeSekarang = antrian.shift();
    hasilUrutan.push(nodeSekarang);

    const daftarTetangga = graph[nodeSekarang];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const idTetangga = daftarTetangga[i].ke;

      // Hanya masukkan tetangga yang belum pernah dikunjungi agar tidak looping selamanya
      if (sudahDikunjungi[idTetangga] !== true) {
        sudahDikunjungi[idTetangga] = true;
        antrian.push(idTetangga);
      }
    }
  }

  return hasilUrutan;
}

// 4. Depth-First Search (DFS): menelusuri graph sedalam mungkin sebelum mundur (backtrack).
// Menggunakan rekursi sehingga secara otomatis memanfaatkan call stack program.
function dfs(graph, titikAwal) {
  if (graph[titikAwal] === undefined) {
    return [];
  }

  const sudahDikunjungi = {};
  const hasilUrutan = [];

  // Fungsi rekursif di dalam dfs() untuk mengunjungi satu node lalu tetangganya
  function telusuri(nodeSekarang) {
    // Tandai dulu sebelum memeriksa tetangga agar tidak terjadi infinite recursion pada siklus
    sudahDikunjungi[nodeSekarang] = true;
    hasilUrutan.push(nodeSekarang);

    const daftarTetangga = graph[nodeSekarang];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const idTetangga = daftarTetangga[i].ke;

      if (sudahDikunjungi[idTetangga] !== true) {
        telusuri(idTetangga);
      }
    }
  }

  telusuri(titikAwal);
  return hasilUrutan;
}

// 5. Mengecek apakah SEMUA tujuan bisa dicapai dari titikAwal.
// Caranya: jalankan BFS dari titikAwal untuk mendapat semua node yang terjangkau,
// lalu pastikan setiap id di daftarTujuan ada di dalam hasil BFS tersebut.
function semuaTerhubung(graph, titikAwal, daftarTujuan) {
  if (graph[titikAwal] === undefined) {
    return false;
  }

  // Ambil daftar seluruh node yang bisa dicapai dari titikAwal
  const nodeTerjangkau = bfs(graph, titikAwal);

  // Periksa satu per satu setiap tujuan yang diminta
  for (let i = 0; i < daftarTujuan.length; i++) {
    const idTujuan = daftarTujuan[i];
    let ketemu = false;

    // Cari apakah idTujuan ada di dalam hasil BFS
    for (let j = 0; j < nodeTerjangkau.length; j++) {
      if (nodeTerjangkau[j] === idTujuan) {
        ketemu = true;
        break;
      }
    }

    // Jika ada satu tujuan saja yang tidak terjangkau, rute mustahil diselesaikan
    if (ketemu === false) {
      return false;
    }
  }

  return true;
}
