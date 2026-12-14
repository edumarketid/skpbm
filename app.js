let appState = {
  dokumen: null,
  tugas: [],
  guru_wali: [],
  piket: []
};

let allPeriods = [];
let modalTempTugas = [];

document.addEventListener("DOMContentLoaded", async () => {
  initTabs();
  initSelectTugasDropdown();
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
      document.getElementById(target).classList.add("active");
      if (target === "tab-preview") renderPreview();
    });
  });
}

function initSelectTugasDropdown() {
  const sel = document.getElementById("selectTambahTugas");
  sel.innerHTML = `<option value="">-- Pilih Tugas Tambahan Standar --</option>` +
    MASTER_TUGAS_TAMBAHAN.map(t => `<option value="${t.nama}|${t.jp}">${t.nama} (${t.jp} JP)</option>`).join("");
}

function bindEvents() {
  document.getElementById("btnCloneGenap").addEventListener("click", cloneGanjilToGenap);
  document.getElementById("btnSaveAll").addEventListener("click", saveToSupabase);
  document.getElementById("btnSyncMaster").addEventListener("click", syncFromMasterSupabase);
  document.getElementById("btnExportExcel").addEventListener("click", exportToExcel);
  document.getElementById("btnPrintSK").addEventListener("click", () => {
    renderPreview();
    window.print();
  });

  document.getElementById("searchGuru").addEventListener("input", renderMatrix);
  document.getElementById("filterStatusBeban").addEventListener("change", renderMatrix);
  document.getElementById("filterPrintBagian").addEventListener("change", renderPreview);

  document.getElementById("btnTambahGuru").addEventListener("click", () => {
    appState.tugas.push({
      urutan: appState.tugas.length + 1,
      nama_guru: "Guru Baru",
      nip: "",
      tugas_tambahan: [{ nama: "Guru Wali", jp: 2 }],
      mapel_diampu: [],
      jp_rombel: {},
      keterangan: ""
    });
    renderAll();
    openModalGuru(appState.tugas.length - 1);
  });

  document.getElementById("btnAutoDistribusiWali").addEventListener("click", autoDistributeGuruWaliFromSupabase);
  document.getElementById("btnTambahGuruWali").addEventListener("click", () => {
    const nama = prompt("Masukkan Nama Guru Wali:");
    if (!nama) return;
    appState.guru_wali.push({ urutan: appState.guru_wali.length + 1, nama_guru: nama, siswa_binaan: [] });
    renderGuruWali();
  });

  // Sync input form Tab 1 ke state
  ["inpTahunAjaran", "inpSemester", "inpNomorSK", "inpTanggalSK", "inpTanggalRapat", "inpKaldik", "inpKepsekJabatan", "inpKepsekNama", "inpKepsekNip"]
    .forEach(id => {
      document.getElementById(id).addEventListener("input", syncFormToDokumen);
    });

  document.getElementById("selectPeriode").addEventListener("change", async (e) => {
    const val = e.target.value;
    if (val === "LOCAL_GENAP") {
      loadDefaultGenapFromSeed();
    } else if (val === "LOCAL_GANJIL") {
      appState = JSON.parse(JSON.stringify(SEED_GANJIL_2026));
      renderAll();
    } else if (supabaseClient) {
      await loadPeriodFromSupabase(val);
    }
  });
}

async function loadInitialData() {
  const badge = document.getElementById("dbStatusBadge");
  if (!supabaseClient) {
    badge.className = "badge badge-warn";
    badge.textContent = "Mode Offline/Lokal (Isi Anon Key di config.js)";
    populatePeriodDropdown([]);
    loadDefaultGenapFromSeed();
    return;
  }

  try {
    const { data, error } = await supabaseClient
      .from("sk_dokumen")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;
    badge.className = "badge badge-ok";
    badge.textContent = "Terhubung Supabase SMKN 1 Wakatobi";
    allPeriods = data || [];
    populatePeriodDropdown(allPeriods);

    if (allPeriods.length > 0) {
      await loadPeriodFromSupabase(allPeriods[0].id);
    } else {
      loadDefaultGenapFromSeed();
    }
  } catch (err) {
    console.warn("Supabase fallback:", err.message);
    badge.className = "badge badge-warn";
    badge.textContent = "Tabel sk_* belum dibuat / Offline";
    populatePeriodDropdown([]);
    loadDefaultGenapFromSeed();
  }
}

function populatePeriodDropdown(list) {
  const sel = document.getElementById("selectPeriode");
  let opts = list.map(d => `<option value="${d.id}">[Cloud] ${d.semester} ${d.tahun_ajaran} (${d.nomor_sk})</option>`).join("");
  opts += `<option value="LOCAL_GENAP">[Template Siap Pakai] Genap 2026/2027 (Plt. Kepsek)</option>`;
  opts += `<option value="LOCAL_GANJIL">[Baseline] Ganjil 2026/2027 (SK 042)</option>`;
  sel.innerHTML = opts;
}

function transformGanjilToGenap(ganjilData) {
  const clone = JSON.parse(JSON.stringify(ganjilData));
  clone.dokumen = {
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

  // 1. Keluarkan Alm. Nuddin Majido dari daftar aktif
  clone.tugas = clone.tugas.filter(g => !g.nama_guru.toLowerCase().includes("nuddin majido"));

  // 2. Promosikan Abdul Kaharuddin menjadi Plt. Kepala Sekolah (24 JP) & tandai 24 JP PAI untuk redistribusi
  const idxKahar = clone.tugas.findIndex(g => g.nama_guru.toLowerCase().includes("abdul kaharuddin"));
  if (idxKahar !== -1) {
    const kahar = clone.tugas.splice(idxKahar, 1)[0];
    kahar.tugas_tambahan = [{ nama: "Plt. Kepala Sekolah", jp: 24 }];
    kahar.keterangan = "Plt. Kepsek (24 JP PAI di kelas X & XI perlu diredistribusi)";
    clone.tugas.unshift(kahar);
  }

  // Rapikan nomor urut
  clone.tugas.forEach((g, idx) => g.urutan = idx + 1);

  // 3. Perbarui daftar Piket (hapus nama yang sudah wafat jika ada)
  clone.piket.forEach(p => {
    p.anggota = p.anggota.filter(a => !a.nama.toLowerCase().includes("nuddin majido"));
  });

  return clone;
}

function loadDefaultGenapFromSeed() {
  appState = transformGanjilToGenap(SEED_GANJIL_2026);
  renderAll();
}

function cloneGanjilToGenap() {
  if (!confirm("Salin struktur Semester Ganjil 2026/2027 ke Semester Genap 2026/2027?\n\nPerubahan otomatis:\n1. Kepala Sekolah diubah menjadi Plt. Kepala Sekolah: Abdul Kaharuddin, S.Pd.I.\n2. Wakasek Kurikulum tetap Ibu Rahmatia, S.Pd., Gr.\n3. Jam PKL tetap.")) return;
  appState = transformGanjilToGenap(SEED_GANJIL_2026);
  renderAll();
  alert("Berhasil! Data Semester Genap 2026/2027 siap diedit. Jangan lupa klik 'Simpan ke Supabase'.");
}

async function loadPeriodFromSupabase(skId) {
  const [resDok, resTugas, resWali, resPiket] = await Promise.all([
    supabaseClient.from("sk_dokumen").select("*").eq("id", skId).single(),
    supabaseClient.from("sk_pembagian_tugas").select("*").eq("sk_id", skId).order("urutan"),
    supabaseClient.from("sk_guru_wali").select("*").eq("sk_id", skId).order("urutan"),
    supabaseClient.from("sk_piket").select("*").eq("sk_id", skId).order("urutan_hari")
  ]);

  if (resDok.error) return alert("Gagal memuat dokumen: " + resDok.error.message);
  appState = {
    dokumen: resDok.data,
    tugas: resTugas.data || [],
    guru_wali: resWali.data || [],
    piket: resPiket.data || []
  };
  renderAll();
}

async function saveToSupabase() {
  if (!supabaseClient) {
    alert("Koneksi Supabase belum dikonfigurasi di config.js. Data tetap tersimpan sementara di sesi browser.");
    return;
  }

  syncFormToDokumen();
  const btn = document.getElementById("btnSaveAll");
  btn.disabled = true;
  btn.textContent = "Menyimpan...";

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

    const { data: savedDok, error: errDok } = await supabaseClient
      .from("sk_dokumen")
      .upsert(dokPayload, { onConflict: "tahun_ajaran,semester" })
      .select()
      .single();

    if (errDok) throw errDok;
    const skId = savedDok.id;
    appState.dokumen.id = skId;

    // Reset & insert ulang detail agar urutan sinkron 100%
    await Promise.all([
      supabaseClient.from("sk_pembagian_tugas").delete().eq("sk_id", skId),
      supabaseClient.from("sk_guru_wali").delete().eq("sk_id", skId),
      supabaseClient.from("sk_piket").delete().eq("sk_id", skId)
    ]);

    const tugasRows = appState.tugas.map((g, idx) => ({
      sk_id: skId,
      urutan: idx + 1,
      nama_guru: g.nama_guru,
      nip: g.nip || "",
      tugas_tambahan: g.tugas_tambahan || [],
      mapel_diampu: g.mapel_diampu || [],
      jp_rombel: g.jp_rombel || {},
      keterangan: g.keterangan || ""
    }));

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

    const [r1, r2, r3] = await Promise.all([
      supabaseClient.from("sk_pembagian_tugas").insert(tugasRows),
      supabaseClient.from("sk_guru_wali").insert(waliRows),
      supabaseClient.from("sk_piket").insert(piketRows)
    ]);

    if (r1.error) throw r1.error;
    if (r2.error) throw r2.error;
    if (r3.error) throw r3.error;

    alert(`Berhasil menyimpan SK Pembagian Tugas (${dokPayload.semester} ${dokPayload.tahun_ajaran}) ke Supabase!`);
    await loadInitialData();
  } catch (err) {
    alert("Gagal menyimpan ke Supabase: " + err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = "💾 Simpan ke Supabase";
  }
}

async function syncFromMasterSupabase() {
  if (!supabaseClient) return alert("Supabase belum terhubung.");
  try {
    const { data: gurus, error } = await supabaseClient.from("guru").select("*");
    if (error) throw error;
    if (!gurus || gurus.length === 0) return alert("Tabel master guru kosong.");

    let added = 0;
    gurus.forEach(mg => {
      const nama = mg.nama_guru || mg.nama || "";
      if (!nama || nama.toLowerCase().includes("nuddin majido")) return;
      const exists = appState.tugas.some(t => t.nama_guru.toLowerCase().includes(nama.split(",")[0].toLowerCase()));
      if (!exists) {
        appState.tugas.push({
          urutan: appState.tugas.length + 1,
          nama_guru: nama,
          nip: mg.nip || "",
          tugas_tambahan: [{ nama: "Guru Wali", jp: 2 }],
          mapel_diampu: mg.mapel ? [mg.mapel] : [],
          jp_rombel: {},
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
  if (!supabaseClient) return alert("Fitur ini menarik daftar siswa aktif dari tabel 'siswa' di Supabase.");
  try {
    const { data: siswaList, error } = await supabaseClient.from("siswa").select("*").order("kelas");
    if (error) throw error;
    if (!siswaList || siswaList.length === 0) return alert("Data siswa tidak ditemukan di tabel siswa.");

    // Acak merata ke seluruh guru (kecuali Plt. Kepala Sekolah)
    const guruEligible = appState.tugas.filter(g => !(g.tugas_tambahan || []).some(t => t.nama.toLowerCase().includes("kepala sekolah")));
    const buckets = guruEligible.map((g, idx) => ({ urutan: idx + 1, nama_guru: g.nama_guru, siswa_binaan: [] }));

    siswaList.forEach((s, i) => {
      const target = buckets[i % buckets.length];
      target.siswa_binaan.push({
        nama: s.nama_siswa || s.nama || "Siswa",
        jk: s.jenis_kelamin || s.jk || "L",
        rombel: s.kelas || s.rombel || "-"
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
  updateKPI();
}

function renderAll() {
  const dok = appState.dokumen;
  document.getElementById("inpTahunAjaran").value = dok.tahun_ajaran || "2026/2027";
  document.getElementById("inpSemester").value = dok.semester || "Genap";
  document.getElementById("inpNomorSK").value = dok.nomor_sk || "";
  document.getElementById("inpTanggalSK").value = dok.tanggal_sk || "";
  document.getElementById("inpTanggalRapat").value = dok.tanggal_rapat || "";
  document.getElementById("inpKaldik").value = dok.nomor_kaldik || "";
  document.getElementById("inpKepsekJabatan").value = dok.kepsek_jabatan || "";
  document.getElementById("inpKepsekNama").value = dok.kepsek_nama || "";
  document.getElementById("inpKepsekNip").value = dok.kepsek_nip || "";

  renderMatrix();
  renderGuruWali();
  renderPiket();
  updateKPI();
}

function renderMatrix() {
  const tbody = document.getElementById("matrixBody");
  const tfoot = document.getElementById("matrixFoot");
  const keyword = document.getElementById("searchGuru").value.toLowerCase();
  const filterStatus = document.getElementById("filterStatusBeban").value;

  const rombelSums = {};
  ROMBEL_KEYS.forEach(r => rombelSums[r.key] = 0);
  let totalIntra = 0, totalTgs = 0, totalBbn = 0;

  // Hitung total rombel keseluruhan dulu
  appState.tugas.forEach(g => {
    ROMBEL_KEYS.forEach(r => rombelSums[r.key] += Number(g.jp_rombel?.[r.key] || 0));
  });

  const rows = appState.tugas.map((g, idx) => {
    const sumIntra = ROMBEL_KEYS.reduce((acc, r) => acc + Number(g.jp_rombel?.[r.key] || 0), 0);
    const sumTgs = (g.tugas_tambahan || []).reduce((acc, t) => acc + Number(t.jp || 0), 0);
    const bbn = sumIntra + sumTgs;
    totalIntra += sumIntra;
    totalTgs += sumTgs;
    totalBbn += bbn;

    const isRedistribusi = (g.keterangan || "").toLowerCase().includes("redistribusi");
    const matchText = g.nama_guru.toLowerCase().includes(keyword) || (g.mapel_diampu || []).join(" ").toLowerCase().includes(keyword);
    if (!matchText) return "";
    if (filterStatus === "KURANG" && bbn >= 24) return "";
    if (filterStatus === "LEBIH" && bbn <= 40) return "";
    if (filterStatus === "REDISTRIBUSI" && !isRedistribusi) return "";

    const rowClass = isRedistribusi ? "row-redistribusi" : (bbn < 24 || bbn > 40 ? "row-warning" : "");
    const badgeBbn = bbn < 24
      ? `<span class="badge badge-danger">${bbn} JP</span>`
      : (bbn > 40 ? `<span class="badge badge-warn">${bbn} JP</span>` : `<span class="badge badge-ok">${bbn} JP</span>`);

    const tgsHtml = (g.tugas_tambahan || []).map((t, i) => `<div>${i + 1}. ${t.nama} <strong>(${t.jp})</strong></div>`).join("");
    const mapelHtml = (g.mapel_diampu || []).map((m, i) => `<div>${i + 1}. ${m}</div>`).join("");

    const rombelInputs = ROMBEL_KEYS.map(r => {
      const val = Number(g.jp_rombel?.[r.key] || 0);
      return `<td class="cell-center">
        <input type="number" min="0" max="40" class="jp-input ${val > 0 ? "jp-nonzero" : ""}"
          value="${val || ""}" onchange="updateCellJP(${idx}, '${r.key}', this.value)" />
      </td>`;
    }).join("");

    return `
      <tr class="${rowClass}">
        <td class="cell-center">${idx + 1}</td>
        <td><strong>${g.nama_guru}</strong>${g.nip ? `<br/><small class="text-muted">${g.nip}</small>` : ""}</td>
        <td>${tgsHtml || "-"}</td>
        <td>${mapelHtml || "-"}</td>
        ${rombelInputs}
        <td class="cell-center cell-bold">${sumIntra}</td>
        <td class="cell-center cell-bold">${sumTgs}</td>
        <td class="cell-center">${badgeBbn}</td>
        <td><small>${g.keterangan || ""}</small></td>
        <td class="cell-center"><button class="btn btn-outline btn-sm" onclick="openModalGuru(${idx})">✏️ Edit</button></td>
      </tr>
    `;
  }).join("");

  tbody.innerHTML = rows;

  const footCells = ROMBEL_KEYS.map(r => {
    const v = rombelSums[r.key];
    const cls = v === 50 ? "rombel-ok" : "rombel-diff";
    return `<td class="${cls}" title="Target: 50 JP">${v}</td>`;
  }).join("");

  tfoot.innerHTML = `
    <tr>
      <td colspan="4">TOTAL JAM PER MINGGU (Target 50 JP / Rombel)</td>
      ${footCells}
      <td>${totalIntra}</td>
      <td>${totalTgs}</td>
      <td>${totalBbn}</td>
      <td colspan="2"></td>
    </tr>
  `;
  updateKPI();
}

function updateCellJP(guruIdx, rombelKey, rawVal) {
  const val = Math.max(0, parseInt(rawVal, 10) || 0);
  if (!appState.tugas[guruIdx].jp_rombel) appState.tugas[guruIdx].jp_rombel = {};
  appState.tugas[guruIdx].jp_rombel[rombelKey] = val;
  renderMatrix();
}

function updateKPI() {
  const totalGuru = appState.tugas.length;
  let totalIntra = 0, validCount = 0, kurangCount = 0;

  const rombelSums = {};
  ROMBEL_KEYS.forEach(r => rombelSums[r.key] = 0);

  appState.tugas.forEach(g => {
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

  document.getElementById("kpiTotalGuru").textContent = `${totalGuru} GTK`;
  document.getElementById("kpiKepsekInfo").textContent = `${appState.dokumen.kepsek_jabatan}: ${appState.dokumen.kepsek_nama}`;
  document.getElementById("kpiTotalJP").textContent = `${totalIntra} JP`;
  document.getElementById("kpiValidBeban").textContent = `${validCount} / ${totalGuru} Valid`;
  document.getElementById("kpiAlertBeban").textContent = kurangCount > 0 ? `${kurangCount} guru < 24 JP` : "Semua memenuhi ≥ 24 JP";
  document.getElementById("kpiValidRombel").textContent = `${pasRombel} / 12 Rombel Pas`;
}

/* MODAL EDIT GURU */
function openModalGuru(idx) {
  const g = appState.tugas[idx];
  document.getElementById("editIndex").value = idx;
  document.getElementById("editNama").value = g.nama_guru;
  document.getElementById("editNip").value = g.nip || "";
  document.getElementById("editMapel").value = (g.mapel_diampu || []).join("\n");
  document.getElementById("editKet").value = g.keterangan || "";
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
  const customJP = parseInt(document.getElementById("customTugasJP").value, 10) || 0;

  if (customNama) {
    modalTempTugas.push({ nama: customNama, jp: customJP });
    document.getElementById("customTugasNama").value = "";
  } else if (selVal) {
    const [nama, jp] = selVal.split("|");
    modalTempTugas.push({ nama, jp: parseInt(jp, 10) });
    document.getElementById("selectTambahTugas").value = "";
  }
  renderModalTugasTags();
}

function removeTugasTambahanItem(i) {
  modalTempTugas.splice(i, 1);
  renderModalTugasTags();
}

function saveModalGuru() {
  const idx = parseInt(document.getElementById("editIndex").value, 10);
  const g = appState.tugas[idx];
  g.nama_guru = document.getElementById("editNama").value.trim();
  g.nip = document.getElementById("editNip").value.trim();
  g.mapel_diampu = document.getElementById("editMapel").value.split("\n").map(s => s.trim()).filter(Boolean);
  g.tugas_tambahan = modalTempTugas;
  g.keterangan = document.getElementById("editKet").value.trim();
  closeModalGuru();
  renderAll();
}

function deleteGuruRow() {
  const idx = parseInt(document.getElementById("editIndex").value, 10);
  if (!confirm(`Hapus ${appState.tugas[idx].nama_guru} dari pembagian tugas?`)) return;
  appState.tugas.splice(idx, 1);
  closeModalGuru();
  renderAll();
}

/* RENDER GURU WALI */
function renderGuruWali() {
  const wrap = document.getElementById("waliContainer");
  wrap.innerHTML = appState.guru_wali.map((gw, gIdx) => {
    const items = (gw.siswa_binaan || []).map((s, sIdx) => `
      <li>
        <span>${sIdx + 1}. <strong>${s.nama}</strong> (${s.jk}) — <em>${s.rombel}</em></span>
        <button class="btn btn-danger btn-sm" onclick="removeSiswaWali(${gIdx}, ${sIdx})">&times;</button>
      </li>
    `).join("");

    return `
      <div class="sub-card">
        <div class="sub-card-head">
          <strong>${gIdx + 1}. ${gw.nama_guru}</strong>
          <button class="btn btn-outline btn-sm" onclick="addSiswaWali(${gIdx})">+ Siswa</button>
        </div>
        <ul class="mini-list">${items || "<li><small>Belum ada siswa binaan</small></li>"}</ul>
      </div>
    `;
  }).join("");
}

function addSiswaWali(gIdx) {
  const nama = prompt("Nama Siswa Binaan:");
  if (!nama) return;
  const jk = prompt("Jenis Kelamin (L / P):", "L") || "L";
  const rombel = prompt("Rombel (contoh: X TKJ):", "X TKJ") || "X TKJ";
  appState.guru_wali[gIdx].siswa_binaan.push({ nama, jk: jk.toUpperCase(), rombel });
  renderGuruWali();
}

function removeSiswaWali(gIdx, sIdx) {
  appState.guru_wali[gIdx].siswa_binaan.splice(sIdx, 1);
  renderGuruWali();
}

/* RENDER PIKET */
/* RENDER PIKET (DENGAN TOMBOL GESER ATAS/BAWAH & TOGGLE PERAN) */
function renderPiket() {
  const wrap = document.getElementById("piketContainer");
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
            <button class="btn btn-outline btn-sm" onclick="sortKoordinatorKeAtas(${pIdx})" title="Otomatis tempatkan Koordinator di nomor 1">⭐ Koordinator #1</button>
            <button class="btn btn-outline btn-sm" onclick="addAnggotaPiket(${pIdx})">+ Guru</button>
          </div>
        </div>
        <ul class="mini-list">${items}</ul>
      </div>
    `;
  }).join("");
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

/* PREVIEW & PRINT */
function renderPreview() {
  const filter = document.getElementById("filterPrintBagian").value;
  const html = buildFullSKHtml(appState, filter);
  document.getElementById("printPreviewWrapper").innerHTML = html;
  document.getElementById("printArea").innerHTML = html;
}

/* EKSPOR EXCEL (.XLSX) */
function exportToExcel() {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Lampiran II Pembagian Tugas
  const header = ["No", "Nama Guru", "NIP", "Tugas Tambahan", "Mata Pelajaran", ...ROMBEL_KEYS.map(r => r.label), "Jml Jam", "Tgs Tambahan", "Total Beban", "Keterangan"];
  const rows = appState.tugas.map((g, idx) => {
    const intra = ROMBEL_KEYS.reduce((a, r) => a + Number(g.jp_rombel?.[r.key] || 0), 0);
    const tgs = (g.tugas_tambahan || []).reduce((a, t) => a + Number(t.jp || 0), 0);
    return [
      idx + 1,
      g.nama_guru,
      g.nip || "",
      (g.tugas_tambahan || []).map(t => `${t.nama} (${t.jp} JP)`).join("; "),
      (g.mapel_diampu || []).join("; "),
      ...ROMBEL_KEYS.map(r => Number(g.jp_rombel?.[r.key] || 0)),
      intra,
      tgs,
      intra + tgs,
      g.keterangan || ""
    ];
  });
  const ws1 = XLSX.utils.aoa_to_sheet([header, ...rows]);
  XLSX.utils.book_append_sheet(wb, ws1, "Lampiran II Pembagian Tugas");

  // Sheet 2: Lampiran III Guru Wali
  const waliHeader = ["No", "Nama Guru Wali", "No Siswa", "Nama Siswa Binaan", "JK", "Rombel"];
  const waliRows = [];
  appState.guru_wali.forEach((gw, idx) => {
    (gw.siswa_binaan || []).forEach((s, sIdx) => {
      waliRows.push([idx + 1, gw.nama_guru, sIdx + 1, s.nama, s.jk, s.rombel]);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([waliHeader, ...waliRows]), "Lampiran III Guru Wali");

  // Sheet 3: Lampiran IV Piket
  const piketHeader = ["Hari", "No", "Nama Guru", "Keterangan"];
  const piketRows = [];
  appState.piket.forEach(p => {
    (p.anggota || []).forEach((a, idx) => {
      piketRows.push([p.hari, idx + 1, a.nama, a.peran]);
    });
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([piketHeader, ...piketRows]), "Lampiran IV Piket");

  XLSX.writeFile(wb, `SK_Pembagian_Tugas_${appState.dokumen.semester}_${appState.dokumen.tahun_ajaran.replace("/", "-")}_SMKN1_Wakatobi.xlsx`);
}
// =========================================================================
// MESIN GENERATOR & CETAK JADWAL HARIAN SMKN 1 WAKATOBI (BUILT-IN APP.JS)
// =========================================================================

const MASTER_KODE_MAPEL = [
  { kode: "A", nama: "Pendidikan Agama Islam & Budi Pekerti" },
  { kode: "B", nama: "Pendidikan Pancasila" },
  { kode: "C", nama: "Bahasa Indonesia" },
  { kode: "D", nama: "Matematika" },
  { kode: "E", nama: "Sejarah" },
  { kode: "F", nama: "Bahasa Inggris" },
  { kode: "G", nama: "Seni Rupa" },
  { kode: "H", nama: "Muatan Lokal Potensi Daerah" },
  { kode: "J", nama: "Pendidikan Jasmani Olahraga dan Kesehatan (PJOK)" },
  { kode: "K", nama: "Informatika" },
  { kode: "L", nama: "Projek Ilmu Pengetahuan Alam dan Sosial (IPAS)" },
  { kode: "M", nama: "Kreativitas, Inovasi dan Kewirausahaan (KIK)" },
  { kode: "N", nama: "Dasar-Dasar Program Keahlian" },
  { kode: "O", nama: "Teknik Kendaraan Ringan Fase F (Kelas XI-XII)" },
  { kode: "P", nama: "Teknik Komputer dan Jaringan Fase F (Kelas XI-XII)" },
  { kode: "Q", nama: "Agribisnis Perikanan Air Payau dan Laut Fase F (Kelas XI-XII)" },
  { kode: "R", nama: "Perhotelan Fase F (Kelas XI-XII)" },
  { kode: "S", nama: "Bimbingan dan Konseling (Bimbingan Klasikal)" },
  { kode: "T", nama: "Praktek Kerja Lapangan (Pembimbingan Laporan/Evaluasi)" }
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

function getActiveTugasList() {
  if (appState.activeMode === "LAPANGAN") {
    if (!appState.tugas_lapangan || appState.tugas_lapangan.length === 0) {
      appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas));
    }
    return appState.tugas_lapangan;
  }
  return appState.tugas;
}

function toggleStatusPensiun(idx) {
  const list = getActiveTugasList();
  const g = list[idx];
  const isPensiun = g.status_aktif === "Pensiun";
  g.status_aktif = isPensiun ? "Aktif" : "Pensiun";
  g.keterangan = !isPensiun ? "PENSIUN SEMESTER GENAP — Slot JP perlu dialihkan" : "";
  renderMatrix();
}

function deteksiKodeMapelUtama(mapelList) {
  const txt = (mapelList || []).join(" ").toLowerCase();
  if (txt.includes("agama")) return "A";
  if (txt.includes("pancasila")) return "B";
  if (txt.includes("indonesia")) return "C";
  if (txt.includes("matematika")) return "D";
  if (txt.includes("sejarah")) return "E";
  if (txt.includes("inggris")) return "F";
  if (txt.includes("seni")) return "G";
  if (txt.includes("mulok") || txt.includes("potensi daerah")) return "H";
  if (txt.includes("jasmani") || txt.includes("pjok")) return "J";
  if (txt.includes("informatika")) return "K";
  if (txt.includes("ipas")) return "L";
  if (txt.includes("kreativitas") || txt.includes("kewirausahaan")) return "M";
  if (txt.includes("dasar-dasar")) return "N";
  if (txt.includes("kendaraan ringan") || txt.includes("otomotif")) return "O";
  if (txt.includes("komputer dan jaringan") || txt.includes("tjkt")) return "P";
  if (txt.includes("perikanan") || txt.includes("appl")) return "Q";
  if (txt.includes("perhotelan")) return "R";
  if (txt.includes("bimbingan")) return "S";
  if (txt.includes("praktek kerja")) return "T";
  return "R";
}

function autoGenerateJadwalHarian() {
  const sumberTugas = (appState.tugas_lapangan && appState.tugas_lapangan.length > 0)
    ? appState.tugas_lapangan
    : appState.tugas;

  const rombelQueues = {};
  ROMBEL_KEYS.forEach(r => rombelQueues[r.key] = []);

  sumberTugas.forEach((g, idx) => {
    if (g.status_aktif === "Pensiun") return;
    const kodeGuru = g.kode_guru || (idx + 1);
    const kodeMapel = deteksiKodeMapelUtama(g.mapel_diampu);

    ROMBEL_KEYS.forEach(r => {
      let sisaJP = Number(g.jp_rombel?.[r.key] || 0);
      while (sisaJP > 0) {
        const blok = sisaJP >= 4 ? 2 : sisaJP;
        rombelQueues[r.key].push({
          kode_mapel: kodeMapel,
          kode_guru: kodeGuru,
          nama_guru: g.nama_guru,
          durasi: blok
        });
        sisaJP -= blok;
      }
    });
  });

  const jadwalBaru = {};
  const hariList = Object.keys(JADWAL_TEMPLATE_WAKTU);

  hariList.forEach(hari => {
    jadwalBaru[hari] = JADWAL_TEMPLATE_WAKTU[hari].map(slot => {
      if (slot.tipe === "NON_PBM") return { ...slot };
      const rowSlots = {};
      ROMBEL_KEYS.forEach(r => rowSlots[r.key] = []);
      return { ...slot, slots: rowSlots };
    });
  });

  ROMBEL_KEYS.forEach(r => {
    const queue = rombelQueues[r.key];
    for (const paket of queue) {
      let ditempatkan = false;
      for (const hari of hariList) {
        const pbmRows = jadwalBaru[hari].filter(row => row.tipe === "PBM");
        for (let i = 0; i <= pbmRows.length - paket.durasi; i++) {
          let cocok = true;
          for (let d = 0; d < paket.durasi; d++) {
            const baris = pbmRows[i + d];
            if (baris.slots[r.key].length > 0) { cocok = false; break; }
            const bentrok = ROMBEL_KEYS.some(otherR =>
              baris.slots[otherR.key].some(item => item.kode_guru === paket.kode_guru)
            );
            if (bentrok) { cocok = false; break; }
          }
          if (cocok) {
            for (let d = 0; d < paket.durasi; d++) {
              pbmRows[i + d].slots[r.key].push({
                kode_mapel: paket.kode_mapel,
                kode_guru: paket.kode_guru
              });
            }
            ditempatkan = true;
            break;
          }
        }
        if (ditempatkan) break;
      }
    }
  });

  appState.jadwal_harian = jadwalBaru;
  renderJadwalHarianGrid();
  alert("Jadwal Pelajaran Harian (Senin–Sabtu) berhasil di-generate tanpa bentrok!");
}

function renderJadwalHarianGrid() {
  const container = document.getElementById("jadwalHarianContainer");
  if (!container) return;

  if (!appState.jadwal_harian) {
    autoGenerateJadwalHarian();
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
        if (isBentrok) bentrokCount++;
        const labelStr = items.map(it => `${it.kode_mapel} ${it.kode_guru}`).join(" / ");
        return `
          <td class="cell-center ${isBentrok ? "rombel-diff" : ""}"
              style="cursor:pointer; font-weight:700;"
              title="${isBentrok ? "BENTROK: Guru mengajar di 2 kelas bersamaan!" : "Klik untuk ubah kode (mis: A 8 atau O 25 / L 10)"}"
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
      : "✅ 0 Bentrok Guru — Jadwal Valid";
  }

  container.innerHTML = html;
}

function editSlotJadwal(hari, rowIdx, rombelKey) {
  const row = appState.jadwal_harian[hari][rowIdx];
  const currentStr = (row.slots[rombelKey] || []).map(it => `${it.kode_mapel} ${it.kode_guru}`).join(" / ");
  const input = prompt(
    `Edit Jadwal ${hari} Jam ke-${row.jam_ke} (${rombelKey.replace("_", " ")}):\nFormat: KODE_MAPEL KODE_GURU (Contoh: A 8 atau O 25 / L 10)\nKosongkan untuk menghapus:`,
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

  const aktifGurus = getActiveTugasList()
    .filter(g => g.status_aktif !== "Pensiun")
    .map((g, i) => ({ kode: g.kode_guru || (i + 1), nama: g.nama_guru.toUpperCase() }));

  const maxRows = Math.max(aktifGurus.length, MASTER_KODE_MAPEL.length);
  let legendRows = "";
  for (let i = 0; i < maxRows; i++) {
    const g = aktifGurus[i];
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
