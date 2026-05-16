# 🏋️ Gym Fitness Tracker

A modern, full-stack web application for tracking fitness workouts, built with Flask and vanilla JavaScript.

## Features

- **User Authentication** - Signup, login, and session-based auth
- **User Profile** - Track name, age, height, weight, and fitness goals
- **Workout Tracker** - Add, edit, delete workouts with sets/reps
- **BMI Calculator** - Calculate BMI with category visualization
- **Daily Progress Tracking** - Track weight, calories, and workout completion
- **Dashboard** - Charts, stats, and weekly progress visualization

## Tech Stack

| Layer    | Technology |
|----------|-----------|
| Frontend | HTML, CSS, JavaScript (vanilla) |
| Backend  | Python Flask |
| Database | SQLite |

## Getting Started

### 1. Install Python

Make sure you have Python 3.8+ installed. Download from [python.org](https://python.org).

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Run the Application

```bash
python app.py
```

### 4. Open in Browser

Visit **http://localhost:5000** in your web browser.

## Project Structure

```
gym-fitness-tracker/
├── app.py                 # Flask backend (routes, API, database)
├── database.db            # SQLite database (auto-created)
├── requirements.txt       # Python dependencies
├── README.md              # This file
├── static/
│   ├── css/
│   │   └── style.css      # Dark fitness theme styles
│   └── js/
│       ├── app.js         # Shared frontend logic
│       └── dashboard.js   # Dashboard charts & stats
└── templates/
    ├── index.html         # Landing page
    ├── login.html         # Login page
    ├── signup.html        # Signup page
    ├── dashboard.html     # Main dashboard
    └── profile.html       # User profile page
```

## API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/signup` | Create account |
| POST | `/api/login` | Log in |
| POST | `/api/logout` | Log out |
| GET | `/api/profile` | Get profile |
| PUT | `/api/profile` | Update profile |
| GET | `/api/workouts` | List workouts |
| POST | `/api/workouts` | Add workout |
| PUT | `/api/workouts/<id>` | Update workout |
| DELETE | `/api/workouts/<id>` | Delete workout |
| GET | `/api/progress` | Get progress |
| POST | `/api/progress` | Add progress |
| GET | `/api/dashboard/stats` | Dashboard stats |
| POST | `/api/bmi` | Calculate BMI |

## License

MIT - Free to use and modify.