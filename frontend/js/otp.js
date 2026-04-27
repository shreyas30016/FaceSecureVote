/**
 * OTP handling logic
 */

let mode = '';

document.addEventListener('DOMContentLoaded', () => {
    const params = new URLSearchParams(window.location.search);
    mode = params.get('mode') || 'reg';
    
    if (mode === 'reg') {
        const step1 = sessionStorage.getItem('fsv_reg_step1');
        const desc = sessionStorage.getItem('fsv_reg_desc');
        if (!step1 || !desc) {
            window.location.href = 'index.html';
        }
    } else if (mode === 'auth') {
        const authVoter = sessionStorage.getItem('fsv_auth_voter');
        if (!authVoter) {
            window.location.href = 'index.html';
        }
    }
    
    generateAndSendOtp();
});

async function generateAndSendOtp() {
    // Determine email
    let email = null;
    if (mode === 'reg') {
        const step1 = JSON.parse(sessionStorage.getItem('fsv_reg_step1') || '{}');
        email = step1.email;
    } else if (mode === 'auth') {
        const authVoterId = sessionStorage.getItem('fsv_auth_voter');
        const voters = DB.get('voters', []);
        const voter = voters.find(v => v.id.toString() === authVoterId);
        if (voter) email = voter.email;
    }
    
    if (!email) {
        alert("Email address not found. Redirecting...");
        window.location.href = 'index.html';
        return;
    }
    
    // Clear boxes
    const boxes = document.querySelectorAll('.otp-box');
    boxes.forEach(b => {
        b.value = '';
        b.classList.remove('shake');
    });
    boxes[0].focus();
    document.getElementById('otpErr').style.display = 'none';
    
    // Call backend
    const btn = document.getElementById('resendBtn');
    if(btn) { btn.innerHTML = 'Sending...'; btn.disabled = true; }
    
    try {
        const data = await window.fetchWithErrorHandling('http://127.0.0.1:5001/api/auth/request-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
        });
        
        if(btn) {
            btn.innerHTML = 'Code Sent!';
            setTimeout(() => { btn.innerHTML = 'Resend Code'; btn.disabled = false; }, 5000);
        }
    } catch (err) {
        console.error(err);
        // Better diagnostic alert
        if (err.message && err.message.includes('fetch')) {
            window.showAlert('Failed to connect to the backend server. Please ensure the Flask app is running.', 'error');
        } else {
            window.showAlert(err.message, 'error');
        }
        if(btn) { btn.innerHTML = 'Resend Code'; btn.disabled = false; }
    }
}

function onext(input, nextIndex) {
    if (input.value.length === 1 && nextIndex <= 5) {
        const nextBox = document.querySelectorAll('.otp-box')[nextIndex];
        if (nextBox) nextBox.focus();
    }
}

function oback(e, input, prevIndex) {
    if (e.key === 'Backspace' && input.value === '') {
        if (prevIndex >= 0) {
            const prevBox = document.querySelectorAll('.otp-box')[prevIndex];
            if (prevBox) prevBox.focus();
        }
    }
}

async function verify() {
    let otpFails = parseInt(sessionStorage.getItem('fsv_otp_fails') || '0');
    const boxes = document.querySelectorAll('.otp-box');
    let entered = '';
    boxes.forEach(b => entered += b.value);
    
    if (entered.length < 6) return;
    
    let email = null;
    if (mode === 'reg') {
        const step1 = JSON.parse(sessionStorage.getItem('fsv_reg_step1') || '{}');
        email = step1.email;
    } else if (mode === 'auth') {
        const authVoterId = sessionStorage.getItem('fsv_auth_voter');
        const voters = DB.get('voters', []);
        const voter = voters.find(v => v.id.toString() === authVoterId);
        if (voter) email = voter.email;
    }
    
    document.getElementById('otpErr').style.display = 'none';
    
    try {
        const data = await window.fetchWithErrorHandling('http://127.0.0.1:5001/api/auth/validate-otp', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                email, 
                otp: entered,
                face_dist: parseFloat(sessionStorage.getItem('fsv_face_dist') || 0),
                geo_fail: sessionStorage.getItem('fsv_geo_fail') === 'true',
                otp_fails: otpFails
            })
        });
        
        sessionStorage.removeItem('fsv_otp_fails');
        handleSuccess();
    } catch (err) {
        otpFails++;
        sessionStorage.setItem('fsv_otp_fails', otpFails.toString());
        
        document.getElementById('otpErr').textContent = err.message || 'Incorrect OTP. Try again.';
        document.getElementById('otpErr').style.display = 'block';
        boxes.forEach(b => {
            b.classList.remove('shake');
            void b.offsetWidth; // Trigger reflow
            b.classList.add('shake');
            b.value = '';
        });
        boxes[0].focus();
    }
}

function handleSuccess() {
    if (mode === 'reg') {
        const step1 = JSON.parse(sessionStorage.getItem('fsv_reg_step1'));
        const desc = JSON.parse(sessionStorage.getItem('fsv_reg_desc'));
        
        const newVoter = {
            ...step1,
            id: Date.now(),
            descriptor: desc,
            voted: false,
            voted_for: null,
            registered_at: new Date().toISOString()
        };
        
        const voters = DB.get('voters', []);
        voters.push(newVoter);
        DB.set('voters', voters);
        
        logSecurity('REGISTRATION_SUCCESS', `Voter registered: ${newVoter.name} (${newVoter.vid})`, 'green');
        
        // Clean session and redirect
        sessionStorage.removeItem('fsv_reg_step1');
        sessionStorage.removeItem('fsv_reg_desc');
        sessionStorage.setItem('fsv_reg_done', JSON.stringify(newVoter)); // For displaying QR
        
        window.location.href = 'voted.html?mode=registered';
    } 
    else if (mode === 'auth') {
        sessionStorage.setItem('fsv_auth_verified', '1');
        
        const authVoterId = sessionStorage.getItem('fsv_auth_voter');
        const voters = DB.get('voters', []);
        const voter = voters.find(v => v.id.toString() === authVoterId);
        
        logSecurity('AUTH_SUCCESS', `Voter logged in: ${voter.name} (${voter.vid})`, 'green');
        
        window.location.href = 'vote.html';
    }
}

function resendOtp() {
    generateAndSendOtp();
}
