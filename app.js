const CLIENT_ID = '692122154136-euugjc1gis6j2nhd745h4as3cfpnbu4r.apps.googleusercontent.com';
const SPREADSHEET_ID = '1gADg6uV60PiAgCXG5KercumVXZID10nbaDT9WvH4y-Y';
const SCOPES = 'https://www.googleapis.com/auth/spreadsheets';

let accessToken = null;

// ─── Auth ───────────────────────────────────────────────────────────────────

function initGoogleAuth() {
    const client = google.accounts.oauth2.initTokenClient({
        client_id: CLIENT_ID,
        scope: SCOPES,
        callback: (response) => {
            if (response.access_token) {
                accessToken = response.access_token;
                showMainScreen();
                loadExercises();
            }
        }
    });

    document.getElementById('btn-login').addEventListener('click', () => {
        client.requestAccessToken();
    });

    document.getElementById('btn-logout').addEventListener('click', () => {
        accessToken = null;
        showLoginScreen();
    });
}

function showMainScreen() {
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-screen').classList.remove('hidden');
    document.getElementById('btn-logout').classList.remove('hidden');
}

function showLoginScreen() {
    document.getElementById('login-screen').classList.remove('hidden');
    document.getElementById('main-screen').classList.add('hidden');
    document.getElementById('btn-logout').classList.add('hidden');
}

// ─── Google Sheets API ───────────────────────────────────────────────────────

async function sheetsGet(range) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${range}`;
    const response = await fetch(url, {
        headers: { Authorization: `Bearer ${accessToken}` }
    });
    const data = await response.json();
    return data.values || [];
}

// ─── Exercises ───────────────────────────────────────────────────────────────

async function loadExercises() {
    const list = document.getElementById('exercise-list');
    list.innerHTML = '<div class="loading">Ladataan harjoituksia...</div>';

    try {
        // Load exercises and workout log in parallel
        const [exercises, workouts] = await Promise.all([
            sheetsGet('Liikkeet!A2:B1000'),
            sheetsGet('Treenikirja!A2:D1000')
        ]);

        // Count usage for each exercise
        const usageCount = {};
        workouts.forEach(row => {
            const name = row[1]; // Column B = Liike
            if (name) usageCount[name] = (usageCount[name] || 0) + 1;
        });

        // Sort exercises by usage (most used first)
        const sorted = exercises.sort((a, b) => {
            const countA = usageCount[a[1]] || 0;
            const countB = usageCount[b[1]] || 0;
            return countB - countA;
        });

        // Render list
        list.innerHTML = '<div class="section-title">Harjoitukset</div>';
        sorted.forEach(([id, name]) => {
            const count = usageCount[name] || 0;
            const item = document.createElement('div');
            item.className = 'exercise-item';
            item.innerHTML = `
                <div>
                    <div class="exercise-name">${name}</div>
                    <div class="exercise-count">${count > 0 ? `${count} kertaa` : 'Ei vielä tehty'}</div>
                </div>
                <div class="exercise-arrow">›</div>
            `;
            item.addEventListener('click', () => openExercise(id, name));
            list.appendChild(item);
        });

    } catch (error) {
        list.innerHTML = '<div class="loading">Virhe ladattaessa harjoituksia.</div>';
        console.error(error);
    }
}

// ─── Exercise detail ──────────────────────────────────────────────────────────

let currentExercise = null;
let allWorkouts = [];

async function openExercise(id, name) {
    currentExercise = { id, name };

    // Switch screens
    document.getElementById('main-screen').classList.add('hidden');
    document.getElementById('detail-screen').classList.remove('hidden');
    document.getElementById('detail-title').textContent = name;

    // Reset stats
    document.getElementById('stat-last').textContent = '-';
    document.getElementById('stat-avg').textContent = '-';
    document.getElementById('sets-list').innerHTML = '<div class="no-sets">Ladataan...</div>';

    // Load workout data
    allWorkouts = await sheetsGet('Treenikirja!A2:E1000');
    renderStats(name);
    renderTodaySets(name);
}

function renderStats(name) {
    const workouts = allWorkouts.filter(r => r[1] === name);

    // Last session
    if (workouts.length > 0) {
        const lastDate = workouts[workouts.length - 1][0];
        const lastSets = workouts.filter(r => r[0] === lastDate);
        const lastText = lastSets.map(r => `${r[4]}kg × ${r[3]}`).join(', ');
        document.getElementById('stat-last').textContent = lastText;
    }

    // 3 month average
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const recent = workouts.filter(r => new Date(r[0]) >= threeMonthsAgo);
    if (recent.length > 0) {
        const avg = recent.reduce((sum, r) => sum + parseFloat(r[4].toString().replace(',', '.')), 0) / recent.length;
        document.getElementById('stat-avg').textContent = avg.toFixed(1) + ' kg';
    }
}

function renderTodaySets(name) {
    const today = new Date().toISOString().split('T')[0];
    const todaySets = allWorkouts.filter(r => r[0] === today && r[1] === name);
    const list = document.getElementById('sets-list');

    if (todaySets.length === 0) {
        list.innerHTML = '<div class="no-sets">Ei settejä vielä tänään</div>';
        return;
    }

    list.innerHTML = todaySets.map((r, i) => `
        <div class="set-item">
            <span class="set-number">Setti ${i + 1}</span>
            <span class="set-values">${r[4]} kg × ${r[3]} toistoa</span>
        </div>
    `).join('');
}

// ─── Save set ─────────────────────────────────────────────────────────────────

async function saveSet() {
    const weight = document.getElementById('input-weight').value.replace('.', ',')
    const reps = document.getElementById('input-reps').value;

    if (!weight || !reps) {
        alert('Syötä paino ja toistot!');
        return;
    }

    const btn = document.getElementById('btn-save-set');
    btn.textContent = 'Tallennetaan...';
    btn.disabled = true;

    const today = new Date().toISOString().split('T')[0];
    const row = [[today, currentExercise.name, '', reps, weight]];

    try {
        await sheetsAppend('Treenikirja!A:E', row);

        // Clear inputs
        document.getElementById('input-weight').value = '';
        document.getElementById('input-reps').value = '';

        // Reload sets
        allWorkouts = await sheetsGet('Treenikirja!A2:E1000');
        renderTodaySets(currentExercise.name);
        renderStats(currentExercise.name);

    } catch (error) {
        alert('Virhe tallennuksessa!');
        console.error(error);
    }

    btn.textContent = 'Tallenna setti';
    btn.disabled = false;
}

// ─── Google Sheets append ─────────────────────────────────────────────────────

async function sheetsAppend(range, values) {
    const url = `https://sheets.googleapis.com/v4/spreadsheets/${SPREADSHEET_ID}/values/${range}:append?valueInputOption=USER_ENTERED`;
    await fetch(url, {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({ values })
    });
}

// ─── Back button ──────────────────────────────────────────────────────────────

function initDetailScreen() {
    document.getElementById('btn-back').addEventListener('click', () => {
        document.getElementById('detail-screen').classList.add('hidden');
        document.getElementById('main-screen').classList.remove('hidden');
        loadExercises();
    });

    document.getElementById('btn-save-set').addEventListener('click', saveSet);
}


// ─── Init ────────────────────────────────────────────────────────────────────

window.onload = () => {
    initGoogleAuth();
    initDetailScreen();
};
