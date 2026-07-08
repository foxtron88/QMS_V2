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
let configs = JSON.parse(localStorage.getItem("qms_configs")) || DEFAULT_CONFIGS;
let tickets = JSON.parse(localStorage.getItem("qms_tickets")) || DEFAULT_TICKETS;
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
    localStorage.setItem("qms_configs", JSON.stringify(configs));
    localStorage.setItem("qms_tickets", JSON.stringify(tickets));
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
        configs = DEFAULT_CONFIGS;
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
        <a href="#" class="nav-link ${activeView === 'config' ? 'active' : ''}" onclick="switchView('config')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-2 2 2 2 0 01-2-2v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83 0 2 2 0 010-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 01-2-2 2 2 0 012-2h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 010-2.83 2 2 0 012.83 0l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 012-2 2 2 0 012 2v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 0 2 2 0 010 2.83l-.06.06a1.65 1.65 0 00-.33 1.82V9a1.65 1.65 0 001.51 1H21a2 2 0 012 2 2 2 0 01-2 2h-.09a1.65 1.65 0 00-1.51 1z"/></svg>
            <span>Konfigurasi Inspeksi</span>
        </a>`;
    } else if (currentRole === "officer") {
        html += `
        <span class="nav-header-label">Officer Lapangan</span>
        <a href="#" class="nav-link ${activeView === 'officer-scan' ? 'active' : ''}" onclick="switchView('officer-scan')">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M23 19a2 2 0 01-2 2H3a2 2 0 01-2-2V8a2 2 0 012-2h4l2-3h6l2 3h4a2 2 0 012 2z"/><circle cx="12" cy="13" r="4"/></svg>
            <span>Scan QR Inspeksi</span>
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
    } else if (viewName === "officer-scan") {
        renderScanSelect();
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

// Render Config list inside Admin panel
function renderConfigList() {
    const listDiv = document.getElementById("configListContainer");
    if (!listDiv) return;
    
    listDiv.innerHTML = "";
    
    configs.forEach(cfg => {
        const item = document.createElement("div");
        item.style.cssText = "background:rgba(255,255,255,0.015); border:1px solid var(--border-subtle); border-radius:10px; padding:12px 16px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;";
        item.innerHTML = `
            <div>
                <h4 style="font-size:14px; margin-bottom:4px;">${cfg.title}</h4>
                <p style="font-size:11px; color:var(--text-dim);">Touchpoint: ${cfg.touchpoint.toUpperCase()} | Lokasi: ${cfg.area} - ${cfg.checkpoint}</p>
            </div>
            <div style="display:flex; gap:8px;">
                <button class="btn-action-table" style="background:var(--role-officer);" onclick="simulateQRLink('${cfg.locationCode}')">QR Link</button>
                <button class="btn-reset-data" style="padding:4px 8px;" onclick="deleteConfig('${cfg.id}')">Hapus</button>
            </div>
        `;
        listDiv.appendChild(item);
    });
}

// Create inspection config
function saveInspectionConfig(event) {
    event.preventDefault();
    
    const title = document.getElementById("cfgTitle").value;
    const touchpoint = document.getElementById("cfgTouchpoint").value;
    const area = document.getElementById("cfgArea").value;
    const checkpoint = document.getElementById("cfgCheckpoint").value;
    const q1 = document.getElementById("cfgQ1").value;
    const q2 = document.getElementById("cfgQ2").value;
    const q3 = document.getElementById("cfgQ3").value;
    
    if (!title || !area || !checkpoint || !q1) {
        alert("Mohon lengkapi judul, area, checkpoint, dan minimal 1 pertanyaan!");
        return;
    }
    
    const newId = "config-" + Date.now();
    const locCode = area.toUpperCase().replace(/\s+/g, '-') + "-" + Math.floor(100 + Math.random() * 900);
    
    const newCfg = {
        id: newId,
        title: title,
        type: "inspection",
        touchpoint: touchpoint,
        area: area,
        checkpoint: checkpoint,
        mandatory: true,
        questions: [
            { id: "q1", text: q1, type: touchpoint === "process" ? "time" : "single" }
        ],
        locationCode: locCode
    };
    
    if (q2) newCfg.questions.push({ id: "q2", text: q2, type: touchpoint === "process" ? "time" : "single" });
    if (q3) newCfg.questions.push({ id: "q3", text: q3, type: touchpoint === "process" ? "time" : "single" });
    
    configs.push(newCfg);
    saveState();
    
    // Clear forms
    document.getElementById("cfgTitle").value = "";
    document.getElementById("cfgArea").value = "";
    document.getElementById("cfgCheckpoint").value = "";
    document.getElementById("cfgQ1").value = "";
    document.getElementById("cfgQ2").value = "";
    document.getElementById("cfgQ3").value = "";
    
    renderConfigList();
    
    // Generate QR visual mockup
    generateQRMockup(newCfg);
    showToast("Konfigurasi Berhasil", "Sistem berhasil menambahkan konfigurasi dan meng-generate QR Code lokasi!");
}

function deleteConfig(cfgId) {
    if (confirm("Hapus konfigurasi ini?")) {
        configs = configs.filter(c => c.id !== cfgId);
        saveState();
        renderConfigList();
    }
}

// Generate Mock QR Code image inside configuration view
function generateQRMockup(cfg) {
    const container = document.getElementById("qrMockupArea");
    if (!container) return;
    
    const qrUrl = `${location.protocol}//${location.host}${location.pathname}?qr=${cfg.locationCode}`;
    
    container.innerHTML = `
        <div class="qr-box">
            <svg width="150" height="150" viewBox="0 0 100 100" fill="black">
                <!-- Outer borders for QR structure -->
                <rect x="0" y="0" width="30" height="30" fill="none" stroke="black" stroke-width="6"/>
                <rect x="70" y="0" width="30" height="30" fill="none" stroke="black" stroke-width="6"/>
                <rect x="0" y="70" width="30" height="30" fill="none" stroke="black" stroke-width="6"/>
                
                <rect x="10" y="10" width="10" height="10"/>
                <rect x="80" y="10" width="10" height="10"/>
                <rect x="10" y="80" width="10" height="10"/>
                
                <!-- Random QR grids -->
                <rect x="40" y="5" width="8" height="20"/>
                <rect x="55" y="10" width="12" height="8"/>
                <rect x="35" y="45" width="20" height="10"/>
                <rect x="60" y="60" width="15" height="15"/>
                <rect x="80" y="40" width="10" height="25"/>
                <rect x="15" y="45" width="10" height="15"/>
                <rect x="45" y="80" width="15" height="10"/>
            </svg>
        </div>
        <div style="font-size:12px; font-weight:700; color:var(--text-main); margin-bottom:4px;">${cfg.title}</div>
        <div class="qr-url-display">${qrUrl}</div>
        <button class="btn-action-table" style="margin-top:12px; background:var(--role-officer);" onclick="simulateQRLink('${cfg.locationCode}')">Mulai Uji Inspeksi Loker ini</button>
    `;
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
    
    configs.forEach(cfg => {
        const option = document.createElement("option");
        option.value = cfg.locationCode;
        option.textContent = `[${cfg.locationCode}] - ${cfg.area} / ${cfg.checkpoint}`;
        select.appendChild(option);
    });
}

// Load dynamic inspection checklist for officer
function loadInspectionQuestions() {
    const locCode = document.getElementById("locSelectOption").value;
    const questionsContainer = document.getElementById("officerQuestionsContainer");
    const submitBtn = document.getElementById("btnOfficerSubmit");
    
    if (!locCode) {
        questionsContainer.innerHTML = `<div style="text-align:center; color:var(--text-dim); padding:40px;">Pilih lokasi scan QR terlebih dahulu untuk memuat pertanyaan.</div>`;
        submitBtn.style.display = "none";
        return;
    }
    
    const cfg = configs.find(c => c.locationCode === locCode);
    if (!cfg) return;
    
    submitBtn.style.display = "inline-flex";
    questionsContainer.innerHTML = "";
    
    // Show location card
    const header = document.createElement("div");
    header.className = "glass-card inspect-location-card";
    header.innerHTML = `
        <div class="inspect-location-info">
            <div>
                <span class="badge-touchpoint ${cfg.touchpoint}" style="margin-bottom:6px;">${cfg.touchpoint.toUpperCase()}</span>
                <h3 class="inspect-location-name">${cfg.title}</h3>
                <p style="font-size:12px; color:var(--text-sub); margin-top:2px;">Area: ${cfg.area} | Checkpoint: ${cfg.checkpoint}</p>
            </div>
            <div style="font-family:var(--font-mono); font-size:12px; color:var(--text-dim);">LOKASI: ${cfg.locationCode}</div>
        </div>
    `;
    questionsContainer.appendChild(header);
    
    // Add dynamic questions
    cfg.questions.forEach((q, index) => {
        const qCard = document.createElement("div");
        qCard.className = "inspect-question-card";
        qCard.setAttribute("data-qid", q.id);
        
        let answerControls = "";
        
        if (cfg.touchpoint === "process") {
            // Process Touchpoint logic: normal/special state, sampel, timer, image uploads
            answerControls = `
                <div class="config-layout" style="margin-bottom:12px;">
                    <div class="config-form-group">
                        <label>Kondisi Operasional</label>
                        <select class="config-select select-opt-condition">
                            <option value="normal">Normal</option>
                            <option value="khusus">Kondisi Khusus / Peak Hours</option>
                        </select>
                    </div>
                    <div class="config-form-group">
                        <label>Jumlah Sampel yang Diamati</label>
                        <input type="number" class="config-input input-opt-samples" value="5" min="1">
                    </div>
                </div>
                
                <div class="process-controls">
                    <!-- TIMER BOX -->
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
                    
                    <!-- PHOTO UPLOADER SIMULATOR -->
                    <div>
                        <div class="image-uploader-simulator" onclick="triggerMockPhotoUpload()">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="color:var(--role-officer);"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
                            <span style="font-size:12px; font-weight:700;">Simulasi Unggah Foto Pendukung</span>
                            <span style="font-size:10px; color:var(--text-dim);">Klik untuk unggah foto (Maks 5 foto - auto-compress)</span>
                        </div>
                        <div class="uploaded-thumbs-row" id="photoThumbsArea"></div>
                    </div>
                </div>
                
                <textarea class="shopper-notes-textarea" placeholder="Input shopper notes / deskripsi detail aktivitas pengamatan..."></textarea>
            `;
        } else {
            // People or Product Touchpoint: Pembobotan Ya (100), Tidak Catatan (50), Tidak (0), N/A
            answerControls = `
                <div class="scoring-options">
                    <button type="button" class="scoring-btn" data-val="100" onclick="selectQuestionScore(this)">Ya (100)</button>
                    <button type="button" class="scoring-btn" data-val="50" onclick="selectQuestionScore(this)">Ya dengan Catatan (50)</button>
                    <button type="button" class="scoring-btn" data-val="0" onclick="selectQuestionScore(this)">Tidak (0)</button>
                    <button type="button" class="scoring-btn" data-val="na" onclick="selectQuestionScore(this)">Tidak Applicable (N/A)</button>
                </div>
                <textarea class="shopper-notes-textarea" placeholder="Tambahkan catatan shopper notes jika menjawab Tidak atau dengan Catatan..."></textarea>
            `;
        }
        
        qCard.innerHTML = `
            <div class="question-text">${index + 1}. ${q.text}</div>
            ${answerControls}
        `;
        
        questionsContainer.appendChild(qCard);
    });
}

// Scoring selector handler
function selectQuestionScore(btn) {
    const parent = btn.parentElement;
    parent.querySelectorAll(".scoring-btn").forEach(el => el.classList.remove("selected"));
    btn.classList.add("selected");
}

// Timer Functions for Process touchpoint
function startTimer(qid) {
    if (currentTimer) return;
    
    const display = document.getElementById(`timerDisp_${qid}`);
    let startTime = Date.now() - timerSeconds * 10;
    
    currentTimer = setInterval(() => {
        timerSeconds = Math.floor((Date.now() - startTime) / 10);
        
        let centiseconds = timerSeconds % 100;
        let seconds = Math.floor(timerSeconds / 100) % 60;
        let minutes = Math.floor(timerSeconds / 6000);
        
        display.textContent = 
            (minutes < 10 ? "0" + minutes : minutes) + ":" + 
            (seconds < 10 ? "0" + seconds : seconds) + "." + 
            (centiseconds < 10 ? "0" + centiseconds : centiseconds);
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
    
    // Auto scroll laps container to bottom
    container.scrollTop = container.scrollHeight;
}

function resetTimer(qid) {
    stopTimer(qid);
    timerSeconds = 0;
    timerLaps = [];
    document.getElementById(`timerDisp_${qid}`).textContent = "00:00.00";
    document.getElementById(`lapsContainer_${qid}`).innerHTML = `<div style="color:var(--text-dim); text-align:center;">Belum ada pengukuran lap.</div>`;
}

// Mock Photo Upload Compressor Simulator
function triggerMockPhotoUpload() {
    if (currentUploadedImages.length >= 5) {
        alert("Maksimal 5 foto bukti yang diperbolehkan!");
        return;
    }
    
    // Simulate photo upload by generating a dummy color canvas image with timestamp
    const canvas = document.createElement("canvas");
    canvas.width = 150;
    canvas.height = 150;
    const ctx = canvas.getContext("2d");
    
    // Random bg colors
    const colors = ["#4f46e5", "#06b6d4", "#ec4899", "#f59e0b", "#a855f7"];
    const randomCol = colors[Math.floor(Math.random() * colors.length)];
    ctx.fillStyle = randomCol;
    ctx.fillRect(0,0,150,150);
    
    // Text watermark
    ctx.fillStyle = "white";
    ctx.font = "bold 12px sans-serif";
    ctx.fillText("QMS INSPECT FOTO", 10, 30);
    ctx.font = "9px sans-serif";
    ctx.fillText(new Date().toLocaleTimeString(), 10, 50);
    ctx.fillText("Compressed Base64", 10, 70);
    
    const imgDataUrl = canvas.toDataURL("image/jpeg", 0.7); // 70% quality compression simulation
    currentUploadedImages.push(imgDataUrl);
    
    renderUploadedThumbnails();
}

function renderUploadedThumbnails() {
    const area = document.getElementById("photoThumbsArea");
    if (!area) return;
    
    area.innerHTML = "";
    currentUploadedImages.forEach((imgSrc, index) => {
        const thumb = document.createElement("div");
        thumb.className = "uploaded-thumb";
        thumb.style.backgroundImage = `url(${imgSrc})`;
        thumb.innerHTML = `<button type="button" class="uploaded-thumb-remove" onclick="removeUploadedPhoto(${index})">×</button>`;
        area.appendChild(thumb);
    });
}

function removeUploadedPhoto(index) {
    currentUploadedImages.splice(index, 1);
    renderUploadedThumbnails();
}

// Submit Inspection Checklist & trigger Under-perform evaluations
function submitOfficerInspection() {
    const locCode = document.getElementById("locSelectOption").value;
    if (!locCode) return;
    
    const cfg = configs.find(c => c.locationCode === locCode);
    if (!cfg) return;
    
    let scores = [];
    let isUnderPerform = false;
    let combinedNotes = "";
    
    const questionCards = document.querySelectorAll(".inspect-question-card");
    
    if (cfg.touchpoint === "process") {
        // Evaluate process metrics: normal/special state, lap counts
        const condition = document.querySelector(".select-opt-condition").value;
        const samples = document.querySelector(".input-opt-samples").value;
        const notes = document.querySelector(".shopper-notes-textarea").value;
        
        // SLA breach indicator if lap measurement is very slow (> 10 seconds per process sample)
        let totalTimeSec = timerSeconds / 100;
        let averageTime = timerLaps.length > 0 ? (totalTimeSec / timerLaps.length) : totalTimeSec;
        
        // Standard threshold speed is 8 seconds. If average lap exceeds 8 seconds -> under perform
        const threshold = 8.0;
        const score = averageTime > threshold ? 40 : 100;
        scores.push(score);
        
        combinedNotes = `Kondisi: ${condition.toUpperCase()} | Sampel: ${samples} | Rata-rata waktu: ${averageTime.toFixed(2)} detik. Laps: [${timerLaps.join(', ')}]. Catatan: ${notes}`;
        
        if (score < 70) isUnderPerform = true;
    } else {
        // Evaluate People / Product scoring inputs
        let valid = true;
        
        questionCards.forEach(card => {
            const selectedBtn = card.querySelector(".scoring-btn.selected");
            const notesText = card.querySelector(".shopper-notes-textarea").value;
            
            if (!selectedBtn) {
                valid = false;
                return;
            }
            
            const val = selectedBtn.getAttribute("data-val");
            if (val !== "na") {
                scores.push(parseInt(val));
                if (parseInt(val) < 70) {
                    isUnderPerform = true;
                }
            }
            
            if (notesText) {
                combinedNotes += (combinedNotes ? " | " : "") + notesText;
            }
        });
        
        if (!valid) {
            alert("Harap jawab semua pertanyaan kuesioner!");
            return;
        }
    }
    
    // Calculate final score average
    const finalScore = scores.length > 0 ? Math.round(scores.reduce((a,b) => a+b, 0) / scores.length) : 100;
    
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

window.onload = () => {
    // Initial Nav render
    renderSidebarNavLinks();
    
    // Set active user profile dropdown text
    changeUserRole(currentRole);
    
    // Start ticket timers decrement
    startSLATicker();
};
