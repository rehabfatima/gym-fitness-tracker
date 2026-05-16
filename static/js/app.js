/**
 * Gym Fitness Tracker - Shared Frontend Logic
 * Handles authentication, API calls, alerts, and common UI functionality.
 */

// ============================================================
// API HELPER - Makes HTTP requests to the Flask backend
// ============================================================

const API = {
    /**
     * Generic fetch wrapper with error handling.
     * @param {string} url - API endpoint URL
     * @param {object} options - Fetch options (method, body, etc.)
     * @returns {Promise<object>} - Parsed JSON response
     */
    async request(url, options = {}) {
        try {
            // Set default headers for JSON communication
            const defaultHeaders = {
                'Content-Type': 'application/json',
            };

            const response = await fetch(url, {
                ...options,
                headers: {
                    ...defaultHeaders,
                    ...options.headers,
                },
            });

            const data = await response.json();

            // If the server returns a 401 (unauthorized), redirect to login
            if (response.status === 401 && !url.includes('/login')) {
                window.location.href = '/login';
                return { success: false, errors: ['Session expired. Please log in again.'] };
            }

            return data;
        } catch (error) {
            console.error('API Error:', error);
            return { success: false, errors: ['Network error. Please check your connection.'] };
        }
    },

    // Convenience methods
    get(url) {
        return this.request(url, { method: 'GET' });
    },

    post(url, body) {
        return this.request(url, {
            method: 'POST',
            body: JSON.stringify(body),
        });
    },

    put(url, body) {
        return this.request(url, {
            method: 'PUT',
            body: JSON.stringify(body),
        });
    },

    delete(url) {
        return this.request(url, { method: 'DELETE' });
    },
};


// ============================================================
// ALERT / TOAST NOTIFICATIONS
// ============================================================

/**
 * Show an alert message inside a container element.
 * @param {HTMLElement} container - The element to show the alert in
 * @param {string} message - Alert message text
 * @param {string} type - 'error', 'success', or 'info'
 */
function showAlert(container, message, type = 'error') {
    if (!container) return;

    // Clear any existing alerts
    container.innerHTML = '';

    const alertDiv = document.createElement('div');
    alertDiv.className = `alert alert-${type} show`;
    alertDiv.textContent = message;
    container.appendChild(alertDiv);

    // Auto-hide success/info alerts after 4 seconds
    if (type === 'success' || type === 'info') {
        setTimeout(() => {
            alertDiv.classList.remove('show');
            setTimeout(() => alertDiv.remove(), 300);
        }, 4000);
    }
}

/**
 * Show a floating toast notification at the top-right of the screen.
 * @param {string} message - Toast message
 * @param {string} type - 'success', 'error', or 'info'
 */
function showToast(message, type = 'success') {
    // Create toast container if it doesn't exist
    let toastContainer = document.getElementById('toast-container');
    if (!toastContainer) {
        toastContainer = document.createElement('div');
        toastContainer.id = 'toast-container';
        toastContainer.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            z-index: 9999;
            display: flex;
            flex-direction: column;
            gap: 10px;
        `;
        document.body.appendChild(toastContainer);
    }

    const toast = document.createElement('div');
    const bgColor = type === 'success' ? '#00c853' : type === 'error' ? '#ff1744' : '#2979ff';
    toast.style.cssText = `
        background: ${bgColor};
        color: #fff;
        padding: 14px 20px;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 500;
        box-shadow: 0 4px 16px rgba(0,0,0,0.3);
        animation: fadeInUp 0.3s ease;
        max-width: 360px;
        word-wrap: break-word;
    `;
    toast.textContent = message;
    toastContainer.appendChild(toast);

    // Remove after 3.5 seconds
    setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity 0.3s ease';
        setTimeout(() => toast.remove(), 300);
    }, 3500);
}


// ============================================================
// AUTHENTICATION FUNCTIONS
// ============================================================

/**
 * Handle login form submission.
 */
async function handleLogin(event) {
    event.preventDefault();

    const alertContainer = document.getElementById('alert-container');
    const submitBtn = document.getElementById('login-btn');
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;

    // Show loading state
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Logging in...';

    const result = await API.post('/api/login', { email, password });

    if (result.success) {
        showAlert(alertContainer, result.message, 'success');
        // Redirect to dashboard after a short delay
        setTimeout(() => {
            window.location.href = result.redirect || '/dashboard';
        }, 500);
    } else {
        showAlert(alertContainer, result.errors.join('<br>'), 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Login';
    }
}

/**
 * Handle signup form submission.
 */
async function handleSignup(event) {
    event.preventDefault();

    const alertContainer = document.getElementById('alert-container');
    const submitBtn = document.getElementById('signup-btn');
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirm_password').value;

    // Show loading state
    submitBtn.disabled = true;
    submitBtn.innerHTML = '<span class="spinner"></span> Creating account...';

    const result = await API.post('/api/signup', {
        name,
        email,
        password,
        confirm_password: confirmPassword,
    });

    if (result.success) {
        showAlert(alertContainer, result.message, 'success');
        // Redirect to login page after a short delay
        setTimeout(() => {
            window.location.href = '/login';
        }, 1000);
    } else {
        showAlert(alertContainer, result.errors.join('<br>'), 'error');
        submitBtn.disabled = false;
        submitBtn.textContent = 'Create Account';
    }
}

/**
 * Handle logout.
 */
async function handleLogout() {
    const result = await API.post('/api/logout');
    if (result.success) {
        window.location.href = '/';
    }
}


// ============================================================
// SIDEBAR / MOBILE MENU
// ============================================================

/**
 * Toggle the sidebar on mobile devices.
 */
function toggleSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (sidebar && overlay) {
        sidebar.classList.toggle('open');
        overlay.classList.toggle('show');
    }
}

/**
 * Close the sidebar.
 */
function closeSidebar() {
    const sidebar = document.getElementById('sidebar');
    const overlay = document.getElementById('sidebar-overlay');

    if (sidebar && overlay) {
        sidebar.classList.remove('open');
        overlay.classList.remove('show');
    }
}


// ============================================================
// DATE HELPERS
// ============================================================

/**
 * Get today's date in YYYY-MM-DD format.
 */
function getTodayDate() {
    return new Date().toISOString().split('T')[0];
}

/**
 * Format a date string for display.
 * @param {string} dateStr - Date in YYYY-MM-DD format
 * @returns {string} - Formatted date (e.g., "Mon, Jan 15")
 */
function formatDate(dateStr) {
    const options = { weekday: 'short', month: 'short', day: 'numeric' };
    return new Date(dateStr + 'T00:00:00').toLocaleDateString('en-US', options);
}

/**
 * Display today's date in the top bar.
 */
function displayCurrentDate() {
    const dateEl = document.getElementById('current-date');
    if (dateEl) {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        dateEl.textContent = new Date().toLocaleDateString('en-US', options);
    }
}


// ============================================================
// MODAL HELPERS
// ============================================================

/**
 * Open a modal dialog.
 * @param {string} modalId - The ID of the modal overlay element
 */
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('show');
        document.body.style.overflow = 'hidden';
    }
}

/**
 * Close a modal dialog.
 * @param {string} modalId - The ID of the modal overlay element
 */
function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('show');
        document.body.style.overflow = '';
    }
}

// Close modal when clicking outside the modal content
document.addEventListener('click', function (event) {
    if (event.target.classList.contains('modal-overlay')) {
        event.target.classList.remove('show');
        document.body.style.overflow = '';
    }
});


// ============================================================
// INITIALIZATION
// ============================================================

// Run when the DOM is fully loaded
document.addEventListener('DOMContentLoaded', function () {
    // Display current date in the top bar
    displayCurrentDate();

    // Attach login form handler
    const loginForm = document.getElementById('login-form');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // Attach signup form handler
    const signupForm = document.getElementById('signup-form');
    if (signupForm) {
        signupForm.addEventListener('submit', handleSignup);
    }

    // Attach logout handler to all logout buttons
    document.querySelectorAll('.logout-btn').forEach(btn => {
        btn.addEventListener('click', function (e) {
            e.preventDefault();
            handleLogout();
        });
    });

    // Attach sidebar toggle
    const menuToggle = document.getElementById('menu-toggle');
    if (menuToggle) {
        menuToggle.addEventListener('click', toggleSidebar);
    }

    // Attach sidebar overlay close
    const overlay = document.getElementById('sidebar-overlay');
    if (overlay) {
        overlay.addEventListener('click', closeSidebar);
    }
});