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
  { nama: "Kepala Sekolah / Plt. Kepala Sekolah", jp: 24 },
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
  { nama: "Wali Kelas", jp: 2 },
  { nama: "Guru Wali", jp: 2 },
  { nama: "Koordinator P5", jp: 2 },
  { nama: "Pembina Ekstrakurikuler", jp: 2 }
];
