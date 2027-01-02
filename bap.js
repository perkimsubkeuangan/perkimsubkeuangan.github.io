// ========================================================
// FILE 3/3: bap.js  (Modul BAP LS, Hitung Pratinjau, Riwayat & Preview/Cetak PDF A4)
// Dimuat setelah config.js, app.js, dan spj.js pada index.html.
// ========================================================
// ============================================================================
// MODUL BAP LS (tab "Modul BAP LS" pada sidebar) — form input/edit (modal), riwayat, preview & cetak PDF A4.
// Seluruh logika berada di namespace BAP agar tidak bentrok dengan fungsi SPJ. Handler HTML memakai BAP.xxx().
// Data memakai state yang sama dengan bagian SPJ: window.DATABASE_KONTRAK (DB_KONTRAK_LS), DATABASE_PENYEDIA, DATABASE_AKUN, referensiData.
// DOKUMEN BAP TIDAK DIBANGUN DI SINI: server (aksi pdf_bap) mengisi tab template pada Google Spreadsheet lalu mengekspornya ke PDF A4.
// Kop, logo, redaksi, tata letak, serta data PPK / DPA / SPD (tab MASTER_BAP) hanya ada di Spreadsheet template.
//
// PENTING: hitungInti() HARUS identik dengan hitungBapInti_() di Code.gs. Server selalu menghitung ulang saat menyimpan;
// angka di form hanyalah pratinjau; angka pada dokumen dihitung oleh rumus di Spreadsheet template.
// ============================================================================
const BAP = (function () {
    'use strict';

    // ---------- Helper ----------
    const e = (s) => escapeHtml(s);                              // escapeHtml: global di app.js
    const $ = (id) => document.getElementById(id);
    const v = (id) => { const el = $(id); return el ? el.value.trim() : ''; };
    const tampil = (id, ya) => { const el = $(id); if (el) el.classList.toggle('hidden', !ya); };
    const angkaId = (n) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(Number(n) || 0));
    const rpTeks = (n) => 'Rp ' + angkaId(n);
    const persenId = (p) => new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 }).format(Number(p) || 0);
    const daftar = () => window.DATABASE_KONTRAK || [];
    const daftarCv = () => window.DATABASE_PENYEDIA || [];
    const cariKontrak = (kode) => daftar().find(x => String(x.kodeSpj) === String(kode));
    const cariCv = (nama) => {
        const key = String(nama || '').trim().toUpperCase();
        return key ? daftarCv().find(c => String(c.pelaksana).trim().toUpperCase() === key) : undefined;
    };
    function pecahTgl(s) { // 'yyyy-MM-dd' (atau ISO) -> {y,m,d} atau null
        const m = String(s || '').split('T')[0].match(/^(\d{4})-(\d{2})-(\d{2})$/);
        return m ? { y: +m[1], m: +m[2], d: +m[3] } : null;
    }
    const formatTgl = (s) => { const t = pecahTgl(s); return t ? `${String(t.d).padStart(2, '0')}/${String(t.m).padStart(2, '0')}/${t.y}` : '-'; };

    // ---------- Hak akses di tampilan (penegakan sebenarnya ada di server) ----------
    const bolehInput = () => ['STAFF_PPK', 'SUPER_ADMIN'].includes(sesiAktif.role);   // Pembuatan & edit BAP khusus STAFF_PPK (+ darurat SUPER_ADMIN)
    const bolehEdit = () => bolehInput();
    const adalahAdmin = () => sesiAktif.role === 'SUPER_ADMIN';                                         // tombol Hapus: SUPER_ADMIN saja

    // ---------- Aturan per tahap (cermin TAHAP_BAP di Code.gs) ----------
    // jaminan: WAJIB | OPSIONAL | SKEMA (wajib bila skema = Jaminan Pemeliharaan) | '' (tidak ada)
    const BAST_LABEL = 'Berita Acara Serah Terima Pekerjaan (BAST)';
    const KONFIG_TAHAP = {
        'UM': { kel: 'FISIK', pph: 'fisik', persenBebas: true, persenDef: 30, retensi: false, pengUmDari: '', jaminan: 'WAJIB', labelJaminan: 'Jaminan Uang Muka', bast: null, pernyataan: false },
        'UM JASA': { kel: 'JASA', pph: 'jasa', persenBebas: true, persenDef: 30, retensi: false, pengUmDari: '', jaminan: 'OPSIONAL', labelJaminan: 'Jaminan Uang Muka', bast: 'Berita Acara Pemeriksaan', pernyataan: true },
        'I (100)': { kel: 'FISIK', pph: 'fisik', persenBebas: false, persenDef: 100, retensi: true, pengUmDari: 'UM', jaminan: 'SKEMA', labelJaminan: 'Jaminan Pemeliharaan', bast: BAST_LABEL, pernyataan: false },
        '100': { kel: 'FISIK', pph: 'fisik', persenBebas: false, persenDef: 100, retensi: true, pengUmDari: '', jaminan: 'SKEMA', labelJaminan: 'Jaminan Pemeliharaan', bast: BAST_LABEL, pernyataan: false },
        '100 JASA': { kel: 'JASA', pph: 'jasa', persenBebas: false, persenDef: 100, retensi: false, pengUmDari: 'UM JASA', jaminan: '', labelJaminan: '', bast: BAST_LABEL, pernyataan: true }
    };
    const KUALIFIKASI_PPH = {
        KONS_KECIL:    { label: 'PPh Pasal 4(2)', tarif: 0.0175, ket: 'Konstruksi Usaha Kecil (SBU)' },
        KONS_MENBES:   { label: 'PPh Pasal 4(2)', tarif: 0.0265, ket: 'Konstruksi Menengah/Besar (SBU)' },
        KONS_NONSBU:   { label: 'PPh Pasal 4(2)', tarif: 0.04,   ket: 'Konstruksi Tanpa SBU' },
        KONSUL_SBU:    { label: 'PPh Pasal 4(2)', tarif: 0.035,  ket: 'Konsultansi Konstruksi (SBU)' },
        KONSUL_NONSBU: { label: 'PPh Pasal 4(2)', tarif: 0.06,   ket: 'Konsultansi Konstruksi Tanpa SBU' },
        JASA_PPH23:    { label: 'PPh Pasal 23',   tarif: 0.02,   ket: 'Jasa Non-Konstruksi / Lainnya' },
        BARANG_PPH22:  { label: 'PPh Pasal 22',   tarif: 0.015,  ket: 'Pengadaan Barang' }
    };
    const defaultKualifikasiTahap = (t) => (t && t.kel === 'JASA') ? 'JASA_PPH23' : 'KONS_KECIL';
    const kualifikasiTerpilih = (t) => {
        const val = v('bapKualifikasiPph');
        return KUALIFIKASI_PPH[val] ? val : defaultKualifikasiTahap(t);
    };
    const tarifPphTahap = (t) => {
        const k = KUALIFIKASI_PPH[kualifikasiTerpilih(t)];
        return k ? k.tarif : BAP_CONFIG.pph[t.pph].tarif;
    };
    const labelPphTahap = (t) => {
        const k = KUALIFIKASI_PPH[kualifikasiTerpilih(t)];
        return k ? k.label : BAP_CONFIG.pph[t.pph].label;
    };
    const isJaminanMenyusul = () => !!($('bapJamMenyusul') && $('bapJamMenyusul').checked);

    // Contoh kalimat standar pernyataan (kalimat sebenarnya ada di tab template Spreadsheet; dipakai bila kolom pernyataan dikosongkan)
    function pernyataanDefault(tahap, uraian) {
        if (tahap === 'UM JASA') return `Pihak Kedua telah menyusun data pada laporan pendahuluan sesuai dengan kondisi di lapangan (${uraian || '-'})`;
        if (tahap === '100 JASA') return `Pihak Kedua telah menyerahkan hasil pekerjaan sesuai dengan Dokumen ${uraian || '-'}`;
        return '';
    }

    // ---------- Inti hitung (identik dengan hitungBapInti_ di Code.gs) ----------
    function hitungInti(p) {
        const ppnRate = BAP_CONFIG.ppn;   // 0,11
        const bayarIni = Math.round(p.bruto - p.retensi - p.pengUm);
        const dpp = Math.round(bayarIni / (1 + ppnRate));
        const dppNilaiLain = Math.round(dpp * 11 / 12); // PMK 131/2024: DPP Nilai Lain = 11/12 x Harga Jual/Penggantian; PPN 12% x DPP Nilai Lain = efektif 11%
        const ppn = bayarIni - dpp;
        const pph = Math.round(dpp * p.tarif);
        const pecah = (t) => { t = Math.round(t); const f = Math.round(t / (1 + ppnRate)); return { fisik: f, ppn: t - f, jumlah: t }; };
        const r1 = pecah(p.aktif), r2 = pecah(p.sebelum), r3 = pecah(bayarIni);
        const r4 = { fisik: r2.fisik + r3.fisik, ppn: r2.ppn + r3.ppn, jumlah: r2.jumlah + r3.jumlah };
        const r5 = { fisik: Math.max(0, r1.fisik - r4.fisik), ppn: Math.max(0, r1.ppn - r4.ppn), jumlah: Math.max(0, r1.jumlah - r4.jumlah) };
        return {
            aktif: p.aktif, bruto: p.bruto, retensi: p.retensi, pengUm: p.pengUm, potongan: p.retensi + p.pengUm,
            bayarIni, dpp, dppNilaiLain, ppn, pph, totalPajak: ppn + pph, bersih: bayarIni - (ppn + pph), rekap: [r1, r2, r3, r4, r5]
        };
    }


    // ========================================================================
    // STATE & INISIALISASI
    // ========================================================================
    let editKode = '';        // KODE_SPJ BAP yang sedang diedit ('' = mode input baru)
    let previewKode = '';     // KODE_SPJ BAP yang sedang dipratinjau
    let tahapSebelumnya = ''; // melacak perubahan tahap agar dropdown tarik UM tidak mereset saat ganti radio skema
    let umTerpilihKode = '';  // KODE_SPJ BAP UM / UM JASA yang sedang ditarik pada form input baru
    let siap = false;

    const isBapBatal = (k) => !!k && String(k.statusBap || 'AKTIF') === 'DIBATALKAN';
    const tahapLanjutanDari = (tahapUm) => tahapUm === 'UM' ? 'I (100)' : (tahapUm === 'UM JASA' ? '100 JASA' : '');
    const sudahAdaLanjutan = (k) => {
        const target = tahapLanjutanDari(String((k && k.tahapBayar) || '').trim());
        if (!target) return false;
        const noK = String(k.noKontrak || '').trim();
        return daftar().some(x => !isBapBatal(x) && String(x.noKontrak || '').trim() === noK && String(x.tahapBayar || '').trim() === target);
    };
    const daftarUmTersedia = (tahapTarget) => {
        const t = KONFIG_TAHAP[tahapTarget];
        if (!t || !t.pengUmDari) return [];
        return daftar().filter(x => {
            if (isBapBatal(x)) return false;
            if (String(x.tahapBayar || '').trim() !== t.pengUmDari) return false;
            if (sesiAktif.role === 'PPTK' && String(x.pptk || '').trim() !== String(sesiAktif.namaLengkap || '').trim()) return false;
            return !daftar().some(y => !isBapBatal(y) && String(y.noKontrak || '').trim() === String(x.noKontrak || '').trim() && String(y.tahapBayar || '').trim() === tahapTarget);
        });
    };
    const OPT_KEG = '<option value="" disabled selected>-- Pilih Kegiatan --</option>';
    const OPT_SUB = '<option value="" disabled selected>-- Pilih Subkegiatan --</option>';
    const CV_BARU = '__BARU__';
    const NAMA_TOMBOL_SIMPAN = '<i class="fa-solid fa-floppy-disk"></i> Simpan &amp; Generate BAP';

    function init() {
        if (!$('formBap')) return;
        tampil('btnBukaFormBap', bolehInput());
        tampil('btnBukaMasterBap', bolehInput());
        tampil('catatanBacaSaja', !bolehInput());
        const catEl = $('catatanBacaSaja');
        if (catEl && !bolehInput()) {
            catEl.innerHTML = '<i class="fa-solid fa-eye me-1"></i>Pembuatan &amp; pengeditan BAP LS khusus role <b>STAFF_PPK</b>. Peran Anda dapat melihat riwayat, Preview/Cetak PDF' + (sesiAktif.role === 'PPTK' ? ', dan klik <b>Ajukan SPJ</b> pada BAP milik Anda.' : '.');
        }
        if (!siap) {
            siap = true;
            $('cariBap').addEventListener('input', renderTabel);
            if ($('filterPemilikBap')) $('filterPemilikBap').addEventListener('change', renderTabel);
            $('tabelBapBody').addEventListener('click', (ev) => {
                const b = ev.target.closest('button[data-aksi]');
                if (!b) return;
                const kode = b.getAttribute('data-kode'), aksi = b.getAttribute('data-aksi');
                if (aksi === 'preview') preview(kode);
                else if (aksi === 'edit') mulaiEdit(kode);
                else if (aksi === 'hapus') hapus(kode, b);
                else if (aksi === 'buat_lanjutan') buatLanjutanDariUm(kode);
                else if (aksi === 'ajukan_spj' && typeof bukaFormSpjDariBap === 'function') bukaFormSpjDariBap(kode);
            });
            ['bapNilaiKontrak', 'bapPersen', 'bapAddNilai', 'bapDak', 'bapNoKontrak'].forEach(id => { $(id).addEventListener('input', hitungLive); });
            document.querySelectorAll('input[name="bapSkema"]').forEach(r => r.addEventListener('change', aturBagianForm));
            $('bapJamNilai').addEventListener('input', (ev) => { ev.target.dataset.otomatis = ''; });
            $('bapNoKontrak').addEventListener('change', cekKontrakOtomatis);
            $('bapUraian').addEventListener('input', perbaruiPlaceholderPernyataan);
        }
        resetForm();
        renderTabel();
    }

    // Dipanggil setiap kali data dimuat ulang dari server (tarikDataDariServer). Tidak menghapus isian yang sedang diketik.
    function setelahLoad() {
        if (!$('formBap')) return;
        renderTabel();
        if ($('bapProgram').options.length <= 1) isiDropdownProgram();
        isiDropdownCv(true);
        isiPicker(true);
    }

    function tampilkanTab(ya) {
        tampil('viewBap', ya);
        tampil('viewSpj', !ya);
        tampil('headerAksiSpj', !ya);
        if (ya) renderTabel();
    }

    // ========================================================================
    // DAFTAR RIWAYAT BAP
    // ========================================================================
    function renderTabel() {
        const tbody = $('tabelBapBody');
        if (!tbody) return;
        const q = ($('cariBap').value || '').toLowerCase();
        const fPem = ($('filterPemilikBap') && sesiAktif.role === 'PPTK') ? $('filterPemilikBap').value : 'ALL';
        const data = daftar().filter(k => {
            if (fPem === 'MINE' && String(k.pptk || '').trim() !== String(sesiAktif.namaLengkap || '').trim()) return false;
            return `${k.pelaksana} ${k.noKontrak} ${k.kodeBerkas || ''} ${k.pptk || ''} ${k.uraian} ${k.tahapBayar} ${k.noBap}`.toLowerCase().includes(q);
        });
        const adaFilter = !!(q || fPem !== 'ALL');
        const btnReset = $('btnResetFilterBap');
        if (btnReset) { btnReset.classList.toggle('hidden', !adaFilter); btnReset.classList.toggle('inline-flex', adaFilter); }
        if (data.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center py-8 text-slate-400 font-medium">
                <div>${adaFilter ? 'Tidak ada data BAP yang cocok dengan pencarian/filter saat ini.' : 'Belum ada riwayat BAP.'}</div>
                ${adaFilter ? '<button type="button" onclick="BAP.resetFilter()" class="mt-2.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-xs font-bold"><i class="fa-solid fa-rotate-left me-1"></i>Reset Filter</button>' : ''}
            </td></tr>`;
            return;
        }
        const tb = 'px-2.5 py-1 rounded font-bold text-[10px] shadow-sm text-white inline-flex items-center gap-1 whitespace-nowrap';
        tbody.innerHTML = data.map(k => {
            const adaPotongan = Number(k.jumlahPotongan) > 0;
            const kode = e(k.kodeSpj);
            const milikSaya = String(k.pptk || '').trim() === String(sesiAktif.namaLengkap || '').trim();
            const sudahSpj = typeof bapSudahDiajukan === 'function' ? bapSudahDiajukan(k) : false;
            const bolehAjukan = (adalahAdmin() || (sesiAktif.role === 'PPTK' && milikSaya));
            let aksi = KONFIG_TAHAP[k.tahapBayar]
                ? `<button type="button" data-aksi="preview" data-kode="${kode}" class="${tb} bg-sipd-navy hover:bg-slate-800"><i class="fa-solid fa-print"></i> Preview / Cetak</button>`
                : `<span class="text-[10px] text-slate-400">Tahap tidak dikenal</span>`;
            const batal = isBapBatal(k);
            const isDrafJam = !batal && (!!k.jaminanMenyusul || !String(k.noBap || '').trim());
            const targetLanjut = tahapLanjutanDari(String(k.tahapBayar || '').trim());
            if (!batal && targetLanjut && bolehInput() && !sudahAdaLanjutan(k)) {
                aksi += ` <button type="button" data-aksi="buat_lanjutan" data-kode="${kode}" class="${tb} bg-emerald-600 hover:bg-emerald-700" title="Buat BAP ${e(targetLanjut)} dengan menarik data otomatis dari BAP ${e(k.tahapBayar)} ini"><i class="fa-solid fa-forward"></i> Buat ${e(targetLanjut)}</button>`;
            }
            if (!batal && !sudahSpj && bolehAjukan && KONFIG_TAHAP[k.tahapBayar]) {
                aksi += ` <button type="button" data-aksi="ajukan_spj" data-kode="${kode}" class="${tb} bg-purple-600 hover:bg-purple-700" title="Buat SPJ LS langsung dari BAP ini"><i class="fa-solid fa-paper-plane"></i> Ajukan SPJ</button>`;
            }
            if (!batal && bolehEdit(k)) aksi += ` <button type="button" data-aksi="edit" data-kode="${kode}" class="${tb} bg-blue-600 hover:bg-blue-700"><i class="fa-solid fa-pen-to-square"></i> Edit Data</button>`;
            if (!batal && adalahAdmin()) {
                aksi += isDrafJam
                    ? ` <button type="button" data-aksi="hapus" data-kode="${kode}" class="${tb} bg-red-600 hover:bg-red-700" title="Hapus permanen draf BAP tanpa nomor register"><i class="fa-solid fa-trash"></i> Hapus Draf</button>`
                    : ` <button type="button" data-aksi="hapus" data-kode="${kode}" class="${tb} bg-amber-600 hover:bg-amber-700" title="Batalkan (Void) BAP tanpa menghapus nomor register"><i class="fa-solid fa-ban"></i> Void</button>`;
            }
            const badgeMilik = (sesiAktif.role === 'PPTK' && milikSaya)
                ? ` <span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold">Milik Saya</span>`
                : (k.pptk ? ` <span class="text-[10px] text-slate-400 font-normal">&middot; ${e(k.pptk)}</span>` : '');
            const badgeDrafJam = batal
                ? `<div class="mt-1"><span class="px-1.5 py-0.5 bg-slate-200 text-slate-700 border border-slate-300 rounded text-[9px] font-bold inline-flex items-center gap-1 line-through" title="${e(k.alasanBatal || 'Dibatalkan (Void)')}"><i class="fa-solid fa-ban"></i> DIBATALKAN</span></div>${k.alasanBatal ? `<div class="text-[9px] text-slate-500 mt-0.5 max-w-[160px] truncate" title="${e(k.alasanBatal)}">${e(k.alasanBatal)}</div>` : ''}`
                : (isDrafJam
                    ? `<div class="mt-1"><span class="px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded text-[9px] font-bold inline-flex items-center gap-1" title="Nomor & Tanggal BAP kosong menunggu Jaminan Pemeliharaan"><i class="fa-solid fa-hourglass-half"></i> Draf · Jaminan Menyusul</span></div>`
                    : '');
            const badgeSpj = (!batal && sudahSpj)
                ? `<div class="mt-1"><span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold inline-flex items-center gap-1"><i class="fa-solid fa-check"></i> Sudah SPJ</span></div>`
                : '';
            const labelTahap = (targetLanjut && Number(k.persenBayar) > 0)
                ? `${e(k.tahapBayar)} <span class="text-[10px] font-mono text-slate-500">(${persenId(k.persenBayar)}%)</span>`
                : e(k.tahapBayar || '-');
            return `
            <tr class="${batal ? 'bg-slate-50/80 opacity-75' : 'hover:bg-blue-50/30'} border-b border-slate-100">
                <td class="py-3 px-4 font-bold text-slate-700">${k.kodeBerkas ? `<span class="px-1.5 py-0.5 mr-1.5 bg-teal-50 text-teal-800 border border-teal-200 rounded font-mono text-[10px]">${e(k.kodeBerkas)}</span>` : ''}${e(k.noKontrak || '-')}${badgeMilik}<br><span class="text-[10px] text-slate-400 font-normal">Tgl: ${formatTgl(k.tglKontrak)} &middot; ${isDrafJam ? '<span class="text-amber-700 font-semibold">(Belum ber-No. BAP)</span>' : e(k.noBap)}</span></td>
                <td class="py-3 px-4 font-bold text-purple-700">${e(k.pelaksana || '-')}<br><span class="text-[10px] text-slate-500 font-normal block max-w-xs lg:max-w-md xl:max-w-2xl truncate" title="${e(k.uraian)}">${e(k.uraian || '-')}</span></td>
                <td class="py-3 px-4 font-bold text-slate-800">${rpTeks(k.pembayaranBapIni)}${adaPotongan ? `<br><span class="text-[10px] text-slate-400 font-normal">Bruto ${rpTeks(k.nilaiBayar)} &minus; potongan ${rpTeks(k.jumlahPotongan)}</span>` : ''}</td>
                <td class="py-3 px-4 font-bold text-blue-600 text-xs">${labelTahap}${badgeDrafJam}${badgeSpj}</td>
                <td class="py-3 px-4 text-center space-x-1">${aksi}</td>
            </tr>`;
        }).join('');
    }

    function resetFilter() {
        if ($('cariBap')) $('cariBap').value = '';
        if ($('filterPemilikBap')) $('filterPemilikBap').value = 'ALL';
        renderTabel();
    }

    // ========================================================================
    // FORM INPUT / EDIT
    // ========================================================================
    function resetForm() {
        editKode = '';
        tahapSebelumnya = '';
        umTerpilihKode = '';
        $('formBap').reset();
        $('bapTahap').disabled = false;
        setKunciDariUm(false);
        tampil('bannerEditBap', false);
        tampil('boxTarikUm', false);
        tampil('ringkasanUmBox', false);
        if ($('bapPilihUm')) { $('bapPilihUm').required = false; $('bapPilihUm').value = ''; }
        $('btnSubmitBap').innerHTML = NAMA_TOMBOL_SIMPAN;
        $('judulFormBap').textContent = 'Form Input BAP LS';
        $('subJudulFormBap').textContent = 'Isi data kontrak & pembayaran. Dokumen BAP dicetak instan dalam format resmi A4.';
        $('bapNoBap').readOnly = true;
        isiPicker(false);
        isiDropdownProgram();
        $('bapKegiatan').innerHTML = OPT_KEG;
        $('bapSubKegiatan').innerHTML = OPT_SUB;
        isiDropdownCv(false);
        tampil('infoKontrak', false); tampil('infoCv', false);
        $('detAddendum').open = false;
        $('bapJamNilai').dataset.otomatis = '';
        const rb = document.querySelector('input[name="bapSkema"][value="RETENSI"]'); if (rb) rb.checked = true;
        if ($('bapJamMenyusul')) { $('bapJamMenyusul').checked = false; $('bapJamMenyusul').disabled = false; }
        if ($('bapKualifikasiPph')) $('bapKualifikasiPph').value = 'KONS_KECIL';
        aturBagianForm();
        generateNomor();
    }

    // Tambah BAP baru: modal form dibuka kosong (sama seperti modal pengajuan SPJ)
    function bukaForm() {
        if (!bolehInput()) { showToast('Peran Anda tidak memiliki hak menambah data BAP.', 'error'); return; }
        resetForm();
        openModal('modalFormBap');
        $('modalFormBap').scrollTop = 0;
    }
    function tutupForm() { closeModal('modalFormBap'); resetForm(); }

    // Picker PPTK hanya untuk VERIFIKATOR & SUPER_ADMIN saat membuat BAP baru (BAP dibuat atas nama PPTK)
    function isiPicker(pertahankan) {
        const adaPicker = sesiAktif.role !== 'PPTK' && !editKode;
        tampil('boxBapPptk', adaPicker);
        const sel = $('bapPptk'); sel.required = adaPicker;
        const lama = pertahankan ? sel.value : '';
        sel.innerHTML = '<option value="" disabled selected>-- Pilih PPTK --</option>' +
            (window.DATABASE_AKUN || []).filter(a => a.role === 'PPTK' && String(a.status || 'AKTIF').toUpperCase() !== 'NONAKTIF').map(p => `<option value="${e(p.namaLengkap)}">${e(p.namaLengkap)}</option>`).join('');
        if (lama && Array.from(sel.options).some(o => o.value === lama)) sel.value = lama;
    }

    function isiDropdownProgram() {
        let html = '<option value="" disabled selected>-- Pilih Program --</option>';
        for (const prog in referensiData) html += `<option value="${e(prog)}">${e(prog)}</option>`;
        $('bapProgram').innerHTML = html;
    }
    function updateKegiatan() {
        const prog = $('bapProgram').value;
        $('bapSubKegiatan').innerHTML = OPT_SUB;
        let html = OPT_KEG;
        if (prog && referensiData[prog]) for (const keg in referensiData[prog]) html += `<option value="${e(keg)}">${e(keg)}</option>`;
        $('bapKegiatan').innerHTML = html;
    }
    function updateSubkegiatan() {
        const prog = $('bapProgram').value, keg = $('bapKegiatan').value;
        let html = OPT_SUB;
        if (prog && keg && referensiData[prog] && referensiData[prog][keg]) referensiData[prog][keg].forEach(sub => { html += `<option value="${e(sub)}">${e(sub)}</option>`; });
        $('bapSubKegiatan').innerHTML = html;
    }
    function pilihAnggaran(prog, keg, sub) {
        const adaOpsi = (id, val) => Array.from($(id).options).some(o => o.value === val);
        if (!prog) { for (const p in referensiData) { if (referensiData[p][keg]) { prog = p; break; } } }
        if (!prog || !adaOpsi('bapProgram', prog)) return;
        $('bapProgram').value = prog; updateKegiatan();
        if (!adaOpsi('bapKegiatan', keg)) return;
        $('bapKegiatan').value = keg; updateSubkegiatan();
        if (adaOpsi('bapSubKegiatan', sub)) $('bapSubKegiatan').value = sub;
    }

    // ---------- Penyedia / CV: pilih dari DB_PENYEDIA atau input baru ----------
    function isiDropdownCv(pertahankan) {
        const sel = $('bapPilihCv');
        const lama = pertahankan ? sel.value : '';
        const nama = daftarCv().map(c => String(c.pelaksana || '').trim()).filter(Boolean).sort((a, b) => a.localeCompare(b, 'id'));
        sel.innerHTML = '<option value="" disabled selected>-- Pilih Penyedia --</option><option value="' + CV_BARU + '">+ Penyedia / CV baru</option>' +
            nama.map(n => `<option value="${e(n)}">${e(n)}</option>`).join('');
        if (lama && Array.from(sel.options).some(o => o.value === lama)) sel.value = lama;
        else { tampil('boxCvBaru', false); $('bapPelaksanaCv').required = false; }
    }
    const namaCvTerpilih = () => $('bapPilihCv').value === CV_BARU ? v('bapPelaksanaCv') : $('bapPilihCv').value;
    const FIELD_CV = ['bapDirektur', 'bapNpwp', 'bapAlamatCv', 'bapBank', 'bapNoRek'];
    function pilihCvBerubah() {
        const pilih = $('bapPilihCv').value, info = $('infoCv'), baru = pilih === CV_BARU;
        tampil('boxCvBaru', baru);
        $('bapPelaksanaCv').required = baru;
        info.classList.remove('hidden');
        if (baru) {
            $('bapPelaksanaCv').value = '';
            FIELD_CV.forEach(id => { $(id).value = ''; });
            $('bapJabatan').value = 'Direktur';
            info.className = 'text-[10px] mt-1 text-blue-600'; info.textContent = 'Penyedia baru: data akan disimpan ke DB_PENYEDIA saat BAP disimpan.';
            return;
        }
        const cv = cariCv(pilih);
        if (!cv) { info.className = 'text-[10px] mt-1 hidden'; return; }
        $('bapDirektur').value = cv.direktur || '';
        $('bapJabatan').value = cv.jabatan || 'Direktur';
        $('bapNpwp').value = cv.npwp || '';
        $('bapAlamatCv').value = (cv.alamat && cv.alamat !== '-') ? cv.alamat : '';
        $('bapBank').value = cv.bank || '';
        $('bapNoRek').value = cv.noRek || '';
        const lengkap = cv.alamat && cv.alamat !== '-';
        info.className = 'text-[10px] mt-1 ' + (lengkap ? 'text-emerald-600' : 'text-amber-600');
        info.textContent = lengkap ? 'Data penyedia terisi otomatis dan boleh diperbarui.' : 'Alamat penyedia belum ada. Mohon lengkapi.';
    }
    function setCvTerpilih(nama) {
        const sel = $('bapPilihCv');
        if (Array.from(sel.options).some(o => o.value === nama)) { sel.value = nama; pilihCvBerubah(); }
        else { sel.value = CV_BARU; pilihCvBerubah(); $('bapPelaksanaCv').value = nama; }
    }

    function skemaTerpilih() { const r = document.querySelector('input[name="bapSkema"]:checked'); return r ? r.value : 'RETENSI'; }
    function perbaruiPlaceholderPernyataan() {
        const tahap = v('bapTahap'), t = KONFIG_TAHAP[tahap];
        if (!t || !t.pernyataan) return;
        if (tahap === '100 JASA') {
            $('bapPernyataan').placeholder = 'Cth: Laporan Akhir Pengawasan Pembangunan ... (ketik keterangan dokumen sesuai BAST)';
        } else {
            $('bapPernyataan').placeholder = 'Kalimat standar: ' + pernyataanDefault(tahap, v('bapUraian'));
        }
    }

    // Kunci / buka kolom kontrak inti yang harus identik dengan BAP UM / UM JASA sumber
    function setKunciDariUm(terkunci) {
        ['bapNoKontrak', 'bapTglKontrak', 'bapNilaiKontrak'].forEach(id => {
            const el = $(id);
            if (!el) return;
            el.readOnly = terkunci;
            el.classList.toggle('bg-slate-100', terkunci);
        });
        ['bapPptk', 'bapPilihCv'].forEach(id => {
            const el = $(id);
            if (!el) return;
            el.style.pointerEvents = terkunci ? 'none' : 'auto';
            el.tabIndex = terkunci ? -1 : 0;
            el.classList.toggle('bg-slate-100', terkunci);
        });
    }

    function isiDropdownUm(tahapTarget) {
        const sel = $('bapPilihUm');
        if (!sel) return;
        const wajib = tahapTarget === 'I (100)';
        const sumberLabel = wajib ? 'UM' : 'UM JASA';
        const list = daftarUmTersedia(tahapTarget);

        if ($('lblTarikUm')) $('lblTarikUm').textContent = wajib ? 'Tarik Data dari BAP UM' : 'Tarik Data dari BAP UM JASA (Opsional)';
        tampil('reqTarikUm', wajib);
        sel.required = wajib;

        let html = '';
        if (wajib) {
            html = list.length
                ? '<option value="" disabled selected>-- Pilih Kontrak BAP UM --</option>'
                : '<option value="" disabled selected>-- Belum ada BAP UM yang siap dilanjutkan ke I (100) --</option>';
        } else {
            html = '<option value="">-- Input Baru (Tanpa UM JASA) --</option>';
        }
        list.forEach(k => {
            const pct = Number(k.persenBayar) > 0 ? persenId(k.persenBayar) + '%' : '-';
            const ur = String(k.uraian || '').slice(0, 45);
            html += `<option value="${e(k.kodeSpj)}">${e(k.noKontrak)} - ${e(k.pelaksana)} (${sumberLabel} ${pct} · ${rpTeks(k.pembayaranBapIni)})${ur ? ' — ' + e(ur) : ''}</option>`;
        });
        sel.innerHTML = html;

        if ($('hintTarikUm')) {
            $('hintTarikUm').innerHTML = wajib
                ? 'Data PPTK, Program/Kegiatan, Kontrak, Nilai Kontrak, Penyedia, serta Jaminan UM terisi otomatis. Anda cukup melengkapi <b>Tanggal BAP</b>, <b>Skema Retensi / Jaminan Pemeliharaan</b>, dan <b>BAST</b>.'
                : 'Pilih BAP <b>UM JASA</b> bila kontrak ini sebelumnya mengambil Uang Muka Jasa agar seluruh data &amp; potongan pengembalian UM terisi otomatis. Biarkan <b>Input Baru</b> bila pelunasan 100% tanpa uang muka.';
        }
    }

    function pilihUmBerubah() {
        const sel = $('bapPilihUm');
        const kode = sel ? sel.value : '';
        const tahap = $('bapTahap').value;
        const boxRingkas = $('ringkasanUmBox');

        if (!kode) {
            const sebelumnyaAda = !!umTerpilihKode;
            umTerpilihKode = '';
            setKunciDariUm(false);
            tampil('ringkasanUmBox', false);
            tampil('infoKontrak', false);
            if (sebelumnyaAda) {
                ['bapNoKontrak', 'bapTglKontrak', 'bapNilaiKontrak', 'bapKodeBerkas', 'bapUraian', 'bapAddNo', 'bapAddTgl', 'bapAddNilai'].forEach(id => {
                    if ($(id)) $(id).value = '';
                });
                $('detAddendum').open = false;
                isiDropdownProgram();
                $('bapKegiatan').innerHTML = OPT_KEG;
                $('bapSubKegiatan').innerHTML = OPT_SUB;
                isiDropdownCv(false);
                FIELD_CV.forEach(id => { if ($(id)) $(id).value = ''; });
                if ($('bapJabatan')) $('bapJabatan').value = 'Direktur';
                tampil('infoCv', false);
            }
            hitungLive();
            return;
        }

        const ref = cariKontrak(kode);
        if (!ref) return;
        umTerpilihKode = kode;

        if ($('bapPptk') && !editKode && sesiAktif.role !== 'PPTK' && ref.pptk) {
            setSelectValue($('bapPptk'), ref.pptk);
        }
        pilihAnggaran(ref.program, ref.kegiatan, ref.subKegiatan);
        $('bapUraian').value = ref.uraian || '';
        $('bapNoKontrak').value = ref.noKontrak || '';
        $('bapTglKontrak').value = ref.tglKontrak || '';
        $('bapNilaiKontrak').value = ref.nilaiKontrak || '';
        if ($('bapKodeBerkas')) $('bapKodeBerkas').value = ref.kodeBerkas || '';
        if (ref.addNo && ref.addNo !== '-') {
            $('bapAddNo').value = ref.addNo;
            $('bapAddTgl').value = ref.addTgl || '';
            $('bapAddNilai').value = ref.addNilai || '';
            $('detAddendum').open = true;
        } else {
            $('bapAddNo').value = ''; $('bapAddTgl').value = ''; $('bapAddNilai').value = '';
            $('detAddendum').open = false;
        }
        setCvTerpilih(String(ref.pelaksana || '').trim());
        setKunciDariUm(true);
        tampil('infoKontrak', false);

        if (boxRingkas) {
            const pct = Number(ref.persenBayar) > 0 ? persenId(ref.persenBayar) + '%' : '-';
            const jamInfo = ref.jamPenjamin
                ? `<div><span class="text-slate-500">Jaminan UM:</span> <b>${e(ref.jamPenjamin)}</b> &middot; No. ${e(ref.jamNo || '-')} &middot; ${rpTeks(ref.jamNilai)} <span class="text-emerald-700 font-semibold">(otomatis terbawa ke PDF)</span></div>`
                : '';
            const lanjutIsi = tahap === 'I (100)'
                ? 'Tanggal BAP, Skema Retensi / Jaminan Pemeliharaan, dan BAST'
                : 'Tanggal BAP, BAST, dan Keterangan Dokumen Hasil Pekerjaan';
            boxRingkas.innerHTML = `
                <div class="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-100">
                    <span class="font-bold text-blue-900"><i class="fa-solid fa-circle-check text-emerald-600 me-1"></i>Data ditarik dari ${e(ref.tahapBayar)} (${pct})</span>
                    <span class="font-mono text-[10px] text-slate-500">${e(ref.noBap || '-')}</span>
                </div>
                <div><span class="text-slate-500">UM Dibayarkan (otomatis dipotong):</span> <b class="font-mono text-slate-800">${rpTeks(ref.pembayaranBapIni)}</b> <span class="text-slate-400">dari kontrak ${rpTeks(ref.nilaiKontrakAktif || ref.nilaiKontrak)}</span></div>
                ${jamInfo}
                <div class="text-[10px] text-blue-700 pt-0.5"><i class="fa-solid fa-pen me-1"></i>Tinggal lengkapi: <b>${lanjutIsi}</b> (Addendum juga bisa ditambah bila ada).</div>`;
            tampil('ringkasanUmBox', true);
        }

        perbaruiPlaceholderPernyataan();
        hitungLive();
    }

    // Buka modal form langsung dalam mode I (100) / 100 JASA dengan menarik data dari baris BAP UM / UM JASA
    function buatLanjutanDariUm(kodeUm) {
        if (!bolehInput()) { showToast('Peran Anda tidak memiliki hak menambah data BAP.', 'error'); return; }
        const k = cariKontrak(kodeUm);
        if (!k) { showToast('Data BAP UM tidak ditemukan. Muat ulang halaman.', 'error'); return; }
        const target = tahapLanjutanDari(String(k.tahapBayar || '').trim());
        if (!target) { showToast('BAP ini bukan tahap Uang Muka.', 'warning'); return; }
        if (sudahAdaLanjutan(k)) { showToast(`BAP tahap ${target} untuk kontrak ini sudah dibuat.`, 'warning'); return; }

        resetForm();
        $('bapTahap').value = target;
        aturBagianForm();
        if ($('bapPilihUm')) {
            $('bapPilihUm').value = k.kodeSpj;
            pilihUmBerubah();
        }
        openModal('modalFormBap');
        $('modalFormBap').scrollTop = 0;
    }

    // Bagian formulir yang tampil mengikuti tahap (dan skema jaminan) terpilih
    function aturBagianForm() {
        const tahap = $('bapTahap').value, t = KONFIG_TAHAP[tahap], skema = skemaTerpilih();
        const tahapBerubah = (tahap !== tahapSebelumnya);
        tahapSebelumnya = tahap;

        const modeTarikUm = !editKode && (tahap === 'I (100)' || tahap === '100 JASA');
        tampil('boxTarikUm', modeTarikUm);
        if (tahapBerubah) {
            if (modeTarikUm) {
                setKunciDariUm(false);
                umTerpilihKode = '';
                tampil('ringkasanUmBox', false);
                isiDropdownUm(tahap);
            } else {
                setKunciDariUm(false);
                umTerpilihKode = '';
                tampil('ringkasanUmBox', false);
                if ($('bapPilihUm')) { $('bapPilihUm').required = false; $('bapPilihUm').value = ''; }
            }
        }

        if (tahapBerubah && t && $('bapKualifikasiPph') && !editKode) {
            $('bapKualifikasiPph').value = defaultKualifikasiTahap(t);
        }
        const editRec = editKode ? cariKontrak(editKode) : null;
        const sudahPunyaNoBap = !!(editRec && String(editRec.noBap || '').trim() !== '');
        const bolehMenyusul = !!t && t.jaminan === 'SKEMA' && skema === 'JAMINAN' && !sudahPunyaNoBap;
        tampil('boxJamMenyusul', bolehMenyusul);
        if (!bolehMenyusul && $('bapJamMenyusul')) $('bapJamMenyusul').checked = false;

        const menyusul = bolehMenyusul && isJaminanMenyusul();
        const elTglBap = $('bapTglBap');
        if (elTglBap) {
            elTglBap.required = !menyusul;
            elTglBap.disabled = menyusul;
            if (menyusul) elTglBap.value = '';
        }
        tampil('reqTglBap', !menyusul);
        generateNomor();

        const jamTampil = !!t && !menyusul && (t.jaminan === 'WAJIB' || t.jaminan === 'OPSIONAL' || (t.jaminan === 'SKEMA' && skema === 'JAMINAN'));
        const jamWajib = !!t && !menyusul && (t.jaminan === 'WAJIB' || (t.jaminan === 'SKEMA' && skema === 'JAMINAN'));
        const wajibDokBast = tahap === '100 JASA';
        tampil('boxPersen', !!t && t.persenBebas);
        tampil('boxSkema', !!t && t.retensi);
        tampil('secJaminan', jamTampil);
        tampil('secBast', !!t && !!t.bast);
        tampil('boxPernyataan', !!t && t.pernyataan);
        tampil('panelHitung', !!t);
        if (t && t.labelJaminan) $('lblJaminan').textContent = t.labelJaminan + (jamWajib ? ' (wajib)' : ' (isi bila dipersyaratkan)');
        if (t && t.bast) $('lblBast').textContent = t.bast;
        if ($('lblPernyataan')) {
            $('lblPernyataan').textContent = wajibDokBast ? 'Keterangan Dokumen Hasil Pekerjaan (sesuai BAST)' : 'Pernyataan (opsional)';
            tampil('reqPernyataan', wajibDokBast);
            $('hintPernyataan').innerHTML = wajibDokBast
                ? 'Akan dicetak sebagai: <i>"Yang Menyatakan bahwa Pihak Kedua Telah Menyerahkan Hasil Pekerjaan sesuai dengan Dokumen <b>[isian Anda]</b>"</i>'
                : 'Lanjutan kalimat <i>"Yang menyatakan bahwa ..."</i> (kosongkan untuk memakai kalimat standar template).';
        }
        ['bapJamPenjamin', 'bapJamNo', 'bapJamTgl', 'bapJamNilai', 'bapJamBerlakuMulai', 'bapJamBerlakuAkhir'].forEach(id => { $(id).required = jamWajib; });
        ['bapBastTgl', 'bapBastNo'].forEach(id => { $(id).required = !!(t && t.bast); });
        $('bapPernyataan').required = wajibDokBast;
        $('bapPersen').required = !!(t && t.persenBebas);
        perbaruiPlaceholderPernyataan();
        hitungLive();
    }
    // BAP lain pada kontrak yang sama, dipisah: lebih dulu tersimpan (earlier) & lanjutan (later). Saat edit, BAP sendiri tidak dihitung.
    function kerabat(noKontrak) {
        const all = daftar(), key = String(noKontrak || '').trim();
        const idxSendiri = editKode ? all.findIndex(x => x.kodeSpj === editKode) : all.length;
        const lain = [], earlier = [], later = [];
        all.forEach((x, i) => {
            if (i === idxSendiri || isBapBatal(x) || !key || String(x.noKontrak).trim() !== key) return;
            lain.push(x); (i < idxSendiri ? earlier : later).push(x);
        });
        return { lain, earlier, later };
    }

    // Kumpulkan angka dari formulir -> hitungan pratinjau (aturan sama dengan server)
    function konteksForm() {
    const tahap = v('bapTahap'), t = KONFIG_TAHAP[tahap];
    if (!t) return null;
    const kr = kerabat(v('bapNoKontrak'));
    const nilaiKontrak = Math.round(Number(v('bapNilaiKontrak')) || 0);
    const addNilai = Math.round(Number(v('bapAddNilai')) || 0);
    const aktif = addNilai > 0 ? addNilai : nilaiKontrak;
    const skema = t.retensi ? skemaTerpilih() : '';
    const rowUm = t.pengUmDari ? kr.earlier.find(x => String(x.tahapBayar).trim() === t.pengUmDari) : null;
    const umTerbayar = rowUm ? Math.round(rowUm.pembayaranBapIni) : 0;

    let persen, bruto;
    if (rowUm) {
        bruto = Math.max(0, aktif - umTerbayar);
        persen = aktif > 0 ? Math.round((bruto / aktif) * 10000) / 100 : 0;
    } else {
        persen = t.persenBebas ? (Number(v('bapPersen')) || 0) : 100;
        bruto = Math.round(aktif * persen / 100);
    }

    const retensi = (t.retensi && skema === 'RETENSI') ? Math.round(aktif * BAP_CONFIG.retensiPersen) : 0;
    const pengUm = 0; // Pola Excel REKAP LS 2027: UM sudah diperhitungkan di Sisa % x Nilai Kontrak Aktif
    const sebelum = kr.earlier.reduce((a, x) => a + Math.round(Number(x.pembayaranBapIni) || 0), 0);
    const sesudah = kr.later.reduce((a, x) => a + Math.round(Number(x.pembayaranBapIni) || 0), 0);
    const hit = hitungInti({ aktif, bruto, retensi, pengUm, sebelum, tarif: tarifPphTahap(t) });
    return { tahap, t, kr, aktif, persen, skema, bruto, retensi, rowUm, umTerbayar, pengUm, sebelum, sesudah, hit, dak: Math.max(0, Math.round(Number(v('bapDak')) || 0)) };
}

    function hitungLive() {
        const panel = $('panelHitung');
        if (!panel) return;
        const c = konteksForm();
        if (!c) { panel.innerHTML = ''; return; }
        const { t, hit } = c;
        const pesan = [];
        if (c.tahap === 'I (100)' && !c.rowUm) pesan.push('Pilih <b>BAP UM</b> pada dropdown di atas terlebih dahulu (atau pilih tahap <b>100</b> bila tanpa uang muka).');
        if (c.tahap === '100' && c.kr.lain.some(x => String(x.tahapBayar).trim() === 'UM')) pesan.push('Kontrak ini sudah mengambil Uang Muka. Gunakan tahap <b>I (100)</b>.');
        if (t.persenBebas && c.kr.earlier.length) pesan.push('Uang muka harus menjadi BAP pertama pada kontrak; kontrak ini sudah memiliki BAP sebelumnya.');
        if (c.aktif > 0 && c.sebelum + hit.bayarIni + c.sesudah > c.aktif) pesan.push('Total pembayaran kontrak melebihi nilai kontrak.');
        if (c.aktif > 0 && (!t.persenBebas || c.persen > 0) && !(hit.bayarIni > 0)) pesan.push('Pembayaran BAP ini nol atau negatif.');
        if (c.dak > hit.bayarIni) pesan.push('DAK melebihi pembayaran BAP ini.');
        if (editKode && c.kr.later.length) pesan.push('Ada BAP lanjutan pada kontrak ini: pembayaran BAP ini tidak boleh berubah (server akan menolak).');

        const infoPengUm = c.rowUm
            ? ` <span class="text-blue-700 font-normal">(${Number(c.rowUm.persenBayar) > 0 ? persenId(c.rowUm.persenBayar) + '% · ' : ''}${e(c.rowUm.noBap || '')})</span>`
            : (c.tahap === 'I (100)' ? ' <span class="text-red-500">(pilih BAP UM dulu)</span>' : ' <span class="text-slate-400">(tanpa UM JASA)</span>');
        const infoSisaPersen = (c.rowUm && c.aktif > 0 && hit.bayarIni > 0)
            ? ` <span class="text-blue-700 font-normal">(sisa ${persenId((hit.bayarIni / c.aktif) * 100)}%)</span>`
            : '';

        const baris = (lab, val, tebal, kls) => `<tr class="${kls || ''}"><td class="py-0.5 pr-3 ${tebal ? 'font-bold' : ''}">${lab}</td><td class="py-0.5 text-right font-mono ${tebal ? 'font-bold' : ''}">${val}</td></tr>`;
        let h = `<div class="text-[10px] font-bold text-slate-500 uppercase tracking-wide mb-2"><i class="fa-solid fa-calculator me-1"></i>Pratinjau hitungan <span class="font-normal normal-case">(dihitung ulang di server saat disimpan)</span></div>
            <table class="w-full text-xs">
            ${baris(`${persenId(c.persen)}% × Nilai Kontrak Aktif (${rpTeks(c.aktif)})`, rpTeks(hit.bruto), true)}
            ${t.retensi ? baris(`Potongan Retensi 5%${c.skema === 'JAMINAN' ? ' <span class="text-slate-400">(diganti Jaminan Pemeliharaan)</span>' : ''}`, rpTeks(hit.retensi)) : ''}
            ${t.pengUmDari ? baris(`Pengembalian ${t.pengUmDari}${c.rowUm ? ` <span class="text-slate-400">(sudah dikurangi pada sisa ${persenId(c.persen)}%, UM cair ${rpTeks(c.umTerbayar)})</span>` : (c.tahap === 'I (100)' ? ' <span class="text-red-500">(belum ada)</span>' : ' <span class="text-slate-400">(tanpa UM JASA)</span>')}`, rpTeks(hit.pengUm)) : ''}
            ${baris('Jumlah Potongan', rpTeks(hit.potongan))}
            ${baris(`Pembayaran BAP ini (termasuk PPN / bruto)${infoSisaPersen}`, rpTeks(hit.bayarIni), true, 'border-t border-slate-300')}
            ${baris('DAK / DAU', `${rpTeks(c.dak)} / ${rpTeks(hit.bayarIni - c.dak)}`)}
            ${baris('DPP Harga Jual/Penggantian (Dasar PPh) = Pembayaran ÷ 1,11', rpTeks(hit.dpp))}
            ${baris('DPP Nilai Lain (PMK 131/2024: 11/12 × DPP)', rpTeks(hit.dppNilaiLain))}
            ${baris('PPN 12% × DPP Nilai Lain (efektif 11%)', rpTeks(hit.ppn))}
            ${baris(`${labelPphTahap(t)} ${persenId(tarifPphTahap(t) * 100)}% × DPP Dasar PPh`, rpTeks(hit.pph))}
            ${baris('Nilai Bersih Transfer', rpTeks(hit.bersih), true, 'border-t border-slate-300 text-emerald-700')}
            ${baris('Pembayaran s.d BAP yang lalu', rpTeks(c.sebelum))}
            ${baris('Sisa Nilai Kontrak setelah BAP ini', rpTeks(hit.rekap[4].jumlah))}
            </table>`;
        if (pesan.length) h += `<div class="mt-2 bg-amber-50 border border-amber-200 text-amber-800 rounded p-2 text-[11px] space-y-1">${pesan.map(p => `<div><i class="fa-solid fa-triangle-exclamation me-1"></i>${p}</div>`).join('')}</div>`;
        panel.innerHTML = h;

        // Nilai jaminan terisi otomatis (tetap bisa diubah): Jaminan UM = nilai UM; Jaminan Pemeliharaan = 5% bruto
        const jn = $('bapJamNilai');
        const perluJam = t.jaminan === 'WAJIB' || (t.jaminan === 'SKEMA' && c.skema === 'JAMINAN');
        if (jn && perluJam && (!jn.value || jn.dataset.otomatis === '1')) {
            const saran = t.jaminan === 'SKEMA' ? Math.round(c.aktif * BAP_CONFIG.retensiPersen) : hit.bruto;
            if (saran > 0) { jn.value = saran; jn.dataset.otomatis = '1'; }
        }
    }

    // Pratinjau nomor BAP; nomor yang sah dibuat server saat disimpan (aman dari nomor kembar). Saat edit, nomor lama dipertahankan.
    function generateNomor() {
        if (isJaminanMenyusul()) {
            $('bapNoBap').value = '(Draf Akhir Tahun — Nomor Register terbit saat Jaminan dilengkapi)';
            return;
        }
        const editRec = editKode ? cariKontrak(editKode) : null;
        if (editKode && editRec && String(editRec.noBap || '').trim() !== '') {
            $('bapNoBap').value = editRec.noBap;
            return;
        }
        const tgl = pecahTgl(v('bapTglBap'));
        const tahun = tgl ? tgl.y : new Date().getFullYear();
        let maks = 0;
        daftar().forEach(k => {
            const m = String(k.noBap || '').match(/^B\/BAP-LS\/(\d+)\/409\.13\.1\/(\d{4})$/);
            if (m && parseInt(m[2], 10) === tahun) maks = Math.max(maks, parseInt(m[1], 10));
        });
        $('bapNoBap').value = `B/BAP-LS/${String(maks + 1).padStart(5, '0')}/409.13.1/${tahun}`;
    }

    // Nomor kontrak sudah pernah dipakai -> data kontrak, mata anggaran & penyedia terisi otomatis dari BAP sebelumnya (mode input baru)
    function cekKontrakOtomatis() {
        const info = $('infoKontrak');
        const riw = kerabat(v('bapNoKontrak')).lain;
        if (!riw.length) { tampil('infoKontrak', false); hitungLive(); return; }
        if (editKode) { hitungLive(); return; }
        const ref = riw[0];
        const terakhirAdd = riw.filter(x => x.addNo && x.addNo !== '-').pop();
        if ($('bapPptk') && !editKode && sesiAktif.role !== 'PPTK' && ref.pptk) {
            setSelectValue($('bapPptk'), ref.pptk);
        }
        $('bapTglKontrak').value = ref.tglKontrak || '';
        $('bapNilaiKontrak').value = ref.nilaiKontrak || '';
        if ($('bapKodeBerkas') && !v('bapKodeBerkas')) $('bapKodeBerkas').value = ref.kodeBerkas || '';
        if (terakhirAdd) {
            $('bapAddNo').value = terakhirAdd.addNo; $('bapAddTgl').value = terakhirAdd.addTgl || ''; $('bapAddNilai').value = terakhirAdd.addNilai || '';
            $('detAddendum').open = true;
        }
        if (!v('bapUraian')) $('bapUraian').value = ref.uraian || '';
        pilihAnggaran(ref.program, ref.kegiatan, ref.subKegiatan);
        setCvTerpilih(String(ref.pelaksana || '').trim());
        info.innerHTML = `<i class="fa-solid fa-circle-info me-1"></i>Kontrak sudah terdaftar (BAP sebelumnya: <b>${riw.map(x => e(x.tahapBayar)).join(', ')}</b>). Data kontrak, anggaran, dan penyedia terisi otomatis; pembayaran sebelumnya dihitung otomatis.`;
        tampil('infoKontrak', true);
        hitungLive();
    }

    // ---------- Mode edit ----------
    function mulaiEdit(kode) {
        const k = cariKontrak(kode);
        if (!k) { showToast('Data BAP tidak ditemukan. Muat ulang halaman.', 'error'); return; }
        if (!bolehEdit(k)) { showToast('Anda tidak memiliki hak mengedit BAP ini.', 'error'); return; }
        if (!KONFIG_TAHAP[k.tahapBayar]) { showToast('Tahap "' + k.tahapBayar + '" tidak dikenali, BAP tidak dapat diedit.', 'error'); return; }
        tampilkanTab(true); if (typeof setJenisTampilan === 'function') setJenisTampilan('BAP');
        tutupPreview();
        $('formBap').reset();
        isiDropdownProgram(); $('bapKegiatan').innerHTML = OPT_KEG; $('bapSubKegiatan').innerHTML = OPT_SUB; isiDropdownCv(false);
        editKode = k.kodeSpj;
        tahapSebelumnya = '';
        umTerpilihKode = '';
        setKunciDariUm(false);
        tampil('boxTarikUm', false);
        tampil('ringkasanUmBox', false);
        if ($('bapPilihUm')) { $('bapPilihUm').required = false; $('bapPilihUm').value = ''; }
        isiPicker(false);
        $('bapTahap').value = k.tahapBayar; $('bapTahap').disabled = true;   // tahap tidak dapat diubah saat edit
        const t = KONFIG_TAHAP[k.tahapBayar];
        const skema = k.skemaRetensi || (k.jamPenjamin ? 'JAMINAN' : 'RETENSI');
        if (t.retensi) { const rb = document.querySelector(`input[name="bapSkema"][value="${skema}"]`); if (rb) rb.checked = true; }
        aturBagianForm();
        pilihAnggaran(k.program, k.kegiatan, k.subKegiatan);
        $('bapUraian').value = k.uraian || '';
        $('bapNoKontrak').value = k.noKontrak || ''; $('bapTglKontrak').value = k.tglKontrak || ''; $('bapNilaiKontrak').value = k.nilaiKontrak || '';
        if ($('bapKodeBerkas')) $('bapKodeBerkas').value = k.kodeBerkas || '';
        $('bapAddNo').value = (k.addNo && k.addNo !== '-') ? k.addNo : ''; $('bapAddTgl').value = k.addTgl || ''; $('bapAddNilai').value = k.addNilai || '';
        $('detAddendum').open = !!(k.addNo && k.addNo !== '-');
        if ($('bapKualifikasiPph')) {
            let kf = String(k.kualifikasiPph || '');
            if (!kf) {
                const trf = Number(k.tarifPph) || 0;
                const jp = String(k.jenisPph || '');
                if (jp.includes('22')) kf = 'BARANG_PPH22';
                else if (jp.includes('23')) kf = 'JASA_PPH23';
                else if (Math.abs(trf - 0.0265) < 0.0005) kf = 'KONS_MENBES';
                else if (Math.abs(trf - 0.04) < 0.0005) kf = 'KONS_NONSBU';
                else if (Math.abs(trf - 0.035) < 0.0005) kf = 'KONSUL_SBU';
                else if (Math.abs(trf - 0.06) < 0.0005) kf = 'KONSUL_NONSBU';
                else kf = defaultKualifikasiTahap(t);
            }
            $('bapKualifikasiPph').value = kf;
        }
        if ($('bapJamMenyusul')) $('bapJamMenyusul').checked = !!k.jaminanMenyusul || !String(k.noBap || '').trim();
        $('bapTglBap').value = k.tglBap || ''; $('bapNoBap').value = k.noBap || '';
        aturBagianForm();
        if (t.persenBebas) $('bapPersen').value = k.persenBayar || t.persenDef;
        $('bapDak').value = Number(k.dak) > 0 ? k.dak : '';
        $('bapJamPenjamin').value = k.jamPenjamin || ''; $('bapJamNo').value = k.jamNo || ''; $('bapJamTgl').value = k.jamTgl || '';
        $('bapJamNilai').value = Number(k.jamNilai) > 0 ? k.jamNilai : ''; $('bapJamNilai').dataset.otomatis = '';
        $('bapJamBerlakuMulai').value = k.jamBerlaku || ''; $('bapJamBerlakuAkhir').value = k.jamBerlakuAkhir || '';
        $('bapBastTgl').value = k.bastTgl || ''; $('bapBastNo').value = k.bastNo || ''; $('bapPernyataan').value = k.pernyataan || '';
        setCvTerpilih(String(k.pelaksana || '').trim());
        tampil('infoKontrak', false);
        const isDrafEd = !!k.jaminanMenyusul || !String(k.noBap || '').trim();
        $('bannerEditNomor').textContent = `${isDrafEd ? 'DRAF (Jaminan Menyusul)' : k.noBap} · ${k.tahapBayar} · ${k.noKontrak}`;
        tampil('bannerEditBap', true);
        $('judulFormBap').textContent = isDrafEd ? 'Lengkapi Draf BAP LS (Jaminan Pemeliharaan)' : 'Edit Data BAP LS';
        $('subJudulFormBap').textContent = isDrafEd
            ? 'Hapus centang "Jaminan Pemeliharaan Menyusul", isi data Jaminan & Tanggal BAP untuk menerbitkan Nomor Register BAP resmi.'
            : 'Nomor BAP tetap. Seluruh nominal dihitung ulang oleh server saat disimpan.';
        $('btnSubmitBap').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Simpan Perubahan';
        hitungLive();
        openModal('modalFormBap');
        $('modalFormBap').scrollTop = 0;
    }

    // ---------- Simpan (baru / perubahan) ----------
    async function simpan(ev) {
        ev.preventDefault();
        if (!bolehInput()) { showToast('Peran Anda tidak memiliki hak menyimpan BAP.', 'error'); return; }
        const c = konteksForm();
        if (!c) { showToast('Pilih tahap pembayaran terlebih dahulu.', 'warning'); return; }
        const { t, hit } = c;
        const namaCv = namaCvTerpilih();
        if (!namaCv) { showToast('Pilih penyedia / CV, atau isi nama penyedia baru.', 'warning'); return; }
        const nilaiKontrak = Number(v('bapNilaiKontrak'));
        if (!(nilaiKontrak > 0)) { showToast('Nilai kontrak harus lebih dari 0.', 'error'); return; }
        if (t.persenBebas && !(c.persen > 0 && c.persen < 100)) { showToast('Persentase uang muka harus lebih dari 0 dan kurang dari 100%.', 'error'); return; }
        if (c.tahap === 'I (100)' && !c.rowUm) { showToast('Tahap I (100) mensyaratkan BAP tahap UM pada kontrak yang sama.\nInput BAP UM dulu, atau pilih tahap 100 bila tanpa uang muka.', 'warning'); return; }
        if (c.tahap === '100' && c.kr.lain.some(x => String(x.tahapBayar).trim() === 'UM')) { showToast('Kontrak ini sudah mengambil Uang Muka. Gunakan tahap I (100).', 'error'); return; }
        if (!(hit.bayarIni > 0)) { showToast('Pembayaran BAP ini nol atau negatif. Periksa isian.', 'error'); return; }
        const totalKontrak = c.sebelum + hit.bayarIni + c.sesudah;
        if (totalKontrak > c.aktif) { showToast('Total pembayaran kontrak (' + rpTeks(totalKontrak) + ') melebihi nilai kontrak (' + rpTeks(c.aktif) + ').', 'error'); return; }
        if (c.dak > hit.bayarIni) { showToast('Sumber dana DAK tidak boleh melebihi pembayaran BAP ini.', 'warning'); return; }
        if (!/^[0-9]{5,30}$/.test(v('bapNoRek'))) { showToast('No. rekening harus berupa angka (5-30 digit).', 'error'); return; }

        const addIsi = [v('bapAddNo'), v('bapAddTgl'), Number(v('bapAddNilai')) > 0 ? '1' : ''];
        if (addIsi.some(Boolean) && !addIsi.every(Boolean)) { showToast('Data addendum harus lengkap (nomor, tanggal, nilai) atau dikosongkan semua.', 'error'); return; }

        const menyusul = (t.jaminan === 'SKEMA' && c.skema === 'JAMINAN') && isJaminanMenyusul();
        const jamIsi = ['bapJamPenjamin', 'bapJamNo', 'bapJamTgl', 'bapJamBerlakuMulai', 'bapJamBerlakuAkhir'].map(v).concat([Number(v('bapJamNilai')) > 0 ? '1' : '']);
        const jamWajib = !menyusul && (t.jaminan === 'WAJIB' || (t.jaminan === 'SKEMA' && c.skema === 'JAMINAN'));
        const jamPakai = !menyusul && (jamWajib || t.jaminan === 'OPSIONAL');
        if (!menyusul && !v('bapTglBap')) { showToast('Tanggal BAP wajib diisi.', 'warning'); return; }
        if (jamPakai && (jamWajib || jamIsi.some(Boolean)) && !jamIsi.every(Boolean)) { showToast('Data ' + t.labelJaminan + ' harus lengkap (penjamin, nomor, tanggal, nilai, berlaku mulai, berlaku sampai).', 'error'); return; }
        if (jamPakai && v('bapJamBerlakuMulai') && v('bapJamBerlakuAkhir') && v('bapJamBerlakuAkhir') < v('bapJamBerlakuMulai')) { showToast('Tanggal "Berlaku Sampai" tidak boleh lebih awal dari "Berlaku Mulai".', 'warning'); return; }
        if (jamPakai && t.jaminan === 'SKEMA' && c.skema === 'JAMINAN' && v('bapTglBap') && v('bapJamTgl') && v('bapTglBap') < v('bapJamTgl')) { showToast('Tanggal BAP tidak boleh lebih awal dari Tanggal Jaminan Pemeliharaan.', 'warning'); return; }

        const edit = !!editKode;
        const ok = await tanyaKonfirmasi({
            judul: `${edit ? 'Simpan Perubahan BAP' : 'Simpan BAP Baru'} (${c.tahap})?`,
            pesan: 'Periksa ringkasan hitungan sebelum menyimpan ke database:',
            detailList: [
                ['No. Kontrak', v('bapNoKontrak')],
                ['Penyedia', namaCv],
                ['Jumlah Bruto', rpTeks(hit.bruto)],
                ['Total Potongan', rpTeks(hit.potongan)],
                ['Pembayaran BAP Ini', rpTeks(hit.bayarIni)],
                ['Nilai Bersih Transfer', rpTeks(hit.bersih)]
            ],
            labelYa: edit ? 'Simpan Perubahan' : 'Simpan & Generate BAP',
            tipe: 'primary'
        });
        if (!ok) return;

        const btn = $('btnSubmitBap'), labelAwal = btn.innerHTML;
        btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...'; btn.disabled = true;

        // Hanya isian dasar yang dikirim; server menghitung ulang seluruh angka. Bagian yang tidak dipakai tahap ini dikirim kosong.
        const payload = {
            action: edit ? 'update_bap' : 'create_bap',
            kodeSpj: edit ? editKode : '',
            pptk: (sesiAktif.role === 'PPTK' || edit) ? '' : v('bapPptk'),
            program: v('bapProgram'), kegiatan: v('bapKegiatan'), subKegiatan: v('bapSubKegiatan'), uraian: v('bapUraian'),
            noKontrak: v('bapNoKontrak'), tglKontrak: v('bapTglKontrak'), nilaiKontrak, kodeBerkas: v('bapKodeBerkas'),
            tahapBayar: c.tahap, persen: t.persenBebas ? c.persen : 100, skemaRetensi: c.skema,
            jaminanMenyusul: menyusul, kualifikasiPph: kualifikasiTerpilih(t),
            tglBap: menyusul ? '' : v('bapTglBap'), dak: c.dak,
            addNo: v('bapAddNo'), addTgl: v('bapAddTgl'), addNilai: Number(v('bapAddNilai')) || 0,
            jamPenjamin: jamPakai ? v('bapJamPenjamin') : '', jamNo: jamPakai ? v('bapJamNo') : '', jamNilai: jamPakai ? Number(v('bapJamNilai')) || 0 : 0,
            jamTgl: jamPakai ? v('bapJamTgl') : '',
            jamBerlakuMulai: jamPakai ? v('bapJamBerlakuMulai') : '', jamBerlakuAkhir: jamPakai ? v('bapJamBerlakuAkhir') : '',
            bastTgl: t.bast ? v('bapBastTgl') : '', bastNo: t.bast ? v('bapBastNo') : '',
            pernyataan: t.pernyataan ? v('bapPernyataan') : '',
            pelaksanaCv: namaCv, direktur: v('bapDirektur'), jabatan: v('bapJabatan'), npwp: v('bapNpwp'),
            alamatCv: v('bapAlamatCv'), bank: v('bapBank'), noRek: v('bapNoRek')
        };

        apiPost(payload)
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal Menyimpan: ' + res.message, 'error'); return; }
                terapkanHasil(res);            // tabel riwayat langsung menampilkan data terbaru
                closeModal('modalFormBap');    // modal tertutup otomatis
                resetForm();
                showToast(res.noBap ? (res.mode === 'update' ? 'BAP tersimpan: ' + res.noBap : 'BAP tersimpan: ' + res.noBap) : 'Draf BAP Akhir Tahun tersimpan (Nomor & Tanggal BAP kosong menunggu Jaminan Pemeliharaan).');
                tarikDataDariServer(true);     // selaraskan data transaksi (penyedia baru sudah masuk lokal via terapkanHasil)
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi Terputus: ' + err.message + '\nPeriksa tabel Riwayat sebelum mencoba lagi agar tidak terjadi data ganda.', 'error'); })
            .finally(() => { btn.disabled = false; if (btn.innerHTML.indexOf('fa-spinner') > -1) btn.innerHTML = labelAwal; });
    }

    // Masukkan hasil server ke state lokal agar tabel & preview langsung benar (sebelum load ulang selesai)
    function terapkanHasil(res) {
        if (res.kontrak) {
            const arr = window.DATABASE_KONTRAK = window.DATABASE_KONTRAK || [];
            const i = arr.findIndex(x => x.kodeSpj === res.kontrak.kodeSpj);
            if (i > -1) arr[i] = res.kontrak; else arr.push(res.kontrak);
            hapusCachePdf(res.kontrak.kodeSpj);
        }
        if (res.penyedia) {
            const arr = window.DATABASE_PENYEDIA = window.DATABASE_PENYEDIA || [];
            const key = String(res.penyedia.pelaksana).trim().toUpperCase();
            const i = arr.findIndex(c => String(c.pelaksana).trim().toUpperCase() === key);
            if (i > -1) arr[i] = res.penyedia; else arr.push(res.penyedia);
        }
        renderTabel();
    }

    // ---------- Hapus (khusus SUPER_ADMIN; server memvalidasi ulang) ----------
    async function hapus(kode, btn) {
        if (!adalahAdmin()) return;
        const k = cariKontrak(kode);
        if (!k) { showToast('Data BAP tidak ditemukan. Muat ulang halaman.', 'error'); return; }
        const detailList = [
            ['No. BAP', k.noBap || '(Draf — Belum Ber-Nomor)'],
            ['No. Kontrak', `${k.noKontrak || '-'} (${k.tahapBayar || '-'})`],
            ['Penyedia', k.pelaksana || '-'],
            ['Pembayaran BAP Ini', rpTeks(k.pembayaranBapIni)],
            ['Uraian', String(k.uraian || '-').slice(0, 100)]
        ];
        const adalahDraf = !String(k.noBap || '').trim();
        let alasanBatal = '';
        if (adalahDraf) {
            const ok = await tanyaKonfirmasi({
                judul: 'Hapus Permanen Draf BAP?',
                pesan: 'Draf BAP ini belum memiliki Nomor Register sehingga dapat dihapus permanen.',
                detailList,
                labelYa: 'Ya, Hapus Draf',
                tipe: 'danger'
            });
            if (!ok) return;
        } else {
            alasanBatal = await tanyaAlasanVoid({
                judul: `Batalkan (Void) BAP ${k.noBap}?`,
                pesan: 'BAP yang sudah memiliki Nomor Register tidak dihapus permanen agar urutan register tidak melompat. Status akan menjadi DIBATALKAN (Void) dan Anda dapat membuat BAP pengganti bila perlu.',
                detailList
            });
            if (!alasanBatal) return;
        }

        const awal = btn ? btn.innerHTML : '';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; }
        apiPost({ action: 'delete_bap', kodeSpj: k.kodeSpj, noBap: k.noBap, alasanBatal })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal memproses: ' + res.message, 'error'); if (btn) { btn.disabled = false; btn.innerHTML = awal; } return; }
                if (res.mode === 'void') {
                    k.statusBap = 'DIBATALKAN';
                    k.alasanBatal = alasanBatal;
                    showToast('BAP ' + k.noBap + ' dibatalkan (status DIBATALKAN / Void).');
                } else {
                    window.DATABASE_KONTRAK = daftar().filter(x => x.kodeSpj !== k.kodeSpj);
                    showToast('Draf BAP dihapus permanen.');
                }
                hapusCachePdf(k.kodeSpj);
                if (editKode === k.kodeSpj) resetForm();
                renderTabel();
                tarikDataDariServer(true);
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi terputus: ' + err.message, 'error'); if (btn) { btn.disabled = false; btn.innerHTML = awal; } });
    }

   // ========================================================================
    // PREVIEW & CETAK INSTAN (OPSI A): HTML A4 2 HALAMAN LANGSUNG DI BROWSER (< 0,1 DETIK)
    // Data PPK, DPA, & SPD TW I-IV diambil dari Supabase (window.DATABASE_MASTER_BAP) dan dapat diedit langsung dari web.
    // ========================================================================
    const HARI_ID = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const BULAN_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

    function terbilangId(n) {
        n = Math.floor(Math.abs(Number(n) || 0));
        if (n === 0) return 'Nol';
        const s = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];
        const f = (x) => {
            if (x < 12) return s[x];
            if (x < 20) return s[x - 10] + ' Belas';
            if (x < 100) return s[Math.floor(x / 10)] + ' Puluh' + (x % 10 ? ' ' + s[x % 10] : '');
            if (x < 200) return 'Seratus' + (x % 100 ? ' ' + f(x % 100) : '');
            if (x < 1000) return s[Math.floor(x / 100)] + ' Ratus' + (x % 100 ? ' ' + f(x % 100) : '');
            if (x < 2000) return 'Seribu' + (x % 1000 ? ' ' + f(x % 1000) : '');
            if (x < 1e6) return f(Math.floor(x / 1e3)) + ' Ribu' + (x % 1e3 ? ' ' + f(x % 1e3) : '');
            if (x < 1e9) return f(Math.floor(x / 1e6)) + ' Juta' + (x % 1e6 ? ' ' + f(x % 1e6) : '');
            return f(Math.floor(x / 1e9)) + ' Miliar' + (x % 1e9 ? ' ' + f(x % 1e9) : '');
        };
        return f(n).replace(/\s+/g, ' ').trim();
    }

    function tglPanjangId(s) {
        const t = pecahTgl(s);
        return t ? `${String(t.d).padStart(2, '0')} ${BULAN_ID[t.m - 1]} ${t.y}` : (String(s || '').trim() || '-');
    }

    function masterBap() {
        return window.DATABASE_MASTER_BAP || {
            tahunAnggaran: Number(CONFIG.TAHUN_ANGGARAN) || 2027,
            ppkNama: '', ppkJabatan: '', ppkAlamat: '', ppkPangkat: '', ppkNip: '',
            dpaNo: '', dpaTgl: '',
            spd1No: '', spd1Tgl: '', spd2No: '', spd2Tgl: '',
            spd3No: '', spd3Tgl: '', spd4No: '', spd4Tgl: ''
        };
    }

    function bangunHtmlBapA4(rec, riwayat, cv) {
        const m = masterBap();
        const cfg = KONFIG_TAHAP[rec.tahapBayar] || {};
        let rowUm = null, sebelum = 0;
        riwayat.forEach(x => {
            sebelum += Math.round(Number(x.pembayaranBapIni) || 0);
            if (cfg.pengUmDari && String(x.tahapBayar).trim() === cfg.pengUmDari) rowUm = x;
        });

        const aktif = Number(rec.addNilai) > 0 ? Math.round(Number(rec.addNilai)) : Math.round(Number(rec.nilaiKontrak) || 0);
        const brutoRaw = Math.round(Number(rec.nilaiBayar) || 0);
        const pengUmRaw = Math.round(Number(rec.potPengUm) || 0);
        const bruto = pengUmRaw > 0 ? Math.max(0, brutoRaw - pengUmRaw) : brutoRaw;
        const retensi = Math.round(Number(rec.potRetensi) || 0);
        const pengUm = 0;
        const tarifRec = Number(rec.tarifPph) > 0 ? Number(rec.tarifPph) : BAP_CONFIG.pph[cfg.pph].tarif;
        const hit = hitungInti({ aktif, bruto, retensi, pengUm, sebelum, tarif: tarifRec });
        const dak = Math.round(Number(rec.dak) || 0);
        const dau = hit.bayarIni - dak;

        const persenNum = (pengUmRaw > 0 || rowUm) && aktif > 0
            ? (bruto / aktif) * 100
            : (Number(rec.persenBayar) || (aktif > 0 ? (bruto / aktif) * 100 : 0));
        const persenTampil = persenId(Math.round(persenNum * 100) / 100);

        const isDrafJam = !!rec.jaminanMenyusul || !String(rec.noBap || '').trim();
        const tb = pecahTgl(rec.tglBap);
        const hari = tb ? HARI_ID[new Date(Date.UTC(tb.y, tb.m - 1, tb.d)).getUTCDay()] : '..................';
        const tglTerb = tb ? terbilangId(tb.d) : '..................';
        const blnTxt = tb ? BULAN_ID[tb.m - 1] : '..................';
        const thTerb = tb ? terbilangId(tb.y) : '..................';
        const tglBapTxt = tb ? tglPanjangId(rec.tglBap) : '........................................';
        const tahunAnggaranTampil = tb ? String(tb.y) : String(CONFIG.TAHUN_ANGGARAN || 2027);
        const logoUrl = new URL('Logo_KabBlitar.png', window.location.href).href;

        // Format akuntansi sesuai Excel: _(* #,##0_);_(* (#,##0);_(* "-"_);_(@_)
        const fmtAkun = (n) => {
            const vNum = Math.round(Number(n) || 0);
            return vNum === 0 ? '-' : angkaId(vNum);
        };
        const fmtRpAkun = (n) => {
            const vNum = Math.round(Number(n) || 0);
            return vNum === 0 ? 'Rp -' : 'Rp ' + angkaId(vNum);
        };

        // Normalisasi NIP PPK agar tidak dobel "NIP. NIP."
        const nipPpkRaw = String(m.ppkNip || '').trim();
        const nipPpkTampil = nipPpkRaw ? (/^NIP\b/i.test(nipPpkRaw) ? nipPpkRaw : 'NIP. ' + nipPpkRaw) : '-';

        const fmtJam = (src) => {
            if (!src || !src.jamPenjamin) return null;
            return {
                penjamin: src.jamPenjamin || '-',
                no: src.jamNo || '-',
                tgl: src.jamTgl ? tglPanjangId(src.jamTgl) : '-',
                nilai: Math.round(Number(src.jamNilai) || 0),
                berlaku: src.jamBerlaku ? (tglPanjangId(src.jamBerlaku) + (src.jamBerlakuAkhir ? ' s.d. ' + tglPanjangId(src.jamBerlakuAkhir) : '')) : '-'
            };
        };
        const jamUm = fmtJam((rec.tahapBayar === 'UM' || rec.tahapBayar === 'UM JASA') ? rec : (rec.tahapBayar === 'I (100)' ? rowUm : null));
        const jamPmRaw = fmtJam((rec.tahapBayar === 'I (100)' || rec.tahapBayar === '100') ? rec : null);
        const jamPm = jamPmRaw || ((rec.skemaRetensi === 'JAMINAN' && isDrafJam) ? {
            penjamin: '............................................................',
            no: '........................................',
            tgl: '..............................',
            nilai: Math.round(aktif * BAP_CONFIG.retensiPersen),
            berlaku: '.................... s.d. ....................'
        } : null);

        // Helper baris blok Poin II.8 sejajar langsung dengan grid Romawi II (tanpa margin negatif)
        const blokJaminanHtml = (noUtama, abjad, judulKiriHtml, labelJam, j, spasiAtas) => `
            <table class="p8"${spasiAtas ? ' style="margin-top:4px;"' : ''}>
                <tr>
                    <td class="rom-sp"></td>
                    <td class="no-sp">${noUtama}</td>
                    <td class="abj-sp">${abjad}.</td>
                    <td class="p8-kiri">${judulKiriHtml}</td>
                    <td class="p8-kanan">Dengan <b>${labelJam}</b> oleh :</td>
                </tr>
                <tr>
                    <td></td><td></td><td></td><td></td>
                    <td class="p8-kanan b">${e(j ? j.penjamin : '-')}</td>
                </tr>
            </table>
            <table class="p8-sub">
                <tr>
                    <td class="s-ind"></td>
                    <td class="s-lbl1">Nomor</td><td class="s-kol">:</td><td class="s-val1">${e(j ? j.no : '-')}</td>
                    <td class="s-lbl2">Tanggal</td><td class="s-kol">:</td><td class="s-val2">${e(j ? j.tgl : '-')}</td>
                </tr>
                <tr>
                    <td></td>
                    <td>Sebesar</td><td class="s-kol">:</td><td class="mono">${j ? fmtRpAkun(j.nilai) : '-'}</td>
                    <td colspan="2">berlaku dari tanggal</td><td class="s-val2">${e(j ? j.berlaku : '-')}</td>
                </tr>
            </table>`;

        const blokTeksRetensiHtml = (noUtama, abjad, judulKiriHtml, spasiAtas) => `
            <table class="p8"${spasiAtas ? ' style="margin-top:4px;"' : ''}>
                <tr>
                    <td class="rom-sp"></td>
                    <td class="no-sp">${noUtama}</td>
                    <td class="abj-sp">${abjad}.</td>
                    <td class="p8-kiri">${judulKiriHtml}</td>
                    <td class="p8-kanan">Dengan Potongan Retensi 5% dari Nilai Kontrak (tanpa Jaminan Pemeliharaan)</td>
                </tr>
            </table>`;

        const blokKosongTermynHtml = (abjad) => `
            <table class="p8" style="margin-top:4px;">
                <tr>
                    <td class="rom-sp"></td>
                    <td class="no-sp"></td>
                    <td class="abj-sp">${abjad}.</td>
                    <td class="p8-kiri">Pembayaran Termyn Ke &hellip;&hellip;&hellip;&hellip;&hellip;</td>
                    <td class="p8-kanan">Sesuai Berita Acara &hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;&hellip;</td>
                </tr>
            </table>
            <table class="p8-sub">
                <tr>
                    <td class="s-ind"></td>
                    <td class="s-lbl1">tanggal</td><td class="s-kol">:</td><td class="s-val1">-</td>
                    <td class="s-lbl2">Nomor</td><td class="s-kol">:</td><td class="s-val2">-</td>
                </tr>
                <tr>
                    <td></td>
                    <td colspan="6">Yang Menyatakan bahwa prestasi kemajuan fisik pekerjaan telah mencapai &hellip;&hellip;.. %.</td>
                </tr>
            </table>`;

        const blokBastBarisHtml = (tglBast, noBast, kalimatHtml, judulDiAtas) => `
            <table class="p8-sub">
                ${judulDiAtas ? `<tr><td class="s-ind"></td><td colspan="6">${judulDiAtas}</td></tr>` : ''}
                <tr>
                    <td class="s-ind"></td>
                    <td class="s-lbl1">tanggal</td><td class="s-kol">:</td><td class="s-val1">${e(tglBast ? tglPanjangId(tglBast) : '-')}</td>
                    <td class="s-lbl2">Nomor</td><td class="s-kol">:</td><td class="s-val2">${e(noBast || '-')}</td>
                </tr>
                <tr>
                    <td></td>
                    <td colspan="6">${kalimatHtml}</td>
                </tr>
            </table>`;

        // Redaksi Poin II.8 per tahap (persis 5 tab template Excel resmi DISPERKIMTAN)
        let poin8Html = '';
        if (rec.tahapBayar === 'UM') {
            poin8Html += blokJaminanHtml('8.', 'a', 'Pembayaran <b>Uang Muka</b>', 'Jaminan Uang Muka', jamUm, false);
            poin8Html += blokKosongTermynHtml('b');
        } else if (rec.tahapBayar === 'I (100)') {
            poin8Html += blokJaminanHtml('8.', 'a', 'Pembayaran <b>Uang Muka</b>', 'Jaminan Uang Muka', jamUm, false);
            if (jamPm) {
                poin8Html += blokJaminanHtml('', 'b', 'Pembayaran <b>Termyn I (100%)</b>', 'Jaminan Pemeliharaan', jamPm, true);
            } else {
                poin8Html += blokTeksRetensiHtml('', 'b', 'Pembayaran <b>Termyn I (100%)</b>', true);
            }
            poin8Html += blokBastBarisHtml(
                rec.bastTgl, rec.bastNo,
                'Yang Menyatakan bahwa prestasi kemajuan fisik pekerjaan telah mencapai <b>100 %</b>.',
                'Sesuai dengan Berita Acara Serah Terima Pekerjaan (BAST):'
            );
        } else if (rec.tahapBayar === '100') {
            if (jamPm) {
                poin8Html += blokJaminanHtml('8.', 'a', 'Pembayaran <b>Termyn (100%)</b>', 'Jaminan Pemeliharaan', jamPm, false);
            } else {
                poin8Html += blokTeksRetensiHtml('8.', 'a', 'Pembayaran <b>Termyn (100%)</b>', false);
            }
            poin8Html += `
                <table class="p8" style="margin-top:4px;">
                    <tr>
                        <td class="rom-sp"></td>
                        <td class="no-sp"></td>
                        <td class="abj-sp">b.</td>
                        <td class="p8-kiri">Pembayaran <b>Termyn 100%</b></td>
                        <td class="p8-kanan">Sesuai Berita Acara Serah Terima Pekerjaan (BAST)</td>
                    </tr>
                </table>`;
            poin8Html += blokBastBarisHtml(
                rec.bastTgl, rec.bastNo,
                'Yang Menyatakan bahwa prestasi kemajuan fisik pekerjaan telah mencapai <b>100 %</b>.',
                ''
            );
        } else if (rec.tahapBayar === 'UM JASA') {
            const kalUmJasa = rec.pernyataan
                ? `Yang Menyatakan bahwa ${e(rec.pernyataan.replace(/\.\s*$/, ''))}.`
                : `Yang Menyatakan bahwa Pihak Kedua telah menyusun data pada laporan pendahuluan sesuai dengan kondisi di lapangan (${e(rec.uraian || '-')}).`;
            poin8Html += `
                <table class="p8">
                    <tr>
                        <td class="rom-sp"></td>
                        <td class="no-sp">8.</td>
                        <td class="abj-sp">a.</td>
                        <td class="p8-kiri">Pembayaran <b>Uang Muka</b></td>
                        <td class="p8-kanan">Sesuai Berita Acara Pemeriksaan</td>
                    </tr>
                </table>`;
            poin8Html += blokBastBarisHtml(rec.bastTgl, rec.bastNo, kalUmJasa, '');
            if (jamUm) {
                poin8Html += `
                <table class="p8-sub" style="margin-top:3px;">
                    <tr><td class="s-ind"></td><td colspan="6">Dengan <b>Jaminan Uang Muka</b> oleh : <b>${e(jamUm.penjamin)}</b></td></tr>
                    <tr>
                        <td class="s-ind"></td>
                        <td class="s-lbl1">Nomor</td><td class="s-kol">:</td><td class="s-val1">${e(jamUm.no)}</td>
                        <td class="s-lbl2">Tanggal</td><td class="s-kol">:</td><td class="s-val2">${e(jamUm.tgl)}</td>
                    </tr>
                    <tr>
                        <td></td>
                        <td>Sebesar</td><td class="s-kol">:</td><td class="mono">${fmtRpAkun(jamUm.nilai)}</td>
                        <td colspan="2">berlaku dari tanggal</td><td class="s-val2">${e(jamUm.berlaku)}</td>
                    </tr>
                </table>`;
            }
            poin8Html += blokKosongTermynHtml('b');
        } else if (rec.tahapBayar === '100 JASA') {
            const kal100Jasa = rec.pernyataan
                ? `Yang Menyatakan bahwa ${e(rec.pernyataan.replace(/\.\s*$/, ''))}.`
                : `Yang Menyatakan bahwa Pihak Kedua telah menyerahkan hasil pekerjaan sesuai dengan Dokumen ${e(rec.uraian || '-')}.`;
            poin8Html += `
                <table class="p8">
                    <tr>
                        <td class="rom-sp"></td>
                        <td class="no-sp">8.</td>
                        <td class="abj-sp">a.</td>
                        <td class="p8-kiri">Pembayaran <b>Termyn 100%</b></td>
                        <td class="p8-kanan">Sesuai Berita Acara Serah Terima Pekerjaan (BAST)</td>
                    </tr>
                </table>`;
            poin8Html += blokBastBarisHtml(rec.bastTgl, rec.bastNo, kal100Jasa, '');
            poin8Html += blokKosongTermynHtml('b');
        }

        // Sub-tabel DPA & SPD (Nomor kiri, Tanggal kanan persis Excel)
        const spdRows = [
            ['a.', m.spd1No, m.spd1Tgl],
            ['b.', m.spd2No, m.spd2Tgl],
            ['c.', m.spd3No, m.spd3Tgl],
            ['d.', m.spd4No, m.spd4Tgl]
        ].map(([abj, no, tgl]) => `
            <tr>
                <td class="rom-sp"></td><td class="no-sp"></td>
                <td class="abj-sp">${abj}</td>
                <td class="lbl-nt">Nomor</td><td class="kol">:</td>
                <td class="val-no">${e(no || '-')}</td>
                <td class="lbl-tg">Tanggal</td><td class="kol">:</td>
                <td class="val-tg">${e(tgl || '-')}</td>
            </tr>`).join('');

        const r1 = hit.rekap[0], r2 = hit.rekap[1], r3 = hit.rekap[2], r4 = hit.rekap[3], r5 = hit.rekap[4];

        return `<!DOCTYPE html><html lang="id"><head><meta charset="UTF-8"><title>${e(rec.noBap || 'BAP LS')}</title>
        <style>
            @page { size: A4 portrait; margin: 10mm 11mm; }
            * { box-sizing: border-box; }
            body { font-family: Tahoma, Arial, Helvetica, sans-serif; font-size: 9pt; line-height: 1.32; color: #000; margin: 0; padding: 12px; background: #fff; }
            @media print { body { padding: 0; } .no-print { display: none !important; } .hal2 { page-break-before: always; break-before: page; } }
            @media screen { body { max-width: 210mm; margin: 0 auto; padding: 10mm 11mm; background: #fff; box-shadow: 0 0 0 1px #e2e8f0; } .hal2 { margin-top: 22px; padding-top: 14px; border-top: 2px dashed #cbd5e1; } }

            .kop { display: flex; align-items: center; border-bottom: 3px double #000; padding-bottom: 6px; margin-bottom: 8px; }
            .kop img { width: 64px; height: 64px; object-fit: contain; margin-right: 10px; flex-shrink: 0; }
            .kop-txt { flex: 1; text-align: center; }
            .kop-txt .k1 { font-size: 10.5pt; font-weight: normal; }
            .kop-txt .k2 { font-size: 10.8pt; font-weight: bold; margin-top: 1px; }
            .kop-txt .k3 { font-size: 8.3pt; margin-top: 1px; }
            .kop-txt .k4 { font-size: 10.2pt; letter-spacing: 3px; margin-top: 1px; font-weight: normal; }
            .kop-txt .k5 { font-size: 8.2pt; margin-top: 1px; }

            .judul { text-align: center; font-weight: bold; font-size: 10.8pt; text-decoration: underline; margin-top: 6px; }
            .nomor { text-align: center; font-size: 9.2pt; margin: 1px 0 8px 0; }
            p.pembuka { text-align: justify; margin: 4px 0 7px 0; }

            table { width: 100%; border-collapse: collapse; }
            td, th { padding: 1.5px 2px; vertical-align: top; }
            .b { font-weight: bold; } .tc { text-align: center; } .tr { text-align: right; } .mono { font-variant-numeric: tabular-nums; }
            .nowrap { white-space: nowrap; }

            .rom-sp { width: 4%; } .no-sp { width: 3.5%; } .abj-sp { width: 3.5%; } .kol { width: 2%; text-align: center; }

            /* Romawi I — kolom label diperlebar agar "Untuk selanjutnya disebut" tetap 1 baris */
            table.t-pihak td { padding: 1.7px 2px; }
            table.t-pihak .lbl1 { width: 21%; }

            /* Romawi II */
            table.t-dasar td { padding: 1.6px 2px; }
            table.t-dasar .lbl-nt { width: 8%; }
            table.t-dasar .val-no { width: 44%; word-break: break-word; }
            table.t-dasar .lbl-tg { width: 9%; }
            table.t-dasar .val-tg { width: 18%; white-space: nowrap; }
            table.t-dasar .lbl-ii { width: 36.5%; }
            table.t-dasar .sub-lbl { width: 5.5%; }
            table.t-dasar .sub-val { width: 48.5%; }

            /* Poin II.8 — sejajar penuh 100% dengan grid Romawi II */
            table.p8 td { padding: 1.6px 2px; }
            table.p8 .p8-kiri { width: 35%; }
            table.p8 .p8-kanan { width: 54%; }
            table.p8-sub td { padding: 1.3px 2px; font-size: 8.6pt; }
            table.p8-sub .s-ind { width: 11%; }
            table.p8-sub .s-lbl1 { width: 9%; }
            table.p8-sub .s-kol { width: 2%; text-align: center; }
            table.p8-sub .s-val1 { width: 24%; word-break: break-word; }
            table.p8-sub .s-lbl2 { width: 16%; white-space: nowrap; }
            table.p8-sub .s-val2 { width: 36%; white-space: nowrap; }

            /* Romawi III */
            table.t-iii td { padding: 2px 2px; }
            .garis-sub { border-top: 1px solid #000; border-bottom: 1px solid #000; }
            .garis-tot { border-top: 1px solid #000; border-bottom: 3px double #000; }

            /* Romawi IV */
            table.rekap { margin-top: 6px; border: 1px solid #000; font-size: 8.9pt; }
            table.rekap th, table.rekap td { border: 1px solid #000; padding: 3.8px 5px; }
            table.rekap th { text-align: center; font-weight: bold; }
            table.rekap tr.idx-row td { text-align: center; font-weight: bold; padding: 2px 4px; }

            /* Romawi V & TTD */
            table.t-bank { margin-top: 3px; }
            table.t-bank td { padding: 2px 2px; }
            table.ttd-tbl { width: 100%; border-collapse: collapse; margin-top: 18px; page-break-inside: avoid; }
            table.ttd-tbl td { text-align: center; vertical-align: top; padding: 1px 4px; }
            table.ttd-tbl .ttd-c1 { width: 45%; }
            table.ttd-tbl .ttd-gap { width: 10%; }
            table.ttd-tbl .ttd-c2 { width: 45%; }
            table.ttd-tbl .ttd-tgl td { padding-bottom: 6px; }
            table.ttd-tbl .ttd-sp td { height: 58px; }
            .ttd-nama { font-weight: bold; border-bottom: 1px solid #000; padding-bottom: 1px; margin: 0 8px; }
        </style></head><body>
            <!-- ==================== HALAMAN 1 ==================== -->
            <div class="kop">
                <img src="${e(logoUrl)}" onerror="this.style.display='none'" alt="Logo">
                <div class="kop-txt">
                    <div class="k1">PEMERINTAH KABUPATEN BLITAR</div>
                    <div class="k2">DINAS PERUMAHAN RAKYAT, KAWASAN PERMUKIMAN, DAN PERTANAHAN</div>
                    <div class="k3">Jl. S. Supriyadi No. 86 &nbsp;Pos Box. 24 &nbsp;Telp. (0342) 801317 &nbsp;Kode Pos 66132</div>
                    <div class="k4">B &nbsp;L &nbsp;I &nbsp;T &nbsp;A &nbsp;R</div>
                    <div class="k5">Website: www.dpkp.blitarkab.go.id, Email: dpkp@blitarkab.go.id</div>
                </div>
            </div>

            ${isBapBatal(rec) ? `<div style="background:#fee2e2;border:2px solid #dc2626;color:#991b1b;padding:7px 10px;border-radius:6px;font-size:9pt;margin-bottom:8px;text-align:center;"><b>DOKUMEN DIBATALKAN (VOID) — TIDAK BERLAKU UNTUK PENCAIRAN</b><br><span style="font-size:8pt;">Alasan: ${e(rec.alasanBatal || '-')} (${e(rec.dibatalkanOleh || '-')}${rec.tglBatal ? ' · ' + e(rec.tglBatal) : ''})</span></div>` : ''}
            ${(!isBapBatal(rec) && isDrafJam) ? `<div class="no-print" style="background:#fef3c7;border:1px solid #f59e0b;color:#92400e;padding:6px 10px;border-radius:6px;font-size:8.5pt;margin-bottom:8px;"><b>DRAF AKHIR TAHUN (Jaminan Pemeliharaan Menyusul):</b> Nomor &amp; Tanggal BAP sengaja dikosongkan dan belum mengambil nomor register. Lengkapi data Jaminan &amp; Tanggal BAP lewat <b>Edit Data</b> sebelum Verifikator menyetujui SPJ LS.</div>` : ''}
            <div class="judul">BERITA ACARA PEMBAYARAN</div>
            <div class="nomor">Nomor : ${isDrafJam ? `B/BAP-LS/................./409.13.1/${e(tahunAnggaranTampil)}` : e(rec.noBap || '-')}</div>

            <p class="pembuka">Pada hari ini <b>${e(hari)}</b> tanggal <b>${e(tglTerb)}</b> bulan <b>${e(blnTxt)}</b> tahun <b>${e(thTerb)}</b> kami yang bertandatangan dibawah ini:</p>

            <!-- I. PARA PIHAK -->
            <table class="t-pihak">
                <tr><td class="rom-sp">I.</td><td class="no-sp">1.</td><td class="lbl1">Nama</td><td class="kol">:</td><td>${e(m.ppkNama || '(Belum diisi di Master BAP)')}</td></tr>
                <tr><td></td><td></td><td>Jabatan</td><td class="kol">:</td><td>${e(m.ppkJabatan || 'Pejabat Pembuat Komitmen (PPK)')}</td></tr>
                <tr><td></td><td></td><td>Kegiatan</td><td class="kol">:</td><td>${e(rec.kegiatan || '-')}</td></tr>
                <tr><td></td><td></td><td>Sub Kegiatan</td><td class="kol">:</td><td>${e(rec.subKegiatan || '-')}</td></tr>
                <tr><td></td><td></td><td>Alamat</td><td class="kol">:</td><td>${e(m.ppkAlamat || 'Jl. S. Supriyadi 86 Blitar')}</td></tr>
                <tr><td></td><td colspan="2" class="nowrap">Untuk selanjutnya disebut</td><td class="kol">:</td><td class="b">PIHAK PERTAMA</td></tr>

                <tr><td></td><td class="no-sp" style="padding-top:4px;">2.</td><td style="padding-top:4px;">Nama</td><td class="kol" style="padding-top:4px;">:</td><td style="padding-top:4px;">${e(cv.direktur || '-')}</td></tr>
                <tr><td></td><td></td><td>Jabatan</td><td class="kol">:</td><td>${e(cv.jabatan || 'Direktur')}</td></tr>
                <tr><td></td><td></td><td>Perusahaan</td><td class="kol">:</td><td>${e(rec.pelaksana || '-')}</td></tr>
                <tr><td></td><td></td><td>Alamat</td><td class="kol">:</td><td>${e(cv.alamat || '-')}</td></tr>
                <tr><td></td><td colspan="2" class="nowrap">Untuk selanjutnya disebut</td><td class="kol">:</td><td class="b">PIHAK KEDUA</td></tr>
            </table>

            <!-- II. BERDASARKAN -->
            <table class="t-dasar" style="margin-top:6px;">
                <tr><td class="rom-sp">II.</td><td colspan="8">Berdasarkan &nbsp;:</td></tr>
                <tr><td></td><td class="no-sp">1.</td><td colspan="7">Nomor &amp; Tanggal DPA &nbsp;:</td></tr>
                <tr>
                    <td></td><td></td><td class="abj-sp">a.</td>
                    <td class="lbl-nt">Nomor</td><td class="kol">:</td>
                    <td class="val-no">${e(m.dpaNo || '-')}</td>
                    <td class="lbl-tg">Tanggal</td><td class="kol">:</td>
                    <td class="val-tg">${e(m.dpaTgl || '-')}</td>
                </tr>
                <tr><td></td><td class="no-sp">2.</td><td colspan="7">Nomor &amp; Tanggal SPD &nbsp;:</td></tr>
                ${spdRows}
            </table>

            <table class="t-dasar" style="margin-top:2px;">
                <tr><td class="rom-sp"></td><td class="no-sp">3.</td><td class="lbl-ii">No &amp; Tgl Kontrak / SPK Awal</td><td class="kol">:</td><td class="sub-lbl">No.</td><td class="kol">:</td><td class="sub-val">${e(rec.noKontrak || '-')}</td></tr>
                <tr><td></td><td></td><td></td><td></td><td>Tgl.</td><td class="kol">:</td><td>${e(tglPanjangId(rec.tglKontrak))}</td></tr>
                <tr><td></td><td>4.</td><td>Nilai Kontrak / SPK (Awal)</td><td class="kol">:</td><td>Rp.</td><td></td><td class="tr mono" style="padding-right:18%;">${fmtAkun(rec.nilaiKontrak)}</td></tr>
                <tr><td></td><td>5.</td><td>No &amp; Tgl Addendum</td><td class="kol">:</td><td>No.</td><td class="kol">:</td><td>${e(rec.addNo || '-')}</td></tr>
                <tr><td></td><td></td><td></td><td></td><td>Tgl.</td><td class="kol">:</td><td>${rec.addTgl ? e(tglPanjangId(rec.addTgl)) : '-'}</td></tr>
                <tr><td></td><td>6.</td><td>Nilai Kontrak (termasuk Addendum)</td><td class="kol">:</td><td>Rp.</td><td></td><td class="tr mono" style="padding-right:18%;">${Number(rec.addNilai) > 0 ? angkaId(rec.addNilai) : '-'}</td></tr>
                <tr><td></td><td>7.</td><td>Uraian Pekerjaan</td><td class="kol">:</td><td colspan="3">${e(rec.uraian || '-')}</td></tr>
            </table>
            <div style="margin-top:3px;">
                ${poin8Html}
            </div>

            <!-- ==================== HALAMAN 2 ==================== -->
            <div class="hal2">
                <!-- III. PERHITUNGAN PEMBAYARAN -->
                <table class="t-iii">
                    <tr>
                        <td class="rom-sp">III.</td>
                        <td colspan="9" style="text-align:justify;">Sesuai ketentuan pada syarat-syarat Kontrak/SPK/Surat Perjanjian tersebut diatas, maka PIHAK KEDUA berhak menerima pembayaran dari PIHAK PERTAMA, dengan uraian pembayaran sebagai berikut:</td>
                    </tr>
                    <tr>
                        <td></td>
                        <td class="no-sp" style="padding-top:6px;">1.</td>
                        <td colspan="8" style="padding-top:6px;">Perhitungan Pembayaran &nbsp;:</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td class="abj-sp">a.</td>
                        <td style="width:4.5%;text-align:center;">${e(persenTampil)}%</td>
                        <td style="width:3%;text-align:center;">X</td>
                        <td style="width:20%;">Nilai Kontrak</td>
                        <td colspan="2" style="width:36.5%;text-align:center;white-space:nowrap;">= &nbsp;${e(persenTampil)}% &nbsp;X &nbsp;<span class="mono">${angkaId(aktif)}</span></td>
                        <td style="width:4%;text-align:center;">=</td>
                        <td style="width:21%;text-align:right;" class="mono">${fmtAkun(hit.bruto)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td>b.</td>
                        <td colspan="7">Potongan-potongan &nbsp;:</td>
                    </tr>
                    <tr>
                        <td></td><td></td><td></td>
                        <td class="nowrap">i)</td>
                        <td colspan="4">Uang Retensi/Jaminan</td>
                        <td class="tc">=</td>
                        <td class="tr mono">${fmtAkun(hit.retensi)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td><td></td>
                        <td class="nowrap">ii)</td>
                        <td colspan="4">Pengembalian Uang Muka</td>
                        <td class="tc">=</td>
                        <td class="tr mono">${fmtAkun(hit.pengUm)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td><td></td>
                        <td class="nowrap">iii)</td>
                        <td colspan="4">Jumlah Potongan</td>
                        <td class="tc">=</td>
                        <td class="tr mono garis-sub">${fmtAkun(hit.potongan)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td style="padding-top:4px;">c.</td>
                        <td colspan="5" style="padding-top:4px;">Pembayaran BAP ini (termasuk PPN/bruto)</td>
                        <td class="tc" style="padding-top:4px;">=</td>
                        <td class="tr mono garis-tot" style="padding-top:4px;">${fmtAkun(hit.bayarIni)}</td>
                    </tr>

                    <tr>
                        <td></td>
                        <td style="padding-top:8px;">2.</td>
                        <td colspan="8" style="padding-top:8px;">Rincian sumber pembayaran :</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td colspan="8">APBD Tahun Anggaran ${e(tahunAnggaranTampil)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td class="tc">-</td>
                        <td colspan="5">DAK</td>
                        <td class="tc">=</td>
                        <td class="tr mono">${fmtAkun(dak)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td class="tc">-</td>
                        <td colspan="5">DAU</td>
                        <td class="tc">=</td>
                        <td class="tr mono">${fmtAkun(dau)}</td>
                    </tr>
                    <tr>
                        <td></td><td></td>
                        <td colspan="6">TOTAL</td>
                        <td class="tc">=</td>
                        <td class="tr mono garis-tot">${fmtAkun(hit.bayarIni)}</td>
                    </tr>
                </table>

                <!-- IV. REKAPITULASI PEMBAYARAN KONTRAK -->
                <div style="margin-top:12px;">
                    <table style="margin-bottom:2px;"><tr><td class="rom-sp">IV.</td><td>REKAPITULASI PEMBAYARAN KONTRAK:</td></tr></table>
                    <table class="rekap" style="margin-left:4%;width:96%;">
                        <thead>
                            <tr>
                                <th style="width:7%;">NO.</th>
                                <th style="width:36%;">URAIAN</th>
                                <th style="width:19%;">NILAI FISIK (Rp.)</th>
                                <th style="width:18%;">PPN (Rp.)</th>
                                <th style="width:20%;">JUMLAH (Rp.)</th>
                            </tr>
                            <tr class="idx-row"><td>1</td><td>2</td><td>3</td><td>4</td><td>5</td></tr>
                        </thead>
                        <tbody>
                            <tr><td class="tc">1.</td><td>Nilai Kontrak</td><td class="tr mono">${fmtAkun(r1.fisik)}</td><td class="tr mono">${fmtAkun(r1.ppn)}</td><td class="tr mono">${fmtAkun(r1.jumlah)}</td></tr>
                            <tr><td class="tc">2.</td><td>Pembayaran S.D BAP y.l</td><td class="tr mono">${fmtAkun(r2.fisik)}</td><td class="tr mono">${fmtAkun(r2.ppn)}</td><td class="tr mono">${fmtAkun(r2.jumlah)}</td></tr>
                            <tr><td class="tc">3.</td><td>Pembayaran BAP ini</td><td class="tr mono">${fmtAkun(r3.fisik)}</td><td class="tr mono">${fmtAkun(r3.ppn)}</td><td class="tr mono">${fmtAkun(r3.jumlah)}</td></tr>
                            <tr><td class="tc">4.</td><td>Total Pembayaran s.d BAP ini</td><td class="tr mono">${fmtAkun(r4.fisik)}</td><td class="tr mono">${fmtAkun(r4.ppn)}</td><td class="tr mono">${fmtAkun(r4.jumlah)}</td></tr>
                            <tr><td class="tc">5.</td><td>Sisa Kontrak</td><td class="tr mono">${fmtAkun(r5.fisik)}</td><td class="tr mono">${fmtAkun(r5.ppn)}</td><td class="tr mono">${fmtAkun(r5.jumlah)}</td></tr>
                        </tbody>
                    </table>
                </div>

                <!-- V. KESEPAKATAN & REKENING -->
                <div style="margin-top:14px;">
                    <table>
                        <tr><td class="rom-sp">V.</td><td>PIHAK KEDUA sepakat atas jumlah pembayaran tersebut diatas dan dibayarkan ke:</td></tr>
                    </table>
                    <table class="t-bank" style="margin-left:4%;width:96%;">
                        <tr>
                            <td style="width:8%;">BANK</td>
                            <td style="width:2%;" class="tc">:</td>
                            <td style="width:42%;">${e(cv.bank || '-')}</td>
                            <td style="width:16%;">No. Rekening</td>
                            <td style="width:2%;" class="tc">:</td>
                            <td style="width:30%;" class="mono">${e(cv.noRek || '-')}</td>
                        </tr>
                    </table>
                    <p style="margin:8px 0 0 0;text-align:justify;">Demikian Berita Acara Pembayaran ini dibuat dalam rangkap 2 (Dua) dan dapatnya dipergunakan sebagaimana mestinya.</p>
                </div>

                <!-- TANDA TANGAN (pakai tabel agar nama PIHAK KEDUA & PIHAK PERTAMA selalu sejajar persis) -->
                <table class="ttd-tbl">
                    <tr class="ttd-tgl">
                        <td class="ttd-c1"></td>
                        <td class="ttd-gap"></td>
                        <td class="ttd-c2">Blitar, ${e(tglBapTxt)}</td>
                    </tr>
                    <tr>
                        <td class="ttd-c1">PIHAK KEDUA<br>PENYEDIA JASA</td>
                        <td class="ttd-gap"></td>
                        <td class="ttd-c2">PIHAK PERTAMA<br>PENGGUNA ANGGARAN /<br>PEJABAT PEMBUAT KOMITMEN</td>
                    </tr>
                    <tr class="ttd-sp"><td colspan="3"></td></tr>
                    <tr>
                        <td class="ttd-c1"><div class="ttd-nama">${e(cv.direktur || '-')}</div></td>
                        <td class="ttd-gap"></td>
                        <td class="ttd-c2"><div class="ttd-nama">${e(m.ppkNama || '(Nama PPK)')}</div></td>
                    </tr>
                    <tr>
                        <td class="ttd-c1" style="padding-top:2px;">${e(cv.jabatan || 'Direktur')}</td>
                        <td class="ttd-gap"></td>
                        <td class="ttd-c2" style="padding-top:2px;">${m.ppkPangkat ? `${e(m.ppkPangkat)}<br>` : ''}${e(nipPpkTampil)}</td>
                    </tr>
                </table>
            </div>
        </body></html>`;
    }

    let htmlPreviewTerakhir = '', pdfUrl = '', pdfNama = '';

    function hapusCachePdf() { /* tidak perlu cache server lagi karena render HTML A4 instan di browser */ }
    function setStatusPdf(mode, pesan) {
        tampil('statusPdfLoading', mode === 'loading');
        tampil('statusPdfError', mode === 'error');
        tampil('areaFramePdf', mode === 'ok');
        $('pesanPdfError').textContent = pesan || '';
        ['btnDownloadPdfBap', 'btnCetakPdfBap'].forEach(id => { if ($(id)) $(id).disabled = mode !== 'ok'; });
    }
    function bersihkanPdf() {
        if (pdfUrl) { try { URL.revokeObjectURL(pdfUrl); } catch (e) {} }
        if ($('frameBapPdf')) $('frameBapPdf').src = 'about:blank';
        pdfUrl = ''; pdfNama = ''; htmlPreviewTerakhir = '';
    }
    function isiBannerPajak(p) {
        const dppVal = Math.round(Number(p.dpp) || 0);
        $('pjBayar').textContent = rpTeks(p.pembayaranBapIni);
        $('pjDpp').textContent = rpTeks(dppVal);
        if ($('pjDppNilaiLain')) $('pjDppNilaiLain').textContent = rpTeks(Math.round(dppVal * 11 / 12));
        $('pjPpn').textContent = rpTeks(p.ppn);
        $('pjPphLabel').textContent = `${p.jenisPph || 'PPh'} ${persenId((Number(p.tarifPph) || 0) * 100)}%`;
        $('pjPph').textContent = rpTeks(p.nilaiPph);
        $('pjBersih').textContent = rpTeks(p.nilaiBersih);
        tampil('bannerPajakBap', true);
    }

    function preview(kode) {
        const list = daftar();
        const idx = list.findIndex(x => String(x.kodeSpj) === String(kode));
        if (idx === -1) { showToast('Data BAP tidak ditemukan. Muat ulang halaman.', 'error'); return; }
        const k = list[idx];
        if (!KONFIG_TAHAP[k.tahapBayar]) { showToast('Tahap pembayaran "' + k.tahapBayar + '" tidak dikenali.', 'error'); return; }
        const cv = cariCv(k.pelaksana) || { direktur: '-', jabatan: 'Direktur', alamat: '-', bank: '-', noRek: '-' };
        const riwayat = list.slice(0, idx).filter(x => String(x.noKontrak).trim() === String(k.noKontrak).trim());

        previewKode = k.kodeSpj;
        bersihkanPdf();
        tampil('pesanPeringatanPdf', false);
        $('judulPreviewBap').textContent = `${k.noBap || 'DRAF (Jaminan Menyusul)'} · ${k.tahapBayar}`;
        tampil('btnEditDariPreview', bolehEdit(k));

        const m = masterBap();
        if (!m.ppkNama || !m.dpaNo) {
            $('pesanPeringatanPdf').textContent = 'Data PPK atau Nomor DPA pada Master BAP masih kosong. Klik tombol "Master PPK / DPA / SPD" di halaman Modul BAP LS untuk melengkapinya.';
            tampil('pesanPeringatanPdf', true);
        }

        isiBannerPajak({
            pembayaranBapIni: Math.round(Number(k.pembayaranBapIni) || 0),
            dpp: Math.round(Number(k.dpp) || 0),
            ppn: Math.round(Number(k.ppn) || 0),
            jenisPph: k.jenisPph,
            tarifPph: k.tarifPph,
            nilaiPph: Math.round(Number(k.nilaiPph) || 0),
            nilaiBersih: Math.round(Number(k.nilaiBersih) || 0)
        });

        htmlPreviewTerakhir = bangunHtmlBapA4(k, riwayat, cv);
        pdfUrl = URL.createObjectURL(new Blob([htmlPreviewTerakhir], { type: 'text/html;charset=utf-8' }));
        pdfNama = `BAP_${k.tahapBayar}_${k.noKontrak}_${k.pelaksana}.html`;
        $('frameBapPdf').src = pdfUrl;
        setStatusPdf('ok');
        openModal('modalPreviewBap');
    }

    function ulangiPreview() { if (previewKode) preview(previewKode); }
    function tutupPreview() { bersihkanPdf(); previewKode = ''; closeModal('modalPreviewBap'); }
    function editDariPreview() { if (previewKode) mulaiEdit(previewKode); }

    function cetakLangsung() {
        if (!htmlPreviewTerakhir) return;
        const f = $('frameBapPdf');
        try { f.contentWindow.focus(); f.contentWindow.print(); }
        catch (err) { unduhPdf(); }
    }

    // Buka tab cetak A4 khusus (siap pilih "Save as PDF" atau langsung print)
    function unduhPdf() {
        if (!htmlPreviewTerakhir) return;
        const win = window.open('', '_blank', 'width=940,height=800');
        if (!win) { cetakLangsung(); return; }
        win.document.write(htmlPreviewTerakhir);
        win.document.close();
        setTimeout(() => { try { win.focus(); win.print(); } catch (e) {} }, 250);
    }

    // ========================================================================
    // MODAL MASTER BAP (PPK, DPA, SPD TW I-IV) — DISIMPAN DI SUPABASE
    // ========================================================================
    function isiFormMasterBap() {
        const m = masterBap();
        const setV = (id, val) => { const el = $(id); if (el) el.value = val || ''; };
        setV('mbapPpkNama', m.ppkNama);
        setV('mbapPpkJabatan', m.ppkJabatan);
        setV('mbapPpkAlamat', m.ppkAlamat);
        setV('mbapPpkPangkat', m.ppkPangkat);
        setV('mbapPpkNip', m.ppkNip);
        setV('mbapDpaNo', m.dpaNo); setV('mbapDpaTgl', m.dpaTgl);
        setV('mbapSpd1No', m.spd1No); setV('mbapSpd1Tgl', m.spd1Tgl);
        setV('mbapSpd2No', m.spd2No); setV('mbapSpd2Tgl', m.spd2Tgl);
        setV('mbapSpd3No', m.spd3No); setV('mbapSpd3Tgl', m.spd3Tgl);
        setV('mbapSpd4No', m.spd4No); setV('mbapSpd4Tgl', m.spd4Tgl);
        const thEl = $('mbapJudulTahun'); if (thEl) thEl.textContent = String(CONFIG.TAHUN_ANGGARAN || 2027);
    }

    function bukaMasterBap() {
        if (!bolehInput()) { showToast('Hanya STAFF_PPK atau SUPER_ADMIN yang dapat mengubah Master BAP.', 'warning'); return; }
        isiFormMasterBap();
        if (typeof bukaModalSuperAdmin === 'function') {
            bukaModalSuperAdmin('pejabat');
        }
    }

    function simpanMasterBap(ev) {
        ev.preventDefault();
        if (!bolehInput()) return;
        const btn = $('btnSimpanMasterBap'), asli = btn ? btn.innerHTML : 'Simpan';
        if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>Menyimpan...'; }
        apiPost({
            action: 'master_bap_simpan',
            ppkNama: v('mbapPpkNama'), ppkJabatan: v('mbapPpkJabatan'), ppkAlamat: v('mbapPpkAlamat'),
            ppkPangkat: v('mbapPpkPangkat'), ppkNip: v('mbapPpkNip'),
            dpaNo: v('mbapDpaNo'), dpaTgl: v('mbapDpaTgl'),
            spd1No: v('mbapSpd1No'), spd1Tgl: v('mbapSpd1Tgl'),
            spd2No: v('mbapSpd2No'), spd2Tgl: v('mbapSpd2Tgl'),
            spd3No: v('mbapSpd3No'), spd3Tgl: v('mbapSpd3Tgl'),
            spd4No: v('mbapSpd4No'), spd4Tgl: v('mbapSpd4Tgl')
        })
            .then(res => {
                if (res.status !== 'success') { showToast('Gagal menyimpan Master BAP: ' + res.message, 'error'); return; }
                if (res.masterBap) window.DATABASE_MASTER_BAP = res.masterBap;
                if ($('modalMasterBap')) closeModal('modalMasterBap');
                showToast('Master BAP (PPK, DPA & SPD) berhasil disimpan.');
            })
            .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi gagal: ' + err.message, 'error'); })
            .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
    }

    function exportExcel() {
        const list = daftar();
        if (!list.length) { showToast('Belum ada data BAP LS untuk diekspor.', 'warning'); return; }
        const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
        const head = [
            'NO', 'KODE BERKAS', 'NO. BAP', 'TGL BAP', 'NO. KONTRAK', 'TGL KONTRAK', 'TAHAP', 'STATUS BAP',
            'PPTK', 'PENYEDIA / CV', 'PROGRAM', 'KEGIATAN', 'SUB KEGIATAN', 'URAIAN PEKERJAAN',
            'NILAI KONTRAK', 'NILAI ADDENDUM', 'KONTRAK AKTIF', 'PERSEN (%)', 'BRUTO', 'POT. RETENSI',
            'PEMBAYARAN BAP INI', 'DAK', 'DAU', 'DPP', 'PPN', 'JENIS PPH', 'TARIF PPH (%)', 'NILAI PPH', 'NILAI BERSIH', 'STATUS SPJ'
        ];
        const rows = list.map((k, i) => {
            const sudahSpj = typeof bapSudahDiajukan === 'function' ? bapSudahDiajukan(k) : false;
            return [
                i + 1, k.kodeBerkas || '-', k.noBap || '(Draf Jaminan Menyusul)', formatTgl(k.tglBap),
                k.noKontrak || '-', formatTgl(k.tglKontrak), k.tahapBayar || '-', String(k.statusBap || 'AKTIF'),
                k.pptk || '-', k.pelaksana || '-', k.program || '-', k.kegiatan || '-', k.subKegiatan || '-', k.uraian || '-',
                Math.round(Number(k.nilaiKontrak) || 0), Math.round(Number(k.addNilai) || 0), Math.round(Number(k.nilaiKontrakAktif) || Number(k.nilaiKontrak) || 0),
                Number(k.persenBayar) || 0, Math.round(Number(k.nilaiBayar) || 0), Math.round(Number(k.potRetensi) || 0),
                Math.round(Number(k.pembayaranBapIni) || 0), Math.round(Number(k.dak) || 0), Math.round(Number(k.dau) || 0),
                Math.round(Number(k.dpp) || 0), Math.round(Number(k.ppn) || 0), k.jenisPph || '-',
                Math.round((Number(k.tarifPph) || 0) * 10000) / 100, Math.round(Number(k.nilaiPph) || 0), Math.round(Number(k.nilaiBersih) || 0),
                sudahSpj ? 'SUDAH DIAJUKAN SPJ' : 'BELUM SPJ'
            ];
        });
        const fname = `REGISTER_BAP_LS_TA${ta}`;
        if (typeof XLSX !== 'undefined') {
            const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'REGISTER_BAP_' + ta);
            XLSX.writeFile(wb, fname + '.xlsx');
            showToast('Register BAP LS berhasil diekspor: ' + fname + '.xlsx');
        } else {
            const csv = [head, ...rows].map(r => r.map(x => '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"').join(',')).join('\n');
            const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
            const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = fname + '.csv';
            document.body.appendChild(a); a.click(); a.remove();
        }
    }

    return {
        init, setelahLoad, tampilkanTab, renderTabel, resetFilter, exportExcel,
        bukaForm, tutupForm, aturBagianForm, pilihUmBerubah, buatLanjutanDariUm, updateKegiatan, updateSubkegiatan, pilihCvBerubah, generateNomor, simpan,
        preview, ulangiPreview, tutupPreview, editDariPreview, unduhPdf, cetakLangsung, mulaiEdit, hapus,
        isiFormMasterBap, bukaMasterBap, simpanMasterBap,
        _uji: { hitungInti }
    };
})();
