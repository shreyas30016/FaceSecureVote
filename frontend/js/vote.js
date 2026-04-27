/**
 * Voting Booth Logic
 */

let candidates = [];
let selectedCandidateId = null;
let activeVoter = null;

document.addEventListener('DOMContentLoaded', () => {
    // Auth validation
    if (!requireAuth()) return;
    
    // Election Active validation
    if (!verifyElectionOpen()) return;

    const authVoterId = sessionStorage.getItem('fsv_auth_voter');
    const voters = DB.get('voters', []);
    activeVoter = voters.find(v => v.id.toString() === authVoterId);
    
    if (!activeVoter || activeVoter.voted) {
        window.location.href = 'index.html';
        return;
    }
    
    document.getElementById('voterName').textContent = activeVoter.name;
    candidates = DB.get('candidates', []);
    
    renderCandidates();
});

function renderCandidates() {
    const grid = document.getElementById('candidatesGrid');
    grid.innerHTML = '';
    
    candidates.forEach(c => {
        const card = document.createElement('div');
        card.className = 'candidate-card';
        card.onclick = () => selectCandidate(c.id);
        if (selectedCandidateId === c.id) card.classList.add('selected');
        
        const photoHtml = c.photo 
            ? `<img src="${c.photo}" alt="${c.name}" class="candidate-photo">`
            : `<div class="candidate-photo" style="display:flex; justify-content:center; align-items:center; font-size:2rem; font-family:var(--fd); font-weight:700;">
                 ${c.name.charAt(0)}
               </div>`;

        card.innerHTML = `
            ${photoHtml}
            <div class="candidate-name" style="font-family: var(--fd); font-weight: 700;">${c.name}</div>
            <div class="candidate-party">${c.party}</div>
            <div class="tag-container">
                <span class="tag">${c.qualification || 'Qualified'}</span>
                <span class="tag">${c.experience || 'Experienced'}</span>
            </div>
            <button class="btn btn-outline" style="padding: 6px 15px; font-size:0.85rem;" onclick="showProfile(event, ${c.id})">
                View Profile
            </button>
            <div class="radio-circle"></div>
        `;
        
        grid.appendChild(card);
    });
}

function selectCandidate(id) {
    selectedCandidateId = id;
    renderCandidates();
    
    const c = candidates.find(can => can.id === id);
    const textEl = document.getElementById('selectionText');
    textEl.innerHTML = `Voting for: <span style="color: var(--accent); font-weight: 700; font-family: var(--fd); font-size: 1.15rem;">${c.name}</span>`;
    textEl.style.color = 'var(--text)';
    
    const btn = document.getElementById('btnSubmitVote');
    btn.disabled = false;
    btn.classList.add('shake');
    setTimeout(() => btn.classList.remove('shake'), 400);
}

function showProfile(e, id) {
    e.stopPropagation(); // prevent selectCandidate from triggering
    const c = candidates.find(can => can.id === id);
    if (!c) return;
    
    document.getElementById('modalName').textContent = c.name;
    document.getElementById('modalParty').textContent = c.party;
    document.getElementById('modalBio').textContent = c.bio || 'Detailed manifesto coming soon. This candidate stands for progress and development in the respective fields.';
    
    document.getElementById('modalTags').innerHTML = `
        <span class="tag">${c.qualification || 'Qualified'}</span>
        <span class="tag">${c.experience || 'Experienced'}</span>
    `;
    
    const photoEl = document.getElementById('modalPhoto');
    const avatarEl = document.getElementById('modalAvatar');
    
    if (c.photo) {
        photoEl.src = c.photo;
        photoEl.style.display = 'block';
        avatarEl.style.display = 'none';
    } else {
        photoEl.style.display = 'none';
        avatarEl.style.display = 'flex';
        avatarEl.textContent = c.name.charAt(0);
    }
    
    document.getElementById('profileModal').classList.add('active');
}

function closeModal() {
    document.getElementById('profileModal').classList.remove('active');
}

document.getElementById('btnSubmitVote').addEventListener('click', async () => {
    if (!selectedCandidateId || !activeVoter) return;
    
    if (confirm("Cast your vote? This action is final and cryptographically sealed.") === true) {
        const btn = document.getElementById('btnSubmitVote');
        const originalText = btn.innerHTML;
        btn.innerHTML = 'Securing Vote on Blockchain... ⏳';
        btn.disabled = true;
        
        // Simulate network/blockchain cryptographic delay for realistic UX
        await new Promise(r => setTimeout(r, 1500));
        
        try {
            // Increment Vote locally
            const candIndex = candidates.findIndex(c => c.id === selectedCandidateId);
            if (candIndex >= 0) candidates[candIndex].votes += 1;
            DB.set('candidates', candidates);
            
            // Mark voter locally
            const voters = DB.get('voters', []);
            const voterIndex = voters.findIndex(v => v.vid === activeVoter.vid);
            if (voterIndex >= 0) {
                voters[voterIndex].voted = true;
                voters[voterIndex].voted_for = selectedCandidateId;
                voters[voterIndex].voted_at = new Date().toISOString();
                DB.set('voters', voters);
            }
            
            // Log vote time for analytics
            const vtimes = DB.get('votetimes', []);
            vtimes.push(new Date().toISOString());
            DB.set('votetimes', vtimes);
            
            // Local Blockchain execution
            const bcData = `VOTE|CANDIDATE:${selectedCandidateId}`;
            const newBlock = window.Blockchain.addBlock(bcData, activeVoter.vid);
            
            logSecurity('VOTE_CAST_SECURE', `Vote successfully cast by ${activeVoter.vid} to block ${newBlock.id}`, 'green');
            
            sessionStorage.setItem('fsv_vote_result', newBlock.hash);
            window.location.href = 'voted.html?mode=voted';
            
        } catch (err) {
            alert('Voting Error: ' + err.message);
            btn.innerHTML = originalText;
            btn.disabled = false;
        }
    }
});
