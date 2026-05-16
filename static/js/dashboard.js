/**
 * Gym Fitness Tracker - Dashboard Logic
 * Handles dashboard stats, charts, workout management, and progress tracking.
 */

// ============================================================
// DASHBOARD INITIALIZATION
// ============================================================

document.addEventListener('DOMContentLoaded', function () {
    // Only run on dashboard page
    if (!document.getElementById('dashboard-page')) return;

    // Load all dashboard data
    loadDashboardStats();
    loadWorkouts();
    loadProgressChart();

    // Attach event listeners
    attachDashboardEvents();
});


// ============================================================
// LOAD DASHBOARD STATISTICS
// ============================================================

async function loadDashboardStats() {
    const result = await API.get('/api/dashboard/stats');

    if (!result.success) {
        console.error('Failed to load dashboard stats');
        return;
    }

    const stats = result.stats;

    // Update stat cards
    document.getElementById('stat-today-workouts').textContent = stats.today_workouts;
    document.getElementById('stat-today-calories').textContent = stats.today_calories;
    document.getElementById('stat-week-workouts').textContent = stats.week_workouts;
    document.getElementById('stat-total-workouts').textContent = stats.total_workouts;

    // Update BMI display if available
    if (stats.bmi) {
        const bmiEl = document.getElementById('stat-bmi');
        if (bmiEl) {
            bmiEl.textContent = stats.bmi;
            const bmiCategoryEl = document.getElementById('stat-bmi-category');
            if (bmiCategoryEl) {
                bmiCategoryEl.textContent = stats.bmi_category;
            }
        }
    }

    // Update fitness goal
    const goalEl = document.getElementById('stat-goal');
    if (goalEl && stats.fitness_goal) {
        goalEl.textContent = stats.fitness_goal;
    }

    // Render recent workouts
    renderRecentWorkouts(stats.recent_workouts);

    // Render weight chart
    renderWeightChart(stats.chart_data);

    // Render calories chart
    renderCaloriesChart(stats.chart_data);
}


// ============================================================
// RENDER RECENT WORKOUTS
// ============================================================

function renderRecentWorkouts(workouts) {
    const container = document.getElementById('recent-workouts-list');

    if (!workouts || workouts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">🏋️</span>
                <p>No workouts yet. Start your fitness journey today!</p>
            </div>`;
        return;
    }

    container.innerHTML = workouts.map(w => `
        <div class="workout-item">
            <div class="workout-info">
                <span class="workout-icon">💪</span>
                <div>
                    <div class="workout-name">${escapeHtml(w.exercise_name)}</div>
                    <div class="workout-details">
                        ${w.sets} sets × ${w.reps} reps
                        ${w.weight_used > 0 ? ` · ${w.weight_used}kg` : ''}
                    </div>
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
                <span class="workout-calories">🔥 ${w.calories_burned} cal</span>
                <span style="font-size:12px;color:var(--text-muted);">${formatDate(w.workout_date)}</span>
            </div>
        </div>
    `).join('');
}


// ============================================================
// WEIGHT TRACKING CHART
// ============================================================

let weightChart = null;

function renderWeightChart(chartData) {
    const canvas = document.getElementById('weight-chart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    // Destroy previous chart instance if it exists
    if (weightChart) {
        weightChart.destroy();
    }

    // If no data, show empty state
    if (!chartData.dates || chartData.dates.length === 0) {
        canvas.parentElement.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">📊</span>
                <p>No weight data yet. Track your daily progress!</p>
            </div>`;
        return;
    }

    // Filter out null weight values
    const validData = chartData.dates
        .map((date, i) => ({ date, weight: chartData.weights[i] }))
        .filter(d => d.weight !== null && d.weight !== undefined);

    if (validData.length === 0) {
        canvas.parentElement.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">⚖️</span>
                <p>Log your weight to see progress here.</p>
            </div>`;
        return;
    }

    weightChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: validData.map(d => formatDate(d.date)),
            datasets: [{
                label: 'Weight (kg)',
                data: validData.map(d => d.weight),
                borderColor: '#00c853',
                backgroundColor: 'rgba(0, 200, 83, 0.1)',
                borderWidth: 2.5,
                fill: true,
                tension: 0.4,
                pointBackgroundColor: '#00c853',
                pointBorderColor: '#1e1e1e',
                pointBorderWidth: 2,
                pointRadius: 5,
                pointHoverRadius: 7,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false,
                },
                tooltip: {
                    backgroundColor: '#242424',
                    titleColor: '#fff',
                    bodyColor: '#b0b0b0',
                    borderColor: '#333',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                    },
                    ticks: {
                        color: '#707070',
                        font: { size: 11 },
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                    },
                    ticks: {
                        color: '#707070',
                        font: { size: 11 },
                        callback: (value) => value + ' kg',
                    }
                }
            }
        }
    });
}


// ============================================================
// CALORIES CHART
// ============================================================

let caloriesChart = null;

function renderCaloriesChart(chartData) {
    const canvas = document.getElementById('calories-chart');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');

    if (caloriesChart) {
        caloriesChart.destroy();
    }

    if (!chartData.dates || chartData.dates.length === 0) {
        canvas.parentElement.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">🔥</span>
                <p>No calorie data yet.</p>
            </div>`;
        return;
    }

    caloriesChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: chartData.dates.map(d => formatDate(d)),
            datasets: [{
                label: 'Calories Burned',
                data: chartData.calories,
                backgroundColor: chartData.calories.map((_, i) =>
                    chartData.completed[i] ? 'rgba(255, 109, 0, 0.7)' : 'rgba(255, 109, 0, 0.25)'
                ),
                borderColor: '#ff6d00',
                borderWidth: 1,
                borderRadius: 6,
                borderSkipped: false,
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false,
                },
                tooltip: {
                    backgroundColor: '#242424',
                    titleColor: '#fff',
                    bodyColor: '#b0b0b0',
                    borderColor: '#333',
                    borderWidth: 1,
                    padding: 12,
                    displayColors: false,
                    callbacks: {
                        label: (ctx) => `${ctx.raw} calories`,
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        display: false,
                    },
                    ticks: {
                        color: '#707070',
                        font: { size: 11 },
                    }
                },
                y: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.05)',
                    },
                    ticks: {
                        color: '#707070',
                        font: { size: 11 },
                        callback: (value) => value + ' cal',
                    }
                }
            }
        }
    });
}


// ============================================================
// WORKOUT MANAGEMENT
// ============================================================

async function loadWorkouts(dateFilter = null) {
    let url = '/api/workouts';
    if (dateFilter) {
        url += `?date=${dateFilter}`;
    }

    const result = await API.get(url);

    if (!result.success) {
        showToast('Failed to load workouts.', 'error');
        return;
    }

    renderWorkoutList(result.workouts);
}

function renderWorkoutList(workouts) {
    const container = document.getElementById('workout-list');
    if (!container) return;

    if (!workouts || workouts.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <span class="empty-icon">🏋️</span>
                <p>No workouts logged. Add your first workout!</p>
            </div>`;
        return;
    }

    container.innerHTML = workouts.map(w => `
        <div class="workout-item">
            <div class="workout-info">
                <span class="workout-icon">💪</span>
                <div>
                    <div class="workout-name">${escapeHtml(w.exercise_name)}</div>
                    <div class="workout-details">
                        ${w.sets} sets × ${w.reps} reps
                        ${w.weight_used > 0 ? ` · ${w.weight_used}kg` : ''}
                        ${w.notes ? ` · ${escapeHtml(w.notes)}` : ''}
                    </div>
                </div>
            </div>
            <div style="display:flex;align-items:center;gap:12px;">
                <span class="workout-calories">🔥 ${w.calories_burned} cal</span>
                <span style="font-size:12px;color:var(--text-muted);">${formatDate(w.workout_date)}</span>
                <div class="workout-actions">
                    <button class="btn btn-sm btn-secondary" onclick="editWorkout(${w.id})" title="Edit">
                        ✏️
                    </button>
                    <button class="btn btn-sm btn-danger" onclick="deleteWorkout(${w.id})" title="Delete">
                        🗑️
                    </button>
                </div>
            </div>
        </div>
    `).join('');
}

/**
 * Open the modal to add a new workout.
 */
function openAddWorkoutModal() {
    // Reset form
    document.getElementById('workout-form').reset();
    document.getElementById('workout-id').value = '';
    document.getElementById('workout-date').value = getTodayDate();
    document.getElementById('workout-modal-title').textContent = 'Add Workout';
    document.getElementById('workout-alert').innerHTML = '';
    openModal('workout-modal');
}

/**
 * Open the modal to edit an existing workout.
 */
async function editWorkout(workoutId) {
    const result = await API.get('/api/workouts');

    if (!result.success) {
        showToast('Failed to load workout.', 'error');
        return;
    }

    const workout = result.workouts.find(w => w.id === workoutId);
    if (!workout) {
        showToast('Workout not found.', 'error');
        return;
    }

    // Populate form
    document.getElementById('workout-id').value = workout.id;
    document.getElementById('exercise-name').value = workout.exercise_name;
    document.getElementById('sets').value = workout.sets;
    document.getElementById('reps').value = workout.reps;
    document.getElementById('weight-used').value = workout.weight_used;
    document.getElementById('calories-burned').value = workout.calories_burned;
    document.getElementById('workout-notes').value = workout.notes || '';
    document.getElementById('workout-date').value = workout.workout_date;
    document.getElementById('workout-modal-title').textContent = 'Edit Workout';
    document.getElementById('workout-alert').innerHTML = '';

    openModal('workout-modal');
}

/**
 * Handle workout form submission (add or edit).
 */
async function handleWorkoutSubmit(event) {
    event.preventDefault();

    const alertContainer = document.getElementById('workout-alert');
    const workoutId = document.getElementById('workout-id').value;

    const workoutData = {
        exercise_name: document.getElementById('exercise-name').value.trim(),
        sets: parseInt(document.getElementById('sets').value) || 1,
        reps: parseInt(document.getElementById('reps').value) || 1,
        weight_used: parseFloat(document.getElementById('weight-used').value) || 0,
        calories_burned: parseFloat(document.getElementById('calories-burned').value) || 0,
        notes: document.getElementById('workout-notes').value.trim(),
        workout_date: document.getElementById('workout-date').value,
    };

    let result;
    if (workoutId) {
        // Update existing workout
        result = await API.put(`/api/workouts/${workoutId}`, workoutData);
    } else {
        // Add new workout
        result = await API.post('/api/workouts', workoutData);
    }

    if (result.success) {
        showToast(result.message, 'success');
        closeModal('workout-modal');
        // Reload data
        loadWorkouts();
        loadDashboardStats();
    } else {
        showAlert(alertContainer, result.errors.join('<br>'), 'error');
    }
}

/**
 * Delete a workout after confirmation.
 */
async function deleteWorkout(workoutId) {
    if (!confirm('Are you sure you want to delete this workout?')) {
        return;
    }

    const result = await API.delete(`/api/workouts/${workoutId}`);

    if (result.success) {
        showToast(result.message, 'success');
        loadWorkouts();
        loadDashboardStats();
    } else {
        showToast(result.errors.join(', '), 'error');
    }
}


// ============================================================
// PROGRESS TRACKING
// ============================================================

/**
 * Open the modal to log daily progress.
 */
function openProgressModal() {
    document.getElementById('progress-form').reset();
    document.getElementById('progress-date').value = getTodayDate();
    document.getElementById('progress-alert').innerHTML = '';
    openModal('progress-modal');
}

/**
 * Handle progress form submission.
 */
async function handleProgressSubmit(event) {
    event.preventDefault();

    const alertContainer = document.getElementById('progress-alert');

    const progressData = {
        weight: parseFloat(document.getElementById('progress-weight').value) || null,
        calories_burned: parseFloat(document.getElementById('progress-calories').value) || 0,
        workout_completed: document.getElementById('progress-completed').checked ? 1 : 0,
        notes: document.getElementById('progress-notes').value.trim(),
        progress_date: document.getElementById('progress-date').value,
    };

    const result = await API.post('/api/progress', progressData);

    if (result.success) {
        showToast(result.message, 'success');
        closeModal('progress-modal');
        // Reload dashboard data
        loadDashboardStats();
        loadProgressChart();
    } else {
        showAlert(alertContainer, result.errors.join('<br>'), 'error');
    }
}

/**
 * Reload the progress charts.
 */
async function loadProgressChart() {
    const result = await API.get('/api/dashboard/stats');

    if (result.success) {
        renderWeightChart(result.stats.chart_data);
        renderCaloriesChart(result.stats.chart_data);
    }
}


// ============================================================
// EVENT LISTENERS
// ============================================================

function attachDashboardEvents() {
    // Add workout button
    const addWorkoutBtn = document.getElementById('add-workout-btn');
    if (addWorkoutBtn) {
        addWorkoutBtn.addEventListener('click', openAddWorkoutModal);
    }

    // Workout form submission
    const workoutForm = document.getElementById('workout-form');
    if (workoutForm) {
        workoutForm.addEventListener('submit', handleWorkoutSubmit);
    }

    // Cancel workout button
    const cancelWorkoutBtn = document.getElementById('cancel-workout-btn');
    if (cancelWorkoutBtn) {
        cancelWorkoutBtn.addEventListener('click', () => closeModal('workout-modal'));
    }

    // Log progress button
    const logProgressBtn = document.getElementById('log-progress-btn');
    if (logProgressBtn) {
        logProgressBtn.addEventListener('click', openProgressModal);
    }

    // Progress form submission
    const progressForm = document.getElementById('progress-form');
    if (progressForm) {
        progressForm.addEventListener('submit', handleProgressSubmit);
    }

    // Cancel progress button
    const cancelProgressBtn = document.getElementById('cancel-progress-btn');
    if (cancelProgressBtn) {
        cancelProgressBtn.addEventListener('click', () => closeModal('progress-modal'));
    }

    // Workout date filter
    const dateFilter = document.getElementById('workout-date-filter');
    if (dateFilter) {
        dateFilter.addEventListener('change', function () {
            loadWorkouts(this.value || null);
        });
    }
}


// ============================================================
// UTILITY: Escape HTML to prevent XSS
// ============================================================

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}