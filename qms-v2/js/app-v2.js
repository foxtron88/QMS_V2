/**
 * QMS Portal v2 — Application Logic
 * State management, CRUD, Table rendering, Pagination, Modals
 */

// ============================================
// STATE (Simulated Database via localStorage)
// ============================================
const DB_KEY = 'qms_v2_questions';

let db = {
    questions: []
};

function loadDB() {
    try {
        const stored = localStorage.getItem(DB_KEY);
        if (stored) {
            db = JSON.parse(stored);
        } else {
            // Seed sample data on first run
            db.questions = SEED_DATA;
            saveDB();
        }
    } catch(e) {
        db = { questions: [] };
    }
}

function saveDB() {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// ============================================
// SEED DATA (Sample Questions)
// ============================================
const SEED_DATA = [
    {
        id: 'q_001', member: 'API', cabang: 'Bandara Soekarno Hatta',
        journey: 'Check-in Area', touchpoint: 'Petugas Konter',
        parameter: 'Reliability', pilar: 'People',
        teksPertanyaan: 'Apakah petugas konter check-in memberikan pelayanan yang tepat waktu tanpa membuat penumpang menunggu lebih dari 5 menit?',
        createdAt: new Date().toISOString()
    },
    {
        id: 'q_002', member: 'API', cabang: 'Bandara Juanda',
        journey: 'Security Check', touchpoint: 'Petugas Keamanan',
        parameter: 'Assurance', pilar: 'People',
        teksPertanyaan: 'Apakah petugas keamanan bersikap profesional dan sopan selama proses pemeriksaan berlangsung?',
        createdAt: new Date().toISOString()
    },
    {
        id: 'q_003', member: 'IAS', cabang: 'Bandara Ngurah Rai',
        journey: 'Boarding Lounge', touchpoint: 'Fasilitas Ruang Tunggu',
        parameter: 'Tangible', pilar: 'Product',
        teksPertanyaan: 'Apakah kursi dan fasilitas ruang tunggu tersedia dalam kondisi bersih, terawat, dan mencukupi untuk jumlah penumpang?',
        createdAt: new Date().toISOString()
    },
    {
        id: 'q_004', member: 'IAS', cabang: 'Bandara Kualanamu',
        journey: 'Way to Airport', touchpoint: 'Akses Jalan',
        parameter: 'Reliability', pilar: 'Process',
        teksPertanyaan: 'Apakah akses menuju bandara bebas dari hambatan besar seperti proyek jalan, penutupan jalur, atau kemacetan ekstrem?',
        createdAt: new Date().toISOString()
    },
    {
        id: 'q_005', member: 'ITDC', cabang: 'TMII',
        journey: 'Kedatangan', touchpoint: 'Loket Tiket',
        parameter: 'Responsiveness', pilar: 'Process',
        teksPertanyaan: 'Apakah antrian di loket tiket masuk ditangani secara efisien sehingga waktu tunggu tidak melebihi 10 menit?',
        createdAt: new Date().toISOString()
    },
];

// ============================================
// PAGINATION & FILTER STATE
// ============================================
let currentPage = 1;
const PAGE_SIZE = 10;
let filteredData = [];
let pendingDeleteId = null;
let pendingFormData = null;

// ============================================
// NAVIGATION
// ============================================
function switchPage(page, el) {
    document.querySelectorAll('.page').forEach(p => p.classList.add('hidden'));
    document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));

    const target = document.getElementById('page-' + page);
    if (target) target.classList.remove('hidden');
    if (el) el.classList.add('active');

    const labels = { dashboard: 'Dashboard', daftar: 'Daftar Pertanyaan', user: 'Management User' };
    document.getElementById('pageBreadcrumb').textContent = labels[page] || page;

    if (page === 'dashboard') updateDashboardStats();
}

function toggleSidebar() {
    document.getElementById('sidebar').classList.toggle('open');
}

// ============================================
// DASHBOARD STATS
// ============================================
function updateDashboardStats() {
    const qs = db.questions;
    document.getElementById('statTotal').textContent = qs.length;
    document.getElementById('statApi').textContent = qs.filter(q => q.member === 'API').length;
    document.getElementById('statIas').textContent = qs.filter(q => q.member === 'IAS').length;
    document.getElementById('statPeople').textContent = qs.filter(q => q.pilar === 'People').length;
}

// ============================================
// TABLE RENDERING
// ============================================
function renderTable() {
    const body = document.getElementById('tableBody');

    if (filteredData.length === 0) {
        body.innerHTML = `<tr><td colspan="9"><div class="empty-state">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            <p>Tidak ada pertanyaan ditemukan. Klik <strong>Tambah Pertanyaan Baru</strong> untuk memulai.</p>
        </div></td></tr>`;
        document.getElementById('tableInfo').textContent = 'Menampilkan 0 data';
        document.getElementById('pagination').innerHTML = '';
        return;
    }

    // Slice for current page
    const start = (currentPage - 1) * PAGE_SIZE;
    const end = start + PAGE_SIZE;
    const pageData = filteredData.slice(start, end);

    body.innerHTML = pageData.map((q, idx) => {
        const rowNum = start + idx + 1;
        const memberClass = `member-${q.member.toLowerCase()}`;
        const pilarClass = `pilar-${q.pilar.toLowerCase()}`;
        return `<tr>
            <td class="cell-number">${rowNum}</td>
            <td><span class="cell-member ${memberClass}">${q.member}</span></td>
            <td>${escHtml(q.cabang)}</td>
            <td>${escHtml(q.journey)}</td>
            <td>${escHtml(q.touchpoint)}</td>
            <td>${escHtml(q.parameter)}</td>
            <td><span class="badge-pilar ${pilarClass}">${q.pilar}</span></td>
            <td class="cell-question">${escHtml(q.teksPertanyaan)}</td>
            <td>
                <div class="cell-actions">
                    <button class="btn-tbl btn-tbl-edit" onclick="openEditForm('${q.id}')" title="Edit">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                    </button>
                    <button class="btn-tbl btn-tbl-del" onclick="openDeleteConfirm('${q.id}')" title="Hapus">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                    </button>
                </div>
            </td>
        </tr>`;
    }).join('');

    // Table info
    const total = filteredData.length;
    document.getElementById('tableInfo').textContent = 
        `Menampilkan ${start+1}–${Math.min(end, total)} dari ${total} pertanyaan`;

    renderPagination(total);
}

function renderPagination(total) {
    const pgEl = document.getElementById('pagination');
    const totalPages = Math.ceil(total / PAGE_SIZE);
    if (totalPages <= 1) { pgEl.innerHTML = ''; return; }

    let html = '';

    // Prev
    html += `<button class="pg-btn" ${currentPage === 1 ? 'disabled' : ''} onclick="goToPage(${currentPage-1})">‹</button>`;

    // Page numbers
    const range = getPageRange(currentPage, totalPages);
    range.forEach(p => {
        if (p === '...') {
            html += `<button class="pg-btn" disabled>…</button>`;
        } else {
            html += `<button class="pg-btn ${p === currentPage ? 'active' : ''}" onclick="goToPage(${p})">${p}</button>`;
        }
    });

    // Next
    html += `<button class="pg-btn" ${currentPage === totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage+1})">›</button>`;

    pgEl.innerHTML = html;
}

function getPageRange(current, total) {
    if (total <= 7) return Array.from({length: total}, (_, i) => i + 1);
    if (current <= 4) return [1, 2, 3, 4, 5, '...', total];
    if (current >= total - 3) return [1, '...', total-4, total-3, total-2, total-1, total];
    return [1, '...', current-1, current, current+1, '...', total];
}

function goToPage(page) {
    currentPage = page;
    renderTable();
}

// ============================================
// SEARCH & FILTER
// ============================================
function handleSearch() {
    const q = document.getElementById('searchInput').value.toLowerCase().trim();
    const member = document.getElementById('filterMember').value;
    const pilar = document.getElementById('filterPilar').value;

    filteredData = db.questions.filter(item => {
        const matchSearch = !q || [item.teksPertanyaan, item.journey, item.touchpoint, item.parameter, item.cabang]
            .some(f => f && f.toLowerCase().includes(q));
        const matchMember = !member || item.member === member;
        const matchPilar = !pilar || item.pilar === pilar;
        return matchSearch && matchMember && matchPilar;
    });

    currentPage = 1;
    renderTable();
}

// ============================================
// FORM — OPEN / CLOSE
// ============================================
function openCreateForm() {
    resetForm();
    document.getElementById('formPanelTitle').textContent = 'Tambah Pertanyaan Baru';
    document.getElementById('fEditId').value = '';
    showFormPanel();
}

function openEditForm(id) {
    const q = db.questions.find(x => x.id === id);
    if (!q) return;

    resetForm();
    document.getElementById('formPanelTitle').textContent = 'Edit Pertanyaan';
    document.getElementById('fEditId').value = id;
    document.getElementById('fMember').value = q.member;
    document.getElementById('fCabang').value = q.cabang;
    document.getElementById('fJourney').value = q.journey;
    document.getElementById('fTouchpoint').value = q.touchpoint;
    document.getElementById('fParameter').value = q.parameter;
    document.getElementById('fTeksPertanyaan').value = q.teksPertanyaan;

    const pilarRadio = document.querySelector(`input[name="fPilar"][value="${q.pilar}"]`);
    if (pilarRadio) pilarRadio.checked = true;

    showFormPanel();
}

function showFormPanel() {
    document.getElementById('formOverlay').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('fMember').focus(), 100);
}

function closeForm() {
    document.getElementById('formOverlay').classList.add('hidden');
    document.body.style.overflow = '';
    resetForm();
}

function closeFormIfBackdrop(e) {
    if (e.target === document.getElementById('formOverlay')) closeForm();
}

function resetForm() {
    const form = document.getElementById('questionForm');
    form.querySelectorAll('input:not([type="radio"]), select, textarea').forEach(el => {
        el.value = '';
        el.classList.remove('is-error');
    });
    form.querySelectorAll('input[type="radio"]').forEach(r => r.checked = false);
    ['fMember','fCabang','fJourney','fTouchpoint','fParameter','fPilar','fTeksPertanyaan'].forEach(id => {
        const errEl = document.getElementById('err-' + id);
        if (errEl) errEl.textContent = '';
    });
}

// ============================================
// FORM VALIDATION
// ============================================
function validateForm() {
    const fields = ['fMember', 'fCabang', 'fJourney', 'fTouchpoint', 'fParameter', 'fTeksPertanyaan'];
    let valid = true;

    fields.forEach(id => {
        const el = document.getElementById(id);
        const errEl = document.getElementById('err-' + id);
        const val = el.value.trim();
        if (!val) {
            el.classList.add('is-error');
            if (errEl) errEl.textContent = 'Field ini wajib diisi.';
            valid = false;
        } else {
            el.classList.remove('is-error');
            if (errEl) errEl.textContent = '';
        }
    });

    // Pilar radio
    const pilarSelected = document.querySelector('input[name="fPilar"]:checked');
    const errPilar = document.getElementById('err-fPilar');
    if (!pilarSelected) {
        if (errPilar) errPilar.textContent = 'Pilih salah satu pilar touch point.';
        valid = false;
    } else {
        if (errPilar) errPilar.textContent = '';
    }

    return valid;
}

// ============================================
// FORM SUBMIT → SHOW REVIEW MODAL
// ============================================
function handleFormSubmit() {
    if (!validateForm()) {
        // Scroll to first error
        const firstError = document.querySelector('.is-error');
        if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
    }

    // Gather data
    pendingFormData = {
        id: document.getElementById('fEditId').value || null,
        member: document.getElementById('fMember').value,
        cabang: document.getElementById('fCabang').value.trim(),
        journey: document.getElementById('fJourney').value.trim(),
        touchpoint: document.getElementById('fTouchpoint').value.trim(),
        parameter: document.getElementById('fParameter').value.trim(),
        pilar: document.querySelector('input[name="fPilar"]:checked').value,
        teksPertanyaan: document.getElementById('fTeksPertanyaan').value.trim(),
    };

    // Populate review modal
    document.getElementById('reviewQuestionText').textContent = `"${pendingFormData.teksPertanyaan}"`;

    const params = [
        { label: 'Member', value: pendingFormData.member },
        { label: 'Cabang', value: pendingFormData.cabang },
        { label: 'Journey', value: pendingFormData.journey },
        { label: 'Touchpoint', value: pendingFormData.touchpoint },
        { label: 'Parameter', value: pendingFormData.parameter },
        { label: 'Pilar Touch Point', value: pendingFormData.pilar },
    ];

    document.getElementById('reviewGrid').innerHTML = params.map(p => `
        <div class="review-param">
            <div class="review-param-label">${p.label}</div>
            <div class="review-param-value">${escHtml(p.value)}</div>
        </div>
    `).join('');

    document.getElementById('reviewDialog').showModal();
}

// ============================================
// SAVE QUESTION (after review)
// ============================================
function saveQuestion() {
    if (!pendingFormData) return;

    if (pendingFormData.id) {
        // Edit existing
        const idx = db.questions.findIndex(q => q.id === pendingFormData.id);
        if (idx !== -1) {
            db.questions[idx] = { ...db.questions[idx], ...pendingFormData, updatedAt: new Date().toISOString() };
        }
        showToast('Pertanyaan berhasil diperbarui!');
    } else {
        // Create new
        const newQ = {
            ...pendingFormData,
            id: 'q_' + Date.now() + '_' + Math.random().toString(36).substr(2, 5),
            createdAt: new Date().toISOString()
        };
        db.questions.unshift(newQ);
        showToast('Pertanyaan baru berhasil disimpan!');
    }

    saveDB();
    document.getElementById('reviewDialog').close();
    closeForm();
    pendingFormData = null;

    handleSearch();
}

// ============================================
// DELETE QUESTION
// ============================================
function openDeleteConfirm(id) {
    pendingDeleteId = id;
    const dialog = document.getElementById('confirmDialog');
    document.getElementById('btnConfirmDelete').onclick = confirmDelete;
    dialog.showModal();
}

function confirmDelete() {
    if (!pendingDeleteId) return;
    db.questions = db.questions.filter(q => q.id !== pendingDeleteId);
    saveDB();
    pendingDeleteId = null;
    document.getElementById('confirmDialog').close();
    handleSearch();
    showToast('Pertanyaan berhasil dihapus.', 'error');
}

// ============================================
// TOAST NOTIFICATION
// ============================================
function showToast(message, type = 'success') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    toast.className = `toast ${type === 'error' ? 'error' : ''}`;

    const icon = type === 'error'
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`;

    toast.innerHTML = `${icon}<span>${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        toast.style.transition = 'all 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}

// ============================================
// UTILITY
// ============================================
function escHtml(str) {
    if (!str) return '';
    return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function setTopbarDate() {
    const el = document.getElementById('topbarDate');
    if (!el) return;
    const now = new Date();
    el.textContent = now.toLocaleDateString('id-ID', { weekday:'long', day:'numeric', month:'long', year:'numeric' });
}

// Close form overlay on backdrop click
document.getElementById('formOverlay').addEventListener('click', function(e) {
    if (e.target === this) closeForm();
});

// Close dialogs on backdrop click (native dialog)
document.querySelectorAll('dialog').forEach(dialog => {
    dialog.addEventListener('click', function(e) {
        const rect = this.getBoundingClientRect();
        if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) {
            this.close();
        }
    });
});

// ============================================
// INIT
// ============================================
document.addEventListener('DOMContentLoaded', () => {
    loadDB();
    setTopbarDate();
    filteredData = [...db.questions];
    renderTable();
});
