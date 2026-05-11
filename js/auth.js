// ─── SmartSpend AI — Authentication ───
// Firebase Auth with hardcoded demo fallback.
// Demo credentials (always work, no Firebase needed):
//   Email:    demo@smartspend.ai
//   Password: hackathon2025

const AUTH = {
  user:          null,
  firebaseReady: false,
  // Hardcoded demo accounts (fallback when Firebase not configured)
  demoAccounts: [
    { email: 'demo@smartspend.ai',  password: 'hackathon2025', name: 'Andrej & Team' },
    { email: 'andrej@smartspend.ai', password: 'smartspend',   name: 'Andrej Stojovski' },
    { email: 'marko@smartspend.ai',  password: 'smartspend',   name: 'Marko Todorovski' },
  ],
};

// ─── Firebase config (optional — paste your config here) ─────────────────────
// Get this from: Firebase Console → Project Settings → Your Apps → SDK snippet
const FIREBASE_CONFIG = {
  // apiKey:            "your-api-key",
  // authDomain:        "your-project.firebaseapp.com",
  // projectId:         "your-project-id",
  // storageBucket:     "your-project.appspot.com",
  // messagingSenderId: "123456789",
  // appId:             "1:123456789:web:abcdef123456"
};

// ─── Init Firebase if config present ─────────────────────────────────────────
function initFirebase() {
  const hasConfig = FIREBASE_CONFIG.apiKey && FIREBASE_CONFIG.apiKey !== 'your-api-key';
  if (!hasConfig) return false;

  try {
    firebase.initializeApp(FIREBASE_CONFIG);
    AUTH.firebaseReady = true;
    return true;
  } catch (e) {
    console.warn('Firebase init failed:', e.message);
    return false;
  }
}

// ─── Show login screen ────────────────────────────────────────────────────────
function showLoginScreen() {
  // Hide the main app
  document.querySelector('.app').style.display = 'none';

  const screen = document.createElement('div');
  screen.id = 'login-screen';
  screen.innerHTML = `
    <div class="login-bg">
      <div class="login-card">
        <div class="login-logo">
          <span class="brand-smart">Smart</span><span class="brand-spend">Spend</span><span class="brand-ai"> AI</span>
        </div>
        <p class="login-tagline">Predictive personal finance, powered by AI</p>

        <div class="login-form">
          <div class="login-field">
            <label>Email</label>
            <input type="email" id="login-email" placeholder="demo@smartspend.ai" autocomplete="email" />
          </div>
          <div class="login-field">
            <label>Password</label>
            <div class="pw-wrap">
              <input type="password" id="login-password" placeholder="••••••••••" autocomplete="current-password" />
              <button class="pw-toggle" onclick="togglePw()" aria-label="Toggle password visibility">
                <i class="ti ti-eye" id="pw-eye"></i>
              </button>
            </div>
          </div>
          <div id="login-error" class="login-error" style="display:none"></div>
          <button class="login-btn" id="login-submit" onclick="handleLogin()">
            Sign in
          </button>
        </div>

        <div class="login-divider"><span>demo credentials</span></div>
        <div class="demo-creds">
          <button class="demo-fill" onclick="fillDemo()">
            <i class="ti ti-wand" style="font-size:13px"></i>
            Fill demo credentials
          </button>
          <div class="cred-hint">demo@smartspend.ai / hackathon2025</div>
        </div>

        <div class="login-footer">
          SmartSpend AI · Business Innovation Hackathon 2025
        </div>
      </div>

      <div class="login-features">
        <div class="feat-item"><i class="ti ti-chart-line"></i><span>Predictive forecasting</span></div>
        <div class="feat-item"><i class="ti ti-shield-check"></i><span>Fraud detection</span></div>
        <div class="feat-item"><i class="ti ti-target"></i><span>Goal tracking</span></div>
        <div class="feat-item"><i class="ti ti-building-bank"></i><span>Real bank data via Plaid</span></div>
      </div>
    </div>`;

  document.body.insertBefore(screen, document.body.firstChild);

  // Auto-focus email
  setTimeout(() => document.getElementById('login-email')?.focus(), 100);

  // Allow Enter key to submit
  document.getElementById('login-password')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') handleLogin();
  });
  document.getElementById('login-email')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') document.getElementById('login-password')?.focus();
  });
}

// ─── Fill demo credentials ────────────────────────────────────────────────────
window.fillDemo = function () {
  document.getElementById('login-email').value    = 'demo@smartspend.ai';
  document.getElementById('login-password').value = 'hackathon2025';
  document.getElementById('login-email').focus();
};

// ─── Toggle password visibility ───────────────────────────────────────────────
window.togglePw = function () {
  const input = document.getElementById('login-password');
  const icon  = document.getElementById('pw-eye');
  if (input.type === 'password') {
    input.type    = 'text';
    icon.className = 'ti ti-eye-off';
  } else {
    input.type    = 'password';
    icon.className = 'ti ti-eye';
  }
};

// ─── Handle login ─────────────────────────────────────────────────────────────
window.handleLogin = async function () {
  const email    = document.getElementById('login-email').value.trim().toLowerCase();
  const password = document.getElementById('login-password').value;
  const btn      = document.getElementById('login-submit');
  const errEl    = document.getElementById('login-error');

  if (!email || !password) {
    showLoginError('Please enter your email and password.');
    return;
  }

  btn.textContent  = 'Signing in…';
  btn.disabled     = true;
  errEl.style.display = 'none';

  // Try Firebase first
  if (AUTH.firebaseReady) {
    try {
      const result = await firebase.auth().signInWithEmailAndPassword(email, password);
      onLoginSuccess({ email: result.user.email, name: result.user.displayName || email.split('@')[0] });
      return;
    } catch (e) {
      // Fall through to demo accounts
    }
  }

  // Try demo accounts
  await new Promise(r => setTimeout(r, 600)); // Simulate network delay
  const match = AUTH.demoAccounts.find(a => a.email === email && a.password === password);
  if (match) {
    onLoginSuccess({ email: match.email, name: match.name });
  } else {
    btn.textContent = 'Sign in';
    btn.disabled    = false;
    showLoginError('Incorrect email or password. Try: demo@smartspend.ai / hackathon2025');
  }
};

function showLoginError(msg) {
  const el = document.getElementById('login-error');
  el.textContent   = msg;
  el.style.display = 'block';
}

// ─── On successful login ──────────────────────────────────────────────────────
function onLoginSuccess(user) {
  AUTH.user = user;
  localStorage.setItem('ss_user', JSON.stringify(user));

  // Animate out login screen
  const screen = document.getElementById('login-screen');
  screen.style.transition = 'opacity .3s ease';
  screen.style.opacity    = '0';
  setTimeout(() => {
    screen.remove();
    document.querySelector('.app').style.display = 'flex';
    // Update username in header
    const el = document.getElementById('header-username');
    if (el) el.textContent = user.name + ' 👋';
    // Update avatar
    const av = document.getElementById('user-avatar');
    if (av) av.textContent = user.name.charAt(0).toUpperCase();
  }, 300);
}

// ─── Logout ───────────────────────────────────────────────────────────────────
window.logout = function () {
  AUTH.user = null;
  localStorage.removeItem('ss_user');
  if (AUTH.firebaseReady) firebase.auth().signOut().catch(() => {});
  document.querySelector('.app').style.display = 'none';
  showLoginScreen();
};

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  initFirebase();

  // Check if already logged in
  const saved = localStorage.getItem('ss_user');
  if (saved) {
    try {
      AUTH.user = JSON.parse(saved);
      const el = document.getElementById('header-username');
      if (el) el.textContent = AUTH.user.name + ' 👋';
      const av = document.getElementById('user-avatar');
      if (av) av.textContent = AUTH.user.name.charAt(0).toUpperCase();
      return; // Skip login screen
    } catch (e) {}
  }

  showLoginScreen();
});
