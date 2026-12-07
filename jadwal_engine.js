// =========================================================================
// MESIN GENERATOR & CETAK JADWAL HARIAN SMKN 1 WAKATOBI (VERSI LAPANGAN)
// =========================================================================

function initJadwalTabUI() {
  // Tambahkan tombol Tab Jadwal Harian jika belum ada
  const nav = document.querySelector(".tabs");
  if (!document.querySelector('[data-tab="tab-jadwal"]')) {
    const btn = document.createElement("button");
    btn.className = "tab-btn";
    btn.dataset.tab = "tab-jadwal";
    btn.textContent = "5. Jadwal Harian (Versi Lapangan)";
    nav.insertBefore(btn, nav.lastElementChild);

    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach(p => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-jadwal").classList.add("active");
      renderJadwalHarianGrid();
    });
  }

  // Tambahkan tombol Mode Switcher (SK Administrasi vs Lapangan) di Tab 2
  const tabTugasHeader = document.querySelector("#tab-tugas .card-header .btn-group");
  if (tabTugasHeader && !document.getElementById("switchModeTugas")) {
    const modeSelect = document.createElement("select");
    modeSelect.id = "switchModeTugas";
    modeSelect.className = "form-control select-sm";
    modeSelect.style.borderColor = "#4f46e5";
    modeSelect.style.fontWeight = "700";
    modeSelect.innerHTML = `
      <option value="SK">📋 Mode 1: Pembagian Tugas SK (Administrasi)</option>
      <option value="LAPANGAN">🏫 Mode 2: Pembagian Tugas Lapangan (Acuan Jadwal)</option>
    `;
    tabTugasHeader.prepend(modeSelect);

    modeSelect.addEventListener("change", (e) => {
      appState.activeMode = e.target.value;
      if (appState.activeMode === "LAPANGAN" && (!appState.tugas_lapangan || appState.tugas_lapangan.length === 0)) {
        appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas));
      }
      renderMatrix();
    });
  }
}

// Menandai guru pensiun di Semester Genap (1 klik)
function toggleStatusPensiun(idx) {
  const list = getActiveTugasList();
  const g = list[idx];
  const isPensiun = g.status_aktif === "Pensiun";
  g.status_aktif = isPensiun ? "Aktif" : "Pensiun";
  if (!isPensiun) {
    g.keterangan = "PENSIUN SEMESTER GENAP — Slot JP perlu dialihkan";
  } else {
    g.keterangan = "";
  }
  renderMatrix();
}

function getActiveTugasList() {
  if (appState.activeMode === "LAPANGAN") {
    if (!appState.tugas_lapangan) appState.tugas_lapangan = JSON.parse(JSON.stringify(appState.tugas));
    return appState.tugas_lapangan;
  }
  return appState.tugas;
}

// Auto-Generate Jadwal Harian Senin-Sabtu bebas bentrok dari Data Versi Lapangan
function autoGenerateJadwalHarian() {
  const sumberTugas = (appState.tugas_lapangan && appState.tugas_lapangan.length > 0)
    ? appState.tugas_lapangan
    : appState.tugas;

  // Bangun antrean paket JP per rombel (dibagi blok 2-3 JP agar tidak terpecah 1 JP)
  const rombelQueues = {};
  ROMBEL_KEYS.forEach(r => rombelQueues[r.key] = []);

  sumberTugas.forEach(g => {
    if (g.status_aktif === "Pensiun") return;
    const kodeGuruObj = KODE_GURU_SMKN1.find(k =>
      k.nama.toLowerCase().includes(g.nama_guru.split(",")[0].toLowerCase())
    );
    const kodeGuru = kodeGuruObj ? kodeGuruObj.kode : (g.kode_guru || g.urutan);
    const kodeMapel = deteksiKodeMapelUtama(g.mapel_diampu || []);

    ROMBEL_KEYS.forEach(r => {
      let sisaJP = Number(g.jp_rombel?.[r.key] || 0);
      while (sisaJP > 0) {
        const blok = sisaJP >= 4 ? 2 : sisaJP; // Pecah maksimal 2-3 JP per sesi pertemuan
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

  // Inisialisasi struktur jadwal Senin-Sabtu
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

  // Alokasi slot per rombel dengan pengecekan bentrok kode_guru lintas rombel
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
            // Cek kelas kosong
            if (baris.slots[r.key].length > 0) { cocok = false; break; }
            // Cek guru tidak bentrok di kelas lain pada jam yang sama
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
  alert("Jadwal Pelajaran Harian (Senin–Sabtu) berhasil di-generate tanpa bentrok jam guru!");
}

function deteksiKodeMapelUtama(mapelList) {
  const txt = mapelList.join(" ").toLowerCase();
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

// Render Grid Jadwal di Layar + Validasi Bentrok Real-Time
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

      // Hitung frekuensi kode guru pada jam ini untuk deteksi bentrok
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

// Edit cepat sel jadwal (mendukung single guru "A 8" atau team teaching "O 25 / L 10")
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

// Cetak Jadwal Harian Lengkap (Hal 1: Senin-Rabu, Hal 2: Kamis-Sabtu, Hal 3: Kode Guru & Kode Mapel)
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

  // Halaman 3: Tabel Legenda Kode Guru (1-32) & Kode Mata Pelajaran (A-T)
  const aktifGurus = KODE_GURU_SMKN1.filter(k => {
    const found = getActiveTugasList().find(t => t.nama_guru.toLowerCase().includes(k.nama.split(",")[0].toLowerCase()));
    return !found || found.status_aktif !== "Pensiun";
  });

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
