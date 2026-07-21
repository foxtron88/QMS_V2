/**
 * CMS Logic for Managing QMS Master Data Pertanyaan
 */

// Load initial config from localStorage or use a fallback empty array
let configs = JSON.parse(localStorage.getItem("configs")) || [];

// If configs is empty, try to fetch the default configs from app.js if they existed,
// but since we can't easily import app.js variables here without exposing them globally,
// we just rely on localStorage which should be populated if the user visited index.html.

document.addEventListener("DOMContentLoaded", () => {
    if (configs.length === 0) {
        // Simple fallback just in case
        alert("Tidak ada master data ditemukan. Silakan kunjungi dashboard utama terlebih dahulu untuk inisialisasi, atau tambah data baru.");
    }
    renderTable();
});

function saveState() {
    localStorage.setItem("configs", JSON.stringify(configs));
    renderTable();
}

function renderTable(filterText = "") {
    const tbody = document.getElementById("cmsTableBody");
    if (!tbody) return;
    
    tbody.innerHTML = "";
    
    let filtered = configs;
    if (filterText) {
        const lower = filterText.toLowerCase();
        filtered = configs.filter(c => 
            (c.title && c.title.toLowerCase().includes(lower)) || 
            (c.journey && c.journey.toLowerCase().includes(lower)) ||
            (c.locationCode && c.locationCode.toLowerCase().includes(lower))
        );
    }
    
    if (filtered.length === 0) {
        tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:20px; color:var(--text-dim);">Belum ada data konfigurasi.</td></tr>`;
        return;
    }
    
    filtered.forEach(cfg => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td style="font-family:monospace; font-size:12px; color:var(--accent-blue);">${cfg.locationCode || '-'}</td>
            <td><strong>${cfg.title}</strong></td>
            <td><span class="status-badge status-closed" style="background:rgba(255,255,255,0.1); color:white;">${(cfg.type || 'N/A').toUpperCase()}</span></td>
            <td>${cfg.journey || '-'}</td>
            <td>${(cfg.touchpoint || '-').toUpperCase()}</td>
            <td>${cfg.questions ? cfg.questions.length : 0} Butir</td>
            <td>
                <button class="btn-action-table" style="background:var(--role-officer);" onclick="editConfig('${cfg.id}')">Edit</button>
                <button class="btn-action-table" style="background:var(--accent-red);" onclick="deleteConfig('${cfg.id}')">Hapus</button>
            </td>
        `;
        tbody.appendChild(tr);
    });
}

function filterTable() {
    const val = document.getElementById("searchInput").value;
    renderTable(val);
}

function openModal() {
    document.getElementById("cmsModal").classList.add("active");
    // Reset Form
    document.getElementById("cfgId").value = "";
    document.getElementById("cfgTitle").value = "";
    document.getElementById("cfgType").value = "inspection";
    document.getElementById("cfgTouchPoint").value = "product";
    document.getElementById("cfgJourney").value = "";
    document.getElementById("cfgLocationCode").value = "";
    document.getElementById("cfgMandatory").value = "true";
    document.getElementById("modalTitle").innerText = "Tambah Master Data";
    
    // Clear questions
    document.getElementById("questionsContainer").innerHTML = "";
    
    // Add one default empty question
    addQuestionField();
}

function closeModal() {
    document.getElementById("cmsModal").classList.remove("active");
}

function addQuestionField(qText = "", qType = "single") {
    const container = document.getElementById("questionsContainer");
    const div = document.createElement("div");
    div.className = "q-item";
    
    const input = document.createElement("input");
    input.type = "text";
    input.placeholder = "Tuliskan pertanyaan di sini...";
    input.value = qText;
    input.className = "q-input-text";
    
    const select = document.createElement("select");
    select.className = "q-input-type";
    select.innerHTML = `
        <option value="single" ${qType === 'single' ? 'selected' : ''}>Pilihan Tunggal (Ya/Tidak)</option>
        <option value="survey_choice" ${qType === 'survey_choice' ? 'selected' : ''}>Survey (1-5 Bintang)</option>
        <option value="time" ${qType === 'time' ? 'selected' : ''}>Waktu (Stopwatch)</option>
    `;
    
    const btnDel = document.createElement("button");
    btnDel.type = "button";
    btnDel.className = "btn-remove";
    btnDel.innerHTML = "✖";
    btnDel.onclick = function() {
        container.removeChild(div);
    };
    
    div.appendChild(input);
    div.appendChild(select);
    div.appendChild(btnDel);
    
    container.appendChild(div);
}

function saveConfig() {
    const idField = document.getElementById("cfgId").value;
    const title = document.getElementById("cfgTitle").value.trim();
    const type = document.getElementById("cfgType").value;
    const touchPoint = document.getElementById("cfgTouchPoint").value;
    const journey = document.getElementById("cfgJourney").value.trim();
    let locationCode = document.getElementById("cfgLocationCode").value.trim();
    const mandatory = document.getElementById("cfgMandatory").value === "true";
    
    if (!title) {
        alert("Judul form wajib diisi!");
        return;
    }
    
    if (!locationCode) {
        // Auto generate location code if empty
        const prefix = (journey || title.split(" ")[0]).substring(0, 5).toUpperCase().replace(/\\s+/g, '-');
        locationCode = prefix + "-" + Math.floor(100 + Math.random() * 900);
    }
    
    // Gather questions
    const qItems = document.querySelectorAll(".q-item");
    const questions = [];
    qItems.forEach((item, index) => {
        const text = item.querySelector(".q-input-text").value.trim();
        const qType = item.querySelector(".q-input-type").value;
        if (text) {
            questions.push({
                id: "q_" + Date.now() + "_" + index,
                text: text,
                type: qType,
                mandatory: true
            });
        }
    });
    
    if (questions.length === 0) {
        alert("Minimal harus ada satu pertanyaan yang valid!");
        return;
    }
    
    const configData = {
        id: idField ? idField : "config-" + Date.now(),
        title: title,
        type: type,
        touchpoint: touchPoint,
        journey: journey,
        area: journey, // Maintain compatibility with app.js which might still use area
        checkpoint: "Umum",
        mandatory: mandatory,
        locationCode: locationCode,
        questions: questions
    };
    
    if (idField) {
        // Update existing
        const index = configs.findIndex(c => c.id === idField);
        if (index !== -1) {
            configs[index] = configData;
        }
    } else {
        // Create new
        configs.push(configData);
    }
    
    saveState();
    closeModal();
    
    alert("Master Data berhasil disimpan!");
}

function editConfig(cfgId) {
    const cfg = configs.find(c => c.id === cfgId);
    if (!cfg) return;
    
    openModal();
    document.getElementById("modalTitle").innerText = "Edit Master Data";
    document.getElementById("cfgId").value = cfg.id;
    document.getElementById("cfgTitle").value = cfg.title;
    document.getElementById("cfgType").value = cfg.type || 'inspection';
    document.getElementById("cfgTouchPoint").value = cfg.touchpoint || 'product';
    document.getElementById("cfgJourney").value = cfg.journey || cfg.area || '';
    document.getElementById("cfgLocationCode").value = cfg.locationCode || '';
    document.getElementById("cfgMandatory").value = cfg.mandatory ? "true" : "false";
    
    // Clear and populate questions
    const container = document.getElementById("questionsContainer");
    container.innerHTML = "";
    
    if (cfg.questions && cfg.questions.length > 0) {
        cfg.questions.forEach(q => {
            addQuestionField(q.text, q.type);
        });
    } else {
        addQuestionField();
    }
}

function deleteConfig(cfgId) {
    if (confirm("Anda yakin ingin menghapus Master Data ini? Tindakan ini tidak dapat dibatalkan.")) {
        configs = configs.filter(c => c.id !== cfgId);
        saveState();
    }
}

function resetMasterData() {
    if (confirm("PERHATIAN: Semua data konfigurasi Anda akan dihapus dan dikembalikan ke default. Lanjutkan?")) {
        // We will remove configs from localStorage, and next time index.html loads it will use DEFAULT_CONFIGS.
        // For this page, we'll reload it empty or prompt them to visit dashboard.
        localStorage.removeItem("configs");
        configs = [];
        renderTable();
        alert("Data telah di-reset. Silakan kembali ke Dashboard untuk memuat ulang default data.");
    }
}
