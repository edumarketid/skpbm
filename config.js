const SUPABASE_URL = "https://nbwpnhshhpfqtmbwewgk.supabase.co"; // Ganti jika memakai URL proyek aktif lainnya
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im5id3BuaHNoaHBmcXRtYndld2drIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTI0MTQ1ODUsImV4cCI6MjEwNzk5MDU4NX0.2Ah6o8svWPMDEI1O3zOxytNyqBIjED7GXTxowNm1Ai4";

const supabaseClient = (SUPABASE_URL && SUPABASE_ANON_KEY && !SUPABASE_ANON_KEY.includes("ISI_ANON_KEY"))
  ? window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
  : null;

const SEKOLAH_CONFIG = {
  pemprov: "PEMERINTAH PROVINSI SULAWESI TENGGARA",
  dinas: "DINAS PENDIDIKAN DAN KEBUDAYAAN",
  nama_sekolah: "SMKN 1 WAKATOBI",
  alamat: "Jalan Menara Waha No. 68 Wangi-Wangi, Wapia Pia Kecamatan Wangi-Wangi",
  kontak: "Website: smkn1wakatobi.sch.id, E-mail: wangwangsmk274@gmail.com, (93791)",
  kop_url: "./media-sekolah/kop_sekolah2.png", // Fallback otomatis ke kop teks resmi jika gambar tidak ditemukan
  tempat_ttd: "Wangi-Wangi",
  plt_kepsek: {
    nama: "Abdul Kaharuddin, S.Pd.I.",
    nip: "197511222010011007",
    jabatan: "Plt. Kepala SMKN 1 Wakatobi"
  }
};

const ROMBEL_KEYS = [
  { key: "X_TKR", tingkat: "X", jurusan: "TKR", label: "X TKR" },
  { key: "X_TKJ", tingkat: "X", jurusan: "TKJ", label: "X TKJ" },
  { key: "X_PHL", tingkat: "X", jurusan: "PHL", label: "X PHL" },
  { key: "X_APPL", tingkat: "X", jurusan: "APPL", label: "X APPL" },
  { key: "XI_TKR", tingkat: "XI", jurusan: "TKR", label: "XI TKR" },
  { key: "XI_TKJ", tingkat: "XI", jurusan: "TKJ", label: "XI TKJ" },
  { key: "XI_PHL", tingkat: "XI", jurusan: "PHL", label: "XI PHL" },
  { key: "XI_APPL", tingkat: "XI", jurusan: "APPL", label: "XI APPL" },
  { key: "XII_TKR", tingkat: "XII", jurusan: "TKR", label: "XII TKR" },
  { key: "XII_TKJ", tingkat: "XII", jurusan: "TKJ", label: "XII TKJ" },
  { key: "XII_PHL", tingkat: "XII", jurusan: "PHL", label: "XII PHL" },
  { key: "XII_APPL", tingkat: "XII", jurusan: "APPL", label: "XII APPL" }
];

const MASTER_TUGAS_TAMBAHAN = [
  { nama: "Kepala Sekolah", jp: 24 },
  { nama: "Plt. Kepala Sekolah", jp: 0 },
  { nama: "Wakasek Kurikulum", jp: 12 },
  { nama: "Wakasek Kesiswaan", jp: 12 },
  { nama: "Wakasek Sarpras", jp: 12 },
  { nama: "Wakasek Humas", jp: 12 },
  { nama: "Kaprog TKJ", jp: 12 },
  { nama: "Kaprog APPL", jp: 12 },
  { nama: "Kaprog TKR", jp: 12 },
  { nama: "Kaprog PHL", jp: 12 },
  { nama: "Ka. Perpustakaan", jp: 12 },
  { nama: "Ka. Unit Produksi", jp: 12 },
  { nama: "Ka. Bengkel TKR", jp: 12 },
  { nama: "Ka. Bengkel APPL", jp: 12 },
  { nama: "Ka. Bengkel TKJ", jp: 12 },
  { nama: "Ka. Bengkel Perhotelan", jp: 12 },
  { nama: "Ka. Laboratorium", jp: 12 },
  { nama: "Ka. Laboratorium PAI", jp: 12 },
  { nama: "TBQ", jp: 6 },
  { nama: "Wali Kelas", jp: 2 },
  { nama: "Guru Wali", jp: 2 },
  { nama: "Koordinator Kokurikuler", jp: 2 },
  { nama: "Pembina Ekstrakurikuler", jp: 2 },
  { nama: "Petugas Piket", jp: 1 }
];
const MASTER_KODE_MAPEL = [
  { kode: "A", nama: "Pendidikan Agama Islam dan Budi Pekerti" },
  { kode: "B", nama: "Pendidikan Pancasila" },
  { kode: "C", nama: "Bahasa Indonesia" },
  { kode: "D", nama: "Matematika" },
  { kode: "E", nama: "Sejarah" },
  { kode: "F", nama: "Bahasa Inggris" },
  { kode: "G", nama: "Seni Rupa" },
  { kode: "H", nama: "Muatan Lokal Potensi Daerah" },
  { kode: "J", nama: "Pendidikan Jasmani Olahraga dan Kesehatan" },
  { kode: "K", nama: "Informatika" },
  { kode: "L", nama: "Projek Ilmu Pengetahuan Alam dan Sosial (IPAS)" },
  { kode: "M", nama: "Kreativitas, Inovasi dan Kewirausahaan (KIK)" },
  { kode: "N", nama: "Dasar-Dasar Program Keahlian" },
  { kode: "O", nama: "Dasar-Dasar Program Keahlian" },
  { kode: "P", nama: "Dasar-Dasar Program Keahlian" },
  { kode: "Q", nama: "Dasar-Dasar Program Keahlian" },
  { kode: "R", nama: "Teknik Kendaraan Ringan Fase F" },
  { kode: "S", nama: "Teknik Komputer dan Jaringan Fase F" },
  { kode: "T", nama: "Agribisnis Perikanan Air Payau & Laut Fase F" },
  { kode: "U", nama: "Perhotelan Fase F" },
  { kode: "V", nama: "Fisika (Mapel Pilihan)" },
  { kode: "W", nama: "Biologi (Mapel Pilihan)" },
  { kode: "X", nama: "Bahasa Indonesia Tingkat Lanjut (Mapel Pilihan)" },
  { kode: "Y", nama: "Bimbingan dan Konseling (Bimbingan Klasikal)" },
  { kode: "Z", nama: "Praktek Kerja Lapangan (Pembimbingan Laporan/Evaluasi)" }
];

const JADWAL_TEMPLATE_WAKTU = {
  SENIN: [
    { tipe: "NON_PBM", jam_ke: 1, waktu: "07.00 - 08.00", label: "UPACARA BENDERA" },
    { tipe: "PBM", jam_ke: 2, waktu: "08.00-08.40" },
    { tipe: "PBM", jam_ke: 3, waktu: "08.40-09.20" },
    { tipe: "PBM", jam_ke: 4, waktu: "09.20-10.00" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "10.00-10.15", label: "ISTIRAHAT" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.15-10.55" },
    { tipe: "PBM", jam_ke: 6, waktu: "10.55-11.35" },
    { tipe: "PBM", jam_ke: 7, waktu: "11.35-12.15" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "12.15-12.30", label: "SHALAT DZUHUR" },
    { tipe: "PBM", jam_ke: 8, waktu: "12.30-13.00" },
    { tipe: "PBM", jam_ke: 9, waktu: "13.00-13.30" },
    { tipe: "PBM", jam_ke: 10, waktu: "13.30-14.00" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "14.00-14.15", label: "APEL SIANG" }
  ],
  SELASA: [
    { tipe: "NON_PBM", jam_ke: null, waktu: "07.00-07.15", label: "APEL PAGI" },
    { tipe: "PBM", jam_ke: 1, waktu: "07.15-07.55" },
    { tipe: "PBM", jam_ke: 2, waktu: "07.55-08.35" },
    { tipe: "PBM", jam_ke: 3, waktu: "08.35-09.15" },
    { tipe: "PBM", jam_ke: 4, waktu: "09.15-09.55" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "09.55-10.10", label: "ISTIRAHAT" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.10-10.50" },
    { tipe: "PBM", jam_ke: 6, waktu: "10.50-11.30" },
    { tipe: "PBM", jam_ke: 7, waktu: "11.30-12.10" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "12.10-12.30", label: "SHALAT DZUHUR" },
    { tipe: "PBM", jam_ke: 8, waktu: "12.30-13.10" },
    { tipe: "PBM", jam_ke: 9, waktu: "13.10-13.50" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "13.50-14.05", label: "APEL SIANG" }
  ],
  RABU: [
    { tipe: "NON_PBM", jam_ke: null, waktu: "07.00-07.15", label: "APEL PAGI" },
    { tipe: "PBM", jam_ke: 1, waktu: "07.15-07.55" },
    { tipe: "PBM", jam_ke: 2, waktu: "07.55-08.35" },
    { tipe: "PBM", jam_ke: 3, waktu: "08.35-09.15" },
    { tipe: "PBM", jam_ke: 4, waktu: "09.15-09.55" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "09.55-10.10", label: "ISTIRAHAT" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.10-10.50" },
    { tipe: "PBM", jam_ke: 6, waktu: "10.50-11.30" },
    { tipe: "PBM", jam_ke: 7, waktu: "11.30-12.10" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "12.10-12.30", label: "SHALAT DZUHUR" },
    { tipe: "PBM", jam_ke: 8, waktu: "12.30-13.10" },
    { tipe: "PBM", jam_ke: 9, waktu: "13.10-13.50" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "13.50-14.05", label: "APEL SIANG" }
  ],
  KAMIS: [
    { tipe: "NON_PBM", jam_ke: null, waktu: "07.00-07.15", label: "APEL PAGI" },
    { tipe: "PBM", jam_ke: 1, waktu: "07.15-07.55" },
    { tipe: "PBM", jam_ke: 2, waktu: "07.55-08.35" },
    { tipe: "PBM", jam_ke: 3, waktu: "08.35-09.15" },
    { tipe: "PBM", jam_ke: 4, waktu: "09.15-09.55" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "09.55-10.10", label: "ISTIRAHAT" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.10-10.50" },
    { tipe: "PBM", jam_ke: 6, waktu: "10.50-11.30" },
    { tipe: "PBM", jam_ke: 7, waktu: "11.30-12.10" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "12.10-12.30", label: "SHALAT DZUHUR" },
    { tipe: "PBM", jam_ke: 8, waktu: "12.30-13.10" },
    { tipe: "PBM", jam_ke: 9, waktu: "13.10-13.50" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "13.50-14.05", label: "APEL SIANG" }
  ],
  JUMAT: [
    { tipe: "NON_PBM", jam_ke: null, waktu: "07.00-08.00", label: "APEL PAGI - SENAM/PEMBINAAN AKHLAK SISWA" },
    { tipe: "PBM", jam_ke: 1, waktu: "08.00-08.40" },
    { tipe: "PBM", jam_ke: 2, waktu: "08.40-09.20" },
    { tipe: "PBM", jam_ke: 3, waktu: "09.20-10.00" },
    { tipe: "PBM", jam_ke: 4, waktu: "10.00-10.40" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.40-11.20" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "11.20-11.35", label: "APEL SIANG" }
  ],
  SABTU: [
    { tipe: "NON_PBM", jam_ke: null, waktu: "07.00-07.15", label: "APEL PAGI" },
    { tipe: "PBM", jam_ke: 1, waktu: "07.15-07.55" },
    { tipe: "PBM", jam_ke: 2, waktu: "07.55-08.35" },
    { tipe: "PBM", jam_ke: 3, waktu: "08.35-09.15" },
    { tipe: "PBM", jam_ke: 4, waktu: "09.15-09.55" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "09.55-10.10", label: "ISTIRAHAT" },
    { tipe: "PBM", jam_ke: 5, waktu: "10.10-10.50" },
    { tipe: "PBM", jam_ke: 6, waktu: "10.50-11.30" },
    { tipe: "PBM", jam_ke: 7, waktu: "11.30-12.10" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "12.10-12.30", label: "SHALAT DZUHUR" },
    { tipe: "PBM", jam_ke: 8, waktu: "12.30-13.10" },
    { tipe: "PBM", jam_ke: 9, waktu: "13.10-13.50" },
    { tipe: "NON_PBM", jam_ke: null, waktu: "13.50-14.05", label: "APEL SIANG" }
  ]
};
