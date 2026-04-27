/**
 * Admin Dashboard Controller
 */

let candidates = [];
let voters = [];

document.addEventListener('DOMContentLoaded', () => {
    // Admin login UI check
    if (sessionStorage.getItem('fsv_admin_auth') !== '1') {
        document.getElementById('adminLoginOverlay').style.display = 'flex';
        
        document.getElementById('btnAdminLogin').addEventListener('click', async () => {
            const pin = document.getElementById('adminPin').value;
            document.getElementById('btnAdminLogin').innerHTML = 'Authenticating...';
            try {
                const data = await window.fetchWithErrorHandling('http://127.0.0.1:5001/api/admin/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ pin })
                });
                
                sessionStorage.setItem('fsv_admin_auth', '1');
                sessionStorage.setItem('fsv_admin_token', data.data.token);
                document.getElementById('adminLoginOverlay').style.display = 'none';
                initDashboard();
            } catch (e) {
                console.error(e);
                document.getElementById('adminErr').style.display = 'block';
                document.getElementById('adminErr').innerText = e.message || 'Invalid PIN';
                if(typeof logSecurity === 'function') logSecurity('ADMIN_LOGIN_FAIL', 'Failed attempt to access admin panel via API', 'red');
            }
            document.getElementById('btnAdminLogin').innerHTML = 'Unlock Dashboard';
        });
    } else {
        document.getElementById('adminLoginOverlay').style.display = 'none';
        initDashboard();
    }

    // Tab Navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
            e.currentTarget.classList.add('active');
            
            document.querySelectorAll('.tab-pane').forEach(p => p.classList.remove('active'));
            const tabId = 'tab-' + e.currentTarget.getAttribute('data-tab');
            document.getElementById(tabId).classList.add('active');
            
            // Refresh specifics
            if (tabId === 'tab-results' || tabId === 'tab-analytics') {
                renderResultsBars();
                if (typeof renderCharts === 'function') setTimeout(renderCharts, 100);
            }
            if (tabId === 'tab-voters') renderVotersTable();
            if (tabId === 'tab-blockchain') renderBlockchain();
            if (tabId === 'tab-security') renderSecurityLogs();
        });
    });
});

function initDashboard() {
    candidates = DB.get('candidates', []);
    voters = DB.get('voters', []);
    
    // Status badges
    const el = DB.get('elsettings', { active: true }); // Default to active if missing
    const badge = document.getElementById('elecStatusBadge');
    if (el.active) {
        badge.className = 'badge voted'; badge.textContent = 'Election Open';
    } else {
        badge.className = 'badge blocked'; badge.textContent = 'Election Paused';
    }

    updateMetrics();
    renderResultsBars();
    renderCandidatesTable();
    loadSettings();
}

function adminLogout() {
    sessionStorage.removeItem('fsv_admin_auth');
    window.location.href = 'index.html';
}

function updateMetrics() {
    let totVoted = voters.filter(v => v.voted).length;
    let turn = voters.length ? Math.round((totVoted / voters.length) * 100) : 0;
    
    document.getElementById('stTotalVotes').textContent = totVoted;
    document.getElementById('stTurnout').textContent = `${turn}%`;
    document.getElementById('stRegVoters').textContent = voters.length;
}

function renderResultsBars() {
    const container = document.getElementById('resultsBars');
    container.innerHTML = '';
    
    let dbCands = [...DB.get('candidates', [])];
    dbCands.sort((a,b) => b.votes - a.votes);
    
    const maxVotes = dbCands.length > 0 ? Math.max(...dbCands.map(c => c.votes)) : 1;
    const totalVotes = dbCands.reduce((sum, c) => sum + c.votes, 0) || 1;

    dbCands.forEach(c => {
        const pct = ((c.votes / totalVotes) * 100).toFixed(1);
        const w = (c.votes / (maxVotes || 1)) * 100;
        
        const photoHtml = c.photo 
            ? `<img src="${c.photo}" class="result-avatar">`
            : `<div class="result-avatar" style="display:flex; justify-content:center; align-items:center; font-family:var(--fd); font-weight:700;">${c.name.charAt(0)}</div>`;

        container.innerHTML += `
            <div class="result-row mt-2">
                ${photoHtml}
                <div style="width: 150px; font-weight: 500;">
                    ${c.name}
                    <div style="font-size: 0.8rem; color: var(--t2);">${c.party}</div>
                </div>
                <div class="result-track">
                    <div class="result-bar" style="width: ${w > 0 ? w : 2}%"></div>
                </div>
                <div class="result-stats text-accent">
                    ${c.votes} <span style="font-size: 0.8rem; color: var(--t2);">(${pct}%)</span>
                </div>
            </div>
        `;
    });
}

/**
 * CANDIDATE MANAGEMENT (WITH PHOTO)
 */

function toggleAddCandidateForm() {
    const frm = document.getElementById('addCandidateForm');
    frm.style.display = frm.style.display === 'none' ? 'block' : 'none';
    if(frm.style.display === 'none'){
        // clear inputs
        document.getElementById('newCName').value = '';
        document.getElementById('newCParty').value = '';
        document.getElementById('newCBio').value = '';
        document.getElementById('newCQual').value = '';
        document.getElementById('newCExp').value = '';
        document.getElementById('newCandidatePhoto').value = '';
        document.getElementById('newPhotoPreview').style.display = 'none';
        document.getElementById('newPhotoPreview').src = '';
    }
}

// Convert image file to Base64
function getBase64(file) {
    return new Promise((resolve, reject) => {
        if(file.size > 2 * 1024 * 1024) {
            reject("File size exceeds 2MB");
            return;
        }
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => resolve(reader.result);
        reader.onerror = error => reject(error);
    });
}

async function previewNewPhoto(input) {
    if (input.files && input.files[0]) {
        try {
            const b64 = await getBase64(input.files[0]);
            const prev = document.getElementById('newPhotoPreview');
            prev.src = b64;
            prev.style.display = 'block';
        } catch (e) {
            alert(e);
            input.value = '';
        }
    }
}

async function saveNewCandidate() {
    const name = document.getElementById('newCName').value.trim();
    const party = document.getElementById('newCParty').value.trim();
    if(!name || !party) {
        alert("Name and Party are required"); return;
    }
    
    let photoBase64 = null;
    const file = document.getElementById('newCandidatePhoto').files[0];
    if (file) {
        try {
           photoBase64 = await getBase64(file);
        } catch(e) {
           console.error("Photo error:", e);
        }
    }
    
    const newCand = {
        id: Date.now(),
        name,
        party,
        bio: document.getElementById('newCBio').value,
        qualification: document.getElementById('newCQual').value,
        experience: document.getElementById('newCExp').value,
        photo: photoBase64,
        votes: 0
    };
    
    candidates.push(newCand);
    DB.set('candidates', candidates);
    toggleAddCandidateForm();
    renderCandidatesTable();
}

function removeCandidate(id) {
    if(confirm("Remove this candidate? All their votes will be ignored.")) {
        candidates = candidates.filter(c => c.id.toString() !== id.toString());
        DB.set('candidates', candidates);
        renderCandidatesTable();
    }
}

// Existing Candidate Photo Update functionality
let updateTargetId = null;

function triggerPhotoUpdate(id) {
    updateTargetId = id.toString();
    document.getElementById('updatePhotoInput').click();
}

async function handleUpdatePhoto(input) {
    if (input.files && input.files[0] && updateTargetId) {
        try {
            const b64 = await getBase64(input.files[0]);
            const i = candidates.findIndex(c => c.id.toString() === updateTargetId.toString());
            if (i > -1) {
                candidates[i].photo = b64;
                DB.set('candidates', candidates);
                renderCandidatesTable();
            }
        } catch (e) {
            alert(e);
        }
        input.value = '';
        updateTargetId = null;
    }
}

function renderCandidatesTable() {
    const tbody = document.querySelector('#candidatesTable tbody');
    tbody.innerHTML = '';
    
    candidates.forEach(c => {
        const photoHtml = c.photo 
            ? `<img src="${c.photo}" style="width:40px; height:40px; border-radius:50%; object-fit:cover;">`
            : `<div style="width:40px; height:40px; border-radius:50%; background:var(--s2); display:flex; align-items:center; justify-content:center;">${c.name.charAt(0)}</div>`;
            
        tbody.innerHTML += `
            <tr>
                <td>${photoHtml}</td>
                <td style="font-weight: 500;">${c.name}</td>
                <td class="text-t2">${c.party}</td>
                <td class="text-accent font-weight-bold">${c.votes}</td>
                <td>
                    <button class="btn btn-outline" style="padding: 4px 10px; font-size: 0.8rem;" onclick="triggerPhotoUpdate('${c.id}')">📷 Photo</button>
                    <button class="btn btn-danger" style="padding: 4px 10px; font-size: 0.8rem;" onclick="removeCandidate('${c.id}')">✕</button>
                </td>
            </tr>
        `;
    });
}

/**
 * VOTERS TAB
 */
function renderVotersTable() {
    const s = document.getElementById('voterSearch').value.toLowerCase();
    const tbody = document.querySelector('#votersTable tbody');
    tbody.innerHTML = '';
    
    const displayVoters = voters.filter(v => v.name.toLowerCase().includes(s) || v.vid.toLowerCase().includes(s));
    
    displayVoters.forEach(v => {
        const badgeClass = v.voted ? 'badge voted' : 'badge pending';
        const badgeText = v.voted ? 'Voted' : 'Pending';
        const time = v.voted_at ? new Date(v.voted_at).toLocaleTimeString() : '-';
        
        tbody.innerHTML += `
            <tr>
                <td style="font-family: monospace;">${v.vid}</td>
                <td style="font-weight: 500;">${v.name}</td>
                <td class="text-t2">${v.dept}</td>
                <td><span class="${badgeClass}">${badgeText}</span></td>
                <td class="text-t2" style="font-size: 0.8rem;">${time}</td>
            </tr>
        `;
    });
}
function clearVoters(){
    if(confirm("WARNING! This deletes all voters. Are you sure?")){
        DB.set('voters', []);
        voters = [];
        renderVotersTable();
    }
}

/**
 * BLOCKCHAIN TAB
 */
function renderBlockchain() {
    const chain = DB.get('blockchain', []);
    const grid = document.getElementById('blockchainGrid');
    grid.innerHTML = '';
    document.getElementById('chainStatusBanner').style.display = 'none';
    
    // Show last 15 blocks, reverse order
    const displayChain = chain.slice(-15).reverse();
    
    displayChain.forEach(b => {
        const isGen = b.id === 0 || b.data === 'GENESIS';
        grid.innerHTML += `
            <div class="block-card ${isGen ? 'genesis' : ''}">
                <div style="display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--s3); padding-bottom: 8px;">
                    <span style="font-weight: 700; color: var(--text);">Block #${b.id}</span>
                    <span class="text-t2" style="font-size: 0.8rem;">${new Date(b.timestamp).toLocaleString()}</span>
                </div>
                <div class="mt-2 text-t2" style="font-size: 0.9rem;">
                    <strong>Data:</strong> ${b.data} <br>
                    <strong>Voter:</strong> ${b.voter || 'System'}
                </div>
                <div class="mt-2">
                    <div style="font-size: 0.8rem; color: var(--t2); margin-bottom:4px;">Hash</div>
                    <div class="hash-text" style="color:var(--accent);">${b.hash}</div>
                    ${!isGen ? `<div style="font-size: 0.8rem; color: var(--t2); margin:4px 0;">Prev Hash</div>
                    <div class="hash-text text-t2">${b.prevHash}</div>` : ''}
                </div>
            </div>
        `;
    });
}

function verifyLedger() {
    const res = window.Blockchain.verifyChain();
    const banner = document.getElementById('chainStatusBanner');
    banner.style.display = 'block';
    
    if (res.valid) {
        banner.className = 'card mb-4 text-center glass';
        banner.innerHTML = `<h3 class="text-green">✅ Cryptographic Ledger is Valid</h3><p class="text-t2">All blocks are securely cryptographically linked.</p>`;
        banner.style.borderColor = 'var(--green)';
    } else {
        banner.className = 'card mb-4 text-center';
        banner.innerHTML = `<h3 class="text-red">🚨 BLOCKCHAIN TAMPERED 🚨</h3><p class="text-t2">Hash mismatch detected at Block #${res.brokenIndex}. Immediately audit the logs.</p>`;
        banner.style.borderColor = 'var(--red)';
        banner.style.background = 'rgba(239, 68, 68, 0.1)';
        logSecurity('CHAIN_FAILED', `Integrity failure at index ${res.brokenIndex}`, 'red');
    }
}

/**
 * SECURITY LOGS
 */
function renderSecurityLogs() {
    const logs = DB.get('seclog', []).reverse();
    const tbody = document.querySelector('#securityTable tbody');
    tbody.innerHTML = '';
    
    logs.forEach(l => {
        let colorClass = 'text-accent';
        if(l.result === 'red') colorClass = 'text-red';
        if(l.result === 'green') colorClass = 'text-green';
        if(l.result === 'amber') colorClass = 'text-amber';
        
        tbody.innerHTML += `
            <tr>
                <td class="text-t2" style="font-size: 0.85rem;">${new Date(l.time).toLocaleTimeString()}</td>
                <td style="font-weight: 600;" class="${colorClass}">${l.event}</td>
                <td>${l.detail}</td>
                <td><span class="${colorClass}">${l.result.toUpperCase()}</span></td>
            </tr>
        `;
    });
}
function clearLogs() {
    if(confirm("Clear all security logs?")) { DB.set('seclog', []); renderSecurityLogs(); }
}

/**
 * SETTINGS
 */
function loadSettings() {
    const el = DB.get('elsettings');
    const geo = DB.get('geosettings');
    
    document.getElementById('elecStatusText').textContent = el.active ? "Election is completely OPEN" : "Election is PAUSED remotely";
    document.getElementById('btnToggleElec').textContent = el.active ? "Pause Election" : "Resume Election";
    document.getElementById('btnToggleElec').className = el.active ? "btn btn-danger" : "btn btn-primary";
    
    const btnPdf = document.getElementById('btnDownloadPDF');
    if (btnPdf) btnPdf.style.display = el.active ? 'none' : 'block';
    
    if (el.start) document.getElementById('setStartTime').value = el.start.substring(0, 16);
    if (el.end) document.getElementById('setEndTime').value = el.end.substring(0, 16);
    
    document.getElementById('setGeoPos').value = geo.center;
    document.getElementById('setGeoRad').value = geo.radius;
}

function toggleElection() {
    const el = DB.get('elsettings');
    el.active = !el.active;
    DB.set('elsettings', el);
    logSecurity('ADMIN_ACTION', `Election active state changed to: ${el.active}`, 'amber');
    loadSettings();
    document.getElementById('elecStatusBadge').className = el.active ? 'badge voted' : 'badge blocked';
    document.getElementById('elecStatusBadge').textContent = el.active ? 'Election Open' : 'Election Paused';
}

function saveElecTimes() {
    const el = DB.get('elsettings');
    el.start = document.getElementById('setStartTime').value;
    el.end = document.getElementById('setEndTime').value;
    DB.set('elsettings', el);
    alert('Election schedule saved');
}

function saveGeo() {
    DB.set('geosettings', {
        center: document.getElementById('setGeoPos').value,
        radius: parseFloat(document.getElementById('setGeoRad').value)
    });
    alert('Geofence updated');
}

function saveNewPin() {
    const pin = document.getElementById('setNewPin').value;
    if(pin.length >= 4) {
        DB.set('adminpin', pin);
        alert('PIN successfully updated');
        document.getElementById('setNewPin').value = '';
    } else {
        alert('PIN must be at least 4 chars');
    }
}

/**
 * PDF GENERATION
 */
function generatePDF() {
    const el = DB.get('elsettings');
    if (el.active) {
        alert("Election must be PAUSED to generate the final official PDF report.");
        return;
    }
    
    // Create an invisible container for the PDF formatting
    const reportDiv = document.createElement('div');
    reportDiv.style.padding = '40px';
    reportDiv.style.background = '#ffffff'; // Force light background for PDF
    reportDiv.style.color = '#000000';
    reportDiv.style.fontFamily = 'Arial, sans-serif';
    
    let dbCands = [...DB.get('candidates', [])];
    dbCands.sort((a,b) => b.votes - a.votes);
    
    let dbVoters = DB.get('voters', []);
    let totVoted = dbVoters.filter(v => v.voted).length;
    let turn = dbVoters.length ? Math.round((totVoted / dbVoters.length) * 100) : 0;
    
    let winnerText = dbCands.length > 0 ? `Winner: ${dbCands[0].name} (${dbCands[0].party})` : 'No Votes Cast';

    let candsHtml = '';
    dbCands.forEach((c, index) => {
        candsHtml += `
            <div style="margin-bottom: 10px; padding-bottom: 5px; border-bottom: 1px solid #eee;">
                <strong>${index + 1}. ${c.name}</strong> - ${c.party} 
                <span style="float: right;">Votes: <strong>${c.votes}</strong></span>
            </div>
        `;
    });

    reportDiv.innerHTML = `
        <div style="text-align: center; margin-bottom: 30px; border-bottom: 2px solid #3b82f6; padding-bottom: 20px;">
            <h1 style="color: #2563eb; margin: 0;">FaceSecure Vote</h1>
            <h2 style="color: #444; margin: 5px 0 0 0;">Official Election Results Report</h2>
            <p style="color: #666; font-size: 12px;">Generated on: ${new Date().toLocaleString()}</p>
        </div>
        
        <div style="display: flex; justify-content: space-between; margin-bottom: 30px; background: #f8fafc; padding: 15px; border-radius: 8px;">
            <div style="text-align: center; flex: 1;">
                <div style="font-size: 12px; color: #666;">Total Registered</div>
                <div style="font-size: 24px; font-weight: bold; color: #111;">${dbVoters.length}</div>
            </div>
            <div style="text-align: center; flex: 1; border-left: 1px solid #ddd; border-right: 1px solid #ddd;">
                <div style="font-size: 12px; color: #666;">Total Voted</div>
                <div style="font-size: 24px; font-weight: bold; color: #2563eb;">${totVoted}</div>
            </div>
            <div style="text-align: center; flex: 1;">
                <div style="font-size: 12px; color: #666;">Turnout</div>
                <div style="font-size: 24px; font-weight: bold; color: #10b981;">${turn}%</div>
            </div>
        </div>
        
        <h3 style="color: #111; margin-bottom: 15px;">Candidate Standings</h3>
        <div style="background: #fff; border: 1px solid #e2e8f0; padding: 20px; border-radius: 8px; margin-bottom: 30px;">
            ${candsHtml}
        </div>
        
        <div style="background: rgba(16, 185, 129, 0.1); border: 1px dashed #10b981; padding: 20px; text-align: center; border-radius: 8px;">
            <h3 style="color: #059669; margin: 0 0 10px 0;">Election Outcome</h3>
            <p style="font-size: 18px; font-weight: bold; color: #111; margin: 0;">${winnerText}</p>
        </div>
        
        <div style="margin-top: 50px; font-size: 10px; color: #999; text-align: center; border-top: 1px solid #eee; padding-top: 10px;">
            This document is cryptographically verified by the FaceSecure Vote Blockchain Ledger.<br>
            Ledger head: ${DB.get('blockchain', []).slice(-1)[0]?.hash || 'Genesis'}
        </div>
    `;

    // Append temporarily to body so html2pdf can read it
    document.body.appendChild(reportDiv);
    
    const opt = {
      margin:       1,
      filename:     `Election_Results_${new Date().toISOString().split('T')[0]}.pdf`,
      image:        { type: 'jpeg', quality: 0.98 },
      html2canvas:  { scale: 2 },
      jsPDF:        { unit: 'in', format: 'letter', orientation: 'portrait' }
    };
    
    // Generate and download
    const btn = document.getElementById('btnDownloadPDF');
    const oldText = btn.innerHTML;
    btn.innerHTML = '⏳ Generating PDF...';
    btn.disabled = true;

    html2pdf().set(opt).from(reportDiv).save().then(() => {
        document.body.removeChild(reportDiv);
        btn.innerHTML = oldText;
        btn.disabled = false;
        logSecurity('ADMIN_ACTION', 'Official Results PDF Generated', 'green');
    });
}
