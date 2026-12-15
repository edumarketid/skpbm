// =========================================================================
// PRINT.JS UTUH — FORMAT CETAK F4 SK, LAMPIRAN I–IV & SK WAKASEK KOLEKTIF
// =========================================================================

function formatTanggalIndo(isoDate) {
  if (!isoDate) return "-";
  const bulan = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
  const d = new Date(isoDate + "T00:00:00");
  if (isNaN(d.getTime())) return isoDate;
  return `${d.getDate()} ${bulan[d.getMonth()]} ${d.getFullYear()}`;
}

function getBucketLogoUrl(filename) {
  const baseUrl = (typeof SUPABASE_URL !== "undefined" && SUPABASE_URL)
    ? SUPABASE_URL.replace(/\/+$/, "")
    : "https://nbwpnhshhpfqtmbwewgk.supabase.co";
  const bucketName = (typeof SEKOLAH_CONFIG !== "undefined" && SEKOLAH_CONFIG.storage_bucket)
    ? SEKOLAH_CONFIG.storage_bucket
    : "media-sekolah";
  return `${baseUrl}/storage/v1/object/public/${bucketName}/${filename}`;
}

function renderKopSurat() {
  const urlLogoKiri = (typeof SEKOLAH_CONFIG !== "undefined" && SEKOLAH_CONFIG.logo_daerah_url)
    ? SEKOLAH_CONFIG.logo_daerah_url
    : getBucketLogoUrl("logo_daerah.png");

  const urlLogoKanan = (typeof SEKOLAH_CONFIG !== "undefined" && SEKOLAH_CONFIG.logo_sekolah_url)
    ? SEKOLAH_CONFIG.logo_sekolah_url
    : getBucketLogoUrl("logo_sekolah.png");

  return `
    <div class="kop-surat" style="display:flex; align-items:center; justify-content:space-between; gap:10px;">
      <div style="width:74px; text-align:left; flex-shrink:0;">
        <img src="${urlLogoKiri}" alt="Logo Daerah" style="width:64px; height:auto; object-fit:contain;" onerror="this.style.visibility='hidden'" />
      </div>
      <div class="kop-text" style="flex:1; text-align:center;">
        <h4>${SEKOLAH_CONFIG.pemprov}</h4>
        <h4>${SEKOLAH_CONFIG.dinas}</h4>
        <h3>${SEKOLAH_CONFIG.nama_sekolah}</h3>
        <p>${SEKOLAH_CONFIG.alamat}</p>
        <p>${SEKOLAH_CONFIG.kontak}</p>
      </div>
      <div style="width:74px; text-align:right; flex-shrink:0;">
        <img src="${urlLogoKanan}" alt="Logo Sekolah" style="width:66px; height:auto; object-fit:contain;" onerror="this.style.visibility='hidden'" />
      </div>
    </div>
  `;
}

function renderBlokTTD(dok, customTglStr = null) {
  const tglTampil = customTglStr || formatTanggalIndo(dok.tanggal_sk);
  return `
    <div class="ttd-box">
      <div>Ditetapkan di : ${SEKOLAH_CONFIG.tempat_ttd}</div>
      <div style="border-bottom:1px solid #000; padding-bottom:2px; margin-bottom:4px;">
        Pada Tanggal : ${tglTampil}
      </div>
      <div>${dok.kepsek_jabatan},</div>
      <div style="height:58px;"></div>
      <div style="font-weight:bold; text-decoration:underline;">${dok.kepsek_nama}</div>
      <div>NIP. ${dok.kepsek_nip}</div>
    </div>
  `;
}

function buildFullSKHtml(state, filterBagian = "ALL") {
  const dok = state.dokumen;
  const semUpper = dok.semester.toUpperCase();
  const tglSK = formatTanggalIndo(dok.tanggal_sk);
  const tglRapat = formatTanggalIndo(dok.tanggal_rapat);
  let html = "";

  // 1. NASKAH UTAMA SK
  if (filterBagian === "ALL" || filterBagian === "SK") {
    html += `
      <div class="paper-sheet">
        ${renderKopSurat()}
        <div class="sk-title">
          KEPUTUSAN KEPALA SMKN 1 WAKATOBI<br/>
          Nomor: ${dok.nomor_sk}<br/><br/>
          TENTANG<br/>
          PEMENUHAN BEBAN KERJA GURU DAN KEPALA SEKOLAH,<br/>
          PEMBAGIAN TUGAS GURU DALAM KEGIATAN PROSES BELAJAR MENGAJAR DAN BIMBINGAN<br/>
          SERTA TUGAS TAMBAHAN DAN TUGAS TAMBAHAN LAINNYA PADA KURIKULUM MERDEKA MANDIRI BERUBAH<br/>
          SEMESTER ${semUpper} TAHUN AJARAN ${dok.tahun_ajaran}<br/><br/>
          KEPALA SMKN 1 WAKATOBI
        </div>
        <table class="sk-table-meta" style="width:100%; font-size:10pt;">
          <tr>
            <td style="width:110px; font-weight:bold;">Menimbang</td>
            <td style="width:14px;">:</td>
            <td>
              a. bahwa proses belajar mengajar merupakan inti proses penyelenggaraan pendidikan dan pelaksanaan kegiatan pada satuan Pendidikan sebagai bentuk Kurikulum Merdeka dalam rangka pemulihan Pembelajaran;<br/>
              b. bahwa untuk menjaga akuntabilitas pelaksanaan Proses Belajar Mengajar Semester ${dok.semester} Tahun Pelajaran ${dok.tahun_ajaran}, perlu adanya standar mutu pendidikan yang terukur secara nasional;<br/>
              c. bahwa untuk menjamin kelancaran pelaksanaan kegiatan sehubungan dengan poin (a) dan (b) perlu ditetapkan Pemenuhan Beban Kerja Guru dan Kepala Sekolah, Pembagian Tugas Guru dalam Proses Belajar Mengajar dan Bimbingan, serta Tugas Tambahan pada Kurikulum Merdeka Mandiri Berubah, melalui Surat Keputusan Kepala SMKN 1 Wakatobi.
            </td>
          </tr>
          <tr>
            <td style="font-weight:bold;">Mengingat</td>
            <td>:</td>
            <td>
              1. Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;<br/>
              2. Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;<br/>
              3. Peraturan Pemerintah Republik Indonesia Nomor 74 Tahun 2008 tentang Guru;<br/>
              4. Peraturan Pemerintah Nomor 17 Tahun 2010 tentang Pengelolaan dan Penyelenggaraan Pendidikan;<br/>
              5. Permendikbudristek Nomor 5, 7, 16, dan 21 Tahun 2022 tentang Standar Nasional Pendidikan;<br/>
              6. Permendikbudristek Nomor 25 Tahun 2024 tentang Perubahan atas Permendikbud Nomor 15 Tahun 2018 tentang Pemenuhan Beban Kerja Guru, Kepala Sekolah, dan Pengawas Sekolah;<br/>
              7. Keputusan Mendikbudristek Nomor 262/M/2022 tentang Pedoman Penerapan Kurikulum dalam Rangka Pemulihan Pembelajaran;<br/>
              8. Peraturan Dirjen Dikdasmen Nomor 06/D.D5/KK/2018 dan Nomor 07/D.D5/KK/2018 tentang Spektrum dan Struktur Kurikulum SMK.
            </td>
          </tr>
          <tr>
            <td style="font-weight:bold;">Memperhatikan</td>
            <td>:</td>
            <td>
              a. Pedoman Umum Penyelenggaraan Administrasi Sekolah.<br/>
              b. Keputusan Kepala Dinas Pendidikan dan Kebudayaan Provinsi Sulawesi Tenggara Nomor: ${dok.nomor_kaldik} tentang Kalender Pendidikan SMA, SMK, dan SLB Provinsi Sulawesi Tenggara Tahun Pelajaran ${dok.tahun_ajaran}.<br/>
              c. Hasil Rapat antara Kepala Sekolah, Dewan Guru dan Tenaga Kependidikan SMKN 1 Wakatobi Tanggal ${tglRapat}.
            </td>
          </tr>
        </table>

        <div style="text-align:center; font-weight:bold; margin:10px 0 6px;">MEMUTUSKAN</div>
        <table class="sk-table-meta" style="width:100%; font-size:10pt;">
          <tr><td style="width:110px; font-weight:bold;">Menetapkan</td><td style="width:14px;">:</td><td>Keputusan Kepala SMKN 1 Wakatobi tentang Pemenuhan Beban Kerja Guru dan Kepala Sekolah, Pembagian Tugas Guru dalam Proses Belajar Mengajar dan Bimbingan, serta Tugas Tambahan pada Kurikulum Merdeka Mandiri Berubah.</td></tr>
          <tr><td style="font-weight:bold;">Kesatu</td><td>:</td><td>Pemenuhan Beban Kerja Guru dan Kepala Sekolah pada Kurikulum Merdeka Mandiri Berubah Semester ${dok.semester} Tahun Ajaran ${dok.tahun_ajaran}, sebagaimana tercantum dalam Lampiran I Surat Keputusan ini.</td></tr>
          <tr><td style="font-weight:bold;">Kedua</td><td>:</td><td>Pembagian Tugas Guru dalam Proses Belajar Mengajar dan Bimbingan serta Tugas Tambahan dan Tugas Tambahan Lainnya pada Kurikulum Merdeka Mandiri Berubah Semester ${dok.semester} Tahun Ajaran ${dok.tahun_ajaran} sebagaimana tercantum dalam Lampiran II Surat Keputusan ini.</td></tr>
          <tr><td style="font-weight:bold;">Ketiga</td><td>:</td><td>Daftar Siswa Binaan Guru sebagai Guru Wali sebagaimana tercantum dalam Lampiran III Surat Keputusan ini.</td></tr>
          <tr><td style="font-weight:bold;">Keempat</td><td>:</td><td>Daftar Pembagian Jadwal Piket Guru Tahun Ajaran ${dok.tahun_ajaran} sebagaimana tercantum dalam Lampiran IV Surat Keputusan ini.</td></tr>
          <tr><td style="font-weight:bold;">Kelima</td><td>:</td><td>Masing-masing Guru melaporkan pelaksanaan tugasnya secara tertulis dan berkala kepada Kepala Sekolah.</td></tr>
          <tr><td style="font-weight:bold;">Keenam</td><td>:</td><td>Segala biaya yang timbul akibat pelaksanaan keputusan ini dibebankan pada anggaran sekolah yang sesuai peraturan perundang-undangan.</td></tr>
          <tr><td style="font-weight:bold;">Ketujuh</td><td>:</td><td>Keputusan ini berlaku sejak tanggal ditetapkan dan apabila terdapat kekeliruan akan dibetulkan sebagaimana mestinya.</td></tr>
        </table>

        ${renderBlokTTD(dok)}

        <div style="font-size:9.5pt; margin-top:10px;">
          <strong>Tembusan Yth:</strong>
          <ol style="margin-left:18px;">
            <li>Kepala Cabang Dinas Kab. Wakatobi, Dinas P & K Provinsi Sulawesi Tenggara di Wangi-Wangi</li>
            <li>Kepala Kantor Kementerian Agama Kab. Wakatobi di Numana Kec. Wangi-Wangi Selatan</li>
            <li>Ketua Komite SMKN 1 Wakatobi di Wangi-Wangi</li>
            <li>Masing-masing yang bersangkutan untuk dilaksanakan dengan penuh rasa tanggung jawab</li>
            <li>Arsip</li>
          </ol>
        </div>
      </div>
    `;
  }

  // 2. LAMPIRAN I
  if (filterBagian === "ALL" || filterBagian === "LAMP1") {
    html += `
      <div class="paper-sheet">
        <table style="width:100%; font-size:10pt; margin-bottom:10px;">
          <tr><td style="width:90px; font-weight:bold;">Lampiran I</td><td style="width:12px;">:</td><td>Surat Keputusan Kepala SMKN 1 Wakatobi</td></tr>
          <tr><td>Nomor</td><td>:</td><td>${dok.nomor_sk}</td></tr>
          <tr><td>Tanggal</td><td>:</td><td>${tglSK}</td></tr>
          <tr><td>Tentang</td><td>:</td><td>Pemenuhan Beban Kerja Guru dan Kepala Sekolah Kurikulum Merdeka Mandiri Berubah Semester ${dok.semester} Tahun Pelajaran ${dok.tahun_ajaran}.</td></tr>
        </table>
        <div style="font-size:10pt; text-align:justify;">
          <p>Berdasarkan Peraturan Menteri Pendidikan, Kebudayaan, Riset, dan Teknologi Nomor 25 Tahun 2024 tentang Perubahan atas Permendikbud Nomor 15 Tahun 2018 tentang Pemenuhan Beban Kerja Guru, Kepala Sekolah, dan Pengawas Sekolah:</p>
          <p style="margin-top:8px;"><strong>A. Beban Kerja Guru</strong></p>
          <ol style="margin-left:18px;">
            <li>Beban kerja guru mencakup kegiatan pokok: merencanakan pembelajaran/pembimbingan, melaksanakan pembelajaran/pembimbingan, menilai hasil pembelajaran/pembimbingan, membimbing dan melatih peserta didik, serta melaksanakan tugas tambahan yang melekat pada kegiatan pokok.</li>
            <li>Pemenuhan beban kerja guru dalam melaksanakan kegiatan pokok pembelajaran atau bimbingan paling sedikit <strong>24 (dua puluh empat)</strong> jam tatap muka per minggu dan paling banyak <strong>40 (empat puluh)</strong> jam tatap muka per minggu dalam kegiatan intrakurikuler, kokurikuler, dan ekstrakurikuler.</li>
          </ol>
          <p style="margin-top:8px;"><strong>B. Pemenuhan Beban Kerja melalui Tugas Tambahan & Guru Wali</strong></p>
          <p>Apabila guru tidak dapat memenuhi paling sedikit 24 JP tatap muka per minggu karena struktur kurikulum, maka diberikan tugas tambahan (Wakil Kepala Sekolah, Kepala Program Keahlian, Kepala Perpustakaan, Kepala Unit Produksi, Kepala Bengkel/Laboratorium = ekuivalen 12 JP; Wali Kelas = 2 JP; Guru Wali = 2 JP; Koordinator P5 = 2 JP).</p>
          <p style="margin-top:8px;"><strong>C. Pemenuhan Beban Kerja Kepala Sekolah</strong></p>
          <p>Beban kerja Kepala Sekolah / Plt. Kepala Sekolah diekuivalensikan dengan <strong>24 (dua puluh empat)</strong> jam tatap muka per minggu yang mencakup tugas Manajerial, Pengembangan Kewirausahaan, dan Supervisi Akademik kepada Guru dan Tenaga Kependidikan.</p>
        </div>
        ${renderBlokTTD(dok)}
      </div>
    `;
  }

  // 3. LAMPIRAN II (LANDSCAPE F4 — MULTI-BARIS OTOMATIS JIKA >1 MAPEL)
  if (filterBagian === "ALL" || filterBagian === "LAMP2") {
    const rombelSums = {};
    ROMBEL_KEYS.forEach(r => rombelSums[r.key] = 0);
    let totalIntra = 0, totalTgs = 0, totalBbn = 0;

    const activeTugas = (state.tugas || []).filter(g => g.status_aktif !== "Pensiun");

    const rowsHtml = activeTugas.map((g, idx) => {
      const mapelRows = (typeof ensureGuruMapelRows === "function")
        ? ensureGuruMapelRows(g)
        : [{ mapel: (g.mapel_diampu || []).join(", ") || "-", jp_rombel: g.jp_rombel || {} }];

      const rowSpan = mapelRows.length;
      const sumIntra = ROMBEL_KEYS.reduce((acc, r) => {
        const val = Number(g.jp_rombel?.[r.key] || 0);
        rombelSums[r.key] += val;
        return acc + val;
      }, 0);
      const sumTgs = (g.tugas_tambahan || []).reduce((acc, t) => acc + Number(t.jp || 0), 0);
      const bbn = sumIntra + sumTgs;
      totalIntra += sumIntra;
      totalTgs += sumTgs;
      totalBbn += bbn;

      const tgsStr = (g.tugas_tambahan || []).map((t, i) => `${i + 1}. ${t.nama}`).join("<br/>") || "-";

      return mapelRows.map((mObj, mIdx) => {
        const subIntra = ROMBEL_KEYS.reduce((acc, r) => acc + Number(mObj.jp_rombel?.[r.key] || 0), 0);
        const cellsRombel = ROMBEL_KEYS.map(r => {
          const v = Number(mObj.jp_rombel?.[r.key] || 0);
          return `<td style="text-align:center;">${v > 0 ? v : ""}</td>`;
        }).join("");

        const leftCols = mIdx === 0 ? `
          <td rowspan="${rowSpan}" style="text-align:center;">${idx + 1}</td>
          <td rowspan="${rowSpan}"><strong>${g.nama_guru}</strong>${g.nip ? `<br/><span style="font-size:7.5pt;">${g.nip}</span>` : ""}</td>
          <td rowspan="${rowSpan}">${tgsStr}</td>
        ` : "";

        const rightCols = mIdx === 0 ? `
          <td rowspan="${rowSpan}" style="text-align:center; font-weight:bold;">${sumTgs || ""}</td>
          <td rowspan="${rowSpan}" style="text-align:center; font-weight:bold;">${bbn}</td>
          <td rowspan="${rowSpan}">${g.keterangan || ""}</td>
        ` : "";

        return `
          <tr>
            ${leftCols}
            <td>${rowSpan > 1 ? `${mIdx + 1}. ` : ""}${mObj.mapel || "-"}</td>
            ${cellsRombel}
            <td style="text-align:center; font-weight:bold;">${subIntra || ""}</td>
            ${rightCols}
          </tr>
        `;
      }).join("");
    }).join("");

    const footRombel = ROMBEL_KEYS.map(r => `<td style="text-align:center; font-weight:bold;">${rombelSums[r.key]}</td>`).join("");

    html += `
      <div class="paper-sheet paper-landscape">
        <div style="font-size:9.5pt; margin-bottom:6px;">
          <strong>Lampiran II :</strong> Surat Keputusan Kepala SMKN 1 Wakatobi | Nomor: ${dok.nomor_sk} | Tanggal: ${tglSK}<br/>
          <strong>Tentang :</strong> Pembagian Tugas Guru Dalam Proses Belajar Mengajar dan Bimbingan Serta Tugas Tambahan Semester ${dok.semester} Tahun Ajaran ${dok.tahun_ajaran}
        </div>
        <table class="sk-grid">
          <thead>
            <tr>
              <th rowspan="2" style="width:24px;">No</th>
              <th rowspan="2" style="width:155px;">Nama / NIP</th>
              <th rowspan="2" style="width:125px;">Tugas Tambahan</th>
              <th rowspan="2" style="width:140px;">Mata Pelajaran Diampu</th>
              <th colspan="4">X (Sepuluh)</th>
              <th colspan="4">XI (Sebelas)</th>
              <th colspan="4">XII (Dua Belas)</th>
              <th rowspan="2" style="width:32px;">Jml<br/>Jam</th>
              <th rowspan="2" style="width:32px;">Tgs<br/>Tbh</th>
              <th rowspan="2" style="width:32px;">Ttl<br/>Bbn</th>
              <th rowspan="2" style="width:75px;">Ket</th>
            </tr>
            <tr>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
              <th>TKR</th><th>TKJ</th><th>PHL</th><th>APPL</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
          <tfoot>
            <tr>
              <td colspan="4" style="text-align:center; font-weight:bold;">TOTAL JUMLAH JAM PER MINGGU</td>
              ${footRombel}
              <td style="text-align:center; font-weight:bold;">${totalIntra}</td>
              <td style="text-align:center; font-weight:bold;">${totalTgs}</td>
              <td style="text-align:center; font-weight:bold;">${totalBbn}</td>
              <td></td>
            </tr>
          </tfoot>
        </table>
        ${renderBlokTTD(dok)}
      </div>
    `;
  }

  // 4. LAMPIRAN III (GURU WALI)
  if (filterBagian === "ALL" || filterBagian === "LAMP3") {
    const waliRows = state.guru_wali.map((gw, idx) => {
      const list = gw.siswa_binaan || [];
      if (list.length === 0) {
        return `<tr><td style="text-align:center;">${idx + 1}</td><td>${gw.nama_guru}</td><td>-</td><td>-</td><td>-</td><td>-</td></tr>`;
      }
      return list.map((s, sIdx) => `
        <tr>
          ${sIdx === 0 ? `<td rowspan="${list.length}" style="text-align:center;">${idx + 1}</td><td rowspan="${list.length}"><strong>${gw.nama_guru}</strong></td>` : ""}
          <td style="text-align:center; width:24px;">${sIdx + 1}</td>
          <td>${s.nama}</td>
          <td style="text-align:center; width:30px;">${s.jk || "-"}</td>
          <td style="text-align:center; width:70px;">${s.rombel || "-"}</td>
        </tr>
      `).join("");
    }).join("");

    html += `
      <div class="paper-sheet">
        <div style="font-size:10pt; margin-bottom:8px;">
          <strong>Lampiran III :</strong> Surat Keputusan Kepala SMKN 1 Wakatobi | Nomor: ${dok.nomor_sk} | Tanggal: ${tglSK}<br/>
          <strong>Tentang :</strong> Daftar Siswa Binaan Guru sebagai Guru Wali Semester ${dok.semester} Tahun Ajaran ${dok.tahun_ajaran}
        </div>
        <table class="sk-grid" style="font-size:9pt;">
          <thead>
            <tr>
              <th style="width:28px;">No</th>
              <th style="width:190px;">Nama Guru Wali</th>
              <th colspan="2">Nama Siswa Binaan</th>
              <th style="width:35px;">JK</th>
              <th style="width:75px;">Rombel</th>
            </tr>
          </thead>
          <tbody>${waliRows}</tbody>
        </table>
        ${renderBlokTTD(dok)}
      </div>
    `;
  }

  // 5. LAMPIRAN IV (JADWAL PIKET)
  if (filterBagian === "ALL" || filterBagian === "LAMP4") {
    const piketRows = state.piket.map((p, idx) => {
      const list = p.anggota || [];
      return list.map((a, aIdx) => `
        <tr>
          ${aIdx === 0 ? `<td rowspan="${list.length}" style="text-align:center;">${idx + 1}</td><td rowspan="${list.length}" style="font-weight:bold;">${p.hari}</td>` : ""}
          <td style="text-align:center; width:28px;">${aIdx + 1}</td>
          <td>${a.nama}</td>
          <td style="text-align:center; width:110px;">${a.peran}</td>
        </tr>
      `).join("");
    }).join("");

    html += `
      <div class="paper-sheet">
        <div style="font-size:10pt; margin-bottom:8px;">
          <strong>Lampiran IV :</strong> Surat Keputusan Kepala SMKN 1 Wakatobi | Nomor: ${dok.nomor_sk} | Tanggal: ${tglSK}<br/>
          <strong>Tentang :</strong> Daftar Pembagian Jadwal Piket Guru Semester ${dok.semester} Tahun Ajaran ${dok.tahun_ajaran}
        </div>
        <table class="sk-grid" style="font-size:9.5pt;">
          <thead>
            <tr>
              <th style="width:32px;">No</th>
              <th style="width:95px;">Hari</th>
              <th colspan="2">Nama Guru</th>
              <th style="width:120px;">Keterangan</th>
            </tr>
          </thead>
          <tbody>${piketRows}</tbody>
        </table>
        ${renderBlokTTD(dok)}
      </div>
    `;
  }

  return html;
}

function buildSKWakasekPrintHtml(state) {
  const dok = state.dokumen;
  const wk = state.sk_wakasek || (typeof DEFAULT_WAKASEK_DATA !== "undefined" ? DEFAULT_WAKASEK_DATA : {
    nomor_sk: "421.5/002/SMKN.1-WKTB/I/2027",
    tanggal_sk: "2027-01-04",
    masa_tugas: "Semester Genap Tahun Pelajaran 2026/2027",
    pejabat: []
  });
  const tglSK = formatTanggalIndo(wk.tanggal_sk || dok.tanggal_sk);
  const tglRapat = formatTanggalIndo(dok.tanggal_rapat);

  const naskahUtama = `
    <div class="paper-sheet">
      ${renderKopSurat()}
      <div style="text-align:center; font-weight:bold; margin:8px 0 12px; line-height:1.35;">
        KEPUTUSAN KEPALA ${SEKOLAH_CONFIG.nama_sekolah}<br/>
        NOMOR: ${wk.nomor_sk}<br/><br/>
        TENTANG<br/>
        PENETAPAN TUGAS TAMBAHAN GURU SEBAGAI WAKIL KEPALA SEKOLAH<br/>
        ${SEKOLAH_CONFIG.nama_sekolah}<br/>
        ${(wk.masa_tugas || "").toUpperCase()}
      </div>

      <table class="sk-meta-table" style="width:100%; border-collapse:collapse; margin-bottom:8px;">
        <tr>
          <td style="width:110px; vertical-align:top; font-weight:bold;">Menimbang</td>
          <td style="width:15px; vertical-align:top;">:</td>
          <td style="text-align:justify;">
            a. bahwa untuk kelancaran pelaksanaan pengelolaan pendidikan, peningkatan mutu pembelajaran, pembinaan kesiswaan, pengelolaan sarana prasarana, serta hubungan kemitraan dunia kerja di ${SEKOLAH_CONFIG.nama_sekolah}, dipandang perlu mengangkat dan menetapkan Wakil Kepala Sekolah;<br/>
            b. bahwa guru-guru yang namanya tercantum dalam Lampiran I Keputusan ini dipandang cakap, memenuhi syarat, dan mampu melaksanakan tugas tambahan sebagai Wakil Kepala Sekolah;<br/>
            c. bahwa berdasarkan hasil rapat dewan guru tanggal ${tglRapat} serta pertimbangan sebagaimana dimaksud pada huruf a dan huruf b, perlu ditetapkan dengan Keputusan Kepala Sekolah.
          </td>
        </tr>
        <tr>
          <td style="vertical-align:top; font-weight:bold; padding-top:6px;">Mengingat</td>
          <td style="vertical-align:top; padding-top:6px;">:</td>
          <td style="text-align:justify; padding-top:6px;">
            1. Undang-Undang Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional;<br/>
            2. Undang-Undang Nomor 14 Tahun 2005 tentang Guru dan Dosen;<br/>
            3. Peraturan Pemerintah Nomor 19 Tahun 2017 tentang Perubahan atas PP Nomor 74 Tahun 2008 tentang Guru;<br/>
            4. Peraturan Menteri Pendidikan, Kebudayaan, Riset, dan Teknologi Nomor 25 Tahun 2024 tentang Perubahan atas Permendikbud Nomor 15 Tahun 2018 tentang Pemenuhan Beban Kerja Guru, Kepala Sekolah, dan Pengawas Sekolah;<br/>
            5. Keputusan Kepala Dinas Pendidikan dan Kebudayaan Provinsi Sulawesi Tenggara Nomor ${dok.nomor_kaldik} tentang Kalender Pendidikan Tahun Pelajaran ${dok.tahun_ajaran}.
          </td>
        </tr>
      </table>

      <div style="text-align:center; font-weight:bold; margin:8px 0;">MEMUTUSKAN:</div>

      <table class="sk-meta-table" style="width:100%; border-collapse:collapse;">
        <tr>
          <td style="width:110px; vertical-align:top; font-weight:bold;">Menetapkan</td>
          <td style="width:15px; vertical-align:top;">:</td>
          <td></td>
        </tr>
        <tr>
          <td style="vertical-align:top; font-weight:bold; padding-top:4px;">KESATU</td>
          <td style="vertical-align:top; padding-top:4px;">:</td>
          <td style="text-align:justify; padding-top:4px;">Menetapkan nama-nama guru sebagaimana tercantum dalam Lampiran I Keputusan ini untuk melaksanakan tugas tambahan sebagai Wakil Kepala Sekolah di ${SEKOLAH_CONFIG.nama_sekolah} pada ${wk.masa_tugas}.</td>
        </tr>
        <tr>
          <td style="vertical-align:top; font-weight:bold; padding-top:4px;">KEDUA</td>
          <td style="vertical-align:top; padding-top:4px;">:</td>
          <td style="text-align:justify; padding-top:4px;">Uraian tugas, tanggung jawab, dan wewenang masing-masing Wakil Kepala Sekolah sebagaimana dimaksud pada Diktum KESATU tercantum dalam Lampiran II yang merupakan bagian tidak terpisahkan dari Keputusan ini.</td>
        </tr>
        <tr>
          <td style="vertical-align:top; font-weight:bold; padding-top:4px;">KETIGA</td>
          <td style="vertical-align:top; padding-top:4px;">:</td>
          <td style="text-align:justify; padding-top:4px;">Dalam melaksanakan tugasnya, masing-masing Wakil Kepala Sekolah bertanggung jawab dan wajib menyampaikan laporan berkala kepada Kepala Sekolah, serta memperoleh ekuivalensi beban kerja setara 12 (dua belas) jam tatap muka per minggu sesuai ketentuan peraturan perundang-undangan.</td>
        </tr>
        <tr>
          <td style="vertical-align:top; font-weight:bold; padding-top:4px;">KEEMPAT</td>
          <td style="vertical-align:top; padding-top:4px;">:</td>
          <td style="text-align:justify; padding-top:4px;">Keputusan ini mulai berlaku sejak tanggal ditetapkan, dengan ketentuan apabila di kemudian hari terdapat kekeliruan di dalamnya akan diadakan perbaikan sebagaimana mestinya.</td>
        </tr>
      </table>

      ${renderBlokTTD(dok, tglSK)}
    </div>
  `;

  const rowsPejabat = (wk.pejabat || []).map((p, i) => `
    <tr>
      <td style="text-align:center;">${i + 1}</td>
      <td><strong>${p.nama || "........................................"}</strong><br/>NIP. ${p.nip || "-"}</td>
      <td>${p.pangkat_gol || "-"}</td>
      <td><strong>${p.bidang}</strong></td>
      <td style="text-align:center;">${p.ekuivalensi_jp || 12} JP</td>
    </tr>
  `).join("");

  const lampiran1 = `
    <div class="paper-sheet">
      <div style="margin-bottom:10px; font-size:9.5pt;">
        <strong>LAMPIRAN I</strong> : KEPUTUSAN KEPALA ${SEKOLAH_CONFIG.nama_sekolah}<br/>
        <strong>NOMOR</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${wk.nomor_sk}<br/>
        <strong>TANGGAL</strong> &nbsp;&nbsp;&nbsp;&nbsp;: ${tglSK}<br/>
        <strong>TENTANG</strong> &nbsp;&nbsp;&nbsp;&nbsp;: PENETAPAN TUGAS TAMBAHAN GURU SEBAGAI WAKIL KEPALA SEKOLAH (${(wk.masa_tugas || "").toUpperCase()})
      </div>

      <table class="sk-grid" style="font-size:9.5pt;">
        <thead>
          <tr>
            <th style="width:35px;">No</th>
            <th>Nama / NIP</th>
            <th style="width:140px;">Pangkat / Gol. Ruang</th>
            <th>Jabatan Tugas Tambahan</th>
            <th style="width:85px;">Ekuivalensi</th>
          </tr>
        </thead>
        <tbody>${rowsPejabat}</tbody>
      </table>

      ${renderBlokTTD(dok, tglSK)}
    </div>
  `;

  const blokUraian = (wk.pejabat || []).map((p, i) => `
    <div style="margin-bottom:10px;">
      <strong>${String.fromCharCode(65 + i)}. ${(p.bidang || "").toUpperCase()} (${p.nama || "-"})</strong>
      <ol style="margin:4px 0 0 20px; padding:0; text-align:justify;">
        ${(p.uraian_tugas || []).map(u => `<li style="margin-bottom:2px;">${u}</li>`).join("")}
      </ol>
    </div>
  `).join("");

  const lampiran2 = `
    <div class="paper-sheet">
      <div style="margin-bottom:10px; font-size:9.5pt;">
        <strong>LAMPIRAN II</strong> : KEPUTUSAN KEPALA ${SEKOLAH_CONFIG.nama_sekolah}<br/>
        <strong>NOMOR</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${wk.nomor_sk}<br/>
        <strong>TANGGAL</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: ${tglSK}<br/>
        <strong>TENTANG</strong> &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;: URAIAN TUGAS WAKIL KEPALA SEKOLAH ${SEKOLAH_CONFIG.nama_sekolah}
      </div>

      <div style="font-size:9.5pt; line-height:1.4;">
        ${blokUraian}
      </div>

      ${renderBlokTTD(dok, tglSK)}
    </div>
  `;

  return naskahUtama + lampiran1 + lampiran2;
}
