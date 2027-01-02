// ========================================================
// FILE 4/4: pindahbuku.js  (Modul Pindahbuku, BKU, Rekap Kwitansi, Rekap Pajak GU & Cetak HTML A4)
// Dimuat setelah config.js, app.js, spj.js, dan bap.js pada index.html.
// ========================================================
const PB = (function () {
    'use strict';

    const $ = (id) => document.getElementById(id);
    const v = (id) => { const el = $(id); return el ? el.value.trim() : ''; };
    const e = (s) => escapeHtml(s);
    const rp = (n) => formatRupiah(Math.round(Number(n) || 0));
    const numId = (n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0));

    const bolehKelola = () => sesiAktif.role === 'BENDAHARA' || sesiAktif.role === 'SUPER_ADMIN';
    const bolehLihat = () => ['BENDAHARA', 'SUPER_ADMIN', 'VERIFIKATOR', 'PIMPINAN'].includes(sesiAktif.role);

    const cfg = () => window.DATABASE_PB_CONFIG || {
        nama_dinas: 'DINAS PERUMAHAN RAKYAT, KAWASAN PERMUKIMAN, DAN PERTANAHAN',
        alamat_dinas: 'Jl. S. Supriyadi No 86 Telp. (0342) 801317 Kode Pos 66132',
        kota_surat: 'Blitar',
        kode_skpd: '1.04.2.10.0.00.01.0000',
        kode_verif_prefix: '940',
        bank_tujuan: 'PT BPD Jatim Tbk. Cabang Blitar',
        bank_asal: 'Bank Jatim (BP DINAS PERKIM KAB BLITAR)',
        nama_rek_asal: 'BP DINAS PERKIM KAB BLITAR',
        no_rek_asal: '0141011755',
        npwp_dinas: '001427400653000',
        biaya_transfer_lain: '2900',
        pa_nama: 'ANTONIUS NANANG ADI PUTRANTO, ST, MT',
        pa_pangkat: 'Pembina Tk I',
        pa_nip: '19780714 200212 1 006',
        ppk_nama: 'EDDY PURWANTO, ST',
        ppk_pangkat: '',
        ppk_nip: '19740206 200312 1 005',
        bendahara_nama: 'INDAH DWI SEPTAMI, ST',
        bendahara_pangkat: 'Penata Muda Tk I',
        bendahara_nip: '19930925 201903 2 002'
    };
    const listPenerima = () => window.DATABASE_PB_PENERIMA || [];
    const listHeader = () => window.DATABASE_PB_HEADER || [];
    const listDetail = () => window.DATABASE_PB_DETAIL || [];
    const listBku = () => window.DATABASE_BKU || [];
    const listKwt = () => window.DATABASE_KWT_GU || [];
    const listPajak = () => window.DATABASE_PAJAK_GU || [];

    const BULAN_PANJANG = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    function tglPanjang(iso) {
        const m = String(iso || '').split('T')[0].match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (!m) return iso || '-';
        return `${Number(m[3])} ${BULAN_PANJANG[Number(m[2]) - 1]} ${m[1]}`;
    }
    function hariIniIso() {
        const d = new Date();
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    }
    function terbilang(n) {
        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'nol';
        const s = ['', 'satu', 'dua', 'tiga', 'empat', 'lima', 'enam', 'tujuh', 'delapan', 'sembilan', 'sepuluh', 'sebelas'];
        const f = (x) => {
            if (x < 12) return s[x];
            if (x < 20) return s[x - 10] + ' belas';
            if (x < 100) return s[Math.floor(x / 10)] + ' puluh' + (x % 10 ? ' ' + s[x % 10] : '');
            if (x < 200) return 'seratus' + (x % 100 ? ' ' + f(x % 100) : '');
            if (x < 1000) return s[Math.floor(x / 100)] + ' ratus' + (x % 100 ? ' ' + f(x % 100) : '');
            if (x < 2000) return 'seribu' + (x % 1000 ? ' ' + f(x % 1000) : '');
            if (x < 1e6) return f(Math.floor(x / 1e3)) + ' ribu' + (x % 1e3 ? ' ' + f(x % 1e3) : '');
            if (x < 1e9) return f(Math.floor(x / 1e6)) + ' juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '');
            return f(Math.floor(x / 1e9)) + ' miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '');
        };
        return f(n).replace(/\s+/g, ' ').trim();
    }
    function tarifBankOtomatis(bankStr) {
        const b = String(bankStr || '').trim().toLowerCase();
        if (!b || b.includes('jatim') || b.includes('bpd jatim')) return 0;
        return Math.max(0, Math.round(Number(cfg().biaya_transfer_lain) || 2900));
    }

    // ---------- State Sub-Tab & Form ----------
    let subTabAktif = 'antrean';
    let formItems = [];
    let formEditId = '';
    let formSumber = 'SPJ_GU';
    let formTargetSpjNom = 0;
    let editPenerimaId = '';
    let _pbLoadPromise = null;

    // ========================================================================
    // LAZY LOAD MODUL PINDAHBUKU (load_pb)
    // ========================================================================
    function tampilkanSkeletonPb() {
        if (typeof skeletonRowsHtml !== 'function') return;
        const peta = [
            ['tabelPbAntreanBody', 6],
            ['tabelPbDaftarBody', 7],
            ['tabelBkuBody', 9],
            ['tabelKwtBody', 7],
            ['tabelPajakGuBody', 8]
        ];
        peta.forEach(([id, cols]) => {
            const el = $(id);
            if (el) el.innerHTML = skeletonRowsHtml(cols, 4);
        });
    }

    function muatDataPb(paksa = false, opts = {}) {
        if (!bolehLihat()) return Promise.resolve(false);
        if (!paksa && window._pbDataLoaded) return Promise.resolve(true);
        if (_pbLoadPromise) return _pbLoadPromise;
        if (!window._pbDataLoaded) tampilkanSkeletonPb();

        _pbLoadPromise = apiPost({ action: 'load_pb', forceRefresh: !!opts.forceRefresh })
            .then(res => {
                if (res.status !== 'success') {
                    showToast('Gagal memuat data Pindahbuku: ' + (res.message || ''), 'error');
                    return false;
                }
                if (res.pbConfig) window.DATABASE_PB_CONFIG = res.pbConfig;
                window.DATABASE_PB_PENERIMA = res.pbPenerima || [];
                window.DATABASE_PB_HEADER = res.pbHeader || [];
                window.DATABASE_PB_DETAIL = res.pbDetail || [];
                window.DATABASE_BKU = res.bkuList || [];
                window.DATABASE_KWT_GU = res.kwtList || [];
                window.DATABASE_PAJAK_GU = res.pajakGuList || [];
                window._pbDataLoaded = true;
                render();
                if (typeof NOTIF !== 'undefined') NOTIF.perbarui(false);
                return true;
            })
            .catch(err => {
                if (String(err.message) !== 'Sesi berakhir') showToast('Gagal memuat Modul Pindahbuku: ' + err.message, 'error');
                return false;
            })
            .finally(() => { _pbLoadPromise = null; });
        return _pbLoadPromise;
    }

    function pastikanDimuat() {
        return window._pbDataLoaded ? Promise.resolve(true) : muatDataPb(false);
    }

    function bukaHalaman() {
        let savedSub = '';
        try { savedSub = sessionStorage.getItem('sesi_pb_subtab') || ''; } catch (e) {}
        if (['antrean', 'daftar', 'bku', 'kwitansi', 'pajak'].includes(savedSub) && savedSub !== subTabAktif) {
            switchSubTab(savedSub);
            if (!window._pbDataLoaded) { tampilkanSkeletonPb(); muatDataPb(false); }
            return;
        }
        if (window._pbDataLoaded) { render(); return; }
        tampilkanSkeletonPb();
        muatDataPb(false);
    }

    // ========================================================================
    // NAVIGASI SUB-TAB & RENDER UTAMA
    // ========================================================================
    function switchSubTab(tab) {
        subTabAktif = tab || 'antrean';
        try { sessionStorage.setItem('sesi_pb_subtab', subTabAktif); } catch (e) {}
        document.querySelectorAll('.pb-subtab-panel').forEach(el => el.classList.add('hidden'));
        document.querySelectorAll('.pb-subtab-btn').forEach(btn => {
            btn.className = 'pb-subtab-btn px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors flex items-center gap-1.5 whitespace-nowrap';
        });
        const pnl = $('pb-panel-' + subTabAktif);
        const btn = $('pb-tab-' + subTabAktif);
        if (pnl) pnl.classList.remove('hidden');
        if (btn) btn.className = 'pb-subtab-btn px-3.5 py-2 rounded-lg text-xs font-bold bg-sipd-navy text-white shadow-sm transition-colors flex items-center gap-1.5 whitespace-nowrap';
        render();
    }

    function render() {
        if (!bolehLihat()) return;
        const canEdit = bolehKelola();
        ['btnPbBaruNonSpj', 'btnPbBukaMasterPejabat', 'btnPbBukaMasterPenerima', 'btnTambahBku', 'btnTambahKwt', 'btnTambahPajakGu'].forEach(id => {
            const el = $(id); if (el) el.classList.toggle('hidden', !canEdit);
        });
        updateKpi();
        if (subTabAktif === 'antrean') renderAntrean();
        else if (subTabAktif === 'daftar') renderDaftarPb();
        else if (subTabAktif === 'bku') renderBku();
        else if (subTabAktif === 'kwitansi') renderKwitansi();
        else if (subTabAktif === 'pajak') renderPajakGu();
    }

    function hitungSaldoBku() {
        const rows = [...listBku()].sort((a, b) => (a.noUrut || 0) - (b.noUrut || 0));
        let saldo = 0, totIn = 0, totOut = 0;
        const withSaldo = rows.map(r => {
            const masuk = Number(r.penerimaan) || 0;
            const keluar = Number(r.jumlahPenarikan) || ((Number(r.penarikanTunai) || 0) + (Number(r.penarikanNonTunai) || 0));
            saldo += (masuk - keluar);
            totIn += masuk;
            totOut += keluar;
            return { ...r, _keluar: keluar, _saldo: saldo };
        });
        return { rows: withSaldo, saldo, totIn, totOut };
    }

    function updateKpi() {
        const spjGuSiap = (spjData || []).filter(x => {
            const jns = String(x.jenisSurat || 'GU').trim();
            return (jns === 'GU' && x.status === 'DISETUJUI') || (jns === 'LS' && String(x.jalurLs || '') === 'BENDAHARA' && x.status === 'CAIR_SP2D');
        });
        const hdrs = listHeader();
        const tunggu = hdrs.filter(h => h.statusPb !== 'SELESAI_PB');
        const selesai = hdrs.filter(h => h.statusPb === 'SELESAI_PB');
        const bkuStat = hitungSaldoBku();
        const pjkBelum = listPajak().filter(p => !p.ntpn && p.statusLapor !== 'SUDAH_SETOR' && p.statusLapor !== 'LAPOR' && p.statusLapor !== 'BUPOT');

        const setT = (id, t) => { const el = $(id); if (el) el.textContent = t; };
        setT('pbKpiAntrean', String(spjGuSiap.length));
        setT('pbKpiMenungguBukti', String(tunggu.length));
        setT('pbKpiSelesai', String(selesai.length));
        setT('pbKpiSaldoBku', rp(bkuStat.saldo));
        setT('pbKpiPajakBelum', String(pjkBelum.length));

        const bAnt = $('pbBadgeAntrean');
        if (bAnt) { bAnt.textContent = String(spjGuSiap.length); bAnt.classList.toggle('hidden', spjGuSiap.length === 0); }
        const bTng = $('pbBadgeDaftar');
        if (bTng) { bTng.textContent = String(tunggu.length); bTng.classList.toggle('hidden', tunggu.length === 0); }
        const bPjk = $('pbBadgePajak');
        if (bPjk) { bPjk.textContent = String(pjkBelum.length); bPjk.classList.toggle('hidden', pjkBelum.length === 0); }
    }

    // ========================================================================
    // SUB-TAB 1: ANTREAN SIAP PB (SPJ GU BERSTATUS DISETUJUI)
    // ========================================================================
    function renderAntrean() {
        const tbody = $('tabelPbAntreanBody');
        if (!tbody) return;
        const q = (v('cariPbAntrean') || '').toLowerCase();
        const hdrMap = {};
        listHeader().forEach(h => { if (h.idSpj) hdrMap[h.idSpj] = h; });

        const list = (spjData || []).filter(x => {
            const jns = String(x.jenisSurat || 'GU').trim();
            const okGu = jns === 'GU' && x.status === 'DISETUJUI';
            const okLs = jns === 'LS' && String(x.jalurLs || '') === 'BENDAHARA' && x.status === 'CAIR_SP2D';
            if (!okGu && !okLs) return false;
            if (q && !`${x.npd} ${x.pptk} ${x.subKegiatan} ${x.uraian} ${x.noSp2d || ''}`.toLowerCase().includes(q)) return false;
            return true;
        });

        if (!list.length) {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center py-10 text-slate-400 font-medium">Tidak ada antrean SPJ GU (DISETUJUI) atau LS Bendahara (CAIR_SP2D) yang menunggu Pemindahbukuan.</td></tr>';
            return;
        }
        const canEdit = bolehKelola();
        tbody.innerHTML = list.map(x => {
            const isLsBen = String(x.jenisSurat || 'GU').trim() === 'LS';
            const draft = hdrMap[x.id];
            const stDraft = draft
                ? `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[9px]"><i class="fa-solid fa-clock me-1"></i>Draft PB #${String(draft.noPbUrut).padStart(6, '0')} (Tunggu Bukti Bank)</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold text-[9px]">Siap Dibuatkan PB</span>`;
            let aksi = '';
            if (draft) {
                aksi = `<div class="flex flex-wrap justify-center gap-1">
                    <button type="button" onclick="PB.cetakSuratPb('${e(draft.idPb)}')" class="px-2.5 py-1 bg-sipd-navy hover:bg-slate-800 text-white rounded text-[10px] font-bold"><i class="fa-solid fa-print me-1"></i>Cetak PB</button>
                    ${!isLsBen ? `<button type="button" onclick="PB.cetakLembarVerif('${e(draft.idPb)}')" class="px-2.5 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold"><i class="fa-solid fa-clipboard-check me-1"></i>Verif</button>` : ''}
                    ${canEdit ? `<button type="button" onclick="PB.bukaEdit('${e(draft.idPb)}')" class="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[10px] font-bold" title="Edit Draft"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" onclick="PB.bukaUploadBukti('${e(draft.idPb)}')" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold shadow-sm"><i class="fa-solid fa-cloud-arrow-up me-1"></i>Upload Bukti Sah</button>` : ''}
                </div>`;
            } else {
                aksi = canEdit
                    ? `<button type="button" onclick="PB.bukaFormDariSpj('${e(x.id)}')" class="px-3 py-1.5 ${isLsBen ? 'bg-purple-600 hover:bg-purple-700' : 'bg-indigo-600 hover:bg-indigo-700'} text-white rounded text-[10px] font-bold shadow-sm"><i class="fa-solid fa-file-circle-plus me-1"></i>Buat Surat PB</button>`
                    : '<span class="text-[10px] text-slate-400 italic">Menunggu Bendahara</span>';
            }
            const jnsTag = isLsBen
                ? `<span class="px-1.5 py-0.5 rounded bg-purple-100 text-purple-800 border border-purple-200 font-bold text-[9px]">LS BENDAHARA</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[9px]">SPJ GU</span>`;
            return `<tr class="hover:bg-indigo-50/30 transition-colors">
                <td class="py-3 px-3 align-top whitespace-nowrap text-slate-500">${formatTanggalIndo(isLsBen && x.tglSp2d ? x.tglSp2d : x.createdAt)}<div class="mt-1">${jnsTag}</div></td>
                <td class="py-3 px-3 align-top max-w-[190px] whitespace-normal break-words"><div class="font-bold ${isLsBen ? 'text-purple-900' : 'text-indigo-900'}">${e(x.npd || '-')}</div>${isLsBen && x.noSp2d ? `<div class="text-[9px] font-mono text-emerald-700 mt-0.5">SP2D: ${e(x.noSp2d)}</div>` : ''}<div class="text-[10px] text-slate-400 mt-0.5">${e(x.id)}</div></td>
                <td class="py-3 px-3 align-top max-w-[260px] whitespace-normal break-words"><div class="font-bold text-slate-800">${e(x.subKegiatan || '-')}</div><div class="text-[10px] text-slate-500 line-clamp-2 mt-0.5">${e(x.uraian || '-')}</div></td>
                <td class="py-3 px-3 align-top whitespace-nowrap"><div class="font-semibold text-slate-700">${e(x.pptk || '-')}</div><div class="text-[10px] text-slate-400">${e(x.unitKerja || '-')}</div></td>
                <td class="py-3 px-3 align-top text-right font-mono font-bold text-slate-800 whitespace-nowrap">${rp(x.nominal)}</td>
                <td class="py-3 px-3 align-top text-center space-y-1.5"><div>${stDraft}</div><div>${aksi}</div></td>
            </tr>`;
        }).join('');
    }

    // Dipanggil dari tombol "PB" di Modal Detail SPJ (#modalVerify)
    async function bukaDariSpj(idSpj) {
        if (!bolehLihat()) { showToast('Anda tidak memiliki akses Modul Pindahbuku.', 'warning'); return; }
        closeModal('modalVerify');
        setJenisTampilan('PB');
        const ok = await pastikanDimuat();
        if (!ok) return;
        const existing = listHeader().find(h => h.idSpj === String(idSpj));
        if (existing) {
            switchSubTab('daftar');
            if (existing.statusPb !== 'SELESAI_PB' && bolehKelola()) {
                bukaUploadBukti(existing.idPb);
            }
        } else {
            switchSubTab('antrean');
            if (bolehKelola()) bukaFormDariSpj(idSpj);
        }
    }

    // ========================================================================
    // SUB-TAB 2: DAFTAR SURAT PB (GU & NON-SPJ)
    // ========================================================================
    function renderDaftarPb() {
        const tbody = $('tabelPbDaftarBody');
        if (!tbody) return;
        const q = (v('cariPbDaftar') || '').toLowerCase();
        const fSt = v('filterStatusPb') || 'ALL';
        const fSm = v('filterSumberPb') || 'ALL';

        const detCount = {};
        listDetail().forEach(d => { detCount[d.idPb] = (detCount[d.idPb] || 0) + 1; });

        const rows = [...listHeader()].sort((a, b) => (b.noPbUrut || 0) - (a.noPbUrut || 0)).filter(h => {
            if (fSt !== 'ALL' && h.statusPb !== fSt) return false;
            if (fSm !== 'ALL' && h.sumber !== fSm) return false;
            if (q) {
                const hay = `${h.noPbLengkap} ${h.noNpd} ${h.subKegiatan} ${h.uraian} ${h.noSpm}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-slate-400 font-medium">Belum ada Surat Pemindahbukuan yang tercatat.</td></tr>';
            return;
        }
        const canEdit = bolehKelola();
        tbody.innerHTML = rows.map(h => {
            const isGu = h.sumber === 'SPJ_GU';
            const isLsSpj = h.sumber === 'SPJ_LS';
            const isDone = h.statusPb === 'SELESAI_PB';
            const smBadge = isGu
                ? '<span class="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9px] font-bold">SPJ GU</span>'
                : (isLsSpj
                    ? '<span class="px-1.5 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200 text-[9px] font-bold">LS BENDAHARA</span>'
                    : '<span class="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200 text-[9px] font-bold">NON-SPJ</span>');
            const stBadge = isDone
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[9px]"><i class="fa-solid fa-circle-check me-1"></i>SELESAI PB</span>
                   <div class="text-[9px] text-slate-400 mt-0.5">Cair: ${formatTanggalIndo(h.tglCair)}</div>`
                : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[9px]"><i class="fa-solid fa-hourglass-half me-1"></i>MENUNGGU BUKTI BANK</span>`;

            const buktiBtn = (isDone && h.linkBuktiPb)
                ? `<button type="button" onclick="unduhBuktiPbAman({ idPb: '${e(h.idPb)}', idSpj: '${e(h.idSpj || '')}' }, this)" class="px-2 py-1 bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 rounded text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer" title="Lihat / Unduh Scan PB Sah"><i class="fa-solid fa-file-shield"></i>Bukti Sah</button>`
                : '';

            let aksi = `<div class="flex flex-wrap justify-center gap-1">
                <button type="button" onclick="PB.cetakSuratPb('${e(h.idPb)}')" class="px-2 py-1 bg-sipd-navy hover:bg-slate-800 text-white rounded text-[10px] font-bold" title="Cetak Surat Permohonan Pemindahbukuan (A4)"><i class="fa-solid fa-print me-1"></i>PB</button>`;
            if (isGu) {
                aksi += `<button type="button" onclick="PB.cetakLembarVerif('${e(h.idPb)}')" class="px-2 py-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded text-[10px] font-bold" title="Cetak Lembar Verifikasi SPJ (A4)"><i class="fa-solid fa-clipboard-check me-1"></i>Verif</button>`;
            }
            if (!isDone && canEdit) {
                aksi += `<button type="button" onclick="PB.bukaEdit('${e(h.idPb)}')" class="px-2 py-1 bg-amber-500 hover:bg-amber-600 text-white rounded text-[10px] font-bold" title="Edit Draft PB"><i class="fa-solid fa-pen"></i></button>`;
                aksi += `<button type="button" onclick="PB.bukaUploadBukti('${e(h.idPb)}')" class="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-[10px] font-bold shadow-sm" title="Upload scan PB TTD & Stempel Bank untuk menyelesaikan"><i class="fa-solid fa-cloud-arrow-up me-1"></i>Upload Bukti</button>`;
                aksi += `<button type="button" onclick="PB.hapusDraft('${e(h.idPb)}')" class="px-2 py-1 bg-red-600 hover:bg-red-700 text-white rounded text-[10px] font-bold" title="Hapus Draft PB"><i class="fa-solid fa-trash"></i></button>`;
            } else if (isDone) {
                aksi += buktiBtn;
                if (canEdit) {
                    aksi += `<button type="button" onclick="PB.bukaUploadBukti('${e(h.idPb)}', true)" class="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-600 border border-slate-300 rounded text-[10px] font-bold" title="Ganti File Scan Bukti Sah"><i class="fa-solid fa-arrows-rotate"></i></button>`;
                }
            }
            aksi += '</div>';

            return `<tr class="hover:bg-slate-50/70 transition-colors">
                <td class="py-3 px-3 align-top whitespace-nowrap">
                    <div class="font-mono font-extrabold text-sipd-navy">#${String(h.noPbUrut).padStart(6, '0')}</div>
                    <div class="text-[10px] text-slate-500 mt-0.5">${formatTanggalIndo(h.tglPb)}</div>
                    <div class="mt-1">${smBadge}</div>
                </td>
                <td class="py-3 px-3 align-top max-w-[240px] whitespace-normal break-words">
                    <div class="font-bold text-slate-800">${e(h.subKegiatan || h.uraian || '-')}</div>
                    ${h.noNpd ? `<div class="text-[10px] font-mono text-indigo-700 mt-0.5">NPD: ${e(h.noNpd)}</div>` : ''}
                    ${h.noSpm ? `<div class="text-[10px] font-mono text-slate-500 mt-0.5">SPM: ${e(h.noSpm)}</div>` : ''}
                    ${h.noSp2d ? `<div class="text-[10px] font-mono text-emerald-700 mt-0.5">SP2D: ${e(h.noSp2d)}</div>` : ''}
                    <div class="text-[10px] text-slate-400 mt-0.5">${detCount[h.idPb] || 0} baris penerima</div>
                </td>
                <td class="py-3 px-3 align-top text-right font-mono font-bold text-slate-800 whitespace-nowrap">${rp(h.totalBruto)}</td>
                <td class="py-3 px-3 align-top text-right font-mono text-amber-700 whitespace-nowrap">${rp(h.totalPajak)}</td>
                <td class="py-3 px-3 align-top text-right font-mono text-slate-500 whitespace-nowrap">${rp(h.totalPotBank)}</td>
                <td class="py-3 px-3 align-top text-right font-mono font-bold text-emerald-700 whitespace-nowrap">${rp(h.totalNetto)}</td>
                <td class="py-3 px-3 align-top text-center space-y-1.5"><div>${stBadge}</div>${aksi}</td>
            </tr>`;
        }).join('');
    }

    // ========================================================================
    // FORM BUAT / EDIT DRAFT SURAT PB (MULTI-PENERIMA)
    // ========================================================================
    function isiDatalistPenerima() {
        const dl = $('datalistPbPenerima');
        if (!dl) return;
        dl.innerHTML = listPenerima()
            .filter(p => p.status !== 'NONAKTIF')
            .sort((a, b) => a.nama.localeCompare(b.nama, 'id'))
            .map(p => `<option value="${e(p.nama)}">${e(p.bank)} - ${e(p.noRek)}</option>`)
            .join('');
    }

    function isiDropdownProgramPb() {
        const sel = $('pbProgram');
        if (!sel) return;
        let h = '<option value="">-- Opsional / Pilih Program --</option>';
        for (const p in referensiData) h += `<option value="${e(p)}">${e(p)}</option>`;
        sel.innerHTML = h;
    }
    function updateKegPb() {
        const p = v('pbProgram'), sk = $('pbKegiatan'), ss = $('pbSubKegiatan');
        if (sk) {
            let h = '<option value="">-- Pilih Kegiatan --</option>';
            if (p && referensiData[p]) for (const k in referensiData[p]) h += `<option value="${e(k)}">${e(k)}</option>`;
            sk.innerHTML = h;
        }
        if (ss) ss.innerHTML = '<option value="">-- Pilih Sub Kegiatan --</option>';
    }
    function updateSubPb() {
        const p = v('pbProgram'), k = v('pbKegiatan'), ss = $('pbSubKegiatan');
        if (!ss) return;
        let h = '<option value="">-- Pilih Sub Kegiatan --</option>';
        if (p && k && referensiData[p] && referensiData[p][k]) referensiData[p][k].forEach(s => { h += `<option value="${e(s)}">${e(s)}</option>`; });
        ss.innerHTML = h;
    }

    function bukaFormDariSpj(idSpj) {
        if (!bolehKelola()) { showToast('Hanya BENDAHARA atau SUPER_ADMIN yang dapat membuat Surat PB.', 'warning'); return; }
        const spj = (spjData || []).find(x => String(x.id) === String(idSpj));
        if (!spj) { showToast('Data SPJ tidak ditemukan.', 'error'); return; }
        const isLsBen = String(spj.jenisSurat || 'GU').trim() === 'LS';
        formEditId = '';
        formSumber = isLsBen ? 'SPJ_LS' : 'SPJ_GU';
        formTargetSpjNom = Math.round(Number(spj.nominal) || 0);

        $('pbModalJudul').textContent = isLsBen
            ? 'Buat Surat Permohonan Pemindahbukuan (LS Bendahara)'
            : 'Buat Surat Permohonan Pemindahbukuan (SPJ GU)';
        $('pbModalSub').textContent = isLsBen
            ? `Tarik otomatis dari SPJ LS Bendahara • No: ${spj.npd || '-'} • SP2D: ${spj.noSp2d || '-'}`
            : `Tarik otomatis dari SPJ GU • NPD: ${spj.npd || '-'}`;
        $('pbIdSpj').value = spj.id;
        $('pbTglPb').value = hariIniIso();
        $('pbTglVerif').value = isLsBen ? '' : hariIniIso();
        $('pbNoNpd').value = spj.npd || '';
        if ($('pbNoSpj')) $('pbNoSpj').value = '';
        $('pbNoSpm').value = isLsBen ? (spj.noSpm || '') : '';
        if ($('pbNoSp2d')) $('pbNoSp2d').value = isLsBen ? (spj.noSp2d || '') : '';
        if ($('pbTglSp2d')) $('pbTglSp2d').value = isLsBen ? (spj.tglSp2d || '') : '';
        $('pbUraian').value = spj.uraian || '';
        $('pbCatatan').value = '';
        $('pbNumpangLewat').checked = isLsBen;

        isiDatalistPenerima();
        isiDropdownProgramPb();
        setSelectValue($('pbProgram'), spj.program || ''); updateKegPb();
        setSelectValue($('pbKegiatan'), spj.kegiatan || ''); updateSubPb();
        setSelectValue($('pbSubKegiatan'), spj.subKegiatan || '');

        aturModeFormPb(formSumber);
        formItems = [buatItemKosong(spj.uraian || '', formTargetSpjNom)];
        renderBarisFormPb();
        openModal('modalFormPb');
    }

    function bukaFormNonSpj() {
        if (!bolehKelola()) { showToast('Hanya BENDAHARA atau SUPER_ADMIN yang dapat membuat Surat PB.', 'warning'); return; }
        formEditId = '';
        formSumber = 'NON_SPJ';
        formTargetSpjNom = 0;

        $('pbModalJudul').textContent = 'Buat Surat PB Mandiri / Non-SPJ (Gaji, TPP, THR, LS Rutin)';
        $('pbModalSub').textContent = 'Menggunakan penomoran urut PB yang sama agar nomor ke Bank Jatim tidak loncat';
        $('pbIdSpj').value = '';
        $('pbTglPb').value = hariIniIso();
        $('pbTglVerif').value = '';
        $('pbNoNpd').value = '';
        if ($('pbNoSpj')) $('pbNoSpj').value = '';
        $('pbNoSpm').value = '';
        if ($('pbNoSp2d')) $('pbNoSp2d').value = '';
        if ($('pbTglSp2d')) $('pbTglSp2d').value = '';
        $('pbUraian').value = '';
        $('pbCatatan').value = '';
        $('pbNumpangLewat').checked = true;

        isiDatalistPenerima();
        isiDropdownProgramPb();
        updateKegPb();
        aturModeFormPb('NON_SPJ');
        formItems = [buatItemKosong('', 0)];
        renderBarisFormPb();
        openModal('modalFormPb');
    }

    function bukaEdit(idPb) {
        if (!bolehKelola()) { showToast('Hanya BENDAHARA atau SUPER_ADMIN yang dapat mengedit Draft PB.', 'warning'); return; }
        const h = listHeader().find(x => x.idPb === idPb);
        if (!h) { showToast('Data PB tidak ditemukan.', 'error'); return; }
        if (h.statusPb === 'SELESAI_PB') { showToast('Surat PB yang sudah SELESAI PB tidak dapat diedit.', 'warning'); return; }

        formEditId = h.idPb;
        formSumber = h.sumber;
        const spj = h.idSpj ? (spjData || []).find(x => String(x.id) === String(h.idSpj)) : null;
        formTargetSpjNom = spj ? Math.round(Number(spj.nominal) || 0) : 0;

        $('pbModalJudul').textContent = `Edit Draft Surat PB #${String(h.noPbUrut).padStart(6, '0')}`;
        $('pbModalSub').textContent = `${h.noPbLengkap}`;
        $('pbIdSpj').value = h.idSpj || '';
        $('pbTglPb').value = h.tglPb || hariIniIso();
        $('pbTglVerif').value = h.tglVerif || h.tglPb || hariIniIso();
        $('pbNoNpd').value = h.noNpd || '';
        if ($('pbNoSpj')) $('pbNoSpj').value = h.noSpj || '';
        $('pbNoSpm').value = h.noSpm || '';
        if ($('pbNoSp2d')) $('pbNoSp2d').value = h.noSp2d || '';
        if ($('pbTglSp2d')) $('pbTglSp2d').value = h.tglSp2d || '';
        $('pbUraian').value = h.uraian || '';
        $('pbCatatan').value = h.catatan || '';
        $('pbNumpangLewat').checked = !!h.numpangLewatBku;

        isiDatalistPenerima();
        isiDropdownProgramPb();
        setSelectValue($('pbProgram'), h.program || ''); updateKegPb();
        setSelectValue($('pbKegiatan'), h.kegiatan || ''); updateSubPb();
        setSelectValue($('pbSubKegiatan'), h.subKegiatan || '');

        aturModeFormPb(h.sumber);
        const dets = listDetail().filter(d => d.idPb === h.idPb).sort((a, b) => (a.noUrut || 0) - (b.noUrut || 0));
        formItems = dets.length ? dets.map(d => ({
            keterangan: d.keterangan, namaPenerima: d.namaPenerima, noRek: d.noRek, bank: d.bank || 'Bank Jatim',
            npwpNik: d.npwpNik || '', bruto: d.bruto, skemaPajak: 'MANUAL', jenisPajak: d.jenisPajak || '',
            dpp: d.dpp || 0, potPajak: d.potPajak || 0, potBank: d.potBank || 0
        })) : [buatItemKosong('', 0)];
        renderBarisFormPb();
        openModal('modalFormPb');
    }

    function aturModeFormPb(sumber) {
        const isGu = sumber === 'SPJ_GU';
        const isLsSpj = sumber === 'SPJ_LS';
        const isLinkedSpj = isGu || isLsSpj;
        $('boxPbVerifTgl').classList.toggle('hidden', !isGu);
        $('boxPbNumpangLewat').classList.toggle('hidden', isGu);
        if ($('pbNumpangLewat')) $('pbNumpangLewat').disabled = isLsSpj;
        if ($('boxPbSp2dRow')) $('boxPbSp2dRow').classList.toggle('hidden', isGu);
        $('boxPbTargetBanner').classList.toggle('hidden', !isLinkedSpj);
        ['pbNoNpd'].forEach(id => { const el = $(id); if (el) { el.readOnly = isLinkedSpj; el.classList.toggle('bg-slate-100', isLinkedSpj); } });
        ['pbProgram', 'pbKegiatan', 'pbSubKegiatan'].forEach(id => {
            const el = $(id);
            if (el) { el.style.pointerEvents = isLinkedSpj ? 'none' : 'auto'; el.tabIndex = isLinkedSpj ? -1 : 0; el.classList.toggle('bg-slate-100', isLinkedSpj); }
        });
    }

    function buatItemKosong(ket, bruto) {
        return {
            keterangan: ket || '', namaPenerima: '', noRek: '', bank: 'Bank Jatim', npwpNik: '',
            bruto: Math.round(Number(bruto) || 0), skemaPajak: 'BEBAS', jenisPajak: '', dpp: 0, potPajak: 0, potBank: 0
        };
    }

    function tambahBarisItem() {
        formItems.push(buatItemKosong('', 0));
        renderBarisFormPb();
    }

    function hapusBarisItem(idx) {
        if (formItems.length <= 1) { showToast('Minimal harus ada 1 baris penerima.', 'warning'); return; }
        formItems.splice(idx, 1);
        renderBarisFormPb();
    }

    function terapkanSkemaPajak(it) {
        const b = Math.max(0, Math.round(Number(it.bruto) || 0));
        const sk = it.skemaPajak || 'MANUAL';
        if (sk === 'BEBAS') { it.jenisPajak = ''; it.dpp = 0; it.potPajak = 0; }
        else if (sk === 'PPH21_ASN_0') { it.jenisPajak = 'PPh 21 Final ASN Gol I-II (0%)'; it.dpp = b; it.potPajak = 0; }
        else if (sk === 'PPH21_5') { it.jenisPajak = 'PPh 21 Final ASN Gol III (5%)'; it.dpp = b; it.potPajak = Math.round(b * 0.05); }
        else if (sk === 'PPH21_15') { it.jenisPajak = 'PPh 21 Final ASN Gol IV (15%)'; it.dpp = b; it.potPajak = Math.round(b * 0.15); }
        else if (sk === 'PPH21_NON_ASN') {
            // PP 58/2023 & PMK 168/2023: Bukan Pegawai = Tarif Ps. 17 (5%) x 50% Bruto = 2,5%
            it.jenisPajak = 'PPh 21 Bukan Pegawai (2,5%)';
            it.dpp = Math.round(b * 0.50);
            it.potPajak = Math.round(b * 0.025);
        }
        else if (sk === 'PPH23_2') { it.jenisPajak = 'PPh 23 (2%)'; it.dpp = b; it.potPajak = Math.round(b * 0.02); }
        else if (sk === 'MAMIN_DAERAH') {
            const dpp = Math.round((100 / 110) * b);
            it.jenisPajak = 'PBJT Mamin 10% (Daerah)';
            it.dpp = dpp;
            it.potPajak = Math.round(dpp * 0.10);
        }
        else if (sk === 'MAMIN_PPH21') {
            // UU HKPD PBJT Mamin 10% (Daerah) + PPh 21 Bukan Pegawai 2,5% (otomatis dipecah saat finalisasi PB)
            const dpp = Math.round((100 / 110) * b);
            const pjkDaerah = Math.round(dpp * 0.10);
            const pph21 = Math.round(dpp * 0.025);
            it.jenisPajak = 'PBJT Mamin 10% + PPh 21';
            it.dpp = dpp;
            it.potPajak = pjkDaerah + pph21;
        } else if (sk === 'MAMIN_PPH23') {
            const dpp = Math.round((100 / 110) * b);
            const pjkDaerah = Math.round(dpp * 0.10);
            const pph23 = Math.round(dpp * 0.02);
            it.jenisPajak = 'PBJT Mamin 10% + PPh 23';
            it.dpp = dpp;
            it.potPajak = pjkDaerah + pph23;
        } else if (sk === 'PPN_PPH22') {
            // PMK 131/2024: PPN 12% x DPP Nilai Lain (11/12) = efektif 11% + PPh 22 1,5%
            const dpp = Math.round(b / 1.11);
            const ppn = b - dpp;
            const pph22 = Math.round(dpp * 0.015);
            it.jenisPajak = 'PPN 12% (11/12) + PPh 22';
            it.dpp = dpp;
            it.potPajak = ppn + pph22;
        }
    }

    function ubahFieldItem(idx, field, val) {
        const it = formItems[idx];
        if (!it) return;
        if (field === 'namaPenerima') {
            it.namaPenerima = val;
            const match = listPenerima().find(p => p.nama.toUpperCase() === String(val || '').trim().toUpperCase());
            if (match) {
                it.noRek = match.noRek || '';
                it.bank = match.bank || 'Bank Jatim';
                it.npwpNik = match.npwpNik || '';
                it.potBank = tarifBankOtomatis(it.bank);
                renderBarisFormPb();
                return;
            }
        } else if (field === 'bank') {
            it.bank = val;
            it.potBank = tarifBankOtomatis(val);
            const elPb = $('pbRowPotBank_' + idx);
            if (elPb) elPb.value = it.potBank;
        } else if (field === 'bruto') {
            it.bruto = Math.max(0, Math.round(Number(val) || 0));
            if (it.skemaPajak !== 'MANUAL') {
                terapkanSkemaPajak(it);
                const elPj = $('pbRowPotPajak_' + idx);
                if (elPj) elPj.value = it.potPajak;
            }
        } else if (field === 'skemaPajak') {
            it.skemaPajak = val;
            if (val !== 'MANUAL') {
                terapkanSkemaPajak(it);
                const elPj = $('pbRowPotPajak_' + idx);
                if (elPj) elPj.value = it.potPajak;
            }
        } else if (field === 'potPajak') {
            it.potPajak = Math.max(0, Math.round(Number(val) || 0));
            it.skemaPajak = 'MANUAL';
            const elSk = $('pbRowSkema_' + idx);
            if (elSk) elSk.value = 'MANUAL';
            if (it.potPajak > 0 && !it.jenisPajak) it.jenisPajak = 'PPh / Pajak';
        } else if (field === 'potBank') {
            it.potBank = Math.max(0, Math.round(Number(val) || 0));
        } else {
            it[field] = val;
        }
        perbaruiTotalFormPb();
    }

    function renderBarisFormPb() {
        const tbody = $('pbItemsBody');
        if (!tbody) return;
        tbody.innerHTML = formItems.map((it, idx) => {
            const netto = Math.max(0, (Number(it.bruto) || 0) - (Number(it.potPajak) || 0) - (Number(it.potBank) || 0));
            return `<tr class="border-b border-slate-100 align-top bg-white">
                <td class="p-1.5 text-center font-mono text-[11px] font-bold text-slate-500 pt-2.5">${String(idx + 1).padStart(2, '0')}</td>
                <td class="p-1.5 min-w-[170px]">
                    <input type="text" value="${e(it.keterangan)}" oninput="PB.ubahFieldItem(${idx},'keterangan',this.value)" placeholder="Cth: Belanja Mamin / Honor PPTK" class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs outline-none focus:border-indigo-500">
                </td>
                <td class="p-1.5 min-w-[165px]">
                    <input type="text" list="datalistPbPenerima" value="${e(it.namaPenerima)}" oninput="PB.ubahFieldItem(${idx},'namaPenerima',this.value)" placeholder="Ketik / pilih penerima..." class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-semibold outline-none focus:border-indigo-500">
                    <input type="text" value="${e(it.npwpNik || '')}" oninput="PB.ubahFieldItem(${idx},'npwpNik',this.value)" placeholder="NPWP/NIK (opsional)" class="w-full px-2 py-1 mt-1 border border-slate-200 rounded text-[10px] font-mono outline-none focus:border-indigo-500">
                </td>
                <td class="p-1.5 min-w-[140px]">
                    <input type="text" value="${e(it.noRek)}" oninput="PB.ubahFieldItem(${idx},'noRek',this.value)" placeholder="No. Rekening" class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono outline-none focus:border-indigo-500">
                    <input type="text" value="${e(it.bank)}" oninput="PB.ubahFieldItem(${idx},'bank',this.value)" placeholder="Bank Jatim / BRI / ..." class="w-full px-2 py-1 mt-1 border border-slate-200 rounded text-[10px] outline-none focus:border-indigo-500">
                </td>
                <td class="p-1.5 min-w-[115px]">
                    <input type="number" min="0" step="1" value="${it.bruto || ''}" oninput="PB.ubahFieldItem(${idx},'bruto',this.value)" placeholder="Bruto" class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono text-right outline-none focus:border-indigo-500">
                </td>
                <td class="p-1.5 min-w-[135px]">
                    <select id="pbRowSkema_${idx}" onchange="PB.ubahFieldItem(${idx},'skemaPajak',this.value)" class="w-full px-1.5 py-1 border border-slate-200 rounded text-[10px] bg-slate-50 outline-none mb-1">
                        <option value="BEBAS" ${it.skemaPajak === 'BEBAS' ? 'selected' : ''}>Bebas Pajak (0)</option>
                        <option value="PPH21_ASN_0" ${it.skemaPajak === 'PPH21_ASN_0' ? 'selected' : ''}>PPh 21 ASN Gol I-II (0%)</option>
                        <option value="PPH21_5" ${it.skemaPajak === 'PPH21_5' ? 'selected' : ''}>PPh 21 ASN Gol III (5%)</option>
                        <option value="PPH21_15" ${it.skemaPajak === 'PPH21_15' ? 'selected' : ''}>PPh 21 ASN Gol IV (15%)</option>
                        <option value="PPH21_NON_ASN" ${it.skemaPajak === 'PPH21_NON_ASN' ? 'selected' : ''}>PPh 21 Bukan Pegawai (2,5%)</option>
                        <option value="PPH23_2" ${it.skemaPajak === 'PPH23_2' ? 'selected' : ''}>PPh 23 Jasa (2%)</option>
                        <option value="MAMIN_DAERAH" ${it.skemaPajak === 'MAMIN_DAERAH' ? 'selected' : ''}>PBJT Mamin Daerah 10%</option>
                        <option value="MAMIN_PPH21" ${it.skemaPajak === 'MAMIN_PPH21' ? 'selected' : ''}>PBJT 10% + PPh 21 (2,5%)</option>
                        <option value="MAMIN_PPH23" ${it.skemaPajak === 'MAMIN_PPH23' ? 'selected' : ''}>PBJT 10% + PPh 23 (2%)</option>
                        <option value="PPN_PPH22" ${it.skemaPajak === 'PPN_PPH22' ? 'selected' : ''}>PPN 12%×11/12 + PPh 22</option>
                        <option value="MANUAL" ${it.skemaPajak === 'MANUAL' ? 'selected' : ''}>Input Manual</option>
                    </select>
                    <input type="number" id="pbRowPotPajak_${idx}" min="0" step="1" value="${it.potPajak || 0}" oninput="PB.ubahFieldItem(${idx},'potPajak',this.value)" class="w-full px-2 py-1 border border-slate-300 rounded text-xs font-mono text-right outline-none focus:border-amber-500">
                </td>
                <td class="p-1.5 min-w-[90px]">
                    <input type="number" id="pbRowPotBank_${idx}" min="0" step="1" value="${it.potBank || 0}" oninput="PB.ubahFieldItem(${idx},'potBank',this.value)" class="w-full px-2 py-1.5 border border-slate-300 rounded text-xs font-mono text-right outline-none focus:border-indigo-500">
                </td>
                <td class="p-1.5 text-right font-mono font-bold text-emerald-700 text-xs pt-2.5 whitespace-nowrap" id="pbRowNetto_${idx}">${numId(netto)}</td>
                <td class="p-1.5 text-center pt-2">
                    <button type="button" onclick="PB.hapusBarisItem(${idx})" class="w-6 h-6 rounded bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 text-[10px]"><i class="fa-solid fa-xmark"></i></button>
                </td>
            </tr>`;
        }).join('');
        perbaruiTotalFormPb();
    }

    function perbaruiTotalFormPb() {
        let totB = 0, totP = 0, totK = 0, totN = 0;
        formItems.forEach((it, idx) => {
            const b = Math.max(0, Math.round(Number(it.bruto) || 0));
            const p = Math.max(0, Math.round(Number(it.potPajak) || 0));
            const k = Math.max(0, Math.round(Number(it.potBank) || 0));
            const n = Math.max(0, b - p - k);
            totB += b; totP += p; totK += k; totN += n;
            const elN = $('pbRowNetto_' + idx);
            if (elN) elN.textContent = numId(n);
        });
        if ($('pbTotBruto')) $('pbTotBruto').textContent = rp(totB);
        if ($('pbTotPajak')) $('pbTotPajak').textContent = rp(totP);
        if ($('pbTotBank')) $('pbTotBank').textContent = rp(totK);
        if ($('pbTotNetto')) $('pbTotNetto').textContent = rp(totN);
        if ($('pbTerbilangPreview')) $('pbTerbilangPreview').textContent = totB > 0 ? (terbilang(totB) + ' rupiah') : '-';

        if ((formSumber === 'SPJ_GU' || formSumber === 'SPJ_LS') && $('pbTargetInfo')) {
            const lblSpj = formSumber === 'SPJ_LS' ? 'SPJ LS Bendahara' : 'SPJ GU';
            const selisih = formTargetSpjNom - totB;
            if (selisih === 0) {
                $('pbTargetInfo').innerHTML = `<span class="text-emerald-700 font-bold"><i class="fa-solid fa-circle-check me-1"></i>Cocok 100% dengan Nominal ${lblSpj} (${rp(formTargetSpjNom)})</span>`;
            } else {
                $('pbTargetInfo').innerHTML = `<span class="text-amber-700 font-bold"><i class="fa-solid fa-triangle-exclamation me-1"></i>Target Nominal ${lblSpj}: ${rp(formTargetSpjNom)} &bull; Selisih: ${rp(selisih)}</span>`;
            }
        }
    }

    async function simpanDraftPb(ev) {
        ev.preventDefault();
        if (!bolehKelola()) return;
        const totB = formItems.reduce((a, x) => a + (Number(x.bruto) || 0), 0);
        if ((formSumber === 'SPJ_GU' || formSumber === 'SPJ_LS') && formTargetSpjNom > 0 && totB !== formTargetSpjNom) {
            const okSelisih = await tanyaKonfirmasi({
                judul: 'Total Bruto Berbeda dengan Nominal SPJ GU',
                pesan: `Total Bruto rincian PB (${rp(totB)}) tidak sama dengan Nominal SPJ GU (${rp(formTargetSpjNom)}). Tetap simpan Draft PB?`,
                labelYa: 'Ya, Tetap Simpan',
                tipe: 'warning'
            });
            if (!okSelisih) return;
        }

        const btn = $('btnSimpanDraftPb'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';

        const payload = {
            action: 'pb_simpan',
            idPb: formEditId,
            sumber: formSumber,
            idSpj: v('pbIdSpj'),
            tglPb: v('pbTglPb'),
            tglVerif: v('pbTglVerif'),
            noNpd: v('pbNoNpd'),
            noSpj: v('pbNoSpj'),
            noSpm: v('pbNoSpm'),
            noSp2d: v('pbNoSp2d'),
            tglSp2d: v('pbTglSp2d'),
            program: v('pbProgram'),
            kegiatan: v('pbKegiatan'),
            subKegiatan: v('pbSubKegiatan'),
            uraian: v('pbUraian'),
            catatan: v('pbCatatan'),
            numpangLewatBku: !!($('pbNumpangLewat') && $('pbNumpangLewat').checked),
            simpanMasterPenerima: true,
            items: formItems
        };

        apiPost(payload)
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan PB: ' + res.message, 'error'); return; }
                window.DATABASE_PB_PENERIMA = window.DATABASE_PB_PENERIMA || [];
                formItems.forEach(it => {
                    const nm = String(it.namaPenerima || '').trim();
                    const rk = String(it.noRek || '').replace(/\s+/g, '');
                    if (!nm || !rk) return;
                    const ada = window.DATABASE_PB_PENERIMA.some(p =>
                        String(p.nama || '').trim().toUpperCase() === nm.toUpperCase() && String(p.noRek || '').trim() === rk
                    );
                    if (!ada) {
                        window.DATABASE_PB_PENERIMA.push({
                            id: 'PEN-LOKAL-' + Date.now() + '-' + Math.floor(Math.random() * 999),
                            nama: nm, noRek: rk, bank: String(it.bank || 'Bank Jatim').trim(),
                            npwpNik: String(it.npwpNik || '').trim(), kategori: 'UMUM', status: 'AKTIF'
                        });
                    }
                });
                closeModal('modalFormPb');
                showToast(`Draft PB tersimpan (${res.noPbLengkap}). Silakan cetak, minta TTD & stempel Bank Jatim, lalu unggah Bukti Sah.`, 'success', 5500);
                return muatDataPb(true).then(() => { switchSubTab('daftar'); });
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusDraft(idPb) {
        if (!bolehKelola()) return;
        const h = listHeader().find(x => x.idPb === idPb);
        if (!h) return;
        const ok = await tanyaKonfirmasi({
            judul: 'Hapus Draft Surat PB?',
            pesan: `Draft PB ${h.noPbLengkap} akan dihapus. Status SPJ GU tidak berubah (tetap DISETUJUI).`,
            labelYa: 'Ya, Hapus Draft',
            tipe: 'danger'
        });
        if (!ok) return;
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Menghapus draft Surat PB...', h.noPbLengkap);
        apiPost({ action: 'pb_hapus', idPb })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus draft: ' + res.message, 'error'); return; }
                showToast('Draft Surat PB dihapus.');
                return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (typeof setBusyOverlay === 'function') setBusyOverlay(false); });
    }

    // ========================================================================
    // GERBANG FINALISASI: UPLOAD SCAN BUKTI PB SAH (TTD + STEMPEL DINAS & BANK)
    // ========================================================================
    function bukaUploadBukti(idPb, gantiBuktiSaja = false) {
        if (!bolehKelola()) { showToast('Hanya BENDAHARA atau SUPER_ADMIN yang dapat mengunggah Bukti PB Sah.', 'warning'); return; }
        const h = listHeader().find(x => x.idPb === idPb);
        if (!h) { showToast('Data Surat PB tidak ditemukan.', 'error'); return; }
        $('upPbId').value = h.idPb;
        $('upPbGantiSaja').value = gantiBuktiSaja ? '1' : '0';
        $('upPbJudul').textContent = gantiBuktiSaja ? 'Ganti File Scan Bukti PB Sah' : 'Upload Bukti PB Sah & Selesaikan';
        $('upPbSub').textContent = h.noPbLengkap;
        $('upPbInfoUraian').textContent = h.subKegiatan || h.uraian || '-';
        $('upPbInfoBruto').textContent = rp(h.totalBruto);
        $('upPbInfoNetto').textContent = rp(h.totalNetto);
        $('upPbTglCair').value = h.tglCair || h.tglPb || hariIniIso();
        $('upPbFile').value = '';
        $('upPbChecklistOtomatis').classList.toggle('hidden', gantiBuktiSaja);
        $('upPbInfoSpjGu').classList.toggle('hidden', h.sumber !== 'SPJ_GU' && h.sumber !== 'SPJ_LS');
        openModal('modalUploadBuktiPb');
    }

    async function prosesUploadBuktiSah(ev) {
        ev.preventDefault();
        if (!bolehKelola()) return;
        const idPb = v('upPbId');
        const tglCair = v('upPbTglCair');
        const gantiBuktiSaja = v('upPbGantiSaja') === '1';
        const inpFile = $('upPbFile');
        const file = inpFile && inpFile.files && inpFile.files[0];

        if (!tglCair) { showToast('Tanggal Cair / Validasi Bank wajib diisi.', 'warning'); return; }
        if (!file) { showToast('Pilih file scan hasil cetak PB yang sudah TTD & stempel lengkap (PDF/JPG/PNG).', 'warning'); return; }
        const ext = (file.name.includes('.') ? file.name.split('.').pop() : '').toLowerCase();
        if (!['pdf', 'jpg', 'jpeg', 'png'].includes(ext)) {
            showToast('Format file harus PDF, JPG, atau PNG.', 'error'); return;
        }
        if (file.size > 10 * 1024 * 1024) {
            showToast('Ukuran file melebihi 10 MB. Kompres hasil scan terlebih dahulu.', 'error'); return;
        }

        const btn = $('btnSubmitBuktiPb'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Mengunggah &amp; Menyinkronkan...';
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Membaca file scan...', file.name);

        try {
            const b64 = await new Promise((resolve, reject) => {
                const r = new FileReader();
                r.onload = () => resolve(String(r.result).split(',')[1] || '');
                r.onerror = () => reject(new Error('Gagal membaca file scan.'));
                r.readAsDataURL(file);
            });
            if (typeof setBusyOverlay === 'function') {
                setBusyOverlay(
                    true,
                    gantiBuktiSaja ? 'Memperbarui file scan Bukti PB...' : 'Mengunggah & Menyelesaikan PB...',
                    gantiBuktiSaja
                        ? 'Menyimpan file terbaru ke Google Drive...'
                        : 'Menyimpan scan ke Drive & menyinkronkan SPJ GU, Email PPTK, BKU, Kwitansi & Pajak...'
                );
            }
            const res = await apiPost({
                action: 'pb_upload_final',
                idPb, tglCair, gantiBuktiSaja,
                fileName: file.name,
                fileData: b64
            });
            if (res.status !== 'success') {
                showToast('Gagal menyelesaikan PB: ' + res.message, 'error');
                return;
            }
            const hdrLama = listHeader().find(x => x.idPb === idPb);
            if (typeof window._hapusCacheBuktiPb === 'function') window._hapusCacheBuktiPb(idPb, (hdrLama && hdrLama.idSpj) || '');
            closeModal('modalUploadBuktiPb');
            if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Memperbarui tampilan...', 'Menarik data transaksi terbaru...');
            await tarikDataDariServer(true, { includePb: true });
            if (res.gantiBuktiSaja) {
                showToast('File scan Bukti PB Sah berhasil diperbarui.');
            } else {
                const ringkas = [];
                if (res.spjTersinkron) ringkas.push('Status SPJ GU → SUDAH DIPINDAHBUKUKAN & Email PPTK terkirim');
                ringkas.push('Tercatat di BKU');
                if (res.jmlKwt) ringkas.push(`${res.jmlKwt} Kwitansi`);
                if (res.jmlPajak) ringkas.push(`${res.jmlPajak} Rekap Pajak`);
                showToast('Pindahbuku Selesai! ' + ringkas.join(' • '), 'success', 6000);
            }
        } catch (err) {
            if (String(err.message) !== 'Sesi berakhir') showToast('Gagal mengunggah bukti: ' + err.message, 'error');
        } finally {
            btn.disabled = false; btn.innerHTML = asli;
            if (typeof setBusyOverlay === 'function') setBusyOverlay(false);
        }
    }

    // ========================================================================
    // CETAK HTML A4: SURAT PERMOHONAN PEMINDAHBUKUAN & LEMBAR VERIFIKASI SPJ
    // Disamakan dengan format dokumen resmi dinas (000201_PERDIN.pdf)
    // ========================================================================
    function tglStripDmy(iso) {
        const s = String(iso || '').split('T')[0];
        if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
        const [y, m, d] = s.split('-');
        return `${d}-${m}-${y}`;
    }

    function cetakSuratPb(idPb) {
        const h = listHeader().find(x => x.idPb === idPb);
        if (!h) { showToast('Data PB tidak ditemukan.', 'error'); return; }
        const dets = listDetail().filter(d => d.idPb === idPb).sort((a, b) => (a.noUrut || 0) - (b.noUrut || 0));
        const c = cfg();
        const tglTeks = tglPanjang(h.tglPb);
        const terbilangTxt = terbilang(h.totalBruto).toLowerCase() + ' rupiah';
        const noSpjManual = String(h.noSpj || '').trim();
        const logoUrl = new URL('Logo_KabBlitar.png', window.location.href).href;

        const barisHtml = dets.map((d, i) => `
            <tr>
                <td class="tc">${String(i + 1).padStart(2, '0')}</td>
                <td>${e(d.keterangan)}</td>
                <td>${e(d.namaPenerima)}</td>
                <td class="tc mono">${e(d.noRek)}</td>
                <td class="tc">${e(d.bank)}</td>
                <td class="tr mono">${numId(d.bruto)}</td>
                <td class="tr mono">${numId(d.potPajak || 0)}</td>
                <td class="tr mono">${numId(d.potBank || 0)}</td>
                <td class="tr mono">${numId(d.netto)}</td>
            </tr>`).join('');

        const win = window.open('', '_blank', 'width=960,height=780');
        if (!win) { showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak surat.', 'warning'); return; }
        win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Surat PB - ${e(h.noPbLengkap)}</title>
        <style>
            @page { size: A4 portrait; margin: 10mm 11mm 12mm 12mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 9.8px; line-height: 1.32; margin: 0; padding: 14px; background: #fff; }
            .no-print { text-align: right; margin-bottom: 10px; }
            .no-print button { padding: 7px 14px; font-weight: bold; font-size: 12px; cursor: pointer; background: #101D38; color: #fff; border: none; border-radius: 5px; }
            @media print { .no-print { display: none; } body { padding: 0; } }
            .kop { display: flex; align-items: center; border-bottom: 2.5px solid #000; padding-bottom: 6px; margin-bottom: 8px; position: relative; }
            .kop::after { content: ''; position: absolute; left: 0; right: 0; bottom: -4px; border-bottom: 1px solid #000; }
            .kop img { width: 54px; height: 54px; object-fit: contain; margin-right: 10px; }
            .kop-txt { flex: 1; text-align: center; }
            .kop-txt .l1 { font-size: 12.5px; font-weight: bold; letter-spacing: 0.4px; }
            .kop-txt .l2 { font-size: 12.8px; font-weight: bold; margin-top: 1px; }
            .kop-txt .l3 { font-size: 9.5px; margin-top: 2px; }
            .judul { text-align: center; font-size: 11.5px; font-weight: bold; margin: 10px 0 8px 0; letter-spacing: 0.3px; }
            table.meta { width: 100%; border-collapse: collapse; margin-bottom: 5px; }
            table.meta td { padding: 1.8px 3px; vertical-align: top; }
            table.nominal { width: 100%; border-collapse: collapse; margin: 6px 0 3px 0; }
            table.nominal td { padding: 2px 3px; vertical-align: top; }
            table.data { width: 100%; border-collapse: collapse; margin: 8px 0 8px 0; font-size: 9.3px; }
            table.data th, table.data td { border: 1px solid #000; padding: 4px 4.5px; vertical-align: middle; }
            table.data th { background: #fff; text-align: center; font-weight: bold; }
            table.data tbody td { vertical-align: top; }
            table.data tfoot td { font-weight: bold; }
            .tc { text-align: center; } .tr { text-align: right; } .b { font-weight: bold; } .mono { font-variant-numeric: tabular-nums; }
            .penutup { margin-top: 6px; font-size: 9.5px; }
            .ttd-grid { display: flex; justify-content: space-between; margin-top: 18px; page-break-inside: avoid; }
            .ttd-box { width: 45%; text-align: center; font-size: 9.8px; }
            .ttd-space { height: 56px; }
            table.lembar { margin-top: 18px; border-collapse: collapse; font-size: 8.8px; }
            table.lembar td { padding: 1px 3px; vertical-align: top; }
        </style></head><body>
            <div class="no-print"><button onclick="window.print()">Cetak / Simpan PDF (A4)</button></div>
            <div class="kop">
                <img src="${e(logoUrl)}" onerror="this.style.display='none'" alt="Logo">
                <div class="kop-txt">
                    <div class="l1">PEMERINTAH KABUPATEN BLITAR</div>
                    <div class="l2">${e(c.nama_dinas)}</div>
                    <div class="l3">${e(c.alamat_dinas)}</div>
                </div>
            </div>
            <div class="judul">SURAT PERMOHONAN PEMINDAH BUKUAN DANA</div>

            <table class="meta">
                <tr>
                    <td style="width:15%;">No SPJ</td><td style="width:2%;">:</td><td style="width:31%;">${e(noSpjManual)}</td>
                    <td style="width:11%;">Kepada</td><td style="width:2%;">:</td><td style="width:39%;">${e(c.bank_tujuan)}</td>
                </tr>
                <tr>
                    <td>Tanggal</td><td>:</td><td>${noSpjManual ? e(tglTeks) : ''}</td>
                    <td>Dari</td><td>:</td><td>Pengguna Anggaran</td>
                </tr>
                <tr>
                    <td colspan="3">Tahun Anggaran ${e(String(CONFIG.TAHUN_ANGGARAN || '2027'))}</td>
                    <td>Nomor</td><td>:</td><td style="word-break:break-word;">${e(h.noPbLengkap)}</td>
                </tr>
                <tr>
                    <td>Bank/Pos</td><td>:</td><td>${e(c.bank_asal)}</td>
                    <td>Tanggal</td><td>:</td><td>${e(tglTeks)}</td>
                </tr>
            </table>

            <table class="nominal">
                <tr>
                    <td style="width:78%;">Hendaklah memindahbukukan dari buku rekening <b>${e(c.nama_rek_asal)}</b> Nomor Rekening <b>${e(c.no_rek_asal)}</b> Uang Sebesar</td>
                    <td style="width:5%;" class="tr b">Rp</td>
                    <td style="width:17%;" class="tr b mono">${numId(h.totalBruto)}</td>
                </tr>
            </table>

            <table class="meta" style="margin-bottom:6px;">
                <tr><td style="width:15%;">Terbilang</td><td style="width:2%;">:</td><td style="font-style:italic;">${e(terbilangTxt)}</td></tr>
                <tr><td>Program</td><td>:</td><td>${e(h.program || '-')}</td></tr>
                <tr><td>Kegiatan</td><td>:</td><td>${e(h.kegiatan || '-')}</td></tr>
                <tr><td>Sub. Kegiatan</td><td>:</td><td>${e(h.subKegiatan || h.uraian || '-')}</td></tr>
            </table>

            <table class="data">
                <thead>
                    <tr>
                        <th rowspan="2" style="width:4%;">No</th>
                        <th rowspan="2" style="width:19%;">Keterangan</th>
                        <th rowspan="2" style="width:17%;">Pihak Ketiga /<br>Penerima</th>
                        <th rowspan="2" style="width:12%;">No Rekening</th>
                        <th rowspan="2" style="width:8%;">Bank/Pos</th>
                        <th rowspan="2" style="width:10%;">Jumlah Bruto</th>
                        <th colspan="2" style="width:19%;">Potongan</th>
                        <th rowspan="2" style="width:11%;">Jumlah Netto</th>
                    </tr>
                    <tr>
                        <th style="width:11%;">PPN/PPh/PJK daerah</th>
                        <th style="width:8%;">Potongan Bank</th>
                    </tr>
                </thead>
                <tbody>${barisHtml}</tbody>
                <tfoot>
                    <tr>
                        <td colspan="5" class="tc">JUMLAH</td>
                        <td class="tr mono">${numId(h.totalBruto)}</td>
                        <td class="tr mono">${h.totalPajak ? numId(h.totalPajak) : ''}</td>
                        <td class="tr mono">${h.totalPotBank ? numId(h.totalPotBank) : ''}</td>
                        <td class="tr mono">${numId(h.totalNetto)}</td>
                    </tr>
                </tfoot>
            </table>

            ${Number(h.totalPotBank) > 0 ? `<div style="margin-top:4px;font-size:8.4px;color:#1e293b;border:1px dashed #64748b;padding:4px 6px;"><b>Catatan Biaya Transfer Antarbank:</b> Potongan bank sebesar <b>Rp ${numId(h.totalPotBank)}</b> untuk transfer ke rekening selain Bank Jatim dibebankan dari nilai netto sesuai ketentuan perbankan/persetujuan penerima. Nilai kwitansi tanda terima dicatat sebesar Jumlah Bruto dengan melampirkan bukti pemindahbukuan ini.</div>` : ''}
            <div class="penutup">Kami bertanggungjawab penuh atas kebenaran data yang kami sampaikan, demikian atas kerjasamanya disampaikan terima kasih.</div>

            <div class="ttd-grid">
                <div class="ttd-box">
                    <div>&nbsp;</div>
                    <div class="b">BENDAHARA PENGELUARAN</div>
                    <div class="ttd-space"></div>
                    <div class="b" style="text-decoration:underline;">${e(c.bendahara_nama)}</div>
                    ${c.bendahara_pangkat ? `<div>${e(c.bendahara_pangkat)}</div>` : ''}
                    <div>NIP. ${e(c.bendahara_nip)}</div>
                </div>
                <div class="ttd-box">
                    <div>${e(c.kota_surat || 'Blitar')}, ${e(tglTeks)}</div>
                    <div class="b">PENGGUNA ANGGARAN</div>
                    <div class="ttd-space"></div>
                    <div class="b" style="text-decoration:underline;">${e(c.pa_nama)}</div>
                    ${c.pa_pangkat ? `<div>${e(c.pa_pangkat)}</div>` : ''}
                    <div>NIP. ${e(c.pa_nip)}</div>
                </div>
            </div>

            <table class="lembar">
                <tr><td>Lembar 1</td><td>:</td><td>bank yang ditunjuk</td></tr>
                <tr><td>Lembar 2</td><td>:</td><td>Pengguna Anggaran/Kuasa Pengguna Anggaran</td></tr>
                <tr><td>Lembar 3</td><td>:</td><td>Pihak Ketiga</td></tr>
                <tr><td>Lembar 4</td><td>:</td><td>Bendahara Pengeluaran</td></tr>
            </table>
        </body></html>`);
        win.document.close();
    }

    function cetakLembarVerif(idPb) {
        const h = listHeader().find(x => x.idPb === idPb);
        if (!h) { showToast('Data PB tidak ditemukan.', 'error'); return; }
        const c = cfg();
        const tglStrip = tglStripDmy(h.tglVerif || h.tglPb) || tglPanjang(h.tglVerif || h.tglPb);
        const noVerifTampil = `${c.kode_verif_prefix || '940'}/${String(h.noVerifUrut || h.noPbUrut).padStart(6, '0')}/${c.kode_skpd}/${CONFIG.TAHUN_ANGGARAN || '2027'}`;
        const logoUrl = new URL('Logo_KabBlitar.png', window.location.href).href;

        const itemsA = [
            'Apakah nota pesanan/yang dipersamakan telah ada',
            'Apakah nota tagihan/yang dipersamakan telah ada',
            'Apakah kwitansi telah ada dan telah ditandatangani',
            'Apakah No rekening penerima telah ada dan sesuai',
            'Apakah berkas pajak telah ada dan sesuai',
            'Dokumen-dokumen lain yang mendukung'
        ];
        const itemsB = [
            'Apakah nota pengajuan pencairan telah ada',
            'Apakah NPD dan tanda terima telah ada',
            'Apakah spj per rincian obyek telah ada dan ditandatangani',
            'Apakah data data dan angka dalam dokumen telah sesuai',
            'Kelengkapan yang lain yang mendukung'
        ];
        const renderRows = (arr) => arr.map((txt, i) => `
            <tr>
                <td class="tc" style="width:5%;">${i + 1}.</td>
                <td style="width:57%;">${e(txt)}</td>
                <td class="tc" style="width:8%;"><span class="chkbox"></span></td>
                <td class="tc" style="width:8%;"><span class="chkbox"></span></td>
                <td style="width:22%;"></td>
            </tr>`).join('');

        const win = window.open('', '_blank', 'width=860,height=780');
        if (!win) { showToast('Pop-up diblokir browser. Izinkan pop-up untuk mencetak.', 'warning'); return; }
        win.document.write(`<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>Lembar Verifikasi - ${e(noVerifTampil)}</title>
        <style>
            @page { size: A4 portrait; margin: 14mm 15mm; }
            * { box-sizing: border-box; }
            body { font-family: Arial, Helvetica, sans-serif; color: #000; font-size: 11px; line-height: 1.38; margin: 0; padding: 14px; background: #fff; }
            .no-print { text-align: right; margin-bottom: 10px; }
            .no-print button { padding: 7px 14px; font-weight: bold; font-size: 12px; cursor: pointer; background: #101D38; color: #fff; border: none; border-radius: 5px; }
            @media print { .no-print { display: none; } body { padding: 0; } }
            .kop { display: flex; align-items: center; border-bottom: 2.5px solid #000; padding-bottom: 7px; margin-bottom: 14px; position: relative; }
            .kop::after { content: ''; position: absolute; left: 0; right: 0; bottom: -4px; border-bottom: 1px solid #000; }
            .kop img { width: 62px; height: 62px; object-fit: contain; margin-right: 12px; }
            .kop-txt { flex: 1; text-align: center; }
            .kop-txt .l1 { font-size: 13.5px; font-weight: bold; }
            .kop-txt .l2 { font-size: 14px; font-weight: bold; margin-top: 2px; line-height: 1.2; }
            .kop-txt .l3 { font-size: 10px; margin-top: 3px; }
            .kop-txt .l4 { font-size: 12px; font-weight: bold; margin-top: 2px; letter-spacing: 2px; }
            .judul { text-align: center; font-size: 13px; font-weight: bold; text-decoration: underline; margin-top: 6px; margin-bottom: 3px; }
            .nomor { text-align: center; font-size: 11px; margin-bottom: 16px; }
            table.meta { width: 100%; border-collapse: collapse; margin-bottom: 14px; }
            table.meta td { padding: 2.5px 3px; vertical-align: top; }
            table.chk { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
            table.chk td, table.chk th { padding: 5px 4px; vertical-align: middle; }
            table.chk tr.sec-row td { padding-top: 12px; padding-bottom: 6px; font-weight: bold; }
            .chkbox { display: inline-block; width: 15px; height: 15px; border: 1.4px solid #000; }
            .tc { text-align: center; } .b { font-weight: bold; }
            .ttd-grid { display: flex; justify-content: space-between; margin-top: 38px; page-break-inside: avoid; }
            .ttd-box { width: 46%; text-align: center; font-size: 11px; }
            .ttd-space { height: 66px; }
        </style></head><body>
            <div class="no-print"><button onclick="window.print()">Cetak / Simpan PDF (A4)</button></div>
            <div class="kop">
                <img src="${e(logoUrl)}" onerror="this.style.display='none'" alt="Logo">
                <div class="kop-txt">
                    <div class="l1">PEMERINTAH KABUPATEN BLITAR</div>
                    <div class="l2">DINAS PERUMAHAN RAKYAT, KAWASAN<br>PERMUKIMAN, DAN PERTANAHAN</div>
                    <div class="l3">Jl. Sudanco Supriyadi No. 86 Telp. (0342) 801317 Kode Pos 66132</div>
                    <div class="l4">BLITAR</div>
                </div>
            </div>
            <div class="judul">LEMBAR VERIFIKASI SPJ</div>
            <div class="nomor">No. ${e(noVerifTampil)}</div>

            <table class="meta">
                <tr><td style="width:20%;">NO NPD</td><td style="width:2%;">:</td><td>${e(h.noNpd || '-')}</td></tr>
                <tr><td>PROGRAM</td><td>:</td><td>${e(h.program || '-')}</td></tr>
                <tr><td>KEGIATAN</td><td>:</td><td>${e(h.kegiatan || '-')}</td></tr>
                <tr><td>SUB KEGIATAN</td><td>:</td><td>${e(h.subKegiatan || '-')}</td></tr>
            </table>

            <table class="chk">
                <tr class="sec-row">
                    <td colspan="2">A. KELENGKAPAN DOKUMEN SPJ</td>
                    <td class="tc">Ya</td>
                    <td class="tc">Tidak</td>
                    <td class="tc">Keterangan</td>
                </tr>
                ${renderRows(itemsA)}
                <tr class="sec-row">
                    <td colspan="5">B. KELENGKAPAN PENCAIRAN</td>
                </tr>
                ${renderRows(itemsB)}
            </table>

            <div class="ttd-grid">
                <div class="ttd-box">
                    <div>&nbsp;</div>
                    <div>Disetujui Oleh,</div>
                    <div>PPK Dinas Perumahan Rakyat, Kawasan Permukiman dan Pertanahan</div>
                    <div class="ttd-space"></div>
                    <div class="b" style="text-decoration:underline;">${e(c.ppk_nama)}</div>
                    <div>NIP. ${e(c.ppk_nip)}</div>
                </div>
                <div class="ttd-box">
                    <div>${e(c.kota_surat || 'Blitar')}, ${e(tglStrip)}</div>
                    <div>Diverifikasi Oleh,</div>
                    <div>Bendahara Pengeluaran</div>
                    <div class="ttd-space"></div>
                    <div class="b" style="text-decoration:underline;">${e(c.bendahara_nama)}</div>
                    <div>NIP. ${e(c.bendahara_nip)}</div>
                </div>
            </div>
        </body></html>`);
        win.document.close();
    }

    // ========================================================================
    // SUB-TAB 3: BUKU KAS UMUM (BKU)
    // ========================================================================
    function renderBku() {
        const tbody = $('tabelBkuBody');
        if (!tbody) return;
        const { rows, saldo, totIn, totOut } = hitungSaldoBku();
        if ($('bkuStatMasuk')) $('bkuStatMasuk').textContent = rp(totIn);
        if ($('bkuStatKeluar')) $('bkuStatKeluar').textContent = rp(totOut);
        if ($('bkuStatSaldo')) $('bkuStatSaldo').textContent = rp(saldo);

        const q = (v('cariBku') || '').toLowerCase();
        const fBln = v('filterBulanBku') || 'ALL';
        const tampil = rows.filter(r => {
            if (fBln !== 'ALL') {
                const m = String(r.tgl || '').match(/^\d{4}-(\d{2})-/);
                if (!m || m[1] !== fBln) return false;
            }
            if (q && !`${r.uraian} ${r.noBukti} ${r.noNpd} ${r.noSpm} ${r.jenis}`.toLowerCase().includes(q)) return false;
            return true;
        });

        if (!tampil.length) {
            tbody.innerHTML = '<tr><td colspan="9" class="text-center py-10 text-slate-400 font-medium">Belum ada transaksi di Buku Kas Umum (BKU). Mulai dengan input Pencairan UP atau selesaikan PB.</td></tr>';
            return;
        }
        const canEdit = bolehKelola();
        const badgeJenis = (j) => {
            const m = {
                UP_MASUK: 'bg-emerald-100 text-emerald-800 border-emerald-300',
                GU_MASUK: 'bg-teal-100 text-teal-800 border-teal-300',
                PB_GU: 'bg-indigo-50 text-indigo-700 border-indigo-200',
                PB_LS: 'bg-purple-50 text-purple-700 border-purple-200',
                PB_NON_SPJ: 'bg-sky-50 text-sky-700 border-sky-200'
            }[j] || 'bg-slate-100 text-slate-600 border-slate-200';
            return `<span class="px-1.5 py-0.5 border rounded text-[9px] font-bold ${m}">${e(j)}</span>`;
        };
        tbody.innerHTML = tampil.map(r => `<tr class="hover:bg-blue-50/30 transition-colors">
            <td class="py-2.5 px-2.5 text-center font-mono text-slate-500 align-top">${r.noUrut}</td>
            <td class="py-2.5 px-2.5 whitespace-nowrap text-slate-600 align-top">${formatTanggalIndo(r.tgl)}<div class="mt-1">${badgeJenis(r.jenis)}</div></td>
            <td class="py-2.5 px-3 max-w-[260px] whitespace-normal break-words align-top">
                <div class="font-semibold text-slate-800">${e(r.uraian)}</div>
                ${r.noBukti ? `<div class="text-[10px] font-mono text-slate-500 mt-0.5 break-all">Bukti: ${e(r.noBukti)}</div>` : ''}
                ${r.noNpd ? `<div class="text-[10px] font-mono text-indigo-600">NPD: ${e(r.noNpd)}</div>` : ''}
            </td>
            <td class="py-2.5 px-2.5 text-right font-mono font-bold text-emerald-700 whitespace-nowrap align-top">${r.penerimaan ? numId(r.penerimaan) : '-'}</td>
            <td class="py-2.5 px-2.5 text-right font-mono text-slate-600 whitespace-nowrap align-top">${r.penarikanTunai ? numId(r.penarikanTunai) : '-'}</td>
            <td class="py-2.5 px-2.5 text-right font-mono text-rose-700 font-semibold whitespace-nowrap align-top">${r.penarikanNonTunai ? numId(r.penarikanNonTunai) : '-'}</td>
            <td class="py-2.5 px-2.5 text-right font-mono font-extrabold ${r._saldo < 0 ? 'text-red-600' : 'text-sipd-navy'} bg-slate-50/70 whitespace-nowrap align-top">${numId(r._saldo)}</td>
            <td class="py-2.5 px-2.5 max-w-[160px] whitespace-normal break-all text-[10px] font-mono text-slate-500 align-top">${r.noSpm ? `${e(r.noSpm)}<br><span class="text-slate-400">${formatTanggalIndo(r.tglSpm)}</span>` : '-'}</td>
            <td class="py-2.5 px-2.5 text-center whitespace-nowrap align-top">
                ${canEdit ? `<button type="button" onclick="PB.bukaModalBku('${e(r.idBku)}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded text-[10px] font-bold" title="Lengkapi No. SPM / keterangan"><i class="fa-solid fa-pen"></i></button>
                ${!r.idPb ? `<button type="button" onclick="PB.hapusBku('${e(r.idBku)}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded text-[10px] font-bold ml-1" title="Hapus baris BKU manual"><i class="fa-solid fa-trash"></i></button>` : `<span class="inline-flex items-center px-1.5 py-1 text-slate-400 text-[10px] ml-0.5" title="Terkunci otomatis dari Surat PB Sah (sesuai rekening koran Bank Jatim)"><i class="fa-solid fa-lock"></i></span>`}` : '-'}
            </td>
        </tr>`).join('');
    }

    function bukaModalBku(idBku) {
        if (!bolehKelola()) return;
        const r = idBku ? listBku().find(x => x.idBku === idBku) : null;
        $('bkuFormId').value = r ? r.idBku : '';
        $('bkuModalJudul').textContent = r ? 'Edit Transaksi BKU / Lengkapi SPM' : 'Input Transaksi BKU (UP / SP2D GU Masuk / Manual)';
        $('bkuTgl').value = r ? (r.tgl || hariIniIso()) : hariIniIso();
        $('bkuJenis').value = r ? r.jenis : 'GU_MASUK';
        $('bkuUraian').value = r ? r.uraian : '';
        $('bkuNoBukti').value = r ? r.noBukti : '';
        $('bkuNoNpd').value = r ? r.noNpd : '';
        $('bkuPenerimaan').value = r ? (r.penerimaan || '') : '';
        $('bkuPenarikanTunai').value = r ? (r.penarikanTunai || '') : '';
        $('bkuPenarikanNonTunai').value = r ? (r.penarikanNonTunai || '') : '';
        $('bkuNoSpm').value = r ? r.noSpm : '';
        $('bkuTglSpm').value = r ? (r.tglSpm || '') : '';
        $('bkuNilaiSpm').value = r ? (r.nilaiSpm || '') : '';
        $('bkuKeterangan').value = r ? r.keterangan : '';
        openModal('modalBkuForm');
    }

    function simpanBku(ev) {
        ev.preventDefault();
        const btn = $('btnSimpanBku'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';
        apiPost({
            action: 'bku_simpan',
            idBku: v('bkuFormId'), tgl: v('bkuTgl'), jenis: v('bkuJenis'), uraian: v('bkuUraian'),
            noBukti: v('bkuNoBukti'), noNpd: v('bkuNoNpd'),
            penerimaan: v('bkuPenerimaan'), penarikanTunai: v('bkuPenarikanTunai'), penarikanNonTunai: v('bkuPenarikanNonTunai'),
            noSpm: v('bkuNoSpm'), tglSpm: v('bkuTglSpm'), nilaiSpm: v('bkuNilaiSpm'), keterangan: v('bkuKeterangan')
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan BKU: ' + res.message, 'error'); return; }
                closeModal('modalBkuForm');
                showToast('Transaksi BKU tersimpan.');
                return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusBku(idBku) {
        const ok = await tanyaKonfirmasi({ judul: 'Hapus Baris BKU?', pesan: 'Baris transaksi BKU ini akan dihapus dan saldo berjalan akan dihitung ulang.', labelYa: 'Ya, Hapus', tipe: 'danger' });
        if (!ok) return;
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Menghapus baris BKU...');
        apiPost({ action: 'bku_hapus', idBku })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
                showToast('Baris BKU dihapus.');
                return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (typeof setBusyOverlay === 'function') setBusyOverlay(false); });
    }

    // ========================================================================
    // SUB-TAB 4: REKAP KWITANSI GU
    // ========================================================================
    function renderKwitansi() {
        const tbody = $('tabelKwtBody');
        if (!tbody) return;
        const q = (v('cariKwt') || '').toLowerCase();
        const rows = [...listKwt()].sort((a, b) => (b.noKwtUrut || 0) - (a.noKwtUrut || 0)).filter(k =>
            !q || `${k.noKwtLengkap} ${k.noPbLengkap} ${k.subKegiatan} ${k.uraian} ${k.penerima}`.toLowerCase().includes(q)
        );
        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center py-10 text-slate-400 font-medium">Belum ada data Rekap Kwitansi GU. Kwitansi otomatis terbentuk saat Bukti PB GU selesai diunggah.</td></tr>';
            return;
        }
        const canEdit = bolehKelola();
        tbody.innerHTML = rows.map(k => `<tr class="hover:bg-purple-50/30 transition-colors">
            <td class="py-2.5 px-3 font-mono font-bold text-purple-800 whitespace-nowrap align-top">${e(k.noKwtLengkap)}</td>
            <td class="py-2.5 px-3 whitespace-nowrap text-slate-500 align-top">${formatTanggalIndo(k.tglPb)}</td>
            <td class="py-2.5 px-3 max-w-[200px] whitespace-normal break-words align-top"><div class="font-semibold text-slate-800">${e(k.subKegiatan)}</div><div class="text-[10px] font-mono text-slate-400 break-all mt-0.5">${e(k.noPbLengkap)}</div></td>
            <td class="py-2.5 px-3 max-w-[260px] whitespace-normal break-words text-slate-700 align-top">${e(k.uraian)}</td>
            <td class="py-2.5 px-3 whitespace-nowrap text-slate-600 align-top">${e(k.penerima || '-')}</td>
            <td class="py-2.5 px-3 text-right font-mono font-bold text-slate-800 whitespace-nowrap align-top">${rp(k.nominal)}</td>
            <td class="py-2.5 px-3 text-center whitespace-nowrap align-top">
                ${canEdit ? `<button type="button" onclick="PB.bukaModalKwt('${e(k.idKwt)}')" class="px-2 py-1 bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200 rounded text-[10px] font-bold"><i class="fa-solid fa-pen"></i></button>
                <button type="button" onclick="PB.hapusKwt('${e(k.idKwt)}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded text-[10px] font-bold ml-1"><i class="fa-solid fa-trash"></i></button>` : '-'}
            </td>
        </tr>`).join('');
    }

    function bukaModalKwt(idKwt) {
        if (!bolehKelola()) return;
        const k = idKwt ? listKwt().find(x => x.idKwt === idKwt) : null;
        $('kwtFormId').value = k ? k.idKwt : '';
        $('kwtModalJudul').textContent = k ? `Edit Kwitansi (${k.noKwtLengkap})` : 'Tambah Pecahan Kwitansi GU Baru';
        const selPb = $('kwtPilihPb');
        if (selPb) {
            const pbGu = listHeader().filter(h => h.sumber === 'SPJ_GU' && h.statusPb === 'SELESAI_PB');
            selPb.innerHTML = '<option value="">-- Tanpa Tautan PB (Manual) --</option>' +
                pbGu.map(h => `<option value="${e(h.idPb)}">#${String(h.noPbUrut).padStart(6, '0')} - ${e(h.subKegiatan || h.uraian)} (${rp(h.totalBruto)})</option>`).join('');
            selPb.value = k ? (k.idPb || '') : '';
            selPb.disabled = !!k;
        }
        $('kwtUraian').value = k ? k.uraian : '';
        $('kwtNominal').value = k ? k.nominal : '';
        $('kwtPenerima').value = k ? k.penerima : '';
        openModal('modalKwtForm');
    }

    function simpanKwt(ev) {
        ev.preventDefault();
        const btn = $('btnSimpanKwt'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';
        apiPost({
            action: 'kwt_simpan', idKwt: v('kwtFormId'), idPb: v('kwtPilihPb'),
            uraian: v('kwtUraian'), nominal: v('kwtNominal'), penerima: v('kwtPenerima')
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan kwitansi: ' + res.message, 'error'); return; }
                closeModal('modalKwtForm'); showToast('Kwitansi tersimpan.'); return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusKwt(idKwt) {
        const ok = await tanyaKonfirmasi({ judul: 'Hapus Baris Kwitansi?', pesan: 'Data kwitansi ini akan dihapus dari Rekap Kwitansi GU.', labelYa: 'Ya, Hapus', tipe: 'danger' });
        if (!ok) return;
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Menghapus kwitansi GU...');
        apiPost({ action: 'kwt_hapus', idKwt })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
                showToast('Kwitansi dihapus.');
                return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (typeof setBusyOverlay === 'function') setBusyOverlay(false); });
    }

    // ========================================================================
    // SUB-TAB 5: REKAP PAJAK GU
    // ========================================================================
    function renderPajakGu() {
        const tbody = $('tabelPajakGuBody');
        if (!tbody) return;
        const q = (v('cariPajakGu') || '').toLowerCase();
        const fSt = v('filterStatusPajakGu') || 'ALL';
        const fKat = v('filterKategoriPajakGu') || 'ALL';
        const getKat = (p) => String(p.kategoriPajak || (/mamin|pbjt|daerah/i.test(String(p.jenisPajak || '')) ? 'DAERAH' : 'PUSAT')).toUpperCase();
        const semua = listPajak();
        let totPjk = 0, sdhSetor = 0, blmSetor = 0;
        semua.forEach(p => {
            totPjk += Number(p.jumlahPajak) || 0;
            if (p.ntpn || p.statusLapor === 'SUDAH_SETOR' || p.statusLapor === 'BUPOT' || p.statusLapor === 'LAPOR') sdhSetor += Number(p.jumlahPajak) || 0;
            else blmSetor += Number(p.jumlahPajak) || 0;
        });
        if ($('pjkStatTotal')) $('pjkStatTotal').textContent = rp(totPjk);
        if ($('pjkStatSudah')) $('pjkStatSudah').textContent = rp(sdhSetor);
        if ($('pjkStatBelum')) $('pjkStatBelum').textContent = rp(blmSetor);

        const rows = [...semua].reverse().filter(p => {
            const isSetor = !!(p.ntpn || p.statusLapor === 'SUDAH_SETOR' || p.statusLapor === 'BUPOT' || p.statusLapor === 'LAPOR');
            if (fSt === 'BELUM' && isSetor) return false;
            if (fSt === 'SUDAH' && !isSetor) return false;
            if (fKat !== 'ALL' && getKat(p) !== fKat) return false;
            if (q && !`${p.uraianBelanja} ${p.jenisPajak} ${p.namaRekanan} ${p.noSpm} ${p.ntpn} ${p.idBilling}`.toLowerCase().includes(q)) return false;
            return true;
        });

        if (!rows.length) {
            tbody.innerHTML = '<tr><td colspan="8" class="text-center py-10 text-slate-400 font-medium">Belum ada data Rekap Pajak GU. Baris PB dengan potongan pajak otomatis masuk ke sini setelah upload bukti sah.</td></tr>';
            return;
        }
        const canEdit = bolehKelola();
        tbody.innerHTML = rows.map(p => {
            const isSetor = !!(p.ntpn || p.statusLapor === 'SUDAH_SETOR' || p.statusLapor === 'BUPOT' || p.statusLapor === 'LAPOR');
            const stBadge = isSetor
                ? `<span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold text-[9px]">${e(p.statusLapor || 'SUDAH_SETOR')}</span>`
                : `<span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-300 font-bold text-[9px]">BELUM SETOR</span>`;
            return `<tr class="hover:bg-orange-50/30 transition-colors">
                <td class="py-2.5 px-3 whitespace-nowrap text-slate-500 align-top">${formatTanggalIndo(p.tglPb)}<div class="text-[9px] font-bold text-slate-400">${e(p.bulan || '-')} &middot; ${e(p.jenisSpm)}</div></td>
                <td class="py-2.5 px-3 max-w-[230px] whitespace-normal break-words align-top"><div class="font-semibold text-slate-800">${e(p.uraianBelanja)}</div>${p.noSpm ? `<div class="text-[10px] font-mono text-slate-500 break-all mt-0.5">SPM: ${e(p.noSpm)}</div>` : ''}</td>
                <td class="py-2.5 px-3 whitespace-nowrap align-top"><span class="px-1.5 py-0.5 ${getKat(p) === 'DAERAH' ? 'bg-teal-50 text-teal-800 border-teal-200' : 'bg-orange-50 text-orange-800 border-orange-200'} border rounded font-bold text-[10px]">${e(p.jenisPajak)}</span><div class="mt-0.5 flex items-center gap-1"><span class="px-1 py-0.2 rounded text-[8.5px] font-bold ${getKat(p) === 'DAERAH' ? 'bg-teal-100 text-teal-800' : 'bg-slate-100 text-slate-600'}">${getKat(p) === 'DAERAH' ? 'DAERAH' : 'PUSAT'}</span>${p.kodeAkunPajak ? `<span class="text-[10px] font-mono text-slate-400">${e(p.kodeAkunPajak)}</span>` : ''}</div></td>
                <td class="py-2.5 px-3 text-right font-mono text-slate-600 whitespace-nowrap align-top">${numId(p.dpp)}</td>
                <td class="py-2.5 px-3 text-right font-mono font-bold text-orange-800 whitespace-nowrap align-top">${rp(p.jumlahPajak)}</td>
                <td class="py-2.5 px-3 max-w-[160px] whitespace-normal break-words align-top"><div class="font-semibold text-slate-700">${e(p.namaRekanan || '-')}</div><div class="text-[10px] font-mono text-slate-400">${e(p.npwpNik || '-')}</div></td>
                <td class="py-2.5 px-3 whitespace-nowrap align-top">
                    <div>${stBadge}</div>
                    ${p.ntpn ? `<div class="text-[10px] font-mono text-emerald-700 font-bold mt-0.5">${getKat(p) === 'DAERAH' ? 'No. STS:' : 'NTPN:'} ${e(p.ntpn)}</div>` : ''}
                    ${p.idBilling ? `<div class="text-[10px] font-mono text-slate-500">Bill: ${e(p.idBilling)}</div>` : ''}
                </td>
                <td class="py-2.5 px-3 text-center whitespace-nowrap align-top">
                    ${canEdit ? `<button type="button" onclick="PB.bukaModalPajak('${e(p.idPajak)}')" class="px-2.5 py-1 ${getKat(p) === 'DAERAH' ? 'bg-teal-600 hover:bg-teal-700' : 'bg-orange-600 hover:bg-orange-700'} text-white rounded text-[10px] font-bold"><i class="fa-solid fa-pen-to-square me-1"></i>${getKat(p) === 'DAERAH' ? 'STS' : 'NTPN'}</button>
                    <button type="button" onclick="PB.hapusPajak('${e(p.idPajak)}')" class="px-2 py-1 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded text-[10px] font-bold ml-1"><i class="fa-solid fa-trash"></i></button>` : '-'}
                </td>
            </tr>`;
        }).join('');
    }

    function perbaruiLabelPajakModal() {
        const isDaerah = v('pjkKategori') === 'DAERAH';
        if ($('lblPjkNtpn')) $('lblPjkNtpn').textContent = isDaerah ? 'No. STS / Bukti Setor Kas Daerah' : 'NTPN (Nomor Transaksi Penerimaan Negara)';
        if ($('lblPjkBilling')) $('lblPjkBilling').textContent = isDaerah ? 'Kode Billing Pajak Daerah (Bapenda)' : 'ID Billing DJP (Coretax)';
    }

    function bukaModalPajak(idPajak) {
        if (!bolehKelola()) return;
        const p = idPajak ? listPajak().find(x => x.idPajak === idPajak) : null;
        $('pjkFormId').value = p ? p.idPajak : '';
        $('pjkModalJudul').textContent = p ? 'Lengkapi NTPN / No. STS & Status Pajak' : 'Input Pajak Manual';
        if ($('pjkKategori')) {
            const katDef = p ? (p.kategoriPajak || (/mamin|pbjt|daerah/i.test(String(p.jenisPajak || '')) ? 'DAERAH' : 'PUSAT')) : 'PUSAT';
            $('pjkKategori').value = katDef;
        }
        $('pjkNoSpm').value = p ? p.noSpm : '';
        $('pjkNoSp2d').value = p ? p.noSp2d : '';
        $('pjkUraian').value = p ? p.uraianBelanja : '';
        $('pjkJenisSpm').value = p ? (p.jenisSpm || 'GU') : 'GU';
        $('pjkBulan').value = p ? (p.bulan || '') : '';
        $('pjkKodeBelanja').value = p ? p.kodeAkunBelanja : '';
        $('pjkKodePajak').value = p ? p.kodeAkunPajak : '411121';
        $('pjkJenisPajak').value = p ? p.jenisPajak : 'PPh 21';
        $('pjkDpp').value = p ? p.dpp : '';
        $('pjkJumlah').value = p ? p.jumlahPajak : '';
        $('pjkRekanan').value = p ? p.namaRekanan : '';
        $('pjkNpwp').value = p ? p.npwpNik : '';
        $('pjkNtpn').value = p ? p.ntpn : '';
        $('pjkBilling').value = p ? p.idBilling : '';
        $('pjkStatus').value = p ? (p.statusLapor || 'BELUM_SETOR') : 'BELUM_SETOR';
        perbaruiLabelPajakModal();
        openModal('modalPajakGuForm');
    }

    function simpanPajakGu(ev) {
        ev.preventDefault();
        const btn = $('btnSimpanPajakGu'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...';
        apiPost({
            action: 'pajak_gu_simpan', idPajak: v('pjkFormId'),
            noSpm: v('pjkNoSpm'), noSp2d: v('pjkNoSp2d'), uraianBelanja: v('pjkUraian'),
            jenisSpm: v('pjkJenisSpm'), bulan: v('pjkBulan'),
            kodeAkunBelanja: v('pjkKodeBelanja'), kodeAkunPajak: v('pjkKodePajak'),
            jenisPajak: v('pjkJenisPajak'), kategoriPajak: v('pjkKategori') || 'PUSAT', dpp: v('pjkDpp'), jumlahPajak: v('pjkJumlah'),
            namaRekanan: v('pjkRekanan'), npwpNik: v('pjkNpwp'),
            ntpn: v('pjkNtpn'), idBilling: v('pjkBilling'), statusLapor: v('pjkStatus')
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan pajak: ' + res.message, 'error'); return; }
                closeModal('modalPajakGuForm'); showToast('Data Rekap Pajak tersimpan.'); return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }

    async function hapusPajak(idPajak) {
        const ok = await tanyaKonfirmasi({ judul: 'Hapus Baris Pajak?', pesan: 'Baris pajak ini akan dihapus dari Rekap Pajak GU.', labelYa: 'Ya, Hapus', tipe: 'danger' });
        if (!ok) return;
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Menghapus data pajak...');
        apiPost({ action: 'pajak_gu_hapus', idPajak })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menghapus: ' + res.message, 'error'); return; }
                showToast('Baris pajak dihapus.');
                return muatDataPb(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (typeof setBusyOverlay === 'function') setBusyOverlay(false); });
    }

    // ========================================================================
    // PENGATURAN MASTER: PEJABAT & REKENING PB + MASTER PENERIMA PB
    // ========================================================================
    function isiFormConfigPb() {
        const c = cfg();
        const keys = [
            'nama_dinas', 'alamat_dinas', 'kota_surat', 'kode_skpd', 'kode_verif_prefix',
            'bank_tujuan', 'bank_asal', 'nama_rek_asal', 'no_rek_asal', 'npwp_dinas', 'biaya_transfer_lain',
            'pa_nama', 'pa_pangkat', 'pa_nip',
            'ppk_nama', 'ppk_pangkat', 'ppk_nip',
            'bendahara_nama', 'bendahara_pangkat', 'bendahara_nip'
        ];
        keys.forEach(k => { const el = $('cfgPb_' + k); if (el) el.value = c[k] || ''; });
    }

    function simpanConfigPb(ev) {
        if (ev) ev.preventDefault();
        if (!bolehKelola()) { showToast('Hanya BENDAHARA atau SUPER_ADMIN yang dapat mengubah pengaturan ini.', 'warning'); return; }
        const btn = $('btnSimpanConfigPb'), asli = btn ? btn.innerHTML : 'Simpan';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...'; }
        const config = {};
        [
            'nama_dinas', 'alamat_dinas', 'kota_surat', 'kode_skpd', 'kode_verif_prefix',
            'bank_tujuan', 'bank_asal', 'nama_rek_asal', 'no_rek_asal', 'npwp_dinas', 'biaya_transfer_lain',
            'pa_nama', 'pa_pangkat', 'pa_nip',
            'ppk_nama', 'ppk_pangkat', 'ppk_nip',
            'bendahara_nama', 'bendahara_pangkat', 'bendahara_nip'
        ].forEach(k => { config[k] = v('cfgPb_' + k); });

        apiPost({ action: 'pb_config_simpan', config })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan pengaturan: ' + res.message, 'error'); return; }
                if (res.config) window.DATABASE_PB_CONFIG = res.config;
                showToast('Pengaturan Pejabat & Rekening PB berhasil disimpan.');
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
    }

    function renderMasterPenerima() {
        const tbody = $('tabelPbPenerimaBody');
        if (!tbody) return;
        const q = (v('cariMasterPenerimaPb') || '').toLowerCase();
        const fKat = (v('filterKategoriPenerimaPb') || 'ALL').toUpperCase();
        const semua = [...listPenerima()].sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
        const aktifCnt = semua.filter(p => String(p.status || 'AKTIF').toUpperCase() !== 'NONAKTIF').length;
        if ($('countMasterPenerimaPb')) $('countMasterPenerimaPb').textContent = `${aktifCnt} Aktif / ${semua.length} Total`;
        if ($('m3bCntPbPen')) $('m3bCntPbPen').textContent = String(aktifCnt);
        const tampil = semua.filter(p => {
            const kat = String(p.kategori || 'UMUM').toUpperCase();
            if (fKat !== 'ALL') {
                if (fKat === 'UMUM') {
                    if (['PNS', 'PPPK', 'PPPK PARUH WAKTU', 'LEMBAGA', 'REKANAN'].includes(kat)) return false;
                } else if (kat !== fKat) return false;
            }
            if (q && !`${p.nama} ${p.noRek} ${p.bank} ${p.npwpNik} ${kat}`.toLowerCase().includes(q)) return false;
            return true;
        });
        if (!tampil.length) {
            tbody.innerHTML = '<tr><td colspan="5" class="text-center py-8 text-slate-400">Tidak ada data Master Penerima PB yang cocok.</td></tr>';
            return;
        }
        const badgeKat = (k) => {
            const ku = String(k || 'UMUM').toUpperCase();
            const c = {
                'PNS': 'bg-blue-50 text-blue-700 border-blue-200',
                'PPPK': 'bg-emerald-50 text-emerald-700 border-emerald-200',
                'PPPK PARUH WAKTU': 'bg-purple-50 text-purple-700 border-purple-200',
                'LEMBAGA': 'bg-amber-50 text-amber-800 border-amber-200',
                'REKANAN': 'bg-teal-50 text-teal-700 border-teal-200'
            }[ku] || 'bg-slate-100 text-slate-600 border-slate-200';
            return `<span class="inline-block mt-0.5 px-1.5 py-0.5 border rounded text-[8.5px] font-bold ${c}">${e(ku)}</span>`;
        };
        tbody.innerHTML = tampil.map(p => {
            const non = String(p.status || 'AKTIF').toUpperCase() === 'NONAKTIF';
            return `<tr class="${non ? 'bg-slate-50 opacity-60' : 'hover:bg-blue-50/30'} transition-colors">
                <td class="p-2.5 font-bold text-slate-800">${e(p.nama)}${non ? ' <span class="text-[8.5px] px-1.5 py-0.5 bg-red-50 text-red-600 border border-red-200 rounded">NONAKTIF</span>' : ''}<div>${badgeKat(p.kategori)}</div></td>
                <td class="p-2.5 font-mono text-sipd-blueMid font-bold">${e(p.noRek)}</td>
                <td class="p-2.5 text-slate-700">${e(p.bank)}</td>
                <td class="p-2.5 font-mono text-[11px] text-slate-500">${e(p.npwpNik || '-')}</td>
                <td class="p-2.5 text-center whitespace-nowrap">
                    <button type="button" onclick="PB.editMasterPenerima('${e(p.id)}')" class="px-2 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[10px] font-bold hover:bg-amber-100"><i class="fa-solid fa-pen"></i></button>
                    <button type="button" onclick="PB.hapusMasterPenerima('${e(p.id)}')" class="px-2 py-1 bg-red-50 text-red-600 border border-red-200 rounded text-[10px] font-bold hover:bg-red-100 ml-1"><i class="fa-solid fa-trash"></i></button>
                </td>
            </tr>`;
        }).join('');
    }

    function editMasterPenerima(id) {
        const p = listPenerima().find(x => x.id === id);
        if (!p) return;
        editPenerimaId = p.id;
        $('penPbNama').value = p.nama;
        $('penPbNoRek').value = p.noRek;
        $('penPbBank').value = p.bank;
        $('penPbNpwp').value = p.npwpNik || '';
        $('penPbKategori').value = p.kategori || 'UMUM';
        $('titleFormPenerimaPb').innerHTML = `<i class="fa-solid fa-pen text-amber-600 me-1"></i> Edit Penerima: ${e(p.nama)}`;
        if (typeof toggleFormMaster === 'function') toggleFormMaster('wrapFormPenerimaPb', true);
    }
    function resetMasterPenerima() {
        editPenerimaId = '';
        ['penPbNama', 'penPbNoRek', 'penPbNpwp'].forEach(id => { if ($(id)) $(id).value = ''; });
        if ($('penPbBank')) $('penPbBank').value = 'Bank Jatim';
        if ($('penPbKategori')) $('penPbKategori').value = 'PEGAWAI';
        if ($('titleFormPenerimaPb')) $('titleFormPenerimaPb').innerHTML = '<i class="fa-solid fa-plus-circle text-blue-600 me-1"></i> Tambah / Edit Rekening Penerima PB';
    }
    function simpanMasterPenerima() {
        if (!bolehKelola()) return;
        const btn = $('btnSimpanPenerimaPb'), asli = btn.innerHTML;
        btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
        apiPost({
            action: 'pb_penerima_simpan', id: editPenerimaId,
            nama: v('penPbNama'), noRek: v('penPbNoRek'), bank: v('penPbBank'),
            npwpNik: v('penPbNpwp'), kategori: v('penPbKategori'), status: 'AKTIF'
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal: ' + res.message, 'error'); return; }
                if (res.penerima) window.DATABASE_PB_PENERIMA = res.penerima;
                resetMasterPenerima(); renderMasterPenerima(); isiDatalistPenerima();
                showToast('Master Penerima PB tersimpan.');
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { btn.disabled = false; btn.innerHTML = asli; });
    }
    async function hapusMasterPenerima(id) {
        if (!bolehKelola()) return;
        const ok = await tanyaKonfirmasi({ judul: 'Hapus Penerima dari Master?', pesan: 'Data rekening penerima ini akan dihapus dari daftar pilihan cepat.', labelYa: 'Ya, Hapus', tipe: 'danger' });
        if (!ok) return;
        if (typeof setBusyOverlay === 'function') setBusyOverlay(true, 'Menghapus penerima PB...');
        apiPost({ action: 'pb_penerima_hapus', id })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal: ' + res.message, 'error'); return; }
                if (res.penerima) window.DATABASE_PB_PENERIMA = res.penerima;
                renderMasterPenerima(); isiDatalistPenerima(); showToast('Penerima dihapus.');
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (typeof setBusyOverlay === 'function') setBusyOverlay(false); });
    }

    // ========================================================================
    // EXPORT EXCEL (.xlsx) UNTUK PB, BKU, KWITANSI & PAJAK GU
    // ========================================================================
    function unduhExcel(head, rows, sheetName, fileName) {
        if (!rows.length) { showToast('Belum ada data untuk diekspor.', 'warning'); return; }
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, sheetName);
            XLSX.writeFile(wb, fileName + '.xlsx');
            showToast('File ' + fileName + '.xlsx berhasil diunduh.');
        } else {
            const csv = [head, ...rows].map(r => r.map(x => '"' + String(x === null || x === undefined ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fileName + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
        }
    }

    function exportExcel(jenis) {
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        if (jenis === 'PB') {
            const head = ['No', 'No. PB', 'Tgl PB', 'Sumber', 'No. SPJ', 'No. NPD', 'No. SPM', 'No. SP2D', 'Tgl SP2D', 'Sub Kegiatan / Uraian', 'Bruto', 'Potongan Pajak', 'Potongan Bank', 'Netto', 'Status', 'Tgl Cair', 'Link Bukti Sah'];
            const rows = listHeader().map((h, i) => [i + 1, h.noPbLengkap, formatTanggalIndo(h.tglPb), h.sumber, h.noSpj || '', h.noNpd, h.noSpm || '', h.noSp2d || '', formatTanggalIndo(h.tglSp2d), h.subKegiatan || h.uraian, h.totalBruto, h.totalPajak, h.totalPotBank, h.totalNetto, h.statusPb, formatTanggalIndo(h.tglCair), h.linkBuktiPb]);
            unduhExcel(head, rows, 'PINDAHBUKU_' + ta, 'REKAP_PINDAHBUKU_' + ta);
        } else if (jenis === 'BKU') {
            const { rows } = hitungSaldoBku();
            const head = ['No', 'Tanggal', 'Jenis', 'Uraian', 'No. Bukti', 'No. NPD SIPD', 'Penerimaan', 'Penarikan Tunai', 'Penarikan Non Tunai', 'Jumlah Penarikan', 'Saldo', 'No. SPM', 'Tgl SPM', 'Nilai SPM', 'Keterangan'];
            const data = rows.map(r => [r.noUrut, formatTanggalIndo(r.tgl), r.jenis, r.uraian, r.noBukti, r.noNpd, r.penerimaan, r.penarikanTunai, r.penarikanNonTunai, r._keluar, r._saldo, r.noSpm, formatTanggalIndo(r.tglSpm), r.nilaiSpm, r.keterangan]);
            unduhExcel(head, data, 'BKU_' + ta, 'BKU_' + ta);
        } else if (jenis === 'KWT') {
            const head = ['No', 'Tgl PB', 'Sub Kegiatan', 'No. PB', 'Nominal PB', 'Uraian Kwitansi', 'Nominal', 'Penerima', 'No. Kwitansi'];
            const data = listKwt().map((k, i) => [i + 1, formatTanggalIndo(k.tglPb), k.subKegiatan, k.noPbLengkap, k.nominalPb, k.uraian, k.nominal, k.penerima, k.noKwtLengkap]);
            unduhExcel(head, data, 'REKAP_KWT_' + ta, 'REKAP_KWT_' + ta);
        } else if (jenis === 'PAJAK') {
            const c = cfg();
            const head = ['No', 'Kategori Pajak', 'No. SPM', 'Nilai Belanja', 'No. SP2D', 'Uraian Belanja', 'Bulan', 'Jenis SPM', 'Nama SKPD', 'NPWP Dinas', 'Kode Akun Belanja', 'Kode Akun Pajak', 'Jenis Pajak', 'DPP', 'Jumlah Pajak', 'Nama Rekanan', 'NPWP/NIK', 'NTPN / No. STS Daerah', 'ID Billing', 'Status'];
            const data = listPajak().map((p, i) => [i + 1, p.kategoriPajak || (/mamin|pbjt|daerah/i.test(String(p.jenisPajak || '')) ? 'DAERAH' : 'PUSAT'), p.noSpm, p.nilaiBelanja, p.noSp2d, p.uraianBelanja, p.bulan, p.jenisSpm, c.nama_dinas, c.npwp_dinas, p.kodeAkunBelanja, p.kodeAkunPajak, p.jenisPajak, p.dpp, p.jumlahPajak, p.namaRekanan, p.npwpNik, p.ntpn, p.idBilling, p.statusLapor]);
            unduhExcel(head, data, 'REKAP_PAJAK_GU_' + ta, 'REKAP_PAJAK_GU_' + ta);
        }
    }

    return {
        muatDataPb, pastikanDimuat, bukaHalaman, switchSubTab, render, bukaDariSpj,
        bukaFormDariSpj, bukaFormNonSpj, bukaEdit, updateKegPb, updateSubPb,
        tambahBarisItem, hapusBarisItem, ubahFieldItem, simpanDraftPb, hapusDraft,
        bukaUploadBukti, prosesUploadBuktiSah,
        cetakSuratPb, cetakLembarVerif,
        bukaModalBku, simpanBku, hapusBku,
        bukaModalKwt, simpanKwt, hapusKwt,
        perbaruiLabelPajakModal, bukaModalPajak, simpanPajakGu, hapusPajak,
        isiFormConfigPb, simpanConfigPb,
        renderMasterPenerima, editMasterPenerima, resetMasterPenerima, simpanMasterPenerima, hapusMasterPenerima,
        exportExcel
    };
})();
