const SPREADSHEET_ID = '1Qal6IxJ9_qqEP1Z-w49pcUsQPx94MmIK4W1ghOm7jPU';
const TZ = 'Asia/Jakarta';

const SHEET = {
  SISWA: 'MASTER_SISWA',
  GURU: 'MASTER_GURU',
  KELAS: 'MASTER_KELAS',
  GERBANG: 'PRESENSI_GERBANG',
  GURU_HADIR: 'PRESENSI_GURU',
  REKAP_GURU: 'REKAP_GURU',
  REKAP_SISWA: 'REKAP_SISWA',
  SHOLAT: 'PRESENSI_SHOLAT',
  POIN: 'POIN_BK',
  PENGATURAN: 'PENGATURAN',
  TATA_TERTIB: 'MASTER_TATA_TERTIB',
  UDZUR: 'UDZUR_SYARI',
  AUDIT: 'LOG_AUDIT',
  KETERANGAN: 'KETERANGAN_ABSEN',
  TEMPAT_PKL: 'TEMPAT_PKL',
  PENEMPATAN_PKL: 'PENEMPATAN_PKL',
  PRESENSI_PKL: 'PRESENSI_PKL'
};

const DEFAULT_HEADERS = {
  MASTER_SISWA: ['nis', 'nama', 'kelas', 'jk', 'status', 'uid_rfid', 'foto_url', 'tgl_daftar', 'catatan', 'no_hp_ortu'],
  MASTER_GURU: ['id_guru', 'nama', 'pin', 'role', 'status', 'no_hp', 'uid_rfid'],
  MASTER_KELAS: ['id_kelas', 'nama_kelas', 'tingkat', 'jurusan', 'wali_kelas', 'status'],
  PRESENSI_GERBANG: ['id_log', 'timestamp', 'tanggal', 'nis', 'nama', 'kelas', 'tipe', 'sesi', 'status', 'petugas', 'sumber'],
  PRESENSI_GURU: ['id_log', 'timestamp', 'tanggal', 'jam', 'id_guru', 'nama_guru', 'tipe', 'sumber'],
  REKAP_SISWA: ['tanggal', 'nis', 'nama', 'kelas', 'jam_masuk', 'jam_pulang', 'status_masuk', 'status_pulang'],
  REKAP_GURU: ['id_guru', 'tanggal', 'jam_masuk', 'jam_pulang', 'status', 'total_jam'],
  PRESENSI_SHOLAT: ['id_log', 'timestamp', 'tanggal', 'nis', 'nama', 'kelas', 'waktu_sholat', 'status', 'petugas', 'sumber'],
  POIN_BK: ['id_poin', 'timestamp', 'tanggal', 'nis', 'nama', 'kelas', 'jenis', 'pasal', 'deskripsi', 'poin', 'saldo_setelah', 'petugas', 'divalidasi'],
  PENGATURAN: ['kunci', 'nilai', 'keterangan'],
  MASTER_TATA_TERTIB: ['kode', 'kategori', 'deskripsi', 'poin', 'jenis', 'aktif'],
  UDZUR_SYARI: ['id_udzur', 'nis', 'nama', 'tgl_mulai', 'tgl_selesai', 'alasan', 'dicatat_oleh', 'timestamp'],
  LOG_AUDIT: ['timestamp', 'id_guru', 'nama_guru', 'aksi', 'modul', 'detail', 'ip_hash'],
  KETERANGAN_ABSEN: ['id_keterangan', 'tanggal', 'nis', 'nama', 'kelas', 'status', 'keterangan', 'dicatat_oleh', 'timestamp'],
  TEMPAT_PKL: ['id_tempat', 'nama_tempat', 'alamat', 'lat', 'lng', 'radius_m', 'pembimbing_dudi', 'no_hp_dudi', 'status'],
  PENEMPATAN_PKL: ['id_penempatan', 'nis', 'nama', 'kelas', 'id_tempat', 'nama_tempat', 'id_pembimbing', 'nama_pembimbing', 'tgl_mulai', 'tgl_selesai', 'pin_pkl', 'status'],
  PRESENSI_PKL: ['id_log', 'timestamp', 'tanggal', 'nis', 'nama', 'kelas', 'id_tempat', 'nama_tempat', 'id_pembimbing', 'jenis', 'jam', 'lat', 'lng', 'akurasi_m', 'jarak_m', 'status_lokasi', 'foto_file_id', 'foto_url', 'catatan_siswa', 'validasi', 'catatan_validasi', 'divalidasi_oleh']
};

function doGet(e) { return handleRequest_(e); }
function doPost(e) { return handleRequest_(e); }

function handleRequest_(e) {
  try {
    let params = (e && e.parameter) ? e.parameter : {};
    let parsedBody = null;
    if (e && e.postData && e.postData.contents) {
      try {
        parsedBody = JSON.parse(e.postData.contents);
        Object.assign(params, parsedBody);
      } catch (err) {}
    }
    // Deteksi Webhook 2 Arah dari Telegram Bot API (tidak membawa parameter action)
    // WAJIB balas HtmlService (HTTP 200 langsung) agar tidak terkena redirect 302 ContentService yang memicu loop retry Telegram
    if (parsedBody && parsedBody.update_id !== undefined) {
      try {
        if (parsedBody.callback_query) {
          handleTelegramCallback_(parsedBody);
        } else if (parsedBody.message || parsedBody.edited_message) {
          handleTelegramWebhook_(parsedBody);
        }
      } catch (_) {}
      return HtmlService.createHtmlOutput('OK');
    }
    const action = params.action || '';
    const token = params.token || '';
    let payload = params.payload || params;
    if (typeof payload === 'string') {
      try { payload = JSON.parse(payload); } catch (err) { payload = {}; }
    }
    if (typeof payload !== 'object' || payload === null) payload = {};
    if (!payload.rows && params.rows) {
      try { payload.rows = typeof params.rows === 'string' ? JSON.parse(params.rows) : params.rows; } catch (err) {}
    }

    let result;
    if (action === 'ping') result = { ok: true, message: 'pong' };
    else if (action === 'login') result = login_(payload);
    else if (action === 'logout') result = { ok: true, message: 'Logout' };
    else if (action === 'heartbeat') result = heartbeat_(token);

    // SISWA & KELAS
    else if (action === 'getMasterSiswa') result = getMasterSiswa_(token, payload);
    else if (action === 'getAbsenHariIni') result = getAbsenHariIni_(token, payload);
    else if (action === 'tambahSiswa') result = tambahSiswa_(token, payload);
    else if (action === 'editSiswa') result = editSiswa_(token, payload);
    else if (action === 'simpanNoWaOrtu') result = simpanNoWaOrtu_(token, payload);
    else if (action === 'hapusSiswa') result = hapusSiswa_(token, payload);
    else if (action === 'getMasterKelas') result = getMasterKelas_(token);
    else if (action === 'tambahKelas') result = tambahKelas_(token, payload);
    else if (action === 'editKelas') result = editKelas_(token, payload);
    else if (action === 'hapusKelas') result = hapusKelas_(token, payload);
    else if (action === 'getSiswaPerKelas') result = getSiswaPerKelas_(token, payload);
    else if (action === 'prosesNaikKelas') result = prosesNaikKelas_(token, payload);
    else if (action === 'prosesLulus') result = prosesLulus_(token, payload);

    // GURU & RFID
    else if (action === 'getMasterGuruFull') result = getMasterGuruFull_(token);
    else if (action === 'tambahGuru') result = tambahGuru_(token, payload);
    else if (action === 'editGuru') result = editGuru_(token, payload);
    else if (action === 'getGuruTanpaRfid') result = getGuruTanpaRfid_(token);
    else if (action === 'daftarRfidGuru') result = daftarRfidGuru_(token, payload);
    else if (action === 'getGuruWaliKelas') result = getGuruWaliKelas_(token);

    // SISWA RFID
    else if (action === 'getSiswaTanpaRfid') result = getSiswaTanpaRfid_(token);
    else if (action === 'daftarRfid') result = daftarRfid_(token, payload);

    // PRESENSI
    else if (action === 'presensiGerbang') result = presensiGerbang_(token, payload);
    else if (action === 'sinkronMassalGerbang') result = sinkronMassalGerbang_(token, payload);
    else if (action === 'searchOrang') result = searchOrang_(token, payload);
    else if (action === 'presensiSholat') result = presensiSholat_(token, payload);
    else if (action === 'simpanUdzur') result = simpanUdzur_(token, payload);
    else if (action === 'getUdzurAktif') result = getUdzurAktif_(token);
    else if (action === 'hapusUdzur') result = hapusUdzur_(token, payload);

    // DISIPLIN & POIN
    else if (action === 'catatPoin') result = catatPoin_(token, payload);
    else if (action === 'getRiwayatPoin') result = getRiwayatPoin_(token, payload);
    else if (action === 'getRekapPoinSemua') result = getRekapPoinSemua_(token, payload);
    else if (action === 'getSiswaBolosSholat') result = getSiswaBolosSholat_(token, payload);
    else if (action === 'validasiBolosSholat') result = validasiBolosSholat_(token, payload);
    else if (action === 'getLaporanOsisPending') result = getLaporanOsisPending_(token);
    else if (action === 'validasiLaporanOsis') result = validasiLaporanOsis_(token, payload);
    else if (action === 'batalkanPoinDispensasi') result = batalkanPoinDispensasi_(token, payload);

    // PUBLIK (TANPA TOKEN)
    else if (action === 'searchOrangPublik') result = searchOrangPublik_(payload);
    else if (action === 'getRiwayatPoinPublik') result = getRiwayatPoinPublik_(payload);
    else if (action === 'getRiwayatSiswaPublik') result = getRiwayatSiswaPublik_(payload);

    // KETERANGAN ABSEN
    else if (action === 'simpanKeteranganAbsen') result = simpanKeteranganAbsen_(token, payload);
    else if (action === 'getKeteranganAbsen') result = getKeteranganAbsen_(token, payload);
    else if (action === 'hapusKeteranganAbsen') result = hapusKeteranganAbsen_(token, payload);
    else if (action === 'getSiswaKelasSaya') result = getSiswaKelasSaya_(token);
    else if (action === 'getDashboardWaliKelas') result = getDashboardWaliKelas_(token);

    // IMPORT & RAPORT
    else if (action === 'importSiswa') result = importSiswa_(token, payload);
    else if (action === 'importGuru') result = importGuru_(token, payload);
    else if (action === 'importTatib') result = importTatib_(token, payload);
    else if (action === 'importSaldoAwal') result = importSaldoAwal_(token, payload);
    else if (action === 'setSaldoAwalBatch') result = setSaldoAwalBatch_(token, payload);
    else if (action === 'getRaportSiswa') result = getRaportSiswa_(token, payload);

    // LAINNYA
    else if (action === 'getTataTertib') result = getTataTertib_(token);
    else if (action === 'tambahTataTertib') result = tambahTataTertib_(token, payload);
    else if (action === 'editTataTertib') result = editTataTertib_(token, payload);
    else if (action === 'hapusTataTertib') result = hapusTataTertib_(token, payload);
    else if (action === 'getLaporan') result = getLaporan_(token, payload);
    else if (action === 'getDaftarKelas') result = getDaftarKelas_(token);
    else if (action === 'getKartuKelas') result = getKartuKelas_(token, payload);
    else if (action === 'getPengaturan') result = getPengaturan_(token);
    else if (action === 'getMaintenanceStatus') result = getMaintenanceStatus_();
    else if (action === 'simpanPengaturan') result = simpanPengaturan_(token, payload);
    else if (action === 'simpanMaintenance') result = simpanMaintenance_(token, payload);
    else if (action === 'getRingkasanResetData') result = getRingkasanResetData_(token);
    else if (action === 'resetDataTransaksi') result = resetDataTransaksi_(token, payload);
    else if (action === 'simpanPengaturanTerlambat') result = simpanPengaturanTerlambat_(token, payload);
    else if (action === 'tesTelegram') result = tesTelegram_(token, payload);
    else if (action === 'deteksiChatIdTelegram') result = deteksiChatIdTelegram_(token, payload);
    else if (action === 'setWebhookTelegram') result = setWebhookTelegram_(token, payload);
    else if (action === 'kirimRekapTelegramManual') result = kirimRekapTelegramManual_(token, payload);
    else if (action === 'aturJadwalTelegram') result = aturJadwalTelegram_(token, payload);
    else if (action === 'getDashboardSummary') result = getDashboardSummary_(token);
    else if (action === 'getJadwalSholat') result = getJadwalSholat_(token);

    // PKL — PORTAL SISWA (SESI TERPISAH pkl_sess_)
    else if (action === 'loginPklSiswa') result = loginPklSiswa_(payload);
    else if (action === 'logoutPklSiswa') result = logoutPklSiswa_(token);
    else if (action === 'getStatusPklSiswa') result = getStatusPklSiswa_(token);
    else if (action === 'absenPklSiswa') result = absenPklSiswa_(token, payload);

    // PKL — ADMIN / KOORDINATOR / PEMBIMBING (SESI GURU sess_)
    else if (action === 'getTempatPkl') result = getTempatPkl_(token);
    else if (action === 'simpanTempatPkl') result = simpanTempatPkl_(token, payload);
    else if (action === 'hapusTempatPkl') result = hapusTempatPkl_(token, payload);
    else if (action === 'getPenempatanPkl') result = getPenempatanPkl_(token, payload);
    else if (action === 'simpanPenempatanPkl') result = simpanPenempatanPkl_(token, payload);
    else if (action === 'importPenempatanPkl') result = importPenempatanPkl_(token, payload);
    else if (action === 'resetPinPkl') result = resetPinPkl_(token, payload);
    else if (action === 'hapusPenempatanPkl') result = hapusPenempatanPkl_(token, payload);
    else if (action === 'getMonitoringPkl') result = getMonitoringPkl_(token, payload);
    else if (action === 'validasiAbsenPkl') result = validasiAbsenPkl_(token, payload);
    else if (action === 'sahkanMassalPklDiLokasi') result = sahkanMassalPklDiLokasi_(token, payload);
    else if (action === 'buatDataDummyPkl') result = buatDataDummyPkl_(token);
    else if (action === 'bersihkanDataDummyPkl') result = bersihkanDataDummyPkl_(token);
    else if (action === 'getFotoPkl') result = getFotoPkl_(token, payload);

    else result = { ok: false, message: 'Aksi tidak dikenal: ' + action };

    const callback = params.callback;
    if (callback) return ContentService.createTextOutput(callback + '(' + JSON.stringify(result) + ')').setMimeType(ContentService.MimeType.JAVASCRIPT);
    return ContentService.createTextOutput(JSON.stringify(result)).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, message: 'Server error: ' + err.message })).setMimeType(ContentService.MimeType.JSON);
  }
}

// --- UTILITAS SHEET & HEADER ---
function getOrCreateSheet_(ss, name) {
  let sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  ensureHeaders_(sh, name);
  return sh;
}

function ensureHeaders_(sh, name) {
  if (!sh) return [];
  const lastCol = sh.getLastColumn();
  if (lastCol === 0 || sh.getLastRow() === 0) {
    const def = DEFAULT_HEADERS[name];
    if (def && def.length) {
      sh.getRange(1, 1, 1, def.length).setValues([def]);
      return def.slice();
    }
    return [];
  }
  const row1 = sh.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h).trim());
  if (!row1[0] && DEFAULT_HEADERS[name]) {
    const def = DEFAULT_HEADERS[name];
    sh.getRange(1, 1, 1, def.length).setValues([def]);
    return def.slice();
  }
  return row1;
}

function ensureColumn_(sh, sheetName, colName) {
  const headers = ensureHeaders_(sh, sheetName);
  const target = String(colName || '').trim().toLowerCase();
  const idx = headers.findIndex(h => String(h).trim().toLowerCase() === target);
  if (idx !== -1) return { headers: headers, idx: idx };
  const newCol = headers.length + 1;
  sh.getRange(1, newCol).setValue(colName);
  headers.push(colName);
  return { headers: headers, idx: newCol - 1 };
}

function getNoHpOrtu_(s) {
  if (!s) return '';
  return String(s.no_hp_ortu || s.no_wa || s.hp_ortu || s.no_hp || '').trim();
}

// Jalankan fungsi ini 1x manual dari editor Apps Script jika ingin membuat/melengkapi seluruh tab & header
function SetupSemuaSheet() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  Object.keys(DEFAULT_HEADERS).forEach(name => {
    getOrCreateSheet_(ss, name);
  });
}

// --- UTILITAS TANGGAL & WAKTU ---
function getTanggalBersih_(val) {
  if (!val) return '';
  try {
    if (val instanceof Date) {
      return Utilities.formatDate(val, TZ, 'yyyy-MM-dd');
    }
    const str = String(val).trim();
    if (str.includes('T')) {
      const d = new Date(str);
      if (!isNaN(d.getTime())) return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
    }
    if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
      return str.substring(0, 10);
    }
    if (/^\d{1,2}\/\d{1,2}\/\d{4}/.test(str)) {
      const parts = str.split('/');
      return parts[2] + '-' + parts[1].padStart(2, '0') + '-' + parts[0].padStart(2, '0');
    }
    return str.substring(0, 10);
  } catch (e) {
    return String(val).substring(0, 10);
  }
}

function formatJamSheet(val, def) {
  if (val === undefined || val === null || val === '') return def;
  if (val instanceof Date) return Utilities.formatDate(val, TZ, 'HH:mm');
  const str = String(val).trim();
  if (str === '-' || str === 'null' || str === 'undefined') return def;
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(str)) {
    const d = new Date(str);
    if (!isNaN(d.getTime()) && str.includes('T')) return Utilities.formatDate(d, TZ, 'HH:mm');
    const parts = str.split(/[T ]/);
    if (parts[1]) return parts[1].substring(0, 5);
  }
  const clean = str.replace('.', ':');
  if (/^\d{2}:\d{2}/.test(clean)) return clean.substring(0, 5);
  const m = clean.match(/(\d{1,2}):(\d{2})/);
  if (m) return (m[1].length === 1 ? '0' : '') + m[1] + ':' + m[2];
  return def;
}

let _ssCache = null;
function getSS_() {
  if (!_ssCache) _ssCache = SpreadsheetApp.openById(SPREADSHEET_ID);
  return _ssCache;
}

function readAll_(name) {
  try {
    const ss = getSS_();
    const sh = ss.getSheetByName(name);
    if (!sh) return [];
    const values = sh.getDataRange().getValues();
    if (values.length < 2) return [];
    const headers = values[0].map(h => String(h).trim());
    const rows = [];
    for (let i = 1; i < values.length; i++) {
      const obj = { _row: i + 1 };
      for (let j = 0; j < headers.length; j++) obj[headers[j]] = values[i][j];
      rows.push(obj);
    }
    return rows;
  } catch (e) { return []; }
}

function appendRow_(name, obj, textColumns) {
  const ss = getSS_();
  const sh = getOrCreateSheet_(ss, name);
  const headers = ensureHeaders_(sh, name);
  if (!headers.length) return;
  const rowArr = headers.map(h => (obj[h] !== undefined ? obj[h] : ''));
  const targetRow = sh.getLastRow() + 1;
  const range = sh.getRange(targetRow, 1, 1, headers.length);
  if (Array.isArray(textColumns) && textColumns.length) {
    textColumns.forEach(colName => {
      const idx = headers.findIndex(h => h.toLowerCase() === String(colName).toLowerCase());
      if (idx !== -1) sh.getRange(targetRow, idx + 1).setNumberFormat('@');
    });
  }
  range.setValues([rowArr]);
}

function appendRowsObjects_(name, objList, textColumns) {
  if (!objList || !objList.length) return;
  const ss = getSS_();
  const sh = getOrCreateSheet_(ss, name);
  const headers = ensureHeaders_(sh, name);
  if (!headers.length) return;
  const startRow = sh.getLastRow() + 1;
  const rowsArr = objList.map(obj => headers.map(h => (obj[h] !== undefined ? obj[h] : '')));
  if (Array.isArray(textColumns) && textColumns.length) {
    textColumns.forEach(colName => {
      const idx = headers.findIndex(h => h.toLowerCase() === String(colName).toLowerCase());
      if (idx !== -1) sh.getRange(startRow, idx + 1, rowsArr.length, 1).setNumberFormat('@');
    });
  }
  sh.getRange(startRow, 1, rowsArr.length, headers.length).setValues(rowsArr);
}

function verifikasiToken_(token) {
  if (!token) throw new Error('Token kosong.');
  const raw = CacheService.getScriptCache().get('sess_' + token);
  if (!raw) throw new Error('Sesi kedaluwarsa.');
  return JSON.parse(raw);
}
function makeId_(p) { const d = new Date(); return p + '-' + Utilities.formatDate(d, TZ, 'yyyyMMdd') + '-' + Utilities.formatDate(d, TZ, 'HHmmss') + '-' + Math.floor(Math.random() * 9000 + 1000); }
function normalisasiUid_(u) { return String(u || '').replace(/[\s\-:]/g, '').toUpperCase(); }
function todayStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd'); }
function nowStr_() { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }

function isAdminRole_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return ['SUPER_ADMIN', 'KEPSEK', 'GURU_BK', 'WAKA_KESISWAAN'].some(r => arr.includes(r));
}

function isSuperAdminRole_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return arr.includes('SUPER_ADMIN');
}

function isKoordinatorPklRole_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return arr.includes('KOORDINATOR_PKL');
}

function isPembimbingPklRole_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return arr.includes('PEMBIMBING_PKL');
}

function canManagePklMaster_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return ['SUPER_ADMIN', 'WAKA_KESISWAAN', 'KOORDINATOR_PKL'].some(r => arr.includes(r));
}

function canViewAllPkl_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim());
  return ['SUPER_ADMIN', 'KEPSEK', 'WAKA_KESISWAAN', 'GURU_BK', 'KOORDINATOR_PKL'].some(r => arr.includes(r));
}

function getNisBimbinganPkl_(sesi) {
  const set = new Set();
  if (!sesi || !sesi.id_guru) return set;
  const idG = String(sesi.id_guru).trim();
  const namaG = String(sesi.nama || '').trim().toLowerCase();
  readAll_(SHEET.PENEMPATAN_PKL).forEach(p => {
    const st = String(p.status || 'AKTIF').trim().toUpperCase();
    if (st === 'NONAKTIF' || st === 'BATAL' || st === 'PINDAH') return;
    const matchId = idG && String(p.id_pembimbing || '').trim() === idG;
    const matchNama = namaG && String(p.nama_pembimbing || '').trim().toLowerCase() === namaG;
    if (matchId || matchNama) {
      const nis = String(p.nis || '').trim();
      if (nis) set.add(nis);
    }
  });
  return set;
}

function getAktifPklNisMap_(tglStr) {
  const tgl = getTanggalBersih_(tglStr) || todayStr_();
  const map = {};
  readAll_(SHEET.PENEMPATAN_PKL).forEach(p => {
    const st = String(p.status || 'AKTIF').trim().toUpperCase();
    if (st !== 'AKTIF') return;
    const mulai = getTanggalBersih_(p.tgl_mulai);
    const selesai = getTanggalBersih_(p.tgl_selesai);
    if (mulai && tgl < mulai) return;
    if (selesai && tgl > selesai) return;
    const nis = String(p.nis || '').trim();
    if (nis) map[nis] = p;
  });
  return map;
}

function isOsisOnly_(roleStr) {
  const arr = String(roleStr || '').toUpperCase().split(',').map(r => r.trim()).filter(Boolean);
  if (!arr.includes('PETUGAS_OSIS')) return false;
  return !['SUPER_ADMIN', 'KEPSEK', 'GURU_BK', 'WAKA_KESISWAAN', 'WALI_KELAS'].some(r => arr.includes(r));
}

function isPoinSah_(r) {
  const dv = String((r && r.divalidasi) || '').trim().toUpperCase();
  return dv !== 'MENUNGGU' && dv !== 'DITOLAK';
}

function isAktifStatus_(st) {
  const u = String(st || '').trim().toUpperCase();
  return u === '' || u === 'AKTIF';
}

function getKelasAmpu_(sesi) {
  const rolesArr = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim());
  if (!rolesArr.includes('WALI_KELAS')) return [];
  return readAll_(SHEET.KELAS)
    .filter(k => String(k.wali_kelas || '').trim().toLowerCase() === String(sesi.nama).trim().toLowerCase())
    .map(k => String(k.nama_kelas).trim());
}

function catatAudit_(o) {
  try {
    appendRow_(SHEET.AUDIT, {
      timestamp: nowStr_(),
      id_guru: o.id_guru || '',
      nama_guru: o.nama_guru || '',
      aksi: o.aksi || '',
      modul: o.modul || '',
      detail: o.detail || '',
      ip_hash: ''
    });
  } catch (_) {}
}

// --- AUTH ---
function login_(p) {
  const username = String(p.username || '').trim();
  const pin = String(p.pin || '').trim();
  const modul = String(p.modul || 'admin');

  if (!username || !pin) return { ok: false, message: 'ID dan PIN wajib diisi.' };

  const isPinKios = (pin === 'gerbang2026');

  const guru = readAll_(SHEET.GURU).find(g =>
    (String(g.id_guru).trim() === username || String(g.nama).trim().toLowerCase() === username.toLowerCase()) &&
    (String(g.pin).trim() === pin || isPinKios) &&
    isAktifStatus_(g.status)
  );

  if (!guru) return { ok: false, message: 'ID/PIN salah atau akun nonaktif.' };

  const rolesArr = String(guru.role).toUpperCase().split(',').map(r => r.trim());
  const izin = {
    gerbang: ['GURU_PIKET', 'SUPER_ADMIN'],
    sholat: ['GURU_PIKET', 'GURU_BK', 'WAKA_KESISWAAN', 'WALI_KELAS', 'KEPSEK', 'SUPER_ADMIN'],
    disiplin: ['GURU_BK', 'WAKA_KESISWAAN', 'WALI_KELAS', 'SUPER_ADMIN', 'KEPSEK', 'PETUGAS_OSIS'],
    admin: ['SUPER_ADMIN', 'KEPSEK', 'GURU_BK', 'WAKA_KESISWAAN', 'WALI_KELAS', 'KOORDINATOR_PKL', 'PEMBIMBING_PKL']
  };

  const boleh = izin[modul] ? rolesArr.some(r => izin[modul].includes(r)) : false;
  if (!boleh) return { ok: false, message: 'Role Anda (' + guru.role + ') tidak berhak membuka modul ' + modul + '.' };

  const token = Utilities.getUuid();
  const sesi = { id_guru: guru.id_guru, nama: guru.nama, role: guru.role, modul: modul };
  CacheService.getScriptCache().put('sess_' + token, JSON.stringify(sesi), 21600);

  const kelasAmpu = getKelasAmpu_(sesi);
  catatAudit_({ id_guru: guru.id_guru, nama_guru: guru.nama, aksi: 'LOGIN', modul: modul, detail: 'Login sukses' });
  return { ok: true, message: 'Login berhasil', data: { token: token, id_guru: sesi.id_guru, nama: sesi.nama, role: sesi.role, kelas_ampu: kelasAmpu } };
}

function heartbeat_(token) {
  try {
    const sesi = verifikasiToken_(token);
    const out = Object.assign({}, sesi, { kelas_ampu: getKelasAmpu_(sesi) });
    return { ok: true, message: 'OK', data: out };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- KETERANGAN ABSEN ---
function simpanKeteranganAbsen_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const rolesArr = String(sesi.role).toUpperCase().split(',').map(r => r.trim());
    const nis = String(p.nis || '').trim();
    const tanggal = getTanggalBersih_(p.tanggal);
    const status = String(p.status || '').trim().toUpperCase();
    const keterangan = String(p.keterangan || '').trim();

    if (!nis || !tanggal || !status) return { ok: false, message: 'Data tidak lengkap.' };
    if (!['SAKIT', 'IZIN', 'ALPA'].includes(status)) return { ok: false, message: 'Status harus SAKIT / IZIN / ALPA.' };

    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis).trim() === nis);
    if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };

    const bolehSemua = isAdminRole_(sesi.role) || isKoordinatorPklRole_(sesi.role);
    if (!bolehSemua) {
      const kelasAmpu = rolesArr.includes('WALI_KELAS') ? getKelasAmpu_(sesi) : [];
      const nisBimbingan = rolesArr.includes('PEMBIMBING_PKL') ? getNisBimbinganPkl_(sesi) : new Set();
      const bolehWali = kelasAmpu.includes(String(siswa.kelas).trim());
      const bolehPemb = nisBimbingan.has(nis);
      if (!bolehWali && !bolehPemb) {
        return { ok: false, message: 'Anda hanya berhak mencatat keterangan untuk siswa di kelas ampu atau siswa bimbingan PKL Anda.' };
      }
    }

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.KETERANGAN);
    const headers = ensureHeaders_(sh, SHEET.KETERANGAN).map(h => h.toLowerCase());
    const data = sh.getDataRange().getValues();
    const cTgl = headers.indexOf('tanggal');
    const cNis = headers.indexOf('nis');
    const cStatus = headers.indexOf('status');
    const cKet = headers.indexOf('keterangan');
    const cDicatat = headers.indexOf('dicatat_oleh');
    const cTs = headers.indexOf('timestamp');
    const cNama = headers.indexOf('nama');
    const cKelas = headers.indexOf('kelas');

    let updated = false;
    for (let i = 1; i < data.length; i++) {
      if (getTanggalBersih_(data[i][cTgl]) === tanggal && String(data[i][cNis] || '').trim() === nis) {
        if (cNama !== -1) data[i][cNama] = siswa.nama;
        if (cKelas !== -1) data[i][cKelas] = siswa.kelas;
        if (cStatus !== -1) data[i][cStatus] = status;
        if (cKet !== -1) data[i][cKet] = keterangan;
        if (cDicatat !== -1) data[i][cDicatat] = sesi.nama;
        if (cTs !== -1) data[i][cTs] = nowStr_();
        if (cTgl !== -1) sh.getRange(i + 1, cTgl + 1).setNumberFormat('@');
        if (cNis !== -1) sh.getRange(i + 1, cNis + 1).setNumberFormat('@');
        sh.getRange(i + 1, 1, 1, headers.length).setValues([data[i]]);
        updated = true;
        break;
      }
    }

    if (!updated) {
      appendRow_(SHEET.KETERANGAN, {
        id_keterangan: makeId_('KET'), tanggal: tanggal, nis: nis, nama: siswa.nama, kelas: siswa.kelas,
        status: status, keterangan: keterangan, dicatat_oleh: sesi.nama, timestamp: nowStr_()
      }, ['tanggal', 'nis']);
    }

    const tapPagi = readAll_(SHEET.GERBANG).find(r =>
      getTanggalBersih_(r.tanggal) === tanggal &&
      String(r.nis || '').trim() === nis &&
      String(r.sesi || 'PAGI').toUpperCase() === 'PAGI'
    );
    const rekapAda = !tapPagi ? readAll_(SHEET.REKAP_SISWA).find(r =>
      getTanggalBersih_(r.tanggal) === tanggal &&
      String(r.nis || '').trim() === nis &&
      formatJamSheet(r.jam_masuk, '')
    ) : null;
    const jamHadirAda = tapPagi
      ? formatJamSheet(tapPagi.jam || tapPagi.timestamp, '')
      : (rekapAda ? formatJamSheet(rekapAda.jam_masuk, '') : '');
    const noteHadir = (tapPagi || rekapAda)
      ? ' (Catatan: pada tanggal ' + tanggal + ' siswa tercatat sudah tap masuk gerbang' + (jamHadirAda ? ' pukul ' + jamHadirAda : '') + ', sehingga di rekap kehadiran tetap dihitung Hadir.)'
      : '';

    return { ok: true, message: 'Keterangan ' + status + ' untuk ' + siswa.nama + (updated ? ' diperbarui.' : ' disimpan.') + noteHadir };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getKeteranganAbsen_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const tanggal = getTanggalBersih_(p.tanggal) || todayStr_();
    const kelas = String(p.kelas || '').trim();
    const bolehSemua = isAdminRole_(sesi.role) || isKoordinatorPklRole_(sesi.role);
    let data = readAll_(SHEET.KETERANGAN).filter(r => getTanggalBersih_(r.tanggal) === tanggal);
    if (!bolehSemua) {
      const kelasAmpu = getKelasAmpu_(sesi);
      const nisBimbingan = isPembimbingPklRole_(sesi.role) ? getNisBimbinganPkl_(sesi) : new Set();
      if (!kelasAmpu.length && !nisBimbingan.size) return { ok: true, data: [] };
      data = data.filter(r => kelasAmpu.includes(String(r.kelas || '').trim()) || nisBimbingan.has(String(r.nis || '').trim()));
    }
    if (kelas) data = data.filter(r => String(r.kelas || '').trim() === kelas);
    return { ok: true, data: data };
  } catch (e) { return { ok: false, message: e.message }; }
}

function hapusKeteranganAbsen_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const idKet = String(p.id_keterangan || '').trim();
    if (!idKet) return { ok: false, message: 'ID keterangan kosong.' };
    const rows = readAll_(SHEET.KETERANGAN);
    const target = rows.find(r => String(r.id_keterangan) === idKet);
    if (!target) return { ok: false, message: 'Keterangan tidak ditemukan.' };
    const bolehSemua = isAdminRole_(sesi.role) || isKoordinatorPklRole_(sesi.role);
    if (!bolehSemua) {
      const kelasAmpu = getKelasAmpu_(sesi);
      const nisBimbingan = isPembimbingPklRole_(sesi.role) ? getNisBimbinganPkl_(sesi) : new Set();
      const boleh = kelasAmpu.includes(String(target.kelas).trim()) || nisBimbingan.has(String(target.nis || '').trim());
      if (!boleh) return { ok: false, message: 'Anda hanya boleh menghapus keterangan siswa kelas ampu / bimbingan PKL Anda.' };
    }
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.KETERANGAN);
    sh.deleteRow(target._row);
    return { ok: true, message: 'Keterangan dihapus.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getSiswaKelasSaya_(token) {
  try {
    const sesi = verifikasiToken_(token);
    const bolehSemua = isAdminRole_(sesi.role) || isKoordinatorPklRole_(sesi.role);
    let kelasList = [];
    let nisBimbingan = new Set();
    if (!bolehSemua) {
      const rolesArr = String(sesi.role).toUpperCase().split(',').map(r => r.trim());
      if (!rolesArr.includes('WALI_KELAS') && !rolesArr.includes('PEMBIMBING_PKL')) {
        return { ok: false, message: 'Role Anda tidak berhak.' };
      }
      kelasList = rolesArr.includes('WALI_KELAS') ? getKelasAmpu_(sesi) : [];
      nisBimbingan = rolesArr.includes('PEMBIMBING_PKL') ? getNisBimbinganPkl_(sesi) : new Set();
      if (!kelasList.length && !nisBimbingan.size) {
        return { ok: true, data: [], message: 'Anda belum ditugaskan sebagai wali kelas maupun pembimbing PKL.' };
      }
    }
    const siswa = readAll_(SHEET.SISWA)
      .filter(s => isAktifStatus_(s.status))
      .filter(s => bolehSemua || kelasList.includes(String(s.kelas).trim()) || nisBimbingan.has(String(s.nis).trim()))
      .map(s => ({ nis: s.nis, nama: s.nama, kelas: s.kelas }));
    return { ok: true, data: siswa, kelas_ampu: kelasList };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getDashboardWaliKelas_(token) {
  try {
    const sesi = verifikasiToken_(token);
    const kelasAmpu = getKelasAmpu_(sesi);
    if (!kelasAmpu.length) return { ok: true, data: null, message: 'Anda belum ditugaskan sebagai wali kelas mana pun.' };
    const hariIni = todayStr_();

    const setting = getPengaturan_(null).data || {};
    const poinAwalSiswa = Number(setting.poin_awal) || 100;
    const zKuning = Number(setting.zona_kuning_min) || 51;
    const zOranye = Number(setting.zona_oranye_min) || 26;
    const zMerah = Number(setting.zona_merah_min) || 1;

    const siswaKelas = readAll_(SHEET.SISWA).filter(s => isAktifStatus_(s.status) && kelasAmpu.includes(String(s.kelas).trim()));
    const nisKelas = siswaKelas.map(s => String(s.nis).trim());
    const nisSet = new Set(nisKelas);
    const gerbangHariIni = readAll_(SHEET.GERBANG).filter(r => getTanggalBersih_(r.tanggal) === hariIni && String(r.sesi).toUpperCase() === 'PAGI' && nisSet.has(String(r.nis).trim()));
    const keteranganHariIni = readAll_(SHEET.KETERANGAN).filter(r => getTanggalBersih_(r.tanggal) === hariIni && nisSet.has(String(r.nis).trim()));
    const poinAll = readAll_(SHEET.POIN).filter(r => nisSet.has(String(r.nis).trim()) && isPoinSah_(r));

    const saldo = {};
    siswaKelas.forEach(s => { saldo[String(s.nis).trim()] = poinAwalSiswa; });
    poinAll.forEach(p => {
      const n = String(p.nis).trim();
      if (saldo[n] !== undefined) saldo[n] += (Number(p.poin) || 0);
    });

    const siswaKelasMap = {};
    siswaKelas.forEach(s => { siswaKelasMap[String(s.nis).trim()] = s; });

    let zonaMerah = 0;
    const prioritasList = [];
    siswaKelas.forEach(s => {
      const n = String(s.nis).trim();
      const v = saldo[n];
      if (v < zOranye) zonaMerah++;
      if (v < zKuning + 25) {
        let zKode = 'Kuning', zCls = 'kuning';
        if (v <= 0 || v < zMerah) { zKode = 'Kritis'; zCls = 'kritis'; }
        else if (v < zOranye) { zKode = 'Merah'; zCls = 'merah'; }
        else if (v < zKuning) { zKode = 'Oranye'; zCls = 'oranye'; }
        prioritasList.push({ nis: n, nama: s.nama, kelas: s.kelas, saldo: v, zona: zKode, zona_cls: zCls, no_hp_ortu: getNoHpOrtu_(s) });
      }
    });
    prioritasList.sort((a, b) => a.saldo - b.saldo);

    const hadir = new Set(); const tepat = new Set(); const telat = new Set();
    const siswaTerlambat = [];
    gerbangHariIni.forEach(r => {
      const n = String(r.nis).trim();
      hadir.add(n);
      const st = String(r.status).toUpperCase();
      if (st === 'TEPAT_WAKTU' || st === 'HADIR' || st === 'HADIR_PKL') tepat.add(n);
      else if (st === 'TERLAMBAT') {
        if (!telat.has(n)) {
          telat.add(n);
          siswaTerlambat.push({
            nis: n,
            nama: r.nama,
            kelas: r.kelas,
            jam: formatJamSheet(r.jam || r.timestamp, '-'),
            no_hp_ortu: getNoHpOrtu_(siswaKelasMap[n])
          });
        }
      }
    });

    const ketMap = {};
    const ketList = [];
    keteranganHariIni.forEach(r => {
      const n = String(r.nis).trim();
      if (n) {
        const st = String(r.status || '').toUpperCase();
        ketMap[n] = st;
        ketList.push({ nis: n, nama: r.nama || (siswaKelasMap[n] ? siswaKelasMap[n].nama : n), kelas: r.kelas || (siswaKelasMap[n] ? siswaKelasMap[n].kelas : ''), status: st, keterangan: r.keterangan || '-', no_hp_ortu: getNoHpOrtu_(siswaKelasMap[n]) });
      }
    });
    const ketSet = new Set(Object.keys(ketMap));
    const belumHadir = siswaKelas
      .filter(s => !hadir.has(String(s.nis).trim()) && !ketSet.has(String(s.nis).trim()))
      .map(s => ({ nis: String(s.nis).trim(), nama: s.nama, kelas: s.kelas, no_hp_ortu: getNoHpOrtu_(s) }));

    let izin = 0, sakit = 0, alpa = 0, ketBelumTap = 0;
    Object.keys(ketMap).forEach(n => {
      if (hadir.has(n)) return;
      const st = ketMap[n];
      if (st === 'IZIN') izin++;
      else if (st === 'SAKIT') sakit++;
      else if (st === 'ALPA') alpa++;
      ketBelumTap++;
    });

    return { ok: true, data: {
      kelas_ampu: kelasAmpu,
      total_siswa: siswaKelas.length,
      hadir_gerbang: hadir.size,
      izin: izin, sakit: sakit, alpa: alpa,
      zona_merah: zonaMerah,
      ketepatan: {
        tepat_waktu: tepat.size,
        terlambat: telat.size,
        izin_sakit_alpa: ketBelumTap,
        tidak_hadir: Math.max(0, siswaKelas.length - hadir.size - ketBelumTap)
      },
      siswa_terlambat: siswaTerlambat,
      siswa_prioritas: prioritasList.slice(0, 12),
      belum_hadir: belumHadir.slice(0, 20),
      keterangan_list: ketList,
      updated_at: nowStr_()
    }};
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- GURU & REKAP GURU ---
function getMasterGuruFull_(token) { try { verifikasiToken_(token); return { ok: true, data: readAll_(SHEET.GURU) }; } catch (e) { return { ok: false, message: e.message }; } }
function getGuruWaliKelas_(token) {
  try {
    verifikasiToken_(token);
    const list = readAll_(SHEET.GURU).filter(g => {
      const roles = String(g.role).toUpperCase();
      return isAktifStatus_(g.status) && (roles.includes('WALI_KELAS') || roles.includes('GURU') || roles.includes('GURU_BK'));
    }).map(g => ({ id_guru: g.id_guru, nama: g.nama, role: g.role }));
    return { ok: true, data: list };
  } catch (e) { return { ok: false, message: e.message }; }
}

function tambahGuru_(token, p) {
  try {
    verifikasiToken_(token);
    const idGuru = String(p.id_guru || '').trim();
    const nama = String(p.nama || '').trim();
    const pin = String(p.pin || '').trim();
    if (!idGuru || !nama || !pin) return { ok: false, message: 'ID Guru, Nama, dan PIN wajib diisi.' };
    if (readAll_(SHEET.GURU).some(g => String(g.id_guru).trim() === idGuru)) {
      return { ok: false, message: 'ID Guru "' + idGuru + '" sudah terdaftar.' };
    }
    appendRow_(SHEET.GURU, { id_guru: idGuru, nama: nama, pin: pin, role: p.role, status: 'AKTIF', no_hp: p.no_hp || '', uid_rfid: '' }, ['id_guru', 'pin', 'no_hp']);
    return { ok: true, message: 'Guru ditambahkan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function editGuru_(token, p) {
  try {
    verifikasiToken_(token);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.GURU);
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Data guru kosong.' };
    const headers = ensureHeaders_(sh, SHEET.GURU).map(h => String(h).trim().toLowerCase());
    const iId = headers.indexOf('id_guru');
    const iNama = headers.indexOf('nama');
    const iRole = headers.indexOf('role');
    const iPin = headers.indexOf('pin');
    const iHp = headers.indexOf('no_hp');
    const iStatus = headers.indexOf('status');
    const targetId = String(p.id_guru || '').trim();
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iId !== -1 ? iId : 0]).trim() === targetId) {
        if (iNama !== -1) d[i][iNama] = p.nama;
        if (iRole !== -1) d[i][iRole] = p.role;
        if (p.pin && iPin !== -1) { sh.getRange(i + 1, iPin + 1).setNumberFormat('@'); d[i][iPin] = String(p.pin).trim(); }
        if (iHp !== -1) { sh.getRange(i + 1, iHp + 1).setNumberFormat('@'); d[i][iHp] = p.no_hp || ''; }
        if (iStatus !== -1) d[i][iStatus] = p.status;
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        return { ok: true, message: 'Guru diperbarui.' };
      }
    }
    return { ok: false, message: 'ID Guru tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getGuruTanpaRfid_(token) {
  try {
    verifikasiToken_(token);
    return {
      ok: true,
      data: readAll_(SHEET.GURU).filter(g => isAktifStatus_(g.status) && !String(g.uid_rfid || '').trim())
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function daftarRfidGuru_(token, p) {
  try {
    verifikasiToken_(token);
    const idGuru = String(p.id_guru || '').trim();
    const uid = normalisasiUid_(p.uid_rfid);
    if (!idGuru || !uid) return { ok: false, message: 'ID Guru dan UID RFID wajib diisi.' };

    const dupeSiswa = readAll_(SHEET.SISWA).find(s => normalisasiUid_(s.uid_rfid) === uid);
    if (dupeSiswa) return { ok: false, message: 'Kartu RFID ini sudah terdaftar atas nama siswa ' + dupeSiswa.nama + ' (' + dupeSiswa.nis + ').' };
    const dupeGuru = readAll_(SHEET.GURU).find(g => String(g.id_guru).trim() !== idGuru && normalisasiUid_(g.uid_rfid) === uid);
    if (dupeGuru) return { ok: false, message: 'Kartu RFID ini sudah terdaftar atas nama guru ' + dupeGuru.nama + ' (' + dupeGuru.id_guru + ').' };

    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.GURU);
    const d = sh.getDataRange().getValues();
    const headers = ensureHeaders_(sh, SHEET.GURU).map(h => String(h).trim().toLowerCase());
    const iId = headers.indexOf('id_guru');
    const idxUid = headers.indexOf('uid_rfid');
    if (idxUid === -1) return { ok: false, message: 'Kolom uid_rfid tidak ditemukan.' };
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iId !== -1 ? iId : 0]).trim() === idGuru) {
        d[i][idxUid] = uid;
        sh.getRange(i + 1, idxUid + 1).setNumberFormat('@');
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        return { ok: true, message: 'Kartu guru didaftarkan.' };
      }
    }
    return { ok: false, message: 'Guru tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- PENCARIAN & PRESENSI GABUNGAN ---
function searchOrang_(token, p) {
  try {
    verifikasiToken_(token);
    const rawQ = String(p.q || '').trim();
    const q = rawQ.toLowerCase();
    const qUid = normalisasiUid_(rawQ);
    if (q.length < 2) return { ok: false, message: 'Minimal 2 karakter.' };
    let hasil = [];
    readAll_(SHEET.SISWA)
      .filter(s => isAktifStatus_(s.status))
      .filter(s => String(s.nis).toLowerCase().includes(q) || String(s.nama).toLowerCase().includes(q) || (qUid.length >= 4 && normalisasiUid_(s.uid_rfid) === qUid))
      .slice(0, 10)
      .forEach(s => hasil.push({ id: s.nis, nama: s.nama, kelas: s.kelas, tipe: 'SISWA' }));
    readAll_(SHEET.GURU)
      .filter(g => isAktifStatus_(g.status))
      .filter(g => String(g.id_guru).toLowerCase().includes(q) || String(g.nama).toLowerCase().includes(q) || (qUid.length >= 4 && normalisasiUid_(g.uid_rfid) === qUid))
      .slice(0, 10)
      .forEach(g => hasil.push({ id: g.id_guru, nama: g.nama, kelas: String(g.role || '').replace(/,/g, ' / '), tipe: 'GURU' }));
    return { ok: true, data: hasil };
  } catch (e) { return { ok: false, message: e.message }; }
}

function searchOrangPublik_(p) {
  try {
    const rawQ = String(p.q || '').trim();
    const q = rawQ.toLowerCase();
    const qUid = normalisasiUid_(rawQ);
    if (q.length < 2) return { ok: false, message: 'Minimal 2 karakter.' };
    let hasil = [];
    readAll_(SHEET.SISWA)
      .filter(s => isAktifStatus_(s.status))
      .filter(s => String(s.nis).toLowerCase().includes(q) || String(s.nama).toLowerCase().includes(q) || (qUid.length >= 4 && normalisasiUid_(s.uid_rfid) === qUid))
      .slice(0, 10)
      .forEach(s => hasil.push({ id: s.nis, nama: s.nama, kelas: s.kelas, tipe: 'SISWA' }));
    return { ok: true, data: hasil };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- HELPER JADWAL PULANG PER HARI & JEDA MINIMAL PULANG ---
function getHariKeyDariTanggal_(tglStr) {
  let clean = String(tglStr || '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
    clean = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
  }
  const p = clean.split('-').map(Number);
  const dow = new Date(Date.UTC(p[0], p[1] - 1, p[2], 12, 0, 0)).getUTCDay();
  const keys = ['minggu', 'senin', 'selasa', 'rabu', 'kamis', 'jumat', 'sabtu'];
  return keys[dow] || 'senin';
}

function getJamPulangHari_(setting, tglStr) {
  const s = setting || {};
  const hariKey = getHariKeyDariTanggal_(tglStr);
  const khususRaw = s['jam_pulang_' + hariKey];
  if (khususRaw !== undefined && khususRaw !== null && String(khususRaw).trim() !== '') {
    const khusus = formatJamSheet(khususRaw, '');
    if (/^\d{2}:\d{2}$/.test(khusus)) return khusus;
  }
  return formatJamSheet(s.jam_pulang, '15:00');
}

function getJedaPulangMenit_(setting, tipe) {
  const s = setting || {};
  const isGuru = String(tipe || '').toUpperCase() === 'GURU';
  const raw = isGuru ? s.jeda_pulang_guru_menit : s.jeda_pulang_siswa_menit;
  const fallback = isGuru ? 30 : 120;
  const minVal = isGuru ? 1 : 15;
  if (raw === undefined || raw === null || String(raw).trim() === '') return fallback;
  const n = Math.round(Number(raw));
  if (!isFinite(n) || isNaN(n)) return fallback;
  return Math.max(minVal, Math.min(480, n));
}

function formatJedaLabel_(menit) {
  const m = Math.max(1, Math.round(Number(menit) || 0));
  if (m >= 60 && m % 60 === 0) return (m / 60) + ' jam';
  if (m > 60) return Math.floor(m / 60) + ' jam ' + (m % 60) + ' menit';
  return m + ' menit';
}

// --- HELPER STATUS KETEPATAN WAKTU SISWA ---
function hitungStatusSiswa_(jamTap, sesiTap, setting, tglTap) {
  if (String(sesiTap).toUpperCase() === 'PULANG') {
    const jp = getJamPulangHari_(setting || {}, tglTap);
    return jamTap < jp ? 'PULANG_AWAL' : 'PULANG';
  }
  const jm = formatJamSheet(setting.jam_masuk, '07:15');
  const toleransi = Number(setting.toleransi_menit) || 0;
  const parts = jm.split(':').map(Number);
  const totalMenit = (parts[0] * 60) + (parts[1] || 0) + toleransi;
  const batas = String(Math.floor(totalMenit / 60)).padStart(2, '0') + ':' + String(totalMenit % 60).padStart(2, '0');
  return jamTap > batas ? 'TERLAMBAT' : 'TEPAT_WAKTU';
}

// --- HELPER REKAP SISWA & GURU ---
function prosesRekapSiswa_(sh, siswa, tgl, jam, sesiTap, setting, statusOverride) {
  const headers = ensureHeaders_(sh, SHEET.REKAP_SISWA).map(h => h.toLowerCase());
  const data = sh.getDataRange().getValues();

  const cTgl = headers.indexOf('tanggal');
  const cNis = headers.indexOf('nis');
  const cNama = headers.indexOf('nama');
  const cKelas = headers.indexOf('kelas');
  const cMasuk = headers.indexOf('jam_masuk');
  const cPulang = headers.indexOf('jam_pulang');
  const cStMasuk = headers.indexOf('status_masuk');
  const cStPulang = headers.indexOf('status_pulang');

  const sesiUpper = String(sesiTap || 'PAGI').toUpperCase();
  const statusVal = statusOverride || hitungStatusSiswa_(jam, sesiUpper, setting || {}, tgl);

  for (let i = 1; i < data.length; i++) {
    const tglRow = getTanggalBersih_(data[i][cTgl]);
    if (String(data[i][cNis]).trim() === String(siswa.nis).trim() && tglRow === tgl) {
      const r = i + 1;
      if (sesiUpper === 'PULANG') {
        if (cPulang !== -1) sh.getRange(r, cPulang + 1).setNumberFormat('@').setValue(jam);
        if (cStPulang !== -1) sh.getRange(r, cStPulang + 1).setValue(statusVal);
      } else {
        const jmAda = cMasuk !== -1 ? formatJamSheet(data[i][cMasuk], '') : '';
        if (!jmAda && cMasuk !== -1) sh.getRange(r, cMasuk + 1).setNumberFormat('@').setValue(jam);
        if (!jmAda && cStMasuk !== -1) sh.getRange(r, cStMasuk + 1).setValue(statusVal);
      }
      SpreadsheetApp.flush();
      return;
    }
  }

  const newRow = new Array(headers.length).fill('');
  if (cTgl !== -1) newRow[cTgl] = tgl;
  if (cNis !== -1) newRow[cNis] = String(siswa.nis);
  if (cNama !== -1) newRow[cNama] = siswa.nama;
  if (cKelas !== -1) newRow[cKelas] = siswa.kelas;
  if (sesiUpper === 'PAGI') {
    if (cMasuk !== -1) newRow[cMasuk] = jam;
    if (cPulang !== -1) newRow[cPulang] = '-';
    if (cStMasuk !== -1) newRow[cStMasuk] = statusVal;
    if (cStPulang !== -1) newRow[cStPulang] = '-';
  } else {
    if (cMasuk !== -1) newRow[cMasuk] = '-';
    if (cPulang !== -1) newRow[cPulang] = jam;
    if (cStMasuk !== -1) newRow[cStMasuk] = '-';
    if (cStPulang !== -1) newRow[cStPulang] = statusVal;
  }

  const targetRow = sh.getLastRow() + 1;
  [cTgl, cNis, cMasuk, cPulang].forEach(c => {
    if (c !== -1) sh.getRange(targetRow, c + 1).setNumberFormat('@');
  });
  sh.getRange(targetRow, 1, 1, headers.length).setValues([newRow]);
  SpreadsheetApp.flush();
}

function menitDariJam_(jamStr) {
  const parts = String(jamStr || '').split(':').map(Number);
  if (isNaN(parts[0])) return -1;
  return (parts[0] * 60) + (parts[1] || 0);
}

function prosesRekapGuru_(sh, guru, tgl, jamTap, setting) {
  const headers = ensureHeaders_(sh, SHEET.REKAP_GURU).map(h => h.toLowerCase());
  const data = sh.getDataRange().getValues();
  const minJeda = getJedaPulangMenit_(setting, 'GURU');

  const cId = headers.indexOf('id_guru');
  const cTgl = headers.indexOf('tanggal');
  const cMasuk = headers.indexOf('jam_masuk');
  const cPulang = headers.indexOf('jam_pulang');
  const cStatus = headers.indexOf('status');
  const cTotal = headers.indexOf('total_jam');

  for (let i = 1; i < data.length; i++) {
    const tglRow = getTanggalBersih_(data[i][cTgl]);
    if (String(data[i][cId]).trim() === String(guru.id_guru).trim() && tglRow === tgl) {
      const r = i + 1;
      const jm = cMasuk !== -1 ? formatJamSheet(data[i][cMasuk], '') : '';
      const jpAda = cPulang !== -1 ? formatJamSheet(data[i][cPulang], '') : '';
      if (!jm) {
        if (cMasuk !== -1) sh.getRange(r, cMasuk + 1).setNumberFormat('@').setValue(jamTap);
        if (cStatus !== -1) sh.getRange(r, cStatus + 1).setValue('HADIR');
        SpreadsheetApp.flush();
        return;
      }
      if (jamTap !== jm) {
        const mExist = menitDariJam_(jm);
        const mNew = menitDariJam_(jamTap);
        const mPulang = jpAda ? menitDariJam_(jpAda) : -1;
        if (mExist >= 0 && mNew >= 0) {
          if (mNew < mExist) {
            if ((mExist - mNew) >= minJeda) {
              const finalPulang = (mPulang > mExist) ? jpAda : jm;
              const diff = Math.max(mExist, mPulang) - mNew;
              if (cMasuk !== -1) sh.getRange(r, cMasuk + 1).setNumberFormat('@').setValue(jamTap);
              if (cPulang !== -1) sh.getRange(r, cPulang + 1).setNumberFormat('@').setValue(finalPulang);
              if (cTotal !== -1) sh.getRange(r, cTotal + 1).setNumberFormat('@').setValue(Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt');
              if (cStatus !== -1 && !data[i][cStatus]) sh.getRange(r, cStatus + 1).setValue('HADIR');
              SpreadsheetApp.flush();
            } else {
              if (cMasuk !== -1) sh.getRange(r, cMasuk + 1).setNumberFormat('@').setValue(jamTap);
              if (mPulang >= 0 && (mPulang - mNew) >= minJeda && cTotal !== -1) {
                const diff = mPulang - mNew;
                sh.getRange(r, cTotal + 1).setNumberFormat('@').setValue(Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt');
              }
              SpreadsheetApp.flush();
            }
          } else {
            const diff = mNew - mExist;
            if (diff >= minJeda && (mPulang === -1 || mNew > mPulang)) {
              if (cPulang !== -1) sh.getRange(r, cPulang + 1).setNumberFormat('@').setValue(jamTap);
              if (cTotal !== -1) sh.getRange(r, cTotal + 1).setNumberFormat('@').setValue(Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt');
              if (cStatus !== -1 && !data[i][cStatus]) sh.getRange(r, cStatus + 1).setValue('HADIR');
              SpreadsheetApp.flush();
            }
          }
        }
      }
      return;
    }
  }

  const newRow = new Array(headers.length).fill('');
  if (cId !== -1) newRow[cId] = String(guru.id_guru);
  if (cTgl !== -1) newRow[cTgl] = tgl;
  if (cMasuk !== -1) newRow[cMasuk] = jamTap;
  if (cPulang !== -1) newRow[cPulang] = '-';
  if (cStatus !== -1) newRow[cStatus] = 'HADIR';
  if (cTotal !== -1) newRow[cTotal] = '-';

  const targetRow = sh.getLastRow() + 1;
  [cId, cTgl, cMasuk, cPulang, cTotal].forEach(c => {
    if (c !== -1) sh.getRange(targetRow, c + 1).setNumberFormat('@');
  });
  sh.getRange(targetRow, 1, 1, headers.length).setValues([newRow]);
  SpreadsheetApp.flush();
}

// ==========================================
// PRESENSI GERBANG ONLINE (gerbang2online.html)
// ==========================================
function presensiGerbang_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    const kode = String(p.nis || '').trim();
    const sumber = String(p.sumber || 'RFID').toUpperCase();
    if (!kode) return { ok: false, message: 'Kode kosong.' };

    let waktuAcuan = new Date();
    if (p.waktu_tap) waktuAcuan = new Date(p.waktu_tap);
    const hariIni = Utilities.formatDate(waktuAcuan, TZ, 'yyyy-MM-dd');
    const now = Utilities.formatDate(waktuAcuan, TZ, 'yyyy-MM-dd HH:mm:ss');
    const jamNow = Utilities.formatDate(waktuAcuan, TZ, 'HH:mm');

    const setting = getPengaturan_(null).data || {};
    const minJedaGuru = getJedaPulangMenit_(setting, 'GURU');
    const minJedaSiswa = getJedaPulangMenit_(setting, 'SISWA');
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const normKode = normalisasiUid_(kode);

    // 1. CEK GURU
    const guru = readAll_(SHEET.GURU).find(g =>
      String(g.id_guru).trim() === kode || (g.uid_rfid && normalisasiUid_(g.uid_rfid) === normKode)
    );
    if (guru) {
      if (!isAktifStatus_(guru.status)) {
        return { ok: false, message: 'Akun guru/staf ' + guru.nama + ' berstatus ' + (guru.status || 'NONAKTIF') + '.' };
      }
      const logGuru = readAll_(SHEET.GURU_HADIR).filter(l =>
        String(l.id_guru).trim() === String(guru.id_guru).trim() && getTanggalBersih_(l.tanggal) === hariIni
      );
      if (logGuru.length >= 2) {
        return { ok: false, message: 'Guru ' + guru.nama + ' sudah tap masuk & pulang hari ini.' };
      }
      if (logGuru.length === 1) {
        const jamTapPertama = formatJamSheet(logGuru[0].jam || logGuru[0].timestamp, '');
        if (jamTapPertama) {
          const [h1, m1] = jamTapPertama.split(':').map(Number);
          const [h2, m2] = jamNow.split(':').map(Number);
          const selisihMenit = ((h2 * 60) + m2) - ((h1 * 60) + m1);
          if (selisihMenit < minJedaGuru) {
            return { ok: false, message: guru.nama + ' belum bisa pulang. Minimal ' + formatJedaLabel_(minJedaGuru) + ' sejak masuk (' + jamTapPertama + ').' };
          }
        }
      }

      appendRow_(SHEET.GURU_HADIR, {
        id_log: makeId_('GRH'), timestamp: now, tanggal: hariIni, jam: jamNow,
        id_guru: guru.id_guru, nama_guru: guru.nama, tipe: 'GURU', sumber: sumber
      }, ['tanggal', 'jam', 'id_guru']);

      const shRekapGuru = getOrCreateSheet_(ss, SHEET.REKAP_GURU);
      prosesRekapGuru_(shRekapGuru, guru, hariIni, jamNow, setting);

      const statusGuru = logGuru.length === 0 ? 'MASUK' : 'PULANG';
      return {
        ok: true,
        message: guru.nama + ' (' + (logGuru.length === 0 ? 'Masuk' : 'Pulang') + ')',
        data: {
          nama: guru.nama,
          kelas: String(guru.role || 'GURU').replace(/,/g, ' / '),
          jam: jamNow,
          sesi: logGuru.length === 0 ? 'PAGI' : 'PULANG',
          status: statusGuru,
          status_detail: statusGuru
        }
      };
    }

    // 2. CEK SISWA
    const siswa = readAll_(SHEET.SISWA).find(s =>
      String(s.nis).trim() === kode || (s.uid_rfid && normalisasiUid_(s.uid_rfid) === normKode)
    );
    if (!siswa) return { ok: false, message: 'Kartu/NIS tidak dikenali.' };
    if (!isAktifStatus_(siswa.status)) return { ok: false, message: 'Status siswa ' + siswa.nama + ' (' + siswa.status + ') tidak aktif.' };

    const logSiswa = readAll_(SHEET.GERBANG).filter(l =>
      String(l.nis).trim() === String(siswa.nis).trim() && getTanggalBersih_(l.tanggal) === hariIni
    );
    if (logSiswa.length >= 2) {
      return { ok: false, message: siswa.nama + ' sudah tap masuk & pulang hari ini.' };
    }
    if (logSiswa.length === 1) {
      const jamTapPertama = formatJamSheet(logSiswa[0].jam || logSiswa[0].timestamp, '');
      if (jamTapPertama) {
        const [h1, m1] = jamTapPertama.split(':').map(Number);
        const [h2, m2] = jamNow.split(':').map(Number);
        const selisihMenit = ((h2 * 60) + m2) - ((h1 * 60) + m1);
        if (selisihMenit < minJedaSiswa) {
          return { ok: false, message: siswa.nama + ' belum bisa pulang. Minimal ' + formatJedaLabel_(minJedaSiswa) + ' sejak masuk (' + jamTapPertama + ').' };
        }
      }
    }

    const sesiSiswa = logSiswa.length === 0 ? 'PAGI' : 'PULANG';
    const dispensasi = String(p.dispensasi || '').trim().toUpperCase();
    const alasanDisp = String(p.alasan_dispensasi || '').trim();
    const nisStr = String(siswa.nis).trim();
    const hasKetIzinSakit = sesiSiswa === 'PAGI' && readAll_(SHEET.KETERANGAN).some(k =>
      String(k.nis).trim() === nisStr &&
      getTanggalBersih_(k.tanggal) === hariIni &&
      ['IZIN', 'SAKIT'].includes(String(k.status || '').trim().toUpperCase())
    );
    const isDisp = Boolean(dispensasi) || hasKetIzinSakit;
    const rawStatusSiswa = hitungStatusSiswa_(jamNow, sesiSiswa, setting, hariIni);
    const statusSiswa = (sesiSiswa === 'PAGI' && rawStatusSiswa === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawStatusSiswa;

    appendRow_(SHEET.GERBANG, {
      id_log: makeId_('GRB'), timestamp: now, tanggal: hariIni,
      nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas,
      tipe: 'SISWA', sesi: sesiSiswa, status: statusSiswa,
      petugas: petugas.nama, sumber: sumber
    }, ['tanggal', 'nis']);

    const shRekapSiswa = getOrCreateSheet_(ss, SHEET.REKAP_SISWA);
    prosesRekapSiswa_(shRekapSiswa, siswa, hariIni, jamNow, sesiSiswa, setting, statusSiswa);

    let potongPoin = 0;
    if (sesiSiswa === 'PAGI' && statusSiswa === 'TERLAMBAT' && !isDisp) {
      potongPoin = terapkanPotongTerlambatSatuan_(setting, siswa, hariIni, jamNow, petugas.nama);
      notifTelegramTelatBatch_(setting, [{ nama: siswa.nama, kelas: siswa.kelas, jam: jamNow, potong: potongPoin }], petugas.nama);
    }

    return {
      ok: true,
      message: siswa.nama + ' (' + (sesiSiswa === 'PAGI' ? 'Masuk' : 'Pulang') + ')',
      data: {
        nama: siswa.nama,
        kelas: siswa.kelas,
        jam: jamNow,
        sesi: sesiSiswa,
        status: statusSiswa,
        status_detail: statusSiswa,
        dispensasi: isDisp ? (dispensasi || 'KETERANGAN_ABSEN') : '',
        alasan_dispensasi: alasanDisp,
        potong_poin: potongPoin
      }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function presensiSholat_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    const kode = String(p.kode || '').trim();
    const waktu = String(p.waktu_sholat || '').trim().toUpperCase();
    if (!kode || !waktu) return { ok: false, message: 'Data tidak lengkap.' };

    const semua = readAll_(SHEET.SISWA);
    const kodeUid = normalisasiUid_(kode);
    const siswa = semua.find(s => String(s.nis).trim() === kode) ||
                  (kodeUid ? semua.find(s => normalisasiUid_(s.uid_rfid) === kodeUid) : null);
    if (!siswa) return { ok: false, message: 'NIS/Kartu tidak terdaftar.' };
    if (!isAktifStatus_(siswa.status)) return { ok: false, message: 'Siswa nonaktif.' };

    const now = new Date();
    const hariIni = Utilities.formatDate(now, TZ, 'yyyy-MM-dd');
    const jamIni = Utilities.formatDate(now, TZ, 'HH:mm');

    const udzur = readAll_(SHEET.UDZUR).find(u =>
      String(u.nis).trim() === String(siswa.nis).trim() &&
      getTanggalBersih_(u.tgl_mulai) <= hariIni &&
      getTanggalBersih_(u.tgl_selesai) >= hariIni
    );
    if (udzur) {
      return {
        ok: true,
        message: siswa.nama + ' (Udzur)',
        data: {
          nis: siswa.nis,
          nama: siswa.nama,
          kelas: siswa.kelas,
          status: 'UDZUR',
          waktu: waktu,
          jam: jamIni,
          alasan: String(udzur.alasan || "Udzur Syar'i"),
          tgl_mulai: getTanggalBersih_(udzur.tgl_mulai),
          tgl_selesai: getTanggalBersih_(udzur.tgl_selesai),
          id_udzur: String(udzur.id_udzur || ''),
          _row_udzur: udzur._row
        }
      };
    }

    const log = readAll_(SHEET.SHOLAT).find(r =>
      String(r.nis).trim() === String(siswa.nis).trim() &&
      getTanggalBersih_(r.tanggal) === hariIni &&
      String(r.waktu_sholat).toUpperCase() === waktu
    );
    if (log) return { ok: false, message: siswa.nama + ' sudah tercatat ' + waktu + ' hari ini.' };

    appendRow_(SHEET.SHOLAT, {
      id_log: makeId_('SHL'), timestamp: nowStr_(), tanggal: hariIni,
      nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas,
      waktu_sholat: waktu, status: 'HADIR', petugas: petugas.nama, sumber: String(p.sumber || 'QR')
    }, ['tanggal', 'nis']);

    return {
      ok: true,
      message: siswa.nama + ' Hadir ' + waktu,
      data: { nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas, status: 'HADIR', waktu: waktu, jam: jamIni }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function simpanUdzur_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    if (isOsisOnly_(petugas.role)) return { ok: false, message: 'Role PETUGAS_OSIS tidak berhak mengelola data udzur siswi.' };
    const nis = String(p.nis || '').trim();
    const tglMulai = String(p.tgl_mulai || '').trim();
    const tglSelesai = String(p.tgl_selesai || '').trim();
    if (!nis || !tglMulai || !tglSelesai) return { ok: false, message: 'Data tidak lengkap.' };
    if (tglSelesai < tglMulai) return { ok: false, message: 'Tanggal selesai harus >= tanggal mulai.' };
    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis).trim() === nis);
    if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };
    appendRow_(SHEET.UDZUR, {
      id_udzur: makeId_('UDZ'), nis: nis, nama: siswa.nama,
      tgl_mulai: tglMulai, tgl_selesai: tglSelesai,
      alasan: String(p.alasan || "Udzur Syar'i").trim(),
      dicatat_oleh: petugas.nama, timestamp: nowStr_()
    }, ['nis', 'tgl_mulai', 'tgl_selesai']);
    return { ok: true, message: 'Udzur ' + siswa.nama + ' dicatat.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function getUdzurAktif_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (isOsisOnly_(sesi.role)) return { ok: false, message: 'Role PETUGAS_OSIS tidak berhak mengakses data udzur siswi.' };
    const hariIni = todayStr_();
    return {
      ok: true,
      data: readAll_(SHEET.UDZUR)
        .filter(u => getTanggalBersih_(u.tgl_selesai) >= hariIni)
        .map(u => ({
          _row: u._row,
          id_udzur: String(u.id_udzur || ''),
          nis: String(u.nis || '').trim(),
          nama: String(u.nama || ''),
          tgl_mulai: getTanggalBersih_(u.tgl_mulai),
          tgl_selesai: getTanggalBersih_(u.tgl_selesai),
          alasan: String(u.alasan || "Udzur Syar'i")
        }))
    };
  } catch (e) { return { ok: false, message: e.message }; }
}
function hapusUdzur_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (isOsisOnly_(sesi.role)) return { ok: false, message: 'Role PETUGAS_OSIS tidak berhak menghapus data udzur.' };
    const idUdzur = String(p.id_udzur || '').trim();
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.UDZUR);
    if (!sh) return { ok: false, message: 'Data udzur sudah tidak ada.' };
    let targetRow = 0;
    if (idUdzur) {
      const target = readAll_(SHEET.UDZUR).find(u => String(u.id_udzur || '').trim() === idUdzur);
      if (target) targetRow = target._row;
    }
    if (!targetRow && p.row) targetRow = Number(p.row);
    if (!targetRow || targetRow < 2 || targetRow > sh.getLastRow()) {
      return { ok: false, message: 'Data udzur tidak ditemukan atau sudah dihapus.' };
    }
    sh.deleteRow(targetRow);
    return { ok: true, message: 'Udzur dihapus.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- POIN BK ---
function catatPoin_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    const osisMode = isOsisOnly_(petugas.role);
    const nis = String(p.nis || '').trim();
    const pasalArray = p.pasal || [];
    const deskripsi = String(p.deskripsi || '').trim();
    if (!nis || !pasalArray.length) return { ok: false, message: 'Data tidak lengkap.' };
    if (osisMode && !deskripsi) return { ok: false, message: 'Kronologi pelanggaran wajib diisi agar bisa divalidasi Guru BK / Waka Kesiswaan.' };

    const setting = getPengaturan_(null).data;
    const poinAwal = Number(setting.poin_awal) || 100;

    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis).trim() === nis);
    if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };

    const poinRows = readAll_(SHEET.POIN).filter(r => String(r.nis).trim() === nis && isPoinSah_(r));
    let saldo = poinAwal;
    poinRows.forEach(r => { saldo += (Number(r.poin) || 0); });

    if (osisMode) {
      const tatibMap = {};
      readAll_(SHEET.TATA_TERTIB).forEach(t => {
        if (String(t.aktif || 'YA').trim().toUpperCase() === 'YA') {
          tatibMap[String(t.kode || '').trim().toUpperCase()] = t;
        }
      });
      const verifiedItems = [];
      for (let i = 0; i < pasalArray.length; i++) {
        const kd = String((pasalArray[i] && pasalArray[i].kode) || '').trim().toUpperCase();
        if (!kd || kd === 'KOREKSI') {
          return { ok: false, message: 'Akun PETUGAS_OSIS tidak diizinkan melakukan koreksi manual atau input poin positif.' };
        }
        const t = tatibMap[kd];
        if (!t) return { ok: false, message: 'Pasal "' + kd + '" tidak ditemukan atau tidak aktif.' };
        if (String(t.jenis || '').trim().toUpperCase() !== 'PELANGGARAN') {
          return { ok: false, message: 'Akun PETUGAS_OSIS hanya boleh melaporkan pasal PELANGGARAN.' };
        }
        verifiedItems.push({
          kode: String(t.kode).trim().toUpperCase(),
          deskripsi: String(t.deskripsi || '').trim(),
          poinVal: -Math.abs(Number(t.poin) || 0)
        });
      }
      const batchId = makeId_('PON');
      verifiedItems.forEach((item, idx) => {
        item.id_poin = batchId + '-' + idx;
        appendRow_(SHEET.POIN, {
          id_poin: item.id_poin, timestamp: nowStr_(), tanggal: todayStr_(),
          nis: nis, nama: siswa.nama, kelas: siswa.kelas,
          jenis: 'PELANGGARAN',
          pasal: item.kode, deskripsi: deskripsi,
          poin: item.poinVal, saldo_setelah: saldo, petugas: petugas.nama, divalidasi: 'MENUNGGU'
        }, ['tanggal', 'nis']);
      });
      catatAudit_({ id_guru: petugas.id_guru, nama_guru: petugas.nama, aksi: 'CATAT_POIN_OSIS', modul: 'disiplin', detail: `${siswa.nama} (${nis}) - ${verifiedItems.map(v => v.kode).join(', ')} [MENUNGGU]` });
      notifTelegramOsisBaru_(setting, siswa, verifiedItems, deskripsi, petugas.nama, batchId);
      return { ok: true, pending: true, message: 'Laporan OSIS dikirim! Menunggu validasi Guru BK / Waka Kesiswaan.', data: { saldo: saldo, pending: true } };
    }

    const saldoSebelum = saldo;
    pasalArray.forEach((pasal, idx) => {
      const poinVal = Number(pasal.poin) || 0;
      saldo += poinVal;
      appendRow_(SHEET.POIN, {
        id_poin: makeId_('PON') + (pasalArray.length > 1 ? '-' + idx : ''), timestamp: nowStr_(), tanggal: todayStr_(),
        nis: nis, nama: siswa.nama, kelas: siswa.kelas,
        jenis: poinVal > 0 ? 'PRESTASI' : 'PELANGGARAN',
        pasal: pasal.kode, deskripsi: deskripsi || pasal.deskripsi || '',
        poin: poinVal, saldo_setelah: saldo, petugas: petugas.nama, divalidasi: 'YA'
      }, ['tanggal', 'nis']);
    });

    if (saldo < saldoSebelum) {
      const ringkasPasal = pasalArray.map(x => x.kode).join(', ');
      notifTelegramZonaPoin_(setting, siswa, saldoSebelum, saldo, ringkasPasal, deskripsi, petugas.nama);
    }

    return { ok: true, message: 'Poin tercatat. Saldo akhir: ' + saldo, data: { saldo: saldo } };
  } catch (e) { return { ok: false, message: e.message }; }
}

function hitungZona_(saldo, setting) {
  const s = setting || {};
  const zKuning = Number(s.zona_kuning_min) || 51;
  const zOranye = Number(s.zona_oranye_min) || 26;
  const zMerah = Number(s.zona_merah_min) || 1;
  if (saldo <= 0 || saldo < zMerah) return { kode: 'KRITIS', label: 'Kritis / Konferensi', css: 'chip-kritis' };
  if (saldo < zOranye) return { kode: 'MERAH', label: 'Risiko Tinggi / SP3', css: 'chip-merah' };
  if (saldo < zKuning) return { kode: 'ORANYE', label: 'Perlu Perhatian / SP2', css: 'chip-oranye' };
  if (saldo < (zKuning + 25)) return { kode: 'KUNING', label: 'Baik / SP1', css: 'chip-kuning' };
  return { kode: 'HIJAU', label: 'Sangat Baik', css: 'chip-hijau' };
}

function getRiwayatPoin_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (isOsisOnly_(sesi.role)) {
      return { ok: true, data: [], hidden_for_osis: true, message: 'Detail riwayat & saldo siswa hanya dapat diakses Guru / Wali Kelas / BK.' };
    }
    const nis = String(p.nis || '').trim();
    if (!nis) return { ok: false, message: 'NIS kosong.' };
    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const riwayat = readAll_(SHEET.POIN).filter(r => String(r.nis).trim() === nis && isPoinSah_(r)).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    let saldo = poinAwal;
    riwayat.forEach(r => { saldo += (Number(r.poin) || 0); });
    return { ok: true, data: riwayat, poin_awal: poinAwal, saldo: saldo, zona: hitungZona_(saldo, setting) };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getRiwayatPoinPublik_(p) {
  try {
    const nis = String(p.nis || '').trim();
    if (!nis) return { ok: false, message: 'NIS kosong.' };
    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const riwayat = readAll_(SHEET.POIN).filter(r => String(r.nis).trim() === nis && isPoinSah_(r)).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    let saldo = poinAwal;
    riwayat.forEach(r => { saldo += (Number(r.poin) || 0); });
    return { ok: true, data: riwayat, poin_awal: poinAwal, saldo: saldo, zona: hitungZona_(saldo, setting) };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getRekapPoinSemua_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const osisMode = isOsisOnly_(sesi.role);
    const hariIni = todayStr_();
    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const poinAll = readAll_(SHEET.POIN);

    if (osisMode) {
      const namaSaya = String(sesi.nama || '').trim().toLowerCase();
      const riwayatSaya = [];
      poinAll.forEach(r => {
        const tgl = getTanggalBersih_(r.tanggal);
        const pet = String(r.petugas || '').trim().toLowerCase();
        if (tgl === hariIni && (pet === namaSaya || pet.startsWith(namaSaya + ' ['))) {
          riwayatSaya.push({
            nis: String(r.nis || '').trim(),
            nama: String(r.nama || ''),
            kelas: String(r.kelas || ''),
            pasal: String(r.pasal || ''),
            deskripsi: String(r.deskripsi || ''),
            poin: Number(r.poin) || 0,
            petugas: String(r.petugas || ''),
            divalidasi: String(r.divalidasi || 'YA').trim().toUpperCase(),
            timestamp: String(r.timestamp || '')
          });
        }
      });
      riwayatSaya.sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
      return { ok: true, data: { siswa: [], riwayat_hari_ini: riwayatSaya, kelas_ampu: [], poin_awal: poinAwal, is_admin: false, is_osis: true, pending_osis_count: 0 } };
    }

    const bolehSemua = isAdminRole_(sesi.role);
    const kelasAmpu = bolehSemua ? [] : getKelasAmpu_(sesi);
    if (!bolehSemua && !kelasAmpu.length) {
      return { ok: true, data: { siswa: [], riwayat_hari_ini: [], kelas_ampu: [], poin_awal: 100, is_admin: false, is_osis: false, pending_osis_count: 0 }, message: 'Anda belum ditugaskan sebagai wali kelas mana pun.' };
    }

    let siswaAktif = readAll_(SHEET.SISWA).filter(s => isAktifStatus_(s.status));
    if (!bolehSemua && kelasAmpu.length) {
      siswaAktif = siswaAktif.filter(s => kelasAmpu.includes(String(s.kelas).trim()));
    }

    const stats = {};
    siswaAktif.forEach(s => {
      stats[String(s.nis).trim()] = { saldo: poinAwal, pelanggaran: 0, prestasi: 0 };
    });

    const riwayatHariIni = [];
    let pendingOsisCount = 0;
    poinAll.forEach(r => {
      const dv = String(r.divalidasi || '').trim().toUpperCase();
      if (dv === 'MENUNGGU') { pendingOsisCount++; return; }
      if (dv === 'DITOLAK') return;
      const nis = String(r.nis).trim();
      const val = Number(r.poin) || 0;
      const isSaldoAwal = String(r.pasal || '').trim().toUpperCase() === 'SALDO_AWAL';
      if (stats[nis]) {
        stats[nis].saldo += val;
        if (!isSaldoAwal) {
          if (val < 0) stats[nis].pelanggaran++;
          else if (val > 0) stats[nis].prestasi++;
        }
      }
      const tgl = getTanggalBersih_(r.tanggal);
      if (tgl === hariIni && (bolehSemua || kelasAmpu.includes(String(r.kelas).trim()))) {
        riwayatHariIni.push({
          nis: nis,
          nama: String(r.nama || ''),
          kelas: String(r.kelas || ''),
          pasal: String(r.pasal || ''),
          deskripsi: String(r.deskripsi || ''),
          poin: val,
          petugas: String(r.petugas || ''),
          timestamp: String(r.timestamp || '')
        });
      }
    });

    riwayatHariIni.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    const rekapSiswa = siswaAktif.map(s => {
      const nis = String(s.nis).trim();
      const st = stats[nis] || { saldo: poinAwal, pelanggaran: 0, prestasi: 0 };
      const z = hitungZona_(st.saldo, setting);
      return {
        nis: nis,
        nama: String(s.nama || ''),
        kelas: String(s.kelas || ''),
        no_hp_ortu: getNoHpOrtu_(s),
        saldo: st.saldo,
        pelanggaran: st.pelanggaran,
        prestasi: st.prestasi,
        zona: z.kode,
        zona_label: z.label,
        zona_css: z.css
      };
    });

    return {
      ok: true,
      data: {
        siswa: rekapSiswa,
        riwayat_hari_ini: riwayatHariIni.slice(0, 20),
        kelas_ampu: kelasAmpu,
        poin_awal: poinAwal,
        setting: {
          poin_awal: poinAwal,
          zona_kuning_min: Number(setting.zona_kuning_min) || 51,
          zona_oranye_min: Number(setting.zona_oranye_min) || 26,
          zona_merah_min: Number(setting.zona_merah_min) || 1
        },
        is_admin: bolehSemua,
        is_osis: false,
        pending_osis_count: bolehSemua ? pendingOsisCount : 0
      }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getRiwayatSiswaPublik_(p) {
  try {
    const nis = String(p.nis || '').trim();
    if (!nis) return { ok: false, message: 'NIS kosong.' };
    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis).trim() === nis);
    if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };

    const infoSiswa = {
      nis: String(siswa.nis),
      nama: String(siswa.nama || ''),
      kelas: String(siswa.kelas || ''),
      jk: String(siswa.jk || '-'),
      status: String(siswa.status || 'AKTIF').toUpperCase()
    };

    const setting = getPengaturan_(null).data || {};
    const hariIni = todayStr_();

    // 1. Gabungkan REKAP_SISWA & PRESENSI_GERBANG agar jam masuk + pulang lengkap per hari
    const gerbangMap = {};
    readAll_(SHEET.REKAP_SISWA)
      .filter(r => String(r.nis).trim() === nis)
      .forEach(r => {
        const tgl = getTanggalBersih_(r.tanggal);
        if (!tgl) return;
        const jm = formatJamSheet(r.jam_masuk, '');
        const jp = formatJamSheet(r.jam_pulang, '');
        const stM = String(r.status_masuk || '').toUpperCase();
        const stP = String(r.status_pulang || '').toUpperCase();
        const isStdPulang = !stP || stP === '-' || stP === 'PULANG' || stP === 'PULANG_AWAL' || stP === 'PULANG_CEPAT';
        gerbangMap[tgl] = {
          tanggal: tgl,
          jam_masuk: jm || '-',
          status_masuk: jm ? (stM && stM !== '-' ? stM : hitungStatusSiswa_(jm, 'PAGI', setting, tgl)) : '-',
          jam_pulang: jp || '-',
          status_pulang: jp ? (isStdPulang ? hitungStatusSiswa_(jp, 'PULANG', setting, tgl) : stP) : '-'
        };
      });

    readAll_(SHEET.GERBANG)
      .filter(r => String(r.nis).trim() === nis)
      .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')))
      .forEach(r => {
        const tgl = getTanggalBersih_(r.tanggal);
        if (!tgl) return;
        if (!gerbangMap[tgl]) {
          gerbangMap[tgl] = { tanggal: tgl, jam_masuk: '-', status_masuk: '-', jam_pulang: '-', status_pulang: '-' };
        }
        const sesi = String(r.sesi || 'PAGI').toUpperCase();
        const jam = formatJamSheet(r.jam || r.timestamp, '');
        const st = String(r.status || '').toUpperCase();
        if (sesi === 'PULANG') {
          if (jam) {
            const isStdPulang = !st || st === '-' || st === 'PULANG' || st === 'PULANG_AWAL' || st === 'PULANG_CEPAT';
            gerbangMap[tgl].jam_pulang = jam;
            gerbangMap[tgl].status_pulang = isStdPulang ? hitungStatusSiswa_(jam, 'PULANG', setting, tgl) : st;
          }
        } else {
          if (gerbangMap[tgl].jam_masuk === '-' && jam) {
            gerbangMap[tgl].jam_masuk = jam;
            gerbangMap[tgl].status_masuk = (st && st !== '-') ? st : hitungStatusSiswa_(jam, 'PAGI', setting, tgl);
          }
        }
      });

    const semuaGerbang = Object.values(gerbangMap).sort((a, b) => b.tanggal.localeCompare(a.tanggal));
    let totalHadir = 0, totalTepat = 0, totalTelat = 0, totalPulangAwal = 0;
    semuaGerbang.forEach(g => {
      if (g.jam_masuk !== '-' || g.status_masuk !== '-') totalHadir++;
      if (g.status_masuk === 'TEPAT_WAKTU' || g.status_masuk === 'HADIR' || g.status_masuk === 'HADIR_PKL') totalTepat++;
      else if (g.status_masuk === 'TERLAMBAT') totalTelat++;
      if (g.status_pulang === 'PULANG_AWAL') totalPulangAwal++;
    });

    // 2. Sholat & Udzur
    const semuaSholat = readAll_(SHEET.SHOLAT)
      .filter(r => String(r.nis).trim() === nis)
      .map(r => ({
        tanggal: getTanggalBersih_(r.tanggal),
        waktu_sholat: String(r.waktu_sholat || '').toUpperCase(),
        status: String(r.status || 'HADIR').toUpperCase(),
        petugas: String(r.petugas || ''),
        timestamp: String(r.timestamp || '')
      }))
      .sort((a, b) => (b.tanggal + b.timestamp).localeCompare(a.tanggal + a.timestamp));

    const udzurAktifRaw = readAll_(SHEET.UDZUR).find(u =>
      String(u.nis).trim() === nis &&
      getTanggalBersih_(u.tgl_mulai) <= hariIni &&
      getTanggalBersih_(u.tgl_selesai) >= hariIni
    );
    const udzurAktif = udzurAktifRaw ? {
      tgl_mulai: getTanggalBersih_(udzurAktifRaw.tgl_mulai),
      tgl_selesai: getTanggalBersih_(udzurAktifRaw.tgl_selesai),
      alasan: String(udzurAktifRaw.alasan || 'Udzur')
    } : null;

    // 3. Keterangan Absen (Izin / Sakit / Alpa) — deduplikasi per tanggal & skip tanggal yang sudah hadir
    const ketPerTgl = {};
    readAll_(SHEET.KETERANGAN)
      .filter(r => String(r.nis).trim() === nis)
      .forEach(r => {
        const tgl = getTanggalBersih_(r.tanggal);
        if (!tgl) return;
        ketPerTgl[tgl] = {
          tanggal: tgl,
          status: String(r.status || '').toUpperCase(),
          keterangan: String(r.keterangan || '')
        };
      });
    const semuaKet = Object.values(ketPerTgl).sort((a, b) => b.tanggal.localeCompare(a.tanggal));

    let totalIzin = 0, totalSakit = 0, totalAlpa = 0;
    semuaKet.forEach(k => {
      const gTgl = gerbangMap[k.tanggal];
      const sudahHadir = gTgl && (gTgl.jam_masuk !== '-' || gTgl.status_masuk !== '-');
      if (sudahHadir) return;
      if (k.status === 'IZIN') totalIzin++;
      else if (k.status === 'SAKIT') totalSakit++;
      else if (k.status === 'ALPA') totalAlpa++;
    });

    // 4. Poin Disiplin & Zona
    const semuaPoin = readAll_(SHEET.POIN)
      .filter(r => String(r.nis).trim() === nis && isPoinSah_(r))
      .map(r => ({
        tanggal: getTanggalBersih_(r.tanggal),
        pasal: String(r.pasal || ''),
        deskripsi: String(r.deskripsi || ''),
        jenis: String(r.jenis || ''),
        poin: Number(r.poin) || 0,
        petugas: String(r.petugas || ''),
        timestamp: String(r.timestamp || '')
      }))
      .sort((a, b) => (b.tanggal + b.timestamp).localeCompare(a.tanggal + a.timestamp));

    const poinAwal = Number(setting.poin_awal) || 100;
    let saldo = poinAwal, totalPelanggaran = 0, totalPrestasi = 0;
    semuaPoin.forEach(r => {
      saldo += r.poin;
      if (String(r.pasal || '').trim().toUpperCase() === 'SALDO_AWAL') return;
      if (r.poin < 0) totalPelanggaran++;
      else if (r.poin > 0) totalPrestasi++;
    });

    const zKuning = Number(setting.zona_kuning_min) || 51;
    const zOranye = Number(setting.zona_oranye_min) || 26;
    const zMerah = Number(setting.zona_merah_min) || 1;
    let zonaKode = 'HIJAU', zonaLabel = 'Sangat Baik';
    if (saldo <= 0 || saldo < zMerah) { zonaKode = 'KRITIS'; zonaLabel = 'Kritis'; }
    else if (saldo < zOranye) { zonaKode = 'MERAH'; zonaLabel = 'Risiko Tinggi'; }
    else if (saldo < zKuning) { zonaKode = 'ORANYE'; zonaLabel = 'Perlu Perhatian'; }
    else if (saldo < (zKuning + 25)) { zonaKode = 'KUNING'; zonaLabel = 'Baik'; }

    // 5. Ringkasan Status Hari Ini & Data PKL (jika sedang / pernah PKL)
    const gHariIni = gerbangMap[hariIni] || null;
    const kHariIni = semuaKet.find(k => k.tanggal === hariIni) || null;
    const sHariIni = semuaSholat.filter(s => s.tanggal === hariIni).map(s => s.waktu_sholat);

    const pklAktifMap = getAktifPklNisMap_(hariIni);
    const penempatanAktif = pklAktifMap[nis] || null;
    let pklAktifInfo = null;
    if (penempatanAktif) {
      const tmp = readAll_(SHEET.TEMPAT_PKL).find(t => String(t.id_tempat || '').trim() === String(penempatanAktif.id_tempat || '').trim());
      pklAktifInfo = {
        id_tempat: String(penempatanAktif.id_tempat || ''),
        nama_tempat: String(penempatanAktif.nama_tempat || (tmp ? tmp.nama_tempat : '-')),
        alamat: tmp ? String(tmp.alamat || '') : '',
        nama_pembimbing: String(penempatanAktif.nama_pembimbing || '-'),
        tgl_mulai: getTanggalBersih_(penempatanAktif.tgl_mulai),
        tgl_selesai: getTanggalBersih_(penempatanAktif.tgl_selesai)
      };
    }
    const pklLogs = readAll_(SHEET.PRESENSI_PKL)
      .filter(r => String(r.nis || '').trim() === nis && String(r.validasi || '').toUpperCase() !== 'MINTA_ULANG')
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')))
      .slice(0, 20)
      .map(r => {
        const fid = String(r.foto_file_id || '').trim();
        const latNum = parseFloat(r.lat);
        const lngNum = parseFloat(r.lng);
        const hasCoord = !isNaN(latNum) && !isNaN(lngNum);
        return {
          id_log: String(r.id_log || ''),
          tanggal: getTanggalBersih_(r.tanggal),
          jenis: String(r.jenis || 'DATANG').toUpperCase(),
          jam: formatJamSheet(r.jam || r.timestamp, '-'),
          nama_tempat: String(r.nama_tempat || '-'),
          jarak_m: r.jarak_m !== '' && r.jarak_m !== undefined ? Number(r.jarak_m) : null,
          akurasi_m: r.akurasi_m !== '' && r.akurasi_m !== undefined ? Number(r.akurasi_m) : null,
          status_lokasi: String(r.status_lokasi || 'TERCATAT').toUpperCase(),
          validasi: String(r.validasi || 'MENUNGGU').toUpperCase(),
          catatan_siswa: String(r.catatan_siswa || ''),
          catatan_validasi: String(r.catatan_validasi || ''),
          foto_file_id: fid,
          foto_thumb: fid ? ('https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w1000') : '',
          foto_full: fid ? ('https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/view') : String(r.foto_url || ''),
          maps_url: hasCoord ? ('https://www.google.com/maps?q=' + latNum + ',' + lngNum) : ''
        };
      });

    return {
      ok: true,
      data: {
        siswa: infoSiswa,
        hari_ini: {
          tanggal: hariIni,
          jam_masuk: gHariIni ? gHariIni.jam_masuk : '-',
          status_masuk: gHariIni ? gHariIni.status_masuk : '-',
          jam_pulang: gHariIni ? gHariIni.jam_pulang : '-',
          status_pulang: gHariIni ? gHariIni.status_pulang : '-',
          keterangan_status: kHariIni ? kHariIni.status : '',
          keterangan_teks: kHariIni ? kHariIni.keterangan : '',
          sholat: sHariIni,
          udzur: udzurAktif
        },
        ringkasan: {
          hadir: totalHadir,
          tepat: totalTepat,
          telat: totalTelat,
          pulang_awal: totalPulangAwal,
          sholat: semuaSholat.length,
          izin: totalIzin,
          sakit: totalSakit,
          alpa: totalAlpa,
          pelanggaran: totalPelanggaran,
          prestasi: totalPrestasi
        },
        gerbang: semuaGerbang.slice(0, 20),
        sholat: semuaSholat.slice(0, 20).map(({ timestamp, ...rest }) => rest),
        keterangan: semuaKet.slice(0, 20),
        poin: semuaPoin.slice(0, 20).map(({ timestamp, ...rest }) => rest),
        pkl_aktif: pklAktifInfo,
        pkl_riwayat: pklLogs,
        poin_awal: poinAwal,
        saldo_poin: saldo,
        zona: { kode: zonaKode, label: zonaLabel }
      }
    };
  } catch (e) { return { ok: false, message: 'Gagal memuat data: ' + e.message }; }
}

// --- VALIDASI BOLOS SHOLAT ---
function getSiswaBolosSholat_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    if (!isAdminRole_(petugas.role)) return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Admin yang berhak validasi bolos sholat.' };
    const hariIni = todayStr_();
    const pklAktifMap = getAktifPklNisMap_(hariIni);
    const hadirGerbang = readAll_(SHEET.GERBANG)
      .filter(r =>
        getTanggalBersih_(r.tanggal) === hariIni &&
        String(r.sesi).toUpperCase() === 'PAGI' &&
        String(r.sumber || '').toUpperCase() !== 'PKL' &&
        String(r.status || '').toUpperCase() !== 'HADIR_PKL'
      )
      .map(r => String(r.nis).trim());
    const hadirSholat = readAll_(SHEET.SHOLAT).filter(r => getTanggalBersih_(r.tanggal) === hariIni).map(r => String(r.nis).trim());
    const udzur = readAll_(SHEET.UDZUR).filter(u => getTanggalBersih_(u.tgl_mulai) <= hariIni && getTanggalBersih_(u.tgl_selesai) >= hariIni).map(u => String(u.nis).trim());
    const ketAbsen = readAll_(SHEET.KETERANGAN).filter(k => getTanggalBersih_(k.tanggal) === hariIni).map(k => String(k.nis).trim());

    const tatib = readAll_(SHEET.TATA_TERTIB).find(t => String(t.kategori).toUpperCase() === 'IBADAH' && String(t.jenis).toUpperCase() === 'PELANGGARAN');
    const pasalKode = tatib ? String(tatib.kode) : 'TT-02';
    const poinBolos = tatib ? -Math.abs(Number(tatib.poin) || 10) : -10;
    const sudahDivalidasi = readAll_(SHEET.POIN)
      .filter(r => getTanggalBersih_(r.tanggal) === hariIni && (String(r.pasal) === pasalKode || String(r.deskripsi || '').toLowerCase().includes('sholat berjamaah')))
      .map(r => String(r.nis).trim());

    const semuaSiswa = readAll_(SHEET.SISWA).filter(s => isAktifStatus_(s.status));
    const bolos = semuaSiswa.filter(s => {
      const nis = String(s.nis).trim();
      return !pklAktifMap[nis] &&
        hadirGerbang.includes(nis) &&
        !hadirSholat.includes(nis) &&
        !udzur.includes(nis) &&
        !ketAbsen.includes(nis) &&
        !sudahDivalidasi.includes(nis);
    }).map(s => ({ nis: s.nis, nama: s.nama, kelas: s.kelas }));

    return {
      ok: true,
      data: bolos,
      meta: {
        pasal_kode: pasalKode,
        poin_potong: poinBolos,
        sudah_divalidasi_hari_ini: new Set(sudahDivalidasi).size
      }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function validasiBolosSholat_(token, p) {
  try {
    const petugas = verifikasiToken_(token);
    if (!isAdminRole_(petugas.role)) return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Admin yang berhak validasi bolos sholat.' };
    const nisList = Array.isArray(p.nisList) ? [...new Set(p.nisList.map(n => String(n).trim()).filter(Boolean))] : [];
    if (!nisList.length) return { ok: false, message: 'Tidak ada siswa dipilih.' };

    let count = 0, skipped = 0;
    const hariIni = todayStr_();
    const tatib = readAll_(SHEET.TATA_TERTIB).find(t => String(t.kategori).toUpperCase() === 'IBADAH' && String(t.jenis).toUpperCase() === 'PELANGGARAN');
    const poinBolos = tatib ? -Math.abs(Number(tatib.poin) || 10) : -10;
    const pasalKode = tatib ? String(tatib.kode) : 'TT-02';

    const setting = getPengaturan_(null).data;
    const poinAwal = Number(setting.poin_awal) || 100;
    const poinAll = readAll_(SHEET.POIN).filter(isPoinSah_);
    const sudahSet = new Set(
      poinAll
        .filter(r => getTanggalBersih_(r.tanggal) === hariIni && (String(r.pasal) === pasalKode || String(r.deskripsi || '').toLowerCase().includes('sholat berjamaah')))
        .map(r => String(r.nis).trim())
    );
    const semuaSiswa = readAll_(SHEET.SISWA);

    nisList.forEach(nis => {
      if (sudahSet.has(nis)) { skipped++; return; }
      const siswa = semuaSiswa.find(s => String(s.nis).trim() === nis);
      if (!siswa) return;
      let saldo = poinAwal;
      poinAll.filter(r => String(r.nis).trim() === nis).forEach(r => { saldo += (Number(r.poin) || 0); });
      saldo += poinBolos;
      appendRow_(SHEET.POIN, {
        id_poin: makeId_('PON'), timestamp: nowStr_(), tanggal: hariIni,
        nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas,
        jenis: 'PELANGGARAN', pasal: pasalKode, deskripsi: 'Tidak mengikuti sholat berjamaah (validasi BK)',
        poin: poinBolos, saldo_setelah: saldo, petugas: petugas.nama, divalidasi: 'YA'
      }, ['tanggal', 'nis']);
      sudahSet.add(nis);
      count++;
    });
    const msg = count + ' siswa dipotong poinnya (' + poinBolos + ' per siswa).' + (skipped ? ' ' + skipped + ' siswa dilewati karena sudah divalidasi hari ini.' : '');
    return { ok: true, message: msg };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getLaporanOsisPending_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Kepsek / Super Admin yang berhak melihat antrean validasi OSIS.' };
    }
    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const poinAll = readAll_(SHEET.POIN);
    const saldoMap = {};
    poinAll.filter(isPoinSah_).forEach(r => {
      const nis = String(r.nis || '').trim();
      if (saldoMap[nis] === undefined) saldoMap[nis] = poinAwal;
      saldoMap[nis] += (Number(r.poin) || 0);
    });
    const pending = poinAll
      .filter(r => String(r.divalidasi || '').trim().toUpperCase() === 'MENUNGGU')
      .map(r => {
        const nis = String(r.nis || '').trim();
        const saldoSaatIni = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
        const poin = Number(r.poin) || 0;
        return {
          id_poin: String(r.id_poin || ''),
          timestamp: String(r.timestamp || ''),
          tanggal: getTanggalBersih_(r.tanggal),
          nis: nis,
          nama: String(r.nama || ''),
          kelas: String(r.kelas || ''),
          pasal: String(r.pasal || ''),
          deskripsi: String(r.deskripsi || ''),
          poin: poin,
          saldo_saat_ini: saldoSaatIni,
          estimasi_saldo: saldoSaatIni + poin,
          petugas: String(r.petugas || '')
        };
      })
      .sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    return { ok: true, data: pending };
  } catch (e) { return { ok: false, message: e.message }; }
}

function validasiLaporanOsis_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Kepsek / Super Admin yang berhak memvalidasi laporan OSIS.' };
    }
    const keputusan = String(p.keputusan || '').trim().toUpperCase();
    if (!['SETUJU', 'TOLAK'].includes(keputusan)) {
      return { ok: false, message: 'Keputusan validasi harus SETUJU atau TOLAK.' };
    }
    const ids = Array.isArray(p.ids) ? p.ids.map(x => String(x).trim()).filter(Boolean)
      : (p.id_poin ? [String(p.id_poin).trim()] : []);
    if (!ids.length) return { ok: false, message: 'Tidak ada laporan yang dipilih.' };
    const catatanBk = String(p.catatan_bk || '').trim();

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.POIN);
    const headers = ensureHeaders_(sh, SHEET.POIN).map(h => String(h).trim().toLowerCase());
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Data poin kosong.' };

    const iId = headers.indexOf('id_poin');
    const iNis = headers.indexOf('nis');
    const iPoin = headers.indexOf('poin');
    const iSaldo = headers.indexOf('saldo_setelah');
    const iPetugas = headers.indexOf('petugas');
    const iDesk = headers.indexOf('deskripsi');
    const iValid = headers.indexOf('divalidasi');

    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const saldoMap = {};
    readAll_(SHEET.POIN).filter(isPoinSah_).forEach(r => {
      const n = String(r.nis || '').trim();
      if (saldoMap[n] === undefined) saldoMap[n] = poinAwal;
      saldoMap[n] += (Number(r.poin) || 0);
    });

    const iNama = headers.indexOf('nama');
    const iKelas = headers.indexOf('kelas');
    const iPasal = headers.indexOf('pasal');
    const targetSet = new Set(ids);
    const zonaAlertQueue = [];
    let diproses = 0, dilewati = 0;
    for (let i = 1; i < d.length; i++) {
      const idRow = String(d[i][iId !== -1 ? iId : 0] || '').trim();
      if (!targetSet.has(idRow)) continue;
      const curValid = String(d[i][iValid] || '').trim().toUpperCase();
      if (curValid !== 'MENUNGGU') { dilewati++; continue; }

      const nis = String(d[i][iNis] || '').trim();
      const poinVal = Number(d[i][iPoin]) || 0;
      const origPet = String(d[i][iPetugas] || '').trim();
      const origDesk = String(d[i][iDesk] || '').trim();

      if (keputusan === 'SETUJU') {
        const curSaldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
        const newSaldo = curSaldo + poinVal;
        saldoMap[nis] = newSaldo;
        if (iSaldo !== -1) d[i][iSaldo] = newSaldo;
        if (iValid !== -1) d[i][iValid] = 'YA';
        if (iPetugas !== -1) d[i][iPetugas] = origPet ? `${origPet} [✓ ${sesi.nama}]` : sesi.nama;
        if (catatanBk && iDesk !== -1) d[i][iDesk] = origDesk ? `${origDesk} (Catatan BK: ${catatanBk})` : catatanBk;
        if (newSaldo < curSaldo) {
          zonaAlertQueue.push({
            siswa: { nis: nis, nama: iNama !== -1 ? d[i][iNama] : nis, kelas: iKelas !== -1 ? d[i][iKelas] : '-' },
            saldoSebelum: curSaldo,
            saldoSesudah: newSaldo,
            pasal: iPasal !== -1 ? String(d[i][iPasal] || '') : '',
            deskripsi: origDesk,
            petugas: (origPet ? origPet + ' ✓ ' : '') + sesi.nama
          });
        }
      } else {
        if (iValid !== -1) d[i][iValid] = 'DITOLAK';
        if (iPetugas !== -1) d[i][iPetugas] = origPet ? `${origPet} [✗ ${sesi.nama}]` : sesi.nama;
        if (catatanBk && iDesk !== -1) d[i][iDesk] = origDesk ? `${origDesk} [Ditolak: ${catatanBk}]` : `[Ditolak: ${catatanBk}]`;
      }
      sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
      diproses++;
    }

    if (zonaAlertQueue.length > 0) {
      zonaAlertQueue.forEach(item => {
        notifTelegramZonaPoin_(setting, item.siswa, item.saldoSebelum, item.saldoSesudah, item.pasal, item.deskripsi, item.petugas);
      });
    }

    if (diproses > 0) {
      catatAudit_({
        id_guru: sesi.id_guru,
        nama_guru: sesi.nama,
        aksi: keputusan === 'SETUJU' ? 'VALIDASI_OSIS_SETUJU' : 'VALIDASI_OSIS_TOLAK',
        modul: 'disiplin',
        detail: `${diproses} laporan ${keputusan === 'SETUJU' ? 'disetujui' : 'ditolak'}${catatanBk ? ' (' + catatanBk + ')' : ''}`
      });
    }
    const label = keputusan === 'SETUJU' ? 'disetujui dan memotong poin siswa' : 'ditolak (poin tidak dipotong)';
    return {
      ok: true,
      message: `${diproses} laporan OSIS berhasil ${label}.` + (dilewati ? ` (${dilewati} sudah divalidasi sebelumnya.)` : ''),
      data: { diproses, dilewati }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function batalkanPoinDispensasi_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (isOsisOnly_(sesi.role)) {
      return { ok: false, message: 'Petugas OSIS tidak berhak membatalkan potongan poin.' };
    }
    const bolehSemua = isAdminRole_(sesi.role);
    const rolesArr = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim());
    const kelasAmpu = bolehSemua ? [] : (rolesArr.includes('WALI_KELAS') ? getKelasAmpu_(sesi) : []);
    if (!bolehSemua && !kelasAmpu.length) {
      return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Kepsek / Admin / Wali Kelas binaan yang berhak memberikan dispensasi.' };
    }

    const idPoin = String(p.id_poin || '').trim();
    const alasan = String(p.alasan || '').trim();
    if (!idPoin) return { ok: false, message: 'ID poin tidak valid.' };

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.POIN);
    const headers = ensureHeaders_(sh, SHEET.POIN).map(h => String(h).trim().toLowerCase());
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Data poin kosong.' };

    const iId = headers.indexOf('id_poin');
    const iNama = headers.indexOf('nama');
    const iNis = headers.indexOf('nis');
    const iKelas = headers.indexOf('kelas');
    const iDesk = headers.indexOf('deskripsi');
    const iPoin = headers.indexOf('poin');
    const iValid = headers.indexOf('divalidasi');

    for (let i = 1; i < d.length; i++) {
      const rowId = String(d[i][iId !== -1 ? iId : 0] || '').trim();
      if (rowId !== idPoin) continue;
      const kelasRow = String(d[i][iKelas] || '').trim();
      if (!bolehSemua && !kelasAmpu.includes(kelasRow)) {
        return { ok: false, message: 'Anda hanya dapat memberi dispensasi untuk siswa di kelas ' + kelasAmpu.join(', ') + '.' };
      }
      const curValid = String(d[i][iValid] || '').trim().toUpperCase();
      if (curValid === 'DITOLAK') {
        return { ok: false, message: 'Catatan poin ini sudah dibatalkan sebelumnya.' };
      }
      if (iValid !== -1) d[i][iValid] = 'DITOLAK';
      const origDesk = String(d[i][iDesk] || '').trim();
      const note = `[Dispensasi oleh ${sesi.nama}${alasan ? ': ' + alasan : ''}]`;
      if (iDesk !== -1) d[i][iDesk] = origDesk ? `${origDesk} ${note}` : note;
      sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);

      catatAudit_({
        id_guru: sesi.id_guru,
        nama_guru: sesi.nama,
        aksi: 'BATAL_POIN_DISPENSA',
        modul: 'disiplin',
        detail: `${d[i][iNama]} (${d[i][iNis]}) poin ${d[i][iPoin]} dibatalkan${alasan ? ' — ' + alasan : ''}`
      });
      return { ok: true, message: 'Dispensasi berhasil! Potongan poin dibatalkan dan saldo siswa otomatis dipulihkan.' };
    }
    return { ok: false, message: 'Catatan poin tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- LAPORAN ---
function getLaporan_(token, p) {
  try {
    verifikasiToken_(token);
    const jenis = String(p.jenis || '').toLowerCase();
    const dari = String(p.dari || '').trim();
    const sampai = String(p.sampai || '').trim();
    const kelas = String(p.kelas || '').trim();

    let rawData = [];
    if (jenis === 'gerbang') rawData = readAll_(SHEET.GERBANG);
    else if (jenis === 'sholat') rawData = readAll_(SHEET.SHOLAT);
    else if (jenis === 'poin') rawData = readAll_(SHEET.POIN).filter(isPoinSah_);
    else if (jenis === 'guru') {
      const guruMap = {};
      readAll_(SHEET.GURU).forEach(g => guruMap[String(g.id_guru).trim()] = g.nama);
      rawData = readAll_(SHEET.REKAP_GURU).map(r => {
        r.nama_guru = guruMap[String(r.id_guru).trim()] || r.id_guru;
        r.jam_masuk = (r.jam_masuk && r.jam_masuk !== '-') ? formatJamSheet(r.jam_masuk, String(r.jam_masuk)) : '-';
        r.jam_pulang = (r.jam_pulang && r.jam_pulang !== '-') ? formatJamSheet(r.jam_pulang, String(r.jam_pulang)) : '-';
        return r;
      });
    }
    else if (jenis === 'siswa') rawData = readAll_(SHEET.SISWA);
    else if (jenis === 'keterangan') rawData = readAll_(SHEET.KETERANGAN);
    else if (jenis === 'rekap_siswa') {
      rawData = readAll_(SHEET.REKAP_SISWA).map(r => {
        r.jam_masuk = (r.jam_masuk && r.jam_masuk !== '-') ? formatJamSheet(r.jam_masuk, String(r.jam_masuk)) : '-';
        r.jam_pulang = (r.jam_pulang && r.jam_pulang !== '-') ? formatJamSheet(r.jam_pulang, String(r.jam_pulang)) : '-';
        return r;
      });
    }

    let data = rawData.map(r => {
      r.tanggal = getTanggalBersih_(r.tanggal);
      return r;
    });

    if (dari && sampai && jenis !== 'siswa') data = data.filter(r => r.tanggal >= dari && r.tanggal <= sampai);
    if (kelas) data = data.filter(r => String(r.kelas) === kelas);
    return { ok: true, data: data, ringkasan: {} };
  } catch (e) { return { ok: false, message: e.message }; }
}

// --- DASHBOARD ---
function getDashboardSummary_(token) {
  try {
    verifikasiToken_(token);
    const hariIni = todayStr_();
    const bulanIni = hariIni.slice(0, 7);
    const setting = getPengaturan_(null).data || {};

    const poinAwal = Number(setting.poin_awal) || 100;
    const zKuning = Number(setting.zona_kuning_min) || 51;
    const zOranye = Number(setting.zona_oranye_min) || 26;
    const zMerah = Number(setting.zona_merah_min) || 1;

    const jamMasukAturan = formatJamSheet(setting.jam_masuk, '07:00');
    const toleransi = Number(setting.toleransi_menit) || 0;
    const jmParts = jamMasukAturan.split(':').map(Number);
    const batasMasukMenit = ((jmParts[0] || 7) * 60) + (jmParts[1] || 0) + toleransi;

    const siswa = readAll_(SHEET.SISWA).filter(s => isAktifStatus_(s.status));
    const guruAktif = readAll_(SHEET.GURU).filter(g => isAktifStatus_(g.status));
    const kelasList = readAll_(SHEET.KELAS);

    const siswaMap = {};
    let siswaPunyaRfid = 0;
    const siswaPerKelas = {};
    siswa.forEach(s => {
      const nis = String(s.nis || '').trim();
      siswaMap[nis] = s;
      if (String(s.uid_rfid || '').trim()) siswaPunyaRfid++;
      const k = String(s.kelas || '-').trim();
      siswaPerKelas[k] = (siswaPerKelas[k] || 0) + 1;
    });

    const gerbangHariIni = readAll_(SHEET.GERBANG).filter(r => getTanggalBersih_(r.tanggal) === hariIni && String(r.sesi).toUpperCase() === 'PAGI');
    const sholatHariIni = readAll_(SHEET.SHOLAT).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
    const udzurAktifList = readAll_(SHEET.UDZUR).filter(u => getTanggalBersih_(u.tgl_mulai) <= hariIni && getTanggalBersih_(u.tgl_selesai) >= hariIni);
    const ketHariIni = readAll_(SHEET.KETERANGAN).filter(r => getTanggalBersih_(r.tanggal) === hariIni);

    // Gerbang & Ketepatan Siswa
    const hadirSet = {};
    const tepat = {};
    const telat = {};
    const siswaTerlambat = [];
    gerbangHariIni.forEach(r => {
      const nis = String(r.nis || '').trim();
      if (!siswaMap[nis]) return;
      hadirSet[nis] = true;
      const st = String(r.status || '').toUpperCase();
      if (st === 'TEPAT_WAKTU' || st === 'HADIR' || st === 'HADIR_PKL') {
        tepat[nis] = true;
      } else if (st === 'TERLAMBAT') {
        if (!telat[nis]) {
          telat[nis] = true;
          siswaTerlambat.push({
            nis: nis,
            nama: r.nama || siswaMap[nis].nama,
            kelas: r.kelas || siswaMap[nis].kelas,
            jam: formatJamSheet(r.jam || r.timestamp, '-'),
            no_hp_ortu: getNoHpOrtu_(siswaMap[nis])
          });
        }
      }
    });
    siswaTerlambat.sort((a, b) => String(b.jam).localeCompare(String(a.jam)));

    // Keterangan Absen Hari Ini (Izin / Sakit / Alpa) — deduplikasi per NIS
    const ketLatestMap = {};
    ketHariIni.forEach(r => {
      const nis = String(r.nis || '').trim();
      if (!siswaMap[nis]) return;
      const st = String(r.status || '').toUpperCase();
      ketLatestMap[nis] = {
        nis: nis,
        nama: r.nama || siswaMap[nis].nama,
        kelas: r.kelas || siswaMap[nis].kelas,
        status: st,
        keterangan: r.keterangan || '-',
        no_hp_ortu: getNoHpOrtu_(siswaMap[nis])
      };
    });
    const ketMap = {};
    const keteranganList = [];
    let jmlIzin = 0, jmlSakit = 0, jmlAlpa = 0, ketBelumTap = 0;
    Object.keys(ketLatestMap).forEach(nis => {
      const item = ketLatestMap[nis];
      ketMap[nis] = item.status;
      keteranganList.push(item);
      if (!hadirSet[nis]) {
        ketBelumTap++;
        if (item.status === 'IZIN') jmlIzin++;
        else if (item.status === 'SAKIT') jmlSakit++;
        else if (item.status === 'ALPA') jmlAlpa++;
      }
    });
    const hadirCount = Object.keys(hadirSet).length;
    const belumHadirCount = Math.max(0, siswa.length - hadirCount - ketBelumTap);

    // Sholat Unik & Udzur
    const sholatUnikSet = new Set();
    const udzurSet = new Set();
    udzurAktifList.forEach(u => {
      const nis = String(u.nis || '').trim();
      if (siswaMap[nis]) udzurSet.add(nis);
    });

    const kelasSholatUnik = {};
    const kelasSholatScan = {};
    sholatHariIni.forEach(r => {
      const nis = String(r.nis || '').trim();
      if (!siswaMap[nis]) return;
      sholatUnikSet.add(nis);
      const k = String(r.kelas || siswaMap[nis].kelas || '-').trim();
      if (!kelasSholatUnik[k]) kelasSholatUnik[k] = new Set();
      kelasSholatUnik[k].add(nis);
      kelasSholatScan[k] = (kelasSholatScan[k] || 0) + 1;
    });

    const semuaKelasSet = new Set(Object.keys(siswaPerKelas));
    kelasList.forEach(k => { if (k.nama_kelas) semuaKelasSet.add(String(k.nama_kelas).trim()); });
    const raporKelas = Array.from(semuaKelasSet).filter(k => (siswaPerKelas[k] || 0) > 0).map(k => {
      const tot = siswaPerKelas[k] || 0;
      const unik = kelasSholatUnik[k] ? kelasSholatUnik[k].size : 0;
      const scan = kelasSholatScan[k] || 0;
      const persen = tot > 0 ? Math.min(100, Math.round((unik / tot) * 100)) : 0;
      return { kelas: k, unik: unik, total_siswa: tot, jumlah: scan, persen: persen };
    }).sort((a, b) => b.persen - a.persen || b.unik - a.unik || a.kelas.localeCompare(b.kelas));

    // Zonasi Poin & Siswa Prioritas Pembinaan
    const poinRows = readAll_(SHEET.POIN).filter(isPoinSah_);
    const saldo = {};
    siswa.forEach(s => { saldo[String(s.nis).trim()] = poinAwal; });
    poinRows.forEach(p => {
      const nis = String(p.nis || '').trim();
      if (saldo[nis] !== undefined) saldo[nis] += (Number(p.poin) || 0);
    });

    const zonasi = { hijau: 0, kuning: 0, oranye: 0, merah: 0, kritis: 0 };
    const prioritasList = [];
    siswa.forEach(s => {
      const nis = String(s.nis).trim();
      const v = saldo[nis];
      let zKode = 'Hijau', zCls = 'hijau';
      if (v >= (zKuning + 25)) {
        zonasi.hijau++;
      } else if (v >= zKuning) {
        zonasi.kuning++; zKode = 'Kuning'; zCls = 'kuning';
      } else if (v >= zOranye) {
        zonasi.oranye++; zKode = 'Oranye'; zCls = 'oranye';
      } else if (v >= zMerah && v > 0) {
        zonasi.merah++; zKode = 'Merah'; zCls = 'merah';
      } else {
        zonasi.kritis++; zKode = 'Kritis'; zCls = 'kritis';
      }
      if (zCls !== 'hijau') {
        prioritasList.push({
          nis: nis,
          nama: s.nama,
          kelas: s.kelas,
          saldo: v,
          zona: zKode,
          zona_cls: zCls,
          no_hp_ortu: getNoHpOrtu_(s)
        });
      }
    });
    prioritasList.sort((a, b) => a.saldo - b.saldo || String(a.nama).localeCompare(String(b.nama)));

    // Top 5 Pelanggaran Bulan Ini (kecualikan SALDO_AWAL & tampilkan deskripsi tata tertib)
    const tatibDescMap = {};
    readAll_(SHEET.TATA_TERTIB).forEach(t => {
      const kd = String(t.kode || '').trim().toUpperCase();
      if (kd) tatibDescMap[kd] = String(t.deskripsi || '').trim();
    });
    const pelanggaran = poinRows.filter(r =>
      String(r.jenis).toUpperCase() === 'PELANGGARAN' &&
      String(r.pasal || '').trim().toUpperCase() !== 'SALDO_AWAL' &&
      getTanggalBersih_(r.tanggal).slice(0, 7) === bulanIni
    );
    const hitungPasal = {};
    pelanggaran.forEach(r => {
      const kd = String(r.pasal || '-').trim().toUpperCase();
      hitungPasal[kd] = (hitungPasal[kd] || 0) + 1;
    });
    const topPelanggaran = Object.keys(hitungPasal)
      .map(k => ({ pasal: k, deskripsi: tatibDescMap[k] || k, jumlah: hitungPasal[k] }))
      .sort((a, b) => b.jumlah - a.jumlah)
      .slice(0, 5);

    // Kehadiran Guru & Staf Hari Ini
    const guruMap = {};
    let guruPunyaRfid = 0;
    guruAktif.forEach(g => {
      const id = String(g.id_guru || '').trim();
      guruMap[id] = g;
      if (String(g.uid_rfid || '').trim()) guruPunyaRfid++;
    });

    const rekapGuruHariIni = readAll_(SHEET.REKAP_GURU).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
    const guruLogHariIni = readAll_(SHEET.GURU_HADIR).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
    const guruTapMap = {};

    rekapGuruHariIni.forEach(r => {
      const id = String(r.id_guru || '').trim();
      if (!guruMap[id]) return;
      const jm = (r.jam_masuk && r.jam_masuk !== '-') ? formatJamSheet(r.jam_masuk, '') : '';
      const jp = (r.jam_pulang && r.jam_pulang !== '-') ? formatJamSheet(r.jam_pulang, '') : '';
      if (jm) guruTapMap[id] = { jam_masuk: jm, jam_pulang: jp || '-' };
    });

    // Fallback bila PRESENSI_GURU ada tapi belum masuk REKAP_GURU
    guruLogHariIni.forEach(r => {
      const id = String(r.id_guru || '').trim();
      if (!guruMap[id]) return;
      const jm = formatJamSheet(r.jam || r.timestamp, '');
      if (!jm) return;
      if (!guruTapMap[id]) guruTapMap[id] = { jam_masuk: jm, jam_pulang: '-' };
      else if (jm < guruTapMap[id].jam_masuk) guruTapMap[id].jam_masuk = jm;
      else if (jm > guruTapMap[id].jam_masuk && guruTapMap[id].jam_pulang === '-') guruTapMap[id].jam_pulang = jm;
    });

    let guruTepat = 0, guruTelat = 0, guruPulang = 0;
    const guruHadirList = [];
    const guruBelumAbsen = [];

    guruAktif.forEach(g => {
      const id = String(g.id_guru || '').trim();
      const tap = guruTapMap[id];
      if (!tap) {
        guruBelumAbsen.push({
          id_guru: id,
          nama: g.nama,
          role: String(g.role || '-').replace(/,/g, ' · '),
          no_hp: String(g.no_hp || '-')
        });
      } else {
        const parts = tap.jam_masuk.split(':').map(Number);
        const mIn = (parts[0] * 60) + (parts[1] || 0);
        const telatMnt = mIn > batasMasukMenit ? (mIn - batasMasukMenit) : 0;
        if (telatMnt > 0) guruTelat++; else guruTepat++;
        if (tap.jam_pulang && tap.jam_pulang !== '-') guruPulang++;
        guruHadirList.push({
          id_guru: id,
          nama: g.nama,
          role: String(g.role || '-').replace(/,/g, ' · '),
          jam_masuk: tap.jam_masuk,
          jam_pulang: tap.jam_pulang || '-',
          telat_menit: telatMnt
        });
      }
    });
    guruHadirList.sort((a, b) => b.telat_menit - a.telat_menit || String(b.jam_masuk).localeCompare(String(a.jam_masuk)));
    guruBelumAbsen.sort((a, b) => String(a.nama).localeCompare(String(b.nama)));

    const infoBox = {
      total_siswa: siswa.length,
      hadir_gerbang: hadirCount,
      tepat_waktu: Object.keys(tepat).length,
      terlambat: Object.keys(telat).length,
      partisipasi_sholat: siswa.length ? Math.min(100, Math.round((sholatUnikSet.size / siswa.length) * 100)) : 0,
      sholat_unik: sholatUnikSet.size,
      sholat_scan: sholatHariIni.length,
      udzur_aktif: udzurSet.size,
      zona_merah: zonasi.merah + zonasi.kritis,
      zona_perhatian: zonasi.kuning + zonasi.oranye + zonasi.merah + zonasi.kritis,
      siswa_punya_rfid: siswaPunyaRfid,
      siswa_tanpa_rfid: Math.max(0, siswa.length - siswaPunyaRfid),
      guru_tanpa_rfid: Math.max(0, guruAktif.length - guruPunyaRfid)
    };

    const ketepatan = {
      tepat_waktu: Object.keys(tepat).length,
      terlambat: Object.keys(telat).length,
      izin_sakit_alpa: ketBelumTap,
      belum_hadir: belumHadirCount,
      tidak_hadir: Math.max(0, siswa.length - hadirCount)
    };

    return {
      ok: true,
      data: {
        info_box: infoBox,
        top_pelanggaran: topPelanggaran,
        zonasi: zonasi,
        ketepatan: ketepatan,
        rapor_kelas: raporKelas,
        guru_ringkasan: {
          total: guruAktif.length,
          hadir: guruHadirList.length,
          tepat_waktu: guruTepat,
          terlambat: guruTelat,
          pulang: guruPulang,
          belum_absen: guruBelumAbsen.length,
          batas_masuk: String(Math.floor(batasMasukMenit / 60)).padStart(2, '0') + ':' + String(batasMasukMenit % 60).padStart(2, '0')
        },
        guru_belum_absen: guruBelumAbsen,
        guru_hadir_list: guruHadirList,
        siswa_zona_prioritas: prioritasList.slice(0, 15),
        siswa_terlambat: siswaTerlambat.slice(0, 25),
        keterangan_hari_ini: {
          izin: jmlIzin,
          sakit: jmlSakit,
          alpa: jmlAlpa,
          total: keteranganList.length,
          list: keteranganList
        },
        updated_at: nowStr_()
      }
    };
  } catch (err) { return { ok: false, message: err.message }; }
}

// --- SISWA & KELAS ---
function getMasterSiswa_(token, p) { try { verifikasiToken_(token); return { ok: true, data: readAll_(SHEET.SISWA) }; } catch (err) { return { ok: false, message: err.message }; } }
function tambahSiswa_(token, p) {
  try {
    verifikasiToken_(token);
    const nis = String(p.nis || '').trim();
    const nama = String(p.nama || '').trim();
    const kelas = String(p.kelas || '').trim();
    if (!nis || !nama || !kelas) return { ok: false, message: 'NIS, Nama, dan Kelas wajib diisi.' };
    if (readAll_(SHEET.SISWA).some(s => String(s.nis).trim() === nis)) {
      return { ok: false, message: 'NIS "' + nis + '" sudah terdaftar.' };
    }
    if (p.no_hp_ortu) {
      const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
      const sh = getOrCreateSheet_(ss, SHEET.SISWA);
      ensureColumn_(sh, SHEET.SISWA, 'no_hp_ortu');
    }
    appendRow_(SHEET.SISWA, Object.assign({}, p, { nis: nis, nama: nama, kelas: kelas, no_hp_ortu: String(p.no_hp_ortu || '').trim() }), ['nis', 'uid_rfid', 'no_hp_ortu']);
    return { ok: true, message: 'Siswa ditambahkan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function editSiswa_(token, p) {
  try {
    verifikasiToken_(token);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.SISWA);
    if (p.no_hp_ortu !== undefined && String(p.no_hp_ortu).trim() !== '') {
      ensureColumn_(sh, SHEET.SISWA, 'no_hp_ortu');
    }
    const headers = ensureHeaders_(sh, SHEET.SISWA).map(h => String(h).trim().toLowerCase());
    const d = sh.getDataRange().getValues();
    const iNis = headers.indexOf('nis');
    const iNama = headers.indexOf('nama');
    const iKelas = headers.indexOf('kelas');
    const iJk = headers.indexOf('jk');
    const iStatus = headers.indexOf('status');
    const iCatatan = headers.indexOf('catatan');
    const iWa = headers.indexOf('no_hp_ortu');
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iNis !== -1 ? iNis : 0]).trim() === String(p.nis).trim()) {
        while (d[i].length < headers.length) d[i].push('');
        if (iNama !== -1) d[i][iNama] = p.nama;
        if (iKelas !== -1) d[i][iKelas] = p.kelas;
        if (iJk !== -1) d[i][iJk] = p.jk;
        if (iStatus !== -1) d[i][iStatus] = p.status;
        if (iCatatan !== -1 && p.catatan !== undefined) d[i][iCatatan] = p.catatan;
        if (iWa !== -1 && p.no_hp_ortu !== undefined) {
          sh.getRange(i + 1, iWa + 1).setNumberFormat('@');
          d[i][iWa] = String(p.no_hp_ortu || '').trim();
        }
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        break;
      }
    }
    return { ok: true, message: 'Siswa diperbarui.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function simpanNoWaOrtu_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const roles = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim());
    const boleh = ['SUPER_ADMIN', 'GURU_BK', 'WAKA_KESISWAAN', 'WALI_KELAS', 'KEPSEK'].some(r => roles.includes(r));
    if (!boleh) return { ok: false, message: 'Tidak punya akses mengubah nomor WA orang tua.' };
    const nis = String(p.nis || '').trim();
    const noWa = String(p.no_hp_ortu || '').trim();
    if (!nis) return { ok: false, message: 'NIS wajib diisi.' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.SISWA);
    const colInfo = ensureColumn_(sh, SHEET.SISWA, 'no_hp_ortu');
    const headers = colInfo.headers.map(h => String(h).trim().toLowerCase());
    const iNis = headers.indexOf('nis');
    const iWa = colInfo.idx;
    const d = sh.getDataRange().getValues();
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iNis !== -1 ? iNis : 0]).trim() === nis) {
        sh.getRange(i + 1, iWa + 1).setNumberFormat('@').setValue(noWa);
        return { ok: true, message: 'Nomor WA orang tua tersimpan.', data: { nis: nis, no_hp_ortu: noWa } };
      }
    }
    return { ok: false, message: 'Siswa dengan NIS ' + nis + ' tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function hapusSiswa_(token, p) {
  try {
    verifikasiToken_(token);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.SISWA);
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Siswa tidak ditemukan.' };
    const headers = ensureHeaders_(sh, SHEET.SISWA).map(h => String(h).trim().toLowerCase());
    const iNis = headers.indexOf('nis');
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iNis !== -1 ? iNis : 0]).trim() === String(p.nis || '').trim()) {
        sh.deleteRow(i + 1);
        return { ok: true, message: 'Siswa dihapus.' };
      }
    }
    return { ok: false, message: 'Siswa tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function getSiswaTanpaRfid_(token) {
  try {
    verifikasiToken_(token);
    return {
      ok: true,
      data: readAll_(SHEET.SISWA).filter(s => isAktifStatus_(s.status) && !String(s.uid_rfid || '').trim())
    };
  } catch (e) { return { ok: false, message: e.message }; }
}
function daftarRfid_(token, p) {
  try {
    verifikasiToken_(token);
    const nis = String(p.nis || '').trim();
    const uid = normalisasiUid_(p.uid_rfid);
    if (!nis || !uid) return { ok: false, message: 'NIS dan UID RFID wajib diisi.' };

    const dupeSiswa = readAll_(SHEET.SISWA).find(s => String(s.nis).trim() !== nis && normalisasiUid_(s.uid_rfid) === uid);
    if (dupeSiswa) return { ok: false, message: 'Kartu RFID ini sudah terdaftar atas nama siswa ' + dupeSiswa.nama + ' (' + dupeSiswa.nis + ').' };
    const dupeGuru = readAll_(SHEET.GURU).find(g => normalisasiUid_(g.uid_rfid) === uid);
    if (dupeGuru) return { ok: false, message: 'Kartu RFID ini sudah terdaftar atas nama guru ' + dupeGuru.nama + ' (' + dupeGuru.id_guru + ').' };

    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.SISWA);
    const d = sh.getDataRange().getValues();
    const headers = ensureHeaders_(sh, SHEET.SISWA).map(h => String(h).trim().toLowerCase());
    const iNis = headers.indexOf('nis');
    const idxUid = headers.indexOf('uid_rfid');
    if (idxUid === -1) return { ok: false, message: 'Kolom uid_rfid tidak ditemukan.' };
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iNis !== -1 ? iNis : 0]).trim() === nis) {
        d[i][idxUid] = uid;
        sh.getRange(i + 1, idxUid + 1).setNumberFormat('@');
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        return { ok: true, message: 'Kartu didaftarkan.' };
      }
    }
    return { ok: false, message: 'Siswa tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function getMasterKelas_(token) { try { verifikasiToken_(token); return { ok: true, data: readAll_(SHEET.KELAS) }; } catch (err) { return { ok: false, message: err.message }; } }
function tambahKelas_(token, p) {
  try {
    verifikasiToken_(token);
    const idKelas = String(p.id_kelas || '').trim();
    const namaKelas = String(p.nama_kelas || '').trim();
    if (!idKelas || !namaKelas) return { ok: false, message: 'ID Kelas dan Nama Kelas wajib diisi.' };
    if (readAll_(SHEET.KELAS).some(k => String(k.id_kelas).trim() === idKelas)) {
      return { ok: false, message: 'ID Kelas "' + idKelas + '" sudah terdaftar.' };
    }
    appendRow_(SHEET.KELAS, { id_kelas: idKelas, nama_kelas: namaKelas, tingkat: p.tingkat, jurusan: p.jurusan, wali_kelas: p.wali_kelas, status: 'AKTIF' });
    return { ok: true, message: 'Kelas ditambahkan.' };
  } catch (err) { return { ok: false, message: err.message }; }
}
function editKelas_(token, p) {
  try {
    verifikasiToken_(token);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.KELAS);
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Data kelas kosong.' };
    const headers = ensureHeaders_(sh, SHEET.KELAS).map(h => String(h).trim().toLowerCase());
    const iId = headers.indexOf('id_kelas');
    const iNama = headers.indexOf('nama_kelas');
    const iTingkat = headers.indexOf('tingkat');
    const iJurusan = headers.indexOf('jurusan');
    const iWali = headers.indexOf('wali_kelas');
    const targetId = String(p.id_kelas || '').trim();
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iId !== -1 ? iId : 0]).trim() === targetId) {
        if (iNama !== -1) d[i][iNama] = p.nama_kelas;
        if (iTingkat !== -1) d[i][iTingkat] = p.tingkat;
        if (iJurusan !== -1) d[i][iJurusan] = p.jurusan;
        if (iWali !== -1) d[i][iWali] = p.wali_kelas;
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        return { ok: true, message: 'Kelas diperbarui.' };
      }
    }
    return { ok: false, message: 'ID Kelas tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function hapusKelas_(token, p) {
  try {
    verifikasiToken_(token);
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.KELAS);
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Kelas tidak ditemukan.' };
    const headers = ensureHeaders_(sh, SHEET.KELAS).map(h => String(h).trim().toLowerCase());
    const iId = headers.indexOf('id_kelas');
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iId !== -1 ? iId : 0]).trim() === String(p.id_kelas || '').trim()) {
        sh.deleteRow(i + 1);
        return { ok: true, message: 'Kelas dihapus.' };
      }
    }
    return { ok: false, message: 'Kelas tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function getSiswaPerKelas_(token, p) {
  try {
    verifikasiToken_(token);
    return { ok: true, data: readAll_(SHEET.SISWA).filter(s => String(s.kelas).trim() === String(p.kelas || '').trim() && isAktifStatus_(s.status)) };
  } catch (err) { return { ok: false, message: err.message }; }
}
function prosesNaikKelas_(token, p) {
  try {
    verifikasiToken_(token);
    const nisList = Array.isArray(p.nisList) ? p.nisList : [];
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.SISWA);
    const data = sh.getDataRange().getValues();
    const headers = ensureHeaders_(sh, SHEET.SISWA).map(h => String(h).trim().toLowerCase());
    const idxNis = headers.indexOf('nis');
    const idxKelas = headers.indexOf('kelas');
    if (idxKelas === -1) return { ok: false, message: 'Kolom kelas tidak ditemukan.' };
    let count = 0;
    nisList.forEach(nis => {
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][idxNis !== -1 ? idxNis : 0]).trim() === String(nis).trim()) {
          data[i][idxKelas] = p.kelasTujuan;
          sh.getRange(i + 1, 1, 1, headers.length).setValues([data[i]]);
          count++;
          break;
        }
      }
    });
    return { ok: true, message: count + ' siswa berhasil dinaikkan ke ' + p.kelasTujuan };
  } catch (err) { return { ok: false, message: err.message }; }
}
function prosesLulus_(token, p) {
  try {
    verifikasiToken_(token);
    const nisList = Array.isArray(p.nisList) ? p.nisList : [];
    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.SISWA);
    const data = sh.getDataRange().getValues();
    const headers = ensureHeaders_(sh, SHEET.SISWA).map(h => String(h).trim().toLowerCase());
    const idxNis = headers.indexOf('nis');
    const idxStatus = headers.indexOf('status');
    if (idxStatus === -1) return { ok: false, message: 'Kolom status tidak ditemukan.' };
    let count = 0;
    nisList.forEach(nis => {
      for (let i = 1; i < data.length; i++) {
        if (String(data[i][idxNis !== -1 ? idxNis : 0]).trim() === String(nis).trim()) {
          data[i][idxStatus] = 'LULUS';
          sh.getRange(i + 1, 1, 1, headers.length).setValues([data[i]]);
          count++;
          break;
        }
      }
    });
    return { ok: true, message: count + ' siswa berhasil diluluskan.' };
  } catch (err) { return { ok: false, message: err.message }; }
}
function getTataTertib_(token) {
  try {
    const sesi = verifikasiToken_(token);
    let rows = readAll_(SHEET.TATA_TERTIB);
    if (isOsisOnly_(sesi.role)) {
      rows = rows.filter(t => String(t.jenis || '').trim().toUpperCase() === 'PELANGGARAN' && String(t.aktif || 'YA').trim().toUpperCase() === 'YA');
    }
    return { ok: true, data: rows };
  } catch (err) { return { ok: false, message: err.message }; }
}
function tambahTataTertib_(token, p) {
  try {
    verifikasiToken_(token);
    const kode = String(p.kode || '').trim().toUpperCase();
    if (!kode || !String(p.deskripsi || '').trim()) return { ok: false, message: 'Kode dan deskripsi wajib diisi.' };
    const existing = readAll_(SHEET.TATA_TERTIB).find(t => String(t.kode).trim().toUpperCase() === kode);
    if (existing) return { ok: false, message: 'Kode tata tertib "' + kode + '" sudah ada.' };
    const aktifVal = String(p.aktif || 'YA').trim().toUpperCase();
    const obj = {
      kode: kode,
      kategori: String(p.kategori || '').trim().toUpperCase(),
      deskripsi: String(p.deskripsi || '').trim(),
      poin: Math.abs(Number(p.poin) || 0),
      jenis: String(p.jenis || 'PELANGGARAN').trim().toUpperCase() === 'PRESTASI' ? 'PRESTASI' : 'PELANGGARAN',
      aktif: (aktifVal === 'TIDAK' || aktifVal === 'NONAKTIF') ? 'TIDAK' : 'YA'
    };
    appendRow_(SHEET.TATA_TERTIB, obj);
    return { ok: true, message: 'Tatib ditambahkan.' };
  } catch (err) { return { ok: false, message: err.message }; }
}
function editTataTertib_(token, p) {
  try {
    verifikasiToken_(token);
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.TATA_TERTIB);
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, message: 'Data kosong.' };
    const headers = ensureHeaders_(sh, SHEET.TATA_TERTIB).map(h => String(h).trim().toLowerCase());
    const iKode = headers.indexOf('kode');
    const iKat = headers.indexOf('kategori');
    const iDesk = headers.indexOf('deskripsi');
    const iPoin = headers.indexOf('poin');
    const iJenis = headers.indexOf('jenis');
    const iAktif = headers.indexOf('aktif');
    const targetKode = String(p.kode || '').trim().toUpperCase();
    const aktifVal = String(p.aktif || 'YA').trim().toUpperCase();
    for (let i = 1; i < d.length; i++) {
      if (String(d[i][iKode !== -1 ? iKode : 0]).trim().toUpperCase() === targetKode) {
        if (iKat !== -1) d[i][iKat] = String(p.kategori || '').trim().toUpperCase();
        if (iDesk !== -1) d[i][iDesk] = String(p.deskripsi || '').trim();
        if (iPoin !== -1) d[i][iPoin] = Math.abs(Number(p.poin) || 0);
        if (iJenis !== -1) d[i][iJenis] = String(p.jenis || 'PELANGGARAN').trim().toUpperCase() === 'PRESTASI' ? 'PRESTASI' : 'PELANGGARAN';
        if (iAktif !== -1) d[i][iAktif] = (aktifVal === 'TIDAK' || aktifVal === 'NONAKTIF') ? 'TIDAK' : 'YA';
        sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
        return { ok: true, message: 'Tatib diperbarui.' };
      }
    }
    return { ok: false, message: 'Kode tatib tidak ditemukan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}
function hapusTataTertib_(token, p) { try { verifikasiToken_(token); const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET.TATA_TERTIB); const d = sh.getDataRange().getValues(); for (let i = 1; i < d.length; i++) { if (String(d[i][0]).trim().toUpperCase() === String(p.kode).trim().toUpperCase()) { sh.deleteRow(i + 1); break; } } return { ok: true, message: 'Tatib dihapus.' }; } catch (e) { return { ok: false, message: e.message }; } }
function getDaftarKelas_(token) { try { verifikasiToken_(token); return { ok: true, data: readAll_(SHEET.KELAS).map(k => k.nama_kelas) }; } catch (e) { return { ok: false, message: e.message }; } }
function getKartuKelas_(token, p) { try { verifikasiToken_(token); return { ok: true, data: readAll_(SHEET.SISWA).filter(s => s.kelas === p.kelas), sekolah: 'SMK Bhakti Kencana Ciawi' }; } catch (e) { return { ok: false, message: e.message }; } }

function getPengaturan_(token) {
  try {
    let sesi = null;
    if (token) sesi = verifikasiToken_(token);
    const m = {};
    const data = readAll_(SHEET.PENGATURAN);
    data.forEach(r => {
      let val = r.nilai;
      const kunci = String(r.kunci).toLowerCase();
      if (kunci.includes('jam_') || kunci.includes('toleransi')) {
        if (val instanceof Date) {
          if (kunci.includes('toleransi')) val = '0';
          else val = Utilities.formatDate(val, TZ, 'HH:mm');
        }
        else if (typeof val === 'number' && !kunci.includes('toleransi')) {
          if (val >= 0 && val < 1) {
            const totalMin = Math.round(val * 1440) % 1440;
            val = String(Math.floor(totalMin / 60)).padStart(2, '0') + ':' + String(totalMin % 60).padStart(2, '0');
          } else {
            const jam = Math.floor(val);
            const menit = Math.round((val - jam) * 60);
            val = String(jam).padStart(2, '0') + ':' + String(menit).padStart(2, '0');
          }
        }
        else if (val) {
          let str = String(val).replace('.', ':');
          if (/^\d{1,2}:\d{2}/.test(str)) {
            const parts = str.split(':');
            val = parts[0].padStart(2, '0') + ':' + parts[1].substring(0, 2);
          }
        }
      }
      m[r.kunci] = val;
    });
    // Lindungi token Bot Telegram agar hanya dapat dilihat oleh role Admin (SUPER_ADMIN/KEPSEK/BK/WAKASIS)
    if (token && sesi && !isAdminRole_(sesi.role)) {
      delete m.tg_bot_token;
    }
    return { ok: true, data: m };
  } catch (e) { return { ok: false, message: e.message }; }
}

function simpanPengaturan_(token, p) {
  try {
    verifikasiToken_(token);
    const ss = getSS_();
    const sh = getOrCreateSheet_(ss, SHEET.PENGATURAN);
    const d = sh.getDataRange().getValues();
    for (let k in p) {
      let f = false;
      const valToSave = p[k];
      for (let i = 1; i < d.length; i++) {
        if (String(d[i][0]).trim() === String(k).trim()) {
          const cell = sh.getRange(i + 1, 2);
          cell.setNumberFormat('@');
          cell.setValue(valToSave);
          f = true; break;
        }
      }
      if (!f) {
        const nextRow = sh.getLastRow() + 1;
        sh.getRange(nextRow, 2).setNumberFormat('@');
        sh.getRange(nextRow, 1, 1, 3).setValues([[k, valToSave, '']]);
      }
    }
    return { ok: true, message: 'Disimpan.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function getMaintenanceStatus_() {
  try {
    const res = getPengaturan_(null);
    const s = (res && res.ok && res.data) ? res.data : {};
    const aktif = String(s.maintenance_mode || 'TIDAK').trim().toUpperCase() === 'YA';
    return {
      ok: true,
      data: {
        aktif: aktif,
        judul: String(s.maintenance_judul || 'SYSTEM UPDATE').trim() || 'SYSTEM UPDATE',
        pesan: String(s.maintenance_pesan || 'Sistem BKCSiplin sedang dalam pemeliharaan untuk peningkatan layanan. Mohon tunggu sebentar lalu coba lagi.').trim(),
        estimasi: String(s.maintenance_estimasi || '').trim(),
        sekolah: String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi').trim()
      }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function simpanMaintenance_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isSuperAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya SUPER_ADMIN yang berhak mengubah Mode Pemeliharaan.' };
    }
    const mode = String((p && p.maintenance_mode) || 'TIDAK').trim().toUpperCase() === 'YA' ? 'YA' : 'TIDAK';
    const judul = String((p && p.maintenance_judul) || 'SYSTEM UPDATE').trim().slice(0, 80) || 'SYSTEM UPDATE';
    const pesan = String((p && p.maintenance_pesan) || 'Sistem BKCSiplin sedang dalam pemeliharaan rutin. Mohon tunggu sebentar lalu coba kembali.').trim().slice(0, 500);
    const estimasi = String((p && p.maintenance_estimasi) || '').trim().slice(0, 120);

    const res = simpanPengaturan_(token, {
      maintenance_mode: mode,
      maintenance_judul: judul,
      maintenance_pesan: pesan,
      maintenance_estimasi: estimasi
    });
    if (!res.ok) return res;

    catatAudit_({
      id_guru: sesi.id_guru,
      nama_guru: sesi.nama,
      aksi: mode === 'YA' ? 'MAINTENANCE_ON' : 'MAINTENANCE_OFF',
      modul: 'admin',
      detail: 'Mode Maintenance ' + (mode === 'YA' ? 'DIAKTIFKAN' : 'DIMATIKAN') + (estimasi ? ' (Estimasi: ' + estimasi + ')' : '')
    });

    return {
      ok: true,
      message: mode === 'YA'
        ? 'Mode Pemeliharaan (System Update) AKTIF di seluruh portal pengguna.'
        : 'Mode Pemeliharaan DIMATIKAN. Seluruh portal kembali online.',
      data: { aktif: mode === 'YA', judul: judul, pesan: pesan, estimasi: estimasi }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

const RESET_KATEGORI_MAP_ = {
  absensi_siswa: {
    label: 'Absensi Siswa (Gerbang, Rekap Harian, Izin/Sakit/Alpa)',
    sheets: [SHEET.GERBANG, SHEET.REKAP_SISWA, SHEET.KETERANGAN]
  },
  absensi_guru: {
    label: 'Absensi Guru (Log & Rekap Kehadiran Guru)',
    sheets: [SHEET.GURU_HADIR, SHEET.REKAP_GURU]
  },
  sholat: {
    label: 'Presensi Sholat & Udzur Syar\'i',
    sheets: [SHEET.SHOLAT, SHEET.UDZUR]
  },
  poin: {
    label: 'Poin BK & Kedisiplinan (Saldo kembali ke Poin Awal)',
    sheets: [SHEET.POIN]
  },
  presensi_pkl: {
    label: 'Presensi PKL (Log Selfie & Kehadiran PKL — Master Tempat & Penempatan tetap utuh)',
    sheets: [SHEET.PRESENSI_PKL]
  },
  audit: {
    label: 'Log Audit Aktivitas',
    sheets: [SHEET.AUDIT]
  }
};

function hitungBarisDataSheet_(ss, sheetName) {
  const sh = ss.getSheetByName(sheetName);
  if (!sh) return 0;
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return 0;
  const vals = sh.getRange(2, 1, lastRow - 1, Math.max(1, sh.getLastColumn())).getValues();
  let count = 0;
  for (let i = 0; i < vals.length; i++) {
    if (vals[i].some(c => c !== '' && c !== null && c !== undefined)) count++;
  }
  return count;
}

function kosongkanSheetTransaksi_(ss, sheetName) {
  const sh = ss.getSheetByName(sheetName);
  if (!sh) return 0;
  const count = hitungBarisDataSheet_(ss, sheetName);
  const lastRow = sh.getLastRow();
  if (lastRow <= 1) return 0;
  const lastCol = Math.max(1, sh.getLastColumn());
  sh.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  if (lastRow > 2) {
    try {
      sh.deleteRows(3, lastRow - 2);
    } catch (_) {}
  }
  ensureHeaders_(sh, sheetName);
  return count;
}

function getRingkasanResetData_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isSuperAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya SUPER_ADMIN yang berhak mengakses fitur Reset Data.' };
    }
    const ss = getSS_();
    const ringkasan = {};
    Object.keys(RESET_KATEGORI_MAP_).forEach(k => {
      const cfg = RESET_KATEGORI_MAP_[k];
      let total = 0;
      cfg.sheets.forEach(sName => { total += hitungBarisDataSheet_(ss, sName); });
      ringkasan[k] = { label: cfg.label, jumlah: total };
    });
    return { ok: true, data: ringkasan };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function resetDataTransaksi_(token, p) {
  let lock = null;
  try {
    const sesi = verifikasiToken_(token);
    if (!isSuperAdminRole_(sesi.role)) {
      return { ok: false, message: 'Akses ditolak. Hanya SUPER_ADMIN yang dapat mereset data transaksi.' };
    }
    const konfirmasi = String((p && p.konfirmasi) || '').trim().toUpperCase();
    if (konfirmasi !== 'RESET DATA') {
      return { ok: false, message: 'Kata konfirmasi salah. Ketik persis: RESET DATA' };
    }
    const pin = String((p && p.pin) || '').trim();
    if (!pin) return { ok: false, message: 'PIN Super Admin wajib diisi.' };

    const guru = readAll_(SHEET.GURU).find(g =>
      String(g.id_guru || '').trim() === String(sesi.id_guru || '').trim() && isAktifStatus_(g.status)
    );
    if (!guru || String(guru.pin || '').trim() !== pin) {
      return { ok: false, message: 'PIN Super Admin tidak cocok. Reset dibatalkan.' };
    }

    let kategori = (p && Array.isArray(p.kategori)) ? p.kategori : [];
    if (typeof (p && p.kategori) === 'string') {
      try { kategori = JSON.parse(p.kategori); } catch (_) { kategori = String(p.kategori).split(','); }
    }
    const validKeys = [];
    kategori.forEach(k => {
      const clean = String(k || '').trim();
      if (RESET_KATEGORI_MAP_[clean] && validKeys.indexOf(clean) === -1) validKeys.push(clean);
    });
    if (!validKeys.length) {
      return { ok: false, message: 'Pilih minimal 1 kategori data yang akan dibersihkan.' };
    }

    lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return { ok: false, message: 'Server sedang sibuk memproses data lain. Coba lagi beberapa detik.' };
    }

    const ss = getSS_();
    let totalTerhapus = 0;
    const rincian = [];
    validKeys.forEach(k => {
      const cfg = RESET_KATEGORI_MAP_[k];
      let sub = 0;
      cfg.sheets.forEach(sName => { sub += kosongkanSheetTransaksi_(ss, sName); });
      totalTerhapus += sub;
      rincian.push(k + ':' + sub);
    });

    catatAudit_({
      id_guru: sesi.id_guru,
      nama_guru: sesi.nama,
      aksi: 'RESET_DATA_TRANSAKSI',
      modul: 'admin',
      detail: 'Kategori: ' + rincian.join(', ') + ' | Total dihapus: ' + totalTerhapus + ' baris (Master tetap utuh)'
    });

    return {
      ok: true,
      message: 'Reset selesai! ' + totalTerhapus + ' baris data transaksi berhasil dibersihkan. Data Master & Pengaturan tetap 100% utuh.',
      data: { total_terhapus: totalTerhapus, kategori: validKeys, rincian: rincian }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (_) {} }
  }
}

function getRulePotongTerlambat_(setting, tatibList) {
  const s = setting || {};
  if (String(s.auto_potong_terlambat || 'TIDAK').trim().toUpperCase() !== 'YA') return null;
  const list = Array.isArray(tatibList) ? tatibList : readAll_(SHEET.TATA_TERTIB);
  const kodeCfg = String(s.pasal_terlambat_kode || '').trim().toUpperCase();
  const isAktifPelanggaran = t =>
    String(t.jenis || 'PELANGGARAN').trim().toUpperCase() === 'PELANGGARAN' &&
    String(t.aktif || 'YA').trim().toUpperCase() === 'YA';

  let rule = kodeCfg ? list.find(t => String(t.kode || '').trim().toUpperCase() === kodeCfg && isAktifPelanggaran(t)) : null;
  if (!rule) {
    rule = list.find(t => String(t.kode || '').trim().toUpperCase() === 'TT-TELAT' && isAktifPelanggaran(t)) ||
           list.find(t => String(t.kategori || '').trim().toUpperCase() === 'KETERLAMBATAN' && isAktifPelanggaran(t));
  }
  if (!rule) return null;
  const poinVal = Math.abs(Number(rule.poin) || 0);
  if (poinVal <= 0) return null;
  return { kode: String(rule.kode).trim().toUpperCase(), deskripsi: String(rule.deskripsi || 'Terlambat masuk gerbang'), poin: poinVal };
}

function simpanPengaturanTerlambat_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya Admin / Guru BK / Waka Kesiswaan / Kepsek yang berhak mengubah aturan poin terlambat.' };
    }
    const aktif = String(p.aktif || 'TIDAK').trim().toUpperCase() === 'YA' ? 'YA' : 'TIDAK';
    let kode = String(p.kode || '').trim().toUpperCase();
    const poin = Math.abs(parseInt(p.poin, 10) || 0);
    const deskripsi = String(p.deskripsi || '').trim() || 'Terlambat masuk gerbang sekolah';

    if (aktif === 'YA' && poin <= 0) {
      return { ok: false, message: 'Jumlah poin potongan terlambat harus lebih dari 0 saat fitur aktif.' };
    }
    if (!kode) kode = 'TT-TELAT';

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shTatib = getOrCreateSheet_(ss, SHEET.TATA_TERTIB);
    const dTatib = shTatib.getDataRange().getValues();
    const hTatib = ensureHeaders_(shTatib, SHEET.TATA_TERTIB).map(h => String(h).trim().toLowerCase());
    const iKode = hTatib.indexOf('kode');
    const iKat = hTatib.indexOf('kategori');
    const iDesk = hTatib.indexOf('deskripsi');
    const iPoin = hTatib.indexOf('poin');
    const iJenis = hTatib.indexOf('jenis');
    const iAktif = hTatib.indexOf('aktif');

    let foundTatib = false;
    for (let i = 1; i < dTatib.length; i++) {
      if (String(dTatib[i][iKode !== -1 ? iKode : 0] || '').trim().toUpperCase() === kode) {
        if (iPoin !== -1) dTatib[i][iPoin] = poin;
        if (iJenis !== -1) dTatib[i][iJenis] = 'PELANGGARAN';
        if (aktif === 'YA' && iAktif !== -1) dTatib[i][iAktif] = 'YA';
        if (p.deskripsi && iDesk !== -1) dTatib[i][iDesk] = deskripsi;
        shTatib.getRange(i + 1, 1, 1, hTatib.length).setValues([dTatib[i]]);
        foundTatib = true;
        break;
      }
    }
    if (!foundTatib) {
      appendRow_(SHEET.TATA_TERTIB, {
        kode: kode,
        kategori: 'KETERLAMBATAN',
        deskripsi: deskripsi,
        poin: poin,
        jenis: 'PELANGGARAN',
        aktif: 'YA'
      });
    }

    simpanPengaturan_(token, {
      auto_potong_terlambat: aktif,
      pasal_terlambat_kode: kode
    });

    catatAudit_({
      id_guru: sesi.id_guru,
      nama_guru: sesi.nama,
      aksi: 'PENGATURAN_TERLAMBAT',
      modul: 'admin',
      detail: `Auto potong terlambat: ${aktif}, Pasal ${kode} (-${poin} poin)`
    });

    return {
      ok: true,
      message: aktif === 'YA'
        ? `Pemotongan poin terlambat otomatis AKTIF (${kode}: -${poin} poin).`
        : `Pemotongan poin terlambat otomatis NONAKTIF (poin pasal ${kode} tetap disimpan: -${poin}).`,
      data: { auto_potong_terlambat: aktif, pasal_terlambat_kode: kode, poin: poin }
    };
  } catch (e) { return { ok: false, message: e.message }; }
}

function terapkanPotongTerlambatSatuan_(setting, siswa, tgl, jamTap, petugasNama) {
  try {
    const tatibList = readAll_(SHEET.TATA_TERTIB);
    const rule = getRulePotongTerlambat_(setting, tatibList);
    if (!rule) return 0;
    const nis = String(siswa.nis || '').trim();
    const poinSah = readAll_(SHEET.POIN).filter(r => String(r.nis).trim() === nis && isPoinSah_(r));
    const sudahAda = poinSah.some(r =>
      getTanggalBersih_(r.tanggal) === tgl &&
      String(r.pasal || '').trim().toUpperCase() === rule.kode
    );
    if (sudahAda) return 0;
    const poinAwal = Number((setting || {}).poin_awal) || 100;
    let saldo = poinAwal;
    poinSah.forEach(r => { saldo += (Number(r.poin) || 0); });
    const potong = -Math.abs(rule.poin);
    const saldoSetelah = saldo + potong;
    appendRow_(SHEET.POIN, {
      id_poin: makeId_('PON'),
      timestamp: nowStr_(),
      tanggal: tgl,
      nis: nis,
      nama: siswa.nama,
      kelas: siswa.kelas,
      jenis: 'PELANGGARAN',
      pasal: rule.kode,
      deskripsi: 'Terlambat masuk gerbang pukul ' + jamTap + ' WIB (otomatis)',
      poin: potong,
      saldo_setelah: saldoSetelah,
      petugas: 'Sistem Gerbang (' + petugasNama + ')',
      divalidasi: 'YA'
    }, ['tanggal', 'nis']);
    notifTelegramZonaPoin_(setting, siswa, saldo, saldoSetelah, rule.kode, 'Terlambat masuk gerbang pukul ' + jamTap + ' WIB', 'Sistem Gerbang');
    return potong;
  } catch (_) { return 0; }
}

function getJadwalSholat_(token) { try { verifikasiToken_(token); const s = getPengaturan_(token).data; return { ok: true, data: { subuh: s.jam_subuh || '04:30', dzuhur: s.jam_dzuhur || '12:00', ashar: s.jam_ashar || '15:15', maghrib: s.jam_maghrib || '18:00', isya: s.jam_isya || '19:15' } }; } catch (e) { return { ok: false, message: e.message }; } }

// --- IMPORT & RAPORT ---
function normalisasiHeader_(h) {
  const map = { 'nis': 'nis', 'nomor induk siswa': 'nis', 'nomor induk': 'nis', 'no induk': 'nis', 'nama': 'nama', 'nama siswa': 'nama', 'nama lengkap': 'nama', 'nama_lengkap': 'nama', 'kelas': 'kelas', 'rombel': 'kelas', 'jk': 'jk', 'jenis kelamin': 'jk', 'jenis_kelamin': 'jk', 'gender': 'jk', 'status': 'status', 'keterangan': 'status', 'uid_rfid': 'uid_rfid', 'rfid': 'uid_rfid', 'uid': 'uid_rfid', 'kartu': 'uid_rfid', 'no kartu': 'uid_rfid', 'foto_url': 'foto_url', 'foto': 'foto_url', 'url foto': 'foto_url', 'tgl_daftar': 'tgl_daftar', 'tanggal daftar': 'tgl_daftar', 'tgl daftar': 'tgl_daftar', 'catatan': 'catatan', 'keterangan tambahan': 'catatan', 'no hp ortu': 'no_hp_ortu', 'no wa ortu': 'no_hp_ortu', 'no wa': 'no_hp_ortu', 'wa ortu': 'no_hp_ortu', 'hp ortu': 'no_hp_ortu', 'whatsapp': 'no_hp_ortu', 'wa': 'no_hp_ortu', 'telepon ortu': 'no_hp_ortu', 'id_guru': 'id_guru', 'id guru': 'id_guru', 'id': 'id_guru', 'kode guru': 'id_guru', 'nama guru': 'nama', 'pin': 'pin', 'password': 'pin', 'role': 'role', 'jabatan': 'role', 'peran': 'role', 'no_hp': 'no_hp', 'no hp': 'no_hp', 'telepon': 'no_hp', 'hp': 'no_hp', 'kode': 'kode', 'kode tatib': 'kode', 'kategori': 'kategori', 'kategori pelanggaran': 'kategori', 'deskripsi': 'deskripsi', 'uraian': 'deskripsi', 'poin': 'poin', 'nilai poin': 'poin', 'jenis': 'jenis', 'tipe': 'jenis', 'aktif': 'aktif', 'status aktif': 'aktif', 'sisa_poin': 'sisa_poin', 'sisa poin': 'sisa_poin', 'sisa': 'sisa_poin', 'saldo': 'sisa_poin', 'saldo_poin': 'sisa_poin', 'saldo poin': 'sisa_poin', 'saldo_awal': 'sisa_poin', 'saldo awal': 'sisa_poin', 'poin akhir': 'sisa_poin', 'poin_akhir': 'sisa_poin', 'alasan': 'catatan' };
  const key = String(h || '').trim().toLowerCase().replace(/[_]/g, ' ').replace(/\s+/g, ' ');
  return map[key] || null;
}
function normalisasiRole_(v) {
  if (!v) return '';
  const list = String(v).toUpperCase().split(',').map(r => r.trim()).filter(Boolean);
  const valid = ['SUPER_ADMIN', 'KEPSEK', 'GURU_BK', 'WAKA_KESISWAAN', 'GURU_PIKET', 'WALI_KELAS', 'PETUGAS_OSIS'];
  const hasil = list.map(r => {
    const normalized = r.replace(/\s+/g, '_');
    return valid.includes(normalized) ? normalized : null;
  });
  if (hasil.some(h => h === null)) return null;
  return hasil.join(',');
}
function normalisasiJenis_(v) {
  const s = String(v || '').trim().toUpperCase();
  if (['PELANGGARAN', 'PRESTASI'].includes(s)) return s;
  return null;
}

function importSiswa_(token, payload) {
  try {
    verifikasiToken_(token);
    const rows = payload.rows || [];
    if (!rows.length) return { ok: false, message: 'Tidak ada baris untuk diimport.' };
    const kelasSet = new Set(readAll_(SHEET.KELAS).map(k => String(k.nama_kelas || '').trim()).filter(Boolean));
    const siswaLama = new Map(readAll_(SHEET.SISWA).map(s => [String(s.nis || '').trim(), s]));
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.SISWA);
    const headers = ensureHeaders_(sh, SHEET.SISWA);
    let berhasil = 0, gagal = 0;
    const detailError = [], detailPeringatan = [];
    const barisBaru = [];
    rows.forEach((row, i) => {
      const nomor = i + 2;
      const mapped = {};
      Object.keys(row).forEach(k => { const norm = normalisasiHeader_(k); if (norm) mapped[norm] = row[k]; });
      const nis = String(mapped.nis || '').trim();
      const nama = String(mapped.nama || '').trim();
      const kelas = String(mapped.kelas || '').trim();
      if (!nis) { gagal++; detailError.push({ baris: nomor, alasan: 'NIS kosong' }); return; }
      if (!nama) { gagal++; detailError.push({ baris: nomor, alasan: 'Nama kosong' }); return; }
      if (!kelas) { gagal++; detailError.push({ baris: nomor, alasan: 'Kelas kosong' }); return; }
      if (!kelasSet.has(kelas)) detailPeringatan.push(`Baris ${nomor}: kelas "${kelas}" belum ada di MASTER_KELAS.`);
      const obj = { nis: nis, nama: nama, kelas: kelas, jk: String(mapped.jk || '').trim().toUpperCase() || '-', status: String(mapped.status || 'AKTIF').trim().toUpperCase(), uid_rfid: normalisasiUid_(mapped.uid_rfid || ''), foto_url: String(mapped.foto_url || '').trim(), tgl_daftar: String(mapped.tgl_daftar || '').trim(), catatan: String(mapped.catatan || '').trim(), no_hp_ortu: String(mapped.no_hp_ortu || mapped.no_hp || '').trim() };
      if (['AKTIF', 'LULUS', 'KELUAR'].indexOf(obj.status) === -1) obj.status = 'AKTIF';
      if (siswaLama.has(nis)) { gagal++; detailError.push({ baris: nomor, alasan: `NIS ${nis} sudah ada.` }); } else { barisBaru.push(obj); berhasil++; }
    });
    if (barisBaru.length) {
      if (barisBaru.some(x => x.no_hp_ortu)) ensureColumn_(sh, SHEET.SISWA, 'no_hp_ortu');
      appendRowsObjects_(SHEET.SISWA, barisBaru, ['nis', 'uid_rfid', 'no_hp_ortu']);
    }
    catatAudit_({ id_guru: '', nama_guru: '', aksi: 'IMPORT_SISWA', modul: 'admin', detail: `${berhasil} baru, ${gagal} dilewati` });
    return { ok: true, message: `Import selesai: ${berhasil} baru, ${gagal} dilewati.`, data: { berhasil, gagal, diperbarui: 0, detail_error: detailError, detail_peringatan: detailPeringatan } };
  } catch (e) { return { ok: false, message: 'Import siswa gagal: ' + e.message }; }
}

function importGuru_(token, payload) {
  try {
    verifikasiToken_(token);
    const rows = payload.rows || [];
    if (!rows.length) return { ok: false, message: 'Tidak ada baris.' };
    const guruLama = new Map(readAll_(SHEET.GURU).map(g => [String(g.id_guru || '').trim(), g]));
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.GURU);
    ensureHeaders_(sh, SHEET.GURU);
    let berhasil = 0, gagal = 0;
    const detailError = [];
    const barisBaru = [];
    rows.forEach((row, i) => {
      const nomor = i + 2;
      const mapped = {};
      Object.keys(row).forEach(k => { const norm = normalisasiHeader_(k); if (norm) mapped[norm] = row[k]; });
      const id_guru = String(mapped.id_guru || '').trim();
      const nama = String(mapped.nama || '').trim();
      if (!id_guru) { gagal++; detailError.push({ baris: nomor, alasan: 'ID Guru kosong' }); return; }
      if (!nama) { gagal++; detailError.push({ baris: nomor, alasan: 'Nama Guru kosong' }); return; }
      const roleNorm = normalisasiRole_(mapped.role);
      if (roleNorm === null) { gagal++; detailError.push({ baris: nomor, alasan: 'Role tidak valid.' }); return; }
      const obj = { id_guru: id_guru, nama: nama, pin: String(mapped.pin || '').trim() || '123456', role: roleNorm || 'GURU_PIKET', status: String(mapped.status || 'AKTIF').trim().toUpperCase(), no_hp: String(mapped.no_hp || '').trim(), uid_rfid: normalisasiUid_(mapped.uid_rfid || '') };
      if (['AKTIF', 'NONAKTIF'].indexOf(obj.status) === -1) obj.status = 'AKTIF';
      if (guruLama.has(id_guru)) { gagal++; detailError.push({ baris: nomor, alasan: `ID Guru ${id_guru} sudah ada.` }); } else { barisBaru.push(obj); berhasil++; }
    });
    if (barisBaru.length) {
      appendRowsObjects_(SHEET.GURU, barisBaru, ['id_guru', 'pin', 'no_hp', 'uid_rfid']);
    }
    catatAudit_({ id_guru: '', nama_guru: '', aksi: 'IMPORT_GURU', modul: 'admin', detail: `${berhasil} baru, ${gagal} dilewati` });
    return { ok: true, message: `Import selesai: ${berhasil} baru, ${gagal} dilewati.`, data: { berhasil, gagal, diperbarui: 0, detail_error: detailError, detail_peringatan: [] } };
  } catch (e) { return { ok: false, message: 'Import guru gagal: ' + e.message }; }
}

function importTatib_(token, payload) {
  try {
    verifikasiToken_(token);
    const rows = payload.rows || [];
    if (!rows.length) return { ok: false, message: 'Tidak ada baris.' };
    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const sh = getOrCreateSheet_(ss, SHEET.TATA_TERTIB);
    const headers = ensureHeaders_(sh, SHEET.TATA_TERTIB);
    const dataSaatIni = sh.getDataRange().getValues();
    const idxKode = headers.indexOf('kode');
    let berhasil = 0, gagal = 0, diperbarui = 0;
    const detailError = [];
    const barisBaru = [];
    rows.forEach((row, i) => {
      const nomor = i + 2;
      const mapped = {};
      Object.keys(row).forEach(k => { const norm = normalisasiHeader_(k); if (norm) mapped[norm] = row[k]; });
      const kode = String(mapped.kode || '').trim().toUpperCase();
      if (!kode) { gagal++; detailError.push({ baris: nomor, alasan: 'Kode kosong' }); return; }
      const jenisNorm = normalisasiJenis_(mapped.jenis);
      if (jenisNorm === null) { gagal++; detailError.push({ baris: nomor, alasan: 'Jenis tidak valid.' }); return; }
      const poinRaw = Number(mapped.poin);
      if (isNaN(poinRaw)) { gagal++; detailError.push({ baris: nomor, alasan: 'Poin bukan angka.' }); return; }
      const poin = Math.abs(poinRaw);
      const aktif = String(mapped.aktif || 'YA').trim().toUpperCase();
      if (['YA', 'TIDAK'].indexOf(aktif) === -1) { gagal++; detailError.push({ baris: nomor, alasan: 'Aktif harus YA/TIDAK.' }); return; }
      const obj = { kode: kode, kategori: String(mapped.kategori || '').trim(), deskripsi: String(mapped.deskripsi || '').trim(), poin: poin, jenis: jenisNorm, aktif: aktif };
      let found = false;
      for (let r = 1; r < dataSaatIni.length; r++) {
        if (String(dataSaatIni[r][idxKode]).trim().toUpperCase() === kode) {
          headers.forEach((h, c) => { if (obj[h] !== undefined) dataSaatIni[r][c] = obj[h]; });
          sh.getRange(r + 1, 1, 1, headers.length).setValues([dataSaatIni[r]]);
          found = true; diperbarui++; berhasil++; break;
        }
      }
      if (!found) { barisBaru.push(obj); berhasil++; }
    });
    if (barisBaru.length) {
      appendRowsObjects_(SHEET.TATA_TERTIB, barisBaru);
    }
    catatAudit_({ id_guru: '', nama_guru: '', aksi: 'IMPORT_TATIB', modul: 'admin', detail: `${berhasil} (${diperbarui} diperbarui)` });
    return { ok: true, message: `Import selesai: ${berhasil} (${diperbarui} diperbarui, ${berhasil - diperbarui} baru), ${gagal} dilewati.`, data: { berhasil, gagal, diperbarui, detail_error: detailError, detail_peringatan: [] } };
  } catch (e) { return { ok: false, message: 'Import tatib gagal: ' + e.message }; }
}

function setSaldoAwalBatch_(token, payload) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Kepsek / Admin yang berhak mengatur saldo awal.' };
    }
    const items = Array.isArray(payload.items) ? payload.items : [];
    if (!items.length) return { ok: false, message: 'Tidak ada data penyesuaian dikirim.' };

    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const siswaMap = new Map();
    readAll_(SHEET.SISWA).forEach(s => {
      siswaMap.set(String(s.nis || '').trim(), s);
    });

    const saldoMap = {};
    readAll_(SHEET.POIN).filter(isPoinSah_).forEach(r => {
      const nis = String(r.nis || '').trim();
      if (saldoMap[nis] === undefined) saldoMap[nis] = poinAwal;
      saldoMap[nis] += (Number(r.poin) || 0);
    });

    const tgl = todayStr_();
    const ts = nowStr_();
    const rowsToInsert = [];
    const detailError = [];
    let tidakBerubah = 0;

    items.forEach((it, idx) => {
      const nis = String(it.nis || '').trim();
      const target = Number(it.target_saldo);
      if (!nis || isNaN(target) || target < 0 || target > 1000) {
        detailError.push({ nis: nis || '-', alasan: 'NIS atau nilai saldo tidak valid (0-1000).' });
        return;
      }
      const siswa = siswaMap.get(nis);
      if (!siswa) {
        detailError.push({ nis: nis, alasan: 'NIS tidak ditemukan di Master Siswa.' });
        return;
      }
      const currentSaldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
      const delta = Math.round(target - currentSaldo);
      if (delta === 0) {
        tidakBerubah++;
        return;
      }
      const catatan = String(it.catatan || '').trim() || ('Saldo awal buku manual BK (disesuaikan ke ' + target + ' poin)');
      rowsToInsert.push({
        id_poin: makeId_('SAL') + '-' + idx,
        timestamp: ts,
        tanggal: tgl,
        nis: nis,
        nama: siswa.nama,
        kelas: siswa.kelas,
        jenis: delta > 0 ? 'PRESTASI' : 'PELANGGARAN',
        pasal: 'SALDO_AWAL',
        deskripsi: catatan,
        poin: delta,
        saldo_setelah: target,
        petugas: sesi.nama,
        divalidasi: 'YA'
      });
      saldoMap[nis] = target;
    });

    if (rowsToInsert.length) {
      appendRowsObjects_(SHEET.POIN, rowsToInsert, ['tanggal', 'nis']);
      catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'SET_SALDO_AWAL', modul: 'disiplin', detail: `${rowsToInsert.length} disesuaikan, ${tidakBerubah} tidak berubah` });
    }

    return {
      ok: true,
      message: `${rowsToInsert.length} siswa berhasil disesuaikan saldonya` + (tidakBerubah ? `, ${tidakBerubah} siswa sudah sama.` : '.'),
      data: {
        berhasil: rowsToInsert.length,
        tidak_berubah: tidakBerubah,
        gagal: detailError.length,
        detail_error: detailError
      }
    };
  } catch (e) { return { ok: false, message: 'Gagal menyimpan saldo awal: ' + e.message }; }
}

function importSaldoAwal_(token, payload) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) {
      return { ok: false, message: 'Hanya Guru BK / Waka Kesiswaan / Kepsek / Admin yang berhak import saldo awal.' };
    }
    const rows = Array.isArray(payload.rows) ? payload.rows : [];
    if (!rows.length) return { ok: false, message: 'Tidak ada baris untuk diimport.' };

    const setting = getPengaturan_(null).data || {};
    const poinAwal = Number(setting.poin_awal) || 100;
    const siswaMap = new Map();
    readAll_(SHEET.SISWA).forEach(s => {
      siswaMap.set(String(s.nis || '').trim(), s);
    });

    const saldoMap = {};
    readAll_(SHEET.POIN).filter(isPoinSah_).forEach(r => {
      const nis = String(r.nis || '').trim();
      if (saldoMap[nis] === undefined) saldoMap[nis] = poinAwal;
      saldoMap[nis] += (Number(r.poin) || 0);
    });

    const tgl = todayStr_();
    const ts = nowStr_();
    const rowsToInsert = [];
    const detailError = [];
    const detailPeringatan = [];
    let gagal = 0, sudahSama = 0;

    rows.forEach((row, i) => {
      const nomor = i + 2;
      const mapped = {};
      let rawKet = '';
      Object.keys(row).forEach(k => {
        const keyLower = String(k || '').trim().toLowerCase();
        if (keyLower === 'keterangan' || keyLower === 'catatan' || keyLower === 'alasan') {
          if (!rawKet && row[k] !== undefined && row[k] !== '') rawKet = String(row[k]).trim();
        }
        const norm = normalisasiHeader_(k);
        if (norm) mapped[norm] = row[k];
      });

      const nis = String(mapped.nis || '').trim();
      if (!nis) { gagal++; detailError.push({ baris: nomor, alasan: 'NIS kosong' }); return; }
      const siswa = siswaMap.get(nis);
      if (!siswa) { gagal++; detailError.push({ baris: nomor, alasan: `NIS ${nis} tidak ditemukan di Master Siswa.` }); return; }

      const rawSisa = mapped.sisa_poin;
      if (rawSisa === '' || rawSisa === null || rawSisa === undefined || isNaN(Number(rawSisa))) {
        gagal++; detailError.push({ baris: nomor, alasan: `Nilai sisa_poin/saldo kosong atau bukan angka (${rawSisa}).` }); return;
      }
      const target = Math.round(Number(rawSisa));
      if (target < 0 || target > 1000) {
        gagal++; detailError.push({ baris: nomor, alasan: `Nilai sisa_poin harus 0-1000 (${target}).` }); return;
      }

      const currentSaldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
      const delta = Math.round(target - currentSaldo);
      if (delta === 0) {
        sudahSama++;
        return;
      }

      const catatan = rawKet || String(mapped.catatan || '').trim() || ('Saldo awal buku manual BK (disesuaikan ke ' + target + ' poin)');
      rowsToInsert.push({
        id_poin: makeId_('SAL') + '-' + i,
        timestamp: ts,
        tanggal: tgl,
        nis: nis,
        nama: siswa.nama,
        kelas: siswa.kelas,
        jenis: delta > 0 ? 'PRESTASI' : 'PELANGGARAN',
        pasal: 'SALDO_AWAL',
        deskripsi: catatan,
        poin: delta,
        saldo_setelah: target,
        petugas: sesi.nama,
        divalidasi: 'YA'
      });
      saldoMap[nis] = target;
    });

    if (rowsToInsert.length) {
      appendRowsObjects_(SHEET.POIN, rowsToInsert, ['tanggal', 'nis']);
    }
    if (sudahSama > 0) {
      detailPeringatan.push(`${sudahSama} siswa saldonya sudah sama dengan file Excel sehingga dilewati (tidak dibuat baris ganda).`);
    }
    catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'IMPORT_SALDO_AWAL', modul: 'admin', detail: `${rowsToInsert.length} disesuaikan, ${sudahSama} sama, ${gagal} error` });

    return {
      ok: true,
      message: `Import saldo selesai: ${rowsToInsert.length} disesuaikan, ${sudahSama} sudah sama, ${gagal} error.`,
      data: {
        berhasil: rowsToInsert.length,
        gagal: gagal,
        diperbarui: sudahSama,
        detail_error: detailError,
        detail_peringatan: detailPeringatan
      }
    };
  } catch (e) { return { ok: false, message: 'Import saldo awal gagal: ' + e.message }; }
}

function getRaportSiswa_(token, payload) {
  try {
    verifikasiToken_(token);
    const nis = String(payload.nis || '').trim();
    const mode = String(payload.mode || 'semester').toLowerCase();
    const bulan = String(payload.bulan || '').trim();
    const tahunAjaran = String(payload.tahun_ajaran || '').trim();
    const semester = String(payload.semester || '').trim();
    if (!nis) return { ok: false, message: 'NIS kosong.' };
    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis || '').trim() === nis);
    if (!siswa) return { ok: false, message: 'Siswa tidak ditemukan.' };
    const setting = getPengaturan_(null).data || {};
    const poinAwalSiswa = Number(setting.poin_awal) || 100;
    const namaKepsek = setting.kepala_sekolah || '...............................';
    let namaWali = '...............................';
    const kelasInfo = readAll_(SHEET.KELAS).find(k => String(k.nama_kelas || '').trim() === String(siswa.kelas || '').trim());
    if (kelasInfo && kelasInfo.wali_kelas) namaWali = String(kelasInfo.wali_kelas).trim();
    let dari, sampai, labelPeriode;
    if (mode === 'bulan' && /^\d{4}-\d{2}$/.test(bulan)) {
      dari = bulan + '-01';
      const [y, m] = bulan.split('-').map(Number);
      const lastDay = new Date(y, m, 0).getDate();
      sampai = bulan + '-' + String(lastDay).padStart(2, '0');
      const namaBulan = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][m - 1];
      labelPeriode = 'Bulan ' + namaBulan + ' ' + y;
    } else {
      if (!semester || !tahunAjaran) return { ok: false, message: 'Semester dan tahun ajaran wajib diisi.' };
      const [taAwal, taAkhir] = tahunAjaran.split('/').map(s => s.trim());
      if (semester.toUpperCase() === 'GANJIL') { dari = taAwal + '-07-01'; sampai = taAwal + '-12-31'; }
      else { dari = taAkhir + '-01-01'; sampai = taAkhir + '-06-30'; }
      labelPeriode = 'Semester ' + semester + ' TA ' + tahunAjaran;
    }
    const gerbang = readAll_(SHEET.GERBANG).filter(r => String(r.nis || '').trim() === nis);
    const rekapSiswaRows = readAll_(SHEET.REKAP_SISWA).filter(r => String(r.nis || '').trim() === nis);
    const keterangan = readAll_(SHEET.KETERANGAN).filter(r => String(r.nis || '').trim() === nis);
    const poin = readAll_(SHEET.POIN).filter(r => String(r.nis || '').trim() === nis && isPoinSah_(r));
    const rekapBulanan = {};
    const daftarBulan = [];
    if (mode === 'bulan') daftarBulan.push(bulan);
    else {
      let cur = dari.slice(0, 7);
      while (cur <= sampai.slice(0, 7)) { daftarBulan.push(cur); const [y, m] = cur.split('-').map(Number); const nextM = m === 12 ? 1 : m + 1; const nextY = m === 12 ? y + 1 : y; cur = nextY + '-' + String(nextM).padStart(2, '0'); }
    }
    daftarBulan.forEach(b => { rekapBulanan[b] = { hadir: 0, izin: 0, sakit: 0, alpa: 0 }; });
    const hadirDates = new Set();
    gerbang.forEach(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      if (tgl < dari || tgl > sampai) return;
      if (String(r.sesi).toUpperCase() !== 'PAGI') return;
      hadirDates.add(tgl);
    });
    rekapSiswaRows.forEach(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      if (tgl < dari || tgl > sampai) return;
      const jm = formatJamSheet(r.jam_masuk, '');
      if (jm) hadirDates.add(tgl);
    });
    hadirDates.forEach(tgl => {
      const b = tgl.slice(0, 7);
      if (rekapBulanan[b]) rekapBulanan[b].hadir++;
    });
    const ketPerTgl = {};
    keterangan.forEach(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      if (!tgl || tgl < dari || tgl > sampai) return;
      ketPerTgl[tgl] = String(r.status || '').toUpperCase();
    });
    Object.keys(ketPerTgl).forEach(tgl => {
      if (hadirDates.has(tgl)) return;
      const b = tgl.slice(0, 7);
      if (!rekapBulanan[b]) return;
      const st = ketPerTgl[tgl];
      if (st === 'IZIN') rekapBulanan[b].izin++;
      if (st === 'SAKIT') rekapBulanan[b].sakit++;
      if (st === 'ALPA') rekapBulanan[b].alpa++;
    });
    const poinPeriode = poin.filter(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      return tgl >= dari && tgl <= sampai;
    }).sort((a, b) => String(b.timestamp).localeCompare(String(a.timestamp)));
    let saldoTotal = poinAwalSiswa;
    poin.forEach(r => { saldoTotal += (Number(r.poin) || 0); });
    const zonaKuning = Number(setting.zona_kuning_min) || 51;
    const zonaOranye = Number(setting.zona_oranye_min) || 26;
    const zonaMerah = Number(setting.zona_merah_min) || 1;
    let zona = 'Hijau', zonaLabel = 'Sangat Baik';
    if (saldoTotal <= 0) { zona = 'Kritis'; zonaLabel = 'Kritis'; }
    else if (saldoTotal < zonaMerah) { zona = 'Kritis'; zonaLabel = 'Kritis'; }
    else if (saldoTotal < zonaOranye) { zona = 'Merah'; zonaLabel = 'Risiko Tinggi'; }
    else if (saldoTotal < zonaKuning) { zona = 'Oranye'; zonaLabel = 'Perlu Perhatian'; }
    else if (saldoTotal < (zonaKuning + 25)) { zona = 'Kuning'; zonaLabel = 'Baik'; }
    const pklHariSet = new Set();
    const pklTempatSet = new Set();
    readAll_(SHEET.PRESENSI_PKL).forEach(r => {
      if (String(r.nis || '').trim() !== nis) return;
      const tgl = getTanggalBersih_(r.tanggal);
      if (tgl < dari || tgl > sampai) return;
      const val = String(r.validasi || '').toUpperCase();
      if (val === 'MINTA_ULANG' || val === 'TOLAK_ALPA' || val === 'DITOLAK') return;
      if (String(r.jenis || '').toUpperCase() === 'DATANG') {
        pklHariSet.add(tgl);
        if (r.nama_tempat) pklTempatSet.add(String(r.nama_tempat).trim());
      }
    });
    return {
      ok: true,
      data: {
        siswa: { nis: siswa.nis, nama: siswa.nama, kelas: siswa.kelas, jk: siswa.jk, foto_url: siswa.foto_url || '' },
        periode: { label: labelPeriode, dari, sampai, mode, bulan, semester, tahun_ajaran: tahunAjaran },
        rekap_bulanan: daftarBulan.map(b => ({ bulan: b, ...rekapBulanan[b] })),
        poin_detail: poinPeriode.map(p => ({ tanggal: getTanggalBersih_(p.tanggal), pasal: p.pasal, deskripsi: p.deskripsi, poin: Number(p.poin) || 0, petugas: p.petugas })),
        pkl_info: { hari_pkl: pklHariSet.size, tempat_list: Array.from(pklTempatSet) },
        saldo_akhir: saldoTotal,
        zona: { kode: zona, label: zonaLabel },
        nama_wali: namaWali,
        nama_kepsek: namaKepsek
      }
    };
  } catch (e) { return { ok: false, message: 'Gagal memuat raport: ' + e.message }; }
}

// =========================================================
// KIOS GERBANG OFFLINE-FIRST (gerbang.html)
// =========================================================
function getAbsenHariIni_(token, p) {
  try {
    verifikasiToken_(token);
    const tanggal = String(p.tanggal || todayStr_());
    const dataGerbang = readAll_(SHEET.GERBANG)
      .filter(r => getTanggalBersih_(r.tanggal) === tanggal)
      .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));
    const dataGuru = readAll_(SHEET.GURU_HADIR)
      .filter(r => getTanggalBersih_(r.tanggal) === tanggal)
      .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));

    const hasil = {};
    const riwayat = [];

    dataGerbang.forEach(r => {
      const nis = String(r.nis || '').trim();
      if (!nis) return;
      if (!hasil[nis]) hasil[nis] = { masuk: null, pulang: null };
      const jam = formatJamSheet(r.jam || r.timestamp, '');
      const sesi = String(r.sesi || 'PAGI').toUpperCase();
      if (sesi === 'PAGI' && jam) hasil[nis].masuk = jam;
      if (sesi === 'PULANG' && jam) hasil[nis].pulang = jam;

      const stRaw = String(r.status || '').toUpperCase();
      let statusLabel = sesi === 'PULANG' ? 'Pulang' : 'Masuk';
      let isPeringatan = false;
      if (stRaw === 'TERLAMBAT') { statusLabel = 'Terlambat'; isPeringatan = true; }
      else if (stRaw === 'PULANG_AWAL' || stRaw === 'PULANG_CEPAT') { statusLabel = 'Pulang Awal'; isPeringatan = true; }

      riwayat.push({
        nis: nis,
        nama: String(r.nama || nis),
        kelas: String(r.kelas || ''),
        tipe: 'Siswa',
        jam: jam || '--:--',
        sesi: sesi,
        status: statusLabel,
        isPeringatan: isPeringatan,
        petugas: String(r.petugas || ''),
        timestamp: String(r.timestamp || '')
      });
    });

    const guruOrderMap = {};
    dataGuru.slice().sort((a, b) => {
      const ja = formatJamSheet(a.jam || a.timestamp, '99:99');
      const jb = formatJamSheet(b.jam || b.timestamp, '99:99');
      return ja.localeCompare(jb);
    }).forEach(r => {
      const id = String(r.id_guru || '').trim();
      if (!id) return;
      if (!hasil[id]) hasil[id] = { masuk: null, pulang: null };
      const jam = formatJamSheet(r.jam || r.timestamp, '');
      guruOrderMap[id] = (guruOrderMap[id] || 0) + 1;
      const isPulang = guruOrderMap[id] > 1 && hasil[id].masuk && jam !== hasil[id].masuk;
      if (!hasil[id].masuk && jam) hasil[id].masuk = jam;
      else if (jam && jam !== hasil[id].masuk) hasil[id].pulang = jam;

      riwayat.push({
        nis: id,
        nama: String(r.nama_guru || id),
        kelas: 'Guru',
        tipe: 'Guru',
        jam: jam || '--:--',
        sesi: isPulang ? 'PULANG' : 'PAGI',
        status: isPulang ? 'Pulang' : 'Masuk',
        isPeringatan: false,
        petugas: '',
        timestamp: String(r.timestamp || '')
      });
    });

    riwayat.sort((a, b) => String(b.timestamp || b.jam).localeCompare(String(a.timestamp || a.jam)));

    const guruPiket = readAll_(SHEET.GURU).filter(g => {
      const role = String(g.role || '').toUpperCase();
      return (role.includes('GURU_PIKET') || role.includes('SUPER_ADMIN')) && isAktifStatus_(g.status);
    }).map(g => ({ id: g.id_guru, nama: g.nama }));

    return { ok: true, data: hasil, riwayat: riwayat, guruPiket: guruPiket };
  } catch (e) { return { ok: false, message: e.message }; }
}

function prosesRekapSiswaBatch_(sh, items, setting) {
  if (!items || !items.length) return;
  const headers = ensureHeaders_(sh, SHEET.REKAP_SISWA).map(h => h.toLowerCase());
  const data = sh.getDataRange().getValues();

  const cTgl = headers.indexOf('tanggal');
  const cNis = headers.indexOf('nis');
  const cNama = headers.indexOf('nama');
  const cKelas = headers.indexOf('kelas');
  const cMasuk = headers.indexOf('jam_masuk');
  const cPulang = headers.indexOf('jam_pulang');
  const cStMasuk = headers.indexOf('status_masuk');
  const cStPulang = headers.indexOf('status_pulang');

  const rowMap = {};
  for (let i = 1; i < data.length; i++) {
    const key = getTanggalBersih_(data[i][cTgl]) + '|' + String(data[i][cNis] || '').trim();
    if (key !== '|') rowMap[key] = { rowIdx: i + 1, row: data[i] };
  }

  const modifiedRows = {};
  const newRows = [];

  items.forEach(item => {
    const siswa = item.siswa;
    const tgl = item.tglTap;
    const jam = item.jamTap;
    const sesiUpper = String(item.sesiTap || 'PAGI').toUpperCase();
    const statusVal = item.statusSiswa || hitungStatusSiswa_(jam, sesiUpper, setting || {}, tgl);
    const key = tgl + '|' + String(siswa.nis).trim();

    if (rowMap[key]) {
      const target = rowMap[key];
      const row = target.row;
      if (sesiUpper === 'PULANG') {
        if (cPulang !== -1) row[cPulang] = jam;
        if (cStPulang !== -1) row[cStPulang] = statusVal;
        if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
      } else {
        const jmAda = cMasuk !== -1 ? formatJamSheet(row[cMasuk], '') : '';
        if (!jmAda || item.forceOverwrite) {
          if (cMasuk !== -1) row[cMasuk] = jam;
          if (cStMasuk !== -1) row[cStMasuk] = statusVal;
          if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
        }
      }
    } else {
      const newRow = new Array(headers.length).fill('');
      if (cTgl !== -1) newRow[cTgl] = tgl;
      if (cNis !== -1) newRow[cNis] = String(siswa.nis);
      if (cNama !== -1) newRow[cNama] = siswa.nama;
      if (cKelas !== -1) newRow[cKelas] = siswa.kelas;
      if (sesiUpper === 'PAGI') {
        if (cMasuk !== -1) newRow[cMasuk] = jam;
        if (cPulang !== -1) newRow[cPulang] = '-';
        if (cStMasuk !== -1) newRow[cStMasuk] = statusVal;
        if (cStPulang !== -1) newRow[cStPulang] = '-';
      } else {
        if (cMasuk !== -1) newRow[cMasuk] = '-';
        if (cPulang !== -1) newRow[cPulang] = jam;
        if (cStMasuk !== -1) newRow[cStMasuk] = '-';
        if (cStPulang !== -1) newRow[cStPulang] = statusVal;
      }
      rowMap[key] = { rowIdx: -1, row: newRow };
      newRows.push(newRow);
    }
  });

  Object.keys(modifiedRows).forEach(rStr => {
    const r = Number(rStr);
    [cTgl, cNis, cMasuk, cPulang].forEach(c => {
      if (c !== -1) sh.getRange(r, c + 1).setNumberFormat('@');
    });
    sh.getRange(r, 1, 1, headers.length).setValues([modifiedRows[rStr]]);
  });

  if (newRows.length > 0) {
    const startRow = sh.getLastRow() + 1;
    [cTgl, cNis, cMasuk, cPulang].forEach(c => {
      if (c !== -1) sh.getRange(startRow, c + 1, newRows.length, 1).setNumberFormat('@');
    });
    sh.getRange(startRow, 1, newRows.length, headers.length).setValues(newRows);
  }
  SpreadsheetApp.flush();
}

function prosesRekapGuruBatch_(sh, items, setting) {
  if (!items || !items.length) return;
  const headers = ensureHeaders_(sh, SHEET.REKAP_GURU).map(h => h.toLowerCase());
  const data = sh.getDataRange().getValues();
  const minJeda = getJedaPulangMenit_(setting, 'GURU');

  const cId = headers.indexOf('id_guru');
  const cTgl = headers.indexOf('tanggal');
  const cMasuk = headers.indexOf('jam_masuk');
  const cPulang = headers.indexOf('jam_pulang');
  const cStatus = headers.indexOf('status');
  const cTotal = headers.indexOf('total_jam');

  const rowMap = {};
  for (let i = 1; i < data.length; i++) {
    const key = getTanggalBersih_(data[i][cTgl]) + '|' + String(data[i][cId] || '').trim();
    if (key !== '|') rowMap[key] = { rowIdx: i + 1, row: data[i] };
  }

  const modifiedRows = {};
  const newRows = [];

  items.forEach(item => {
    const guru = item.guru;
    const tgl = item.tglTap;
    const jamTap = item.jamTap;
    const key = tgl + '|' + String(guru.id_guru).trim();

    if (rowMap[key]) {
      const target = rowMap[key];
      const row = target.row;
      const jm = cMasuk !== -1 ? formatJamSheet(row[cMasuk], '') : '';
      const jpAda = cPulang !== -1 ? formatJamSheet(row[cPulang], '') : '';
      if (!jm) {
        if (cMasuk !== -1) row[cMasuk] = jamTap;
        if (cStatus !== -1) row[cStatus] = 'HADIR';
        if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
      } else if (jamTap !== jm) {
        const mExist = menitDariJam_(jm);
        const mNew = menitDariJam_(jamTap);
        const mPulang = jpAda ? menitDariJam_(jpAda) : -1;
        if (mExist >= 0 && mNew >= 0) {
          if (mNew < mExist) {
            if ((mExist - mNew) >= minJeda) {
              const finalPulang = (mPulang > mExist) ? jpAda : jm;
              const diff = Math.max(mExist, mPulang) - mNew;
              if (cMasuk !== -1) row[cMasuk] = jamTap;
              if (cPulang !== -1) row[cPulang] = finalPulang;
              if (cTotal !== -1) row[cTotal] = Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt';
              if (cStatus !== -1 && !row[cStatus]) row[cStatus] = 'HADIR';
              if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
            } else {
              if (cMasuk !== -1) row[cMasuk] = jamTap;
              if (mPulang >= 0 && (mPulang - mNew) >= minJeda && cTotal !== -1) {
                const diff = mPulang - mNew;
                row[cTotal] = Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt';
              }
              if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
            }
          } else {
            const diff = mNew - mExist;
            if (diff >= minJeda && (mPulang === -1 || mNew > mPulang)) {
              if (cPulang !== -1) row[cPulang] = jamTap;
              if (cTotal !== -1) row[cTotal] = Math.floor(diff / 60) + ' Jam ' + (diff % 60) + ' Mnt';
              if (cStatus !== -1 && !row[cStatus]) row[cStatus] = 'HADIR';
              if (target.rowIdx !== -1) modifiedRows[target.rowIdx] = row;
            }
          }
        }
      }
    } else {
      const newRow = new Array(headers.length).fill('');
      if (cId !== -1) newRow[cId] = String(guru.id_guru);
      if (cTgl !== -1) newRow[cTgl] = tgl;
      if (cMasuk !== -1) newRow[cMasuk] = jamTap;
      if (cPulang !== -1) newRow[cPulang] = '-';
      if (cStatus !== -1) newRow[cStatus] = 'HADIR';
      if (cTotal !== -1) newRow[cTotal] = '-';
      rowMap[key] = { rowIdx: -1, row: newRow };
      newRows.push(newRow);
    }
  });

  Object.keys(modifiedRows).forEach(rStr => {
    const r = Number(rStr);
    [cId, cTgl, cMasuk, cPulang, cTotal].forEach(c => {
      if (c !== -1) sh.getRange(r, c + 1).setNumberFormat('@');
    });
    sh.getRange(r, 1, 1, headers.length).setValues([modifiedRows[rStr]]);
  });

  if (newRows.length > 0) {
    const startRow = sh.getLastRow() + 1;
    [cId, cTgl, cMasuk, cPulang, cTotal].forEach(c => {
      if (c !== -1) sh.getRange(startRow, c + 1, newRows.length, 1).setNumberFormat('@');
    });
    sh.getRange(startRow, 1, newRows.length, headers.length).setValues(newRows);
  }
  SpreadsheetApp.flush();
}

function terapkanKoreksiPoinMultiPerangkat_(ss, koreksiList, ruleKode) {
  if (!koreksiList || !koreksiList.length || !ruleKode) return;
  const sh = ss.getSheetByName(SHEET.POIN);
  if (!sh) return;
  const d = sh.getDataRange().getValues();
  if (d.length < 2) return;
  const headers = ensureHeaders_(sh, SHEET.POIN).map(h => String(h).trim().toLowerCase());
  const iTgl = headers.indexOf('tanggal');
  const iNis = headers.indexOf('nis');
  const iPasal = headers.indexOf('pasal');
  const iDesk = headers.indexOf('deskripsi');
  const iPetugas = headers.indexOf('petugas');
  const iValid = headers.indexOf('divalidasi');
  if (iValid === -1) return;

  const mapKoreksi = {};
  koreksiList.forEach(k => { mapKoreksi[k.tgl + '|' + k.nis] = k.alasan || 'Sinkron multi-perangkat'; });
  const kodeTarget = String(ruleKode).trim().toUpperCase();

  for (let i = 1; i < d.length; i++) {
    const key = getTanggalBersih_(d[i][iTgl]) + '|' + String(d[i][iNis] || '').trim();
    if (!mapKoreksi[key]) continue;
    const pasalRow = String(d[i][iPasal] || '').trim().toUpperCase();
    const petRow = String(d[i][iPetugas] || '');
    const dv = String(d[i][iValid] || '').trim().toUpperCase();
    if (pasalRow === kodeTarget && petRow.indexOf('Sistem Gerbang') !== -1 && dv !== 'DITOLAK') {
      d[i][iValid] = 'DITOLAK';
      if (iDesk !== -1) {
        const curD = String(d[i][iDesk] || '').trim();
        d[i][iDesk] = curD + ' [Batal otomatis: ' + mapKoreksi[key] + ']';
      }
      sh.getRange(i + 1, 1, 1, headers.length).setValues([d[i]]);
    }
  }
}

function sinkronMassalGerbang_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const antreanRaw = Array.isArray(p.antrean) ? p.antrean : [];
    if (antreanRaw.length === 0) return { ok: true, message: 'Tidak ada data.' };

    // Urutkan antrean dari waktu tap paling awal agar rekonsiliasi batch selalu presisi
    const antrean = antreanRaw.slice().sort((a, b) => {
      const ta = a && a.waktu_tap ? new Date(a.waktu_tap).getTime() : 0;
      const tb = b && b.waktu_tap ? new Date(b.waktu_tap).getTime() : 0;
      return (isNaN(ta) ? 0 : ta) - (isNaN(tb) ? 0 : tb);
    });

    const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    const shRekapGuru = getOrCreateSheet_(ss, SHEET.REKAP_GURU);
    const shRekapSiswa = getOrCreateSheet_(ss, SHEET.REKAP_SISWA);
    const setting = getPengaturan_(null).data || {};
    const minJedaSiswa = getJedaPulangMenit_(setting, 'SISWA');
    const minJedaGuru = getJedaPulangMenit_(setting, 'GURU');

    const masterSiswa = readAll_(SHEET.SISWA);
    const masterGuru = readAll_(SHEET.GURU);

    // Peta log gerbang siswa per (tanggal|nis) untuk rekonsiliasi multi-perangkat (mati lampu / beda urutan sinkron)
    const siswaLogMap = {};
    readAll_(SHEET.GERBANG).forEach(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      const nis = String(r.nis || '').trim();
      if (!tgl || !nis) return;
      const key = tgl + '|' + nis;
      if (!siswaLogMap[key]) siswaLogMap[key] = { pagi: null, pulang: null };
      const sesiRow = String(r.sesi || 'PAGI').toUpperCase();
      const jamRow = formatJamSheet(r.jam || r.timestamp, '');
      const entry = { rowIdx: r._row, objRef: null, jam: jamRow, status: String(r.status || '').toUpperCase() };
      if (sesiRow === 'PULANG') siswaLogMap[key].pulang = entry;
      else siswaLogMap[key].pagi = entry;
    });

    const guruLogMap = {};
    readAll_(SHEET.GURU_HADIR).forEach(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      const id = String(r.id_guru || '').trim();
      if (!tgl || !id) return;
      const k = tgl + '|' + id;
      if (!guruLogMap[k]) guruLogMap[k] = [];
      const jm = formatJamSheet(r.jam || r.timestamp, '');
      if (jm) guruLogMap[k].push({ rowIdx: r._row, jam: jm });
    });

    const objekGerbang = [];
    const gerbangUpdates = {};
    const objekGuru = [];
    const guruUpdates = {};
    const rekapSiswaQueue = [];
    const rekapGuruQueue = [];
    const objekPoinTerlambat = [];
    const poinKoreksiQueue = [];
    let dilewati = 0;
    let diperbaiki = 0;
    const dilewatiDetail = [];

    // Persiapan aturan potong poin terlambat otomatis & daftar izin/sakit agar cepat dalam batch
    const tatibList = readAll_(SHEET.TATA_TERTIB);
    const ruleTelat = getRulePotongTerlambat_(setting, tatibList);
    const ketIzinSakitSet = new Set();
    readAll_(SHEET.KETERANGAN).forEach(k => {
      const stK = String(k.status || '').trim().toUpperCase();
      if (stK === 'IZIN' || stK === 'SAKIT') {
        const tk = getTanggalBersih_(k.tanggal) + '|' + String(k.nis || '').trim();
        ketIzinSakitSet.add(tk);
      }
    });
    const poinAwal = Number(setting.poin_awal) || 100;
    const saldoMap = {};
    const sudahTelatPoinSet = new Set();
    if (ruleTelat) {
      readAll_(SHEET.POIN).filter(isPoinSah_).forEach(r => {
        const n = String(r.nis || '').trim();
        if (saldoMap[n] === undefined) saldoMap[n] = poinAwal;
        saldoMap[n] += (Number(r.poin) || 0);
        if (String(r.pasal || '').trim().toUpperCase() === ruleTelat.kode) {
          sudahTelatPoinSet.add(getTanggalBersih_(r.tanggal) + '|' + n);
        }
      });
    }

    function catatPoinTerlambatJikaPerlu_(siswaObj, tglTap, jamTap, statusPagi, isDisp) {
      if (!ruleTelat || statusPagi !== 'TERLAMBAT' || isDisp) return;
      const nisStr = String(siswaObj.nis).trim();
      const telatKey = tglTap + '|' + nisStr;
      if (sudahTelatPoinSet.has(telatKey)) return;
      sudahTelatPoinSet.add(telatKey);
      const curSaldo = saldoMap[nisStr] !== undefined ? saldoMap[nisStr] : poinAwal;
      const potong = -Math.abs(ruleTelat.poin);
      const saldoSetelah = curSaldo + potong;
      saldoMap[nisStr] = saldoSetelah;
      objekPoinTerlambat.push({
        id_poin: makeId_('PON') + '-' + objekPoinTerlambat.length,
        timestamp: nowStr_(),
        tanggal: tglTap,
        nis: nisStr,
        nama: siswaObj.nama,
        kelas: siswaObj.kelas,
        jenis: 'PELANGGARAN',
        pasal: ruleTelat.kode,
        deskripsi: 'Terlambat masuk gerbang pukul ' + jamTap + ' WIB (otomatis)',
        poin: potong,
        saldo_setelah: saldoSetelah,
        petugas: 'Sistem Gerbang (' + sesi.nama + ')',
        divalidasi: 'YA'
      });
    }

    antrean.forEach(data => {
      let waktuAcuan = new Date();
      if (data.waktu_tap) {
        const parsed = new Date(data.waktu_tap);
        if (!isNaN(parsed.getTime())) waktuAcuan = parsed;
      }

      const tglTap = Utilities.formatDate(waktuAcuan, TZ, 'yyyy-MM-dd');
      const jamTap = Utilities.formatDate(waktuAcuan, TZ, 'HH:mm');
      const tstamp = Utilities.formatDate(waktuAcuan, TZ, 'yyyy-MM-dd HH:mm:ss');

      const kodeRaw = String(data.nis || '').trim();
      const kodeNorm = normalisasiUid_(kodeRaw);

      const siswa = masterSiswa.find(s =>
        String(s.nis).trim() === kodeRaw || (s.uid_rfid && kodeNorm && normalisasiUid_(s.uid_rfid) === kodeNorm)
      );
      const guru = !siswa ? masterGuru.find(g =>
        String(g.id_guru).trim() === kodeRaw || (g.uid_rfid && kodeNorm && normalisasiUid_(g.uid_rfid) === kodeNorm)
      ) : null;

      if (siswa) {
        if (!isAktifStatus_(siswa.status)) {
          dilewati++;
          if (dilewatiDetail.length < 10) dilewatiDetail.push(siswa.nama + ' (status ' + siswa.status + ' tidak aktif)');
          return;
        }
        const sesiHint = String(data.tipe_tap || 'PAGI').toUpperCase();
        const nisStr = String(siswa.nis).trim();
        const keyDay = tglTap + '|' + nisStr;
        if (!siswaLogMap[keyDay]) siswaLogMap[keyDay] = { pagi: null, pulang: null };
        const rec = siswaLogMap[keyDay];

        const dispItem = String(data.dispensasi || '').trim().toUpperCase();
        const hasKetIzinSakit = ketIzinSakitSet.has(keyDay);
        const isDisp = Boolean(dispItem) || hasKetIzinSakit;
        const mNew = menitDariJam_(jamTap);

        if (!rec.pagi && !rec.pulang) {
          const sesiFinal = (sesiHint === 'PULANG') ? 'PULANG' : 'PAGI';
          const rawStatus = hitungStatusSiswa_(jamTap, sesiFinal, setting, tglTap);
          const statusFinal = (sesiFinal === 'PAGI' && rawStatus === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawStatus;
          const obj = {
            id_log: makeId_('GRB'), timestamp: tstamp, tanggal: tglTap,
            nis: nisStr, nama: siswa.nama, kelas: siswa.kelas,
            tipe: 'SISWA', sesi: sesiFinal, status: statusFinal,
            petugas: sesi.nama, sumber: data.sumber || 'RFID'
          };
          objekGerbang.push(obj);
          const ref = { rowIdx: -1, objRef: obj, jam: jamTap, status: statusFinal };
          if (sesiFinal === 'PULANG') rec.pulang = ref;
          else rec.pagi = ref;
          rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: sesiFinal, statusSiswa: statusFinal });
          if (sesiFinal === 'PAGI') catatPoinTerlambatJikaPerlu_(siswa, tglTap, jamTap, statusFinal, isDisp);
        } else if (rec.pagi && !rec.pulang) {
          const mPagi = menitDariJam_(rec.pagi.jam);
          const diff = (mNew >= 0 && mPagi >= 0) ? (mNew - mPagi) : 0;

          if (diff >= minJedaSiswa) {
            // Tap lebih akhir >= jeda minimal siswa: otomatis catat sebagai PULANG (meski dari laptop lain berlabel PAGI)
            const statusPulang = hitungStatusSiswa_(jamTap, 'PULANG', setting, tglTap);
            const obj = {
              id_log: makeId_('GRB'), timestamp: tstamp, tanggal: tglTap,
              nis: nisStr, nama: siswa.nama, kelas: siswa.kelas,
              tipe: 'SISWA', sesi: 'PULANG', status: statusPulang,
              petugas: sesi.nama, sumber: data.sumber || 'RFID'
            };
            objekGerbang.push(obj);
            rec.pulang = { rowIdx: -1, objRef: obj, jam: jamTap, status: statusPulang };
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: 'PULANG', statusSiswa: statusPulang });
          } else if (diff <= -minJedaSiswa) {
            // Kasus mati lampu: tap pulang dari Laptop B sempat tersinkron duluan sebagai PAGI, kini tap pagi asli dari PC A masuk!
            const oldJam = rec.pagi.jam;
            const statusPulangOld = hitungStatusSiswa_(oldJam, 'PULANG', setting, tglTap);
            if (rec.pagi.rowIdx > 0) {
              gerbangUpdates[rec.pagi.rowIdx] = Object.assign({}, gerbangUpdates[rec.pagi.rowIdx] || {}, { sesi: 'PULANG', status: statusPulangOld });
            } else if (rec.pagi.objRef) {
              rec.pagi.objRef.sesi = 'PULANG';
              rec.pagi.objRef.status = statusPulangOld;
            }
            rec.pulang = { rowIdx: rec.pagi.rowIdx, objRef: rec.pagi.objRef, jam: oldJam, status: statusPulangOld };

            const rawPagi = hitungStatusSiswa_(jamTap, 'PAGI', setting, tglTap);
            const statusPagi = (rawPagi === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawPagi;
            const objPagi = {
              id_log: makeId_('GRB'), timestamp: tstamp, tanggal: tglTap,
              nis: nisStr, nama: siswa.nama, kelas: siswa.kelas,
              tipe: 'SISWA', sesi: 'PAGI', status: statusPagi,
              petugas: sesi.nama, sumber: data.sumber || 'RFID'
            };
            objekGerbang.push(objPagi);
            rec.pagi = { rowIdx: -1, objRef: objPagi, jam: jamTap, status: statusPagi };
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: 'PAGI', statusSiswa: statusPagi, forceOverwrite: true });
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: oldJam, sesiTap: 'PULANG', statusSiswa: statusPulangOld, forceOverwrite: true });
            if (statusPagi !== 'TERLAMBAT' && ruleTelat) {
              poinKoreksiQueue.push({ tgl: tglTap, nis: nisStr, alasan: 'Jam masuk asli ' + jamTap + ' WIB (tepat waktu)' });
            } else {
              catatPoinTerlambatJikaPerlu_(siswa, tglTap, jamTap, statusPagi, isDisp);
            }
            diperbaiki++;
          } else if (diff < 0) {
            // Sama-sama tap pagi (< jeda minimal), tetapi data dari perangkat ini LEBIH AWAL — pakai jam paling awal agar adil!
            const rawPagi = hitungStatusSiswa_(jamTap, 'PAGI', setting, tglTap);
            const statusPagi = (rawPagi === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawPagi;
            if (rec.pagi.rowIdx > 0) {
              gerbangUpdates[rec.pagi.rowIdx] = Object.assign({}, gerbangUpdates[rec.pagi.rowIdx] || {}, { timestamp: tstamp, status: statusPagi });
            } else if (rec.pagi.objRef) {
              rec.pagi.objRef.timestamp = tstamp;
              rec.pagi.objRef.status = statusPagi;
            }
            rec.pagi.jam = jamTap;
            rec.pagi.status = statusPagi;
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: 'PAGI', statusSiswa: statusPagi, forceOverwrite: true });
            if (statusPagi !== 'TERLAMBAT' && ruleTelat) {
              poinKoreksiQueue.push({ tgl: tglTap, nis: nisStr, alasan: 'Jam masuk awal ' + jamTap + ' WIB (tepat waktu)' });
            }
            diperbaiki++;
          } else {
            dilewati++;
            if (dilewatiDetail.length < 10) dilewatiDetail.push(siswa.nama + ' (tap PAGI ' + tglTap + ' sudah tercatat pukul ' + rec.pagi.jam + ')');
          }
        } else if (!rec.pagi && rec.pulang) {
          const mPulang = menitDariJam_(rec.pulang.jam);
          if (mNew >= 0 && mPulang >= 0 && (mPulang - mNew) >= minJedaSiswa) {
            const rawPagi = hitungStatusSiswa_(jamTap, 'PAGI', setting, tglTap);
            const statusPagi = (rawPagi === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawPagi;
            const objPagi = {
              id_log: makeId_('GRB'), timestamp: tstamp, tanggal: tglTap,
              nis: nisStr, nama: siswa.nama, kelas: siswa.kelas,
              tipe: 'SISWA', sesi: 'PAGI', status: statusPagi,
              petugas: sesi.nama, sumber: data.sumber || 'RFID'
            };
            objekGerbang.push(objPagi);
            rec.pagi = { rowIdx: -1, objRef: objPagi, jam: jamTap, status: statusPagi };
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: 'PAGI', statusSiswa: statusPagi, forceOverwrite: true });
            catatPoinTerlambatJikaPerlu_(siswa, tglTap, jamTap, statusPagi, isDisp);
          } else {
            dilewati++;
            if (dilewatiDetail.length < 10) dilewatiDetail.push(siswa.nama + ' (PULANG ' + tglTap + ' sudah ada)');
          }
        } else {
          // PAGI & PULANG sudah ada: perbarui jam masuk jika tap susulan ternyata lebih awal dari jam masuk tercatat
          const mPagi = menitDariJam_(rec.pagi.jam);
          if (mNew >= 0 && mPagi >= 0 && mNew < mPagi) {
            const rawPagi = hitungStatusSiswa_(jamTap, 'PAGI', setting, tglTap);
            const statusPagi = (rawPagi === 'TERLAMBAT' && isDisp) ? 'TEPAT_WAKTU' : rawPagi;
            if (rec.pagi.rowIdx > 0) {
              gerbangUpdates[rec.pagi.rowIdx] = Object.assign({}, gerbangUpdates[rec.pagi.rowIdx] || {}, { timestamp: tstamp, status: statusPagi });
            } else if (rec.pagi.objRef) {
              rec.pagi.objRef.timestamp = tstamp;
              rec.pagi.objRef.status = statusPagi;
            }
            rec.pagi.jam = jamTap;
            rec.pagi.status = statusPagi;
            rekapSiswaQueue.push({ siswa: siswa, tglTap: tglTap, jamTap: jamTap, sesiTap: 'PAGI', statusSiswa: statusPagi, forceOverwrite: true });
            if (statusPagi !== 'TERLAMBAT' && ruleTelat) {
              poinKoreksiQueue.push({ tgl: tglTap, nis: nisStr, alasan: 'Jam masuk awal ' + jamTap + ' WIB (tepat waktu)' });
            }
            diperbaiki++;
          } else {
            dilewati++;
            if (dilewatiDetail.length < 10) dilewatiDetail.push(siswa.nama + ' (Masuk & Pulang ' + tglTap + ' sudah lengkap)');
          }
        }
      } else if (guru) {
        if (!isAktifStatus_(guru.status)) {
          dilewati++;
          if (dilewatiDetail.length < 10) dilewatiDetail.push(guru.nama + ' (akun guru nonaktif)');
          return;
        }
        const keyG = tglTap + '|' + String(guru.id_guru).trim();
        if (!guruLogMap[keyG]) guruLogMap[keyG] = [];
        const listG = guruLogMap[keyG];
        if (listG.some(x => x.jam === jamTap)) {
          dilewati++;
          if (dilewatiDetail.length < 10) dilewatiDetail.push(guru.nama + ' (tap ' + jamTap + ' ' + tglTap + ' sudah ada)');
          return;
        }
        if (listG.length >= 2) {
          // Cek apakah tap baru lebih awal dari jam masuk pertama guru
          listG.sort((a, b) => a.jam.localeCompare(b.jam));
          if (jamTap < listG[0].jam) {
            if (listG[0].rowIdx > 0) {
              guruUpdates[listG[0].rowIdx] = { timestamp: tstamp, jam: jamTap };
            }
            listG[0].jam = jamTap;
            rekapGuruQueue.push({ guru: guru, tglTap: tglTap, jamTap: jamTap });
            diperbaiki++;
          } else {
            dilewati++;
            if (dilewatiDetail.length < 10) dilewatiDetail.push(guru.nama + ' (log guru ' + tglTap + ' sudah lengkap)');
          }
          return;
        }
        if (listG.length === 1) {
          const mFirst = menitDariJam_(listG[0].jam);
          const mNow = menitDariJam_(jamTap);
          if (mFirst >= 0 && mNow >= 0) {
            const diffAbs = Math.abs(mNow - mFirst);
            if (diffAbs < minJedaGuru) {
              if (mNow < mFirst) {
                // Tap pagi lebih awal dari perangkat lain: perbarui agar jam masuk guru akurat
                if (listG[0].rowIdx > 0) {
                  guruUpdates[listG[0].rowIdx] = { timestamp: tstamp, jam: jamTap };
                }
                listG[0].jam = jamTap;
                rekapGuruQueue.push({ guru: guru, tglTap: tglTap, jamTap: jamTap });
                diperbaiki++;
              } else {
                dilewati++;
                if (dilewatiDetail.length < 10) dilewatiDetail.push(guru.nama + ' (tap ' + jamTap + ' kurang dari ' + formatJedaLabel_(minJedaGuru) + ' dari ' + listG[0].jam + ')');
              }
              return;
            }
          }
        }
        listG.push({ rowIdx: -1, jam: jamTap });
        listG.sort((a, b) => a.jam.localeCompare(b.jam));
        objekGuru.push({
          id_log: makeId_('GRH'),
          timestamp: tstamp,
          tanggal: tglTap,
          jam: jamTap,
          id_guru: String(guru.id_guru),
          nama_guru: guru.nama,
          tipe: 'GURU',
          sumber: data.sumber || 'RFID'
        });
        rekapGuruQueue.push({ guru: guru, tglTap: tglTap, jamTap: jamTap });
      } else {
        dilewati++;
        if (dilewatiDetail.length < 10) dilewatiDetail.push('Kode "' + kodeRaw + '" tidak cocok di master server');
      }
    });

    // Terapkan pembaruan baris PRESENSI_GERBANG yang dikoreksi urutannya (multi-perangkat)
    const gerbangUpdKeys = Object.keys(gerbangUpdates);
    if (gerbangUpdKeys.length > 0) {
      const shGerbang = getOrCreateSheet_(ss, SHEET.GERBANG);
      const hG = ensureHeaders_(shGerbang, SHEET.GERBANG).map(h => String(h).trim().toLowerCase());
      const cTs = hG.indexOf('timestamp');
      const cSesi = hG.indexOf('sesi');
      const cStat = hG.indexOf('status');
      gerbangUpdKeys.forEach(rStr => {
        const rIdx = Number(rStr);
        const upd = gerbangUpdates[rStr];
        if (upd.timestamp !== undefined && cTs !== -1) shGerbang.getRange(rIdx, cTs + 1).setNumberFormat('@').setValue(upd.timestamp);
        if (upd.sesi !== undefined && cSesi !== -1) shGerbang.getRange(rIdx, cSesi + 1).setValue(upd.sesi);
        if (upd.status !== undefined && cStat !== -1) shGerbang.getRange(rIdx, cStat + 1).setValue(upd.status);
      });
    }

    if (objekGerbang.length > 0) {
      appendRowsObjects_(SHEET.GERBANG, objekGerbang, ['tanggal', 'nis']);
    }
    if (rekapSiswaQueue.length > 0) {
      prosesRekapSiswaBatch_(shRekapSiswa, rekapSiswaQueue, setting);
    }

    if (poinKoreksiQueue.length > 0 && ruleTelat) {
      terapkanKoreksiPoinMultiPerangkat_(ss, poinKoreksiQueue, ruleTelat.kode);
    }
    if (objekPoinTerlambat.length > 0) {
      appendRowsObjects_(SHEET.POIN, objekPoinTerlambat, ['tanggal', 'nis']);
    }

    const guruUpdKeys = Object.keys(guruUpdates);
    if (guruUpdKeys.length > 0) {
      const shGuruH = getOrCreateSheet_(ss, SHEET.GURU_HADIR);
      const hGh = ensureHeaders_(shGuruH, SHEET.GURU_HADIR).map(h => String(h).trim().toLowerCase());
      const cTs = hGh.indexOf('timestamp');
      const cJam = hGh.indexOf('jam');
      guruUpdKeys.forEach(rStr => {
        const rIdx = Number(rStr);
        const upd = guruUpdates[rStr];
        if (upd.timestamp !== undefined && cTs !== -1) shGuruH.getRange(rIdx, cTs + 1).setNumberFormat('@').setValue(upd.timestamp);
        if (upd.jam !== undefined && cJam !== -1) shGuruH.getRange(rIdx, cJam + 1).setNumberFormat('@').setValue(upd.jam);
      });
    }

    if (objekGuru.length > 0) {
      appendRowsObjects_(SHEET.GURU_HADIR, objekGuru, ['tanggal', 'jam', 'id_guru']);
    }
    if (rekapGuruQueue.length > 0) {
      prosesRekapGuruBatch_(shRekapGuru, rekapGuruQueue, setting);
    }

    // Kirim rangkuman 1 pesan Telegram bila ada siswa terlambat hari ini & fitur aktif
    const hariIniTg = todayStr_();
    const telatHariIniTg = objekGerbang
      .filter(o => o.tanggal === hariIniTg && o.sesi === 'PAGI' && o.status === 'TERLAMBAT')
      .map(o => {
        const pItem = objekPoinTerlambat.find(x => x.nis === o.nis && x.tanggal === o.tanggal);
        return { nama: o.nama, kelas: o.kelas, jam: formatJamSheet(o.timestamp, '-'), potong: pItem ? pItem.poin : 0 };
      });
    if (telatHariIniTg.length > 0) {
      notifTelegramTelatBatch_(setting, telatHariIniTg, sesi.nama);
    }
    if (objekPoinTerlambat.length > 0) {
      objekPoinTerlambat.forEach(pObj => {
        const sSesudah = Number(pObj.saldo_setelah);
        const sSebelum = sSesudah - (Number(pObj.poin) || 0);
        notifTelegramZonaPoin_(setting, { nis: pObj.nis, nama: pObj.nama, kelas: pObj.kelas }, sSebelum, sSesudah, pObj.pasal, pObj.deskripsi, pObj.petugas);
      });
    }

    const totalBaru = objekGerbang.length + objekGuru.length;
    const infoPerbaikan = diperbaiki > 0 ? ', ' + diperbaiki + ' jam masuk/pulang diselaraskan' : '';
    const infoTelat = objekPoinTerlambat.length > 0 ? ', ' + objekPoinTerlambat.length + ' siswa dipotong poin terlambat' : '';
    return {
      ok: true,
      message: 'Sinkronisasi selesai: ' + totalBaru + ' data baru disimpan' + infoPerbaikan + infoTelat + (dilewati ? ', ' + dilewati + ' duplikat/tidak dikenal dilewati.' : '.'),
      data: { siswa: objekGerbang.length, guru: objekGuru.length, diperbaiki: diperbaiki, dilewati: dilewati, potong_terlambat: objekPoinTerlambat.length, dilewati_detail: dilewatiDetail }
    };
  } catch (e) { return { ok: false, message: 'Gagal sinkron: ' + e.message }; }
}

// Jalankan manual dari editor Apps Script untuk menyedot ulang data PRESENSI_GERBANG & PRESENSI_GURU hari ini ke REKAP_SISWA & REKAP_GURU
function SinkronkanRekapHariIni() {
  const ss = SpreadsheetApp.openById(SPREADSHEET_ID);
  const shRekapGuru = getOrCreateSheet_(ss, SHEET.REKAP_GURU);
  const shRekapSiswa = getOrCreateSheet_(ss, SHEET.REKAP_SISWA);
  const hariIni = todayStr_();
  const setting = getPengaturan_(null).data || {};

  const masterSiswa = readAll_(SHEET.SISWA);
  const masterGuru = readAll_(SHEET.GURU);

  // Sedot Siswa (urutkan berdasarkan timestamp/jam)
  const logSiswa = readAll_(SHEET.GERBANG)
    .filter(r => getTanggalBersih_(r.tanggal) === hariIni)
    .sort((a, b) => String(a.timestamp || '').localeCompare(String(b.timestamp || '')));

  logSiswa.forEach(r => {
    const nis = String(r.nis || '').trim();
    const siswa = masterSiswa.find(s => String(s.nis).trim() === nis);
    if (!siswa) return;
    const jam = formatJamSheet(r.jam || r.timestamp, '07:00');
    prosesRekapSiswa_(shRekapSiswa, siswa, hariIni, jam, r.sesi || 'PAGI', setting);
  });

  // Sedot Guru (urutkan berdasarkan jam agar jam_masuk pasti tap paling awal)
  const logGuru = readAll_(SHEET.GURU_HADIR)
    .filter(r => getTanggalBersih_(r.tanggal) === hariIni)
    .sort((a, b) => formatJamSheet(a.jam || a.timestamp, '').localeCompare(formatJamSheet(b.jam || b.timestamp, '')));

  logGuru.forEach(r => {
    const id = String(r.id_guru || '').trim();
    const guru = masterGuru.find(g => String(g.id_guru).trim() === id);
    if (!guru) return;
    const jam = formatJamSheet(r.jam || r.timestamp, '');
    if (jam) prosesRekapGuru_(shRekapGuru, guru, hariIni, jam, setting);
  });
}

// =========================================================
// BOT TELEGRAM GRATIS — PAKET B (NOTIFIKASI + CEK 2 ARAH)
// =========================================================
function tgEsc_(s) {
  return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function tgWaktuUpdate_() {
  return '\n\n<i>🕒 Update: ' + Utilities.formatDate(new Date(), TZ, 'HH:mm:ss') + ' WIB</i>';
}

function tgConfig_(setting) {
  const s = setting || getPengaturan_(null).data || {};
  const aktif = String(s.tg_aktif || 'TIDAK').trim().toUpperCase() === 'YA';
  const token = String(s.tg_bot_token || '').trim();
  const chatPimpinan = String(s.tg_chat_pimpinan || '').trim();
  const chatWali = String(s.tg_chat_walikelas || '').trim();
  const chatPkl = String(s.tg_chat_pkl || '').trim();
  const validatorIds = String(s.tg_validator_ids || '').split(/[\s,;]+/).map(x => x.trim()).filter(Boolean);
  return {
    aktif: aktif && Boolean(token),
    rawAktif: aktif,
    token: token,
    chatPimpinan: chatPimpinan,
    chatWali: chatWali,
    chatPkl: chatPkl,
    notifOsis: String(s.tg_notif_osis || 'YA').trim().toUpperCase() === 'YA',
    notifZona: String(s.tg_notif_zona || 'YA').trim().toUpperCase() === 'YA',
    notifTelat: String(s.tg_notif_telat || 'YA').trim().toUpperCase() === 'YA',
    notifPklRadius: String(s.tg_notif_pkl_radius || 'YA').trim().toUpperCase() === 'YA',
    rekapPagi: String(s.tg_rekap_pagi || 'YA').trim().toUpperCase() === 'YA',
    rekapSore: String(s.tg_rekap_sore || 'YA').trim().toUpperCase() === 'YA',
    rekapMingguan: String(s.tg_rekap_mingguan || 'YA').trim().toUpperCase() === 'YA',
    perintahAktif: String(s.tg_perintah_aktif || 'YA').trim().toUpperCase() === 'YA',
    validasiAktif: String(s.tg_validasi_aktif || 'YA').trim().toUpperCase() === 'YA',
    validatorIds: validatorIds,
    sekolah: String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi').trim()
  };
}

function potongHtmlTelegram_(htmlText) {
  let text = String(htmlText || '');
  if (text.length <= 3950) return text;
  const cut = text.slice(0, 3900);
  const lastNl = cut.lastIndexOf('\n');
  const safe = lastNl > 200 ? cut.slice(0, lastNl) : cut.replace(/<[^>]*$/, '');
  return safe + '\n\n<i>…(ringkasan dipotong otomatis agar muat di Telegram)</i>';
}

function kirimTelegram_(botToken, chatId, htmlText, extraOpts) {
  if (!botToken || !chatId || !htmlText) return { ok: false, message: 'Token / Chat ID kosong.' };
  try {
    const body = {
      chat_id: String(chatId).trim(),
      text: potongHtmlTelegram_(htmlText),
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (extraOpts && extraOpts.reply_markup) body.reply_markup = extraOpts.reply_markup;
    const url = 'https://api.telegram.org/bot' + botToken + '/sendMessage';
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(res.getContentText() || '{}');
    if (parsed.ok) return { ok: true, message: 'Terkirim', result: parsed.result };
    return { ok: false, message: parsed.description || ('HTTP ' + res.getResponseCode()) };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function potongCaptionTelegram_(htmlText) {
  let text = String(htmlText || '');
  if (text.length <= 1000) return text;
  const cut = text.slice(0, 960);
  const lastNl = cut.lastIndexOf('\n');
  const safe = lastNl > 100 ? cut.slice(0, lastNl) : cut.replace(/<[^>]*$/, '');
  return safe + '\n<i>…(dipotong otomatis)</i>';
}

function kirimFotoTelegram_(botToken, chatId, blob, captionHtml, extraOpts) {
  if (!botToken || !chatId || !blob) return { ok: false, message: 'Parameter kirim foto kosong.' };
  try {
    const payload = {
      chat_id: String(chatId).trim(),
      photo: blob,
      caption: potongCaptionTelegram_(captionHtml),
      parse_mode: 'HTML'
    };
    if (extraOpts && extraOpts.reply_markup) {
      payload.reply_markup = JSON.stringify(extraOpts.reply_markup);
    }
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/sendPhoto', {
      method: 'post',
      payload: payload,
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(res.getContentText() || '{}');
    if (parsed.ok) return { ok: true, message: 'Terkirim', result: parsed.result };
    return { ok: false, message: parsed.description || ('HTTP ' + res.getResponseCode()) };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function editTelegramCaption_(botToken, chatId, messageId, captionHtml, replyMarkup) {
  if (!botToken || !chatId || !messageId) return { ok: false, message: 'Parameter edit caption kosong.' };
  try {
    const body = {
      chat_id: String(chatId).trim(),
      message_id: Number(messageId),
      caption: potongCaptionTelegram_(captionHtml),
      parse_mode: 'HTML'
    };
    if (replyMarkup !== undefined) body.reply_markup = replyMarkup;
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/editMessageCaption', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(res.getContentText() || '{}');
    return parsed.ok ? { ok: true } : { ok: false, message: parsed.description || '' };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function editTelegramMessage_(botToken, chatId, messageId, htmlText, replyMarkup) {
  if (!botToken || !chatId || !messageId) return { ok: false, message: 'Parameter edit kosong.' };
  try {
    const body = {
      chat_id: String(chatId).trim(),
      message_id: Number(messageId),
      text: potongHtmlTelegram_(htmlText),
      parse_mode: 'HTML',
      disable_web_page_preview: true
    };
    if (replyMarkup !== undefined) body.reply_markup = replyMarkup;
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/editMessageText', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(body),
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(res.getContentText() || '{}');
    return parsed.ok ? { ok: true } : { ok: false, message: parsed.description || '' };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function jawabCallbackTelegram_(botToken, callbackId, text, showAlert) {
  if (!botToken || !callbackId) return;
  try {
    UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/answerCallbackQuery', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        callback_query_id: String(callbackId),
        text: String(text || '').slice(0, 195),
        show_alert: Boolean(showAlert)
      }),
      muteHttpExceptions: true
    });
  } catch (_) {}
}

function bangunKartuOsisTelegram_(siswa, items, kronologi, petugasNama, batchId, validasiAktif) {
  const list = items || [];
  const pendingItems = list.filter(it => String(it.status || 'MENUNGGU').toUpperCase() === 'MENUNGGU');
  const headerStatus = pendingItems.length > 0 ? 'MENUNGGU VALIDASI' : 'SELESAI DIVALIDASI';
  const headerIcon = pendingItems.length > 0 ? '🔔' : '✅';
  const daftarPasal = list.map((it, i) => {
    const st = String(it.status || 'MENUNGGU').toUpperCase();
    const badge = st === 'YA' ? '✅ <b>DISETUJUI</b>' : (st === 'DITOLAK' ? '❌ <b>DITOLAK</b>' : '⏳ <i>MENUNGGU</i>');
    const infoExtra = it.info ? ' <i>(' + tgEsc_(it.info) + ')</i>' : '';
    return (i + 1) + '. <b>' + tgEsc_(it.kode) + '</b> — ' + tgEsc_(it.deskripsi) + ' (<code>' + it.poinVal + '</code>) · ' + badge + infoExtra;
  }).join('\n');

  let msg =
    headerIcon + ' <b>LAPORAN OSIS (' + headerStatus + ')</b>\n' +
    '👤 Siswa: <b>' + tgEsc_(siswa.nama) + '</b> (' + tgEsc_(siswa.kelas) + ')\n' +
    '🆔 NIS: <code>' + tgEsc_(siswa.nis) + '</code>\n' +
    '📌 Pelanggaran:\n' + daftarPasal + '\n' +
    '📝 Kronologi: ' + tgEsc_(kronologi || '-') + '\n' +
    '👮 Pelapor: ' + tgEsc_(petugasNama || '-');

  const keyboard = [];
  if (validasiAktif && pendingItems.length > 0) {
    msg += '\n\n<i>Pilah langsung di bawah (Setujui / Tolak) atau lewat menu Kedisiplinan → Validasi OSIS:</i>';
    if (list.length === 1 && pendingItems.length === 1) {
      const it = pendingItems[0];
      keyboard.push([
        { text: '✅ Setujui (' + it.poinVal + ' poin)', callback_data: 'os:A:' + it.id_poin },
        { text: '❌ Tolak Laporan', callback_data: 'os:R:' + it.id_poin }
      ]);
    } else {
      pendingItems.slice(0, 6).forEach(it => {
        keyboard.push([
          { text: '✅ Setujui ' + it.kode + ' (' + it.poinVal + ')', callback_data: 'os:A:' + it.id_poin },
          { text: '❌ Tolak ' + it.kode, callback_data: 'os:R:' + it.id_poin }
        ]);
      });
      if (pendingItems.length > 1 && batchId) {
        keyboard.push([
          { text: '✅ Setujui Semua (' + pendingItems.length + ')', callback_data: 'os:AA:' + batchId },
          { text: '❌ Tolak Semua (' + pendingItems.length + ')', callback_data: 'os:RR:' + batchId }
        ]);
      }
    }
  } else if (pendingItems.length > 0) {
    msg += '\n\n<i>Mohon Guru BK / Waka Kesiswaan memvalidasi di menu Kedisiplinan → Validasi OSIS.</i>';
  }
  return { text: msg, reply_markup: { inline_keyboard: keyboard } };
}

function notifTelegramOsisBaru_(setting, siswa, items, kronologi, petugasNama, batchId) {
  try {
    const cfg = tgConfig_(setting);
    if (!cfg.aktif || !cfg.notifOsis || !cfg.chatPimpinan) return;
    const kartu = bangunKartuOsisTelegram_(siswa, items, kronologi, petugasNama, batchId, cfg.validasiAktif);
    kirimTelegram_(cfg.token, cfg.chatPimpinan, kartu.text, { reply_markup: kartu.reply_markup });
  } catch (_) {}
}

function notifTelegramZonaPoin_(setting, siswa, saldoSebelum, saldoSesudah, pasal, deskripsi, petugasNama) {
  try {
    const cfg = tgConfig_(setting);
    if (!cfg.aktif || !cfg.notifZona || !cfg.chatPimpinan) return;
    const zSebelum = hitungZona_(saldoSebelum, setting);
    const zSesudah = hitungZona_(saldoSesudah, setting);
    if (zSesudah.kode === 'HIJAU') return;
    // Kirim peringatan jika siswa baru masuk/turun zona, atau sudah di zona MERAH/KRITIS
    const pindahZona = (zSebelum.kode !== zSesudah.kode);
    if (!pindahZona && zSesudah.kode !== 'MERAH' && zSesudah.kode !== 'KRITIS') return;
    const icon = (zSesudah.kode === 'KRITIS' || zSesudah.kode === 'MERAH') ? '🚨' : '⚠️';
    const msg =
      icon + ' <b>PERINGATAN ZONA POIN SISWA</b>\n' +
      '👤 Siswa: <b>' + tgEsc_(siswa.nama) + '</b> (' + tgEsc_(siswa.kelas) + ')\n' +
      '🆔 NIS: <code>' + tgEsc_(siswa.nis) + '</code>\n' +
      '📉 Saldo Poin: <b>' + saldoSebelum + ' → ' + saldoSesudah + '</b>\n' +
      '🏷️ Status: <b>Zona ' + tgEsc_(zSesudah.kode) + ' (' + tgEsc_(zSesudah.label) + ')</b>\n' +
      '📌 Pemicu: <code>' + tgEsc_(pasal || '-') + '</code> — ' + tgEsc_(deskripsi || '-') + '\n' +
      '👮 Dicatat oleh: ' + tgEsc_(petugasNama || '-');
    kirimTelegram_(cfg.token, cfg.chatPimpinan, msg);
  } catch (_) {}
}

function notifTelegramTelatBatch_(setting, lateList, petugasNama) {
  try {
    const cfg = tgConfig_(setting);
    if (!cfg.aktif || !cfg.notifTelat || !lateList || !lateList.length) return;
    const targetChat = cfg.chatWali || cfg.chatPimpinan;
    if (!targetChat) return;
    const baris = lateList.slice(0, 25).map((x, i) =>
      (i + 1) + '. <b>' + tgEsc_(x.nama) + '</b> (' + tgEsc_(x.kelas) + ') — <code>' + tgEsc_(x.jam) + ' WIB</code>' +
      (x.potong ? ' <i>[' + x.potong + ' poin]</i>' : '')
    ).join('\n');
    const sisa = lateList.length > 25 ? '\n<i>…dan ' + (lateList.length - 25) + ' siswa lainnya.</i>' : '';
    const msg =
      '⏰ <b>RINGKASAN SISWA TERLAMBAT (' + lateList.length + ' Siswa)</b>\n' +
      '📅 Tanggal: ' + todayStr_() + ' | Piket: ' + tgEsc_(petugasNama || '-') + '\n\n' +
      baris + sisa;
    kirimTelegram_(cfg.token, targetChat, msg);
  } catch (_) {}
}

function kumpulkanDataRekapTelegram_(setting) {
  const hariIni = todayStr_();
  const s = setting || getPengaturan_(null).data || {};
  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const guruAktif = readAll_(SHEET.GURU).filter(x => isAktifStatus_(x.status));
  const gerbangPagi = readAll_(SHEET.GERBANG).filter(r => getTanggalBersih_(r.tanggal) === hariIni && String(r.sesi || 'PAGI').toUpperCase() === 'PAGI');
  const sholatHari = readAll_(SHEET.SHOLAT).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
  const ketHari = readAll_(SHEET.KETERANGAN).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
  const poinAll = readAll_(SHEET.POIN);

  const siswaMap = {};
  siswaAktif.forEach(x => { siswaMap[String(x.nis).trim()] = x; });

  const hadirSet = new Set();
  const tepatSet = new Set();
  const telatList = [];
  const telatSet = new Set();
  gerbangPagi.forEach(r => {
    const n = String(r.nis || '').trim();
    if (!siswaMap[n]) return;
    hadirSet.add(n);
    const st = String(r.status || '').toUpperCase();
    if (st === 'TERLAMBAT') {
      if (!telatSet.has(n)) {
        telatSet.add(n);
        telatList.push({ nis: n, nama: siswaMap[n].nama, kelas: siswaMap[n].kelas, jam: formatJamSheet(r.jam || r.timestamp, '-') });
      }
    } else {
      tepatSet.add(n);
    }
  });
  telatList.sort((a, b) => String(a.kelas).localeCompare(String(b.kelas)) || String(a.jam).localeCompare(String(b.jam)));

  const ketMap = {};
  ketHari.forEach(k => {
    const n = String(k.nis || '').trim();
    if (siswaMap[n]) ketMap[n] = { status: String(k.status || '').toUpperCase(), ket: String(k.keterangan || '') };
  });
  const pklAktifMap = getAktifPklNisMap_(hariIni);
  const pklAktifNisList = Object.keys(pklAktifMap).filter(n => siswaMap[n]);
  let pklHadirCount = 0;
  let pklLuarRadiusCount = 0;
  const pklLogsHari = readAll_(SHEET.PRESENSI_PKL).filter(r => {
    const v = String(r.validasi || '').toUpperCase();
    return getTanggalBersih_(r.tanggal) === hariIni &&
      v !== 'MINTA_ULANG' && v !== 'TOLAK_ALPA' && v !== 'DITOLAK';
  });
  const pklHadirSet = new Set();
  const pklLuarSet = new Set();
  pklLogsHari.forEach(r => {
    const n = String(r.nis || '').trim();
    if (String(r.jenis || '').toUpperCase() === 'DATANG' && pklAktifMap[n]) pklHadirSet.add(n);
    if (String(r.status_lokasi || '').toUpperCase() === 'LUAR_RADIUS' && pklAktifMap[n]) pklLuarSet.add(n);
  });
  pklHadirCount = pklHadirSet.size;
  pklLuarRadiusCount = pklLuarSet.size;

  let izin = 0, sakit = 0, alpa = 0;
  const belumList = [];
  siswaAktif.forEach(x => {
    const n = String(x.nis).trim();
    if (hadirSet.has(n)) return;
    if (ketMap[n]) {
      const st = ketMap[n].status;
      if (st === 'IZIN') izin++;
      else if (st === 'SAKIT') sakit++;
      else if (st === 'ALPA') alpa++;
    } else {
      belumList.push({ nis: n, nama: x.nama, kelas: x.kelas, isPkl: Boolean(pklAktifMap[n]) });
    }
  });

  // Guru
  const rekapGuruHari = readAll_(SHEET.REKAP_GURU).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
  const logGuruHari = readAll_(SHEET.GURU_HADIR).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
  const guruHadirMap = {};
  rekapGuruHari.forEach(r => {
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam_masuk, '');
    if (id && jm) guruHadirMap[id] = { masuk: jm, pulang: formatJamSheet(r.jam_pulang, '-') };
  });
  logGuruHari.forEach(r => {
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam || r.timestamp, '');
    if (id && jm && !guruHadirMap[id]) guruHadirMap[id] = { masuk: jm, pulang: '-' };
  });
  const guruHadirList = [];
  const guruBelumList = [];
  guruAktif.forEach(g => {
    const id = String(g.id_guru || '').trim();
    if (guruHadirMap[id]) guruHadirList.push({ nama: g.nama, masuk: guruHadirMap[id].masuk, pulang: guruHadirMap[id].pulang });
    else guruBelumList.push({ nama: g.nama });
  });

  const sholatUnik = new Set(sholatHari.map(r => String(r.nis || '').trim()).filter(n => siswaMap[n]));
  const pendingOsis = poinAll.filter(r => String(r.divalidasi || '').trim().toUpperCase() === 'MENUNGGU');
  const pelanggaranHari = poinAll.filter(r => getTanggalBersih_(r.tanggal) === hariIni && isPoinSah_(r) && Number(r.poin) < 0 && String(r.pasal || '').toUpperCase() !== 'SALDO_AWAL');
  const prestasiHari = poinAll.filter(r => getTanggalBersih_(r.tanggal) === hariIni && isPoinSah_(r) && Number(r.poin) > 0 && String(r.pasal || '').toUpperCase() !== 'SALDO_AWAL');

  return {
    hariIni: hariIni,
    sekolah: String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi'),
    totalSiswa: siswaAktif.length,
    hadirCount: hadirSet.size,
    tepatCount: tepatSet.size,
    telatList: telatList,
    izin: izin, sakit: sakit, alpa: alpa,
    belumList: belumList,
    pklTotal: pklAktifNisList.length,
    pklHadir: pklHadirCount,
    pklLuarRadius: pklLuarRadiusCount,
    totalGuru: guruAktif.length,
    guruHadirList: guruHadirList,
    guruBelumList: guruBelumList,
    sholatUnik: sholatUnik.size,
    pendingOsis: pendingOsis,
    pelanggaranHari: pelanggaranHari.length,
    prestasiHari: prestasiHari.length
  };
}

function bangunRekapPagiPimpinan_(d) {
  const pctSiswa = d.totalSiswa ? Math.round((d.hadirCount / d.totalSiswa) * 100) : 0;
  const pctGuru = d.totalGuru ? Math.round((d.guruHadirList.length / d.totalGuru) * 100) : 0;
  let txt =
    '📋 <b>REKAP KEHADIRAN PAGI (PIMPINAN &amp; BK)</b>\n' +
    '🏫 ' + tgEsc_(d.sekolah) + ' | 📅 ' + d.hariIni + '\n\n' +
    '👨‍🎓 <b>Siswa Hadir:</b> ' + d.hadirCount + ' / ' + d.totalSiswa + ' (' + pctSiswa + '%)\n' +
    '• Tepat Waktu: <b>' + d.tepatCount + '</b> | Terlambat: <b>' + d.telatList.length + '</b>\n' +
    '• Izin: ' + d.izin + ' | Sakit: ' + d.sakit + ' | Alpa: ' + d.alpa + '\n' +
    '• Belum Ada Kabar: <b>' + d.belumList.length + '</b> siswa\n';
  if (d.pklTotal > 0) {
    txt += '🏥 <b>PKL Aktif:</b> Hadir <b>' + d.pklHadir + ' / ' + d.pklTotal + '</b>' + (d.pklLuarRadius > 0 ? ' (⚠️ ' + d.pklLuarRadius + ' luar radius)' : '') + '\n';
  }
  txt += '\n👩‍🏫 <b>Guru/Staf Hadir:</b> ' + d.guruHadirList.length + ' / ' + d.totalGuru + ' (' + pctGuru + '%)';

  if (d.guruBelumList.length > 0) {
    txt += '\n⏳ <b>Guru Belum Absen (' + d.guruBelumList.length + '):</b> ' +
      d.guruBelumList.slice(0, 15).map(g => tgEsc_(g.nama)).join(', ') +
      (d.guruBelumList.length > 15 ? ', …' : '');
  }
  if (d.telatList.length > 0) {
    txt += '\n\n⏰ <b>Siswa Terlambat (' + d.telatList.length + '):</b>\n' +
      d.telatList.slice(0, 20).map((t, i) => (i + 1) + '. ' + tgEsc_(t.nama) + ' (' + tgEsc_(t.kelas) + ') — ' + t.jam).join('\n') +
      (d.telatList.length > 20 ? '\n<i>…dan ' + (d.telatList.length - 20) + ' lainnya.</i>' : '');
  }
  if (d.pendingOsis.length > 0) {
    txt += '\n\n🔔 <b>Antrean Validasi OSIS:</b> ' + d.pendingOsis.length + ' laporan menunggu dicek BK/Wakasis.';
  }
  return txt;
}

function bangunRekapPagiWaliKelas_(d) {
  const pctSiswa = d.totalSiswa ? Math.round((d.hadirCount / d.totalSiswa) * 100) : 0;
  let txt =
    '📋 <b>REKAP KEHADIRAN SISWA (WALI KELAS)</b>\n' +
    '🏫 ' + tgEsc_(d.sekolah) + ' | 📅 ' + d.hariIni + '\n\n' +
    '✅ Hadir: <b>' + d.hadirCount + ' / ' + d.totalSiswa + '</b> (' + pctSiswa + '%)\n' +
    '⏰ Terlambat: <b>' + d.telatList.length + '</b> | 📝 Izin/Sakit/Alpa: ' + d.izin + '/' + d.sakit + '/' + d.alpa + '\n' +
    '⚠️ Belum Ada Kabar: <b>' + d.belumList.length + '</b> siswa';
  if (d.pklTotal > 0) {
    txt += '\n🏥 PKL Aktif: Hadir <b>' + d.pklHadir + ' / ' + d.pklTotal + '</b>' + (d.pklLuarRadius > 0 ? ' (⚠️ ' + d.pklLuarRadius + ' luar radius)' : '');
  }

  if (d.telatList.length > 0) {
    txt += '\n\n⏰ <b>Daftar Terlambat:</b>\n' +
      d.telatList.slice(0, 25).map((t, i) => (i + 1) + '. ' + tgEsc_(t.nama) + ' (' + tgEsc_(t.kelas) + ') — ' + t.jam).join('\n');
  }
  if (d.belumList.length > 0) {
    const perKelas = {};
    d.belumList.forEach(b => {
      if (!perKelas[b.kelas]) perKelas[b.kelas] = [];
      perKelas[b.kelas].push(b.nama + (b.isPkl ? ' [PKL]' : ''));
    });
    const kelasKeys = Object.keys(perKelas).sort();
    txt += '\n\n⚠️ <b>Belum Hadir / Belum Ada Keterangan:</b>\n';
    kelasKeys.slice(0, 15).forEach(k => {
      const names = perKelas[k];
      txt += '• <b>' + tgEsc_(k) + ' (' + names.length + '):</b> ' + names.slice(0, 6).map(tgEsc_).join(', ') + (names.length > 6 ? ', …' : '') + '\n';
    });
    txt += '\n<i>Mohon Wali Kelas melengkapi keterangan Izin/Sakit/Alpa di aplikasi BKCSiplin.</i>';
  }
  return txt;
}

function bangunRekapSorePimpinan_(d) {
  const pctSiswa = d.totalSiswa ? Math.round((d.hadirCount / d.totalSiswa) * 100) : 0;
  const pctSholat = d.totalSiswa ? Math.min(100, Math.round((d.sholatUnik / d.totalSiswa) * 100)) : 0;
  let txt =
    '🌇 <b>REKAP PENUTUP HARIAN</b>\n' +
    '🏫 ' + tgEsc_(d.sekolah) + ' | 📅 ' + d.hariIni + '\n\n' +
    '👨‍🎓 Kehadiran Siswa: <b>' + d.hadirCount + ' / ' + d.totalSiswa + '</b> (' + pctSiswa + '%)\n' +
    '• Tepat: ' + d.tepatCount + ' | Telat: ' + d.telatList.length + ' | I/S/A: ' + d.izin + '/' + d.sakit + '/' + d.alpa + '\n';
  if (d.pklTotal > 0) {
    txt += '🏥 PKL Aktif: Hadir <b>' + d.pklHadir + ' / ' + d.pklTotal + '</b>' + (d.pklLuarRadius > 0 ? ' (⚠️ ' + d.pklLuarRadius + ' luar radius)' : '') + '\n';
  }
  txt +=
    '👩‍🏫 Kehadiran Guru: <b>' + d.guruHadirList.length + ' / ' + d.totalGuru + '</b>\n' +
    '🕌 Partisipasi Sholat: <b>' + d.sholatUnik + ' siswa</b> (' + pctSholat + '%)\n' +
    '⚖️ Kedisiplinan Hari Ini: <b>' + d.pelanggaranHari + '</b> pelanggaran · <b>' + d.prestasiHari + '</b> prestasi';
  if (d.pendingOsis.length > 0) {
    txt += '\n\n🔔 <b>Pengingat:</b> Masih ada <b>' + d.pendingOsis.length + ' laporan OSIS</b> belum divalidasi.';
  }
  return txt;
}

function bangunRekapMingguanPimpinan_(setting) {
  const s = setting || getPengaturan_(null).data || {};
  const sekolah = String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi');
  const now = new Date();
  const dowMap = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  const dow = dowMap[Utilities.formatDate(now, TZ, 'EEE')] || 1;
  const mondayDate = new Date(now.getTime() - (dow - 1) * 86400000);
  const tglMulai = Utilities.formatDate(mondayDate, TZ, 'yyyy-MM-dd');
  const tglAkhir = todayStr_();

  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const guruAktif = readAll_(SHEET.GURU).filter(x => isAktifStatus_(x.status));
  const siswaMap = {};
  const totalPerKelas = {};
  siswaAktif.forEach(x => {
    const nis = String(x.nis || '').trim();
    const kls = String(x.kelas || 'TANPA KELAS').trim();
    if (nis) {
      siswaMap[nis] = { nama: x.nama, kelas: kls };
      totalPerKelas[kls] = (totalPerKelas[kls] || 0) + 1;
    }
  });
  const guruIdSet = new Set(guruAktif.map(g => String(g.id_guru || '').trim()).filter(Boolean));

  const gerbangPekan = readAll_(SHEET.GERBANG).filter(r => {
    const t = getTanggalBersih_(r.tanggal);
    return t >= tglMulai && t <= tglAkhir && String(r.sesi || 'PAGI').toUpperCase() === 'PAGI';
  });
  const sholatPekan = readAll_(SHEET.SHOLAT).filter(r => {
    const t = getTanggalBersih_(r.tanggal);
    return t >= tglMulai && t <= tglAkhir;
  });
  const rekapGuruPekan = readAll_(SHEET.REKAP_GURU).filter(r => {
    const t = getTanggalBersih_(r.tanggal);
    return t >= tglMulai && t <= tglAkhir;
  });
  const logGuruPekan = readAll_(SHEET.GURU_HADIR).filter(r => {
    const t = getTanggalBersih_(r.tanggal);
    return t >= tglMulai && t <= tglAkhir;
  });
  const poinAll = readAll_(SHEET.POIN);

  const hariSiswaMap = {};   // tgl -> Set(nis)
  const kelasHadirHari = {}; // kelas -> { hadirSum, telatSum }
  const telatPerSiswa = {};  // nis -> Set(tgl)
  gerbangPekan.forEach(r => {
    const t = getTanggalBersih_(r.tanggal);
    const nis = String(r.nis || '').trim();
    const sw = siswaMap[nis];
    if (!t || !sw) return;
    if (!hariSiswaMap[t]) hariSiswaMap[t] = new Set();
    const belumHariIni = !hariSiswaMap[t].has(nis);
    if (belumHariIni) {
      hariSiswaMap[t].add(nis);
      if (!kelasHadirHari[sw.kelas]) kelasHadirHari[sw.kelas] = { hadirSum: 0, telatSum: 0 };
      kelasHadirHari[sw.kelas].hadirSum++;
    }
    if (String(r.status || '').toUpperCase() === 'TERLAMBAT') {
      if (!telatPerSiswa[nis]) telatPerSiswa[nis] = new Set();
      if (!telatPerSiswa[nis].has(t)) {
        telatPerSiswa[nis].add(t);
        if (!kelasHadirHari[sw.kelas]) kelasHadirHari[sw.kelas] = { hadirSum: 0, telatSum: 0 };
        kelasHadirHari[sw.kelas].telatSum++;
      }
    }
  });

  const hariGuruMap = {}; // tgl -> Set(id_guru)
  rekapGuruPekan.forEach(r => {
    const t = getTanggalBersih_(r.tanggal);
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam_masuk, '');
    if (t && id && jm && guruIdSet.has(id)) {
      if (!hariGuruMap[t]) hariGuruMap[t] = new Set();
      hariGuruMap[t].add(id);
    }
  });
  logGuruPekan.forEach(r => {
    const t = getTanggalBersih_(r.tanggal);
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam || r.timestamp, '');
    if (t && id && jm && guruIdSet.has(id)) {
      if (!hariGuruMap[t]) hariGuruMap[t] = new Set();
      hariGuruMap[t].add(id);
    }
  });

  const hariAktifSet = new Set(Object.keys(hariSiswaMap).concat(Object.keys(hariGuruMap)));
  const hariAktifList = Array.from(hariAktifSet).sort();
  const jmlHari = hariAktifList.length;

  const sholatHariMap = {};
  let totalTapSholat = 0;
  sholatPekan.forEach(r => {
    const t = getTanggalBersih_(r.tanggal);
    const nis = String(r.nis || '').trim();
    if (!t || !siswaMap[nis]) return;
    totalTapSholat++;
    if (!sholatHariMap[t]) sholatHariMap[t] = new Set();
    sholatHariMap[t].add(nis);
  });

  // Poin & zona aktif saat ini
  const poinAwal = Number(s.poin_awal) || 100;
  const saldoMap = {};
  let pelanggaranPekan = 0, prestasiPekan = 0, pendingOsis = 0;
  poinAll.forEach(r => {
    const st = String(r.divalidasi || '').trim().toUpperCase();
    if (st === 'MENUNGGU') pendingOsis++;
    if (!isPoinSah_(r)) return;
    const nis = String(r.nis || '').trim();
    const pVal = Number(r.poin) || 0;
    if (siswaMap[nis]) {
      if (saldoMap[nis] === undefined) saldoMap[nis] = poinAwal;
      saldoMap[nis] += pVal;
    }
    const t = getTanggalBersih_(r.tanggal);
    const pasal = String(r.pasal || '').toUpperCase();
    if (t >= tglMulai && t <= tglAkhir && pasal !== 'SALDO_AWAL') {
      if (pVal < 0) pelanggaranPekan++;
      else if (pVal > 0) prestasiPekan++;
    }
  });

  let cntKritis = 0, cntMerah = 0, cntOranye = 0, cntKuning = 0;
  Object.keys(siswaMap).forEach(nis => {
    const saldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
    const z = hitungZona_(saldo, s).kode;
    if (z === 'KRITIS') cntKritis++;
    else if (z === 'MERAH') cntMerah++;
    else if (z === 'ORANYE') cntOranye++;
    else if (z === 'KUNING') cntKuning++;
  });

  if (jmlHari === 0) {
    return {
      hasData: false,
      text: '📊 <b>REKAP MINGGUAN (' + tglMulai + ' s/d ' + tglAkhir + ')</b>\n🏫 ' + tgEsc_(sekolah) +
        '\n\nℹ️ Belum ada aktivitas presensi yang tercatat pada pekan ini.' + tgWaktuUpdate_()
    };
  }

  let sumHadirSiswa = 0, sumHadirGuru = 0, sumSholatUnik = 0;
  hariAktifList.forEach(t => {
    sumHadirSiswa += (hariSiswaMap[t] ? hariSiswaMap[t].size : 0);
    sumHadirGuru += (hariGuruMap[t] ? hariGuruMap[t].size : 0);
    sumSholatUnik += (sholatHariMap[t] ? sholatHariMap[t].size : 0);
  });
  const avgSiswa = Math.round(sumHadirSiswa / jmlHari);
  const pctSiswa = siswaAktif.length ? Math.round((sumHadirSiswa / (jmlHari * siswaAktif.length)) * 100) : 0;
  const avgGuru = Math.round(sumHadirGuru / jmlHari);
  const pctGuru = guruAktif.length ? Math.round((sumHadirGuru / (jmlHari * guruAktif.length)) * 100) : 0;
  const avgSholat = Math.round(sumSholatUnik / jmlHari);

  // Top 3 Kelas paling disiplin
  const rankingKelas = Object.keys(totalPerKelas).map(kls => {
    const tot = totalPerKelas[kls] || 1;
    const st = kelasHadirHari[kls] || { hadirSum: 0, telatSum: 0 };
    const pct = Math.min(100, Math.round((st.hadirSum / (jmlHari * tot)) * 100));
    return { kelas: kls, pct: pct, telat: st.telatSum };
  }).sort((a, b) => (b.pct - a.pct) || (a.telat - b.telat) || a.kelas.localeCompare(b.kelas, 'id'));

  // Top 5 Siswa paling sering terlambat
  const topTelat = Object.keys(telatPerSiswa).map(nis => ({
    nis: nis,
    nama: siswaMap[nis] ? siswaMap[nis].nama : nis,
    kelas: siswaMap[nis] ? siswaMap[nis].kelas : '-',
    kali: telatPerSiswa[nis].size
  })).sort((a, b) => (b.kali - a.kali) || String(a.kelas).localeCompare(String(b.kelas))).slice(0, 5);

  let txt =
    '📊 <b>REKAP MINGGUAN PIMPINAN &amp; BK</b>\n' +
    '🏫 ' + tgEsc_(sekolah) + '\n' +
    '📅 Periode: <code>' + tglMulai + '</code> s/d <code>' + tglAkhir + '</code> (' + jmlHari + ' hari aktif)\n\n' +
    '👨‍🎓 <b>Rata-rata Hadir Siswa:</b> ' + avgSiswa + '/' + siswaAktif.length + ' (' + pctSiswa + '%)\n' +
    '👩‍🏫 <b>Rata-rata Hadir Guru:</b> ' + avgGuru + '/' + guruAktif.length + ' (' + pctGuru + '%)\n' +
    '🕌 <b>Sholat Pekan Ini:</b> ' + totalTapSholat + ' presensi (rata-rata ' + avgSholat + ' siswa/hari)\n' +
    '⚖️ <b>Kedisiplinan Pekan Ini:</b> ' + pelanggaranPekan + ' pelanggaran · ' + prestasiPekan + ' prestasi\n' +
    '🚨 <b>Posisi Zona Siswa:</b> ⚫ ' + cntKritis + ' Kritis · 🔴 ' + cntMerah + ' Merah · 🟠 ' + cntOranye + ' Oranye · 🟡 ' + cntKuning + ' Kuning';

  if (rankingKelas.length) {
    txt += '\n\n🏆 <b>Top 3 Kelas Paling Disiplin Pekan Ini:</b>\n' +
      rankingKelas.slice(0, 3).map((k, i) =>
        (i === 0 ? '🥇' : (i === 1 ? '🥈' : '🥉')) + ' <b>' + tgEsc_(k.kelas) + '</b> — ' + k.pct + '% hadir' +
        (k.telat ? ' (' + k.telat + ' telat)' : ' (0 telat)')
      ).join('\n');
  }
  if (topTelat.length) {
    txt += '\n\n⏰ <b>Sering Terlambat Pekan Ini:</b>\n' +
      topTelat.map((t, i) => (i + 1) + '. <b>' + tgEsc_(t.nama) + '</b> (' + tgEsc_(t.kelas) + ') — <b>' + t.kali + 'x</b>').join('\n');
  }
  if (pendingOsis > 0) {
    txt += '\n\n🔔 <b>Catatan:</b> Masih ada <b>' + pendingOsis + ' laporan OSIS</b> menunggu validasi.';
  }
  txt += tgWaktuUpdate_();
  return { hasData: true, text: txt };
}

// Fungsi pemicu terjadwal otomatis (pasang 1 klik dari Admin atau menu Triggers Apps Script)
function KirimRekapPagiTelegram() {
  const setting = getPengaturan_(null).data || {};
  const cfg = tgConfig_(setting);
  if (!cfg.aktif || !cfg.rekapPagi) return;
  const d = kumpulkanDataRekapTelegram_(setting);
  // Lewati hari Minggu bila tidak ada aktivitas tap sama sekali (libur)
  const isMinggu = Utilities.formatDate(new Date(), TZ, 'EEE') === 'Sun';
  if (isMinggu && d.hadirCount === 0 && d.guruHadirList.length === 0) return;
  if (cfg.chatPimpinan) kirimTelegram_(cfg.token, cfg.chatPimpinan, bangunRekapPagiPimpinan_(d) + tgWaktuUpdate_(), {
    reply_markup: { inline_keyboard: [
      [{ text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
    ] }
  });
  if (cfg.chatWali && cfg.chatWali !== cfg.chatPimpinan) {
    kirimTelegram_(cfg.token, cfg.chatWali, bangunRekapPagiWaliKelas_(d) + tgWaktuUpdate_(), {
      reply_markup: { inline_keyboard: [
        [{ text: '🏫 Detail Per Kelas', callback_data: 'kl:LIST' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ] }
    });
  }
}

function KirimRekapSoreTelegram() {
  const setting = getPengaturan_(null).data || {};
  const cfg = tgConfig_(setting);
  if (!cfg.aktif || !cfg.rekapSore) return;
  const d = kumpulkanDataRekapTelegram_(setting);
  const isMinggu = Utilities.formatDate(new Date(), TZ, 'EEE') === 'Sun';
  if (isMinggu && d.hadirCount === 0 && d.guruHadirList.length === 0) return;
  if (cfg.chatPimpinan) kirimTelegram_(cfg.token, cfg.chatPimpinan, bangunRekapSorePimpinan_(d) + tgWaktuUpdate_(), {
    reply_markup: { inline_keyboard: [
      [{ text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' }, { text: '🕌 Rekap Sholat', callback_data: 'sh:MAIN' }],
      [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
    ] }
  });
}

function KirimRekapMingguanTelegram() {
  const setting = getPengaturan_(null).data || {};
  const cfg = tgConfig_(setting);
  if (!cfg.aktif || !cfg.rekapMingguan || !cfg.chatPimpinan) return;
  const res = bangunRekapMingguanPimpinan_(setting);
  if (!res.hasData) return;
  kirimTelegram_(cfg.token, cfg.chatPimpinan, res.text, {
    reply_markup: { inline_keyboard: [
      [{ text: '🚨 Siswa Zona Peringatan', callback_data: 'zn:HIGH' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
    ] }
  });
}

function PasangTriggerTelegram() {
  HapusTriggerTelegram();
  ScriptApp.newTrigger('KirimRekapPagiTelegram').timeBased().everyDays(1).atHour(8).inTimezone(TZ).create();
  ScriptApp.newTrigger('KirimRekapSoreTelegram').timeBased().everyDays(1).atHour(16).inTimezone(TZ).create();
  ScriptApp.newTrigger('KirimRekapMingguanTelegram').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(16).inTimezone(TZ).create();
}

function HapusTriggerTelegram() {
  const triggers = ScriptApp.getProjectTriggers();
  triggers.forEach(t => {
    const fn = t.getHandlerFunction();
    if (fn === 'KirimRekapPagiTelegram' || fn === 'KirimRekapSoreTelegram' || fn === 'KirimRekapMingguanTelegram') {
      ScriptApp.deleteTrigger(t);
    }
  });
}

// --- ENDPOINT ADMIN UNTUK PENGATURAN BOT TELEGRAM ---
function tesTelegram_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) return { ok: false, message: 'Hanya Admin/Pimpinan yang berhak menguji Bot Telegram.' };
    const setting = getPengaturan_(null).data || {};
    const botToken = String((p && p.tg_bot_token) || setting.tg_bot_token || '').trim();
    const chatPimpinan = String((p && p.tg_chat_pimpinan) || setting.tg_chat_pimpinan || '').trim();
    const chatWali = String((p && p.tg_chat_walikelas) || setting.tg_chat_walikelas || '').trim();
    const chatPkl = String((p && p.tg_chat_pkl) || setting.tg_chat_pkl || '').trim();
    if (!botToken) return { ok: false, message: 'Bot Token Telegram masih kosong.' };
    if (!chatPimpinan) return { ok: false, message: 'Chat ID Grup Pimpinan & BK masih kosong.' };

    const sekolah = String(setting.nama_sekolah || 'SMK Bhakti Kencana Ciawi');
    const r1 = kirimTelegram_(botToken, chatPimpinan, '✅ <b>TES KONEKSI BERHASIL!</b>\nBot <b>BKCSiplin</b> (' + tgEsc_(sekolah) + ') berhasil terhubung ke <b>Grup Pimpinan &amp; BK</b>.\nDiujikan oleh: ' + tgEsc_(sesi.nama));
    if (!r1.ok) return { ok: false, message: 'Gagal kirim ke Grup Pimpinan & BK: ' + r1.message };

    let infoExtra = '';
    if (chatWali && chatWali !== chatPimpinan) {
      const r2 = kirimTelegram_(botToken, chatWali, '✅ <b>TES KONEKSI BERHASIL!</b>\nBot <b>BKCSiplin</b> (' + tgEsc_(sekolah) + ') berhasil terhubung ke <b>Grup Wali Kelas</b>.\nDiujikan oleh: ' + tgEsc_(sesi.nama));
      if (!r2.ok) return { ok: false, message: 'Grup Pimpinan OK, tapi gagal kirim ke Grup Wali Kelas: ' + r2.message };
      infoExtra += ', Grup Wali Kelas';
    }
    if (chatPkl && chatPkl !== chatPimpinan && chatPkl !== chatWali) {
      const r3 = kirimTelegram_(botToken, chatPkl, '✅ <b>TES KONEKSI BERHASIL!</b>\nBot <b>BKCSiplin</b> (' + tgEsc_(sekolah) + ') berhasil terhubung ke <b>Grup Pembimbing / Pokja PKL</b>.\nDiujikan oleh: ' + tgEsc_(sesi.nama));
      if (!r3.ok) return { ok: false, message: 'Grup sebelumnya OK, tapi gagal kirim ke Grup PKL: ' + r3.message };
      infoExtra += ', Grup PKL';
    }
    return { ok: true, message: 'Pesan tes berhasil terkirim ke Grup Pimpinan & BK' + infoExtra + '!' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function deteksiChatIdTelegram_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) return { ok: false, message: 'Hanya Admin/Pimpinan yang berhak.' };
    const setting = getPengaturan_(null).data || {};
    const botToken = String((p && p.tg_bot_token) || setting.tg_bot_token || '').trim();
    if (!botToken) return { ok: false, message: 'Isi Bot Token dari @BotFather terlebih dahulu.' };
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/getUpdates?limit=25', { muteHttpExceptions: true });
    const parsed = JSON.parse(res.getContentText() || '{}');
    if (!parsed.ok) {
      const desc = String(parsed.description || '');
      if (desc.toLowerCase().indexOf('webhook') !== -1) {
        return { ok: false, message: 'Webhook 2 arah sedang aktif sehingga Deteksi Otomatis tidak bisa membaca getUpdates. Matikan Webhook sementara atau isi Chat ID manual.' };
      }
      return { ok: false, message: 'Telegram error: ' + desc };
    }
    const chatsMap = {};
    (parsed.result || []).forEach(u => {
      const m = u.message || u.edited_message || u.my_chat_member;
      const ch = m && m.chat;
      if (ch && ch.id !== undefined) {
        chatsMap[String(ch.id)] = {
          id: String(ch.id),
          title: ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(' ') || ch.username || String(ch.id),
          type: ch.type || ''
        };
      }
    });
    const list = Object.values(chatsMap);
    if (!list.length) {
      return { ok: false, message: 'Belum ada grup/chat terdeteksi. Pastikan bot sudah dimasukkan ke grup lalu kirim 1 pesan apa saja (misal "halo") di grup tersebut, lalu klik Deteksi lagi.' };
    }
    return { ok: true, message: 'Ditemukan ' + list.length + ' grup/chat.', data: list };
  } catch (e) { return { ok: false, message: e.message }; }
}

function setWebhookTelegram_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) return { ok: false, message: 'Hanya Admin/Pimpinan yang berhak.' };
    const setting = getPengaturan_(null).data || {};
    const botToken = String((p && p.tg_bot_token) || setting.tg_bot_token || '').trim();
    if (!botToken) return { ok: false, message: 'Isi Bot Token terlebih dahulu.' };
    const aktif = !(p && p.aktif === false);
    if (!aktif) {
      const rDel = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/deleteWebhook', { muteHttpExceptions: true });
      const jDel = JSON.parse(rDel.getContentText() || '{}');
      return jDel.ok ? { ok: true, message: 'Webhook 2 arah dimatikan.' } : { ok: false, message: jDel.description || 'Gagal mematikan webhook.' };
    }
    const webhookUrl = String((p && p.webhook_url) || ScriptApp.getService().getUrl() || '').trim();
    if (!webhookUrl) return { ok: false, message: 'URL Web App Apps Script tidak terdeteksi.' };
    const res = UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/setWebhook', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ url: webhookUrl, allowed_updates: ['message', 'callback_query'], drop_pending_updates: true }),
      muteHttpExceptions: true
    });
    const parsed = JSON.parse(res.getContentText() || '{}');
    if (!parsed.ok) return { ok: false, message: 'Gagal set Webhook: ' + (parsed.description || 'Unknown') };
    // Daftarkan daftar perintah agar muncul otomatis saat mengetik "/" di Telegram
    try {
      UrlFetchApp.fetch('https://api.telegram.org/bot' + botToken + '/setMyCommands', {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify({
          commands: [
            { command: 'menu', description: 'Panel tombol utama BKCSiplin (bisa di-Pin)' },
            { command: 'rekap', description: 'Ringkasan kehadiran hari ini' },
            { command: 'kelas', description: 'Rekap kehadiran per kelas (pilih tombol)' },
            { command: 'pkl', description: 'Monitoring PKL (atau /pkl nama tempat/pembimbing)' },
            { command: 'sholat', description: 'Rekap sholat & siswa belum sholat' },
            { command: 'telat', description: 'Daftar siswa terlambat hari ini' },
            { command: 'belum', description: 'Siswa belum hadir & belum ada kabar' },
            { command: 'cek', description: 'Cek siswa: /cek Nama atau NIS' },
            { command: 'guru', description: 'Rekap kehadiran guru (Grup Pimpinan)' },
            { command: 'pending', description: 'Pilah & sahkan laporan OSIS (Grup Pimpinan)' },
            { command: 'zona', description: 'Siswa zona Kritis/Merah/Oranye/Kuning (Grup 1)' },
            { command: 'id', description: 'Lihat User ID Telegram Anda' },
            { command: 'bantuan', description: 'Daftar perintah Bot BKCSiplin' }
          ]
        }),
        muteHttpExceptions: true
      });
    } catch (_) {}
    return { ok: true, message: 'Perintah 2 arah & tombol interaktif (Webhook) berhasil diaktifkan! Kini tersedia /menu, /rekap, /kelas, /pkl, /sholat, /telat, /belum, /cek, /guru, /pending, /zona, /id.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function kirimRekapTelegramManual_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) return { ok: false, message: 'Hanya Admin/Pimpinan yang berhak.' };
    const setting = getPengaturan_(null).data || {};
    const cfg = tgConfig_(setting);
    if (!cfg.token || !cfg.chatPimpinan) return { ok: false, message: 'Simpan Bot Token dan Chat ID Grup terlebih dahulu.' };
    const jenis = String((p && p.jenis) || 'pagi').toLowerCase();
    if (jenis === 'mingguan') {
      const resM = bangunRekapMingguanPimpinan_(setting);
      const rM = kirimTelegram_(cfg.token, cfg.chatPimpinan, resM.text, {
        reply_markup: { inline_keyboard: [
          [{ text: '🚨 Siswa Zona Peringatan', callback_data: 'zn:HIGH' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
        ] }
      });
      return rM.ok ? { ok: true, message: 'Rekap Mingguan berhasil dikirim ke Grup Pimpinan & BK.' } : { ok: false, message: rM.message };
    }
    const d = kumpulkanDataRekapTelegram_(setting);
    const btnKelas = { reply_markup: { inline_keyboard: [
      [{ text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
    ] } };
    if (jenis === 'sore') {
      const r = kirimTelegram_(cfg.token, cfg.chatPimpinan, bangunRekapSorePimpinan_(d) + tgWaktuUpdate_(), {
        reply_markup: { inline_keyboard: [
          [{ text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' }, { text: '🕌 Rekap Sholat', callback_data: 'sh:MAIN' }],
          [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
        ] }
      });
      return r.ok ? { ok: true, message: 'Rekap Sore berhasil dikirim ke Grup Pimpinan & BK.' } : { ok: false, message: r.message };
    }
    const r1 = kirimTelegram_(cfg.token, cfg.chatPimpinan, bangunRekapPagiPimpinan_(d) + tgWaktuUpdate_(), btnKelas);
    if (!r1.ok) return { ok: false, message: 'Gagal kirim: ' + r1.message };
    if (cfg.chatWali && cfg.chatWali !== cfg.chatPimpinan) {
      kirimTelegram_(cfg.token, cfg.chatWali, bangunRekapPagiWaliKelas_(d) + tgWaktuUpdate_(), btnKelas);
    }
    return { ok: true, message: 'Rekap Pagi berhasil dikirim ke Grup Telegram.' };
  } catch (e) { return { ok: false, message: e.message }; }
}

function aturJadwalTelegram_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isAdminRole_(sesi.role)) return { ok: false, message: 'Hanya Admin/Pimpinan yang berhak.' };
    const pasang = !(p && p.aktif === false);
    if (pasang) {
      PasangTriggerTelegram();
      return { ok: true, message: 'Jadwal otomatis Rekap Pagi (08:00), Sore (16:00) & Mingguan (Jumat 16:00 WIB) berhasil dipasang!' };
    } else {
      HapusTriggerTelegram();
      return { ok: true, message: 'Semua jadwal otomatis Rekap Telegram telah dimatikan.' };
    }
  } catch (e) {
    return { ok: false, message: 'Gagal mengatur trigger otomatis: ' + e.message + ' (Anda juga bisa jalankan fungsi PasangTriggerTelegram 1x dari editor Apps Script).' };
  }
}

// --- REKAP PER KELAS INTERAKTIF (/kelas & TOMBOL) ---
function kumpulkanDataPerKelasTelegram_(setting) {
  const hariIni = todayStr_();
  const s = setting || getPengaturan_(null).data || {};
  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const kelasMaster = readAll_(SHEET.KELAS);
  const gerbangPagi = readAll_(SHEET.GERBANG).filter(r => getTanggalBersih_(r.tanggal) === hariIni && String(r.sesi || 'PAGI').toUpperCase() === 'PAGI');
  const sholatHari = readAll_(SHEET.SHOLAT).filter(r => getTanggalBersih_(r.tanggal) === hariIni);
  const ketHari = readAll_(SHEET.KETERANGAN).filter(r => getTanggalBersih_(r.tanggal) === hariIni);

  const waliMap = {};
  kelasMaster.forEach(k => {
    const nm = String(k.nama_kelas || '').trim();
    if (nm) waliMap[nm.toUpperCase()] = String(k.wali_kelas || '').trim();
  });

  const hadirMap = {};
  gerbangPagi.forEach(r => {
    const n = String(r.nis || '').trim();
    if (!n) return;
    if (!hadirMap[n]) {
      hadirMap[n] = {
        status: String(r.status || 'TEPAT_WAKTU').toUpperCase(),
        jam: formatJamSheet(r.jam || r.timestamp, '-')
      };
    }
  });
  const sholatSet = new Set(sholatHari.map(r => String(r.nis || '').trim()).filter(Boolean));
  const ketMap = {};
  ketHari.forEach(k => {
    const n = String(k.nis || '').trim();
    if (n) ketMap[n] = { status: String(k.status || '').toUpperCase(), ket: String(k.keterangan || '').trim() };
  });

  const perKelas = {};
  siswaAktif.forEach(sw => {
    const kls = String(sw.kelas || 'TANPA KELAS').trim();
    if (!perKelas[kls]) {
      perKelas[kls] = {
        kelas: kls,
        wali: waliMap[kls.toUpperCase()] || '-',
        total: 0, hadir: 0, tepat: 0, sholat: 0,
        telat: [], ketList: [], belum: []
      };
    }
    const bucket = perKelas[kls];
    bucket.total++;
    const nis = String(sw.nis || '').trim();
    if (sholatSet.has(nis)) bucket.sholat++;
    if (hadirMap[nis]) {
      bucket.hadir++;
      if (hadirMap[nis].status === 'TERLAMBAT') {
        bucket.telat.push({ nama: sw.nama, jam: hadirMap[nis].jam });
      } else {
        bucket.tepat++;
      }
    } else if (ketMap[nis]) {
      bucket.ketList.push({ nama: sw.nama, status: ketMap[nis].status, ket: ketMap[nis].ket });
    } else {
      bucket.belum.push({ nama: sw.nama });
    }
  });

  const list = Object.values(perKelas).sort((a, b) => a.kelas.localeCompare(b.kelas, 'id'));
  return { hariIni: hariIni, sekolah: String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi'), list: list };
}

function bangunDaftarKelasTelegram_(setting, filterQuery) {
  const data = kumpulkanDataPerKelasTelegram_(setting);
  const q = String(filterQuery || '').trim().toLowerCase();
  const filtered = q ? data.list.filter(k => k.kelas.toLowerCase().indexOf(q) !== -1) : data.list;

  if (!filtered.length) {
    return {
      text: '❌ Kelas dengan kata kunci <b>' + tgEsc_(filterQuery) + '</b> tidak ditemukan.\nKetik <code>/kelas</code> untuk melihat semua kelas.' + tgWaktuUpdate_(),
      reply_markup: { inline_keyboard: [
        [{ text: '🏫 Tampilkan Semua Kelas', callback_data: 'kl:LIST' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ] }
    };
  }
  if (q && filtered.length === 1) {
    return bangunDetailKelasTelegram_(setting, filtered[0].kelas);
  }

  let txt =
    '🏫 <b>REKAP KEHADIRAN PER KELAS</b>\n' +
    '📅 ' + data.hariIni + (q ? ' · Filter: <code>' + tgEsc_(filterQuery) + '</code>' : '') + '\n\n';
  filtered.slice(0, 30).forEach(k => {
    const pct = k.total ? Math.round((k.hadir / k.total) * 100) : 0;
    const icon = pct >= 90 ? '🟢' : (pct >= 75 ? '🟡' : '🔴');
    txt += icon + ' <b>' + tgEsc_(k.kelas) + '</b>: <b>' + k.hadir + '/' + k.total + '</b> (' + pct + '%)' +
      (k.telat.length ? ' · Telat ' + k.telat.length : '') +
      (k.belum.length ? ' · Belum ' + k.belum.length : '') + '\n';
  });
  txt += '\n<i>Klik tombol kelas di bawah untuk melihat rincian nama siswa:</i>' + tgWaktuUpdate_();

  const keyboard = [];
  const btnClasses = filtered.slice(0, 24);
  for (let i = 0; i < btnClasses.length; i += 2) {
    const row = [];
    const k1 = btnClasses[i];
    row.push({ text: '📘 ' + k1.kelas, callback_data: 'kl:V:' + k1.kelas.slice(0, 48) });
    if (btnClasses[i + 1]) {
      const k2 = btnClasses[i + 1];
      row.push({ text: '📘 ' + k2.kelas, callback_data: 'kl:V:' + k2.kelas.slice(0, 48) });
    }
    keyboard.push(row);
  }
  keyboard.push([
    { text: '🔄 Refresh', callback_data: 'kl:LIST' },
    { text: '📋 Rekap Sekolah', callback_data: 'kl:REKAP' }
  ]);
  keyboard.push([{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]);
  return { text: txt, reply_markup: { inline_keyboard: keyboard } };
}

function bangunDetailKelasTelegram_(setting, kelasKey) {
  const data = kumpulkanDataPerKelasTelegram_(setting);
  const keyLow = String(kelasKey || '').trim().toLowerCase();
  const k = data.list.find(x => x.kelas.toLowerCase() === keyLow) ||
            data.list.find(x => x.kelas.toLowerCase().startsWith(keyLow));
  if (!k) {
    return bangunDaftarKelasTelegram_(setting, '');
  }
  const pct = k.total ? Math.round((k.hadir / k.total) * 100) : 0;
  const izinCnt = k.ketList.filter(x => x.status === 'IZIN').length;
  const sakitCnt = k.ketList.filter(x => x.status === 'SAKIT').length;
  const alpaCnt = k.ketList.filter(x => x.status === 'ALPA').length;

  let txt =
    '📘 <b>DETAIL REKAP KELAS ' + tgEsc_(k.kelas) + '</b>\n' +
    '📅 ' + data.hariIni + ' | 👨‍🏫 Wali Kelas: ' + tgEsc_(k.wali) + '\n\n' +
    '✅ Hadir: <b>' + k.hadir + ' / ' + k.total + '</b> (' + pct + '%)\n' +
    '• Tepat Waktu: <b>' + k.tepat + '</b> | Terlambat: <b>' + k.telat.length + '</b>\n' +
    '• Izin: ' + izinCnt + ' | Sakit: ' + sakitCnt + ' | Alpa: ' + alpaCnt + '\n' +
    '• Belum Ada Kabar: <b>' + k.belum.length + '</b> siswa\n' +
    '• Sholat Tercatat: <b>' + k.sholat + '</b> siswa';

  if (k.telat.length) {
    txt += '\n\n⏰ <b>Terlambat (' + k.telat.length + '):</b>\n' +
      k.telat.slice(0, 20).map((t, i) => (i + 1) + '. ' + tgEsc_(t.nama) + ' (<code>' + tgEsc_(t.jam) + '</code>)').join('\n');
  }
  if (k.ketList.length) {
    txt += '\n\n📝 <b>Izin / Sakit / Alpa (' + k.ketList.length + '):</b>\n' +
      k.ketList.slice(0, 20).map((x, i) => (i + 1) + '. ' + tgEsc_(x.nama) + ' — <b>' + tgEsc_(x.status) + '</b>' + (x.ket ? ' <i>(' + tgEsc_(x.ket) + ')</i>' : '')).join('\n');
  }
  if (k.belum.length) {
    txt += '\n\n⚠️ <b>Belum Ada Kabar (' + k.belum.length + '):</b>\n' +
      k.belum.slice(0, 25).map((b, i) => (i + 1) + '. ' + tgEsc_(b.nama)).join('\n') +
      (k.belum.length > 25 ? '\n<i>…dan ' + (k.belum.length - 25) + ' lainnya.</i>' : '');
  }
  txt += tgWaktuUpdate_();

  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '⬅️ Semua Kelas', callback_data: 'kl:LIST' },
          { text: '🔄 Refresh Kelas', callback_data: 'kl:V:' + k.kelas.slice(0, 48) }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- PANEL MENU UTAMA INTERAKTIF (/menu — BISA DI-PIN DI GRUP) ---
function bangunMenuUtamaTelegram_(isPimpinan, setting) {
  const s = setting || getPengaturan_(null).data || {};
  const sekolah = String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi');
  const hariIni = todayStr_();
  const txt =
    '🏠 <b>PANEL KONTROL BKCSIPLIN</b>\n' +
    '🏫 ' + tgEsc_(sekolah) + ' | 📅 ' + hariIni + '\n\n' +
    'Pilih menu pemantauan di bawah ini — semua rekap diperbarui langsung dari database sekolah.\n' +
    '<i>💡 Tips: Sematkan (Pin) pesan ini di grup agar cukup 1 klik tanpa perlu mengetik perintah.</i>' +
    tgWaktuUpdate_();

  const kb = [
    [
      { text: '📋 Rekap Hari Ini', callback_data: 'mn:REKAP' },
      { text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' }
    ],
    [
      { text: '⏰ Siswa Terlambat', callback_data: 'mn:TELAT' },
      { text: '⚠️ Belum Ada Kabar', callback_data: 'mn:BELUM' }
    ]
  ];
  if (isPimpinan) {
    kb.push([
      { text: '🏥 Rekap PKL', callback_data: 'mn:PKL' },
      { text: '🕌 Rekap Sholat', callback_data: 'sh:MAIN' }
    ]);
    kb.push([
      { text: '👩‍🏫 Kehadiran Guru', callback_data: 'mn:GURU' },
      { text: '🚨 Zona Peringatan', callback_data: 'zn:HIGH' }
    ]);
    kb.push([
      { text: '🔔 Validasi OSIS', callback_data: 'op:REF' }
    ]);
  } else {
    kb.push([
      { text: '🏥 Rekap PKL', callback_data: 'mn:PKL' },
      { text: '🕌 Rekap Sholat', callback_data: 'sh:MAIN' }
    ]);
  }
  return { text: txt, reply_markup: { inline_keyboard: kb } };
}

function bangunRekapSekolahTelegram_(isPimpinan, setting) {
  const d = kumpulkanDataRekapTelegram_(setting);
  const reply = (isPimpinan ? bangunRekapPagiPimpinan_(d) : bangunRekapPagiWaliKelas_(d)) + tgWaktuUpdate_();
  return {
    text: reply,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🏫 Rekap Per Kelas', callback_data: 'kl:LIST' },
          { text: '🔄 Refresh', callback_data: 'mn:REKAP' }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- REKAP CEPAT TERLAMBAT (/telat — BACA 2 SHEET SAJA) ---
function bangunRekapTelatTelegram_(setting) {
  const hariIni = todayStr_();
  const siswaMap = {};
  readAll_(SHEET.SISWA).forEach(x => {
    if (isAktifStatus_(x.status)) siswaMap[String(x.nis || '').trim()] = x;
  });
  const telatSet = new Set();
  const telatList = [];
  readAll_(SHEET.GERBANG).forEach(r => {
    if (getTanggalBersih_(r.tanggal) !== hariIni) return;
    if (String(r.sesi || 'PAGI').toUpperCase() !== 'PAGI') return;
    if (String(r.status || '').toUpperCase() !== 'TERLAMBAT') return;
    const n = String(r.nis || '').trim();
    if (!siswaMap[n] || telatSet.has(n)) return;
    telatSet.add(n);
    telatList.push({ nama: siswaMap[n].nama, kelas: siswaMap[n].kelas, jam: formatJamSheet(r.jam || r.timestamp, '-') });
  });
  telatList.sort((a, b) => String(a.kelas).localeCompare(String(b.kelas), 'id') || String(a.jam).localeCompare(String(b.jam)));

  let txt;
  if (!telatList.length) {
    txt = '✅ Belum ada siswa yang tercatat terlambat hari ini (<code>' + hariIni + '</code>).' + tgWaktuUpdate_();
  } else {
    const listTxt = telatList.slice(0, 35).map((t, i) =>
      (i + 1) + '. <b>' + tgEsc_(t.nama) + '</b> (' + tgEsc_(t.kelas) + ') — <code>' + tgEsc_(t.jam) + ' WIB</code>'
    ).join('\n');
    const sisa = telatList.length > 35 ? '\n<i>…dan ' + (telatList.length - 35) + ' siswa lainnya.</i>' : '';
    txt = '⏰ <b>SISWA TERLAMBAT HARI INI (' + telatList.length + ')</b>\n📅 ' + hariIni + '\n\n' + listTxt + sisa + tgWaktuUpdate_();
  }
  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🔄 Refresh', callback_data: 'mn:TELAT' },
          { text: '🏫 Per Kelas', callback_data: 'kl:LIST' }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- REKAP CEPAT BELUM ADA KABAR (/belum — BACA 3 SHEET SAJA) ---
function bangunRekapBelumTelegram_(setting) {
  const hariIni = todayStr_();
  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const hadirSet = new Set();
  readAll_(SHEET.GERBANG).forEach(r => {
    if (getTanggalBersih_(r.tanggal) === hariIni && String(r.sesi || 'PAGI').toUpperCase() === 'PAGI') {
      hadirSet.add(String(r.nis || '').trim());
    }
  });
  const ketMap = {};
  readAll_(SHEET.KETERANGAN).forEach(k => {
    if (getTanggalBersih_(k.tanggal) === hariIni) {
      ketMap[String(k.nis || '').trim()] = String(k.status || '').toUpperCase();
    }
  });

  const pklAktifMap = getAktifPklNisMap_(hariIni);
  let izin = 0, sakit = 0, alpa = 0;
  const perKelas = {};
  let totalBelum = 0;
  siswaAktif.forEach(sw => {
    const nis = String(sw.nis || '').trim();
    if (!nis || hadirSet.has(nis)) return;
    if (ketMap[nis]) {
      if (ketMap[nis] === 'IZIN') izin++;
      else if (ketMap[nis] === 'SAKIT') sakit++;
      else if (ketMap[nis] === 'ALPA') alpa++;
      return;
    }
    const kls = String(sw.kelas || 'TANPA KELAS').trim();
    if (!perKelas[kls]) perKelas[kls] = [];
    perKelas[kls].push(String(sw.nama || nis) + (pklAktifMap[nis] ? ' [PKL]' : ''));
    totalBelum++;
  });

  let txt = '⚠️ <b>SISWA BELUM HADIR &amp; BELUM ADA KABAR</b>\n📅 ' + hariIni + '\n' +
    '• Belum Ada Kabar: <b>' + totalBelum + '</b> siswa\n' +
    '• Sudah Keterangan: Izin ' + izin + ' | Sakit ' + sakit + ' | Alpa ' + alpa;

  if (totalBelum === 0) {
    txt += '\n\n✅ Semua siswa aktif sudah tercatat hadir atau memiliki keterangan hari ini.';
  } else {
    const keys = Object.keys(perKelas).sort((a, b) => a.localeCompare(b, 'id'));
    txt += '\n\n';
    keys.slice(0, 20).forEach(kls => {
      const names = perKelas[kls].sort((a, b) => a.localeCompare(b, 'id'));
      txt += '📘 <b>' + tgEsc_(kls) + ' (' + names.length + '):</b> ' +
        names.slice(0, 10).map(tgEsc_).join(', ') +
        (names.length > 10 ? ', <i>…+' + (names.length - 10) + '</i>' : '') + '\n';
    });
    if (keys.length > 20) txt += '\n<i>…dan ' + (keys.length - 20) + ' kelas lainnya.</i>';
  }
  txt += tgWaktuUpdate_();

  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🔄 Refresh', callback_data: 'mn:BELUM' },
          { text: '🏫 Detail Per Kelas', callback_data: 'kl:LIST' }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- REKAP CEPAT KEHADIRAN GURU (/guru — BACA 3 SHEET SAJA) ---
function bangunRekapGuruTelegram_(setting) {
  const hariIni = todayStr_();
  const guruAktif = readAll_(SHEET.GURU).filter(x => isAktifStatus_(x.status));
  const guruHadirMap = {};
  readAll_(SHEET.REKAP_GURU).forEach(r => {
    if (getTanggalBersih_(r.tanggal) !== hariIni) return;
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam_masuk, '');
    if (id && jm) guruHadirMap[id] = { masuk: jm, pulang: formatJamSheet(r.jam_pulang, '-') };
  });
  readAll_(SHEET.GURU_HADIR).forEach(r => {
    if (getTanggalBersih_(r.tanggal) !== hariIni) return;
    const id = String(r.id_guru || '').trim();
    const jm = formatJamSheet(r.jam || r.timestamp, '');
    if (id && jm && !guruHadirMap[id]) guruHadirMap[id] = { masuk: jm, pulang: '-' };
  });

  const hadirList = [];
  const belumList = [];
  guruAktif.forEach(g => {
    const id = String(g.id_guru || '').trim();
    if (guruHadirMap[id]) hadirList.push({ nama: g.nama, masuk: guruHadirMap[id].masuk, pulang: guruHadirMap[id].pulang });
    else belumList.push({ nama: g.nama });
  });
  const pct = guruAktif.length ? Math.round((hadirList.length / guruAktif.length) * 100) : 0;

  let txt = '👩‍🏫 <b>KEHADIRAN GURU &amp; STAF (' + hariIni + ')</b>\n' +
    '✅ Hadir: <b>' + hadirList.length + ' / ' + guruAktif.length + '</b> (' + pct + '%)\n';
  if (hadirList.length) {
    txt += '\n<b>Sudah Hadir:</b>\n' + hadirList.slice(0, 25).map((g, i) =>
      (i + 1) + '. ' + tgEsc_(g.nama) + ' (<code>' + g.masuk + '</code>' + (g.pulang && g.pulang !== '-' ? '–<code>' + g.pulang + '</code>' : '') + ')'
    ).join('\n') + (hadirList.length > 25 ? '\n<i>…dan ' + (hadirList.length - 25) + ' lainnya.</i>' : '');
  }
  if (belumList.length) {
    txt += '\n\n⏳ <b>Belum Absen (' + belumList.length + '):</b>\n' +
      belumList.slice(0, 25).map((g, i) => (i + 1) + '. ' + tgEsc_(g.nama)).join('\n') +
      (belumList.length > 25 ? '\n<i>…dan ' + (belumList.length - 25) + ' lainnya.</i>' : '');
  }
  txt += tgWaktuUpdate_();

  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🔄 Refresh', callback_data: 'mn:GURU' },
          { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
        ]
      ]
    }
  };
}

// --- REKAP SHOLAT & DETEKSI BOLOS SHOLAT (/sholat) ---
function bangunRekapSholatTelegram_(setting, mode) {
  const m = String(mode || 'MAIN').toUpperCase();
  const hariIni = todayStr_();
  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const siswaMap = {};
  siswaAktif.forEach(x => {
    const nis = String(x.nis || '').trim();
    if (nis) siswaMap[nis] = { nis: nis, nama: String(x.nama || nis), kelas: String(x.kelas || 'TANPA KELAS').trim() };
  });

  const pklAktifMap = getAktifPklNisMap_(hariIni);
  const hadirPagiSet = new Set();
  readAll_(SHEET.GERBANG).forEach(r => {
    if (
      getTanggalBersih_(r.tanggal) === hariIni &&
      String(r.sesi || 'PAGI').toUpperCase() === 'PAGI' &&
      String(r.sumber || '').toUpperCase() !== 'PKL' &&
      String(r.status || '').toUpperCase() !== 'HADIR_PKL'
    ) {
      const nis = String(r.nis || '').trim();
      if (siswaMap[nis] && !pklAktifMap[nis]) hadirPagiSet.add(nis);
    }
  });

  const udzurSet = new Set();
  readAll_(SHEET.UDZUR).forEach(u => {
    const tMulai = getTanggalBersih_(u.tgl_mulai);
    const tSelesai = getTanggalBersih_(u.tgl_selesai);
    const nis = String(u.nis || '').trim();
    if (nis && siswaMap[nis] && tMulai && tSelesai && tMulai <= hariIni && hariIni <= tSelesai) {
      udzurSet.add(nis);
    }
  });

  const waktuMap = {}; // waktu -> Set(nis)
  const sholatUnikSet = new Set();
  readAll_(SHEET.SHOLAT).forEach(r => {
    if (getTanggalBersih_(r.tanggal) !== hariIni) return;
    const nis = String(r.nis || '').trim();
    if (!siswaMap[nis]) return;
    sholatUnikSet.add(nis);
    const w = String(r.waktu_sholat || 'LAINNYA').trim().toUpperCase();
    if (!waktuMap[w]) waktuMap[w] = new Set();
    waktuMap[w].add(nis);
  });

  // Siswa hadir pagi, belum tercatat sholat sama sekali hari ini, dan tidak udzur syar'i
  const bolosPerKelas = {};
  let totalBolos = 0;
  const perKelas = {};
  siswaAktif.forEach(sw => {
    const nis = String(sw.nis || '').trim();
    const kls = String(sw.kelas || 'TANPA KELAS').trim();
    if (!perKelas[kls]) perKelas[kls] = { kelas: kls, total: 0, hadir: 0, sholat: 0, udzur: 0, bolos: 0 };
    const b = perKelas[kls];
    b.total++;
    const isHadir = hadirPagiSet.has(nis);
    const isSholat = sholatUnikSet.has(nis);
    const isUdzur = udzurSet.has(nis);
    if (isHadir) b.hadir++;
    if (isSholat) b.sholat++;
    if (isUdzur) b.udzur++;
    if (isHadir && !isSholat && !isUdzur) {
      b.bolos++;
      totalBolos++;
      if (!bolosPerKelas[kls]) bolosPerKelas[kls] = [];
      bolosPerKelas[kls].push(String(sw.nama || nis));
    }
  });

  let txt = '';
  if (m === 'KELAS') {
    const listKls = Object.values(perKelas).sort((a, b) => a.kelas.localeCompare(b.kelas, 'id'));
    txt = '🕌 <b>REKAP SHOLAT PER KELAS</b>\n📅 ' + hariIni + '\n\n';
    listKls.slice(0, 30).forEach(k => {
      const target = Math.max(0, k.hadir - k.udzur);
      const pct = target > 0 ? Math.min(100, Math.round((k.sholat / target) * 100)) : (k.sholat > 0 ? 100 : 0);
      const icon = k.hadir === 0 ? '⚪' : (pct >= 85 ? '🟢' : (pct >= 60 ? '🟡' : '🔴'));
      txt += icon + ' <b>' + tgEsc_(k.kelas) + '</b>: Sholat <b>' + k.sholat + '/' + k.hadir + '</b> hadir' +
        (k.udzur ? ' · Udzur ' + k.udzur : '') +
        (k.bolos ? ' · Belum ' + k.bolos : '') + '\n';
    });
  } else if (m === 'BOLOS') {
    txt = '⚠️ <b>HADIR PAGI — BELUM TERCATAT SHOLAT</b>\n📅 ' + hariIni + '\n' +
      '<i>(Siswa yang sudah tap gerbang pagi, tidak sedang Udzur Syar\'i, dan belum tap sholat)</i>\n\n';
    if (totalBolos === 0) {
      txt += '✅ Semua siswa yang hadir pagi hari ini sudah tercatat sholat atau berstatus Udzur Syar\'i.';
    } else {
      txt += 'Total: <b>' + totalBolos + ' siswa</b>\n\n';
      const keys = Object.keys(bolosPerKelas).sort((a, b) => a.localeCompare(b, 'id'));
      keys.slice(0, 18).forEach(kls => {
        const names = bolosPerKelas[kls].sort((a, b) => a.localeCompare(b, 'id'));
        txt += '📘 <b>' + tgEsc_(kls) + ' (' + names.length + '):</b> ' +
          names.slice(0, 10).map(tgEsc_).join(', ') +
          (names.length > 10 ? ', <i>…+' + (names.length - 10) + '</i>' : '') + '\n';
      });
      if (keys.length > 18) txt += '\n<i>…dan ' + (keys.length - 18) + ' kelas lainnya.</i>';
    }
  } else {
    const baseWajib = Math.max(0, hadirPagiSet.size - udzurSet.size);
    const pctSholat = baseWajib > 0
      ? Math.min(100, Math.round((sholatUnikSet.size / baseWajib) * 100))
      : (siswaAktif.length ? Math.min(100, Math.round((sholatUnikSet.size / siswaAktif.length) * 100)) : 0);

    const urutanUtama = ['SUBUH', 'DZUHUR', 'ASHAR', 'MAGHRIB', 'ISYA'];
    const waktuLain = Object.keys(waktuMap).filter(w => !urutanUtama.includes(w)).sort();
    const semuaWaktu = urutanUtama.concat(waktuLain);
    const detailWaktu = semuaWaktu.map(w => {
      const cnt = waktuMap[w] ? waktuMap[w].size : 0;
      const label = w.charAt(0) + w.slice(1).toLowerCase();
      return '• ' + label + ': <b>' + cnt + '</b> siswa';
    }).join('\n');

    txt =
      '🕌 <b>REKAP PRESENSI SHOLAT HARI INI</b>\n' +
      '📅 ' + hariIni + '\n\n' +
      '👨‍🎓 Hadir Gerbang Pagi: <b>' + hadirPagiSet.size + '</b> / ' + siswaAktif.length + ' siswa\n' +
      '✅ Sudah Sholat (Unik): <b>' + sholatUnikSet.size + '</b> siswa (' + pctSholat + '%)\n' +
      '🩺 Udzur Syar\'i Aktif: <b>' + udzurSet.size + '</b> siswa\n' +
      '⚠️ Hadir Pagi Belum Sholat: <b>' + totalBolos + '</b> siswa\n\n' +
      '<b>Rincian Per Waktu Sholat:</b>\n' + detailWaktu;
  }
  txt += tgWaktuUpdate_();

  const refCode = (m === 'KELAS' || m === 'BOLOS') ? ('sh:' + m) : 'sh:MAIN';
  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '🕌 Ringkasan', callback_data: 'sh:MAIN' },
          { text: '🏫 Per Kelas', callback_data: 'sh:KELAS' }
        ],
        [
          { text: '⚠️ Belum Sholat (' + totalBolos + ')', callback_data: 'sh:BOLOS' },
          { text: '🔄 Refresh', callback_data: refCode }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- PANTAUAN SISWA ZONA PERINGATAN (/zona — KHUSUS GRUP 1) ---
function bangunRekapZonaTelegram_(setting, filterMode) {
  const s = setting || getPengaturan_(null).data || {};
  const mode = String(filterMode || 'HIGH').toUpperCase();
  const poinAwal = Number(s.poin_awal) || 100;
  const siswaAktif = readAll_(SHEET.SISWA).filter(x => isAktifStatus_(x.status));
  const saldoMap = {};
  readAll_(SHEET.POIN).forEach(r => {
    if (!isPoinSah_(r)) return;
    const nis = String(r.nis || '').trim();
    if (!nis) return;
    if (saldoMap[nis] === undefined) saldoMap[nis] = poinAwal;
    saldoMap[nis] += (Number(r.poin) || 0);
  });

  const counts = { KRITIS: 0, MERAH: 0, ORANYE: 0, KUNING: 0, HIJAU: 0 };
  const daftar = [];
  siswaAktif.forEach(sw => {
    const nis = String(sw.nis || '').trim();
    const saldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
    const z = hitungZona_(saldo, s);
    if (counts[z.kode] !== undefined) counts[z.kode]++;
    if (z.kode !== 'HIJAU') {
      daftar.push({
        nis: nis,
        nama: String(sw.nama || nis),
        kelas: String(sw.kelas || '-'),
        saldo: saldo,
        zona: z.kode,
        label: z.label
      });
    }
  });
  daftar.sort((a, b) => (a.saldo - b.saldo) || a.kelas.localeCompare(b.kelas, 'id') || a.nama.localeCompare(b.nama, 'id'));

  let filtered = daftar;
  let judulFilter = 'Semua Zona Peringatan';
  if (mode === 'HIGH') {
    filtered = daftar.filter(x => x.zona === 'KRITIS' || x.zona === 'MERAH');
    judulFilter = 'Zona Kritis & Merah';
  } else if (mode === 'MID') {
    filtered = daftar.filter(x => x.zona === 'ORANYE' || x.zona === 'KUNING');
    judulFilter = 'Zona Oranye & Kuning';
  }

  const iconZona = { KRITIS: '⚫', MERAH: '🔴', ORANYE: '🟠', KUNING: '🟡' };
  let txt =
    '🚨 <b>PANTAUAN ZONA POIN SISWA</b>\n' +
    '⚫ Kritis: <b>' + counts.KRITIS + '</b> | 🔴 Merah: <b>' + counts.MERAH + '</b> | 🟠 Oranye: <b>' + counts.ORANYE + '</b> | 🟡 Kuning: <b>' + counts.KUNING + '</b>\n' +
    '🟢 Zona Hijau (Aman): ' + counts.HIJAU + ' siswa\n\n' +
    '<b>Filter: ' + judulFilter + ' (' + filtered.length + ' siswa)</b>\n';

  if (!filtered.length) {
    txt += '\n✅ Tidak ada siswa di kategori ' + judulFilter.toLowerCase() + ' saat ini.';
  } else {
    txt += '\n' + filtered.slice(0, 30).map((x, i) =>
      (i + 1) + '. ' + (iconZona[x.zona] || '⚠️') + ' <b>' + tgEsc_(x.nama) + '</b> (' + tgEsc_(x.kelas) + ') — Saldo <b>' + x.saldo + '</b> [<code>/cek ' + tgEsc_(x.nis) + '</code>]'
    ).join('\n');
    if (filtered.length > 30) {
      txt += '\n<i>…dan ' + (filtered.length - 30) + ' siswa lainnya.</i>';
    }
  }
  txt += tgWaktuUpdate_();

  const refCode = (mode === 'MID' || mode === 'ALL') ? ('zn:' + mode) : 'zn:HIGH';
  return {
    text: txt,
    reply_markup: {
      inline_keyboard: [
        [
          { text: '⚫🔴 Kritis & Merah (' + (counts.KRITIS + counts.MERAH) + ')', callback_data: 'zn:HIGH' },
          { text: '🟠🟡 Oranye & Kuning (' + (counts.ORANYE + counts.KUNING) + ')', callback_data: 'zn:MID' }
        ],
        [
          { text: '📋 Semua Zona (' + daftar.length + ')', callback_data: 'zn:ALL' },
          { text: '🔄 Refresh', callback_data: refCode }
        ],
        [{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ]
    }
  };
}

// --- ANTREAN PENDING OSIS INTERAKTIF (/pending) ---
function bangunPesanPendingTelegram_(setting, cfg) {
  const pending = readAll_(SHEET.POIN).filter(r => String(r.divalidasi || '').trim().toUpperCase() === 'MENUNGGU');
  if (!pending.length) {
    return {
      text: '✅ Tidak ada laporan OSIS yang menunggu validasi saat ini.' + tgWaktuUpdate_(),
      reply_markup: { inline_keyboard: [
        [{ text: '🔄 Cek Ulang', callback_data: 'op:REF' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ] }
    };
  }
  const tampil = pending.slice(0, 8);
  const listTxt = tampil.map((r, i) =>
    (i + 1) + '. <b>' + tgEsc_(r.nama) + '</b> (' + tgEsc_(r.kelas) + ') — <code>' + tgEsc_(r.pasal) + '</code> (<code>' + r.poin + '</code>)\n' +
    '   <i>' + tgEsc_(r.deskripsi || '-') + '</i> · Pelapor: ' + tgEsc_(r.petugas || '-')
  ).join('\n');

  let txt = '🔔 <b>ANTREAN VALIDASI OSIS (' + pending.length + ')</b>\n\n' + listTxt;
  if (pending.length > tampil.length) {
    txt += '\n\n<i>Menampilkan ' + tampil.length + ' dari ' + pending.length + ' antrean.</i>';
  }
  const keyboard = [];
  if (cfg.validasiAktif) {
    txt += '\n\n<i>Pilah langsung di bawah (Setujui / Tolak):</i>';
    tampil.forEach((r, i) => {
      const namaPendek = String(r.nama || '').split(' ')[0].slice(0, 12);
      const idp = String(r.id_poin || '').trim();
      if (idp && idp.length <= 55) {
        keyboard.push([
          { text: '✅ #' + (i + 1) + ' ' + namaPendek + ' (' + r.pasal + ')', callback_data: 'op:A:' + idp },
          { text: '❌ #' + (i + 1) + ' Tolak', callback_data: 'op:R:' + idp }
        ]);
      }
    });
  } else {
    txt += '\n\n<i>Silakan validasi di halaman Kedisiplinan → Validasi OSIS.</i>';
  }
  txt += tgWaktuUpdate_();
  keyboard.push([
    { text: '🔄 Refresh Antrean', callback_data: 'op:REF' },
    { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
  ]);
  return { text: txt, reply_markup: { inline_keyboard: keyboard } };
}

// --- PROSES VALIDASI OSIS DARI TOMBOL TELEGRAM (DENGAN LOCK ANTI KLIK GANDA) ---
function prosesValidasiOsisTelegram_(cfg, setting, actionCode, targetId, fromUser, skipCardBuild) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, alertText: 'Server sedang sibuk memproses klik lain. Coba lagi 2 detik.' };
  }
  try {
    const keputusan = (actionCode === 'A' || actionCode === 'AA') ? 'SETUJU' : 'TOLAK';
    const isBatch = (actionCode === 'AA' || actionCode === 'RR');
    const validatorNama = [fromUser && fromUser.first_name, fromUser && fromUser.last_name].filter(Boolean).join(' ').trim() ||
                          (fromUser && fromUser.username ? '@' + fromUser.username : 'BK/Pimpinan');

    const ss = getSS_();
    const sh = getOrCreateSheet_(ss, SHEET.POIN);
    const headers = ensureHeaders_(sh, SHEET.POIN).map(h => String(h).trim().toLowerCase());
    const d = sh.getDataRange().getValues();
    if (d.length < 2) return { ok: false, alertText: 'Data poin tidak ditemukan.' };

    const iId = headers.indexOf('id_poin');
    const iNis = headers.indexOf('nis');
    const iNama = headers.indexOf('nama');
    const iKelas = headers.indexOf('kelas');
    const iPasal = headers.indexOf('pasal');
    const iDesk = headers.indexOf('deskripsi');
    const iPoin = headers.indexOf('poin');
    const iSaldo = headers.indexOf('saldo_setelah');
    const iPetugas = headers.indexOf('petugas');
    const iValid = headers.indexOf('divalidasi');

    const poinAwal = Number(setting.poin_awal) || 100;
    const saldoMap = {};
    for (let i = 1; i < d.length; i++) {
      const st = String(d[i][iValid] || '').trim().toUpperCase();
      if (st === '' || st === 'YA') {
        const n = String(d[i][iNis] || '').trim();
        if (saldoMap[n] === undefined) saldoMap[n] = poinAwal;
        saldoMap[n] += (Number(d[i][iPoin]) || 0);
      }
    }

    const batchPrefix = isBatch ? targetId : String(targetId || '').replace(/-\d+$/, '');
    const zonaAlertQueue = [];
    let diproses = 0;
    let lastInfo = '';

    for (let i = 1; i < d.length; i++) {
      const idRow = String(d[i][iId !== -1 ? iId : 0] || '').trim();
      const matched = isBatch ? (idRow.indexOf(targetId + '-') === 0) : (idRow === targetId);
      if (!matched) continue;
      const curValid = String(d[i][iValid] || '').trim().toUpperCase();
      if (curValid !== 'MENUNGGU') continue;

      const nis = String(d[i][iNis] || '').trim();
      const nama = iNama !== -1 ? String(d[i][iNama] || nis) : nis;
      const kelas = iKelas !== -1 ? String(d[i][iKelas] || '-') : '-';
      const pasal = iPasal !== -1 ? String(d[i][iPasal] || '') : '';
      const desk = iDesk !== -1 ? String(d[i][iDesk] || '') : '';
      const poinVal = Number(d[i][iPoin]) || 0;
      const origPet = iPetugas !== -1 ? String(d[i][iPetugas] || '').trim() : '';

      if (keputusan === 'SETUJU') {
        const curSaldo = saldoMap[nis] !== undefined ? saldoMap[nis] : poinAwal;
        const newSaldo = curSaldo + poinVal;
        saldoMap[nis] = newSaldo;
        d[i][iSaldo] = newSaldo;
        d[i][iValid] = 'YA';
        d[i][iPetugas] = origPet ? (origPet + ' [✓ TG: ' + validatorNama + ']') : ('TG: ' + validatorNama);
        if (iSaldo !== -1) sh.getRange(i + 1, iSaldo + 1).setValue(newSaldo);
        if (iValid !== -1) sh.getRange(i + 1, iValid + 1).setValue('YA');
        if (iPetugas !== -1) sh.getRange(i + 1, iPetugas + 1).setValue(d[i][iPetugas]);
        lastInfo = 'Saldo ' + nama + ': ' + curSaldo + ' → ' + newSaldo;
        if (newSaldo < curSaldo) {
          zonaAlertQueue.push({
            siswa: { nis: nis, nama: nama, kelas: kelas },
            saldoSebelum: curSaldo, saldoSesudah: newSaldo,
            pasal: pasal, deskripsi: desk, petugas: d[i][iPetugas]
          });
        }
      } else {
        d[i][iValid] = 'DITOLAK';
        d[i][iPetugas] = origPet ? (origPet + ' [✕ TG: ' + validatorNama + ']') : ('✕ TG: ' + validatorNama);
        if (iValid !== -1) sh.getRange(i + 1, iValid + 1).setValue('DITOLAK');
        if (iPetugas !== -1) sh.getRange(i + 1, iPetugas + 1).setValue(d[i][iPetugas]);
        lastInfo = 'Laporan ' + nama + ' (' + pasal + ') ditolak.';
      }
      diproses++;
    }

    if (diproses > 0) {
      catatAudit_({
        id_guru: 'TG:' + String(fromUser && fromUser.id || ''),
        nama_guru: validatorNama,
        aksi: keputusan === 'SETUJU' ? 'VALIDASI_OSIS_SETUJU_TG' : 'VALIDASI_OSIS_TOLAK_TG',
        modul: 'telegram',
        detail: diproses + ' laporan OSIS (' + targetId + ') ' + keputusan + ' via Telegram'
      });
      zonaAlertQueue.forEach(z => {
        notifTelegramZonaPoin_(setting, z.siswa, z.saldoSebelum, z.saldoSesudah, z.pasal, z.deskripsi, z.petugas);
      });
    }

    let updatedCard = null;
    if (!skipCardBuild) {
      const tatibMap = {};
      readAll_(SHEET.TATA_TERTIB).forEach(t => {
        tatibMap[String(t.kode || '').trim().toUpperCase()] = String(t.deskripsi || '').trim();
      });
      const siblingItems = [];
      let siswaCard = null;
      let kronologiCard = '';
      let pelaporCard = '';
      for (let i = 1; i < d.length; i++) {
        const idRow = String(d[i][iId !== -1 ? iId : 0] || '').trim();
        const sameBatch = batchPrefix ? (idRow === targetId || idRow.indexOf(batchPrefix + '-') === 0) : (idRow === targetId);
        if (!sameBatch) continue;
        if (!siswaCard) {
          siswaCard = {
            nis: String(d[i][iNis] || ''),
            nama: iNama !== -1 ? String(d[i][iNama] || '') : '',
            kelas: iKelas !== -1 ? String(d[i][iKelas] || '') : ''
          };
          kronologiCard = iDesk !== -1 ? String(d[i][iDesk] || '') : '';
          pelaporCard = (iPetugas !== -1 ? String(d[i][iPetugas] || '') : '').replace(/\s*\[[✓✕].*$/, '').trim();
        }
        const st = String(d[i][iValid] || 'MENUNGGU').trim().toUpperCase();
        const kode = iPasal !== -1 ? String(d[i][iPasal] || '').trim().toUpperCase() : '';
        const petTagMatch = (iPetugas !== -1 ? String(d[i][iPetugas] || '') : '').match(/\[([✓✕][^\]]+)\]/);
        const infoStr = st === 'YA'
          ? ('Saldo: ' + d[i][iSaldo] + (petTagMatch ? ' · ' + petTagMatch[1] : ''))
          : (st === 'DITOLAK' && petTagMatch ? petTagMatch[1] : '');
        siblingItems.push({
          id_poin: idRow,
          kode: kode,
          deskripsi: tatibMap[kode] || kode,
          poinVal: Number(d[i][iPoin]) || 0,
          status: st,
          info: infoStr
        });
      }
      if (siswaCard) {
        updatedCard = bangunKartuOsisTelegram_(siswaCard, siblingItems, kronologiCard, pelaporCard, batchPrefix, cfg.validasiAktif);
      }
    }

    const alertText = diproses > 0
      ? ((keputusan === 'SETUJU' ? '✅ Disetujui (' + diproses + '). ' : '❌ Ditolak (' + diproses + '). ') + lastInfo)
      : 'ℹ️ Laporan ini sudah diproses sebelumnya.';
    return { ok: true, diproses: diproses, alertText: alertText, updatedCard: updatedCard };
  } finally {
    lock.releaseLock();
  }
}

// --- HANDLER PERINTAH 2 ARAH DI GRUP TELEGRAM ---
function handleTelegramWebhook_(update) {
  try {
    // Anti-duplikat: abaikan jika update_id ini sudah pernah diproses
    if (update && update.update_id !== undefined) {
      const cache = CacheService.getScriptCache();
      const cacheKey = 'tg_upd_' + String(update.update_id);
      if (cache.get(cacheKey)) return;
      cache.put(cacheKey, '1', 21600);
    }
    const msg = update.message || update.edited_message;
    if (!msg || !msg.text || !msg.chat) return;
    const setting = getPengaturan_(null).data || {};
    const cfg = tgConfig_(setting);
    if (!cfg.aktif || !cfg.perintahAktif) return;

    const chatId = String(msg.chat.id).trim();
    const isPimpinan = Boolean(cfg.chatPimpinan && chatId === cfg.chatPimpinan);
    const isWali = Boolean(cfg.chatWali && chatId === cfg.chatWali);
    const isPklGroup = Boolean(cfg.chatPkl && chatId === cfg.chatPkl);
    if (!isPimpinan && !isWali && !isPklGroup) return; // Tolak chat/grup tidak terdaftar secara diam-diam

    const rawText = String(msg.text || '').trim();
    if (!rawText.startsWith('/')) return;
    const parts = rawText.split(/\s+/);
    const cmd = parts[0].split('@')[0].toLowerCase();
    const arg = parts.slice(1).join(' ').trim();

    if (cmd === '/menu') {
      const mPanel = bangunMenuUtamaTelegram_(isPimpinan, setting);
      kirimTelegram_(cfg.token, chatId, mPanel.text, { reply_markup: mPanel.reply_markup });
      return;
    }

    if (cmd === '/start' || cmd === '/help' || cmd === '/bantuan') {
      let bantuan =
        '🤖 <b>PERINTAH BOT BKCSIPLIN</b>\n\n' +
        '• <code>/menu</code> — Panel tombol utama 1 klik (bisa di-Pin di grup)\n' +
        '• <code>/rekap</code> — Ringkasan kehadiran hari ini\n' +
        '• <code>/kelas</code> — Rekap kehadiran per kelas (pilih tombol)\n' +
        '• <code>/pkl</code> — Monitoring PKL (atau <code>/pkl nama tempat/pembimbing</code>)\n' +
        '• <code>/sholat</code> — Rekap sholat &amp; deteksi belum sholat\n' +
        '• <code>/telat</code> — Daftar siswa terlambat hari ini\n' +
        '• <code>/belum</code> — Siswa belum hadir &amp; belum ada kabar\n' +
        '• <code>/cek Nama/NIS</code> — Cek kehadiran &amp; poin siswa (contoh: <code>/cek Budi</code>)';
      if (isPimpinan) {
        bantuan +=
          '\n• <code>/guru</code> — Rekap hadir &amp; guru belum absen\n' +
          '• <code>/pending</code> — Pilah &amp; sahkan antrean laporan OSIS\n' +
          '• <code>/zona</code> — Daftar siswa zona Kritis/Merah/Oranye/Kuning';
      }
      bantuan += '\n• <code>/id</code> — Lihat User ID Telegram Anda';
      kirimTelegram_(cfg.token, chatId, bantuan, {
        reply_markup: { inline_keyboard: [[{ text: '🏠 Buka Panel Menu Utama', callback_data: 'mn:HOME' }]] }
      });
      return;
    }

    if (cmd === '/id') {
      const u = msg.from || {};
      const nm = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || u.username || '-';
      kirimTelegram_(cfg.token, chatId, '🆔 <b>User ID Telegram Anda:</b> <code>' + tgEsc_(u.id || '-') + '</code>\n👤 Nama: ' + tgEsc_(nm) + '\n\n<i>Angka ini bisa ditempel ke kolom "User ID Validator BK/Wakasis" di Admin jika ingin membatasi hak klik tombol validasi OSIS.</i>');
      return;
    }

    if (cmd === '/rekap') {
      const rSek = bangunRekapSekolahTelegram_(isPimpinan, setting);
      kirimTelegram_(cfg.token, chatId, rSek.text, { reply_markup: rSek.reply_markup });
      return;
    }

    if (cmd === '/kelas') {
      const resKls = bangunDaftarKelasTelegram_(setting, arg);
      kirimTelegram_(cfg.token, chatId, resKls.text, { reply_markup: resKls.reply_markup });
      return;
    }

    if (cmd === '/pkl') {
      const rPkl = bangunRekapPklTelegram_(setting, arg);
      kirimTelegram_(cfg.token, chatId, rPkl.text, { reply_markup: rPkl.reply_markup });
      return;
    }

    if (cmd === '/sholat') {
      const sub = arg.toLowerCase();
      const mode = sub.indexOf('kelas') !== -1 ? 'KELAS' : (sub.indexOf('bolos') !== -1 || sub.indexOf('belum') !== -1 ? 'BOLOS' : 'MAIN');
      const rSh = bangunRekapSholatTelegram_(setting, mode);
      kirimTelegram_(cfg.token, chatId, rSh.text, { reply_markup: rSh.reply_markup });
      return;
    }

    if (cmd === '/telat') {
      const rTlt = bangunRekapTelatTelegram_(setting);
      kirimTelegram_(cfg.token, chatId, rTlt.text, { reply_markup: rTlt.reply_markup });
      return;
    }

    if (cmd === '/belum') {
      const rBlm = bangunRekapBelumTelegram_(setting);
      kirimTelegram_(cfg.token, chatId, rBlm.text, { reply_markup: rBlm.reply_markup });
      return;
    }

    if (cmd === '/guru') {
      if (!isPimpinan) {
        kirimTelegram_(cfg.token, chatId, '🔒 Perintah <code>/guru</code> hanya tersedia di Grup Pimpinan &amp; BK.');
        return;
      }
      const rGr = bangunRekapGuruTelegram_(setting);
      kirimTelegram_(cfg.token, chatId, rGr.text, { reply_markup: rGr.reply_markup });
      return;
    }

    if (cmd === '/zona') {
      if (!isPimpinan) {
        kirimTelegram_(cfg.token, chatId, '🔒 Perintah <code>/zona</code> hanya tersedia di Grup Pimpinan &amp; BK.');
        return;
      }
      const subZ = arg.toLowerCase();
      const modeZ = subZ === 'semua' || subZ === 'all' ? 'ALL' : (subZ === 'kuning' || subZ === 'oranye' ? 'MID' : 'HIGH');
      const rZn = bangunRekapZonaTelegram_(setting, modeZ);
      kirimTelegram_(cfg.token, chatId, rZn.text, { reply_markup: rZn.reply_markup });
      return;
    }

    if (cmd === '/pending') {
      if (!isPimpinan) {
        kirimTelegram_(cfg.token, chatId, '🔒 Perintah <code>/pending</code> hanya tersedia di Grup Pimpinan &amp; BK.');
        return;
      }
      const pMsg = bangunPesanPendingTelegram_(setting, cfg);
      kirimTelegram_(cfg.token, chatId, pMsg.text, { reply_markup: pMsg.reply_markup });
      return;
    }

    if (cmd === '/cek') {
      if (!arg || arg.length < 2) {
        kirimTelegram_(cfg.token, chatId, 'ℹ️ Ketik nama atau NIS setelah perintah. Contoh: <code>/cek Budi</code> atau <code>/cek 2024001</code>');
        return;
      }
      const q = arg.toLowerCase();
      const matches = readAll_(SHEET.SISWA).filter(s =>
        isAktifStatus_(s.status) && (String(s.nis).trim().toLowerCase() === q || String(s.nama || '').toLowerCase().indexOf(q) !== -1)
      );
      if (!matches.length) {
        kirimTelegram_(cfg.token, chatId, '❌ Siswa dengan kata kunci <b>' + tgEsc_(arg) + '</b> tidak ditemukan.');
        return;
      }
      if (matches.length > 1 && String(matches[0].nis).trim().toLowerCase() !== q) {
        const pilihan = matches.slice(0, 8).map((s, i) => (i + 1) + '. <b>' + tgEsc_(s.nama) + '</b> (' + tgEsc_(s.kelas) + ') — <code>/cek ' + tgEsc_(s.nis) + '</code>').join('\n');
        kirimTelegram_(cfg.token, chatId, '🔎 Ditemukan ' + matches.length + ' siswa. Pilih salah satu:\n\n' + pilihan);
        return;
      }
      const target = matches.find(s => String(s.nis).trim().toLowerCase() === q) || matches[0];
      const info = getRiwayatSiswaPublik_({ nis: target.nis });
      if (!info.ok || !info.data) {
        kirimTelegram_(cfg.token, chatId, '❌ Gagal mengambil data siswa.');
        return;
      }
      const dt = info.data;
      const hi = dt.hari_ini || {};
      const sholatStr = (hi.sholat && hi.sholat.length) ? hi.sholat.join(', ') : (hi.udzur ? 'Udzur Syar\'i' : 'Belum tercatat');
      const statusHari = hi.jam_masuk && hi.jam_masuk !== '-'
        ? 'Hadir pukul <code>' + hi.jam_masuk + '</code> (' + tgEsc_(hi.status_masuk) + ')' + (hi.jam_pulang && hi.jam_pulang !== '-' ? ', Pulang <code>' + hi.jam_pulang + '</code>' : '')
        : (hi.keterangan_status ? '<b>' + tgEsc_(hi.keterangan_status) + '</b> (' + tgEsc_(hi.keterangan_teks || '-') + ')' : 'Belum tap gerbang');
      const reply =
        '👤 <b>' + tgEsc_(dt.siswa.nama) + '</b> (' + tgEsc_(dt.siswa.kelas) + ')\n' +
        '🆔 NIS: <code>' + tgEsc_(dt.siswa.nis) + '</code>\n\n' +
        '📅 <b>Hari Ini (' + hi.tanggal + '):</b>\n' +
        '• Gerbang: ' + statusHari + '\n' +
        '• Sholat: ' + tgEsc_(sholatStr) + '\n\n' +
        '⭐ <b>Kedisiplinan:</b>\n' +
        '• Saldo Poin: <b>' + dt.saldo_poin + '</b> (Zona ' + tgEsc_(dt.zona.kode) + ' — ' + tgEsc_(dt.zona.label) + ')\n' +
        '• Total Pelanggaran: ' + (dt.ringkasan.pelanggaran || 0) + ' | Prestasi: ' + (dt.ringkasan.prestasi || 0) + '\n' +
        '• Riwayat Hadir: ' + (dt.ringkasan.hadir || 0) + ' hari (Telat: ' + (dt.ringkasan.telat || 0) + ')' +
        tgWaktuUpdate_();
      kirimTelegram_(cfg.token, chatId, reply, {
        reply_markup: { inline_keyboard: [[{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]] }
      });
    }
  } catch (_) {}
}

// --- HANDLER TOMBOL INLINE INTERAKTIF (MENU, KELAS, SHOLAT, ZONA, VALIDASI OSIS) ---
function handleTelegramCallback_(update) {
  try {
    if (update && update.update_id !== undefined) {
      const cache = CacheService.getScriptCache();
      const cacheKey = 'tg_upd_' + String(update.update_id);
      if (cache.get(cacheKey)) return;
      cache.put(cacheKey, '1', 21600);
    }
    const cq = update.callback_query;
    if (!cq || !cq.id || !cq.message || !cq.message.chat) return;
    const setting = getPengaturan_(null).data || {};
    const cfg = tgConfig_(setting);
    if (!cfg.aktif || !cfg.perintahAktif) {
      jawabCallbackTelegram_(cfg.token, cq.id, 'Bot Telegram sedang dinonaktifkan di Pengaturan Admin.', true);
      return;
    }

    const chatId = String(cq.message.chat.id).trim();
    const messageId = cq.message.message_id;
    const isPimpinan = Boolean(cfg.chatPimpinan && chatId === cfg.chatPimpinan);
    const isWali = Boolean(cfg.chatWali && chatId === cfg.chatWali);
    const isPklGroup = Boolean(cfg.chatPkl && chatId === cfg.chatPkl);
    if (!isPimpinan && !isWali && !isPklGroup) {
      jawabCallbackTelegram_(cfg.token, cq.id, 'Grup tidak terdaftar.', true);
      return;
    }

    const dataStr = String(cq.data || '').trim();
    const fromUser = cq.from || {};

    // 1. Panel Menu Utama & Navigasi Cepat (Jawab callback DULUAN agar tombol responsif instan!)
    if (dataStr === 'mn:HOME') {
      jawabCallbackTelegram_(cfg.token, cq.id, 'Membuka Menu Utama…', false);
      const mPanel = bangunMenuUtamaTelegram_(isPimpinan, setting);
      editTelegramMessage_(cfg.token, chatId, messageId, mPanel.text, mPanel.reply_markup);
      return;
    }
    if (dataStr === 'mn:REKAP' || dataStr === 'kl:REKAP') {
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat rekap sekolah…', false);
      const rSek = bangunRekapSekolahTelegram_(isPimpinan, setting);
      editTelegramMessage_(cfg.token, chatId, messageId, rSek.text, rSek.reply_markup);
      return;
    }
    if (dataStr === 'mn:PKL') {
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat monitoring PKL…', false);
      const rPkl = bangunRekapPklTelegram_(setting, '');
      editTelegramMessage_(cfg.token, chatId, messageId, rPkl.text, rPkl.reply_markup);
      return;
    }
    if (dataStr.indexOf('pklt:') === 0) {
      const page = Math.max(0, parseInt(dataStr.slice(5), 10) || 0);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat daftar tempat PKL…', false);
      const rTmp = bangunDaftarTempatPklTelegram_(setting, page, '');
      editTelegramMessage_(cfg.token, chatId, messageId, rTmp.text, rTmp.reply_markup);
      return;
    }
    if (dataStr.indexOf('pkld:') === 0) {
      const idTempatKey = dataStr.slice(5);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat rincian tempat PKL…', false);
      const rDet = bangunDetailTempatPklTelegram_(setting, idTempatKey);
      editTelegramMessage_(cfg.token, chatId, messageId, rDet.text, rDet.reply_markup);
      return;
    }
    if (dataStr.indexOf('pklp:') === 0) {
      const page = Math.max(0, parseInt(dataStr.slice(5), 10) || 0);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat daftar pembimbing PKL…', false);
      const rPem = bangunDaftarPembimbingPklTelegram_(setting, page, '');
      editTelegramMessage_(cfg.token, chatId, messageId, rPem.text, rPem.reply_markup);
      return;
    }
    if (dataStr.indexOf('pklg:') === 0) {
      const idGuruKey = dataStr.slice(5);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat siswa bimbingan PKL…', false);
      const rDetP = bangunDetailPembimbingPklTelegram_(setting, idGuruKey);
      editTelegramMessage_(cfg.token, chatId, messageId, rDetP.text, rDetP.reply_markup);
      return;
    }
    if (dataStr.indexOf('pkla:') === 0) {
      const page = Math.max(0, parseInt(dataStr.slice(5), 10) || 0);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat daftar luar radius & belum absen…', false);
      const rAl = bangunLuarBelumPklTelegram_(setting, page);
      editTelegramMessage_(cfg.token, chatId, messageId, rAl.text, rAl.reply_markup);
      return;
    }
    if (dataStr.indexOf('pklv:') === 0) {
      if (!isPimpinan && !isPklGroup) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Validasi PKL hanya tersedia di Grup Pembimbing PKL atau Grup Pimpinan.', true);
        return;
      }
      const vParts = dataStr.split(':');
      const vAct = String(vParts[1] || '').toUpperCase();
      const vIdLog = vParts.slice(2).join(':').trim();
      if (!['SAH', 'ULG'].includes(vAct) || !vIdLog) {
        jawabCallbackTelegram_(cfg.token, cq.id, 'Data tombol validasi PKL tidak valid.', true);
        return;
      }
      const resVal = prosesValidasiPklTelegram_(vAct, vIdLog, fromUser);
      jawabCallbackTelegram_(cfg.token, cq.id, resVal.alertText || 'Selesai', !resVal.ok || Boolean(resVal.alreadyProcessed));
      if (resVal.updatedCaption) {
        const isPhotoMsg = Boolean(cq.message && cq.message.photo && cq.message.photo.length > 0);
        if (isPhotoMsg) {
          editTelegramCaption_(cfg.token, chatId, messageId, resVal.updatedCaption, { inline_keyboard: [] });
        } else {
          editTelegramMessage_(cfg.token, chatId, messageId, resVal.updatedCaption, { inline_keyboard: [] });
        }
      }
      return;
    }
    if (dataStr === 'mn:TELAT') {
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat siswa terlambat…', false);
      const rTlt = bangunRekapTelatTelegram_(setting);
      editTelegramMessage_(cfg.token, chatId, messageId, rTlt.text, rTlt.reply_markup);
      return;
    }
    if (dataStr === 'mn:BELUM') {
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat siswa belum ada kabar…', false);
      const rBlm = bangunRekapBelumTelegram_(setting);
      editTelegramMessage_(cfg.token, chatId, messageId, rBlm.text, rBlm.reply_markup);
      return;
    }
    if (dataStr === 'mn:GURU') {
      if (!isPimpinan) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Kehadiran guru hanya tersedia di Grup Pimpinan & BK.', true);
        return;
      }
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat kehadiran guru…', false);
      const rGr = bangunRekapGuruTelegram_(setting);
      editTelegramMessage_(cfg.token, chatId, messageId, rGr.text, rGr.reply_markup);
      return;
    }

    // 2. Navigasi Rekap Per Kelas (Grup 1 & Grup 2)
    if (dataStr === 'kl:LIST') {
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat daftar kelas…', false);
      const resKls = bangunDaftarKelasTelegram_(setting, '');
      editTelegramMessage_(cfg.token, chatId, messageId, resKls.text, resKls.reply_markup);
      return;
    }
    if (dataStr.indexOf('kl:V:') === 0) {
      const kelasKey = dataStr.slice(5);
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat kelas ' + kelasKey + '…', false);
      const det = bangunDetailKelasTelegram_(setting, kelasKey);
      editTelegramMessage_(cfg.token, chatId, messageId, det.text, det.reply_markup);
      return;
    }

    // 3. Rekap Sholat & Deteksi Bolos Sholat (Grup 1 & Grup 2)
    if (dataStr.indexOf('sh:') === 0) {
      const shMode = dataStr.slice(3) || 'MAIN';
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memuat rekap sholat…', false);
      const rSh = bangunRekapSholatTelegram_(setting, shMode);
      editTelegramMessage_(cfg.token, chatId, messageId, rSh.text, rSh.reply_markup);
      return;
    }

    // 4. Pantauan Zona Poin Siswa (KHUSUS Grup 1 Pimpinan & BK)
    if (dataStr.indexOf('zn:') === 0) {
      if (!isPimpinan) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Pantauan zona poin hanya tersedia di Grup Pimpinan & BK.', true);
        return;
      }
      const znMode = dataStr.slice(3) || 'HIGH';
      jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Menghitung zona poin siswa…', false);
      const rZn = bangunRekapZonaTelegram_(setting, znMode);
      editTelegramMessage_(cfg.token, chatId, messageId, rZn.text, rZn.reply_markup);
      return;
    }

    // 5. Refresh & Validasi OSIS (KHUSUS Grup 1 Pimpinan & BK)
    if (dataStr === 'op:REF' || dataStr.indexOf('os:') === 0 || dataStr.indexOf('op:') === 0) {
      if (!isPimpinan) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Fitur validasi OSIS hanya tersedia di Grup Pimpinan & BK.', true);
        return;
      }
      if (dataStr === 'op:REF') {
        jawabCallbackTelegram_(cfg.token, cq.id, '⏳ Memperbarui antrean OSIS…', false);
        const pMsg = bangunPesanPendingTelegram_(setting, cfg);
        editTelegramMessage_(cfg.token, chatId, messageId, pMsg.text, pMsg.reply_markup);
        return;
      }
      if (!cfg.validasiAktif) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Validasi OSIS lewat tombol Telegram sedang dimatikan di Pengaturan Admin.', true);
        return;
      }
      // Pengaman opsional User ID Validator (jika diisi di Admin)
      if (cfg.validatorIds.length > 0 && !cfg.validatorIds.includes(String(fromUser.id || '').trim())) {
        jawabCallbackTelegram_(cfg.token, cq.id, '🔒 Hanya Guru BK / Waka Kesiswaan yang terdaftar di Pengaturan Admin yang berhak menyetujui/menolak.', true);
        return;
      }

      const parts = dataStr.split(':');
      const prefix = parts[0]; // 'os' atau 'op'
      const act = parts[1];    // 'A', 'R', 'AA', 'RR'
      const targetId = parts.slice(2).join(':');
      if (!['A', 'R', 'AA', 'RR'].includes(act) || !targetId) {
        jawabCallbackTelegram_(cfg.token, cq.id, 'Data tombol tidak valid.', true);
        return;
      }

      const hasil = prosesValidasiOsisTelegram_(cfg, setting, act, targetId, fromUser, prefix === 'op');
      jawabCallbackTelegram_(cfg.token, cq.id, hasil.alertText || 'Selesai', !hasil.ok || hasil.diproses === 0);

      if (prefix === 'op') {
        const pMsg = bangunPesanPendingTelegram_(setting, cfg);
        editTelegramMessage_(cfg.token, chatId, messageId, pMsg.text, pMsg.reply_markup);
      } else if (hasil.updatedCard) {
        editTelegramMessage_(cfg.token, chatId, messageId, hasil.updatedCard.text, hasil.updatedCard.reply_markup);
      }
      return;
    }

    jawabCallbackTelegram_(cfg.token, cq.id, 'Aksi tidak dikenal.', false);
  } catch (e) {
    try {
      const cq = update && update.callback_query;
      const cfg = tgConfig_(getPengaturan_(null).data || {});
      if (cq && cq.id && cfg.token) jawabCallbackTelegram_(cfg.token, cq.id, 'Gagal memproses: ' + e.message, true);
    } catch (_) {}
  }
}

// =========================================================================
// MODUL PKL (PRAKTIK KERJA LAPANGAN) — BACKEND TERPADU
// =========================================================================

const DUMMY_PKL_IDS_ = {
  KELAS_ID: 'K_PKLTEST',
  KELAS_NAMA: 'UJI_COBA_PKL',
  SISWA: ['PKLTEST01', 'PKLTEST02'],
  GURU_ID: 'G_PKLTEST',
  TEMPAT_ID: 'DUDI-TEST',
  PENEMPATAN: ['PKLP-TEST01', 'PKLP-TEST02']
};

function hitungJarakHaversineM_(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = d => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

function generatePinPkl6_() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

function shiftTanggalHari_(tglStr, deltaDays) {
  const clean = getTanggalBersih_(tglStr) || todayStr_();
  const parts = clean.split('-').map(Number);
  const dt = new Date(parts[0], (parts[1] || 1) - 1, (parts[2] || 1) + Number(deltaDays || 0), 12, 0, 0);
  return Utilities.formatDate(dt, TZ, 'yyyy-MM-dd');
}

function parseTanggalImportPkl_(val) {
  if (val === undefined || val === null || val === '') return '';
  if (val instanceof Date && !isNaN(val.getTime())) {
    return Utilities.formatDate(val, TZ, 'yyyy-MM-dd');
  }
  if (typeof val === 'number' && isFinite(val) && val > 20000 && val < 90000) {
    // Excel serial date (epoch 1899-12-30)
    const ms = Math.round((val - 25569) * 86400 * 1000);
    const d = new Date(ms);
    if (!isNaN(d.getTime())) return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
  }
  const str = String(val).trim();
  if (/^\d{5}$/.test(str)) {
    const num = Number(str);
    if (num > 20000 && num < 90000) {
      const ms = Math.round((num - 25569) * 86400 * 1000);
      const d = new Date(ms);
      if (!isNaN(d.getTime())) return Utilities.formatDate(d, TZ, 'yyyy-MM-dd');
    }
  }
  if (/^\d{4}-\d{1,2}-\d{1,2}/.test(str)) {
    const m = str.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
    return m[1] + '-' + m[2].padStart(2, '0') + '-' + m[3].padStart(2, '0');
  }
  if (/^\d{1,2}[\/\-]\d{1,2}[\/\-]\d{4}$/.test(str)) {
    const parts = str.split(/[\/\-]/);
    return parts[2] + '-' + parts[1].padStart(2, '0') + '-' + parts[0].padStart(2, '0');
  }
  return getTanggalBersih_(str);
}

function parseKoordinatNum_(val) {
  if (val === undefined || val === null || val === '') return null;
  const s = String(val).trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return isFinite(n) ? n : null;
}

function formatFotoDriveUrls_(fileId, existingUrl) {
  const fid = String(fileId || '').trim();
  if (fid) {
    return {
      foto_file_id: fid,
      foto_thumb_url: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fid) + '&sz=w1000',
      foto_view_url: 'https://drive.google.com/file/d/' + encodeURIComponent(fid) + '/view'
    };
  }
  const u = String(existingUrl || '').trim();
  return { foto_file_id: '', foto_thumb_url: u, foto_view_url: u };
}

function getOrCreateDrivePklMonthFolderId_(tglStr) {
  const ym = (getTanggalBersih_(tglStr) || todayStr_()).substring(0, 7);
  const cache = CacheService.getScriptCache();
  const cacheKey = 'pkl_drv_dir_' + ym;
  const cachedId = cache.get(cacheKey);
  if (cachedId) {
    try {
      const fCheck = DriveApp.getFolderById(cachedId);
      if (fCheck && !fCheck.isTrashed()) return cachedId;
    } catch (_) {}
  }

  const rootName = 'BKCSiplin_Foto_PKL';
  let rootFolder = null;
  const rootIter = DriveApp.getFoldersByName(rootName);
  while (rootIter.hasNext()) {
    const f = rootIter.next();
    if (!f.isTrashed()) { rootFolder = f; break; }
  }
  if (!rootFolder) rootFolder = DriveApp.createFolder(rootName);

  let monthFolder = null;
  const monthIter = rootFolder.getFoldersByName(ym);
  while (monthIter.hasNext()) {
    const f = monthIter.next();
    if (!f.isTrashed()) { monthFolder = f; break; }
  }
  if (!monthFolder) monthFolder = rootFolder.createFolder(ym);

  const fid = monthFolder.getId();
  cache.put(cacheKey, fid, 21600);
  return fid;
}

// Jalankan fungsi ini 1x saja di editor Google Apps Script (klik Run)
// untuk memunculkan pop-up izin Google Drive sebelum Deploy Web App.
function aktivasiIzinDrivePkl() {
  const fid = getOrCreateDrivePklMonthFolderId_(todayStr_());
  const folder = DriveApp.getFolderById(fid);
  Logger.log('Izin Google Drive PKL AKTIF! Folder siap: ' + folder.getName() + ' -> ' + folder.getUrl());
  return { ok: true, folder_id: fid, folder_url: folder.getUrl() };
}

function uploadFotoPklDrive_(fotoBase64, nis, jenis, tglStr) {
  const raw = String(fotoBase64 || '').trim();
  const m = raw.match(/^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!m) throw new Error('Format foto selfie tidak valid. Harap ambil ulang lewat kamera.');
  const mime = m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase();
  const b64Clean = m[2].replace(/\s+/g, '');
  if (b64Clean.length < 400) throw new Error('Ukuran foto terlalu kecil atau rusak. Harap ambil ulang.');
  if (b64Clean.length > 500000) throw new Error('Ukuran foto terlalu besar (>350 KB). Harap ambil ulang.');

  const bytes = Utilities.base64Decode(b64Clean);
  if (!bytes || bytes.length < 300) throw new Error('Data foto tidak valid.');
  if (bytes.length > 360000) throw new Error('Ukuran foto melebihi batas 350 KB.');

  const ext = mime === 'image/png' ? 'png' : (mime === 'image/webp' ? 'webp' : 'jpg');
  const stamp = Utilities.formatDate(new Date(), TZ, 'yyyyMMdd_HHmmss');
  const safeNis = String(nis || 'siswa').replace(/[^A-Za-z0-9_-]/g, '');
  const fileName = 'PKL_' + safeNis + '_' + String(jenis || 'DATANG').toUpperCase() + '_' + stamp + '.' + ext;

  const folderId = getOrCreateDrivePklMonthFolderId_(tglStr);
  const folder = DriveApp.getFolderById(folderId);
  const blob = Utilities.newBlob(bytes, mime, fileName);
  const file = folder.createFile(blob);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (_) {}
  const fileId = file.getId();
  return {
    fileId: fileId,
    fotoUrl: 'https://drive.google.com/thumbnail?id=' + encodeURIComponent(fileId) + '&sz=w1000'
  };
}

function trashDriveFileAman_(fileId) {
  const fid = String(fileId || '').trim();
  if (!fid) return false;
  try {
    DriveApp.getFileById(fid).setTrashed(true);
    return true;
  } catch (_) {
    return false;
  }
}

function getFotoPkl_(token, p) {
  try {
    const mode = String((p && p.mode) || '').trim().toLowerCase();
    const idLog = String((p && p.id_log) || '').trim();
    const fileIdParam = String((p && p.file_id) || '').trim();
    if (!idLog && !fileIdParam) {
      return { ok: false, message: 'ID log atau ID foto wajib diisi.' };
    }

    const log = readAll_(SHEET.PRESENSI_PKL).find(r =>
      (idLog && String(r.id_log || '').trim() === idLog) ||
      (!idLog && fileIdParam && String(r.foto_file_id || '').trim() === fileIdParam)
    );
    if (!log) return { ok: false, message: 'Catatan presensi PKL tidak ditemukan.' };

    const logNis = String(log.nis || '').trim();
    const fid = String(log.foto_file_id || '').trim();
    if (!fid) return { ok: false, message: 'Foto selfie tidak tersedia untuk catatan ini.' };

    // Validasi hak akses sesuai portal pemanggil (foto di Drive tetap 100% aman & privat)
    if (mode === 'siswa') {
      const sesi = verifikasiTokenPkl_(token);
      if (String(sesi.nis || '').trim() !== logNis) {
        return { ok: false, message: 'Anda tidak berhak melihat foto siswa lain.' };
      }
    } else if (mode === 'admin') {
      const sesi = verifikasiToken_(token);
      const viewAll = canViewAllPkl_(sesi.role);
      const isPemb = isPembimbingPklRole_(sesi.role);
      const isWali = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim()).includes('WALI_KELAS');
      if (!viewAll && !isPemb && !isWali) {
        return { ok: false, message: 'Role Anda tidak memiliki akses melihat foto PKL.' };
      }
      if (!viewAll) {
        const kelasAmpu = isWali ? getKelasAmpu_(sesi) : [];
        const nisBimbingan = isPemb ? getNisBimbinganPkl_(sesi) : new Set();
        const isOwnLog = String(log.id_pembimbing || '').trim() === String(sesi.id_guru || '').trim();
        const okPemb = isPemb && (nisBimbingan.has(logNis) || isOwnLog);
        const okWali = isWali && kelasAmpu.includes(String(log.kelas || '').trim());
        if (!okPemb && !okWali) {
          return { ok: false, message: 'Foto ini di luar cakupan siswa bimbingan atau kelas binaan Anda.' };
        }
      }
    } else if (mode === 'publik') {
      const reqNis = String((p && p.nis) || '').trim();
      if (!reqNis || reqNis !== logNis) {
        return { ok: false, message: 'NIS tidak cocok dengan catatan foto PKL.' };
      }
      if (String(log.validasi || '').trim().toUpperCase() === 'MINTA_ULANG') {
        return { ok: false, message: 'Foto sedang diminta ulang oleh pembimbing.' };
      }
    } else {
      return { ok: false, message: 'Mode akses foto tidak valid.' };
    }

    const cache = CacheService.getScriptCache();
    const cacheKey = 'pkl_img_' + fid;
    let dataUrl = cache.get(cacheKey);
    if (!dataUrl) {
      const file = DriveApp.getFileById(fid);
      if (!file || file.isTrashed()) {
        return { ok: false, message: 'File foto sudah tidak tersedia di Google Drive.' };
      }
      const blob = file.getBlob();
      const mime = String(blob.getContentType() || 'image/jpeg').split(';')[0].trim() || 'image/jpeg';
      const b64 = Utilities.base64Encode(blob.getBytes());
      dataUrl = 'data:' + mime + ';base64,' + b64;
      if (dataUrl.length < 95000) {
        try { cache.put(cacheKey, dataUrl, 21600); } catch (_) {}
      }
    }

    const tglClean = getTanggalBersih_(log.tanggal) || 'foto';
    const jenisClean = String(log.jenis || 'PKL').toUpperCase();
    return {
      ok: true,
      data_url: dataUrl,
      file_name: 'PKL_' + logNis + '_' + tglClean + '_' + jenisClean + '.jpg'
    };
  } catch (e) {
    return { ok: false, message: 'Gagal memuat foto selfie: ' + e.message };
  }
}

function verifikasiTokenPkl_(token) {
  if (!token) throw new Error('Sesi PKL kosong. Silakan login kembali.');
  const tok = String(token).trim();
  const cache = CacheService.getScriptCache();
  const raw = cache.get('pkl_sess_' + tok);
  if (!raw) throw new Error('Sesi PKL telah berakhir. Silakan login kembali dengan NIS dan PIN PKL.');
  const sesi = JSON.parse(raw);
  const latestPin = cache.get('pkl_pin_ver_' + String(sesi.nis || '').toLowerCase());
  if (latestPin && String(sesi.pin_ver || '') !== String(latestPin)) {
    cache.remove('pkl_sess_' + tok);
    throw new Error('PIN PKL Anda telah direset. Silakan login kembali dengan PIN baru.');
  }
  return sesi;
}

function cariPenempatanAktifSiswa_(nis, tglReferensi) {
  const nisClean = String(nis || '').trim();
  const tgl = getTanggalBersih_(tglReferensi) || todayStr_();
  const all = readAll_(SHEET.PENEMPATAN_PKL).filter(p =>
    String(p.nis || '').trim() === nisClean &&
    String(p.status || 'AKTIF').trim().toUpperCase() === 'AKTIF'
  );
  if (!all.length) return null;
  const berjalan = all.find(p => {
    const m = getTanggalBersih_(p.tgl_mulai);
    const s = getTanggalBersih_(p.tgl_selesai);
    return (!m || tgl >= m) && (!s || tgl <= s);
  });
  if (berjalan) return berjalan;
  all.sort((a, b) => String(getTanggalBersih_(b.tgl_mulai) || '').localeCompare(String(getTanggalBersih_(a.tgl_mulai) || '')));
  return all[0];
}

function hapusBarisPklSinkron_(nis, tglStr, modeJenis) {
  const ss = getSS_();
  const nisClean = String(nis || '').trim();
  const tgl = getTanggalBersih_(tglStr);
  const mode = String(modeJenis || 'ALL').toUpperCase(); // 'DATANG', 'PULANG', atau 'ALL'

  // 1. Hapus baris terkait di PRESENSI_GERBANG (khusus sumber PKL)
  const shGerbang = ss.getSheetByName(SHEET.GERBANG);
  if (shGerbang && shGerbang.getLastRow() >= 2) {
    const vals = shGerbang.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cTgl = hdr.indexOf('tanggal');
    const cNis = hdr.indexOf('nis');
    const cSesi = hdr.indexOf('sesi');
    const cSumber = hdr.indexOf('sumber');
    const rowsDel = [];
    for (let i = 1; i < vals.length; i++) {
      const rNis = cNis !== -1 ? String(vals[i][cNis]).trim() : '';
      const rTgl = cTgl !== -1 ? getTanggalBersih_(vals[i][cTgl]) : '';
      const rSumber = cSumber !== -1 ? String(vals[i][cSumber]).trim().toUpperCase() : '';
      const rSesi = cSesi !== -1 ? String(vals[i][cSesi]).trim().toUpperCase() : '';
      if (rNis !== nisClean || rTgl !== tgl || rSumber !== 'PKL') continue;
      if (mode === 'ALL' || (mode === 'DATANG' && rSesi === 'PAGI') || (mode === 'PULANG' && rSesi === 'PULANG')) {
        rowsDel.push(i + 1);
      }
    }
    for (let k = rowsDel.length - 1; k >= 0; k--) {
      shGerbang.deleteRow(rowsDel[k]);
    }
  }

  // 2. Bersihkan / perbarui baris di REKAP_SISWA
  const shRekap = ss.getSheetByName(SHEET.REKAP_SISWA);
  if (shRekap && shRekap.getLastRow() >= 2) {
    const vals = shRekap.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cTgl = hdr.indexOf('tanggal');
    const cNis = hdr.indexOf('nis');
    const cMasuk = hdr.indexOf('jam_masuk');
    const cPulang = hdr.indexOf('jam_pulang');
    const cStMasuk = hdr.indexOf('status_masuk');
    const cStPulang = hdr.indexOf('status_pulang');

    for (let i = vals.length - 1; i >= 1; i--) {
      const rNis = cNis !== -1 ? String(vals[i][cNis]).trim() : '';
      const rTgl = cTgl !== -1 ? getTanggalBersih_(vals[i][cTgl]) : '';
      if (rNis !== nisClean || rTgl !== tgl) continue;
      const r = i + 1;
      const stM = cStMasuk !== -1 ? String(vals[i][cStMasuk]).trim().toUpperCase() : '';
      const stP = cStPulang !== -1 ? String(vals[i][cStPulang]).trim().toUpperCase() : '';
      if (mode === 'ALL') {
        if (stM === 'HADIR_PKL' || stP === 'PULANG_PKL') {
          shRekap.deleteRow(r);
        }
      } else if (mode === 'DATANG') {
        if (stM === 'HADIR_PKL') {
          const hasPulang = cPulang !== -1 && formatJamSheet(vals[i][cPulang], '') !== '';
          if (!hasPulang) {
            shRekap.deleteRow(r);
          } else {
            if (cMasuk !== -1) shRekap.getRange(r, cMasuk + 1).setValue('-');
            if (cStMasuk !== -1) shRekap.getRange(r, cStMasuk + 1).setValue('-');
          }
        }
      } else if (mode === 'PULANG') {
        if (stP === 'PULANG_PKL') {
          const hasMasuk = cMasuk !== -1 && formatJamSheet(vals[i][cMasuk], '') !== '';
          if (!hasMasuk) {
            shRekap.deleteRow(r);
          } else {
            if (cPulang !== -1) shRekap.getRange(r, cPulang + 1).setValue('-');
            if (cStPulang !== -1) shRekap.getRange(r, cStPulang + 1).setValue('-');
          }
        }
      }
    }
  }
}

function hapusAlpaHariIniPkl_(nis, tglStr) {
  const ss = getSS_();
  const sh = ss.getSheetByName(SHEET.KETERANGAN);
  if (!sh || sh.getLastRow() < 2) return;
  const nisClean = String(nis || '').trim();
  const tgl = getTanggalBersih_(tglStr);
  const vals = sh.getDataRange().getValues();
  const hdr = vals[0].map(h => String(h).trim().toLowerCase());
  const cTgl = hdr.indexOf('tanggal');
  const cNis = hdr.indexOf('nis');
  const cStatus = hdr.indexOf('status');
  for (let i = vals.length - 1; i >= 1; i--) {
    const rNis = cNis !== -1 ? String(vals[i][cNis]).trim() : '';
    const rTgl = cTgl !== -1 ? getTanggalBersih_(vals[i][cTgl]) : '';
    const rSt = cStatus !== -1 ? String(vals[i][cStatus]).trim().toUpperCase() : '';
    if (rNis === nisClean && rTgl === tgl && rSt === 'ALPA') {
      sh.deleteRow(i + 1);
    }
  }
}

function upsertAlpaPkl_(siswa, tglStr, alasan, petugasNama) {
  const ss = getSS_();
  const sh = getOrCreateSheet_(ss, SHEET.KETERANGAN);
  const hdr = ensureHeaders_(sh, SHEET.KETERANGAN).map(h => h.toLowerCase());
  const vals = sh.getDataRange().getValues();
  const nisClean = String(siswa.nis || '').trim();
  const tgl = getTanggalBersih_(tglStr);
  const cTgl = hdr.indexOf('tanggal');
  const cNis = hdr.indexOf('nis');
  const cSt = hdr.indexOf('status');
  const cKet = hdr.indexOf('keterangan');
  const cOleh = hdr.indexOf('dicatat_oleh');
  const cTs = hdr.indexOf('timestamp');
  const ketFinal = '[PKL Ditolak] ' + String(alasan || 'Absensi PKL ditolak pembimbing').trim();

  for (let i = 1; i < vals.length; i++) {
    if (String(vals[i][cNis]).trim() === nisClean && getTanggalBersih_(vals[i][cTgl]) === tgl) {
      const r = i + 1;
      if (cSt !== -1) sh.getRange(r, cSt + 1).setValue('ALPA');
      if (cKet !== -1) sh.getRange(r, cKet + 1).setValue(ketFinal);
      if (cOleh !== -1) sh.getRange(r, cOleh + 1).setValue(petugasNama || 'Pembimbing PKL');
      if (cTs !== -1) sh.getRange(r, cTs + 1).setValue(nowStr_());
      return;
    }
  }
  appendRow_(SHEET.KETERANGAN, {
    id_keterangan: makeId_('KET'),
    tanggal: tgl,
    nis: nisClean,
    nama: siswa.nama || '',
    kelas: siswa.kelas || '',
    status: 'ALPA',
    keterangan: ketFinal,
    dicatat_oleh: petugasNama || 'Pembimbing PKL',
    timestamp: nowStr_()
  }, ['nis', 'tanggal']);
}

// --- 1. PORTAL SISWA PKL (SESI TERPISAH pkl_sess_) ---
function loginPklSiswa_(p) {
  const nis = String(p.nis || '').trim();
  const pin = String(p.pin || '').trim();
  if (!nis || !pin) return { ok: false, message: 'NIS dan PIN PKL wajib diisi.' };

  const cache = CacheService.getScriptCache();
  const rlKey = 'pkl_rl_' + nis.toLowerCase();
  const attempts = Number(cache.get(rlKey) || '0');
  if (attempts >= 10) {
    return { ok: false, message: 'Terlalu banyak percobaan login gagal. Coba lagi dalam 15 menit atau hubungi Pembimbing PKL.' };
  }

  const siswa = readAll_(SHEET.SISWA).find(s =>
    String(s.nis || '').trim() === nis && isAktifStatus_(s.status)
  );
  const penempatan = readAll_(SHEET.PENEMPATAN_PKL).find(x =>
    String(x.nis || '').trim() === nis &&
    String(x.status || 'AKTIF').trim().toUpperCase() === 'AKTIF' &&
    String(x.pin_pkl || '').trim() === pin
  );

  if (!siswa || !penempatan) {
    cache.put(rlKey, String(attempts + 1), 900);
    return { ok: false, message: 'NIS tidak terdaftar PKL aktif atau PIN PKL salah.' };
  }

  cache.remove(rlKey);
  const token = Utilities.getUuid();
  const sesiObj = {
    nis: nis,
    nama: String(siswa.nama || penempatan.nama || '').trim(),
    kelas: String(siswa.kelas || penempatan.kelas || '').trim(),
    id_penempatan: String(penempatan.id_penempatan || '').trim(),
    pin_ver: pin,
    tipe: 'SISWA_PKL'
  };
  cache.put('pkl_pin_ver_' + nis.toLowerCase(), pin, 21600);
  cache.put('pkl_sess_' + token, JSON.stringify(sesiObj), 21600);
  return {
    ok: true,
    token: token,
    siswa: { nis: sesiObj.nis, nama: sesiObj.nama, kelas: sesiObj.kelas }
  };
}

function logoutPklSiswa_(token) {
  try {
    if (token) CacheService.getScriptCache().remove('pkl_sess_' + String(token).trim());
  } catch (_) {}
  return { ok: true, message: 'Berhasil keluar dari Portal PKL.' };
}

function getStatusPklSiswa_(token) {
  try {
    const sesi = verifikasiTokenPkl_(token);
    const today = todayStr_();
    const kemarin = shiftTanggalHari_(today, -1);
    const nowMs = Date.now();

    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis || '').trim() === sesi.nis) || sesi;
    const penempatan = cariPenempatanAktifSiswa_(sesi.nis, today);
    if (!penempatan) {
      return { ok: false, message: 'Penempatan PKL aktif Anda tidak ditemukan. Hubungi Koordinator/Pembimbing PKL.' };
    }

    const tempat = readAll_(SHEET.TEMPAT_PKL).find(t =>
      String(t.id_tempat || '').trim() === String(penempatan.id_tempat || '').trim()
    ) || {};
    const guruPemb = readAll_(SHEET.GURU).find(g =>
      String(g.id_guru || '').trim() === String(penempatan.id_pembimbing || '').trim()
    ) || {};

    const tglMulai = getTanggalBersih_(penempatan.tgl_mulai);
    const tglSelesai = getTanggalBersih_(penempatan.tgl_selesai);
    const sedangBerjalan = (!tglMulai || today >= tglMulai) && (!tglSelesai || today <= tglSelesai);

    const allLogs = readAll_(SHEET.PRESENSI_PKL)
      .filter(r => String(r.nis || '').trim() === sesi.nis)
      .map(r => {
        const urls = formatFotoDriveUrls_(r.foto_file_id, r.foto_url);
        return {
          id_log: String(r.id_log || ''),
          timestamp: String(r.timestamp || ''),
          tanggal: getTanggalBersih_(r.tanggal),
          jenis: String(r.jenis || '').trim().toUpperCase(),
          jam: formatJamSheet(r.jam, '-'),
          nama_tempat: String(r.nama_tempat || ''),
          lat: parseKoordinatNum_(r.lat),
          lng: parseKoordinatNum_(r.lng),
          akurasi_m: Number(r.akurasi_m || 0),
          jarak_m: r.jarak_m === '' || r.jarak_m === null || r.jarak_m === undefined ? null : Number(r.jarak_m),
          status_lokasi: String(r.status_lokasi || 'TERCATAT').trim().toUpperCase(),
          foto_file_id: urls.foto_file_id,
          foto_thumb_url: urls.foto_thumb_url,
          foto_view_url: urls.foto_view_url,
          catatan_siswa: String(r.catatan_siswa || ''),
          validasi: String(r.validasi || 'MENUNGGU').trim().toUpperCase(),
          catatan_validasi: String(r.catatan_validasi || ''),
          divalidasi_oleh: String(r.divalidasi_oleh || '')
        };
      })
      .sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    const isLogAktif = l => l.validasi !== 'MINTA_ULANG' && l.validasi !== 'TOLAK_ALPA';
    const logsHariIni = allLogs.filter(l => l.tanggal === today);
    const datangHariIni = logsHariIni.find(l => l.jenis === 'DATANG' && isLogAktif(l)) || null;
    const pulangHariIni = logsHariIni.find(l => l.jenis === 'PULANG' && isLogAktif(l)) || null;

    // Cek apakah ada instruksi MINTA_ULANG hari ini yang belum diisi ulang
    const mintaUlangList = [];
    ['DATANG', 'PULANG'].forEach(j => {
      const sudahAdaAktif = j === 'DATANG' ? Boolean(datangHariIni) : Boolean(pulangHariIni);
      if (!sudahAdaAktif) {
        const latestMu = logsHariIni.find(l => l.jenis === j && l.validasi === 'MINTA_ULANG');
        if (latestMu) {
          mintaUlangList.push({
            jenis: j,
            jam_lama: latestMu.jam,
            catatan: latestMu.catatan_validasi || 'Pembimbing meminta foto selfie ulang.',
            oleh: latestMu.divalidasi_oleh || penempatan.nama_pembimbing || 'Pembimbing PKL'
          });
        }
      }
    });

    // Cek keterangan absen hari ini (SAKIT / IZIN / ALPA)
    const ketAll = readAll_(SHEET.KETERANGAN).filter(k => String(k.nis || '').trim() === sesi.nis);
    const ketHariIni = ketAll.find(k => getTanggalBersih_(k.tanggal) === today) || null;
    const stKetToday = ketHariIni ? String(ketHariIni.status || '').trim().toUpperCase() : '';

    // Deteksi shift malam kemarin (DATANG kemarin aktif tanpa PULANG kemarin & <= 16 jam)
    let shiftKemarin = null;
    const logsKemarin = allLogs.filter(l => l.tanggal === kemarin && isLogAktif(l));
    const datangKemarin = logsKemarin.find(l => l.jenis === 'DATANG') || null;
    const pulangKemarin = logsKemarin.find(l => l.jenis === 'PULANG') || null;
    if (datangKemarin && !pulangKemarin) {
      const tsStr = String(datangKemarin.timestamp || '').replace(' ', 'T');
      const tsDate = tsStr ? new Date(tsStr + (tsStr.includes('+') || tsStr.endsWith('Z') ? '' : '+07:00')) : null;
      const elapsedMs = (tsDate && !isNaN(tsDate.getTime())) ? (nowMs - tsDate.getTime()) : (24 * 3600 * 1000);
      if (elapsedMs >= 0 && elapsedMs <= 16 * 3600 * 1000) {
        shiftKemarin = {
          tanggal: kemarin,
          jam_datang: datangKemarin.jam,
          nama_tempat: datangKemarin.nama_tempat || penempatan.nama_tempat || ''
        };
      }
    }

    // Aturan tombol Datang & Pulang hari ini
    let bisaDatang = true;
    let alasanTutupDatang = '';
    if (!sedangBerjalan) {
      bisaDatang = false;
      alasanTutupDatang = (tglMulai && today < tglMulai)
        ? 'Jadwal PKL Anda dimulai tanggal ' + tglMulai + '.'
        : 'Masa penempatan PKL Anda berakhir tanggal ' + tglSelesai + '.';
    } else if (stKetToday === 'SAKIT' || stKetToday === 'IZIN') {
      bisaDatang = false;
      alasanTutupDatang = 'Anda tercatat ' + stKetToday + ' hari ini (' + (ketHariIni.keterangan || '-') + ').';
    } else if (datangHariIni) {
      bisaDatang = false;
      alasanTutupDatang = 'Sudah absen Datang pukul ' + datangHariIni.jam + ' WIB.';
    }

    let bisaPulang = true;
    let alasanTutupPulang = '';
    const isDummyStudent = DUMMY_PKL_IDS_.SISWA.includes(sesi.nis);
    if (!sedangBerjalan) {
      bisaPulang = false;
      alasanTutupPulang = alasanTutupDatang;
    } else if (stKetToday === 'SAKIT' || stKetToday === 'IZIN') {
      bisaPulang = false;
      alasanTutupPulang = 'Anda tercatat ' + stKetToday + ' hari ini.';
    } else if (!datangHariIni) {
      bisaPulang = false;
      alasanTutupPulang = 'Absen Datang terlebih dahulu sebelum Absen Pulang.';
    } else if (pulangHariIni) {
      bisaPulang = false;
      alasanTutupPulang = 'Sudah absen Pulang pukul ' + pulangHariIni.jam + ' WIB.';
    } else {
      // Cek jeda minimal 30 menit (untuk siswa dummy uji coba: 10 detik)
      const tsD = String(datangHariIni.timestamp || '').replace(' ', 'T');
      const dtD = tsD ? new Date(tsD + (tsD.includes('+') || tsD.endsWith('Z') ? '' : '+07:00')) : null;
      if (dtD && !isNaN(dtD.getTime())) {
        const minMs = isDummyStudent ? 10 * 1000 : 30 * 60 * 1000;
        const sisaMs = minMs - (nowMs - dtD.getTime());
        if (sisaMs > 0) {
          bisaPulang = false;
          const sisaMenit = Math.ceil(sisaMs / 60000);
          alasanTutupPulang = isDummyStudent
            ? 'Tunggu ' + Math.ceil(sisaMs / 1000) + ' detik lagi untuk uji coba Absen Pulang.'
            : 'Absen Pulang dapat dilakukan ' + sisaMenit + ' menit lagi (minimal 30 menit setelah Datang).';
        }
      }
    }

    // Statistik pribadi selama periode penempatan
    const logsPeriode = allLogs.filter(l => {
      if (tglMulai && l.tanggal < tglMulai) return false;
      if (tglSelesai && l.tanggal > tglSelesai) return false;
      return true;
    });
    const hariHadirSet = new Set();
    let jmlLuarRadius = 0;
    let jmlMintaUlang = 0;
    logsPeriode.forEach(l => {
      if (l.jenis === 'DATANG' && isLogAktif(l)) {
        hariHadirSet.add(l.tanggal);
        if (l.status_lokasi === 'LUAR_RADIUS') jmlLuarRadius++;
      }
      if (l.validasi === 'MINTA_ULANG') jmlMintaUlang++;
    });
    let jmlSakit = 0, jmlIzin = 0, jmlAlpa = 0;
    ketAll.forEach(k => {
      const t = getTanggalBersih_(k.tanggal);
      if (tglMulai && t < tglMulai) return;
      if (tglSelesai && t > tglSelesai) return;
      const st = String(k.status || '').trim().toUpperCase();
      if (st === 'SAKIT') jmlSakit++;
      else if (st === 'IZIN') jmlIzin++;
      else if (st === 'ALPA') jmlAlpa++;
    });

    return {
      ok: true,
      data: {
        server_time_ms: nowMs,
        server_date: today,
        server_time: Utilities.formatDate(new Date(nowMs), TZ, 'HH:mm:ss'),
        is_dummy: isDummyStudent,
        siswa: {
          nis: sesi.nis,
          nama: String(siswa.nama || sesi.nama),
          kelas: String(siswa.kelas || sesi.kelas)
        },
        penempatan: {
          id_penempatan: String(penempatan.id_penempatan || ''),
          id_tempat: String(penempatan.id_tempat || ''),
          nama_tempat: String(tempat.nama_tempat || penempatan.nama_tempat || ''),
          alamat: String(tempat.alamat || ''),
          lat: parseKoordinatNum_(tempat.lat),
          lng: parseKoordinatNum_(tempat.lng),
          radius_m: Number(tempat.radius_m || 150) || 150,
          pembimbing_dudi: String(tempat.pembimbing_dudi || ''),
          no_hp_dudi: String(tempat.no_hp_dudi || ''),
          id_pembimbing: String(penempatan.id_pembimbing || ''),
          nama_pembimbing: String(guruPemb.nama || penempatan.nama_pembimbing || ''),
          no_hp_pembimbing: String(guruPemb.no_hp || '').trim(),
          tgl_mulai: tglMulai,
          tgl_selesai: tglSelesai,
          sedang_berjalan: sedangBerjalan
        },
        hari_ini: {
          tanggal: today,
          datang: datangHariIni,
          pulang: pulangHariIni,
          keterangan: ketHariIni ? { status: stKetToday, keterangan: String(ketHariIni.keterangan || '') } : null,
          bisa_datang: bisaDatang,
          bisa_pulang: bisaPulang,
          alasan_tutup_datang: alasanTutupDatang,
          alasan_tutup_pulang: alasanTutupPulang
        },
        minta_ulang: mintaUlangList,
        shift_kemarin: shiftKemarin,
        statistik: {
          hadir: hariHadirSet.size,
          luar_radius: jmlLuarRadius,
          minta_ulang: jmlMintaUlang,
          sakit: jmlSakit,
          izin: jmlIzin,
          alpa: jmlAlpa
        },
        riwayat: allLogs.slice(0, 20)
      }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function absenPklSiswa_(token, p) {
  let uploadedFileId = '';
  try {
    const sesi = verifikasiTokenPkl_(token);
    const jenis = String(p.jenis || '').trim().toUpperCase();
    if (jenis !== 'DATANG' && jenis !== 'PULANG') {
      return { ok: false, message: 'Jenis absensi PKL harus DATANG atau PULANG.' };
    }

    const today = todayStr_();
    const kemarin = shiftTanggalHari_(today, -1);
    const reqTanggal = getTanggalBersih_(p.target_tanggal) || today;
    const isTutupShiftKemarin = (jenis === 'PULANG' && reqTanggal === kemarin);
    if (reqTanggal !== today && !isTutupShiftKemarin) {
      return { ok: false, message: 'Tanggal absensi tidak valid. Hanya diperbolehkan absen hari ini atau tutup pulang shift kemarin.' };
    }

    const siswa = readAll_(SHEET.SISWA).find(s => String(s.nis || '').trim() === sesi.nis && isAktifStatus_(s.status));
    if (!siswa) return { ok: false, message: 'Data siswa tidak aktif atau tidak ditemukan.' };

    const penempatan = cariPenempatanAktifSiswa_(sesi.nis, reqTanggal);
    if (!penempatan) return { ok: false, message: 'Anda tidak memiliki penempatan PKL aktif.' };
    const tglMulai = getTanggalBersih_(penempatan.tgl_mulai);
    const tglSelesai = getTanggalBersih_(penempatan.tgl_selesai);
    if ((tglMulai && reqTanggal < tglMulai) || (tglSelesai && reqTanggal > tglSelesai)) {
      return { ok: false, message: 'Tanggal ' + reqTanggal + ' berada di luar periode PKL Anda (' + tglMulai + ' s/d ' + tglSelesai + ').' };
    }

    // Validasi GPS wajib
    const lat = parseKoordinatNum_(p.lat);
    const lng = parseKoordinatNum_(p.lng);
    const akurasiM = Math.max(0, Math.round(Number(p.akurasi_m || 0) || 0));
    if (lat === null || lng === null || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return { ok: false, message: 'Koordinat GPS tidak valid. Pastikan izin lokasi aktif lalu coba lagi.' };
    }

    // Cek keterangan SAKIT/IZIN sebelum upload foto
    const ketAda = readAll_(SHEET.KETERANGAN).find(k =>
      String(k.nis || '').trim() === sesi.nis &&
      getTanggalBersih_(k.tanggal) === reqTanggal &&
      ['SAKIT', 'IZIN'].includes(String(k.status || '').trim().toUpperCase())
    );
    if (ketAda) {
      return { ok: false, message: 'Anda tercatat ' + String(ketAda.status).toUpperCase() + ' pada tanggal ' + reqTanggal + '. Hubungi Pembimbing PKL jika ada kesalahan.' };
    }

    // Pre-check duplikat cepat sebelum upload foto ke Drive
    const preLogs = readAll_(SHEET.PRESENSI_PKL).filter(r =>
      String(r.nis || '').trim() === sesi.nis &&
      getTanggalBersih_(r.tanggal) === reqTanggal &&
      !['MINTA_ULANG', 'TOLAK_ALPA'].includes(String(r.validasi || '').trim().toUpperCase())
    );
    if (preLogs.some(r => String(r.jenis || '').trim().toUpperCase() === jenis)) {
      return { ok: false, message: 'Anda sudah tercatat absen ' + jenis + ' pada tanggal ' + reqTanggal + '.' };
    }

    const tempat = readAll_(SHEET.TEMPAT_PKL).find(t =>
      String(t.id_tempat || '').trim() === String(penempatan.id_tempat || '').trim()
    ) || {};
    const tLat = parseKoordinatNum_(tempat.lat);
    const tLng = parseKoordinatNum_(tempat.lng);
    const radiusM = Number(tempat.radius_m || 150) || 150;

    let jarakM = '';
    let statusLokasi = 'TERCATAT';
    if (tLat !== null && tLng !== null && (tLat !== 0 || tLng !== 0)) {
      jarakM = hitungJarakHaversineM_(lat, lng, tLat, tLng);
      statusLokasi = jarakM <= radiusM ? 'DI_LOKASI' : 'LUAR_RADIUS';
    }

    const catatanSiswa = String(p.catatan_siswa || '').trim().slice(0, 250);

    // 1. UPLOAD FOTO KE GOOGLE DRIVE DI LUAR SCRIPTLOCK (agar 30 siswa bersamaan tetap cepat & tidak antre lock!)
    const uploaded = uploadFotoPklDrive_(p.foto_base64, sesi.nis, jenis, reqTanggal);
    uploadedFileId = uploaded.fileId;

    // 2. MASUK SCRIPTLOCK SINGKAT (~0.2 detik) untuk cek duplikat atomik & tulis 3 sheet
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      trashDriveFileAman_(uploadedFileId);
      return { ok: false, message: 'Server sedang sibuk memproses absensi lain. Silakan klik Kirim Absen kembali.' };
    }

    let logObj = null;
    try {
      const now = new Date();
      const nowMs = now.getTime();
      const jamNow = Utilities.formatDate(now, TZ, 'HH:mm');
      const tsNow = Utilities.formatDate(now, TZ, 'yyyy-MM-dd HH:mm:ss');

      const curLogs = readAll_(SHEET.PRESENSI_PKL).filter(r =>
        String(r.nis || '').trim() === sesi.nis &&
        getTanggalBersih_(r.tanggal) === reqTanggal &&
        !['MINTA_ULANG', 'TOLAK_ALPA'].includes(String(r.validasi || '').trim().toUpperCase())
      );
      if (curLogs.some(r => String(r.jenis || '').trim().toUpperCase() === jenis)) {
        trashDriveFileAman_(uploadedFileId);
        return { ok: false, message: 'Anda sudah tercatat absen ' + jenis + ' pada tanggal ' + reqTanggal + '.' };
      }

      if (jenis === 'PULANG') {
        const datangRow = curLogs.find(r => String(r.jenis || '').trim().toUpperCase() === 'DATANG');
        if (!datangRow) {
          trashDriveFileAman_(uploadedFileId);
          return { ok: false, message: 'Belum ada absen Datang aktif pada tanggal ' + reqTanggal + '.' };
        }
        const tsD = String(datangRow.timestamp || '').replace(' ', 'T');
        const dtD = tsD ? new Date(tsD + (tsD.includes('+') || tsD.endsWith('Z') ? '' : '+07:00')) : null;
        if (dtD && !isNaN(dtD.getTime())) {
          const isDummyStudent = DUMMY_PKL_IDS_.SISWA.includes(sesi.nis);
          const minMs = isDummyStudent ? 10 * 1000 : 30 * 60 * 1000;
          const elapsed = nowMs - dtD.getTime();
          if (elapsed < minMs) {
            trashDriveFileAman_(uploadedFileId);
            const sisa = isDummyStudent ? Math.ceil((minMs - elapsed) / 1000) + ' detik' : Math.ceil((minMs - elapsed) / 60000) + ' menit';
            return { ok: false, message: 'Absen Pulang terlalu cepat. Tunggu ' + sisa + ' lagi setelah Absen Datang.' };
          }
          if (isTutupShiftKemarin && elapsed > 16 * 3600 * 1000) {
            trashDriveFileAman_(uploadedFileId);
            return { ok: false, message: 'Batas tutup pulang shift kemarin (16 jam) telah terlewati. Silakan hubungi Pembimbing PKL.' };
          }
        }
      }

      const namaTempat = String(tempat.nama_tempat || penempatan.nama_tempat || 'Tempat PKL').trim();
      const idLog = makeId_('PKL');
      logObj = {
        id_log: idLog,
        timestamp: tsNow,
        tanggal: reqTanggal,
        nis: sesi.nis,
        nama: String(siswa.nama || sesi.nama),
        kelas: String(siswa.kelas || sesi.kelas),
        id_tempat: String(penempatan.id_tempat || ''),
        nama_tempat: namaTempat,
        id_pembimbing: String(penempatan.id_pembimbing || ''),
        jenis: jenis,
        jam: jamNow,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        akurasi_m: akurasiM,
        jarak_m: jarakM,
        status_lokasi: statusLokasi,
        foto_file_id: uploaded.fileId,
        foto_url: uploaded.fotoUrl,
        catatan_siswa: catatanSiswa,
        validasi: 'MENUNGGU',
        catatan_validasi: '',
        divalidasi_oleh: ''
      };

      // Tulis ke PRESENSI_PKL
      appendRow_(SHEET.PRESENSI_PKL, logObj, ['nis', 'tanggal', 'jam', 'foto_file_id']);

      // Sinkron ke PRESENSI_GERBANG (PKL = Sekolah!)
      const sesiGerbang = jenis === 'DATANG' ? 'PAGI' : 'PULANG';
      const statusGerbang = jenis === 'DATANG' ? 'HADIR_PKL' : 'PULANG_PKL';
      appendRow_(SHEET.GERBANG, {
        id_log: makeId_('GPKL'),
        timestamp: tsNow,
        tanggal: reqTanggal,
        nis: sesi.nis,
        nama: logObj.nama,
        kelas: logObj.kelas,
        tipe: 'SISWA',
        sesi: sesiGerbang,
        status: statusGerbang,
        petugas: 'Portal PKL (' + namaTempat + ')',
        sumber: 'PKL'
      }, ['nis', 'tanggal']);

      // Sinkron ke REKAP_SISWA
      const ss = getSS_();
      const shRekap = getOrCreateSheet_(ss, SHEET.REKAP_SISWA);
      prosesRekapSiswa_(
        shRekap,
        { nis: sesi.nis, nama: logObj.nama, kelas: logObj.kelas },
        reqTanggal,
        jamNow,
        sesiGerbang,
        {},
        statusGerbang
      );

      // Jika DATANG dan sebelumnya sempat ditandai ALPA hari itu, hapus ALPA otomatis
      if (jenis === 'DATANG') {
        hapusAlpaHariIniPkl_(sesi.nis, reqTanggal);
      }

      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    // 3. Notifikasi Telegram opsional jika LUAR_RADIUS (di luar lock & non-blocking)
    if (logObj && logObj.status_lokasi === 'LUAR_RADIUS') {
      try {
        notifTelegramPklLuarRadius_(logObj, penempatan, radiusM);
      } catch (_) {}
    }

    const urls = formatFotoDriveUrls_(logObj.foto_file_id, logObj.foto_url);
    return {
      ok: true,
      message: 'Absen ' + (jenis === 'DATANG' ? 'Datang' : 'Pulang') + ' PKL berhasil dicatat pukul ' + logObj.jam + ' WIB.',
      data: Object.assign({}, logObj, urls)
    };
  } catch (e) {
    if (uploadedFileId) trashDriveFileAman_(uploadedFileId);
    return { ok: false, message: e.message };
  }
}

// --- 2. MASTER TEMPAT PKL (DU/DI) ---
function getTempatPkl_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canViewAllPkl_(sesi.role) && !isPembimbingPklRole_(sesi.role) && !String(sesi.role || '').toUpperCase().includes('WALI_KELAS')) {
      return { ok: false, message: 'Tidak memiliki akses melihat daftar tempat PKL.' };
    }
    const list = readAll_(SHEET.TEMPAT_PKL).map(t => ({
      id_tempat: String(t.id_tempat || '').trim(),
      nama_tempat: String(t.nama_tempat || '').trim(),
      alamat: String(t.alamat || '').trim(),
      lat: parseKoordinatNum_(t.lat),
      lng: parseKoordinatNum_(t.lng),
      radius_m: Number(t.radius_m || 150) || 150,
      pembimbing_dudi: String(t.pembimbing_dudi || '').trim(),
      no_hp_dudi: String(t.no_hp_dudi || '').trim(),
      status: String(t.status || 'AKTIF').trim().toUpperCase()
    }));
    list.sort((a, b) => a.nama_tempat.localeCompare(b.nama_tempat));
    return { ok: true, data: list };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function simpanTempatPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canManagePklMaster_(sesi.role)) {
      return { ok: false, message: 'Hanya Super Admin, Waka Kesiswaan, atau Koordinator PKL yang dapat mengelola Tempat PKL.' };
    }
    const nama = String(p.nama_tempat || '').trim();
    if (!nama) return { ok: false, message: 'Nama tempat PKL wajib diisi.' };

    const lat = parseKoordinatNum_(p.lat);
    const lng = parseKoordinatNum_(p.lng);
    if ((lat !== null && (lat < -90 || lat > 90)) || (lng !== null && (lng < -180 || lng > 180))) {
      return { ok: false, message: 'Koordinat Latitude/Longitude di luar rentang yang valid.' };
    }
    if ((lat !== null && lng === null) || (lat === null && lng !== null)) {
      return { ok: false, message: 'Latitude dan Longitude harus diisi berpasangan (atau kosongkan keduanya).' };
    }
    const radiusM = Math.max(20, Math.min(5000, Math.round(Number(p.radius_m || 150) || 150)));
    const alamat = String(p.alamat || '').trim();
    const pembDudi = String(p.pembimbing_dudi || '').trim();
    const hpDudi = String(p.no_hp_dudi || '').trim();
    const status = String(p.status || 'AKTIF').trim().toUpperCase() === 'NONAKTIF' ? 'NONAKTIF' : 'AKTIF';
    const idEdit = String(p.id_tempat || '').trim();

    const ss = getSS_();
    const sh = getOrCreateSheet_(ss, SHEET.TEMPAT_PKL);
    const hdr = ensureHeaders_(sh, SHEET.TEMPAT_PKL).map(h => h.toLowerCase());
    const vals = sh.getDataRange().getValues();
    const cId = hdr.indexOf('id_tempat');

    if (idEdit) {
      let foundRow = -1;
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][cId]).trim() === idEdit) { foundRow = i + 1; break; }
      }
      if (foundRow === -1) return { ok: false, message: 'Tempat PKL dengan ID ' + idEdit + ' tidak ditemukan.' };
      const updateMap = {
        nama_tempat: nama,
        alamat: alamat,
        lat: lat === null ? '' : Number(lat.toFixed(6)),
        lng: lng === null ? '' : Number(lng.toFixed(6)),
        radius_m: radiusM,
        pembimbing_dudi: pembDudi,
        no_hp_dudi: hpDudi,
        status: status
      };
      Object.keys(updateMap).forEach(k => {
        const idx = hdr.indexOf(k);
        if (idx !== -1) {
          const cell = sh.getRange(foundRow, idx + 1);
          if (k === 'no_hp_dudi') cell.setNumberFormat('@');
          cell.setValue(updateMap[k]);
        }
      });

      // Sinkronkan nama_tempat di PENEMPATAN_PKL yang masih AKTIF
      const shPen = ss.getSheetByName(SHEET.PENEMPATAN_PKL);
      if (shPen && shPen.getLastRow() >= 2) {
        const pVals = shPen.getDataRange().getValues();
        const pHdr = pVals[0].map(h => String(h).trim().toLowerCase());
        const pIdTmp = pHdr.indexOf('id_tempat');
        const pNmTmp = pHdr.indexOf('nama_tempat');
        if (pIdTmp !== -1 && pNmTmp !== -1) {
          for (let i = 1; i < pVals.length; i++) {
            if (String(pVals[i][pIdTmp]).trim() === idEdit) {
              shPen.getRange(i + 1, pNmTmp + 1).setValue(nama);
            }
          }
        }
      }

      catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'EDIT_TEMPAT_PKL', modul: 'PKL', detail: idEdit + ' - ' + nama });
      return { ok: true, message: 'Tempat PKL "' + nama + '" berhasil diperbarui.', id_tempat: idEdit };
    }

    const newId = 'DUDI-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
    appendRow_(SHEET.TEMPAT_PKL, {
      id_tempat: newId,
      nama_tempat: nama,
      alamat: alamat,
      lat: lat === null ? '' : Number(lat.toFixed(6)),
      lng: lng === null ? '' : Number(lng.toFixed(6)),
      radius_m: radiusM,
      pembimbing_dudi: pembDudi,
      no_hp_dudi: hpDudi,
      status: status
    }, ['id_tempat', 'no_hp_dudi']);
    catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'TAMBAH_TEMPAT_PKL', modul: 'PKL', detail: newId + ' - ' + nama });
    return { ok: true, message: 'Tempat PKL "' + nama + '" berhasil ditambahkan.', id_tempat: newId };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function hapusTempatPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canManagePklMaster_(sesi.role)) {
      return { ok: false, message: 'Hanya Super Admin, Waka Kesiswaan, atau Koordinator PKL yang dapat menghapus Tempat PKL.' };
    }
    const idTempat = String(p.id_tempat || '').trim();
    if (!idTempat) return { ok: false, message: 'ID Tempat PKL wajib diisi.' };

    const adaAktif = readAll_(SHEET.PENEMPATAN_PKL).some(x =>
      String(x.id_tempat || '').trim() === idTempat &&
      String(x.status || 'AKTIF').trim().toUpperCase() === 'AKTIF'
    );
    if (adaAktif) {
      return { ok: false, message: 'Tempat PKL ini masih dipakai oleh siswa PKL aktif. Pindahkan atau nonaktifkan penempatan siswa terlebih dahulu.' };
    }

    const ss = getSS_();
    const sh = ss.getSheetByName(SHEET.TEMPAT_PKL);
    if (!sh || sh.getLastRow() < 2) return { ok: false, message: 'Data Tempat PKL kosong.' };
    const vals = sh.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cId = hdr.indexOf('id_tempat');
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][cId]).trim() === idTempat) {
        sh.deleteRow(i + 1);
        catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'HAPUS_TEMPAT_PKL', modul: 'PKL', detail: idTempat });
        return { ok: true, message: 'Tempat PKL berhasil dihapus.' };
      }
    }
    return { ok: false, message: 'Tempat PKL tidak ditemukan.' };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// --- 3. PENEMPATAN SISWA PKL ---
function getPenempatanPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const viewAll = canViewAllPkl_(sesi.role);
    const isPemb = isPembimbingPklRole_(sesi.role);
    const isWali = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim()).includes('WALI_KELAS');
    if (!viewAll && !isPemb && !isWali) {
      return { ok: false, message: 'Anda tidak memiliki akses ke data penempatan PKL.' };
    }

    const kelasAmpu = (!viewAll && isWali) ? getKelasAmpu_(sesi) : [];
    const nisBimbingan = (!viewAll && isPemb) ? getNisBimbinganPkl_(sesi) : new Set();

    const siswaMap = {};
    readAll_(SHEET.SISWA).forEach(s => { siswaMap[String(s.nis || '').trim()] = s; });
    const guruMap = {};
    readAll_(SHEET.GURU).forEach(g => { guruMap[String(g.id_guru || '').trim()] = g; });
    const tempatMap = {};
    readAll_(SHEET.TEMPAT_PKL).forEach(t => { tempatMap[String(t.id_tempat || '').trim()] = t; });

    const filterStatus = String((p && p.status) || 'SEMUA').trim().toUpperCase();
    const rows = readAll_(SHEET.PENEMPATAN_PKL).filter(r => {
      const nis = String(r.nis || '').trim();
      const kls = String(r.kelas || '').trim();
      if (!viewAll) {
        const okPemb = isPemb && nisBimbingan.has(nis);
        const okWali = isWali && kelasAmpu.includes(kls);
        if (!okPemb && !okWali) return false;
      }
      if (filterStatus !== 'SEMUA') {
        if (String(r.status || 'AKTIF').trim().toUpperCase() !== filterStatus) return false;
      }
      return true;
    }).map(r => {
      const nis = String(r.nis || '').trim();
      const sw = siswaMap[nis] || {};
      const gr = guruMap[String(r.id_pembimbing || '').trim()] || {};
      const tmp = tempatMap[String(r.id_tempat || '').trim()] || {};
      return {
        id_penempatan: String(r.id_penempatan || '').trim(),
        nis: nis,
        nama: String(sw.nama || r.nama || '').trim(),
        kelas: String(sw.kelas || r.kelas || '').trim(),
        id_tempat: String(r.id_tempat || '').trim(),
        nama_tempat: String(tmp.nama_tempat || r.nama_tempat || '').trim(),
        id_pembimbing: String(r.id_pembimbing || '').trim(),
        nama_pembimbing: String(gr.nama || r.nama_pembimbing || '').trim(),
        no_hp_pembimbing: String(gr.no_hp || '').trim(),
        no_hp_ortu: getNoHpOrtu_(sw),
        tgl_mulai: getTanggalBersih_(r.tgl_mulai),
        tgl_selesai: getTanggalBersih_(r.tgl_selesai),
        pin_pkl: String(r.pin_pkl || '').trim(),
        status: String(r.status || 'AKTIF').trim().toUpperCase()
      };
    });

    rows.sort((a, b) => {
      const sOrd = (a.status === 'AKTIF' ? 0 : 1) - (b.status === 'AKTIF' ? 0 : 1);
      if (sOrd !== 0) return sOrd;
      return (a.kelas + a.nama).localeCompare(b.kelas + b.nama);
    });

    // Cek apakah data dummy uji coba sedang aktif
    const hasDummy = readAll_(SHEET.PENEMPATAN_PKL).some(r => DUMMY_PKL_IDS_.PENEMPATAN.includes(String(r.id_penempatan || '').trim())) ||
      readAll_(SHEET.TEMPAT_PKL).some(t => String(t.id_tempat || '').trim() === DUMMY_PKL_IDS_.TEMPAT_ID);

    return { ok: true, data: rows, has_dummy: hasDummy };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function simpanPenempatanPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canManagePklMaster_(sesi.role)) {
      return { ok: false, message: 'Hanya Super Admin, Waka Kesiswaan, atau Koordinator PKL yang dapat mengatur Penempatan PKL.' };
    }
    const idEdit = String(p.id_penempatan || '').trim();
    const idTempat = String(p.id_tempat || '').trim();
    const idPembimbing = String(p.id_pembimbing || '').trim();
    const tglMulai = parseTanggalImportPkl_(p.tgl_mulai);
    const tglSelesai = parseTanggalImportPkl_(p.tgl_selesai);
    const pindahOtomatis = Boolean(p.pindah_otomatis);

    if (!idTempat) return { ok: false, message: 'Tempat PKL wajib dipilih.' };
    if (!idPembimbing) return { ok: false, message: 'Guru Pembimbing PKL wajib dipilih.' };
    if (!tglMulai || !tglSelesai) return { ok: false, message: 'Tanggal mulai dan tanggal selesai PKL wajib diisi.' };
    if (tglSelesai < tglMulai) return { ok: false, message: 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.' };

    const tempat = readAll_(SHEET.TEMPAT_PKL).find(t => String(t.id_tempat || '').trim() === idTempat);
    if (!tempat) return { ok: false, message: 'Tempat PKL tidak ditemukan.' };
    const guru = readAll_(SHEET.GURU).find(g => String(g.id_guru || '').trim() === idPembimbing);
    if (!guru) return { ok: false, message: 'Guru Pembimbing tidak ditemukan.' };

    const ss = getSS_();
    const sh = getOrCreateSheet_(ss, SHEET.PENEMPATAN_PKL);
    const hdr = ensureHeaders_(sh, SHEET.PENEMPATAN_PKL).map(h => h.toLowerCase());

    // Mode Edit 1 penempatan
    if (idEdit) {
      const vals = sh.getDataRange().getValues();
      const cId = hdr.indexOf('id_penempatan');
      let foundRow = -1;
      for (let i = 1; i < vals.length; i++) {
        if (String(vals[i][cId]).trim() === idEdit) { foundRow = i + 1; break; }
      }
      if (foundRow === -1) return { ok: false, message: 'Penempatan PKL tidak ditemukan.' };
      const stBaru = String(p.status || 'AKTIF').trim().toUpperCase();
      const upd = {
        id_tempat: idTempat,
        nama_tempat: String(tempat.nama_tempat || ''),
        id_pembimbing: idPembimbing,
        nama_pembimbing: String(guru.nama || ''),
        tgl_mulai: tglMulai,
        tgl_selesai: tglSelesai,
        status: ['AKTIF', 'SELESAI', 'PINDAH', 'NONAKTIF'].includes(stBaru) ? stBaru : 'AKTIF'
      };
      Object.keys(upd).forEach(k => {
        const idx = hdr.indexOf(k);
        if (idx !== -1) {
          const cell = sh.getRange(foundRow, idx + 1);
          if (k === 'tgl_mulai' || k === 'tgl_selesai') cell.setNumberFormat('@');
          cell.setValue(upd[k]);
        }
      });
      catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'EDIT_PENEMPATAN_PKL', modul: 'PKL', detail: idEdit });
      return { ok: true, message: 'Penempatan PKL berhasil diperbarui.' };
    }

    // Mode Tambah (single nis atau batch nis_list)
    const nisListRaw = Array.isArray(p.nis_list) && p.nis_list.length ? p.nis_list : (p.nis ? [p.nis] : []);
    const nisList = Array.from(new Set(nisListRaw.map(x => String(x || '').trim()).filter(Boolean)));
    if (!nisList.length) return { ok: false, message: 'Pilih minimal 1 siswa untuk ditempatkan PKL.' };

    const siswaMap = {};
    readAll_(SHEET.SISWA).forEach(s => {
      if (isAktifStatus_(s.status)) siswaMap[String(s.nis || '').trim()] = s;
    });

    const existing = readAll_(SHEET.PENEMPATAN_PKL);
    const toAppend = [];
    const skipped = [];
    let dipindah = 0;

    const cStatus = hdr.indexOf('status');
    const cSelesai = hdr.indexOf('tgl_selesai');

    nisList.forEach(nis => {
      const sw = siswaMap[nis];
      if (!sw) {
        skipped.push(nis + ' (siswa tidak ditemukan / nonaktif)');
        return;
      }
      const overlaps = existing.filter(e => {
        if (String(e.nis || '').trim() !== nis) return false;
        if (String(e.status || 'AKTIF').trim().toUpperCase() !== 'AKTIF') return false;
        const em = getTanggalBersih_(e.tgl_mulai);
        const es = getTanggalBersih_(e.tgl_selesai);
        if (!em || !es) return true;
        return em <= tglSelesai && tglMulai <= es;
      });

      if (overlaps.length > 0) {
        if (!pindahOtomatis) {
          skipped.push(sw.nama + ' (sudah aktif di ' + (overlaps[0].nama_tempat || 'tempat lain') + ')');
          return;
        }
        overlaps.forEach(ov => {
          const oldStart = getTanggalBersih_(ov.tgl_mulai);
          const kemarinMulai = shiftTanggalHari_(tglMulai, -1);
          const tglTutup = (oldStart && kemarinMulai < oldStart) ? oldStart : kemarinMulai;
          if (cStatus !== -1) sh.getRange(ov._row, cStatus + 1).setValue('PINDAH');
          if (cSelesai !== -1) sh.getRange(ov._row, cSelesai + 1).setNumberFormat('@').setValue(tglTutup);
          ov.status = 'PINDAH';
          dipindah++;
        });
      }

      const idNew = 'PKLP-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase();
      toAppend.push({
        id_penempatan: idNew,
        nis: nis,
        nama: String(sw.nama || ''),
        kelas: String(sw.kelas || ''),
        id_tempat: idTempat,
        nama_tempat: String(tempat.nama_tempat || ''),
        id_pembimbing: idPembimbing,
        nama_pembimbing: String(guru.nama || ''),
        tgl_mulai: tglMulai,
        tgl_selesai: tglSelesai,
        pin_pkl: generatePinPkl6_(),
        status: 'AKTIF'
      });
    });

    if (toAppend.length > 0) {
      appendRowsObjects_(SHEET.PENEMPATAN_PKL, toAppend, ['id_penempatan', 'nis', 'tgl_mulai', 'tgl_selesai', 'pin_pkl']);
      catatAudit_({
        id_guru: sesi.id_guru,
        nama_guru: sesi.nama,
        aksi: 'TAMBAH_PENEMPATAN_PKL',
        modul: 'PKL',
        detail: toAppend.length + ' siswa -> ' + tempat.nama_tempat + (dipindah ? ' (' + dipindah + ' dipindahkan)' : '')
      });
    }

    if (!toAppend.length && skipped.length) {
      return { ok: false, message: 'Tidak ada siswa yang berhasil ditempatkan: ' + skipped.slice(0, 5).join('; ') };
    }
    return {
      ok: true,
      message: toAppend.length + ' siswa berhasil ditempatkan ke "' + tempat.nama_tempat + '"' +
        (dipindah ? ' (' + dipindah + ' penempatan lama otomatis ditandai PINDAH)' : '') +
        (skipped.length ? '. Dilewati: ' + skipped.length + ' siswa.' : '.'),
      berhasil: toAppend.length,
      dilewati: skipped
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function importPenempatanPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canManagePklMaster_(sesi.role)) {
      return { ok: false, message: 'Hanya Super Admin, Waka Kesiswaan, atau Koordinator PKL yang dapat mengimpor penempatan PKL.' };
    }
    const rows = Array.isArray(p.rows) ? p.rows : [];
    if (!rows.length) return { ok: false, message: 'File Excel kosong atau tidak memiliki baris data.' };

    const siswaMap = {};
    readAll_(SHEET.SISWA).forEach(s => {
      if (isAktifStatus_(s.status)) siswaMap[String(s.nis || '').trim()] = s;
    });

    const tempatById = {};
    const tempatByNama = {};
    readAll_(SHEET.TEMPAT_PKL).forEach(t => {
      tempatById[String(t.id_tempat || '').trim().toLowerCase()] = t;
      tempatByNama[String(t.nama_tempat || '').trim().toLowerCase()] = t;
    });

    const guruById = {};
    const guruByNama = {};
    readAll_(SHEET.GURU).forEach(g => {
      guruById[String(g.id_guru || '').trim().toLowerCase()] = g;
      guruByNama[String(g.nama || '').trim().toLowerCase()] = g;
    });

    const existing = readAll_(SHEET.PENEMPATAN_PKL);
    const toAppend = [];
    const errors = [];
    const batchRangesByNis = {};

    const pickField = (obj, keys) => {
      const objKeys = Object.keys(obj || {});
      for (let i = 0; i < keys.length; i++) {
        const want = keys[i];
        const hit = objKeys.find(k => String(k).trim().toLowerCase().replace(/[\s\-]+/g, '_') === want);
        if (hit !== undefined && obj[hit] !== undefined && String(obj[hit]).trim() !== '') {
          return obj[hit];
        }
      }
      return '';
    };

    rows.forEach((raw, idx) => {
      const lineNo = idx + 2;
      const nis = String(pickField(raw, ['nis', 'nis_siswa']) || '').trim();
      const tmpKey = String(pickField(raw, ['id_tempat', 'nama_tempat', 'tempat_pkl', 'tempat', 'dudi']) || '').trim();
      const pembKey = String(pickField(raw, ['id_pembimbing', 'nama_pembimbing', 'pembimbing', 'guru_pembimbing']) || '').trim();
      const tglMulai = parseTanggalImportPkl_(pickField(raw, ['tgl_mulai', 'tanggal_mulai', 'mulai']));
      const tglSelesai = parseTanggalImportPkl_(pickField(raw, ['tgl_selesai', 'tanggal_selesai', 'selesai']));
      const pinReq = String(pickField(raw, ['pin_pkl', 'pin']) || '').trim();

      if (!nis && !tmpKey && !pembKey) return; // baris kosong

      const sw = siswaMap[nis];
      if (!sw) { errors.push('Baris ' + lineNo + ': NIS "' + nis + '" tidak ditemukan di Master Siswa aktif.'); return; }

      const tmp = tempatById[tmpKey.toLowerCase()] || tempatByNama[tmpKey.toLowerCase()];
      if (!tmp) { errors.push('Baris ' + lineNo + ': Tempat PKL "' + tmpKey + '" belum terdaftar di Master Tempat PKL.'); return; }

      const gr = guruById[pembKey.toLowerCase()] || guruByNama[pembKey.toLowerCase()];
      if (!gr) { errors.push('Baris ' + lineNo + ': Pembimbing "' + pembKey + '" tidak ditemukan di Master Guru.'); return; }

      if (!tglMulai || !tglSelesai || tglSelesai < tglMulai) {
        errors.push('Baris ' + lineNo + ': Format tgl_mulai/tgl_selesai tidak valid (gunakan YYYY-MM-DD atau DD/MM/YYYY).');
        return;
      }

      const overlapDb = existing.some(e => {
        if (String(e.nis || '').trim() !== nis) return false;
        if (String(e.status || 'AKTIF').trim().toUpperCase() !== 'AKTIF') return false;
        const em = getTanggalBersih_(e.tgl_mulai);
        const es = getTanggalBersih_(e.tgl_selesai);
        return (!em || !es) || (em <= tglSelesai && tglMulai <= es);
      });
      const overlapBatch = (batchRangesByNis[nis] || []).some(r => r.m <= tglSelesai && tglMulai <= r.s);
      if (overlapDb || overlapBatch) {
        errors.push('Baris ' + lineNo + ': NIS ' + nis + ' (' + sw.nama + ') bentrok jadwal dengan penempatan PKL aktif lain.');
        return;
      }

      if (!batchRangesByNis[nis]) batchRangesByNis[nis] = [];
      batchRangesByNis[nis].push({ m: tglMulai, s: tglSelesai });

      const pinFinal = /^\d{6}$/.test(pinReq) ? pinReq : generatePinPkl6_();
      toAppend.push({
        id_penempatan: 'PKLP-' + Utilities.formatDate(new Date(), TZ, 'yyMMdd') + '-' + Utilities.getUuid().replace(/-/g, '').slice(0, 6).toUpperCase(),
        nis: nis,
        nama: String(sw.nama || ''),
        kelas: String(sw.kelas || ''),
        id_tempat: String(tmp.id_tempat || ''),
        nama_tempat: String(tmp.nama_tempat || ''),
        id_pembimbing: String(gr.id_guru || ''),
        nama_pembimbing: String(gr.nama || ''),
        tgl_mulai: tglMulai,
        tgl_selesai: tglSelesai,
        pin_pkl: pinFinal,
        status: 'AKTIF'
      });
    });

    if (toAppend.length > 0) {
      appendRowsObjects_(SHEET.PENEMPATAN_PKL, toAppend, ['id_penempatan', 'nis', 'tgl_mulai', 'tgl_selesai', 'pin_pkl']);
      catatAudit_({
        id_guru: sesi.id_guru,
        nama_guru: sesi.nama,
        aksi: 'IMPORT_PENEMPATAN_PKL',
        modul: 'PKL',
        detail: 'Berhasil ' + toAppend.length + ', gagal ' + errors.length
      });
    }

    return {
      ok: toAppend.length > 0 || errors.length === 0,
      message: 'Import selesai: ' + toAppend.length + ' penempatan berhasil ditambahkan' + (errors.length ? ', ' + errors.length + ' baris gagal.' : '.'),
      data: {
        berhasil: toAppend.length,
        gagal: errors.length,
        diperbarui: 0,
        detail_error: errors.slice(0, 100).map((msg, i) => {
          const m = String(msg).match(/^Baris\s+(\d+):\s*(.*)$/i);
          return { baris: m ? Number(m[1]) : (i + 2), alasan: m ? m[2] : msg };
        })
      },
      berhasil: toAppend.length,
      gagal: errors.length,
      errors: errors.slice(0, 30)
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function resetPinPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const idPenempatan = String(p.id_penempatan || '').trim();
    if (!idPenempatan) return { ok: false, message: 'ID Penempatan wajib diisi.' };

    const ss = getSS_();
    const sh = ss.getSheetByName(SHEET.PENEMPATAN_PKL);
    if (!sh || sh.getLastRow() < 2) return { ok: false, message: 'Data penempatan kosong.' };
    const vals = sh.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cId = hdr.indexOf('id_penempatan');
    const cNis = hdr.indexOf('nis');
    const cPemb = hdr.indexOf('id_pembimbing');
    const cPin = hdr.indexOf('pin_pkl');

    let foundRow = -1;
    let nisTarget = '';
    let idPembTarget = '';
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][cId]).trim() === idPenempatan) {
        foundRow = i + 1;
        nisTarget = String(vals[i][cNis] || '').trim();
        idPembTarget = String(vals[i][cPemb] || '').trim();
        break;
      }
    }
    if (foundRow === -1) return { ok: false, message: 'Penempatan PKL tidak ditemukan.' };

    const boleh = canManagePklMaster_(sesi.role) ||
      (isPembimbingPklRole_(sesi.role) && idPembTarget === String(sesi.id_guru || '').trim());
    if (!boleh) {
      return { ok: false, message: 'Anda tidak berwenang mereset PIN siswa ini.' };
    }

    const pinReq = String(p.pin_baru || '').trim();
    const pinBaru = /^\d{6}$/.test(pinReq) ? pinReq : generatePinPkl6_();
    sh.getRange(foundRow, cPin + 1).setNumberFormat('@').setValue(pinBaru);
    try {
      const c = CacheService.getScriptCache();
      c.remove('pkl_rl_' + nisTarget.toLowerCase());
      c.put('pkl_pin_ver_' + nisTarget.toLowerCase(), pinBaru, 21600);
    } catch (_) {}
    catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'RESET_PIN_PKL', modul: 'PKL', detail: idPenempatan + ' (NIS ' + nisTarget + ')' });
    return { ok: true, message: 'PIN PKL baru berhasil dibuat: ' + pinBaru, pin_pkl: pinBaru };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function hapusPenempatanPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    if (!canManagePklMaster_(sesi.role)) {
      return { ok: false, message: 'Hanya Super Admin, Waka Kesiswaan, atau Koordinator PKL yang dapat menghapus penempatan PKL.' };
    }
    const idPenempatan = String(p.id_penempatan || '').trim();
    if (!idPenempatan) return { ok: false, message: 'ID Penempatan wajib diisi.' };

    const ss = getSS_();
    const sh = ss.getSheetByName(SHEET.PENEMPATAN_PKL);
    if (!sh || sh.getLastRow() < 2) return { ok: false, message: 'Data penempatan kosong.' };
    const vals = sh.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cId = hdr.indexOf('id_penempatan');
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][cId]).trim() === idPenempatan) {
        sh.deleteRow(i + 1);
        catatAudit_({ id_guru: sesi.id_guru, nama_guru: sesi.nama, aksi: 'HAPUS_PENEMPATAN_PKL', modul: 'PKL', detail: idPenempatan });
        return { ok: true, message: 'Penempatan PKL berhasil dihapus.' };
      }
    }
    return { ok: false, message: 'Penempatan PKL tidak ditemukan.' };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// --- 4. MONITORING, VALIDASI & LAPORAN PKL ---
function getMonitoringPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const viewAll = canViewAllPkl_(sesi.role);
    const isPemb = isPembimbingPklRole_(sesi.role);
    const isWali = String(sesi.role || '').toUpperCase().split(',').map(r => r.trim()).includes('WALI_KELAS');
    if (!viewAll && !isPemb && !isWali) {
      return { ok: false, message: 'Anda tidak memiliki akses monitoring PKL.' };
    }

    const today = todayStr_();
    const dari = getTanggalBersih_(p && p.dari) || today;
    const sampai = getTanggalBersih_(p && p.sampai) || dari;
    const filterTempat = String((p && p.id_tempat) || '').trim();
    const filterPemb = String((p && p.id_pembimbing) || '').trim();

    const kelasAmpu = (!viewAll && isWali) ? getKelasAmpu_(sesi) : [];
    const nisBimbingan = (!viewAll && isPemb) ? getNisBimbinganPkl_(sesi) : new Set();

    const siswaMap = {};
    readAll_(SHEET.SISWA).forEach(s => { siswaMap[String(s.nis || '').trim()] = s; });
    const guruMap = {};
    readAll_(SHEET.GURU).forEach(g => { guruMap[String(g.id_guru || '').trim()] = g; });
    const tempatMap = {};
    readAll_(SHEET.TEMPAT_PKL).forEach(t => { tempatMap[String(t.id_tempat || '').trim()] = t; });

    // Penempatan yang relevan pada rentang tanggal & cakupan role
    const penempatanList = readAll_(SHEET.PENEMPATAN_PKL).filter(r => {
      const st = String(r.status || 'AKTIF').trim().toUpperCase();
      if (st === 'NONAKTIF' || st === 'BATAL' || st === 'PINDAH') return false;
      const m = getTanggalBersih_(r.tgl_mulai);
      const s = getTanggalBersih_(r.tgl_selesai);
      if (m && m > sampai) return false;
      if (s && s < dari) return false;

      const nis = String(r.nis || '').trim();
      const kls = String(r.kelas || '').trim();
      if (!viewAll) {
        const okPemb = isPemb && nisBimbingan.has(nis);
        const okWali = isWali && kelasAmpu.includes(kls);
        if (!okPemb && !okWali) return false;
      }
      if (filterTempat && String(r.id_tempat || '').trim() !== filterTempat) return false;
      if (filterPemb && String(r.id_pembimbing || '').trim() !== filterPemb) return false;
      return true;
    });

    const allowedNisSet = new Set(penempatanList.map(r => String(r.nis || '').trim()));
    const penempatanByNis = {};
    penempatanList.forEach(r => {
      const n = String(r.nis || '').trim();
      if (!penempatanByNis[n] || String(r.status || '').toUpperCase() === 'AKTIF') {
        penempatanByNis[n] = r;
      }
    });

    const canValidateNis = nis => {
      if (canManagePklMaster_(sesi.role) || isAdminRole_(sesi.role)) return true;
      if (isPemb && nisBimbingan.has(nis)) return true;
      return false;
    };

    // Semua log PKL dalam rentang tanggal untuk siswa pada cakupan
    const logs = readAll_(SHEET.PRESENSI_PKL).filter(r => {
      const tgl = getTanggalBersih_(r.tanggal);
      if (!tgl || tgl < dari || tgl > sampai) return false;
      const nis = String(r.nis || '').trim();
      if (!allowedNisSet.has(nis)) return false;
      return true;
    }).map(r => {
      const nis = String(r.nis || '').trim();
      const sw = siswaMap[nis] || {};
      const pen = penempatanByNis[nis] || {};
      const gr = guruMap[String(r.id_pembimbing || pen.id_pembimbing || '').trim()] || {};
      const urls = formatFotoDriveUrls_(r.foto_file_id, r.foto_url);
      return {
        id_log: String(r.id_log || ''),
        timestamp: String(r.timestamp || ''),
        tanggal: getTanggalBersih_(r.tanggal),
        nis: nis,
        nama: String(sw.nama || r.nama || '').trim(),
        kelas: String(sw.kelas || r.kelas || '').trim(),
        id_tempat: String(r.id_tempat || pen.id_tempat || '').trim(),
        nama_tempat: String(r.nama_tempat || pen.nama_tempat || '').trim(),
        id_pembimbing: String(r.id_pembimbing || pen.id_pembimbing || '').trim(),
        nama_pembimbing: String(gr.nama || pen.nama_pembimbing || '').trim(),
        no_hp_ortu: getNoHpOrtu_(sw),
        jenis: String(r.jenis || '').trim().toUpperCase(),
        jam: formatJamSheet(r.jam, '-'),
        lat: parseKoordinatNum_(r.lat),
        lng: parseKoordinatNum_(r.lng),
        akurasi_m: Number(r.akurasi_m || 0),
        jarak_m: r.jarak_m === '' || r.jarak_m === null || r.jarak_m === undefined ? null : Number(r.jarak_m),
        status_lokasi: String(r.status_lokasi || 'TERCATAT').trim().toUpperCase(),
        foto_file_id: urls.foto_file_id,
        foto_thumb_url: urls.foto_thumb_url,
        foto_view_url: urls.foto_view_url,
        catatan_siswa: String(r.catatan_siswa || ''),
        validasi: String(r.validasi || 'MENUNGGU').trim().toUpperCase(),
        catatan_validasi: String(r.catatan_validasi || ''),
        divalidasi_oleh: String(r.divalidasi_oleh || ''),
        bisa_validasi: canValidateNis(nis)
      };
    }).sort((a, b) => String(b.timestamp || '').localeCompare(String(a.timestamp || '')));

    // Keterangan absen (SAKIT / IZIN / ALPA) pada rentang tanggal
    const ketRange = readAll_(SHEET.KETERANGAN).filter(k => {
      const tgl = getTanggalBersih_(k.tanggal);
      if (!tgl || tgl < dari || tgl > sampai) return false;
      return allowedNisSet.has(String(k.nis || '').trim());
    });

    // Ringkasan per siswa (untuk tab Rekap & untuk siswa yang belum absen pada tampilan 1 hari)
    const isAktifLog = l => l.validasi !== 'MINTA_ULANG' && l.validasi !== 'TOLAK_ALPA';
    const rekapMap = {};
    penempatanList.forEach(pen => {
      const nis = String(pen.nis || '').trim();
      if (rekapMap[nis]) return;
      const sw = siswaMap[nis] || {};
      const tmp = tempatMap[String(pen.id_tempat || '').trim()] || {};
      const gr = guruMap[String(pen.id_pembimbing || '').trim()] || {};
      rekapMap[nis] = {
        nis: nis,
        nama: String(sw.nama || pen.nama || '').trim(),
        kelas: String(sw.kelas || pen.kelas || '').trim(),
        id_tempat: String(pen.id_tempat || '').trim(),
        nama_tempat: String(tmp.nama_tempat || pen.nama_tempat || '').trim(),
        id_pembimbing: String(pen.id_pembimbing || '').trim(),
        nama_pembimbing: String(gr.nama || pen.nama_pembimbing || '').trim(),
        no_hp_ortu: getNoHpOrtu_(sw),
        hari_hadir_set: new Set(),
        hari_pulang_set: new Set(),
        luar_radius: 0,
        minta_ulang: 0,
        ditolak: 0,
        sakit: 0,
        izin: 0,
        alpa: 0,
        jam_datang_terakhir: '-',
        jam_pulang_terakhir: '-',
        status_lokasi_terakhir: '-',
        validasi_terakhir: '-',
        keterangan_hari: '',
        bisa_validasi: canValidateNis(nis)
      };
    });

    logs.forEach(l => {
      const rk = rekapMap[l.nis];
      if (!rk) return;
      if (l.validasi === 'MINTA_ULANG') rk.minta_ulang++;
      if (l.validasi === 'TOLAK_ALPA') rk.ditolak++;
      if (isAktifLog(l)) {
        if (l.jenis === 'DATANG') {
          rk.hari_hadir_set.add(l.tanggal);
          if (l.status_lokasi === 'LUAR_RADIUS') rk.luar_radius++;
          if (rk.jam_datang_terakhir === '-') {
            rk.jam_datang_terakhir = l.jam;
            rk.status_lokasi_terakhir = l.status_lokasi;
            rk.validasi_terakhir = l.validasi;
          }
        } else if (l.jenis === 'PULANG') {
          rk.hari_pulang_set.add(l.tanggal);
          if (rk.jam_pulang_terakhir === '-') rk.jam_pulang_terakhir = l.jam;
        }
      }
    });

    ketRange.forEach(k => {
      const nis = String(k.nis || '').trim();
      const rk = rekapMap[nis];
      if (!rk) return;
      const st = String(k.status || '').trim().toUpperCase();
      if (st === 'SAKIT') rk.sakit++;
      else if (st === 'IZIN') rk.izin++;
      else if (st === 'ALPA') rk.alpa++;
      if (dari === sampai) rk.keterangan_hari = st + (k.keterangan ? ' (' + k.keterangan + ')' : '');
    });

    const rekapList = Object.keys(rekapMap).map(nis => {
      const r = rekapMap[nis];
      return {
        nis: r.nis,
        nama: r.nama,
        kelas: r.kelas,
        id_tempat: r.id_tempat,
        nama_tempat: r.nama_tempat,
        id_pembimbing: r.id_pembimbing,
        nama_pembimbing: r.nama_pembimbing,
        no_hp_ortu: r.no_hp_ortu,
        hari_hadir: r.hari_hadir_set.size,
        hari_pulang: r.hari_pulang_set.size,
        luar_radius: r.luar_radius,
        minta_ulang: r.minta_ulang,
        ditolak: r.ditolak,
        sakit: r.sakit,
        izin: r.izin,
        alpa: r.alpa,
        jam_datang_terakhir: r.jam_datang_terakhir,
        jam_pulang_terakhir: r.jam_pulang_terakhir,
        status_lokasi_terakhir: r.status_lokasi_terakhir,
        validasi_terakhir: r.validasi_terakhir,
        keterangan_hari: r.keterangan_hari,
        status_hari: r.hari_hadir_set.size > 0
          ? 'HADIR'
          : (r.sakit > 0 ? 'SAKIT' : (r.izin > 0 ? 'IZIN' : (r.alpa > 0 ? 'ALPA' : 'BELUM'))),
        bisa_validasi: r.bisa_validasi
      };
    }).sort((a, b) => (a.kelas + a.nama).localeCompare(b.kelas + b.nama));

    // KPI Summary
    let sumHadir = 0, sumBelum = 0, sumSakitIzinAlpa = 0, sumLuarRadius = 0, sumMenunggu = 0;
    rekapList.forEach(r => {
      if (r.hari_hadir > 0) sumHadir++;
      else if (r.sakit > 0 || r.izin > 0 || r.alpa > 0) sumSakitIzinAlpa++;
      else sumBelum++;
    });
    logs.forEach(l => {
      if (isAktifLog(l) && l.status_lokasi === 'LUAR_RADIUS') sumLuarRadius++;
      if (l.validasi === 'MENUNGGU') sumMenunggu++;
    });

    return {
      ok: true,
      data: {
        dari: dari,
        sampai: sampai,
        summary: {
          total_siswa: rekapList.length,
          hadir: sumHadir,
          belum: sumBelum,
          sakit_izin_alpa: sumSakitIzinAlpa,
          luar_radius: sumLuarRadius,
          menunggu_validasi: sumMenunggu,
          total_log: logs.length
        },
        harian: logs,
        rekap: rekapList
      }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function prosesValidasiPklCore_(opts) {
  const idLog = String((opts && opts.id_log) || '').trim();
  const aksi = String((opts && opts.aksi) || '').trim().toUpperCase();
  const catatan = String((opts && opts.catatan_validasi) || '').trim().slice(0, 250);
  const actorId = String((opts && opts.actor_id) || '').trim();
  const actorNama = String((opts && opts.actor_nama) || 'Petugas').trim();
  const auditModul = String((opts && opts.audit_modul) || 'PKL').trim();
  const auditSuffix = String((opts && opts.audit_suffix) || '').trim();
  const onlyIfPending = Boolean(opts && opts.only_if_pending);
  const authorizeFn = opts && typeof opts.authorize === 'function' ? opts.authorize : null;

  if (!idLog) return { ok: false, message: 'ID log absensi PKL wajib diisi.' };
  if (!['SAH', 'MINTA_ULANG', 'TOLAK_ALPA'].includes(aksi)) {
    return { ok: false, message: 'Aksi validasi tidak valid (gunakan SAH, MINTA_ULANG, atau TOLAK_ALPA).' };
  }

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    return { ok: false, message: 'Server sedang sibuk. Coba ulangi beberapa detik lagi.' };
  }

  let logInfo = null;
  let catatanFinal = '';
  try {
    const ss = getSS_();
    const sh = ss.getSheetByName(SHEET.PRESENSI_PKL);
    if (!sh || sh.getLastRow() < 2) return { ok: false, message: 'Log presensi PKL kosong.' };

    const vals = sh.getDataRange().getValues();
    const hdr = vals[0].map(h => String(h).trim().toLowerCase());
    const cId = hdr.indexOf('id_log');
    const cNis = hdr.indexOf('nis');
    const cNama = hdr.indexOf('nama');
    const cKelas = hdr.indexOf('kelas');
    const cTempat = hdr.indexOf('nama_tempat');
    const cPemb = hdr.indexOf('id_pembimbing');
    const cTgl = hdr.indexOf('tanggal');
    const cJam = hdr.indexOf('jam');
    const cJenis = hdr.indexOf('jenis');
    const cLat = hdr.indexOf('lat');
    const cLng = hdr.indexOf('lng');
    const cJarak = hdr.indexOf('jarak_m');
    const cStLok = hdr.indexOf('status_lokasi');
    const cCatSiswa = hdr.indexOf('catatan_siswa');
    const cVal = hdr.indexOf('validasi');
    const cCat = hdr.indexOf('catatan_validasi');
    const cOleh = hdr.indexOf('divalidasi_oleh');

    let foundRow = -1;
    let rowData = null;
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][cId]).trim() === idLog) {
        foundRow = i + 1;
        rowData = vals[i];
        break;
      }
    }
    if (foundRow === -1) return { ok: false, message: 'Log absensi PKL tidak ditemukan.' };

    const nis = String(rowData[cNis] || '').trim();
    const nama = String(rowData[cNama] || '').trim();
    const kelas = String(rowData[cKelas] || '').trim();
    const tgl = getTanggalBersih_(rowData[cTgl]);
    const jenis = String(rowData[cJenis] || 'DATANG').trim().toUpperCase();
    const curVal = String(cVal !== -1 ? rowData[cVal] : 'MENUNGGU').trim().toUpperCase() || 'MENUNGGU';
    const curOleh = String(cOleh !== -1 ? rowData[cOleh] : '').trim();

    logInfo = {
      id_log: idLog,
      nis: nis,
      nama: nama,
      kelas: kelas,
      nama_tempat: cTempat !== -1 ? String(rowData[cTempat] || '').trim() : '',
      id_pembimbing: cPemb !== -1 ? String(rowData[cPemb] || '').trim() : '',
      tanggal: tgl,
      jam: cJam !== -1 ? formatJamSheet(rowData[cJam], '-') : '-',
      jenis: jenis,
      lat: cLat !== -1 && rowData[cLat] !== '' ? Number(rowData[cLat]) : null,
      lng: cLng !== -1 && rowData[cLng] !== '' ? Number(rowData[cLng]) : null,
      jarak_m: cJarak !== -1 && rowData[cJarak] !== '' ? Number(rowData[cJarak]) : null,
      status_lokasi: cStLok !== -1 ? String(rowData[cStLok] || '').trim().toUpperCase() : '',
      catatan_siswa: cCatSiswa !== -1 ? String(rowData[cCatSiswa] || '').trim() : '',
      validasi_lama: curVal,
      divalidasi_oleh_lama: curOleh
    };

    if (authorizeFn) {
      const authRes = authorizeFn(logInfo);
      if (authRes && authRes.ok === false) return authRes;
    }

    if (onlyIfPending && curVal !== 'MENUNGGU') {
      return {
        ok: true,
        alreadyProcessed: true,
        currentStatus: curVal,
        currentBy: curOleh,
        log: logInfo,
        message: 'Absensi ' + nama + ' sudah berstatus ' + curVal + (curOleh ? ' oleh ' + curOleh : '') + '.'
      };
    }

    catatanFinal = catatan || (
      aksi === 'MINTA_ULANG' ? 'Mohon ambil ulang foto selfie dengan jelas di lokasi PKL.' :
      (aksi === 'TOLAK_ALPA' ? 'Absensi PKL ditolak oleh pembimbing.' : '')
    );

    if (cVal !== -1) sh.getRange(foundRow, cVal + 1).setValue(aksi);
    if (cCat !== -1) sh.getRange(foundRow, cCat + 1).setValue(catatanFinal);
    if (cOleh !== -1) sh.getRange(foundRow, cOleh + 1).setValue(actorNama);

    if (aksi === 'MINTA_ULANG') {
      // Buka ulang slot DATANG atau PULANG saja; JANGAN tandai ALPA agar siswa bisa kirim ulang
      hapusBarisPklSinkron_(nis, tgl, jenis);
    } else if (aksi === 'TOLAK_ALPA') {
      // Batalkan kehadiran hari itu di gerbang/rekap & catat ALPA (foto tetap tersimpan sebagai bukti audit)
      hapusBarisPklSinkron_(nis, tgl, 'ALL');
      upsertAlpaPkl_({ nis: nis, nama: nama, kelas: kelas }, tgl, catatanFinal, actorNama);
    }
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }

  catatAudit_({
    id_guru: actorId,
    nama_guru: actorNama,
    aksi: 'VALIDASI_PKL_' + aksi + auditSuffix,
    modul: auditModul,
    detail: idLog + ' (' + logInfo.nis + ' ' + logInfo.jenis + ' ' + logInfo.tanggal + ')' + (catatanFinal ? ' — ' + catatanFinal : '')
  });

  const msgMap = {
    SAH: 'Absensi PKL ' + logInfo.nama + ' berhasil disahkan.',
    MINTA_ULANG: 'Permintaan selfie ulang (' + logInfo.jenis + ') dikirim ke ' + logInfo.nama + '. Siswa dapat absen ulang sekarang.',
    TOLAK_ALPA: 'Absensi PKL ' + logInfo.nama + ' ditolak dan status diubah menjadi ALPA (foto tetap tersimpan sebagai arsip).'
  };
  return {
    ok: true,
    alreadyProcessed: false,
    currentStatus: aksi,
    currentBy: actorNama,
    catatan_validasi: catatanFinal,
    log: logInfo,
    message: msgMap[aksi]
  };
}

function validasiAbsenPkl_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const bolehSemua = canManagePklMaster_(sesi.role) || isAdminRole_(sesi.role);
    const nisBimbingan = bolehSemua ? null : (isPembimbingPklRole_(sesi.role) ? getNisBimbinganPkl_(sesi) : null);

    return prosesValidasiPklCore_({
      id_log: p && p.id_log,
      aksi: p && p.validasi,
      catatan_validasi: p && p.catatan_validasi,
      actor_id: sesi.id_guru,
      actor_nama: sesi.nama,
      audit_modul: 'PKL',
      audit_suffix: '',
      only_if_pending: false,
      authorize: function(logInfo) {
        const boleh = bolehSemua || (nisBimbingan && nisBimbingan.has(logInfo.nis));
        if (!boleh) {
          return { ok: false, message: 'Anda hanya berhak memvalidasi absensi siswa bimbingan PKL Anda sendiri.' };
        }
        return { ok: true };
      }
    });
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function sahkanMassalPklDiLokasi_(token, p) {
  try {
    const sesi = verifikasiToken_(token);
    const bolehSemua = canManagePklMaster_(sesi.role) || isAdminRole_(sesi.role);
    const bolehPemb = isPembimbingPklRole_(sesi.role);
    if (!bolehSemua && !bolehPemb) {
      return { ok: false, message: 'Hanya Admin, Koordinator PKL, atau Pembimbing PKL yang berhak mengesahkan absensi PKL.' };
    }
    const nisBimbingan = bolehSemua ? null : getNisBimbinganPkl_(sesi);
    const dari = getTanggalBersih_(p && p.dari) || todayStr_();
    const sampai = getTanggalBersih_(p && p.sampai) || dari;
    const filterTempat = String((p && p.id_tempat) || '').trim();

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) {
      return { ok: false, message: 'Server sedang sibuk. Coba ulangi beberapa detik lagi.' };
    }

    let jumlahSah = 0;
    try {
      const ss = getSS_();
      const sh = ss.getSheetByName(SHEET.PRESENSI_PKL);
      if (!sh || sh.getLastRow() < 2) {
        return { ok: true, jumlah: 0, message: 'Tidak ada log absensi PKL Di Lokasi yang menunggu pengesahan.' };
      }
      const vals = sh.getDataRange().getValues();
      const hdr = vals[0].map(h => String(h).trim().toLowerCase());
      const cNis = hdr.indexOf('nis');
      const cTgl = hdr.indexOf('tanggal');
      const cTmp = hdr.indexOf('id_tempat');
      const cStLok = hdr.indexOf('status_lokasi');
      const cVal = hdr.indexOf('validasi');
      const cCat = hdr.indexOf('catatan_validasi');
      const cOleh = hdr.indexOf('divalidasi_oleh');

      for (let i = 1; i < vals.length; i++) {
        const row = vals[i];
        const tgl = getTanggalBersih_(row[cTgl]);
        if (!tgl || tgl < dari || tgl > sampai) continue;
        if (filterTempat && cTmp !== -1 && String(row[cTmp] || '').trim() !== filterTempat) continue;
        const nis = String(row[cNis] || '').trim();
        if (!bolehSemua && (!nisBimbingan || !nisBimbingan.has(nis))) continue;

        const stLok = String(cStLok !== -1 ? row[cStLok] : '').trim().toUpperCase();
        const val = String(cVal !== -1 ? row[cVal] : 'MENUNGGU').trim().toUpperCase() || 'MENUNGGU';
        // HANYA sahkan yang DI_LOKASI dan masih MENUNGGU — LUAR_RADIUS tetap wajib dicek satu per satu!
        if (stLok !== 'DI_LOKASI' || val !== 'MENUNGGU') continue;

        const rIdx = i + 1;
        if (cVal !== -1) sh.getRange(rIdx, cVal + 1).setValue('SAH');
        if (cCat !== -1 && !String(row[cCat] || '').trim()) {
          sh.getRange(rIdx, cCat + 1).setValue('Disahkan massal (Di Lokasi)');
        }
        if (cOleh !== -1) sh.getRange(rIdx, cOleh + 1).setValue(sesi.nama);
        jumlahSah++;
      }
      if (jumlahSah > 0) SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }

    if (jumlahSah > 0) {
      catatAudit_({
        id_guru: sesi.id_guru,
        nama_guru: sesi.nama,
        aksi: 'VALIDASI_PKL_SAH_MASSAL',
        modul: 'PKL',
        detail: jumlahSah + ' absensi PKL Di Lokasi (' + dari + ' s/d ' + sampai + (filterTempat ? ', tempat ' + filterTempat : '') + ') disahkan massal'
      });
    }

    return {
      ok: true,
      jumlah: jumlahSah,
      message: jumlahSah > 0
        ? (jumlahSah + ' absensi PKL berstatus Di Lokasi berhasil disahkan sekaligus. Log Luar Radius tetap aman untuk dicek satu per satu.')
        : 'Tidak ada log PKL Di Lokasi yang menunggu validasi pada filter ini.'
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// --- 5. DATA DUMMY UJI COBA PKL (KHUSUS SUPER_ADMIN — TERISOLASI 100%) ---
function buatDataDummyPkl_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isSuperAdminRole_(sesi.role)) {
      return { ok: false, message: 'Fitur Buat Data Dummy Uji Coba hanya tersedia untuk SUPER_ADMIN.' };
    }

    const today = todayStr_();
    const selesai = shiftTanggalHari_(today, 30);
    const created = [];

    // 1. MASTER_KELAS: K_PKLTEST / UJI_COBA_PKL
    if (!readAll_(SHEET.KELAS).some(k => String(k.id_kelas || '').trim() === DUMMY_PKL_IDS_.KELAS_ID || String(k.nama_kelas || '').trim() === DUMMY_PKL_IDS_.KELAS_NAMA)) {
      appendRow_(SHEET.KELAS, {
        id_kelas: DUMMY_PKL_IDS_.KELAS_ID,
        nama_kelas: DUMMY_PKL_IDS_.KELAS_NAMA,
        tingkat: 'XII',
        jurusan: 'UJI COBA PKL',
        wali_kelas: '',
        status: 'AKTIF'
      });
      created.push('Kelas UJI_COBA_PKL');
    }

    // 2. MASTER_SISWA: PKLTEST01 & PKLTEST02
    const existingSiswa = readAll_(SHEET.SISWA);
    const dummySiswaDef = [
      { nis: 'PKLTEST01', nama: 'Siswa Uji PKL 1', jk: 'L' },
      { nis: 'PKLTEST02', nama: 'Siswa Uji PKL 2', jk: 'P' }
    ];
    dummySiswaDef.forEach(ds => {
      if (!existingSiswa.some(s => String(s.nis || '').trim() === ds.nis)) {
        appendRow_(SHEET.SISWA, {
          nis: ds.nis,
          nama: ds.nama,
          kelas: DUMMY_PKL_IDS_.KELAS_NAMA,
          jk: ds.jk,
          status: 'AKTIF',
          uid_rfid: '',
          foto_url: '',
          tgl_daftar: today,
          catatan: 'DATA DUMMY UJI COBA PKL (Aman dihapus lewat tombol Bersihkan Data Dummy)',
          no_hp_ortu: ''
        }, ['nis', 'tgl_daftar']);
        created.push('Siswa ' + ds.nis);
      }
    });

    // 3. MASTER_GURU: G_PKLTEST (PIN 123456, role PEMBIMBING_PKL)
    if (!readAll_(SHEET.GURU).some(g => String(g.id_guru || '').trim() === DUMMY_PKL_IDS_.GURU_ID)) {
      appendRow_(SHEET.GURU, {
        id_guru: DUMMY_PKL_IDS_.GURU_ID,
        nama: 'Pembimbing Uji PKL',
        pin: '123456',
        role: 'PEMBIMBING_PKL',
        status: 'AKTIF',
        no_hp: '',
        uid_rfid: ''
      }, ['id_guru', 'pin']);
      created.push('Guru G_PKLTEST');
    }

    // 4. TEMPAT_PKL: DUDI-TEST
    if (!readAll_(SHEET.TEMPAT_PKL).some(t => String(t.id_tempat || '').trim() === DUMMY_PKL_IDS_.TEMPAT_ID)) {
      appendRow_(SHEET.TEMPAT_PKL, {
        id_tempat: DUMMY_PKL_IDS_.TEMPAT_ID,
        nama_tempat: 'Lokasi Uji Coba PKL',
        alamat: 'Klik Edit lalu tombol "Ambil Lokasi Saya Sekarang" untuk uji radius GPS',
        lat: '',
        lng: '',
        radius_m: 150,
        pembimbing_dudi: 'Pembimbing DU/DI Uji',
        no_hp_dudi: '',
        status: 'AKTIF'
      }, ['id_tempat']);
      created.push('Tempat DUDI-TEST');
    }

    // 5. PENEMPATAN_PKL: PKLP-TEST01 (PIN 111111) & PKLP-TEST02 (PIN 222222)
    const existingPen = readAll_(SHEET.PENEMPATAN_PKL);
    const dummyPenDef = [
      { id: 'PKLP-TEST01', nis: 'PKLTEST01', nama: 'Siswa Uji PKL 1', pin: '111111' },
      { id: 'PKLP-TEST02', nis: 'PKLTEST02', nama: 'Siswa Uji PKL 2', pin: '222222' }
    ];
    dummyPenDef.forEach(dp => {
      if (!existingPen.some(x => String(x.id_penempatan || '').trim() === dp.id)) {
        appendRow_(SHEET.PENEMPATAN_PKL, {
          id_penempatan: dp.id,
          nis: dp.nis,
          nama: dp.nama,
          kelas: DUMMY_PKL_IDS_.KELAS_NAMA,
          id_tempat: DUMMY_PKL_IDS_.TEMPAT_ID,
          nama_tempat: 'Lokasi Uji Coba PKL',
          id_pembimbing: DUMMY_PKL_IDS_.GURU_ID,
          nama_pembimbing: 'Pembimbing Uji PKL',
          tgl_mulai: today,
          tgl_selesai: selesai,
          pin_pkl: dp.pin,
          status: 'AKTIF'
        }, ['id_penempatan', 'nis', 'tgl_mulai', 'tgl_selesai', 'pin_pkl']);
        created.push('Penempatan ' + dp.nis);
      }
    });

    catatAudit_({
      id_guru: sesi.id_guru,
      nama_guru: sesi.nama,
      aksi: 'BUAT_DATA_DUMMY_PKL',
      modul: 'PKL',
      detail: created.length ? created.join(', ') : 'Sudah tersedia sebelumnya'
    });

    return {
      ok: true,
      message: created.length
        ? 'Data dummy uji coba PKL berhasil disiapkan (' + created.length + ' item baru).'
        : 'Seluruh data dummy uji coba PKL sudah tersedia dan siap digunakan.',
      akun: {
        siswa_1: { nis: 'PKLTEST01', pin: '111111' },
        siswa_2: { nis: 'PKLTEST02', pin: '222222' },
        pembimbing: { id_guru: 'G_PKLTEST', pin: '123456', role: 'PEMBIMBING_PKL' },
        tempat: { id_tempat: 'DUDI-TEST', nama_tempat: 'Lokasi Uji Coba PKL' }
      }
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

function bersihkanDataDummyPkl_(token) {
  try {
    const sesi = verifikasiToken_(token);
    if (!isSuperAdminRole_(sesi.role)) {
      return { ok: false, message: 'Fitur Bersihkan Data Dummy hanya tersedia untuk SUPER_ADMIN.' };
    }

    const ss = getSS_();
    let totalBarisDihapus = 0;
    let totalFotoDrive = 0;

    // 1. Pindahkan foto selfie milik siswa dummy di Google Drive ke Trash
    readAll_(SHEET.PRESENSI_PKL).forEach(r => {
      if (DUMMY_PKL_IDS_.SISWA.includes(String(r.nis || '').trim())) {
        if (trashDriveFileAman_(r.foto_file_id)) totalFotoDrive++;
      }
    });

    // Helper hapus baris yang cocok secara bottom-up (AMAN 100%, tidak menyentuh data asli!)
    const deleteMatchingRows = (sheetName, predicate) => {
      const sh = ss.getSheetByName(sheetName);
      if (!sh || sh.getLastRow() < 2) return 0;
      const vals = sh.getDataRange().getValues();
      const hdr = vals[0].map(h => String(h).trim().toLowerCase());
      const rowsToDelete = [];
      for (let i = 1; i < vals.length; i++) {
        const obj = {};
        for (let j = 0; j < hdr.length; j++) obj[hdr[j]] = vals[i][j];
        if (predicate(obj)) rowsToDelete.push(i + 1);
      }
      for (let k = rowsToDelete.length - 1; k >= 0; k--) {
        sh.deleteRow(rowsToDelete[k]);
      }
      return rowsToDelete.length;
    };

    const isDummyNis = o => DUMMY_PKL_IDS_.SISWA.includes(String(o.nis || '').trim());
    totalBarisDihapus += deleteMatchingRows(SHEET.PRESENSI_PKL, isDummyNis);
    totalBarisDihapus += deleteMatchingRows(SHEET.GERBANG, isDummyNis);
    totalBarisDihapus += deleteMatchingRows(SHEET.REKAP_SISWA, isDummyNis);
    totalBarisDihapus += deleteMatchingRows(SHEET.KETERANGAN, isDummyNis);
    totalBarisDihapus += deleteMatchingRows(SHEET.PENEMPATAN_PKL, o =>
      DUMMY_PKL_IDS_.PENEMPATAN.includes(String(o.id_penempatan || '').trim()) || isDummyNis(o)
    );
    totalBarisDihapus += deleteMatchingRows(SHEET.TEMPAT_PKL, o =>
      String(o.id_tempat || '').trim() === DUMMY_PKL_IDS_.TEMPAT_ID
    );
    totalBarisDihapus += deleteMatchingRows(SHEET.SISWA, isDummyNis);
    totalBarisDihapus += deleteMatchingRows(SHEET.GURU, o =>
      String(o.id_guru || '').trim() === DUMMY_PKL_IDS_.GURU_ID
    );
    totalBarisDihapus += deleteMatchingRows(SHEET.KELAS, o =>
      String(o.id_kelas || '').trim() === DUMMY_PKL_IDS_.KELAS_ID ||
      String(o.nama_kelas || '').trim() === DUMMY_PKL_IDS_.KELAS_NAMA
    );

    SpreadsheetApp.flush();
    const cache = CacheService.getScriptCache();
    DUMMY_PKL_IDS_.SISWA.forEach(n => {
      cache.put('pkl_pin_ver_' + String(n).toLowerCase(), 'REVOKED_' + Date.now(), 21600);
    });
    catatAudit_({
      id_guru: sesi.id_guru,
      nama_guru: sesi.nama,
      aksi: 'BERSIHKAN_DATA_DUMMY_PKL',
      modul: 'PKL',
      detail: totalBarisDihapus + ' baris dummy dihapus, ' + totalFotoDrive + ' foto Drive dibersihkan'
    });

    return {
      ok: true,
      message: 'Seluruh data uji coba PKL berhasil dibersihkan (' + totalBarisDihapus + ' baris data & ' + totalFotoDrive + ' foto Drive). Data asli sekolah tetap 100% aman.',
      baris_dihapus: totalBarisDihapus,
      foto_dihapus: totalFotoDrive
    };
  } catch (e) {
    return { ok: false, message: e.message };
  }
}

// --- 6. TELEGRAM MONITORING & NOTIFIKASI PKL (PER TEMPAT, PER PEMBIMBING, VALIDASI HYBRID) ---
function kumpulkanDataPklTelegram_(setting) {
  const s = setting || (getPengaturan_(null).data || {});
  const sekolah = String(s.nama_sekolah || 'SMK Bhakti Kencana Ciawi').trim();
  const today = todayStr_();
  const pklAktifMap = getAktifPklNisMap_(today);
  const nisList = Object.keys(pklAktifMap);

  const tempatMeta = {};
  readAll_(SHEET.TEMPAT_PKL).forEach(t => {
    const id = String(t.id_tempat || '').trim();
    if (id) tempatMeta[id] = t;
  });

  const logsToday = readAll_(SHEET.PRESENSI_PKL).filter(r =>
    getTanggalBersih_(r.tanggal) === today &&
    !['MINTA_ULANG', 'TOLAK_ALPA'].includes(String(r.validasi || '').trim().toUpperCase())
  );
  const ketToday = {};
  readAll_(SHEET.KETERANGAN).forEach(k => {
    if (getTanggalBersih_(k.tanggal) === today) {
      ketToday[String(k.nis || '').trim()] = {
        status: String(k.status || '').trim().toUpperCase(),
        ket: String(k.keterangan || '').trim()
      };
    }
  });

  const datangByNis = {};
  const pulangByNis = {};
  logsToday.forEach(l => {
    const n = String(l.nis || '').trim();
    const j = String(l.jenis || '').trim().toUpperCase();
    if (j === 'DATANG' && !datangByNis[n]) datangByNis[n] = l;
    if (j === 'PULANG' && !pulangByNis[n]) pulangByNis[n] = l;
  });

  let hadir = 0, sudahPulang = 0, sakit = 0, izin = 0, alpa = 0, menungguSah = 0;
  const luarRadiusList = [];
  const belumList = [];
  const tempatMap = {};
  const pembMap = {};
  const siswaRows = [];

  nisList.forEach(nis => {
    const pen = pklAktifMap[nis];
    const idTempat = String(pen.id_tempat || 'TANPA_TEMPAT').trim() || 'TANPA_TEMPAT';
    const tMeta = tempatMeta[idTempat] || {};
    const namaTempat = String(tMeta.nama_tempat || pen.nama_tempat || 'Tempat PKL').trim();
    const idPemb = String(pen.id_pembimbing || 'UNASSIGNED').trim() || 'UNASSIGNED';
    const namaPemb = String(pen.nama_pembimbing || 'Belum Ditentukan').trim() || 'Belum Ditentukan';

    if (!tempatMap[idTempat]) {
      tempatMap[idTempat] = {
        id_tempat: idTempat,
        nama_tempat: namaTempat,
        alamat: String(tMeta.alamat || '').trim(),
        pembimbingSet: {},
        total: 0, hadir: 0, pulang: 0, sakit: 0, izin: 0, alpa: 0, belum: 0, luar: 0, menunggu: 0,
        siswa: []
      };
    }
    if (!pembMap[idPemb]) {
      pembMap[idPemb] = {
        id_guru: idPemb,
        nama_pembimbing: namaPemb,
        tempatSet: {},
        total: 0, hadir: 0, pulang: 0, sakit: 0, izin: 0, alpa: 0, belum: 0, luar: 0, menunggu: 0,
        siswa: []
      };
    }

    const tb = tempatMap[idTempat];
    const pb = pembMap[idPemb];
    tb.pembimbingSet[namaPemb] = true;
    pb.tempatSet[namaTempat] = true;
    tb.total++;
    pb.total++;

    const dt = datangByNis[nis] || null;
    const pl = pulangByNis[nis] || null;
    const ket = ketToday[nis] || null;

    const item = {
      nis: nis,
      nama: String(pen.nama || (dt && dt.nama) || nis).trim(),
      kelas: String(pen.kelas || (dt && dt.kelas) || '').trim(),
      id_tempat: idTempat,
      nama_tempat: namaTempat,
      id_pembimbing: idPemb,
      nama_pembimbing: namaPemb,
      status: 'BELUM',
      jam_datang: '',
      jam_pulang: '',
      status_lokasi: '',
      jarak_m: null,
      validasi: '',
      ket_teks: ''
    };

    if (dt) {
      hadir++; tb.hadir++; pb.hadir++;
      item.status = 'HADIR';
      item.jam_datang = formatJamSheet(dt.jam || dt.timestamp, '-');
      item.status_lokasi = String(dt.status_lokasi || '').trim().toUpperCase();
      item.jarak_m = dt.jarak_m !== '' && dt.jarak_m !== null && dt.jarak_m !== undefined ? Number(dt.jarak_m) : null;
      item.validasi = String(dt.validasi || 'MENUNGGU').trim().toUpperCase();
      if (item.validasi === 'MENUNGGU') { menungguSah++; tb.menunggu++; pb.menunggu++; }
      if (pl) {
        sudahPulang++; tb.pulang++; pb.pulang++;
        item.jam_pulang = formatJamSheet(pl.jam || pl.timestamp, '-');
        const plVal = String(pl.validasi || 'MENUNGGU').trim().toUpperCase();
        if (plVal === 'MENUNGGU') { menungguSah++; tb.menunggu++; pb.menunggu++; }
        if (String(pl.status_lokasi || '').trim().toUpperCase() === 'LUAR_RADIUS' && item.status_lokasi !== 'LUAR_RADIUS') {
          item.status_lokasi = 'LUAR_RADIUS';
          item.jarak_m = pl.jarak_m !== '' && pl.jarak_m !== null && pl.jarak_m !== undefined ? Number(pl.jarak_m) : item.jarak_m;
        }
      }
      if (item.status_lokasi === 'LUAR_RADIUS') {
        tb.luar++; pb.luar++;
        luarRadiusList.push({
          nama: item.nama,
          kelas: item.kelas,
          tempat: namaTempat,
          pembimbing: namaPemb,
          jarak: item.jarak_m,
          jam: item.jam_datang,
          validasi: item.validasi
        });
      }
    } else if (ket) {
      item.status = ket.status;
      item.ket_teks = ket.ket;
      if (ket.status === 'SAKIT') { sakit++; tb.sakit++; pb.sakit++; }
      else if (ket.status === 'IZIN') { izin++; tb.izin++; pb.izin++; }
      else if (ket.status === 'ALPA') { alpa++; tb.alpa++; pb.alpa++; }
    } else {
      tb.belum++; pb.belum++;
      belumList.push({
        nama: item.nama,
        kelas: item.kelas,
        tempat: namaTempat,
        pembimbing: namaPemb
      });
    }

    tb.siswa.push(item);
    pb.siswa.push(item);
    siswaRows.push(item);
  });

  const tempatList = Object.values(tempatMap).map(t => {
    t.pembimbingList = Object.keys(t.pembimbingSet);
    t.siswa.sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
    return t;
  }).sort((a, b) => a.nama_tempat.localeCompare(b.nama_tempat, 'id'));

  const pembList = Object.values(pembMap).map(p => {
    p.tempatList = Object.keys(p.tempatSet);
    p.siswa.sort((a, b) => a.nama_tempat.localeCompare(b.nama_tempat, 'id') || a.nama.localeCompare(b.nama, 'id'));
    return p;
  }).sort((a, b) => a.nama_pembimbing.localeCompare(b.nama_pembimbing, 'id'));

  return {
    sekolah: sekolah,
    today: today,
    total: nisList.length,
    hadir: hadir,
    pulang: sudahPulang,
    sakit: sakit,
    izin: izin,
    alpa: alpa,
    menunggu: menungguSah,
    luarRadiusList: luarRadiusList,
    belumList: belumList,
    tempatList: tempatList,
    pembList: pembList,
    siswaRows: siswaRows
  };
}

function formatBarisSiswaPklTg_(it, idx, showTempat) {
  let ico = '⏳';
  let det = 'Belum absen';
  if (it.status === 'HADIR') {
    const lok = it.status_lokasi === 'LUAR_RADIUS'
      ? ('⚠️ Luar Radius' + (it.jarak_m !== null ? ' ' + it.jarak_m + 'm' : ''))
      : (it.status_lokasi === 'DI_LOKASI' ? '📍 Di Lokasi' : '📍 GPS');
    const valIco = it.validasi === 'SAH' ? '✅' : '⏳';
    ico = it.status_lokasi === 'LUAR_RADIUS' ? '⚠️' : '✅';
    det = '<code>' + tgEsc_(it.jam_datang) + (it.jam_pulang ? '–' + tgEsc_(it.jam_pulang) : '') + '</code> · ' + lok + ' · ' + valIco;
  } else if (it.status === 'SAKIT') {
    ico = '🩺'; det = '<b>SAKIT</b>' + (it.ket_teks ? ' <i>(' + tgEsc_(it.ket_teks) + ')</i>' : '');
  } else if (it.status === 'IZIN') {
    ico = '📝'; det = '<b>IZIN</b>' + (it.ket_teks ? ' <i>(' + tgEsc_(it.ket_teks) + ')</i>' : '');
  } else if (it.status === 'ALPA') {
    ico = '❌'; det = '<b>ALPA</b>';
  }
  return (idx + 1) + '. ' + ico + ' <b>' + tgEsc_(it.nama) + '</b> (' + tgEsc_(it.kelas) + ')' +
    (showTempat ? ' — <i>' + tgEsc_(it.nama_tempat) + '</i>' : '') + '\n   ' + det;
}

function potongLabelTombolTg_(str, maxLen) {
  const s = String(str || '').trim();
  if (s.length <= maxLen) return s;
  return s.slice(0, Math.max(4, maxLen - 1)) + '…';
}

function bangunRekapPklTelegram_(setting, query) {
  const d = kumpulkanDataPklTelegram_(setting);
  const q = String(query || '').trim();

  if (!d.total) {
    return {
      text: '🏥 <b>MONITORING PKL HARI INI</b>\n🏫 ' + tgEsc_(d.sekolah) + ' | 📅 ' + d.today +
        '\n\nℹ️ Belum ada siswa dengan jadwal PKL aktif pada hari ini.' + tgWaktuUpdate_(),
      reply_markup: { inline_keyboard: [[{ text: '🔄 Refresh', callback_data: 'mn:PKL' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]] }
    };
  }

  // Pencarian cepat /pkl <kata kunci> -> cocokkan Tempat PKL, Pembimbing, lalu Siswa
  if (q) {
    const qLow = q.toLowerCase();
    const matchTempat = d.tempatList.filter(t => t.nama_tempat.toLowerCase().indexOf(qLow) !== -1);
    if (matchTempat.length === 1) return bangunDetailTempatPklTelegram_(setting, matchTempat[0].id_tempat, d);
    if (matchTempat.length > 1) return bangunDaftarTempatPklTelegram_(setting, 0, q, d);

    const matchPemb = d.pembList.filter(p => p.nama_pembimbing.toLowerCase().indexOf(qLow) !== -1);
    if (matchPemb.length === 1) return bangunDetailPembimbingPklTelegram_(setting, matchPemb[0].id_guru, d);
    if (matchPemb.length > 1) return bangunDaftarPembimbingPklTelegram_(setting, 0, q, d);

    const matchSiswa = d.siswaRows.filter(sw =>
      sw.nama.toLowerCase().indexOf(qLow) !== -1 || sw.nis.toLowerCase() === qLow
    );
    if (matchSiswa.length > 0) {
      let sTxt = '🔎 <b>HASIL CARI PKL: ' + tgEsc_(q) + '</b>\n📅 ' + d.today + '\n\n';
      sTxt += matchSiswa.slice(0, 15).map((it, i) => formatBarisSiswaPklTg_(it, i, true)).join('\n');
      if (matchSiswa.length > 15) sTxt += '\n<i>…dan ' + (matchSiswa.length - 15) + ' siswa lainnya.</i>';
      sTxt += tgWaktuUpdate_();
      return {
        text: sTxt,
        reply_markup: { inline_keyboard: [
          [{ text: '🏢 Per Tempat PKL', callback_data: 'pklt:0' }, { text: '👨‍🏫 Per Pembimbing', callback_data: 'pklp:0' }],
          [{ text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
        ] }
      };
    }

    return {
      text: '❌ Tidak ditemukan tempat PKL, pembimbing, atau siswa dengan kata kunci <b>' + tgEsc_(q) + '</b>.\n\n<i>Gunakan tombol di bawah untuk memilih dari daftar lengkap.</i>' + tgWaktuUpdate_(),
      reply_markup: { inline_keyboard: [
        [{ text: '🏢 Semua Tempat PKL', callback_data: 'pklt:0' }, { text: '👨‍🏫 Semua Pembimbing', callback_data: 'pklp:0' }],
        [{ text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ] }
    };
  }

  const pctHadir = d.total ? Math.round((d.hadir / d.total) * 100) : 0;
  let txt = '🏥 <b>MONITORING PKL HARI INI</b>\n' +
    '🏫 ' + tgEsc_(d.sekolah) + ' | 📅 ' + d.today + '\n\n' +
    '👥 Siswa PKL Aktif: <b>' + d.total + '</b> di <b>' + d.tempatList.length + '</b> Tempat DU/DI\n' +
    '✅ Hadir: <b>' + d.hadir + '</b> (' + pctHadir + '%) · Pulang: <b>' + d.pulang + '</b>\n' +
    '🩺 Sakit: <b>' + d.sakit + '</b> | 📝 Izin: <b>' + d.izin + '</b> | ❌ Alpa: <b>' + d.alpa + '</b>\n' +
    '⏳ Belum Absen: <b>' + d.belumList.length + '</b> | ⚠️ Luar Radius: <b>' + d.luarRadiusList.length + '</b>\n' +
    '🔍 Menunggu Validasi: <b>' + d.menunggu + '</b> log\n';

  if (d.tempatList.length > 0) {
    txt += '\n🏢 <b>Ringkasan Tempat PKL (' + d.tempatList.length + ' lokasi):</b>\n';
    d.tempatList.slice(0, 10).forEach(t => {
      const ico = t.belum === 0 && t.luar === 0 ? '🟢' : (t.luar > 0 ? '🟠' : '🟡');
      txt += ico + ' <b>' + tgEsc_(t.nama_tempat) + '</b>: ' + t.hadir + '/' + t.total +
        (t.luar > 0 ? ' · ⚠️' + t.luar : '') +
        (t.belum > 0 ? ' · ⏳' + t.belum : '') + '\n';
    });
    if (d.tempatList.length > 10) {
      txt += '<i>…dan ' + (d.tempatList.length - 10) + ' tempat lainnya (klik "Per Tempat PKL").</i>\n';
    }
  }

  txt += '\n<i>💡 Ketik <code>/pkl NamaTempat</code> atau <code>/pkl NamaPembimbing</code> untuk langsung menuju rincian.</i>' + tgWaktuUpdate_();

  const kb = [
    [
      { text: '🏢 Per Tempat (' + d.tempatList.length + ')', callback_data: 'pklt:0' },
      { text: '👨‍🏫 Per Pembimbing (' + d.pembList.length + ')', callback_data: 'pklp:0' }
    ],
    [
      { text: '⚠️ Luar Radius & Belum (' + (d.luarRadiusList.length + d.belumList.length) + ')', callback_data: 'pkla:0' }
    ],
    [
      { text: '🔄 Refresh', callback_data: 'mn:PKL' },
      { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
    ]
  ];
  return { text: txt, reply_markup: { inline_keyboard: kb } };
}

function bangunDaftarTempatPklTelegram_(setting, page, filterQuery, cachedData) {
  const d = cachedData || kumpulkanDataPklTelegram_(setting);
  const q = String(filterQuery || '').trim().toLowerCase();
  const list = q ? d.tempatList.filter(t => t.nama_tempat.toLowerCase().indexOf(q) !== -1) : d.tempatList;
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const curPage = Math.min(Math.max(0, Number(page) || 0), totalPages - 1);
  const slice = list.slice(curPage * pageSize, (curPage + 1) * pageSize);

  let txt = '🏢 <b>DAFTAR TEMPAT PKL (DU/DI)</b>\n' +
    '📅 ' + d.today + (q ? ' · Filter: <code>' + tgEsc_(filterQuery) + '</code>' : '') +
    ' · Hal. ' + (curPage + 1) + '/' + totalPages + '\n\n';

  slice.forEach((t, i) => {
    const no = curPage * pageSize + i + 1;
    const ico = t.belum === 0 && t.luar === 0 ? '🟢' : (t.luar > 0 ? '🟠' : '🟡');
    txt += no + '. ' + ico + ' <b>' + tgEsc_(t.nama_tempat) + '</b> — Hadir <b>' + t.hadir + '/' + t.total + '</b>' +
      (t.luar > 0 ? ' · ⚠️Luar ' + t.luar : '') +
      (t.belum > 0 ? ' · ⏳Belum ' + t.belum : '') + '\n';
  });
  txt += '\n<i>Klik nama tempat di bawah untuk melihat rincian tiap siswa:</i>' + tgWaktuUpdate_();

  const kb = [];
  for (let i = 0; i < slice.length; i += 2) {
    const row = [];
    const t1 = slice[i];
    row.push({
      text: '🏢 ' + potongLabelTombolTg_(t1.nama_tempat, 20) + ' (' + t1.hadir + '/' + t1.total + ')',
      callback_data: 'pkld:' + String(t1.id_tempat).slice(0, 52)
    });
    if (slice[i + 1]) {
      const t2 = slice[i + 1];
      row.push({
        text: '🏢 ' + potongLabelTombolTg_(t2.nama_tempat, 20) + ' (' + t2.hadir + '/' + t2.total + ')',
        callback_data: 'pkld:' + String(t2.id_tempat).slice(0, 52)
      });
    }
    kb.push(row);
  }
  if (!q && totalPages > 1) {
    const nav = [];
    if (curPage > 0) nav.push({ text: '⬅️ Prev', callback_data: 'pklt:' + (curPage - 1) });
    if (curPage < totalPages - 1) nav.push({ text: 'Next ➡️', callback_data: 'pklt:' + (curPage + 1) });
    if (nav.length) kb.push(nav);
  }
  kb.push([
    { text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' },
    { text: '👨‍🏫 Per Pembimbing', callback_data: 'pklp:0' }
  ]);
  kb.push([{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]);
  return { text: txt, reply_markup: { inline_keyboard: kb } };
}

function bangunDetailTempatPklTelegram_(setting, idTempatKey, cachedData) {
  const d = cachedData || kumpulkanDataPklTelegram_(setting);
  const key = String(idTempatKey || '').trim();
  const t = d.tempatList.find(x => String(x.id_tempat) === key) ||
            d.tempatList.find(x => String(x.id_tempat).indexOf(key) === 0);
  if (!t) return bangunDaftarTempatPklTelegram_(setting, 0, '', d);

  let txt = '🏢 <b>DETAIL TEMPAT PKL: ' + tgEsc_(t.nama_tempat) + '</b>\n' +
    '📅 ' + d.today + '\n' +
    (t.alamat ? '📍 ' + tgEsc_(t.alamat) + '\n' : '') +
    '👨‍🏫 Pembimbing: ' + tgEsc_(t.pembimbingList.join(', ') || '-') + '\n\n' +
    '✅ Hadir: <b>' + t.hadir + '/' + t.total + '</b> (Pulang: ' + t.pulang + ') · ⏳ Belum: <b>' + t.belum + '</b>\n' +
    '🩺 S: ' + t.sakit + ' | 📝 I: ' + t.izin + ' | ❌ A: ' + t.alpa + ' | ⚠️ Luar Radius: <b>' + t.luar + '</b>\n\n';

  txt += t.siswa.slice(0, 25).map((sw, i) => formatBarisSiswaPklTg_(sw, i, false)).join('\n');
  if (t.siswa.length > 25) txt += '\n<i>…dan ' + (t.siswa.length - 25) + ' siswa lainnya.</i>';
  txt += tgWaktuUpdate_();

  return {
    text: txt,
    reply_markup: { inline_keyboard: [
      [
        { text: '⬅️ Semua Tempat', callback_data: 'pklt:0' },
        { text: '🔄 Refresh', callback_data: 'pkld:' + String(t.id_tempat).slice(0, 52) }
      ],
      [
        { text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' },
        { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
      ]
    ] }
  };
}

function bangunDaftarPembimbingPklTelegram_(setting, page, filterQuery, cachedData) {
  const d = cachedData || kumpulkanDataPklTelegram_(setting);
  const q = String(filterQuery || '').trim().toLowerCase();
  const list = q ? d.pembList.filter(p => p.nama_pembimbing.toLowerCase().indexOf(q) !== -1) : d.pembList;
  const pageSize = 8;
  const totalPages = Math.max(1, Math.ceil(list.length / pageSize));
  const curPage = Math.min(Math.max(0, Number(page) || 0), totalPages - 1);
  const slice = list.slice(curPage * pageSize, (curPage + 1) * pageSize);

  let txt = '👨‍🏫 <b>MONITORING PKL PER PEMBIMBING</b>\n' +
    '📅 ' + d.today + (q ? ' · Filter: <code>' + tgEsc_(filterQuery) + '</code>' : '') +
    ' · Hal. ' + (curPage + 1) + '/' + totalPages + '\n\n';

  slice.forEach((p, i) => {
    const no = curPage * pageSize + i + 1;
    const ico = p.belum === 0 && p.luar === 0 ? '🟢' : (p.luar > 0 ? '🟠' : '🟡');
    txt += no + '. ' + ico + ' <b>' + tgEsc_(p.nama_pembimbing) + '</b> — Hadir <b>' + p.hadir + '/' + p.total + '</b>' +
      ' (' + p.tempatList.length + ' tempat)' +
      (p.luar > 0 ? ' · ⚠️' + p.luar : '') +
      (p.belum > 0 ? ' · ⏳' + p.belum : '') + '\n';
  });
  txt += '\n<i>Klik nama pembimbing di bawah untuk melihat daftar siswa binaannya:</i>' + tgWaktuUpdate_();

  const kb = [];
  for (let i = 0; i < slice.length; i += 2) {
    const row = [];
    const p1 = slice[i];
    row.push({
      text: '👨‍🏫 ' + potongLabelTombolTg_(p1.nama_pembimbing, 20) + ' (' + p1.hadir + '/' + p1.total + ')',
      callback_data: 'pklg:' + String(p1.id_guru).slice(0, 52)
    });
    if (slice[i + 1]) {
      const p2 = slice[i + 1];
      row.push({
        text: '👨‍🏫 ' + potongLabelTombolTg_(p2.nama_pembimbing, 20) + ' (' + p2.hadir + '/' + p2.total + ')',
        callback_data: 'pklg:' + String(p2.id_guru).slice(0, 52)
      });
    }
    kb.push(row);
  }
  if (!q && totalPages > 1) {
    const nav = [];
    if (curPage > 0) nav.push({ text: '⬅️ Prev', callback_data: 'pklp:' + (curPage - 1) });
    if (curPage < totalPages - 1) nav.push({ text: 'Next ➡️', callback_data: 'pklp:' + (curPage + 1) });
    if (nav.length) kb.push(nav);
  }
  kb.push([
    { text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' },
    { text: '🏢 Per Tempat PKL', callback_data: 'pklt:0' }
  ]);
  kb.push([{ text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]);
  return { text: txt, reply_markup: { inline_keyboard: kb } };
}

function bangunDetailPembimbingPklTelegram_(setting, idGuruKey, cachedData) {
  const d = cachedData || kumpulkanDataPklTelegram_(setting);
  const key = String(idGuruKey || '').trim();
  const p = d.pembList.find(x => String(x.id_guru) === key) ||
            d.pembList.find(x => String(x.id_guru).indexOf(key) === 0);
  if (!p) return bangunDaftarPembimbingPklTelegram_(setting, 0, '', d);

  let txt = '👨‍🏫 <b>BIMBINGAN PKL: ' + tgEsc_(p.nama_pembimbing) + '</b>\n' +
    '📅 ' + d.today + ' · ' + p.tempatList.length + ' Tempat DU/DI\n\n' +
    '✅ Hadir: <b>' + p.hadir + '/' + p.total + '</b> (Pulang: ' + p.pulang + ') · ⏳ Belum: <b>' + p.belum + '</b>\n' +
    '🩺 S: ' + p.sakit + ' | 📝 I: ' + p.izin + ' | ❌ A: ' + p.alpa + ' | ⚠️ Luar Radius: <b>' + p.luar + '</b>\n\n';

  txt += p.siswa.slice(0, 25).map((sw, i) => formatBarisSiswaPklTg_(sw, i, true)).join('\n');
  if (p.siswa.length > 25) txt += '\n<i>…dan ' + (p.siswa.length - 25) + ' siswa lainnya.</i>';
  txt += tgWaktuUpdate_();

  return {
    text: txt,
    reply_markup: { inline_keyboard: [
      [
        { text: '⬅️ Semua Pembimbing', callback_data: 'pklp:0' },
        { text: '🔄 Refresh', callback_data: 'pklg:' + String(p.id_guru).slice(0, 52) }
      ],
      [
        { text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' },
        { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
      ]
    ] }
  };
}

function bangunLuarBelumPklTelegram_(setting, page) {
  const d = kumpulkanDataPklTelegram_(setting);
  const items = [];
  d.luarRadiusList.forEach(x => {
    items.push('⚠️ <b>' + tgEsc_(x.nama) + '</b> (' + tgEsc_(x.kelas) + ') — ' + tgEsc_(x.tempat) +
      ' · <code>' + (x.jarak !== null ? x.jarak + ' m' : 'Luar Radius') + '</code> · ' + (x.validasi === 'SAH' ? '✅Sah' : '⏳Menunggu'));
  });
  d.belumList.forEach(x => {
    items.push('⏳ <b>' + tgEsc_(x.nama) + '</b> (' + tgEsc_(x.kelas) + ') — <i>' + tgEsc_(x.tempat) + '</i> (Belum absen)');
  });

  if (!items.length) {
    return {
      text: '✅ <b>SEMUA SISWA PKL TERPANTAU AMAN</b>\n📅 ' + d.today +
        '\n\nTidak ada siswa di luar radius maupun belum absen hari ini.' + tgWaktuUpdate_(),
      reply_markup: { inline_keyboard: [
        [{ text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' }, { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }]
      ] }
    };
  }

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const curPage = Math.min(Math.max(0, Number(page) || 0), totalPages - 1);
  const slice = items.slice(curPage * pageSize, (curPage + 1) * pageSize);

  let txt = '⚠️ <b>PKL: LUAR RADIUS &amp; BELUM ABSEN</b>\n' +
    '📅 ' + d.today + ' · Luar Radius: <b>' + d.luarRadiusList.length + '</b> | Belum: <b>' + d.belumList.length + '</b>' +
    ' (Hal. ' + (curPage + 1) + '/' + totalPages + ')\n\n' +
    slice.map((line, i) => (curPage * pageSize + i + 1) + '. ' + line).join('\n') +
    tgWaktuUpdate_();

  const kb = [];
  if (totalPages > 1) {
    const nav = [];
    if (curPage > 0) nav.push({ text: '⬅️ Prev', callback_data: 'pkla:' + (curPage - 1) });
    if (curPage < totalPages - 1) nav.push({ text: 'Next ➡️', callback_data: 'pkla:' + (curPage + 1) });
    if (nav.length) kb.push(nav);
  }
  kb.push([
    { text: '🏢 Per Tempat PKL', callback_data: 'pklt:0' },
    { text: '🔄 Refresh', callback_data: 'pkla:' + curPage }
  ]);
  kb.push([
    { text: '🏥 Ringkasan PKL', callback_data: 'mn:PKL' },
    { text: '🏠 Menu Utama', callback_data: 'mn:HOME' }
  ]);
  return { text: txt, reply_markup: { inline_keyboard: kb } };
}

function bangunCaptionAlertPklTelegram_(logObj, namaPembimbing, radiusM, statusLineHtml) {
  const mapsUrl = (logObj.lat !== null && logObj.lat !== undefined && logObj.lng !== null && logObj.lng !== undefined)
    ? 'https://www.google.com/maps?q=' + logObj.lat + ',' + logObj.lng
    : '';
  let msg =
    '⚠️ <b>ALERT PKL — ABSEN DI LUAR RADIUS</b>\n\n' +
    '👤 Siswa: <b>' + tgEsc_(logObj.nama) + '</b> (' + tgEsc_(logObj.kelas) + ')\n' +
    '🏥 Tempat PKL: <b>' + tgEsc_(logObj.nama_tempat) + '</b>\n' +
    '👨‍🏫 Pembimbing: ' + tgEsc_(namaPembimbing || '-') + '\n' +
    '🕒 Jenis &amp; Jam: <b>' + tgEsc_(logObj.jenis) + '</b> pukul <code>' + tgEsc_(logObj.jam) + ' WIB</code>\n' +
    '📍 Jarak: <b>' + (logObj.jarak_m !== null && logObj.jarak_m !== undefined ? logObj.jarak_m + ' meter' : 'Luar Radius') + '</b>' +
    (radiusM ? ' (batas ' + radiusM + ' m)' : '') + '\n' +
    (logObj.catatan_siswa ? '💬 Keterangan Siswa: <i>' + tgEsc_(logObj.catatan_siswa) + '</i>\n' : '') +
    (mapsUrl ? '🗺️ <a href="' + mapsUrl + '">Lihat Titik GPS di Google Maps</a>\n' : '');

  if (statusLineHtml) {
    msg += '\n' + statusLineHtml;
  } else {
    msg += '\n<i>Pilih tindakan cepat di bawah (Tolak → Alpa hanya dilakukan di Web Admin demi keamanan grup).</i>';
  }
  return msg;
}

function prosesValidasiPklTelegram_(vAct, idLog, fromUser) {
  const aksi = vAct === 'ULG' ? 'MINTA_ULANG' : 'SAH';
  const u = fromUser || {};
  const namaAsli = [u.first_name, u.last_name].filter(Boolean).join(' ').trim() || (u.username ? '@' + u.username : 'Petugas Telegram');
  const actorNama = namaAsli + ' (Telegram)';
  const actorId = 'TG:' + String(u.id || '');
  const catatan = aksi === 'MINTA_ULANG'
    ? 'Diminta selfie ulang oleh ' + namaAsli + ' melalui Telegram.'
    : 'Disahkan oleh ' + namaAsli + ' melalui Telegram.';

  const res = prosesValidasiPklCore_({
    id_log: idLog,
    aksi: aksi,
    catatan_validasi: catatan,
    actor_id: actorId,
    actor_nama: actorNama,
    audit_modul: 'telegram',
    audit_suffix: '_TG',
    only_if_pending: true
  });

  if (!res.ok) {
    return { ok: false, alertText: '❌ ' + (res.message || 'Gagal memvalidasi.'), updatedCaption: '' };
  }

  // Ambil nama pembimbing agar caption tetap lengkap
  let namaPemb = '-';
  if (res.log && res.log.id_pembimbing) {
    const guru = readAll_(SHEET.GURU).find(g => String(g.id_guru || '').trim() === String(res.log.id_pembimbing).trim());
    if (guru && guru.nama) namaPemb = String(guru.nama).trim();
  }

  const stFinal = res.currentStatus || aksi;
  const olehFinal = res.currentBy || actorNama;
  const stBadge = stFinal === 'SAH'
    ? '✅ <b>STATUS: DISAHKAN</b>\n👮 Oleh: ' + tgEsc_(olehFinal) + tgWaktuUpdate_()
    : (stFinal === 'MINTA_ULANG'
      ? '🔄 <b>STATUS: DIMINTA SELFIE ULANG</b>\n👮 Oleh: ' + tgEsc_(olehFinal) + '\n<i>Slot absen siswa sudah dibuka kembali.</i>' + tgWaktuUpdate_()
      : '❌ <b>STATUS: ' + tgEsc_(stFinal) + '</b>\n👮 Oleh: ' + tgEsc_(olehFinal) + tgWaktuUpdate_());

  const updatedCaption = res.log ? bangunCaptionAlertPklTelegram_(res.log, namaPemb, '', stBadge) : '';
  const alertText = res.alreadyProcessed
    ? ('ℹ️ Sudah diproses sebelumnya (' + stFinal + ' oleh ' + (olehFinal || '-') + ').')
    : (aksi === 'SAH' ? '✅ Absensi PKL disahkan!' : '🔄 Permintaan selfie ulang dikirim ke siswa!');

  return {
    ok: true,
    alreadyProcessed: Boolean(res.alreadyProcessed),
    alertText: alertText,
    updatedCaption: updatedCaption
  };
}

function notifTelegramPklLuarRadius_(logObj, penempatan, radiusM) {
  const setting = getPengaturan_(null).data || {};
  const cfg = tgConfig_(setting);
  if (!cfg.aktif || !cfg.token || !cfg.notifPklRadius) return;
  const targetChat = cfg.chatPkl || cfg.chatPimpinan;
  if (!targetChat) return;

  const namaPemb = (penempatan && penempatan.nama_pembimbing) || '-';
  const caption = bangunCaptionAlertPklTelegram_(logObj, namaPemb, radiusM, '');
  const idLog = String((logObj && logObj.id_log) || '').trim();

  // Hanya Sahkan & Minta Selfie Ulang di Telegram (Tolak -> Alpa tetap khusus Web Admin)
  const extraOpts = idLog ? {
    reply_markup: {
      inline_keyboard: [[
        { text: '✅ Sahkan', callback_data: 'pklv:SAH:' + idLog },
        { text: '🔄 Minta Selfie Ulang', callback_data: 'pklv:ULG:' + idLog }
      ]]
    }
  } : {};

  // Kirim foto selfie langsung agar pembimbing bisa memverifikasi tanpa buka Drive/Web
  let sentPhoto = false;
  if (logObj && logObj.foto_file_id) {
    try {
      const blob = DriveApp.getFileById(String(logObj.foto_file_id).trim()).getBlob();
      const resFoto = kirimFotoTelegram_(cfg.token, targetChat, blob, caption, extraOpts);
      if (resFoto && resFoto.ok) sentPhoto = true;
    } catch (_) {}
  }
  if (!sentPhoto) {
    kirimTelegram_(cfg.token, targetChat, caption, extraOpts);
  }
}

