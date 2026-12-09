# KupuRute — Aplikasi Navigasi Multi Tujuan Kampus ITS

**KupuRute** adalah aplikasi web navigasi multi-tujuan di area **Kampus ITS Sukolilo, Surabaya** (mirip fitur multi-stop pada aplikasi ojek/taksi online). Pengguna dapat memilih **satu titik awal** dan **beberapa titik tujuan** melalui peta interaktif maupun kotak pencarian, lalu aplikasi menghitung dan menampilkan rute perjalanan lengkap beserta jarak tempuhnya tanpa menggunakan API *routing* eksternal.

Proyek ini dibuat menggunakan **HTML, CSS, dan JavaScript murni** (tanpa framework, tanpa npm, dan tanpa *build tool*), serta memanfaatkan **Leaflet.js 1.9.4** dan peta **OpenStreetMap**. Seluruh struktur data dan algoritma graph diimplementasikan sendiri dari nol.

---

## Fitur Utama

- **Pemilihan Titik Interaktif (Peta & Pencarian):**
  - Klik marker di peta atau ketik nama lokasi pada kotak *"Cari lokasi untuk ditambah..."*.
  - Klik marker pertama untuk memilih **Titik Awal (`S`)**, klik berikutnya untuk menambah **Daftar Tujuan (`1, 2, 3, ...`)**, dan klik ulang marker atau tombol `×` di panel untuk membatalkan.
- **Dua Mode Perjalanan:**
  - **Sesuai urutan** (`ruteSesuaiUrutan`): mengunjungi setiap tujuan persis sesuai urutan input pengguna.
  - **Rute tercepat** (`ruteGreedy`): menyusun urutan kunjungan secara otomatis dengan algoritma *Greedy Nearest Neighbor* berdasarkan jarak jalan terpendek (Dijkstra).
- **Visualisasi Rute Multi-Ruas yang Jelas:**
  - Setiap ruas digambar dengan warna berbeda di atas alas garis putih. Ruas yang lebih awal digambar lebih tebal agar dua ruas yang melewati jalan yang sama tetap terlihat keduanya.
  - Peta otomatis melakukan *zoom* (`fitBounds`) agar seluruh rute terlihat pas, dan angka marker tujuan menyesuaikan urutan kunjungan sebenarnya.
- **Ringkasan Rute & Perbandingan Mode:**
  - Menampilkan *chip* urutan kunjungan, rincian jarak serta titik persimpangan yang dilewati per ruas, kotak total jarak tempuh, dan kalimat perbandingan langsung dengan mode lainnya.
- **Animasi Kupu-kupu Biru & Tampilan Responsif:**
  - Ikon kupu-kupu biru bergerak halus menyusuri rute menggunakan interpolasi linear (LERP), dilengkapi tombol putar ulang animasi dan tombol **Reset**.
  - Tata letak responsif: panel kontrol di kiri pada layar desktop dan otomatis pindah ke bawah peta pada layar HP.

---

## Cara Menjalankan

Aplikasi ini tidak memerlukan instalasi library, npm, maupun server backend khusus.

1. Pastikan komputer terhubung ke internet (dibutuhkan untuk memuat *tile* peta OpenStreetMap, Leaflet.js dari CDN jsdelivr, dan Google Fonts).
2. Buka folder proyek ini, lalu lakukan salah satu cara berikut:
   - **Cara 1 (Direkomendasikan):** Buka folder proyek di VS Code, klik kanan `index.html`, lalu pilih **Open with Live Server**.
   - **Cara 2:** Klik dua kali (*double-click*) file `index.html` untuk membukanya langsung di browser (Chrome/Edge/Firefox).

---

## Struktur File

```text
.
├── index.html        # Kerangka halaman HTML (urutan script: leaflet -> data.js -> algoritma.js -> app.js)
├── css/
│   └── style.css     # Seluruh tampilan antarmuka, marker kustom, animasi, dan layout responsif HP
├── js/
│   ├── data.js       # Data 13 lokasi (node) Kampus ITS Sukolilo dan 20 jalan dua arah (edge)
│   ├── algoritma.js  # Implementasi murni seluruh struktur data & algoritma (tanpa kode tampilan DOM/peta)
│   └── app.js        # Kontrol peta Leaflet, pencarian lokasi, interaksi tombol, dan animasi rute
└── README.md         # Dokumentasi proyek
```

---

## Penjelasan Algoritma (`js/algoritma.js`)

Seluruh algoritma ditulis menggunakan perulangan `for`/`while` sederhana agar mudah dipahami dan ditelusuri langkah demi langkah.

### 1. Rumus Haversine — `hitungJarakMeter(lokasiA, lokasiB)`
Digunakan untuk menghitung jarak garis lurus antara dua koordinat lintang dan bujur di permukaan bumi yang melengkung (dalam satuan **meter**):
- Mengonversi selisih `lat` dan `lng` dari derajat ke radian.
- Menghitung sudut pusat antara dua titik pada bola berjari-jari $R = 6.371.000$ meter, lalu mengalikannya dengan $R$ dan membulatkannya ke meter terdekat.

### 2. Representasi Graph (Adjacency List) — `buatGraph(daftarLokasi, daftarJalan)`
Mengubah daftar lokasi dan daftar pasangan jalan menjadi struktur **Adjacency List**:
```js
{
  perpus: [
    { ke: "rektorat", jarak: 70 },
    { ke: "kantin", jarak: 230 },
    ...
  ],
  ...
}
```
Setiap jalan dimasukkan ke dua arah (`A -> B` dan `B -> A`) karena jalan kampus bersifat dua arah (*undirected weighted graph*). Bobot `jarak` dihitung otomatis memakai `hitungJarakMeter()`.

### 3. Breadth-First Search (BFS) — `bfs(graph, titikAwal)` & `semuaTerhubung(graph, titikAwal, daftarTujuan)`
- `bfs()` menelusuri graph secara melebar (lapis demi lapis) menggunakan struktur **Queue (FIFO)** berbasis array dengan `.push()` dan `.shift()`. Node ditandai sudah dikunjungi saat masuk antrian agar tidak terjadi pengulangan.
- `semuaTerhubung()` memanggil `bfs(graph, titikAwal)` sebelum menghitung rute untuk memastikan seluruh tujuan yang dipilih dapat dijangkau dari titik awal.

### 4. Depth-First Search (DFS) — `dfs(graph, titikAwal)`
Menelusuri graph sedalam mungkin ke satu cabang sebelum mundur (*backtrack*) menggunakan fungsi rekursif `telusuri(nodeSekarang)` yang memanfaatkan *call stack*. *(Disimpan di `algoritma.js` sebagai bahan materi EAS dan dapat diuji melalui Developer Console browser.)*

### 5. Tree (Pohon) — `buatPohon(graph, akar)`
Membangun struktur data **Tree** dari hasil penelusuran BFS dimulai dari `akar`. Setiap simpul menyimpan `{ id, induk, anak: [...] }`, di mana simpul akar memiliki `induk: null` dan setiap tetangga yang baru pertama kali ditemukan dicatat sebagai `anak` dari simpul penemunya. *(Disimpan di `algoritma.js` sebagai bahan materi EAS dan dapat diuji melalui Developer Console browser.)*

### 6. Algoritma Dijkstra — `dijkstra(graph, asal, tujuan)`
Mencari jalur dengan **total bobot jarak (meter) terpendek** dari `asal` ke `tujuan` (tanpa *min-heap*, menggunakan loop `for` biasa dengan kompleksitas $O(V^2 + E)$):
1. Inisialisasi jarak seluruh node menjadi `Infinity`, kecuali `asal = 0`, dan catat `sebelumnya = null`.
2. Pada setiap iterasi, pilih node yang belum diproses dengan jarak sementara terkecil.
3. Lakukan *relaxation* ke semua tetangga yang belum diproses: jika `jarakSekarang + bobotJalan < jarakTetangga`, perbarui jarak dan catat `sebelumnya[tetangga] = nodeSekarang`.
4. Susun jalur secara mundur dari `tujuan` ke `asal` mengikuti catatan `sebelumnya`, lalu balik urutannya.

### 7. Mode Sesuai Urutan — `ruteSesuaiUrutan(graph, titikAwal, daftarTujuan)`
Mengunjungi tujuan persis sesuai urutan yang dimasukkan pengguna. Untuk setiap perpindahan dari titik sekarang ke tujuan berikutnya, algoritma memanggil `dijkstra()` untuk mencari jalur jalan terpendeknya, lalu menjumlahkan seluruh jarak ruas.

### 8. Mode Greedy (Nearest Neighbor) — `ruteGreedy(graph, titikAwal, daftarTujuan)`
Mengabaikan urutan input pengguna. Pada setiap langkah dari posisi saat ini:
1. Menghitung jarak **lewat jalan** (hasil `dijkstra()`, bukan garis lurus Haversine) ke seluruh tujuan yang **belum dikunjungi**.
2. Memilih tujuan yang jaraknya paling dekat.
3. Berpindah ke tujuan tersebut, menghapusnya dari daftar sisa tujuan, dan mengulanginya hingga semua tujuan selesai dikunjungi.

---

## Kaitan dengan Materi EAS (Struktur Data & Analisa Algoritma)

| Materi Kuliah | Implementasi di Proyek |
|---|---|
| **Graph (Weighted & Undirected)** | Jaringan 13 lokasi dan 20 jalan dua arah Kampus ITS yang direpresentasikan dalam **Adjacency List** (`buatGraph`) dengan bobot jarak Haversine. |
| **BFS (Breadth-First Search)** | Implementasi Queue FIFO (`bfs`) yang dipakai untuk memeriksa keterhubungan seluruh tujuan dari titik awal (`semuaTerhubung`). |
| **DFS (Depth-First Search)** | Implementasi penelusuran rekursif (`dfs`) pada graph kampus (tersedia di `js/algoritma.js`, dapat dipanggil langsung lewat Console). |
| **Tree (Pohon)** | Pembentukan struktur hierarki induk–anak hasil penelusuran BFS pada fungsi `buatPohon` (tersedia di `js/algoritma.js`, dapat dipanggil langsung lewat Console). |
| **Dijkstra (*Shortest Path*)** | Pencarian jalur terpendek antar dua titik berdasarkan total bobot jarak jalan pada fungsi `dijkstra`. |
| **Greedy (*Nearest Neighbor*)** | Penyusunan urutan multi-tujuan dengan memilih titik belum dikunjungi yang terdekat di setiap langkah pada fungsi `ruteGreedy`. |

> **Tip menguji fungsi materi EAS di Console (`F12` -> tab Console):**
> ```js
> bfs(graphKampus, "gerbang")
> dfs(graphKampus, "gerbang")
> buatPohon(graphKampus, "gerbang")
> ```

---

## Catatan Penting: Keterbatasan Algoritma Greedy

Algoritma **Greedy (Nearest Neighbor)** pada mode *Rute tercepat* **tidak selalu menghasilkan rute dengan total jarak paling pendek secara keseluruhan (global optimum)**.

**Mengapa?**
Karena pada setiap langkah, Greedy hanya mengambil keputusan terbaik secara **lokal** (memilih satu titik terdekat berikutnya) tanpa mempertimbangkan posisi seluruh sisa titik setelahnya. Akibatnya, pilihan yang tampak dekat di awal kadang memaksa perjalanan berbalik arah jauh di langkah akhir. Untuk menjamin rute total paling pendek mutlak pada banyak titik (*Traveling Salesman Problem*), diperlukan pencarian kombinasi menyeluruh (seperti *Brute Force* atau *Dynamic Programming*), namun Greedy dipilih karena jauh lebih cepat ($O(k^2)$ pemanggilan Dijkstra) dan praktis untuk jumlah tujuan banyak.

---

## Screenshot

> Letakkan file gambar hasil tangkapan layar aplikasi (misalnya `screenshot.png`) di folder root proyek agar tampil otomatis di bawah ini.

![Tampilan Aplikasi KupuRute](screenshot.png)
