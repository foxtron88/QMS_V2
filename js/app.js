/**
 * QMS Dashboard Application — Core Logic & Simulation Engine
 */

// Initialize default state in localStorage if not exists
const DEFAULT_CONFIGS = [
    {
        id: "config-toilet",
        title: "Pemeriksaan Kebersihan Toilet Lobby",
        type: "inspection",
        touchpoint: "product",
        area: "Lobby Utama",
        checkpoint: "Toilet Pria & Wanita",
        journey: "Fasilitas Umum",
        mandatory: true,
        questions: [
            { id: "q1", text: "Apakah lantai dalam keadaan kering dan bersih?", type: "single" },
            { id: "q2", text: "Apakah aroma toilet segar dan tidak berbau?", type: "single" },
            { id: "q3", text: "Apakah sabun cair dan tisu tersedia penuh?", type: "single" }
        ],
        locationCode: "LOBBY-TOILET-01"
    },
    {
        id: "config-service",
        title: "Audit Kecepatan Pelayanan Teller",
        type: "inspection",
        touchpoint: "process",
        area: "Banking Hall",
        checkpoint: "Counter Teller 1-3",
        journey: "Layanan Nasabah",
        mandatory: true,
        questions: [
            { id: "q_process", text: "Kecepatan transaksi penarikan tunai", type: "time" }
        ],
        locationCode: "HALL-TELLER-02"
    }
];

const DEFAULT_TICKETS = [
    {
        id: "TKT-1001",
        title: "Kerusakan Kran Air Wastafel",
        touchpoint: "product",
        location: "Toilet Lobby Utama",
        score: 50,
        status: "open", // open, progress, escalated, closed
        roleOwner: "supervisor", // supervisor, gm, ceo, cxho
        slaTotal: 300, // 5 minutes simulation
        slaRemaining: 210, // 3.5 minutes
        notes: "Kran air toilet nomor 2 bocor terus menerus, wasting water.",
        evidence: [],
        comments: [
            { user: "Officer (Budi)", role: "officer", text: "Ditemukan kran terus mengalir saat inspeksi.", time: "10:15" }
        ],
        dateCreated: "2026-07-08"
    },
    {
        id: "TKT-1002",
        title: "Antrean Teller Melebihi Batas 15 Menit",
        touchpoint: "process",
        location: "Banking Hall Teller",
        score: 0,
        status: "escalated",
        roleOwner: "gm",
        slaTotal: 600,
        slaRemaining: 80,
        notes: "Kecepatan rata-rata transaksi teller tercatat 18.5 menit (batas standar 5 menit). Terdapat penumpukan antrean.",
        evidence: [],
        comments: [
            { user: "Officer (Budi)", role: "officer", text: "Laporan pengukuran waktu 5 sampel di atas standar.", time: "09:30" },
            { user: "Supervisor (Anto)", role: "supervisor", text: "Kurang personil karena ada teller sakit. Mohon bantuan eskalasi.", time: "09:50" }
        ],
        dateCreated: "2026-07-08"
    },
    {
        id: "TKT-1003",
        title: "Penampilan Grooming Frontliner Kurang Rapi",
        touchpoint: "people",
        location: "Receptionist",
        score: 50,
        status: "closed",
        roleOwner: "supervisor",
        slaTotal: 120,
        slaRemaining: 0,
        notes: "Petugas resepsionis tidak mengenakan ID badge resmi.",
        evidence: ["data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100' height='100' viewBox='0 0 100 100'><rect width='100' height='100' fill='%2310b981'/><text x='50%' y='55%' font-family='sans-serif' font-size='10' fill='white' text-anchor='middle'>BUKTI FOTO</text></svg>"],
        comments: [
            { user: "Officer (Budi)", role: "officer", text: "ID Badge tertinggal di laci meja.", time: "08:15" },
            { user: "Supervisor (Anto)", role: "supervisor", text: "Sudah ditegur dan dipastikan memakai ID Badge cadangan. Kasus selesai.", time: "08:30" }
        ],
        dateCreated: "2026-07-08"
    }
];

// Load states or initialize
let baseConfigs = (typeof defaultMasterData !== 'undefined') ? defaultMasterData : DEFAULT_CONFIGS;
let configs = baseConfigs;
try {
    const savedConfigs = localStorage.getItem("configs");
    if (savedConfigs && savedConfigs !== "undefined") {
        configs = JSON.parse(savedConfigs);
    }
} catch (e) {
    console.error("Error loading configs:", e);
}

let tickets = DEFAULT_TICKETS;
try {
    const savedTickets = localStorage.getItem("tickets");
    if (savedTickets && savedTickets !== "undefined") {
        tickets = JSON.parse(savedTickets);
    }
} catch (e) {
    console.error("Error loading tickets:", e);
}

let surveyResults = [];
try {
    const savedSurvey = localStorage.getItem("surveyResults");
    if (savedSurvey && savedSurvey !== "undefined") {
        surveyResults = JSON.parse(savedSurvey);
    }
} catch (e) {
    console.error("Error loading surveyResults:", e);
}

let currentRole = localStorage.getItem("qms_current_role") || "supervisor"; // admin = supervisor

// State parameters for UI interaction
let activeView = "dashboard";
let selectedTicketId = null;
let currentTimer = null;
let timerSeconds = 0;
let timerLaps = [];
let currentUploadedImages = [];

// Save to storage helper
function saveState() {
    localStorage.setItem("configs", JSON.stringify(configs));
    localStorage.setItem("tickets", JSON.stringify(tickets));
    localStorage.setItem("surveyResults", JSON.stringify(surveyResults));
    localStorage.setItem("qms_current_role", currentRole);
}

// Show Alert Toast
function showToast(title, message, color = "var(--role-admin)") {
    const container = document.getElementById("toastContainer");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = "notification-toast";
    toast.style.setProperty("--toast-color", color);
    
    toast.innerHTML = `
        <div class="toast-icon">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>
            </svg>
        </div>
        <div class="toast-content">
            <div class="toast-title">${title}</div>
            <div class="toast-msg">${message}</div>
        </div>
        <button class="toast-close" onclick="this.parentElement.remove()">×</button>
    `;
    
    container.appendChild(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.style.opacity = "0";
        toast.style.transform = "translateX(100%)";
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

// Background SLA Timer Thread Simulation
function startSLATicker() {
    setInterval(() => {
        let changed = false;
        tickets.forEach(ticket => {
            if (ticket.status !== "closed" && ticket.slaRemaining > 0) {
                ticket.slaRemaining--;
                changed = true;

                // Trigger Escalation when SLA reaches 0
                if (ticket.slaRemaining === 0) {
                    escalateTicketAutomatically(ticket);
                }
            }
        });

        if (changed) {
            saveState();
            renderDashboardStats();
            renderTicketTables();
            updateOpenTicketDetail();
        }
    }, 1000);
}

// Automatic escalation mapping based on flowchart rules
function escalateTicketAutomatically(ticket) {
    if (ticket.status === "closed") return;

    let previousRole = ticket.roleOwner;
    let nextRole = "";
    
    if (ticket.roleOwner === "supervisor") {
        ticket.roleOwner = "gm";
        ticket.status = "escalated";
        nextRole = "General Manager (GM)";
    } else if (ticket.roleOwner === "gm") {
        ticket.roleOwner = "ceo";
        ticket.status = "escalated";
        nextRole = "CEO Region";
    } else if (ticket.roleOwner === "ceo") {
        ticket.roleOwner = "cxho";
        ticket.status = "escalated";
        nextRole = "Customer Experience Head Office (CX HO)";
    }

    if (nextRole) {
        ticket.slaRemaining = Math.round(ticket.slaTotal * 0.8); // give new SLA for the next level
        ticket.comments.push({
            user: "Sistem (SLA Breach Alert)",
            role: "system",
            text: `Tiket otomatis diekskalasikan dari ${previousRole.toUpperCase()} ke ${nextRole} karena melewati batas waktu SLA.`,
            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        });
        showToast("Eskalasi Otomatis", `Tiket ${ticket.id} telah diekskalasikan ke ${nextRole}!`, "var(--accent-red)");
    }
}

// Reset Data function
function resetAllData() {
    if (confirm("Apakah Anda yakin ingin menyetel ulang data ke awal?")) {
        configs = baseConfigs;
        tickets = DEFAULT_TICKETS;
        saveState();
        location.reload();
    }
}

// Trigger Manual SLA Acceleration (Fast Forward 1 Minute)
function accelerateSLA(ticketId) {
    const ticket = tickets.find(t => t.id === ticketId);
    if (ticket && ticket.status !== "closed") {
        ticket.slaRemaining = Math.max(0, ticket.slaRemaining - 30); // deduct 30 seconds
        if (ticket.slaRemaining === 0) {
            escalateTicketAutomatically(ticket);
        }
        saveState();
        renderDashboardStats();
        renderTicketTables();
        updateOpenTicketDetail();
    }
}

// Setup User Role Change
function changeUserRole(role) {
    currentRole = role;
    saveState();
    
    // Update active visual role profile display
    const btn = document.getElementById("profileDropdownBtn");
    const nameMap = {
        supervisor: "Supervisor / Admin",
        officer: "Officer (Lapangan)",
        gm: "General Manager",
        ceo: "CEO Region",
        cxho: "CX Head Office"
    };
    
    const colorMap = {
        supervisor: "var(--role-admin)",
        officer: "var(--role-officer)",
        gm: "var(--role-gm)",
        ceo: "var(--role-ceo)",
        cxho: "var(--role-cxho)"
    };
    
    btn.innerHTML = `<span class="role-badge-dot" style="background:${colorMap[role]};"></span>${nameMap[role]} ▾`;
    
    // Hide dropdown
    document.getElementById("roleDropdownList").classList.remove("active");
    
    // Show/Hide sidebar links according to role
    renderSidebarNavLinks();
    // Automatically switch to dashboard on role change
    switchView("dashboard");
    showToast("Role Berubah", `Anda sekarang melihat aplikasi sebagai ${nameMap[role]}.`);
}

// Render navigation links dynamically depending on role
function renderSidebarNavLinks() {
    const navArea = document.getElementById("sidebarNavLinks");
    if (!navArea) return;
    
    let html = `<span class="nav-header-label">Dashboard & Tiket</span>
        <a href="#" class="nav-link ${activeView === 'dashboard' ? 'active' : ''}" onclick="switchView('dashboard')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg>
            <span>Ringkasan Dasbor</span>
        </a>`;
        
    if (currentRole === "supervisor") {
        html += `
        <span class="nav-header-label">Supervisor / Admin</span>
        <a href="cms_pertanyaan.html" class="nav-link">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect><line x1="3" y1="9" x2="21" y2="9"></line><line x1="9" y1="21" x2="9" y2="9"></line></svg>
            <span>CMS Master Data</span>
        </a>
        <a href="#" class="nav-link ${activeView === 'config' ? 'active' : ''}" onclick="switchView('config')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
            <span>Buat Pertanyaan</span>
        </a>
        <a href="#" class="nav-link ${activeView === 'survey' ? 'active' : ''}" onclick="switchView('survey')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            <span>Survey</span>
        </a>
        <a href="#" class="nav-link ${activeView === 'officer-scan' ? 'active' : ''}" onclick="switchView('officer-scan')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span>Lokasi Inspeksi</span>
        </a>
        <a href="#" class="nav-link ${activeView === 'survey-results' ? 'active' : ''}" onclick="switchView('survey-results')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><line x1="9" y1="3" x2="9" y2="21"/></svg>
            <span>Hasil Survey</span>
        </a>
        <span class="nav-header-label" style="margin-top:10px;">Masterdata</span>
        <a href="#" class="nav-link ${activeView === 'config' ? 'active' : ''}" onclick="switchView('config')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
            <span>Daftar Pertanyaan</span>
        </a>`;
    } else if (currentRole === "officer") {
        html += `
        <span class="nav-header-label">Officer Lapangan</span>
        <a href="#" class="nav-link ${activeView === 'officer-scan' ? 'active' : ''}" onclick="switchView('officer-scan')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"></path><circle cx="12" cy="10" r="3"></circle></svg>
            <span>Lokasi Inspeksi</span>
        </a>`;
    } else {
        // GM, CEO, CX HO can create new tickets for manual improvements/complaints
        html += `
        <span class="nav-header-label">Tindakan Lanjutan</span>
        <a href="#" class="nav-link" onclick="openCreateTicketModal()">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>
            <span>Create Ticket</span>
        </a>`;
    }
    
    navArea.innerHTML = html;
}

// Switch view tabs
function switchView(viewName) {
    activeView = viewName;
    
    // Deactivate all views
    document.querySelectorAll(".dash-view").forEach(el => el.classList.remove("active"));
    
    // Activate targeted view
    const targetedView = document.getElementById(`view-${viewName}`);
    if (targetedView) targetedView.classList.add("active");
    
    // Update active nav-link highlighting
    document.querySelectorAll(".nav-link").forEach(el => el.classList.remove("active"));
    renderSidebarNavLinks();
    
    // View actions
    if (viewName === "dashboard") {
        renderDashboardStats();
        renderTicketTables();
    } else if (viewName === "config") {
        renderConfigList();
    } else if (viewName === "survey") {
        renderConfigList();
    } else if (viewName === "officer-scan") {
        renderScanSelect();
    } else if (viewName === "survey-results") {
        renderSurveyResults();
    }
}

// Render Dashboard Statistics Card Values
function renderDashboardStats() {
    const totalCount = tickets.length;
    const openCount = tickets.filter(t => t.status === "open").length;
    const escalatedCount = tickets.filter(t => t.status === "escalated").length;
    const closedCount = tickets.filter(t => t.status === "closed").length;
    
    document.getElementById("statTotalCount").textContent = totalCount;
    document.getElementById("statOpenCount").textContent = openCount;
    document.getElementById("statEscalatedCount").textContent = escalatedCount;
    document.getElementById("statClosedCount").textContent = closedCount;
}

// Helper to format SLA remaining time
function formatSLA(seconds) {
    if (seconds <= 0) return "SLA BREACHED";
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}m ${secs}s`;
}

function getSLAPercentage(ticket) {
    if (ticket.status === "closed") return 0;
    return (ticket.slaRemaining / ticket.slaTotal) * 100;
}

function getSLABarColor(percentage) {
    if (percentage > 50) return "green";
    if (percentage > 15) return "yellow";
    return "red";
}

// Render Ticket list table
function renderTicketTables() {
    const tbody = document.getElementById("ticketTableBody");
    if (!tbody) return;
    
    tbody.innerHTML = "";
    
    // Sort tickets: open & escalated first, then by remaining time
    const sortedTickets = [...tickets].sort((a,b) => {
        if (a.status === "closed" && b.status !== "closed") return 1;
        if (a.status !== "closed" && b.status === "closed") return -1;
        return a.slaRemaining - b.slaRemaining;
    });
    
    if (sortedTickets.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--text-dim);">Tidak ada data tiket tersedia.</td></tr>`;
        return;
    }
    
    sortedTickets.forEach(ticket => {
        const slaPercentage = getSLAPercentage(ticket);
        const barColor = getSLABarColor(slaPercentage);
        
        let actionBtnHtml = `<button class="btn-action-table" onclick="openTicketDetail('${ticket.id}')">Detail</button>`;
        
        // Sim accelerator logic
        let accelBtn = "";
        if (ticket.status !== "closed" && ticket.slaRemaining > 0) {
            accelBtn = `<button class="time-accelerator-btn" onclick="accelerateSLA('${ticket.id}')">Acc 30s</button>`;
        }
        
        const row = document.createElement("tr");
        row.innerHTML = `
            <td><strong>${ticket.id}</strong></td>
            <td>
                <div>${ticket.title}</div>
                <span class="badge-touchpoint ${ticket.touchpoint}">${ticket.touchpoint}</span>
            </td>
            <td>${ticket.location}</td>
            <td>
                <span class="badge-status ${ticket.status}">${ticket.status.toUpperCase()}</span>
            </td>
            <td>
                ${ticket.status === 'closed' ? '<span style="color:var(--accent-green); font-weight:600;">Selesai</span>' : `
                <div class="sla-progress-container">
                    <div class="sla-progress-bar ${barColor}" style="width:${slaPercentage}%"></div>
                </div>
                <span class="sla-time-text">${formatSLA(ticket.slaRemaining)}</span>
                `}
            </td>
            <td>${ticket.roleOwner.toUpperCase()}</td>
            <td>
                <div style="display:flex; gap:6px; align-items:center;">
                    ${actionBtnHtml}
                    ${accelBtn}
                </div>
            </td>
        `;
        tbody.appendChild(row);
    });
}

function toggleConfigStatus(id) {
    const idx = configs.findIndex(c => c.id === id);
    if (idx !== -1) {
        configs[idx].status = configs[idx].status === 'off' ? 'on' : 'off';
        if (typeof saveConfigs === 'function') saveConfigs();
        renderConfigList();
        renderScanSelect();
    }
}

// Pagination state for Config Table
let configCurrentPage = 1;
let configItemsPerPage = 10;

function changeConfigPage(step) {
    const totalPages = Math.ceil(configs.length / configItemsPerPage);
    configCurrentPage += step;
    if (configCurrentPage < 1) configCurrentPage = 1;
    if (configCurrentPage > totalPages) configCurrentPage = totalPages;
    renderConfigList();
}

function changeConfigItemsPerPage() {
    const select = document.getElementById("configItemsPerPage");
    if (select) {
        configItemsPerPage = parseInt(select.value, 10);
        configCurrentPage = 1; // Reset to page 1
        renderConfigList();
    }
}

function onConfigFilterChange() {
    configCurrentPage = 1;
    renderConfigList();
}

// Render Config list inside Admin panel and Dashboard
function renderConfigList() {
    const listDiv = document.getElementById("configListContainer");
    const dashTable = document.getElementById("dashboardConfigTableBody");
    
    if (listDiv) listDiv.innerHTML = "";
    if (dashTable) dashTable.innerHTML = "";
    
    // Filter logic
    const searchInput = document.getElementById("configSearchInput");
    const kewenanganSelect = document.getElementById("configFilterKewenangan");
    const touchpointSelect = document.getElementById("configFilterTouchpoint");
    
    let filteredConfigs = configs;
    
    if (searchInput && searchInput.value) {
        const query = searchInput.value.toLowerCase();
        filteredConfigs = filteredConfigs.filter(c => 
            (c.title && c.title.toLowerCase().includes(query)) ||
            (c.locationCode && c.locationCode.toLowerCase().includes(query)) ||
            (c.area && c.area.toLowerCase().includes(query))
        );
    }
    
    if (kewenanganSelect && kewenanganSelect.value) {
        filteredConfigs = filteredConfigs.filter(c => c.kewenangan === kewenanganSelect.value);
    }
    
    if (touchpointSelect && touchpointSelect.value) {
        filteredConfigs = filteredConfigs.filter(c => c.touchpoint === touchpointSelect.value);
    }

    if(filteredConfigs.length === 0 && dashTable) {
        dashTable.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:24px; color:var(--text-dim);">Tidak ada pertanyaan yang sesuai dengan pencarian.</td></tr>`;
        return;
    }
    
    // Calculate pagination slice for Dashboard Table
    const startIndex = (configCurrentPage - 1) * configItemsPerPage;
    const endIndex = startIndex + configItemsPerPage;
    const paginatedConfigs = filteredConfigs.slice(startIndex, endIndex);
    
    // Update pagination UI
    const totalPages = Math.ceil(filteredConfigs.length / configItemsPerPage) || 1;
    const pageInfo = document.getElementById("configPageInfo");
    if (pageInfo) {
        pageInfo.textContent = `Halaman ${configCurrentPage} dari ${totalPages}`;
    }
    const btnPrev = document.getElementById("btnConfigPrevPage");
    const btnNext = document.getElementById("btnConfigNextPage");
    if (btnPrev) btnPrev.disabled = configCurrentPage === 1;
    if (btnNext) btnNext.disabled = configCurrentPage === totalPages;
    
    // 1. Render Dashboard Table (Paginated)
    if (dashTable) {
        paginatedConfigs.forEach(cfg => {
            const tr = document.createElement("tr");
            const typeStr = (cfg.type || "survey").toUpperCase();
            const tpStr = (cfg.touchpoint || "product").toUpperCase();
            const tpClass = (cfg.touchpoint || "product").toLowerCase();
            const qsLength = cfg.questions ? cfg.questions.length : 0;
            
            tr.innerHTML = `
                <td><strong>${cfg.title}</strong><div style="font-size:11px; color:var(--text-dim); margin-top:4px;">ID: ${cfg.locationCode || ''}</div></td>
                <td>${cfg.area || '-'} <span style="color:var(--text-dim);">(${cfg.checkpoint || '-'})</span></td>
                <td><span class="badge-status open" style="background:rgba(255,255,255,0.1); color:white;">${typeStr}</span></td>
                <td>${cfg.kewenangan || '-'}</td>
                <td><span class="badge-touchpoint ${tpClass}">${tpStr}</span></td>
                <td>${qsLength} Soal</td>
                <td>
                    <button class="btn-action-table" style="background:${cfg.status === 'off' ? 'var(--text-dim)' : 'var(--status-open)'};" onclick="toggleConfigStatus('${cfg.id}')">
                        ${cfg.status === 'off' ? 'OFF' : 'ON'}
                    </button>
                </td>
                <td>
                    <div style="display:flex; gap:8px;">
                        <button class="btn-action-table" style="background:var(--role-officer);" onclick="simulateQRLink('${cfg.locationCode}')">QR</button>
                        <button class="btn-action-table" style="background:var(--status-progress);" onclick="editConfig('${cfg.id}')">Edit</button>
                        <button class="btn-action-table" style="background:var(--accent-red);" onclick="deleteConfig('${cfg.id}')">Hapus</button>
                    </div>
                </td>
            `;
            dashTable.appendChild(tr);
        });
    }

    // 2. Render list in modal (Unpaginated - limits could be applied if needed)
    if (listDiv) {
        // Limit to 100 for modal to avoid lag
        const modalConfigs = configs.slice(0, 100);
        modalConfigs.forEach(cfg => {
            const item = document.createElement("div");
            item.style.cssText = "background:rgba(255,255,255,0.015); border:1px solid var(--border-subtle); border-radius:10px; padding:12px 16px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;";
            
            const tpStr = (cfg.touchpoint || "product").toUpperCase();
            
            item.innerHTML = `
                <div>
                    <h4 style="font-size:14px; margin-bottom:4px;">${cfg.title || 'Untitled'}</h4>
                    <p style="font-size:11px; color:var(--text-dim);">Touchpoint: ${tpStr} | Lokasi: ${cfg.area || '-'} - ${cfg.checkpoint || '-'}</p>
                </div>
                <div style="display:flex; gap:8px;">
                    <button class="btn-action-table" style="background:var(--role-officer);" onclick="simulateQRLink('${cfg.locationCode || ''}')">QR Link</button>
                    <button class="btn-action-table" style="padding:4px 8px;" onclick="deleteConfig('${cfg.id}')">Hapus</button>
                </div>
            `;
            listDiv.appendChild(item);
        });
        if (configs.length > 100) {
            const limitMsg = document.createElement("div");
            limitMsg.style.cssText = "text-align:center; padding:10px; font-size:12px; color:var(--text-dim);";
            limitMsg.textContent = `Menampilkan 100 dari ${configs.length} konfigurasi`;
            listDiv.appendChild(limitMsg);
        }
    }
}

// Manual Dynamic Config Variables
let additionalQuestionCount = 0;
let tempManualConfig = null;

function addAdditionalQuestionField() {
    additionalQuestionCount++;
    const container = document.getElementById("additionalQuestionsContainer");
    
    const block = document.createElement("div");
    block.className = "glass-card";
    block.style.padding = "12px";
    block.style.background = "rgba(0,0,0,0.15)";
    block.id = `addQ_${additionalQuestionCount}`;
    
    block.innerHTML = `
        <div style="display:flex; justify-content:space-between; margin-bottom:8px;">
            <h5 style="margin:0; color:var(--text-main);">Pertanyaan ${additionalQuestionCount}</h5>
            <button class="btn-action-table" style="background:var(--accent-red); padding:4px 8px; font-size:10px;" onclick="removeAdditionalQuestionField('${block.id}')">Hapus</button>
        </div>
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:12px;">
            <div class="config-form-group" style="grid-column: span 2;">
                <label>Question Title</label>
                <input type="text" class="config-input dyn-title" placeholder="Masukkan teks pertanyaan...">
            </div>
            <div class="config-form-group">
                <label>Question Type</label>
                <select class="config-select dyn-type">
                    <option value="single">Single Choice</option>
                    <option value="multiple">Multiple Choice</option>
                    <option value="numeric">Numeric</option>
                    <option value="percentage">Percentage</option>
                    <option value="description">Description</option>
                    <option value="time">Time</option>
                </select>
            </div>
            <div class="config-form-group">
                <label>Mandatory Answer</label>
                <select class="config-select dyn-mandatory">
                    <option value="yes">Yes (Wajib diisi)</option>
                    <option value="no">No (Boleh kosong)</option>
                </select>
            </div>
        </div>
    `;
    container.appendChild(block);
}

function removeAdditionalQuestionField(id) {
    const el = document.getElementById(id);
    if(el) el.remove();
}

function previewManualConfig() {
    const title = document.getElementById("mqTitle").value;
    const type = document.getElementById("mqType").value;
    const member = document.getElementById("mqMember").value;
    const area = document.getElementById("mqArea").value;
    const journey = document.getElementById("mqJourney").value;
    const checkPoint = document.getElementById("mqCheckPoint").value;
    const touchPoint = document.getElementById("mqTouchPoint").value;
    const kewenangan = document.getElementById("mqKewenangan").value;
    
    if(!title || !area || !journey || !checkPoint) {
        alert("Harap isi semua Master Settings (Title, Area, Journey, Check Point)!");
        return;
    }
    
    // Gather dynamic questions
    const dynamicBlocks = document.querySelectorAll("#additionalQuestionsContainer .glass-card");
    let parsedQuestions = [];
    
    for(let block of dynamicBlocks) {
        const qTitle = block.querySelector(".dyn-title").value;
        const qType = block.querySelector(".dyn-type").value;
        const qMandatory = block.querySelector(".dyn-mandatory").value === "yes";
        
        if(!qTitle) {
            alert("Harap isi teks pada semua Pertanyaan Tambahan!");
            return;
        }
        
        parsedQuestions.push({
            id: "q_" + Date.now() + Math.random().toString(36).substr(2, 5),
            text: qTitle,
            type: qType,
            mandatory: qMandatory
        });
    }
    
    let locCode = area.toUpperCase().replace(/\s+/g, '-') + "-" + Math.floor(100 + Math.random() * 900);
    if (typeof editingConfigId !== 'undefined' && editingConfigId) {
        const existing = configs.find(c => c.id === editingConfigId);
        if (existing) locCode = existing.locationCode;
    }

    
    tempManualConfig = {
        id: "config-" + Date.now(),
        title: title,
        type: type,
        member: member,
        area: area,
        journey: journey,
        checkpoint: checkPoint,
        touchpoint: touchPoint,
        kewenangan: kewenangan,
        mandatory: true,
        locationCode: locCode,
        questions: parsedQuestions
    };
    
    // Render to modal
    const reviewArea = document.getElementById("reviewContentArea");
    let qHtml = tempManualConfig.questions.map((q, i) => `<li><strong>Q${i+1}:</strong> ${q.text} <br><span style="font-size:11px; color:var(--text-dim);">(Type: ${q.type} | Mandatory: ${q.mandatory})</span></li>`).join("");
    
    reviewArea.innerHTML = `
        <div style="display:grid; grid-template-columns:1fr 1fr; gap:8px;">
            <div><strong>Title:</strong> ${tempManualConfig.title}</div>
            <div><strong>Type:</strong> ${tempManualConfig.type.toUpperCase()}</div>
            <div><strong>Member:</strong> ${tempManualConfig.member}</div>
            <div><strong>Touch Point:</strong> ${tempManualConfig.touchpoint.toUpperCase()}</div>
            <div><strong>Kewenangan:</strong> ${tempManualConfig.kewenangan}</div>
            <div><strong>Area:</strong> ${tempManualConfig.area}</div>
            <div><strong>Journey:</strong> ${tempManualConfig.journey}</div>
            <div style="grid-column:span 2;"><strong>Check Point:</strong> ${tempManualConfig.checkpoint}</div>
        </div>
        <h4 style="margin-top:16px; margin-bottom:8px; border-bottom:1px solid rgba(255,255,255,0.1); padding-bottom:4px;">Questions (${tempManualConfig.questions.length}):</h4>
        <ul style="margin:0; padding-left:20px;">
            ${qHtml}
        </ul>
    `;
    
    document.getElementById("modalReviewOverlay").classList.add("active");
}

function closeReviewModal() {
    document.getElementById("modalReviewOverlay").classList.remove("active");
}

let editingConfigId = null;

function commitManualConfig() {
    if(!tempManualConfig) return;
    
    if (editingConfigId) {
        tempManualConfig.id = editingConfigId; // retain old id
        const index = configs.findIndex(c => c.id === editingConfigId);
        if (index !== -1) {
            configs[index] = tempManualConfig;
        }
        editingConfigId = null;
    } else {
        configs.push(tempManualConfig);
    }
    
    saveState();
    
    // Reset Form
    document.getElementById("mqTitle").value = "";
    document.getElementById("mqArea").value = "";
    document.getElementById("mqJourney").value = "";
    document.getElementById("mqCheckPoint").value = "";
    document.getElementById("mqKewenangan").value = "Langsung";
    document.getElementById("additionalQuestionsContainer").innerHTML = "";
    additionalQuestionCount = 0;
    
    closeReviewModal();
    renderConfigList();
    renderScanSelect(); // Update officer dropdown
    showToast("Berhasil Disimpan", "Manajemen Pertanyaan baru berhasil direkam sistem.");
}

function deleteConfig(cfgId) {
    if (confirm("Hapus konfigurasi ini?")) {
        configs = configs.filter(c => c.id !== cfgId);
        saveState();
        renderConfigList();
    }
}

function editConfig(id) {
    const cfg = configs.find(c => c.id === id);
    if (!cfg) return;
    
    editingConfigId = id; // mark as editing

    // Populate master settings
    document.getElementById("mqTitle").value = cfg.title || "";
    document.getElementById("mqType").value = cfg.type || "survey";
    document.getElementById("mqMember").value = cfg.member || "officer";
    document.getElementById("mqArea").value = cfg.area || "";
    document.getElementById("mqJourney").value = cfg.journey || "";
    document.getElementById("mqCheckPoint").value = cfg.checkpoint || "";
    document.getElementById("mqTouchPoint").value = cfg.touchpoint || "product";
    document.getElementById("mqKewenangan").value = cfg.kewenangan || "Langsung";
    
    // Clear existing additional questions
    const container = document.getElementById("additionalQuestionsContainer");
    if(container) container.innerHTML = "";
    
    // Populate questions
    if(cfg.questions && cfg.questions.length > 0) {
        cfg.questions.forEach(q => {
            addAdditionalQuestionField();
            const blocks = container.querySelectorAll(".glass-card");
            const newBlock = blocks[blocks.length - 1];
            if(newBlock) {
                newBlock.querySelector(".dyn-title").value = q.text || "";
                newBlock.querySelector(".dyn-type").value = q.type || "single";
                newBlock.querySelector(".dyn-mandatory").value = q.mandatory ? "yes" : "no";
            }
        });
    }
    
    if(typeof openCreateQuestionModal === "function") {
        openCreateQuestionModal();
    }
}

function openNewQuestionModal() {
    editingConfigId = null;
    document.getElementById("mqTitle").value = "";
    document.getElementById("mqArea").value = "";
    document.getElementById("mqJourney").value = "";
    document.getElementById("mqCheckPoint").value = "";
    document.getElementById("mqKewenangan").value = "Langsung";
    document.getElementById("additionalQuestionsContainer").innerHTML = "";
    if(typeof openCreateQuestionModal === "function") {
        openCreateQuestionModal();
    }
}

// Trigger simulated QR link click
function simulateQRLink(locCode) {
    // Switch role to Officer
    changeUserRole("officer");
    switchView("officer-scan");
    
    // Select the scanned location code
    const select = document.getElementById("locSelectOption");
    if (select) {
        select.value = locCode;
        loadInspectionQuestions();
    }
}

// Render selector in Officer scanning simulation
function renderScanSelect() {
    const select = document.getElementById("locSelectOption");
    if (!select) return;
    
    select.innerHTML = '<option value="">-- PILIH LOKASI INSPEKSI (SIMULASI SCAN QR) --</option>';
    
    // Populate Journey filter dynamically
    const journeySelect = document.getElementById("locJourneyFilter");
    if (journeySelect) {
        journeySelect.innerHTML = '<option value="">-- Semua Journey --</option>';
        const uniqueJourneys = [...new Set(configs.map(c => c.journey).filter(Boolean))];
        uniqueJourneys.forEach(j => {
            const opt = document.createElement("option");
            opt.value = j;
            opt.textContent = j;
            journeySelect.appendChild(opt);
        });
    }

    configs.forEach(cfg => {
        if (cfg.status === 'off') return; // Skip if off

        const option = document.createElement("option");
        option.value = cfg.locationCode;
<<<<<<< HEAD
        option.textContent = `${cfg.journey || 'N/A'} - ${cfg.touchpoint || 'N/A'}`;
=======
        
        // Capitalize touchpoint for display
        const touchpointDisplay = cfg.touchpoint ? (cfg.touchpoint.charAt(0).toUpperCase() + cfg.touchpoint.slice(1)) : "";
        option.textContent = `${cfg.title} - ${touchpointDisplay}`;
        
        // Add data attributes for advanced filtering
        if (cfg.journey) option.dataset.journey = cfg.journey;
        if (cfg.touchpoint) option.dataset.touchpoint = cfg.touchpoint;
>>>>>>> e168f50429712a9d1e97a18265d2b1a7565ecb3f
        select.appendChild(option);
    });
}

// UI Toggle for Location Methods
function setLocMethod(method) {
    const btnQR = document.getElementById('btnMethodQR');
    const btnSearch = document.getElementById('btnMethodSearch');
    const divQR = document.getElementById('locMethodQR');
    const divSearch = document.getElementById('locMethodSearch');

    if (!btnQR) return; // safety

    if (method === 'qr') {
        btnQR.className = 'btn-primary';
        btnSearch.className = '';
        btnSearch.style.background = 'var(--bg-glass-strong)';
        btnSearch.style.color = 'var(--text-main)';
        btnSearch.style.border = '1px solid var(--border-medium)';
        btnSearch.style.padding = '8px 16px';
        btnSearch.style.borderRadius = '8px';
        divQR.style.display = 'block';
        divSearch.style.display = 'none';
    } else {
        btnSearch.className = 'btn-primary';
        btnSearch.style.background = '';
        btnSearch.style.border = '';
        btnQR.className = '';
        btnQR.style.background = 'var(--bg-glass-strong)';
        btnQR.style.color = 'var(--text-main)';
        btnQR.style.border = '1px solid var(--border-medium)';
        btnQR.style.padding = '8px 16px';
        btnQR.style.borderRadius = '8px';
        divSearch.style.display = 'block';
        divQR.style.display = 'none';
    }
}

function simulateQRScan() {
    const code = document.getElementById('qrCodeInput').value.trim();
    if (!code) {
        showGlobalToast("Peringatan", "Silakan masukkan kode QR lokasi!", "error");
        return;
    }
    const select = document.getElementById('locSelectOption');
    let found = false;
    for (let i = 0; i < select.options.length; i++) {
        if (select.options[i].value === code) {
            select.selectedIndex = i;
            found = true;
            break;
        }
    }
    if (found) {
        loadInspectionQuestions();
        showGlobalToast("Sukses", `Lokasi ${code} berhasil dipindai!`, "success");
    } else {
        showGlobalToast("Gagal", "Kode QR tidak dikenali atau lokasi tidak ditemukan!", "error");
    }
}

function filterLocSelect() {
    const journeyFilter = document.getElementById('locJourneyFilter') ? document.getElementById('locJourneyFilter').value : "";
    const touchpointFilter = document.getElementById('locTouchpointFilter') ? document.getElementById('locTouchpointFilter').value : "";
    const select = document.getElementById('locSelectOption');
    for (let i = 0; i < select.options.length; i++) {
        const option = select.options[i];
        if (option.value === "") {
            option.style.display = ""; // Always show placeholder
            continue;
        }
        
        const matchesJourney = journeyFilter === "" || option.dataset.journey === journeyFilter;
        const matchesTouchpoint = touchpointFilter === "" || option.dataset.touchpoint === touchpointFilter;
        
        if (matchesJourney && matchesTouchpoint) {
            option.style.display = "";
        } else {
            option.style.display = "none";
        }
    }
}

function loadInspectionQuestions() {
    const locCode = document.getElementById("locSelectOption").value;
    const questionsContainer = document.getElementById("officerQuestionsContainer");
    const submitBtn = document.getElementById("btnOfficerSubmit");
    const inspectInputs = document.getElementById("inspectionInputs");
    const modeHeader = document.getElementById("officerModeHeader");
    
    if (!locCode) {
        questionsContainer.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:40px;">Pilih lokasi scan QR terlebih dahulu untuk memuat pertanyaan.</div>`;
        submitBtn.style.display = "none";
        inspectInputs.style.display = "none";
        modeHeader.innerHTML = "";
        return;
    }
    
    const cfg = configs.find(c => c.locationCode === locCode);
    if (!cfg) return;
    
    submitBtn.style.display = "inline-flex";
    questionsContainer.innerHTML = "";
    
    if(cfg.type === "inspeksi") {
        inspectInputs.style.display = "block";
        submitBtn.disabled = true; // Wait for 5 laps
        submitBtn.textContent = "Kirim Hasil Inspeksi Lapangan (Butuh 5 Lap)";
        submitBtn.style.opacity = "0.5";
        modeHeader.innerHTML = `<h2 style="color:var(--accent-purple); margin:0;">MODE: INSPEKSI FASILITAS</h2><p style="color:var(--text-sub); margin-top:4px;">Area: ${cfg.area}</p>`;
    } else {
        inspectInputs.style.display = "none";
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Hasil Survey ↗";
        submitBtn.style.opacity = "1";
        modeHeader.innerHTML = `<h2 style="color:var(--accent-blue); margin:0;">MODE: SURVEY LAYANAN</h2><p style="color:var(--text-sub); margin-top:4px;">Area: ${cfg.area}</p>`;
    }

    cfg.questions.forEach((q, index) => {
        const qCard = document.createElement("div");
        qCard.className = "inspect-question-card";
        qCard.setAttribute("data-qid", q.id);
        
        let answerControls = "";
        
        if (q.type === "numeric") {
            answerControls = `<input type="number" class="config-input scoring-input" placeholder="Masukkan angka...">`;
        } else if (q.type === "percentage") {
            answerControls = `<div style="display:flex; align-items:center;"><input type="number" class="config-input scoring-input" placeholder="0-100" min="0" max="100" style="width:120px;"><span style="margin-left:8px; color:var(--text-dim); font-weight:bold;">%</span></div>`;
        } else if (q.type === "description") {
            answerControls = `<textarea class="shopper-notes-textarea scoring-input" placeholder="Masukkan deskripsi detail..."></textarea>`;
        } else if (q.type === "multiple") {
            answerControls = `
                <div style="display:flex; gap:16px; flex-wrap:wrap; margin-top:8px;">
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" class="scoring-input" value="A"> Opsi A</label>
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" class="scoring-input" value="B"> Opsi B</label>
                    <label style="display:flex; align-items:center; gap:6px;"><input type="checkbox" class="scoring-input" value="C"> Opsi C</label>
                </div>
            `;
        } else if (q.type === "time") {
            answerControls = `
                <div class="process-controls">
                    <div class="timer-box">
                        <div class="timer-display" id="timerDisp_${q.id}">00:00.00</div>
                        <div class="timer-btn-row">
                            <button class="btn-timer start" type="button" onclick="startTimer('${q.id}')">Start</button>
                            <button class="btn-timer lap" type="button" onclick="lapTimer('${q.id}')">Lap</button>
                            <button class="btn-timer stop" type="button" onclick="stopTimer('${q.id}')">Stop</button>
                            <button class="btn-timer reset" type="button" onclick="resetTimer('${q.id}')">Clear</button>
                        </div>
                        <div class="laps-container" id="lapsContainer_${q.id}">
                            <div style="color:var(--text-dim); text-align:center;">Belum ada pengukuran lap.</div>
                        </div>
                    </div>
                </div>
            `;
        } else {
            // Default / single choice
            answerControls = `
                <div class="scoring-options">
                    <button type="button" class="scoring-btn" data-val="100" onclick="selectQuestionScore(this)">Ya (100)</button>
                    <button type="button" class="scoring-btn" data-val="50" onclick="selectQuestionScore(this, true)">Tidak dgn Catatan (50)</button>
                    <button type="button" class="scoring-btn" data-val="0" onclick="selectQuestionScore(this)">Tidak (0)</button>
                    <button type="button" class="scoring-btn" data-val="na" onclick="selectQuestionScore(this)">N/A (Null)</button>
                </div>
                <div class="evidence-container" style="display:none; margin-top:12px;">
                    <textarea class="shopper-notes-textarea" style="display:block; width:100%; margin-bottom:8px;" placeholder="Tambahkan catatan wajib karena Anda memilih Tidak dengan Catatan..."></textarea>
                    <label style="display:block; font-size:12px; margin-bottom:4px; color:var(--text-dim);">Upload Bukti (Evidence):</label>
                    <input type="file" accept="image/*,video/*" class="evidence-upload" style="background:rgba(255,255,255,0.02); border:1px dashed var(--border-strong); padding:8px; width:100%; border-radius:8px; color:var(--text-main); font-size:12px; cursor:pointer;">
                </div>
            `;
        }
        
        let reqMark = q.mandatory ? `<span style="color:var(--accent-red); margin-left:4px;" title="Wajib diisi">*</span>` : "";
        let typeBadge = `<span style="font-size:10px; padding:2px 6px; background:rgba(255,255,255,0.1); border-radius:4px; margin-left:8px; vertical-align:middle;">${q.type.toUpperCase()}</span>`;
        
        qCard.innerHTML = `
            <div class="question-text" style="display:flex; align-items:center;">${index + 1}. ${q.text} ${reqMark} ${typeBadge}</div>
            ${answerControls}
        `;
        questionsContainer.appendChild(qCard);
    });
}

function selectQuestionScore(btn, requireNote = false) {
    const parent = btn.parentElement;
    parent.querySelectorAll(".scoring-btn").forEach(el => el.classList.remove("selected"));
    btn.classList.add("selected");
    
    const evidenceContainer = parent.parentElement.querySelector(".evidence-container");
    if(evidenceContainer) {
        if(requireNote) {
            evidenceContainer.style.display = "block";
        } else {
            evidenceContainer.style.display = "none";
            const textarea = evidenceContainer.querySelector(".shopper-notes-textarea");
            if(textarea) textarea.value = "";
            const fileInput = evidenceContainer.querySelector(".evidence-upload");
            if(fileInput) fileInput.value = "";
        }
    } else {
        // Fallback for older DOM structures
        const textarea = parent.parentElement.querySelector(".shopper-notes-textarea");
        if(textarea) {
            if(requireNote) {
                textarea.style.display = "block";
            } else {
                textarea.style.display = "none";
                textarea.value = "";
            }
        }
    }
}

function startTimer(qid) {
    if (currentTimer) return;
    const display = document.getElementById(`timerDisp_${qid}`);
    let startTime = Date.now() - timerSeconds * 10;
    currentTimer = setInterval(() => {
        timerSeconds = Math.floor((Date.now() - startTime) / 10);
        let centiseconds = timerSeconds % 100;
        let seconds = Math.floor(timerSeconds / 100) % 60;
        let minutes = Math.floor(timerSeconds / 6000);
        display.textContent = (minutes < 10 ? "0" + minutes : minutes) + ":" + (seconds < 10 ? "0" + seconds : seconds) + "." + (centiseconds < 10 ? "0" + centiseconds : centiseconds);
    }, 10);
}

function stopTimer(qid) {
    clearInterval(currentTimer);
    currentTimer = null;
}

function lapTimer(qid) {
    if (timerSeconds === 0) return;
    
    const lapTimeStr = document.getElementById(`timerDisp_${qid}`).textContent;
    timerLaps.push(lapTimeStr);
    
    const container = document.getElementById(`lapsContainer_${qid}`);
    if (timerLaps.length === 1) container.innerHTML = "";
    
    const item = document.createElement("div");
    item.className = "lap-item";
    item.innerHTML = `<span>Lap ${timerLaps.length}</span> <span>${lapTimeStr}</span>`;
    container.appendChild(item);
    container.scrollTop = container.scrollHeight;
    
    // Check validation constraint for 5 Laps minimum on Inspection mode
    if(timerLaps.length >= 5) {
        const btn = document.getElementById("btnOfficerSubmit");
        if(btn) {
            btn.disabled = false;
            btn.textContent = "Kirim Hasil Inspeksi Lapangan ↗";
            btn.style.opacity = "1";
        }
    }
}

function resetTimer(qid) {
    stopTimer(qid);
    timerSeconds = 0;
    timerLaps = [];
    document.getElementById(`timerDisp_${qid}`).textContent = "00:00.00";
    document.getElementById(`lapsContainer_${qid}`).innerHTML = `<div style="color:var(--text-dim); text-align:center;">Belum ada pengukuran lap.</div>`;
    
    const btn = document.getElementById("btnOfficerSubmit");
    if(btn) {
        btn.disabled = true;
        btn.textContent = "Kirim Hasil Inspeksi Lapangan (Butuh 5 Lap)";
        btn.style.opacity = "0.5";
    }
}

function submitOfficerInspection() {
    const locCode = document.getElementById("locSelectOption").value;
    if (!locCode) return;
    
    const cfg = configs.find(c => c.locationCode === locCode);
    if (!cfg) return;
    
    let scores = [];
    let isUnderPerform = false;
    let combinedNotes = "";
    
    const questionCards = document.querySelectorAll(".inspect-question-card");
    
    if (cfg.type === "inspeksi") {
        const condition = document.getElementById("insCondition").value;
        const samples = document.getElementById("insSampleCount").value;
        
        if(!samples) { alert("Masukkan jumlah sampel!"); return; }
        if(timerLaps.length < 5) { alert("Minimal 5 putaran waktu (lap)!"); return; }

        let totalTimeSec = timerSeconds / 100;
        let averageTime = timerLaps.length > 0 ? (totalTimeSec / timerLaps.length) : totalTimeSec;
        
        const threshold = 8.0; // Example threshold
        const score = averageTime > threshold ? 40 : 100;
        scores.push(score);
        
        combinedNotes = `Kondisi: ${condition.toUpperCase()} | Sampel: ${samples} | Rata-rata waktu: ${averageTime.toFixed(2)} detik. Laps: [${timerLaps.join(', ')}].`;
        if (score < 70) isUnderPerform = true;
        
    } else {
        // Survey Mode
        let valid = true;
        
        questionCards.forEach(card => {
            const selectedBtn = card.querySelector(".scoring-btn.selected");
            const inputs = card.querySelectorAll(".scoring-input");
            const textarea = card.querySelector(".shopper-notes-textarea");
            
            // Check if it uses default buttons
            if (card.querySelector(".scoring-btn")) {
                if (!selectedBtn) { valid = false; return; }
                const val = selectedBtn.getAttribute("data-val");
                if (val !== "na") {
                    scores.push(parseInt(val));
                    if (parseInt(val) < 70) isUnderPerform = true;
                }
                
                if (val === "50" && !textarea.value.trim()) {
                    alert("Wajib menyertakan catatan jika memilih 'Tidak dengan Catatan'");
                    valid = false;
                    return;
                }
            } else if (inputs.length > 0) {
                // Dynamic Inputs
                let hasValue = false;
                inputs.forEach(input => {
                    if (input.type === 'checkbox' && input.checked) hasValue = true;
                    if (input.type !== 'checkbox' && input.value.trim() !== '') {
                        hasValue = true;
                        // Mock scoring logic for numeric/percent: anything < 70 is under-perform
                        if ((input.type === 'number' || input.type === 'text') && !isNaN(input.value)) {
                            const num = parseInt(input.value);
                            scores.push(num);
                            if (num < 70) isUnderPerform = true;
                        }
                    }
                });
                
                // Simplified validation: just check if answered (mocking mandatory flag behavior)
                if (!hasValue && card.innerHTML.includes('Wajib diisi')) {
                    valid = false;
                    return;
                }
            } else if (card.querySelector(".timer-display")) {
                // Time based question
                if (timerLaps.length === 0) {
                    // Just require at least starting the timer if mandatory
                    if (card.innerHTML.includes('Wajib diisi') && timerSeconds === 0) {
                        valid = false;
                        return;
                    }
                }
            }
            
            if (textarea && textarea.value.trim()) {
                combinedNotes += (combinedNotes ? " | " : "") + textarea.value.trim();
            }
        });
        
        if (!valid) {
            alert("Harap lengkapi semua pertanyaan dan catatan wajib!");
            return;
        }
    }
    
    // Calculate final score average (ignoring NA because NA is not pushed to scores array)
    const finalScore = scores.length > 0 ? Math.round(scores.reduce((a,b) => a+b, 0) / scores.length) : 100;
    
    // Save to surveyResults array for logging
    const newSurveyResult = {
        id: "SRV-" + Math.floor(1004 + Math.random() * 9000),
        location: `${cfg.area} (${cfg.checkpoint})`,
        type: cfg.type,
        score: finalScore,
        notes: combinedNotes,
        evidence: [...currentUploadedImages],
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
    surveyResults.push(newSurveyResult);
    
    // Save tickets if under perform
    if (finalScore < 70) {
        const newTicketId = "TKT-" + Math.floor(1004 + Math.random() * 9000);
        const newTicket = {
            id: newTicketId,
            title: `Temuan di ${cfg.area} - ${cfg.checkpoint}`,
            touchpoint: cfg.touchpoint,
            location: `${cfg.area} (${cfg.checkpoint})`,
            score: finalScore,
            status: "open",
            roleOwner: "supervisor",
            slaTotal: 300, // 5 minutes simulation
            slaRemaining: 300,
            notes: combinedNotes || "Temuan inspeksi di bawah standar pelayanan minimum.",
            evidence: [...currentUploadedImages],
            comments: [
                { user: "Officer Lapangan", role: "officer", text: `Inspeksi disubmit dengan nilai akhir under-perform (${finalScore}%).`, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
            ],
            dateCreated: new Date().toISOString().split('T')[0]
        };
        
        tickets.push(newTicket);
        saveState();
        showToast("Temuan Terdeteksi", `Inspeksi selesai. Tiket baru ${newTicketId} dibuat secara otomatis!`, "var(--accent-red)");
    } else {
        showToast("Inspeksi Berhasil", `Inspeksi selesai dengan nilai memuaskan (${finalScore}%). Tidak ada tiket follow up yang dibuat.`, "var(--accent-green)");
    }
    
    // Clear simulation states
    timerSeconds = 0;
    timerLaps = [];
    currentUploadedImages = [];
    
    // Go back to dashboard view
    changeUserRole("supervisor");
}
// Modal Create Ticket Controls
function openCreateTicketModal() {
    document.getElementById("modalCreateOverlay").classList.add("active");
}

function closeCreateTicketModal() {
    document.getElementById("modalCreateOverlay").classList.remove("active");
}

// Create Ticket manually (GM, CEO, CX HO)
function saveManualTicket(event) {
    event.preventDefault();
    
    const title = document.getElementById("impTitle").value;
    const touchpoint = document.getElementById("impTouchpoint").value;
    const location = document.getElementById("impLocation").value;
    const notes = document.getElementById("impNotes").value;
    
    if (!title || !location || !notes) {
        alert("Mohon lengkapi judul, lokasi, dan penjelasan keluhan!");
        return;
    }
    
    const newId = "TKT-" + Math.floor(1004 + Math.random() * 9000);
    const newTicket = {
        id: newId,
        title: title,
        touchpoint: touchpoint,
        location: location,
        score: 0,
        status: "open",
        roleOwner: "supervisor", // Always starts assigned to Supervisor level 1
        slaTotal: 400,
        slaRemaining: 400,
        notes: notes,
        evidence: [],
        comments: [
            { user: `${currentRole.toUpperCase()} Creator`, role: currentRole, text: `Tiket manual dibuat berdasarkan usulan perbaikan / keluhan pelanggan.`, time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
        ],
        dateCreated: new Date().toISOString().split('T')[0]
    };
    
    tickets.push(newTicket);
    saveState();
    
    // Reset Form
    document.getElementById("impTitle").value = "";
    document.getElementById("impLocation").value = "";
    document.getElementById("impNotes").value = "";
    
    showToast("Tiket Dibuat", `Tiket perbaikan ${newId} berhasil dikirim ke Supervisor.`, "var(--accent-green)");
    closeCreateTicketModal();
    renderDashboardStats();
    renderTicketTables();
}

// Modal Details Controls
function openTicketDetail(ticketId) {
    selectedTicketId = ticketId;
    updateOpenTicketDetail();
    
    // Open Modal
    document.getElementById("modalOverlay").classList.add("active");
}

function closeTicketDetail() {
    selectedTicketId = null;
    document.getElementById("modalOverlay").classList.remove("active");
}

function updateOpenTicketDetail() {
    if (!selectedTicketId) return;
    
    const ticket = tickets.find(t => t.id === selectedTicketId);
    if (!ticket) return;
    
    const body = document.getElementById("modalBody");
    if (!body) return;
    
    // Render comments list
    let commentsHtml = "";
    ticket.comments.forEach(c => {
        commentsHtml += `
            <div class="comment-bubble ${c.role}">
                <div class="comment-header">
                    <span class="comment-user">${c.user} (${c.role.toUpperCase()})</span>
                    <span class="comment-time">${c.time}</span>
                </div>
                <div class="comment-body">${c.text}</div>
            </div>
        `;
    });
    
    // Render action inputs based on status and user role ownership
    let actionAreaHtml = "";
    
    // Check if the current logged-in role owns this ticket
    const isOwner = ticket.roleOwner === currentRole && ticket.status !== "closed";
    
    if (isOwner) {
        let uploadEvidenceForm = "";
        
        // Supervisor needs to upload evidence to declare 'Done'
        if (currentRole === "supervisor") {
            uploadEvidenceForm = `
                <div style="margin-top:12px; margin-bottom:12px;">
                    <div class="image-uploader-simulator" style="padding:12px;" onclick="triggerMockPhotoUpload()">
                        <span style="font-size:11px; font-weight:700;">Simulasi Unggah Bukti Foto Penyelesaian (Wajib)</span>
                    </div>
                    <div class="uploaded-thumbs-row" id="evidenceThumbsArea"></div>
                </div>
            `;
        }
        
        actionAreaHtml = `
            <div class="modal-actions">
                <input type="text" class="modal-input-comment" id="modalCommentInput" placeholder="Tulis komentar tindak lanjut / keterangan...">
                ${uploadEvidenceForm}
                <div class="modal-btn-row">
                    <button class="btn-reset-data" onclick="submitTicketAction(false)">Tandai Belum Selesai (Not Done)</button>
                    <button class="btn-primary" onclick="submitTicketAction(true)">Selesaikan Kasus (Done) ✓</button>
                </div>
            </div>
        `;
    } else if (ticket.status !== "closed") {
        actionAreaHtml = `
            <div style="font-size:11.5px; color:var(--text-dim); text-align:center; padding:10px; border:1px dashed var(--border-medium); border-radius:8px;">
                Anda tidak memiliki hak akses aksi pada tiket ini. Tanggung jawab berada pada level: <strong>${ticket.roleOwner.toUpperCase()}</strong>.
            </div>
        `;
    } else {
        actionAreaHtml = `
            <div style="font-size:12px; color:var(--accent-green); font-weight:700; text-align:center; padding:8px; border:1px solid rgba(16, 185, 129, 0.2); border-radius:8px; background:rgba(16, 185, 129, 0.05);">
                TICKET CLOSED LOOP COMPLETE ✓
            </div>
        `;
    }
    
    // Render evidence images
    let evidencePhotosHtml = "";
    if (ticket.evidence && ticket.evidence.length > 0) {
        evidencePhotosHtml = `<div class="meta-row" style="grid-column: span 2; margin-top:8px;">
            <span class="meta-label">Dokumentasi Bukti Lapangan / Perbaikan:</span>
            <div class="uploaded-thumbs-row" style="justify-content:flex-start;">
                ${ticket.evidence.map(img => `<div class="uploaded-thumb" style="background-image:url(${img}); width:80px; height:80px;"></div>`).join('')}
            </div>
        </div>`;
    }

    // Render escalation pipeline steps visually
    const steps = [
        { key: "supervisor", label: "Supervisor", color: "var(--role-admin)" },
        { key: "gm", label: "GM UIC", color: "var(--role-gm)" },
        { key: "ceo", label: "CEO Region", color: "var(--role-ceo)" },
        { key: "cxho", label: "CX HO", color: "var(--role-cxho)" }
    ];
    
    let pipelineHtml = `<div class="escalation-badge-flow">`;
    steps.forEach((step, idx) => {
        const isActive = ticket.roleOwner === step.key && ticket.status !== 'closed';
        const isPast = ticket.status === 'closed' || steps.findIndex(s => s.key === ticket.roleOwner) > idx;
        const classes = isActive ? "active" : "";
        const style = isActive ? `--step-color:${step.color};` : (isPast ? `color:var(--accent-green); text-decoration:line-through;` : "");
        
        pipelineHtml += `<span class="badge-step ${classes}" style="${style}">${step.label}</span>`;
        if (idx < steps.length - 1) {
            pipelineHtml += `<span class="badge-step-arrow">→</span>`;
        }
    });
    pipelineHtml += `</div>`;

    body.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:1px solid var(--border-medium); padding-bottom:12px;">
            <div>
                <span class="badge-status ${ticket.status}" style="margin-bottom:6px;">${ticket.status.toUpperCase()}</span>
                <h3 style="font-size:16px; font-weight:800;">${ticket.id} : ${ticket.title}</h3>
                <p style="font-size:12px; color:var(--text-sub); margin-top:2px;">Touchpoint: ${ticket.touchpoint.toUpperCase()} | Lokasi: ${ticket.location}</p>
            </div>
        </div>
        
        <div class="ticket-detail-grid">
            <!-- Left Info Area -->
            <div class="ticket-meta-section">
                ${pipelineHtml}
                <div class="meta-row">
                    <span class="meta-label">Nilai Temuan:</span>
                    <span class="meta-val" style="color:${ticket.score < 50 ? 'var(--accent-red)' : 'var(--accent-yellow)'}">${ticket.score}% (Di Bawah Standar)</span>
                </div>
                <div class="meta-row">
                    <span class="meta-label">SLA Penyelesaian:</span>
                    <span class="meta-val" style="color:var(--accent-yellow); font-family:var(--font-mono);">${ticket.status === 'closed' ? 'Selesai' : formatSLA(ticket.slaRemaining)}</span>
                </div>
                <div class="meta-row">
                    <span class="meta-label">Deskripsi Kasus:</span>
                    <span class="meta-val" style="font-weight:400; font-size:12.5px; color:var(--text-sub); line-height:1.4;">${ticket.notes}</span>
                </div>
                ${evidencePhotosHtml}
            </div>
            
            <!-- Right Interaction Area -->
            <div class="ticket-activity-section">
                <span class="meta-label">Catatan Aktivitas / Audit Trail:</span>
                <div class="comments-log">
                    ${commentsHtml}
                </div>
                ${actionAreaHtml}
            </div>
        </div>
    `;
    
    // Bind evidence uploader events inside modal if supervisor owns it
    if (isOwner && currentRole === "supervisor") {
        renderEvidenceThumbnails();
    }
}

// Custom photo thumbnails display specifically inside the details modal
function renderEvidenceThumbnails() {
    const area = document.getElementById("evidenceThumbsArea");
    if (!area) return;
    area.innerHTML = "";
    currentUploadedImages.forEach((imgSrc, index) => {
        const thumb = document.createElement("div");
        thumb.className = "uploaded-thumb";
        thumb.style.backgroundImage = `url(${imgSrc})`;
        thumb.innerHTML = `<button type="button" class="uploaded-thumb-remove" onclick="removeUploadedPhoto(${index}); renderEvidenceThumbnails();">×</button>`;
        area.appendChild(thumb);
    });
}

// Action form submit (Done / Not Done)
function submitTicketAction(isDone) {
    const commentInput = document.getElementById("modalCommentInput");
    const commentText = commentInput ? commentInput.value.trim() : "";
    
    const ticket = tickets.find(t => t.id === selectedTicketId);
    if (!ticket) return;
    
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    if (isDone) {
        // Supervisor needs to upload at least one image evidence
        if (currentRole === "supervisor" && currentUploadedImages.length === 0) {
            alert("Harap unggah minimal 1 foto bukti penyelesaian kerja!");
            return;
        }
        
        ticket.status = "closed";
        ticket.comments.push({
            user: `${currentRole.toUpperCase()} (Tindak Lanjut)`,
            role: currentRole,
            text: commentText || "Pekerjaan dinyatakan SELESAI (Done) oleh pemilik tiket.",
            time: timeNow
        });
        
        // Append resolution evidence images
        if (currentUploadedImages.length > 0) {
            ticket.evidence = [...ticket.evidence, ...currentUploadedImages];
        }
        
        showToast("Tiket Ditutup", `Tiket ${ticket.id} berhasil diselesaikan dan berstatus Closed!`, "var(--accent-green)");
    } else {
        // Supervisor decides NOT DONE: trigger alert or manual escalation decision
        ticket.comments.push({
            user: `${currentRole.toUpperCase()} (Tindak Lanjut)`,
            role: currentRole,
            text: commentText || "Kasus ditinjau ulang: Pekerjaan BELUM SELESAI (Not Done).",
            time: timeNow
        });
        
        // Ask for manual escalation immediately
        const escalateImmediate = confirm("Apakah Anda ingin langsung menaikkan (eskalasikan) tiket ini ke level yang lebih tinggi?");
        if (escalateImmediate) {
            escalateTicketAutomatically(ticket);
        } else {
            showToast("Tiket Diperbarui", `Komentar berhasil ditambahkan ke tiket ${ticket.id}. SLA terus berjalan.`, "var(--accent-yellow)");
        }
    }
    
    // Clear temp lists
    currentUploadedImages = [];
    saveState();
    closeTicketDetail();
    renderDashboardStats();
    renderTicketTables();
}

// Toggle profile dropdown
function toggleProfileDropdown(e) {
    e.stopPropagation();
    document.getElementById("roleDropdownList").classList.toggle("active");
}

// Window init bindings
window.addEventListener("click", () => {
    const list = document.getElementById("roleDropdownList");
    if (list) list.classList.remove("active");
});

function renderSurveyResults() {
    const tbody = document.querySelector("#surveyResultsTable tbody");
    if(!tbody) return;
    
    if(surveyResults.length === 0) {
        tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; padding:24px; color:var(--text-dim);">Belum ada hasil survey.</td></tr>`;
        return;
    }
    
    // Sort descending by date & time (newest first)
    const sorted = [...surveyResults].sort((a,b) => {
        const dateA = new Date(a.date + " " + a.time);
        const dateB = new Date(b.date + " " + b.time);
        return dateB - dateA;
    });
    
    tbody.innerHTML = "";
    sorted.forEach(res => {
        let evHtml = res.evidence && res.evidence.length > 0 ? `<div style="margin-top:4px;"><a href="${res.evidence[0]}" target="_blank" style="color:var(--accent-blue); font-size:11px;">Lihat Bukti</a></div>` : "";
        let notesHtml = res.notes ? `<div style="font-size:11px; color:var(--text-dim); margin-top:4px;">${res.notes}</div>` : `<div style="font-size:11px; color:var(--text-dim); margin-top:4px;">-</div>`;
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${res.date} <br><span style="font-size:11px; color:var(--text-dim);">${res.time}</span></td>
            <td>${res.location}<br><span style="font-size:11px; color:var(--text-dim);">Tipe: ${res.type.toUpperCase()}</span></td>
            <td><strong style="color:${res.score < 70 ? 'var(--accent-red)' : 'var(--accent-green)'}">${res.score}</strong></td>
            <td>${notesHtml}${evHtml}</td>
        `;
        tbody.appendChild(tr);
    });
}

window.onload = () => {
    // Initial Nav render
    renderSidebarNavLinks();
    
    // Set active user profile dropdown text
    changeUserRole(currentRole);
    
    // Initial data render
    renderConfigList();
    
    // Start ticket timers decrement
    startSLATicker();
};
