/* ============================================================================
 * BKCSIPLIN — OVERLAY MODE PEMELIHARAAN (SYSTEM UPDATE)
 * SMK Bhakti Kencana Ciawi
 * ============================================================================
 * - Fail-open: jika offline / jaringan lambat / server belum punya endpoint
 *   getMaintenanceStatus, portal tetap berjalan normal (tidak pernah memblokir
 *   Gerbang offline).
 * - Hanya tampil jika Super Admin menyalakan maintenance_mode = 'YA'.
 * - Tidak pernah mengunci admin.html (di admin.html hanya dipakai untuk
 *   pratinjau via window.BKCMaintenance.preview()).
 * ============================================================================ */
(function initBkcMaintenance() {
  if (window.BKCMaintenance) return;

  const OVERLAY_ID = 'bkc-maintenance-overlay';
  const STYLE_ID = 'bkc-maintenance-style';
  const CHECK_INTERVAL_MS = 25000;
  let lastCheckAt = 0;
  let checking = false;
  let previewMode = false;

  const isAdminPage = /(?:^|\/)admin\.html(?:$|\?|#)/i.test(window.location.pathname || '') ||
    Boolean(document.currentScript && document.currentScript.dataset && document.currentScript.dataset.previewOnly === 'true');

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #${OVERLAY_ID} {
        position: fixed;
        inset: 0;
        z-index: 2147483000;
        background: #F4F7FB;
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 20px;
        font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        color: #0F172A;
        overflow-y: auto;
        animation: bkcMaintFade .25s ease-out;
      }
      @keyframes bkcMaintFade { from { opacity: 0; } to { opacity: 1; } }
      @keyframes bkcSpinCw { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      @keyframes bkcSpinCcw { from { transform: rotate(360deg); } to { transform: rotate(0deg); } }
      @keyframes bkcBarPulse { 0%, 100% { width: 62%; } 50% { width: 88%; } }
      @keyframes bkcFloat { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }

      .bkc-m-card {
        position: relative;
        width: 100%;
        max-width: 960px;
        background: #FFFFFF;
        border-radius: 24px;
        box-shadow: 0 24px 64px rgba(15, 23, 42, 0.12), 0 4px 16px rgba(37, 99, 235, 0.08);
        display: grid;
        grid-template-columns: 1.02fr 1.18fr;
        overflow: hidden;
        min-height: 460px;
      }
      .bkc-m-left {
        padding: 48px 42px;
        display: flex;
        flex-direction: column;
        justify-content: center;
        background: #FFFFFF;
        position: relative;
        z-index: 2;
      }
      .bkc-m-school {
        font-size: 11px;
        font-weight: 800;
        letter-spacing: .12em;
        text-transform: uppercase;
        color: #2563EB;
        margin-bottom: 14px;
      }
      .bkc-m-title {
        margin: 0 0 16px 0;
        font-size: clamp(2rem, 4.2vw, 3rem);
        line-height: 1.04;
        font-weight: 900;
        letter-spacing: -0.02em;
        color: #0F2544;
      }
      .bkc-m-title span {
        display: block;
        color: #2589FF;
      }
      .bkc-m-msg {
        margin: 0 0 20px 0;
        font-size: 15px;
        line-height: 1.65;
        color: #475569;
        white-space: pre-line;
      }
      .bkc-m-est {
        display: inline-flex;
        align-items: center;
        gap: 8px;
        padding: 8px 14px;
        border-radius: 10px;
        background: #EFF6FF;
        border: 1px solid #BFDBFE;
        color: #1D4ED8;
        font-size: 13px;
        font-weight: 700;
        margin-bottom: 24px;
        width: fit-content;
      }
      .bkc-m-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 12px;
      }
      .bkc-m-btn {
        border: none;
        cursor: pointer;
        border-radius: 999px;
        padding: 12px 26px;
        font-size: 14px;
        font-weight: 700;
        background: #0F2544;
        color: #FFFFFF;
        transition: transform .15s, background .15s, opacity .15s;
        display: inline-flex;
        align-items: center;
        gap: 8px;
      }
      .bkc-m-btn:hover { background: #1E3A8A; transform: translateY(-1px); }
      .bkc-m-btn:disabled { opacity: .65; cursor: wait; transform: none; }
      .bkc-m-link {
        font-size: 13px;
        font-weight: 700;
        color: #64748B;
        text-decoration: none;
        padding: 8px 10px;
        border-radius: 8px;
        transition: color .15s, background .15s;
      }
      .bkc-m-link:hover { color: #1E3A8A; background: #F1F5F9; }
      .bkc-m-note {
        margin-top: 14px;
        font-size: 12px;
        color: #94A3B8;
        min-height: 18px;
      }
      .bkc-m-right {
        position: relative;
        background: linear-gradient(145deg, #E2ECF8 0%, #D4E4F7 100%);
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 28px;
        overflow: hidden;
      }
      .bkc-m-svg {
        width: 100%;
        max-width: 440px;
        height: auto;
        display: block;
      }
      .bkc-gear-big { transform-origin: 248px 180px; animation: bkcSpinCw 11s linear infinite; }
      .bkc-gear-sm1 { transform-origin: 298px 160px; animation: bkcSpinCcw 7s linear infinite; }
      .bkc-gear-sm2 { transform-origin: 296px 206px; animation: bkcSpinCw 8s linear infinite; }
      .bkc-cloud-float { animation: bkcFloat 4s ease-in-out infinite; }
      .bkc-bar-fill { animation: bkcBarPulse 2.8s ease-in-out infinite; }
      .bkc-m-preview-bar {
        position: absolute;
        top: 14px;
        right: 16px;
        z-index: 5;
        display: flex;
        align-items: center;
        gap: 8px;
        background: rgba(15, 37, 68, 0.92);
        color: #FFFFFF;
        padding: 6px 12px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 700;
      }
      .bkc-m-preview-close {
        border: none;
        background: #EF4444;
        color: #FFFFFF;
        border-radius: 999px;
        padding: 4px 12px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
      }
      @media (max-width: 820px) {
        .bkc-m-card { grid-template-columns: 1fr; max-width: 520px; }
        .bkc-m-right { order: -1; padding: 20px 18px 12px; }
        .bkc-m-left { padding: 28px 24px 32px; }
      }
    `;
    document.head.appendChild(style);
  }

  function buildArtworkSvg() {
    return `
      <svg class="bkc-m-svg" viewBox="0 0 460 360" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <path d="M52 54C108 12 222 4 318 32C402 56 446 134 432 222C418 308 328 346 218 344C112 342 26 290 18 198C12 132 16 82 52 54Z" fill="#C7DCF4" opacity="0.72"/>
        <ellipse cx="235" cy="306" rx="185" ry="7" fill="#B5CCE6"/>

        <!-- Cloud Sync -->
        <g class="bkc-cloud-float">
          <path d="M240 62H304C314 62 322 54 322 44C322 35 315 27 306 26C303 13 291 4 277 4C264 4 253 12 249 24C247 23 244 23 242 23C230 23 220 32 220 44C220 54 229 62 240 62Z" fill="#FFFFFF"/>
          <path d="M262 34V54M262 54L255 47M262 54L269 47" stroke="#2589FF" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M282 54V34M282 34L275 41M282 34L289 41" stroke="#0F2544" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
        </g>

        <!-- Upward Arrow Accent -->
        <path d="M424 198V154M424 154L412 166M424 154L436 166" stroke="#93B4DC" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>

        <!-- Wall Clock -->
        <circle cx="96" cy="96" r="46" fill="#FFFFFF" stroke="#0F2544" stroke-width="4"/>
        <circle cx="96" cy="45" r="7" fill="#2589FF"/>
        <circle cx="52" cy="126" r="10" fill="#2589FF" opacity="0.85"/>
        <g stroke="#0F2544" stroke-width="2.2" stroke-linecap="round">
          <line x1="96" y1="58" x2="96" y2="64"/>
          <line x1="96" y1="128" x2="96" y2="134"/>
          <line x1="58" y1="96" x2="64" y2="96"/>
          <line x1="128" y1="96" x2="134" y2="96"/>
        </g>
        <line x1="96" y1="96" x2="96" y2="70" stroke="#0F2544" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="96" y1="96" x2="116" y2="108" stroke="#2589FF" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="96" cy="96" r="4" fill="#0F2544"/>

        <!-- Browser Window -->
        <rect x="108" y="100" width="290" height="190" rx="10" fill="#2589FF"/>
        <path d="M108 110C108 104.5 112.5 100 118 100H388C393.5 100 398 104.5 398 110V124H108V110Z" fill="#FFFFFF"/>
        <circle cx="122" cy="112" r="3" fill="#0F2544"/>
        <circle cx="133" cy="112" r="3" fill="#64748B"/>
        <circle cx="144" cy="112" r="3" fill="#94A3B8"/>
        <rect x="162" y="107" width="186" height="10" rx="5" fill="#DBEAFE"/>
        <circle cx="364" cy="112" r="3" fill="#93C5FD"/>
        <circle cx="375" cy="112" r="3" fill="#93C5FD"/>
        <circle cx="386" cy="112" r="3" fill="#93C5FD"/>

        <!-- Rotating White Gears -->
        <g class="bkc-gear-big">
          <circle cx="248" cy="180" r="24" fill="#FFFFFF"/>
          <rect x="242" y="148" width="12" height="64" rx="3" fill="#FFFFFF"/>
          <rect x="216" y="174" width="64" height="12" rx="3" fill="#FFFFFF"/>
          <rect x="242" y="148" width="12" height="64" rx="3" fill="#FFFFFF" transform="rotate(45 248 180)"/>
          <rect x="242" y="148" width="12" height="64" rx="3" fill="#FFFFFF" transform="rotate(-45 248 180)"/>
          <circle cx="248" cy="180" r="11" fill="#2589FF"/>
        </g>
        <g class="bkc-gear-sm1">
          <circle cx="298" cy="160" r="12" fill="#FFFFFF"/>
          <rect x="295" y="143" width="6" height="34" rx="2" fill="#FFFFFF"/>
          <rect x="281" y="157" width="34" height="6" rx="2" fill="#FFFFFF"/>
          <rect x="295" y="143" width="6" height="34" rx="2" fill="#FFFFFF" transform="rotate(45 298 160)"/>
          <rect x="295" y="143" width="6" height="34" rx="2" fill="#FFFFFF" transform="rotate(-45 298 160)"/>
          <circle cx="298" cy="160" r="5" fill="#2589FF"/>
        </g>
        <g class="bkc-gear-sm2">
          <circle cx="296" cy="206" r="15" fill="#FFFFFF"/>
          <rect x="292" y="186" width="8" height="40" rx="2" fill="#FFFFFF"/>
          <rect x="276" y="202" width="40" height="8" rx="2" fill="#FFFFFF"/>
          <rect x="292" y="186" width="8" height="40" rx="2" fill="#FFFFFF" transform="rotate(45 296 206)"/>
          <rect x="292" y="186" width="8" height="40" rx="2" fill="#FFFFFF" transform="rotate(-45 296 206)"/>
          <circle cx="296" cy="206" r="7" fill="#2589FF"/>
        </g>

        <!-- Updating Text & Progress Bar -->
        <text x="266" y="246" text-anchor="middle" fill="#FFFFFF" font-size="14" font-weight="800" letter-spacing="1.4" font-family="Inter, sans-serif">UPDATING...</text>
        <rect x="192" y="256" width="148" height="9" rx="4.5" fill="#1D4ED8"/>
        <rect class="bkc-bar-fill" x="192" y="256" width="112" height="9" rx="4.5" fill="#93C5FD"/>

        <!-- Left Potted Plant -->
        <path d="M72 282C64 268 62 252 68 242C75 252 78 266 78 282H72Z" fill="#2563EB"/>
        <path d="M80 282C78 262 84 244 92 238C96 250 92 268 86 282H80Z" fill="#3B82F6"/>
        <path d="M88 282C94 268 102 258 108 256C106 268 98 278 92 282H88Z" fill="#1D4ED8"/>
        <path d="M68 280H98L94 306H72L68 280Z" fill="#0F2544"/>

        <!-- Right Potted Plant -->
        <path d="M368 282C360 270 356 256 360 246C368 254 372 268 374 282H368Z" fill="#FFFFFF"/>
        <path d="M376 282C376 262 382 246 390 242C394 254 388 270 382 282H376Z" fill="#EFF6FF"/>
        <path d="M384 282C392 270 400 262 406 260C404 272 396 278 388 282H384Z" fill="#DBEAFE"/>
        <path d="M366 280H396L392 306H370L366 280Z" fill="#0F2544"/>

        <!-- Technician Character with Wrench -->
        <circle cx="148" cy="186" r="10" fill="#FDBA74"/>
        <path d="M139 184C139 177 145 173 152 175C157 176 159 181 157 185C154 181 146 181 142 186Z" fill="#0F2544"/>
        <path d="M138 202C138 197 142 195 148 195C155 195 159 198 160 205L162 246H136L138 202Z" fill="#0F2544"/>
        <path d="M138 246H148L147 298H139L138 246Z" fill="#1D4ED8"/>
        <path d="M149 246H159L161 298H152L149 246Z" fill="#2563EB"/>
        <rect x="137" y="298" width="14" height="7" rx="3" fill="#0F2544"/>
        <rect x="151" y="298" width="16" height="7" rx="3" fill="#0F2544"/>
        <!-- Giant Wrench -->
        <g transform="rotate(-38 158 240)">
          <rect x="108" y="234" width="106" height="12" rx="6" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1.5"/>
          <circle cx="218" cy="240" r="14" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1.5"/>
          <path d="M216 232L232 232L232 248L216 248Z" fill="#2589FF"/>
          <circle cx="106" cy="240" r="11" fill="#E2E8F0" stroke="#94A3B8" stroke-width="1.5"/>
          <circle cx="106" cy="240" r="4.5" fill="#F4F7FB"/>
        </g>
      </svg>
    `;
  }

  function splitTitle(rawTitle) {
    const clean = String(rawTitle || 'SYSTEM UPDATE').trim();
    const parts = clean.split(/\s+/);
    if (parts.length <= 1) return { top: clean, bottom: '' };
    const mid = Math.ceil(parts.length / 2);
    return {
      top: parts.slice(0, mid).join(' '),
      bottom: parts.slice(mid).join(' ')
    };
  }

  function removeOverlay() {
    const el = document.getElementById(OVERLAY_ID);
    if (el) el.remove();
    previewMode = false;
  }

  function showOverlay(info, isPreview) {
    injectStyles();
    previewMode = Boolean(isPreview);
    let root = document.getElementById(OVERLAY_ID);
    if (!root) {
      root = document.createElement('div');
      root.id = OVERLAY_ID;
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'true');
      document.body.appendChild(root);
    }

    const t = splitTitle(info && info.judul ? info.judul : 'SYSTEM UPDATE');
    const sekolah = (info && info.sekolah) ? String(info.sekolah) : 'SMK Bhakti Kencana Ciawi';
    const pesan = (info && info.pesan) ? String(info.pesan) : 'Sistem BKCSiplin sedang dalam proses pembaruan dan pemeliharaan rutin agar layanan lebih cepat dan stabil. Mohon tunggu beberapa saat lalu coba kembali.';
    const estimasi = (info && info.estimasi) ? String(info.estimasi).trim() : '';

    root.innerHTML = `
      <div class="bkc-m-card">
        ${isPreview ? '<div class="bkc-m-preview-bar"><span>Mode Pratinjau</span><button type="button" class="bkc-m-preview-close" id="bkc-m-close-preview">Tutup Pratinjau</button></div>' : ''}
        <div class="bkc-m-left">
          <div class="bkc-m-school" id="bkc-m-school"></div>
          <h1 class="bkc-m-title"><em style="font-style:normal" id="bkc-m-t1"></em><span id="bkc-m-t2"></span></h1>
          <p class="bkc-m-msg" id="bkc-m-msg"></p>
          <div class="bkc-m-est" id="bkc-m-est" style="display:none"></div>
          <div class="bkc-m-actions">
            <button type="button" class="bkc-m-btn" id="bkc-m-retry">Cek Status Lagi</button>
            ${isPreview ? '' : '<a class="bkc-m-link" href="admin.html">Panel Admin &rarr;</a>'}
          </div>
          <div class="bkc-m-note" id="bkc-m-note"></div>
        </div>
        <div class="bkc-m-right">${buildArtworkSvg()}</div>
      </div>
    `;

    const elSchool = root.querySelector('#bkc-m-school');
    const elT1 = root.querySelector('#bkc-m-t1');
    const elT2 = root.querySelector('#bkc-m-t2');
    const elMsg = root.querySelector('#bkc-m-msg');
    const elEst = root.querySelector('#bkc-m-est');
    const elRetry = root.querySelector('#bkc-m-retry');
    const elNote = root.querySelector('#bkc-m-note');

    if (elSchool) elSchool.textContent = sekolah + ' · BKCSiplin';
    if (elT1) elT1.textContent = t.top;
    if (elT2) elT2.textContent = t.bottom;
    if (elMsg) elMsg.textContent = pesan;
    if (elEst && estimasi) {
      elEst.textContent = 'Estimasi selesai: ' + estimasi;
      elEst.style.display = 'inline-flex';
    }

    if (isPreview) {
      const btnClose = root.querySelector('#bkc-m-close-preview');
      if (btnClose) btnClose.addEventListener('click', removeOverlay);
      if (elRetry) elRetry.addEventListener('click', () => {
        if (elNote) elNote.textContent = 'Ini hanya mode pratinjau di Panel Admin.';
      });
    } else if (elRetry) {
      elRetry.addEventListener('click', async () => {
        elRetry.disabled = true;
        elRetry.textContent = 'Memeriksa…';
        if (elNote) elNote.textContent = '';
        const active = await checkStatus(true);
        if (active) {
          elRetry.disabled = false;
          elRetry.textContent = 'Cek Status Lagi';
          if (elNote) elNote.textContent = 'Pemeliharaan masih berlangsung. Coba lagi beberapa saat.';
        }
      });
    }
  }

  async function checkStatus(force) {
    if (isAdminPage || previewMode) return false;
    if (!navigator.onLine) return false;
    const now = Date.now();
    if (!force && (checking || now - lastCheckAt < CHECK_INTERVAL_MS)) return Boolean(document.getElementById(OVERLAY_ID));
    const apiBase = window.BKC_API_URL || window.BKC_GAS_URL;
    if (!apiBase) return false;

    checking = true;
    lastCheckAt = now;
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 5000) : null;
    try {
      const url = apiBase + '?action=getMaintenanceStatus&_t=' + now;
      const res = await fetch(url, { method: 'GET', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined });
      if (!res.ok) return false;
      const json = await res.json();
      if (json && json.ok && json.data && json.data.aktif === true) {
        showOverlay(json.data, false);
        return true;
      }
      if (json && json.ok && json.data && json.data.aktif === false) {
        removeOverlay();
        return false;
      }
      return false;
    } catch (_) {
      return false;
    } finally {
      if (timer) clearTimeout(timer);
      checking = false;
    }
  }

  window.BKCMaintenance = {
    check: () => checkStatus(true),
    preview: (info) => showOverlay(info || {}, true),
    close: removeOverlay
  };

  if (!isAdminPage) {
    const startCheck = () => { checkStatus(true); };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startCheck, { once: true });
    } else {
      startCheck();
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') checkStatus(false);
    });
  }
})();
