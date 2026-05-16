"""
Gym Fitness Tracker - Flask Backend
A beginner-friendly full-stack web application for tracking fitness workouts.
"""

from flask import Flask, render_template, request, redirect, url_for, session, jsonify, flash
from flask_session import Session
from werkzeug.security import generate_password_hash, check_password_hash
from datetime import datetime, timedelta
import sqlite3
import os

# ============================================================
# APP INITIALIZATION
# ============================================================
app = Flask(__name__)

# Secret key for session management (change this in production!)
app.secret_key = 'gym-fitness-tracker-secret-key-2024'

# Configure server-side sessions using filesystem
app.config['SESSION_TYPE'] = 'filesystem'
app.config['SESSION_PERMANENT'] = False
Session(app)

# Database path
DATABASE = 'database.db'


# ============================================================
# DATABASE HELPERS
# ============================================================

def get_db():
    """Connect to the SQLite database and return the connection."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row  # Allows accessing columns by name
    return conn


def init_db():
    """Create all database tables if they don't exist."""
    conn = get_db()
    cursor = conn.cursor()

    # Users table - stores account information
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password TEXT NOT NULL,
            age INTEGER,
            height REAL,          -- height in cm
            weight REAL,          -- weight in kg
            fitness_goal TEXT,    -- 'Weight Loss', 'Muscle Gain', 'Maintain Fitness'
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # Workouts table - stores each workout session
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS workouts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            exercise_name TEXT NOT NULL,
            sets INTEGER NOT NULL DEFAULT 1,
            reps INTEGER NOT NULL DEFAULT 1,
            weight_used REAL DEFAULT 0,   -- weight used in kg
            calories_burned REAL DEFAULT 0,
            notes TEXT,
            workout_date DATE DEFAULT (date('now')),
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    # Progress table - tracks daily progress metrics
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS progress (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            weight REAL,                  -- daily weight in kg
            calories_burned REAL DEFAULT 0,
            workout_completed INTEGER DEFAULT 0,  -- 0 or 1 (boolean)
            progress_date DATE DEFAULT (date('now')),
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
    ''')

    conn.commit()
    conn.close()


# Initialize the database when the app starts
init_db()


# ============================================================
# AUTHENTICATION DECORATOR
# ============================================================

def login_required(f):
    """Decorator to protect routes that require authentication."""
    from functools import wraps
    @wraps(f)
    def decorated_function(*args, **kwargs):
        if 'user_id' not in session:
            # If it's an API call, return JSON error
            if request.path.startswith('/api/'):
                return jsonify({'error': 'Authentication required'}), 401
            # Otherwise redirect to login page
            return redirect(url_for('login'))
        return f(*args, **kwargs)
    return decorated_function


# ============================================================
# PAGE ROUTES (HTML Pages)
# ============================================================

@app.route('/')
def index():
    """Landing page - shown to visitors."""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('index.html')


@app.route('/login')
def login():
    """Login page."""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('login.html')


@app.route('/signup')
def signup():
    """Signup page."""
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('signup.html')


@app.route('/dashboard')
@login_required
def dashboard():
    """Main dashboard page - requires login."""
    return render_template('dashboard.html')


@app.route('/profile')
@login_required
def profile():
    """User profile page - requires login."""
    return render_template('profile.html')


# ============================================================
# AUTHENTICATION API ROUTES
# ============================================================

@app.route('/api/signup', methods=['POST'])
def api_signup():
    """Handle user registration."""
    data = request.get_json()

    # Extract form data
    name = data.get('name', '').strip()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')
    confirm_password = data.get('confirm_password', '')

    # --- Validation ---
    errors = []
    if not name:
        errors.append('Name is required.')
    if not email:
        errors.append('Email is required.')
    if not password:
        errors.append('Password is required.')
    if len(password) < 6:
        errors.append('Password must be at least 6 characters.')
    if password != confirm_password:
        errors.append('Passwords do not match.')

    if errors:
        return jsonify({'success': False, 'errors': errors}), 400

    # Check if email already exists
    conn = get_db()
    existing = conn.execute('SELECT id FROM users WHERE email = ?', (email,)).fetchone()
    if existing:
        conn.close()
        return jsonify({'success': False, 'errors': ['Email already registered.']}), 400

    # Hash the password for security
    hashed_password = generate_password_hash(password)

    # Insert new user
    try:
        conn.execute(
            'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
            (name, email, hashed_password)
        )
        conn.commit()
        conn.close()
        return jsonify({'success': True, 'message': 'Account created successfully! Please log in.'})
    except Exception as e:
        conn.close()
        return jsonify({'success': False, 'errors': ['Something went wrong. Please try again.']}), 500


@app.route('/api/login', methods=['POST'])
def api_login():
    """Handle user login."""
    data = request.get_json()
    email = data.get('email', '').strip().lower()
    password = data.get('password', '')

    # --- Validation ---
    if not email or not password:
        return jsonify({'success': False, 'errors': ['Email and password are required.']}), 400

    # Find user by email
    conn = get_db()
    user = conn.execute('SELECT * FROM users WHERE email = ?', (email,)).fetchone()
    conn.close()

    if not user or not check_password_hash(user['password'], password):
        return jsonify({'success': False, 'errors': ['Invalid email or password.']}), 401

    # Store user info in session
    session['user_id'] = user['id']
    session['user_name'] = user['name']

    return jsonify({'success': True, 'message': 'Login successful!', 'redirect': '/dashboard'})


@app.route('/api/logout', methods=['POST'])
def api_logout():
    """Handle user logout."""
    session.clear()
    return jsonify({'success': True, 'message': 'Logged out successfully.'})


# ============================================================
# USER PROFILE API ROUTES
# ============================================================

@app.route('/api/profile', methods=['GET'])
@login_required
def api_get_profile():
    """Get the current user's profile data."""
    conn = get_db()
    user = conn.execute(
        'SELECT id, name, email, age, height, weight, fitness_goal, created_at FROM users WHERE id = ?',
        (session['user_id'],)
    ).fetchone()
    conn.close()

    if not user:
        return jsonify({'success': False, 'errors': ['User not found.']}), 404

    return jsonify({
        'success': True,
        'user': {
            'id': user['id'],
            'name': user['name'],
            'email': user['email'],
            'age': user['age'],
            'height': user['height'],
            'weight': user['weight'],
            'fitness_goal': user['fitness_goal'],
            'created_at': user['created_at']
        }
    })


@app.route('/api/profile', methods=['PUT'])
@login_required
def api_update_profile():
    """Update the current user's profile."""
    data = request.get_json()

    name = data.get('name', '').strip()
    age = data.get('age')
    height = data.get('height')
    weight = data.get('weight')
    fitness_goal = data.get('fitness_goal', '').strip()

    # --- Validation ---
    errors = []
    if not name:
        errors.append('Name is required.')

    # Validate fitness goal
    valid_goals = ['Weight Loss', 'Muscle Gain', 'Maintain Fitness']
    if fitness_goal and fitness_goal not in valid_goals:
        errors.append(f'Fitness goal must be one of: {", ".join(valid_goals)}.')

    if errors:
        return jsonify({'success': False, 'errors': errors}), 400

    # Update user profile
    conn = get_db()
    conn.execute(
        '''UPDATE users 
           SET name = ?, age = ?, height = ?, weight = ?, fitness_goal = ?
           WHERE id = ?''',
        (name, age, height, weight, fitness_goal, session['user_id'])
    )
    conn.commit()
    conn.close()

    # Update session name
    session['user_name'] = name

    return jsonify({'success': True, 'message': 'Profile updated successfully!'})


# ============================================================
# WORKOUT API ROUTES
# ============================================================

@app.route('/api/workouts', methods=['GET'])
@login_required
def api_get_workouts():
    """Get all workouts for the current user, optionally filtered by date."""
    date_filter = request.args.get('date')  # Optional: filter by date (YYYY-MM-DD)

    conn = get_db()
    if date_filter:
        workouts = conn.execute(
            '''SELECT * FROM workouts 
               WHERE user_id = ? AND workout_date = ? 
               ORDER BY created_at DESC''',
            (session['user_id'], date_filter)
        ).fetchall()
    else:
        workouts = conn.execute(
            'SELECT * FROM workouts WHERE user_id = ? ORDER BY workout_date DESC, created_at DESC',
            (session['user_id'],)
        ).fetchall()
    conn.close()

    # Convert rows to list of dictionaries
    workout_list = []
    for w in workouts:
        workout_list.append({
            'id': w['id'],
            'exercise_name': w['exercise_name'],
            'sets': w['sets'],
            'reps': w['reps'],
            'weight_used': w['weight_used'],
            'calories_burned': w['calories_burned'],
            'notes': w['notes'],
            'workout_date': w['workout_date'],
            'created_at': w['created_at']
        })

    return jsonify({'success': True, 'workouts': workout_list})


@app.route('/api/workouts', methods=['POST'])
@login_required
def api_add_workout():
    """Add a new workout entry."""
    data = request.get_json()

    exercise_name = data.get('exercise_name', '').strip()
    sets = data.get('sets', 1)
    reps = data.get('reps', 1)
    weight_used = data.get('weight_used', 0)
    calories_burned = data.get('calories_burned', 0)
    notes = data.get('notes', '').strip()
    workout_date = data.get('workout_date', datetime.now().strftime('%Y-%m-%d'))

    # --- Validation ---
    errors = []
    if not exercise_name:
        errors.append('Exercise name is required.')
    if not isinstance(sets, int) or sets < 1:
        errors.append('Sets must be at least 1.')
    if not isinstance(reps, int) or reps < 1:
        errors.append('Reps must be at least 1.')

    if errors:
        return jsonify({'success': False, 'errors': errors}), 400

    # Insert workout
    conn = get_db()
    conn.execute(
        '''INSERT INTO workouts (user_id, exercise_name, sets, reps, weight_used, calories_burned, notes, workout_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)''',
        (session['user_id'], exercise_name, sets, reps, weight_used, calories_burned, notes, workout_date)
    )
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'Workout added successfully!'})


@app.route('/api/workouts/<int:workout_id>', methods=['PUT'])
@login_required
def api_update_workout(workout_id):
    """Update an existing workout."""
    # Verify the workout belongs to the current user
    conn = get_db()
    workout = conn.execute(
        'SELECT * FROM workouts WHERE id = ? AND user_id = ?',
        (workout_id, session['user_id'])
    ).fetchone()

    if not workout:
        conn.close()
        return jsonify({'success': False, 'errors': ['Workout not found.']}), 404

    data = request.get_json()

    exercise_name = data.get('exercise_name', workout['exercise_name']).strip()
    sets = data.get('sets', workout['sets'])
    reps = data.get('reps', workout['reps'])
    weight_used = data.get('weight_used', workout['weight_used'])
    calories_burned = data.get('calories_burned', workout['calories_burned'])
    notes = data.get('notes', workout['notes']).strip()
    workout_date = data.get('workout_date', workout['workout_date'])

    conn.execute(
        '''UPDATE workouts 
           SET exercise_name = ?, sets = ?, reps = ?, weight_used = ?, 
               calories_burned = ?, notes = ?, workout_date = ?
           WHERE id = ? AND user_id = ?''',
        (exercise_name, sets, reps, weight_used, calories_burned, notes, workout_date,
         workout_id, session['user_id'])
    )
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'Workout updated successfully!'})


@app.route('/api/workouts/<int:workout_id>', methods=['DELETE'])
@login_required
def api_delete_workout(workout_id):
    """Delete a workout entry."""
    conn = get_db()
    workout = conn.execute(
        'SELECT * FROM workouts WHERE id = ? AND user_id = ?',
        (workout_id, session['user_id'])
    ).fetchone()

    if not workout:
        conn.close()
        return jsonify({'success': False, 'errors': ['Workout not found.']}), 404

    conn.execute('DELETE FROM workouts WHERE id = ? AND user_id = ?', (workout_id, session['user_id']))
    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': 'Workout deleted successfully!'})


# ============================================================
# PROGRESS TRACKING API ROUTES
# ============================================================

@app.route('/api/progress', methods=['GET'])
@login_required
def api_get_progress():
    """Get progress entries for the current user."""
    days = request.args.get('days', 30, type=int)  # Default: last 30 days

    conn = get_db()
    progress_entries = conn.execute(
        '''SELECT * FROM progress 
           WHERE user_id = ? AND progress_date >= date('now', ?) 
           ORDER BY progress_date ASC''',
        (session['user_id'], f'-{days} days')
    ).fetchall()
    conn.close()

    progress_list = []
    for p in progress_entries:
        progress_list.append({
            'id': p['id'],
            'weight': p['weight'],
            'calories_burned': p['calories_burned'],
            'workout_completed': p['workout_completed'],
            'progress_date': p['progress_date'],
            'notes': p['notes']
        })

    return jsonify({'success': True, 'progress': progress_list})


@app.route('/api/progress', methods=['POST'])
@login_required
def api_add_progress():
    """Add or update a daily progress entry."""
    data = request.get_json()

    weight = data.get('weight')
    calories_burned = data.get('calories_burned', 0)
    workout_completed = data.get('workout_completed', 0)
    notes = data.get('notes', '').strip()
    progress_date = data.get('progress_date', datetime.now().strftime('%Y-%m-%d'))

    # Check if an entry already exists for this date
    conn = get_db()
    existing = conn.execute(
        'SELECT id FROM progress WHERE user_id = ? AND progress_date = ?',
        (session['user_id'], progress_date)
    ).fetchone()

    if existing:
        # Update existing entry
        conn.execute(
            '''UPDATE progress 
               SET weight = ?, calories_burned = ?, workout_completed = ?, notes = ?
               WHERE id = ?''',
            (weight, calories_burned, workout_completed, notes, existing['id'])
        )
        message = 'Progress updated successfully!'
    else:
        # Insert new entry
        conn.execute(
            '''INSERT INTO progress (user_id, weight, calories_burned, workout_completed, notes, progress_date)
               VALUES (?, ?, ?, ?, ?, ?)''',
            (session['user_id'], weight, calories_burned, workout_completed, notes, progress_date)
        )
        message = 'Progress saved successfully!'

    conn.commit()
    conn.close()

    return jsonify({'success': True, 'message': message})


# ============================================================
# DASHBOARD STATS API
# ============================================================

@app.route('/api/dashboard/stats', methods=['GET'])
@login_required
def api_dashboard_stats():
    """Get aggregated statistics for the dashboard."""
    conn = get_db()
    today = datetime.now().strftime('%Y-%m-%d')

    # Today's workouts
    today_workouts = conn.execute(
        'SELECT COUNT(*) as count, SUM(calories_burned) as total_calories FROM workouts WHERE user_id = ? AND workout_date = ?',
        (session['user_id'], today)
    ).fetchone()

    # This week's workouts (last 7 days)
    week_workouts = conn.execute(
        '''SELECT COUNT(*) as count FROM workouts 
           WHERE user_id = ? AND workout_date >= date('now', '-7 days')''',
        (session['user_id'],)
    ).fetchone()

    # Total workouts
    total_workouts = conn.execute(
        'SELECT COUNT(*) as count FROM workouts WHERE user_id = ?',
        (session['user_id'],)
    ).fetchone()

    # Weekly calories
    weekly_calories = conn.execute(
        '''SELECT COALESCE(SUM(calories_burned), 0) as total FROM workouts 
           WHERE user_id = ? AND workout_date >= date('now', '-7 days')''',
        (session['user_id'],)
    ).fetchone()

    # User profile for BMI
    user = conn.execute(
        'SELECT height, weight, fitness_goal FROM users WHERE id = ?',
        (session['user_id'],)
    ).fetchone()

    # Weekly progress data for charts
    weekly_progress = conn.execute(
        '''SELECT progress_date, weight, calories_burned, workout_completed 
           FROM progress WHERE user_id = ? AND progress_date >= date('now', '-7 days')
           ORDER BY progress_date ASC''',
        (session['user_id'],)
    ).fetchall()

    # Recent workouts (last 5)
    recent_workouts = conn.execute(
        '''SELECT * FROM workouts WHERE user_id = ? 
           ORDER BY workout_date DESC, created_at DESC LIMIT 5''',
        (session['user_id'],)
    ).fetchall()

    conn.close()

    # Calculate BMI if height and weight are available
    bmi = None
    bmi_category = None
    if user and user['height'] and user['weight']:
        height_m = user['height'] / 100  # Convert cm to meters
        bmi = round(user['weight'] / (height_m ** 2), 1)
        if bmi < 18.5:
            bmi_category = 'Underweight'
        elif bmi < 25:
            bmi_category = 'Normal'
        elif bmi < 30:
            bmi_category = 'Overweight'
        else:
            bmi_category = 'Obese'

    # Format progress data for charts
    progress_dates = [p['progress_date'] for p in weekly_progress]
    progress_weights = [p['weight'] for p in weekly_progress]
    progress_calories = [p['calories_burned'] for p in weekly_progress]
    progress_completed = [p['workout_completed'] for p in weekly_progress]

    # Format recent workouts
    recent_list = []
    for w in recent_workouts:
        recent_list.append({
            'id': w['id'],
            'exercise_name': w['exercise_name'],
            'sets': w['sets'],
            'reps': w['reps'],
            'calories_burned': w['calories_burned'],
            'workout_date': w['workout_date']
        })

    return jsonify({
        'success': True,
        'stats': {
            'today_workouts': today_workouts['count'] or 0,
            'today_calories': today_workouts['total_calories'] or 0,
            'week_workouts': week_workouts['count'] or 0,
            'total_workouts': total_workouts['count'] or 0,
            'weekly_calories': weekly_calories['total'] or 0,
            'bmi': bmi,
            'bmi_category': bmi_category,
            'fitness_goal': user['fitness_goal'] if user else None,
            'chart_data': {
                'dates': progress_dates,
                'weights': progress_weights,
                'calories': progress_calories,
                'completed': progress_completed
            },
            'recent_workouts': recent_list
        }
    })


# ============================================================
# BMI CALCULATOR API
# ============================================================

@app.route('/api/bmi', methods=['POST'])
@login_required
def api_calculate_bmi():
    """Calculate BMI from provided height and weight."""
    data = request.get_json()
    height = data.get('height')  # in cm
    weight = data.get('weight')  # in kg

    if not height or not weight:
        return jsonify({'success': False, 'errors': ['Height and weight are required.']}), 400

    try:
        height = float(height)
        weight = float(weight)
    except (ValueError, TypeError):
        return jsonify({'success': False, 'errors': ['Invalid height or weight values.']}), 400

    if height <= 0 or weight <= 0:
        return jsonify({'success': False, 'errors': ['Height and weight must be positive numbers.']}), 400

    # BMI Formula: weight(kg) / height(m)^2
    height_m = height / 100
    bmi = round(weight / (height_m ** 2), 1)

    # Determine BMI category
    if bmi < 18.5:
        category = 'Underweight'
        color = '#3498db'  # Blue
        advice = 'Consider increasing your calorie intake with nutrient-rich foods.'
    elif bmi < 25:
        category = 'Normal'
        color = '#2ecc71'  # Green
        advice = 'Great job! Maintain your current lifestyle and exercise routine.'
    elif bmi < 30:
        category = 'Overweight'
        color = '#f39c12'  # Orange
        advice = 'Focus on a balanced diet and regular cardio exercises.'
    else:
        category = 'Obese'
        color = '#e74c3c'  # Red
        advice = 'Consult a healthcare professional for a personalized fitness plan.'

    return jsonify({
        'success': True,
        'bmi': bmi,
        'category': category,
        'color': color,
        'advice': advice
    })


# ============================================================
# ERROR HANDLERS
# ============================================================

@app.errorhandler(404)
def not_found(e):
    """Handle 404 errors."""
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'errors': ['Not found.']}), 404
    return render_template('index.html'), 404


@app.errorhandler(500)
def server_error(e):
    """Handle 500 errors."""
    if request.path.startswith('/api/'):
        return jsonify({'success': False, 'errors': ['Internal server error.']}), 500
    return render_template('index.html'), 500


# ============================================================
# RUN THE APP
# ============================================================

if __name__ == '__main__':
    # Run the Flask development server
    # debug=True enables auto-reload when code changes
    app.run(debug=True, host='0.0.0.0', port=5000)