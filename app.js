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

// ─── Exercise detail (placeholder for next step) ─────────────────────────────

function openExercise(id, name) {
    alert(`Avataan: ${name}\n(Tulossa pian!)`);
}

// ─── Init ────────────────────────────────────────────────────────────────────

window.onload = () => {
    initGoogleAuth();
};
