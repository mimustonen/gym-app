const API_URL = 'https://script.google.com/macros/s/AKfycbzxjEMkrioji3CK8GOSS2pq0-iAH0X8wSXQwTGVF-kJ9T_qF7euF2l7RrnXaI9yZ0DyFw/exec';
const TOKEN = 'Orvo666!'; // Your secret token

let allWorkouts = [];
let currentExercise = null;

// ─── API calls ───────────────────────────────────────────────────────────────

async function apiGet(action) {
    const url = `${API_URL}?action=${action}&token=${TOKEN}`;
    const response = await fetch(url);
    return response.json();
}

async function apiPost(data) {
    const response = await fetch(API_URL, {
        method: 'POST',
        body: JSON.stringify({ ...data, token: TOKEN })
    });
    return response.json();
}

// ─── Exercises ───────────────────────────────────────────────────────────────

async function loadExercises() {
    const list = document.getElementById('exercise-list');
    list.innerHTML = '<div class="loading">Ladataan harjoituksia...</div>';

    try {
        const [exerciseData, workoutData] = await Promise.all([
            apiGet('getExercises'),
            apiGet('getWorkouts')
        ]);

        allWorkouts = workoutData.workouts || [];

        // Count usage for each exercise
        const usageCount = {};
        allWorkouts.forEach(w => {
            if (w.exercise) usageCount[w.exercise] = (usageCount[w.exercise] || 0) + 1;
        });

        // Sort by usage
        const sorted = exerciseData.exercises.sort((a, b) => {
            return (usageCount[b] || 0) - (usageCount[a] || 0);
        });

        // Render list
        list.innerHTML = '<div class="section-title">Harjoitukset</div>';
        sorted.forEach(name => {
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
            item.addEventListener('click', () => openExercise(name));
            list.appendChild(item);
        });

    } catch (error) {
        list.innerHTML = '<div class="loading">Virhe ladattaessa harjoituksia.</div>';
        console.error(error);
    }
}

// ─── Exercise detail ──────────────────────────────────────────────────────────

async function openExercise(name) {
    currentExercise = name;

    document.getElementById('main-screen').classList.add('hidden');
    document.getElementById('detail-screen').classList.remove('hidden');
    document.getElementById('detail-title').textContent = name;

    document.getElementById('stat-last').textContent = '-';
    document.getElementById('stat-avg').textContent = '-';
    document.getElementById('sets-list').innerHTML = '<div class="no-sets">Ladataan...</div>';

    const workoutData = await apiGet('getWorkouts');
    allWorkouts = workoutData.workouts || [];

    renderStats(name);
    renderTodaySets(name);
}

function renderStats(name) {
    const workouts = allWorkouts.filter(w => w.exercise === name);

    if (workouts.length > 0) {
        const lastDate = workouts[workouts.length - 1].date;
        const lastSets = workouts.filter(w => w.date === lastDate);
        const lastText = lastSets.map(w => `${w.weight} kg × ${w.reps}`).join(', ');
        document.getElementById('stat-last').textContent = lastText;
    }

    // 3 month average
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    const recent = workouts.filter(w => new Date(w.date) >= threeMonthsAgo);

    if (recent.length > 0) {
        const avg = recent.reduce((sum, w) => {
            return sum + parseFloat(w.weight.toString().replace(',', '.'));
        }, 0) / recent.length;
        document.getElementById('stat-avg').textContent = avg.toFixed(1) + ' kg';
    }
}

function renderTodaySets(name) {
    const today = new Date().toLocaleDateString('fi-FI', {
        timeZone: 'Europe/Helsinki',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).split('.').reverse().join('-');

    const todaySets = allWorkouts.filter(w => w.date === today && w.exercise === name);
    const list = document.getElementById('sets-list');

    if (todaySets.length === 0) {
        list.innerHTML = '<div class="no-sets">Ei settejä vielä tänään</div>';
        return;
    }

    list.innerHTML = todaySets.map((w, i) => `
        <div class="set-item">
            <span class="set-number">Setti ${i + 1}</span>
            <span class="set-values">${w.weight} kg × ${w.reps} toistoa</span>
        </div>
    `).join('');
}

// ─── Save set ─────────────────────────────────────────────────────────────────

async function saveSet() {
    const btn = document.getElementById('btn-save-set');
    const weight = document.getElementById('input-weight').value.replace('.', ',');
    const reps = document.getElementById('input-reps').value;

    if (!weight || !reps) {
        alert('Syötä paino ja toistot!');
        return;
    }

    btn.textContent = 'Tallennetaan...';
    btn.disabled = true;

    try {
        const result = await apiPost({
            action: 'addSet',
            exercise: currentExercise,
            reps: reps,
            weight: weight
        });

        if (result.success) {
            document.getElementById('input-weight').value = '';
            document.getElementById('input-reps').value = '';

            const workoutData = await apiGet('getWorkouts');
            allWorkouts = workoutData.workouts || [];
            renderTodaySets(currentExercise);
            renderStats(currentExercise);
        } else {
            alert('Virhe tallennuksessa!');
        }

    } catch (error) {
        alert('Virhe tallennuksessa!');
        console.error(error);
    }

    btn.textContent = 'Tallenna setti';
    btn.disabled = false;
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
    document.getElementById('login-screen').classList.add('hidden');
    document.getElementById('main-screen').classList.remove('hidden');
    loadExercises();
    initDetailScreen();
};
