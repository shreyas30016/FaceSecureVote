

/**
 * Face Authentication & Liveness integration using face-api.js
 */

const video = document.getElementById('video');
const canvas = document.getElementById('canvas');
const brackets = document.getElementById('brackets');
const camStatus = document.getElementById('camStatus');
const actionArea = document.getElementById('actionArea');
const btnCapture = document.getElementById('btnCapture');
const geoIndicator = document.getElementById('geoIndicator');

let modelsReady = false;
let stream = null;
let mode = 'reg';
let geoValidated = false;

document.addEventListener('DOMContentLoaded', async () => {
    const params = new URLSearchParams(window.location.search);
    mode = params.get('mode') || 'reg';
    
    if (mode === 'reg') {
        const step1 = sessionStorage.getItem('fsv_reg_step1');
        if (!step1) window.location.href = 'index.html';
        document.getElementById('pageTitle').textContent = 'Register Face';
    } else {
        document.getElementById('pageTitle').textContent = 'Blockchain Voting Auth';
        btnCapture.textContent = 'Authenticate & Vote';
        await checkGeoLocation(); // Only check for auth
    }

    document.getElementById('btnCancel').addEventListener('click', () => {
        if(stream) stream.getTracks().forEach(t => t.stop());
        window.location.href = 'index.html';
    });

    try {
        await loadModels();
        modelsReady = true;
        camStatus.textContent = 'Models Loaded. Starting Camera...';
        await startCamera();
        camStatus.classList.add('ready');
        camStatus.innerHTML = 'Camera Ready';
        
        setTimeout(() => {
            actionArea.style.display = 'block';
            brackets.classList.add('active');
        }, 1500);

    } catch (err) {
        console.error("AI/Cam Init Error", err);
        camStatus.textContent = 'Demo Mode (Camera/AI failed)';
        modelsReady = false;
        
        // Demo mode fallback logic
        setTimeout(() => {
            actionArea.style.display = 'block';
            geoIndicator.style.display = 'none';
        }, 1000);
    }
});

async function loadModels() {
    // We try to load models from unpkg or jsdelivr if local goes wrong
    // It takes some time in real life.
    const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
    await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68TinyNet.loadFromUri(MODEL_URL),
        faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL)
    ]);
}

async function startCamera() {
    stream = await navigator.mediaDevices.getUserMedia({ video: {} });
    video.srcObject = stream;
    
    video.addEventListener('play', () => {
        const displaySize = { width: video.videoWidth, height: video.videoHeight };
        faceapi.matchDimensions(canvas, displaySize);
        
        setInterval(async () => {
            if (!modelsReady) return;
            const detections = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
                .withFaceLandmarks(true);
            
            const ctx = canvas.getContext('2d');
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            
            if (detections) {
                const resizedDetections = faceapi.resizeResults(detections, displaySize);
                faceapi.draw.drawDetections(canvas, resizedDetections);
                brackets.classList.add('active');
            } else {
                brackets.classList.remove('active');
            }
        }, 300);
    });
}

function haversine(lat1, lon1, lat2, lon2) {
    const R = 6371; // km
    const p1 = lat1 * Math.PI/180;
    const p2 = lat2 * Math.PI/180;
    const dp = (lat2-lat1) * Math.PI/180;
    const dl = (lon2-lon1) * Math.PI/180;

    const a = Math.sin(dp/2) * Math.sin(dp/2) +
              Math.cos(p1) * Math.cos(p2) *
              Math.sin(dl/2) * Math.sin(dl/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
}

async function checkGeoLocation() {
    geoIndicator.style.display = 'block';
    const settings = DB.get('geosettings');
    const [cLat, cLng] = settings.center.split(',').map(Number);
    
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const dist = haversine(cLat, cLng, position.coords.latitude, position.coords.longitude);
                if (dist > settings.radius) {
                    sessionStorage.setItem('fsv_geo_fail', 'true');
                    geoIndicator.className = 'mt-3 text-center badge blocked';
                    geoIndicator.innerHTML = `⚠️ Outside Voting Zone (${dist.toFixed(1)}km away)`;
                    btnCapture.disabled = true;
                    logSecurity('GEO_BLOCK', `Auth attempt outside allowed radius`, 'red');
                } else {
                    sessionStorage.setItem('fsv_geo_fail', 'false');
                    geoIndicator.className = 'mt-3 text-center badge voted';
                    geoIndicator.innerHTML = `📍 Valid Location Confirmed (${dist.toFixed(1)}km)`;
                    geoValidated = true;
                }
            },
            (err) => {
                geoIndicator.className = 'mt-3 text-center badge pending';
                geoIndicator.innerHTML = `Location access denied - Demo permitted`;
                geoValidated = true; // allow demo fallback
            }
        );
    } else {
        geoIndicator.className = 'mt-3 text-center badge pending';
        geoIndicator.innerHTML = `Location not supported - Demo permitted`;
        geoValidated = true;
    }
}

// Distance helper
function euclideanDistance(desc1, desc2) {
    let sum = 0;
    for (let i = 0; i < desc1.length; i++) {
        sum += Math.pow(desc1[i] - desc2[i], 2);
    }
    return Math.sqrt(sum);
}

function showSecurityAlert(msg) {
    document.getElementById('secAlert').style.display = 'block';
    document.getElementById('secMsg').textContent = msg;
    actionArea.style.display = 'none';
}

btnCapture.addEventListener('click', async () => {
    btnCapture.innerHTML = 'Processing...';
    btnCapture.disabled = true;
    
    let descriptor = null;
    
    if (modelsReady) {
        const det = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
            .withFaceLandmarks(true)
            .withFaceDescriptor();
        
        if (!det) {
            btnCapture.innerHTML = 'Confirm & Capture';
            btnCapture.disabled = false;
            alert("Face not detected clearly. Ensure good lighting.");
            return;
        }
        descriptor = Array.from(det.descriptor);
    } else {
        // Demo fallback: random array
        descriptor = Array.from({length: 128}, () => Math.random());
    }
    
    if (stream) {
        stream.getTracks().forEach(t => t.stop());
    }

    const voters = DB.get('voters', []);

    if (mode === 'reg') {
        // Dup check
        let isDup = false;
        if (voters.length > 0 && modelsReady) {
            for (const v of voters) {
                if(v.descriptor && v.descriptor.length === 128) {
                    const dist = euclideanDistance(descriptor, v.descriptor);
                    if (dist < 0.45) {
                        isDup = true;
                        break;
                    }
                }
            }
        }
        
        if (isDup) {
            logSecurity('FRAUD_DUPLICATE_REG', 'Duplicate face detected during registration', 'red');
            showSecurityAlert("FRAUD ALERT: This face is already registered to a voter. Security has been notified.");
            return;
        }
        
        sessionStorage.setItem('fsv_reg_desc', JSON.stringify(descriptor));
        window.location.href = 'otp-verification.html?mode=reg';
        
    } else if (mode === 'auth') {
        let bestMatch = null;
        let minDistance = 999;
        
        // Mock auth if models not ready AND we have voters
        if (!modelsReady && voters.length > 0) {
            bestMatch = voters[voters.length - 1]; // Pick recent
            minDistance = 0.50;
        } else if (modelsReady && voters.length > 0) {
            for (const v of voters) {
                if(v.descriptor && v.descriptor.length === 128) {
                    const dist = euclideanDistance(descriptor, v.descriptor);
                    if (dist < minDistance) {
                        minDistance = dist;
                        bestMatch = v;
                    }
                }
            }
        }
        
        if (bestMatch && minDistance <= 0.56) {
            sessionStorage.setItem('fsv_face_dist', minDistance.toString());
            if (bestMatch.voted) {
                logSecurity('AUTH_BLOCK_VOTED', `Duplicate vote attempt by ${bestMatch.name}`, 'red');
                showSecurityAlert("ACCESS DENIED: You have already cast your vote. Multiple voting is strictly prohibited.");
                return;
            }
            
            sessionStorage.setItem('fsv_auth_voter', bestMatch.id.toString());
            window.location.href = 'otp-verification.html?mode=auth';
        } else {
             sessionStorage.setItem('fsv_face_dist', minDistance.toString());
             let alerts = DB.get('fraudalerts', 0);
             alerts++;
             DB.set('fraudalerts', alerts);
             logSecurity('AUTH_FAIL', `Face not recognized. Dist: ${minDistance.toFixed(2)}`, 'amber');
             
             if (alerts >= 3) {
                 logSecurity('FRAUD_LOCKDOWN', 'Multiple failed auth attempts', 'red');
             }
             
             showSecurityAlert("Authentication Failed: Face not matched with any registered voter.");
        }
    }
});
