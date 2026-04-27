/**
 * Global App & Storage Utility
 * Implements persistence using localStorage with 'fsv_' prefix.
 */

const DB = {
    get: (key, def = null) => {
        try {
            const val = localStorage.getItem('fsv_' + key);
            return val ? JSON.parse(val) : def;
        } catch (e) {
            console.error('DB Parse Error', e);
            return def;
        }
    },
    set: (key, val) => {
        localStorage.setItem('fsv_' + key, JSON.stringify(val));
    },
    remove: (key) => {
        localStorage.removeItem('fsv_' + key);
    }
};

const defaultCandidates = [
    { id: 1, name: 'Arjun Patel', party: 'Progress Alliance', bio: 'Committed to technological advancement and student welfare.', qualification: 'M.Sc. Computer Science', experience: '3 Years Tech Lead', photo: null, votes: 0 },
    { id: 2, name: 'Sneha Rao', party: 'Student Unity', bio: 'Advocating for better campus facilities and inclusive growth.', qualification: 'M.A. Sociology', experience: '2 Years Student Council', photo: null, votes: 0 },
    { id: 3, name: 'Karan Mehta', party: 'Independent', bio: 'A transparent and un-biased approach to college administration.', qualification: 'B.Tech Mechanical', experience: '1 Year Class Rep', photo: null, votes: 0 }
];

// Initialize DB schema on first run
function initDB() {
    if (!DB.get('candidates')) DB.set('candidates', defaultCandidates);
    if (!DB.get('voters')) DB.set('voters', []);
    if (!DB.get('seclog')) DB.set('seclog', []);
    if (!DB.get('blockchain')) DB.set('blockchain', []);
    if (!DB.get('adminpin')) DB.set('adminpin', '1234');
    if (!DB.get('elsettings')) DB.set('elsettings', { active: true, start: '', end: '' });
    if (!DB.get('geosettings')) DB.set('geosettings', { center: '28.6139, 77.2090', radius: 5 });
    if (!DB.get('fraudalerts')) DB.set('fraudalerts', 0);
    if (!DB.get('votetimes')) DB.set('votetimes', []);
    
    // Genesis block initialization
    if (DB.get('blockchain').length === 0 && window.Blockchain) {
        window.Blockchain.addBlock('GENESIS', 0);
    }
}

// Log security event
function logSecurity(event, detail, result) {
    const log = DB.get('seclog', []);
    log.push({
        time: new Date().toISOString(),
        event,
        detail,
        result
    });
    DB.set('seclog', log);
}

// Check election active status
function isElActive() {
    const st = DB.get('elsettings');
    if (!st.active) return false;
    
    const now = new Date().getTime();
    if (st.start && new Date(st.start).getTime() > now) return false;
    if (st.end && new Date(st.end).getTime() < now) return false;
    
    return true;
}

// Handle Banner
function updateBanner() {
    const banner = document.getElementById('electionBanner');
    if (!banner) return;
    
    const st = DB.get('elsettings');
    if (!st.active) {
        banner.className = 'election-banner banner-red';
        banner.innerHTML = '⚠️ Election Paused by Administrator';
        banner.style.display = 'block';
        return;
    }

    const now = new Date().getTime();
    const startTime = st.start ? new Date(st.start).getTime() : 0;
    const endTime = st.end ? new Date(st.end).getTime() : 0;

    if (startTime && startTime > now) {
        banner.className = 'election-banner banner-amber';
        banner.innerHTML = `⏳ Election starts at ${new Date(st.start).toLocaleString()}`;
        banner.style.display = 'block';
    } else if (endTime && endTime < now) {
        banner.className = 'election-banner banner-red';
        banner.innerHTML = `⛔ Voting Closed`;
        banner.style.display = 'block';
    } else {
        banner.className = 'election-banner banner-green';
        banner.innerHTML = `✅ Voting is Live securely.`;
        if (endTime) banner.innerHTML += ` Closes at ${new Date(st.end).toLocaleTimeString()}`;
        banner.style.display = 'block';
    }
}

// Theme handling
const themeToggleBtn = document.getElementById('themeToggle');
if (themeToggleBtn) {
    // Check local storage for theme
    if (localStorage.getItem('fsv_theme') === 'light') {
        document.body.classList.add('light');
        themeToggleBtn.innerHTML = '🌞';
    }
    
    themeToggleBtn.addEventListener('click', () => {
        document.body.classList.toggle('light');
        if (document.body.classList.contains('light')) {
            localStorage.setItem('fsv_theme', 'light');
            themeToggleBtn.innerHTML = '🌞';
        } else {
            localStorage.setItem('fsv_theme', 'dark');
            themeToggleBtn.innerHTML = '🌓';
        }
    });
}

// Initialize on script load
initDB();
window.addEventListener('load', () => {
    updateBanner();
    if (document.getElementById('statRegistered')) {
        updateLiveStats();
    }
});

function updateLiveStats() {
    const voters = DB.get('voters', []);
    const totalReg = voters.length;
    const totalVoted = voters.filter(v => v.voted).length;
    
    // Animate counting
    animateValue("statRegistered", 0, totalReg, 1500);
    animateValue("statVoted", 0, totalVoted, 1500);
}

function animateValue(id, start, end, duration) {
    if (start === end) {
        document.getElementById(id).innerHTML = end;
        return;
    }
    let range = end - start;
    let current = start;
    let increment = end > start ? 1 : -1;
    let stepTime = Math.abs(Math.floor(duration / (range === 0 ? 1 : range)));
    let obj = document.getElementById(id);
    let timer = setInterval(function() {
        current += increment;
        obj.innerHTML = current;
        if (current == end) {
            clearInterval(timer);
        }
    }, stepTime);
}
