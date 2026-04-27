/**
 * Admin Charts using Chart.js
 */

let trendChartInst = null;
let deptChartInst = null;
let fraudChartInst = null;

async function renderCharts() {
    const rootStyles = getComputedStyle(document.documentElement);
    const accent = rootStyles.getPropertyValue('--accent').trim() || '#3b82f6';
    const green = rootStyles.getPropertyValue('--green').trim() || '#10b981';
    const amber = rootStyles.getPropertyValue('--amber').trim() || '#f59e0b';
    const red = rootStyles.getPropertyValue('--red').trim() || '#ef4444';
    const text = rootStyles.getPropertyValue('--t2').trim() || '#94a3b8';
    const surfaceLine = rootStyles.getPropertyValue('--s3').trim() || '#1a2235';

    Chart.defaults.color = text;
    Chart.defaults.font.family = "'DM Sans', sans-serif";

    // 1. Trending Histogram
    const vt = DB.get('votetimes', []);
    const hourCounts = Array(9).fill(0); // 9am to 5pm
    
    vt.forEach(timeStr => {
        const d = new Date(timeStr);
        let h = d.getHours();
        if (h >= 9 && h <= 17) {
            hourCounts[h - 9]++;
        }
    });

    const trendCtx = document.getElementById('trendChart').getContext('2d');
    if (trendChartInst) trendChartInst.destroy();
    
    trendChartInst = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: ['9am', '10am', '11am', '12pm', '1pm', '2pm', '3pm', '4pm', '5pm'],
            datasets: [{
                label: 'Votes Cast',
                data: hourCounts,
                borderColor: accent,
                backgroundColor: 'rgba(59, 130, 246, 0.1)',
                borderWidth: 2,
                tension: 0.4,
                fill: true,
                pointBackgroundColor: accent
            }]
        },
        options: {
            responsive: true,
            scales: {
                y: { beginAtZero: true, grid: { color: surfaceLine } },
                x: { grid: { display: false } }
            },
            plugins: { legend: { display: false } }
        }
    });

    // 2. Department Doughnut
    const voters = DB.get('voters', []);
    const deptData = {};
    
    voters.forEach(v => {
        if (v.voted) {
            deptData[v.dept] = (deptData[v.dept] || 0) + 1;
        }
    });
    
    const labels = Object.keys(deptData).length ? Object.keys(deptData) : ['No Data'];
    const data = Object.values(deptData).length ? Object.values(deptData) : [1];

    const ctx = document.getElementById('deptChart').getContext('2d');
    if (deptChartInst) deptChartInst.destroy();
    
    deptChartInst = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: [accent, green, amber, red, '#8b5cf6'],
                borderWidth: 0,
                hoverOffset: 4
            }]
        },
        options: {
            responsive: true,
            cutout: '70%',
            plugins: {
                legend: { position: 'bottom' }
            }
        }
    });
    // 3. AI Risk Score Chart
    await renderFraudChart();
}

async function renderFraudChart() {
    const rootStyles = getComputedStyle(document.documentElement);
    const red = rootStyles.getPropertyValue('--red').trim() || '#ef4444';
    const amber = rootStyles.getPropertyValue('--amber').trim() || '#f59e0b';
    const green = rootStyles.getPropertyValue('--green').trim() || '#10b981';

    try {
        const token = sessionStorage.getItem('fsv_admin_token');
        if (!token) return;

        const data = await window.fetchWithErrorHandling('http://127.0.0.1:5001/api/admin/security', {
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const logs = data.data || [];
        
        let countRed = 0, countAmber = 0, countGreen = 0;
        logs.forEach(l => {
            if (l.result === 'red') countRed++;
            if (l.result === 'amber') countAmber++;
            if (l.result === 'green') countGreen++;
        });
        
        const fraudCtx = document.getElementById('fraudChart').getContext('2d');
        if (fraudChartInst) fraudChartInst.destroy();
        
        fraudChartInst = new Chart(fraudCtx, {
            type: 'pie',
            data: {
                labels: ['High Risk', 'Medium Risk', 'Low Risk'],
                datasets: [{
                    data: [countRed, countAmber, countGreen],
                    backgroundColor: [red, amber, green],
                    borderWidth: 0,
                    hoverOffset: 4
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: { position: 'bottom' }
                }
            }
        });
    } catch (e) { console.error('Error fetching fraud logs', e); }
}
