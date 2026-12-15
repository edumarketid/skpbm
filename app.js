// =========================================================================
// APP.JS UTUH — E-SK PEMBAGIAN TUGAS & JADWAL PBM SMKN 1 WAKATOBI
// (Mapel membaca config.js, Kode Guru dari Tugas Lapangan, Audit Alokasi
//  Mapel per Kelas, & Kunci Hari/Jam Mengajar Guru)
// =========================================================================

const LOCAL_CACHE_KEY = "esk_smkn1_wakatobi_cache_v7";
const ALOKASI_MAPEL_STORAGE_KEY = "esk_target_alokasi_mapel_v1";
const KUNCI_JADWAL_STORAGE_KEY = "esk_kunci_jadwal_guru_v1";

let appState = {
  activeMode: "SK",
  dokumen: null,
  tugas: [],
  tugas_lapangan: [],
  guru_wali: [],
  piket: [],
  sk_wakasek: null,
  jadwal_harian: null,
  kunci_jadwal: []
};

let allPeriods = [];
let modalTempTugas = [];
let cacheMasterSiswaSupabase = null;
let filteredSiswaTersedia = [];

function getDbClient() {
  if (typeof supabaseClient !== "undefined" && supabaseClient) return supabaseClient;
  if (typeof SUPABASE_URL !== "undefined" && typeof SUPABASE_ANON_KEY !== "undefined" && window.supabase) {
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  }
  return null;
}

function saveToLocalCache() {
  try {
    localStorage.setItem(LOCAL_CACHE_KEY, JSON.stringify(appState));
  } catch (e) {
    console.warn("Cache lokal penuh:", e);
  }
}

function loadFromLocalCache() {
  try {
    const raw = localStorage.getItem(LOCAL_CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function withTimeout(promise, ms = 6000) {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error("Timeout jaringan (>6 detik)")), ms))
  ]);
}

function normalisasiNamaPembanding(nama) {
  return (nama || "")
    .split(",")[0]
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/* =========================================================================
   PEMBACAAN & PENYELARASAN DAFTAR MAPEL DARI CONFIG.JS (MASTER_KODE_MAPEL)
   ========================================================================= */

function getMasterMapelListFromConfig() {
  if (typeof MASTER_KODE_MAPEL === "undefined" || !Array.isArray(MASTER_KODE_MAPEL)) return [];
  return MASTER_KODE_MAPEL.map(item => ({
    kode: item.kode,
    nama: item.nama
  }));
}

function deteksiKodeMapelDariConfig(namaMapel) {
  const txt = (namaMapel || "").trim().toLowerCase();
  if (!txt || txt === "-") return "R";

  const masterList = getMasterMapelListFromConfig();
  const exact = masterList.find(m => m.nama.toLowerCase() === txt);
  if (exact) return exact.kode;

  if (txt.includes("agama")) return "A";
  if (txt.includes("pancasila")) return "B";
  if (txt.includes("indonesia tingkat lanjut") || txt.includes("bahasa indonesia lanjut")) return "X";
  if (txt.includes("indonesia")) return "C";
  if (txt.includes("matematika")) return "D";
  if (txt.includes("sejarah")) return "E";
  if (txt.includes("inggris")) return "F";
  if (txt.includes("seni")) return "G";
  if (txt.includes("mulok") || txt.includes("potensi daerah")) return "H";
  if (txt.includes("jasmani") || txt.includes("pjok")) return "J";
  if (txt.includes("informatika")) return "K";
  if (txt.includes("ipas") || txt.includes("ilmu pengetahuan alam dan sosial")) return "L";
  if (txt.includes("kreativitas") || txt.includes("kewirausahaan") || txt.includes("kik")) return "M";

  if (txt.includes("dasar-dasar") && (txt.includes("otomotif") || txt.includes("kendaraan") || txt.includes("tkr"))) return "N";
  if (txt.includes("dasar-dasar") && (txt.includes("tjkt") || txt.includes("tkj") || txt.includes("komputer") || txt.includes("jaringan"))) return "O";
  if (txt.includes("dasar-dasar") && (txt.includes("agribisnis") || txt.includes("perikanan") || txt.includes("appl"))) return "P";
  if (txt.includes("dasar-dasar") && (txt.includes("perhotelan") || txt.includes("hotel") || txt.includes("phl"))) return "Q";
  if (txt.includes("dasar-dasar")) return "N";

  if (txt.includes("kendaraan ringan") || txt.includes("tkr")) return "R";
  if (txt.includes("komputer dan jaringan") || txt.includes("tkj")) return "S";
  if (txt.includes("perikanan") || txt.includes("appl")) return "T";
  if (txt.includes("perhotelan") || txt.includes("phl")) return "U";
  if (txt.includes("fisika")) return "V";
  if (txt.includes("biologi")) return "W";
  if (txt.includes("bimbingan") || txt.includes("konseling")) return "Y";
  if (txt.includes("praktek kerja") || txt.includes("pkl")) return "Z";
  return "R";
}

function selaraskanNamaMapelDenganConfig(rawNama) {
  const txt = (rawNama || "").trim();
  if (!txt || txt === "-") return txt || "-";

  const masterList = getMasterMapelListFromConfig();
  if (masterList.length === 0) return txt;

  const exact = masterList.find(m => m.nama.toLowerCase() === txt.toLowerCase());
  if (exact) return exact.nama;

  const kode = deteksiKodeMapelDariConfig(txt);
  const foundByKode = masterList.find(m => m.kode === kode);
  const lower = txt.toLowerCase();

  if (lower === "dasar-dasar program keahlian") {
    return foundByKode ? foundByKode.nama : txt;
  }

  if (
    lower.includes("agama islam") ||
    lower.includes("pancasila") ||
    lower.includes("bahasa indonesia") ||
    lower.includes("matematika") ||
    lower.includes("sejarah") ||
    lower.includes("bahasa inggris") ||
    lower.includes("seni") ||
    lower.includes("potensi daerah") ||
    lower.includes("jasmani") ||
    lower.includes("pjok") ||
    lower.includes("informatika") ||
    lower.includes("ipas") ||
    lower.includes("kreativitas") ||
    lower.includes("dasar-dasar") ||
    lower.includes("kendaraan ringan") ||
    lower.includes("komputer dan jaringan") ||
    lower.includes("perikanan") ||
    lower.includes("perhotelan") ||
    lower.includes("fisika") ||
    lower.includes("biologi") ||
    lower.includes("bimbingan") ||
    lower.includes("praktek kerja")
  ) {
    return foundByKode ? foundByKode.nama : txt;
  }

  return txt;
}

/* =========================================================================
   SINKRONISASI NILAI JP TUGAS TAMBAHAN & MULTI-MAPEL PER GURU
   ========================================================================= */

function syncTugasTambahanDenganConfig(g) {
  if (!g || !Array.isArray(g.tugas_tambahan) || typeof MASTER_TUGAS_TAMBAHAN === "undefined") return;
  g.tugas_tambahan.forEach(t => {
    const namaLower = (t.nama || "").trim().toLowerCase();
    const exactMatch = MASTER_TUGAS_TAMBAHAN.find(m => m.nama.toLowerCase() === namaLower);
    if (exactMatch) {
      t.nama = exactMatch.nama;
      t.jp = Number(exactMatch.jp);
      return;
    }
    if (namaLower.startsWith("wali kelas")) {
      t.jp = 2;
    } else if (namaLower.includes("plt. kepala sekolah")) {
      t.jp = 0;
    }
  });
}

function ensureGuruMapelRows(g) {
  if (!g) return [];
  syncTugasTambahanDenganConfig(g);

  if ((!Array.isArray(g.jp_mapel) || g.jp_mapel.length === 0) && g.jp_rombel && Array.isArray(g.jp_rombel._multi_mapel) && g.jp_rombel._multi_mapel.length > 0) {
    g.jp_mapel = g.jp_rombel._multi_mapel;
  }

  if (Array.isArray(g.jp_mapel) && g.jp_mapel.length > 0) {
    g.jp_mapel.forEach(m => {
      m.mapel = selaraskanNamaMapelDenganConfig(m.mapel);
    });
    g.mapel_diampu = g.jp_mapel.map(m => m.mapel).filter(Boolean);
    const mergedRombel = {};
    ROMBEL_KEYS.forEach(r => mergedRombel[r.key] = 0);
    g.jp_mapel.forEach(m => {
      ROMBEL_KEYS.forEach(r => {
        mergedRombel[r.key] += Number(m.jp_rombel?.[r.key] || 0);
      });
    });
    g.jp_rombel = mergedRombel;
    return g.jp_mapel;
  }

  const mapels = (g.mapel_diampu && g.mapel_diampu.length > 0)
    ? g.mapel_diampu.map(m => selaraskanNamaMapelDenganConfig(m))
    : ["-"];
  const cleanRombel = {};
  ROMBEL_KEYS.forEach(r => cleanRombel[r.key] = Number(g.jp_rombel?.[r.key] || 0));

  g.jp_mapel = mapels.map((mName, idx) => ({
    mapel: mName,
    jp_rombel: idx === 0 ? JSON.parse(JSON.stringify(cleanRombel)) : {}
  }));
  g.mapel_diampu = g.jp_mapel.map(m => m.mapel).filter(Boolean);
  return g.jp_mapel;
}

document.addEventListener("DOMContentLoaded", async () => {
  initTabs();
  initSelectTugasDropdown();
  ensureModalMapelPickerUI();
  injectAuditAlokasiMapelUI();
  injectKunciJadwalGuruUI();
  bindEvents();
  await loadInitialData();
});

function initTabs() {
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      const target = btn.dataset.tab;
      const pane = document.getElementById(target);
      if (pane) pane.classList.add("active");
      if (target === "tab-wakasek") renderWakasekCards();
      if (target === "tab-jadwal") renderJadwalHarianGrid();
      if (target === "tab-preview") renderPreview();
    });
  });
}

function initSelectTugasDropdown() {
  const sel = document.getElementById("selectTambahTugas");
  if (!sel || typeof MASTER_TUGAS_TAMBAHAN === "undefined") return;
  sel.innerHTML = `<option value="">-- Pilih Tugas Tambahan Standar --</option>` +
    MASTER_TUGAS_TAMBAHAN.map(t => `<option value="${t.nama}|${t.jp}">${t.nama} (${t.jp} JP)</option>`).join("");
}

/* =========================================================================
   DROPDOWN PEMILIH MAPEL DARI CONFIG.JS DI MODAL EDIT GURU
   ========================================================================= */

function ensureModalMapelPickerUI() {
  const editMapelEl = document.getElementById("editMapel");
  if (!editMapelEl) return;

  let pickerWrap = document.getElementById("mapelConfigPickerWrap");
  if (!pickerWrap) {
    pickerWrap = document.createElement("div");
    pickerWrap.id = "mapelConfigPickerWrap";
    pickerWrap.style.cssText = "display:flex; gap:6px; margin-bottom:6px;";
    pickerWrap.innerHTML = `
      <select id="selectMasterMapelConfig" class="form-control" style="flex:1;"></select>
      <button type="button" id="btnTambahMapelDariConfig" class="btn btn-outline btn-sm" style="white-space:nowrap;">+ Tambah Mapel</button>
    `;
    editMapelEl.parentNode.insertBefore(pickerWrap, editMapelEl);

    document.getElementById("btnTambahMapelDariConfig").addEventListener("click", () => {
      const sel = document.getElementById("selectMasterMapelConfig");
      const val = (sel?.value || "").trim();
      if (!val) return;
      const currentLines = editMapelEl.value
        .split("\n")
        .map(s => s.trim())
        .filter(s => s && s !== "-");
      if (!currentLines.includes(val)) {
        currentLines.push(val);
      }
      editMapelEl.value = currentLines.join("\n");
      sel.value = "";
    });
  }

  const selMapel = document.getElementById("selectMasterMapelConfig");
  if (selMapel) {
    const masterList = getMasterMapelListFromConfig();
    selMapel.innerHTML = `<option value="">-- Pilih Mata Pelajaran (dari config.js) --</option>` +
      masterList.map(m => `<option value="${m.nama}">[${m.kode}] ${m.nama}</option>`).join("");
  }
}

function bindEvents() {
  document.getElementById("btnCloneGenap")?.addEventListener("click", cloneGanjilToGenap);
  document.getElementById("btnSaveAll")?.addEventListener("click", saveToSupabase);
  document.getElementById("btnSyncMaster")?.addEventListener("click", syncFromMasterSupabase);
  document.getElementById("btnExportExcel")?.addEventListener("click", exportToExcel);
  document.getElementById("btnPrintSK")?.addEventListener("click", () => {
    const filterEl = document.getElementById("filterPrintBagian");
    if (filterEl) filterEl.value = "ALL";
    renderPreview();
    window.print();
  });

  document.getElementById("switchModeTugas")?.addEventListener("change", (e) => {
    appState.activeMode = e.target.value;
    if (appState.activeMode === "LAPANGAN" && (!appState.tugas_lapangan || appState.tugas_lapangan.length === 0)) {
      appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas));
    }
    renderMatrix();
  });

  document.getElementById("btnSalinSKKeLapangan")?.addEventListener("click", () => {
    if (!confirm("Salin seluruh data pembagian tugas dari Mode SK (Administrasi) ke Mode Lapangan?")) return;
    appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas));
    appState.tugas_lapangan.forEach((item, i) => {
      item.urutan = i + 1;
      item.kode_guru = i + 1;
    });
    appState.activeMode = "LAPANGAN";
    const sw = document.getElementById("switchModeTugas");
    if (sw) sw.value = "LAPANGAN";
    renderMatrix();
    alert("Data Mode SK berhasil disalin ke Mode Lapangan!");
  });

  document.getElementById("btnAutoGenerateJadwal")?.addEventListener("click", autoGenerateJadwalHarian);
  document.getElementById("btnPrintJadwalOnly")?.addEventListener("click", () => {
    if (!appState.jadwal_harian) autoGenerateJadwalHarian();
    const filterEl = document.getElementById("filterPrintBagian");
    if (filterEl) filterEl.value = "JADWAL";
    renderPreview();
    window.print();
  });

  document.getElementById("searchGuru")?.addEventListener("input", renderMatrix);
  document.getElementById("filterStatusBeban")?.addEventListener("change", renderMatrix);
  document.getElementById("filterPrintBagian")?.addEventListener("change", renderPreview);

  document.getElementById("btnTambahGuru")?.addEventListener("click", () => {
    const list = getActiveTugasList();
    list.push({
      urutan: list.length + 1,
      kode_guru: list.length + 1,
      status_aktif: "Aktif",
      nama_guru: "Guru Baru",
      nip: "",
      tugas_tambahan: [{ nama: "Guru Wali", jp: 2 }],
      mapel_diampu: [],
      jp_rombel: {},
      jp_mapel: [{ mapel: "-", jp_rombel: {} }],
      keterangan: ""
    });
    renderAll();
    openModalGuru(list.length - 1);
  });

  document.getElementById("btnAutoDistribusiWali")?.addEventListener("click", autoDistributeGuruWaliFromSupabase);
  document.getElementById("btnTambahGuruWali")?.addEventListener("click", openModalTambahGuruWali);
  document.getElementById("btnSyncRekapWali")?.addEventListener("click", () => syncGuruWaliToSupabase(false));

  document.getElementById("btnSyncWakasekDariTugas")?.addEventListener("click", () => syncWakasekFromMatriksTugas(false));
  document.getElementById("btnPrintSKWakasek")?.addEventListener("click", () => {
    const filterEl = document.getElementById("filterPrintBagian");
    if (filterEl) filterEl.value = "SK_WAKASEK";
    renderPreview();
    window.print();
  });

  ["inpTahunAjaran", "inpSemester", "inpNomorSK", "inpTanggalSK", "inpTanggalRapat", "inpKaldik", "inpKepsekJabatan", "inpKepsekNama", "inpKepsekNip"]
    .forEach(id => {
      document.getElementById(id)?.addEventListener("input", syncFormToDokumen);
    });

  document.getElementById("selectPeriode")?.addEventListener("change", async (e) => {
    const val = e.target.value;
    if (val === "LOCAL_GENAP") {
      loadDefaultGenapFromSeed();
    } else if (val === "LOCAL_GANJIL") {
      appState = {
        activeMode: "SK",
        dokumen: JSON.parse(JSON.stringify(SEED_GANJIL_2026.dokumen)),
        tugas: JSON.parse(JSON.stringify(SEED_GANJIL_2026.tugas)),
        tugas_lapangan: JSON.parse(JSON.stringify(SEED_GANJIL_2026.tugas)),
        guru_wali: JSON.parse(JSON.stringify(SEED_GANJIL_2026.guru_wali)),
        piket: JSON.parse(JSON.stringify(SEED_GANJIL_2026.piket)),
        sk_wakasek: appState.sk_wakasek,
        jadwal_harian: null,
        kunci_jadwal: getKunciJadwalList()
      };
      renderAll();
    } else {
      await loadPeriodFromSupabase(val);
    }
  });
}

async function loadInitialData() {
  const badge = document.getElementById("dbStatusBadge");
  const db = getDbClient();

  const cached = loadFromLocalCache();
  if (cached && cached.dokumen) {
    appState = cached;
    if (!Array.isArray(appState.kunci_jadwal)) appState.kunci_jadwal = getKunciJadwalList();
    renderAll();
  } else {
    loadDefaultGenapFromSeed();
  }

  if (!db) {
    if (badge) {
      badge.className = "badge badge-warn";
      badge.textContent = "Mode Offline (Cek config.js)";
    }
    populatePeriodDropdown([]);
    return;
  }

  if (badge) {
    badge.className = "badge badge-info";
    badge.textContent = "⏳ Menghubungkan Supabase...";
  }

  try {
    const { data, error } = await withTimeout(
      db.from("sk_dokumen").select("id, tahun_ajaran, semester, nomor_sk").order("created_at", { ascending: false }),
      6000
    );

    if (error) throw error;
    if (badge) {
      badge.className = "badge badge-ok";
      badge.textContent = "🟢 Terhubung Supabase";
    }
    allPeriods = data || [];
    populatePeriodDropdown(allPeriods);

    if (!cached && allPeriods.length > 0) {
      await loadPeriodFromSupabase(allPeriods[0].id);
    }
  } catch (err) {
    console.error("Detail error koneksi Supabase:", err);
    if (badge) {
      badge.className = "badge badge-warn";
      badge.textContent = "🟡 Lokal (" + (err.message || "Gagal Koneksi") + ")";
    }
    populatePeriodDropdown([]);
  }
}

function populatePeriodDropdown(list) {
  const sel = document.getElementById("selectPeriode");
  if (!sel) return;
  let opts = list.map(d => `<option value="${d.id}">[Cloud] ${d.semester} ${d.tahun_ajaran} (${d.nomor_sk})</option>`).join("");
  opts += `<option value="LOCAL_GENAP">[Template Siap Pakai] Genap 2026/2027 (Plt. Kepsek)</option>`;
  opts += `<option value="LOCAL_GANJIL">[Baseline] Ganjil 2026/2027 (SK 042)</option>`;
  sel.innerHTML = opts;
}

function transformGanjilToGenap(ganjilData) {
  const clone = JSON.parse(JSON.stringify(ganjilData));
  const dok = {
    tahun_ajaran: "2026/2027",
    semester: "Genap",
    nomor_sk: "421.5/001/SMKN.1-WKTB/I/2027",
    tanggal_sk: "2027-01-04",
    tanggal_rapat: "2027-01-02",
    nomor_kaldik: ganjilData.dokumen.nomor_kaldik || "352 Tahun 2026, tanggal 22 Juni 2026",
    kepsek_nama: SEKOLAH_CONFIG.plt_kepsek.nama,
    kepsek_nip: SEKOLAH_CONFIG.plt_kepsek.nip,
    kepsek_jabatan: SEKOLAH_CONFIG.plt_kepsek.jabatan,
    status: "Draft"
  };

  let tugasList = clone.tugas.filter(g => !g.nama_guru.toLowerCase().includes("nuddin majido"));

  tugasList.forEach((g, idx) => {
    g.urutan = idx + 1;
    g.status_aktif = "Aktif";
    g.kode_guru = idx + 1;

    if (g.nama_guru.toLowerCase().includes("abdul kaharuddin")) {
      g.tugas_tambahan = [{ nama: "Plt. Kepala Sekolah", jp: 0 }, { nama: "Guru Wali", jp: 2 }];
      g.keterangan = "Plt. Kepala Sekolah (Tetap mengajar 24 JP PAI)";
    }
    ensureGuruMapelRows(g);
  });

  clone.piket.forEach(p => {
    p.anggota = p.anggota.filter(a => !a.nama.toLowerCase().includes("nuddin majido"));
  });

  return {
    activeMode: "SK",
    dokumen: dok,
    tugas: tugasList,
    tugas_lapangan: JSON.parse(JSON.stringify(tugasList)),
    guru_wali: clone.guru_wali,
    piket: clone.piket,
    sk_wakasek: appState.sk_wakasek || null,
    jadwal_harian: null,
    kunci_jadwal: getKunciJadwalList()
  };
}

function loadDefaultGenapFromSeed() {
  appState = transformGanjilToGenap(SEED_GANJIL_2026);
  renderAll();
}

function cloneGanjilToGenap() {
  if (!confirm("Salin struktur Semester Ganjil 2026/2027 ke Semester Genap 2026/2027?")) return;
  appState = transformGanjilToGenap(SEED_GANJIL_2026);
  renderAll();
  alert("Berhasil! Data Semester Genap 2026/2027 siap diedit.");
}

async function loadPeriodFromSupabase(skId) {
  const db = getDbClient();
  if (!db) return;
  const badge = document.getElementById("dbStatusBadge");
  if (badge) badge.textContent = "⏳ Memuat Data SK...";

  try {
    const [resDok, resTugas, resWali, resPiket, resJadwal] = await withTimeout(
      Promise.all([
        db.from("sk_dokumen").select("*").eq("id", skId).single(),
        db.from("sk_pembagian_tugas").select("*").eq("sk_id", skId).order("urutan"),
        db.from("sk_guru_wali").select("*").eq("sk_id", skId).order("urutan"),
        db.from("sk_piket").select("*").eq("sk_id", skId).order("urutan_hari"),
        db.from("sk_jadwal_harian").select("*").eq("sk_id", skId).order("jam_ke")
      ]),
      6000
    );

    if (resDok.error) throw resDok.error;

    const allTugas = resTugas.data || [];
    allTugas.forEach(g => ensureGuruMapelRows(g));

    const tugasSK = allTugas.filter(t => (t.mode_data || "SK") === "SK");
    const tugasLap = allTugas.filter(t => t.mode_data === "LAPANGAN");

    tugasLap.forEach((g, idx) => {
      g.urutan = idx + 1;
      g.kode_guru = idx + 1;
    });

    let jadwalObj = null;
    if (resJadwal.data && resJadwal.data.length > 0) {
      jadwalObj = {};
      Object.keys(JADWAL_TEMPLATE_WAKTU).forEach(hari => {
        const dbRows = resJadwal.data.filter(r => r.hari === hari);
        jadwalObj[hari] = JADWAL_TEMPLATE_WAKTU[hari].map(tpl => {
          if (tpl.tipe === "NON_PBM") return { ...tpl };
          const found = dbRows.find(d => d.jam_ke === tpl.jam_ke);
          return { ...tpl, slots: found ? found.slots : {} };
        });
      });
    }

    appState = {
      activeMode: "SK",
      dokumen: resDok.data,
      tugas: tugasSK,
      tugas_lapangan: tugasLap.length > 0 ? tugasLap : JSON.parse(JSON.stringify(tugasSK)),
      guru_wali: resWali.data || [],
      piket: resPiket.data || [],
      sk_wakasek: appState.sk_wakasek || null,
      jadwal_harian: jadwalObj,
      kunci_jadwal: getKunciJadwalList()
    };
    renderAll();
    if (badge) {
      badge.className = "badge badge-ok";
      badge.textContent = "🟢 Terhubung Supabase";
    }
  } catch (err) {
    alert("Gagal memuat data dari Supabase: " + err.message);
  }
}

async function saveToSupabase() {
  const db = getDbClient();
  if (!db) {
    alert("Koneksi Supabase belum terpasang di config.js.");
    return;
  }

  syncFormToDokumen();
  const btn = document.getElementById("btnSaveAll");
  if (btn) {
    btn.disabled = true;
    btn.textContent = "Menyimpan...";
  }

  try {
    const dokPayload = {
      tahun_ajaran: appState.dokumen.tahun_ajaran,
      semester: appState.dokumen.semester,
      nomor_sk: appState.dokumen.nomor_sk,
      tanggal_sk: appState.dokumen.tanggal_sk,
      tanggal_rapat: appState.dokumen.tanggal_rapat,
      nomor_kaldik: appState.dokumen.nomor_kaldik,
      kepsek_nama: appState.dokumen.kepsek_nama,
      kepsek_nip: appState.dokumen.kepsek_nip,
      kepsek_jabatan: appState.dokumen.kepsek_jabatan,
      updated_at: new Date().toISOString()
    };

    const { data: savedDok, error: errDok } = await db
      .from("sk_dokumen")
      .upsert(dokPayload, { onConflict: "tahun_ajaran,semester" })
      .select()
      .single();

    if (errDok) throw errDok;
    const skId = savedDok.id;
    appState.dokumen.id = skId;

    await Promise.all([
      db.from("sk_pembagian_tugas").delete().eq("sk_id", skId),
      db.from("sk_guru_wali").delete().eq("sk_id", skId),
      db.from("sk_piket").delete().eq("sk_id", skId),
      db.from("sk_jadwal_harian").delete().eq("sk_id", skId)
    ]);

    const mapTugasRow = (g, idx, mode) => {
      ensureGuruMapelRows(g);
      g.urutan = idx + 1;
      g.kode_guru = idx + 1;
      return {
        sk_id: skId,
        mode_data: mode,
        urutan: idx + 1,
        kode_guru: idx + 1,
        status_aktif: g.status_aktif || "Aktif",
        nama_guru: g.nama_guru,
        nip: g.nip || "",
        tugas_tambahan: g.tugas_tambahan || [],
        mapel_diampu: g.mapel_diampu || [],
        jp_rombel: { ...(g.jp_rombel || {}), _multi_mapel: g.jp_mapel || [] },
        keterangan: g.keterangan || ""
      };
    };

    const tugasRows = [
      ...appState.tugas.map((g, idx) => mapTugasRow(g, idx, "SK")),
      ...(appState.tugas_lapangan || []).map((g, idx) => mapTugasRow(g, idx, "LAPANGAN"))
    ];

    const waliRows = appState.guru_wali.map((w, idx) => ({
      sk_id: skId,
      urutan: idx + 1,
      nama_guru: w.nama_guru,
      siswa_binaan: w.siswa_binaan || []
    }));

    const piketRows = appState.piket.map((p, idx) => ({
      sk_id: skId,
      urutan_hari: idx + 1,
      hari: p.hari,
      anggota: p.anggota || []
    }));

    const jadwalRows = [];
    if (appState.jadwal_harian) {
      Object.keys(appState.jadwal_harian).forEach(hari => {
        appState.jadwal_harian[hari].forEach(row => {
          if (row.tipe === "PBM") {
            jadwalRows.push({
              sk_id: skId,
              hari: hari,
              jam_ke: row.jam_ke,
              waktu: row.waktu,
              slots: row.slots || {}
            });
          }
        });
      });
    }

    const promises = [
      db.from("sk_pembagian_tugas").insert(tugasRows),
      db.from("sk_guru_wali").insert(waliRows),
      db.from("sk_piket").insert(piketRows)
    ];
    if (jadwalRows.length > 0) {
      promises.push(db.from("sk_jadwal_harian").insert(jadwalRows));
    }

    const results = await Promise.all(promises);
    const firstErr = results.find(r => r.error);
    if (firstErr) throw firstErr.error;

    await syncGuruWaliToSupabase(true);

    saveToLocalCache();
    alert("Berhasil menyimpan SK Pembagian Tugas, Guru Wali & Jadwal Harian ke Supabase!");
    await loadInitialData();
  } catch (err) {
    alert("Gagal menyimpan ke Supabase: " + err.message);
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = "💾 Simpan ke Supabase";
    }
  }
}

async function syncFromMasterSupabase() {
  const db = getDbClient();
  if (!db) return alert("Supabase belum terhubung.");
  try {
    const { data: gurus, error } = await db.from("guru").select("*");
    if (error) throw error;
    if (!gurus || gurus.length === 0) return alert("Tabel master guru kosong.");

    let added = 0;
    const list = getActiveTugasList();
    gurus.forEach(mg => {
      const nama = mg.nama_guru || mg.nama || "";
      if (!nama || nama.toLowerCase().includes("nuddin majido")) return;
      const exists = list.some(t => t.nama_guru.toLowerCase().includes(nama.split(",")[0].toLowerCase()));
      if (!exists) {
        const mapelSelaras = mg.mapel ? selaraskanNamaMapelDenganConfig(mg.mapel) : "-";
        const mapelInit = mg.mapel ? [mapelSelaras] : [];
        list.push({
          urutan: list.length + 1,
          kode_guru: list.length + 1,
          status_aktif: "Aktif",
          nama_guru: nama,
          nip: mg.nip || "",
          tugas_tambahan: [{ nama: "Guru Wali", jp: 2 }],
          mapel_diampu: mapelInit,
          jp_rombel: {},
          jp_mapel: [{ mapel: mapelSelaras, jp_rombel: {} }],
          keterangan: "Sinkron Master Guru"
        });
        added++;
      }
    });
    renderAll();
    alert(`Sinkronisasi selesai. ${added} GTK baru ditambahkan dari tabel master guru.`);
  } catch (err) {
    alert("Gagal membaca tabel guru: " + err.message);
  }
}

async function autoDistributeGuruWaliFromSupabase() {
  try {
    const siswaList = await ambilSemuaSiswaDariSupabase();
    if (!siswaList || siswaList.length === 0) return alert("Data siswa tidak ditemukan di Supabase.");

    const guruEligible = appState.tugas.filter(g => g.status_aktif !== "Pensiun");
    const buckets = guruEligible.map((g, idx) => ({ urutan: idx + 1, nama_guru: g.nama_guru, siswa_binaan: [] }));

    siswaList.forEach((s, i) => {
      const target = buckets[i % buckets.length];
      target.siswa_binaan.push({
        nama: s.nama,
        jk: s.jk,
        rombel: s.rombel
      });
    });

    appState.guru_wali = buckets;
    renderGuruWali();
    alert(`Berhasil membagi ${siswaList.length} siswa secara merata ke ${buckets.length} Guru Wali!`);
  } catch (err) {
    alert("Gagal menarik data siswa: " + err.message);
  }
}

function syncFormToDokumen() {
  appState.dokumen.tahun_ajaran = document.getElementById("inpTahunAjaran").value;
  appState.dokumen.semester = document.getElementById("inpSemester").value;
  appState.dokumen.nomor_sk = document.getElementById("inpNomorSK").value;
  appState.dokumen.tanggal_sk = document.getElementById("inpTanggalSK").value;
  appState.dokumen.tanggal_rapat = document.getElementById("inpTanggalRapat").value;
  appState.dokumen.nomor_kaldik = document.getElementById("inpKaldik").value;
  appState.dokumen.kepsek_jabatan = document.getElementById("inpKepsekJabatan").value;
  appState.dokumen.kepsek_nama = document.getElementById("inpKepsekNama").value;
  appState.dokumen.kepsek_nip = document.getElementById("inpKepsekNip").value;
  saveToLocalCache();
  updateKPI();
}

function renderAll() {
  const dok = appState.dokumen;
  if (!dok) return;
  document.getElementById("inpTahunAjaran").value = dok.tahun_ajaran || "2026/2027";
  document.getElementById("inpSemester").value = dok.semester || "Genap";
  document.getElementById("inpNomorSK").value = dok.nomor_sk || "";
  document.getElementById("inpTanggalSK").value = dok.tanggal_sk || "";
  document.getElementById("inpTanggalRapat").value = dok.tanggal_rapat || "";
  document.getElementById("inpKaldik").value = dok.nomor_kaldik || "";
  document.getElementById("inpKepsekJabatan").value = dok.kepsek_jabatan || "";
  document.getElementById("inpKepsekNama").value = dok.kepsek_nama || "";
  document.getElementById("inpKepsekNip").value = dok.kepsek_nip || "";

  initSelectTugasDropdown();
  ensureModalMapelPickerUI();
  initWakasekDefault();
  renderMatrix();
  renderGuruWali();
  renderPiket();
  renderWakasekCards();
  renderKunciJadwalPanel();
  if (appState.jadwal_harian) renderJadwalHarianGrid();
  updateKPI();
  saveToLocalCache();
}

function getTugasLapanganList() {
  if (!appState.tugas_lapangan || appState.tugas_lapangan.length === 0) {
    appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas || []));
  }
  appState.tugas_lapangan.forEach((item, i) => {
    item.urutan = i + 1;
    item.kode_guru = i + 1;
  });
  return appState.tugas_lapangan;
}

function getActiveTugasList() {
  if (appState.activeMode === "LAPANGAN") {
    return getTugasLapanganList();
  }
  return appState.tugas;
}

function moveGuruOrder(idx, arah) {
  const list = getActiveTugasList();
  const targetIdx = idx + arah;
  if (targetIdx < 0 || targetIdx >= list.length) return;

  const oldCodeToName = new Map();
  if (appState.activeMode === "LAPANGAN") {
    list.forEach((item, i) => {
      oldCodeToName.set(item.kode_guru || (i + 1), normalisasiNamaPembanding(item.nama_guru));
    });
  }

  const temp = list[idx];
  list[idx] = list[targetIdx];
  list[targetIdx] = temp;

  list.forEach((item, i) => {
    item.urutan = i + 1;
    item.kode_guru = i + 1;
  });

  if (appState.activeMode === "LAPANGAN" && appState.jadwal_harian) {
    const newNameToCode = new Map();
    list.forEach((item, i) => {
      newNameToCode.set(normalisasiNamaPembanding(item.nama_guru), i + 1);
    });

    Object.keys(appState.jadwal_harian).forEach(hari => {
      appState.jadwal_harian[hari].forEach(row => {
        if (row.tipe === "PBM" && row.slots) {
          ROMBEL_KEYS.forEach(r => {
            (row.slots[r.key] || []).forEach(slotItem => {
              const ownerName = oldCodeToName.get(slotItem.kode_guru);
              if (ownerName && newNameToCode.has(ownerName)) {
                slotItem.kode_guru = newNameToCode.get(ownerName);
              }
            });
          });
        }
      });
    });
    renderJadwalHarianGrid();
  }

  renderMatrix();
  renderKunciJadwalPanel();
}

function toggleStatusPensiun(idx) {
  const list = getActiveTugasList();
  const g = list[idx];
  const isPensiun = g.status_aktif === "Pensiun";
  g.status_aktif = isPensiun ? "Aktif" : "Pensiun";
  g.keterangan = !isPensiun ? "PENSIUN SEMESTER GENAP — Slot JP perlu dialihkan" : "";
  renderMatrix();
  renderKunciJadwalPanel();
}

function renderMatrix() {
  const tbody = document.getElementById("matrixBody");
  const tfoot = document.getElementById("matrixFoot");
  if (!tbody || !tfoot) return;

  const keyword = (document.getElementById("searchGuru")?.value || "").toLowerCase();
  const filterStatus = document.getElementById("filterStatusBeban")?.value || "ALL";
  const activeList = getActiveTugasList();

  const rombelSums = {};
  ROMBEL_KEYS.forEach(r => rombelSums[r.key] = 0);
  let totalIntra = 0, totalTgs = 0, totalBbn = 0;

  activeList.forEach((g, idx) => {
    g.urutan = idx + 1;
    g.kode_guru = idx + 1;
    ensureGuruMapelRows(g);
    if (g.status_aktif === "Pensiun") return;
    ROMBEL_KEYS.forEach(r => rombelSums[r.key] += Number(g.jp_rombel?.[r.key] || 0));
  });

  const rows = activeList.map((g, idx) => {
    const mapelRows = ensureGuruMapelRows(g);
    const isPensiun = g.status_aktif === "Pensiun";
    const sumIntra = isPensiun ? 0 : ROMBEL_KEYS.reduce((acc, r) => acc + Number(g.jp_rombel?.[r.key] || 0), 0);
    const sumTgs = isPensiun ? 0 : (g.tugas_tambahan || []).reduce((acc, t) => acc + Number(t.jp || 0), 0);
    const bbn = sumIntra + sumTgs;
    totalIntra += sumIntra;
    totalTgs += sumTgs;
    totalBbn += bbn;

    const matchText = g.nama_guru.toLowerCase().includes(keyword) ||
      mapelRows.map(m => m.mapel).join(" ").toLowerCase().includes(keyword);
    if (!matchText) return "";
    if (filterStatus === "KURANG" && (bbn >= 24 || isPensiun)) return "";
    if (filterStatus === "LEBIH" && (bbn <= 40 || isPensiun)) return "";
    if (filterStatus === "PENSIUN" && !isPensiun) return "";

    const rowSpan = mapelRows.length;
    const rowClass = isPensiun ? "row-warning" : (bbn < 24 || bbn > 40 ? "row-redistribusi" : "");
    const strikeStyle = isPensiun ? "opacity:0.65; text-decoration:line-through;" : "";

    const badgeBbn = isPensiun
      ? `<span class="badge badge-danger">PENSIUN</span>`
      : (bbn < 24 ? `<span class="badge badge-danger">${bbn} JP</span>`
        : (bbn > 40 ? `<span class="badge badge-warn">${bbn} JP</span>` : `<span class="badge badge-ok">${bbn} JP</span>`));

    const tgsHtml = (g.tugas_tambahan || []).map((t, i) => `<div>${i + 1}. ${t.nama} <strong>(${t.jp})</strong></div>`).join("");

    return mapelRows.map((mObj, mIdx) => {
      const subSumIntra = isPensiun ? 0 : ROMBEL_KEYS.reduce((acc, r) => acc + Number(mObj.jp_rombel?.[r.key] || 0), 0);

      const rombelInputs = ROMBEL_KEYS.map(r => {
        const val = Number(mObj.jp_rombel?.[r.key] || 0);
        return `<td class="cell-center">
          <input type="number" min="0" max="40" ${isPensiun ? "disabled" : ""}
            class="jp-input ${val > 0 && !isPensiun ? "jp-nonzero" : ""}"
            value="${val || ""}"
            onchange="updateCellJP(${idx}, ${mIdx}, '${r.key}', this.value)" />
        </td>`;
      }).join("");

      const sharedLeftCells = mIdx === 0 ? `
        <td rowspan="${rowSpan}" class="cell-center">
          <strong>${idx + 1}</strong><br/>
          <small class="text-muted">[K:${idx + 1}]</small>
        </td>
        <td rowspan="${rowSpan}">
          <strong>${g.nama_guru}</strong>
          ${g.nip ? `<br/><small class="text-muted">${g.nip}</small>` : ""}
        </td>
        <td rowspan="${rowSpan}">${tgsHtml || "-"}</td>
      ` : "";

      const sharedRightCells = mIdx === 0 ? `
        <td rowspan="${rowSpan}" class="cell-center cell-bold">${sumTgs}</td>
        <td rowspan="${rowSpan}" class="cell-center">${badgeBbn}</td>
        <td rowspan="${rowSpan}"><small>${g.keterangan || ""}</small></td>
        <td rowspan="${rowSpan}" class="cell-center" style="text-decoration:none; white-space:nowrap;">
          <div style="display:flex; gap:2px; justify-content:center; margin-bottom:3px;">
            <button class="btn btn-outline btn-sm" onclick="moveGuruOrder(${idx}, -1)" ${idx === 0 ? "disabled style='opacity:0.35; cursor:not-allowed;'" : ""} title="Geser Urutan Naik">↑</button>
            <button class="btn btn-outline btn-sm" onclick="moveGuruOrder(${idx}, 1)" ${idx === activeList.length - 1 ? "disabled style='opacity:0.35; cursor:not-allowed;'" : ""} title="Geser Urutan Turun">↓</button>
          </div>
          <div style="display:flex; gap:2px; justify-content:center;">
            <button class="btn btn-outline btn-sm" onclick="openModalGuru(${idx})" title="Edit Mapel & Tugas">✏️</button>
            <button class="btn btn-outline btn-sm" onclick="bukaKunciJadwalUntukGuru(${idx})" ${isPensiun ? "disabled" : ""} title="Atur / Kunci Hari & Jam Mengajar Guru Ini">📌</button>
            <button class="btn ${isPensiun ? "btn-success" : "btn-danger"} btn-sm" onclick="toggleStatusPensiun(${idx})" title="Tandai Guru Pensiun / Aktif">
              ${isPensiun ? "↩️" : "🏖️"}
            </button>
          </div>
        </td>
      ` : "";

      return `
        <tr class="${rowClass}" style="${strikeStyle}">
          ${sharedLeftCells}
          <td>${rowSpan > 1 ? `<strong>${mIdx + 1}.</strong> ` : ""}${mObj.mapel || "-"}</td>
          ${rombelInputs}
          <td class="cell-center cell-bold" title="Jumlah Jam Mapel Ini">${subSumIntra}</td>
          ${sharedRightCells}
        </tr>
      `;
    }).join("");
  }).join("");

  tbody.innerHTML = rows;

  const footCells = ROMBEL_KEYS.map(r => {
    const v = rombelSums[r.key];
    const cls = v === 50 ? "rombel-ok" : "rombel-diff";
    return `<td class="${cls}" title="Target: 50 JP">${v}</td>`;
  }).join("");

  tfoot.innerHTML = `
    <tr>
      <td colspan="4">TOTAL JAM PER MINGGU [${appState.activeMode}] (Target 50 JP / Rombel)</td>
      ${footCells}
      <td>${totalIntra}</td>
      <td>${totalTgs}</td>
      <td>${totalBbn}</td>
      <td colspan="2"></td>
    </tr>
  `;
  saveToLocalCache();
  updateKPI();
  renderAuditAlokasiMapel();
}

function updateCellJP(guruIdx, mapelIdx, rombelKey, rawVal) {
  const val = Math.max(0, parseInt(rawVal, 10) || 0);
  const list = getActiveTugasList();
  const guru = list[guruIdx];
  ensureGuruMapelRows(guru);
  if (!guru.jp_mapel[mapelIdx].jp_rombel) guru.jp_mapel[mapelIdx].jp_rombel = {};
  guru.jp_mapel[mapelIdx].jp_rombel[rombelKey] = val;
  ensureGuruMapelRows(guru);
  renderMatrix();
}

function updateKPI() {
  const activeList = getActiveTugasList().filter(g => g.status_aktif !== "Pensiun");
  const totalGuru = activeList.length;
  let totalIntra = 0, validCount = 0, kurangCount = 0;

  const rombelSums = {};
  ROMBEL_KEYS.forEach(r => rombelSums[r.key] = 0);

  activeList.forEach(g => {
    ensureGuruMapelRows(g);
    const intra = ROMBEL_KEYS.reduce((a, r) => {
      const v = Number(g.jp_rombel?.[r.key] || 0);
      rombelSums[r.key] += v;
      return a + v;
    }, 0);
    const tgs = (g.tugas_tambahan || []).reduce((a, t) => a + Number(t.jp || 0), 0);
    const bbn = intra + tgs;
    totalIntra += intra;
    if (bbn >= 24 && bbn <= 40) validCount++;
    if (bbn < 24) kurangCount++;
  });

  const pasRombel = ROMBEL_KEYS.filter(r => rombelSums[r.key] === 50).length;

  document.getElementById("kpiTotalGuru").textContent = `${totalGuru} GTK Aktif`;
  document.getElementById("kpiKepsekInfo").textContent = `${appState.dokumen.kepsek_jabatan}: ${appState.dokumen.kepsek_nama}`;
  document.getElementById("kpiTotalJP").textContent = `${totalIntra} JP`;
  document.getElementById("kpiValidBeban").textContent = `${validCount} / ${totalGuru} Valid`;
  document.getElementById("kpiAlertBeban").textContent = kurangCount > 0 ? `${kurangCount} guru < 24 JP` : "Semua memenuhi ≥ 24 JP";
  document.getElementById("kpiValidRombel").textContent = `${pasRombel} / 12 Rombel Pas`;
}

/* MODAL EDIT GURU */
function openModalGuru(idx) {
  const g = getActiveTugasList()[idx];
  ensureGuruMapelRows(g);
  initSelectTugasDropdown();
  ensureModalMapelPickerUI();

  document.getElementById("editIndex").value = idx;
  document.getElementById("editNama").value = g.nama_guru;
  document.getElementById("editNip").value = g.nip || "";
  document.getElementById("editMapel").value = (g.mapel_diampu || []).filter(m => m && m !== "-").join("\n");
  document.getElementById("editKet").value = g.keterangan || "";
  document.getElementById("customTugasNama").value = "";
  document.getElementById("selectTambahTugas").value = "";
  const selMapel = document.getElementById("selectMasterMapelConfig");
  if (selMapel) selMapel.value = "";

  modalTempTugas = JSON.parse(JSON.stringify(g.tugas_tambahan || []));
  renderModalTugasTags();
  document.getElementById("modalEditGuru").classList.remove("hidden");
}

function closeModalGuru() {
  document.getElementById("modalEditGuru").classList.add("hidden");
}

function renderModalTugasTags() {
  const box = document.getElementById("listTugasTambahanEdit");
  box.innerHTML = modalTempTugas.map((t, i) => `
    <span class="tag-chip">${t.nama} (${t.jp} JP) <button type="button" onclick="removeTugasTambahanItem(${i})">&times;</button></span>
  `).join("");
}

function addTugasTambahanItem() {
  const selVal = document.getElementById("selectTambahTugas").value;
  const customNama = document.getElementById("customTugasNama").value.trim();
  const customJP = parseInt(document.getElementById("customTugasJP").value, 10);

  if (customNama) {
    modalTempTugas.push({ nama: customNama, jp: isNaN(customJP) ? 0 : customJP });
    document.getElementById("customTugasNama").value = "";
  } else if (selVal) {
    const [nama, jp] = selVal.split("|");
    modalTempTugas.push({ nama, jp: parseInt(jp, 10) || 0 });
    document.getElementById("selectTambahTugas").value = "";
  }
  renderModalTugasTags();
}

function removeTugasTambahanItem(i) {
  modalTempTugas.splice(i, 1);
  renderModalTugasTags();
}

function saveModalGuru() {
  const pendingSelect = document.getElementById("selectTambahTugas")?.value;
  const pendingCustom = document.getElementById("customTugasNama")?.value.trim();
  if (pendingSelect || pendingCustom) {
    addTugasTambahanItem();
  }

  const pendingMapel = document.getElementById("selectMasterMapelConfig")?.value.trim();
  const editMapelEl = document.getElementById("editMapel");
  if (pendingMapel && editMapelEl) {
    const lines = editMapelEl.value.split("\n").map(s => s.trim()).filter(s => s && s !== "-");
    if (!lines.includes(pendingMapel)) lines.push(pendingMapel);
    editMapelEl.value = lines.join("\n");
  }

  const idx = parseInt(document.getElementById("editIndex").value, 10);
  const g = getActiveTugasList()[idx];
  ensureGuruMapelRows(g);

  g.nama_guru = document.getElementById("editNama").value.trim();
  g.nip = document.getElementById("editNip").value.trim();

  const newMapels = editMapelEl.value
    .split("\n")
    .map(s => selaraskanNamaMapelDenganConfig(s))
    .filter(s => s && s !== "-");

  const finalMapels = newMapels.length > 0 ? newMapels : ["-"];
  g.jp_mapel = finalMapels.map((mName, mIdx) => ({
    mapel: mName,
    jp_rombel: g.jp_mapel[mIdx] ? g.jp_mapel[mIdx].jp_rombel : {}
  }));

  g.tugas_tambahan = JSON.parse(JSON.stringify(modalTempTugas));
  g.keterangan = document.getElementById("editKet").value.trim();
  ensureGuruMapelRows(g);

  saveToLocalCache();
  closeModalGuru();
  renderAll();
}

function deleteGuruRow() {
  const idx = parseInt(document.getElementById("editIndex").value, 10);
  const list = getActiveTugasList();
  if (!confirm(`Hapus ${list[idx].nama_guru} dari pembagian tugas?`)) return;
  list.splice(idx, 1);
  list.forEach((item, i) => {
    item.urutan = i + 1;
    item.kode_guru = i + 1;
  });
  closeModalGuru();
  renderAll();
}

/* =========================================================================
   MANAJEMEN GURU WALI (LAMPIRAN III)
   ========================================================================= */

function renderGuruWali() {
  const wrap = document.getElementById("waliContainer");
  if (!wrap) return;

  wrap.innerHTML = appState.guru_wali.map((gw, gIdx) => {
    const listSiswa = gw.siswa_binaan || [];
    const items = listSiswa.map((s, sIdx) => `
      <li>
        <span>${sIdx + 1}. <strong>${s.nama}</strong> (${s.jk}) — <em>${s.rombel}</em></span>
        <button class="btn btn-danger btn-sm" onclick="removeSiswaWali(${gIdx}, ${sIdx})" title="Hapus siswa dari binaan">&times;</button>
      </li>
    `).join("");

    return `
      <div class="sub-card">
        <div class="sub-card-head">
          <div>
            <strong>${gIdx + 1}. ${gw.nama_guru}</strong>
            <span class="badge badge-info" style="margin-left:4px;">${listSiswa.length} Siswa</span>
          </div>
          <div style="display:flex; gap:4px;">
            <button class="btn btn-outline btn-sm" onclick="openModalTambahSiswaWali(${gIdx})">+ Siswa</button>
            <button class="btn btn-danger btn-sm" onclick="removeKelompokGuruWali(${gIdx})" title="Hapus Guru Wali ini">🗑️</button>
          </div>
        </div>
        <ul class="mini-list">${items || "<li><small class='text-muted'>Belum ada siswa binaan</small></li>"}</ul>
      </div>
    `;
  }).join("");

  saveToLocalCache();
}

function removeKelompokGuruWali(gIdx) {
  const target = appState.guru_wali[gIdx];
  const jmlSiswa = (target.siswa_binaan || []).length;
  const pesan = jmlSiswa > 0
    ? `Hapus "${target.nama_guru}" dari daftar Guru Wali?\n\n(${jmlSiswa} siswa binaannya akan otomatis kembali tersedia untuk dipilih ke Guru Wali lain).`
    : `Hapus "${target.nama_guru}" dari daftar Guru Wali?`;

  if (!confirm(pesan)) return;
  appState.guru_wali.splice(gIdx, 1);
  appState.guru_wali.forEach((gw, i) => gw.urutan = i + 1);
  renderGuruWali();
}

async function openModalTambahGuruWali() {
  const sel = document.getElementById("selectGuruWaliBaru");
  const inpManual = document.getElementById("inputManualGuruWali");
  inpManual.value = "";

  const sudahWaliSet = new Set(
    appState.guru_wali.map(gw => normalisasiNamaPembanding(gw.nama_guru))
  );

  const kandidatMap = new Map();
  (appState.tugas || []).forEach(g => {
    if (g.status_aktif === "Pensiun") return;
    const key = normalisasiNamaPembanding(g.nama_guru);
    if (!sudahWaliSet.has(key) && !kandidatMap.has(key)) {
      kandidatMap.set(key, g.nama_guru);
    }
  });

  const db = getDbClient();
  if (db) {
    try {
      const { data: masterGurus } = await db.from("guru").select("nama_guru, nama");
      (masterGurus || []).forEach(mg => {
        const nama = mg.nama_guru || mg.nama || "";
        if (!nama || nama.toLowerCase().includes("nuddin majido")) return;
        const key = normalisasiNamaPembanding(nama);
        if (!sudahWaliSet.has(key) && !kandidatMap.has(key)) {
          kandidatMap.set(key, nama);
        }
      });
    } catch (e) {
      console.warn("Skip lookup master guru:", e.message);
    }
  }

  const kandidatList = Array.from(kandidatMap.values());
  if (kandidatList.length === 0) {
    sel.innerHTML = `<option value="">-- Semua GTK aktif sudah terdaftar sebagai Guru Wali --</option>`;
  } else {
    sel.innerHTML = `<option value="">-- Pilih Guru (${kandidatList.length} GTK belum memiliki kelompok) --</option>` +
      kandidatList.map(nama => `<option value="${nama}">${nama}</option>`).join("");
  }

  document.getElementById("modalTambahGuruWali").classList.remove("hidden");
}

function closeModalTambahGuruWali() {
  document.getElementById("modalTambahGuruWali").classList.add("hidden");
}

function confirmTambahGuruWali() {
  const dariSelect = document.getElementById("selectGuruWaliBaru").value.trim();
  const dariManual = document.getElementById("inputManualGuruWali").value.trim();
  const namaFinal = dariManual || dariSelect;

  if (!namaFinal) {
    alert("Silakan pilih nama guru dari daftar atau ketik nama guru baru.");
    return;
  }

  const keyBaru = normalisasiNamaPembanding(namaFinal);
  const sudahAda = appState.guru_wali.some(gw => normalisasiNamaPembanding(gw.nama_guru) === keyBaru);
  if (sudahAda) {
    alert(`"${namaFinal}" sudah terdaftar sebagai Guru Wali!`);
    return;
  }

  appState.guru_wali.push({
    urutan: appState.guru_wali.length + 1,
    nama_guru: namaFinal,
    siswa_binaan: []
  });

  closeModalTambahGuruWali();
  renderGuruWali();
}

async function ambilSemuaSiswaDariSupabase() {
  const db = getDbClient();
  if (!db) throw new Error("Koneksi Supabase belum aktif.");

  let { data, error } = await db.from("siswa").select("*").limit(2000);

  if (error || !data || data.length === 0) {
    const resDapodik = await db.from("dapodik_siswa").select("*").limit(2000);
    if (!resDapodik.error && resDapodik.data && resDapodik.data.length > 0) {
      data = resDapodik.data;
      error = null;
    }
  }

  if (error) throw error;
  if (!data || data.length === 0) return [];

  const hasil = data.map(s => ({
    nama: (s.nama_siswa || s.nama || s.nama_lengkap || "").trim(),
    jk: (s.jenis_kelamin || s.jk || "L").toString().trim().toUpperCase().charAt(0) || "L",
    rombel: (s.kelas || s.rombel || s.nama_rombel || "-").toString().trim()
  })).filter(s => s.nama);

  hasil.sort((a, b) => a.rombel.localeCompare(b.rombel) || a.nama.localeCompare(b.nama));
  return hasil;
}

async function openModalTambahSiswaWali(gIdx) {
  const gw = appState.guru_wali[gIdx];
  document.getElementById("targetGuruWaliIdx").value = gIdx;
  document.getElementById("modalSiswaWaliTitle").textContent = `Tambah Siswa Binaan — ${gw.nama_guru}`;
  document.getElementById("searchSiswaBelumWali").value = "";
  document.getElementById("manualSiswaNama").value = "";
  document.getElementById("manualSiswaRombel").value = "";
  document.getElementById("countSiswaDipilih").textContent = "0 siswa dipilih";

  const box = document.getElementById("listSiswaBelumWaliBox");
  const info = document.getElementById("infoJumlahSiswaTersedia");
  info.textContent = "";
  box.innerHTML = "<div style='padding:14px; text-align:center;'>⏳ Mengambil data siswa dari Supabase...</div>";
  document.getElementById("modalTambahSiswaWali").classList.remove("hidden");

  if (!cacheMasterSiswaSupabase || cacheMasterSiswaSupabase.length === 0) {
    try {
      cacheMasterSiswaSupabase = await ambilSemuaSiswaDariSupabase();
    } catch (e) {
      box.innerHTML = `<div style="padding:12px; color:#b91c1c; background:#fef2f2; border-radius:6px;">
        <strong>Gagal memuat tabel siswa:</strong> ${e.message}<br/>
        <small>Pastikan tabel <code>siswa</code> memiliki policy SELECT aktif atau gunakan input manual di bawah.</small>
      </div>`;
      return;
    }
  }

  if (cacheMasterSiswaSupabase.length === 0) {
    box.innerHTML = `<div style="padding:14px; text-align:center; color:#b45309;">
      Data siswa di tabel <code>siswa</code> Supabase masih kosong (0 baris).
    </div>`;
    return;
  }

  const siswaSudahPunyaWali = new Set();
  appState.guru_wali.forEach(itemGw => {
    (itemGw.siswa_binaan || []).forEach(sb => {
      siswaSudahPunyaWali.add(`${normalisasiNamaPembanding(sb.nama)}|${(sb.rombel || "").toLowerCase()}`);
    });
  });

  filteredSiswaTersedia = cacheMasterSiswaSupabase.filter(s => {
    const kunci = `${normalisasiNamaPembanding(s.nama)}|${(s.rombel || "").toLowerCase()}`;
    return !siswaSudahPunyaWali.has(kunci);
  });

  const rombelUnik = [...new Set(filteredSiswaTersedia.map(s => s.rombel))].sort();
  const selRombel = document.getElementById("filterRombelSiswaBelumWali");
  selRombel.innerHTML = `<option value="ALL">Semua Kelas (${filteredSiswaTersedia.length})</option>` +
    rombelUnik.map(r => `<option value="${r}">${r}</option>`).join("");

  filterDaftarSiswaBelumWali();
}

function filterDaftarSiswaBelumWali() {
  const kw = document.getElementById("searchSiswaBelumWali").value.toLowerCase();
  const rombelFilter = document.getElementById("filterRombelSiswaBelumWali").value;
  const box = document.getElementById("listSiswaBelumWaliBox");
  const info = document.getElementById("infoJumlahSiswaTersedia");

  const hasil = filteredSiswaTersedia.filter(s => {
    const matchNama = s.nama.toLowerCase().includes(kw) || s.rombel.toLowerCase().includes(kw);
    const matchRombel = rombelFilter === "ALL" || s.rombel === rombelFilter;
    return matchNama && matchRombel;
  });

  info.textContent = `Menampilkan ${hasil.length} siswa yang belum memiliki Guru Wali:`;

  if (hasil.length === 0) {
    box.innerHTML = `<div style="padding:14px; text-align:center; color:#64748b;">
      Tidak ada siswa tersisa pada filter ini (semua siswa sudah mendapat Guru Wali atau gunakan input manual di bawah).
    </div>`;
    return;
  }

  box.innerHTML = hasil.map(s => `
    <label style="display:flex; align-items:center; justify-content:space-between; padding:6px 8px; border-bottom:1px solid #f1f5f9; cursor:pointer;">
      <span style="display:flex; align-items:center; gap:8px;">
        <input type="checkbox" class="chk-siswa-wali"
               data-nama="${s.nama.replace(/"/g, "&quot;")}"
               data-jk="${s.jk}"
               data-rombel="${s.rombel.replace(/"/g, "&quot;")}"
               onchange="updateCountSiswaDipilih()" />
        <span><strong>${s.nama}</strong> (${s.jk})</span>
      </span>
      <span class="badge badge-info">${s.rombel}</span>
    </label>
  `).join("");
}

function updateCountSiswaDipilih() {
  const jml = document.querySelectorAll(".chk-siswa-wali:checked").length;
  document.getElementById("countSiswaDipilih").textContent = `${jml} siswa dipilih`;
}

function closeModalTambahSiswaWali() {
  document.getElementById("modalTambahSiswaWali").classList.add("hidden");
}

function confirmTambahSiswaTerpilih() {
  const gIdx = parseInt(document.getElementById("targetGuruWaliIdx").value, 10);
  const checked = document.querySelectorAll(".chk-siswa-wali:checked");

  if (checked.length === 0) {
    alert("Centang minimal satu siswa terlebih dahulu.");
    return;
  }

  checked.forEach(chk => {
    appState.guru_wali[gIdx].siswa_binaan.push({
      nama: chk.dataset.nama,
      jk: chk.dataset.jk,
      rombel: chk.dataset.rombel
    });
  });

  closeModalTambahSiswaWali();
  renderGuruWali();
}

function addManualSiswaLangsung() {
  const gIdx = parseInt(document.getElementById("targetGuruWaliIdx").value, 10);
  const nama = document.getElementById("manualSiswaNama").value.trim();
  const jk = document.getElementById("manualSiswaJK").value;
  const rombel = document.getElementById("manualSiswaRombel").value.trim() || "-";

  if (!nama) {
    alert("Masukkan nama siswa terlebih dahulu.");
    return;
  }

  appState.guru_wali[gIdx].siswa_binaan.push({ nama, jk, rombel });
  closeModalTambahSiswaWali();
  renderGuruWali();
}

function removeSiswaWali(gIdx, sIdx) {
  appState.guru_wali[gIdx].siswa_binaan.splice(sIdx, 1);
  renderGuruWali();
}

/* RENDER PIKET */
function renderPiket() {
  const wrap = document.getElementById("piketContainer");
  if (!wrap) return;
  wrap.innerHTML = appState.piket.map((p, pIdx) => {
    const list = p.anggota || [];
    const items = list.map((a, aIdx) => `
      <li>
        <span>
          ${aIdx + 1}. ${a.nama}
          <span class="badge ${a.peran === "Koordinator" ? "badge-info" : "badge-ok"}"
                style="cursor:pointer;"
                title="Klik untuk tukar status Koordinator / Anggota"
                onclick="togglePeranPiket(${pIdx}, ${aIdx})">
            ${a.peran}
          </span>
        </span>
        <div style="display:flex; gap:3px; align-items:center;">
          <button class="btn btn-outline btn-sm"
                  onclick="moveAnggotaPiket(${pIdx}, ${aIdx}, -1)"
                  ${aIdx === 0 ? "disabled style='opacity:0.35; cursor:not-allowed;'" : ""}
                  title="Geser ke atas">↑</button>
          <button class="btn btn-outline btn-sm"
                  onclick="moveAnggotaPiket(${pIdx}, ${aIdx}, 1)"
                  ${aIdx === list.length - 1 ? "disabled style='opacity:0.35; cursor:not-allowed;'" : ""}
                  title="Geser ke bawah">↓</button>
          <button class="btn btn-danger btn-sm"
                  onclick="removeAnggotaPiket(${pIdx}, ${aIdx})"
                  title="Hapus dari jadwal piket">&times;</button>
        </div>
      </li>
    `).join("");

    return `
      <div class="sub-card">
        <div class="sub-card-head">
          <strong>Hari ${p.hari}</strong>
          <div style="display:flex; gap:4px;">
            <button class="btn btn-outline btn-sm" onclick="sortKoordinatorKeAtas(${pIdx})">⭐ Koordinator #1</button>
            <button class="btn btn-outline btn-sm" onclick="addAnggotaPiket(${pIdx})">+ Guru</button>
          </div>
        </div>
        <ul class="mini-list">${items}</ul>
      </div>
    `;
  }).join("");
  saveToLocalCache();
}

function moveAnggotaPiket(pIdx, aIdx, arah) {
  const list = appState.piket[pIdx].anggota;
  const targetIdx = aIdx + arah;
  if (targetIdx < 0 || targetIdx >= list.length) return;
  const temp = list[aIdx];
  list[aIdx] = list[targetIdx];
  list[targetIdx] = temp;
  renderPiket();
}

function togglePeranPiket(pIdx, aIdx) {
  const item = appState.piket[pIdx].anggota[aIdx];
  item.peran = item.peran === "Koordinator" ? "Anggota" : "Koordinator";
  renderPiket();
}

function sortKoordinatorKeAtas(pIdx) {
  const list = appState.piket[pIdx].anggota;
  list.sort((a, b) => (a.peran === "Koordinator" ? -1 : b.peran === "Koordinator" ? 1 : 0));
  renderPiket();
}

function addAnggotaPiket(pIdx) {
  const nama = prompt("Masukkan Nama Guru:");
  if (!nama) return;
  const peran = confirm("Apakah guru ini sebagai Koordinator piket hari tersebut?\n(OK = Koordinator, Cancel = Anggota)") ? "Koordinator" : "Anggota";
  if (peran === "Koordinator") {
    appState.piket[pIdx].anggota.unshift({ nama, peran });
  } else {
    appState.piket[pIdx].anggota.push({ nama, peran });
  }
  renderPiket();
}

function removeAnggotaPiket(pIdx, aIdx) {
  appState.piket[pIdx].anggota.splice(aIdx, 1);
  renderPiket();
}

/* =========================================================================
   FITUR KUNCI HARI & JAM MENGAJAR GURU (ACUAN PRIORITAS GENERATOR JADWAL)
   ========================================================================= */

function getKunciJadwalList() {
  if (Array.isArray(appState.kunci_jadwal) && appState.kunci_jadwal.length > 0) {
    return appState.kunci_jadwal;
  }
  try {
    const raw = localStorage.getItem(KUNCI_JADWAL_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    appState.kunci_jadwal = Array.isArray(parsed) ? parsed : [];
    return appState.kunci_jadwal;
  } catch (e) {
    return [];
  }
}

function saveKunciJadwalList(list) {
  appState.kunci_jadwal = list;
  try {
    localStorage.setItem(KUNCI_JADWAL_STORAGE_KEY, JSON.stringify(list));
  } catch (e) {
    console.warn("Gagal menyimpan kunci jadwal:", e);
  }
  saveToLocalCache();
}

function bukaKunciJadwalUntukGuru(idx) {
  const activeList = getActiveTugasList();
  const guru = activeList[idx];
  if (!guru) return;

  // Aktifkan tab Jadwal Harian
  const tabBtn = document.querySelector('.tab-btn[data-tab="tab-jadwal"]');
  if (tabBtn) tabBtn.click();

  injectKunciJadwalGuruUI();
  renderKunciJadwalPanel();

  const selGuru = document.getElementById("selKunciGuru");
  if (selGuru) {
    const namaNorm = normalisasiNamaPembanding(guru.nama_guru);
    const optMatch = Array.from(selGuru.options).find(o => normalisasiNamaPembanding(o.value) === namaNorm);
    if (optMatch) {
      selGuru.value = optMatch.value;
      onKunciGuruChange();
    }
  }

  document.getElementById("kunciJadwalGuruCard")?.scrollIntoView({ behavior: "smooth", block: "start" });
}

function injectKunciJadwalGuruUI() {
  if (document.getElementById("kunciJadwalGuruCard")) return;
  const jadwalContainer = document.getElementById("jadwalHarianContainer");
  if (!jadwalContainer || !jadwalContainer.parentNode) return;

  const box = document.createElement("div");
  box.id = "kunciJadwalGuruCard";
  box.className = "card";
  box.style.cssText = "margin-bottom:14px; border-left:4px solid #0f4c81; background:#f8fafc;";
  box.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:8px; margin-bottom:8px;">
      <div>
        <h4 style="margin:0; color:#0f4c81;">📌 Atur & Kunci Hari Mengajar Guru (Acuan Auto-Generate)</h4>
        <small class="text-muted">
          Tentukan hari, rentang jam ke-, mapel, dan kelas yang wajib ditempati guru tertentu (misal: Senin Jam ke-1 s.d. 3 Mapel Agama di X TKR).
          Slot yang dikunci akan diprioritaskan otomatis saat menekan <strong>⚡ Auto-Generate Jadwal Harian</strong>.
        </small>
      </div>
      <button type="button" id="btnHapusSemuaKunciJadwal" class="btn btn-outline btn-sm" style="color:#b91c1c;">🗑️ Kosongkan Kunci</button>
    </div>

    <div style="display:grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap:8px; align-items:end; margin-bottom:10px;">
      <div>
        <label style="font-size:8pt; font-weight:700;">1. Pilih Guru (Tugas Lapangan)</label>
        <select id="selKunciGuru" class="form-control"></select>
      </div>
      <div>
        <label style="font-size:8pt; font-weight:700;">2. Mata Pelajaran Diampu</label>
        <select id="selKunciMapel" class="form-control"></select>
      </div>
      <div>
        <label style="font-size:8pt; font-weight:700;">3. Kelas / Rombel</label>
        <select id="selKunciRombel" class="form-control"></select>
      </div>
      <div>
        <label style="font-size:8pt; font-weight:700;">4. Hari</label>
        <select id="selKunciHari" class="form-control"></select>
      </div>
      <div>
        <label style="font-size:8pt; font-weight:700;">5. Dari Jam Ke-</label>
        <select id="selKunciJamMulai" class="form-control"></select>
      </div>
      <div>
        <label style="font-size:8pt; font-weight:700;">6. Sampai Jam Ke-</label>
        <select id="selKunciJamSelesai" class="form-control"></select>
      </div>
      <div>
        <button type="button" id="btnTambahKunciJadwal" class="btn btn-primary" style="width:100%;">+ Kunci Jadwal</button>
      </div>
    </div>

    <div id="daftarKunciJadwalChips" style="display:flex; flex-wrap:wrap; gap:6px;"></div>
  `;

  jadwalContainer.parentNode.insertBefore(box, jadwalContainer);

  document.getElementById("selKunciGuru")?.addEventListener("change", onKunciGuruChange);
  document.getElementById("selKunciHari")?.addEventListener("change", updateDropdownJamKunci);
  document.getElementById("selKunciJamMulai")?.addEventListener("change", () => {
    const mulai = parseInt(document.getElementById("selKunciJamMulai").value, 10) || 1;
    const selSelesai = document.getElementById("selKunciJamSelesai");
    if (selSelesai && parseInt(selSelesai.value, 10) < mulai) {
      selSelesai.value = String(mulai);
    }
  });
  document.getElementById("btnTambahKunciJadwal")?.addEventListener("click", tambahKunciJadwalGuru);
  document.getElementById("btnHapusSemuaKunciJadwal")?.addEventListener("click", () => {
    if (!confirm("Hapus seluruh daftar kunci jadwal guru?")) return;
    saveKunciJadwalList([]);
    renderKunciJadwalPanel();
  });
}

function renderKunciJadwalPanel() {
  injectKunciJadwalGuruUI();
  const selGuru = document.getElementById("selKunciGuru");
  const selRombel = document.getElementById("selKunciRombel");
  const selHari = document.getElementById("selKunciHari");
  if (!selGuru || !selRombel || !selHari) return;

  const prevGuru = selGuru.value;
  const lapanganList = getTugasLapanganList().filter(g => g.status_aktif !== "Pensiun");

  selGuru.innerHTML = lapanganList.map((g, idx) =>
    `<option value="${g.nama_guru}">[${idx + 1}] ${g.nama_guru}</option>`
  ).join("");
  if (prevGuru && Array.from(selGuru.options).some(o => o.value === prevGuru)) {
    selGuru.value = prevGuru;
  }

  if (selRombel.options.length === 0 && typeof ROMBEL_KEYS !== "undefined") {
    selRombel.innerHTML = ROMBEL_KEYS.map(r => `<option value="${r.key}">${r.label}</option>`).join("");
  }

  if (selHari.options.length === 0 && typeof JADWAL_TEMPLATE_WAKTU !== "undefined") {
    selHari.innerHTML = Object.keys(JADWAL_TEMPLATE_WAKTU).map(h => `<option value="${h}">${h}</option>`).join("");
  }

  onKunciGuruChange();
  updateDropdownJamKunci();
  renderDaftarKunciChips();
}

function onKunciGuruChange() {
  const selGuru = document.getElementById("selKunciGuru");
  const selMapel = document.getElementById("selKunciMapel");
  const selRombel = document.getElementById("selKunciRombel");
  if (!selGuru || !selMapel) return;

  const namaGuru = selGuru.value;
  const lapanganList = getTugasLapanganList();
  const guru = lapanganList.find(g => g.nama_guru === namaGuru);

  let mapelOptions = [];
  if (guru) {
    const mRows = ensureGuruMapelRows(guru);
    mapelOptions = mRows.map(m => m.mapel).filter(m => m && m !== "-");

    // Otomatis pilih rombel pertama tempat guru tersebut memiliki jam mengajar
    const firstActiveRombel = ROMBEL_KEYS.find(r => Number(guru.jp_rombel?.[r.key] || 0) > 0);
    if (firstActiveRombel && selRombel) {
      selRombel.value = firstActiveRombel.key;
    }
  }

  if (mapelOptions.length === 0) {
    mapelOptions = getMasterMapelListFromConfig().map(m => m.nama);
  }

  selMapel.innerHTML = mapelOptions.map(m => `<option value="${m}">${m}</option>`).join("");
}

function updateDropdownJamKunci() {
  const hari = document.getElementById("selKunciHari")?.value || "SENIN";
  const selMulai = document.getElementById("selKunciJamMulai");
  const selSelesai = document.getElementById("selKunciJamSelesai");
  if (!selMulai || !selSelesai || typeof JADWAL_TEMPLATE_WAKTU === "undefined") return;

  const pbmSlots = (JADWAL_TEMPLATE_WAKTU[hari] || []).filter(s => s.tipe === "PBM");
  const opts = pbmSlots.map(s => `<option value="${s.jam_ke}">Jam ke-${s.jam_ke} (${s.waktu})</option>`).join("");
  selMulai.innerHTML = opts;
  selSelesai.innerHTML = opts;
  if (pbmSlots.length >= 3) {
    selSelesai.value = String(pbmSlots[2].jam_ke);
  }
}

function tambahKunciJadwalGuru() {
  const namaGuru = document.getElementById("selKunciGuru")?.value || "";
  const mapel = document.getElementById("selKunciMapel")?.value || "";
  const rombelKey = document.getElementById("selKunciRombel")?.value || "x_tkr";
  const hari = document.getElementById("selKunciHari")?.value || "SENIN";
  const jamMulai = parseInt(document.getElementById("selKunciJamMulai")?.value, 10) || 1;
  const jamSelesai = parseInt(document.getElementById("selKunciJamSelesai")?.value, 10) || jamMulai;

  if (!namaGuru || !mapel) {
    alert("Pilih Guru dan Mata Pelajaran terlebih dahulu.");
    return;
  }
  if (jamSelesai < jamMulai) {
    alert("Jam selesai tidak boleh lebih kecil dari jam mulai.");
    return;
  }

  const list = getKunciJadwalList();

  // Cek bentrok dengan kunci jadwal lain di hari & rentang jam yang sama
  const bentrok = list.find(k => {
    if (k.hari !== hari) return false;
    const irisanJam = !(jamSelesai < k.jam_mulai || jamMulai > k.jam_selesai);
    if (!irisanJam) return false;
    return k.rombel_key === rombelKey || normalisasiNamaPembanding(k.nama_guru) === normalisasiNamaPembanding(namaGuru);
  });

  if (bentrok) {
    alert(
      `Bentrok dengan kunci jadwal yang sudah ada:\n` +
      `• ${bentrok.nama_guru} — ${bentrok.mapel} (${bentrok.rombel_key.replace("_", " ").toUpperCase()})\n` +
      `• Hari ${bentrok.hari} Jam ke-${bentrok.jam_mulai} s.d. ${bentrok.jam_selesai}`
    );
    return;
  }

  list.push({
    id: "kunci_" + Date.now(),
    nama_guru: namaGuru,
    mapel: mapel,
    rombel_key: rombelKey,
    hari: hari,
    jam_mulai: jamMulai,
    jam_selesai: jamSelesai
  });

  saveKunciJadwalList(list);
  renderDaftarKunciChips();
  autoGenerateJadwalHarian(true);
}

function hapusKunciJadwalItem(idx) {
  const list = getKunciJadwalList();
  list.splice(idx, 1);
  saveKunciJadwalList(list);
  renderDaftarKunciChips();
  autoGenerateJadwalHarian(true);
}

function renderDaftarKunciChips() {
  const box = document.getElementById("daftarKunciJadwalChips");
  if (!box) return;
  const list = getKunciJadwalList();

  if (list.length === 0) {
    box.innerHTML = `<small class="text-muted">Belum ada jadwal guru yang dikunci (semua slot disusun otomatis oleh sistem).</small>`;
    return;
  }

  box.innerHTML = list.map((k, idx) => {
    const rombelLabel = (ROMBEL_KEYS.find(r => r.key === k.rombel_key)?.label) || k.rombel_key.toUpperCase();
    const namaSingkat = k.nama_guru.split(",")[0];
    const kodeMapel = deteksiKodeMapelDariConfig(k.mapel);
    return `
      <span class="tag-chip" style="background:#e0f2fe; border:1px solid #7dd3fc; color:#0c4a6e;">
        📌 <strong>${k.hari}</strong> Jam ${k.jam_mulai}–${k.jam_selesai} | <strong>${rombelLabel}</strong>: [${kodeMapel}] ${k.mapel} (<em>${namaSingkat}</em>)
        <button type="button" onclick="hapusKunciJadwalItem(${idx})" title="Hapus kunci jadwal ini">&times;</button>
      </span>
    `;
  }).join("");
}

/* =========================================================================
   MESIN GENERATOR & CETAK JADWAL HARIAN
   (Prioritas Kunci Jadwal Guru + Blok 2 JP & 3 JP Utuh + Nomor Urut Lapangan)
   ========================================================================= */

function pecahAlokasiTanpaSatuJP(totalJP) {
  let sisa = Math.max(0, parseInt(totalJP, 10) || 0);
  if (sisa === 0) return [];
  if (sisa === 1) return [1];

  const blokList = [];
  while (sisa > 0) {
    if (sisa === 4) {
      blokList.push(2, 2);
      sisa = 0;
    } else if (sisa === 2) {
      blokList.push(2);
      sisa = 0;
    } else if (sisa >= 3) {
      blokList.push(3);
      sisa -= 3;
    } else {
      blokList.push(sisa);
      sisa = 0;
    }
  }
  return blokList;
}

function autoGenerateJadwalHarian(silent = false) {
  const sumberTugas = getTugasLapanganList();
  const hariList = Object.keys(JADWAL_TEMPLATE_WAKTU);

  const buatGridKosong = () => {
    const grid = {};
    hariList.forEach(hari => {
      grid[hari] = JADWAL_TEMPLATE_WAKTU[hari].map(slot => {
        if (slot.tipe === "NON_PBM") return { ...slot };
        const rowSlots = {};
        ROMBEL_KEYS.forEach(r => rowSlots[r.key] = []);
        return { ...slot, slots: rowSlots };
      });
    });
    return grid;
  };

  const jadwalBaru = buatGridKosong();
  const lockedCellSet = new Set(); // Format: "HARI|jam_ke|rombel_key"
  const jatahTerkunciPerKunci = new Map(); // Format: "kodeGuru|kodeMapel|rombelKey" -> total JP yang sudah dikunci

  // TAHAP 0: Terapkan seluruh Kunci Hari & Jam Mengajar Guru terlebih dahulu
  const daftarKunci = getKunciJadwalList();
  daftarKunci.forEach(k => {
    const gIdx = sumberTugas.findIndex(g => normalisasiNamaPembanding(g.nama_guru) === normalisasiNamaPembanding(k.nama_guru));
    if (gIdx === -1) return;
    const guru = sumberTugas[gIdx];
    if (guru.status_aktif === "Pensiun") return;

    const kodeGuru = gIdx + 1;
    const kodeMapel = deteksiKodeMapelDariConfig(k.mapel);
    const hariRows = jadwalBaru[k.hari];
    if (!hariRows) return;

    let terpasangJP = 0;
    hariRows.forEach(row => {
      if (row.tipe === "PBM" && row.jam_ke >= k.jam_mulai && row.jam_ke <= k.jam_selesai) {
        if (row.slots[k.rombel_key].length === 0) {
          row.slots[k.rombel_key].push({
            kode_mapel: kodeMapel,
            kode_guru: kodeGuru,
            locked: true
          });
          lockedCellSet.add(`${k.hari}|${row.jam_ke}|${k.rombel_key}`);
          terpasangJP++;
        }
      }
    });

    const kunciKey = `${kodeGuru}|${kodeMapel}|${k.rombel_key}`;
    jatahTerkunciPerKunci.set(kunciKey, (jatahTerkunciPerKunci.get(kunciKey) || 0) + terpasangJP);
  });

  // Hitung total beban JP masing-masing guru
  const guruTotalJP = {};
  sumberTugas.forEach((g, idx) => {
    const kode = idx + 1;
    g.urutan = kode;
    g.kode_guru = kode;
    if (g.status_aktif === "Pensiun") return;
    ensureGuruMapelRows(g);
    guruTotalJP[kode] = ROMBEL_KEYS.reduce((sum, r) => sum + Number(g.jp_rombel?.[r.key] || 0), 0);
  });

  // Susun paket sisa jam pelajaran (dikurangi jam yang sudah dikunci di Tahap 0)
  const allPackages = [];
  sumberTugas.forEach((g, idx) => {
    const nomorUrutLapangan = idx + 1;
    if (g.status_aktif === "Pensiun") return;
    const mapelRows = ensureGuruMapelRows(g);

    mapelRows.forEach(mObj => {
      const kodeMapel = deteksiKodeMapelDariConfig(mObj.mapel);
      ROMBEL_KEYS.forEach(r => {
        const alokasiTotal = Number(mObj.jp_rombel?.[r.key] || 0);
        const kunciKey = `${nomorUrutLapangan}|${kodeMapel}|${r.key}`;
        const sudahDikunci = jatahTerkunciPerKunci.get(kunciKey) || 0;
        if (sudahDikunci > 0) {
          jatahTerkunciPerKunci.set(kunciKey, Math.max(0, sudahDikunci - alokasiTotal));
        }
        const sisaAlokasi = Math.max(0, alokasiTotal - sudahDikunci);
        const daftarBlok = pecahAlokasiTanpaSatuJP(sisaAlokasi);

        daftarBlok.forEach(blok => {
          allPackages.push({
            rombelKey: r.key,
            kode_mapel: kodeMapel,
            kode_guru: nomorUrutLapangan,
            nama_guru: g.nama_guru,
            durasi: blok
          });
        });
      });
    });
  });

  allPackages.sort((a, b) =>
    (b.durasi - a.durasi) ||
    ((guruTotalJP[b.kode_guru] || 0) - (guruTotalJP[a.kode_guru] || 0))
  );

  const isGuruBentrok = (baris, kodeGuru, ignoreRombelKey = null) => {
    return ROMBEL_KEYS.some(otherR =>
      otherR.key !== ignoreRombelKey &&
      (baris.slots[otherR.key] || []).some(item => item.kode_guru === kodeGuru)
    );
  };

  const isBlokKontinuTanpaJeda = (hariRows, pbmIndices) => {
    for (let k = 1; k < pbmIndices.length; k++) {
      if (pbmIndices[k] !== pbmIndices[k - 1] + 1) return false;
    }
    return true;
  };

  const cariJendelaKosongUtuh = (grid, rombelKey, durasi, excludeHari = null, excludeIndices = []) => {
    const hasil = [];
    for (const h of hariList) {
      const rows = grid[h];
      const pbmIdx = [];
      rows.forEach((row, idx) => { if (row.tipe === "PBM") pbmIdx.push(idx); });

      for (let i = 0; i <= pbmIdx.length - durasi; i++) {
        const slice = pbmIdx.slice(i, i + durasi);
        if (durasi > 1 && !isBlokKontinuTanpaJeda(rows, slice)) continue;
        if (h === excludeHari && slice.some(idx => excludeIndices.includes(idx))) continue;

        const semuaKosong = slice.every(idx => rows[idx].slots[rombelKey].length === 0);
        if (semuaKosong) {
          hasil.push({ hari: h, sliceIdx: slice });
        }
      }
    }
    return hasil;
  };

  const ekstrakBlokPenghuni = (hariRows, sliceIdx, rombelKey) => {
    const blokPenghuni = [];
    let current = null;
    for (const rIdx of sliceIdx) {
      const items = hariRows[rIdx].slots[rombelKey];
      if (items.length === 0) {
        current = null;
        continue;
      }
      const it = items[0];
      if (current && current.kode_mapel === it.kode_mapel && current.kode_guru === it.kode_guru) {
        current.indices.push(rIdx);
      } else {
        current = {
          kode_mapel: it.kode_mapel,
          kode_guru: it.kode_guru,
          indices: [rIdx]
        };
        blokPenghuni.push(current);
      }
    }
    return blokPenghuni;
  };

  const paketTertunda = [];

  // LAPIS 1: Penempatan langsung blok 3 JP & 2 JP utuh
  for (const paket of allPackages) {
    let ditempatkan = false;
    for (const hari of hariList) {
      const hariRows = jadwalBaru[hari];
      const pbmIndices = [];
      hariRows.forEach((row, idx) => { if (row.tipe === "PBM") pbmIndices.push(idx); });

      for (let i = 0; i <= pbmIndices.length - paket.durasi; i++) {
        const sliceIdx = pbmIndices.slice(i, i + paket.durasi);
        if (paket.durasi > 1 && !isBlokKontinuTanpaJeda(hariRows, sliceIdx)) continue;

        const sudahAdaDiHariIni = hariRows.some(row =>
          row.tipe === "PBM" &&
          (row.slots[paket.rombelKey] || []).some(
            it => it.kode_mapel === paket.kode_mapel && it.kode_guru === paket.kode_guru
          )
        );
        if (sudahAdaDiHariIni && paket.durasi <= 3) continue;

        const bisaMasuk = sliceIdx.every(rIdx => {
          const baris = hariRows[rIdx];
          return baris.slots[paket.rombelKey].length === 0 && !isGuruBentrok(baris, paket.kode_guru);
        });

        if (bisaMasuk) {
          sliceIdx.forEach(rIdx => {
            hariRows[rIdx].slots[paket.rombelKey].push({
              kode_mapel: paket.kode_mapel,
              kode_guru: paket.kode_guru
            });
          });
          ditempatkan = true;
          break;
        }
      }
      if (ditempatkan) break;
    }
    if (!ditempatkan) paketTertunda.push(paket);
  }

  // LAPIS 2: Auto-Swap Blok-ke-Blok Utuh (tidak menggeser sel yang dikunci admin)
  const masihTertinggal = [];
  for (const paket of paketTertunda) {
    let masukBlokUtuh = false;

    for (const hari of hariList) {
      const hariRows = jadwalBaru[hari];
      const pbmIndices = [];
      hariRows.forEach((row, idx) => { if (row.tipe === "PBM") pbmIndices.push(idx); });

      for (let i = 0; i <= pbmIndices.length - paket.durasi; i++) {
        const sliceIdx = pbmIndices.slice(i, i + paket.durasi);
        if (paket.durasi > 1 && !isBlokKontinuTanpaJeda(hariRows, sliceIdx)) continue;

        // Jangan menimpa sel yang dikunci oleh admin
        const menyentuhKunci = sliceIdx.some(rIdx =>
          lockedCellSet.has(`${hari}|${hariRows[rIdx].jam_ke}|${paket.rombelKey}`)
        );
        if (menyentuhKunci) continue;

        const guruBebasDiSlice = sliceIdx.every(rIdx => !isGuruBentrok(hariRows[rIdx], paket.kode_guru, paket.rombelKey));
        if (!guruBebasDiSlice) continue;

        const prevIdx = sliceIdx[0] - 1;
        const nextIdx = sliceIdx[sliceIdx.length - 1] + 1;
        const firstSlot = hariRows[sliceIdx[0]].slots[paket.rombelKey][0];
        const lastSlot = hariRows[sliceIdx[sliceIdx.length - 1]].slots[paket.rombelKey][0];

        if (firstSlot && prevIdx >= 0 && hariRows[prevIdx].tipe === "PBM") {
          const prevSlot = hariRows[prevIdx].slots[paket.rombelKey][0];
          if (prevSlot && prevSlot.kode_mapel === firstSlot.kode_mapel && prevSlot.kode_guru === firstSlot.kode_guru) continue;
        }
        if (lastSlot && nextIdx < hariRows.length && hariRows[nextIdx].tipe === "PBM") {
          const nextSlot = hariRows[nextIdx].slots[paket.rombelKey][0];
          if (nextSlot && nextSlot.kode_mapel === lastSlot.kode_mapel && nextSlot.kode_guru === lastSlot.kode_guru) continue;
        }

        const daftarBlokLama = ekstrakBlokPenghuni(hariRows, sliceIdx, paket.rombelKey);
        const rencanaPindahBlok = [];
        const terpakaiSlotSet = new Set();
        let semuaBlokLamaBisaPindahUtuh = true;

        for (const blokLama of daftarBlokLama) {
          const durasiLama = blokLama.indices.length;
          const kandidatJendela = cariJendelaKosongUtuh(jadwalBaru, paket.rombelKey, durasiLama, hari, sliceIdx);

          const jendelaCocok = kandidatJendela.find(win => {
            const keyWin = `${win.hari}:${win.sliceIdx.join(",")}`;
            if (terpakaiSlotSet.has(keyWin)) return false;
            return win.sliceIdx.every(idx => !isGuruBentrok(jadwalBaru[win.hari][idx], blokLama.kode_guru, paket.rombelKey));
          });

          if (!jendelaCocok) {
            semuaBlokLamaBisaPindahUtuh = false;
            break;
          }

          terpakaiSlotSet.add(`${jendelaCocok.hari}:${jendelaCocok.sliceIdx.join(",")}`);
          rencanaPindahBlok.push({ blokLama, tujuan: jendelaCocok });
        }

        if (semuaBlokLamaBisaPindahUtuh) {
          rencanaPindahBlok.forEach(p => {
            p.blokLama.indices.forEach(oldIdx => {
              hariRows[oldIdx].slots[paket.rombelKey] = [];
            });
            p.tujuan.sliceIdx.forEach(newIdx => {
              jadwalBaru[p.tujuan.hari][newIdx].slots[paket.rombelKey] = [{
                kode_mapel: p.blokLama.kode_mapel,
                kode_guru: p.blokLama.kode_guru
              }];
            });
          });

          sliceIdx.forEach(rIdx => {
            hariRows[rIdx].slots[paket.rombelKey] = [{
              kode_mapel: paket.kode_mapel,
              kode_guru: paket.kode_guru
            }];
          });

          masukBlokUtuh = true;
          break;
        }
      }
      if (masukBlokUtuh) break;
    }

    if (!masukBlokUtuh) {
      masihTertinggal.push(paket);
    }
  }

  appState.jadwal_harian = jadwalBaru;
  saveToLocalCache();
  renderJadwalHarianGrid();

  if (!silent) {
    if (masihTertinggal.length > 0) {
      const detail = masihTertinggal
        .slice(0, 6)
        .map(p => `• ${p.rombelKey.replace("_", " ")}: Mapel ${p.kode_mapel} (${p.durasi} JP utuh) — Guru #${p.kode_guru} (${p.nama_guru})`)
        .join("\n");
      alert(
        `Jadwal di-generate dengan blok 2 JP & 3 JP utuh, namun terdapat ${masihTertinggal.length} blok yang belum mendapat jendela kontinu bebas bentrok:\n\n${detail}\n\nBapak dapat mengatur ulang posisi blok secara manual dengan mengklik sel pada tabel jadwal.`
      );
    } else {
      alert("Sempurna! Seluruh alokasi mapel masuk 100% sesuai kunci jadwal guru dengan blok 2 JP & 3 JP utuh (0 bentrok)!");
    }
  }
}

function renderJadwalHarianGrid() {
  injectKunciJadwalGuruUI();
  renderKunciJadwalPanel();

  const container = document.getElementById("jadwalHarianContainer");
  if (!container) return;

  if (!appState.jadwal_harian) {
    autoGenerateJadwalHarian(true);
    return;
  }

  let bentrokCount = 0;
  let html = "";

  Object.keys(appState.jadwal_harian).forEach(hari => {
    const rowsHtml = appState.jadwal_harian[hari].map((row, rIdx) => {
      if (row.tipe === "NON_PBM") {
        return `
          <tr style="background:#e2e8f0; font-weight:700; text-align:center;">
            <td>${row.jam_ke || ""}</td>
            <td>${row.waktu}</td>
            <td colspan="12">${row.label}</td>
          </tr>
        `;
      }

      const freqGuru = {};
      ROMBEL_KEYS.forEach(r => {
        (row.slots[r.key] || []).forEach(it => {
          freqGuru[it.kode_guru] = (freqGuru[it.kode_guru] || 0) + 1;
        });
      });

      const cells = ROMBEL_KEYS.map(r => {
        const items = row.slots[r.key] || [];
        const isBentrok = items.some(it => freqGuru[it.kode_guru] > 1);
        const isLocked = items.some(it => it.locked);
        if (isBentrok) bentrokCount++;
        const labelStr = items.map(it => `${it.kode_mapel} ${it.kode_guru}${it.locked ? "📌" : ""}`).join(" / ");
        const cellBg = isBentrok ? "" : (isLocked ? "background:#e0f2fe; color:#0369a1;" : "");
        return `
          <td class="cell-center ${isBentrok ? "rombel-diff" : ""}"
              style="cursor:pointer; font-weight:700; ${cellBg}"
              title="${isBentrok ? "BENTROK: Guru mengajar di 2 kelas bersamaan!" : (isLocked ? "Slot dikunci admin (Klik untuk ubah manual)" : "Klik untuk ubah kode (mis: A 8 atau R 25 / L 10)")}"
              onclick="editSlotJadwal('${hari}', ${rIdx}, '${r.key}')">
            ${labelStr || "-"}
          </td>
        `;
      }).join("");

      return `
        <tr>
          <td class="cell-center">${row.jam_ke}</td>
          <td class="cell-center" style="white-space:nowrap;">${row.waktu}</td>
          ${cells}
        </tr>
      `;
    }).join("");

    html += `
      <h3 style="margin:14px 0 6px; color:#0f4c81;">HARI ${hari}</h3>
      <div class="table-responsive" style="max-height:none;">
        <table class="matrix-table">
          <thead>
            <tr>
              <th rowspan="2" style="width:40px;">Jam</th>
              <th rowspan="2" style="width:95px;">Waktu</th>
              <th colspan="4" class="grp-x">KELAS X</th>
              <th colspan="4" class="grp-xi">KELAS XI</th>
              <th colspan="4" class="grp-xii">KELAS XII</th>
            </tr>
            <tr>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </div>
    `;
  });

  const auditEl = document.getElementById("jadwalBentrokBadge");
  if (auditEl) {
    auditEl.className = bentrokCount > 0 ? "badge badge-danger" : "badge badge-ok";
    auditEl.textContent = bentrokCount > 0
      ? `⚠️ Ditemukan ${bentrokCount} sel bentrok jam guru!`
      : "✅ 0 Bentrok Guru — Jadwal Valid (Acuan: Tugas Lapangan)";
  }

  container.innerHTML = html;
}

function editSlotJadwal(hari, rowIdx, rombelKey) {
  const row = appState.jadwal_harian[hari][rowIdx];
  const currentStr = (row.slots[rombelKey] || []).map(it => `${it.kode_mapel} ${it.kode_guru}`).join(" / ");
  const input = prompt(
    `Edit Jadwal ${hari} Jam ke-${row.jam_ke} (${rombelKey.replace("_", " ")}):\nFormat: KODE_MAPEL KODE_GURU (Contoh: A 8 atau R 25 / L 10)\nKosongkan untuk menghapus:`,
    currentStr
  );
  if (input === null) return;

  const trimmed = input.trim();
  if (!trimmed) {
    row.slots[rombelKey] = [];
  } else {
    row.slots[rombelKey] = trimmed.split("/").map(part => {
      const tokens = part.trim().split(/\s+/);
      return {
        kode_mapel: (tokens[0] || "A").toUpperCase(),
        kode_guru: parseInt(tokens[1], 10) || 1
      };
    });
  }
  saveToLocalCache();
  renderJadwalHarianGrid();
}

function buildJadwalHarianPrintHtml(dok) {
  if (!appState.jadwal_harian) return "";
  const renderKelompokHari = (hariArr, judulHeader) => {
    let tbody = "";
    hariArr.forEach(hari => {
      const rows = appState.jadwal_harian[hari];
      rows.forEach((row, idx) => {
        const hariCell = idx === 0
          ? `<td rowspan="${rows.length}" style="writing-mode:vertical-rl; transform:rotate(180deg); text-align:center; font-weight:bold; font-size:10pt; width:24px;">${hari}</td>`
          : "";
        if (row.tipe === "NON_PBM") {
          tbody += `
            <tr style="background:#f1f5f9; font-weight:bold; text-align:center;">
              ${hariCell}
              <td style="width:24px;">${row.jam_ke || ""}</td>
              <td style="width:72px;">${row.waktu}</td>
              <td colspan="12">${row.label}</td>
            </tr>
          `;
        } else {
          const cells = ROMBEL_KEYS.map(r => {
            const items = row.slots[r.key] || [];
            return `<td style="text-align:center; font-weight:bold;">${items.map(it => `${it.kode_mapel} ${it.kode_guru}`).join("<br/>")}</td>`;
          }).join("");
          tbody += `
            <tr>
              ${hariCell}
              <td style="text-align:center;">${row.jam_ke}</td>
              <td style="text-align:center; white-space:nowrap;">${row.waktu}</td>
              ${cells}
            </tr>
          `;
        }
      });
    });

    return `
      <div class="paper-sheet">
        ${judulHeader ? `<div style="text-align:center; font-weight:bold; font-size:11pt; margin-bottom:6px;">
          JADWAL PROSES BELAJAR MENGAJAR SMKN 1 WAKATOBI<br/>
          SEMESTER ${dok.semester.toUpperCase()} TAHUN PELAJARAN ${dok.tahun_ajaran}
        </div>` : ""}
        <table class="sk-grid" style="font-size:7.8pt;">
          <thead>
            <tr>
              <th rowspan="2">HARI</th>
              <th rowspan="2">JAM</th>
              <th rowspan="2">WAKTU</th>
              <th colspan="4">KELAS X</th>
              <th colspan="4">KELAS XI</th>
              <th colspan="4">KELAS XII</th>
            </tr>
            <tr>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
            </tr>
          </thead>
          <tbody>${tbody}</tbody>
        </table>
      </div>
    `;
  };

  const daftarGuruLapangan = getTugasLapanganList()
    .map((g, i) => ({
      kode: i + 1,
      nama: g.nama_guru.toUpperCase(),
      pensiun: g.status_aktif === "Pensiun"
    }))
    .filter(g => !g.pensiun);

  const maxRows = Math.max(daftarGuruLapangan.length, MASTER_KODE_MAPEL.length);
  let legendRows = "";
  for (let i = 0; i < maxRows; i++) {
    const g = daftarGuruLapangan[i];
    const m = MASTER_KODE_MAPEL[i];
    legendRows += `
      <tr>
        <td style="text-align:center; font-weight:bold; width:28px;">${g ? g.kode : ""}</td>
        <td>${g ? g.nama : ""}</td>
        <td style="text-align:center; font-weight:bold; width:28px;">${m ? m.kode : ""}</td>
        <td>${m ? m.nama : ""}</td>
      </tr>
    `;
  }

  const hal3 = `
    <div class="paper-sheet">
      <table class="sk-grid" style="font-size:8.5pt;">
        <thead>
          <tr>
            <th colspan="2" style="width:48%;">KODE GURU</th>
            <th colspan="2" style="width:52%;">KODE MATA PELAJARAN</th>
          </tr>
        </thead>
        <tbody>${legendRows}</tbody>
      </table>
      ${renderBlokTTD(dok)}
    </div>
  `;

  return renderKelompokHari(["SENIN", "SELASA", "RABU"], true)
       + renderKelompokHari(["KAMIS", "JUMAT", "SABTU"], false)
       + hal3;
}

/* PREVIEW & PRINT */
function renderPreview() {
  const filter = document.getElementById("filterPrintBagian")?.value || "ALL";
  let html = "";
  if (filter === "JADWAL") {
    if (!appState.jadwal_harian) autoGenerateJadwalHarian(true);
    html = buildJadwalHarianPrintHtml(appState.dokumen);
  } else if (filter === "SK_WAKASEK") {
    initWakasekDefault();
    html = buildSKWakasekPrintHtml(appState);
  } else {
    html = buildFullSKHtml(appState, filter);
  }
  const prevWrap = document.getElementById("printPreviewWrapper");
  const printArea = document.getElementById("printArea");
  if (prevWrap) prevWrap.innerHTML = html;
  if (printArea) printArea.innerHTML = html;
}

/* EKSPOR EXCEL (.XLSX) */
function exportToExcel() {
  const wb = XLSX.utils.book_new();

  const buildSheetTugas = (listData) => {
    const header = ["No", "Kode", "Status", "Nama Guru", "NIP", "Tugas Tambahan", "Mata Pelajaran", ...ROMBEL_KEYS.map(r => r.label), "Jml Jam", "Tgs Tambahan", "Total Beban", "Keterangan"];
    const rows = [];
    listData.forEach((g, idx) => {
      const mapelRows = ensureGuruMapelRows(g);
      const intraTotal = ROMBEL_KEYS.reduce((a, r) => a + Number(g.jp_rombel?.[r.key] || 0), 0);
      const tgs = (g.tugas_tambahan || []).reduce((a, t) => a + Number(t.jp || 0), 0);

      mapelRows.forEach((mObj, mIdx) => {
        const subIntra = ROMBEL_KEYS.reduce((a, r) => a + Number(mObj.jp_rombel?.[r.key] || 0), 0);
        rows.push([
          mIdx === 0 ? idx + 1 : "",
          mIdx === 0 ? (idx + 1) : "",
          mIdx === 0 ? (g.status_aktif || "Aktif") : "",
          mIdx === 0 ? g.nama_guru : "",
          mIdx === 0 ? (g.nip || "") : "",
          mIdx === 0 ? (g.tugas_tambahan || []).map(t => `${t.nama} (${t.jp} JP)`).join("; ") : "",
          mObj.mapel || "-",
          ...ROMBEL_KEYS.map(r => Number(mObj.jp_rombel?.[r.key] || 0)),
          subIntra,
          mIdx === 0 ? tgs : "",
          mIdx === 0 ? (intraTotal + tgs) : "",
          mIdx === 0 ? (g.keterangan || "") : ""
        ]);
      });
    });
    return XLSX.utils.aoa_to_sheet([header, ...rows]);
  };

  XLSX.utils.book_append_sheet(wb, buildSheetTugas(appState.tugas), "Lampiran II SK");
  if (appState.tugas_lapangan && appState.tugas_lapangan.length > 0) {
    XLSX.utils.book_append_sheet(wb, buildSheetTugas(appState.tugas_lapangan), "Pembagian Tugas Lapangan");
  }

  if (appState.jadwal_harian) {
    const jHeader = ["Hari", "Jam Ke", "Waktu", ...ROMBEL_KEYS.map(r => r.label)];
    const jRows = [];
    Object.keys(appState.jadwal_harian).forEach(hari => {
      appState.jadwal_harian[hari].forEach(row => {
        if (row.tipe === "NON_PBM") {
          jRows.push([hari, row.jam_ke || "", row.waktu, row.label]);
        } else {
          jRows.push([
            hari,
            row.jam_ke,
            row.waktu,
            ...ROMBEL_KEYS.map(r => (row.slots[r.key] || []).map(it => `${it.kode_mapel} ${it.kode_guru}`).join(" / "))
          ]);
        }
      });
    });
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([jHeader, ...jRows]), "Jadwal Pelajaran Harian");
  }

  XLSX.writeFile(wb, `SK_dan_Jadwal_${appState.dokumen.semester}_${appState.dokumen.tahun_ajaran.replace("/", "-")}_SMKN1_Wakatobi.xlsx`);
}

/* =========================================================================
   GENERATOR SK TUGAS TAMBAHAN KOLEKTIF WAKIL KEPALA SEKOLAH
   ========================================================================= */

const DEFAULT_WAKASEK_DATA = {
  nomor_sk: "421.5/002/SMKN.1-WKTB/I/2027",
  tanggal_sk: "2027-01-04",
  masa_tugas: "Semester Genap Tahun Pelajaran 2026/2027",
  pejabat: [
    {
      bidang: "Wakil Kepala Sekolah Bidang Kurikulum",
      nama: "Rahmatia, S.Pd., Gr.",
      nip: "198605142010012028",
      pangkat_gol: "Penata Tk. I / III.d",
      ekuivalensi_jp: 12,
      uraian_tugas: [
        "Menyusun program pengajaran, kalender pendidikan, dan analisis hari efektif belajar.",
        "Menyusun pembagian tugas mengajar guru dan jadwal pelajaran harian (PBM).",
        "Mengkoordinasikan penyusunan perangkat pembelajaran (Modul Ajar/ATP/KKTP) Kurikulum Merdeka.",
        "Mengkoordinasikan pelaksanaan asesmen sumatif, ujian sekolah, dan pengelolaan e-Rapor.",
        "Membina kegiatan Hari Belajar Guru (HBG) dan supervisi akademik bersama Kepala Sekolah."
      ]
    },
    {
      bidang: "Wakil Kepala Sekolah Bidang Kesiswaan",
      nama: "",
      nip: "",
      pangkat_gol: "Penata / III.c",
      ekuivalensi_jp: 12,
      uraian_tugas: [
        "Menyusun program pembinaan kesiswaan, tata tertib sekolah, dan penegakan disiplin peserta didik.",
        "Mengkoordinasikan pelaksanaan Masa Pengenalan Lingkungan Sekolah (MPLS) dan pemilihan pengurus OSIS.",
        "Membina dan mengkoordinasikan seluruh kegiatan ekstrakurikuler dan kokurikuler siswa.",
        "Mengkoordinasikan layanan bimbingan karir, penelusuran tamatan (BKK), dan penanganan pelanggaran siswa.",
        "Menyeleksi siswa calon penerima beasiswa (PIP/KIP) dan delegasi lomba kompetensi/minat bakat."
      ]
    },
    {
      bidang: "Wakil Kepala Sekolah Bidang Sarana dan Prasarana",
      nama: "",
      nip: "",
      pangkat_gol: "Penata / III.c",
      ekuivalensi_jp: 12,
      uraian_tugas: [
        "Menyusun rencana kebutuhan sarana dan prasarana pendidikan, ruang praktik siswa (RPS), dan laboratorium.",
        "Mengkoordinasikan pendataan inventaris barang milik daerah (BMD) dan sinkronisasi data Sarpras Dapodik.",
        "Mengatur pemeliharaan, perbaikan, dan kebersihan gedung, ruang kelas, bengkel, serta fasilitas sekolah.",
        "Mengkoordinasikan pengadaan alat dan bahan praktik kejuruan sesuai standar industri.",
        "Menyusun laporan berkala kondisi aset dan penghapusan barang yang rusak berat."
      ]
    },
    {
      bidang: "Wakil Kepala Sekolah Bidang Hubungan Industri dan Masyarakat (Hubin/Humas)",
      nama: "",
      nip: "",
      pangkat_gol: "Penata / III.c",
      ekuivalensi_jp: 12,
      uraian_tugas: [
        "Menjalin kerja sama kemitraan (MoU) dengan Dunia Usaha dan Dunia Industri (DUDI) untuk penyelarasan kurikulum.",
        "Mengkoordinasikan penempatan, pembimbingan, monitoring, dan evaluasi Praktek Kerja Lapangan (PKL) siswa.",
        "Mengkoordinasikan pelaksanaan Uji Kompetensi Keahlian (UKK) bersama penguji eksternal dari industri.",
        "Mengelola publikasi kegiatan sekolah, informasi PPDB/SPMB, dan komunikasi dengan komite serta orang tua siswa.",
        "Mengkoordinasikan program Teaching Factory (TEFA) dan pemasaran produk/jasa unit produksi sekolah."
      ]
    }
  ]
};

function initWakasekDefault() {
  if (!appState.sk_wakasek) {
    appState.sk_wakasek = JSON.parse(JSON.stringify(DEFAULT_WAKASEK_DATA));
    syncWakasekFromMatriksTugas(true);
  }
}

function syncWakasekFromMatriksTugas(silent = false) {
  initWakasekDefault();
  const listGuru = appState.tugas || [];
  const keywordMap = [
    { idx: 0, keys: ["kurikulum"] },
    { idx: 1, keys: ["kesiswaan"] },
    { idx: 2, keys: ["sarpras", "sarana"] },
    { idx: 3, keys: ["humas", "hubin", "industri"] }
  ];

  keywordMap.forEach(m => {
    const found = listGuru.find(g =>
      g.status_aktif !== "Pensiun" &&
      (g.tugas_tambahan || []).some(t => m.keys.some(k => t.nama.toLowerCase().includes(k)))
    );
    if (found) {
      appState.sk_wakasek.pejabat[m.idx].nama = found.nama_guru;
      appState.sk_wakasek.pejabat[m.idx].nip = found.nip || "";
    }
  });

  renderWakasekCards();
  if (!silent) alert("Data Wakil Kepala Sekolah berhasil disinkronkan dari Matriks Pembagian Tugas!");
}

function syncWakasekForm() {
  initWakasekDefault();
  appState.sk_wakasek.nomor_sk = document.getElementById("inpNomorSKWakasek").value;
  appState.sk_wakasek.tanggal_sk = document.getElementById("inpTanggalSKWakasek").value;
  appState.sk_wakasek.masa_tugas = document.getElementById("inpMasaTugasWakasek").value;
  saveToLocalCache();
}

function renderWakasekCards() {
  initWakasekDefault();
  const wrap = document.getElementById("wakasekCardsContainer");
  if (!wrap) return;

  document.getElementById("inpNomorSKWakasek").value = appState.sk_wakasek.nomor_sk || "";
  document.getElementById("inpTanggalSKWakasek").value = appState.sk_wakasek.tanggal_sk || "";
  document.getElementById("inpMasaTugasWakasek").value = appState.sk_wakasek.masa_tugas || "";

  const aktifGurus = (appState.tugas || []).filter(g => g.status_aktif !== "Pensiun");

  wrap.innerHTML = appState.sk_wakasek.pejabat.map((p, idx) => {
    const guruOptions = `<option value="">-- Pilih GTK dari Daftar --</option>` +
      aktifGurus.map(g => `<option value="${g.nama_guru}|${g.nip || ""}" ${g.nama_guru === p.nama ? "selected" : ""}>${g.nama_guru}</option>`).join("");

    return `
      <div class="sub-card" style="padding:12px;">
        <div class="sub-card-head" style="margin-bottom:8px;">
          <strong style="color:#0f4c81;">${idx + 1}. ${p.bidang}</strong>
          <span class="badge badge-info">${p.ekuivalensi_jp} JP</span>
        </div>

        <div class="form-group">
          <label>Pilih Guru (Otomatis isi Nama & NIP)</label>
          <select class="form-control" onchange="pilihGuruWakasek(${idx}, this.value)">
            ${guruOptions}
          </select>
        </div>

        <div class="grid-2">
          <div class="form-group">
            <label>Nama Lengkap & Gelar</label>
            <input type="text" class="form-control" value="${p.nama}" oninput="updateFieldWakasek(${idx}, 'nama', this.value)" />
          </div>
          <div class="form-group">
            <label>NIP / NI PPPK</label>
            <input type="text" class="form-control" value="${p.nip}" oninput="updateFieldWakasek(${idx}, 'nip', this.value)" />
          </div>
        </div>

        <div class="form-group">
          <label>Pangkat / Golongan Ruang</label>
          <input type="text" class="form-control" value="${p.pangkat_gol}" placeholder="Contoh: Penata Tk. I / III.d" oninput="updateFieldWakasek(${idx}, 'pangkat_gol', this.value)" />
        </div>

        <div class="form-group" style="margin-bottom:0;">
          <label>Uraian Tugas (Satu poin per baris)</label>
          <textarea class="form-control" rows="4" oninput="updateUraianWakasek(${idx}, this.value)">${(p.uraian_tugas || []).join("\n")}</textarea>
        </div>
      </div>
    `;
  }).join("");

  saveToLocalCache();
}

function pilihGuruWakasek(idx, val) {
  if (!val) return;
  const [nama, nip] = val.split("|");
  appState.sk_wakasek.pejabat[idx].nama = nama;
  appState.sk_wakasek.pejabat[idx].nip = nip || "";
  renderWakasekCards();
}

function updateFieldWakasek(idx, field, val) {
  appState.sk_wakasek.pejabat[idx][field] = val;
  saveToLocalCache();
}

function updateUraianWakasek(idx, rawText) {
  appState.sk_wakasek.pejabat[idx].uraian_tugas = rawText.split("\n").map(s => s.trim()).filter(Boolean);
  saveToLocalCache();
}

/* =========================================================================
   SINKRONISASI RELASIONAL GURU WALI KE TABEL REKAP SUPABASE
   ========================================================================= */

async function syncGuruWaliToSupabase(silent = false) {
  const db = getDbClient();
  if (!db) {
    if (!silent) alert("Koneksi Supabase belum terhubung.");
    return;
  }

  const btn = document.getElementById("btnSyncRekapWali");
  if (btn && !silent) {
    btn.disabled = true;
    btn.textContent = "⏳ Menyinkronkan...";
  }

  try {
    const dok = appState.dokumen || {};
    const tahunAjaran = dok.tahun_ajaran || "2026/2027";
    const semester = dok.semester || "Genap";

    const nipMap = new Map();
    (appState.tugas || []).forEach(g => {
      nipMap.set(normalisasiNamaPembanding(g.nama_guru), g.nip || "");
    });

    const rekapRows = [];
    const seenSiswaKey = new Set();

    (appState.guru_wali || []).forEach((gw, gIdx) => {
      const nipGuru = nipMap.get(normalisasiNamaPembanding(gw.nama_guru)) || "";
      (gw.siswa_binaan || []).forEach(s => {
        const unikKey = `${s.nama.trim().toLowerCase()}|${(s.rombel || "-").trim().toLowerCase()}`;
        if (seenSiswaKey.has(unikKey)) return;
        seenSiswaKey.add(unikKey);

        rekapRows.push({
          sk_id: dok.id || null,
          tahun_ajaran: tahunAjaran,
          semester: semester,
          urutan_guru: gIdx + 1,
          nama_guru: gw.nama_guru.trim(),
          nip_guru: nipGuru,
          nama_siswa: s.nama.trim(),
          jk: (s.jk || "L").toUpperCase(),
          rombel: (s.rombel || "-").trim(),
          updated_at: new Date().toISOString()
        });
      });
    });

    const { error: delErr } = await db
      .from("sk_guru_wali_rekap")
      .delete()
      .eq("tahun_ajaran", tahunAjaran)
      .eq("semester", semester);

    if (delErr) throw delErr;

    for (let i = 0; i < rekapRows.length; i += 500) {
      const chunk = rekapRows.slice(i, i + 500);
      const { error: insErr } = await db.from("sk_guru_wali_rekap").insert(chunk);
      if (insErr) throw insErr;
    }

    if (dok.id) {
      await db.from("sk_guru_wali").delete().eq("sk_id", dok.id);
      const lampiranRows = (appState.guru_wali || []).map((w, idx) => ({
        sk_id: dok.id,
        urutan: idx + 1,
        nama_guru: w.nama_guru,
        siswa_binaan: w.siswa_binaan || []
      }));
      if (lampiranRows.length > 0) {
        await db.from("sk_guru_wali").insert(lampiranRows);
      }
    }

    saveToLocalCache();
    if (!silent) {
      alert(`Berhasil menyinkronkan ${appState.guru_wali.length} Guru Wali dengan total ${rekapRows.length} siswa binaan (${semester} ${tahunAjaran}) ke Supabase!`);
    }
  } catch (err) {
    console.error("Gagal sinkronisasi Guru Wali:", err);
    if (!silent) alert("Gagal sinkronisasi Guru Wali ke Supabase: " + err.message);
  } finally {
    if (btn && !silent) {
      btn.disabled = false;
      btn.textContent = "☁️ Sync Rekap Guru Wali";
    }
  }
}

/* =========================================================================
   FITUR AUDIT TOTAL JAM PER MAPEL PER KELAS, NAMA GURU & ATUR ALOKASI JP
   ========================================================================= */

function getAlokasiMapelTargets() {
  if (appState.dokumen && appState.dokumen.alokasi_mapel_targets) {
    return appState.dokumen.alokasi_mapel_targets;
  }
  try {
    const raw = localStorage.getItem(ALOKASI_MAPEL_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : {};
    if (appState.dokumen) appState.dokumen.alokasi_mapel_targets = parsed;
    return parsed;
  } catch (e) {
    return {};
  }
}

function saveAlokasiMapelTargets(targets) {
  if (appState.dokumen) {
    appState.dokumen.alokasi_mapel_targets = targets;
  }
  try {
    localStorage.setItem(ALOKASI_MAPEL_STORAGE_KEY, JSON.stringify(targets));
  } catch (e) {
    console.warn("Gagal menyimpan target alokasi mapel:", e);
  }
  saveToLocalCache();
}

function updateTargetAlokasiMapel(mapelKey, rombelKey, rawVal) {
  const targets = getAlokasiMapelTargets();
  if (!targets[mapelKey]) targets[mapelKey] = {};
  const val = Math.max(0, parseInt(rawVal, 10) || 0);
  targets[mapelKey][rombelKey] = val;
  saveAlokasiMapelTargets(targets);
  renderAuditAlokasiMapel();
}

function terapkanTargetSatuTingkat(mapelKey, prefixTingkat) {
  const labelTingkat = prefixTingkat.replace("_", "").toUpperCase();
  const input = prompt(
    `Masukkan target/maksimal JP untuk "${mapelKey}" pada seluruh jurusan KELAS ${labelTingkat} (TKR, TKJ, PHL, APPL):\n(Isi 0 untuk mengosongkan target)`,
    "4"
  );
  if (input === null) return;
  const val = Math.max(0, parseInt(input, 10) || 0);
  const targets = getAlokasiMapelTargets();
  if (!targets[mapelKey]) targets[mapelKey] = {};

  ROMBEL_KEYS.forEach(r => {
    if (r.key.startsWith(prefixTingkat)) {
      targets[mapelKey][r.key] = val;
    }
  });

  saveAlokasiMapelTargets(targets);
  renderAuditAlokasiMapel();
}

function injectAuditAlokasiMapelUI() {
  if (document.getElementById("auditAlokasiMapelCard")) return;

  const matrixBody = document.getElementById("matrixBody");
  if (!matrixBody) return;
  const matrixCard = matrixBody.closest(".card") || matrixBody.closest(".table-responsive")?.parentElement;
  if (!matrixCard || !matrixCard.parentNode) return;

  const section = document.createElement("div");
  section.id = "auditAlokasiMapelCard";
  section.className = "card";
  section.style.cssText = "margin-top:16px; border-top:4px solid #0f4c81;";
  section.innerHTML = `
    <div style="display:flex; flex-wrap:wrap; justify-content:space-between; align-items:center; gap:10px; margin-bottom:10px;">
      <div>
        <h3 style="margin:0; color:#0f4c81;">📊 Rekap Total Jam & Atur Alokasi per Mata Pelajaran per Kelas</h3>
        <small class="text-muted">
          Memantau total jam & guru pengampu tiap mapel per rombel berdasarkan mode aktif (<strong>SK</strong> / <strong>Lapangan</strong>).
          Isi angka <strong>Target JP</strong> di kotak kecil setiap kolom kelas atau gunakan tombol <strong>Set X / XI / XII</strong>.
        </small>
      </div>
      <div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">
        <input type="text" id="searchAuditMapel" class="form-control" style="width:200px;" placeholder="Cari mapel atau nama guru..." />
        <select id="filterTingkatAuditMapel" class="form-control" style="width:140px;">
          <option value="ALL">Semua Kelas (X–XII)</option>
          <option value="x_">Kelas X saja</option>
          <option value="xi_">Kelas XI saja</option>
          <option value="xii_">Kelas XII saja</option>
        </select>
        <select id="filterStatusAuditMapel" class="form-control" style="width:175px;">
          <option value="ALL">Semua Status Alokasi</option>
          <option value="SELISIH">⚠️ Belum Pas (Kurang/Lebih)</option>
          <option value="PAS">✅ Sudah Pas Target</option>
          <option value="TERISI">📘 Ada Guru Mengajar</option>
        </select>
      </div>
    </div>

    <div id="auditAlokasiRingkasanBadge" style="display:flex; flex-wrap:wrap; gap:8px; margin-bottom:10px;"></div>

    <div class="table-responsive" style="max-height:540px;">
      <table class="matrix-table" style="font-size:8.5pt;">
        <thead id="auditAlokasiHead"></thead>
        <tbody id="auditAlokasiBody"></tbody>
      </table>
    </div>
  `;

  matrixCard.parentNode.insertBefore(section, matrixCard.nextSibling);

  document.getElementById("searchAuditMapel")?.addEventListener("input", renderAuditAlokasiMapel);
  document.getElementById("filterTingkatAuditMapel")?.addEventListener("change", renderAuditAlokasiMapel);
  document.getElementById("filterStatusAuditMapel")?.addEventListener("change", renderAuditAlokasiMapel);
}

function renderAuditAlokasiMapel() {
  injectAuditAlokasiMapelUI();
  const thead = document.getElementById("auditAlokasiHead");
  const tbody = document.getElementById("auditAlokasiBody");
  const ringkasanEl = document.getElementById("auditAlokasiRingkasanBadge");
  if (!thead || !tbody) return;

  const tingkatFilter = document.getElementById("filterTingkatAuditMapel")?.value || "ALL";
  const statusFilter = document.getElementById("filterStatusAuditMapel")?.value || "ALL";
  const keyword = (document.getElementById("searchAuditMapel")?.value || "").toLowerCase().trim();

  const visibleRombels = ROMBEL_KEYS.filter(r => tingkatFilter === "ALL" || r.key.startsWith(tingkatFilter));

  let groupHeaders = "";
  if (tingkatFilter === "ALL") {
    groupHeaders = `
      <th colspan="4" class="grp-x">KELAS X</th>
      <th colspan="4" class="grp-xi">KELAS XI</th>
      <th colspan="4" class="grp-xii">KELAS XII</th>
    `;
  } else {
    const labelGrp = tingkatFilter === "x_" ? "KELAS X" : (tingkatFilter === "xi_" ? "KELAS XI" : "KELAS XII");
    const clsGrp = tingkatFilter === "x_" ? "grp-x" : (tingkatFilter === "xi_" ? "grp-xi" : "grp-xii");
    groupHeaders = `<th colspan="${visibleRombels.length}" class="${clsGrp}">${labelGrp}</th>`;
  }

  thead.innerHTML = `
    <tr>
      <th rowspan="2" style="width:42px;">Kode</th>
      <th rowspan="2" style="min-width:210px;">Mata Pelajaran & Pintasan Target</th>
      ${groupHeaders}
      <th rowspan="2" style="width:75px;">Total JP</th>
    </tr>
    <tr>
      ${visibleRombels.map(r => `<th style="min-width:95px;">${r.label.replace(/^(X|XI|XII)\s+/, "")}</th>`).join("")}
    </tr>
  `;

  const activeList = getActiveTugasList().filter(g => g.status_aktif !== "Pensiun");
  const targets = getAlokasiMapelTargets();
  const mapelCatalog = new Map();

  getMasterMapelListFromConfig().forEach(m => {
    mapelCatalog.set(m.nama.toLowerCase(), {
      kode: m.kode,
      nama: m.nama,
      perRombel: {}
    });
  });

  activeList.forEach(g => {
    const mapelRows = ensureGuruMapelRows(g);
    const namaSingkat = g.nama_guru.split(",")[0].trim();

    mapelRows.forEach(mObj => {
      const namaMapel = (mObj.mapel || "").trim();
      if (!namaMapel || namaMapel === "-") return;
      const key = namaMapel.toLowerCase();

      if (!mapelCatalog.has(key)) {
        mapelCatalog.set(key, {
          kode: deteksiKodeMapelDariConfig(namaMapel),
          nama: namaMapel,
          perRombel: {}
        });
      }

      const entry = mapelCatalog.get(key);
      ROMBEL_KEYS.forEach(r => {
        const jp = Number(mObj.jp_rombel?.[r.key] || 0);
        if (jp > 0) {
          if (!entry.perRombel[r.key]) {
            entry.perRombel[r.key] = { totalJP: 0, gurus: [] };
          }
          entry.perRombel[r.key].totalJP += jp;
          entry.perRombel[r.key].gurus.push({
            nama: namaSingkat,
            namaLengkap: g.nama_guru,
            jp: jp
          });
        }
      });
    });
  });

  let countPas = 0;
  let countKurang = 0;
  let countLebih = 0;

  const rowsHtml = Array.from(mapelCatalog.values()).map(item => {
    const mapelTargets = targets[item.nama] || {};
    let rowTotalActual = 0;
    let rowTotalTarget = 0;
    let hasSelisih = false;
    let hasPas = false;
    let hasActual = false;

    const allGuruNamesInRow = [];
    visibleRombels.forEach(r => {
      const cellData = item.perRombel[r.key];
      const actual = cellData ? cellData.totalJP : 0;
      const target = Number(mapelTargets[r.key] || 0);

      rowTotalActual += actual;
      rowTotalTarget += target;
      if (actual > 0) hasActual = true;
      if (cellData) {
        cellData.gurus.forEach(gr => allGuruNamesInRow.push(gr.namaLengkap));
      }

      if (target > 0) {
        if (actual === target) {
          hasPas = true;
          countPas++;
        } else {
          hasSelisih = true;
          if (actual < target) countKurang++;
          else countLebih++;
        }
      }
    });

    if (keyword) {
      const matchMapel = item.nama.toLowerCase().includes(keyword) || item.kode.toLowerCase() === keyword;
      const matchGuru = allGuruNamesInRow.some(nm => nm.toLowerCase().includes(keyword));
      if (!matchMapel && !matchGuru) return "";
    }

    if (statusFilter === "SELISIH" && !hasSelisih) return "";
    if (statusFilter === "PAS" && !hasPas) return "";
    if (statusFilter === "TERISI" && !hasActual) return "";

    const safeMapelArg = item.nama.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

    const cellsHtml = visibleRombels.map(r => {
      const cellData = item.perRombel[r.key];
      const actual = cellData ? cellData.totalJP : 0;
      const target = Number(mapelTargets[r.key] || 0);

      let bgStyle = "";
      let statusBadge = "";
      if (target > 0) {
        if (actual === target) {
          bgStyle = "background:#dcfce7; color:#166534;";
          statusBadge = `<span style="font-weight:700;">✅ ${actual}/${target}</span>`;
        } else if (actual < target) {
          bgStyle = "background:#fef9c3; color:#854d0e;";
          statusBadge = `<span style="font-weight:700;">⚠️ ${actual}/${target}</span>`;
        } else {
          bgStyle = "background:#fee2e2; color:#991b1b;";
          statusBadge = `<span style="font-weight:700;">⛔ ${actual}/${target}</span>`;
        }
      } else {
        bgStyle = actual > 0 ? "background:#f8fafc;" : "";
        statusBadge = actual > 0 ? `<strong>${actual} JP</strong>` : `<span class="text-muted">-</span>`;
      }

      const guruListHtml = (cellData && cellData.gurus.length > 0)
        ? cellData.gurus.map(gr => `<div style="font-size:7.5pt; line-height:1.15; color:#1e293b; margin-top:2px;" title="${gr.namaLengkap} (${gr.jp} JP)">• ${gr.nama}${cellData.gurus.length > 1 ? ` (${gr.jp})` : ""}</div>`).join("")
        : "";

      return `
        <td style="vertical-align:top; padding:4px; ${bgStyle}">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:3px; border-bottom:1px dashed rgba(0,0,0,0.12); padding-bottom:2px;">
            <div>${statusBadge}</div>
            <input type="number" min="0" max="40"
              value="${target || ""}"
              placeholder="Max"
              title="Target/Maksimal JP ${item.nama} di ${r.label}"
              style="width:38px; padding:1px 2px; font-size:7.5pt; text-align:center; border:1px solid #cbd5e1; border-radius:3px; background:#fff;"
              onchange="updateTargetAlokasiMapel('${safeMapelArg}', '${r.key}', this.value)" />
          </div>
          ${guruListHtml}
        </td>
      `;
    }).join("");

    return `
      <tr>
        <td class="cell-center"><strong>${item.kode}</strong></td>
        <td style="vertical-align:top;">
          <strong>${item.nama}</strong>
          <div style="display:flex; gap:3px; flex-wrap:wrap; margin-top:4px;">
            <button type="button" class="btn btn-outline btn-sm" style="padding:1px 5px; font-size:7pt;" onclick="terapkanTargetSatuTingkat('${safeMapelArg}', 'x_')" title="Set target JP sekaligus untuk semua jurusan Kelas X">Set X</button>
            <button type="button" class="btn btn-outline btn-sm" style="padding:1px 5px; font-size:7pt;" onclick="terapkanTargetSatuTingkat('${safeMapelArg}', 'xi_')" title="Set target JP sekaligus untuk semua jurusan Kelas XI">Set XI</button>
            <button type="button" class="btn btn-outline btn-sm" style="padding:1px 5px; font-size:7pt;" onclick="terapkanTargetSatuTingkat('${safeMapelArg}', 'xii_')" title="Set target JP sekaligus untuk semua jurusan Kelas XII">Set XII</button>
          </div>
        </td>
        ${cellsHtml}
        <td class="cell-center cell-bold" style="vertical-align:middle;">
          ${rowTotalActual} JP
          ${rowTotalTarget > 0 ? `<br/><small class="text-muted">Target: ${rowTotalTarget}</small>` : ""}
        </td>
      </tr>
    `;
  }).join("");

  tbody.innerHTML = rowsHtml || `<tr><td colspan="${visibleRombels.length + 3}" class="cell-center text-muted" style="padding:14px;">Tidak ada mata pelajaran yang sesuai dengan filter.</td></tr>`;

  if (ringkasanEl) {
    ringkasanEl.innerHTML = `
      <span class="badge badge-info">Mode Aktif: ${appState.activeMode}</span>
      <span class="badge badge-ok">✅ Sesuai Target: ${countPas} sel</span>
      <span class="badge badge-warn">⚠️ Kurang dari Target: ${countKurang} sel</span>
      <span class="badge badge-danger">⛔ Melebihi Target: ${countLebih} sel</span>
    `;
  }
}
