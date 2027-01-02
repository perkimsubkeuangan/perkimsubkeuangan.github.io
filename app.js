// ========================================================
// FILE 2/5: app.js  (Inti Aplikasi, State Global, Auth, Navigasi, Pagu, Super Admin & Lazy Load PB — v83)
// Pasangan file dalam halaman index.html (urutan pemuatan):
//   1. config.js (Pengaturan URL API, Parameter BAP, Form Upload & apiPost)
//   2. app.js    (Inti Aplikasi, State Global, Auth, Navigasi, Pagu & Super Admin)
//   3. spj.js    (Modul SPJ GU/LS, Verifikasi, Cetak Antrean, Upload Berkas & Hapus SPJ)
//   4. bap.js        (Modul BAP LS, Hitung Pratinjau, Riwayat & Preview/Cetak PDF A4)
//   5. pindahbuku.js (Modul Pindahbuku, BKU, Kwitansi, Pajak GU & Cetak HTML A4)
// ========================================================

let spjData = []; let referensiData = {}; 
let activeSelectedId = null; let pendingStatusChange = null;
let sesiAktif = { role: "", username: "", namaLengkap: "", nip: "", unitKerja: "", email: "", wa: "", jabatan: "", pangkatGol: "", statusKepegawaian: "", akunTerkait: "", rekeningPribadi: null };
let isEditMode = false; let editIdTarget = null;
let currentPage = 1; let rowsPerPage = 10;
let filterJenis = 'ALL'; 

let searchQuery = '';
let sortType = 'TGL_DESC';

let editIndexAkun = -1; let editIndexPptk = -1;
let realisasiPagu = null;   // hasil hitung server: PPTK = ringkasan, peran lain = rincian triwulan

// ---------- Helper keamanan tampilan ----------
// Link hanya boleh mengarah ke Google Drive / Docs (cegah link berbahaya dari isian sel)
function amanUrl(u) { u = String(u || '').trim(); return /^https:\/\/(drive|docs)\.google\.com\//.test(u) ? u : '#'; }
// Teks bebas (catatan/log): di-escape, hanya <br> hasil enter yang dipulihkan
function teksCatatan(s) { return escapeHtml(String(s === null || s === undefined ? '' : s)).replace(/&lt;br\s*\/?&gt;/gi, '<br>'); }

function updateSapaanWaktu() {
    const jam = new Date().getHours();
    let sapaan = 'Selamat Pagi';
    
    if (jam >= 3 && jam < 11) sapaan = 'Selamat Pagi';
    else if (jam >= 11 && jam < 15) sapaan = 'Selamat Siang';
    else if (jam >= 15 && jam < 18) sapaan = 'Selamat Sore';
    else sapaan = 'Selamat Malam';

    const loginSapaan = document.getElementById('sapaan-login');
    if (loginSapaan) loginSapaan.innerHTML = `${sapaan} `;
    
    const headerSapaan = document.getElementById('sapaan-header');
    if (headerSapaan) headerSapaan.innerText = sapaan;
}

function formatTanggalIndo(dateStr) {
    if (!dateStr || dateStr === '-') return '-';
    if (dateStr.includes('T')) {
        let rawDate = dateStr.split('T')[0];
        let parts = rawDate.split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    if (dateStr.includes('-')) {
        const parts = dateStr.split('-');
        if (parts.length === 3) return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }
    if (dateStr.includes('/')) {
       return dateStr;
    }
    return dateStr;
}

let filterStatus = 'ALL';

// ---------- Manajemen Tahun Anggaran (Multi-Server / Multi-Folder Drive) ----------
function daftarServerTahun() {
    if (window.SERVER_TAHUN && typeof window.SERVER_TAHUN === 'object' && Object.keys(window.SERVER_TAHUN).length > 0) {
        return window.SERVER_TAHUN;
    }
    // Fallback otomatis bila config.js belum ditambahkan SERVER_TAHUN
    const taDef = String((typeof CONFIG !== 'undefined' && CONFIG.TAHUN_ANGGARAN) ? CONFIG.TAHUN_ANGGARAN : 2027);
    const taNext = String(Number(taDef) + 1);
    const peta = {};
    peta[taDef] = {
        label: `TA ${taDef} (Aktif)`,
        appsScriptUrl: (typeof CONFIG !== 'undefined' && CONFIG.APPS_SCRIPT_URL) ? CONFIG.APPS_SCRIPT_URL : '',
        forms: null
    };
    peta[taNext] = {
        label: `TA ${taNext} (Siap Diaktifkan)`,
        appsScriptUrl: '',
        forms: null
    };
    return peta;
}

function terapkanTahunAnggaran(tahun) {
    const peta = daftarServerTahun();
    const keys = Object.keys(peta);
    const t = peta[String(tahun)] ? String(tahun) : (keys[0] || '2027');
    const cfg = peta[t] || {};
    if (typeof CONFIG !== 'undefined') {
        if (cfg.appsScriptUrl) CONFIG.APPS_SCRIPT_URL = cfg.appsScriptUrl;
        CONFIG.TAHUN_ANGGARAN = Number(t) || 2027;
        CONFIG._TAHUN_TERPILIH = t;
        CONFIG._TAHUN_SIAP = !!cfg.appsScriptUrl;
        CONFIG._ACTIVE_FORMS = (cfg.forms && typeof cfg.forms === 'object') ? cfg.forms : null;
    }
    const hv = document.getElementById('header-tahun-val'); if (hv) hv.innerText = t;
    const sv = document.getElementById('sidebar-tahun-txt'); if (sv) sv.innerText = 'TA ' + t;
    return { tahun: t, cfg };
}

function initPilihTahunLogin() {
    const sel = document.getElementById('tahun-input');
    if (!sel) return;
    const peta = daftarServerTahun();
    const saved = sessionStorage.getItem('sesi_tahun');
    const keys = Object.keys(peta).sort((a, b) => Number(b) - Number(a));
    // Default ke tahun terakhir yang URL servernya sudah aktif
    const defKey = (saved && peta[saved]) ? saved : (keys.find(k => peta[k] && peta[k].appsScriptUrl) || keys[0] || '2027');
    sel.innerHTML = keys.map(k => `<option value="${escapeHtml(k)}">${escapeHtml(peta[k].label || ('TA ' + k))}</option>`).join('');
    sel.value = defKey;
    ubahTahunLogin();
}

function ubahTahunLogin() {
    const sel = document.getElementById('tahun-input');
    const info = document.getElementById('tahun-status-info');
    if (!sel) return;
    const { tahun, cfg } = terapkanTahunAnggaran(sel.value);
    if (info) {
        if (!cfg.appsScriptUrl) {
            info.className = 'text-[10px] text-amber-600 mt-1 font-semibold';
            info.textContent = `Server & folder penyimpanan TA ${tahun} belum diisi pada config.js.`;
        } else {
            info.className = 'text-[10px] text-emerald-600 mt-1';
            info.textContent = `Terhubung ke server database TA ${tahun}.`;
        }
    }
}

let filterPemilikSpj = 'ALL';

// Cek apakah Google Form (> 10 MB) tersedia khusus untuk tahun anggaran aktif.
// Mencegah berkas tahun anggaran baru nyasar ke Google Form & Drive tahun anggaran sebelumnya.
function adaFormUploadAktif(jenis) {
    const key = String(jenis || 'GU').toUpperCase();
    if (typeof CONFIG !== 'undefined' && CONFIG._ACTIVE_FORMS) {
        return !!(CONFIG._ACTIVE_FORMS[key] || CONFIG._ACTIVE_FORMS[key.toLowerCase()]);
    }
    const taAktif = String((typeof CONFIG !== 'undefined' && (CONFIG._TAHUN_TERPILIH || CONFIG.TAHUN_ANGGARAN)) || '2027');
    if (taAktif === '2027' && typeof FORM_UPLOAD !== 'undefined' && FORM_UPLOAD[key]) {
        return true;
    }
    return false;
}

function urlFormUploadAktif(jenis, idSpj) {
    if (!adaFormUploadAktif(jenis)) return '';
    const key = String(jenis || 'GU').toUpperCase();
    if (typeof CONFIG !== 'undefined' && CONFIG._ACTIVE_FORMS) {
        const raw = CONFIG._ACTIVE_FORMS[key] || CONFIG._ACTIVE_FORMS[key.toLowerCase()];
        if (raw) {
            return raw.indexOf('{ID}') > -1
                ? raw.replace(/\{ID\}/g, encodeURIComponent(String(idSpj || '')))
                : raw + encodeURIComponent(String(idSpj || ''));
        }
    }
    return typeof urlFormUpload === 'function' ? urlFormUpload(key, idSpj) : '';
}

// ---------- Mobile Sidebar Drawer ----------
function toggleMobileSidebar() {
    const sb = document.getElementById('appSidebar');
    const bd = document.getElementById('mobileSidebarBackdrop');
    if (!sb) return;
    const buka = sb.classList.contains('hidden');
    sb.classList.toggle('hidden', !buka);
    sb.classList.toggle('flex', buka);
    if (bd) bd.classList.toggle('hidden', !buka);
}
function tutupMobileSidebar() {
    if (window.innerWidth >= 768) return;
    const sb = document.getElementById('appSidebar');
    const bd = document.getElementById('mobileSidebarBackdrop');
    if (sb) { sb.classList.add('hidden'); sb.classList.remove('flex'); }
    if (bd) bd.classList.add('hidden');
}
function setSidebarCollapsed(lipat, simpanPref = true) {
    const sb = document.getElementById('appSidebar');
    if (!sb) return;
    sb.classList.toggle('sidebar-collapsed', !!lipat);
    if (simpanPref) {
        try { localStorage.setItem('erp_sidebar_collapsed', lipat ? '1' : '0'); } catch (e) {}
    }
}
function toggleSidebarUtama() {
    if (window.innerWidth < 768) {
        toggleMobileSidebar();
        return;
    }
    const sb = document.getElementById('appSidebar');
    if (!sb) return;
    setSidebarCollapsed(!sb.classList.contains('sidebar-collapsed'), true);
}

function tampilkanFlashLogin() {
    let msg = '', preUser = '';
    try {
        msg = sessionStorage.getItem('login_flash_msg') || '';
        if (msg) sessionStorage.removeItem('login_flash_msg');
        preUser = sessionStorage.getItem('login_prefill_user') || '';
        if (preUser) sessionStorage.removeItem('login_prefill_user');
    } catch (e) {}
    const pe = document.getElementById('pin-error');
    if (msg && pe) {
        pe.innerText = msg;
        pe.className = preUser
            ? 'text-blue-700 text-xs mt-3 font-semibold text-center bg-blue-50 p-2.5 rounded-lg border border-blue-200'
            : 'text-red-500 text-xs mt-3 font-medium text-center bg-red-50 p-2 rounded border border-red-200';
        pe.classList.remove('hidden');
    }
    if (preUser) {
        const uInp = document.getElementById('username-input');
        const pInp = document.getElementById('password-input');
        if (uInp) uInp.value = preUser;
        if (pInp) setTimeout(() => pInp.focus(), 120);
    }
}

// Banner otomatis saat membuka Tahun Anggaran Arsip (tahun lalu) atau Tahun Uji Coba (tahun depan)
function perbaruiBannerTahun() {
    const box = document.getElementById('bannerTahunStatus');
    if (!box) return;
    const ta = Number(CONFIG.TAHUN_ANGGARAN) || 2027;
    const thKini = new Date().getFullYear();
    const peta = daftarServerTahun();
    const labelTa = (peta[String(ta)] && peta[String(ta)].label) ? String(peta[String(ta)].label) : ('TA ' + ta);
    const ikon = document.getElementById('bannerTahunIkon');
    const judul = document.getElementById('bannerTahunJudul');
    const teks = document.getElementById('bannerTahunTeks');

    if (ta < thKini) {
        box.className = 'mb-4 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-sm';
        if (ikon) ikon.className = 'fa-solid fa-box-archive text-amber-600 text-base shrink-0';
        if (judul) judul.textContent = `Mode Arsip TA ${ta}:`;
        if (teks) teks.textContent = `Anda sedang membuka data arsip tahun anggaran lama. Pastikan tidak salah menginput transaksi TA ${thKini} di sini.`;
    } else if (ta > thKini || /uji\s*coba|persiapan/i.test(labelTa)) {
        box.className = 'mb-4 rounded-lg border border-sky-300 bg-sky-50 text-sky-900 px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs shadow-sm';
        if (ikon) ikon.className = 'fa-solid fa-flask text-sky-600 text-base shrink-0';
        if (judul) judul.textContent = `Mode Uji Coba (${labelTa}):`;
        if (teks) teks.textContent = `Data sesi ini tersimpan terpisah pada database & folder Drive TA ${ta} dan tidak memengaruhi TA ${thKini}.`;
    } else {
        box.className = 'hidden';
    }
}

async function gantiTahunDariBanner() {
    const ok = await tanyaKonfirmasi({
        judul: 'Ganti Tahun Anggaran?',
        pesan: 'Anda akan keluar dari sesi saat ini untuk memilih Tahun Anggaran lain di layar login.',
        labelYa: 'Ya, Ganti Tahun',
        tipe: 'primary'
    });
    if (ok) keluarSistem();
}

function skeletonRowsHtml(colSpan, jumlah = 4) {
    let h = '';
    for (let i = 0; i < jumlah; i++) {
        const w1 = i % 2 === 0 ? 'w-full' : 'w-11/12';
        h += `<tr class="animate-pulse border-b border-slate-100"><td colspan="${colSpan}" class="py-3.5 px-4"><div class="flex items-center gap-3"><div class="h-3.5 bg-slate-200 rounded w-20 shrink-0"></div><div class="h-3.5 bg-slate-200 rounded ${w1}"></div><div class="h-3.5 bg-slate-200 rounded w-24 shrink-0"></div></div></td></tr>`;
    }
    return h;
}

function tampilkanSkeletonSemua() {
    const tbSpj = document.getElementById('spjTableBody');
    if (tbSpj) tbSpj.innerHTML = skeletonRowsHtml(9, 5);
    const tbBap = document.getElementById('tabelBapBody');
    if (tbBap) tbBap.innerHTML = skeletonRowsHtml(5, 4);
    const tbRls = document.getElementById('tabelRekapLsBody');
    if (tbRls) tbRls.innerHTML = skeletonRowsHtml(10, 4);
    const tbArs = document.getElementById('tabelArsipBody');
    if (tbArs) tbArs.innerHTML = skeletonRowsHtml(7, 4);
}

// ---------- Indikator Loading Terpadu (Top Bar, Global Loader, Busy Overlay) ----------
window._setTopLoading = function (aktif, pesan) {
    const bar = document.getElementById('top-loading-bar');
    const pill = document.getElementById('top-loading-pill');
    const txt = document.getElementById('top-loading-text');
    if (bar) bar.classList.toggle('hidden', !aktif);
    if (pill) {
        const loaderPenuhAktif = document.getElementById('global-loader') && !document.getElementById('global-loader').classList.contains('hidden');
        const busyAktif = document.getElementById('action-busy-overlay') && !document.getElementById('action-busy-overlay').classList.contains('hidden');
        pill.classList.toggle('hidden', !aktif || loaderPenuhAktif || busyAktif);
    }
    if (aktif && txt && pesan) txt.textContent = pesan;
};

function setGlobalLoader(tampil, judul, sub) {
    const el = document.getElementById('global-loader');
    if (!el) return;
    if (tampil) {
        if (judul && document.getElementById('global-loader-title')) document.getElementById('global-loader-title').textContent = judul;
        if (sub && document.getElementById('global-loader-sub')) document.getElementById('global-loader-sub').textContent = sub;
        el.classList.remove('hidden');
        el.classList.add('flex');
        const pill = document.getElementById('top-loading-pill');
        if (pill) pill.classList.add('hidden');
    } else {
        document.documentElement.classList.remove('has-session');
        el.classList.remove('flex');
        el.classList.add('hidden');
    }
}

function setBusyOverlay(tampil, judul, sub) {
    const el = document.getElementById('action-busy-overlay');
    if (!el) return;
    if (tampil) {
        const tEl = document.getElementById('action-busy-title');
        const sEl = document.getElementById('action-busy-sub');
        if (tEl) tEl.textContent = judul || 'Memproses...';
        if (sEl) sEl.textContent = sub || 'Mohon tunggu sebentar, jangan tutup halaman ini.';
        el.classList.remove('hidden');
        el.classList.add('flex');
        const pill = document.getElementById('top-loading-pill');
        if (pill) pill.classList.add('hidden');
    } else {
        el.classList.remove('flex');
        el.classList.add('hidden');
    }
}

function inisialisasiServer() { updateSapaanWaktu(); initPilihTahunLogin(); tampilkanFlashLogin(); }
inisialisasiServer();

// Login diperiksa di SERVER. Browser tidak lagi memegang daftar akun/password.
function checkLogin() {
    const uname = document.getElementById('username-input').value.trim().toLowerCase();
    const pass = document.getElementById('password-input').value;
    const pe = document.getElementById('pin-error');
    const selTh = document.getElementById('tahun-input');
    const { tahun, cfg } = terapkanTahunAnggaran(selTh ? selTh.value : '2027');
    if (!cfg.appsScriptUrl) { pe.innerText = `Server Tahun Anggaran ${tahun} belum diaktifkan oleh Admin.`; pe.classList.remove('hidden'); return; }
    if (!uname || !pass) { pe.innerText = "Username dan Password wajib diisi!"; pe.classList.remove('hidden'); return; }
    sessionStorage.setItem('sesi_tahun', tahun);

    const btn = document.querySelector('button[onclick="checkLogin()"]');
    const teksAsli = btn ? btn.innerHTML : '';
    if (btn) { btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i> Memeriksa...'; btn.disabled = true; }
    pe.classList.add('hidden');

    window._pbDataLoaded = false;
    apiPost({ action: 'login', username: uname, password: pass, includeData: true, lazyPb: true })
        .then(res => {
            if (res.status === 'success') {
                sessionStorage.setItem('sesi_token', res.token);
                try { sessionStorage.removeItem('sesi_menu_aktif'); sessionStorage.removeItem('sesi_pb_subtab'); } catch (e) {}
                setSesiUser(res.user);
                document.getElementById('password-input').value = "";
                setGlobalLoader(true, 'Masuk ke Sistem...', `Menyiapkan data TA ${tahun}...`);
                if (res.data && res.data.status === 'success') {
                    terapkanDataServer_(res.data, false, { tundaRender: true });
                    masukSistem();
                    setGlobalLoader(false);
                    return;
                }
                return tarikDataDariServer(false, { tundaRender: true })
                    .then(ok => {
                        if (ok !== false) masukSistem();
                        else {
                            pe.innerText = "Login berhasil, tetapi gagal memuat data awal. Coba lagi.";
                            pe.classList.remove('hidden');
                        }
                    })
                    .finally(() => setGlobalLoader(false));
            }
            pe.innerText = res.message || "Username atau Password salah!";
            pe.classList.remove('hidden');
        })
        .catch(e => {
            setGlobalLoader(false);
            if (String(e.message) === 'Sesi berakhir') return;
            pe.innerText = e.message || "Gagal terhubung ke server. Periksa koneksi lalu coba lagi.";
            pe.classList.remove('hidden');
        })
        .finally(() => { if (btn) { btn.innerHTML = teksAsli; btn.disabled = false; } });
}

function togglePassword() {
    const passwordInput = document.getElementById('password-input'); const eyeIcon = document.getElementById('eye-icon');
    if (!passwordInput || !eyeIcon) return;
    if (passwordInput.type === 'password') { passwordInput.type = 'text'; eyeIcon.classList.replace('fa-eye', 'fa-eye-slash'); } 
    else { passwordInput.type = 'password'; eyeIcon.classList.replace('fa-eye-slash', 'fa-eye'); }
}

function toggleProfileMenu() {
    const nd = document.getElementById('notifDropdown'); if (nd) nd.classList.add('hidden');
    const td = document.getElementById('tampilanDropdown'); if (td) td.classList.add('hidden');
    const dd = document.getElementById('profileDropdown');
    if(dd.classList.contains('hidden')) { dd.classList.remove('hidden'); } else { dd.classList.add('hidden'); }
}

document.addEventListener('click', function(event) {
    const dropdown = document.getElementById('profileDropdown');
    if (dropdown) {
        const profileBtn = dropdown.previousElementSibling;
        if (!dropdown.contains(event.target) && (!profileBtn || !profileBtn.contains(event.target))) {
            dropdown.classList.add('hidden');
        }
    }
    const notifWrap = document.getElementById('notifWrap');
    const notifDd = document.getElementById('notifDropdown');
    if (notifWrap && notifDd && !notifWrap.contains(event.target)) {
        notifDd.classList.add('hidden');
    }
    const tampWrap = document.getElementById('tampilanWrap');
    const tampDd = document.getElementById('tampilanDropdown');
    if (tampWrap && tampDd && !tampWrap.contains(event.target)) {
        tampDd.classList.add('hidden');
    }
});

function ambilInisialNama(nama) {
    const bersih = String(nama || '').replace(/\([^)]*\)/g, '').split(',')[0].trim();
    const kata = bersih.split(/\s+/).filter(Boolean);
    if (!kata.length) return 'US';
    if (kata.length === 1) return kata[0].slice(0, 2).toUpperCase();
    return (kata[0][0] + kata[1][0]).toUpperCase();
}

function setSesiUser(u) {
    if (!u) return;
    sesiAktif = {
        role: u.role || sesiAktif.role || "",
        username: u.username || sesiAktif.username || "",
        namaLengkap: u.namaLengkap || sesiAktif.namaLengkap || "",
        nip: u.nip !== undefined ? (u.nip || "") : (sesiAktif.nip || ""),
        unitKerja: u.unitKerja !== undefined ? (u.unitKerja || "") : (sesiAktif.unitKerja || ""),
        email: u.email !== undefined ? (u.email || "") : (sesiAktif.email || ""),
        wa: u.wa !== undefined ? (u.wa || "") : (sesiAktif.wa || ""),
        jabatan: u.jabatan !== undefined ? (u.jabatan || "") : (sesiAktif.jabatan || ""),
        pangkatGol: u.pangkatGol !== undefined ? (u.pangkatGol || "") : (sesiAktif.pangkatGol || ""),
        statusKepegawaian: u.statusKepegawaian !== undefined ? (u.statusKepegawaian || "") : (sesiAktif.statusKepegawaian || ""),
        akunTerkait: u.akunTerkait !== undefined ? (u.akunTerkait || "") : (sesiAktif.akunTerkait || ""),
        rekeningPribadi: u.rekeningPribadi !== undefined ? u.rekeningPribadi : (sesiAktif.rekeningPribadi || null)
    };
    sessionStorage.setItem('sesiAktif_role', sesiAktif.role);
    sessionStorage.setItem('sesiAktif_username', sesiAktif.username);
    sessionStorage.setItem('sesiAktif_namaLengkap', sesiAktif.namaLengkap);
    sessionStorage.setItem('sesiAktif_nip', sesiAktif.nip);
    sessionStorage.setItem('sesiAktif_unitKerja', sesiAktif.unitKerja);
    sessionStorage.setItem('sesiAktif_email', sesiAktif.email);
    sessionStorage.setItem('sesiAktif_wa', sesiAktif.wa);
    sessionStorage.setItem('sesiAktif_jabatan', sesiAktif.jabatan);
    sessionStorage.setItem('sesiAktif_pangkatGol', sesiAktif.pangkatGol);
    sessionStorage.setItem('sesiAktif_statusKepegawaian', sesiAktif.statusKepegawaian);
    sessionStorage.setItem('sesiAktif_akunTerkait', sesiAktif.akunTerkait);
    try { sessionStorage.setItem('sesiAktif_rekPribadi', JSON.stringify(sesiAktif.rekeningPribadi || null)); } catch (e) {}
    perbaruiHeaderProfil();
}

function perbaruiHeaderProfil() {
    const inisial = ambilInisialNama(sesiAktif.namaLengkap);
    const jabRingkas = sesiAktif.jabatan || sesiAktif.unitKerja || sesiAktif.role || 'DISPERKIMTAN';
    const rb = document.getElementById('role-badge'); if (rb) rb.innerText = sesiAktif.role;
    const ud = document.getElementById('user-display'); if (ud) { ud.innerText = sesiAktif.namaLengkap; ud.title = sesiAktif.namaLengkap; }
    const hpn = document.getElementById('header-profil-nama'); if (hpn) { hpn.innerText = sesiAktif.namaLengkap; hpn.title = sesiAktif.namaLengkap; }
    const jh = document.getElementById('jabatan-header-text'); if (jh) { jh.innerText = jabRingkas; jh.title = jabRingkas; }
    const hai = document.getElementById('header-avatar-initials'); if (hai) hai.innerText = inisial;
    const dai = document.getElementById('dd-avatar-initials'); if (dai) dai.innerText = inisial;
    const dn = document.getElementById('dd-nama'); if (dn) dn.innerText = sesiAktif.namaLengkap;
    const dj = document.getElementById('dd-jabatan'); if (dj) dj.innerText = sesiAktif.jabatan || (sesiAktif.pangkatGol || sesiAktif.role);
    const dr = document.getElementById('dd-role'); if (dr) dr.innerText = sesiAktif.role;
    const du = document.getElementById('dd-unit'); if (du) du.innerText = sesiAktif.unitKerja || (sesiAktif.nip ? 'NIP ' + sesiAktif.nip : '');
    const dt = document.getElementById('dd-tahun-txt'); if (dt) dt.innerText = 'TA ' + String(CONFIG.TAHUN_ANGGARAN || '2027');

    // Tombol Pindah Peran Terhubung (khusus pemilik akun rangkap)
    const swWrap = document.getElementById('dd-switch-role-wrap');
    const swLbl = document.getElementById('dd-switch-role-label');
    const terkait = String(sesiAktif.akunTerkait || '').trim();
    if (swWrap) {
        swWrap.classList.toggle('hidden', !terkait);
        if (terkait && swLbl) {
            const labelTujuan = terkait === 'admin' ? 'SUPER_ADMIN (admin)'
                : (terkait === 'verif.putra' ? 'VERIFIKATOR (verif.putra)'
                : (sesiAktif.role === 'SUPER_ADMIN' ? 'STAFF_PPK (' + terkait + ')'
                : (sesiAktif.role === 'VERIFIKATOR' ? 'PPTK (' + terkait + ')' : terkait)));
            swLbl.innerText = 'Pindah ke ' + labelTujuan;
        }
    }
}

function masukSistem() {
    setSesiUser(sesiAktif);

    document.getElementById('login-screen').style.display = 'none'; 
    document.getElementById('main-app').style.display = 'flex';
    updateSapaanWaktu();

    const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
    const isStafPpk = sesiAktif.role === 'STAFF_PPK';
    const isStafKeu = sesiAktif.role === 'STAFF_KEUANGAN';
    const isPptk = sesiAktif.role === 'PPTK';

    const setVis = (id, show) => { const el = document.getElementById(id); if (el) el.classList.toggle('hidden', !show); };
    setVis('li-menu-all', !isStafPpk && !isStafKeu);
    setVis('li-menu-gu', !isStafPpk && !isStafKeu);
    setVis('li-menu-ls', !isStafPpk && !isStafKeu);
    setVis('li-menu-bap', !isStafKeu);
    setVis('li-menu-pb', bisaLihatPb());
    setVis('li-menu-rekap-ls', bisaLihatRekapLs());
    setVis('li-menu-dok-spm', bisaLihatDokSpm());
    setVis('li-menu-arsip', bisaLihatArsip());
    setVis('sec-penatausahaan', bisaBuatSpj());

    const secMaster = document.getElementById('sec-sidebar-master');
    const lblSecMst = document.getElementById('lbl-sec-sidebar-master');
    const lblMenuMst = document.getElementById('lbl-menu-master');
    const bolehMst = bisaBukaMaster();
    if (secMaster) {
        secMaster.classList.toggle('hidden', !bolehMst);
        secMaster.classList.toggle('flex', bolehMst);
    }
    if (lblSecMst) lblSecMst.textContent = isAdmin ? 'Administrasi' : 'Data Master';
    if (lblMenuMst) lblMenuMst.textContent = isAdmin ? 'Pengaturan Master' : (bisaKelolaPb() ? 'Master Penyedia & PB' : (isStafPpk ? 'Master CV & DPA' : 'Master Penyedia'));

    const fSpjP = document.getElementById('filterPemilikSpj');
    if (fSpjP) { fSpjP.classList.toggle('hidden', !isPptk); if (!isPptk) { fSpjP.value = 'ALL'; filterPemilikSpj = 'ALL'; } }
    const fBapP = document.getElementById('filterPemilikBap');
    if (fBapP) { fBapP.classList.toggle('hidden', !isPptk); if (!isPptk) fBapP.value = 'ALL'; }
    const hv = document.getElementById('header-tahun-val'); if (hv) hv.innerText = String(CONFIG.TAHUN_ANGGARAN || '2027');
    perbaruiBannerTahun();
    const sv = document.getElementById('sidebar-tahun-txt'); if (sv) sv.innerText = 'TA ' + String(CONFIG.TAHUN_ANGGARAN || '2027');
    
    // Atur Pagu: hanya SUPER_ADMIN (pakai toggle class hidden agar tidak bentrok dengan Tailwind)
    document.querySelectorAll('.btn-edit-pagu').forEach(btn => {
        btn.classList.toggle('hidden', !isAdmin);
        btn.style.display = isAdmin ? '' : 'none';
    });
    // Buat Pengajuan: hanya PPTK & SUPER_ADMIN
    document.querySelectorAll('.btn-buat-spj').forEach(btn => { const li = btn.closest('li'); (li || btn).style.display = bisaBuatSpj() ? '' : 'none'; });
    
    isiDropdownPptkUtama(); kunciPptkLogin(); hitungAnggaran(); isiDropdownProgram();
    BAP.init();   // form (modal) & riwayat BAP (tab sidebar "Modul BAP LS")
    let savedMenu = '';
    try { savedMenu = sessionStorage.getItem('sesi_menu_aktif') || ''; } catch (e) {}
    const menuDiizinkan = ['ALL', 'DPA', 'GU', 'LS', 'BAP', 'PB', 'REKAP_LS', 'DOK_SPM', 'ARSIP', 'MASTER'].includes(savedMenu)
        && !(savedMenu === 'PB' && !bisaLihatPb())
        && !(savedMenu === 'REKAP_LS' && !bisaLihatRekapLs())
        && !(savedMenu === 'DOK_SPM' && !bisaLihatDokSpm())
        && !(savedMenu === 'ARSIP' && !bisaLihatArsip())
        && !(savedMenu === 'MASTER' && !bisaBukaMaster());
    const tampilanAwal = isStafPpk
        ? (['DPA', 'REKAP_LS', 'DOK_SPM', 'MASTER'].includes(savedMenu) ? savedMenu : 'BAP')
        : (isStafKeu ? (['DPA', 'REKAP_LS', 'DOK_SPM'].includes(savedMenu) ? savedMenu : 'ARSIP') : (menuDiizinkan ? savedMenu : (filterJenis || 'ALL')));
    setJenisTampilan(tampilanAwal);
    try {
        if (window.innerWidth >= 768 && localStorage.getItem('erp_sidebar_collapsed') === '1') setSidebarCollapsed(true, false);
    } catch (e) {}
    perbaruiBadgeSidebar();
    if (typeof NOTIF !== 'undefined') { NOTIF.perbarui(true); NOTIF.mulaiAutoCek(); }
}

document.addEventListener('DOMContentLoaded', () => {
    const savedRole = sessionStorage.getItem('sesiAktif_role');
    const savedName = sessionStorage.getItem('sesiAktif_namaLengkap');
    
    if (savedRole && savedName && sessionStorage.getItem('sesi_token')) {
        const { tahun } = terapkanTahunAnggaran(sessionStorage.getItem('sesi_tahun') || '2027');
        setGlobalLoader(true, 'Memuat Sistem...', `Menyinkronkan data TA ${tahun} dengan server...`);
        document.getElementById('login-screen').style.display = 'none';

        sesiAktif = { 
            role: savedRole, 
            username: sessionStorage.getItem('sesiAktif_username') || '', 
            namaLengkap: savedName,
            nip: sessionStorage.getItem('sesiAktif_nip') || '',
            unitKerja: sessionStorage.getItem('sesiAktif_unitKerja') || '',
            email: sessionStorage.getItem('sesiAktif_email') || '',
            wa: sessionStorage.getItem('sesiAktif_wa') || '',
            jabatan: sessionStorage.getItem('sesiAktif_jabatan') || '',
            pangkatGol: sessionStorage.getItem('sesiAktif_pangkatGol') || '',
            statusKepegawaian: sessionStorage.getItem('sesiAktif_statusKepegawaian') || '',
            akunTerkait: sessionStorage.getItem('sesiAktif_akunTerkait') || '',
            rekeningPribadi: (() => { try { return JSON.parse(sessionStorage.getItem('sesiAktif_rekPribadi') || 'null'); } catch (e) { return null; } })()
        };
        
        let menuTersimpan = '';
        try { menuTersimpan = sessionStorage.getItem('sesi_menu_aktif') || ''; } catch (e) {}
        tarikDataDariServer(false, { tundaRender: true, includePb: menuTersimpan === 'PB' })
            .then(ok => {
                if (ok !== false) {
                    masukSistem();
                } else {
                    document.documentElement.classList.remove('has-session');
                    const lsEl = document.getElementById('login-screen');
                    if (lsEl) lsEl.style.display = 'flex';
                }
            })
            .finally(() => { setGlobalLoader(false); });
    }
});

function terapkanDataServer_(data, modeRingan, opts) {
    opts = opts || {};
    if (!modeRingan) {
        if (data.user) setSesiUser(data.user);
        window.DATABASE_AKUN = data.akun || [];
        window.DATABASE_PENYEDIA = data.penyediaCV || [];
        if (data.pagu) { CONFIG.PAGU_TAHUNAN = data.pagu.tahunan || 0; CONFIG.PAGU_TW = data.pagu.tw || [0, 0, 0, 0]; }
        referensiData = data.referensi || {};
        if (Array.isArray(data.referensiDetail)) window.DATABASE_REFERENSI_DETAIL = data.referensiDetail;
        if (data.sisdurConfig && typeof data.sisdurConfig === 'object') window.DATABASE_SISDUR = data.sisdurConfig;
        if (data.pbConfig !== undefined && data.pbConfig !== null) window.DATABASE_PB_CONFIG = data.pbConfig;
        if (Array.isArray(data.pbPenerima)) window.DATABASE_PB_PENERIMA = data.pbPenerima;
        if (data.masterBap !== undefined && data.masterBap !== null) window.DATABASE_MASTER_BAP = data.masterBap;
    }
    window.DATABASE_KONTRAK = data.kontrakLS || [];
    window.DATABASE_REKAP_LS = data.rekapPencairanLs || [];
    if (data.pbLoaded === true || Array.isArray(data.pbHeader)) {
        window._pbDataLoaded = true;
        if (Array.isArray(data.pbHeader)) window.DATABASE_PB_HEADER = data.pbHeader;
        if (Array.isArray(data.pbDetail)) window.DATABASE_PB_DETAIL = data.pbDetail;
        if (Array.isArray(data.bkuList)) window.DATABASE_BKU = data.bkuList;
        if (Array.isArray(data.kwtList)) window.DATABASE_KWT_GU = data.kwtList;
        if (Array.isArray(data.pajakGuList)) window.DATABASE_PAJAK_GU = data.pajakGuList;
    }
    spjData = (data.spj || []).reverse();
    realisasiPagu = data.realisasi || null;
    if (data.tahunAnggaran) {
        CONFIG.TAHUN_ANGGARAN = data.tahunAnggaran;
        const hv = document.getElementById('header-tahun-val'); if (hv) hv.innerText = String(data.tahunAnggaran);
        const sv = document.getElementById('sidebar-tahun-txt'); if (sv) sv.innerText = 'TA ' + String(data.tahunAnggaran);
        perbaruiBannerTahun();
    }
    if (opts.tundaRender) return;

    renderTabelSpj(); hitungAnggaran();
    if (!modeRingan) { isiDropdownProgram(); isiDropdownPptkUtama(); }
    if (typeof BAP !== 'undefined') BAP.setelahLoad();
    if (typeof REKAP_LS !== 'undefined') REKAP_LS.render();
    if (typeof ARSIP_SPJ !== 'undefined') ARSIP_SPJ.render();
    if (typeof PB !== 'undefined' && window._pbDataLoaded) PB.render();
    if (typeof DPA_SIPD !== 'undefined') DPA_SIPD.render();
    perbaruiBadgeSidebar();
    if (typeof NOTIF !== 'undefined') NOTIF.perbarui(false);
    if (!modeRingan) {
        perbaruiBadgeMaster3B();
        const vMst = document.getElementById('viewMaster');
        if (vMst && !vMst.classList.contains('hidden')) {
            if (sesiAktif.role === 'SUPER_ADMIN') { renderTabelAkunAdmin(); renderTabelReferensiAdmin(); isiFormSisdur(); }
            renderTabelPenyediaAdmin();
        }
    }
}

// ringan = true (Smart Reload): hanya menarik data transaksi (Data_SPJ, DB_KONTRAK_LS, DB_PENCAIRAN_LS)
// ringan = false (default: Login, Refresh manual, Panel Admin): muat penuh langsung dari database Supabase
function tarikDataDariServer(ringan = false, opts = {}) {
    const isSilent = !!opts.silent;
    const ic = document.getElementById('refresh-icon');
    const btnRef = document.getElementById('btn-refresh-data');
    if (!isSilent) {
        if (ic) ic.classList.add('animate-spin');
        if (btnRef) btnRef.disabled = true;
    }
    const masterSiap = Array.isArray(window.DATABASE_AKUN) && window.DATABASE_AKUN.length > 0 && referensiData && Object.keys(referensiData).length > 0;
    const modeRingan = (ringan === true) && masterSiap;
    if (!isSilent && !modeRingan && !opts.tundaRender && (!spjData || spjData.length === 0)) tampilkanSkeletonSemua();
    const vPbEl = document.getElementById('viewPb');
    const sedangDiPb = !!(vPbEl && !vPbEl.classList.contains('hidden'));
    const muatPbIkut = !!(opts.includePb || sedangDiPb);
    if (opts.manual && !muatPbIkut) window._pbDataLoaded = false;

    const reqPayload = {
        action: modeRingan ? 'load_transaksi' : 'load',
        lazyPb: true,
        includePb: muatPbIkut
    };
    if (opts.manual) reqPayload.forceRefresh = true;

    return apiPost(reqPayload, { silent: isSilent })
        .then(data => {
            if (data.status !== 'success') {
                if (!isSilent) showToast("Gagal mengambil data dari server: " + (data.message || ''), 'error');
                return false;
            }
            terapkanDataServer_(data, modeRingan, opts);
            if (opts.manual) showToast('Data berhasil diperbarui.', 'success', 2200);
            return true;
        })
        .catch(e => {
            console.error(e);
            if (!isSilent && String(e.message) !== 'Sesi berakhir') showToast('Gagal memuat data: ' + (e.message || 'Koneksi terputus.'), 'error');
            return false;
        })
        .finally(() => {
            if (!isSilent) {
                if (ic) ic.classList.remove('animate-spin');
                if (btnRef) btnRef.disabled = false;
            }
        });
}

function formatRupiah(amount) { return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(amount); }

// ================== PAGU, GRAFIK REALISASI (CHART.JS) & RINCIAN TRIWULAN ==================
const TW_NAMA = ['Triwulan I', 'Triwulan II', 'Triwulan III', 'Triwulan IV'];
const TW_BULAN = ['Jan – Mar', 'Apr – Jun', 'Jul – Sep', 'Okt – Des'];
let chartRealisasiInst = null;

function formatRingkasRp(v) {
    const n = Number(v) || 0;
    const abs = Math.abs(n);
    if (abs >= 1e9) return 'Rp ' + (n / 1e9).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' M';
    if (abs >= 1e6) return 'Rp ' + (n / 1e6).toFixed(1).replace(/\.0$/, '').replace('.', ',') + ' Jt';
    if (abs >= 1e3) return 'Rp ' + Math.round(n / 1e3) + ' Rb';
    return 'Rp ' + Math.round(n);
}

function toggleRincianTriwulan() {
    const wrap = document.getElementById('wrapKartuTriwulan');
    const ik = document.getElementById('ikonToggleTriwulan');
    if (!wrap) return;
    const buka = wrap.classList.contains('hidden');
    wrap.classList.toggle('hidden', !buka);
    if (ik) ik.className = buka ? 'fa-solid fa-chevron-up text-[9px]' : 'fa-solid fa-chevron-down text-[9px]';
}

function renderGrafikDashboard() {
    const canvas = document.getElementById('chartRealisasi');
    if (!canvas || typeof Chart === 'undefined') return;

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    const ringkas = !!(realisasiPagu && realisasiPagu.ringkasan) || sesiAktif.role === 'PPTK';
    const judulEl = document.getElementById('judulGrafikDashboard');
    const subEl = document.getElementById('subGrafikDashboard');

    if (chartRealisasiInst) { chartRealisasiInst.destroy(); chartRealisasiInst = null; }

    if (ringkas) {
        // Grafik status berkas GU vs LS khusus PPTK
        if (judulEl) judulEl.innerHTML = `<i class="fa-solid fa-chart-column text-sipd-emerald"></i> <span>Ringkasan Status Berkas SPJ &mdash; TA <span id="labelTahunAnggaran">${escapeHtml(String(CONFIG.TAHUN_ANGGARAN || '2027'))}</span></span>`;
        if (subEl) subEl.textContent = (filterPemilikSpj === 'MINE') ? 'Perbandingan jumlah berkas GU & LS milik Anda' : 'Perbandingan jumlah berkas GU & LS seluruh PPTK';

        let gu = [0, 0, 0, 0, 0, 0], ls = [0, 0, 0, 0, 0, 0];
        (spjData || []).forEach(x => {
            if (sesiAktif.role === 'PPTK' && filterPemilikSpj === 'MINE' && typeof isPemilikSpj === 'function' && !isPemilikSpj(x)) return;
            const arr = String(x.jenisSurat || 'GU').trim() === 'LS' ? ls : gu;
            if (x.status === 'BELUM_DIPROSES') arr[0]++;
            else if (x.status === 'SUDAH_REVISI') arr[1]++;
            else if (x.status === 'REVISI') arr[2]++;
            else if (x.status === 'DISETUJUI' || x.status === 'PROSES_SPM') arr[3]++;
            else if (x.status === 'CAIR_SP2D') arr[4]++;
            else if (x.status === 'SUDAH DIPINDAHBUKUKAN') arr[5]++;
        });
        chartRealisasiInst = new Chart(canvas, {
            type: 'bar',
            data: {
                labels: ['Baru', 'Sudah Revisi', 'Perlu Revisi', 'Setuju / SPM', 'Cair SP2D', 'Selesai PB'],
                datasets: [
                    { label: 'SPJ GU', data: gu, backgroundColor: '#4f46e5', borderRadius: 4, barPercentage: 0.72 },
                    { label: 'SPJ LS', data: ls, backgroundColor: '#9333ea', borderRadius: 4, barPercentage: 0.72 }
                ]
            },
            options: {
                responsive: true, maintainAspectRatio: false,
                plugins: { legend: { position: 'top', align: 'end', labels: { boxWidth: 10, color: isDark ? '#e2e8f0' : '#334155', font: { size: 10, weight: 'bold' } } } },
                scales: {
                    y: { beginAtZero: true, ticks: { precision: 0, color: isDark ? '#94a3b8' : '#64748b', font: { size: 10 } }, grid: { color: isDark ? '#1e293b' : '#f1f5f9' } },
                    x: { ticks: { color: isDark ? '#cbd5e1' : '#334155', font: { size: 10, weight: '600' } }, grid: { display: false } }
                }
            }
        });
        return;
    }

    if (judulEl) judulEl.innerHTML = `<i class="fa-solid fa-chart-column text-sipd-emerald"></i> <span>Realisasi Anggaran Per Triwulan &mdash; TA <span id="labelTahunAnggaran">${escapeHtml(String(CONFIG.TAHUN_ANGGARAN || '2027'))}</span></span>`;
    if (subEl) subEl.textContent = 'Perbandingan Pagu, Realisasi Cair, dan Pengajuan Dalam Proses';

    const paguTw = CONFIG.PAGU_TW || [0, 0, 0, 0];
    const cairTw = (realisasiPagu && realisasiPagu.cair) ? realisasiPagu.cair : [0, 0, 0, 0];
    const prosesTw = (realisasiPagu && realisasiPagu.proses) ? realisasiPagu.proses : [0, 0, 0, 0];

    chartRealisasiInst = new Chart(canvas, {
        type: 'bar',
        data: {
            labels: ['TW I', 'TW II', 'TW III', 'TW IV'],
            datasets: [
                { label: 'Pagu', data: paguTw, backgroundColor: '#cbd5e1', borderRadius: 4, barPercentage: 0.8 },
                { label: 'Cair', data: cairTw, backgroundColor: '#059669', borderRadius: 4, barPercentage: 0.8 },
                { label: 'Proses', data: prosesTw, backgroundColor: '#f59e0b', borderRadius: 4, barPercentage: 0.8 }
            ]
        },
        options: {
            responsive: true, maintainAspectRatio: false,
            plugins: {
                legend: { position: 'top', align: 'end', labels: { boxWidth: 10, color: isDark ? '#e2e8f0' : '#334155', font: { size: 10, weight: 'bold' } } },
                tooltip: {
                    callbacks: {
                        label: (ctx) => `${ctx.dataset.label}: ${formatRupiah(ctx.raw || 0)}`
                    }
                }
            },
            scales: {
                y: { beginAtZero: true, ticks: { color: isDark ? '#94a3b8' : '#64748b', font: { size: 10 }, callback: (val) => formatRingkasRp(val) }, grid: { color: isDark ? '#1e293b' : '#f1f5f9' } },
                x: { ticks: { color: isDark ? '#cbd5e1' : '#334155', font: { size: 11, weight: 'bold' } }, grid: { display: false } }
            }
        }
    });
}

// Realisasi dihitung di SERVER (Code.gs): GU = bulan pada nomor NPD (.../P2/4/2027 = bulan 4),
// LS = tanggal pengajuan. PPTK hanya menerima ringkasan; VERIFIKATOR/BENDAHARA/PIMPINAN/SUPER_ADMIN menerima rincian.
function hitungAnggaran() {
    const real = realisasiPagu || { ringkasan: true, totalCair: 0 };
    const totalCair = Number(real.totalCair) || 0;
    const paguTh = Number(CONFIG.PAGU_TAHUNAN) || 0;
    const sisaTh = paguTh - totalCair;
    const persenSerap = paguTh > 0 ? Math.min(100, Math.max(0, (totalCair / paguTh) * 100)) : 0;

    const set = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    set('sisaTahunanVal', formatRupiah(sisaTh));
    set('paguTahunanInfo', 'dari pagu ' + formatRupiah(paguTh));
    set('persenSerapanTahunan', persenSerap.toFixed(1) + '%');
    const bar = document.getElementById('barSerapanTahunan');
    if (bar) {
        bar.style.width = persenSerap.toFixed(1) + '%';
        bar.className = 'h-full transition-all duration-500 ' + (sisaTh < 0 ? 'bg-red-500' : (persenSerap >= 85 ? 'bg-amber-500' : 'bg-sipd-emerald'));
    }
    set('totalCairVal', formatRupiah(totalCair));
    set('labelTahunAnggaran', String(CONFIG.TAHUN_ANGGARAN));

    const ringkas = !!real.ringkasan || sesiAktif.role === 'PPTK';
    const btnToggle = document.getElementById('btnToggleTriwulan');
    if (btnToggle) btnToggle.style.display = ringkas ? 'none' : '';
    const wrapTw = document.getElementById('wrapKartuTriwulan');
    if (ringkas && wrapTw) wrapTw.classList.add('hidden');

    if (!ringkas) {
        const paguTw = CONFIG.PAGU_TW || [0, 0, 0, 0];
        const wadah = document.getElementById('kartuTriwulan');
        if (wadah) {
            wadah.innerHTML = TW_NAMA.map((nama, i) => {
                const pagu = Number(paguTw[i]) || 0, cair = Number((real.cair || [])[i]) || 0, proses = Number((real.proses || [])[i]) || 0;
                const sisa = pagu - cair, persen = pagu > 0 ? Math.min(100, cair / pagu * 100) : 0;
                const warnaBar = sisa < 0 ? 'bg-red-500' : (persen >= 85 ? 'bg-amber-500' : 'bg-sipd-emerald');
                return `<div class="bg-slate-50/70 rounded-lg border ${sisa < 0 ? 'border-red-300' : 'border-slate-200'} p-3">
                    <div class="flex justify-between items-baseline"><h4 class="text-[10px] font-bold uppercase tracking-wider text-slate-500">${nama}</h4><span class="text-[9px] text-slate-400">${TW_BULAN[i]}</span></div>
                    <div class="text-sm font-bold font-mono mt-1 ${sisa < 0 ? 'text-red-600' : 'text-sipd-slate'}">${formatRupiah(sisa)}</div>
                    <div class="text-[9px] text-slate-400">sisa dari ${formatRupiah(pagu)}</div>
                    <div class="h-1.5 bg-slate-200 rounded mt-1.5 overflow-hidden"><div class="h-full ${warnaBar}" style="width:${persen.toFixed(1)}%"></div></div>
                    <div class="flex justify-between text-[9px] mt-1 gap-1"><span class="text-slate-600">Cair ${formatRingkasRp(cair)}</span><span class="text-amber-600">Proses ${formatRingkasRp(proses)}</span></div>
                </div>`;
            }).join('');
        }
        let cat = 'Acuan Triwulan (asas kas): <b>GU Cair</b> memakai <b>Tanggal Cair PB</b> (GU Proses memakai bulan pada Nomor NPD); <b>LS Cair</b> memakai <b>Tanggal SP2D</b> (LS Proses memakai tanggal pengajuan). “Cair” = GU Selesai PB &amp; LS Cair SP2D; “Proses” = pengajuan berjalan (ditolak tidak dihitung).';
        if (real.tanpaPeriode) cat += ` <span class="text-amber-600">${real.tanpaPeriode} pengajuan tidak terhitung karena bulan tidak dapat dibaca.</span>`;
        if (real.luarTahun) cat += ` <span class="text-slate-500">${real.luarTahun} pengajuan di luar TA ${CONFIG.TAHUN_ANGGARAN} tidak dihitung.</span>`;
        const elCat = document.getElementById('infoPaguCatatan'); if (elCat) elCat.innerHTML = cat;

        const elWarn = document.getElementById('bannerPeringatanPagu');
        if (elWarn) {
            const parts = [];
            if (real.luarTahun) parts.push(`<b>${real.luarTahun} pengajuan</b> memiliki tanggal/tahun di luar <b>TA ${CONFIG.TAHUN_ANGGARAN}</b> sehingga belum mengurangi Pagu ${CONFIG.TAHUN_ANGGARAN} (edit Tanggal Pengajuan ke tahun ${CONFIG.TAHUN_ANGGARAN} agar masuk realisasi).`);
            if (real.tanpaPeriode) parts.push(`<b>${real.tanpaPeriode} pengajuan</b> bulannya tidak terbaca.`);
            if (parts.length) {
                elWarn.innerHTML = `<i class="fa-solid fa-triangle-exclamation text-amber-600 mt-0.5 shrink-0"></i><span>${parts.join(' ')}</span>`;
                elWarn.classList.remove('hidden');
            } else {
                elWarn.classList.add('hidden');
                elWarn.innerHTML = '';
            }
        }
    }

    renderGrafikDashboard();
}

function hitungSelisihPagu() {
    const th = Number(document.getElementById('inputPaguTahunan').value) || 0;
    let jml = 0; for (let i = 1; i <= 4; i++) jml += Number(document.getElementById('inputPaguTw' + i).value) || 0;
    const el = document.getElementById('infoSelisihPagu'); if (!el) return;
    const selisih = th - jml;
    el.innerHTML = `Jumlah 4 triwulan: <b>${formatRupiah(jml)}</b>` + (th > 0 ? (selisih === 0 ? ' <span class="text-emerald-600">(sama dengan pagu tahunan)</span>' : ` <span class="text-amber-600">(selisih ${formatRupiah(selisih)} dari pagu tahunan)</span>`) : '');
}

function bukaModalEditPagu() {
    document.getElementById('inputPaguTahunan').value = CONFIG.PAGU_TAHUNAN || '';
    for (let i = 0; i < 4; i++) document.getElementById('inputPaguTw' + (i + 1)).value = (CONFIG.PAGU_TW && CONFIG.PAGU_TW[i]) || '';
    hitungSelisihPagu();
    openModal('modalEditPagu');
}

function simpanPaguBaru() {
    const tahunan = Number(document.getElementById('inputPaguTahunan').value) || 0;
    const tw = [1, 2, 3, 4].map(i => Number(document.getElementById('inputPaguTw' + i).value) || 0);
    if (tahunan < 0 || tw.some(x => x < 0)) { showToast('Nominal tidak boleh minus!', 'warning'); return; }
    const btn = document.getElementById('btnSimpanPagu'); if (btn) { btn.disabled = true; btn.innerText = 'Menyimpan...'; }
    apiPost({ action: 'sync_pagu', tahunan, tw })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menyimpan pagu: ' + res.message, 'error'); return; }
            CONFIG.PAGU_TAHUNAN = tahunan; CONFIG.PAGU_TW = tw;
            hitungAnggaran(); closeModal('modalEditPagu'); showToast('Pagu tersimpan ke server.');
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerText = 'Simpan Pagu'; } });
}

// ---------- Hak akses di tampilan (penegakan sebenarnya ada di server / Code.gs) ----------
function bisaBuatSpj() { return sesiAktif.role === 'PPTK' || sesiAktif.role === 'SUPER_ADMIN'; }
// Tahap 1 & 2 (SPIP & Permendagri 77/2020):
// - Verifikasi SPJ: khusus VERIFIKATOR (PPK-SKPD)
// - Input No. & Tgl SPM: STAFF_PPK, BENDAHARA, SUPER_ADMIN (Opsi A)
// - Input No. & Tgl SP2D: BENDAHARA, STAFF_KEUANGAN, STAFF_PPK, SUPER_ADMIN
// - Koreksi Pajak LS & Kelola PB: BENDAHARA, SUPER_ADMIN
function bisaVerifikasi() { return sesiAktif.role === 'VERIFIKATOR'; }
function bisaInputSpm() { return ['STAFF_PPK', 'BENDAHARA', 'SUPER_ADMIN'].includes(sesiAktif.role); }
function bisaInputSp2d() { return ['BENDAHARA', 'STAFF_KEUANGAN', 'STAFF_PPK', 'SUPER_ADMIN'].includes(sesiAktif.role); }
function bisaKoreksiPajakLs() { return sesiAktif.role === 'BENDAHARA' || sesiAktif.role === 'SUPER_ADMIN'; }
function bisaLihatRekapLs() { return ['BENDAHARA', 'SUPER_ADMIN', 'VERIFIKATOR', 'STAFF_PPK', 'STAFF_KEUANGAN'].includes(sesiAktif.role); }
function bisaKelolaRekapLs() { return ['BENDAHARA', 'STAFF_PPK', 'STAFF_KEUANGAN', 'SUPER_ADMIN'].includes(sesiAktif.role); }
function bisaRekapPencairanLs() { return bisaKelolaRekapLs(); }
function bisaLihatPb() { return ['BENDAHARA', 'SUPER_ADMIN', 'VERIFIKATOR', 'PIMPINAN'].includes(sesiAktif.role); }
function bisaKelolaPb() { return sesiAktif.role === 'BENDAHARA' || sesiAktif.role === 'SUPER_ADMIN'; }
function bisaKelolaArsip() { return sesiAktif.role === 'STAFF_KEUANGAN' || sesiAktif.role === 'SUPER_ADMIN'; }
function bisaLihatArsip() { return ['STAFF_KEUANGAN', 'VERIFIKATOR', 'BENDAHARA', 'PIMPINAN', 'SUPER_ADMIN'].includes(sesiAktif.role); }
function bisaLihatDokSpm() { return ['STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA', 'STAFF_KEUANGAN', 'PIMPINAN', 'SUPER_ADMIN'].includes(sesiAktif.role); }
function bisaBukaMaster() { return ['SUPER_ADMIN', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA'].includes(sesiAktif.role); }
function bisaEditItem(item) {
    if (sesiAktif.role === 'SUPER_ADMIN') return true;
    return sesiAktif.role === 'PPTK' && String(item.pptk).trim() === String(sesiAktif.namaLengkap).trim() && (item.status === 'BELUM_DIPROSES' || item.status === 'REVISI' || item.status === 'SUDAH_REVISI');
}
function setJenisTampilan(jenis, subTabMaster) {
    if (sesiAktif.role === 'STAFF_PPK' && !['DPA', 'BAP', 'REKAP_LS', 'DOK_SPM', 'MASTER'].includes(jenis)) jenis = 'BAP';
    if (sesiAktif.role === 'STAFF_KEUANGAN' && !['DPA', 'ARSIP', 'REKAP_LS', 'DOK_SPM'].includes(jenis)) jenis = 'ARSIP';
    if (jenis === 'REKAP_LS' && !bisaLihatRekapLs()) {
        showToast('Menu Rekap Pencairan LS tidak tersedia untuk peran Anda.', 'warning');
        return;
    }
    if (jenis === 'ARSIP' && !bisaLihatArsip()) {
        showToast('Menu Arsip SPJ Clear tidak tersedia untuk peran Anda.', 'warning');
        return;
    }
    if (jenis === 'PB' && !bisaLihatPb()) {
        showToast('Menu Modul Pindahbuku & BKU tidak tersedia untuk peran Anda.', 'warning');
        return;
    }
    if (jenis === 'DOK_SPM' && !bisaLihatDokSpm()) {
        showToast('Menu Kelengkapan SPP/SPM tidak tersedia untuk peran Anda.', 'warning');
        return;
    }
    if (jenis === 'MASTER' && !bisaBukaMaster()) {
        showToast('Menu Pengaturan Master tidak tersedia untuk peran Anda.', 'warning');
        return;
    }
    tutupMobileSidebar();
    try { sessionStorage.setItem('sesi_menu_aktif', jenis); } catch (e) {}
    const modeBap = (jenis === 'BAP');
    const modeRekapLs = (jenis === 'REKAP_LS');
    const modeDokSpm = (jenis === 'DOK_SPM');
    const modeArsip = (jenis === 'ARSIP');
    const modePb = (jenis === 'PB');
    const modeDpa = (jenis === 'DPA');
    const modeMaster = (jenis === 'MASTER');

    // Auto-Lipat Sidebar Biru Cerah SIPD (68px) saat membuka Pengaturan Master Halaman Penuh
    if (window.innerWidth >= 768) {
        if (modeMaster) {
            setSidebarCollapsed(true, false);
        } else {
            let prefLipat = false;
            try { prefLipat = localStorage.getItem('erp_sidebar_collapsed') === '1'; } catch (e) {}
            setSidebarCollapsed(prefLipat, false);
        }
    }

    if (!modeBap && !modeRekapLs && !modeDokSpm && !modeArsip && !modePb && !modeDpa && !modeMaster) {
        filterJenis = jenis;
        filterStatus = 'ALL';
        const selSt = document.getElementById('selectStatusSpj'); if (selSt) selSt.value = 'ALL';
    }
    currentPage = 1;

    document.querySelectorAll('#appSidebar .menu-item').forEach(el => {
        el.classList.remove('active-menu');
    });
    const activeEl = document.getElementById('menu-' + jenis.toLowerCase());
    if (activeEl) activeEl.classList.add('active-menu');

    const crumbMap = {
        ALL: 'Monitoring › Dashboard Utama',
        DPA: 'Monitoring & DPA › Pohon Anggaran / DPA SIPD',
        GU: 'Penatausahaan SPJ › Data SPJ Ganti Uang (GU)',
        LS: 'Penatausahaan SPJ › Data SPJ Langsung (LS)',
        BAP: 'Penatausahaan SPJ › Modul BAP LS',
        DOK_SPM: 'Penatausahaan SPJ › Kelengkapan SPP / SPM',
        PB: 'Pencairan & Arsip › Pindahbuku & BKU',
        REKAP_LS: 'Pencairan & Arsip › Rekap Pencairan LS',
        ARSIP: 'Pencairan & Arsip › Arsip SPJ Clear',
        MASTER: 'Administrasi › Pengaturan Master Sistem (Paket 3B)'
    };
    const bc = document.getElementById('topbar-breadcrumb');
    if (bc) bc.textContent = crumbMap[jenis] || 'Monitoring › Dashboard Utama';

    const title = document.getElementById('page-title');
    const sub = document.getElementById('page-subtitle');
    const tbTitle = document.getElementById('tabel-judul-jenis');

    const vRekap = document.getElementById('viewRekapLs');
    if (vRekap) vRekap.classList.toggle('hidden', !modeRekapLs);
    const vArsip = document.getElementById('viewArsip');
    if (vArsip) vArsip.classList.toggle('hidden', !modeArsip);
    const vPb = document.getElementById('viewPb');
    if (vPb) vPb.classList.toggle('hidden', !modePb);
    const vDokSpm = document.getElementById('viewDokSpm');
    if (vDokSpm) vDokSpm.classList.toggle('hidden', !modeDokSpm);
    const vDpa = document.getElementById('viewDpa');
    if (vDpa) vDpa.classList.toggle('hidden', !modeDpa);
    const vMaster = document.getElementById('viewMaster');
    if (vMaster) vMaster.classList.toggle('hidden', !modeMaster);

    if (modeDpa) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        if (title) title.innerText = 'Pohon Anggaran / DPA SIPD';
        if (sub) sub.innerText = 'Hirarki 3 Tingkat (Program → Kegiatan → Sub Kegiatan), serapan riil, dan kendali Sisa Pagu TA ' + String(CONFIG.TAHUN_ANGGARAN || '2027');
        if (typeof DPA_SIPD !== 'undefined') DPA_SIPD.render();
        return;
    }

    if (modeMaster) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
        if (title) title.innerText = isAdmin ? 'Pengaturan Master Sistem' : 'Data Master Sistem';
        if (sub) sub.innerText = isAdmin
            ? 'Pusat pengaturan 8 sub-menu Paket 3B: Pegawai/Akun, Sub Kegiatan SIPD, Pagu & Aturan Sisdur 2027, Pejabat/DPA/SPD, Mitra, Log & Kesehatan DB'
            : 'Pengelolaan data master sesuai kewenangan peran Anda';
        siapkanHalamanMaster_(subTabMaster);
        return;
    }

    if (modeRekapLs) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        if (title) title.innerText = 'Rekap Pencairan LS';
        if (sub) sub.innerText = 'Monitoring SPM UM, SPM Termin, potongan pajak, dan nilai bersih kontrak LS disetujui';
        if (typeof REKAP_LS !== 'undefined') REKAP_LS.render();
        return;
    }

    if (modeArsip) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        if (title) title.innerText = 'Arsip SPJ Clear';
        if (sub) sub.innerText = 'Pengunduhan berkas final & ordner untuk SPJ Clear (GU/LS Bendahara Selesai PB & LS Pihak Ketiga Cair SP2D)';
        if (typeof ARSIP_SPJ !== 'undefined') ARSIP_SPJ.render();
        return;
    }

    if (modePb) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        if (title) title.innerText = 'Modul Pindahbuku & BKU';
        if (sub) sub.innerText = 'Surat Pemindahbukuan Dana, Lembar Verifikasi, BKU, Rekap Kwitansi & Pajak GU';
        if (typeof PB !== 'undefined') PB.bukaHalaman();
        return;
    }

    if (modeDokSpm) {
        const vSpj = document.getElementById('viewSpj'); if (vSpj) vSpj.classList.add('hidden');
        const vBap = document.getElementById('viewBap'); if (vBap) vBap.classList.add('hidden');
        const hAksi = document.getElementById('headerAksiSpj'); if (hAksi) hAksi.classList.add('hidden');
        if (title) title.innerText = 'Kelengkapan SPP / SPM Luar SIPD';
        if (sub) sub.innerText = 'Cetak A4 instan SPTJM SPP, SKPPD, Checklist Berkas (18 Varian) & Rekapitulasi SPM';
        if (typeof DOK_SPM !== 'undefined') DOK_SPM.bukaHalaman();
        return;
    }

    BAP.tampilkanTab(modeBap);              // BAP: tampilkan panel BAP, sembunyikan dashboard/tabel SPJ (tanpa reload halaman)
    if (modeBap) {
        if (title) title.innerText = 'Modul BAP LS';
        if (sub) sub.innerText = 'Input, edit, riwayat, dan cetak dokumen PDF A4 Berita Acara Pembayaran LS';
        return;
    }

    // Tampilkan panel sesuai mode (ALL vs GU vs LS)
    const pSemua = document.getElementById('panelDashboardSemua');
    const pGu = document.getElementById('panelModeGu');
    const pLs = document.getElementById('panelModeLs');
    if (pSemua) pSemua.classList.toggle('hidden', jenis !== 'ALL');
    if (pGu) pGu.classList.toggle('hidden', jenis !== 'GU');
    if (pLs) pLs.classList.toggle('hidden', jenis !== 'LS');

    // Tombol header & aksen tabel yang berbeda untuk GU dan LS
    const btnBuat = document.getElementById('btnHeaderBuatSpj');
    const lblBuat = document.getElementById('lblHeaderBuatSpj');
    const btnKeBap = document.getElementById('btnHeaderKeBap');
    const secTabel = document.getElementById('sectionTabelSpj');
    const headTabel = document.getElementById('spjTableHead');
    const thAksi = document.getElementById('th-aksi');
    const ikonTabel = document.getElementById('ikonTabelSpj');
    const thNpd = document.getElementById('th-npd-kontrak');
    const thUraian = document.getElementById('th-uraian');
    const inpCari = document.getElementById('inputSearchSpj');

    if (btnKeBap) {
        btnKeBap.classList.toggle('hidden', jenis !== 'LS');
        btnKeBap.classList.toggle('flex', jenis === 'LS');
    }

    if (jenis === 'ALL') {
        if (title) title.innerText = 'Dashboard Utama';
        if (sub) sub.innerText = 'Ringkasan pagu, total berkas pencairan GU & LS, serta antrean verifikasi';
        if (tbTitle) tbTitle.innerText = 'GU & LS';
        if (lblBuat) lblBuat.innerText = 'Buat SPJ Baru';
        if (btnBuat) btnBuat.className = 'btn-buat-spj px-4 py-2 bg-sipd-blue hover:bg-sipd-blueMid border border-transparent rounded-lg text-xs font-bold text-white shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap';
        if (secTabel) secTabel.className = 'bg-white rounded-lg shadow-sm border border-slate-200 p-4 relative z-0 transition-colors';
        if (headTabel) headTabel.className = 'bg-blue-50/90 text-sipd-blueMid font-bold uppercase tracking-wider text-[10px] sticky top-0 z-20 shadow-sm border-b border-blue-200';
        if (thAksi) thAksi.className = 'py-3.5 px-4 border-b border-blue-200 text-center sticky right-0 bg-blue-50/95 shadow-[-4px_0_10px_rgba(0,0,0,0.02)] z-20 border-l border-blue-200';
        if (ikonTabel) ikonTabel.className = 'fa-solid fa-list-check text-sipd-emerald me-2';
        if (thNpd) thNpd.innerText = 'No. NPD / Kontrak';
        if (thUraian) thUraian.innerText = 'Nama Pekerjaan / Uraian';
        if (inpCari) inpCari.placeholder = 'Cari NPD, Kontrak, Kegiatan, CV...';
    } else if (jenis === 'GU') {
        if (title) title.innerText = 'Data SPJ Ganti Uang (GU)';
        if (sub) sub.innerText = 'Daftar pengajuan GU berbasis Nomor NPD hingga tahap Transfer PB';
        if (tbTitle) tbTitle.innerText = 'Ganti Uang (GU)';
        if (lblBuat) lblBuat.innerText = 'Buat SPJ GU';
        if (btnBuat) btnBuat.className = 'btn-buat-spj px-4 py-2 bg-indigo-600 hover:bg-indigo-700 border border-transparent rounded text-xs font-bold text-white shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap';
        if (secTabel) secTabel.className = 'bg-white rounded-lg shadow-sm border border-indigo-200 border-t-4 border-t-indigo-600 p-4 relative z-0 transition-colors';
        if (headTabel) headTabel.className = 'bg-indigo-50 text-indigo-900 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-20 shadow-sm border-b border-indigo-200';
        if (thAksi) thAksi.className = 'py-3.5 px-4 border-b border-indigo-200 text-center sticky right-0 bg-indigo-50 shadow-[-4px_0_10px_rgba(0,0,0,0.02)] z-20 border-l border-indigo-200';
        if (ikonTabel) ikonTabel.className = 'fa-solid fa-file-invoice-dollar text-indigo-600 me-2';
        if (thNpd) thNpd.innerText = 'Nomor NPD';
        if (thUraian) thUraian.innerText = 'Uraian SPJ';
        if (inpCari) inpCari.placeholder = 'Cari Nomor NPD, Kegiatan, Uraian GU...';
    } else if (jenis === 'LS') {
        if (title) title.innerText = 'Data SPJ Langsung (LS)';
        if (sub) sub.innerText = 'Daftar pengajuan LS (BAP >50 Jt & Non-BAP ≤50 Jt) hingga tahap Proses SPM & Cair SP2D';
        if (tbTitle) tbTitle.innerText = 'Langsung (LS)';
        if (lblBuat) lblBuat.innerText = 'Buat SPJ LS';
        if (btnBuat) btnBuat.className = 'btn-buat-spj px-4 py-2 bg-purple-600 hover:bg-purple-700 border border-transparent rounded text-xs font-bold text-white shadow-sm transition-colors flex items-center gap-2 whitespace-nowrap';
        if (secTabel) secTabel.className = 'bg-white rounded-lg shadow-sm border border-purple-200 border-t-4 border-t-purple-600 p-4 relative z-0 transition-colors';
        if (headTabel) headTabel.className = 'bg-purple-50 text-purple-900 font-bold uppercase tracking-wider text-[10px] sticky top-0 z-20 shadow-sm border-b border-purple-200';
        if (thAksi) thAksi.className = 'py-3.5 px-4 border-b border-purple-200 text-center sticky right-0 bg-purple-50 shadow-[-4px_0_10px_rgba(0,0,0,0.02)] z-20 border-l border-purple-200';
        if (ikonTabel) ikonTabel.className = 'fa-solid fa-file-signature text-purple-600 me-2';
        if (thNpd) thNpd.innerText = 'No. Kontrak / SPK';
        if (thUraian) thUraian.innerText = 'Nama Pekerjaan';
        if (inpCari) inpCari.placeholder = 'Cari No. Kontrak, Penyedia/CV, Pekerjaan...';
    }

    // Re-apply hak akses tombol Buat SPJ (karena className berubah di atas)
    if (btnBuat) btnBuat.style.display = bisaBuatSpj() ? '' : 'none';

    const thCv = document.getElementById('th-cv');
    if (thCv) thCv.style.display = (jenis === 'GU') ? 'none' : 'table-cell';

    renderTabelSpj();
}

function validasiDaftarEmail(raw, maks = 5) {
    const teks = String(raw || '').trim();
    if (!teks) return { ok: true, teks: '' };
    const arr = teks.split(/[,;\n]+/).map(x => x.trim()).filter(Boolean);
    if (arr.length > maks) return { ok: false, pesan: `Maksimal ${maks} alamat email.` };
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    const unik = [], seen = {};
    for (const em of arr) {
        if (!re.test(em)) return { ok: false, pesan: `Format email tidak valid: ${em}` };
        const k = em.toLowerCase();
        if (!seen[k]) { seen[k] = true; unik.push(em); }
    }
    return { ok: true, teks: unik.join(', ') };
}

function escapeHtml(s) {
    return String(s === null || s === undefined ? '' : s)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Isi <select>; kalau nilainya belum ada di daftar opsi, opsinya ditambahkan dulu
function setSelectValue(el, val) {
    if (!el) return;
    val = String(val === null || val === undefined ? '' : val);
    if (val && !Array.from(el.options).some(o => o.value === val)) {
        el.insertAdjacentHTML('beforeend', `<option value="${escapeHtml(val)}">${escapeHtml(val)}</option>`);
    }
    el.value = val;
}

function openModal(id) { 
    if(id === 'modalNewSpj' && !isEditMode) { 
        document.getElementById('formNewSpj').reset();
        const selJenis = document.getElementById('inputJenisSurat');
        if (selJenis) {
            selJenis.style.pointerEvents = 'auto';
            selJenis.tabIndex = 0;
            selJenis.classList.remove('bg-slate-100');
            if (window._defaultJenisSpjBaru && (window._defaultJenisSpjBaru === 'GU' || window._defaultJenisSpjBaru === 'LS')) {
                selJenis.value = window._defaultJenisSpjBaru;
            }
        }
        const tglEl = document.getElementById('inputTanggal');
        if (tglEl && !tglEl.value) {
            const d = new Date();
            tglEl.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
        }
        const kodeBapInit = window._defaultKodeBapBaru || '';
        window._defaultJenisSpjBaru = '';
        window._defaultKodeBapBaru = '';
        ubahLabelNpdKontrak(); kunciPptkLogin();
        if (kodeBapInit && selJenis && selJenis.value === 'LS') {
            const selBap = document.getElementById('inputPilihBap');
            if (selBap) {
                selBap.value = kodeBapInit;
                if (typeof autoFillDariBap === 'function') autoFillDariBap();
            }
            const dataBap = (window.DATABASE_KONTRAK || []).find(k => String(k.kodeSpj) === String(kodeBapInit));
            if (dataBap && dataBap.pptk && sesiAktif.role !== 'PPTK') {
                setSelectValue(document.getElementById('inputPptk'), dataBap.pptk);
            }
        }
        if (typeof autoFillKontakPptk === 'function') autoFillKontakPptk();
        const existingSukses = document.getElementById('pesanSuksesDiv'); if(existingSukses) existingSukses.remove();
        document.getElementById('formNewSpj').classList.remove('hidden'); document.getElementById('btnSubmitNew').innerText = "Lanjut ke Form Upload"; 
    }
    document.getElementById(id).classList.remove('hidden'); 
}

function bisaKelolaMasterPenyedia() {
    return ['SUPER_ADMIN', 'STAFF_PPK', 'VERIFIKATOR', 'BENDAHARA'].includes(sesiAktif.role);
}

let filterAkunMaster = 'ALL_AKTIF';
let filterRefMaster = 'ALL';
let tabMasterAktif = '';

function toggleFormMaster(idWrap, paksaBuka) {
    const el = document.getElementById(idWrap);
    if (!el) return;
    if (paksaBuka === true) el.classList.remove('hidden');
    else if (paksaBuka === false) el.classList.add('hidden');
    else el.classList.toggle('hidden');
    if (!el.classList.contains('hidden')) {
        el.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
}

function perbaruiBadgeMaster3B() {
    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
    const ak = Array.isArray(window.DATABASE_AKUN) ? window.DATABASE_AKUN : [];
    const refDet = Array.isArray(window.DATABASE_REFERENSI_DETAIL) && window.DATABASE_REFERENSI_DETAIL.length
        ? window.DATABASE_REFERENSI_DETAIL : daftarReferensiFlat();
    const pen = Array.isArray(window.DATABASE_PENYEDIA) ? window.DATABASE_PENYEDIA : [];
    const pbPen = Array.isArray(window.DATABASE_PB_PENERIMA) ? window.DATABASE_PB_PENERIMA.filter(p => String(p.status || 'AKTIF').toUpperCase() !== 'NONAKTIF') : [];
    setT('m3bCntAkun', ak.length);
    setT('m3bCntRef', refDet.length);
    setT('m3bCntPen', pen.length);
    if (pbPen.length > 0) setT('m3bCntPbPen', pbPen.length);
}

function siapkanHalamanMaster_(tabAwal) {
    const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
    const isPbMgr = bisaKelolaPb();
    const isBapMgr = sesiAktif.role === 'STAFF_PPK' || isAdmin;
    const isPejabatMgr = isAdmin || isPbMgr || isBapMgr;

    const dd = document.getElementById('profileDropdown'); if (dd) dd.classList.add('hidden');

    document.querySelectorAll('#viewMaster .admin-only-tab').forEach(el => el.classList.toggle('hidden', !isAdmin));
    document.querySelectorAll('#viewMaster .pb-mgr-tab').forEach(el => el.classList.toggle('hidden', !isPbMgr));
    document.querySelectorAll('#viewMaster .pejabat-tab').forEach(el => el.classList.toggle('hidden', !isPejabatMgr));

    // Atur kartu 1-Pintu di sub-menu Pejabat sesuai role
    const cPb = document.getElementById('cardPejabatPb');
    const cBap = document.getElementById('cardPejabatBap');
    if (cPb) cPb.classList.toggle('hidden', !isPbMgr);
    if (cBap) cBap.classList.toggle('hidden', !isBapMgr);

    perbaruiBadgeMaster3B();

    let t = tabAwal || '';
    if (!t) {
        try { t = sessionStorage.getItem('sesi_master_subtab') || ''; } catch (e) {}
    }
    if (t === 'pptk') t = 'akun';
    if (t === 'pb_config') t = 'pejabat';
    const defTab = isAdmin ? (t || 'akun') : (t || 'penyedia');
    switchTabAdmin(defTab);
}

function bukaModalSuperAdmin(tabAwal) {
    if (!bisaBukaMaster()) {
        showToast('Anda tidak memiliki hak membuka Pengaturan Master.', 'warning');
        return;
    }
    setJenisTampilan('MASTER', tabAwal);
}
window.bukaPanelAdmin = bukaModalSuperAdmin;

function switchTabAdmin(tabName) {
    if (tabName === 'pptk') tabName = 'akun';
    if (tabName === 'pb_config') tabName = 'pejabat';

    const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
    const isPbMgr = bisaKelolaPb();
    const isBapMgr = sesiAktif.role === 'STAFF_PPK' || isAdmin;
    const allowed = ['penyedia'];
    if (isPbMgr) allowed.push('pejabat', 'pb_penerima');
    if (isBapMgr && !allowed.includes('pejabat')) allowed.push('pejabat');
    if (isAdmin) allowed.push('akun', 'referensi', 'sisdur', 'log', 'kesehatan');
    if (!allowed.includes(tabName)) tabName = isAdmin ? 'akun' : 'penyedia';

    tabMasterAktif = tabName;
    try { sessionStorage.setItem('sesi_master_subtab', tabName); } catch (e) {}

    document.querySelectorAll('#viewMaster .admin-tab-content').forEach(el => {
        el.classList.add('hidden'); el.classList.remove('flex');
    });
    document.querySelectorAll('#viewMaster .admin-tab-btn').forEach(el => {
        el.classList.remove('bg-sipd-blue', 'text-white', 'font-bold', 'shadow-sm');
        el.classList.add('text-slate-600', 'hover:bg-blue-50/70', 'font-semibold');
        const cnt = el.querySelector('.m3b-cnt');
        if (cnt) { cnt.classList.remove('bg-white/25', 'text-white'); }
    });

    const activeTab = document.getElementById(`tab-content-${tabName}`);
    const activeBtn = document.getElementById(`tab-btn-${tabName}`);
    if (activeTab) { activeTab.classList.remove('hidden'); activeTab.classList.add('flex'); }
    if (activeBtn) {
        activeBtn.classList.remove('text-slate-600', 'hover:bg-blue-50/70', 'font-semibold');
        activeBtn.classList.add('bg-sipd-blue', 'text-white', 'font-bold', 'shadow-sm');
        const cnt = activeBtn.querySelector('.m3b-cnt');
        if (cnt) { cnt.classList.add('bg-white/25', 'text-white'); }
    }

    const labelSub = {
        akun: 'Akun & PPTK Terpadu',
        referensi: 'Program & Sub Kegiatan SIPD',
        sisdur: 'Pagu & Aturan Sisdur TA 2027',
        pejabat: 'Pejabat, Kop Dinas, DPA & SPD (1 Pintu)',
        penyedia: 'Master Penyedia / CV',
        pb_penerima: 'Master Penerima PB',
        log: 'Log Aktivitas Sistem',
        kesehatan: 'Backup & Kesehatan Database'
    };
    const bc = document.getElementById('topbar-breadcrumb');
    if (bc) bc.textContent = 'Administrasi › Pengaturan Master › ' + (labelSub[tabName] || tabName);

    if (tabName === 'akun') renderTabelAkunAdmin();
    else if (tabName === 'referensi') renderTabelReferensiAdmin();
    else if (tabName === 'sisdur') isiFormSisdur();
    else if (tabName === 'penyedia') renderTabelPenyediaAdmin();
    else if (tabName === 'log') muatLogSistemAdmin();
    else if (tabName === 'kesehatan') muatKesehatanSistem(false);
    else if (tabName === 'pejabat') {
        if (typeof BAP !== 'undefined' && typeof BAP.isiFormMasterBap === 'function') BAP.isiFormMasterBap();
        if (isPbMgr && typeof PB !== 'undefined') PB.pastikanDimuat().then(() => { PB.isiFormConfigPb(); });
    } else if (tabName === 'pb_penerima' && typeof PB !== 'undefined') {
        PB.pastikanDimuat().then(() => { PB.renderMasterPenerima(); });
    }
}

// ============================================================================
// SUB-MENU 1: AKUN & PPTK TERPADU
// ============================================================================
function setFilterAkunMaster(f) {
    filterAkunMaster = f || 'ALL_AKTIF';
    document.querySelectorAll('.fakun-btn').forEach(b => {
        const on = b.getAttribute('data-fakun') === filterAkunMaster;
        b.className = 'fakun-btn px-2.5 py-1 rounded-md text-[11px] transition-colors '
            + (on ? 'font-bold bg-sipd-blue text-white shadow-sm' : 'font-semibold bg-white border border-slate-300 text-slate-600 hover:bg-blue-50');
    });
    renderTabelAkunAdmin();
}

function infoPasswordAkun(akun) {
    if (!akun.username) return '<span class="text-slate-400 text-[10px]">-</span>';
    const peta = { HASH: ['bg-emerald-50 text-emerald-700 border-emerald-200', 'Hash Aman ✓'], TEKS_BIASA: ['bg-red-50 text-red-700 border-red-200', 'Teks biasa ⚠'], KOSONG: ['bg-slate-100 text-slate-600 border-slate-200', 'Belum ada'] };
    const f = peta[akun.passwordFormat] || peta.KOSONG;
    let html = `<span class="px-1.5 py-0.5 ${f[0]} border rounded text-[9px] font-bold">${f[1]}</span>`;
    if (akun.passwordDefault) html += ` <span class="px-1.5 py-0.5 bg-red-600 text-white rounded text-[9px] font-bold">Default</span>`;
    return html;
}

function badgeStatusAkun(status) {
    return String(status || 'AKTIF').toUpperCase() === 'NONAKTIF'
        ? '<span class="px-2 py-0.5 bg-red-50 text-red-700 border border-red-200 rounded-full text-[9px] font-bold">NONAKTIF</span>'
        : '<span class="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-full text-[9px] font-bold">● AKTIF</span>';
}

function renderTabelAkunAdmin() {
    const tbody = document.getElementById('tabelAkunBody');
    if (!tbody) return;
    perbaruiBadgeMaster3B();
    const q = (document.getElementById('cariMasterAkun') ? document.getElementById('cariMasterAkun').value : '').trim().toLowerCase();
    const semua = window.DATABASE_AKUN || [];

    const rows = [];
    semua.forEach((akun, index) => {
        const nonaktif = String(akun.status || 'AKTIF').toUpperCase() === 'NONAKTIF';
        if (filterAkunMaster === 'ALL_AKTIF' && nonaktif) return;
        if (filterAkunMaster === 'NONAKTIF' && !nonaktif) return;
        if (filterAkunMaster === 'PPTK' && (nonaktif || akun.role !== 'PPTK')) return;
        if (filterAkunMaster === 'VERIF' && (nonaktif || akun.role !== 'VERIFIKATOR')) return;
        if (filterAkunMaster === 'KEU' && (nonaktif || !String(akun.unitKerja || '').toLowerCase().includes('keuangan'))) return;

        if (q) {
            const hay = `${akun.namaLengkap} ${akun.username} ${akun.nip} ${akun.role} ${akun.unitKerja} ${akun.jabatan || ''} ${akun.pangkatGol || ''} ${akun.wa || ''} ${akun.email || ''}`.toLowerCase();
            if (!hay.includes(q)) return;
        }

        const nama = escapeHtml(akun.namaLengkap);
        const rowDim = nonaktif ? 'bg-slate-50 opacity-70' : 'hover:bg-blue-50/30';
        const subJab = [akun.jabatan, akun.pangkatGol].filter(Boolean).map(escapeHtml).join(' · ');
        const unitBadge = akun.unitKerja ? `<span class="text-[10px] text-slate-500">${escapeHtml(akun.unitKerja)}</span>` : '';
        const warna = {
            SUPER_ADMIN: 'bg-amber-50 text-amber-800 border-amber-300',
            PPTK: 'bg-blue-50 text-blue-700 border-blue-200',
            STAFF_PPK: 'bg-purple-50 text-purple-700 border-purple-200',
            VERIFIKATOR: 'bg-emerald-50 text-emerald-700 border-emerald-200',
            BENDAHARA: 'bg-teal-50 text-teal-700 border-teal-200',
            STAFF_KEUANGAN: 'bg-sky-50 text-sky-700 border-sky-200',
            PIMPINAN: 'bg-slate-100 text-slate-800 border-slate-300'
        }[akun.role] || 'bg-slate-100 text-slate-700 border-slate-200';
        const roleBadge = `<span class="px-2 py-0.5 ${warna} text-[9.5px] font-extrabold rounded border">${escapeHtml(akun.role)}</span>`;
        const tautanBadge = akun.akunTerkait
            ? `<div class="text-[9.5px] text-amber-700 font-bold mt-1"><i class="fa-solid fa-repeat me-1"></i>Tautan: ${escapeHtml(akun.akunTerkait)}</div>`
            : '';
        const kontakHtml = [akun.wa ? `<i class="fa-brands fa-whatsapp text-emerald-600 me-1"></i>${escapeHtml(akun.wa)}` : '', akun.email ? `<i class="fa-regular fa-envelope text-blue-500 me-1"></i>${escapeHtml(akun.email)}` : ''].filter(Boolean).join('<br>');

        const btnToggle = nonaktif
            ? `<button type="button" onclick="toggleStatusAkun(${index})" title="Aktifkan kembali akun" class="px-2 py-1 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[10px] font-bold hover:bg-emerald-100"><i class="fa-solid fa-power-off"></i></button>`
            : `<button type="button" onclick="toggleStatusAkun(${index})" title="Nonaktifkan pegawai mutasi/pensiun" class="px-2 py-1 bg-slate-100 text-slate-600 border border-slate-300 rounded text-[10px] font-bold hover:bg-red-50 hover:text-red-600 hover:border-red-200"><i class="fa-solid fa-power-off"></i></button>`;
        const tombolUji = akun.username ? `<button type="button" onclick="bukaUjiPassword(${index})" title="Uji kecocokan password" class="px-2 py-1 bg-sky-50 text-sky-700 border border-sky-200 rounded text-[10px] font-bold hover:bg-sky-100"><i class="fa-solid fa-key"></i></button>` : '';
        const tombolBukaKunci = (akun.username && !nonaktif) ? `<button type="button" onclick="bukaKunciLoginAkun(${index})" title="Buka kunci login (reset jeda 15 mnt)" class="px-2 py-1 bg-teal-50 text-teal-700 border border-teal-200 rounded text-[10px] font-bold hover:bg-teal-100"><i class="fa-solid fa-unlock"></i></button>` : '';
        const tombolCabut = (akun.username && !nonaktif && akun.username.toLowerCase() !== String(sesiAktif.username || '').toLowerCase()) ? `<button type="button" onclick="cabutSesiAkun(${index})" title="Cabut sesi aktif paksa" class="px-2 py-1 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[10px] font-bold hover:bg-purple-100"><i class="fa-solid fa-right-from-bracket"></i></button>` : '';

        rows.push(`<tr class="${rowDim} transition-colors">
            <td class="p-3 align-top">
                <div class="font-bold text-slate-800">${nama}</div>
                ${subJab ? `<div class="text-[10px] text-slate-500 mt-0.5">${subJab}</div>` : ''}
                ${unitBadge ? `<div class="mt-0.5">${unitBadge}</div>` : ''}
            </td>
            <td class="p-3 align-top whitespace-nowrap">
                <div class="font-mono font-bold text-sipd-blueMid">${escapeHtml(akun.username || '(belum ada)')}</div>
                <div class="font-mono text-[10px] text-slate-400 mt-0.5">${akun.nip ? 'NIP ' + escapeHtml(akun.nip) : '-'}</div>
                <div class="mt-1">${badgeStatusAkun(akun.status)}</div>
            </td>
            <td class="p-3 align-top whitespace-nowrap">${roleBadge}${tautanBadge}</td>
            <td class="p-3 align-top">
                <div>${infoPasswordAkun(akun)}</div>
                ${kontakHtml ? `<div class="text-[10px] text-slate-600 mt-1 leading-snug">${kontakHtml}</div>` : ''}
            </td>
            <td class="p-3 text-center align-top whitespace-nowrap">
                <div class="inline-flex flex-wrap justify-center gap-1">
                    <button type="button" onclick="editDataAkun(${index})" title="Edit akun" class="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[10px] font-bold hover:bg-amber-100"><i class="fa-solid fa-pen"></i></button>
                    ${tombolUji}${tombolBukaKunci}${tombolCabut}${btnToggle}
                    <button type="button" onclick="hapusDataAkun(${index})" title="Hapus permanen" class="px-2 py-1 bg-red-50 text-red-600 border border-red-200 rounded text-[10px] font-bold hover:bg-red-100"><i class="fa-solid fa-trash"></i></button>
                </div>
            </td>
        </tr>`);
    });

    tbody.innerHTML = rows.length ? rows.join('') : '<tr><td colspan="5" class="text-center py-8 text-slate-400 font-medium">Tidak ada akun yang cocok dengan filter saat ini.</td></tr>';
    isiDropdownPptkUtama();
}

function kirimAkunKeServer(payload, pesanSukses, btnId, pesanBusy) {
    const btn = typeof btnId === 'string' ? document.getElementById(btnId) : btnId;
    const asli = btn ? btn.innerHTML : '';
    const pakaiOverlay = !btn;
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Menyimpan...';
    } else {
        setBusyOverlay(true, pesanBusy || 'Memproses perubahan akun...');
    }
    return apiPost(payload)
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal: ' + res.message, 'error'); return false; }
            return tarikDataDariServer().then(() => { renderTabelAkunAdmin(); showToast(pesanSukses); return true; });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); return false; })
        .finally(() => {
            if (btn) { btn.disabled = false; btn.innerHTML = asli; }
            if (pakaiOverlay) setBusyOverlay(false);
        });
}

function simpanDataAkun() {
    const nama = document.getElementById('akunNama').value.trim();
    const user = document.getElementById('akunUsername').value.trim().toLowerCase();
    const pass = document.getElementById('akunPassword').value;
    const role = document.getElementById('akunRole').value;
    const nip = document.getElementById('akunNip') ? document.getElementById('akunNip').value.trim() : '';
    const jabatan = document.getElementById('akunJabatan') ? document.getElementById('akunJabatan').value.trim() : '';
    const pangkatGol = document.getElementById('akunPangkat') ? document.getElementById('akunPangkat').value.trim() : '';
    const statusKepegawaian = document.getElementById('akunStatPeg') ? document.getElementById('akunStatPeg').value : '';
    const status = document.getElementById('akunStatus') ? document.getElementById('akunStatus').value : 'AKTIF';
    const unitKerja = document.getElementById('akunUnit') ? document.getElementById('akunUnit').value : '';
    const email = document.getElementById('akunEmail') ? document.getElementById('akunEmail').value.trim() : '';
    const wa = document.getElementById('akunWa') ? document.getElementById('akunWa').value.trim() : '';
    const akunTerkait = document.getElementById('akunTerkait') ? document.getElementById('akunTerkait').value.trim().toLowerCase() : '';
    const lama = editIndexAkun > -1 ? window.DATABASE_AKUN[editIndexAkun] : null;
    if (!nama || !user) { showToast('Nama dan username wajib diisi!', 'warning'); return; }
    if (!lama && pass.length < 8) { showToast('Password akun baru minimal 8 karakter.', 'warning'); return; }
    if (pass && pass.length < 8) { showToast('Password minimal 8 karakter.', 'warning'); return; }
    kirimAkunKeServer({
        action: 'akun_simpan', namaLama: lama ? lama.namaLengkap : '', namaLengkap: nama,
        username: user, password: pass, role, nip, jabatan, pangkatGol, statusKepegawaian,
        status, unitKerja, email, wa, akunTerkait
    }, 'Data akun tersimpan.', 'btnSimpanAkun').then(ok => {
        if (ok) { resetFormAkun(); toggleFormMaster('wrapFormAkun', false); }
    });
}

function editDataAkun(index) {
    editIndexAkun = index; const ak = window.DATABASE_AKUN[index]; if (!ak) return;
    document.getElementById('titleFormAkun').innerHTML = `<i class="fa-solid fa-pen text-amber-600 me-1"></i> Edit Akun: ${escapeHtml(ak.namaLengkap)}`;
    document.getElementById('akunNama').value = ak.namaLengkap || '';
    document.getElementById('akunUsername').value = ak.username || '';
    const pw = document.getElementById('akunPassword'); pw.value = ''; pw.placeholder = 'Kosongkan jika tidak diubah';
    document.getElementById('akunRole').value = ak.role || 'PPTK';
    if (document.getElementById('akunNip')) document.getElementById('akunNip').value = ak.nip || '';
    if (document.getElementById('akunJabatan')) document.getElementById('akunJabatan').value = ak.jabatan || '';
    if (document.getElementById('akunPangkat')) document.getElementById('akunPangkat').value = ak.pangkatGol || '';
    if (document.getElementById('akunStatPeg')) setSelectValue(document.getElementById('akunStatPeg'), ak.statusKepegawaian || '');
    if (document.getElementById('akunStatus')) document.getElementById('akunStatus').value = ak.status || 'AKTIF';
    if (document.getElementById('akunUnit')) setSelectValue(document.getElementById('akunUnit'), ak.unitKerja || '');
    if (document.getElementById('akunEmail')) document.getElementById('akunEmail').value = ak.email || '';
    if (document.getElementById('akunWa')) document.getElementById('akunWa').value = ak.wa || '';
    if (document.getElementById('akunTerkait')) document.getElementById('akunTerkait').value = ak.akunTerkait || '';
    toggleFormMaster('wrapFormAkun', true);
}

function resetFormAkun() {
    editIndexAkun = -1;
    const j = document.getElementById('titleFormAkun');
    if (j) j.innerHTML = '<i class="fa-solid fa-user-plus text-sipd-blue me-1"></i> Tambah Akun / PPTK Baru';
    ['akunNama', 'akunUsername', 'akunNip', 'akunJabatan', 'akunPangkat', 'akunEmail', 'akunWa', 'akunTerkait'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
    });
    const pw = document.getElementById('akunPassword'); if (pw) { pw.value = ''; pw.placeholder = 'Min. 8 karakter'; }
    if (document.getElementById('akunRole')) document.getElementById('akunRole').value = 'PPTK';
    if (document.getElementById('akunStatPeg')) document.getElementById('akunStatPeg').value = 'PNS';
    if (document.getElementById('akunStatus')) document.getElementById('akunStatus').value = 'AKTIF';
    if (document.getElementById('akunUnit')) document.getElementById('akunUnit').value = '';
}

async function toggleStatusAkun(index) {
    const ak = window.DATABASE_AKUN[index]; if (!ak) return;
    const akanAktif = String(ak.status || 'AKTIF').toUpperCase() === 'NONAKTIF';
    const ok = await tanyaKonfirmasi({
        judul: akanAktif ? 'Aktifkan Kembali Akun?' : 'Nonaktifkan Akun?',
        pesan: akanAktif
            ? `Akun "${ak.namaLengkap}" akan diaktifkan kembali dan dapat masuk ke sistem.`
            : `Akun "${ak.namaLengkap}" tidak dapat login lagi dan sesi aktifnya langsung dicabut.`,
        catatan: akanAktif ? '' : 'Seluruh riwayat SPJ & BAP milik pegawai ini tetap tersimpan utuh.',
        labelYa: akanAktif ? 'Aktifkan' : 'Nonaktifkan',
        tipe: akanAktif ? 'primary' : 'warning'
    });
    if (!ok) return;
    kirimAkunKeServer({ action: 'akun_toggle_status', namaLengkap: ak.namaLengkap }, akanAktif ? 'Akun diaktifkan kembali.' : 'Akun dinonaktifkan & sesi dicabut.', null, akanAktif ? 'Mengaktifkan akun...' : 'Menonaktifkan akun...');
}

async function cabutSesiAkun(index) {
    const ak = window.DATABASE_AKUN[index]; if (!ak || !ak.username) return;
    const ok = await tanyaKonfirmasi({
        judul: 'Keluarkan Paksa Sesi Aktif?',
        pesan: `Seluruh sesi aktif untuk "${ak.namaLengkap}" (${ak.username}) akan segera dicabut. User harus login ulang pada perangkat yang sedang terbuka.`,
        labelYa: 'Cabut Sesi',
        tipe: 'warning'
    });
    if (!ok) return;
    setBusyOverlay(true, 'Mencabut sesi aktif...', `Memutus sesi ${ak.username}...`);
    apiPost({ action: 'akun_cabut_sesi', username: ak.username })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal: ' + res.message, 'error'); return; }
            showToast('Sesi ' + ak.username + ' berhasil dicabut.', 'success');
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => setBusyOverlay(false));
}

async function bukaKunciLoginAkun(index) {
    const ak = window.DATABASE_AKUN[index]; if (!ak || !ak.username) return;
    const ok = await tanyaKonfirmasi({
        judul: 'Buka Kunci Login (Reset Jeda 15 Menit)?',
        pesan: `Hitung percobaan gagal login & OTP untuk "${ak.namaLengkap}" (${ak.username}) akan direset ke 0.`,
        catatan: 'Pengguna dapat langsung mencoba login kembali tanpa menunggu jeda 15 menit.',
        labelYa: 'Ya, Buka Kunci',
        tipe: 'info'
    });
    if (!ok) return;
    setBusyOverlay(true, 'Membuka kunci login...', `Mereset batas percobaan untuk ${ak.username}...`);
    apiPost({ action: 'akun_buka_kunci', username: ak.username }, { label: 'Membuka kunci login...' })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal: ' + res.message, 'error'); return; }
            showToast('Kunci login ' + ak.username + ' berhasil dibuka. User bisa langsung login kembali.', 'success', 4500);
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => setBusyOverlay(false));
}

async function hapusDataAkun(index) {
    const ak = window.DATABASE_AKUN[index]; if (!ak) return;
    const ok = await tanyaKonfirmasi({
        judul: 'Hapus Permanen Akun?',
        pesan: `Anda akan menghapus permanen akun "${ak.namaLengkap}".`,
        catatan: 'Tip: Bila pegawai hanya mutasi atau pensiun, sebaiknya gunakan tombol Nonaktifkan (ikon daya) agar arsip akun tetap tercatat.',
        labelYa: 'Ya, Hapus Permanen',
        tipe: 'danger'
    });
    if (ok) kirimAkunKeServer({ action: 'akun_hapus', namaLengkap: ak.namaLengkap }, 'Berhasil dihapus dari server.', null, 'Menghapus akun...');
}

// ============================================================================
// SUB-MENU 5: MASTER PENYEDIA / CV
// ============================================================================
let editPelaksanaLama = '';

function hitungPakaiPenyediaLokal(namaCv) {
    const key = String(namaCv || '').trim().toUpperCase();
    if (!key) return { bap: 0, spj: 0 };
    const bap = (window.DATABASE_KONTRAK || []).filter(k => String(k.pelaksana || '').trim().toUpperCase() === key).length;
    const spj = (spjData || []).filter(s => String(s.namaCv || '').trim().toUpperCase() === key).length;
    return { bap, spj };
}

function renderTabelPenyediaAdmin() {
    const tbody = document.getElementById('tabelPenyediaBody');
    if (!tbody) return;
    perbaruiBadgeMaster3B();
    const q = (document.getElementById('cariMasterPenyedia') ? document.getElementById('cariMasterPenyedia').value : '').trim().toLowerCase();
    const semua = [...(window.DATABASE_PENYEDIA || [])].sort((a, b) => String(a.pelaksana || '').localeCompare(String(b.pelaksana || ''), 'id'));
    const countEl = document.getElementById('countMasterPenyedia');
    if (countEl) countEl.textContent = `${semua.length} Penyedia`;

    const tampil = semua.filter(c => {
        if (!q) return true;
        return `${c.pelaksana} ${c.direktur} ${c.jabatan} ${c.npwp} ${c.alamat} ${c.bank} ${c.noRek} ${c.aktaNo}`.toLowerCase().includes(q);
    });

    if (tampil.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-slate-400 font-medium">${q ? 'Tidak ada penyedia yang cocok dengan pencarian.' : 'Belum ada data penyedia.'}</td></tr>`;
        return;
    }

    const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
    tbody.innerHTML = tampil.map(c => {
        const pakai = hitungPakaiPenyediaLokal(c.pelaksana);
        const terpakai = (pakai.bap > 0 || pakai.spj > 0);
        const badgePakai = terpakai
            ? `<span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded text-[9px] font-bold">${pakai.bap} BAP &middot; ${pakai.spj} SPJ</span>`
            : `<span class="text-[10px] text-slate-400">Belum dipakai</span>`;
        const aktaInfo = (c.aktaNo || c.aktaTgl)
            ? `<div class="text-[10px] text-slate-400 mt-0.5">Akta: ${escapeHtml(c.aktaNo || '-')}${c.aktaTgl ? ' (' + formatTanggalIndo(c.aktaTgl) + ')' : ''}</div>` : '';
        const btnHapus = isAdmin
            ? `<button type="button" data-cv="${escapeHtml(c.pelaksana)}" onclick="hapusDataPenyedia(this.getAttribute('data-cv'))" title="${terpakai ? 'Tidak bisa dihapus karena masih dipakai transaksi' : 'Hapus penyedia'}" class="px-2 py-1 ${terpakai ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'} border rounded text-[10px] font-bold ml-1"><i class="fa-solid fa-trash"></i></button>`
            : '';
        return `<tr class="hover:bg-purple-50/30 transition-colors">
            <td class="p-3 align-top">
                <div class="font-bold text-purple-800">${escapeHtml(c.pelaksana)}</div>
                <div class="text-[10px] text-slate-500 mt-0.5">${escapeHtml(c.direktur || '-')} <span class="text-slate-400">(${escapeHtml(c.jabatan || 'Direktur')})</span></div>
                ${aktaInfo}
            </td>
            <td class="p-3 align-top max-w-[260px] whitespace-normal">
                <div class="font-mono text-[11px] text-slate-700">${escapeHtml(c.npwp || '-')}</div>
                <div class="text-[10px] text-slate-500 mt-0.5 leading-snug">${escapeHtml(c.alamat || '-')}</div>
            </td>
            <td class="p-3 align-top whitespace-nowrap">
                <div class="font-bold text-slate-700">${escapeHtml(c.bank || '-')}</div>
                <div class="font-mono text-[11px] text-sipd-blueMid font-bold mt-0.5">${escapeHtml(c.noRek || '-')}</div>
            </td>
            <td class="p-3 text-center align-top whitespace-nowrap">${badgePakai}</td>
            <td class="p-3 text-center align-top whitespace-nowrap">
                <button type="button" data-cv="${escapeHtml(c.pelaksana)}" onclick="editDataPenyedia(this.getAttribute('data-cv'))" title="Edit penyedia" class="px-2 py-1 bg-amber-50 text-amber-600 border border-amber-200 rounded text-[10px] font-bold hover:bg-amber-100"><i class="fa-solid fa-pen"></i></button>${btnHapus}
            </td>
        </tr>`;
    }).join('');
}

function exportPenyediaExcel() {
    const semua = [...(window.DATABASE_PENYEDIA || [])].sort((a, b) => String(a.pelaksana || '').localeCompare(String(b.pelaksana || ''), 'id'));
    if (!semua.length) { showToast('Belum ada data penyedia untuk diekspor.', 'warning'); return; }
    const head = ['No', 'Nama Penyedia / CV', 'Direktur / Pimpinan', 'Jabatan', 'NPWP', 'Bank', 'No. Rekening', 'Alamat', 'No. Akta', 'Tgl Akta'];
    const data = semua.map((c, i) => [i + 1, c.pelaksana || '', c.direktur || '', c.jabatan || '', c.npwp || '', c.bank || '', c.noRek || '', c.alamat || '', c.aktaNo || '', c.aktaTgl || '']);
    const fname = 'MASTER_PENYEDIA_TA' + String(CONFIG.TAHUN_ANGGARAN || '2027');
    if (typeof XLSX !== 'undefined') {
        const ws = XLSX.utils.aoa_to_sheet([head, ...data]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'MASTER_PENYEDIA');
        XLSX.writeFile(wb, fname + '.xlsx');
        showToast('File Excel ' + fname + '.xlsx berhasil diunduh.');
    } else {
        showToast('Library Excel belum termuat.', 'warning');
    }
}

function editDataPenyedia(namaPelaksana) {
    const cv = (window.DATABASE_PENYEDIA || []).find(c => String(c.pelaksana).trim().toUpperCase() === String(namaPelaksana || '').trim().toUpperCase());
    if (!cv) { showToast('Data penyedia tidak ditemukan.', 'error'); return; }
    editPelaksanaLama = cv.pelaksana;
    const jdl = document.getElementById('titleFormPenyedia');
    if (jdl) jdl.innerHTML = `<i class="fa-solid fa-pen text-amber-600 me-1"></i> Edit Penyedia: <span class="text-purple-700">${escapeHtml(cv.pelaksana)}</span>`;
    document.getElementById('penPelaksana').value = cv.pelaksana || '';
    document.getElementById('penDirektur').value = cv.direktur || '';
    document.getElementById('penJabatan').value = cv.jabatan || 'Direktur';
    document.getElementById('penNpwp').value = cv.npwp || '';
    document.getElementById('penBank').value = cv.bank || '';
    document.getElementById('penNoRek').value = cv.noRek || '';
    document.getElementById('penAlamat').value = (cv.alamat && cv.alamat !== '-') ? cv.alamat : '';
    document.getElementById('penAktaNo').value = cv.aktaNo || '';
    document.getElementById('penAktaTgl').value = cv.aktaTgl ? String(cv.aktaTgl).split('T')[0] : '';
    toggleFormMaster('wrapFormPenyedia', true);
}

function resetFormPenyedia() {
    editPelaksanaLama = '';
    const jdl = document.getElementById('titleFormPenyedia');
    if (jdl) jdl.innerHTML = '<i class="fa-solid fa-plus-circle text-purple-600 me-1"></i> Tambah / Edit Penyedia (CV / PT)';
    ['penPelaksana', 'penDirektur', 'penNpwp', 'penBank', 'penNoRek', 'penAlamat', 'penAktaNo', 'penAktaTgl'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
    });
    const jb = document.getElementById('penJabatan'); if (jb) jb.value = 'Direktur';
}

async function simpanDataPenyedia() {
    if (!bisaKelolaMasterPenyedia()) { showToast('Anda tidak memiliki hak mengubah Master Penyedia.', 'error'); return; }
    const pelaksana = (document.getElementById('penPelaksana').value || '').trim();
    const direktur = (document.getElementById('penDirektur').value || '').trim();
    const jabatan = (document.getElementById('penJabatan').value || '').trim() || 'Direktur';
    const npwp = (document.getElementById('penNpwp').value || '').trim();
    const bank = (document.getElementById('penBank').value || '').trim();
    const noRek = (document.getElementById('penNoRek').value || '').replace(/\s+/g, '');
    const alamat = (document.getElementById('penAlamat').value || '').trim();
    const aktaNo = (document.getElementById('penAktaNo').value || '').trim();
    const aktaTgl = (document.getElementById('penAktaTgl').value || '').trim();

    if (!pelaksana || !direktur || !npwp || !bank || !noRek || !alamat) {
        showToast('Nama Penyedia, Direktur, NPWP, Bank, No. Rekening, dan Alamat wajib diisi!', 'warning');
        return;
    }
    if (!/^[0-9]{5,30}$/.test(noRek)) {
        showToast('No. Rekening harus berupa angka 5-30 digit.', 'warning');
        return;
    }

    if (editPelaksanaLama && editPelaksanaLama.trim() !== pelaksana) {
        const pakai = hitungPakaiPenyediaLokal(editPelaksanaLama);
        const ok = await tanyaKonfirmasi({
            judul: 'Ubah Nama Penyedia & Selaraskan Transaksi?',
            pesan: 'Perubahan nama CV akan otomatis memperbarui seluruh riwayat BAP & SPJ terkait pada Tahun Anggaran aktif.',
            detailList: [
                ['Nama Lama', editPelaksanaLama],
                ['Nama Baru', pelaksana],
                ['Data Ikut Diubah', `${pakai.bap} BAP & ${pakai.spj} SPJ (TA ${CONFIG.TAHUN_ANGGARAN})`]
            ],
            labelYa: 'Ya, Simpan & Selaraskan',
            tipe: 'warning'
        });
        if (!ok) return;
    }

    const btn = document.getElementById('btnSimpanPenyedia');
    const asli = btn ? btn.innerHTML : 'Simpan';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...'; }

    apiPost({
        action: 'penyedia_simpan',
        pelaksanaLama: editPelaksanaLama,
        pelaksana, direktur, jabatan, npwp, bank, noRek, alamat, aktaNo, aktaTgl
    })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menyimpan penyedia: ' + res.message, 'error'); return; }
            const infoSinkron = (res.diubahBap || res.diubahSpj)
                ? ` (${res.diubahBap || 0} BAP & ${res.diubahSpj || 0} SPJ ikut diselaraskan)` : '';
            resetFormPenyedia();
            toggleFormMaster('wrapFormPenyedia', false);
            return tarikDataDariServer().then(() => {
                renderTabelPenyediaAdmin();
                showToast('Data penyedia tersimpan' + infoSinkron + '.', 'success');
            });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

async function hapusDataPenyedia(namaPelaksana) {
    if (sesiAktif.role !== 'SUPER_ADMIN') { showToast('Hapus penyedia hanya untuk SUPER_ADMIN.', 'warning'); return; }
    const pakai = hitungPakaiPenyediaLokal(namaPelaksana);
    if (pakai.bap > 0 || pakai.spj > 0) {
        showToast(`Penyedia "${namaPelaksana}" masih dipakai pada ${pakai.bap} BAP dan ${pakai.spj} SPJ sehingga tidak dapat dihapus.`, 'warning');
        return;
    }
    const ok = await tanyaKonfirmasi({
        judul: 'Hapus Penyedia dari Master?',
        pesan: `Data "${namaPelaksana}" akan dihapus permanen dari DB_PENYEDIA.`,
        labelYa: 'Ya, Hapus',
        tipe: 'danger'
    });
    if (!ok) return;
    setBusyOverlay(true, 'Menghapus penyedia...', namaPelaksana);
    apiPost({ action: 'penyedia_hapus', pelaksana: namaPelaksana })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
            if (editPelaksanaLama && editPelaksanaLama.toUpperCase() === String(namaPelaksana).toUpperCase()) resetFormPenyedia();
            return tarikDataDariServer().then(() => {
                renderTabelPenyediaAdmin();
                showToast('Penyedia berhasil dihapus.');
            });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => setBusyOverlay(false));
}

// ============================================================================
// SUB-MENU 2: MASTER PROGRAM / KEGIATAN / SUB KEGIATAN SIPD (59 SUB KEG + TOGGLE AKTIF)
// ============================================================================
let editReferensiLama = null;

function setFilterRefMaster(f) {
    filterRefMaster = f || 'ALL';
    document.querySelectorAll('.fref-btn').forEach(b => {
        const on = b.getAttribute('data-fref') === filterRefMaster;
        b.className = 'fref-btn px-2.5 py-1 rounded-md text-[11px] transition-colors '
            + (on ? 'font-bold bg-sipd-blue text-white shadow-sm' : 'font-semibold bg-white border border-slate-300 text-slate-600 hover:bg-blue-50');
    });
    renderTabelReferensiAdmin();
}

function bukaImportRkaInfo() {
    if (typeof IMPORT_RKA !== 'undefined') { IMPORT_RKA.buka(); return; }
}
window.bukaModalImportRka = bukaImportRkaInfo;

function daftarReferensiFlat() {
    if (Array.isArray(window.DATABASE_REFERENSI_DETAIL) && window.DATABASE_REFERENSI_DETAIL.length) {
        return window.DATABASE_REFERENSI_DETAIL.map(r => ({
            id: r.id,
            kodeSubkeg: r.kodeSubkeg || String(r.subKegiatan || '').split(' ')[0] || '',
            program: r.program || '',
            kegiatan: r.kegiatan || '',
            subKegiatan: r.subKegiatan || '',
            sumberDana: r.sumberDana || '',
            pagu: Number(r.pagu) || 0,
            aktif: r.aktif !== false
        }));
    }
    const out = [];
    const ref = referensiData || {};
    Object.keys(ref).sort((a, b) => a.localeCompare(b, 'id')).forEach(prog => {
        const kegObj = ref[prog] || {};
        Object.keys(kegObj).sort((a, b) => a.localeCompare(b, 'id')).forEach(keg => {
            const subs = Array.isArray(kegObj[keg]) ? [...kegObj[keg]] : [];
            subs.sort((a, b) => a.localeCompare(b, 'id')).forEach(sub => {
                out.push({ id: 0, kodeSubkeg: String(sub).split(' ')[0] || '', program: prog, kegiatan: keg, subKegiatan: sub, sumberDana: '', pagu: 0, aktif: true });
            });
        });
    });
    return out;
}

function hitungPakaiReferensiLokal(prog, keg, sub) {
    const spj = (spjData || []).filter(x =>
        String(x.program || '').trim() === prog &&
        String(x.kegiatan || '').trim() === keg &&
        String(x.subKegiatan || '').trim() === sub
    ).length;
    const bap = (window.DATABASE_KONTRAK || []).filter(k =>
        (!k.program || String(k.program).trim() === prog) &&
        String(k.kegiatan || '').trim() === keg &&
        String(k.subKegiatan || '').trim() === sub
    ).length;
    return { spj, bap };
}

function isiDatalistReferensi() {
    const dlP = document.getElementById('datalistRefProgram');
    const dlK = document.getElementById('datalistRefKegiatan');
    const semua = daftarReferensiFlat();
    if (dlP) {
        const pSet = Array.from(new Set(semua.map(x => x.program).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
        dlP.innerHTML = pSet.map(p => `<option value="${escapeHtml(p)}"></option>`).join('');
    }
    if (dlK) {
        const kSet = Array.from(new Set(semua.map(x => x.kegiatan).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'id'));
        dlK.innerHTML = kSet.map(k => `<option value="${escapeHtml(k)}"></option>`).join('');
    }
}

function renderTabelReferensiAdmin() {
    const tbody = document.getElementById('tabelReferensiBody');
    if (!tbody) return;
    isiDatalistReferensi();
    perbaruiBadgeMaster3B();

    const semua = daftarReferensiFlat();
    const aktifList = semua.filter(x => x.aktif);
    const nonList = semua.filter(x => !x.aktif);
    const totPaguAktif = aktifList.reduce((acc, x) => acc + (Number(x.pagu) || 0), 0);

    const setT = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setT('m3bRefTahun', String(CONFIG.TAHUN_ANGGARAN || '2027'));
    setT('m3bRefRingkasan', `${semua.length} Sub Kegiatan tersimpan · ${aktifList.length} Aktif (${formatRupiah(totPaguAktif)}) · ${nonList.length} Nonaktif`);
    setT('cntRefAll', `(${semua.length})`);
    setT('cntRefAktif', `(${aktifList.length})`);
    setT('cntRefNonaktif', `(${nonList.length})`);

    const q = (document.getElementById('cariMasterReferensi') ? document.getElementById('cariMasterReferensi').value : '').trim().toLowerCase();
    const tampil = semua.filter(x => {
        if (filterRefMaster === 'AKTIF' && !x.aktif) return false;
        if (filterRefMaster === 'NONAKTIF' && x.aktif) return false;
        if (q && !`${x.kodeSubkeg} ${x.program} ${x.kegiatan} ${x.subKegiatan} ${x.sumberDana}`.toLowerCase().includes(q)) return false;
        return true;
    });

    if (tampil.length === 0) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-slate-400 font-medium">${q ? 'Tidak ada nomenklatur yang cocok dengan pencarian.' : 'Belum ada data Program/Kegiatan/Sub Kegiatan.'}</td></tr>`;
        return;
    }

    window._cacheRefAdmin = tampil;
    tbody.innerHTML = tampil.map((x, idx) => {
        const pakai = hitungPakaiReferensiLokal(x.program, x.kegiatan, x.subKegiatan);
        const terpakai = (pakai.spj > 0 || pakai.bap > 0);
        const subNamaBersih = x.kodeSubkeg && x.subKegiatan.startsWith(x.kodeSubkeg)
            ? x.subKegiatan.slice(x.kodeSubkeg.length).trim() : x.subKegiatan;
        const rowDim = x.aktif ? 'hover:bg-blue-50/30' : 'bg-slate-50/80 text-slate-400';
        const toggleHtml = x.id
            ? `<button type="button" onclick="toggleAktifReferensi(${x.id}, ${!x.aktif}, this)" title="${x.aktif ? 'Nonaktifkan dari dropdown SPJ' : 'Aktifkan di dropdown SPJ'}" class="inline-flex items-center w-10 h-5 rounded-full p-0.5 transition-colors ${x.aktif ? 'bg-emerald-500 justify-end' : 'bg-slate-300 justify-start'}"><span class="w-4 h-4 rounded-full bg-white shadow"></span></button>`
            : `<span class="text-[10px] font-bold text-emerald-600">Aktif</span>`;

        return `<tr class="${rowDim} transition-colors">
            <td class="p-3 align-top font-mono font-bold text-[11px] ${x.aktif ? 'text-teal-700' : 'text-slate-400'} whitespace-nowrap">${escapeHtml(x.kodeSubkeg || '-')}</td>
            <td class="p-3 align-top max-w-[360px] whitespace-normal break-words">
                <div class="font-bold ${x.aktif ? 'text-slate-800' : 'text-slate-500'}">${escapeHtml(subNamaBersih || x.subKegiatan)}</div>
                <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(x.kegiatan)}</div>
                ${x.sumberDana ? `<div class="text-[9.5px] text-sipd-blue mt-0.5"><i class="fa-solid fa-coins me-1"></i>${escapeHtml(x.sumberDana)}</div>` : ''}
                ${terpakai ? `<span class="inline-block mt-1 px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold">${pakai.spj} SPJ &middot; ${pakai.bap} BAP</span>` : ''}
            </td>
            <td class="p-3 align-top text-right font-mono font-bold whitespace-nowrap ${x.pagu > 0 ? 'text-slate-800' : 'text-slate-400'}">${formatRupiah(x.pagu || 0)}</td>
            <td class="p-3 align-top text-center whitespace-nowrap">${toggleHtml}</td>
            <td class="p-3 align-top text-center whitespace-nowrap">
                <button type="button" onclick="editDataReferensi(${idx})" title="Edit nomenklatur &amp; pagu" class="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[10px] font-bold hover:bg-amber-100"><i class="fa-solid fa-pen"></i></button>
                <button type="button" onclick="hapusDataReferensi(${idx})" title="${terpakai ? 'Tidak bisa dihapus karena masih dipakai transaksi' : 'Hapus'}" class="px-2 py-1 ${terpakai ? 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed' : 'bg-red-50 text-red-600 border-red-200 hover:bg-red-100'} border rounded text-[10px] font-bold ml-1"><i class="fa-solid fa-trash"></i></button>
            </td>
        </tr>`;
    }).join('');
}

function toggleAktifReferensi(idRef, aktifBaru, btnEl) {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    if (btnEl) btnEl.disabled = true;
    apiPost({ action: 'referensi_toggle_aktif', id: idRef, aktif: !!aktifBaru }, { silent: true })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal mengubah status: ' + (res.message || ''), 'error'); return; }
            const row = (window.DATABASE_REFERENSI_DETAIL || []).find(r => Number(r.id) === Number(idRef));
            if (row) row.aktif = !!aktifBaru;
            showToast(aktifBaru ? 'Sub Kegiatan diaktifkan di dropdown SPJ.' : 'Sub Kegiatan dinonaktifkan dari dropdown SPJ.', 'success', 2500);
            return tarikDataDariServer().then(() => { renderTabelReferensiAdmin(); });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btnEl) btnEl.disabled = false; });
}

function editDataReferensi(idx) {
    const x = (window._cacheRefAdmin || [])[idx];
    if (!x) return;
    editReferensiLama = { program: x.program, kegiatan: x.kegiatan, subKegiatan: x.subKegiatan };
    const jdl = document.getElementById('titleFormReferensi');
    if (jdl) jdl.innerHTML = '<i class="fa-solid fa-pen text-amber-600 me-1"></i> Edit Nomenklatur &amp; Pagu Sub Kegiatan';
    document.getElementById('refProgram').value = x.program;
    document.getElementById('refKegiatan').value = x.kegiatan;
    document.getElementById('refSubKegiatan').value = x.subKegiatan;
    if (document.getElementById('refPagu')) document.getElementById('refPagu').value = x.pagu || 0;
    if (document.getElementById('refSumberDana')) document.getElementById('refSumberDana').value = x.sumberDana || '';
    if (document.getElementById('chkRefAktif')) document.getElementById('chkRefAktif').checked = x.aktif !== false;
    const wrap = document.getElementById('wrapRefSinkron');
    if (wrap) wrap.classList.remove('hidden');
    const chk = document.getElementById('chkRefSinkron');
    if (chk) chk.checked = true;
    toggleFormMaster('wrapFormReferensi', true);
}

function resetFormReferensi() {
    editReferensiLama = null;
    const jdl = document.getElementById('titleFormReferensi');
    if (jdl) jdl.innerHTML = '<i class="fa-solid fa-plus-circle text-emerald-600 me-1"></i> Tambah / Edit Sub Kegiatan SIPD';
    ['refProgram', 'refKegiatan', 'refSubKegiatan', 'refPagu', 'refSumberDana'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
    if (document.getElementById('chkRefAktif')) document.getElementById('chkRefAktif').checked = true;
    const wrap = document.getElementById('wrapRefSinkron');
    if (wrap) wrap.classList.add('hidden');
}

async function simpanDataReferensi() {
    if (sesiAktif.role !== 'SUPER_ADMIN') { showToast('Hanya SUPER_ADMIN yang dapat mengubah Master Program.', 'warning'); return; }
    const program = (document.getElementById('refProgram').value || '').trim();
    const kegiatan = (document.getElementById('refKegiatan').value || '').trim();
    const subKegiatan = (document.getElementById('refSubKegiatan').value || '').trim();
    const pagu = Math.max(0, Math.round(Number(document.getElementById('refPagu') ? document.getElementById('refPagu').value : 0) || 0));
    const sumberDana = (document.getElementById('refSumberDana') ? document.getElementById('refSumberDana').value : '').trim();
    const aktif = document.getElementById('chkRefAktif') ? !!document.getElementById('chkRefAktif').checked : true;

    if (!program || !kegiatan || !subKegiatan) {
        showToast('Program, Kegiatan, dan Sub Kegiatan wajib diisi semua!', 'warning');
        return;
    }
    const sinkronTransaksi = editReferensiLama ? !!(document.getElementById('chkRefSinkron') && document.getElementById('chkRefSinkron').checked) : false;

    if (editReferensiLama && sinkronTransaksi) {
        const pakai = hitungPakaiReferensiLokal(editReferensiLama.program, editReferensiLama.kegiatan, editReferensiLama.subKegiatan);
        if (pakai.spj > 0 || pakai.bap > 0) {
            const ok = await tanyaKonfirmasi({
                judul: 'Simpan & Selaraskan Nomenklatur?',
                pesan: `Perubahan ini akan ikut memperbarui ${pakai.spj} SPJ dan ${pakai.bap} BAP pada TA ${CONFIG.TAHUN_ANGGARAN}.`,
                detailList: [['Program', program], ['Kegiatan', kegiatan], ['Sub Kegiatan', subKegiatan]],
                labelYa: 'Ya, Simpan',
                tipe: 'warning'
            });
            if (!ok) return;
        }
    }

    const btn = document.getElementById('btnSimpanReferensi');
    const asli = btn ? btn.innerHTML : 'Simpan';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...'; }

    apiPost({
        action: 'referensi_simpan',
        program, kegiatan, subKegiatan, pagu, sumberDana, aktif,
        lama: editReferensiLama,
        sinkronTransaksi
    })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menyimpan: ' + res.message, 'error'); return; }
            const infoS = (res.diubahSpj || res.diubahBap) ? ` (${res.diubahSpj || 0} SPJ & ${res.diubahBap || 0} BAP diselaraskan)` : '';
            resetFormReferensi();
            toggleFormMaster('wrapFormReferensi', false);
            return tarikDataDariServer().then(() => {
                renderTabelReferensiAdmin();
                showToast('Master Program & Sub Kegiatan tersimpan' + infoS + '.', 'success');
            });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

async function hapusDataReferensi(idx) {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    const x = (window._cacheRefAdmin || [])[idx];
    if (!x) return;
    const pakai = hitungPakaiReferensiLokal(x.program, x.kegiatan, x.subKegiatan);
    if (pakai.spj > 0 || pakai.bap > 0) {
        showToast(`Sub Kegiatan ini masih dipakai pada ${pakai.spj} SPJ dan ${pakai.bap} BAP sehingga tidak dapat dihapus.`, 'warning');
        return;
    }
    const ok = await tanyaKonfirmasi({
        judul: 'Hapus Sub Kegiatan dari Master?',
        pesan: 'Nomenklatur ini akan dihapus dari daftar pilihan Program/Kegiatan/Sub Kegiatan.',
        detailList: [['Program', x.program], ['Kegiatan', x.kegiatan], ['Sub Kegiatan', x.subKegiatan]],
        labelYa: 'Ya, Hapus',
        tipe: 'danger'
    });
    if (!ok) return;
    setBusyOverlay(true, 'Menghapus nomenklatur...', x.subKegiatan);
    apiPost({ action: 'referensi_hapus', program: x.program, kegiatan: x.kegiatan, subKegiatan: x.subKegiatan })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
            resetFormReferensi();
            return tarikDataDariServer().then(() => {
                renderTabelReferensiAdmin();
                showToast('Sub Kegiatan berhasil dihapus dari master.');
            });
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => setBusyOverlay(false));
}

// ============================================================================
// SUB-MENU 3: PAGU & ATURAN SISDUR TA 2027 (PAKET 3B)
// ============================================================================
function isiFormSisdur() {
    const thEl = document.getElementById('sisdurJudulTahun');
    if (thEl) thEl.textContent = String(CONFIG.TAHUN_ANGGARAN || '2027');

    const setV = (id, val) => { const el = document.getElementById(id); if (el) el.value = val; };
    setV('sisdurPaguTahunan', CONFIG.PAGU_TAHUNAN || 0);
    const tw = CONFIG.PAGU_TW || [0, 0, 0, 0];
    setV('sisdurTw1', tw[0] || 0);
    setV('sisdurTw2', tw[1] || 0);
    setV('sisdurTw3', tw[2] || 0);
    setV('sisdurTw4', tw[3] || 0);

    const sd = window.DATABASE_SISDUR || {};
    setV('sisdurBatasLsBap', sd.sisdur_batas_ls_bap || '50000000');
    setV('sisdurModeOverpagu', (sd.sisdur_mode_overpagu || 'LUNAK').toUpperCase());
    setV('sisdurPpnEfektif', sd.sisdur_ppn_efektif || '11');
    setV('sisdurPolaVerif', sd.sisdur_pola_verifikasi || 'POLA_1');
    const chkSelf = document.getElementById('sisdurAntiSelf');
    if (chkSelf) chkSelf.checked = String(sd.sisdur_anti_self_approval || 'true').toLowerCase() !== 'false';

    const refAktif = (window.DATABASE_REFERENSI_DETAIL || []).filter(r => r.aktif !== false);
    const sumRka = refAktif.reduce((a, r) => a + (Number(r.pagu) || 0), 0);
    const infoRka = document.getElementById('sisdurInfoRkaSum');
    if (infoRka) {
        infoRka.innerHTML = refAktif.length
            ? `Total <b>${refAktif.length} Sub Kegiatan Aktif</b> RKA SIPD:<br><span class="font-mono font-extrabold text-sipd-blueMid">${formatRupiah(sumRka)}</span>`
            : 'Data rincian Pagu Sub Kegiatan belum tersedia.';
    }
    hitungSelisihSisdur();
}

function sinkronPaguDariRkaLokal() {
    const refAktif = (window.DATABASE_REFERENSI_DETAIL || []).filter(r => r.aktif !== false);
    const sumRka = refAktif.reduce((a, r) => a + (Number(r.pagu) || 0), 0);
    if (sumRka <= 0) { showToast('Total Pagu dari Sub Kegiatan Aktif masih Rp 0.', 'warning'); return; }
    const el = document.getElementById('sisdurPaguTahunan');
    if (el) el.value = sumRka;
    hitungSelisihSisdur();
    showToast(`Pagu Tahunan diisi otomatis = ${formatRupiah(sumRka)} (${refAktif.length} Sub Keg Aktif). Klik Simpan untuk menerapkan.`, 'info', 4000);
}

function hitungSelisihSisdur() {
    const th = Number(document.getElementById('sisdurPaguTahunan')?.value) || 0;
    let jml = 0;
    for (let i = 1; i <= 4; i++) jml += Number(document.getElementById('sisdurTw' + i)?.value) || 0;
    const el = document.getElementById('sisdurSelisihInfo');
    if (!el) return;
    const sel = th - jml;
    el.innerHTML = `Jumlah target 4 triwulan: <b class="font-mono">${formatRupiah(jml)}</b>`
        + (th > 0 ? (sel === 0 ? ' <span class="text-emerald-600 font-bold">(cocok 100% dengan Pagu Tahunan ✓)</span>' : ` <span class="text-amber-600 font-bold">(selisih ${formatRupiah(sel)} dari Pagu Tahunan)</span>`) : '');
}

function simpanSisdurDanPagu() {
    if (sesiAktif.role !== 'SUPER_ADMIN') { showToast('Hanya SUPER_ADMIN yang dapat menyimpan parameter ini.', 'warning'); return; }
    const tahunan = Math.max(0, Math.round(Number(document.getElementById('sisdurPaguTahunan')?.value) || 0));
    const tw = [1, 2, 3, 4].map(i => Math.max(0, Math.round(Number(document.getElementById('sisdurTw' + i)?.value) || 0)));
    const batasLsBap = Math.max(0, Math.round(Number(document.getElementById('sisdurBatasLsBap')?.value) || 50000000));
    const modeOverpagu = document.getElementById('sisdurModeOverpagu')?.value || 'LUNAK';
    const ppnEfektif = (document.getElementById('sisdurPpnEfektif')?.value || '11').trim();
    const polaVerifikasi = document.getElementById('sisdurPolaVerif')?.value || 'POLA_1';
    const antiSelfApproval = !!(document.getElementById('sisdurAntiSelf')?.checked);

    const btn = document.getElementById('btnSimpanSisdur');
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...'; }

    apiPost({
        action: 'sisdur_config_simpan',
        tahunan, tw, batasLsBap, modeOverpagu, ppnEfektif, polaVerifikasi, antiSelfApproval
    })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menyimpan: ' + (res.message || ''), 'error'); return; }
            CONFIG.PAGU_TAHUNAN = tahunan;
            CONFIG.PAGU_TW = tw;
            window.DATABASE_SISDUR = {
                sisdur_batas_ls_bap: String(batasLsBap),
                sisdur_mode_overpagu: modeOverpagu,
                sisdur_ppn_efektif: ppnEfektif,
                sisdur_pola_verifikasi: polaVerifikasi,
                sisdur_anti_self_approval: antiSelfApproval ? 'true' : 'false'
            };
            hitungAnggaran();
            showToast('Pagu & Parameter Aturan Sisdur TA ' + CONFIG.TAHUN_ANGGARAN + ' berhasil disimpan.');
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

// ============================================================================
// SUB-MENU 8: BACKUP & KESEHATAN DATABASE (PAKET 3B — SUPABASE + DRIVEBRIDGE)
// ============================================================================
let _kesehatanLoaded = false;

async function muatKesehatanSistem(paksa) {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    if (_kesehatanLoaded && !paksa) return;

    const btn = document.getElementById('btnUjiDriveBridge');
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Memeriksa...'; }

    const setT = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
    setT('kesTahunLbl', String(CONFIG.TAHUN_ANGGARAN || '2027'));

    const pDb = apiPost({ action: 'sistem_kesehatan' }, { silent: !paksa }).catch(e => ({ status: 'error', message: e.message }));
    const pDrive = apiPost({ action: 'health_check' }, { silent: true }).catch(e => ({ status: 'error', message: e.message }));

    const [resDb, resDrv] = await Promise.all([pDb, pDrive]);

    let okCount = 0;
    if (resDb && resDb.status === 'success') {
        okCount++;
        const mb = (Number(resDb.dbBytes) || 0) / (1024 * 1024);
        const limMb = (Number(resDb.dbLimitBytes) || 524288000) / (1024 * 1024);
        const pct = Math.min(100, Math.round((mb / limMb) * 1000) / 10);
        setT('kesDbVal', mb.toFixed(1).replace('.', ',') + ' MB');
        setT('kesDbPct', `(${pct}%)`);
        const bar = document.getElementById('kesDbBar');
        if (bar) {
            bar.style.width = Math.max(2, pct) + '%';
            bar.className = 'h-full transition-all duration-300 ' + (pct >= 80 ? 'bg-red-500' : (pct >= 60 ? 'bg-amber-500' : 'bg-emerald-500'));
        }
        setT('kesDbSub', `Sesi login aktif: ${resDb.sesiAktif || 0} · Batas Free Tier 500 MB`);
        const rt = resDb.ringkasanTabel || {};
        setT('ktAkun', String(rt.akun ?? '-'));
        setT('ktRef', String(rt.referensi ?? '-'));
        setT('ktSpj', String(rt.spj ?? '-'));
        setT('ktBap', String(rt.kontrakLs ?? '-'));
        setT('ktPb', String(rt.pbHeader ?? '-'));
        setT('ktRek', String(rt.penerimaPb ?? '-'));
        setT('ktLog', String(rt.log ?? '-'));
        setT('kesWaktuCek', 'Terakhir diperiksa: ' + (resDb.waktuCek || '-'));
    } else {
        setT('kesDbSub', 'Gagal baca Supabase: ' + ((resDb && resDb.message) || 'Cek Patch 12'));
    }

    if (resDrv && resDrv.status === 'success') {
        okCount++;
        const gb = (Number(resDrv.driveUsedBytes) || 0) / (1024 * 1024 * 1024);
        const limGb = (Number(resDrv.driveLimitBytes) || 16106127360) / (1024 * 1024 * 1024);
        const pctD = Number(resDrv.drivePct) || 0;
        setT('kesDriveVal', gb.toFixed(2).replace('.', ',') + ' GB');
        setT('kesDrivePct', `(${pctD}%)`);
        const dBar = document.getElementById('kesDriveBar');
        if (dBar) {
            dBar.style.width = Math.max(2, Math.min(100, pctD)) + '%';
            dBar.className = 'h-full transition-all duration-300 ' + (pctD >= 80 ? 'bg-red-500' : (pctD >= 65 ? 'bg-amber-500' : 'bg-sipd-blue'));
        }
        setT('kesDriveSub', `Folder: ${resDrv.rootFolderName || 'ARSIP SPJ'} · Kapasitas ${limGb.toFixed(0)} GB`);
        const qEm = Number(resDrv.emailQuotaRemaining);
        setT('kesEmailVal', (qEm >= 0 ? qEm : '-') + ' / ' + (resDrv.emailQuotaLimit || 100));
        setT('kesTriggerSub', `Trigger aktif: ${resDrv.triggerCount ?? 0} · Supabase Ping: ${resDrv.supabasePingOk ? 'OK ✓' : 'Cek'}`);
    } else {
        setT('kesDriveSub', 'DriveBridge v103 belum di-deploy (' + ((resDrv && resDrv.message) || 'health_check tidak dikenali') + ').');
        setT('kesEmailVal', '- / 100');
    }

    const bdg = document.getElementById('kesStatusBadge');
    if (bdg) {
        if (okCount === 2) {
            bdg.className = 'px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10.5px] font-bold self-start sm:self-auto';
            bdg.textContent = '● Supabase & DriveBridge Normal';
        } else if (okCount === 1) {
            bdg.className = 'px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-300 text-[10.5px] font-bold self-start sm:self-auto';
            bdg.textContent = '● Supabase OK · Update DriveBridge v103';
        } else {
            bdg.className = 'px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-[10.5px] font-bold self-start sm:self-auto';
            bdg.textContent = '● Perlu Cek Koneksi';
        }
    }

    _kesehatanLoaded = true;
    if (btn) { btn.disabled = false; btn.innerHTML = asli; }
    if (paksa && okCount > 0) showToast('Pemeriksaan kesehatan sistem selesai.', 'success', 2500);
}

async function bersihkanSesiLamaAdmin() {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    const btn = document.getElementById('btnBersihkanSesi');
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Membersihkan...'; }
    apiPost({ action: 'bersihkan_sesi_lama' })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal: ' + (res.message || ''), 'error'); return; }
            showToast(`Pembersihan selesai (${res.dihapus || 0} sesi kedaluwarsa dihapus).`, 'success');
            muatKesehatanSistem(true);
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

// ============================================================================
// TAB 5: LOG AKTIVITAS & AUDIT (LOG_SISTEM — MUAT ON-DEMAND)
// ============================================================================
let cacheLogSistem = [];
let totalLogServer = 0;

const LOG_RISIKO_TINGGI = ['ERROR', 'LOGIN_GAGAL', 'AKSES_DITOLAK', 'SPJ_HAPUS', 'BAP_HAPUS', 'HAPUS_BERKAS', 'PENYEDIA_HAPUS', 'REFERENSI_HAPUS', 'OTP_HANGUS', 'OTP_ERROR', 'UPLOAD_ERROR', 'ARSIP_ERROR', 'SPJ_VOID_BATAL', 'BAP_VOID_BATAL', 'ANTI_SELF_APPROVAL'];
const LOG_RISIKO_SEDANG = ['PENYEDIA_EDIT', 'RESET_PASSWORD', 'RESET_PASSWORD_OTP', 'CABUT_SESI', 'AKUN_STATUS', 'LOGIN_NONAKTIF', 'OTP_SALAH', 'OTP_DITOLAK_ADMIN', 'GANTI_PASSWORD_GAGAL', 'UPLOAD_DITOLAK'];
const LOG_POSITIF = ['LOGIN', 'SPJ_BARU', 'BAP_BARU', 'PENYEDIA_BARU', 'REFERENSI_BARU', 'GANTI_PASSWORD'];

function muatLogSistemAdmin() {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    const tbody = document.getElementById('tabelLogBody');
    const ic = document.getElementById('ikonRefreshLog');
    const btn = document.getElementById('btnMuatLog');
    const lim = Number(document.getElementById('limitLogSistem') ? document.getElementById('limitLogSistem').value : 250) || 250;
    if (ic) ic.classList.add('animate-spin');
    if (btn) btn.disabled = true;
    if (tbody) tbody.innerHTML = skeletonRowsHtml(4, 6);

    apiPost({ action: 'log_baca', limit: lim })
        .then(res => {
            if (res.status !== 'success') {
                if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-center py-8 text-red-500 font-medium">${escapeHtml(res.message || 'Gagal memuat log.')}</td></tr>`;
                return;
            }
            cacheLogSistem = res.logs || [];
            totalLogServer = Number(res.totalBaris) || cacheLogSistem.length;
            const sel = document.getElementById('filterJenisLog');
            if (sel) {
                const prev = sel.value || 'ALL';
                sel.innerHTML = '<option value="ALL">Semua Aktivitas</option><option value="__RISIKO__">⚠ Hanya Risiko &amp; Hapus</option>' +
                    (res.jenisList || []).map(j => `<option value="${escapeHtml(j)}">${escapeHtml(j)}</option>`).join('');
                if (Array.from(sel.options).some(o => o.value === prev)) sel.value = prev;
            }
            renderTabelLogAdmin();
        })
        .catch(e => {
            if (String(e.message) !== 'Sesi berakhir') {
                if (tbody) tbody.innerHTML = `<tr><td colspan="4" class="text-center py-8 text-red-500">Koneksi terputus saat memuat log.</td></tr>`;
            }
        })
        .finally(() => {
            if (ic) ic.classList.remove('animate-spin');
            if (btn) btn.disabled = false;
        });
}

function getFilteredLogAdmin() {
    const q = (document.getElementById('cariLogSistem') ? document.getElementById('cariLogSistem').value : '').trim().toLowerCase();
    const fJenis = document.getElementById('filterJenisLog') ? document.getElementById('filterJenisLog').value : 'ALL';
    return (cacheLogSistem || []).filter(item => {
        if (fJenis === '__RISIKO__') {
            if (!LOG_RISIKO_TINGGI.includes(item.jenis) && !LOG_RISIKO_SEDANG.includes(item.jenis)) return false;
        } else if (fJenis !== 'ALL' && item.jenis !== fJenis) {
            return false;
        }
        if (q && !`${item.waktu} ${item.jenis} ${item.pelaku} ${item.detail}`.toLowerCase().includes(q)) return false;
        return true;
    });
}

function badgeJenisLogHtml(jenis) {
    let cls = 'bg-slate-100 text-slate-700 border-slate-200';
    if (LOG_RISIKO_TINGGI.includes(jenis)) cls = 'bg-red-50 text-red-700 border-red-200';
    else if (LOG_RISIKO_SEDANG.includes(jenis)) cls = 'bg-amber-50 text-amber-800 border-amber-200';
    else if (LOG_POSITIF.includes(jenis)) cls = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    else if (jenis.indexOf('BAP') === 0 || jenis === 'REKAP_LS') cls = 'bg-purple-50 text-purple-700 border-purple-200';
    else if (jenis.indexOf('UPLOAD') === 0 || jenis === 'STATUS' || jenis === 'ARSIP_SPJ' || jenis === 'SYNC_DRIVE') cls = 'bg-blue-50 text-blue-700 border-blue-200';
    return `<span class="px-2 py-0.5 border rounded font-mono font-bold text-[9px] whitespace-nowrap ${cls}">${escapeHtml(jenis || '-')}</span>`;
}

function renderTabelLogAdmin() {
    const tbody = document.getElementById('tabelLogBody');
    if (!tbody) return;
    const rows = getFilteredLogAdmin();
    const info = document.getElementById('infoLogSistem');
    if (info) info.textContent = `Menampilkan ${rows.length} dari ${cacheLogSistem.length} log terbaru (total arsip LOG_SISTEM: ${totalLogServer} baris).`;

    if (rows.length === 0) {
        tbody.innerHTML = '<tr><td colspan="4" class="text-center py-8 text-slate-400 font-medium">Tidak ada catatan log yang cocok.</td></tr>';
        return;
    }
    tbody.innerHTML = rows.map(r => `<tr class="hover:bg-slate-50 transition-colors">
        <td class="p-2 align-top font-mono text-[10px] text-slate-500 whitespace-nowrap">${escapeHtml(r.waktu || '-')}</td>
        <td class="p-2 align-top whitespace-nowrap">${badgeJenisLogHtml(r.jenis)}</td>
        <td class="p-2 align-top text-[11px] font-semibold text-slate-700 max-w-[200px] whitespace-normal break-words">${escapeHtml(r.pelaku || '-')}</td>
        <td class="p-2 align-top text-[11px] text-slate-600 whitespace-normal break-words">${escapeHtml(r.detail || '-')}</td>
    </tr>`).join('');
}

function exportLogSistemExcel() {
    const rows = getFilteredLogAdmin();
    if (!rows.length) { showToast('Tidak ada data log untuk diekspor.', 'warning'); return; }
    const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
    const head = ['No', 'Waktu', 'Jenis Aktivitas', 'Pelaku', 'Detail'];
    const data = rows.map((r, i) => [i + 1, r.waktu, r.jenis, r.pelaku, r.detail]);
    const namaFile = `LOG_AKTIVITAS_ERP_${ta}`;
    if (typeof XLSX !== 'undefined') {
        const ws = XLSX.utils.aoa_to_sheet([head, ...data]);
        ws['!cols'] = [{ wch: 6 }, { wch: 18 }, { wch: 22 }, { wch: 30 }, { wch: 70 }];
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'LOG_SISTEM');
        XLSX.writeFile(wb, namaFile + '.xlsx');
        showToast('File Excel ' + namaFile + '.xlsx berhasil diunduh.');
    } else {
        const csv = [head, ...data].map(r => r.map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(',')).join('\n');
        const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
        const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = namaFile + '.csv';
        document.body.appendChild(a); a.click(); a.remove();
        showToast('File CSV ' + namaFile + '.csv berhasil diunduh.');
    }
}
function closeModal(id) { document.getElementById(id).classList.add('hidden'); }

// ================== TOAST MULTI-WARNA & MODAL KONFIRMASI KUSTOM ==================
let _toastTimer = null;
function sembunyiToast() {
    const toast = document.getElementById('toast');
    if (!toast) return;
    toast.classList.add('-translate-y-24', 'opacity-0', 'pointer-events-none');
    if (_toastTimer) { clearTimeout(_toastTimer); _toastTimer = null; }
}
function showToast(msg, tipe = 'success', durasiMs = 4000) {
    const toast = document.getElementById('toast');
    const txt = document.getElementById('toastMessage');
    const ic = document.getElementById('toastIcon');
    if (!toast || !txt) return;
    const gaya = {
        success: { bg: 'bg-sipd-navy', ic: 'fa-solid fa-circle-check text-emerald-400' },
        error:   { bg: 'bg-red-700',   ic: 'fa-solid fa-circle-xmark text-red-200' },
        warning: { bg: 'bg-amber-600', ic: 'fa-solid fa-triangle-exclamation text-amber-100' },
        info:    { bg: 'bg-sky-700',   ic: 'fa-solid fa-circle-info text-sky-200' }
    }[tipe] || { bg: 'bg-sipd-navy', ic: 'fa-solid fa-circle-check text-emerald-400' };

    toast.className = `fixed top-5 right-5 max-w-md ${gaya.bg} text-white px-4 py-3 rounded-lg shadow-xl transform transition-all duration-300 z-[9999] flex items-start gap-2.5 border border-white/15`;
    if (ic) ic.className = `${gaya.ic} text-sm mt-0.5 shrink-0`;
    txt.textContent = String(msg || '');
    if (_toastTimer) clearTimeout(_toastTimer);
    _toastTimer = setTimeout(sembunyiToast, tipe === 'error' ? Math.max(durasiMs, 5200) : durasiMs);
}

let _konfResolver = null;
function tutupModalKonfirmasi(hasil) {
    const el = document.getElementById('modalKonfirmasi');
    if (el) el.classList.add('hidden');
    if (_konfResolver) { const r = _konfResolver; _konfResolver = null; r(!!hasil); }
}
// Tombol Esc: tutup pop-up paling atas secara berurutan (aman saat sedang upload/proses)
document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;

    // Jangan tutup pop-up saat proses simpan/unggah/muat penuh sedang berlangsung
    const overlaySedangAktif = ['action-busy-overlay', 'global-loader', 'overlayUnggah'].some(id => {
        const el = document.getElementById(id);
        return el && !el.classList.contains('hidden') && window.getComputedStyle(el).display !== 'none';
    });
    if (overlaySedangAktif) return;

    // 1. Prioritas tertinggi: modal konfirmasi
    if (_konfResolver) {
        ev.preventDefault();
        tutupModalKonfirmasi(false);
        return;
    }

    // 2. Jika modal Panduan terbuka, biarkan handler panduan.js menutupnya sendiri
    const mPanduan = document.getElementById('modalPanduan');
    if (mPanduan && !mPanduan.classList.contains('hidden') && window.getComputedStyle(mPanduan).display !== 'none') {
        return;
    }

    // 3. Cari semua modal aktif dan tutup yang paling atas (z-index tertinggi)
    const modalsTerbuka = Array.from(document.querySelectorAll('[id^="modal"]')).filter(el => {
        if (!el.id || el.id === 'modalKonfirmasi' || el.id === 'modalPanduan') return false;
        if (el.classList.contains('hidden')) return false;
        const st = window.getComputedStyle(el);
        return st.display !== 'none' && st.position === 'fixed';
    });

    if (modalsTerbuka.length) {
        ev.preventDefault();
        modalsTerbuka.sort((a, b) => {
            const za = parseInt(window.getComputedStyle(a).zIndex, 10) || 0;
            const zb = parseInt(window.getComputedStyle(b).zIndex, 10) || 0;
            return za - zb;
        });
        const teratas = modalsTerbuka[modalsTerbuka.length - 1];
        if (teratas.id === 'modalPreviewBap' && typeof BAP !== 'undefined' && typeof BAP.tutupPreview === 'function') {
            BAP.tutupPreview();
        } else if (teratas.id === 'modalFormBap' && typeof BAP !== 'undefined' && typeof BAP.tutupForm === 'function') {
            BAP.tutupForm();
        } else {
            closeModal(teratas.id);
        }
        return;
    }

    // 4. Jika tidak ada modal terbuka, tutup dropdown notifikasi/profil atau drawer sidebar mobile
    const nd = document.getElementById('notifDropdown');
    if (nd && !nd.classList.contains('hidden')) nd.classList.add('hidden');
    const dd = document.getElementById('profileDropdown');
    if (dd && !dd.classList.contains('hidden')) dd.classList.add('hidden');
    const td = document.getElementById('tampilanDropdown');
    if (td && !td.classList.contains('hidden')) td.classList.add('hidden');
    if (typeof tutupMobileSidebar === 'function') tutupMobileSidebar();
});

function tanyaKonfirmasi(opts) {
    opts = opts || {};
    const modal = document.getElementById('modalKonfirmasi');
    if (!modal) return Promise.resolve(false);
    const tipe = opts.tipe || 'warning';
    const tema = {
        danger:  { wrap: 'bg-red-100 text-red-600',       ik: 'fa-solid fa-trash-can',            btn: 'bg-red-600 hover:bg-red-700 text-white',       cat: 'bg-red-50 border-red-200 text-red-800' },
        warning: { wrap: 'bg-amber-100 text-amber-600',   ik: 'fa-solid fa-triangle-exclamation', btn: 'bg-amber-600 hover:bg-amber-700 text-white',   cat: 'bg-amber-50 border-amber-200 text-amber-900' },
        primary: { wrap: 'bg-emerald-100 text-emerald-700', ik: 'fa-solid fa-circle-check',       btn: 'bg-sipd-emerald hover:bg-emerald-700 text-white', cat: 'bg-slate-50 border-slate-200 text-slate-700' },
        info:    { wrap: 'bg-sky-100 text-sky-700',       ik: 'fa-solid fa-circle-info',          btn: 'bg-sipd-navy hover:bg-slate-800 text-white',   cat: 'bg-sky-50 border-sky-200 text-sky-900' }
    }[tipe] || { wrap: 'bg-amber-100 text-amber-600', ik: 'fa-solid fa-triangle-exclamation', btn: 'bg-sipd-navy hover:bg-slate-800 text-white', cat: 'bg-amber-50 border-amber-200 text-amber-900' };

    document.getElementById('konfIkonWrap').className = `w-10 h-10 rounded-full ${tema.wrap} flex items-center justify-center text-lg shrink-0 mt-0.5`;
    document.getElementById('konfIkon').className = tema.ik;
    document.getElementById('konfJudul').textContent = opts.judul || 'Konfirmasi';
    document.getElementById('konfPesan').textContent = opts.pesan || '';

    const detEl = document.getElementById('konfDetail');
    if (Array.isArray(opts.detailList) && opts.detailList.length) {
        detEl.innerHTML = opts.detailList.map(([k, val]) =>
            `<div class="flex justify-between gap-3"><span class="text-slate-500 shrink-0">${escapeHtml(k)}</span><span class="font-bold text-slate-800 text-right break-words">${escapeHtml(val)}</span></div>`
        ).join('');
        detEl.classList.remove('hidden');
    } else {
        detEl.innerHTML = '';
        detEl.classList.add('hidden');
    }

    const catEl = document.getElementById('konfCatatan');
    if (opts.catatan) {
        catEl.className = `mt-2.5 text-[11px] rounded-lg p-2.5 border leading-relaxed ${tema.cat}`;
        catEl.textContent = opts.catatan;
    } else {
        catEl.textContent = '';
        catEl.className = 'hidden';
    }

    const btnBatal = document.getElementById('btnKonfBatal');
    const btnYa = document.getElementById('btnKonfYa');
    btnBatal.classList.toggle('hidden', !!opts.hanyaInfo);
    btnBatal.textContent = opts.labelBatal || 'Batal';
    btnYa.className = `px-4 py-2 ${tema.btn} font-bold rounded-lg shadow-sm text-xs transition-colors`;
    btnYa.textContent = opts.labelYa || (opts.hanyaInfo ? 'Mengerti' : 'Ya, Lanjutkan');

    modal.classList.remove('hidden');
    setTimeout(() => btnYa.focus(), 50);
    return new Promise((resolve) => { _konfResolver = resolve; });
}

function tampilPeringatan(judul, pesan, tipe = 'warning') {
    return tanyaKonfirmasi({ judul, pesan, tipe, hanyaInfo: true, labelYa: 'Mengerti' });
}

function keluarSistem() {
    const t = sessionStorage.getItem('sesi_token');
    if (t && CONFIG.SUPABASE_URL) {
        try {
            fetch(String(CONFIG.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/rpc/erp_api', {
                method: 'POST',
                keepalive: true,
                headers: typeof supabaseHeaders_ === 'function' ? supabaseHeaders_() : { 'Content-Type': 'application/json', 'apikey': CONFIG.SUPABASE_KEY },
                body: JSON.stringify({ p_payload: { action: 'logout', token: t, tahunAnggaran: Number(CONFIG.TAHUN_ANGGARAN) || 2027 } })
            }).catch(() => {});
        } catch (e) {}
    }
    sessionStorage.clear(); sesiAktif = { role: "", username: "", namaLengkap: "", nip: "", unitKerja: "", email: "", wa: "" };
    window.location.reload();
}

// Download Backup Lengkap Multi-Sheet Excel (.xlsx) dari Supabase (khusus SUPER_ADMIN)
async function unduhBackupLengkapExcel() {
    if (sesiAktif.role !== 'SUPER_ADMIN') { showToast('Hanya SUPER_ADMIN yang dapat mengunduh backup lengkap.', 'warning'); return; }
    if (typeof XLSX === 'undefined') { showToast('Library Excel belum termuat, coba beberapa detik lagi.', 'warning'); return; }
    setBusyOverlay(true, 'Menyiapkan Backup Excel...', 'Mengambil seluruh data TA ' + String(CONFIG.TAHUN_ANGGARAN || 2027) + ' dari Supabase...');
    try {
        const res = await apiPost({ action: 'export_backup_all' });
        if (res.status !== 'success' || !res.data) { showToast('Gagal mengambil backup: ' + (res.message || ''), 'error'); return; }
        const d = res.data;
        const ta = String(res.tahunAnggaran || CONFIG.TAHUN_ANGGARAN || 2027);
        const wb = XLSX.utils.book_new();
        const addSheet = (nama, arr, cols) => {
            const rows = (arr || []).map(item => cols.map(c => item[c] === null || item[c] === undefined ? '' : item[c]));
            const ws = XLSX.utils.aoa_to_sheet([cols, ...rows]);
            XLSX.utils.book_append_sheet(wb, ws, nama.slice(0, 31));
        };
        addSheet('Data_SPJ', d.spj, ['id','createdAt','npd','jenisSurat','pptk','emailPptk','wa','unitKerja','program','kegiatan','subKegiatan','uraian','nominal','status','noPb','tglPb','namaCv','tahap','kodeBap','noAntreanLs','statusArsip','noOrdner','linkKeuangan','linkSpj','linkRevisi']);
        addSheet('DB_KONTRAK_LS', d.kontrakLS, ['kodeSpj','noBap','tglBap','noKontrak','tglKontrak','tahapBayar','pptk','pelaksana','program','kegiatan','subKegiatan','uraian','nilaiKontrak','addNilai','nilaiKontrakAktif','persenBayar','nilaiBayar','potRetensi','pembayaranBapIni','dak','dau','dpp','ppn','jenisPph','nilaiPph','nilaiBersih','kodeBerkas']);
        addSheet('DB_PENCAIRAN_LS', d.rekapPencairanLs, ['noKontrak','kodeBerkas','spmUm','ppnUm','pphUm','spmTermin','ppnTermin','pphTermin','catatan','diubah','oleh']);
        addSheet('DB_PB_HEADER', d.pbHeader, ['idPb','noPbUrut','noPbLengkap','tglPb','sumber','idSpj','noNpd','noSpj','noSpm','subKegiatan','uraian','totalBruto','totalPajak','totalPotBank','totalNetto','statusPb','tglCair','linkBuktiPb']);
        addSheet('DB_PB_DETAIL', d.pbDetail, ['idDetail','idPb','noUrut','keterangan','namaPenerima','noRek','bank','npwpNik','bruto','jenisPajak','dpp','potPajak','potBank','netto']);
        addSheet('DB_BKU', d.bkuList, ['noUrut','tgl','jenis','uraian','noBukti','noNpd','noSpm','penerimaan','penarikanTunai','penarikanNonTunai','jumlahPenarikan','keterangan']);
        addSheet('DB_KWT_GU', d.kwtList, ['noKwtUrut','noKwtLengkap','tglPb','noPbLengkap','subKegiatan','uraian','nominal','penerima']);
        addSheet('DB_PAJAK_GU', d.pajakGuList, ['tglPb','noPbLengkap','noSpm','noSp2d','uraianBelanja','bulan','jenisSpm','jenisPajak','dpp','jumlahPajak','namaRekanan','npwpNik','ntpn','idBilling','statusLapor']);
        addSheet('DB_DOK_SPM', d.dokSpmList, ['idDok','jenis','varianChecklist','noSpm','tglSpm','noSpp','tglSpp','noSptjmSpp','noSkppd','penerima','uraian','nilaiKotor','nilaiPotongan','nilaiBersih','catatan']);
        addSheet('DB_REKAP_SPM', d.rekapSpmList, ['idRekap','jenis','noRekapLengkap','tglRekap','totalKotor','totalPotongan','totalBersih','catatan']);
        addSheet('DB_PENYEDIA', d.penyediaCV, ['pelaksana','direktur','jabatan','npwp','alamat','bank','noRek','aktaNo','aktaTgl']);
        addSheet('DB_AKUN', d.akun, ['namaLengkap','username','role','nip','status','unitKerja','email','wa']);
        const refRows = [];
        Object.keys(d.referensi || {}).forEach(p => Object.keys(d.referensi[p] || {}).forEach(k => (d.referensi[p][k] || []).forEach(s => refRows.push({ program: p, kegiatan: k, subKegiatan: s }))));
        addSheet('DB_REFERENSI', refRows, ['program','kegiatan','subKegiatan']);
        const tglStamp = new Date().toISOString().slice(0, 10).replace(/-/g, '');
        const fname = `BACKUP_ERP_DISPERKIMTAN_TA${ta}_${tglStamp}.xlsx`;
        XLSX.writeFile(wb, fname);
        showToast('Backup lengkap berhasil diunduh: ' + fname, 'success', 4500);
    } catch (err) {
        if (String(err.message) !== 'Sesi berakhir') showToast('Gagal membuat backup: ' + err.message, 'error');
    } finally {
        setBusyOverlay(false);
    }
}

// ================== AKUN SAYA (PROFIL MANDIRI & GANTI PASSWORD) ==================
function perbaruiBadgeSidebar() {
    const list = Array.isArray(spjData) ? spjData : [];
    const role = sesiAktif.role;
    const isPptk = role === 'PPTK';
    const milikSaya = (x) => !isPptk || (typeof isPemilikSpj === 'function' ? isPemilikSpj(x) : String(x.pptk || '').trim().toLowerCase() === String(sesiAktif.namaLengkap || '').trim().toLowerCase());

    const guCnt = list.filter(x => x.jenisSurat === 'GU' && milikSaya(x) && (isPptk ? x.status === 'REVISI' : ['BELUM_DIPROSES', 'SUDAH_REVISI'].includes(x.status))).length;
    const lsCnt = list.filter(x => x.jenisSurat === 'LS' && milikSaya(x) && (isPptk ? x.status === 'REVISI' : ['BELUM_DIPROSES', 'SUDAH_REVISI'].includes(x.status))).length;
    const pbCnt = list.filter(x => (x.jenisSurat === 'GU' && x.status === 'DISETUJUI') || (x.jenisSurat === 'LS' && x.jalurLs === 'BENDAHARA' && x.status === 'CAIR_SP2D')).length;
    const arsipCnt = list.filter(x => {
        const clear = (x.jenisSurat === 'GU' && x.status === 'SUDAH DIPINDAHBUKUKAN')
            || (x.jenisSurat === 'LS' && (x.jalurLs || 'PIHAK_KETIGA') === 'PIHAK_KETIGA' && x.status === 'CAIR_SP2D')
            || (x.jenisSurat === 'LS' && x.jalurLs === 'BENDAHARA' && x.status === 'SUDAH DIPINDAHBUKUKAN');
        return clear && String(x.statusArsip || 'BELUM') !== 'SUDAH_DIARSIPKAN';
    }).length;

    const setB = (idBadge, idDot, n) => {
        const b = document.getElementById(idBadge);
        const d = document.getElementById(idDot);
        if (b) { b.textContent = n > 99 ? '99+' : String(n); b.classList.toggle('hidden', n <= 0); }
        if (d) d.classList.toggle('has-count', n > 0);
    };
    setB('sb-badge-gu', 'sb-dot-gu', guCnt);
    setB('sb-badge-ls', 'sb-dot-ls', lsCnt);
    setB('sb-badge-pb', 'sb-dot-pb', pbCnt);
    setB('sb-badge-arsip', 'sb-dot-arsip', arsipCnt);
    const dpaBadge = document.getElementById('sb-badge-dpa');
    if (dpaBadge) {
        const refAktifCnt = (window.DATABASE_REFERENSI_DETAIL || []).filter(r => r.aktif !== false && (Number(r.pagu) || 0) > 0).length;
        dpaBadge.textContent = String(refAktifCnt);
        dpaBadge.classList.toggle('hidden', refAktifCnt <= 0);
    }
}

const _DESKRIPSI_SPIP_ROLE = {
    PPTK: 'Berwenang mengajukan SPJ GU & LS atas nama sendiri, mengunggah/merevisi berkas, dan memantau realisasi kegiatan. Tidak dapat memverifikasi SPJ sendiri (SPIP PP 60/2008).',
    STAFF_PPK: 'Operator penyiapan dokumen: mengelola Modul BAP LS, Master Penyedia/CV, mencatat No./Tgl SPM (PROSES_SPM), dan menyiapkan Kelengkapan SPP/SPM luar SIPD. Tidak memiliki hak persetujuan verifikasi SPJ.',
    VERIFIKATOR: 'PPK-SKPD & Tim Pembantu Verifikasi (Pola 1): berwenang menguji kelengkapan dan memutuskan SETUJUI / REVISI / TOLAK SPJ GU & LS, mengelola Kelengkapan Gaji (GD), serta melihat seluruh modul secara read-only. Dilindungi Kunci Anti Self-Approval.',
    BENDAHARA: 'Berwenang mengelola Pemindahbukuan (Surat PB Bank Jatim), unggah Bukti PB Sah, BKU, Kwitansi GU, Rekap Pajak GU, mencatat SP2D, dan Master Penerima PB. Hak persetujuan verifikasi SPJ dicabut demi pemisahan fungsi.',
    STAFF_KEUANGAN: 'Pengelola Arsip SPJ Clear: mengunduh paket berkas final, menata ordner/rak, dan mencatat status arsip SPJ yang telah selesai/cair.',
    PIMPINAN: 'Pengguna Anggaran (Kepala Dinas): akses pemantauan eksekutif penuh secara read-only pada Dashboard, Pohon Anggaran, SPJ, BAP, Pindahbuku, dan Arsip.',
    SUPER_ADMIN: 'Administrator Teknis ERP: mengelola Master Akun, Program/Sub Kegiatan SIPD, Pagu & Aturan Sisdur 2027, Backup, dan Kesehatan Database. Tidak memiliki hak menyetujui/menolak verifikasi SPJ.'
};

let _profilAktivitasLoaded = false;

function bukaModalAkunSaya(tab) {
    const dd = document.getElementById('profileDropdown'); if (dd) dd.classList.add('hidden');
    const inisial = ambilInisialNama(sesiAktif.namaLengkap);
    const avLg = document.getElementById('profilAvatarLg'); if (avLg) avLg.textContent = inisial;
    const bnNm = document.getElementById('profilBannerNama'); if (bnNm) bnNm.textContent = sesiAktif.namaLengkap || '-';
    const bnRl = document.getElementById('profilBannerRole'); if (bnRl) bnRl.textContent = 'ROLE: ' + (sesiAktif.role || '-');
    const bnNip = document.getElementById('profilBannerNip'); if (bnNip) bnNip.textContent = sesiAktif.nip ? ('NIP ' + sesiAktif.nip) : ('User: ' + (sesiAktif.username || '-'));

    const subBagian = [sesiAktif.jabatan, sesiAktif.pangkatGol].filter(Boolean).join(' · ') || (sesiAktif.unitKerja || sesiAktif.role);
    document.getElementById('akunSayaSub').textContent = subBagian;
    document.getElementById('profilNamaTxt').textContent = sesiAktif.namaLengkap || '-';
    document.getElementById('profilRoleTxt').textContent = sesiAktif.role || '-';
    document.getElementById('profilUserTxt').textContent = sesiAktif.username || '-';
    document.getElementById('profilNipTxt').textContent = sesiAktif.nip || '-';
    const jEl = document.getElementById('profilJabatanTxt'); if (jEl) jEl.textContent = sesiAktif.jabatan || '-';
    const pEl = document.getElementById('profilPangkatTxt'); if (pEl) pEl.textContent = sesiAktif.pangkatGol || sesiAktif.statusKepegawaian || '-';

    // Info Rekening Pribadi Tersamar (Master Penerima PB)
    const rekTxt = document.getElementById('profilRekeningTxt');
    if (rekTxt) {
        const rp = sesiAktif.rekeningPribadi;
        if (rp && rp.noRekMasked) {
            rekTxt.textContent = (rp.bank || 'Bank Jatim') + ' · ' + rp.noRekMasked;
        } else {
            rekTxt.textContent = 'Belum tertaut di Master Penerima PB';
        }
    }

    setSelectValue(document.getElementById('profilUnitKerja'), sesiAktif.unitKerja || '');
    document.getElementById('profilEmail').value = sesiAktif.email || '';
    document.getElementById('profilWa').value = sesiAktif.wa || '';

    document.getElementById('pwLamaInput').value = '';
    document.getElementById('pwBaruInput').value = '';
    document.getElementById('pwKonfirmInput').value = '';
    evaluasiKekuatanSandi();
    const chk = document.getElementById('chkLihatPwMandiri'); if (chk) { chk.checked = false; toggleLihatPwMandiri(); }
    const msg = document.getElementById('pwMandiriPesan'); if (msg) { msg.classList.add('hidden'); msg.textContent = ''; }

    // Kartu Pindah Peran Terhubung di Tab 2
    const swCard = document.getElementById('profilSwitchRoleCard');
    const swDesc = document.getElementById('profilSwitchRoleDesc');
    const swBtnTxt = document.getElementById('profilSwitchRoleBtnTxt');
    const terkait = String(sesiAktif.akunTerkait || '').trim();
    if (swCard) {
        swCard.classList.toggle('hidden', !terkait);
        if (terkait) {
            if (swDesc) swDesc.textContent = `Anda memiliki akun terpisah (${terkait}) untuk pemisahan peran harian/teknis sesuai SPIP.`;
            if (swBtnTxt) swBtnTxt.textContent = 'Pindah ke ' + terkait;
        }
    }

    // Ringkasan SPIP di Tab 3
    const spipIsi = document.getElementById('profilSpipIsi');
    if (spipIsi) spipIsi.textContent = _DESKRIPSI_SPIP_ROLE[sesiAktif.role] || 'Akses mengikuti hak peran yang ditetapkan Super Admin.';

    _profilAktivitasLoaded = false;
    switchTabAkunSaya(tab || 'profil');
    openModal('modalAkunSaya');
}

function switchTabAkunSaya(tab) {
    const t = ['profil', 'password', 'aktivitas'].includes(tab) ? tab : 'profil';
    document.getElementById('tabAkunSayaProfil').classList.toggle('hidden', t !== 'profil');
    document.getElementById('tabAkunSayaPassword').classList.toggle('hidden', t !== 'password');
    const tAkt = document.getElementById('tabAkunSayaAktivitas');
    if (tAkt) tAkt.classList.toggle('hidden', t !== 'aktivitas');

    const mapBtn = {
        profil: document.getElementById('btnTabSayaProfil'),
        password: document.getElementById('btnTabSayaPassword'),
        aktivitas: document.getElementById('btnTabSayaAktivitas')
    };
    Object.keys(mapBtn).forEach(k => {
        const b = mapBtn[k]; if (!b) return;
        const on = (k === t);
        b.className = 'px-3.5 py-2.5 text-xs transition-colors border-b-2 whitespace-nowrap '
            + (on ? 'font-bold border-sipd-blue text-sipd-blue bg-white' : 'font-semibold border-transparent text-slate-500 hover:text-sipd-blue');
    });

    if (t === 'password') setTimeout(() => { const el = document.getElementById('pwLamaInput'); if (el) el.focus(); }, 80);
    if (t === 'aktivitas' && !_profilAktivitasLoaded) muatAktivitasProfilSaya(false);
}

function evaluasiKekuatanSandi() {
    const inp = document.getElementById('pwBaruInput');
    const bar = document.getElementById('pwStrengthBar');
    const txt = document.getElementById('pwStrengthText');
    if (!inp || !bar || !txt) return;
    const v = String(inp.value || '');
    if (!v) {
        bar.style.width = '0%';
        bar.className = 'h-full bg-slate-300 transition-all duration-200';
        txt.className = 'text-[10px] text-slate-400 mt-0.5 font-semibold';
        txt.textContent = 'Gunakan kombinasi huruf besar, kecil, angka & simbol.';
        return;
    }
    let skor = 0;
    if (v.length >= 8) skor++;
    if (v.length >= 12) skor++;
    if (/[a-z]/.test(v) && /[A-Z]/.test(v)) skor++;
    if (/[0-9]/.test(v)) skor++;
    if (/[^A-Za-z0-9]/.test(v)) skor++;

    if (v.length < 8 || skor <= 2) {
        bar.style.width = '33%'; bar.className = 'h-full bg-red-500 transition-all duration-200';
        txt.className = 'text-[10px] text-red-600 mt-0.5 font-bold';
        txt.textContent = v.length < 8 ? 'Terlalu pendek (minimal 8 karakter)' : 'Sandi lemah — tambahkan huruf besar, angka, atau simbol';
    } else if (skor <= 3) {
        bar.style.width = '68%'; bar.className = 'h-full bg-amber-500 transition-all duration-200';
        txt.className = 'text-[10px] text-amber-600 mt-0.5 font-bold';
        txt.textContent = 'Sandi cukup kuat';
    } else {
        bar.style.width = '100%'; bar.className = 'h-full bg-emerald-500 transition-all duration-200';
        txt.className = 'text-[10px] text-emerald-600 mt-0.5 font-bold';
        txt.textContent = 'Sandi sangat kuat ✓';
    }
}

function keluarPerangkatLain() {
    const btn = document.getElementById('btnKeluarPerangkatLain');
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Memproses...'; }
    apiPost({ action: 'sesi_keluar_lain' })
        .then(res => {
            if (res.status !== 'success') { showToast(res.message || 'Gagal mengeluarkan sesi lain.', 'error'); return; }
            const n = Number(res.dihapus) || 0;
            showToast(n > 0 ? `${n} sesi perangkat lain berhasil dikeluarkan.` : 'Tidak ada sesi aktif di perangkat lain.', 'success');
            _profilAktivitasLoaded = false;
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Gagal: ' + e.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

function muatAktivitasProfilSaya(paksa) {
    if (_profilAktivitasLoaded && !paksa) return;
    const wadah = document.getElementById('profilLogList');
    if (wadah) wadah.innerHTML = '<div class="p-4 text-center text-slate-400"><i class="fa-solid fa-spinner fa-spin me-1"></i> Memuat 5 aktivitas terakhir...</div>';
    apiPost({ action: 'profil_aktivitas_saya' }, { silent: true })
        .then(res => {
            if (res.status !== 'success') {
                if (wadah) wadah.innerHTML = '<div class="p-4 text-center text-red-500">' + escapeHtml(res.message || 'Gagal memuat aktivitas.') + '</div>';
                return;
            }
            _profilAktivitasLoaded = true;
            const st = res.stats || {};
            const setT = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = String(val ?? 0); };
            setT('pStatLog', st.totalLogSaya || 0);
            setT('pStatAjukan', st.spjDiajukan || 0);
            setT('pStatSetuju', st.spjDisetujui || 0);
            setT('pStatSesi', st.sesiPerangkatSaya || 1);

            const logs = Array.isArray(res.logs) ? res.logs : [];
            if (!wadah) return;
            if (!logs.length) {
                wadah.innerHTML = '<div class="p-4 text-center text-slate-400">Belum ada catatan aktivitas di TA ' + escapeHtml(String(CONFIG.TAHUN_ANGGARAN || '2027')) + '.</div>';
                return;
            }
            wadah.innerHTML = logs.map(l => `
                <div class="px-3.5 py-2.5 flex items-start justify-between gap-3 hover:bg-slate-50">
                    <div class="min-w-0">
                        <span class="inline-block px-1.5 py-0.5 rounded bg-blue-50 text-sipd-blueMid border border-blue-200 text-[9px] font-extrabold tracking-wide mr-1.5">${escapeHtml(l.jenis || 'LOG')}</span>
                        <span class="text-[11px] text-slate-700 break-words">${escapeHtml(l.detail || '-')}</span>
                    </div>
                    <span class="text-[10px] font-mono text-slate-400 shrink-0">${escapeHtml(l.waktu || '')}</span>
                </div>
            `).join('');
        })
        .catch(e => {
            if (wadah && String(e.message) !== 'Sesi berakhir') {
                wadah.innerHTML = '<div class="p-4 text-center text-red-500">Gagal memuat aktivitas: ' + escapeHtml(e.message || '') + '</div>';
            }
        });
}

async function pindahPeranTerkait() {
    const target = String(sesiAktif.akunTerkait || '').trim();
    if (!target) return;
    const ok = await tanyaKonfirmasi({
        judul: 'Pindah ke Akun Peran Terhubung?',
        pesan: `Sesi aktif (${sesiAktif.username} / ${sesiAktif.role}) akan keluar terlebih dahulu dan halaman login akan langsung diarahkan ke username "${target}". Lanjutkan?`,
        tipe: 'info',
        labelYa: 'Ya, Pindah Peran'
    });
    if (!ok) return;
    const t = sessionStorage.getItem('sesi_token');
    if (t && CONFIG.SUPABASE_URL) {
        try {
            fetch(String(CONFIG.SUPABASE_URL).replace(/\/+$/, '') + '/rest/v1/rpc/erp_api', {
                method: 'POST', keepalive: true,
                headers: typeof supabaseHeaders_ === 'function' ? supabaseHeaders_() : { 'Content-Type': 'application/json', 'apikey': CONFIG.SUPABASE_KEY },
                body: JSON.stringify({ p_payload: { action: 'logout', token: t, tahunAnggaran: Number(CONFIG.TAHUN_ANGGARAN) || 2027 } })
            }).catch(() => {});
        } catch (e) {}
    }
    sessionStorage.clear();
    try {
        sessionStorage.setItem('login_prefill_user', target);
        sessionStorage.setItem('login_flash_msg', 'Masukkan kata sandi untuk akun peran terhubung: ' + target);
    } catch (e) {}
    window.location.reload();
}

function toggleLihatPwMandiri() {
    const show = !!(document.getElementById('chkLihatPwMandiri') && document.getElementById('chkLihatPwMandiri').checked);
    ['pwLamaInput', 'pwBaruInput', 'pwKonfirmInput'].forEach(id => {
        const el = document.getElementById(id); if (el) el.type = show ? 'text' : 'password';
    });
}

function simpanProfilMandiri(ev) {
    ev.preventDefault();
    const unitKerja = document.getElementById('profilUnitKerja').value;
    const email = document.getElementById('profilEmail').value.trim();
    const wa = document.getElementById('profilWa').value.trim();
    const btn = document.getElementById('btnSimpanProfilSaya');
    const teksAsli = btn.textContent;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...';
    apiPost({ action: 'akun_update_profil', unitKerja, email, wa })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menyimpan profil: ' + res.message, 'error'); return; }
            if (res.user) {
                setSesiUser(res.user);
                const ak = (window.DATABASE_AKUN || []).find(a =>
                    (a.username && a.username.toLowerCase() === String(res.user.username || '').toLowerCase()) ||
                    String(a.namaLengkap || '').trim() === String(res.user.namaLengkap || '').trim()
                );
                if (ak) { ak.unitKerja = res.user.unitKerja || ''; ak.email = res.user.email || ''; ak.wa = res.user.wa || ''; }
                isiDropdownPptkUtama();
            }
            closeModal('modalAkunSaya');
            showToast('Profil & kontak tersimpan.');
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { btn.disabled = false; btn.textContent = teksAsli; });
}

function simpanPasswordMandiri(ev) {
    ev.preventDefault();
    const passwordLama = document.getElementById('pwLamaInput').value;
    const passwordBaru = document.getElementById('pwBaruInput').value;
    const konfirm = document.getElementById('pwKonfirmInput').value;
    const msg = document.getElementById('pwMandiriPesan');
    const tampilPesan = (teks, err) => {
        msg.className = 'text-xs font-medium p-2 rounded border ' + (err ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700');
        msg.textContent = teks;
    };
    if (passwordBaru.length < 8) { tampilPesan('Password baru minimal 8 karakter.', true); return; }
    if (passwordBaru !== konfirm) { tampilPesan('Konfirmasi password baru tidak cocok.', true); return; }
    if (passwordBaru === passwordLama) { tampilPesan('Password baru tidak boleh sama dengan password saat ini.', true); return; }

    const btn = document.getElementById('btnSimpanPwMandiri');
    const teksAsli = btn.textContent;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Memproses...';
    msg.classList.add('hidden');
    apiPost({ action: 'akun_ganti_password', passwordLama, passwordBaru })
        .then(res => {
            if (res.status !== 'success') { tampilPesan(res.message || 'Gagal mengganti password.', true); return; }
            if (res.token) sessionStorage.setItem('sesi_token', res.token);
            closeModal('modalAkunSaya');
            showToast('Password berhasil diganti. Sesi di perangkat lain dicabut.');
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') tampilPesan('Koneksi gagal: ' + e.message, true); })
        .finally(() => { btn.disabled = false; btn.textContent = teksAsli; });
}

// ================== CEK PASSWORD (SUPER_ADMIN) ==================
// Password tidak pernah dikirim/ditampilkan: server hanya menjawab COCOK / TIDAK COCOK.
let indexUjiPassword = -1;
function bukaUjiPassword(index) {
    const ak = (window.DATABASE_AKUN || [])[index]; if (!ak || !ak.username) return;
    indexUjiPassword = index;
    document.getElementById('ujiAkunLabel').textContent = ak.namaLengkap + ' (' + ak.username + ')';
    document.getElementById('ujiPasswordInput').value = ''; document.getElementById('ujiHasil').innerHTML = '';
    openModal('modalUjiPassword');
    setTimeout(() => document.getElementById('ujiPasswordInput').focus(), 100);
}

function jalankanUjiPassword() {
    const ak = (window.DATABASE_AKUN || [])[indexUjiPassword]; if (!ak) return;
    const inp = document.getElementById('ujiPasswordInput'), hasil = document.getElementById('ujiHasil'), btn = document.getElementById('btnUjiPassword');
    if (!inp.value) { hasil.innerHTML = '<span class="text-amber-600">Isi password yang akan diuji.</span>'; return; }
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; hasil.innerHTML = '';
    apiPost({ action: 'akun_uji_password', username: ak.username, password: inp.value })
        .then(res => {
            if (res.status !== 'success') hasil.innerHTML = '<span class="text-red-600">' + escapeHtml(res.message || 'Gagal menguji.') + '</span>';
            else hasil.innerHTML = res.cocok ? '<span class="text-emerald-600"><i class="fa-solid fa-circle-check me-1"></i>COCOK</span>' : '<span class="text-red-600"><i class="fa-solid fa-circle-xmark me-1"></i>TIDAK COCOK</span>';
            inp.value = '';
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') hasil.innerHTML = '<span class="text-red-600">Koneksi gagal.</span>'; })
        .finally(() => { btn.disabled = false; btn.textContent = 'Uji'; });
}

function auditPasswordAkun() {
    const btn = document.getElementById('btnAuditPassword'), wadah = document.getElementById('hasilAuditPassword');
    const asli = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Memeriksa...';
    apiPost({ action: 'akun_audit_password' })
        .then(res => {
            wadah.classList.remove('hidden');
            if (res.status !== 'success') { wadah.innerHTML = '<div class="p-2 bg-red-50 border border-red-200 text-red-700 text-[11px] rounded">' + escapeHtml(res.message || 'Audit gagal.') + '</div>'; return; }
            const bermasalah = res.hasil.filter(h => h.temuan);
            wadah.innerHTML = bermasalah.length
                ? '<div class="p-3 bg-red-50 border border-red-200 rounded text-[11px] text-red-800"><b>' + bermasalah.length + ' akun perlu direset:</b><ul class="list-disc ml-5 mt-1">' +
                  bermasalah.map(h => '<li><b>' + escapeHtml(h.username) + '</b> (' + escapeHtml(h.namaLengkap) + ') — ' + escapeHtml(h.temuan) + '</li>').join('') + '</ul></div>'
                : '<div class="p-3 bg-emerald-50 border border-emerald-200 rounded text-[11px] text-emerald-800"><i class="fa-solid fa-circle-check me-1"></i> ' + res.hasil.length + ' akun diperiksa: tidak ada yang memakai password awal/default.</div>';
        })
        .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
        .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
}

// ================== LUPA PASSWORD VIA OTP EMAIL ==================
let lupaUsernameTarget = '';

function bukaModalLupaPassword() {
    const uLogin = document.getElementById('username-input');
    const uLupa = document.getElementById('lupaUsernameInput');
    lupaUsernameTarget = (uLogin ? uLogin.value.trim().toLowerCase() : '');
    if (uLupa) uLupa.value = lupaUsernameTarget;
    ['lupaOtpInput', 'lupaPwBaruInput', 'lupaPwKonfirmInput'].forEach(id => {
        const el = document.getElementById(id); if (el) el.value = '';
    });
    const chk = document.getElementById('chkLihatPwLupa');
    if (chk) { chk.checked = false; toggleLihatPwLupa(); }
    sembunyiPesanLupa();
    setStepLupaPassword('minta');
    openModal('modalLupaPassword');
    setTimeout(() => { if (uLupa) uLupa.focus(); }, 80);
}

function tutupModalLupaPassword() {
    closeModal('modalLupaPassword');
}

function setStepLupaPassword(step) {
    const isMinta = step !== 'verif';
    document.getElementById('stepLupaMinta').classList.toggle('hidden', !isMinta);
    document.getElementById('stepLupaVerif').classList.toggle('hidden', isMinta);
    if (!isMinta) {
        const b = document.getElementById('lupaUserBadge');
        if (b) b.textContent = lupaUsernameTarget || '-';
        setTimeout(() => { const el = document.getElementById('lupaOtpInput'); if (el) el.focus(); }, 80);
    }
}

function sembunyiPesanLupa() {
    const box = document.getElementById('lupaPesanBox');
    if (box) { box.classList.add('hidden'); box.textContent = ''; }
}

function tampilPesanLupa(teks, tipe) {
    const box = document.getElementById('lupaPesanBox');
    if (!box) return;
    const gaya = tipe === 'ok'
        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
        : (tipe === 'info' ? 'bg-sky-50 border-sky-200 text-sky-800' : 'bg-red-50 border-red-200 text-red-700');
    box.className = 'mb-3 text-xs font-medium p-2.5 rounded border leading-relaxed ' + gaya;
    box.textContent = teks;
}

function toggleLihatPwLupa() {
    const show = !!(document.getElementById('chkLihatPwLupa') && document.getElementById('chkLihatPwLupa').checked);
    ['lupaPwBaruInput', 'lupaPwKonfirmInput'].forEach(id => {
        const el = document.getElementById(id); if (el) el.type = show ? 'text' : 'password';
    });
}

function lanjutMasukkanOtp() {
    const uname = (document.getElementById('lupaUsernameInput').value || '').trim().toLowerCase();
    if (!uname) { tampilPesanLupa('Isi Username / NIP terlebih dahulu.', 'err'); return; }
    lupaUsernameTarget = uname;
    sembunyiPesanLupa();
    setStepLupaPassword('verif');
}

function kirimPermintaanOtp(ev) {
    ev.preventDefault();
    const uname = (document.getElementById('lupaUsernameInput').value || '').trim().toLowerCase();
    if (!uname) { tampilPesanLupa('Masukkan Username / NIP Anda.', 'err'); return; }
    lupaUsernameTarget = uname;

    const btn = document.getElementById('btnKirimOtp');
    const teksAsli = btn.textContent;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Mengirim...';
    sembunyiPesanLupa();

    apiPost({ action: 'lupa_password_minta', username: uname })
        .then(res => {
            if (res.status !== 'success') { tampilPesanLupa(res.message || 'Gagal meminta kode OTP.', 'err'); return; }
            tampilPesanLupa(res.message || 'Kode OTP telah dikirim ke email terdaftar.', 'info');
            setStepLupaPassword('verif');
        })
        .catch(e => { tampilPesanLupa('Gagal terhubung ke server. Periksa koneksi lalu coba lagi.', 'err'); })
        .finally(() => { btn.disabled = false; btn.textContent = teksAsli; });
}

function prosesResetPasswordOtp(ev) {
    ev.preventDefault();
    const uname = lupaUsernameTarget || (document.getElementById('lupaUsernameInput').value || '').trim().toLowerCase();
    const otp = (document.getElementById('lupaOtpInput').value || '').replace(/\s+/g, '');
    const passwordBaru = document.getElementById('lupaPwBaruInput').value;
    const konfirm = document.getElementById('lupaPwKonfirmInput').value;

    if (!/^\d{6}$/.test(otp)) { tampilPesanLupa('Kode OTP harus berupa 6 digit angka.', 'err'); return; }
    if (passwordBaru.length < 8) { tampilPesanLupa('Password baru minimal 8 karakter.', 'err'); return; }
    if (passwordBaru !== konfirm) { tampilPesanLupa('Konfirmasi password baru tidak cocok.', 'err'); return; }

    const btn = document.getElementById('btnSimpanResetOtp');
    const teksAsli = btn.textContent;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Memproses...';
    sembunyiPesanLupa();

    apiPost({ action: 'lupa_password_reset', username: uname, otp: otp, passwordBaru: passwordBaru })
        .then(res => {
            if (res.status !== 'success') { tampilPesanLupa(res.message || 'Reset password gagal.', 'err'); return; }
            tutupModalLupaPassword();
            const uInp = document.getElementById('username-input');
            const pInp = document.getElementById('password-input');
            const pe = document.getElementById('pin-error');
            if (uInp) uInp.value = uname;
            if (pInp) { pInp.value = ''; pInp.focus(); }
            if (pe) pe.classList.add('hidden');
            showToast('Password berhasil direset! Silakan masuk dengan password baru.');
        })
        .catch(e => { tampilPesanLupa('Gagal terhubung ke server. Periksa koneksi lalu coba lagi.', 'err'); })
        .finally(() => { btn.disabled = false; btn.textContent = teksAsli; });
}


// ============================================================================
// MODUL REKAP PENCAIRAN LS (Khusus Role BENDAHARA & SUPER_ADMIN)
// Menggabungkan SPJ LS yang berstatus DISETUJUI dengan data kontrak BAP (UM & Termin)
// serta isian manual Bendahara (SPM UM, SPM Termin, dan koreksi pajak opsional).
// ============================================================================
const REKAP_LS = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const rp = (n) => formatRupiah(Math.round(Number(n) || 0));
    const isUm = (t) => t === 'UM' || t === 'UM JASA';
    const isJasa = (t) => t === 'UM JASA' || t === '100 JASA';

    let cacheBaris = [];
    let aktifRow = null;

    // Bangun daftar 1 baris per nomor kontrak/NPD LS (baik kontrak BAP maupun LS Tanpa BAP <= 50 Jt)
    function susunData() {
        const semuaSpj = spjData || [];
        const semuaKontrak = window.DATABASE_KONTRAK || [];
        const tersimpanMap = {};
        (window.DATABASE_REKAP_LS || []).forEach(r => {
            if (r && r.noKontrak) tersimpanMap[String(r.noKontrak).trim()] = r;
        });

        const spjLolos = semuaSpj.filter(x =>
            String(x.jenisSurat || '').trim() === 'LS' &&
            ['DISETUJUI', 'PROSES_SPM', 'CAIR_SP2D', 'SUDAH DIPINDAHBUKUKAN'].includes(String(x.status || ''))
        );

        const grup = {};
        const urutan = [];

        spjLolos.forEach(s => {
            const k = semuaKontrak.find(b =>
                String(b.statusBap || 'AKTIF') !== 'DIBATALKAN' && (
                    (s.kodeBap && String(b.kodeSpj) === String(s.kodeBap)) ||
                    (s.kodeBap && String(b.noKontrak).trim() === String(s.npd).trim() && String(b.tahapBayar).trim() === String(s.tahap).trim())
                )
            );
            const noK = String((k && k.noKontrak) || s.npd || '').trim();
            if (!noK) return;

            if (!grup[noK]) {
                grup[noK] = {
                    noKontrak: noK,
                    kodeBerkas: '',
                    pelaksana: (k && k.pelaksana) || s.namaCv || '-',
                    uraian: (k && k.uraian) || s.uraian || '-',
                    pptk: (k && k.pptk) || s.pptk || '-',
                    jalurLs: String(s.jalurLs || 'PIHAK_KETIGA'),
                    tanpaBap: !k && !s.kodeBap,
                    nilaiKontrak: 0,
                    nilaiUm: 0, autoPpnUm: 0, autoPphUm: 0,
                    nilaiTermin: 0, autoPpnTermin: 0, autoPphTermin: 0,
                    spjSpmUm: '', spjTglSpmUm: '', spjSp2dUm: '', spjTglSp2dUm: '',
                    spjSpmT: '', spjTglSpmT: '', spjSp2dT: '', spjTglSp2dT: '',
                    jenisPph: '',
                    tahapList: [],
                    statusList: []
                };
                urutan.push(noK);
            }

            const g = grup[noK];
            const tahap = String((k && k.tahapBayar) || s.tahap || '100%').trim();
            if (String(s.jalurLs || '') === 'BENDAHARA') g.jalurLs = 'BENDAHARA';
            if (k || s.kodeBap) g.tanpaBap = false;

            const nilaiAktif = k ? (Number(k.nilaiKontrakAktif) || Number(k.nilaiKontrak) || 0) : (Number(s.nominal) || 0);
            if (nilaiAktif > g.nilaiKontrak) g.nilaiKontrak = Math.round(nilaiAktif);
            if (k && k.kodeBerkas && !g.kodeBerkas) g.kodeBerkas = String(k.kodeBerkas).trim();
            if (tahap && g.tahapList.indexOf(tahap) === -1) g.tahapList.push(tahap);
            if (s.status && g.statusList.indexOf(s.status) === -1) g.statusList.push(s.status);

            const bayar = Math.round(Number(k ? k.pembayaranBapIni : s.nominal) || 0);
            const ppn = k ? Math.round(Number(k.ppn) || 0) : 0;
            const pph = k ? Math.round(Number(k.nilaiPph) || 0) : 0;

            if (isUm(tahap)) {
                g.nilaiUm += bayar; g.autoPpnUm += ppn; g.autoPphUm += pph;
                if (s.noSpm && !g.spjSpmUm) { g.spjSpmUm = s.noSpm; g.spjTglSpmUm = s.tglSpm || ''; }
                if (s.noSp2d && !g.spjSp2dUm) { g.spjSp2dUm = s.noSp2d; g.spjTglSp2dUm = s.tglSp2d || ''; }
            } else {
                g.nilaiTermin += bayar; g.autoPpnTermin += ppn; g.autoPphTermin += pph;
                if (s.noSpm && !g.spjSpmT) { g.spjSpmT = s.noSpm; g.spjTglSpmT = s.tglSpm || ''; }
                if (s.noSp2d && !g.spjSp2dT) { g.spjSp2dT = s.noSp2d; g.spjTglSp2dT = s.tglSp2d || ''; }
            }
            if (!g.jenisPph) {
                if (g.tanpaBap) g.jenisPph = 'Manual';
                else g.jenisPph = isJasa(tahap) || String((k && k.jenisPph) || '').includes('23') ? '23' : '4(2)';
            }
        });

        return urutan.map((noK, idx) => {
            const g = grup[noK];
            const saved = tersimpanMap[noK] || {};
            const kode = saved.kodeBerkas || g.kodeBerkas || '';
            const ppnUm = (saved.ppnUm !== null && saved.ppnUm !== undefined) ? Number(saved.ppnUm) : g.autoPpnUm;
            const pphUm = (saved.pphUm !== null && saved.pphUm !== undefined) ? Number(saved.pphUm) : g.autoPphUm;
            const ppnTermin = (saved.ppnTermin !== null && saved.ppnTermin !== undefined) ? Number(saved.ppnTermin) : g.autoPpnTermin;
            const pphTermin = (saved.pphTermin !== null && saved.pphTermin !== undefined) ? Number(saved.pphTermin) : g.autoPphTermin;

            const bersihUm = g.nilaiUm - ppnUm - pphUm;
            const bersihTermin = g.nilaiTermin - ppnTermin - pphTermin;
            const selisih = g.nilaiKontrak - g.nilaiUm - g.nilaiTermin;

            return {
                no: idx + 1,
                noKontrak: g.noKontrak,
                kodeBerkas: kode,
                pelaksana: g.pelaksana,
                uraian: g.uraian,
                pptk: g.pptk,
                jalurLs: g.jalurLs,
                tanpaBap: g.tanpaBap,
                tahapList: g.tahapList,
                statusList: g.statusList,
                nilaiKontrak: g.nilaiKontrak,
                spmUm: saved.spmUm || g.spjSpmUm || '',
                tglSpmUm: saved.tglSpmUm || g.spjTglSpmUm || '',
                sp2dUm: saved.sp2dUm || g.spjSp2dUm || '',
                tglSp2dUm: saved.tglSp2dUm || g.spjTglSp2dUm || '',
                nilaiUm: g.nilaiUm,
                spmTermin: saved.spmTermin || g.spjSpmT || '',
                tglSpmTermin: saved.tglSpmTermin || g.spjTglSpmT || '',
                sp2dTermin: saved.sp2dTermin || g.spjSp2dT || '',
                tglSp2dTermin: saved.tglSp2dTermin || g.spjTglSp2dT || '',
                nilaiTermin: g.nilaiTermin,
                selisih: selisih,
                autoPpnUm: g.autoPpnUm, autoPphUm: g.autoPphUm,
                ppnUm: ppnUm, pphUm: pphUm, bersihUm: bersihUm,
                autoPpnTermin: g.autoPpnTermin, autoPphTermin: g.autoPphTermin,
                ppnTermin: ppnTermin, pphTermin: pphTermin, bersihTermin: bersihTermin,
                jenisPph: g.jenisPph || '4(2)',
                catatan: saved.catatan || '',
                diubah: saved.diubah || '',
                oleh: saved.oleh || ''
            };
        });
    }

    function render() {
        const tbody = $('tabelRekapLsBody');
        const tfoot = $('tabelRekapLsFoot');
        if (!tbody) return;
        const jTh = $('rlsJudulTahun'); if (jTh) jTh.innerText = 'TA ' + String(CONFIG.TAHUN_ANGGARAN || '2027');

        const semua = susunData();
        cacheBaris = semua;

        let totKontrak = 0, totUm = 0, totTermin = 0, totSelisih = 0;
        let totPpn = 0, totPph = 0, totBersih = 0, belumSpm = 0, belumSp2d = 0;
        semua.forEach(r => {
            totKontrak += r.nilaiKontrak; totUm += r.nilaiUm; totTermin += r.nilaiTermin; totSelisih += r.selisih;
            totPpn += r.ppnUm + r.ppnTermin; totPph += r.pphUm + r.pphTermin; totBersih += r.bersihUm + r.bersihTermin;
            const butuhSpmUm = r.nilaiUm > 0 && !r.spmUm;
            const butuhSpmT  = r.nilaiTermin > 0 && !r.spmTermin;
            const butuhSp2dUm = r.nilaiUm > 0 && !r.sp2dUm;
            const butuhSp2dT  = r.nilaiTermin > 0 && !r.sp2dTermin;
            if (butuhSpmUm || butuhSpmT) belumSpm++;
            if (butuhSp2dUm || butuhSp2dT) belumSp2d++;
        });

        const bolehEditRls = bisaKelolaRekapLs();
        const role = sesiAktif.role;
        const badgeRls = $('rlsBadgeRole');
        if (badgeRls) {
            badgeRls.textContent = role === 'VERIFIKATOR' ? 'Mode Lihat & Ekspor (Verifikator)'
                : (role === 'STAFF_PPK' ? 'Staf PPK · Input SPM & SP2D'
                : (role === 'STAFF_KEUANGAN' ? 'Staf Keuangan · Input SP2D' : 'Bendahara & Admin'));
        }
        const descRls = $('rlsDescHeader');
        if (descRls) {
            descRls.innerHTML = role === 'VERIFIKATOR'
                ? 'Mode <b>Lihat &amp; Ekspor Saja</b> untuk kontrol PPK-SKPD. Input SPM dilakukan Staf PPK/Bendahara dan SP2D oleh Bendahara/Staf Keuangan/Staf PPK.'
                : (role === 'STAFF_KEUANGAN'
                    ? 'Lengkapi <b>No. &amp; Tgl SP2D</b> agar status SPJ LS menjadi <b>CAIR_SP2D</b> (sah masuk Realisasi Pagu &amp; Arsip SPJ Clear).'
                    : (role === 'STAFF_PPK'
                        ? 'Lengkapi <b>No. &amp; Tgl SPM</b> (PROSES_SPM) maupun <b>No. &amp; Tgl SP2D</b> (CAIR_SP2D). Koreksi pajak tetap dikunci untuk Bendahara.'
                        : 'Menampilkan SPJ LS yang sudah <b>DISETUJUI</b> (termasuk Non-BAP &le;50 Jt). Isi No. &amp; Tgl SPM/SP2D untuk memperbarui status pencairan.'));
        }

        const setT = (id, t) => { const el = $(id); if (el) el.innerText = t; };
        setT('rlsStatKontrak', String(semua.length));
        setT('rlsStatBelumSpm', `Belum SPM: ${belumSpm} · Belum SP2D: ${belumSp2d}`);
        setT('rlsStatNilaiKontrak', rp(totKontrak));
        setT('rlsStatSelisih', `Sisa / Selisih: ${rp(totSelisih)}`);
        setT('rlsStatBruto', rp(totUm + totTermin));
        setT('rlsStatUmTermin', `UM ${rp(totUm)} · Termin ${rp(totTermin)}`);
        setT('rlsStatPajak', rp(totPpn + totPph));
        setT('rlsStatPpnPph', `PPN ${rp(totPpn)} · PPh ${rp(totPph)}`);
        setT('rlsStatBersih', rp(totBersih));

        const q = ($('cariRekapLs') ? $('cariRekapLs').value : '').trim().toLowerCase();
        const fSpm = $('filterSpmRekapLs') ? $('filterSpmRekapLs').value : 'ALL';

        const btnReset = $('btnResetFilterRekapLs');
        const adaFilter = !!(q || fSpm !== 'ALL');
        if (btnReset) { btnReset.classList.toggle('hidden', !adaFilter); btnReset.classList.toggle('inline-flex', adaFilter); }

        const tampilData = semua.filter(r => {
            const adaSpm = !!(r.spmUm || r.spmTermin);
            const lengkapSpm = (r.nilaiUm === 0 || !!r.spmUm) && (r.nilaiTermin === 0 || !!r.spmTermin);
            const lengkapSp2d = (r.nilaiUm === 0 || !!r.sp2dUm) && (r.nilaiTermin === 0 || !!r.sp2dTermin);
            if (fSpm === 'BELUM_SPM' && lengkapSpm) return false;
            if (fSpm === 'SUDAH_SPM' && !adaSpm) return false;
            if (fSpm === 'PROSES_SPM' && !(adaSpm && !lengkapSp2d)) return false;
            if (fSpm === 'CAIR_SP2D' && !lengkapSp2d) return false;
            if (q) {
                const hay = `${r.kodeBerkas} ${r.noKontrak} ${r.pelaksana} ${r.uraian} ${r.spmUm} ${r.spmTermin} ${r.sp2dUm} ${r.sp2dTermin} ${r.pptk}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (tampilData.length === 0) {
            tbody.innerHTML = `<tr><td colspan="10" class="text-center py-10 text-slate-400 font-medium">
                <div>${adaFilter ? 'Tidak ada data LS yang cocok dengan pencarian/filter saat ini.' : 'Belum ada pengajuan SPJ LS berstatus DISETUJUI.'}</div>
                ${adaFilter ? '<button type="button" onclick="REKAP_LS.resetFilter()" class="mt-2.5 px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 rounded text-xs font-bold"><i class="fa-solid fa-rotate-left me-1"></i>Reset Filter</button>' : ''}
            </td></tr>`;
            if (tfoot) tfoot.innerHTML = '';
            return;
        }

        let sKontrak = 0, sUm = 0, sTermin = 0, sSelisih = 0, sPpnUm = 0, sPphUm = 0, sBersihUm = 0, sPpnT = 0, sPphT = 0, sBersihT = 0;
        const labelBtnEdit = role === 'STAFF_KEUANGAN' ? 'Input SP2D' : (role === 'STAFF_PPK' ? 'SPM / SP2D' : 'Input / Edit');

        const infoDokHtml = (nilai, spm, tspm, sp2d, tsp2d) => {
            if (!nilai) return '';
            let out = '';
            if (spm) {
                out += `<div class="font-mono text-[10px] text-teal-800 break-all mt-0.5"><span class="font-bold">SPM:</span> ${escapeHtml(spm)}${tspm ? ` <span class="text-slate-400">(${formatTanggalIndo(tspm)})</span>` : ''}</div>`;
            } else {
                out += `<div class="text-[10px] text-amber-600 italic mt-0.5">SPM belum diisi</div>`;
            }
            if (sp2d) {
                out += `<div class="font-mono text-[10px] text-emerald-700 break-all mt-0.5"><span class="px-1 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[9px] me-1">SP2D</span>${escapeHtml(sp2d)}${tsp2d ? ` <span class="text-emerald-600">(${formatTanggalIndo(tsp2d)})</span>` : ''}</div>`;
            } else {
                out += `<div class="text-[10px] text-slate-400 italic mt-0.5">SP2D belum terbit</div>`;
            }
            return out;
        };

        tbody.innerHTML = tampilData.map((r, i) => {
            sKontrak += r.nilaiKontrak; sUm += r.nilaiUm; sTermin += r.nilaiTermin; sSelisih += r.selisih;
            sPpnUm += r.ppnUm; sPphUm += r.pphUm; sBersihUm += r.bersihUm;
            sPpnT += r.ppnTermin; sPphT += r.pphTermin; sBersihT += r.bersihTermin;

            const kodeBadge = r.kodeBerkas
                ? `<span class="px-1.5 py-0.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-mono font-bold text-[10px]">${escapeHtml(r.kodeBerkas)}</span>`
                : `<span class="text-[10px] text-amber-600 italic">Tanpa kode</span>`;
            const nonBapBadge = r.tanpaBap ? `<span class="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded font-bold text-[9px]">Tanpa BAP &le;50jt</span>` : '';
            const jalurBadge = r.jalurLs === 'BENDAHARA' ? `<span class="px-1.5 py-0.5 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded font-bold text-[9px]">LS Bendahara</span>` : '';

            const pajakUmHtml = r.nilaiUm
                ? `<div class="font-mono text-[10px] text-slate-600">PPN: ${rp(r.ppnUm)}</div><div class="font-mono text-[10px] text-slate-500">PPh: ${rp(r.pphUm)}</div>`
                : `<span class="text-slate-300">-</span>`;
            const pajakTerminHtml = r.nilaiTermin
                ? `<div class="font-mono text-[10px] text-slate-600">PPN: ${rp(r.ppnTermin)}</div><div class="font-mono text-[10px] text-slate-500">PPh: ${rp(r.pphTermin)}</div>`
                : `<span class="text-slate-300">-</span>`;
            const selCls = r.selisih < 0 ? 'text-red-600 font-bold' : (r.selisih > 0 ? 'text-amber-700' : 'text-slate-400');

            return `<tr class="hover:bg-teal-50/30 transition-colors">
                <td class="py-3 px-2.5 text-center text-slate-500 font-medium align-top">${i + 1}</td>
                <td class="py-3 px-3 align-top max-w-[230px] whitespace-normal">
                    <div class="flex items-center gap-1 flex-wrap mb-0.5">${kodeBadge}<span class="px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-bold text-[9px] text-slate-600">PPh ${escapeHtml(r.jenisPph)}</span>${nonBapBadge}${jalurBadge}</div>
                    <div class="font-bold text-slate-800 text-[11px] break-words">${escapeHtml(r.noKontrak)}</div>
                    <div class="text-[10px] text-purple-700 font-semibold">${escapeHtml(r.pelaksana)}</div>
                    <div class="text-[10px] text-slate-400 truncate max-w-[210px]" title="${escapeHtml(r.uraian)}">${escapeHtml(r.uraian)}</div>
                </td>
                <td class="py-3 px-3 text-right align-top whitespace-nowrap">
                    <div class="font-mono font-bold text-slate-800">${rp(r.nilaiKontrak)}</div>
                    <div class="text-[10px] font-mono mt-0.5 ${selCls}">Sisa: ${rp(r.selisih)}</div>
                </td>
                <td class="py-3 px-3 align-top max-w-[200px] whitespace-normal">
                    <div class="font-mono font-bold text-slate-800">${r.nilaiUm ? rp(r.nilaiUm) : '<span class="text-slate-300 font-normal">-</span>'}</div>
                    ${infoDokHtml(r.nilaiUm, r.spmUm, r.tglSpmUm, r.sp2dUm, r.tglSp2dUm)}
                </td>
                <td class="py-3 px-3 text-right align-top whitespace-nowrap">${pajakUmHtml}</td>
                <td class="py-3 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/40 align-top whitespace-nowrap">${r.nilaiUm ? rp(r.bersihUm) : '<span class="text-slate-300 font-normal">-</span>'}</td>
                <td class="py-3 px-3 align-top max-w-[200px] whitespace-normal">
                    <div class="font-mono font-bold text-slate-800">${r.nilaiTermin ? rp(r.nilaiTermin) : '<span class="text-slate-300 font-normal">-</span>'}</div>
                    ${infoDokHtml(r.nilaiTermin, r.spmTermin, r.tglSpmTermin, r.sp2dTermin, r.tglSp2dTermin)}
                </td>
                <td class="py-3 px-3 text-right align-top whitespace-nowrap">${pajakTerminHtml}</td>
                <td class="py-3 px-3 text-right font-mono font-bold text-emerald-700 bg-emerald-50/40 align-top whitespace-nowrap">${r.nilaiTermin ? rp(r.bersihTermin) : '<span class="text-slate-300 font-normal">-</span>'}</td>
                <td class="py-3 px-3 text-center align-top whitespace-nowrap sticky right-0 bg-white/95 border-l border-slate-100 z-10">
                    ${bolehEditRls
                        ? `<button type="button" data-rls-kontrak="${escapeHtml(r.noKontrak)}" onclick="REKAP_LS.bukaModal(this.getAttribute('data-rls-kontrak'))" class="px-3 py-1.5 bg-teal-700 hover:bg-teal-800 text-white rounded text-[10px] font-bold shadow-sm transition-colors"><i class="fa-solid fa-pen-to-square me-1"></i>${labelBtnEdit}</button>`
                        : `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold" title="Akses lihat & ekspor saja"><i class="fa-regular fa-eye"></i>Lihat Saja</span>`}
                </td>
            </tr>`;
        }).join('');

        if (tfoot) {
            tfoot.innerHTML = `<tr>
                <td colspan="2" class="py-3 px-3 text-right uppercase tracking-wider text-[10px]">Total (${tampilData.length} Paket LS)</td>
                <td class="py-3 px-3 text-right font-mono whitespace-nowrap"><div>${rp(sKontrak)}</div><div class="text-[9px] text-slate-500">Sisa: ${rp(sSelisih)}</div></td>
                <td class="py-3 px-3 font-mono whitespace-nowrap">${rp(sUm)}</td>
                <td class="py-3 px-3 text-right font-mono whitespace-nowrap text-[10px]"><div>PPN: ${rp(sPpnUm)}</div><div>PPh: ${rp(sPphUm)}</div></td>
                <td class="py-3 px-3 text-right font-mono text-emerald-800 bg-emerald-100/60 whitespace-nowrap">${rp(sBersihUm)}</td>
                <td class="py-3 px-3 font-mono whitespace-nowrap">${rp(sTermin)}</td>
                <td class="py-3 px-3 text-right font-mono whitespace-nowrap text-[10px]"><div>PPN: ${rp(sPpnT)}</div><div>PPh: ${rp(sPphT)}</div></td>
                <td class="py-3 px-3 text-right font-mono text-emerald-800 bg-emerald-100/60 whitespace-nowrap">${rp(sBersihT)}</td>
                <td class="py-3 px-3"></td>
            </tr>`;
        }
    }

    function resetFilter() {
        if ($('cariRekapLs')) $('cariRekapLs').value = '';
        if ($('filterSpmRekapLs')) $('filterSpmRekapLs').value = 'ALL';
        render();
    }

    function bukaModal(noKontrak) {
        if (!bisaKelolaRekapLs()) { showToast('Peran Anda hanya dapat melihat & mengekspor Rekap Pencairan LS.', 'warning'); return; }
        const r = cacheBaris.find(x => x.noKontrak === noKontrak);
        if (!r) { showToast('Data LS tidak ditemukan. Muat ulang data.', 'error'); return; }
        aktifRow = r;
        $('rlsNoKontrak').value = r.noKontrak;
        $('rlsModalSub').textContent = `${r.noKontrak} · Tahap: ${r.tahapList.join(', ')}${r.tanpaBap ? ' (Tanpa BAP <= 50 Jt)' : ''}`;
        $('rlsInfoCv').textContent = r.pelaksana;
        $('rlsInfoNilai').textContent = rp(r.nilaiKontrak);
        $('rlsInfoPph').textContent = `PPh ${r.jenisPph} · ${r.jalurLs === 'BENDAHARA' ? 'LS Bendahara' : 'LS Pihak Ketiga'}`;
        $('rlsValUm').textContent = rp(r.nilaiUm);
        $('rlsValTermin').textContent = rp(r.nilaiTermin);

        $('rlsKodeBerkas').value = r.kodeBerkas || '';
        $('rlsSpmUm').value = r.spmUm || '';
        if ($('rlsTglSpmUm')) $('rlsTglSpmUm').value = r.tglSpmUm || '';
        if ($('rlsSp2dUm')) $('rlsSp2dUm').value = r.sp2dUm || '';
        if ($('rlsTglSp2dUm')) $('rlsTglSp2dUm').value = r.tglSp2dUm || '';

        $('rlsSpmTermin').value = r.spmTermin || '';
        if ($('rlsTglSpmTermin')) $('rlsTglSpmTermin').value = r.tglSpmTermin || '';
        if ($('rlsSp2dTermin')) $('rlsSp2dTermin').value = r.sp2dTermin || '';
        if ($('rlsTglSp2dTermin')) $('rlsTglSp2dTermin').value = r.tglSp2dTermin || '';

        $('rlsPpnUm').value = r.nilaiUm > 0 ? String(r.ppnUm) : '';
        $('rlsPphUm').value = r.nilaiUm > 0 ? String(r.pphUm) : '';
        $('rlsPpnTermin').value = r.nilaiTermin > 0 ? String(r.ppnTermin) : '';
        $('rlsPphTermin').value = r.nilaiTermin > 0 ? String(r.pphTermin) : '';
        $('rlsCatatan').value = r.catatan || '';

        // Kunci kolom sesuai hak role (server juga memvalidasi ulang aturan identik)
        const canSpm = bisaInputSpm();
        const canSp2d = bisaInputSp2d();
        const canPjk = bisaKoreksiPajakLs();
        const setDis = (id, dis) => { const el = $(id); if (el) el.disabled = !!dis; };
        ['rlsKodeBerkas', 'rlsSpmUm', 'rlsTglSpmUm', 'rlsSpmTermin', 'rlsTglSpmTermin'].forEach(id => setDis(id, !canSpm));
        ['rlsSp2dUm', 'rlsTglSp2dUm', 'rlsSp2dTermin', 'rlsTglSp2dTermin'].forEach(id => setDis(id, !canSp2d));
        ['rlsPpnUm', 'rlsPphUm', 'rlsPpnTermin', 'rlsPphTermin'].forEach(id => setDis(id, !canPjk));
        const btnRstPjk = $('btnResetPajakRls');
        if (btnRstPjk) btnRstPjk.classList.toggle('hidden', !canPjk);

        const hint = $('rlsRoleHint');
        if (hint) {
            if (!canSpm && canSp2d) {
                hint.innerHTML = '<i class="fa-solid fa-circle-info me-1"></i><b>Mode Staf Keuangan:</b> Anda dapat mengisi/memperbarui <b>No. &amp; Tgl SP2D</b> serta Catatan. Kolom SPM &amp; Pajak dikunci sesuai pemisahan fungsi.';
                hint.classList.remove('hidden');
            } else if (canSpm && canSp2d && !canPjk) {
                hint.innerHTML = '<i class="fa-solid fa-circle-info me-1"></i><b>Mode Staf PPK:</b> Anda dapat mengisi <b>Kode Berkas, No. &amp; Tgl SPM, serta No. &amp; Tgl SP2D</b>. Koreksi pajak dikunci khusus Bendahara.';
                hint.classList.remove('hidden');
            } else {
                hint.classList.add('hidden');
            }
        }

        hitungModal();
        openModal('modalRekapLs');
    }

    function resetPajakOtomatis() {
        if (!aktifRow || !bisaKoreksiPajakLs()) return;
        $('rlsPpnUm').value = aktifRow.nilaiUm > 0 ? String(aktifRow.autoPpnUm) : '';
        $('rlsPphUm').value = aktifRow.nilaiUm > 0 ? String(aktifRow.autoPphUm) : '';
        $('rlsPpnTermin').value = aktifRow.nilaiTermin > 0 ? String(aktifRow.autoPpnTermin) : '';
        $('rlsPphTermin').value = aktifRow.nilaiTermin > 0 ? String(aktifRow.autoPphTermin) : '';
        hitungModal();
        showToast('Nominal pajak dikembalikan ke hitungan otomatis BAP.');
    }

    function hitungModal() {
        if (!aktifRow) return;
        const val = (id, def) => {
            const raw = ($(id) ? $(id).value : '').trim();
            return raw === '' ? def : (Number(raw) || 0);
        };
        const ppnUm = aktifRow.nilaiUm > 0 ? val('rlsPpnUm', aktifRow.autoPpnUm) : 0;
        const pphUm = aktifRow.nilaiUm > 0 ? val('rlsPphUm', aktifRow.autoPphUm) : 0;
        const ppnT = aktifRow.nilaiTermin > 0 ? val('rlsPpnTermin', aktifRow.autoPpnTermin) : 0;
        const pphT = aktifRow.nilaiTermin > 0 ? val('rlsPphTermin', aktifRow.autoPphTermin) : 0;

        $('rlsBersihUm').textContent = rp(aktifRow.nilaiUm - ppnUm - pphUm);
        $('rlsBersihTermin').textContent = rp(aktifRow.nilaiTermin - ppnT - pphT);
        $('rlsSelisihModal').textContent = rp(aktifRow.selisih);
    }

    function simpan(ev) {
        ev.preventDefault();
        if (!aktifRow || !bisaKelolaRekapLs()) return;

        const gv = (id) => ($(id) ? $(id).value : '').trim();
        const spmUm = gv('rlsSpmUm'), tglSpmUm = gv('rlsTglSpmUm');
        const sp2dUm = gv('rlsSp2dUm'), tglSp2dUm = gv('rlsTglSp2dUm');
        const spmT = gv('rlsSpmTermin'), tglSpmT = gv('rlsTglSpmTermin');
        const sp2dT = gv('rlsSp2dTermin'), tglSp2dT = gv('rlsTglSp2dTermin');

        if ((spmUm && !tglSpmUm) || (!spmUm && tglSpmUm)) { showToast('No. SPM UM dan Tanggal SPM UM wajib diisi berpasangan.', 'warning'); return; }
        if ((sp2dUm && !tglSp2dUm) || (!sp2dUm && tglSp2dUm)) { showToast('No. SP2D UM dan Tanggal SP2D UM wajib diisi berpasangan.', 'warning'); return; }
        if ((spmT && !tglSpmT) || (!spmT && tglSpmT)) { showToast('No. SPM Termin dan Tanggal SPM Termin wajib diisi berpasangan.', 'warning'); return; }
        if ((sp2dT && !tglSp2dT) || (!sp2dT && tglSp2dT)) { showToast('No. SP2D Termin dan Tanggal SP2D Termin wajib diisi berpasangan.', 'warning'); return; }

        const btn = $('btnSimpanRekapLs');
        const asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...';

        const pajakKirim = (id, autoVal, adaNilai) => {
            if (!adaNilai || !bisaKoreksiPajakLs()) return '';
            const raw = ($(id).value || '').trim();
            if (raw === '') return '';
            const n = Math.round(Number(raw) || 0);
            return n === autoVal ? '' : n;
        };

        const payload = {
            action: 'rekap_ls_simpan',
            noKontrak: aktifRow.noKontrak,
            kodeBerkas: gv('rlsKodeBerkas'),
            spmUm, tglSpmUm, sp2dUm, tglSp2dUm,
            ppnUm: pajakKirim('rlsPpnUm', aktifRow.autoPpnUm, aktifRow.nilaiUm > 0),
            pphUm: pajakKirim('rlsPphUm', aktifRow.autoPphUm, aktifRow.nilaiUm > 0),
            spmTermin: spmT, tglSpmTermin: tglSpmT, sp2dTermin: sp2dT, tglSp2dTermin: tglSp2dT,
            ppnTermin: pajakKirim('rlsPpnTermin', aktifRow.autoPpnTermin, aktifRow.nilaiTermin > 0),
            pphTermin: pajakKirim('rlsPphTermin', aktifRow.autoPphTermin, aktifRow.nilaiTermin > 0),
            catatan: gv('rlsCatatan')
        };

        apiPost(payload)
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan: ' + res.message, 'error'); return; }
                closeModal('modalRekapLs');
                showToast('Data Rekap Pencairan LS tersimpan & status SPJ LS tersinkronisasi.');
                tarikDataDariServer(true);
            })
            .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    function exportExcel() {
        const data = susunData();
        if (!data.length) { showToast('Belum ada data LS yang disetujui untuk diekspor.', 'warning'); return; }
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        const head = [
            'NO', 'KODE', 'NO KONTRAK / NPD', 'JALUR LS', 'PENYEDIA', 'URAIAN PEKERJAAN',
            'NILAI', 'SPM UM', 'TGL SPM UM', 'SP2D UM', 'TGL SP2D UM', 'NILAI UM',
            'SPM TERMIN', 'TGL SPM TERMIN', 'SP2D TERMIN', 'TGL SP2D TERMIN', 'NILAI TERMIN', 'SELISIH',
            'Nilai PPN UM', 'Nilai PPh UM', 'NILAI BERSIH UM',
            'Nilai PPN Termin', 'Nilai PPh Termin', 'NILAI BERSIH TERMIN', 'PPh', 'CATATAN'
        ];
        const rows = data.map((r, i) => [
            i + 1, r.kodeBerkas || '-', r.noKontrak, r.jalurLs === 'BENDAHARA' ? 'LS Bendahara' : 'LS Pihak Ketiga',
            r.pelaksana, r.uraian,
            r.nilaiKontrak, r.spmUm, r.tglSpmUm ? formatTanggalIndo(r.tglSpmUm) : '', r.sp2dUm, r.tglSp2dUm ? formatTanggalIndo(r.tglSp2dUm) : '', r.nilaiUm,
            r.spmTermin, r.tglSpmTermin ? formatTanggalIndo(r.tglSpmTermin) : '', r.sp2dTermin, r.tglSp2dTermin ? formatTanggalIndo(r.tglSp2dTermin) : '', r.nilaiTermin, r.selisih,
            r.ppnUm, r.pphUm, r.bersihUm,
            r.ppnTermin, r.pphTermin, r.bersihTermin, r.jenisPph, r.catatan
        ]);
        const sum = (fn) => data.reduce((a, r) => a + fn(r), 0);
        rows.push([
            '', 'TOTAL', '', '', '', '',
            sum(r => r.nilaiKontrak), '', '', '', '', sum(r => r.nilaiUm),
            '', '', '', '', sum(r => r.nilaiTermin), sum(r => r.selisih),
            sum(r => r.ppnUm), sum(r => r.pphUm), sum(r => r.bersihUm),
            sum(r => r.ppnTermin), sum(r => r.pphTermin), sum(r => r.bersihTermin), '', ''
        ]);

        const namaSheet = 'PENCAIRAN ' + ta.slice(-2);
        const namaFile = `REKAP_PENCAIRAN_LS_${ta}`;
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, namaSheet);
            XLSX.writeFile(wb, namaFile + '.xlsx');
            showToast('File Excel ' + namaFile + '.xlsx berhasil diunduh.');
        } else {
            const csv = [head, ...rows].map(r => r.map(v => '"' + String(v === null || v === undefined ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = namaFile + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
            showToast('File CSV ' + namaFile + '.csv berhasil diunduh.');
        }
    }

    return { render, resetFilter, bukaModal, hitungModal, resetPajakOtomatis, simpan, exportExcel };
})();


// ============================================================================
// MODUL ARSIP SPJ CLEAR (Khusus STAFF_KEUANGAN & SUPER_ADMIN; monitoring bagi peran Keuangan/Pimpinan)
// Menampilkan HANYA SPJ yang sudah CLEAR (GU = SUDAH DIPINDAHBUKUKAN, LS = DISETUJUI),
// menyediakan tombol unduh langsung berkas final (Slot 1 + Slot 2 + Bukti PB / PDF BAP LS)
// serta pencatatan Status Arsip & Nomor Ordner / Rak.
// ============================================================================
const ARSIP_SPJ = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const isClear = (x) => {
        if (!x) return false;
        const isLs = String(x.jenisSurat || 'GU').trim() === 'LS';
        if (!isLs) return x.status === 'SUDAH DIPINDAHBUKUKAN';
        if (String(x.jalurLs || 'PIHAK_KETIGA') === 'BENDAHARA') return x.status === 'SUDAH DIPINDAHBUKUKAN';
        return x.status === 'CAIR_SP2D';
    };

    // Deteksi apakah Slot 3 berisi revisi gaya lama / Form 1-kolom (yang tidak ditandai [ARSIP LAMA - ...])
    function adaRevisiManualDiSlot3(linkRevisi) {
        const raw = String(linkRevisi || '').trim();
        if (!raw || raw === '-') return { manual: 0, arsipLama: 0 };
        let manual = 0, arsipLama = 0;
        raw.split('\n').map(l => l.trim()).filter(Boolean).forEach(line => {
            if (/\[ARSIP LAMA/i.test(line)) arsipLama++;
            else if (/https?:\/\//i.test(line)) manual++;
        });
        return { manual, arsipLama };
    }

    function cariKodeBapUntukSpj(item) {
        if (String(item.jenisSurat || '').trim() !== 'LS') return '';
        const list = window.DATABASE_KONTRAK || [];
        if (item.kodeBap && list.some(k => String(k.kodeSpj) === String(item.kodeBap))) return item.kodeBap;
        const match = list.find(k => String(k.noKontrak).trim() === String(item.npd).trim() && String(k.tahapBayar).trim() === String(item.tahap).trim());
        return match ? match.kodeSpj : '';
    }

    function tombolFileSlotHtml(textUrl, labelSingkat, warnaBtn) {
        if (!textUrl || textUrl === '-' || textUrl === '') return '';
        const lines = String(textUrl).split('\n').map(x => x.trim()).filter(Boolean);
        return lines.map((line, idx) => {
            let url = line, nama = labelSingkat;
            if (line.includes('|')) { const p = line.split('|'); url = p[0]; nama = p.slice(1).join('|'); }
            const lbl = lines.length > 1 ? `${labelSingkat} #${idx + 1}` : labelSingkat;
            return `<a href="${escapeHtml(amanUrl(url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(nama)}" class="inline-flex items-center gap-1 px-2 py-1 ${warnaBtn} border rounded text-[10px] font-bold transition-colors whitespace-nowrap"><i class="fa-solid fa-file-arrow-down text-[9px]"></i>${escapeHtml(lbl)}</a>`;
        }).join(' ');
    }

    function getDataClear() {
        return (spjData || []).filter(isClear);
    }

    function setFilter(st) {
        const el = $('filterStatusArsip');
        if (el) el.value = st || 'ALL';
        render();
    }

    function resetFilter() {
        if ($('cariArsipSpj')) $('cariArsipSpj').value = '';
        if ($('filterJenisArsip')) $('filterJenisArsip').value = 'ALL';
        if ($('filterStatusArsip')) $('filterStatusArsip').value = 'ALL';
        render();
    }

    function render() {
        const tbody = $('tabelArsipBody');
        if (!tbody) return;
        const thEl = $('arsipJudulTahun'); if (thEl) thEl.textContent = String(CONFIG.TAHUN_ANGGARAN || '2027');

        const semua = getDataClear();
        let guCnt = 0, lsCnt = 0, belum = 0, sudah = 0, totNom = 0;
        semua.forEach(x => {
            if (String(x.jenisSurat || 'GU').trim() === 'LS') lsCnt++; else guCnt++;
            if (x.statusArsip === 'SUDAH_DIARSIPKAN') sudah++; else belum++;
            totNom += Number(x.nominal) || 0;
        });
        const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };
        setT('arsipStatTotal', String(semua.length));
        setT('arsipStatJenis', `GU: ${guCnt} · LS: ${lsCnt}`);
        setT('arsipStatBelum', String(belum));
        setT('arsipStatSudah', String(sudah));
        setT('arsipStatPersen', semua.length ? `${Math.round((sudah / semua.length) * 100)}% selesai` : '0% selesai');
        setT('arsipStatNominal', formatRupiah(totNom));

        const q = ($('cariArsipSpj') ? $('cariArsipSpj').value : '').trim().toLowerCase();
        const fJns = $('filterJenisArsip') ? $('filterJenisArsip').value : 'ALL';
        const fSt = $('filterStatusArsip') ? $('filterStatusArsip').value : 'ALL';
        const adaFilter = !!(q || fJns !== 'ALL' || fSt !== 'ALL');
        const btnReset = $('btnResetFilterArsip');
        if (btnReset) { btnReset.classList.toggle('hidden', !adaFilter); btnReset.classList.toggle('inline-flex', adaFilter); }

        const tampil = semua.filter(x => {
            const jns = String(x.jenisSurat || 'GU').trim();
            if (fJns !== 'ALL' && jns !== fJns) return false;
            const stA = x.statusArsip === 'SUDAH_DIARSIPKAN' ? 'SUDAH_DIARSIPKAN' : 'BELUM';
            if (fSt !== 'ALL' && stA !== fSt) return false;
            if (q) {
                const hay = `${x.npd} ${x.pptk} ${x.unitKerja} ${x.namaCv} ${x.uraian} ${x.noOrdner} ${x.noPb} ${x.noAntreanLs}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (tampil.length === 0) {
            tbody.innerHTML = `<tr><td colspan="7" class="text-center py-10 text-slate-400 font-medium">
                <div>${adaFilter ? 'Tidak ada data arsip yang cocok dengan filter saat ini.' : 'Belum ada SPJ yang berstatus Clear (GU/LS Bendahara Selesai PB atau LS Pihak Ketiga Cair SP2D).'}</div>
                ${adaFilter ? '<button type="button" onclick="ARSIP_SPJ.resetFilter()" class="mt-2.5 px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded text-xs font-bold"><i class="fa-solid fa-rotate-left me-1"></i>Reset Filter</button>' : ''}
            </td></tr>`;
            return;
        }

        const bisaEdit = bisaKelolaArsip();
        tbody.innerHTML = tampil.map(x => {
            const jns = String(x.jenisSurat || 'GU').trim();
            const isLs = jns === 'LS';
            const jnsBadge = isLs
                ? '<span class="px-1.5 py-0.5 rounded border font-bold text-[9px] bg-purple-50 text-purple-700 border-purple-200">LS</span>'
                : '<span class="px-1.5 py-0.5 rounded border font-bold text-[9px] bg-indigo-50 text-indigo-700 border-indigo-200">GU</span>';

            const btnKeu = tombolFileSlotHtml(x.linkKeuangan, isLs ? 'Kwitansi' : 'Dokumen Keuangan', 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200');
            const btnSpj = tombolFileSlotHtml(x.linkSpj, isLs ? 'Berkas LS' : 'Dokumen SPJ GU', 'bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border-emerald-200');
            const btnPb = (x.buktiPb && String(x.buktiPb).startsWith('http'))
                ? `<button type="button" onclick="unduhBuktiPbAman({ idSpj: '${escapeHtml(String(x.id))}' }, this)" class="inline-flex items-center gap-1 px-2 py-1 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded text-[10px] font-bold whitespace-nowrap cursor-pointer"><i class="fa-solid fa-receipt text-[9px]"></i>Bukti PB</button>` : '';
            const kodeBap = cariKodeBapUntukSpj(x);
            const btnBap = kodeBap
                ? `<button type="button" onclick="BAP.preview('${escapeHtml(kodeBap)}')" class="inline-flex items-center gap-1 px-2 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 rounded text-[10px] font-bold whitespace-nowrap"><i class="fa-solid fa-file-pdf text-[9px]"></i>PDF BAP</button>` : '';

            const cekRev = adaRevisiManualDiSlot3(x.linkRevisi);
            let infoRev = '';
            if (cekRev.manual > 0) {
                infoRev = `<div class="mt-1"><span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold"><i class="fa-solid fa-triangle-exclamation"></i>Ada ${cekRev.manual} Revisi Form/Lama (Cek Detail)</span></div>`;
            } else if (cekRev.arsipLama > 0) {
                infoRev = `<div class="mt-1 text-[9px] text-slate-400"><i class="fa-solid fa-circle-check text-emerald-500 me-1"></i>Berkas di atas sudah versi final (${cekRev.arsipLama} versi lama terpisah)</div>`;
            }

            const berkasGabung = [btnKeu, btnSpj, btnPb, btnBap].filter(Boolean).join(' ') || '<span class="text-rose-500 italic text-[10px]">Berkas belum dilampirkan</span>';

            const sudahArsip = x.statusArsip === 'SUDAH_DIARSIPKAN';
            const badgeArsip = sudahArsip
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[9px]"><i class="fa-solid fa-check me-1"></i>DIARSIPKAN</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold text-[9px]">BELUM ARSIP</span>`;
            const infoOrdner = x.noOrdner ? `<div class="mt-1 text-[10px] font-mono font-bold text-sky-800">${escapeHtml(x.noOrdner)}</div>` : '';
            const infoBapTtd = (sudahArsip && isLs && kodeBap)
                ? (x.arsipBapTtd
                    ? `<div class="mt-0.5"><span class="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-bold"><i class="fa-solid fa-file-signature me-0.5"></i>Scan BAP TTD Sah</span></div>`
                    : `<div class="mt-0.5"><span class="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[9px] font-semibold">Cek Scan BAP TTD</span></div>`)
                : '';
            const infoMeta = (sudahArsip && x.tglArsip) ? `<div class="text-[9px] text-slate-400 mt-0.5">${escapeHtml(x.tglArsip)}${x.arsipOleh ? ' · ' + escapeHtml(x.arsipOleh) : ''}</div>` : '';

            const btnTandai = bisaEdit
                ? `<button type="button" onclick="ARSIP_SPJ.bukaModal('${escapeHtml(x.id)}')" class="px-2.5 py-1.5 ${sudahArsip ? 'bg-slate-600 hover:bg-slate-700' : 'bg-sky-700 hover:bg-sky-800'} text-white rounded text-[10px] font-bold shadow-sm transition-colors whitespace-nowrap"><i class="fa-solid ${sudahArsip ? 'fa-pen' : 'fa-box-archive'} me-1"></i>${sudahArsip ? 'Edit Arsip' : 'Tandai Arsip'}</button>`
                : '';

            return `<tr class="hover:bg-sky-50/30 transition-colors">
                <td class="py-3 px-3 align-top whitespace-nowrap text-slate-500">
                    <div>${formatTanggalIndo(x.createdAt)}</div>
                    ${isLs && x.tglSp2d ? `<div class="text-[9px] font-bold text-emerald-600 mt-0.5">SP2D: ${formatTanggalIndo(x.tglSp2d)}</div>` : ''}
                    ${x.tglPb ? `<div class="text-[9px] font-bold text-blue-600 mt-0.5">PB: ${formatTanggalIndo(x.tglPb)}</div>` : ''}
                </td>
                <td class="py-3 px-3 align-top max-w-[190px] whitespace-normal break-words">
                    <div class="font-bold text-slate-800">${escapeHtml(x.npd || '-')}</div>
                    <div class="flex flex-wrap gap-1 mt-1">${jnsBadge}${isLs && x.tahap ? `<span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded font-bold text-[9px]">${escapeHtml(x.tahap)}</span>` : ''}${isLs && x.noSp2d ? `<span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded font-mono font-bold text-[9px]">SP2D: ${escapeHtml(x.noSp2d)}</span>` : ''}${x.noPb ? `<span class="px-1.5 py-0.5 bg-blue-50 text-blue-700 border border-blue-200 rounded font-mono font-bold text-[9px]">PB: ${escapeHtml(x.noPb)}</span>` : ''}</div>
                </td>
                <td class="py-3 px-3 align-top max-w-[240px] whitespace-normal break-words">
                    <div class="font-bold text-slate-700">${escapeHtml(x.pptk || '-')} <span class="text-[10px] font-normal text-slate-400">(${escapeHtml(x.unitKerja || '-')})</span></div>
                    ${isLs && x.namaCv ? `<div class="text-[10px] font-bold text-purple-700 mt-0.5">${escapeHtml(x.namaCv)}</div>` : ''}
                    <div class="text-[10px] text-slate-500 line-clamp-2 mt-0.5" title="${escapeHtml(x.uraian)}">${escapeHtml(x.uraian || '-')}</div>
                </td>
                <td class="py-3 px-3 text-right font-mono font-bold text-slate-800 align-top whitespace-nowrap">${formatRupiah(x.nominal)}</td>
                <td class="py-3 px-3 align-top max-w-[280px] whitespace-normal">
                    <div class="flex flex-wrap gap-1">${berkasGabung}</div>
                    ${infoRev}
                </td>
                <td class="py-3 px-3 text-center align-top whitespace-nowrap">${badgeArsip}${infoOrdner}${infoBapTtd}${infoMeta}</td>
                <td class="py-3 px-3 text-center align-top whitespace-nowrap sticky right-0 bg-white/95 border-l border-slate-100 z-10 space-x-1">
                    ${btnTandai}<button type="button" onclick="bukaModalVerifikasi('${escapeHtml(x.id)}')" class="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-[10px] font-bold transition-colors" title="Lihat detail &amp; riwayat versi lama"><i class="fa-solid fa-folder-open"></i></button>
                </td>
            </tr>`;
        }).join('');
    }

    function bukaModal(id) {
        if (!bisaKelolaArsip()) { showToast('Hanya STAFF_KEUANGAN atau SUPER_ADMIN yang dapat menandai arsip.', 'warning'); return; }
        const item = (spjData || []).find(x => String(x.id) === String(id));
        if (!item) { showToast('Data SPJ tidak ditemukan.', 'error'); return; }
        $('arsipIdSpj').value = item.id;
        $('arsipModalSub').textContent = `${item.jenisSurat || 'GU'} · ${item.npd || '-'} (${formatRupiah(item.nominal)})`;
        $('arsipInfoPihak').textContent = (item.pptk || '-') + (item.namaCv ? ' / ' + item.namaCv : '');
        $('arsipInfoUraian').textContent = item.uraian || '-';
        $('arsipStatusInput').value = item.statusArsip === 'SUDAH_DIARSIPKAN' ? 'SUDAH_DIARSIPKAN' : 'SUDAH_DIARSIPKAN';
        if (item.statusArsip === 'SUDAH_DIARSIPKAN') $('arsipStatusInput').value = 'SUDAH_DIARSIPKAN';
        $('arsipOrdnerInput').value = item.noOrdner || '';
        const adaBap = String(item.jenisSurat || '') === 'LS' && !!cariKodeBapUntukSpj(item);
        const boxBapTtd = $('boxArsipBapTtd');
        if (boxBapTtd) boxBapTtd.classList.toggle('hidden', !adaBap);
        if ($('arsipBapTtdChk')) $('arsipBapTtdChk').checked = !!item.arsipBapTtd;
        openModal('modalArsipSpj');
        setTimeout(() => { if ($('arsipOrdnerInput')) $('arsipOrdnerInput').focus(); }, 60);
    }

    function simpan(ev) {
        ev.preventDefault();
        if (!bisaKelolaArsip()) return;
        const id = $('arsipIdSpj').value;
        const statusArsip = $('arsipStatusInput').value;
        const noOrdner = ($('arsipOrdnerInput').value || '').trim();
        const btn = $('btnSimpanArsipSpj');
        const asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...';

        const arsipBapTtd = !!($('arsipBapTtdChk') && !$('boxArsipBapTtd').classList.contains('hidden') && $('arsipBapTtdChk').checked);
        apiPost({ action: 'arsip_spj_simpan', id, statusArsip, noOrdner, arsipBapTtd })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan status arsip: ' + res.message, 'error'); return; }
                closeModal('modalArsipSpj');
                showToast(statusArsip === 'SUDAH_DIARSIPKAN' ? 'SPJ berhasil ditandai sudah diarsipkan.' : 'Status arsip dibatalkan.');
                tarikDataDariServer(true);
            })
            .catch(e => { if (String(e.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + e.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    function exportExcel() {
        const data = getDataClear();
        if (!data.length) { showToast('Belum ada SPJ Clear untuk diekspor.', 'warning'); return; }
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        const head = ['No', 'Tanggal', 'Jenis', 'No. NPD / Kontrak', 'PPTK', 'Unit Kerja', 'Penyedia / CV', 'Tahap', 'Uraian', 'Nominal (Rp)', 'No. PB', 'Tanggal PB', 'Status Arsip', 'No. Ordner / Rak', 'Tanggal Arsip', 'Petugas Arsip'];
        const rows = data.map((x, i) => [
            i + 1, formatTanggalIndo(x.createdAt), x.jenisSurat || 'GU', x.npd || '-', x.pptk || '-', x.unitKerja || '-',
            x.namaCv || '-', x.tahap || '-', x.uraian || '-', Number(x.nominal) || 0,
            x.noPb || '-', x.tglPb ? formatTanggalIndo(x.tglPb) : '-',
            x.statusArsip === 'SUDAH_DIARSIPKAN' ? 'SUDAH DIARSIPKAN' : 'BELUM',
            x.noOrdner || '-', x.tglArsip || '-', x.arsipOleh || '-'
        ]);
        const namaFile = `REKAP_ARSIP_SPJ_${ta}`;
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'ARSIP_SPJ_' + ta);
            XLSX.writeFile(wb, namaFile + '.xlsx');
            showToast('File Excel ' + namaFile + '.xlsx berhasil diunduh.');
        } else {
            const csv = [head, ...rows].map(r => r.map(v => '"' + String(v || '').replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = namaFile + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
            showToast('File CSV ' + namaFile + '.csv berhasil diunduh.');
        }
    }

    return { render, setFilter, resetFilter, bukaModal, simpan, exportExcel };
})();

// ================== PROXY UNDUH BUKTI PB AMAN (DRIVE TETAP PRIVAT KHUSUS STAF KEUANGAN) ==================
const _cacheBuktiPbBlob = {};
window._hapusCacheBuktiPb = function (idPb, idSpj) {
    [idPb ? ('PB:' + idPb) : '', idSpj ? ('SPJ:' + idSpj) : ''].filter(Boolean).forEach(k => {
        if (_cacheBuktiPbBlob[k]) {
            try { URL.revokeObjectURL(_cacheBuktiPbBlob[k].url); } catch (e) {}
            delete _cacheBuktiPbBlob[k];
        }
    });
};

async function unduhBuktiPbAman(opts, btnEl) {
    opts = opts || {};
    const idSpj = String(opts.idSpj || '').trim();
    const idPb = String(opts.idPb || '').trim();
    if (!idSpj && !idPb) return;

    const bukaItem = (item) => {
        const w = window.open(item.url, '_blank');
        if (!w) {
            const a = document.createElement('a');
            a.href = item.url;
            a.download = item.fileName || 'Bukti_PB.pdf';
            document.body.appendChild(a); a.click(); a.remove();
        }
    };

    const kunci = idSpj ? ('SPJ:' + idSpj) : ('PB:' + idPb);
    if (_cacheBuktiPbBlob[kunci]) {
        bukaItem(_cacheBuktiPbBlob[kunci]);
        return;
    }

    const asliHtml = btnEl ? btnEl.innerHTML : '';
    if (btnEl) {
        btnEl.disabled = true;
        btnEl.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Memuat...';
    }
    try {
        const res = await apiPost({ action: 'download_bukti_pb', idSpj, idPb }, { label: 'Mengambil Bukti PB Sah...' });
        if (!res || res.status !== 'success' || !res.base64) {
            showToast('Gagal membuka Bukti PB: ' + ((res && res.message) || 'Data file kosong.'), 'error');
            return;
        }
        const bin = atob(res.base64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const blob = new Blob([bytes], { type: res.mimeType || 'application/pdf' });
        const item = { url: URL.createObjectURL(blob), fileName: res.fileName || 'Bukti_PB.pdf' };
        _cacheBuktiPbBlob[kunci] = item;
        bukaItem(item);
    } catch (err) {
        if (String(err.message) !== 'Sesi berakhir') {
            showToast('Gagal mengunduh Bukti PB: ' + err.message, 'error');
        }
    } finally {
        if (btnEl) {
            btnEl.disabled = false;
            btnEl.innerHTML = asliHtml;
        }
    }
}

// ================== SISTEM NOTIFIKASI LONCENG PER AKUN (SEMUA 7 ROLE — 0 KUOTA EMAIL) ==================
const NOTIF = (() => {
    let daftarItem = [];
    let timerAuto = null;
    let pernahInisialisasi = false;
    let jejakSebelumnya = new Set();

    function kunciRead() {
        const u = String((sesiAktif && sesiAktif.username) || 'anon').toLowerCase();
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        return `erp_notif_read_v1_${u}_${ta}`;
    }
    function bacaRead() {
        try { return JSON.parse(localStorage.getItem(kunciRead()) || '{}') || {}; } catch (e) { return {}; }
    }
    function simpanRead(obj) {
        try {
            // Pangkas agar localStorage tetap ramping (maks 300 kunci terakhir)
            const keys = Object.keys(obj || {});
            if (keys.length > 300) {
                const pruned = {};
                keys.slice(-250).forEach(k => { pruned[k] = obj[k]; });
                localStorage.setItem(kunciRead(), JSON.stringify(pruned));
                return;
            }
            localStorage.setItem(kunciRead(), JSON.stringify(obj || {}));
        } catch (e) {}
    }

    function kunciDesktop() { return 'erp_notif_desktop_on'; }
    function desktopAktif() {
        try { return localStorage.getItem(kunciDesktop()) === '1' && typeof Notification !== 'undefined' && Notification.permission === 'granted'; }
        catch (e) { return false; }
    }

    function bangunDaftarNotif() {
        const role = String((sesiAktif && sesiAktif.role) || '');
        const nama = String((sesiAktif && sesiAktif.namaLengkap) || '').trim();
        if (!role) return [];

        const items = [];
        const spj = Array.isArray(spjData) ? spjData : [];
        const kontrak = Array.isArray(window.DATABASE_KONTRAK) ? window.DATABASE_KONTRAK : [];
        const rekapLs = Array.isArray(window.DATABASE_REKAP_LS) ? window.DATABASE_REKAP_LS : [];
        const pbHdr = Array.isArray(window.DATABASE_PB_HEADER) ? window.DATABASE_PB_HEADER : [];

        // Peta cepat kodeBap / noKontrak+tahap yang sudah diajukan SPJ LS
        const bapSudahSpj = new Set();
        spj.forEach(x => {
            if (String(x.jenisSurat) === 'LS') {
                if (x.kodeBap) bapSudahSpj.add(String(x.kodeBap).trim());
                bapSudahSpj.add(String(x.npd || '').trim() + '||' + String(x.tahap || '').trim());
            }
        });
        const kontrakHasBap = (k) => bapSudahSpj.has(String(k.kodeSpj || '').trim()) || bapSudahSpj.has(String(k.noKontrak || '').trim() + '||' + String(k.tahapBayar || '').trim());

        const addItem = (it) => items.push(it);
        const singkat = (s, maks = 68) => {
            const t = String(s || '-').trim();
            return t.length > maks ? t.slice(0, maks) + '…' : t;
        };

        // 1. PPTK: fokus pada pengajuan & BAP miliknya sendiri
        if (role === 'PPTK') {
            spj.filter(x => String(x.pptk || '').trim() === nama).forEach(x => {
                const st = String(x.status || '');
                const labelDok = `${x.jenisSurat || 'GU'} • ${x.npd || x.id}`;
                if (st === 'REVISI') {
                    addItem({
                        key: `spj_${x.id}_REVISI_${String(x.catatanRevisi || '').slice(0, 24)}`,
                        prio: 1,
                        warna: 'amber',
                        ikon: 'fa-solid fa-triangle-exclamation',
                        judul: 'Perlu Revisi Berkas / Data',
                        sub: `${labelDok} — ${singkat(x.catatanRevisi && x.catatanRevisi !== '-' ? x.catatanRevisi : x.uraian)}`,
                        meta: `${formatRupiah(x.nominal || 0)} • Klik untuk perbaiki`,
                        aksi: { tipe: 'spj', id: x.id }
                    });
                } else if (st === 'SUDAH DIPINDAHBUKUKAN') {
                    addItem({
                        key: `spj_${x.id}_PB_${x.noPb || x.tglPb || ''}`,
                        prio: 2,
                        warna: 'blue',
                        ikon: 'fa-solid fa-receipt',
                        judul: 'Dana Sudah Dipindahbukukan (Bukti PB Siap)',
                        sub: `${labelDok} — ${singkat(x.uraian)}`,
                        meta: `${x.noPb ? 'No. PB: ' + x.noPb + ' • ' : ''}Klik untuk unduh Bukti PB`,
                        aksi: { tipe: 'spj', id: x.id }
                    });
                } else if (st === 'DISETUJUI') {
                    addItem({
                        key: `spj_${x.id}_DISETUJUI`,
                        prio: 3,
                        warna: 'emerald',
                        ikon: 'fa-solid fa-circle-check',
                        judul: `SPJ ${x.jenisSurat || 'GU'} Disetujui Verifikator`,
                        sub: `${labelDok} — ${singkat(x.uraian)}`,
                        meta: String(x.jenisSurat) === 'GU' ? 'Serahkan berkas fisik untuk proses PB' : 'Selesai diverifikasi (masuk Rekap LS)',
                        aksi: { tipe: 'spj', id: x.id }
                    });
                } else if (st === 'DITOLAK') {
                    addItem({
                        key: `spj_${x.id}_DITOLAK`,
                        prio: 2,
                        warna: 'red',
                        ikon: 'fa-solid fa-circle-xmark',
                        judul: 'Pengajuan SPJ Ditolak',
                        sub: `${labelDok} — ${singkat(x.catatanRevisi && x.catatanRevisi !== '-' ? x.catatanRevisi : x.uraian)}`,
                        meta: formatRupiah(x.nominal || 0),
                        aksi: { tipe: 'spj', id: x.id }
                    });
                }
            });
            // BAP milik PPTK yang belum diajukan SPJ LS
            kontrak.filter(k => String(k.pptk || '').trim() === nama && !kontrakHasBap(k)).forEach(k => {
                addItem({
                    key: `bap_unsub_${k.kodeSpj}`,
                    prio: 4,
                    warna: 'purple',
                    ikon: 'fa-solid fa-file-signature',
                    judul: 'BAP LS Siap Diajukan SPJ LS',
                    sub: `${k.noKontrak} (${k.tahapBayar}) — ${singkat(k.pelaksana)}`,
                    meta: `${formatRupiah(k.pembayaranBapIni || 0)} • Klik buka Modul BAP LS`,
                    aksi: { tipe: 'menu', menu: 'BAP' }
                });
            });
        }

        // 2. VERIFIKATOR (PPK-SKPD): SPJ baru & Revisi masuk (khusus role VERIFIKATOR)
        if (role === 'VERIFIKATOR') {
            spj.filter(x => x.status === 'SUDAH_REVISI').forEach(x => {
                addItem({
                    key: `ver_rev_${x.id}_${String(x.riwayatLog || '').slice(0, 22)}`,
                    prio: 1,
                    warna: 'sky',
                    ikon: 'fa-solid fa-rotate',
                    judul: 'Revisi Masuk — Perlu Cek Ulang',
                    sub: `${x.jenisSurat || 'GU'} • ${x.npd || x.id} (${x.pptk || '-'})`,
                    meta: `${formatRupiah(x.nominal || 0)} • Status SUDAH_REVISI`,
                    aksi: { tipe: 'spj', id: x.id }
                });
            });
            spj.filter(x => x.status === 'BELUM_DIPROSES').forEach(x => {
                addItem({
                    key: `ver_new_${x.id}`,
                    prio: 2,
                    warna: 'amber',
                    ikon: 'fa-solid fa-inbox',
                    judul: `Antrean Verifikasi Baru (${x.jenisSurat || 'GU'})`,
                    sub: `${x.npd || x.id} — ${x.pptk || '-'}`,
                    meta: `${formatRupiah(x.nominal || 0)} • ${singkat(x.uraian, 40)}`,
                    aksi: { tipe: 'spj', id: x.id }
                });
            });
        }

        // 3. BENDAHARA: Antrean Siap PB (GU & LS Bendahara), Draft PB, LS Belum SPM / SP2D
        if (role === 'BENDAHARA' || role === 'SUPER_ADMIN') {
            const idSpjSudahPb = new Set(pbHdr.filter(h => h.idSpj).map(h => String(h.idSpj)));
            spj.filter(x => {
                const jns = String(x.jenisSurat || 'GU').trim();
                const siapGu = jns === 'GU' && x.status === 'DISETUJUI';
                const siapLsBen = jns === 'LS' && String(x.jalurLs || '') === 'BENDAHARA' && x.status === 'CAIR_SP2D';
                return (siapGu || siapLsBen) && !idSpjSudahPb.has(String(x.id));
            }).forEach(x => {
                const isLsB = String(x.jenisSurat) === 'LS';
                addItem({
                    key: `ben_pb_${x.id}`,
                    prio: 1,
                    warna: isLsB ? 'purple' : 'cyan',
                    ikon: 'fa-solid fa-money-bill-transfer',
                    judul: isLsB ? 'LS Bendahara (SP2D Cair) Siap PB' : 'SPJ GU Siap Dibuatkan Surat PB',
                    sub: `${x.npd || x.id} (${x.pptk || '-'}) — ${singkat(x.uraian, 45)}`,
                    meta: `${formatRupiah(x.nominal || 0)} • Klik buka Antrean PB`,
                    aksi: { tipe: 'pb', subTab: 'antrean' }
                });
            });
            pbHdr.filter(h => h.statusPb === 'MENUNGGU_BUKTI_BANK').forEach(h => {
                addItem({
                    key: `ben_draft_${h.idPb}`,
                    prio: 2,
                    warna: 'amber',
                    ikon: 'fa-solid fa-cloud-arrow-up',
                    judul: 'Draft PB Menunggu Scan Bukti Bank',
                    sub: `${h.noPbLengkap || h.idPb} — ${singkat(h.subKegiatan || h.uraian, 45)}`,
                    meta: `${formatRupiah(h.totalBruto || 0)} • Upload Bukti Sah`,
                    aksi: { tipe: 'pb', subTab: 'daftar' }
                });
            });
            spj.filter(x => String(x.jenisSurat) === 'LS' && (x.status === 'DISETUJUI' || x.status === 'PROSES_SPM')).forEach(x => {
                const belumSpm = x.status === 'DISETUJUI';
                addItem({
                    key: `ben_ls_${x.status}_${x.id}`,
                    prio: 3,
                    warna: belumSpm ? 'teal' : 'emerald',
                    ikon: belumSpm ? 'fa-solid fa-file-contract' : 'fa-solid fa-money-check-dollar',
                    judul: belumSpm ? 'SPJ LS Disetujui — Belum Diisi No. SPM' : 'SPJ LS Proses SPM — Menunggu SP2D',
                    sub: `${x.npd || x.id} (${x.tahap || 'LS'}) — ${x.namaCv || x.pptk || '-'}`,
                    meta: `${formatRupiah(x.nominal || 0)} • Klik buka Rekap LS`,
                    aksi: { tipe: 'menu', menu: 'REKAP_LS' }
                });
            });
        }

        // 4. STAFF_PPK: SPJ LS REVISI, LS Siap Input SPM/SP2D, BAP belum diajukan, Kontrak UM siap pelunasan
        if (role === 'STAFF_PPK') {
            spj.filter(x => String(x.jenisSurat) === 'LS' && (x.status === 'DISETUJUI' || x.status === 'PROSES_SPM')).forEach(x => {
                addItem({
                    key: `ppk_ls_${x.status}_${x.id}`,
                    prio: 1,
                    warna: x.status === 'DISETUJUI' ? 'teal' : 'emerald',
                    ikon: 'fa-solid fa-table-list',
                    judul: x.status === 'DISETUJUI' ? 'SPJ LS Disetujui — Siap Input SPM' : 'SPJ LS Proses SPM — Siap Input SP2D',
                    sub: `${x.npd || x.id} (${x.tahap || 'LS'}) — ${x.namaCv || x.pptk || '-'}`,
                    meta: `${formatRupiah(x.nominal || 0)} • Klik buka Rekap LS`,
                    aksi: { tipe: 'menu', menu: 'REKAP_LS' }
                });
            });
            spj.filter(x => String(x.jenisSurat) === 'LS' && x.status === 'REVISI').forEach(x => {
                addItem({
                    key: `ppk_rev_${x.id}_${String(x.catatanRevisi || '').slice(0, 20)}`,
                    prio: 2,
                    warna: 'amber',
                    ikon: 'fa-solid fa-triangle-exclamation',
                    judul: 'SPJ LS Memerlukan Revisi',
                    sub: `${x.npd || x.id} (${x.tahap || '-'}) — ${singkat(x.catatanRevisi && x.catatanRevisi !== '-' ? x.catatanRevisi : x.uraian)}`,
                    meta: `PPTK: ${x.pptk || '-'} • Cek Modul BAP LS`,
                    aksi: { tipe: 'menu', menu: 'BAP' }
                });
            });
            kontrak.filter(k => !kontrakHasBap(k)).forEach(k => {
                addItem({
                    key: `ppk_bap_${k.kodeSpj}`,
                    prio: 3,
                    warna: 'blue',
                    ikon: 'fa-solid fa-print',
                    judul: 'BAP LS Belum Diajukan SPJ oleh PPTK',
                    sub: `${k.noKontrak} (${k.tahapBayar}) — ${singkat(k.pelaksana)}`,
                    meta: `PPTK: ${k.pptk || '-'} • ${formatRupiah(k.pembayaranBapIni || 0)}`,
                    aksi: { tipe: 'menu', menu: 'BAP' }
                });
            });
            const adaPelunasan = new Set(kontrak.filter(k => k.tahapBayar === 'I (100)' || k.tahapBayar === '100 JASA').map(k => String(k.noKontrak || '').trim()));
            kontrak.filter(k => (k.tahapBayar === 'UM' || k.tahapBayar === 'UM JASA') && !adaPelunasan.has(String(k.noKontrak || '').trim())).forEach(k => {
                addItem({
                    key: `ppk_um_${k.noKontrak}`,
                    prio: 4,
                    warna: 'purple',
                    ikon: 'fa-solid fa-layer-group',
                    judul: 'Kontrak Baru Tahap UM (Belum Pelunasan 100%)',
                    sub: `${k.noKontrak} — ${singkat(k.pelaksana)}`,
                    meta: `Tahap lanjutan: ${k.tahapBayar === 'UM' ? 'I (100)' : '100 JASA'}`,
                    aksi: { tipe: 'menu', menu: 'BAP' }
                });
            });
        }

        // 5. STAFF_KEUANGAN: LS Proses SPM siap input SP2D + SPJ Clear belum diarsipkan
        if (role === 'STAFF_KEUANGAN' || role === 'SUPER_ADMIN') {
            if (role === 'STAFF_KEUANGAN') {
                spj.filter(x => String(x.jenisSurat) === 'LS' && x.status === 'PROSES_SPM').forEach(x => {
                    addItem({
                        key: `keu_sp2d_${x.id}`,
                        prio: 1,
                        warna: 'emerald',
                        ikon: 'fa-solid fa-money-check-dollar',
                        judul: 'SPJ LS Proses SPM — Siap Catat SP2D',
                        sub: `${x.npd || x.id} (${x.tahap || 'LS'}) — ${x.namaCv || x.pptk || '-'}`,
                        meta: `${formatRupiah(x.nominal || 0)} • Klik buka Rekap LS`,
                        aksi: { tipe: 'menu', menu: 'REKAP_LS' }
                    });
                });
            }
            const belumArsip = spj.filter(x => {
                const jns = String(x.jenisSurat || 'GU').trim();
                const isClear = (jns === 'GU' && x.status === 'SUDAH DIPINDAHBUKUKAN')
                    || (jns === 'LS' && String(x.jalurLs || 'PIHAK_KETIGA') === 'PIHAK_KETIGA' && x.status === 'CAIR_SP2D')
                    || (jns === 'LS' && String(x.jalurLs || '') === 'BENDAHARA' && x.status === 'SUDAH DIPINDAHBUKUKAN');
                return isClear && x.statusArsip !== 'SUDAH_DIARSIPKAN';
            });
            belumArsip.slice(0, role === 'SUPER_ADMIN' ? 6 : 25).forEach(x => {
                addItem({
                    key: `ars_${x.id}`,
                    prio: role === 'STAFF_KEUANGAN' ? 1 : 3,
                    warna: 'sky',
                    ikon: 'fa-solid fa-box-archive',
                    judul: `SPJ ${x.jenisSurat || 'GU'} Clear — Belum Diarsipkan`,
                    sub: `${x.npd || x.id} (${x.pptk || '-'}) — ${singkat(x.uraian, 42)}`,
                    meta: `${formatRupiah(x.nominal || 0)} • Klik untuk catat No. Ordner`,
                    aksi: { tipe: 'menu', menu: 'ARSIP' }
                });
            });
        }

        // 6. PIMPINAN & SUPER_ADMIN: Peringatan Pagu & Ringkasan Pencairan Terbaru
        if (role === 'PIMPINAN' || role === 'SUPER_ADMIN') {
            const real = realisasiPagu || {};
            const paguTh = Number(CONFIG.PAGU_TAHUNAN) || 0;
            const cairTh = Number(real.totalCair) || 0;
            if (paguTh > 0 && cairTh > paguTh) {
                addItem({
                    key: `pagu_minus_${cairTh}_${paguTh}`,
                    prio: 1,
                    warna: 'red',
                    ikon: 'fa-solid fa-triangle-exclamation',
                    judul: 'Peringatan: Realisasi Melebihi Pagu Tahunan',
                    sub: `Cair ${formatRupiah(cairTh)} dari Pagu ${formatRupiah(paguTh)}`,
                    meta: 'Periksa rincian triwulan di Dashboard',
                    aksi: { tipe: 'menu', menu: 'ALL' }
                });
            } else if (paguTh > 0 && (cairTh / paguTh) >= 0.85) {
                const pct = ((cairTh / paguTh) * 100).toFixed(1);
                addItem({
                    key: `pagu_85_${Math.floor(cairTh / paguTh * 20)}`,
                    prio: 2,
                    warna: 'amber',
                    ikon: 'fa-solid fa-chart-line',
                    judul: `Serapan Anggaran Mencapai ${pct}%`,
                    sub: `Realisasi cair ${formatRupiah(cairTh)} dari ${formatRupiah(paguTh)}`,
                    meta: 'Pantau sisa pagu di Dashboard',
                    aksi: { tipe: 'menu', menu: 'ALL' }
                });
            }
            if (real.luarTahun > 0) {
                addItem({
                    key: `pagu_luar_${real.luarTahun}`,
                    prio: 2,
                    warna: 'amber',
                    ikon: 'fa-regular fa-calendar-xmark',
                    judul: `${real.luarTahun} Pengajuan Bertanggal di Luar TA ${CONFIG.TAHUN_ANGGARAN}`,
                    sub: 'Belum mengurangi Pagu tahun aktif sampai tanggal disesuaikan',
                    meta: 'Periksa daftar SPJ di Dashboard',
                    aksi: { tipe: 'menu', menu: 'ALL' }
                });
            }
            if (role === 'PIMPINAN') {
                const tertunda = spj.filter(x => x.status === 'BELUM_DIPROSES' || x.status === 'SUDAH_REVISI').length;
                if (tertunda > 0) {
                    addItem({
                        key: `pim_tunda_${tertunda}`,
                        prio: 3,
                        warna: 'amber',
                        ikon: 'fa-solid fa-hourglass-half',
                        judul: `${tertunda} SPJ Menunggu Verifikasi Keuangan`,
                        sub: 'Ringkasan antrean pengajuan aktif saat ini',
                        meta: 'Klik untuk pantau di Dashboard',
                        aksi: { tipe: 'menu', menu: 'ALL' }
                    });
                }
                spj.filter(x => x.status === 'SUDAH DIPINDAHBUKUKAN' || (String(x.jenisSurat) === 'LS' && x.status === 'DISETUJUI'))
                    .slice(0, 6).forEach(x => {
                        addItem({
                            key: `pim_cair_${x.id}_${x.status}`,
                            prio: 4,
                            warna: 'emerald',
                            ikon: 'fa-solid fa-circle-check',
                            judul: `Pencairan ${x.jenisSurat || 'GU'} Selesai`,
                            sub: `${x.npd || x.id} (${x.pptk || '-'})`,
                            meta: `${formatRupiah(x.nominal || 0)} • ${x.status}`,
                            aksi: { tipe: 'spj', id: x.id }
                        });
                    });
            }
        }

        items.sort((a, b) => (a.prio || 9) - (b.prio || 9));
        return items.slice(0, 35);
    }

    function kelasWarna(w) {
        return {
            amber:   'bg-amber-100 text-amber-700 border-amber-200',
            red:     'bg-red-100 text-red-700 border-red-200',
            emerald: 'bg-emerald-100 text-emerald-700 border-emerald-200',
            blue:    'bg-blue-100 text-blue-700 border-blue-200',
            sky:     'bg-sky-100 text-sky-700 border-sky-200',
            cyan:    'bg-cyan-100 text-cyan-700 border-cyan-200',
            teal:    'bg-teal-100 text-teal-700 border-teal-200',
            purple:  'bg-purple-100 text-purple-700 border-purple-200',
            slate:   'bg-slate-100 text-slate-700 border-slate-200'
        }[w] || 'bg-slate-100 text-slate-700 border-slate-200';
    }

    function updateTombolDesktop() {
        const btn = document.getElementById('btnNotifDesktop');
        if (!btn) return;
        const on = desktopAktif();
        btn.className = on
            ? 'px-2 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-[10px] flex items-center gap-1 transition-colors'
            : 'px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-bold text-[10px] flex items-center gap-1 transition-colors';
        btn.innerHTML = `<i class="fa-solid fa-desktop text-[9px]"></i> <span>${on ? 'Desktop: AKTIF' : 'Notif Desktop'}</span>`;
    }

    function renderUI() {
        const readMap = bacaRead();
        const unreadItems = daftarItem.filter(it => !readMap[it.key]);
        const jmlUnread = unreadItems.length;

        const badge = document.getElementById('notif-badge');
        if (badge) {
            badge.textContent = jmlUnread > 99 ? '99+' : String(jmlUnread);
            badge.classList.toggle('hidden', jmlUnread === 0);
        }
        const pill = document.getElementById('notif-unread-pill');
        if (pill) {
            pill.textContent = `${jmlUnread} baru`;
            pill.classList.toggle('hidden', jmlUnread === 0);
        }
        const sub = document.getElementById('notif-role-sub');
        if (sub) {
            const rl = (sesiAktif && sesiAktif.role) ? sesiAktif.role.replace('_', ' ') : '';
            sub.textContent = `${rl} • ${daftarItem.length} pemberitahuan aktif`;
        }
        const lst = document.getElementById('notif-list');
        if (lst) {
            if (!daftarItem.length) {
                lst.innerHTML = `<div class="p-8 text-center">
                    <div class="w-10 h-10 mx-auto rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mb-2"><i class="fa-solid fa-check-double"></i></div>
                    <div class="text-xs font-bold text-slate-600">Semua beres!</div>
                    <div class="text-[11px] text-slate-400 mt-0.5">Tidak ada antrean atau pemberitahuan baru untuk akun Anda.</div>
                </div>`;
            } else {
                lst.innerHTML = daftarItem.map((it, idx) => {
                    const sudahBaca = !!readMap[it.key];
                    return `<button type="button" onclick="NOTIF.klikItem(${idx})" class="w-full text-left px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${sudahBaca ? 'bg-white hover:bg-slate-50 opacity-75' : 'bg-amber-50/40 hover:bg-amber-50/80'}">
                        <div class="w-7 h-7 rounded-lg border flex items-center justify-center text-xs shrink-0 mt-0.5 ${kelasWarna(it.warna)}"><i class="${it.ikon}"></i></div>
                        <div class="min-w-0 flex-1">
                            <div class="flex items-center justify-between gap-1.5">
                                <span class="text-[11.5px] font-bold text-slate-800 truncate">${escapeHtml(it.judul)}</span>
                                ${!sudahBaca ? '<span class="w-2 h-2 rounded-full bg-red-500 shrink-0" title="Belum dibaca"></span>' : ''}
                            </div>
                            <div class="text-[11px] text-slate-600 leading-snug mt-0.5 line-clamp-2">${escapeHtml(it.sub)}</div>
                            <div class="text-[10px] text-slate-400 mt-0.5 truncate">${escapeHtml(it.meta)}</div>
                        </div>
                    </button>`;
                }).join('');
            }
        }
        const lc = document.getElementById('notif-last-check');
        if (lc) {
            const d = new Date();
            const jam = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
            lc.innerHTML = `<i class="fa-regular fa-clock me-1"></i>Dicek ${jam} &bull; auto 2 mnt`;
        }
        updateTombolDesktop();
    }

    function perbarui(awal) {
        if (!sesiAktif || !sesiAktif.role) return;
        daftarItem = bangunDaftarNotif();
        const readMap = bacaRead();

        // Kirim Notif Desktop hanya untuk item yang benar-benar baru muncul setelah inisialisasi awal
        if (pernahInisialisasi && !awal && desktopAktif()) {
            const baruMuncul = daftarItem.filter(it => !readMap[it.key] && !jejakSebelumnya.has(it.key));
            if (baruMuncul.length) {
                try {
                    const top = baruMuncul[0];
                    const n = new Notification(
                        baruMuncul.length === 1 ? top.judul : `${baruMuncul.length} Notifikasi Baru — ERP SPJ`,
                        { body: top.sub, icon: 'icon-192.png' }
                    );
                    n.onclick = () => { window.focus(); klikItem(daftarItem.indexOf(top)); n.close(); };
                } catch (e) {}
            }
        }
        jejakSebelumnya = new Set(daftarItem.map(it => it.key));
        pernahInisialisasi = true;
        renderUI();
    }

    function toggle() {
        const pd = document.getElementById('profileDropdown'); if (pd) pd.classList.add('hidden');
        const td = document.getElementById('tampilanDropdown'); if (td) td.classList.add('hidden');
        const dd = document.getElementById('notifDropdown');
        if (!dd) return;
        const akanBuka = dd.classList.contains('hidden');
        dd.classList.toggle('hidden');
        if (akanBuka) renderUI();
    }

    function klikItem(idx) {
        const it = daftarItem[idx];
        if (!it) return;
        const readMap = bacaRead();
        readMap[it.key] = Date.now();
        simpanRead(readMap);
        const dd = document.getElementById('notifDropdown');
        if (dd) dd.classList.add('hidden');
        renderUI();

        const ak = it.aksi || {};
        if (ak.tipe === 'spj' && ak.id && typeof bukaModalVerifikasi === 'function') {
            bukaModalVerifikasi(ak.id);
        } else if (ak.tipe === 'pb') {
            setJenisTampilan('PB');
            if (ak.subTab && typeof PB !== 'undefined' && typeof PB.switchSubTab === 'function') {
                setTimeout(() => PB.switchSubTab(ak.subTab), 80);
            }
        } else if (ak.tipe === 'menu' && ak.menu) {
            setJenisTampilan(ak.menu);
        }
    }

    function tandaiSemuaDibaca() {
        const readMap = bacaRead();
        const now = Date.now();
        daftarItem.forEach(it => { readMap[it.key] = now; });
        simpanRead(readMap);
        renderUI();
        showToast('Semua notifikasi ditandai sudah dibaca.', 'info', 2200);
    }

    function cekSekarang() {
        const dd = document.getElementById('notifDropdown');
        tarikDataDariServer(true, { manual: true, includePb: sesiAktif && (sesiAktif.role === 'BENDAHARA' || sesiAktif.role === 'SUPER_ADMIN') })
            .then(() => { if (dd && !dd.classList.contains('hidden')) renderUI(); });
    }

    async function toggleDesktop() {
        if (typeof Notification === 'undefined') {
            showToast('Browser ini belum mendukung Notifikasi Desktop.', 'warning');
            return;
        }
        if (desktopAktif()) {
            try { localStorage.removeItem(kunciDesktop()); } catch (e) {}
            updateTombolDesktop();
            showToast('Notifikasi Desktop dimatikan.', 'info', 2200);
            return;
        }
        let perm = Notification.permission;
        if (perm === 'default') perm = await Notification.requestPermission();
        if (perm === 'granted') {
            try { localStorage.setItem(kunciDesktop(), '1'); } catch (e) {}
            updateTombolDesktop();
            showToast('Notifikasi Desktop aktif! Pop-up akan muncul saat ada pembaruan baru.', 'success', 3500);
        } else {
            showToast('Izin Notifikasi Desktop diblokir browser. Aktifkan dari ikon gembok di bilah alamat.', 'warning', 4500);
        }
    }

    function mulaiAutoCek() {
        if (timerAuto) clearInterval(timerAuto);
        timerAuto = setInterval(() => {
            if (document.hidden || !sessionStorage.getItem('sesi_token') || !sesiAktif || !sesiAktif.role) return;
            const adaOverlay = ['action-busy-overlay', 'global-loader', 'overlayUnggah'].some(id => {
                const el = document.getElementById(id);
                return el && !el.classList.contains('hidden') && window.getComputedStyle(el).display !== 'none';
            });
            if (adaOverlay) return;
            tarikDataDariServer(true, { silent: true, includePb: !!window._pbDataLoaded });
        }, 120000);
    }

    return { perbarui, toggle, klikItem, tandaiSemuaDibaca, cekSekarang, toggleDesktop, mulaiAutoCek };
})();

// ================== MODAL ALASAN PEMBATALAN / VOID TERCATAT (SPIP) ==================
let _resolveVoidModal = null;
function tanyaAlasanVoid(opts) {
    opts = opts || {};
    return new Promise((resolve) => {
        _resolveVoidModal = resolve;
        const jEl = document.getElementById('voidJudul');
        const pEl = document.getElementById('voidPesan');
        const dEl = document.getElementById('voidDetail');
        const inp = document.getElementById('voidAlasanInput');
        if (jEl) jEl.textContent = opts.judul || 'Batalkan Transaksi (Void)';
        if (pEl) pEl.textContent = opts.pesan || 'Transaksi yang sudah terproses/terregister tidak dihapus permanen, melainkan diberi status DIBATALKAN (Void) demi keutuhan jejak audit.';
        if (dEl) {
            const list = Array.isArray(opts.detailList) ? opts.detailList : [];
            dEl.innerHTML = list.map(([k, val]) => `<div class="flex justify-between gap-2"><span class="text-slate-500">${escapeHtml(k)}</span><span class="font-bold text-slate-800 text-right break-words">${escapeHtml(val)}</span></div>`).join('');
            dEl.classList.toggle('hidden', list.length === 0);
        }
        if (inp) inp.value = '';
        const m = document.getElementById('modalVoidAlasan');
        if (m) m.classList.remove('hidden');
        setTimeout(() => { if (inp) inp.focus(); }, 60);
    });
}
function tutupModalVoidAlasan(hasil) {
    const m = document.getElementById('modalVoidAlasan');
    if (m) m.classList.add('hidden');
    if (_resolveVoidModal) {
        const fn = _resolveVoidModal;
        _resolveVoidModal = null;
        fn(hasil);
    }
}
function konfirmasiModalVoidAlasan() {
    const inp = document.getElementById('voidAlasanInput');
    const alasan = inp ? String(inp.value || '').trim() : '';
    if (alasan.length < 5) {
        showToast('Isi alasan pembatalan minimal 5 karakter demi jejak audit.', 'warning');
        if (inp) inp.focus();
        return;
    }
    tutupModalVoidAlasan(alasan);
}



// ============================================================================
// MODUL POHON ANGGARAN / DPA SIPD LEVEL 2 (TAHAP 4 — v103 FINAL)
// Program -> Kegiatan -> Sub Kegiatan + Realisasi Cair, Proses, Sisa & Over-Pagu
// ============================================================================
const DPA_SIPD = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const rp = (n) => formatRupiah(Math.round(Number(n) || 0));
    const norm = (s) => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const ambilKode = (s) => {
        const m = String(s || '').trim().match(/^([0-9]+(?:\.[0-9A-Za-z]+){2,})/);
        return m ? m[1] : '';
    };

    let stateBuka = {}; // { 'P:<prog>': true/false, 'K:<prog>||<keg>': true/false }

    function statusSpjCair(item) {
        const jns = String(item.jenisSurat || 'GU').trim();
        const st = String(item.status || '');
        if (jns === 'LS') {
            return st === 'CAIR_SP2D' || st === 'SUDAH DIPINDAHBUKUKAN';
        }
        return st === 'SUDAH DIPINDAHBUKUKAN';
    }

    function hitungPetaRealisasiSubkeg(excludeSpjId) {
        const bySub = {};
        const byKode = {};
        const exId = excludeSpjId ? String(excludeSpjId) : '';
        (spjData || []).forEach(item => {
            if (exId && String(item.id) === exId) return;
            const st = String(item.status || '');
            if (st === 'DITOLAK' || st === 'DIBATALKAN') return;
            const subRaw = String(item.subKegiatan || '').trim();
            if (!subRaw) return;
            const nom = Math.round(Number(item.nominal) || 0);
            const cair = statusSpjCair(item);

            const addTo = (map, key) => {
                if (!key) return;
                if (!map[key]) map[key] = { cair: 0, proses: 0, jmlCair: 0, jmlProses: 0, jmlTotal: 0 };
                if (cair) { map[key].cair += nom; map[key].jmlCair++; }
                else { map[key].proses += nom; map[key].jmlProses++; }
                map[key].jmlTotal++;
            };
            addTo(bySub, norm(subRaw));
            const kd = ambilKode(subRaw);
            if (kd) addTo(byKode, kd.toLowerCase());
        });
        return { bySub, byKode };
    }

    function getDaftarSubkegMaster() {
        if (Array.isArray(window.DATABASE_REFERENSI_DETAIL) && window.DATABASE_REFERENSI_DETAIL.length) {
            return window.DATABASE_REFERENSI_DETAIL.map(r => ({
                id: r.id || 0,
                kodeSubkeg: r.kodeSubkeg || ambilKode(r.subKegiatan) || '',
                program: r.program || '',
                kegiatan: r.kegiatan || '',
                subKegiatan: r.subKegiatan || '',
                sumberDana: r.sumberDana || '',
                pagu: Math.round(Number(r.pagu) || 0),
                aktif: r.aktif !== false
            }));
        }
        return typeof daftarReferensiFlat === 'function' ? daftarReferensiFlat() : [];
    }

    function getInfoPaguSubkeg(subKegiatan, excludeSpjId) {
        const subRaw = String(subKegiatan || '').trim();
        if (!subRaw) return { found: false, pagu: 0, cair: 0, proses: 0, totalTerpakai: 0, sisa: 0 };
        const subNorm = norm(subRaw);
        const kd = ambilKode(subRaw).toLowerCase();

        const list = getDaftarSubkegMaster();
        const match = list.find(r =>
            norm(r.subKegiatan) === subNorm ||
            (kd && String(r.kodeSubkeg || '').trim().toLowerCase() === kd)
        );
        const peta = hitungPetaRealisasiSubkeg(excludeSpjId);
        const real = (kd && peta.byKode[kd]) ? peta.byKode[kd] : (peta.bySub[subNorm] || { cair: 0, proses: 0, jmlCair: 0, jmlProses: 0, jmlTotal: 0 });
        const pagu = match ? (Number(match.pagu) || 0) : 0;
        const totalTerpakai = real.cair + real.proses;
        return {
            found: !!match,
            kodeSubkeg: (match && match.kodeSubkeg) || kd || '',
            subKegiatan: (match && match.subKegiatan) || subRaw,
            sumberDana: (match && match.sumberDana) || '',
            aktif: match ? match.aktif : true,
            pagu,
            cair: real.cair,
            proses: real.proses,
            jmlTotal: real.jmlTotal,
            totalTerpakai,
            sisa: pagu - totalTerpakai
        };
    }

    function susunPohon() {
        const list = getDaftarSubkegMaster();
        const peta = hitungPetaRealisasiSubkeg('');
        const progMap = {};
        const progOrder = [];

        let totPaguAktif = 0, totCair = 0, totProses = 0, jmlSubAktif = 0, jmlOver = 0;
        const kegSetAll = new Set();

        list.forEach(r => {
            const kd = String(r.kodeSubkeg || ambilKode(r.subKegiatan) || '').toLowerCase();
            const sn = norm(r.subKegiatan);
            const real = (kd && peta.byKode[kd]) ? peta.byKode[kd] : (peta.bySub[sn] || { cair: 0, proses: 0, jmlCair: 0, jmlProses: 0, jmlTotal: 0 });
            const pagu = Number(r.pagu) || 0;
            const totalTerpakai = real.cair + real.proses;
            const sisa = pagu - totalTerpakai;
            const over = (totalTerpakai > 0 && sisa < 0);

            if (r.aktif) {
                totPaguAktif += pagu;
                jmlSubAktif++;
                kegSetAll.add(r.program + '||' + r.kegiatan);
            }
            totCair += real.cair;
            totProses += real.proses;
            if (over) jmlOver++;

            const pKey = r.program || '(Tanpa Program)';
            if (!progMap[pKey]) {
                progMap[pKey] = { program: pKey, pagu: 0, cair: 0, proses: 0, jmlSub: 0, jmlAktif: 0, kegMap: {}, kegOrder: [] };
                progOrder.push(pKey);
            }
            const pObj = progMap[pKey];
            const kKey = r.kegiatan || '(Tanpa Kegiatan)';
            if (!pObj.kegMap[kKey]) {
                pObj.kegMap[kKey] = { kegiatan: kKey, pagu: 0, cair: 0, proses: 0, subs: [] };
                pObj.kegOrder.push(kKey);
            }
            const kObj = pObj.kegMap[kKey];
            kObj.subs.push({
                ...r,
                cair: real.cair,
                proses: real.proses,
                jmlTotal: real.jmlTotal,
                totalTerpakai,
                sisa,
                over
            });
            if (r.aktif) { pObj.pagu += pagu; kObj.pagu += pagu; pObj.jmlAktif++; }
            pObj.cair += real.cair; pObj.proses += real.proses; pObj.jmlSub++;
            kObj.cair += real.cair; kObj.proses += real.proses;
        });

        const programs = progOrder.sort((a, b) => a.localeCompare(b, 'id')).map(pk => {
            const p = progMap[pk];
            p.kegiatans = p.kegOrder.sort((a, b) => a.localeCompare(b, 'id')).map(kk => {
                const k = p.kegMap[kk];
                k.subs.sort((a, b) => String(a.kodeSubkeg || a.subKegiatan).localeCompare(String(b.kodeSubkeg || b.subKegiatan), 'id'));
                k.sisa = k.pagu - k.cair - k.proses;
                return k;
            });
            p.sisa = p.pagu - p.cair - p.proses;
            return p;
        });

        return {
            programs,
            kpi: {
                totPaguAktif, totCair, totProses,
                totKomitmen: totCair + totProses,
                totSisa: totPaguAktif - totCair - totProses,
                jmlProgram: programs.filter(p => p.jmlAktif > 0).length,
                jmlKegiatan: kegSetAll.size,
                jmlSubAktif,
                jmlSubTotal: list.length,
                jmlOver
            }
        };
    }

    function toggleNode(key) {
        stateBuka[key] = stateBuka[key] === false ? true : false;
        render();
    }

    function toggleSemua(buka) {
        const { programs } = susunPohon();
        programs.forEach(p => {
            stateBuka['P:' + p.program] = !!buka;
            p.kegiatans.forEach(k => {
                stateBuka['K:' + p.program + '||' + k.kegiatan] = !!buka;
            });
        });
        render();
    }

    function lihatSpjSubkeg(subKegiatan) {
        const sub = String(subKegiatan || '').trim();
        if (!sub) return;
        const kode = ambilKode(sub) || sub.slice(0, 35);
        setJenisTampilan('ALL');
        const inp = document.getElementById('inputSearchSpj');
        if (inp) {
            inp.value = kode;
            if (typeof terapkanFilterDanSort === 'function') terapkanFilterDanSort();
            const sec = document.getElementById('sectionTabelSpj');
            if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
    }

    function render() {
        const wadah = $('dpaTreeContainer');
        if (!wadah) return;

        const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
        const btnUp = $('btnDpaUploadRka');
        if (btnUp) btnUp.classList.toggle('hidden', !isAdmin);

        const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };
        setT('dpaBannerTahun', String(CONFIG.TAHUN_ANGGARAN || '2027'));

        const { programs, kpi } = susunPohon();

        // Update 4 KPI Cards
        setT('dpaKpiPagu', rp(kpi.totPaguAktif));
        setT('dpaKpiSubCount', `${kpi.jmlProgram} Program · ${kpi.jmlKegiatan} Kegiatan · ${kpi.jmlSubAktif} Aktif (${kpi.jmlSubTotal} Total)`);
        setT('dpaKpiCair', rp(kpi.totCair));
        const pctCair = kpi.totPaguAktif > 0 ? ((kpi.totCair / kpi.totPaguAktif) * 100) : 0;
        const pctKom = kpi.totPaguAktif > 0 ? ((kpi.totKomitmen / kpi.totPaguAktif) * 100) : 0;
        setT('dpaKpiPersenCair', `${pctCair.toFixed(1)}% dari Pagu DPA`);
        setT('dpaKpiProses', rp(kpi.totProses));
        setT('dpaKpiKomitmen', `Total Komitmen: ${rp(kpi.totKomitmen)} (${pctKom.toFixed(1)}%)`);
        setT('dpaKpiSisa', rp(kpi.totSisa));
        const bar = $('dpaKpiBar');
        if (bar) {
            bar.style.width = Math.min(100, Math.max(0, pctKom)).toFixed(1) + '%';
            bar.className = 'h-full transition-all duration-300 ' + (kpi.totSisa < 0 ? 'bg-red-500' : (pctKom >= 85 ? 'bg-amber-500' : 'bg-sipd-blue'));
        }
        const ovB = $('dpaKpiOverBadge');
        if (ovB) {
            ovB.classList.toggle('hidden', kpi.jmlOver === 0);
            ovB.textContent = `${kpi.jmlOver} Over-Pagu`;
        }

        // Populate filter Program dropdown
        const selP = $('filterDpaProgram');
        if (selP) {
            const cur = selP.value || 'ALL';
            selP.innerHTML = '<option value="ALL">Semua Program (' + programs.length + ')</option>' +
                programs.map(p => `<option value="${escapeHtml(p.program)}">${escapeHtml(p.program)}</option>`).join('');
            if (Array.from(selP.options).some(o => o.value === cur)) selP.value = cur;
        }

        const q = ($('cariDpaTree') ? $('cariDpaTree').value : '').trim().toLowerCase();
        const fProg = $('filterDpaProgram') ? $('filterDpaProgram').value : 'ALL';
        const fSt = $('filterDpaStatus') ? $('filterDpaStatus').value : 'AKTIF';

        let dpaMode = 'tree';
        try { dpaMode = localStorage.getItem('erp_pref_dpa_view') === 'flat' ? 'flat' : 'tree'; } catch (e) {}
        const bTree = $('btnDpaModeTree'), bFlat = $('btnDpaModeFlat');
        const bOpenAll = $('btnDpaBukaSemua'), bCloseAll = $('btnDpaLipatSemua');
        if (bTree && bFlat) {
            bTree.className = dpaMode === 'tree'
                ? 'px-2.5 py-1 rounded-md text-[11px] font-bold bg-sipd-blue text-white shadow-sm transition-all'
                : 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-sipd-blue transition-all';
            bFlat.className = dpaMode === 'flat'
                ? 'px-2.5 py-1 rounded-md text-[11px] font-bold bg-sipd-blue text-white shadow-sm transition-all'
                : 'px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-600 hover:text-sipd-blue transition-all';
        }
        if (bOpenAll) bOpenAll.classList.toggle('hidden', dpaMode === 'flat');
        if (bCloseAll) bCloseAll.classList.toggle('hidden', dpaMode === 'flat');

        if (dpaMode === 'flat') {
            const flatList = [];
            programs.forEach(p => {
                if (fProg !== 'ALL' && p.program !== fProg) return;
                p.kegiatans.forEach(k => {
                    k.subs.forEach(s => {
                        if (fSt === 'AKTIF' && !s.aktif) return;
                        if (fSt === 'NONAKTIF' && s.aktif) return;
                        if (fSt === 'TERPAKAI' && s.totalTerpakai <= 0) return;
                        if (fSt === 'OVERPAGU' && !s.over) return;
                        if (q) {
                            const hay = `${s.kodeSubkeg} ${s.program} ${s.kegiatan} ${s.subKegiatan} ${s.sumberDana}`.toLowerCase();
                            if (!hay.includes(q)) return;
                        }
                        flatList.push(s);
                    });
                });
            });
            if (!flatList.length) {
                wadah.innerHTML = '<div class="text-center py-12 text-slate-400 text-xs font-medium">Tidak ada Sub Kegiatan yang cocok dengan filter saat ini.</div>';
                return;
            }
            let sumPagu = 0, sumCair = 0, sumProses = 0, sumSisa = 0;
            const flatRows = flatList.map((s, idx) => {
                sumPagu += s.pagu; sumCair += s.cair; sumProses += s.proses; sumSisa += s.sisa;
                const pctS = s.pagu > 0 ? ((s.totalTerpakai / s.pagu) * 100) : (s.totalTerpakai > 0 ? 100 : 0);
                const barW = Math.min(100, Math.max(0, pctS));
                const barCol = s.over ? 'bg-red-500' : (pctS >= 85 ? 'bg-amber-500' : 'bg-emerald-500');
                const statusPill = s.over
                    ? `<span class="px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 text-[9px] font-extrabold">OVER-PAGU</span>`
                    : (!s.aktif
                        ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-bold">Nonaktif</span>`
                        : (pctS >= 85
                            ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-bold">${pctS.toFixed(0)}%</span>`
                            : `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">${pctS.toFixed(0)}%</span>`));
                const namaBersih = (s.kodeSubkeg && s.subKegiatan.startsWith(s.kodeSubkeg))
                    ? s.subKegiatan.slice(s.kodeSubkeg.length).trim() : s.subKegiatan;
                return `<tr class="${s.over ? 'bg-red-50/60' : (!s.aktif ? 'bg-slate-50/70 opacity-70' : 'hover:bg-blue-50/30')} transition-colors border-t border-slate-100">
                    <td class="py-2.5 px-2.5 text-center font-mono text-[10.5px] text-slate-400 align-top">${idx + 1}</td>
                    <td class="py-2.5 px-2.5 font-mono text-[10.5px] font-bold text-teal-700 whitespace-nowrap align-top">${escapeHtml(s.kodeSubkeg || '-')}</td>
                    <td class="py-2.5 px-3 align-top">
                        <div class="text-xs font-bold text-slate-800 leading-snug">${escapeHtml(namaBersih || s.subKegiatan)}</div>
                        <div class="text-[10px] text-slate-400 mt-0.5 line-clamp-1" title="${escapeHtml(s.program + ' / ' + s.kegiatan)}">${escapeHtml(s.kegiatan)}</div>
                        ${s.sumberDana ? `<div class="text-[10px] text-sipd-blue mt-0.5"><i class="fa-solid fa-coins me-1"></i>${escapeHtml(s.sumberDana)}${s.jmlTotal > 0 ? ` · <b class="text-sipd-blueMid">${s.jmlTotal} SPJ</b>` : ''}</div>` : ''}
                    </td>
                    <td class="py-2.5 px-2.5 text-right font-mono font-bold text-slate-700 whitespace-nowrap align-top">${rp(s.pagu)}</td>
                    <td class="py-2.5 px-2.5 text-right font-mono text-emerald-700 font-semibold whitespace-nowrap align-top">${s.cair ? rp(s.cair) : '<span class="text-slate-300">-</span>'}</td>
                    <td class="py-2.5 px-2.5 text-right font-mono text-amber-700 font-semibold whitespace-nowrap align-top">${s.proses ? rp(s.proses) : '<span class="text-slate-300">-</span>'}</td>
                    <td class="py-2.5 px-2.5 text-right font-mono font-extrabold whitespace-nowrap align-top ${s.over ? 'text-red-600' : 'text-slate-800'}">
                        <div>${rp(s.sisa)}</div>
                        <div class="mt-1 h-1.5 w-20 ml-auto bg-slate-200 rounded-full overflow-hidden"><div class="h-full ${barCol}" style="width:${barW.toFixed(0)}%"></div></div>
                    </td>
                    <td class="py-2.5 px-2.5 text-center whitespace-nowrap align-top">
                        <div>${statusPill}</div>
                        ${s.jmlTotal > 0 ? `<button type="button" data-sub="${escapeHtml(s.subKegiatan)}" onclick="DPA_SIPD.lihatSpjSubkeg(this.getAttribute('data-sub'))" class="mt-1 px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-sipd-blueMid border border-blue-200 rounded text-[9.5px] font-bold">Lihat SPJ</button>` : ''}
                    </td>
                </tr>`;
            }).join('');

            wadah.innerHTML = `<div class="overflow-x-auto max-h-[64vh] border border-slate-200 rounded-xl table-scroll">
                <table class="w-full text-left border-collapse text-xs min-w-[880px]">
                    <thead class="bg-blue-50/90 text-sipd-blueMid uppercase text-[9.5px] font-extrabold sticky top-0 z-10 border-b border-blue-200">
                        <tr>
                            <th class="py-2.5 px-2.5 text-center w-10">No</th>
                            <th class="py-2.5 px-2.5 w-32">Kode SIPD</th>
                            <th class="py-2.5 px-3">Sub Kegiatan, Kegiatan &amp; Sumber Dana</th>
                            <th class="py-2.5 px-2.5 text-right w-32">Pagu 2027</th>
                            <th class="py-2.5 px-2.5 text-right w-28">Cair</th>
                            <th class="py-2.5 px-2.5 text-right w-28">Proses</th>
                            <th class="py-2.5 px-2.5 text-right w-32">Sisa Pagu</th>
                            <th class="py-2.5 px-2.5 text-center w-24">Serapan</th>
                        </tr>
                    </thead>
                    <tbody class="bg-white">${flatRows}</tbody>
                    <tfoot class="bg-slate-100 font-extrabold text-slate-800 border-t-2 border-slate-300 sticky bottom-0">
                        <tr>
                            <td colspan="3" class="py-2.5 px-3 text-right uppercase text-[10px]">Total (${flatList.length} Sub Kegiatan tampil)</td>
                            <td class="py-2.5 px-2.5 text-right font-mono whitespace-nowrap">${rp(sumPagu)}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono text-emerald-700 whitespace-nowrap">${rp(sumCair)}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono text-amber-700 whitespace-nowrap">${rp(sumProses)}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono ${sumSisa < 0 ? 'text-red-600' : 'text-sipd-blueDark'} whitespace-nowrap">${rp(sumSisa)}</td>
                            <td class="py-2.5 px-2.5 text-center font-mono text-[10px]">${sumPagu > 0 ? (((sumCair + sumProses) / sumPagu) * 100).toFixed(1) + '%' : '0%'}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>`;
            return;
        }

        const htmlBlocks = [];
        programs.forEach(p => {
            if (fProg !== 'ALL' && p.program !== fProg) return;
            const kegFiltered = [];
            p.kegiatans.forEach(k => {
                const subFiltered = k.subs.filter(s => {
                    if (fSt === 'AKTIF' && !s.aktif) return false;
                    if (fSt === 'NONAKTIF' && s.aktif) return false;
                    if (fSt === 'TERPAKAI' && s.totalTerpakai <= 0) return false;
                    if (fSt === 'OVERPAGU' && !s.over) return false;
                    if (q) {
                        const hay = `${s.kodeSubkeg} ${s.program} ${s.kegiatan} ${s.subKegiatan} ${s.sumberDana}`.toLowerCase();
                        if (!hay.includes(q)) return false;
                    }
                    return true;
                });
                if (subFiltered.length) kegFiltered.push({ ...k, subs: subFiltered });
            });
            if (!kegFiltered.length) return;

            const pKey = 'P:' + p.program;
            const pOpen = stateBuka[pKey] !== false; // default terbuka
            const pctP = p.pagu > 0 ? Math.min(100, ((p.cair + p.proses) / p.pagu) * 100) : 0;
            const pSisaCls = p.sisa < 0 ? 'text-red-600' : 'text-sipd-blueDark';

            let kegHtml = '';
            if (pOpen) {
                kegHtml = kegFiltered.map(k => {
                    const kKey = 'K:' + p.program + '||' + k.kegiatan;
                    const kOpen = stateBuka[kKey] !== false;
                    const subRows = kOpen ? k.subs.map(s => {
                        const pctS = s.pagu > 0 ? ((s.totalTerpakai / s.pagu) * 100) : (s.totalTerpakai > 0 ? 100 : 0);
                        const barW = Math.min(100, Math.max(0, pctS));
                        const barCol = s.over ? 'bg-red-500' : (pctS >= 85 ? 'bg-amber-500' : 'bg-emerald-500');
                        const statusPill = s.over
                            ? `<span class="px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-200 text-[9px] font-extrabold">OVER-PAGU</span>`
                            : (!s.aktif
                                ? `<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-bold">Nonaktif</span>`
                                : (pctS >= 85
                                    ? `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 text-[9px] font-bold">${pctS.toFixed(0)}%</span>`
                                    : `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-bold">${pctS.toFixed(0)}%</span>`));
                        const namaBersih = (s.kodeSubkeg && s.subKegiatan.startsWith(s.kodeSubkeg))
                            ? s.subKegiatan.slice(s.kodeSubkeg.length).trim() : s.subKegiatan;
                        return `<tr class="${s.over ? 'bg-red-50/60' : (!s.aktif ? 'bg-slate-50/70 opacity-70' : 'hover:bg-blue-50/30')} transition-colors border-t border-slate-100">
                            <td class="py-2.5 pl-9 pr-3 align-top">
                                <div class="flex items-start gap-2">
                                    <span class="font-mono text-[10.5px] font-bold text-teal-700 bg-teal-50 border border-teal-200 px-1.5 py-0.5 rounded shrink-0">${escapeHtml(s.kodeSubkeg || '-')}</span>
                                    <div class="min-w-0">
                                        <div class="text-xs font-bold text-slate-800 leading-snug">${escapeHtml(namaBersih || s.subKegiatan)}</div>
                                        <div class="flex flex-wrap items-center gap-2 mt-0.5 text-[10px] text-slate-400">
                                            ${s.sumberDana ? `<span><i class="fa-solid fa-coins text-sipd-blue/70 me-1"></i>${escapeHtml(s.sumberDana)}</span>` : ''}
                                            ${s.jmlTotal > 0 ? `<span class="text-sipd-blueMid font-bold">${s.jmlTotal} SPJ</span>` : ''}
                                        </div>
                                    </div>
                                </div>
                            </td>
                            <td class="py-2.5 px-2.5 text-right font-mono font-bold text-slate-700 whitespace-nowrap align-top">${rp(s.pagu)}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono text-emerald-700 font-semibold whitespace-nowrap align-top">${s.cair ? rp(s.cair) : '<span class="text-slate-300">-</span>'}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono text-amber-700 font-semibold whitespace-nowrap align-top">${s.proses ? rp(s.proses) : '<span class="text-slate-300">-</span>'}</td>
                            <td class="py-2.5 px-2.5 text-right font-mono font-extrabold whitespace-nowrap align-top ${s.over ? 'text-red-600' : 'text-slate-800'}">
                                <div>${rp(s.sisa)}</div>
                                <div class="mt-1 h-1.5 w-24 ml-auto bg-slate-200 rounded-full overflow-hidden"><div class="h-full ${barCol}" style="width:${barW.toFixed(0)}%"></div></div>
                            </td>
                            <td class="py-2.5 px-2.5 text-center whitespace-nowrap align-top">
                                <div>${statusPill}</div>
                                ${s.jmlTotal > 0 ? `<button type="button" data-sub="${escapeHtml(s.subKegiatan)}" onclick="DPA_SIPD.lihatSpjSubkeg(this.getAttribute('data-sub'))" class="mt-1 px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-sipd-blueMid border border-blue-200 rounded text-[9.5px] font-bold">Lihat SPJ</button>` : ''}
                            </td>
                        </tr>`;
                    }).join('') : '';

                    return `<div class="border-t border-slate-200">
                        <button type="button" data-nkey="${escapeHtml(kKey)}" onclick="DPA_SIPD.toggleNode(this.getAttribute('data-nkey'))" class="w-full text-left px-4 py-2.5 bg-slate-50/90 hover:bg-blue-50/50 flex flex-col sm:flex-row sm:items-center justify-between gap-2 transition-colors">
                            <div class="flex items-center gap-2 min-w-0">
                                <i class="fa-solid ${kOpen ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px] text-sipd-blue w-3.5 shrink-0"></i>
                                <span class="px-1.5 py-0.5 rounded bg-blue-100 text-sipd-blueDark text-[9px] font-extrabold uppercase shrink-0">Kegiatan</span>
                                <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(k.kegiatan)}</span>
                                <span class="text-[10px] text-slate-400 shrink-0">(${k.subs.length} Sub)</span>
                            </div>
                            <div class="flex flex-wrap items-center gap-3 text-[11px] font-mono shrink-0 pl-5 sm:pl-0">
                                <span class="text-slate-600">Pagu: <b>${rp(k.pagu)}</b></span>
                                <span class="text-emerald-700">Cair: <b>${rp(k.cair)}</b></span>
                                <span class="${k.sisa < 0 ? 'text-red-600' : 'text-sipd-blueDark'}">Sisa: <b>${rp(k.sisa)}</b></span>
                            </div>
                        </button>
                        ${kOpen ? `<div class="overflow-x-auto"><table class="w-full text-left border-collapse text-xs min-w-[780px]">
                            <thead class="bg-white text-slate-400 uppercase text-[9px] font-extrabold border-t border-slate-100">
                                <tr>
                                    <th class="py-1.5 pl-9 pr-3">Sub Kegiatan &amp; Sumber Dana</th>
                                    <th class="py-1.5 px-2.5 text-right w-32">Pagu 2027</th>
                                    <th class="py-1.5 px-2.5 text-right w-28">Cair</th>
                                    <th class="py-1.5 px-2.5 text-right w-28">Proses</th>
                                    <th class="py-1.5 px-2.5 text-right w-32">Sisa Pagu</th>
                                    <th class="py-1.5 px-2.5 text-center w-24">Serapan</th>
                                </tr>
                            </thead>
                            <tbody>${subRows}</tbody>
                        </table></div>` : ''}
                    </div>`;
                }).join('');
            }

            htmlBlocks.push(`<div class="border border-blue-200 rounded-xl overflow-hidden shadow-sm">
                <button type="button" data-nkey="${escapeHtml(pKey)}" onclick="DPA_SIPD.toggleNode(this.getAttribute('data-nkey'))" class="w-full text-left px-4 py-3 bg-blue-50/90 hover:bg-blue-100/70 flex flex-col lg:flex-row lg:items-center justify-between gap-2 transition-colors">
                    <div class="flex items-center gap-2.5 min-w-0">
                        <i class="fa-solid ${pOpen ? 'fa-folder-open' : 'fa-folder'} text-sipd-blue text-sm shrink-0"></i>
                        <div class="min-w-0">
                            <div class="text-xs sm:text-sm font-extrabold text-sipd-blueDark leading-snug">${escapeHtml(p.program)}</div>
                            <div class="text-[10px] text-slate-500 mt-0.5">${kegFiltered.length} Kegiatan &middot; ${kegFiltered.reduce((a, x) => a + x.subs.length, 0)} Sub Kegiatan tampil</div>
                        </div>
                    </div>
                    <div class="flex flex-wrap items-center gap-3 text-xs font-mono shrink-0 pl-6 lg:pl-0">
                        <div class="text-right"><div class="text-[9px] font-sans uppercase text-slate-400 font-bold">Pagu Program</div><div class="font-extrabold text-slate-800">${rp(p.pagu)}</div></div>
                        <div class="text-right"><div class="text-[9px] font-sans uppercase text-emerald-600 font-bold">Cair</div><div class="font-bold text-emerald-700">${rp(p.cair)}</div></div>
                        <div class="text-right"><div class="text-[9px] font-sans uppercase text-amber-600 font-bold">Proses</div><div class="font-bold text-amber-700">${rp(p.proses)}</div></div>
                        <div class="text-right"><div class="text-[9px] font-sans uppercase text-slate-400 font-bold">Sisa (${(100 - pctP).toFixed(0)}%)</div><div class="font-black ${pSisaCls}">${rp(p.sisa)}</div></div>
                    </div>
                </button>
                ${kegHtml}
            </div>`);
        });

        wadah.innerHTML = htmlBlocks.length
            ? htmlBlocks.join('')
            : '<div class="text-center py-12 text-slate-400 text-xs font-medium">Tidak ada Program / Sub Kegiatan yang cocok dengan filter saat ini.</div>';
    }

    function exportExcel() {
        const { programs } = susunPohon();
        const rows = [];
        let no = 0;
        programs.forEach(p => {
            p.kegiatans.forEach(k => {
                k.subs.forEach(s => {
                    no++;
                    const pct = s.pagu > 0 ? Math.round(((s.cair + s.proses) / s.pagu) * 1000) / 10 : 0;
                    rows.push([
                        no, s.kodeSubkeg || '', p.program, k.kegiatan, s.subKegiatan, s.sumberDana || '',
                        s.aktif ? 'AKTIF' : 'NONAKTIF', s.pagu, s.cair, s.proses, s.cair + s.proses, s.sisa, pct + '%', s.jmlTotal
                    ]);
                });
            });
        });
        if (!rows.length) { showToast('Belum ada data Pohon Anggaran untuk diekspor.', 'warning'); return; }
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        const head = ['NO', 'KODE SIPD', 'PROGRAM', 'KEGIATAN', 'SUB KEGIATAN', 'SUMBER DANA', 'STATUS', 'PAGU ' + ta, 'REALISASI CAIR', 'DALAM PROSES', 'TOTAL KOMITMEN', 'SISA PAGU', 'SERAPAN (%)', 'JML SPJ'];
        const fname = `POHON_ANGGARAN_DPA_TA${ta}`;
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'DPA_' + ta);
            XLSX.writeFile(wb, fname + '.xlsx');
            showToast('File Excel ' + fname + '.xlsx berhasil diunduh.');
        } else {
            const csv = [head, ...rows].map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
        }
    }

    return { render, toggleNode, toggleSemua, lihatSpjSubkeg, getInfoPaguSubkeg, exportExcel };
})();

// ============================================================================
// MODUL IMPORT ZIP / EXCEL RKA SIPD DENGAN PRATINJAU DIFF (KHUSUS SUPER_ADMIN)
// ============================================================================
const IMPORT_RKA = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const rp = (n) => formatRupiah(Math.round(Number(n) || 0));
    let hasilDiff = [];

    function parseNominalRka(val) {
        if (typeof val === 'number' && !isNaN(val)) return Math.max(0, Math.round(val));
        let s = String(val || '').trim();
        if (!s) return 0;
        s = s.replace(/Rp\.?|\s+/gi, '').replace(/,\d+$/, '').replace(/[^0-9-]/g, '');
        return Math.max(0, parseInt(s, 10) || 0);
    }

    function ekstrakSatuWorkbook(wb, taAktif) {
        const sheetName = wb.SheetNames && wb.SheetNames[0];
        if (!sheetName) return null;
        const ws = wb.Sheets[sheetName];
        const rows = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' });
        let program = '', kegiatan = '', subKegiatan = '', sumberDana = '';
        let paguTa = null, paguMasukan = null;
        const targetAlokasi = ('alokasi ' + String(taAktif || 2027)).toLowerCase();

        for (let i = 0; i < Math.min(rows.length, 60); i++) {
            const row = rows[i] || [];
            const c0 = String(row[0] || '').trim().replace(/\s+/g, ' ');
            const c0l = c0.toLowerCase();
            // Ambil nilai dari kolom 3 (index 2), fallback kolom 2 (index 1) bila tanpa ':'
            const valRaw = (String(row[1] || '').trim() === ':' ? row[2] : (row[2] || row[1]));
            const valStr = String(valRaw || '').trim().replace(/\s+/g, ' ');

            if (c0l === 'program' && !program && valStr) program = valStr;
            else if (c0l === 'kegiatan' && !kegiatan && valStr) kegiatan = valStr;
            else if (c0l === 'sub kegiatan' && !subKegiatan && valStr) subKegiatan = valStr;
            else if (c0l === 'sumber pendanaan' && !sumberDana && valStr) sumberDana = valStr;
            else if (c0l === targetAlokasi) paguTa = parseNominalRka(valRaw);
            else if (c0l === 'masukan' && String(row[1] || '').toLowerCase().includes('dana')) paguMasukan = parseNominalRka(row[2]);
        }

        if (!program || !kegiatan || !subKegiatan) return null;
        const pagu = paguTa !== null ? paguTa : (paguMasukan !== null ? paguMasukan : 0);
        const mKode = subKegiatan.match(/^([0-9]+(?:\.[0-9A-Za-z]+){2,})/);
        const kodeSubkeg = mKode ? mKode[1] : subKegiatan.split(' ')[0];
        return {
            kodeSubkeg, program, kegiatan, subKegiatan, sumberDana,
            pagu, aktif: pagu > 0
        };
    }

    function setStatus(teks, tipe) {
        const el = $('impRkaStatus');
        if (!el) return;
        if (!teks) { el.classList.add('hidden'); return; }
        const cls = {
            info: 'bg-blue-50 border-blue-200 text-sipd-blueDark',
            ok: 'bg-emerald-50 border-emerald-200 text-emerald-900',
            err: 'bg-red-50 border-red-200 text-red-700'
        }[tipe] || 'bg-slate-50 border-slate-200 text-slate-700';
        el.className = 'text-xs font-semibold px-3.5 py-2.5 rounded-lg border ' + cls;
        el.innerHTML = teks;
    }

    function buka() {
        if (sesiAktif.role !== 'SUPER_ADMIN') { showToast('Hanya SUPER_ADMIN yang dapat mengimpor RKA SIPD.', 'warning'); return; }
        hasilDiff = [];
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        if ($('impRkaTahunLbl')) $('impRkaTahunLbl').textContent = ta;
        if ($('impRkaTahunLbl2')) $('impRkaTahunLbl2').textContent = ta;
        if ($('inpFileImportRka')) $('inpFileImportRka').value = '';
        if ($('impRkaPreviewWrap')) $('impRkaPreviewWrap').classList.add('hidden');
        if ($('btnTerapkanImportRka')) $('btnTerapkanImportRka').disabled = true;
        if ($('chkImpHanyaBeda')) $('chkImpHanyaBeda').checked = false;
        setStatus('', 'info');
        openModal('modalImportRka');
    }

    async function bacaFile(fileList) {
        const files = Array.from(fileList || []);
        if (!files.length) return;
        if (typeof XLSX === 'undefined') {
            setStatus('Library Excel (SheetJS) belum selesai dimuat. Tunggu beberapa detik lalu pilih file ulang.', 'err');
            return;
        }
        const ta = Number(CONFIG.TAHUN_ANGGARAN) || 2027;
        setStatus('<i class="fa-solid fa-spinner fa-spin me-1.5"></i>Membaca &amp; membandingkan file RKA SIPD...', 'info');
        if ($('btnTerapkanImportRka')) $('btnTerapkanImportRka').disabled = true;

        try {
            const parsedMap = new Map();
            let jmlSheetDibaca = 0;

            for (const f of files) {
                const nm = f.name.toLowerCase();
                if (nm.endsWith('.zip')) {
                    if (typeof JSZip === 'undefined') {
                        throw new Error('Library JSZip belum termuat. Muat ulang halaman atau unggah file .xlsx langsung.');
                    }
                    const zip = await JSZip.loadAsync(f);
                    const entries = Object.keys(zip.files).filter(k => !zip.files[k].dir && /\.xlsx?$/i.test(k) && !k.startsWith('__MACOSX')).sort();
                    for (const ek of entries) {
                        const buf = await zip.files[ek].async('arraybuffer');
                        const wb = XLSX.read(buf, { type: 'array' });
                        const rec = ekstrakSatuWorkbook(wb, ta);
                        jmlSheetDibaca++;
                        if (rec) parsedMap.set((rec.kodeSubkeg || rec.subKegiatan).toLowerCase(), rec);
                    }
                } else if (/\.xlsx?$/i.test(nm)) {
                    const buf = await f.arrayBuffer();
                    const wb = XLSX.read(buf, { type: 'array' });
                    const rec = ekstrakSatuWorkbook(wb, ta);
                    jmlSheetDibaca++;
                    if (rec) parsedMap.set((rec.kodeSubkeg || rec.subKegiatan).toLowerCase(), rec);
                }
            }

            const itemsBaru = Array.from(parsedMap.values()).sort((a, b) => String(a.kodeSubkeg).localeCompare(String(b.kodeSubkeg), 'id'));
            if (!itemsBaru.length) {
                setStatus(`Tidak ditemukan format RKA Rincian Belanja SIPD yang valid dari ${jmlSheetDibaca} file. Pastikan file berisi baris Program, Kegiatan, Sub Kegiatan, dan Alokasi ${ta}.`, 'err');
                if ($('impRkaPreviewWrap')) $('impRkaPreviewWrap').classList.add('hidden');
                return;
            }

            // Bandingkan (Diff) dengan database saat ini
            const existing = Array.isArray(window.DATABASE_REFERENSI_DETAIL) ? window.DATABASE_REFERENSI_DETAIL : [];
            const exByKode = {}, exBySub = {};
            let totPaguLama = 0;
            existing.forEach(r => {
                if (r.aktif !== false) totPaguLama += Math.round(Number(r.pagu) || 0);
                if (r.kodeSubkeg) exByKode[String(r.kodeSubkeg).trim().toLowerCase()] = r;
                if (r.subKegiatan) exBySub[String(r.subKegiatan).trim().toLowerCase()] = r;
            });

            let cntBaru = 0, cntUbah = 0, cntSama = 0, totPaguBaru = 0;
            hasilDiff = itemsBaru.map(it => {
                const ex = exByKode[String(it.kodeSubkeg || '').toLowerCase()] || exBySub[String(it.subKegiatan || '').toLowerCase()] || null;
                if (it.aktif) totPaguBaru += it.pagu;
                let statusDiff = 'SAMA', paguLama = 0;
                if (!ex) {
                    statusDiff = 'BARU';
                    cntBaru++;
                } else {
                    paguLama = Math.round(Number(ex.pagu) || 0);
                    const bedaPagu = paguLama !== it.pagu;
                    const bedaInfo = String(ex.subKegiatan || '').trim() !== it.subKegiatan
                        || String(ex.sumberDana || '').trim() !== it.sumberDana
                        || (ex.aktif !== false) !== it.aktif;
                    if (bedaPagu) { statusDiff = 'UBAH_PAGU'; cntUbah++; }
                    else if (bedaInfo) { statusDiff = 'UBAH_INFO'; cntUbah++; }
                    else { statusDiff = 'SAMA'; cntSama++; }
                }
                return { ...it, statusDiff, paguLama, selisih: it.pagu - paguLama };
            });

            const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };
            setT('impCntBaru', String(cntBaru));
            setT('impCntUbah', String(cntUbah));
            setT('impCntSama', String(cntSama));
            setT('impTotPaguBaru', rp(totPaguBaru));
            const selTot = totPaguBaru - totPaguLama;
            setT('impSelisihPagu', selTot === 0 ? 'Sama dengan total Pagu aktif DB' : `Selisih vs DB: ${selTot > 0 ? '+' : ''}${rp(selTot)}`);

            setStatus(`<i class="fa-solid fa-circle-check text-emerald-600 me-1.5"></i>Berhasil membaca <b>${itemsBaru.length} Sub Kegiatan</b> (${itemsBaru.filter(x => x.aktif).length} Aktif, ${itemsBaru.filter(x => !x.aktif).length} Nonaktif Rp 0) dari ${jmlSheetDibaca} berkas RKA.`, 'ok');
            if ($('impRkaPreviewWrap')) $('impRkaPreviewWrap').classList.remove('hidden');
            if ($('btnTerapkanImportRka')) $('btnTerapkanImportRka').disabled = false;
            renderTabel();
        } catch (err) {
            setStatus('Gagal membaca berkas RKA: ' + (err.message || err), 'err');
        }
    }

    function renderTabel() {
        const tbody = $('impRkaTableBody');
        if (!tbody) return;
        const hanyaBeda = !!($('chkImpHanyaBeda') && $('chkImpHanyaBeda').checked);
        const list = hasilDiff.filter(r => !hanyaBeda || r.statusDiff !== 'SAMA');
        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-slate-400">Semua Sub Kegiatan sama persis dengan database saat ini.</td></tr>';
            return;
        }
        const badgeDiff = (st) => {
            if (st === 'BARU') return '<span class="px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200 text-[9px] font-extrabold">BARU</span>';
            if (st === 'UBAH_PAGU') return '<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 text-[9px] font-extrabold">UBAH PAGU</span>';
            if (st === 'UBAH_INFO') return '<span class="px-1.5 py-0.5 rounded bg-blue-100 text-sipd-blueDark border border-blue-200 text-[9px] font-extrabold">UBAH INFO</span>';
            return '<span class="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-bold">SAMA</span>';
        };
        tbody.innerHTML = list.map(r => {
            const trCls = r.statusDiff === 'BARU' ? 'bg-emerald-50/40' : (r.statusDiff === 'UBAH_PAGU' ? 'bg-amber-50/40' : '');
            const deltaHtml = (r.statusDiff === 'UBAH_PAGU' || r.statusDiff === 'BARU') && r.selisih !== 0
                ? `<div class="text-[9.5px] font-mono ${r.selisih > 0 ? 'text-emerald-700' : 'text-red-600'}">${r.selisih > 0 ? '+' : ''}${rp(r.selisih)}</div>` : '';
            return `<tr class="${trCls}">
                <td class="p-2.5 text-center align-top whitespace-nowrap">${badgeDiff(r.statusDiff)}</td>
                <td class="p-2.5 align-top font-mono font-bold text-[10.5px] text-teal-700 whitespace-nowrap">${escapeHtml(r.kodeSubkeg)}</td>
                <td class="p-2.5 align-top">
                    <div class="font-bold text-slate-800">${escapeHtml(r.subKegiatan)}</div>
                    <div class="text-[10px] text-slate-400 mt-0.5">${escapeHtml(r.kegiatan)} ${r.sumberDana ? '· ' + escapeHtml(r.sumberDana) : ''}</div>
                </td>
                <td class="p-2.5 text-right font-mono text-slate-500 align-top whitespace-nowrap">${r.statusDiff === 'BARU' ? '-' : rp(r.paguLama)}</td>
                <td class="p-2.5 text-right font-mono font-bold text-slate-800 align-top whitespace-nowrap">${rp(r.pagu)}${deltaHtml}</td>
            </tr>`;
        }).join('');
    }

    async function terapkan() {
        if (!hasilDiff.length || sesiAktif.role !== 'SUPER_ADMIN') return;
        const sinkronPagu = !!($('chkImpSinkronPagu') && $('chkImpSinkronPagu').checked);
        const btn = $('btnTerapkanImportRka'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan ke Supabase...';
        try {
            const payloadItems = hasilDiff.map(r => ({
                kodeSubkeg: r.kodeSubkeg,
                program: r.program,
                kegiatan: r.kegiatan,
                subKegiatan: r.subKegiatan,
                sumberDana: r.sumberDana,
                pagu: r.pagu,
                aktif: r.aktif
            }));
            const res = await apiPost({ action: 'referensi_import_bulk', items: payloadItems, sinkronPagu });
            if (res.status !== 'success') {
                showToast('Gagal mengimpor RKA: ' + (res.message || ''), 'error');
                return;
            }
            closeModal('modalImportRka');
            await tarikDataDariServer(false);
            showToast(`Impor RKA SIPD selesai! Baru: ${res.baru || 0}, Diperbarui: ${res.diperbarui || 0}, Total Pagu Aktif: ${rp(res.totalPaguAktif || 0)}.`, 'success', 5500);
        } catch (err) {
            if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error');
        } finally {
            btn.disabled = false; btn.innerHTML = asli;
        }
    }

    return { buka, bacaFile, renderTabel, terapkan };
})();


// ============================================================================
// MODUL PILIHAN TAMPILAN PENGGUNA (4 TEMA WARNA · DARK MODE · COMPACT · DPA FLAT)
// Disimpan 100% di localStorage browser (0 byte database, 0 request server)
// ============================================================================
const TAMPILAN = (function () {
    'use strict';

    const THEME_DOT = {
        sipd: '#1E73E8',
        navy: '#101D38',
        emerald: '#059669',
        dark: '#FBBF24'
    };

    function getTheme() {
        try {
            const t = localStorage.getItem('erp_pref_theme') || 'sipd';
            return ['sipd', 'navy', 'emerald', 'dark'].includes(t) ? t : 'sipd';
        } catch (e) { return 'sipd'; }
    }
    function getDensity() {
        try { return localStorage.getItem('erp_pref_density') === 'compact' ? 'compact' : 'normal'; }
        catch (e) { return 'normal'; }
    }
    function getDpaMode() {
        try { return localStorage.getItem('erp_pref_dpa_view') === 'flat' ? 'flat' : 'tree'; }
        catch (e) { return 'tree'; }
    }

    function sinkronUi() {
        const th = getTheme();
        const dn = getDensity();
        const dm = getDpaMode();

        document.documentElement.setAttribute('data-theme', th);
        document.documentElement.setAttribute('data-density', dn);

        const dot = document.getElementById('tampilan-dot');
        if (dot) dot.style.backgroundColor = THEME_DOT[th] || '#1E73E8';
        const metaTc = document.getElementById('meta-theme-color');
        if (metaTc) {
            const tcMap = { sipd: '#1E73E8', navy: '#101D38', emerald: '#059669', dark: '#0F172A' };
            metaTc.setAttribute('content', tcMap[th] || '#1E73E8');
        }

        document.querySelectorAll('.pref-theme-btn').forEach(btn => {
            const on = btn.getAttribute('data-pref-theme') === th;
            btn.classList.toggle('border-sipd-blue', on);
            btn.classList.toggle('bg-blue-50', on);
            btn.classList.toggle('ring-2', on);
            btn.classList.toggle('ring-blue-400/50', on);
        });
        document.querySelectorAll('.pref-density-btn').forEach(btn => {
            const on = btn.getAttribute('data-pref-density') === dn;
            btn.classList.toggle('border-sipd-blue', on);
            btn.classList.toggle('bg-blue-50', on);
            btn.classList.toggle('ring-2', on);
            btn.classList.toggle('ring-blue-400/50', on);
        });
        document.querySelectorAll('.pref-dpa-btn').forEach(btn => {
            const on = btn.getAttribute('data-pref-dpa') === dm;
            btn.classList.toggle('border-sipd-blue', on);
            btn.classList.toggle('bg-blue-50', on);
            btn.classList.toggle('ring-2', on);
            btn.classList.toggle('ring-blue-400/50', on);
        });
    }

    function toggle() {
        const pd = document.getElementById('profileDropdown'); if (pd) pd.classList.add('hidden');
        const nd = document.getElementById('notifDropdown'); if (nd) nd.classList.add('hidden');
        const dd = document.getElementById('tampilanDropdown');
        if (!dd) return;
        const akanBuka = dd.classList.contains('hidden');
        dd.classList.toggle('hidden');
        if (akanBuka) sinkronUi();
    }

    function setTheme(theme) {
        const t = ['sipd', 'navy', 'emerald', 'dark'].includes(theme) ? theme : 'sipd';
        try { localStorage.setItem('erp_pref_theme', t); } catch (e) {}
        sinkronUi();
        if (typeof renderGrafikDashboard === 'function') renderGrafikDashboard();
        const nama = { sipd: 'Biru Cerah SIPD', navy: 'Navy Klasik', emerald: 'Hijau Emerald', dark: 'Mode Gelap' }[t];
        if (typeof showToast === 'function') showToast('Tema tampilan diubah ke ' + nama + '.', 'info', 2200);
    }

    function setDensity(density) {
        const d = density === 'compact' ? 'compact' : 'normal';
        try { localStorage.setItem('erp_pref_density', d); } catch (e) {}
        sinkronUi();
        if (typeof showToast === 'function') showToast('Kepadatan tampilan: ' + (d === 'compact' ? 'Ringkas (Compact)' : 'Nyaman (Standar)') + '.', 'info', 2200);
    }

    function setDpaMode(mode) {
        const m = mode === 'flat' ? 'flat' : 'tree';
        try { localStorage.setItem('erp_pref_dpa_view', m); } catch (e) {}
        sinkronUi();
        if (typeof DPA_SIPD !== 'undefined' && typeof DPA_SIPD.render === 'function') DPA_SIPD.render();
    }

    function reset() {
        try {
            localStorage.removeItem('erp_pref_theme');
            localStorage.removeItem('erp_pref_density');
            localStorage.removeItem('erp_pref_dpa_view');
        } catch (e) {}
        sinkronUi();
        if (typeof renderGrafikDashboard === 'function') renderGrafikDashboard();
        if (typeof DPA_SIPD !== 'undefined' && typeof DPA_SIPD.render === 'function') DPA_SIPD.render();
        if (typeof showToast === 'function') showToast('Tampilan dikembalikan ke pengaturan bawaan (Biru SIPD · Nyaman).', 'info', 2500);
    }

    document.addEventListener('DOMContentLoaded', sinkronUi);

    return { toggle, setTheme, setDensity, setDpaMode, reset, sinkronUi };
})();


// ============================================================================
// MODUL PWA (PROGRESSIVE WEB APP — INSTAL DI HP, TABLET & PC TANPA PLAY STORE)
// ============================================================================
const PWA = (function () {
    'use strict';

    let deferredPrompt = null;

    function isStandalone() {
        return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches)
            || window.navigator.standalone === true;
    }

    function isIos() {
        return /iphone|ipad|ipod/i.test(navigator.userAgent || '')
            || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    }

    function tampilkanTombol(show) {
        const tampil = !!show && !isStandalone();
        ['btnPwaInstallLogin', 'btnPwaInstallMenu'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.classList.toggle('hidden', !tampil);
        });
    }

    async function instal() {
        const dd = document.getElementById('profileDropdown');
        if (dd) dd.classList.add('hidden');

        if (isStandalone()) {
            if (typeof showToast === 'function') showToast('Aplikasi ERP SPJ sudah terpasang di perangkat ini.', 'info', 2500);
            return;
        }

        if (deferredPrompt) {
            try {
                deferredPrompt.prompt();
                const choice = await deferredPrompt.userChoice;
                if (choice && choice.outcome === 'accepted') {
                    tampilkanTombol(false);
                    if (typeof showToast === 'function') showToast('Menginstal aplikasi ERP SPJ ke perangkat Anda...', 'success', 3500);
                }
            } catch (e) {}
            deferredPrompt = null;
            return;
        }

        if (isIos()) {
            if (typeof tampilPeringatan === 'function') {
                tampilPeringatan(
                    'Cara Pasang Aplikasi di iPhone / iPad',
                    '1. Buka halaman ini di browser Safari.\n2. Ketuk tombol Bagikan (ikon kotak dengan panah ke atas) di bagian bawah/atas layar.\n3. Pilih "Tambah ke Layar Utama" (Add to Home Screen), lalu ketuk "Tambah".',
                    'info'
                );
            }
            return;
        }

        if (typeof tampilPeringatan === 'function') {
            tampilPeringatan(
                'Cara Pasang Aplikasi di Perangkat Ini',
                'Buka menu browser (titik tiga di pojok kanan atas Chrome / Edge), lalu pilih "Instal aplikasi" atau "Tambahkan ke layar utama".',
                'info'
            );
        }
    }

    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        tampilkanTombol(true);
    });

    window.addEventListener('appinstalled', () => {
        deferredPrompt = null;
        tampilkanTombol(false);
        if (typeof showToast === 'function') showToast('Aplikasi ERP SPJ berhasil dipasang! Kini bisa dibuka langsung dari layar beranda.', 'success', 4500);
    });

    window.addEventListener('load', () => {
        // Daftarkan Service Worker ringan (hanya aktif di HTTPS / localhost)
        if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
            navigator.serviceWorker.register('./sw.js?v=103k').catch(() => {});
        }
        // Di iPhone/iPad (Safari), beforeinstallprompt tidak ada — tetap tampilkan tombol panduan pasang
        if (isIos() && !isStandalone()) {
            tampilkanTombol(true);
        }
    });

    return { instal, isStandalone };
})();
