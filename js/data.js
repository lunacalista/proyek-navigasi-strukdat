// =========================================================
// DATA LOKASI (NODE) DAN JALAN (EDGE) KAMPUS ITS SUKOLILO
// =========================================================

// Titik tengah peta saat pertama kali dibuka (area tengah Kampus ITS Sukolilo)
const KOORDINAT_TENGAH_ITS = [-7.2822, 112.7945];
const ZOOM_AWAL_PETA = 16;

// Daftar lokasi (node) di Kampus ITS Sukolilo.
// Catatan penting: koordinat di bawah adalah perkiraan posisi relatif
// dan perlu diverifikasi langsung lewat Google Maps / OpenStreetMap.
const daftarLokasi = [
  { id: "gerbang", nama: "Gerbang Utama ITS (Bundaran ITS)", lat: -7.279545, lng: 112.790736 },
  { id: "graha", nama: "Graha Sepuluh Nopember", lat: -7.276757, lng: 112.7916019 },
  { id: "taman_alumni", nama: "Taman Alumni", lat: -7.280324, lng: 112.792019 },
  { id: "masjid", nama: "Masjid Manarul Ilmi", lat: -7.282347, lng: 112.793056 },
  { id: "rektorat", nama: "Rektorat ITS", lat: -7.281378, lng: 112.794294 },
  { id: "perpus", nama: "Lingkaran Perpustakaan", lat: -7.281909, lng: 112.794633 },
  { id: "kantin", nama: "Kantin Pusat", lat: -7.283872, lng: 112.793984 },
  { id: "informatika", nama: "Gedung Teknik Informatika", lat: -7.279703, lng: 112.797589 },
  { id: "tower1", nama: "Tower 1 (ITS Tower 1)", lat: -7.284898, lng: 112.793912 },
  { id: "taman_infinits", nama: "Taman INFINITS", lat: -7.286532, lng: 112.795857 },
  { id: "tower2", nama: "Tower 2 (ITS Tower 2)", lat: -7.285236, lng: 112.795309 },
  { id: "dkv", nama: "Gedung DKV", lat: -7.278262, lng: 112.796978 },
  { id: "robotika", nama: "Pusat Robotika ITS", lat: -7.277519, lng: 112.797476 }
];

// Daftar jalan penghubung antar lokasi (edge dua arah).
// Tidak semua lokasi dihubungkan langsung agar algoritma Dijkstra
// benar-benar mencari jalur terpendek melewati persimpangan yang tersedia.
const daftarJalan = [
  ["gerbang", "graha"],
  ["gerbang", "taman_alumni"],
  ["gerbang", "masjid"],
  ["graha", "taman_alumni"],
  ["graha", "informatika"],
  ["taman_alumni", "masjid"],
  ["taman_alumni", "rektorat"],
  ["masjid", "rektorat"],
  ["masjid", "dkv"],
  ["rektorat", "perpus"],
  ["rektorat", "tower1"],
  ["perpus", "kantin"],
  ["perpus", "tower1"],
  ["kantin", "informatika"],
  ["tower1", "taman_infinits"],
  ["tower1", "tower2"],
  ["taman_infinits", "tower2"],
  ["taman_infinits", "robotika"],
  ["dkv", "robotika"],
  ["tower2", "robotika"]
];
