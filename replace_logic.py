import re

with open('/Users/erwanramadhani/Documents/QMS_Apps/js/app.js', 'r') as f:
    content = f.read()

# Replace config saving logic
config_replacement = """
// CSV Uploader Config
function processCSVUpload() {
    const fileInput = document.getElementById("csvFileInput");
    const file = fileInput.files[0];
    if (!file) {
        alert("Silakan pilih file CSV terlebih dahulu.");
        return;
    }

    const reader = new FileReader();
    reader.onload = function(e) {
        const text = e.target.result;
        const rows = text.split('\\n');
        if (rows.length < 2) {
            alert("File CSV kosong atau tidak valid.");
            return;
        }
        
        let tempConfigs = {};
        
        for (let i = 1; i < rows.length; i++) {
            const line = rows[i].trim();
            if (!line) continue;
            
            const cols = line.split(','); 
            if (cols.length >= 4) {
                const pilar = cols[0].trim().toLowerCase();
                const lokasi = cols[1].trim();
                const tipe = cols[2].trim().toLowerCase(); // survey / inspeksi
                const pertanyaan = cols.slice(3).join(',').trim().replace(/^"|"$/g, '');

                if (!lokasi || !pertanyaan) continue;
                
                const groupKey = `${lokasi}_${tipe}`;
                if (!tempConfigs[groupKey]) {
                    tempConfigs[groupKey] = {
                        id: "config-" + Date.now() + "-" + i,
                        title: `Form ${tipe.toUpperCase()} - ${lokasi}`,
                        type: tipe,
                        touchpoint: pilar,
                        area: lokasi,
                        checkpoint: "Umum",
                        mandatory: true,
                        questions: [],
                        locationCode: lokasi.toUpperCase().replace(/\\s+/g, '-') + "-" + Math.floor(100 + Math.random() * 900)
                    };
                }
                
                tempConfigs[groupKey].questions.push({
                    id: "q" + Date.now() + "-" + i,
                    text: pertanyaan,
                    type: tipe === "survey" ? "survey_choice" : "single"
                });
            }
        }
        
        Object.values(tempConfigs).forEach(cfg => configs.push(cfg));
        saveState();
        
        fileInput.value = "";
        renderConfigList();
        renderScanSelect();
        showToast("Upload Berhasil", `Berhasil mengunggah ${Object.keys(tempConfigs).length} lokasi/tipe dari CSV!`);
    };
    reader.readAsText(file);
}

function deleteConfig(cfgId) {
    if (confirm("Hapus konfigurasi ini?")) {
        configs = configs.filter(c => c.id !== cfgId);
        saveState();
        renderConfigList();
    }
}

function generateQRMockup(cfg) {
    // Legacy removed for CSV bulk
}
"""

# Find the block from saveInspectionConfig to simulateQRLink
content = re.sub(r'// Create inspection config.*?// Render selector in Officer scanning simulation', config_replacement + '\\n// Render selector in Officer scanning simulation', content, flags=re.DOTALL)

# Replace loadInspectionQuestions and logic
officer_logic = """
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
        modeHeader.innerHTML = `<h2 style="color:var(--accent-purple);">MODE: INSPEKSI FASILITAS</h2><p style="color:var(--text-sub);">Area: ${cfg.area}</p>`;
    } else {
        inspectInputs.style.display = "none";
        submitBtn.disabled = false;
        submitBtn.textContent = "Kirim Hasil Survey ↗";
        submitBtn.style.opacity = "1";
        modeHeader.innerHTML = `<h2 style="color:var(--accent-blue);">MODE: SURVEY LAYANAN</h2><p style="color:var(--text-sub);">Area: ${cfg.area}</p>`;
    }

    cfg.questions.forEach((q, index) => {
        const qCard = document.createElement("div");
        qCard.className = "inspect-question-card";
        qCard.setAttribute("data-qid", q.id);
        
        let answerControls = "";
        
        if (cfg.type === "inspeksi") {
            answerControls = `
                <div class="process-controls">
                    <div class="timer-box">
                        <div class="timer-display" id="timerDisp_${q.id}">00:00.00</div>
                        <div class="timer-btn-row">
                            <button class="btn-timer start" type="button" onclick="startTimer('${q.id}')">Start</button>
                            <button class="btn-timer lap" type="button" onclick="lapTimer('${q.id}', '${cfg.locationCode}')">Lap</button>
                            <button class="btn-timer stop" type="button" onclick="stopTimer('${q.id}')">Stop</button>
                            <button class="btn-timer reset" type="button" onclick="resetTimer('${q.id}', '${cfg.locationCode}')">Clear</button>
                        </div>
                        <div class="laps-container" id="lapsContainer_${q.id}">
                            <div style="color:var(--text-dim); text-align:center;">Belum ada pengukuran lap.</div>
                        </div>
                    </div>
                </div>
            `;
        } else {
            answerControls = `
                <div class="scoring-options">
                    <button type="button" class="scoring-btn" data-val="100" onclick="selectQuestionScore(this)">Ya (100)</button>
                    <button type="button" class="scoring-btn" data-val="50" onclick="selectQuestionScore(this, true)">Tidak dgn Catatan (50)</button>
                    <button type="button" class="scoring-btn" data-val="0" onclick="selectQuestionScore(this)">Tidak (0)</button>
                    <button type="button" class="scoring-btn" data-val="na" onclick="selectQuestionScore(this)">N/A (Null)</button>
                </div>
                <textarea class="shopper-notes-textarea" id="note_${q.id}" style="display:none;" placeholder="Tambahkan catatan wajib..."></textarea>
            `;
        }
        
        qCard.innerHTML = `
            <div class="question-text">${index + 1}. ${q.text}</div>
            ${answerControls}
        `;
        questionsContainer.appendChild(qCard);
    });
}

function selectQuestionScore(btn, requireNote = false) {
    const parent = btn.parentElement;
    parent.querySelectorAll(".scoring-btn").forEach(el => el.classList.remove("selected"));
    btn.classList.add("selected");
    
    const textarea = parent.parentElement.querySelector(".shopper-notes-textarea");
    if(textarea) {
        if(requireNote) {
            textarea.style.display = "block";
            textarea.required = true;
        } else {
            textarea.style.display = "none";
            textarea.required = false;
        }
    }
}

function lapTimer(qid, locCode) {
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

function resetTimer(qid, locCode) {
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
        
        const score = averageTime > 8.0 ? 40 : 100; // Example threshold
        scores.push(score);
        
        combinedNotes = `Kondisi: ${condition.toUpperCase()} | Sampel: ${samples} | Rata-rata waktu: ${averageTime.toFixed(2)} detik. Laps: [${timerLaps.join(', ')}].`;
        if (score < 70) isUnderPerform = true;
        
    } else {
        // Survey Mode
        let valid = true;
        
        questionCards.forEach(card => {
            const selectedBtn = card.querySelector(".scoring-btn.selected");
            const textarea = card.querySelector(".shopper-notes-textarea");
            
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
            
            if (textarea && textarea.value.trim()) {
                combinedNotes += (combinedNotes ? " | " : "") + textarea.value.trim();
            }
        });
        
        if (!valid) {
            alert("Harap lengkapi semua pertanyaan dan catatan wajib!");
            return;
        }
    }
    
    let avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 100;
"""

content = re.sub(r'function loadInspectionQuestions\(\) \{.*?let avgScore = scores\.length > 0 \? scores\.reduce\(\(a, b\) => a \+ b, 0\) \/ scores\.length : 100;', officer_logic, content, flags=re.DOTALL)

with open('/Users/erwanramadhani/Documents/QMS_Apps/js/app.js', 'w') as f:
    f.write(content)
print("Replacement successful")
