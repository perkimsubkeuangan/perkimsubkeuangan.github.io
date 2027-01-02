// ========================================================
// FILE 2/3: spj.js  (Modul SPJ GU/LS, Verifikasi, Cetak Antrean, Upload Berkas & Hapus SPJ)
// Dimuat setelah config.js dan app.js pada index.html.
// ========================================================

// PPTK hanya boleh mengajukan atas namanya sendiri (server juga memaksa hal yang sama)
function kunciPptkLogin() {
    const sel = document.getElementById('inputPptk'); if (!sel) return;
    if (sesiAktif.role === 'PPTK') { setSelectValue(sel, sesiAktif.namaLengkap); sel.style.pointerEvents = 'none'; sel.tabIndex = -1; sel.classList.add('bg-slate-100'); }
    else { sel.style.pointerEvents = 'auto'; sel.tabIndex = 0; sel.classList.remove('bg-slate-100'); }
}

function isiDropdownPptkUtama() {
    const selectPptk = document.getElementById('inputPptk');
    if(selectPptk && window.DATABASE_AKUN) {
        selectPptk.innerHTML = '<option value="" disabled selected>-- Pilih Nama PPTK --</option>';
        window.DATABASE_AKUN.forEach(user => {
            if(user.role === 'PPTK' && String(user.status || 'AKTIF').toUpperCase() !== 'NONAKTIF') {
                selectPptk.innerHTML += `<option value="${escapeHtml(user.namaLengkap)}">${escapeHtml(user.namaLengkap)}</option>`;
            }
        });
    }
}

// Auto-fill Unit Kerja, Email, dan No. WA dari profil akun PPTK terpilih (hanya saat pengajuan baru)
function autoFillKontakPptk() {
    if (isEditMode) return;
    const selPptk = document.getElementById('inputPptk');
    const nama = selPptk ? String(selPptk.value || '').trim() : '';
    let profil = (window.DATABASE_AKUN || []).find(a => a.role === 'PPTK' && String(a.namaLengkap).trim() === nama);
    if (!profil && sesiAktif.role === 'PPTK') profil = sesiAktif;
    if (!profil) return;
    if (profil.unitKerja) setSelectValue(document.getElementById('inputUnitKerja'), profil.unitKerja);
    const elEmail = document.getElementById('inputEmail');
    if (elEmail && profil.email) elEmail.value = profil.email;
    const elWa = document.getElementById('inputWa');
    if (elWa && profil.wa) elWa.value = profil.wa;
}

function isPemilikSpj(item) {
    return !!item && String(item.pptk || '').trim() === String(sesiAktif.namaLengkap || '').trim();
}

function bukaFormSpjBaru(jenisDefault) {
    if (!bisaBuatSpj()) { showToast('Peran Anda tidak memiliki hak membuat pengajuan.', 'error'); return; }
    isEditMode = false; editIdTarget = null;
    window._defaultJenisSpjBaru = (jenisDefault === 'GU' || jenisDefault === 'LS') ? jenisDefault : '';
    window._defaultKodeBapBaru = '';
    openModal('modalNewSpj');
}

function bukaFormSpjDariBap(kodeBap) {
    if (!bisaBuatSpj()) { showToast('Peran Anda tidak memiliki hak membuat pengajuan SPJ.', 'error'); return; }
    const k = (window.DATABASE_KONTRAK || []).find(x => String(x.kodeSpj) === String(kodeBap));
    if (!k) { showToast('Data BAP tidak ditemukan. Muat ulang halaman.', 'error'); return; }
    if (sesiAktif.role === 'PPTK' && String(k.pptk).trim() !== String(sesiAktif.namaLengkap).trim()) {
        showToast('Anda hanya dapat mengajukan SPJ dari BAP milik Anda sendiri.', 'warning');
        return;
    }
    if (bapSudahDiajukan(k)) { showToast('BAP ini sudah pernah diajukan SPJ-nya.', 'error'); return; }
    isEditMode = false; editIdTarget = null;
    window._defaultJenisSpjBaru = 'LS';
    window._defaultKodeBapBaru = k.kodeSpj;
    openModal('modalNewSpj');
}

function isiDropdownProgram() {
    const progSelect = document.getElementById('inputProgram'); if(!progSelect) return;
    progSelect.innerHTML = '<option value="" disabled selected>-- Pilih Program --</option>';
    for (let prog in referensiData) progSelect.innerHTML += `<option value="${escapeHtml(prog)}">${escapeHtml(prog)}</option>`;
}
function updateKegiatanDropdown() {
    const prog = document.getElementById('inputProgram').value; const kegSelect = document.getElementById('inputKegiatan'); const subSelect = document.getElementById('inputSubkegiatan');
    kegSelect.innerHTML = '<option value="" disabled selected>-- Pilih Kegiatan --</option>'; subSelect.innerHTML = '<option value="" disabled selected>-- Pilih Subkegiatan --</option>';
    if(prog && referensiData[prog]) for (let keg in referensiData[prog]) kegSelect.innerHTML += `<option value="${escapeHtml(keg)}">${escapeHtml(keg)}</option>`;
}
function updateSubkegiatanDropdown() {
    const prog = document.getElementById('inputProgram').value; const keg = document.getElementById('inputKegiatan').value; const subSelect = document.getElementById('inputSubkegiatan');
    subSelect.innerHTML = '<option value="" disabled selected>-- Pilih Subkegiatan --</option>';
    if(prog && keg && referensiData[prog][keg]) referensiData[prog][keg].forEach(sub => subSelect.innerHTML += `<option value="${escapeHtml(sub)}">${escapeHtml(sub)}</option>`);
    perbaruiInfoPaguSubkegForm();
}

function getBatasLsTanpaBap() {
    const sd = window.DATABASE_SISDUR || {};
    const v = Math.round(Number(sd.sisdur_batas_ls_bap) || 50000000);
    return v > 0 ? v : 50000000;
}
function getModeOverpagu() {
    const sd = window.DATABASE_SISDUR || {};
    return String(sd.sisdur_mode_overpagu || 'LUNAK').toUpperCase() === 'KERAS' ? 'KERAS' : 'LUNAK';
}

function perbaruiInfoPaguSubkegForm() {
    const box = document.getElementById('boxInfoPaguSubkegSpj');
    if (!box) return;
    const subVal = document.getElementById('inputSubkegiatan') ? document.getElementById('inputSubkegiatan').value : '';
    if (!subVal || subVal === '-' || typeof DPA_SIPD === 'undefined') {
        box.classList.add('hidden');
        return;
    }
    const info = DPA_SIPD.getInfoPaguSubkeg(subVal, isEditMode ? editIdTarget : '');
    if (!info.found || info.pagu <= 0) {
        box.classList.add('hidden');
        return;
    }
    const nomBaru = Math.max(0, Math.round(Number(document.getElementById('inputNominal')?.value) || 0));
    const sisaSetelah = info.sisa - nomBaru;
    const over = sisaSetelah < 0;
    const modeKeras = getModeOverpagu() === 'KERAS';

    box.className = 'mt-2 rounded-lg border px-3 py-2 text-[11px] leading-relaxed ' + (over
        ? (modeKeras ? 'bg-red-50 border-red-300 text-red-900' : 'bg-amber-50 border-amber-300 text-amber-950')
        : 'bg-blue-50/80 border-blue-200 text-slate-700');
    box.innerHTML = `<div class="flex flex-wrap items-center justify-between gap-2">
            <span><i class="fa-solid ${over ? 'fa-triangle-exclamation text-red-600' : 'fa-vault text-sipd-blue'} me-1"></i><b>Pagu Sub Kegiatan:</b> <span class="font-mono font-bold">${formatRupiah(info.pagu)}</span></span>
            <span>Terpakai (Cair+Proses): <b class="font-mono">${formatRupiah(info.totalTerpakai)}</b> &middot; Sisa: <b class="font-mono ${info.sisa < 0 ? 'text-red-600' : 'text-emerald-700'}">${formatRupiah(info.sisa)}</b></span>
        </div>`
        + (nomBaru > 0
            ? `<div class="mt-1 pt-1 border-t border-current/15 flex flex-wrap items-center justify-between gap-1">
                <span>Proyeksi Sisa Setelah Pengajuan Ini: <b class="font-mono ${over ? 'text-red-700' : 'text-emerald-700'}">${formatRupiah(sisaSetelah)}</b></span>
                ${over ? `<span class="font-extrabold ${modeKeras ? 'text-red-700' : 'text-amber-800'}">${modeKeras ? '⛔ Diblokir (Mode Kunci Keras Over-Pagu)' : '⚠ Peringatan Lunak: Melebihi Pagu Sub Keg'}</span>` : '<span class="text-emerald-700 font-bold">✓ Dalam batas pagu</span>'}
               </div>`
            : '');
    box.classList.remove('hidden');
}

// Satu BAP hanya boleh diajukan SPJ-nya satu kali (server menegakkan aturan yang sama di aksiSimpanSpjBaru_).
// Baris baru menyimpan kodeBap; baris lama tanpa kodeBap dicocokkan lewat No. Kontrak + Tahap.
function cekBapMenungguJaminan(item) {
    if (!item || String(item.jenisSurat || '') !== 'LS' || !item.kodeBap) return null;
    const k = (window.DATABASE_KONTRAK || []).find(x => String(x.kodeSpj) === String(item.kodeBap));
    if (!k) return null;
    return (!!k.jaminanMenyusul || !String(k.noBap || '').trim() || !String(k.tglBap || '').trim()) ? k : null;
}

function bapSudahDiajukan(k) {
    return (spjData || []).some(x => String(x.jenisSurat) === 'LS' && x.status !== 'DITOLAK' && x.status !== 'DIBATALKAN' && (x.kodeBap
        ? String(x.kodeBap) === String(k.kodeSpj)
        : String(x.npd) === String(k.noKontrak) && String(x.tahap) === String(k.tahapBayar)));
}

function ubahModeSumberLs() {
    const jenis = document.getElementById('inputJenisSurat').value;
    if (jenis !== 'LS') return;
    const selSumber = document.getElementById('inputSumberLs');
    const modeNonBap = selSumber && selSumber.value === 'NON_BAP';
    const boxBap = document.getElementById('box-pilih-bap');
    const inputPilihBap = document.getElementById('inputPilihBap');
    const inputTeks = ['inputNpd', 'inputUraian', 'inputNominal'].map(id => document.getElementById(id));
    const selectAnggaran = ['inputProgram', 'inputKegiatan', 'inputSubkegiatan'].map(id => document.getElementById(id));
    const elCvLs = document.getElementById('inputCv');
    const elTahapLs = document.getElementById('inputTahap');
    const elNom = document.getElementById('inputNominal');

    if (modeNonBap) {
        document.getElementById('label-npd-kontrak').innerText = 'Nomor NPD / Kwitansi / SPK';
        document.getElementById('inputNpd').placeholder = 'Cth: 001/LS/2027 atau No. Kwitansi';
        const lblNom = document.getElementById('label-nominal'); if (lblNom) lblNom.innerText = 'Nominal Bruto LS Tanpa BAP (Maks. Rp 50.000.000)';
        if (elNom) elNom.max = '50000000';
        if (boxBap) boxBap.classList.add('hidden');
        if (inputPilihBap) { inputPilihBap.required = false; inputPilihBap.value = ''; }

        inputTeks.forEach(el => { if (el) { el.readOnly = false; el.classList.remove('bg-slate-100'); if (!isEditMode) el.value = ''; } });
        selectAnggaran.forEach(el => { if (el) { el.style.pointerEvents = 'auto'; el.tabIndex = 0; el.classList.remove('bg-slate-100'); } });
        if (elCvLs) { elCvLs.readOnly = false; elCvLs.required = true; elCvLs.classList.remove('bg-slate-100'); if (!isEditMode) elCvLs.value = ''; }
        if (elTahapLs) {
            elTahapLs.style.pointerEvents = 'none'; elTahapLs.tabIndex = -1; elTahapLs.classList.add('bg-slate-100');
            setSelectValue(elTahapLs, '100%');
        }
        if (!isEditMode) {
            isiDropdownProgram();
            document.getElementById('inputKegiatan').innerHTML = '<option value="" disabled selected>-- Pilih Kegiatan --</option>';
            document.getElementById('inputSubkegiatan').innerHTML = '<option value="" disabled selected>-- Pilih Subkegiatan --</option>';
        }
    } else {
        document.getElementById('label-npd-kontrak').innerText = 'Nomor Kontrak / SPK';
        const lblNom = document.getElementById('label-nominal'); if (lblNom) lblNom.innerText = 'Pembayaran BAP Ini (Rp, termasuk PPN)';
        if (elNom) elNom.removeAttribute('max');
        if (boxBap) boxBap.classList.toggle('hidden', isEditMode);
        inputTeks.forEach(el => { if (el) { el.readOnly = true; el.classList.add('bg-slate-100'); } });
        selectAnggaran.forEach(el => { if (el) { el.style.pointerEvents = 'none'; el.tabIndex = -1; el.classList.add('bg-slate-100'); } });
        if (elCvLs) { elCvLs.readOnly = true; elCvLs.required = false; elCvLs.classList.add('bg-slate-100'); }
        if (elTahapLs) { elTahapLs.style.pointerEvents = 'none'; elTahapLs.tabIndex = -1; elTahapLs.classList.add('bg-slate-100'); }

        if (inputPilihBap) {
            inputPilihBap.required = !isEditMode;
            const daftar = (window.DATABASE_KONTRAK || []).filter(k =>
                String(k.statusBap || 'AKTIF') !== 'DIBATALKAN' &&
                (sesiAktif.role !== 'PPTK' || String(k.pptk).trim() === String(sesiAktif.namaLengkap).trim()) &&
                (isEditMode || !bapSudahDiajukan(k)));
            let html = daftar.length
                ? '<option value="" disabled selected>-- Pilih Kontrak BAP Anda --</option>'
                : '<option value="" disabled selected>-- Belum ada BAP yang siap diajukan (atau pilih LS Tanpa BAP bila ≤ 50 Jt) --</option>';
            daftar.forEach(k => {
                html += `<option value="${escapeHtml(k.kodeSpj)}">${escapeHtml(k.noKontrak)} - ${escapeHtml(k.pelaksana)} (${escapeHtml(k.tahapBayar)}) - Rp ${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 }).format(Math.round(Number(k.pembayaranBapIni) || 0))}</option>`;
            });
            inputPilihBap.innerHTML = html;
        }
    }
}

function ubahLabelNpdKontrak() {
    const jenis = document.getElementById('inputJenisSurat').value;
    const boxOpsiLs = document.getElementById('box-opsi-ls');
    const selSumber = document.getElementById('inputSumberLs');
    const selJalur = document.getElementById('inputJalurLs');
    const boxBap = document.getElementById('box-pilih-bap');
    const inputPilihBap = document.getElementById('inputPilihBap');
    const inputTeks = ['inputNpd', 'inputUraian', 'inputNominal'].map(id => document.getElementById(id));
    const selectAnggaran = ['inputProgram', 'inputKegiatan', 'inputSubkegiatan'].map(id => document.getElementById(id));
    const elNom = document.getElementById('inputNominal');

    if (jenis === 'LS') {
        if (boxOpsiLs) boxOpsiLs.classList.remove('hidden');
        if (selSumber && !isEditMode) {
            selSumber.disabled = false;
            if (!selSumber.value) selSumber.value = 'BAP';
        }
        if (selJalur && !isEditMode && !selJalur.value) selJalur.value = 'PIHAK_KETIGA';
        document.getElementById('box-cv').classList.remove('hidden');
        document.getElementById('box-tahap').classList.remove('hidden');
        ubahModeSumberLs();
    } else {
        if (boxOpsiLs) boxOpsiLs.classList.add('hidden');
        if (elNom) elNom.removeAttribute('max');
        document.getElementById('label-npd-kontrak').innerText = 'Nomor NPD';
        const lblNom2 = document.getElementById('label-nominal'); if (lblNom2) lblNom2.innerText = 'Nominal Bruto (Rp)';
        document.getElementById('inputNpd').placeholder = 'Cth: 001/NPD/2027';
        document.getElementById('box-cv').classList.add('hidden');
        document.getElementById('box-tahap').classList.add('hidden');

        if (boxBap) boxBap.classList.add('hidden');
        if (inputPilihBap) inputPilihBap.required = false;
        inputTeks.forEach(el => { if (el) { el.readOnly = false; el.classList.remove('bg-slate-100'); el.value = ""; } });
        selectAnggaran.forEach(el => { if (el) { el.style.pointerEvents = 'auto'; el.tabIndex = 0; el.classList.remove('bg-slate-100'); } });
        const elCvGu = document.getElementById('inputCv'), elTahapGu = document.getElementById('inputTahap');
        if (elCvGu) { elCvGu.readOnly = false; elCvGu.required = false; elCvGu.classList.remove('bg-slate-100'); }
        if (elTahapGu) { elTahapGu.style.pointerEvents = 'auto'; elTahapGu.tabIndex = 0; elTahapGu.classList.remove('bg-slate-100'); }

        isiDropdownProgram();
        document.getElementById('inputKegiatan').innerHTML = '<option value="" disabled selected>-- Pilih Kegiatan --</option>';
        document.getElementById('inputSubkegiatan').innerHTML = '<option value="" disabled selected>-- Pilih Subkegiatan --</option>';
    }
}

function autoFillDariBap() {
    const idBap = document.getElementById('inputPilihBap').value;
    const dataBap = (window.DATABASE_KONTRAK || []).find(k => String(k.kodeSpj) === String(idBap));
    if (!dataBap) return;

    document.getElementById('inputNpd').value = dataBap.noKontrak || '';
    document.getElementById('inputUraian').value = dataBap.uraian || '';
    // Nominal SPJ = PEMBAYARAN BAP INI (bruto dikurangi retensi & pengembalian UM), sama dengan yang disimpan server
    document.getElementById('inputNominal').value = dataBap.pembayaranBapIni || '';
    document.getElementById('inputCv').value = dataBap.pelaksana || '';
    setSelectValue(document.getElementById('inputTahap'), dataBap.tahapBayar);

    // Program tidak disimpan di DB_KONTRAK_LS pada data lama -> cari dari tabel referensi
    let program = dataBap.program || '';
    if (!program) {
        for (const prog in referensiData) {
            const subs = referensiData[prog][dataBap.kegiatan];
            if (subs && subs.indexOf(dataBap.subKegiatan) !== -1) { program = prog; break; }
        }
    }
    if (!program) {
        for (const prog in referensiData) { if (referensiData[prog][dataBap.kegiatan]) { program = prog; break; } }
    }

    const satuOpsi = (id, val) => { document.getElementById(id).innerHTML = `<option value="${escapeHtml(val)}" selected>${escapeHtml(val)}</option>`; };
    satuOpsi('inputProgram', program || '-');
    satuOpsi('inputKegiatan', dataBap.kegiatan || '-');
    satuOpsi('inputSubkegiatan', dataBap.subKegiatan || '-');
    perbaruiInfoPaguSubkegForm();
}

function npdPunyaBulanTahun(npd) {
    const parts = String(npd || '').split('/').map(x => x.trim()).filter(Boolean);
    if (parts.length < 2) return false;
    const th = parts[parts.length - 1], bl = parts[parts.length - 2];
    return /^\d{4}$/.test(th) && /^\d{1,2}$/.test(bl) && Number(bl) >= 1 && Number(bl) <= 12;
}

async function kirimPengajuanSpjBaru(e) {
    e.preventDefault();
    const cekEm = validasiDaftarEmail(document.getElementById('inputEmail').value, 5);
    if (!cekEm.ok) { showToast(cekEm.pesan, 'error'); return; }
    document.getElementById('inputEmail').value = cekEm.teks;

    const jenisSubmit = document.getElementById('inputJenisSurat').value;
    const sumberLsVal = document.getElementById('inputSumberLs') ? document.getElementById('inputSumberLs').value : 'BAP';
    const jalurLsVal = document.getElementById('inputJalurLs') ? document.getElementById('inputJalurLs').value : 'PIHAK_KETIGA';
    const npdVal = (document.getElementById('inputNpd').value || '').trim();
    const nomNum = Math.round(Number(document.getElementById('inputNominal').value) || 0);
    const batasLsBap = getBatasLsTanpaBap();
    if (jenisSubmit === 'LS' && sumberLsVal === 'NON_BAP') {
        if (nomNum <= 0 || nomNum > batasLsBap) {
            showToast(`Nominal pengajuan LS Tanpa BAP harus antara Rp 1 sampai ${formatRupiah(batasLsBap)}. Untuk di atas batas tersebut wajib menggunakan BAP LS.`, 'warning');
            return;
        }
        if (!(document.getElementById('inputCv').value || '').trim()) {
            showToast('Nama Penyedia / Penerima wajib diisi untuk LS Tanpa BAP.', 'warning');
            return;
        }
    }
    if (jenisSubmit === 'GU' && !npdPunyaBulanTahun(npdVal)) {
        const taAktif = String((typeof CONFIG !== 'undefined' && CONFIG.TAHUN_ANGGARAN) || '2027');
        const okFormat = await tanyaKonfirmasi({
            judul: 'Cek Format Nomor NPD',
            pesan: `Nomor NPD "${npdVal}" belum memuat format /bulan/tahun di bagian belakang (contoh: 001/P2/4/${taAktif}).`,
            catatan: 'Sistem membaca bulan pada Nomor NPD untuk mengelompokkan realisasi Triwulan I–IV. Bila tanpa bulan, triwulan akan dihitung dari tanggal pengajuan. Tetap lanjutkan?',
            labelYa: 'Ya, Tetap Simpan',
            labelBatal: 'Perbaiki NPD',
            tipe: 'warning'
        });
        if (!okFormat) {
            const elNpd = document.getElementById('inputNpd');
            if (elNpd) elNpd.focus();
            return;
        }
    }

    // Cek Sisa Pagu Sub Kegiatan (Mode KERAS vs LUNAK sesuai Pengaturan Sisdur)
    const subCekVal = document.getElementById('inputSubkegiatan') ? document.getElementById('inputSubkegiatan').value : '';
    if (subCekVal && typeof DPA_SIPD !== 'undefined') {
        const infoP = DPA_SIPD.getInfoPaguSubkeg(subCekVal, isEditMode ? editIdTarget : '');
        if (infoP.found && infoP.pagu > 0 && (infoP.sisa - nomNum) < 0) {
            const sisaSetelah = infoP.sisa - nomNum;
            if (getModeOverpagu() === 'KERAS') {
                showToast(`Pengajuan diblokir (Mode Kunci Keras): nominal ${formatRupiah(nomNum)} melebihi sisa pagu Sub Kegiatan (${formatRupiah(infoP.sisa)}).`, 'error', 5500);
                return;
            }
            const okOver = await tanyaKonfirmasi({
                judul: 'Peringatan Over-Pagu Sub Kegiatan',
                pesan: `Pengajuan ini menyebabkan sisa Pagu Sub Kegiatan menjadi negatif (${formatRupiah(sisaSetelah)}).`,
                detailList: [
                    ['Sub Kegiatan', infoP.subKegiatan],
                    ['Pagu Sub Kegiatan', formatRupiah(infoP.pagu)],
                    ['Terpakai Sebelumnya', formatRupiah(infoP.totalTerpakai)],
                    ['Nominal Pengajuan Ini', formatRupiah(nomNum)]
                ],
                catatan: 'Mode saat ini adalah Peringatan Lunak (Sisdur TA 2027). Pengajuan tetap dapat dilanjutkan dan tanda Over-Pagu akan tampil di layar Verifikator.',
                labelYa: 'Ya, Tetap Simpan',
                tipe: 'warning'
            });
            if (!okOver) return;
        }
    }

    const btn = document.getElementById('btnSubmitNew'); btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i> Menyimpan...'; btn.disabled = true;
    
    const rawDate = document.getElementById('inputTanggal').value; 
    let generatedId = "";
    if (!isEditMode) {
        const now = new Date();
        generatedId = `SPJ-${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`; 
    }
    const idSistem = isEditMode ? editIdTarget : generatedId; 
    const actionType = isEditMode ? 'update_data_teks' : 'create';

    const inputCv = document.getElementById('inputCv');
    const inputTahap = document.getElementById('inputTahap');

    const payload = {
        action: actionType, id: idSistem, createdAt: rawDate,
        kodeBap: (jenisSubmit === 'LS' && sumberLsVal === 'BAP' && document.getElementById('inputPilihBap')) ? document.getElementById('inputPilihBap').value : '',
        jalurLs: (jenisSubmit === 'LS') ? jalurLsVal : 'PIHAK_KETIGA',
        jenisSurat: document.getElementById('inputJenisSurat').value, pptk: document.getElementById('inputPptk').value, emailPptk: document.getElementById('inputEmail').value, 
        unitKerja: document.getElementById('inputUnitKerja').value, npd: document.getElementById('inputNpd').value, 
        program: document.getElementById('inputProgram').value, kegiatan: document.getElementById('inputKegiatan').value, 
        subKegiatan: document.getElementById('inputSubkegiatan').value, nominal: document.getElementById('inputNominal').value, 
        uraian: document.getElementById('inputUraian').value, wa: document.getElementById('inputWa').value,
        namaCv: (document.getElementById('inputJenisSurat').value === 'LS' && inputCv) ? inputCv.value : "",
        tahap: (document.getElementById('inputJenisSurat').value === 'LS' && inputTahap) ? inputTahap.value : "",
        status: 'BELUM_DIPROSES'
    };

    apiPost(payload)
        .then(res => {
            if(res.status === 'success') {
                document.getElementById('formNewSpj').classList.add('hidden'); 
                tarikDataDariServer(true); 
                
                // ... [LANJUTAN KODE DIV SUKSES SEPERTI SEMULA] ... 

                if (isEditMode) {
                    const infoRevTeks = (res.statusBaru === 'SUDAH_REVISI')
                        ? `<p class="text-xs text-sky-700 bg-sky-50 border border-sky-200 rounded-lg px-3 py-2 max-w-md mx-auto">Status pengajuan otomatis diperbarui ke <b>SUDAH_REVISI</b> dan pemberitahuan telah dikirim ke Tim Verifikator.</p>`
                        : '';
                    const divSukses = document.createElement('div'); divSukses.id = "pesanSuksesDiv"; divSukses.className = "text-center py-6 space-y-4";
                    divSukses.innerHTML = `<div class="text-5xl text-emerald-500 mb-2"><i class="fa-solid fa-circle-check"></i></div><h3 class="text-lg font-bold text-slate-800">Perbaikan Data Berhasil!</h3>${infoRevTeks}<button onclick="closeModal('modalNewSpj');" class="mt-4 px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-bold shadow-md">Tutup</button>`;
                    document.getElementById('formNewSpj').parentElement.appendChild(divSukses);
                } else {

                    const divSukses = document.createElement('div'); divSukses.id = "pesanSuksesDiv"; divSukses.className = "text-center py-4 space-y-4";
                    
                    if (payload.jenisSurat === 'LS') {
                        const jumlahLSSaatIni = spjData.filter(item => String(item.jenisSurat) === 'LS').length;
                        const noUrut = res.noAntreanLs || ('LS-' + String(jumlahLSSaatIni + 1).padStart(4, '0'));
                        const safeNpd = payload.npd.replace(/'/g, "\\'").replace(/"/g, "&quot;");
                        
                        divSukses.innerHTML = `
                            <div class="text-4xl text-purple-500 mb-2"><i class="fa-solid fa-file-invoice"></i></div><h3 class="text-lg font-bold text-slate-800">Pengajuan LS Berhasil Disimpan!</h3>
                            <div class="bg-purple-50 border border-purple-200 p-4 rounded-lg my-4 text-center mx-auto max-w-sm"><p class="text-xs text-purple-600 font-bold mb-1">NOMOR URUT / ANTREAN LS ANDA</p><h2 class="text-3xl font-black text-purple-800 tracking-widest">${noUrut}</h2></div>
                            ${panelUploadHtml(res.id || idSistem, 'LS')}
                            <button onclick="cetakNomorUrut('${noUrut}', '${safeNpd}', '${payload.createdAt}')" class="text-xs text-slate-500 hover:text-slate-800 underline font-bold transition-colors"><i class="fa-solid fa-print"></i> Unduh / Cetak Bukti Antrean LS</button>
                        `;
                    } else {
                        divSukses.innerHTML = `
                            <div class="text-5xl text-emerald-500 mb-2"><i class="fa-solid fa-circle-check"></i></div><h3 class="text-lg font-bold text-slate-800">Data Pengajuan Berhasil Disimpan!</h3>
                            ${panelUploadHtml(res.id || idSistem, 'GU')}`;
                    }
                    document.getElementById('formNewSpj').parentElement.appendChild(divSukses);
                }
            } else { showToast("GAGAL MENYIMPAN!\n" + (res.message || res.pesan || JSON.stringify(res)), 'error'); }
        })
        .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast("KONEKSI TERPUTUS!\nError: " + err.message, 'error'); })
        .finally(() => { 
            btn.innerHTML = 'Lanjut ke Form Upload <i class="fa-solid fa-arrow-right"></i>'; 
            btn.disabled = false; 
        });
}

function cetakNomorUrut(noUrut, npd, tglUpload) {
    const printWindow = window.open('', '_blank', 'width=550,height=750');
    const itemCardHtml = `
        <div class="antrean-card">
            <div class="header-row"><span class="title">TANDA TERIMA ANTREAN LS</span><span class="sub">BUKTI ADMINISTRASI</span></div>
            <div class="section-title">NOMOR ANTREAN</div>
            <div class="number-box">${noUrut}</div>
            <div class="content-wrapper">
                <div class="info-side">
                    <div class="info-group"><div class="section-title">NOMOR KONTRAK</div><div class="info-val">${escapeHtml(npd)}</div></div>
                    <div class="info-group"><div class="section-title">TANGGAL UPLOAD</div><div class="info-val">${escapeHtml(tglUpload)}</div></div>
                </div>
                <div class="sign-side">
                    <table class="para-table">
                        <thead><tr><th colspan="2">DISETUJUI</th></tr><tr><th width="40%">TANGGAL</th><th width="60%">PARAF</th></tr></thead>
                        <tbody><tr><td height="55"></td><td></td></tr></tbody>
                    </table>
                </div>
            </div>
        </div>
    `;

    printWindow.document.write(`
        <html><head><title>Bukti Antrean LS</title>
        <style>
            @media print { @page { margin: 15mm; } body { -webkit-print-color-adjust: exact; } .antrean-card { page-break-inside: avoid; } }
            body { font-family: 'Segoe UI', Arial, sans-serif; color: #000; padding: 10px; margin: 0; background: #fff; }
            .antrean-card { border: 2px solid #000; padding: 18px; margin-bottom: 20px; background: #fff; }
            .header-row { display: flex; justify-content: space-between; align-items: baseline; border-b: 2px solid #000; padding-bottom: 6px; margin-bottom: 12px; }
            .title { font-size: 15px; font-weight: 900; letter-spacing: 0.5px; } .sub { font-size: 11px; font-weight: bold; text-transform: uppercase; color: #333; }
            .section-title { font-size: 10px; font-weight: 800; text-transform: uppercase; margin-bottom: 3px; color: #222; }
            .number-box { font-size: 42px; font-weight: 900; text-align: center; border: 2px solid #000; padding: 8px; margin-bottom: 14px; letter-spacing: 2px; }
            .content-wrapper { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 15px; }
            .info-side { flex: 1; padding-right: 20px; } .info-group { margin-bottom: 12px; } .info-val { font-size: 13px; font-weight: bold; word-break: break-word; }
            .sign-side { width: 220px; } .para-table { width: 100%; border-collapse: collapse; }
            .para-table th, .para-table td { border: 1px solid #000; padding: 6px; text-align: center; } .para-table th { font-size: 11px; font-weight: 800; background: #fff; }
            .cut-line { text-align: center; border-bottom: 2px dashed #000; line-height: 0.1em; margin: 30px 0 35px 0; font-size: 11px; font-weight: bold; text-transform: uppercase; } .cut-line span { background: #fff; padding: 0 15px; }
        </style></head><body>
            ${itemCardHtml}
            <div class="cut-line"><span>✂ POTONG DI SINI ✂</span></div>
            ${itemCardHtml}
            <script>setTimeout(function(){ window.print(); }, 400);<\/script>
        </body></html>
    `);
    printWindow.document.close();
}

function getFilteredSpjData() {
    let data = [...spjData];
    if (sesiAktif.role === 'PPTK' && filterPemilikSpj === 'MINE') {
        data = data.filter(item => isPemilikSpj(item));
    }
    if (filterJenis !== 'ALL') {
        data = data.filter(item => String(item.jenisSurat || 'GU') === filterJenis);
    }
    if (filterStatus === 'DISETUJUI_GU') {
        data = data.filter(item => (String(item.jenisSurat || 'GU') === 'GU' && item.status === 'DISETUJUI') || (String(item.jenisSurat) === 'LS' && String(item.jalurLs || '') === 'BENDAHARA' && item.status === 'CAIR_SP2D'));
    } else if (filterStatus === 'PERLU_VERIFIKASI') {
        data = data.filter(item => item.status === 'BELUM_DIPROSES' || item.status === 'SUDAH_REVISI');
    } else if (filterStatus && filterStatus !== 'ALL') {
        data = data.filter(item => String(item.status || '') === filterStatus);
    }
    if (searchQuery) {
        data = data.filter(item => {
            const textToSearch = `${item.npd} ${item.kegiatan} ${item.pptk} ${item.uraian} ${item.namaCv} ${item.tahap}`.toLowerCase();
            return textToSearch.includes(searchQuery);
        });
    }
    data.sort((a, b) => {
        let valA = Number(a.nominal) || 0;
        let valB = Number(b.nominal) || 0;
        let dateA = new Date(a.createdAt);
        let dateB = new Date(b.createdAt);
        if (sortType === 'NOMINAL_DESC') return valB - valA;
        if (sortType === 'NOMINAL_ASC') return valA - valB;
        if (sortType === 'TGL_ASC') return dateA - dateB;
        return dateB - dateA;
    });
    return data;
}

function saringDariDashboard(st) {
    filterStatus = st || 'ALL';
    const sel = document.getElementById('selectStatusSpj');
    if (sel) sel.value = (filterStatus === 'DISETUJUI_GU') ? 'DISETUJUI' : filterStatus;
    currentPage = 1;
    renderTabelSpj();
    const sec = document.getElementById('sectionTabelSpj');
    if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function resetFilterSpj() {
    searchQuery = '';
    filterStatus = 'ALL';
    filterPemilikSpj = 'ALL';
    sortType = 'TGL_DESC';
    const setV = (id, v) => { const el = document.getElementById(id); if (el) el.value = v; };
    setV('inputSearchSpj', '');
    setV('selectStatusSpj', 'ALL');
    setV('filterPemilikSpj', 'ALL');
    setV('selectSortSpj', 'TGL_DESC');
    currentPage = 1;
    renderTabelSpj();
}

// Hitung usia berkas (hari) sejak aktivitas terakhir pada riwayatLog (fallback: tanggal pengajuan createdAt)
function hitungUsiaBerkasHari(item) {
    if (!item) return 0;
    let tglRef = null;
    const logRaw = String(item.riwayatLog || '');
    const mLog = logRaw.match(/\[(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?\]/);
    if (mLog) {
        tglRef = new Date(Number(mLog[3]), Number(mLog[2]) - 1, Number(mLog[1]), Number(mLog[4] || 0), Number(mLog[5] || 0));
    } else if (item.createdAt) {
        const s = String(item.createdAt).split('T')[0];
        const mIso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (mIso) tglRef = new Date(Number(mIso[1]), Number(mIso[2]) - 1, Number(mIso[3]));
    }
    if (!tglRef || isNaN(tglRef.getTime())) return 0;
    return Math.max(0, Math.floor((Date.now() - tglRef.getTime()) / 86400000));
}

function badgeSlaHtml(item, selaluTampil = false) {
    const st = String(item.status || '');
    if (st !== 'BELUM_DIPROSES' && st !== 'SUDAH_REVISI' && st !== 'REVISI') return '';
    const hari = hitungUsiaBerkasHari(item);
    if (hari > 7) {
        return `<span title="Mengendap ${hari} hari sejak aktivitas terakhir" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-red-100 text-red-700 border border-red-300 text-[9px] font-bold"><i class="fa-regular fa-clock"></i>${hari} hr</span>`;
    }
    if (hari > 3) {
        return `<span title="Mengendap ${hari} hari sejak aktivitas terakhir" class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300 text-[9px] font-bold"><i class="fa-regular fa-clock"></i>${hari} hr</span>`;
    }
    if (selaluTampil) {
        return `<span class="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 border border-slate-200 text-[9px] font-semibold">${hari === 0 ? 'Hari ini' : hari + ' hr'}</span>`;
    }
    return '';
}

function renderPrioritasDashboard() {
    const wadah = document.getElementById('listBerkasPrioritas');
    if (!wadah) return;
    const rolePrio = sesiAktif.role;
    const mapRekapSpm = {};
    if (rolePrio === 'BENDAHARA' && Array.isArray(window.DATABASE_REKAP_LS)) {
        window.DATABASE_REKAP_LS.forEach(r => { mapRekapSpm[String(r.noKontrak || '').trim()] = r; });
    }
    const belumAdaSpmLs = (item) => {
        const nk = String(item.npd || '').trim();
        const rk = mapRekapSpm[nk];
        const tahap = String(item.tahap || '');
        const isUm = (tahap === 'UM' || tahap === 'UM JASA');
        return isUm ? (!rk || !rk.spmUm) : (!rk || !rk.spmTermin);
    };

    const kandidat = (spjData || []).filter(item => {
        const jns = String(item.jenisSurat || 'GU').trim();
        if (rolePrio === 'PPTK') {
            if (filterPemilikSpj === 'MINE' && !isPemilikSpj(item)) return false;
            return item.status === 'BELUM_DIPROSES' || item.status === 'SUDAH_REVISI' || item.status === 'REVISI' || (jns === 'GU' && item.status === 'DISETUJUI');
        }
        if (rolePrio === 'VERIFIKATOR') {
            return item.status === 'BELUM_DIPROSES' || item.status === 'SUDAH_REVISI' || item.status === 'REVISI';
        }
        if (rolePrio === 'BENDAHARA') {
            return (jns === 'GU' && item.status === 'DISETUJUI')
                || (jns === 'LS' && String(item.jalurLs || '') === 'BENDAHARA' && item.status === 'CAIR_SP2D')
                || (jns === 'LS' && (item.status === 'DISETUJUI' || item.status === 'PROSES_SPM'));
        }
        return item.status === 'BELUM_DIPROSES' || item.status === 'SUDAH_REVISI' || item.status === 'REVISI' || (jns === 'GU' && item.status === 'DISETUJUI');
    }).map(item => ({ item, hari: hitungUsiaBerkasHari(item) }));

    kandidat.sort((a, b) => b.hari - a.hari);

    const lewatSla = kandidat.filter(k => (k.item.status === 'BELUM_DIPROSES' || k.item.status === 'SUDAH_REVISI' || k.item.status === 'REVISI') && k.hari > 3).length;
    const badgeWarn = document.getElementById('badgeSlaWarning');
    if (badgeWarn) {
        if (lewatSla > 0) {
            badgeWarn.classList.remove('hidden');
            badgeWarn.textContent = `${lewatSla} berkas > 3 hari`;
        } else {
            badgeWarn.classList.add('hidden');
        }
    }

    if (kandidat.length === 0) {
        const msgKosong = rolePrio === 'BENDAHARA'
            ? 'Tidak ada antrean Siap PB atau LS belum SPM!'
            : (rolePrio === 'VERIFIKATOR' ? 'Tidak ada antrean verifikasi saat ini!' : 'Semua berkas sudah tertangani!');
        wadah.innerHTML = `<div class="text-center py-6 text-slate-400 text-xs"><i class="fa-solid fa-circle-check text-emerald-500 text-xl mb-1.5 block"></i>${msgKosong}</div>`;
        return;
    }

    wadah.innerHTML = kandidat.slice(0, 5).map(({ item, hari }) => {
        const jns = String(item.jenisSurat || 'GU').trim();
        const jnsCls = jns === 'LS' ? 'bg-purple-100 text-purple-700' : 'bg-indigo-100 text-indigo-700';
        const stLabel = item.status === 'BELUM_DIPROSES' ? 'Menunggu'
            : (item.status === 'SUDAH_REVISI' ? 'Sudah Revisi'
            : (item.status === 'REVISI' ? 'Perlu Revisi'
            : (item.status === 'PROSES_SPM' ? 'Proses SPM'
            : (item.status === 'CAIR_SP2D' ? 'Siap PB (LS)'
            : (jns === 'LS' ? 'Siap SPM' : 'Siap PB')))));
        const stCls = item.status === 'REVISI' ? 'text-amber-700'
            : (item.status === 'SUDAH_REVISI' ? 'text-sky-700'
            : (item.status === 'PROSES_SPM' ? 'text-teal-700'
            : (item.status === 'CAIR_SP2D' ? 'text-purple-700'
            : (item.status === 'DISETUJUI' ? (jns === 'LS' ? 'text-teal-700' : 'text-emerald-700') : 'text-slate-600'))));
        const sla = badgeSlaHtml(item, true) || `<span class="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[9px] font-semibold">${hari === 0 ? 'Hari ini' : hari + ' hr'}</span>`;
        return `<button type="button" onclick="bukaModalVerifikasi('${escapeHtml(item.id)}')" class="w-full text-left p-2 rounded-lg border border-slate-100 hover:border-slate-300 hover:bg-slate-50 transition-all flex items-center justify-between gap-2">
            <div class="min-w-0 flex-1">
                <div class="flex items-center gap-1.5">
                    <span class="px-1.5 py-0.5 rounded font-bold text-[9px] ${jnsCls}">${jns}</span>
                    <span class="text-[11px] font-bold text-slate-800 truncate">${escapeHtml(item.npd || '-')}</span>
                </div>
                <div class="text-[10px] text-slate-500 truncate mt-0.5">${escapeHtml(item.pptk || '-')} &middot; <span class="font-semibold ${stCls}">${stLabel}</span> &middot; <span class="font-mono">${formatRupiah(item.nominal)}</span></div>
            </div>
            <div class="shrink-0">${sla}</div>
        </button>`;
    }).join('');
}

function setFilterStatus(st) {
    filterStatus = (filterStatus === st && st !== 'ALL') ? 'ALL' : (st || 'ALL');
    const sel = document.getElementById('selectStatusSpj');
    if (sel) sel.value = (filterStatus === 'DISETUJUI_GU') ? 'DISETUJUI' : filterStatus;
    currentPage = 1;
    renderTabelSpj();
}

function gantiPageSize() { rowsPerPage = parseInt(document.getElementById('selectPageSize').value); currentPage = 1; renderTabelSpj(); }
function gantiHalaman(arah) {
    const totalPages = Math.ceil(getFilteredSpjData().length / rowsPerPage) || 1;
    currentPage += arah;
    if (currentPage < 1) currentPage = 1;
    if (currentPage > totalPages) currentPage = totalPages;
    renderTabelSpj();
}

function terapkanFilterDanSort() {
    searchQuery = document.getElementById('inputSearchSpj') ? document.getElementById('inputSearchSpj').value.toLowerCase() : '';
    sortType = document.getElementById('selectSortSpj') ? document.getElementById('selectSortSpj').value : 'TGL_DESC';
    const selSt = document.getElementById('selectStatusSpj');
    if (selSt) filterStatus = selSt.value || 'ALL';
    const selPem = document.getElementById('filterPemilikSpj');
    if (selPem) filterPemilikSpj = selPem.value || 'ALL';
    currentPage = 1;
    renderTabelSpj();
}

function exportSpjExcel() {
    const data = getFilteredSpjData();
    if (!data.length) { showToast('Tidak ada data SPJ untuk diekspor.', 'warning'); return; }
    const ta = String(CONFIG.TAHUN_ANGGARAN || '2027');
    const head = ['No', 'Tanggal', 'Jenis', 'Jalur LS', 'No. NPD / Kontrak', 'PPTK', 'Unit Kerja', 'Program', 'Kegiatan', 'Sub Kegiatan', 'Penyedia / CV', 'Tahap', 'Uraian', 'Nominal (Rp)', 'Status', 'No. SPM', 'Tgl SPM', 'No. SP2D', 'Tgl SP2D', 'No. PB', 'Tanggal PB'];
    const rows = data.map((x, i) => [
        i + 1, formatTanggalIndo(x.createdAt), x.jenisSurat || 'GU',
        x.jenisSurat === 'LS' ? (x.jalurLs === 'BENDAHARA' ? 'LS Bendahara' : 'LS Pihak Ketiga') : '-',
        x.npd || '-', x.pptk || '-', x.unitKerja || '-',
        x.program || '-', x.kegiatan || '-', x.subKegiatan || '-', x.namaCv || '-', x.tahap || '-', x.uraian || '-',
        Number(x.nominal) || 0, x.status || '-',
        x.noSpm || '-', x.tglSpm ? formatTanggalIndo(String(x.tglSpm)) : '-',
        x.noSp2d || '-', x.tglSp2d ? formatTanggalIndo(String(x.tglSp2d)) : '-',
        x.noPb || '-', x.tglPb ? formatTanggalIndo(String(x.tglPb)) : '-'
    ]);
    const namaFile = `DATA_SPJ_${filterJenis}_${ta}`;
    if (typeof XLSX !== 'undefined') {
        const ws = XLSX.utils.aoa_to_sheet([head, ...rows]);
        const wb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(wb, ws, 'SPJ_' + filterJenis);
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

function renderTabelSpj() {
    const tbody = document.getElementById('spjTableBody'); tbody.innerHTML = '';

    // --- HITUNG STATISTIK BERKAS GU, LS, & ACTIONABLE COUNTERS ---
    let guTotal = 0, guNominal = 0, guMenunggu = 0, guRevisi = 0, guSiapPb = 0, guSelesaiPb = 0, guDitolak = 0;
    let lsTotal = 0, lsNominal = 0, lsMenunggu = 0, lsRevisi = 0, lsProsesSpm = 0, lsCair = 0, lsNominalCair = 0, lsDitolak = 0, lsSiapPb = 0;

    spjData.forEach(item => {
        if (sesiAktif.role === 'PPTK' && filterPemilikSpj === 'MINE' && !isPemilikSpj(item)) return;
        const jns = String(item.jenisSurat || 'GU').trim();
        const nom = Number(item.nominal) || 0;
        const st = String(item.status || '');
        if (jns === 'LS') {
            lsTotal++;
            if (st !== 'DITOLAK' && st !== 'DIBATALKAN') lsNominal += nom;
            if (st === 'BELUM_DIPROSES' || st === 'SUDAH_REVISI') lsMenunggu++;
            else if (st === 'REVISI') lsRevisi++;
            else if (st === 'DISETUJUI' || st === 'PROSES_SPM') lsProsesSpm++;
            else if (st === 'CAIR_SP2D' || st === 'SUDAH DIPINDAHBUKUKAN') {
                lsCair++; lsNominalCair += nom;
                if (st === 'CAIR_SP2D' && String(item.jalurLs || '') === 'BENDAHARA') lsSiapPb++;
            }
            else if (st === 'DITOLAK') lsDitolak++;
        } else {
            guTotal++;
            if (st !== 'DITOLAK' && st !== 'DIBATALKAN') guNominal += nom;
            if (st === 'BELUM_DIPROSES' || st === 'SUDAH_REVISI') guMenunggu++;
            else if (st === 'REVISI') guRevisi++;
            else if (st === 'DISETUJUI') guSiapPb++;
            else if (st === 'SUDAH DIPINDAHBUKUKAN') guSelesaiPb++;
            else if (st === 'DITOLAK') guDitolak++;
        }
    });

    const setT = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };

    setT('totalBerkasGu', String(guTotal));
    setT('totalNominalGu', formatRupiah(guNominal));
    setT('subBerkasGu', `Selesai PB: ${guSelesaiPb} · Siap PB: ${guSiapPb} · Proses: ${guMenunggu + guRevisi}`);

    setT('totalBerkasLs', String(lsTotal));
    setT('totalNominalLs', formatRupiah(lsNominal));
    setT('subBerkasLs', `Cair SP2D: ${lsCair} · SPM/Setuju: ${lsProsesSpm} · Verif: ${lsMenunggu + lsRevisi}${lsDitolak ? ' · Ditolak: ' + lsDitolak : ''}`);
    setT('subBerkasSemua', `Total ${guTotal + lsTotal} berkas`);

    // Dashboard Semua: Actionable Counters (Tunggu Transfer PB = GU Disetujui + LS Bendahara Cair SP2D)
    setT('countMenunggu', String(guMenunggu + lsMenunggu));
    setT('countRevisi', String(guRevisi + lsRevisi));
    setT('countSiapPb', String(guSiapPb + lsSiapPb));

    // Panel Khusus GU
    setT('guCountTotal', String(guTotal));
    setT('guNominalTotal', formatRupiah(guNominal));
    setT('guSubSelesaiPb', `Selesai PB: ${guSelesaiPb}`);
    setT('guCountMenunggu', String(guMenunggu));
    setT('guCountRevisi', String(guRevisi));
    setT('guCountSiapPb', String(guSiapPb));

    // Panel Khusus LS (berakhir di Disetujui)
    setT('lsCountTotal', String(lsTotal));
    setT('lsNominalTotal', formatRupiah(lsNominal));
    setT('lsCountMenunggu', String(lsMenunggu));
    setT('lsCountRevisi', String(lsRevisi));
    setT('lsCountDisetujui', String(lsCair));
    setT('lsNominalDisetujui', formatRupiah(lsNominalCair));

    // Perbarui daftar prioritas & grafik status untuk PPTK
    renderPrioritasDashboard();
    if (sesiAktif.role === 'PPTK' && typeof renderGrafikDashboard === 'function') renderGrafikDashboard();

    // Tampilkan tombol Reset Filter bila ada filter / pencarian aktif
    const adaFilter = !!(searchQuery || (filterStatus && filterStatus !== 'ALL') || (sesiAktif.role === 'PPTK' && filterPemilikSpj !== 'ALL'));
    const btnReset = document.getElementById('btnResetFilterSpj');
    if (btnReset) { btnReset.classList.toggle('hidden', !adaFilter); btnReset.classList.toggle('inline-flex', adaFilter); }

    const filteredData = getFilteredSpjData();
    const totalData = filteredData.length; const totalPages = Math.ceil(totalData / rowsPerPage) || 1;
    const startIndex = (currentPage - 1) * rowsPerPage; const endIndex = Math.min(startIndex + rowsPerPage, totalData);
    const infoEl = document.getElementById('infoHalaman'); const btnPrev = document.getElementById('btnPrevPage'); const btnNext = document.getElementById('btnNextPage');
    if (infoEl) infoEl.innerText = `Hal ${currentPage} dari ${totalPages}`;
    const infoTot = document.getElementById('infoTotalDataSpj');
    if (infoTot) infoTot.innerText = totalData ? `(${startIndex + 1}–${endIndex} dari ${totalData} data)` : '(0 data)';
    if (btnPrev) btnPrev.disabled = currentPage === 1; if (btnNext) btnNext.disabled = currentPage === totalPages || totalPages === 0;
    const dataHalamanIni = filteredData.slice(startIndex, endIndex);

    const colSpanNum = (filterJenis === 'GU') ? 8 : 9;
    if (dataHalamanIni.length === 0) {
        tbody.innerHTML = `<tr><td colspan="${colSpanNum}" class="text-center py-10 text-slate-500 font-medium">
            <div>${adaFilter ? 'Tidak ada data SPJ yang cocok dengan filter atau pencarian saat ini.' : 'Belum ada data SPJ untuk ditampilkan.'}</div>
            ${adaFilter ? '<button type="button" onclick="resetFilterSpj()" class="mt-2.5 px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 rounded text-xs font-bold"><i class="fa-solid fa-rotate-left me-1"></i>Reset Filter</button>' : ''}
        </td></tr>`;
        return;
    }

    const rowsHtml = dataHalamanIni.map(item => {
        const jenisSurat = String(item.jenisSurat || 'GU');
        let badge = `<span class="px-2.5 py-0.5 rounded-full border border-slate-200 font-bold text-slate-600 bg-slate-100 text-[10px] tracking-wide">MENUNGGU</span>`;
        if (item.status === 'DISETUJUI') {
            badge = jenisSurat === 'LS'
                ? `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 text-[10px] tracking-wide">DISETUJUI (SIAP SPM)</span>`
                : `<span class="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-200 text-[10px] tracking-wide">DISETUJUI</span>`;
        }
        if (item.status === 'PROSES_SPM') badge = `<span class="px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 font-bold border border-teal-300 text-[10px] tracking-wide"><i class="fa-solid fa-file-contract me-1"></i>PROSES SPM</span>`;
        if (item.status === 'CAIR_SP2D') badge = `<span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold border border-emerald-300 text-[10px] tracking-wide"><i class="fa-solid fa-circle-check me-1"></i>CAIR SP2D</span>`;
        if (item.status === 'SUDAH_REVISI') badge = `<span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 font-bold border border-sky-300 text-[10px] tracking-wide"><i class="fa-solid fa-rotate me-1"></i>SUDAH REVISI</span>`;
        if (item.status === 'REVISI') badge = `<span class="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 font-bold border border-amber-200 text-[10px] tracking-wide">REVISI</span>`;
        if (item.status === 'DITOLAK') badge = `<span class="px-2.5 py-0.5 rounded-full bg-red-50 text-red-700 font-bold border border-red-200 text-[10px] tracking-wide">DITOLAK</span>`;
        if (item.status === 'DIBATALKAN') badge = `<span class="px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-700 font-bold border border-slate-300 text-[10px] tracking-wide line-through" title="${escapeHtml(item.alasanBatal || 'Dibatalkan (Void)')}">DIBATALKAN</span>`;
        if (item.status === 'SUDAH DIPINDAHBUKUKAN') badge = `<span class="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 font-bold border border-blue-200 text-[10px] tracking-wide">SELESAI PB</span>`;

        const bacaSaja = !bisaVerifikasi();
        const actionBtnText = bacaSaja ? '<i class="fa-solid fa-folder-open"></i> DETAIL' : '<i class="fa-solid fa-clipboard-check"></i> VERIFIKASI';
        const actionBtnColor = bacaSaja
            ? 'bg-slate-700 hover:bg-slate-800'
            : (filterJenis === 'GU' ? 'bg-indigo-600 hover:bg-indigo-700' : (filterJenis === 'LS' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-sipd-navy hover:bg-slate-800'));

        const jenisBadge = jenisSurat === 'LS' ? 'bg-purple-50 text-purple-700 border-purple-200' : 'bg-indigo-50 text-indigo-700 border-indigo-200';
        const metaNpd = [];
        if (filterJenis === 'ALL') metaNpd.push(`<span class="px-1.5 py-0.5 rounded border font-bold text-[9px] ${jenisBadge}">${jenisSurat}</span>`);
        if (jenisSurat === 'LS' && item.tahap) metaNpd.push(`<span class="px-1.5 py-0.5 bg-purple-50 text-purple-700 border border-purple-200 rounded font-bold text-[9px]">${escapeHtml(item.tahap)}</span>`);
        if (jenisSurat === 'LS' && cekBapMenungguJaminan(item)) metaNpd.push(`<span class="px-1.5 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 rounded font-bold text-[9px]" title="BAP belum ber-nomor karena Jaminan Pemeliharaan menyusul">Jaminan Menyusul</span>`);
        if (jenisSurat === 'LS' && !item.kodeBap) metaNpd.push(`<span class="px-1.5 py-0.5 bg-amber-50 text-amber-700 border border-amber-200 rounded font-bold text-[9px]">Tanpa BAP</span>`);
        if (jenisSurat === 'LS' && String(item.jalurLs || '') === 'BENDAHARA') metaNpd.push(`<span class="px-1.5 py-0.5 bg-cyan-50 text-cyan-700 border border-cyan-200 rounded font-bold text-[9px]">LS Bendahara</span>`);
        if (jenisSurat === 'LS' && item.noAntreanLs) metaNpd.push(`<span class="px-1.5 py-0.5 bg-slate-100 text-slate-600 border border-slate-200 rounded font-mono font-bold text-[9px]">${escapeHtml(item.noAntreanLs)}</span>`);

        const cvText = jenisSurat === 'LS' && item.namaCv ? escapeHtml(item.namaCv) : '<span class="text-slate-300 font-normal">-</span>';
        const uraianPekerjaan = escapeHtml(item.uraian || '-');
        const npdColor = filterJenis === 'GU' ? 'text-indigo-900' : (filterJenis === 'LS' ? 'text-purple-900' : 'text-slate-800');
        const rowHover = filterJenis === 'GU' ? 'hover:bg-indigo-50/40' : (filterJenis === 'LS' ? 'hover:bg-purple-50/40' : 'hover:bg-slate-50/50');
        const tdCvHtml = (filterJenis === 'GU') ? '' : `<td class="py-3.5 px-3.5 text-xs align-top font-bold text-purple-700 max-w-[160px] whitespace-normal break-words">${cvText}</td>`;

        const slaBadge = badgeSlaHtml(item, false);
        const pbTglBadge = (item.status === 'SUDAH DIPINDAHBUKUKAN' && item.tglPb)
            ? `<div class="mt-1 text-[9px] font-bold text-blue-600">PB: ${formatTanggalIndo(String(item.tglPb))}</div>`
            : (jenisSurat === 'LS' && item.tglSp2d
                ? `<div class="mt-1 text-[9px] font-bold text-emerald-600">SP2D: ${formatTanggalIndo(String(item.tglSp2d))}</div>`
                : (jenisSurat === 'LS' && item.tglSpm ? `<div class="mt-1 text-[9px] font-bold text-teal-600">SPM: ${formatTanggalIndo(String(item.tglSpm))}</div>` : ''));
        const belumUploadBadge = (!item.linkKeuangan || item.linkKeuangan === '-') && (!item.linkSpj || item.linkSpj === '-')
            ? '<div class="mt-1"><span class="px-1.5 py-0.5 rounded bg-rose-50 text-rose-600 border border-rose-200 text-[9px] font-bold">Belum Upload</span></div>' : '';

        return `
            <tr class="${rowHover} border-b border-slate-100 transition-colors">
                <td class="py-3.5 px-3.5 text-xs align-top whitespace-nowrap text-slate-500 font-medium">${formatTanggalIndo(item.createdAt)}</td>
                <td class="py-3.5 px-3.5 text-xs align-top max-w-[180px] whitespace-normal break-words">
                    <div class="font-bold ${npdColor}">${escapeHtml(item.npd || '-')}</div>
                    ${metaNpd.length ? `<div class="flex flex-wrap gap-1 mt-1">${metaNpd.join('')}</div>` : ''}
                </td>
                <td class="py-3.5 px-3.5 text-xs align-top whitespace-nowrap">${escapeHtml(item.pptk || '-')}${sesiAktif.role === 'PPTK' && isPemilikSpj(item) ? ' <span class="px-1.5 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded text-[9px] font-bold">Milik Saya</span>' : ''}<br><span class="text-[10px] text-slate-500">${escapeHtml(item.unitKerja || '-')}</span></td>
                <td class="py-3.5 px-3.5 text-xs align-top leading-snug max-w-[230px] whitespace-normal break-words" title="${escapeHtml((item.program || '') + ' / ' + (item.kegiatan || '') + ' / ' + (item.subKegiatan || ''))}">
                    <div class="font-bold text-slate-800 line-clamp-1">${escapeHtml(item.program || '-')}</div>
                    <div class="text-slate-500 line-clamp-1">${escapeHtml(item.kegiatan || '-')}</div>
                    <div class="text-[10px] text-slate-400 line-clamp-1">${escapeHtml(item.subKegiatan || '-')}</div>
                </td>
                ${tdCvHtml}
                <td class="py-3.5 px-3.5 text-xs align-top text-slate-600 max-w-[210px] whitespace-normal break-words"><div class="line-clamp-2" title="${uraianPekerjaan}">${uraianPekerjaan}</div></td>
                <td class="py-3.5 px-3.5 text-xs text-right font-bold font-mono align-top whitespace-nowrap text-slate-800">${formatRupiah(item.nominal)}</td>
                <td class="py-3.5 px-3.5 text-center align-top whitespace-nowrap">
                    <div>${badge}</div>
                    ${slaBadge ? `<div class="mt-1">${slaBadge}</div>` : ''}
                    ${pbTglBadge}
                    ${belumUploadBadge}
                </td>
                <td class="py-3.5 px-3.5 text-center align-top whitespace-nowrap sticky right-0 bg-white/95 backdrop-blur-sm shadow-[-8px_0_15px_rgba(0,0,0,0.02)] z-10 border-l border-slate-100">
                    <button onclick="bukaModalVerifikasi('${escapeHtml(item.id)}')" class="px-3.5 py-1.5 ${actionBtnColor} text-white rounded-lg text-[11px] font-semibold shadow-sm transition-all cursor-pointer">${actionBtnText}</button>
                    ${sesiAktif.role === 'SUPER_ADMIN' && !['CAIR_SP2D', 'SUDAH DIPINDAHBUKUKAN', 'DIBATALKAN'].includes(item.status)
                        ? (item.status === 'BELUM_DIPROSES' && !item.noSpm && !item.noSp2d
                            ? `<button type="button" data-hapus-id="${escapeHtml(item.id)}" onclick="hapusPengajuan(this.getAttribute('data-hapus-id'), this)" class="ml-1 px-2.5 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-[11px] font-semibold shadow-sm transition-all cursor-pointer" title="Hapus permanen (status BELUM_DIPROSES)"><i class="fa-solid fa-trash"></i></button>`
                            : `<button type="button" data-hapus-id="${escapeHtml(item.id)}" onclick="hapusPengajuan(this.getAttribute('data-hapus-id'), this)" class="ml-1 px-2.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[11px] font-semibold shadow-sm transition-all cursor-pointer" title="Batalkan / Void tercatat (jejak audit tetap terjaga)"><i class="fa-solid fa-ban"></i></button>`)
                        : ''}
                </td>
            </tr>
        `;
    });
    tbody.innerHTML = rowsHtml.join('');
}

// Pemilik SPJ (PPTK) atau SUPER_ADMIN boleh mengunggah selama status BELUM_DIPROSES / REVISI
function bolehUnggah(item) {
    if (sesiAktif.role === 'SUPER_ADMIN') return true;   // override: semua pengajuan & status (tercatat di riwayat/LOG)
    const pemilik = sesiAktif.role === 'PPTK' && String(item.pptk).trim() === String(sesiAktif.namaLengkap).trim();
    return pemilik && (item.status === 'BELUM_DIPROSES' || item.status === 'REVISI' || item.status === 'SUDAH_REVISI');
}

function tombolHapusLampiranHtml(idItem, slot, url, namaFile) {
    return `<button type="button" data-del-id="${escapeHtml(String(idItem))}" data-del-slot="${escapeHtml(slot)}" data-del-url="${escapeHtml(url)}" data-del-nama="${escapeHtml(namaFile)}" onclick="hapusSatuBerkas(this)" title="Hapus lampiran ini" class="shrink-0 w-7 h-7 rounded bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 flex items-center justify-center text-[11px] transition-colors"><i class="fa-solid fa-trash-can"></i></button>`;
}

function catatanFormBelumAktifHtml() {
    const ta = String((typeof CONFIG !== 'undefined' && CONFIG.TAHUN_ANGGARAN) || '');
    return `<div class="w-full text-[10px] text-slate-500 bg-white border border-slate-200 rounded px-2 py-1 mt-1">Form &gt; 10 MB TA ${escapeHtml(ta)} belum diaktifkan &mdash; kompres/pecah file &le; 10 MB untuk upload langsung.</div>`;
}

// Aturan tampilan tombol upload/revisi & hapus lampiran per slot pada Modal Detail SPJ:
// - BELUM_DIPROSES (PPTK): tombol Upload tampil saat slot kosong; hilang saat sudah ada file; ikon hapus tampil.
// - REVISI / SUDAH_REVISI (PPTK - Opsi A): tombol muncul lagi bertuliskan Revisi (auto-swap); ikon hapus disembunyikan.
// - DISETUJUI / PB / DITOLAK (PPTK): semua tombol upload & hapus disembunyikan.
// - SUPER_ADMIN: akses penuh tombol upload/revisi & hapus pada semua status dan semua slot.
function aturanLampiran(item, adaFile) {
    const isAdmin   = sesiAktif.role === 'SUPER_ADMIN';
    const isPemilik = sesiAktif.role === 'PPTK' && isPemilikSpj(item);
    const st        = String((item && item.status) || '');
    const isBelum   = st === 'BELUM_DIPROSES';
    const isRevisi  = st === 'REVISI' || st === 'SUDAH_REVISI';

    const bolehHapusAktif   = isAdmin || (isPemilik && isBelum);
    const bolehHapusRiwayat = isAdmin;

    let tampilTombol = false;
    let modeRevisi   = false;
    if (isAdmin) {
        tampilTombol = true;
        modeRevisi   = isRevisi;
    } else if (isPemilik && isBelum) {
        tampilTombol = !adaFile;
        modeRevisi   = false;
    } else if (isPemilik && isRevisi) {
        tampilTombol = true;
        modeRevisi   = true;
    }
    return { tampilTombol, modeRevisi, bolehHapusAktif, bolehHapusRiwayat };
}

// Opsi 2 tampilan web: hilangkan awalan ID SPJ (mis. "SPJ-20271205-131757_") agar tombol lampiran
// tampil ringkas (mis. "Dok_Keuangan_REV1.pdf"). Di Google Drive nama tetap memuat ID SPJ untuk fitur Cek File Drive.
function namaTampilBerkas(namaFile) {
    const raw = String(namaFile || 'Dokumen_Lampiran').trim();
    const ringkas = raw.replace(/^SPJ-\d{8}-\d{6}(?:-\d+)?_/i, '');
    return ringkas || raw;
}

function jadikanLink(textUrl, item, slot) {
    const idItem = item.id;
    const idq = escapeHtml(String(idItem));
    const formType = String(item.jenisSurat || 'GU').trim() === 'LS' ? 'LS' : 'GU';
    const adaFile = !!(textUrl && String(textUrl).trim() !== '' && String(textUrl).trim() !== '-');
    const aturan = aturanLampiran(item, adaFile);

    // Saat mode revisi, kirim slot 'revisi_keuangan' / 'revisi_spj' agar server menjalankan auto-swap ke folder Revisi/
    const slotTarget    = aturan.modeRevisi ? ('revisi_' + slot) : slot;
    const labelLangsung = aturan.modeRevisi ? 'Revisi Langsung' : 'Upload Langsung';
    const labelForm     = aturan.modeRevisi ? 'Revisi via Google Form' : 'Via Google Form';
    const clsLangsung   = aturan.modeRevisi
        ? 'bg-amber-600 text-white hover:bg-amber-700'
        : 'bg-blue-600 text-white hover:bg-blue-700';
    const clsForm       = aturan.modeRevisi
        ? 'bg-white text-amber-700 hover:bg-amber-50 border border-amber-300'
        : 'bg-white text-blue-700 hover:bg-blue-50 border border-blue-300';

    const adaForm = typeof adaFormUploadAktif === 'function' ? adaFormUploadAktif(formType) : true;
    const tombolForm = adaForm
        ? `<a href="${escapeHtml(urlFormUploadAktif(formType, idItem))}" onclick="tandaiUploadGForm('${idq}')" target="_blank" rel="noopener noreferrer" class="px-2.5 py-1.5 ${clsForm} rounded text-[10px] font-bold"><i class="fa-solid fa-arrow-up-right-from-square me-1"></i> ${labelForm} <span class="font-normal opacity-80">(&gt; 10 MB)</span></a>`
        : catatanFormBelumAktifHtml();
    const duaTombol = () => `<div class="flex flex-wrap gap-1.5 mt-2">
        <button type="button" onclick="pilihBerkas('${idq}','${slotTarget}')" class="px-2.5 py-1.5 ${clsLangsung} rounded text-[10px] font-bold shadow-sm"><i class="fa-solid fa-cloud-arrow-up me-1"></i> ${labelLangsung} <span class="font-normal opacity-80">(&le; 10 MB)</span></button>
        ${tombolForm}
    </div>`;

    if (!adaFile) {
        return `<span class="text-slate-400 italic block">Belum dilampirkan</span>` + (aturan.tampilTombol ? duaTombol() : '');
    }
    // Satu sel dapat berisi beberapa berkas (satu per baris): "url|nama"
    const daftar = String(textUrl).split('\n').map(x => x.trim()).filter(Boolean).map(line => {
        let url = line, namaFile = "Dokumen_Lampiran";
        if (line.includes("|")) { const parts = line.split("|"); url = parts[0]; namaFile = parts.slice(1).join("|"); }
        else { const matchId = line.match(/[-\w]{25,}/); if (matchId) namaFile = "File_" + matchId[0].substring(0, 8) + "..."; }
        const namaPendek = namaTampilBerkas(namaFile);
        const btnDel = aturan.bolehHapusAktif ? tombolHapusLampiranHtml(idItem, slot, url, namaPendek) : '';
        return `<div class="flex items-center gap-1.5 mt-1"><a href="${escapeHtml(amanUrl(url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(namaPendek)}" class="text-blue-600 hover:text-blue-800 underline font-bold bg-blue-50 hover:bg-blue-100 border border-blue-100 px-2 py-1.5 rounded transition-colors inline-flex items-center gap-1.5 max-w-[240px]"><i class="fa-solid fa-file-pdf text-red-500 shrink-0"></i> <span class="truncate">${escapeHtml(namaPendek)}</span></a>${btnDel}</div>`;
    }).join('');
    return daftar + (aturan.tampilTombol ? duaTombol() : '');
}

function renderListRevisi(textRaw, idItem, boleh) {
    if (!textRaw || textRaw === "-" || textRaw === "") return `<span class="text-slate-400 italic text-[11px]">Belum ada riwayat revisi / versi lama.</span>`;
    let htmlResult = '<div class="space-y-2 mt-2">';
    String(textRaw).split('\n').forEach(line => {
        let trimmed = line.trim(); if (!trimmed) return;
        const match = trimmed.match(/^(\d+\.)\s*(\[[^\]]+\])\s*(?:(\[ARSIP LAMA[^\]]*\])\s*)?(.*)/i);
        if (match) {
            const noUtama = match[1]; const tgl = match[2]; const tagArsip = match[3] || ''; const sisaTeks = match[4] || '';
            let url = sisaTeks; let namaFile = "Dokumen_Revisi.pdf";
            if (sisaTeks.includes("|")) { const parts = sisaTeks.split("|"); url = parts[0]; namaFile = parts.slice(1).join("|"); }
            else { const matchId = url.match(/[-\w]{25,}/); if (matchId) namaFile = "Revisi_" + matchId[0].substring(0, 8) + "...pdf"; }
            const namaPendek = namaTampilBerkas(namaFile);
            const btnDel = (boleh && idItem) ? tombolHapusLampiranHtml(idItem, 'revisi', url, namaPendek) : '';
            const badgeArsip = tagArsip
                ? `<span class="px-1.5 py-0.5 rounded bg-slate-200 text-slate-600 font-bold text-[9px]">${escapeHtml(tagArsip.replace(/^\[|\]$/g, ''))}</span>`
                : `<span class="px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 font-bold text-[9px]">REVISI FORM/LAMA</span>`;
            const linkCls = tagArsip
                ? 'text-slate-600 hover:text-slate-900 underline bg-slate-100 border-slate-200'
                : 'text-blue-600 hover:text-blue-800 underline font-bold bg-blue-50 border-blue-100';
            htmlResult += `
            <div class="flex items-center gap-1.5 text-[11px] flex-wrap">
                <span class="font-bold text-slate-700 min-w-[12px]">${escapeHtml(noUtama)}</span>
                <span class="font-bold text-slate-500">${escapeHtml(tgl)}</span>
                ${badgeArsip}
                <a href="${escapeHtml(amanUrl(url))}" target="_blank" rel="noopener noreferrer" title="${escapeHtml(namaPendek)}" class="${linkCls} px-2 py-1 rounded inline-flex items-center gap-1 border max-w-[210px]"><i class="fa-solid fa-file-pdf text-red-500 shrink-0"></i> <span class="truncate">${escapeHtml(namaPendek)}</span></a>
                ${btnDel}
            </div>`;
        } else {
            htmlResult += `<div class="text-[11px] text-slate-600">${escapeHtml(trimmed)}</div>`;
        }
    });
    return htmlResult + '</div>';
}

async function hapusSatuBerkas(btn) {
    if (!btn) return;
    const id = btn.getAttribute('data-del-id');
    const slot = btn.getAttribute('data-del-slot');
    const url = btn.getAttribute('data-del-url');
    const nama = btn.getAttribute('data-del-nama') || 'berkas ini';
    if (!id || !slot || !url) return;
    const ok = await tanyaKonfirmasi({
        judul: 'Hapus File Lampiran?',
        pesan: `Lampiran "${nama}" akan dicabut dari pengajuan ini.`,
        catatan: 'File di Google Drive dipindahkan ke Trash (masih dapat dipulihkan dalam 30 hari) dan aksinya tercatat di Riwayat Status.',
        labelYa: 'Ya, Hapus Lampiran',
        tipe: 'danger'
    });
    if (!ok) return;
    const awal = btn.innerHTML;
    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>';
    apiPost({ action: 'hapus_berkas', id, slot, url, nama })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal menghapus lampiran: ' + (res.message || ''), 'error'); btn.disabled = false; btn.innerHTML = awal; return; }
            showToast('Lampiran "' + (res.nama || nama) + '" berhasil dihapus.');
            return tarikDataDariServer(true).then(() => { if (String(activeSelectedId) === String(id)) bukaModalVerifikasi(id); });
        })
        .catch(err => {
            if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi terputus: ' + err.message, 'error');
            btn.disabled = false; btn.innerHTML = awal;
        });
}

function bukaModalVerifikasi(id) {
    activeSelectedId = id; const item = spjData.find(i => String(i.id) === String(id)); if(!item) return;

    let textUraian = '';
    if (String(item.jenisSurat) === 'LS') {
        textUraian = `<div class="pb-2 mb-2 border-b border-slate-200">
                        <span class="block text-[10px] font-bold text-purple-700 uppercase mb-0.5">Penyedia / CV</span>
                        <span class="text-sm font-bold text-slate-800">${escapeHtml(item.namaCv || '-')}</span>
                      </div>
                      <div class="pb-2 mb-2 border-b border-slate-200 grid grid-cols-2 gap-2">
                        <div>
                          <span class="block text-[10px] font-bold text-purple-700 uppercase mb-0.5">Tahap &amp; Sumber</span>
                          <span class="text-xs font-bold text-slate-700">${escapeHtml(item.tahap || '-')}</span>
                          <span class="ms-1 px-1.5 py-0.5 rounded text-[9px] font-bold ${item.kodeBap ? 'bg-purple-100 text-purple-700' : 'bg-amber-100 text-amber-800'}">${item.kodeBap ? 'Kontrak BAP' : 'Tanpa BAP ≤50 Jt'}</span>
                        </div>
                        <div>
                          <span class="block text-[10px] font-bold text-teal-700 uppercase mb-0.5">Jalur Pencairan</span>
                          <span class="px-1.5 py-0.5 rounded text-[10px] font-bold ${String(item.jalurLs || '') === 'BENDAHARA' ? 'bg-cyan-100 text-cyan-800' : 'bg-slate-200 text-slate-700'}">${String(item.jalurLs || '') === 'BENDAHARA' ? 'LS Bendahara (Butuh PB)' : 'LS Pihak Ketiga'}</span>
                        </div>
                      </div>
                      <div class="pt-1">
                        <span class="block text-[10px] font-bold text-slate-400 uppercase mb-0.5">Nama Pekerjaan</span>
                        <div class="text-sm font-medium text-slate-700 leading-relaxed">${escapeHtml(item.uraian || '-')}</div>
                      </div>`;
    } else {
        textUraian = `<div>
                        <span class="block text-[10px] font-bold text-slate-400 uppercase mb-0.5">Uraian SPJ</span>
                        <div class="text-sm font-medium text-slate-700 leading-relaxed">${escapeHtml(item.uraian || '-')}</div>
                      </div>`;
    }
    document.getElementById('detailUraian').innerHTML = textUraian;
    document.getElementById('detailPptkNama').innerText = String(item.pptk || "-");
    document.getElementById('detailUnitKerja').innerText = String(item.unitKerja || "-");
    let elEmail = document.getElementById('detailEmailPptk'); if (elEmail) elEmail.innerText = String(item.emailPptk || "-");
    document.getElementById('detailNominal').innerText = formatRupiah(item.nominal || 0);

    // Info Sisa Pagu Sub Kegiatan (Level 2 DPA — tampil jelas bagi Verifikator & PPTK)
    const pBox = document.getElementById('detailPaguSubkegBox');
    if (pBox) {
        if (item.subKegiatan && typeof DPA_SIPD !== 'undefined') {
            const ip = DPA_SIPD.getInfoPaguSubkeg(item.subKegiatan, '');
            if (ip.found && ip.pagu > 0) {
                const over = ip.sisa < 0;
                pBox.className = 'rounded-lg border p-3 text-[11px] leading-relaxed ' + (over ? 'bg-red-50 border-red-300 text-red-900' : 'bg-blue-50/70 border-blue-200 text-slate-700');
                pBox.innerHTML = `<div class="flex items-center justify-between gap-2 mb-1">
                        <span class="font-extrabold ${over ? 'text-red-700' : 'text-sipd-blueDark'}"><i class="fa-solid ${over ? 'fa-triangle-exclamation' : 'fa-sitemap'} me-1"></i>Kontrol Pagu Sub Kegiatan</span>
                        ${over ? '<span class="px-1.5 py-0.5 bg-red-600 text-white rounded text-[9px] font-extrabold">OVER-PAGU</span>' : '<span class="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 rounded text-[9px] font-bold">Pagu Aman</span>'}
                    </div>
                    <div class="text-[10.5px] text-slate-600 truncate mb-1.5" title="${escapeHtml(ip.subKegiatan)}">${escapeHtml(ip.subKegiatan)}</div>
                    <div class="grid grid-cols-3 gap-2 font-mono text-[10.5px] pt-1.5 border-t border-current/15">
                        <div><span class="block font-sans text-[9px] text-slate-400 font-bold">PAGU 2027</span><b>${formatRupiah(ip.pagu)}</b></div>
                        <div><span class="block font-sans text-[9px] text-slate-400 font-bold">CAIR + PROSES</span><b>${formatRupiah(ip.totalTerpakai)}</b></div>
                        <div><span class="block font-sans text-[9px] text-slate-400 font-bold">SISA PAGU</span><b class="${over ? 'text-red-600' : 'text-emerald-700'}">${formatRupiah(ip.sisa)}</b></div>
                    </div>`;
                pBox.classList.remove('hidden');
            } else {
                pBox.classList.add('hidden');
            }
        } else {
            pBox.classList.add('hidden');
        }
    }

    let btnCetakEksis = document.getElementById('btnPrintAntrean'); if(btnCetakEksis) btnCetakEksis.remove();

    if (String(item.jenisSurat) === 'LS') {
        const allLS = [...spjData].reverse().filter(i => String(i.jenisSurat) === 'LS');
        const idx = allLS.findIndex(i => String(i.id) === String(item.id)) + 1;
        const noUrut = item.noAntreanLs || ('LS-' + String(idx).padStart(4, '0'));
        const safeNpd = String(item.npd || '-').replace(/'/g, "\\'").replace(/"/g, "&quot;");
        const tgl = String(item.createdAt || '-').split('T')[0];
        
        const btnHtml = `<button id="btnPrintAntrean" onclick="cetakNomorUrut('${noUrut}', '${safeNpd}', '${tgl}')" class="mt-3 px-3 py-1.5 bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 rounded text-[11px] font-bold shadow-sm flex items-center gap-2 transition-colors w-full justify-center"><i class="fa-solid fa-print"></i> Cetak Ulang Antrean (${noUrut})</button>`;
        document.getElementById('detailNominal').insertAdjacentHTML('afterend', btnHtml);
    }
    
    const boxBerkas = document.getElementById('berkas-area-gu');
    if (String(item.jenisSurat) === 'LS') {
        boxBerkas.innerHTML = `<div class="text-sm"><span class="font-bold text-slate-700 block mb-1">1. Kwitansi</span><div id="linkDokKeuangan"></div></div><div class="text-sm mt-3"><span class="font-bold text-slate-700 block mb-1">2. Berkas Pencairan LS</span><div id="linkDokSpj"></div></div>`;
    } else {
        boxBerkas.innerHTML = `<div class="text-sm"><span class="font-bold text-slate-700 block mb-1">1. Dokumen Keuangan</span><div id="linkDokKeuangan"></div></div><div class="text-sm mt-3"><span class="font-bold text-slate-700 block mb-1">2. Dokumen SPJ GU</span><div id="linkDokSpj"></div></div>`;
    }
    
    document.getElementById('linkDokKeuangan').innerHTML = jadikanLink(item.linkKeuangan, item, 'keuangan'); 
    document.getElementById('linkDokSpj').innerHTML = jadikanLink(item.linkSpj, item, 'spj'); 
    const isAdminDetail = sesiAktif.role === 'SUPER_ADMIN';
    // 3. Riwayat Versi Lama / Revisi hanya menampilkan daftar arsip versi lama (tanpa tombol upload revisi terpisah);
    // ikon hapus khusus SUPER_ADMIN agar jejak audit tidak terhapus PPTK.
    document.getElementById('linkDokRevisi').innerHTML = renderListRevisi(item.linkRevisi, item.id, isAdminDetail);

    const spmSp2dBox = document.getElementById('detailSpmSp2dBox');
    const spmSp2dTeks = document.getElementById('detailSpmSp2dTeks');
    if (spmSp2dBox && spmSp2dTeks) {
        if (String(item.jenisSurat) === 'LS' && (item.noSpm || item.noSp2d)) {
            let hDok = '';
            if (item.noSpm) hDok += `<div><span class="font-bold text-teal-800">No. SPM:</span> <span class="font-mono">${escapeHtml(item.noSpm)}</span>${item.tglSpm ? ` (${formatTanggalIndo(item.tglSpm)})` : ''}</div>`;
            if (item.noSp2d) hDok += `<div><span class="font-bold text-emerald-800">No. SP2D:</span> <span class="font-mono">${escapeHtml(item.noSp2d)}</span>${item.tglSp2d ? ` (${formatTanggalIndo(item.tglSp2d)})` : ''}</div>`;
            spmSp2dTeks.innerHTML = hDok;
            spmSp2dBox.classList.remove('hidden');
        } else {
            spmSp2dBox.classList.add('hidden');
        }
    }

    const buktiPbBox = document.getElementById('detailBuktiPbBox');
    if (item.status === 'SUDAH DIPINDAHBUKUKAN' && item.buktiPb) {
        document.getElementById('detailBuktiPbTeks').innerText = `No PB: ${item.noPb} (${formatTanggalIndo(String(item.tglPb))})`;
        let buktiLink = String(item.buktiPb || '');
        if(buktiLink.startsWith('http')) { document.getElementById('detailBuktiPbLink').innerHTML = `<button type="button" onclick="unduhBuktiPbAman({ idSpj: '${escapeHtml(String(item.id))}' }, this)" class="inline-flex items-center gap-1.5 px-2.5 py-1 bg-blue-600 hover:bg-blue-700 text-white rounded font-bold text-xs shadow-sm transition-colors cursor-pointer"><i class="fa-solid fa-file-arrow-down"></i> Lihat / Unduh Bukti PB</button>`; } 
        else { document.getElementById('detailBuktiPbLink').innerHTML = `<span class="text-slate-700 font-bold">Kata Kunci Arsip: ${escapeHtml(buktiLink)}</span>`; }
        buktiPbBox.classList.remove('hidden');
    } else { buktiPbBox.classList.add('hidden'); }

    let logHtml = '<div class="relative border-l-2 border-slate-200 ml-3 mt-4 pb-2">'; 
    const safeRiwayat = teksCatatan(item.riwayatLog || '');
    if (safeRiwayat.trim() !== "") { 
        let logEntries = [];
        let currentEntry = "";
        safeRiwayat.split('\n').forEach(line => { 
            let trimmed = line.trim(); if (!trimmed) return; 
            
            if (/^\[\d{2}\/\d{2}\/\d{4}/.test(trimmed)) { 
                if (currentEntry) logEntries.push(currentEntry);
                currentEntry = trimmed; 
            } else { 
                if (currentEntry) { currentEntry += '\n' + trimmed; } else { currentEntry = trimmed; } 
            } 
        });
        if (currentEntry) logEntries.push(currentEntry);
        
        logEntries.forEach((entryBlock) => { 
            let dotColor = 'bg-slate-400 ring-slate-100'; 
            let blockLines = entryBlock.split('\n');
            let mainLog = blockLines[0]; let extraLinkHtml = "";
            
            for(let j = 1; j < blockLines.length; j++) {
                if(blockLines[j].startsWith("LinkRevisiLog:")) {
                    let linkData = blockLines[j].replace("LinkRevisiLog:", "").trim();
                    let urlFile = linkData; let nmFile = "Berkas Revisi";
                    if(linkData.includes("|")){ let p = linkData.split("|"); urlFile = p[0]; nmFile = p.slice(1).join("|"); }
                    const nmPendek = namaTampilBerkas(nmFile);
                    extraLinkHtml += `<div class="mt-1.5"><a href="${amanUrl(urlFile)}" target="_blank" rel="noopener noreferrer" title="${nmPendek}" class="inline-flex items-center gap-1.5 px-2 py-1 bg-blue-50 border border-blue-100 text-blue-700 hover:bg-blue-100 rounded text-[10px] font-bold transition-colors underline"><i class="fa-solid fa-file-pdf text-red-500"></i> ${nmPendek}</a></div>`;
                }
            }

            let innerHtml = mainLog; let match = mainLog.match(/^(\[[^\]]+\])\s*(.*)$/);
            
            if (match) {
                let tanggal = match[1]; let isiHtml = match[2];
                let isCatatan = isiHtml.includes('- Catatan:');
                let isPb = isiHtml.includes('PINDAHBUKU SELESAI') || isiHtml.includes('DIPINDAHBUKUKAN');
                let isRevisiUpload = isiHtml.includes('BERKAS REVISI DIUPLOAD');
                let isUpload = isiHtml.includes('BERKAS DIUNGGAH');
                let badgeClass = "text-white px-3 py-1.5 rounded-md shadow-sm font-bold uppercase inline-flex items-center gap-1.5 text-xs mb-1";
                
                if (isCatatan) {
                    let parts = isiHtml.split('- Catatan:'); 
                    let statusTeks = parts[0].trim(); let isiCatatan = parts[1].trim();
                    if (statusTeks.includes('REVISI')) {
                        dotColor = 'bg-orange-500 ring-orange-200';
                        isiHtml = `<div><span class="bg-orange-500 ${badgeClass}"><i class="fa-solid fa-rotate-left"></i> ${statusTeks}</span></div>
                            <div class="mt-1 p-2.5 bg-orange-50 border border-orange-200 rounded-lg text-orange-900 text-[11px] leading-relaxed shadow-sm">
                            <i class="fa-solid fa-circle-exclamation me-1 text-orange-600"></i> <b class="text-orange-900">Catatan Revisi:</b><br>${isiCatatan}</div>`;
                    } else if (statusTeks.includes('DITOLAK')) {
                        dotColor = 'bg-red-600 ring-red-200';
                        isiHtml = `<div><span class="bg-red-600 ${badgeClass}"><i class="fa-solid fa-circle-xmark"></i> ${statusTeks}</span></div>
                            <div class="mt-1 p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-900 text-[11px] leading-relaxed shadow-sm">
                            <i class="fa-solid fa-circle-xmark me-1 text-red-600"></i> <b class="text-red-900">Alasan Ditolak:</b><br>${isiCatatan}</div>`;
                    }
                }
                else if (isPb) {
                    dotColor = 'bg-blue-600 ring-blue-200'; 
                    if (isiHtml.includes('- No PB:')) {
                        let pbParts = isiHtml.split('- No PB:'); let statusTeks = pbParts[0].trim(); let noPb = pbParts[1].trim();
                        isiHtml = `<div><span class="bg-blue-600 ${badgeClass}"><i class="fa-solid fa-money-bill-transfer"></i> ${statusTeks}</span></div>
                                   <div class="inline-flex items-center gap-1.5 bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-md shadow-sm mt-1">
                                   <span class="text-[10px] text-blue-700 font-bold uppercase">NO PB:</span> <span class="text-sm font-black text-blue-900 tracking-widest">${noPb}</span></div>`;
                    } else { isiHtml = `<span class="bg-blue-600 ${badgeClass}"><i class="fa-solid fa-money-bill-transfer"></i> ${isiHtml}</span>`; }
                }
                else if (isUpload) { dotColor = 'bg-blue-500 ring-blue-200'; isiHtml = `<div><span class="bg-blue-600 ${badgeClass}"><i class="fa-solid fa-cloud-arrow-up"></i> ${isiHtml}</span></div>${extraLinkHtml}`; }
                else if (isiHtml.includes('BERKAS DIHAPUS')) { dotColor = 'bg-rose-500 ring-rose-200'; isiHtml = `<span class="bg-rose-600 ${badgeClass}"><i class="fa-solid fa-trash-can"></i> ${isiHtml}</span>`; }
                else if (isRevisiUpload) { dotColor = 'bg-orange-500 ring-orange-200'; isiHtml = `<div><span class="bg-orange-500 ${badgeClass}"><i class="fa-solid fa-cloud-arrow-up"></i> ${isiHtml}</span></div>${extraLinkHtml}`; }
                else if (isiHtml.includes('REVISI')) { dotColor = 'bg-orange-500 ring-orange-200'; isiHtml = `<span class="bg-orange-500 ${badgeClass}"><i class="fa-solid fa-rotate-left"></i> ${isiHtml}</span>`; }
                else if (isiHtml.includes('DIBATALKAN (VOID)')) { dotColor = 'bg-slate-600 ring-slate-200'; isiHtml = `<span class="bg-slate-600 ${badgeClass}"><i class="fa-solid fa-ban"></i> ${isiHtml}</span>`; }
                else if (isiHtml.includes('DITOLAK')) { dotColor = 'bg-red-600 ring-red-200'; isiHtml = `<span class="bg-red-600 ${badgeClass}"><i class="fa-solid fa-circle-xmark"></i> ${isiHtml}</span>`; } 
                else if (isiHtml.includes('CAIR SP2D')) { dotColor = 'bg-emerald-600 ring-emerald-200'; isiHtml = `<span class="bg-emerald-600 ${badgeClass}"><i class="fa-solid fa-money-check-dollar"></i> ${isiHtml}</span>`; }
                else if (isiHtml.includes('PROSES SPM')) { dotColor = 'bg-teal-600 ring-teal-200'; isiHtml = `<span class="bg-teal-600 ${badgeClass}"><i class="fa-solid fa-file-contract"></i> ${isiHtml}</span>`; }
                else if (isiHtml.includes('DISETUJUI')) { dotColor = 'bg-emerald-500 ring-emerald-200'; isiHtml = `<span class="bg-emerald-500 ${badgeClass}"><i class="fa-solid fa-circle-check"></i> ${isiHtml}</span>`; }
                else if (isiHtml.includes('DIAJUKAN')) { dotColor = 'bg-slate-500 ring-slate-200'; isiHtml = `<span class="bg-slate-600 ${badgeClass}"><i class="fa-solid fa-file-arrow-up"></i> ${isiHtml}</span>`; } 
                else { isiHtml = `<span class="text-slate-800 font-bold">${isiHtml}</span>`; }
                
                innerHtml = `<span class="text-[10px] font-bold text-slate-500 block mb-1.5 tracking-wide">${tanggal}</span>${isiHtml}`;
            } else { 
                innerHtml = `<span class="text-slate-600 italic font-medium block mt-1 pl-2 border-l-2 border-slate-300">${mainLog}</span>`; 
                dotColor = 'bg-transparent ring-transparent'; 
            }
            
            logHtml += `<div class="relative pl-7 mb-6">
                            <div class="absolute -left-[6px] top-1 w-2.5 h-2.5 ${dotColor} rounded-full ${dotColor !== 'bg-transparent ring-transparent' ? 'ring-4' : ''}"></div>
                            <div class="text-[11px] leading-relaxed">${innerHtml}</div>
                        </div>`; 
        }); 
    } else { 
        logHtml += `<div class="relative pl-7"><div class="absolute -left-[6px] top-1 w-2.5 h-2.5 bg-slate-300 rounded-full ring-4 ring-white"></div><p class="text-[11px] text-slate-400 italic">Belum ada riwayat aktivitas.</p></div>`; 
    }
    logHtml += '</div>'; document.getElementById('detailRiwayatBox').innerHTML = logHtml;
    
    document.getElementById('revisiContainer').classList.add('hidden'); 
    document.getElementById('pindahbukuContainer').classList.add('hidden'); 
    if (document.getElementById('spmContainer')) document.getElementById('spmContainer').classList.add('hidden');
    if (document.getElementById('sp2dContainer')) document.getElementById('sp2dContainer').classList.add('hidden');
    document.getElementById('confirmActionContainer').classList.add('hidden'); 
    document.getElementById('panelPptkRevisi').classList.add('hidden');
    document.getElementById('catatanRevisiInput').value = ""; 

    const isVerif = bisaVerifikasi();
    const isBendahara = sesiAktif.role === 'BENDAHARA';
    const isStafPpk = sesiAktif.role === 'STAFF_PPK';
    const isStafKeu = sesiAktif.role === 'STAFF_KEUANGAN';
    const isAdmin = sesiAktif.role === 'SUPER_ADMIN';
    if (isVerif || isBendahara || isStafPpk || isStafKeu || isAdmin) {
    document.getElementById('panelAksiVerifikator').classList.remove('hidden'); 
    
    // Logika Pemisahan Fungsi (Tahap 1 & 2):
    // - SETUJUI / REVISI / TOLAK: HANYA VERIFIKATOR (PPK-SKPD)
    // - CATAT SPM (PROSES_SPM): STAFF_PPK, BENDAHARA, SUPER_ADMIN
    // - CATAT SP2D (CAIR_SP2D): BENDAHARA, STAFF_KEUANGAN, STAFF_PPK, SUPER_ADMIN
    // - PROSES PB: BENDAHARA, SUPER_ADMIN (GU=DISETUJUI atau LS Bendahara=CAIR_SP2D)
    // - EDIT TEKS (koreksi): HANYA SUPER_ADMIN
    const btnSetuju = document.getElementById('btnSetuju');
    const btnRevisi = document.getElementById('btnRevisi');
    const btnTolak = document.getElementById('btnTolak');
    const btnCatatSpm = document.getElementById('btnCatatSpm');
    const btnCatatSp2d = document.getElementById('btnCatatSp2d');
    const btnPb = document.getElementById('btnPb');
    const btnKeRekapLs = document.getElementById('btnKeRekapLs');
    const gridAksi = document.getElementById('gridTombolAksi');
    const infoPisah = document.getElementById('infoPisahRoleModal');
    
    const isLs = String(item.jenisSurat || 'GU').trim() === 'LS';
    const isLsBendahara = isLs && String(item.jalurLs || '') === 'BENDAHARA';
    const showVerifBtns = isVerif && !['PROSES_SPM', 'CAIR_SP2D', 'SUDAH DIPINDAHBUKUKAN', 'DIBATALKAN'].includes(item.status);
    const showSpmBtn = isLs && (typeof bisaInputSpm === 'function' && bisaInputSpm()) && (item.status === 'DISETUJUI' || item.status === 'PROSES_SPM');
    const showSp2dBtn = isLs && (typeof bisaInputSp2d === 'function' && bisaInputSp2d()) && ['DISETUJUI', 'PROSES_SPM', 'CAIR_SP2D'].includes(item.status);
    const showPbBtn = (typeof bisaKelolaPb === 'function' && bisaKelolaPb()) && ((!isLs && item.status === 'DISETUJUI') || (isLsBendahara && item.status === 'CAIR_SP2D'));
    const showRekapLsBtn = isLs && (typeof bisaLihatRekapLs === 'function' && bisaLihatRekapLs()) && ['DISETUJUI', 'PROSES_SPM', 'CAIR_SP2D', 'SUDAH DIPINDAHBUKUKAN'].includes(item.status);

    const antiSelfAktif = String((window.DATABASE_SISDUR && window.DATABASE_SISDUR.sisdur_anti_self_approval) || 'true').toLowerCase() !== 'false';
    const isSelfApproval = isVerif && antiSelfAktif && String(item.pptk || '').trim().toLowerCase() === String(sesiAktif.namaLengkap || '').trim().toLowerCase();
    const bapTungguJam = cekBapMenungguJaminan(item);
    const kunciVerif = !!bapTungguJam || isSelfApproval;
    if (btnSetuju) {
        btnSetuju.style.display = showVerifBtns ? 'flex' : 'none';
        btnSetuju.disabled = kunciVerif;
        btnSetuju.classList.toggle('opacity-50', kunciVerif);
        btnSetuju.classList.toggle('cursor-not-allowed', kunciVerif);
        btnSetuju.title = isSelfApproval ? 'Kunci Anti Self-Approval SPIP: Anda adalah PPTK pengaju SPJ ini' : (bapTungguJam ? 'Terkunci: Jaminan Pemeliharaan & Nomor/Tanggal BAP belum dilengkapi di Modul BAP LS' : '');
    }
    if (btnRevisi) {
        btnRevisi.style.display = showVerifBtns ? 'flex' : 'none';
        btnRevisi.disabled = isSelfApproval;
        btnRevisi.classList.toggle('opacity-50', isSelfApproval);
    }
    if (btnTolak) {
        btnTolak.style.display = showVerifBtns ? 'flex' : 'none';
        btnTolak.disabled = isSelfApproval;
        btnTolak.classList.toggle('opacity-50', isSelfApproval);
    }
    if (btnCatatSpm) btnCatatSpm.style.display = showSpmBtn ? 'flex' : 'none';
    if (btnCatatSp2d) btnCatatSp2d.style.display = showSp2dBtn ? 'flex' : 'none';
    if (btnPb)     btnPb.style.display     = showPbBtn ? 'flex' : 'none';
    if (btnKeRekapLs) btnKeRekapLs.style.display = showRekapLsBtn ? 'flex' : 'none';

    const jmlTombol = (showVerifBtns ? 3 : 0) + (showSpmBtn ? 1 : 0) + (showSp2dBtn ? 1 : 0) + (showPbBtn ? 1 : 0) + (showRekapLsBtn ? 1 : 0);
    if (gridAksi) {
        if (jmlTombol === 0) gridAksi.className = "hidden";
        else if (jmlTombol === 1) gridAksi.className = "grid grid-cols-1 gap-2 mb-2";
        else if (jmlTombol === 2) gridAksi.className = "grid grid-cols-2 gap-2 mb-2";
        else gridAksi.className = "grid grid-cols-3 gap-2 mb-2";
    }
    if (infoPisah) {
        if (item.status === 'DIBATALKAN') {
            infoPisah.classList.remove('hidden');
            infoPisah.innerHTML = `<i class="fa-solid fa-ban text-slate-600 mt-0.5 shrink-0"></i><span><b>Status DIBATALKAN (Void):</b> ${escapeHtml(item.alasanBatal || '-')} <span class="text-slate-500">(${escapeHtml(item.dibatalkanOleh || '-')}${item.tglBatal ? ' · ' + escapeHtml(item.tglBatal) : ''})</span></span>`;
        } else if (isSelfApproval && showVerifBtns) {
            infoPisah.classList.remove('hidden');
            infoPisah.innerHTML = `<i class="fa-solid fa-shield-halved text-red-600 mt-0.5 shrink-0"></i><span><b>Kunci Anti Self-Approval SPIP Aktif (PP 60/2008):</b> SPJ ini diajukan atas nama Anda sendiri (<b>${escapeHtml(item.pptk)}</b>). Mintalah rekan Tim Verifikasi PPK-SKPD lainnya untuk melakukan verifikasi.</span>`;
        } else if (bapTungguJam && ['BELUM_DIPROSES', 'REVISI', 'SUDAH_REVISI'].includes(item.status)) {
            infoPisah.classList.remove('hidden');
            infoPisah.innerHTML = `<i class="fa-solid fa-lock text-amber-700 mt-0.5 shrink-0"></i><span><b>Kunci Jaminan Pemeliharaan Aktif:</b> BAP masih berstatus Draf Akhir Tahun (Nomor &amp; Tanggal BAP belum terbit). Verifikator dapat memeriksa berkas/minta <b>REVISI</b>, namun tombol <b>SETUJUI</b> terkunci hingga Staf PPK melengkapi Jaminan Pemeliharaan di Modul BAP LS.</span>`;
        } else {
            const tampilInfo = !isVerif && (item.status === 'BELUM_DIPROSES' || item.status === 'REVISI' || item.status === 'SUDAH_REVISI');
            infoPisah.classList.toggle('hidden', !tampilInfo);
            if (tampilInfo) {
                infoPisah.innerHTML = `<i class="fa-solid fa-shield-halved text-amber-600 mt-0.5 shrink-0"></i><span>Pemisahan fungsi aktif: keputusan <b>SETUJUI / REVISI / TOLAK</b> hanya dapat dilakukan oleh role <b>VERIFIKATOR (PPK-SKPD)</b>.</span>`;
            }
        }
    }
    // Edit teks pengajuan milik PPTK: hanya SUPER_ADMIN (koreksi); VERIFIKATOR & BENDAHARA tidak boleh
    const btnEditVerif = document.getElementById('btnEditTeksVerif'); if (btnEditVerif) btnEditVerif.style.display = (isAdmin && item.status !== 'DIBATALKAN') ? 'flex' : 'none';

    let cleanPhone = String(item.wa || '').replace(/[^0-9]/g, '');
    if (cleanPhone.startsWith('0')) { cleanPhone = '62' + cleanPhone.slice(1); } else if (cleanPhone.startsWith('8')) { cleanPhone = '62' + cleanPhone; }
    const lblRefWa = String(item.jenisSurat || 'GU').trim() === 'LS' ? 'No. Kontrak' : 'NPD';
    let waText = `Yth. PPTK,\nUpdate SPJ ${item.jenisSurat || 'GU'} (${lblRefWa}: ${item.npd}):\n*Status: ${item.status}*\n`;
    if (item.status === 'REVISI' || item.status === 'DITOLAK') waText += `Catatan:\n${String(item.catatanRevisi).replace(/<br>/g, '\n')}\n`;
    const btnSendWa = document.getElementById('btnSendWa');
    if (btnSendWa) {
        if (cleanPhone.length >= 9) {
            btnSendWa.style.display = 'flex';
            btnSendWa.href = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(waText)}`;
        } else {
            btnSendWa.style.display = 'none';
        }
    }
} else {
        document.getElementById('panelAksiVerifikator').classList.add('hidden'); 
        // Panel tindakan PPTK (kanan bawah): hanya info status/catatan revisi + tombol EDIT DATA TEKS.
        // Seluruh tombol upload/revisi berkas dipusatkan di panel Lampiran Berkas Final di sebelah kiri.
        if (sesiAktif.role === 'PPTK' && isPemilikSpj(item) && (item.status === 'REVISI' || item.status === 'BELUM_DIPROSES' || item.status === 'SUDAH_REVISI')) {
            document.getElementById('panelPptkRevisi').classList.remove('hidden');
            const teksEl = document.getElementById('teksRevisiPptk');
            if (teksEl) {
                if (item.status === 'BELUM_DIPROSES') {
                    teksEl.innerText = "Anda masih dapat mengubah data teks atau melengkapi/menghapus berkas di panel sebelah kiri sebelum diverifikasi.";
                } else if (item.status === 'SUDAH_REVISI') {
                    let catTerakhir = (item.catatanRevisi && item.catatanRevisi !== '-') ? item.catatanRevisi : '';
                    if (!catTerakhir && item.riwayatLog) {
                        const mCat = String(item.riwayatLog).match(/\]\s*REVISI\s+oleh\s+[^\n]*?-\s*Catatan:\s*([^\n]+)/i);
                        if (mCat && mCat[1]) catTerakhir = mCat[1].trim();
                    }
                    const blokCat = catTerakhir ? `<div class="mt-2 pt-2 border-t border-amber-200/80"><b class='text-amber-800'>Catatan Verifikator Terakhir:</b><br>${teksCatatan(catTerakhir)}</div>` : '';
                    teksEl.innerHTML = "<span class='text-sky-700 font-bold'>Status: SUDAH REVISI.</span> Menunggu pemeriksaan ulang Verifikator. Bila masih ada dokumen yang perlu direvisi lagi, gunakan tombol <b>Revisi</b> di panel sebelah kiri." + blokCat;
                } else if (item.status === 'REVISI') {
                    teksEl.innerHTML = "<b class='text-amber-800'>Catatan Verifikator:</b><br>" + teksCatatan(item.catatanRevisi || "-");
                }
            }
        }
    }
    const btnSync = document.getElementById('btnSyncDriveSpj');
    if (btnSync) {
        const bolehSync = sesiAktif.role === 'SUPER_ADMIN' || sesiAktif.role === 'VERIFIKATOR' || sesiAktif.role === 'BENDAHARA' || sesiAktif.role === 'STAFF_KEUANGAN' || bolehUnggah(item);
        btnSync.classList.toggle('hidden', !bolehSync);
        btnSync.classList.toggle('inline-flex', bolehSync);
    }
    openModal('modalVerify');
}

function bukaFormEdit() {
    const item = spjData.find(i => String(i.id) === String(activeSelectedId)); if(!item) return;
    if (!bisaEditItem(item)) { showToast('Anda tidak memiliki hak mengubah pengajuan ini.', 'error'); return; }
    isEditMode = true; editIdTarget = item.id;
    const existingSukses = document.getElementById('pesanSuksesDiv'); if(existingSukses) existingSukses.remove();
    document.getElementById('formNewSpj').classList.remove('hidden');
    
    try { 
        let rawTglStr = String(item.createdAt || '');
        if (rawTglStr.includes('T')) {
            const parts = rawTglStr.split('T'); let [y, m, dNum] = parts[0].split('-').map(Number);
            let jamUTC = parseInt(parts[1].substring(0, 2), 10);
            let realDate = new Date(y, m - 1, dNum); if (jamUTC >= 12) realDate.setDate(realDate.getDate() + 1); 
            const fDay = String(realDate.getDate()).padStart(2, '0'); const fMonth = String(realDate.getMonth() + 1).padStart(2, '0');
            const fYear = realDate.getFullYear();
            document.getElementById('inputTanggal').value = `${fYear}-${fMonth}-${fDay}`;
        } else if (rawTglStr.includes('/')) { let parts = rawTglStr.split('/'); document.getElementById('inputTanggal').value = `${parts[2]}-${parts[1]}-${parts[0]}`; } 
        else { document.getElementById('inputTanggal').value = rawTglStr; }
    } catch(e){}

    const selJenisEdit = document.getElementById('inputJenisSurat');
    selJenisEdit.value = item.jenisSurat || 'GU';
    selJenisEdit.style.pointerEvents = 'none';
    selJenisEdit.tabIndex = -1;
    selJenisEdit.classList.add('bg-slate-100');
    if (item.jenisSurat === 'LS') {
        const selSrc = document.getElementById('inputSumberLs');
        if (selSrc) { selSrc.value = item.kodeBap ? 'BAP' : 'NON_BAP'; selSrc.disabled = true; }
        const selJlr = document.getElementById('inputJalurLs');
        if (selJlr) selJlr.value = item.jalurLs || 'PIHAK_KETIGA';
    }
    ubahLabelNpdKontrak();
    document.getElementById('inputNpd').value = item.npd; document.getElementById('inputPptk').value = item.pptk;
    document.getElementById('inputUnitKerja').value = item.unitKerja; document.getElementById('inputEmail').value = item.emailPptk; document.getElementById('inputWa').value = item.wa;
    isiDropdownProgram(); setSelectValue(document.getElementById('inputProgram'), item.program); updateKegiatanDropdown(); setSelectValue(document.getElementById('inputKegiatan'), item.kegiatan); updateSubkegiatanDropdown(); setSelectValue(document.getElementById('inputSubkegiatan'), item.subKegiatan);
    document.getElementById('inputNominal').value = item.nominal; document.getElementById('inputUraian').value = item.uraian;
    if (item.jenisSurat === 'LS') {
        const inputCv = document.getElementById('inputCv'); const inputTahap = document.getElementById('inputTahap');
        if(inputCv) inputCv.value = item.namaCv || ""; if(inputTahap) setSelectValue(inputTahap, item.tahap || (item.kodeBap ? "UM" : "100%"));
    }
    
    perbaruiInfoPaguSubkegForm();
    document.getElementById('btnSubmitNew').innerText = "Simpan Perubahan (Edit)";
    closeModal('modalVerify'); openModal('modalNewSpj');
}

let _sedangUpdateStatus = false;
function actionSetujui() {
    if (_sedangUpdateStatus) return;
    if (!bisaVerifikasi()) {
        showToast('Hanya role VERIFIKATOR (PPK-SKPD) yang berwenang menyetujui pengajuan SPJ.', 'warning');
        return;
    }
    const item = spjData.find(i => String(i.id) === String(activeSelectedId));
    if (cekBapMenungguJaminan(item)) {
        showToast('Tombol SETUJUI terkunci: BAP masih berstatus Jaminan Pemeliharaan Menyusul (Nomor & Tanggal BAP belum terbit). Lengkapi dulu di Modul BAP LS.', 'warning');
        return;
    }
    pendingStatusChange = 'DISETUJUI';
    prosesUpdateStatusAksi();
}
function toggleActionForm(type) {
    if (_sedangUpdateStatus) return;
    const item = spjData.find(i => String(i.id) === String(activeSelectedId));
    if (!item) return;

    if (type === 'SUDAH DIPINDAHBUKUKAN' && typeof PB !== 'undefined') {
        if (typeof bisaKelolaPb === 'function' && !bisaKelolaPb()) {
            showToast('Hanya role BENDAHARA atau SUPER_ADMIN yang dapat memproses Pemindahbukuan (PB).', 'warning');
            return;
        }
        const isLsBen = String(item.jenisSurat) === 'LS' && String(item.jalurLs || '') === 'BENDAHARA';
        if (isLsBen) {
            if (item.status !== 'CAIR_SP2D') {
                showToast('SPJ LS Bendahara hanya dapat dipindahbukukan setelah berstatus CAIR_SP2D.', 'warning');
                return;
            }
        } else if (item.status !== 'DISETUJUI') {
            showToast('Hanya SPJ GU berstatus DISETUJUI yang dapat diproses ke Modul Pindahbuku.', 'warning');
            return;
        }
        PB.bukaDariSpj(activeSelectedId);
        return;
    }
    if ((type === 'REVISI' || type === 'DITOLAK') && !bisaVerifikasi()) {
        showToast('Hanya role VERIFIKATOR (PPK-SKPD) yang berwenang meminta revisi atau menolak pengajuan SPJ.', 'warning');
        return;
    }
    if (type === 'PROSES_SPM' && !(typeof bisaInputSpm === 'function' && bisaInputSpm())) {
        showToast('Hanya STAFF_PPK, BENDAHARA, atau SUPER_ADMIN yang dapat mencatat No. & Tgl SPM.', 'warning');
        return;
    }
    if (type === 'CAIR_SP2D' && !(typeof bisaInputSp2d === 'function' && bisaInputSp2d())) {
        showToast('Hanya BENDAHARA, STAFF_KEUANGAN, STAFF_PPK, atau SUPER_ADMIN yang dapat mencatat No. & Tgl SP2D.', 'warning');
        return;
    }

    pendingStatusChange = type;
    document.getElementById('revisiContainer').classList.add('hidden');
    document.getElementById('pindahbukuContainer').classList.add('hidden');
    if (document.getElementById('spmContainer')) document.getElementById('spmContainer').classList.add('hidden');
    if (document.getElementById('sp2dContainer')) document.getElementById('sp2dContainer').classList.add('hidden');
    document.getElementById('confirmActionContainer').classList.remove('hidden');

    const todayIso = new Date().toISOString().slice(0, 10);
    if (type === 'REVISI' || type === 'DITOLAK') {
        document.getElementById('revisiContainer').classList.remove('hidden');
    } else if (type === 'PROSES_SPM') {
        document.getElementById('spmContainer').classList.remove('hidden');
        document.getElementById('spmNoInput').value = item.noSpm || '';
        document.getElementById('spmTglInput').value = item.tglSpm || todayIso;
    } else if (type === 'CAIR_SP2D') {
        document.getElementById('sp2dContainer').classList.remove('hidden');
        document.getElementById('sp2dNoInput').value = item.noSp2d || '';
        document.getElementById('sp2dTglInput').value = item.tglSp2d || todayIso;
    }
    
    const modalContent = document.getElementById('modalVerify');
    modalContent.scrollTo({ top: modalContent.scrollHeight, behavior: 'smooth' });
}

function prosesUpdateStatusAksi() {
    if (_sedangUpdateStatus) return;
    let payload = { action: 'update_status', id: activeSelectedId, status: pendingStatusChange, noPb: '', tglPb: '', catatanRevisi: '', buktiPb: '', noSpm: '', tglSpm: '', noSp2d: '', tglSp2d: '' };
    if (pendingStatusChange === 'REVISI' || pendingStatusChange === 'DITOLAK') {
        payload.catatanRevisi = document.getElementById('catatanRevisiInput').value;
        if (!payload.catatanRevisi) { showToast('Catatan wajib diisi!', 'warning'); return; }
    } else if (pendingStatusChange === 'PROSES_SPM') {
        payload.noSpm = (document.getElementById('spmNoInput').value || '').trim();
        payload.tglSpm = (document.getElementById('spmTglInput').value || '').trim();
        if (!payload.noSpm || !payload.tglSpm) { showToast('Nomor SPM dan Tanggal SPM wajib diisi!', 'warning'); return; }
    } else if (pendingStatusChange === 'CAIR_SP2D') {
        payload.noSp2d = (document.getElementById('sp2dNoInput').value || '').trim();
        payload.tglSp2d = (document.getElementById('sp2dTglInput').value || '').trim();
        if (!payload.noSp2d || !payload.tglSp2d) { showToast('Nomor SP2D dan Tanggal SP2D wajib diisi!', 'warning'); return; }
    } else if (pendingStatusChange === 'SUDAH DIPINDAHBUKUKAN') {
        payload.noPb = document.getElementById('noPbInput').value;
        payload.tglPb = document.getElementById('tglPbInput').value;
        payload.buktiPb = document.getElementById('buktiPbInput').value;
        if (!payload.noPb || !payload.tglPb) { showToast('No PB & Tgl wajib diisi!', 'warning'); return; }
    }
    
    _sedangUpdateStatus = true;
    const semuaBtnIds = ['btnSetuju', 'btnRevisi', 'btnTolak', 'btnCatatSpm', 'btnCatatSp2d', 'btnPb', 'btnEditTeksVerif', 'btnConfirmAction'];
    semuaBtnIds.forEach(id => { const el = document.getElementById(id); if (el) el.disabled = true; });

    const isSetuju = pendingStatusChange === 'DISETUJUI';
    const btnSetuju = document.getElementById('btnSetuju');
    const btnConfirm = document.getElementById('btnConfirmAction');
    const asliSetuju = btnSetuju ? btnSetuju.innerHTML : '';
    const asliConfirm = btnConfirm ? btnConfirm.innerHTML : 'Simpan';

    if (isSetuju && btnSetuju) {
        btnSetuju.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> PROSES...';
    } else if (btnConfirm) {
        btnConfirm.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-1"></i>MEMPROSES...';
    }

    const labelStatus = isSetuju ? 'Menyetujui & mengirim email notifikasi...' : 'Menyimpan perubahan status SPJ...';
    apiPost(payload, { label: labelStatus })
    .then(res => {
        if(res.status === 'success') {
            showToast(`Sukses memperbarui status.`);
            document.getElementById('confirmActionContainer').classList.add('hidden');
            return tarikDataDariServer(true).then(() => { bukaModalVerifikasi(activeSelectedId); });
        } else {
            showToast("GAGAL UPDATE:\n" + res.message, 'error');
        }
    })
    .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast("KONEKSI TERPUTUS:\n" + err.message, 'error'); })
    .finally(() => {
        _sedangUpdateStatus = false;
        semuaBtnIds.forEach(id => { const el = document.getElementById(id); if (el) el.disabled = false; });
        if (isSetuju && btnSetuju) btnSetuju.innerHTML = asliSetuju;
        if (btnConfirm) btnConfirm.innerHTML = asliConfirm;
    });
}

function kirimEmailManual() {
    if(!activeSelectedId) return;
    const btn = document.getElementById('btnSendEmailManual');
    if(btn) { btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Mengirim...'; btn.disabled = true; }

    apiPost({ action: 'resend_email', id: activeSelectedId })
    .then(res => {
        if(res.status === 'success') { showToast("Email Notifikasi Berhasil Terkirim!"); }
        else { showToast("Gagal kirim email: " + (res.message || "Email PPTK tidak valid"), 'error'); }
    })
    .catch(err => showToast("Koneksi gagal saat mengirim email.", 'error'))
    .finally(() => { if(btn) { btn.innerHTML = '<i class="fa-solid fa-envelope"></i> KIRIM NOTIFIKASI EMAIL KE PPTK'; btn.disabled = false; } });
}

// ================== UNGGAH BERKAS ==================
// Dua pilihan: (1) Upload Langsung (<= 10 MB, tersimpan otomatis ke folder Drive) dan
// (2) Upload via Google Form (> 10 MB; ID Pengajuan terisi otomatis, diarsipkan otomatis oleh trigger).
const EKSTENSI_BOLEH = ['pdf', 'jpg', 'jpeg', 'png', 'doc', 'docx', 'xls', 'xlsx'];
const MAKS_BYTE_UNGGAH = 10 * 1024 * 1024;
const ACCEPT_UNGGAH = '.pdf,.jpg,.jpeg,.png,.doc,.docx,.xls,.xlsx';

// ---------- Animasi proses unggah ----------
const IKON_PROSES = `<div style="position:absolute;inset:0;border-radius:50%;border:5px solid #dbeafe"></div>
    <div style="position:absolute;inset:0;border-radius:50%;border:5px solid #2563eb;border-top-color:transparent;animation:unggahPutar .9s linear infinite"></div>
    <i class="fa-solid fa-cloud-arrow-up" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#2563eb;font-size:18px"></i>`;
const IKON_OK = `<div class="unggah-ok" style="position:absolute;inset:0;border-radius:50%;background:#059669;display:flex;align-items:center;justify-content:center;color:#fff;font-size:26px"><i class="fa-solid fa-check"></i></div>`;

function siapkanOverlayUnggah() {
    if (document.getElementById('overlayUnggah')) return;
    const st = document.createElement('style');
    st.textContent = `@keyframes unggahPutar{to{transform:rotate(360deg)}}
        @keyframes unggahGeser{0%{transform:translateX(-110%)}100%{transform:translateX(360%)}}
        @keyframes unggahMuncul{0%{transform:scale(.4);opacity:0}70%{transform:scale(1.12)}100%{transform:scale(1);opacity:1}}
        .unggah-bar{width:30%;animation:unggahGeser 1.2s ease-in-out infinite}
        .unggah-ok{animation:unggahMuncul .4s ease-out}`;
    document.head.appendChild(st);
    const el = document.createElement('div'); el.id = 'overlayUnggah';
    el.style.cssText = 'display:none;position:fixed;inset:0;z-index:500;background:rgba(16,29,56,.6);backdrop-filter:blur(2px);align-items:center;justify-content:center;padding:16px';
    el.innerHTML = `<div style="background:#fff;border-radius:14px;box-shadow:0 20px 50px rgba(0,0,0,.35);width:100%;max-width:360px;padding:26px;text-align:center">
        <div id="ovIkon" style="position:relative;width:60px;height:60px;margin:0 auto 12px"></div>
        <div id="ovJudul" style="font-weight:700;color:#1e293b;font-size:15px"></div>
        <div id="ovTahap" style="font-size:12px;color:#2563eb;margin-top:4px;font-weight:600;min-height:16px"></div>
        <div id="ovNama" style="font-size:11px;color:#64748b;margin-top:4px;word-break:break-all;min-height:14px"></div>
        <div style="height:8px;background:#e2e8f0;border-radius:99px;margin-top:16px;overflow:hidden"><div id="ovBar" style="height:100%;border-radius:99px"></div></div>
        <div id="ovCatatan" style="font-size:11px;color:#94a3b8;margin-top:12px">Mohon jangan menutup halaman ini</div></div>`;
    document.body.appendChild(el);
}
function ovMulai() {
    siapkanOverlayUnggah();
    document.getElementById('ovIkon').innerHTML = IKON_PROSES;
    document.getElementById('ovJudul').textContent = 'Sedang mengunggah...';
    document.getElementById('ovTahap').textContent = 'Menyiapkan...';
    document.getElementById('ovNama').textContent = '';
    document.getElementById('ovCatatan').textContent = 'Mohon jangan menutup halaman ini';
    const bar = document.getElementById('ovBar'); bar.className = 'unggah-bar'; bar.style.width = ''; bar.style.background = 'linear-gradient(90deg,#3b82f6,#2563eb)';
    document.getElementById('overlayUnggah').style.display = 'flex';
}
function ovFile(i, total, nama) {
    document.getElementById('ovJudul').textContent = total > 1 ? 'Mengunggah berkas ' + i + ' dari ' + total : 'Sedang mengunggah...';
    document.getElementById('ovNama').textContent = nama;
}
function ovTahap(teks) { const el = document.getElementById('ovTahap'); if (el) el.textContent = teks; }
function ovTutup() { const el = document.getElementById('overlayUnggah'); if (el) el.style.display = 'none'; }
// Tampilkan hasil sebentar (centang animasi) lalu tutup
function ovSelesai(ok, gagal) {
    const bar = document.getElementById('ovBar'); bar.className = ''; bar.style.width = '100%';
    if (ok > 0) {
        document.getElementById('ovIkon').innerHTML = IKON_OK; bar.style.background = '#059669';
        document.getElementById('ovJudul').textContent = gagal ? ok + ' berkas berhasil, ' + gagal + ' gagal' : (ok > 1 ? ok + ' berkas berhasil diunggah' : 'Berhasil diunggah');
        document.getElementById('ovTahap').textContent = 'Tersimpan di Google Drive'; document.getElementById('ovNama').textContent = '';
        document.getElementById('ovCatatan').textContent = '';
        return new Promise(r => setTimeout(() => { ovTutup(); r(); }, 1200));
    }
    ovTutup(); return Promise.resolve();
}

// ---------- Unggah langsung ----------
function bacaFileBase64(file) {
    return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1] || '');
        r.onerror = () => reject(new Error('Gagal membaca file "' + file.name + '".'));
        r.readAsDataURL(file);
    });
}

function pesanFileBesar(daftarNama) {
    return 'File berikut lebih dari 10 MB sehingga tidak bisa diunggah langsung:\n- ' + daftarNama.join('\n- ') +
        '\n\nGunakan tombol "Upload via Google Form" untuk file di atas 10 MB (ID Pengajuan akan terisi otomatis).';
}

// onTahap(teks) opsional: dipakai untuk memperbarui animasi proses
async function unggahSatuFile(idSpj, slot, file, onTahap, gantiSlot = true) {
    const ext = (file.name.includes('.') ? file.name.split('.').pop() : '').toLowerCase();
    if (!EKSTENSI_BOLEH.includes(ext)) throw new Error('"' + file.name + '": tipe file tidak diizinkan (PDF, JPG, PNG, DOC, DOCX, XLS, XLSX).');
    if (file.size > MAKS_BYTE_UNGGAH) throw new Error('"' + file.name + '": lebih dari 10 MB. Gunakan Upload via Google Form.');
    if (onTahap) onTahap('Membaca file...');
    const data = await bacaFileBase64(file);
    if (onTahap) onTahap('Mengirim & menyimpan ke Google Drive...');
    const res = await apiPost({ action: 'upload_berkas', id: idSpj, slot: slot, nama: file.name, data: data, gantiSlot: gantiSlot });
    if (res.status !== 'success') throw new Error('"' + file.name + '": ' + (res.message || 'gagal diunggah.'));
    return res;
}

function sinkronBerkasDrive() {
    if (!activeSelectedId) return;
    const btn = document.getElementById('btnSyncDriveSpj');
    const asli = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memindai...'; }
    apiPost({ action: 'sync_drive_berkas', id: activeSelectedId })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal memindai Drive: ' + (res.message || ''), 'error'); return; }
            if (!res.ditemukan) {
                showToast(res.message || 'Tidak ditemukan file baru di folder Drive untuk ID SPJ ini.', 'info');
                return;
            }
            showToast(`Ditemukan & ditautkan ${res.ditemukan} file baru dari Google Drive!`, 'success');
            return tarikDataDariServer(true).then(() => bukaModalVerifikasi(activeSelectedId));
        })
        .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi terputus: ' + err.message, 'error'); })
        .finally(() => { if (btn) { btn.disabled = false; btn.innerHTML = asli; } });
}

// Dari modal detail: pilih file lalu unggah
function pilihBerkas(idSpj, slot) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.multiple = true; inp.accept = ACCEPT_UNGGAH;
    inp.onchange = async () => {
        const semua = Array.from(inp.files || []); if (!semua.length) return;
        const besar = semua.filter(f => f.size > MAKS_BYTE_UNGGAH), layak = semua.filter(f => f.size <= MAKS_BYTE_UNGGAH);
        if (besar.length) await tampilPeringatan('Ukuran File Melebihi 10 MB', pesanFileBesar(besar.map(f => f.name)), 'warning');
        if (!layak.length) return;

        ovMulai();
        let ok = 0; const gagal = [];
        for (let i = 0; i < layak.length; i++) {
            ovFile(i + 1, layak.length, layak[i].name);
            try { await unggahSatuFile(idSpj, slot, layak[i], ovTahap, i === 0); ok++; }
            catch (e) { if (String(e.message) === 'Sesi berakhir') { ovTutup(); return; } gagal.push(e.message); }
        }
        ovTahap('Memperbarui daftar berkas...');
        await tarikDataDariServer(true);
        await ovSelesai(ok, gagal.length);
        if (gagal.length) await tampilPeringatan('Sebagian Berkas Gagal Diunggah', gagal.join('\n'), 'danger');
        if (ok) showToast(ok + ' berkas berhasil diunggah.');
        if (String(activeSelectedId) === String(idSpj)) bukaModalVerifikasi(idSpj);
    };
    inp.click();
}

// Panel unggah pada layar "berhasil disimpan": dua pilihan
function panelUploadHtml(idSpj, jenis) {
    const l1 = jenis === 'LS' ? 'Kwitansi' : 'Dokumen Keuangan';
    const l2 = jenis === 'LS' ? 'Berkas Pencairan LS' : 'Dokumen SPJ GU';
    const kotak = (slot, label, no) => `<div><label class="block text-xs font-bold text-slate-700 mb-1">${no}. ${label}</label>
        <input type="file" id="fileUp_${slot}" multiple accept="${ACCEPT_UNGGAH}" class="block w-full text-xs text-slate-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border-0 file:bg-blue-100 file:text-blue-700 file:font-bold">
        <div id="statusUp_${slot}" class="text-[11px] mt-1 space-y-0.5"></div></div>`;
    return `<div class="text-left bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3 mb-3">
        <p class="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded p-2"><strong>PENTING:</strong> pengajuan belum lengkap sebelum berkas diunggah. Pilih salah satu cara di bawah.</p>
        <div class="text-[11px] font-bold text-slate-600">Pilihan 1 &mdash; Upload langsung <span class="font-normal text-slate-500">(maks. 10 MB per berkas; PDF/JPG/PNG/Word/Excel)</span></div>
        ${kotak('keuangan', l1, 1)}${kotak('spj', l2, 2)}
        <button type="button" id="btnUnggahPanel" onclick="unggahDariPanel('${escapeHtml(idSpj)}')" class="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-md text-sm"><i class="fa-solid fa-cloud-arrow-up me-2"></i> Unggah Berkas</button>
        ${(typeof adaFormUploadAktif === 'function' ? adaFormUploadAktif(jenis) : true) ? `
        <div class="flex items-center gap-2 text-[10px] text-slate-400"><div class="flex-1 h-px bg-slate-200"></div>ATAU<div class="flex-1 h-px bg-slate-200"></div></div>
        <div class="text-[11px] font-bold text-slate-600">Pilihan 2 &mdash; Untuk file lebih dari 10 MB</div>
        <a href="${escapeHtml(urlFormUploadAktif(jenis, idSpj))}" onclick="tandaiUploadGForm('${escapeHtml(idSpj)}')" target="_blank" rel="noopener noreferrer" class="block w-full text-center py-2.5 bg-white border-2 border-blue-600 text-blue-700 hover:bg-blue-50 font-bold rounded-lg text-sm"><i class="fa-solid fa-arrow-up-right-from-square me-2"></i> Upload via Google Form</a>
        <p class="text-[10px] text-slate-500 leading-relaxed">ID Pengajuan terisi otomatis. Setelah mengirim Form lalu kembali ke tab ini, aplikasi akan <b>otomatis menyinkronkan</b> berkas dalam beberapa detik.</p>` : `
        <p class="text-[10px] text-slate-500 bg-white border border-slate-200 rounded p-2 leading-relaxed"><i class="fa-solid fa-circle-info text-blue-500 me-1"></i>Upload via Google Form (&gt; 10 MB) untuk TA ${escapeHtml(String((typeof CONFIG !== 'undefined' && CONFIG.TAHUN_ANGGARAN) || ''))} belum diaktifkan. Kompres atau pecah berkas menjadi &le; 10 MB per file lalu gunakan tombol <b>Unggah Berkas</b> di atas.</p>`}
        <button type="button" onclick="closeModal('modalNewSpj')" class="w-full text-xs text-slate-500 hover:text-slate-800 underline">Unggah nanti (lewat tombol Detail pada tabel)</button>
    </div>`;
}

async function unggahDariPanel(idSpj) {
    const btn = document.getElementById('btnUnggahPanel');
    const antrean = [];
    for (const slot of ['keuangan', 'spj']) {
        const st = document.getElementById('statusUp_' + slot); st.innerHTML = '';
        Array.from(document.getElementById('fileUp_' + slot).files || []).forEach(f => {
            const baris = document.createElement('div'); st.appendChild(baris);
            if (f.size > MAKS_BYTE_UNGGAH) { baris.className = 'text-red-600'; baris.textContent = '✖ ' + f.name + ' lebih dari 10 MB: gunakan Upload via Google Form'; }
            else { baris.className = 'text-slate-500'; baris.textContent = '• ' + f.name + ' (menunggu)'; antrean.push({ slot, f, baris }); }
        });
    }
    if (!antrean.length) { showToast('Pilih minimal satu berkas (maks. 10 MB per berkas) terlebih dahulu.', 'warning'); return; }

    btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin me-2"></i> Mengunggah...';
    ovMulai();
    let ok = 0, gagal = 0;
    for (let i = 0; i < antrean.length; i++) {
        const { slot, f, baris } = antrean[i];
        ovFile(i + 1, antrean.length, f.name);
        baris.className = 'text-blue-600'; baris.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> ' + escapeHtml(f.name);
        try { await unggahSatuFile(idSpj, slot, f, ovTahap); baris.className = 'text-emerald-600'; baris.textContent = '✔ ' + f.name; ok++; }
        catch (e) { if (String(e.message) === 'Sesi berakhir') { ovTutup(); return; } baris.className = 'text-red-600'; baris.textContent = '✖ ' + e.message; gagal++; }
    }
    ovTahap('Memperbarui data...');
    await tarikDataDariServer(true);
    await ovSelesai(ok, gagal);
    btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up me-2"></i> Unggah Berkas';
    if (ok) showToast(ok + ' berkas tersimpan di Drive' + (gagal ? ' (' + gagal + ' gagal)' : '.'));
}

// ================== HAPUS PENGAJUAN SPJ GU / LS (SUPER_ADMIN saja) ==================
// Tombol hanya dirender untuk SUPER_ADMIN (renderTabelSpj); server memvalidasi ulang role sebelum menghapus.
async function hapusPengajuan(id, btn) {
    if (sesiAktif.role !== 'SUPER_ADMIN') return;
    const item = spjData.find(x => String(x.id) === String(id));
    if (!item) { showToast('Data pengajuan tidak ditemukan. Muat ulang halaman.', 'error'); return; }
    const jenis = String(item.jenisSurat || 'GU');
    const detailList = [
        [jenis === 'LS' ? 'No. Kontrak' : 'No. NPD', `${item.npd || '-'} [${item.id}]`],
        ['PPTK / Status', `${item.pptk || '-'} (${item.status || '-'})`],
        ['Nominal', formatRupiah(item.nominal)],
        ['Uraian', String(item.uraian || '-').slice(0, 100)]
    ];
    if (jenis === 'LS' && item.namaCv) detailList.splice(2, 0, ['Penyedia', item.namaCv]);

    const bisaHapusPermanen = (item.status === 'BELUM_DIPROSES' && !item.noSpm && !item.noSp2d);
    let alasanBatal = '';
    if (bisaHapusPermanen) {
        const ok = await tanyaKonfirmasi({
            judul: `Hapus Permanen SPJ ${jenis} (BELUM_DIPROSES)?`,
            pesan: 'Karena pengajuan ini belum diverifikasi/diproses, data dapat dihapus permanen dari database server.',
            detailList,
            catatan: 'Berkas yang sudah terlanjur diunggah di Google Drive tidak ikut terhapus.',
            labelYa: 'Ya, Hapus Permanen',
            tipe: 'danger'
        });
        if (!ok) return;
    } else {
        alasanBatal = await tanyaAlasanVoid({
            judul: `Batalkan (Void) SPJ ${jenis}?`,
            pesan: 'Pengajuan ini sudah masuk proses/verifikasi. Demi kepatuhan SPIP, baris tetap disimpan berstatus DIBATALKAN (Void), tidak mengurangi pagu, dan Nomor NPD/BAP dibebaskan untuk pengajuan ulang.',
            detailList
        });
        if (!alasanBatal) return;
    }

    const awal = btn ? btn.innerHTML : '';
    if (btn) { btn.disabled = true; btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i>'; }
    apiPost({ action: 'delete_pengajuan', id: item.id, alasanBatal })
        .then(res => {
            if (res.status !== 'success') { showToast('Gagal memproses: ' + res.message, 'error'); if (btn) { btn.disabled = false; btn.innerHTML = awal; } return; }
            if (res.mode === 'void') {
                item.status = 'DIBATALKAN';
                item.alasanBatal = alasanBatal;
                showToast('Pengajuan berhasil dibatalkan (status DIBATALKAN / Void tercatat di audit).');
            } else {
                spjData = spjData.filter(x => String(x.id) !== String(item.id));
                showToast('Pengajuan BELUM_DIPROSES berhasil dihapus permanen.');
            }
            if (res.realisasi) realisasiPagu = res.realisasi;
            koreksiHalamanSpj();
            renderTabelSpj(); hitungAnggaran();
            if (typeof BAP !== 'undefined') BAP.renderTabel();
            tarikDataDariServer(true);
        })
        .catch(err => { if (String(err.message) !== 'Sesi berakhir') showToast('Koneksi terputus: ' + err.message, 'error'); if (btn) { btn.disabled = false; btn.innerHTML = awal; } });
}
// Bila halaman aktif menjadi kosong setelah penghapusan, mundur satu halaman
function koreksiHalamanSpj() {
    const maks = Math.max(1, Math.ceil(getFilteredSpjData().length / rowsPerPage));
    if (currentPage > maks) currentPage = maks;
}

// ================== AUTO-REFRESH OTOMATIS SETELAH UPLOAD VIA GOOGLE FORM ==================
let _menungguUploadGForm = null;
let _timerAutoSyncGForm = [];

function _sidikLampiranSpj(idSpj) {
    const it = (spjData || []).find(x => String(x.id) === String(idSpj));
    if (!it) return '';
    return [it.linkKeuangan || '', it.linkSpj || '', it.linkRevisi || '', it.status || ''].join('||');
}

function tandaiUploadGForm(idSpj) {
    if (!idSpj) return;
    _menungguUploadGForm = {
        id: String(idSpj),
        waktu: Date.now(),
        sidikAwal: _sidikLampiranSpj(idSpj),
        sedangCek: false
    };
}

function _bersihkanTimerGForm() {
    _timerAutoSyncGForm.forEach(t => clearTimeout(t));
    _timerAutoSyncGForm = [];
}

function _cekOtomatisSetelahGForm() {
    if (!_menungguUploadGForm || _menungguUploadGForm.sedangCek) return;
    const info = _menungguUploadGForm;
    // Batas tunggu maksimal 15 menit sejak klik tombol Form
    if (Date.now() - info.waktu > 15 * 60 * 1000) {
        _menungguUploadGForm = null;
        return;
    }
    info.sedangCek = true;
    _bersihkanTimerGForm();

    // Cek berjenjang (1.5s, 4.5s, 8.5s) karena trigger Google Form -> Drive -> Supabase butuh ±2-6 detik
    const jadwalMs = [1500, 4500, 8500];
    let selesai = false;

    jadwalMs.forEach((delay, idx) => {
        const tm = setTimeout(async () => {
            if (selesai || !sessionStorage.getItem('sesi_token')) return;
            try {
                await tarikDataDariServer(true);
                const sidikBaru = _sidikLampiranSpj(info.id);
                if (sidikBaru && sidikBaru !== info.sidikAwal) {
                    selesai = true;
                    _bersihkanTimerGForm();
                    _menungguUploadGForm = null;
                    if (String(activeSelectedId) === info.id) {
                        const modalEl = document.getElementById('modalVerify');
                        if (modalEl && !modalEl.classList.contains('hidden')) bukaModalVerifikasi(info.id);
                    }
                    showToast('Berkas dari Google Form berhasil tersinkronisasi otomatis!', 'success', 4000);
                } else if (idx === jadwalMs.length - 1) {
                    _menungguUploadGForm = null;
                }
            } catch (e) {
                if (idx === jadwalMs.length - 1) _menungguUploadGForm = null;
            }
        }, delay);
        _timerAutoSyncGForm.push(tm);
    });
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') _cekOtomatisSetelahGForm();
});
window.addEventListener('focus', () => {
    _cekOtomatisSetelahGForm();
});

