// ─── SmartSpend AI — Plaid Frontend Integration ───
// Handles the Plaid Link flow, token exchange, and live data loading.
// Requires the backend server running on port 3001: node server/index.js

const PLAID = {
  accessToken:  localStorage.getItem('plaid_access_token') || null,
  connected:    false,
  accounts:     [],
  transactions: [],
  serverBase:   'http://localhost:3001',
};

// ─── Check server is running ──────────────────────────────────────────────────
async function checkServer() {
  try {
    const res = await fetch(`${PLAID.serverBase}/api/health`);
    return res.ok;
  } catch {
    return false;
  }
}

// ─── Launch Plaid Link ────────────────────────────────────────────────────────
async function openPlaidLink() {
  const serverUp = await checkServer();
  if (!serverUp) {
    showPlaidError(
      'Backend server is not running.',
      'Open a terminal in the project folder and run: npm install && npm start'
    );
    return;
  }

  showPlaidLoading('Connecting to Plaid…');

  try {
    // 1. Get a link token from our backend
    const ltRes = await fetch(`${PLAID.serverBase}/api/plaid/create-link-token`, { method: 'POST' });
    const { link_token, error } = await ltRes.json();
    if (error) throw new Error(error);

    hidePlaidLoading();

    // 2. Open Plaid Link UI (loaded via CDN script)
    const handler = Plaid.create({
      token:     link_token,
      onSuccess: async (public_token, metadata) => {
        await handlePlaidSuccess(public_token, metadata);
      },
      onExit: (err) => {
        if (err) console.error('Plaid Link exit error:', err);
      },
      onLoad: () => {},
      onEvent: (eventName) => {
        console.log('Plaid event:', eventName);
      },
    });

    handler.open();
  } catch (err) {
    hidePlaidLoading();
    showPlaidError('Failed to start Plaid Link', err.message);
  }
}

// ─── Handle successful Plaid Link ─────────────────────────────────────────────
async function handlePlaidSuccess(publicToken, metadata) {
  showPlaidLoading('Connecting your account…');

  try {
    // Exchange public token for access token
    const exRes = await fetch(`${PLAID.serverBase}/api/plaid/exchange-token`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ public_token: publicToken }),
    });
    const { access_token, error } = await exRes.json();
    if (error) throw new Error(error);

    PLAID.accessToken = access_token;
    PLAID.connected   = true;
    localStorage.setItem('plaid_access_token', access_token);

    // Load all data
    await loadPlaidData();
  } catch (err) {
    hidePlaidLoading();
    showPlaidError('Connection failed', err.message);
  }
}

// ─── Load all Plaid data ──────────────────────────────────────────────────────
async function loadPlaidData() {
  showPlaidLoading('Loading your bank data…');

  try {
    const [balRes, txnRes] = await Promise.all([
      fetch(`${PLAID.serverBase}/api/plaid/balances`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ access_token: PLAID.accessToken }),
      }),
      fetch(`${PLAID.serverBase}/api/plaid/transactions`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ access_token: PLAID.accessToken }),
      }),
    ]);

    const { accounts }     = await balRes.json();
    const { transactions } = await txnRes.json();

    PLAID.accounts     = accounts     || [];
    PLAID.transactions = transactions || [];
    PLAID.connected    = true;

    hidePlaidLoading();
    applyPlaidDataToApp();
    updatePlaidBadge(true);
    stopSimulation(); // Stop fake data once real data is loaded
  } catch (err) {
    hidePlaidLoading();
    showPlaidError('Failed to load bank data', err.message);
  }
}

// ─── Apply Plaid data to the app ──────────────────────────────────────────────
function applyPlaidDataToApp() {
  if (!PLAID.transactions.length) return;

  // Reset state with real data
  state.spent      = { Housing: 0, Food: 0, Transport: 0, Shopping: 0, Other: 0 };
  state.totalSpent = 0;
  state.txnCount   = 0;

  // Get current month transactions only
  const now        = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const thisMonth  = PLAID.transactions.filter(t => t.date >= monthStart && !t.isCredit);

  thisMonth.forEach(t => {
    state.spent[t.category] = (state.spent[t.category] || 0) + t.amount;
    state.totalSpent += t.amount;
    state.txnCount++;
  });

  // Render real transactions in the feed
  const feed = document.getElementById('txn-feed');
  feed.innerHTML = '';
  PLAID.transactions.slice(0, 12).forEach(t => {
    if (t.isCredit) return;
    const catColors = {
      Housing: '#E1F5EE', Food: '#FAEEDA', Transport: '#E6F1FB',
      Shopping: '#FBEAF0', Other: '#F1EFE8'
    };
    const el = document.createElement('div');
    el.className = 'txn';
    el.innerHTML = `
      <div class="txn-ico" style="background:${catColors[t.category] || '#F1EFE8'}">
        ${t.logo
          ? `<img src="${t.logo}" style="width:22px;height:22px;border-radius:4px;object-fit:contain" onerror="this.style.display='none'">`
          : t.name.charAt(0).toUpperCase()
        }
      </div>
      <div class="txn-info">
        <div class="txn-name">${t.merchant || t.name}</div>
        <div class="txn-cat">${t.category} · ${t.date}</div>
      </div>
      <div class="txn-r">
        <div class="txn-amt" style="color:var(--red)">-$${t.amount.toFixed(2)}</div>
        <div class="txn-dt">real data</div>
        <div class="flag f-ok">plaid</div>
      </div>`;
    feed.appendChild(el);
  });

  // Update balance display
  updateBalanceDisplay();

  // Re-render everything
  renderCats();
  renderMetrics();
  renderGoals();
  updateForecast();

  // Show success banner
  showPlaidConnectedBanner();
}

// ─── Update balance display in header ────────────────────────────────────────
function updateBalanceDisplay() {
  const checking = PLAID.accounts.find(a => a.type === 'depository');
  if (!checking) return;

  const topbar = document.querySelector('.topbar-right');
  const existing = document.getElementById('balance-pill');
  if (existing) existing.remove();

  const pill = document.createElement('div');
  pill.id = 'balance-pill';
  pill.style.cssText = 'display:flex;align-items:center;gap:6px;font-size:12px;background:var(--teal-light);color:var(--teal-dark);padding:6px 14px;border-radius:99px;margin-right:8px';
  pill.innerHTML = `<i class="ti ti-building-bank" style="font-size:14px"></i> $${checking.balance_current?.toLocaleString() || '—'}`;
  topbar.insertBefore(pill, topbar.firstChild);
}

// ─── Stop simulation once real data loads ─────────────────────────────────────
function stopSimulation() {
  if (state.simInterval) {
    clearInterval(state.simInterval);
    state.simInterval = null;
  }

  // Hide speed slider — not needed with real data
  const simCtrl = document.querySelector('.sim-control');
  if (simCtrl) {
    simCtrl.style.display = 'none';
  }

  // Update live pill text
  const pill = document.querySelector('.live-pill');
  if (pill) {
    pill.innerHTML = '<span class="live-dot"></span> Real bank data';
    pill.style.background = 'var(--teal-light)';
    pill.style.color = 'var(--teal-dark)';
  }
}

// ─── Connected banner ─────────────────────────────────────────────────────────
function showPlaidConnectedBanner() {
  const existing = document.getElementById('plaid-banner');
  if (existing) existing.remove();

  const banner = document.createElement('div');
  banner.id = 'plaid-banner';
  banner.style.cssText = `
    background:var(--teal-light);border:0.5px solid var(--teal);
    border-radius:12px;padding:12px 16px;margin-bottom:1rem;
    display:flex;align-items:center;gap:12px;font-size:13px;color:var(--teal-dark)`;
  banner.innerHTML = `
    <i class="ti ti-circle-check" style="font-size:20px;color:var(--teal)"></i>
    <div>
      <div style="font-weight:500">Plaid connected — showing real bank data</div>
      <div style="font-size:12px;opacity:.8">${PLAID.accounts.length} account${PLAID.accounts.length !== 1 ? 's' : ''} · ${PLAID.transactions.length} transactions loaded</div>
    </div>
    <button onclick="disconnectPlaid()" style="margin-left:auto;font-size:11px;padding:5px 10px;border-radius:6px;border:0.5px solid var(--teal);background:none;color:var(--teal-dark);cursor:pointer">Disconnect</button>`;

  const overview = document.getElementById('tab-overview');
  overview.insertBefore(banner, overview.firstChild);
}

// ─── Disconnect Plaid ─────────────────────────────────────────────────────────
window.disconnectPlaid = function () {
  PLAID.accessToken  = null;
  PLAID.connected    = false;
  PLAID.accounts     = [];
  PLAID.transactions = [];
  localStorage.removeItem('plaid_access_token');

  document.getElementById('plaid-banner')?.remove();
  document.getElementById('balance-pill')?.remove();
  updatePlaidBadge(false);

  // Restart simulation
  const simCtrl = document.querySelector('.sim-control');
  if (simCtrl) simCtrl.style.display = '';
  const pill = document.querySelector('.live-pill');
  if (pill) pill.innerHTML = '<span class="live-dot"></span> Live demo';

  // Reset state
  state.spent      = { Housing: 0, Food: 0, Transport: 0, Shopping: 0, Other: 0 };
  state.totalSpent = 0;
  state.txnCount   = 0;
  document.getElementById('txn-feed').innerHTML = '<p class="empty-state">Waiting for transactions…</p>';

  restartSim();
};

// ─── Update sidebar Plaid badge ───────────────────────────────────────────────
function updatePlaidBadge(connected) {
  const btn = document.getElementById('plaid-connect-btn');
  if (!btn) return;
  if (connected) {
    btn.innerHTML = '<i class="ti ti-building-bank" style="font-size:14px"></i> Plaid connected';
    btn.style.color      = 'var(--teal-dark)';
    btn.style.background = 'var(--teal-light)';
    btn.style.border     = '0.5px solid var(--teal)';
  } else {
    btn.innerHTML = '<i class="ti ti-building-bank" style="font-size:14px"></i> Connect bank (Plaid)';
    btn.style.color      = '';
    btn.style.background = '';
    btn.style.border     = '';
  }
}

// ─── Loading / error UI ───────────────────────────────────────────────────────
function showPlaidLoading(msg) {
  const existing = document.getElementById('plaid-loading');
  if (existing) { existing.querySelector('span').textContent = msg; return; }

  const el = document.createElement('div');
  el.id = 'plaid-loading';
  el.style.cssText = `
    position:fixed;bottom:24px;right:24px;z-index:999;
    background:var(--surface);border:0.5px solid var(--border);
    border-radius:12px;padding:12px 18px;font-size:13px;
    color:var(--text);display:flex;align-items:center;gap:10px`;
  el.innerHTML = `<span class="ai-spin"></span><span>${msg}</span>`;
  document.body.appendChild(el);
}

function hidePlaidLoading() {
  document.getElementById('plaid-loading')?.remove();
}

function showPlaidError(title, detail) {
  hidePlaidLoading();
  const el = document.createElement('div');
  el.style.cssText = `
    position:fixed;bottom:24px;right:24px;z-index:999;
    background:var(--red-light);border:0.5px solid var(--red);
    border-radius:12px;padding:14px 18px;font-size:13px;
    color:var(--red-dark);max-width:340px`;
  el.innerHTML = `
    <div style="font-weight:500;margin-bottom:4px">${title}</div>
    <div style="font-size:12px;opacity:.8">${detail}</div>
    <button onclick="this.parentElement.remove()" style="margin-top:8px;font-size:11px;padding:4px 10px;border-radius:6px;border:0.5px solid var(--red);background:none;color:var(--red-dark);cursor:pointer">Dismiss</button>`;
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 8000);
}

// ─── Auto-reconnect if token stored ──────────────────────────────────────────
window.addEventListener('DOMContentLoaded', async () => {
  if (PLAID.accessToken) {
    const serverUp = await checkServer();
    if (serverUp) {
      console.log('Plaid: reconnecting with stored token…');
      await loadPlaidData();
    }
  }
});

// Expose for use in HTML
window.openPlaidLink = openPlaidLink;
