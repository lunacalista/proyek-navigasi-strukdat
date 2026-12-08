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
// Tidak dipakai di tampilan, disimpan sebagai bahan materi EAS (Graph/Tree/BFS/DFS).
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
// Tidak dipakai di tampilan, disimpan sebagai bahan materi EAS (Graph/Tree/BFS/DFS).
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

// 6. Algoritma Dijkstra versi sederhana (mencari minimum dengan loop for biasa, tanpa heap).
// Mengembalikan objek { jarak, jalur } untuk rute terpendek dari asal ke tujuan.
function dijkstra(graph, asal, tujuan) {
  // Validasi awal: pastikan node asal dan tujuan ada di dalam graph
  if (graph[asal] === undefined || graph[tujuan] === undefined) {
    return { jarak: Infinity, jalur: [] };
  }

  // Jika titik asal sama dengan tujuan, jaraknya 0 dan jalurnya hanya titik itu sendiri
  if (asal === tujuan) {
    return { jarak: 0, jalur: [asal] };
  }

  const daftarSemuaNode = Object.keys(graph);
  const jarakTerpendek = {};
  const sebelumnya = {};
  const sudahDiproses = {};

  // Langkah 1: Inisialisasi semua jarak awal menjadi Infinity (belum diketahui jalurnya)
  // dan catatan node sebelumnya menjadi null
  for (let i = 0; i < daftarSemuaNode.length; i++) {
    const idNode = daftarSemuaNode[i];
    jarakTerpendek[idNode] = Infinity;
    sebelumnya[idNode] = null;
    sudahDiproses[idNode] = false;
  }

  // Jarak dari titik asal ke dirinya sendiri pasti 0
  jarakTerpendek[asal] = 0;

  // Langkah 2: Proses setiap node satu per satu, selalu pilih yang jaraknya paling kecil
  for (let langkah = 0; langkah < daftarSemuaNode.length; langkah++) {
    let nodeTerkecil = null;
    let nilaiTerkecil = Infinity;

    // Cari node yang belum diproses dan punya jarak sementara paling kecil
    for (let i = 0; i < daftarSemuaNode.length; i++) {
      const idNode = daftarSemuaNode[i];
      if (sudahDiproses[idNode] === false && jarakTerpendek[idNode] < nilaiTerkecil) {
        nilaiTerkecil = jarakTerpendek[idNode];
        nodeTerkecil = idNode;
      }
    }

    // Jika tidak ada lagi node yang bisa dijangkau, hentikan pencarian
    if (nodeTerkecil === null || nilaiTerkecil === Infinity) {
      break;
    }

    // Karena nodeTerkecil adalah yang paling dekat, jaraknya sudah pasti final.
    // Jika itu node tujuan, kita tidak perlu memproses sisa node lainnya.
    if (nodeTerkecil === tujuan) {
      break;
    }

    // Tandai node ini selesai diproses agar tidak dipilih lagi di putaran berikutnya
    sudahDiproses[nodeTerkecil] = true;

    // Langkah 3 (Relaxation): cek semua tetangga apakah lebih cepat lewat nodeTerkecil
    const daftarTetangga = graph[nodeTerkecil];
    for (let i = 0; i < daftarTetangga.length; i++) {
      const tetangga = daftarTetangga[i];
      const idTetangga = tetangga.ke;

      if (sudahDiproses[idTetangga] === false) {
        const jarakBaru = jarakTerpendek[nodeTerkecil] + tetangga.jarak;

        // Jika rute lewat nodeTerkecil lebih pendek dari catatan lama, perbarui!
        if (jarakBaru < jarakTerpendek[idTetangga]) {
          jarakTerpendek[idTetangga] = jarakBaru;
          sebelumnya[idTetangga] = nodeTerkecil;
        }
      }
    }
  }

  // Jika tujuan tetap Infinity, artinya tidak ada jalan yang menghubungkan asal dan tujuan
  if (jarakTerpendek[tujuan] === Infinity) {
    return { jarak: Infinity, jalur: [] };
  }

  // Langkah 4: Susun jalur secara mundur dari tujuan ke asal lewat catatan "sebelumnya"
  const jalurTerbalik = [];
  let nodeJejak = tujuan;
  while (nodeJejak !== null) {
    jalurTerbalik.push(nodeJejak);
    nodeJejak = sebelumnya[nodeJejak];
  }

  // Balik urutannya agar menjadi urutan maju: dari asal ke tujuan
  const jalur = [];
  for (let i = jalurTerbalik.length - 1; i >= 0; i--) {
    jalur.push(jalurTerbalik[i]);
  }

  return {
    jarak: jarakTerpendek[tujuan],
    jalur: jalur
  };
}

// 7. Mode Wajib 1: Rute Sesuai Urutan.
// Tujuan dikunjungi persis sesuai urutan daftarTujuan yang dipilih pengguna.
// Setiap perpindahan antar titik dicari jalur terpendeknya memakai Dijkstra.
function ruteSesuaiUrutan(graph, titikAwal, daftarTujuan) {
  const urutan = [titikAwal];
  const daftarRuas = [];
  let totalJarak = 0;

  let posisiSekarang = titikAwal;

  // Kunjungi satu per satu tujuan secara berurutan dari indeks 0 sampai akhir
  for (let i = 0; i < daftarTujuan.length; i++) {
    const tujuanBerikutnya = daftarTujuan[i];
    const hasilDijkstra = dijkstra(graph, posisiSekarang, tujuanBerikutnya);

    // Jika ada salah satu ruas yang tidak bisa ditempuh, hentikan perhitungan
    if (hasilDijkstra.jarak === Infinity) {
      return {
        urutan: [],
        ruas: [],
        total: Infinity
      };
    }

    // Simpan rincian ruas perjalanan ini untuk digambar di peta dan ditampilkan di panel
    daftarRuas.push({
      dari: posisiSekarang,
      ke: tujuanBerikutnya,
      jarak: hasilDijkstra.jarak,
      jalur: hasilDijkstra.jalur
    });

    totalJarak = totalJarak + hasilDijkstra.jarak;
    urutan.push(tujuanBerikutnya);

    // Posisi sekarang berpindah ke tujuan yang baru saja dicapai untuk ruas berikutnya
    posisiSekarang = tujuanBerikutnya;
  }

  return {
    urutan: urutan,
    ruas: daftarRuas,
    total: totalJarak
  };
}

// 8. Mode Wajib 2: Rute Otomatis (Greedy / Nearest Neighbor).
// Urutan input diabaikan. Dari posisi sekarang, algoritma selalu mencari
// tujuan yang belum dikunjungi dengan jarak LEWAT JALAN (Dijkstra) paling dekat.
function ruteGreedy(graph, titikAwal, daftarTujuan) {
  // Salin isi daftarTujuan ke array baru agar daftarTujuan asli tidak ikut berubah
  const sisaTujuan = [];
  for (let i = 0; i < daftarTujuan.length; i++) {
    sisaTujuan.push(daftarTujuan[i]);
  }

  const urutan = [titikAwal];
  const daftarRuas = [];
  let totalJarak = 0;
  let posisiSekarang = titikAwal;

  // Ulangi terus selama masih ada tujuan yang belum dikunjungi
  while (sisaTujuan.length > 0) {
    let indeksTerdekat = -1;
    let hasilTerdekat = null;

    // Bandingkan jarak lewat jalan (Dijkstra) dari posisiSekarang ke semua sisa tujuan
    for (let i = 0; i < sisaTujuan.length; i++) {
      const kandidatTujuan = sisaTujuan[i];
      const hasilDijkstra = dijkstra(graph, posisiSekarang, kandidatTujuan);

      // Simpan kandidat jika jaraknya valid dan lebih pendek dari kandidat terbaik sebelumnya
      if (hasilDijkstra.jarak !== Infinity) {
        if (hasilTerdekat === null || hasilDijkstra.jarak < hasilTerdekat.jarak) {
          hasilTerdekat = hasilDijkstra;
          indeksTerdekat = i;
        }
      }
    }

    // Jika tidak ada satupun tujuan tersisa yang bisa dijangkau, hentikan pencarian
    if (indeksTerdekat === -1) {
      return {
        urutan: [],
        ruas: [],
        total: Infinity
      };
    }

    const tujuanTerpilih = sisaTujuan[indeksTerdekat];

    // Catat ruas perjalanan menuju tujuan terdekat yang terpilih
    daftarRuas.push({
      dari: posisiSekarang,
      ke: tujuanTerpilih,
      jarak: hasilTerdekat.jarak,
      jalur: hasilTerdekat.jalur
    });

    totalJarak = totalJarak + hasilTerdekat.jarak;
    urutan.push(tujuanTerpilih);

    // Pindah ke tujuan yang baru dikunjungi, lalu hapus dari daftar sisa tujuan
    posisiSekarang = tujuanTerpilih;
    sisaTujuan.splice(indeksTerdekat, 1);
  }

  return {
    urutan: urutan,
    ruas: daftarRuas,
    total: totalJarak
  };
}

// 9. Membangun struktur data TREE (Pohon) dari hasil penelusuran BFS.
// Setiap simpul menyimpan id dirinya, id induk (parent), dan daftar anak (children).
// Pohon ini merepresentasikan jalur terpendek berdasarkan jumlah lompatan dari akar.
// Tidak dipakai di tampilan, disimpan sebagai bahan materi EAS (Graph/Tree/BFS/DFS).
function buatPohon(graph, akar) {
  if (graph[akar] === undefined) {
    return null;
  }

  const pohonNode = {};
  const antrian = [];
  const sudahDikunjungi = {};

  // Simpul akar tidak punya induk (induk = null)
  pohonNode[akar] = {
    id: akar,
    induk: null,
    anak: []
  };
  sudahDikunjungi[akar] = true;
  antrian.push(akar);

  // Gunakan Queue BFS agar simpul dibentuk lapis demi lapis dari akar ke daun
  while (antrian.length > 0) {
    const idInduk = antrian.shift();
    const daftarTetangga = graph[idInduk];

    for (let i = 0; i < daftarTetangga.length; i++) {
      const idTetangga = daftarTetangga[i].ke;

      // Tetangga yang baru pertama kali ditemukan menjadi "anak" dari idInduk
      if (sudahDikunjungi[idTetangga] !== true) {
        sudahDikunjungi[idTetangga] = true;

        pohonNode[idTetangga] = {
          id: idTetangga,
          induk: idInduk,
          anak: []
        };
        pohonNode[idInduk].anak.push(idTetangga);

        antrian.push(idTetangga);
      }
    }
  }

  return {
    akar: akar,
    node: pohonNode
  };
}
