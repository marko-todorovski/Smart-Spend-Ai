// ─── SmartSpend AI — Email Notifications via EmailJS ───
// Sends real email alerts when anomalies are detected.
// Setup: https://www.emailjs.com (free — 200 emails/month)
//
// HOW TO SET UP (5 minutes):
// 1. Sign up at emailjs.com
// 2. Add an Email Service (Gmail recommended)
// 3. Create an Email Template with these variables:
//    {{to_email}}, {{alert_type}}, {{alert_title}}, {{alert_desc}},
//    {{merchant}}, {{amount}}, {{timestamp}}, {{user_name}}
// 4. Copy your Public Key, Service ID, and Template ID below

const EMAILJS_CONFIG = {
  publicKey:  localStorage.getItem('ss_emailjs_key')      || '',
  serviceId:  localStorage.getItem('ss_emailjs_service')  || '',
  templateId: localStorage.getItem('ss_emailjs_template') || '',
  toEmail:    localStorage.getItem('ss_alert_email')      || '',
  enabled:    false,
};

// Track recent emails to avoid spam (max 1 per merchant per 5 minutes)
const recentAlerts = new Map();

// ─── Send alert email ─────────────────────────────────────────────────────────
async function sendAlertEmail(type, title, desc, extra = {}) {
  if (!EMAILJS_CONFIG.enabled) return;
  if (!EMAILJS_CONFIG.toEmail) return;

  // Debounce: skip if same title sent in last 5 min
  const key = title;
  const now  = Date.now();
  if (recentAlerts.has(key) && now - recentAlerts.get(key) < 5 * 60 * 1000) return;
  recentAlerts.set(key, now);

  const params = {
    to_email:   EMAILJS_CONFIG.toEmail,
    user_name:  AUTH?.user?.name || 'SmartSpend User',
    alert_type: type === 'bad' ? '🚨 Fraud Alert' : type === 'warn' ? '⚠️ Spending Warning' : 'ℹ️ Budget Notice',
    alert_title: title,
    alert_desc:  desc,
    merchant:    extra.merchant || '—',
    amount:      extra.amount ? '$' + extra.amount : '—',
    timestamp:   new Date().toLocaleString(),
    app_name:    'SmartSpend AI',
  };

  try {
    if (typeof emailjs === 'undefined') {
      console.warn('EmailJS not loaded');
      return;
    }
    await emailjs.send(EMAILJS_CONFIG.serviceId, EMAILJS_CONFIG.templateId, params);
    showEmailSentToast(title);
    console.log('Alert email sent:', title);
  } catch (err) {
    console.error('EmailJS send failed:', err);
  }
}

// ─── Toast notification (shows in-app when email is sent) ────────────────────
function showEmailSentToast(title) {
  const toast = document.createElement('div');
  toast.style.cssText = `
    position:fixed;bottom:80px;right:24px;z-index:9999;
    background:var(--surface);border:0.5px solid var(--teal);
    border-radius:10px;padding:10px 14px;font-size:12px;
    color:var(--teal-dark);display:flex;align-items:center;gap:8px;
    max-width:280px;animation:slideIn .3s ease`;
  toast.innerHTML = `
    <i class="ti ti-mail-forward" style="font-size:16px;color:var(--teal)"></i>
    <div><div style="font-weight:500">Alert email sent</div><div style="opacity:.8">${title}</div></div>`;
  document.body.appendChild(toast);
  setTimeout(() => { toast.style.opacity = '0'; toast.style.transition = 'opacity .3s'; }, 3500);
  setTimeout(() => toast.remove(), 4000);
}

// ─── Settings modal ───────────────────────────────────────────────────────────
window.openNotifSettings = function () {
  const existing = document.getElementById('notif-modal');
  if (existing) { existing.remove(); return; }

  const modal = document.createElement('div');
  modal.id = 'notif-modal';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,.5);
    display:flex;align-items:center;justify-content:center;z-index:1000`;
  modal.innerHTML = `
    <div style="background:var(--surface);border-radius:16px;padding:28px 32px;width:440px;max-width:92vw;border:0.5px solid var(--border)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:18px">
        <div style="font-size:16px;font-weight:600">Email alert settings</div>
        <button onclick="document.getElementById('notif-modal').remove()" style="background:none;border:none;cursor:pointer;font-size:18px;color:var(--text-2)">×</button>
      </div>

      <div style="font-size:12px;color:var(--text-2);margin-bottom:16px;line-height:1.6">
        Get real email alerts when fraud or spending anomalies are detected.
        Uses <a href="https://www.emailjs.com" target="_blank" style="color:var(--teal)">EmailJS</a> — free, no backend needed (200 emails/month).
      </div>

      <div style="display:flex;flex-direction:column;gap:10px">
        <div>
          <div style="font-size:12px;color:var(--text-3);margin-bottom:4px">Alert email address</div>
          <input type="email" id="notif-email" placeholder="you@gmail.com" value="${EMAILJS_CONFIG.toEmail}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:0.5px solid var(--border-2);background:var(--surface-2);color:var(--text);font-size:13px" />
        </div>
        <div>
          <div style="font-size:12px;color:var(--text-3);margin-bottom:4px">EmailJS Public Key</div>
          <input type="text" id="notif-pubkey" placeholder="user_xxxxxxxxxxxxxx" value="${EMAILJS_CONFIG.publicKey}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:0.5px solid var(--border-2);background:var(--surface-2);color:var(--text);font-size:13px" />
        </div>
        <div>
          <div style="font-size:12px;color:var(--text-3);margin-bottom:4px">Service ID</div>
          <input type="text" id="notif-service" placeholder="service_xxxxxxx" value="${EMAILJS_CONFIG.serviceId}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:0.5px solid var(--border-2);background:var(--surface-2);color:var(--text);font-size:13px" />
        </div>
        <div>
          <div style="font-size:12px;color:var(--text-3);margin-bottom:4px">Template ID</div>
          <input type="text" id="notif-template" placeholder="template_xxxxxxx" value="${EMAILJS_CONFIG.templateId}"
            style="width:100%;padding:8px 10px;border-radius:8px;border:0.5px solid var(--border-2);background:var(--surface-2);color:var(--text);font-size:13px" />
        </div>
      </div>

      <div style="margin-top:14px;padding:10px 12px;background:var(--blue-light);border-radius:8px;font-size:11px;color:var(--blue-dark);line-height:1.6">
        <strong>Quick setup:</strong> Sign up at emailjs.com → Add Gmail service → Create template with variables: {{to_email}}, {{alert_title}}, {{alert_desc}}, {{merchant}}, {{amount}}, {{timestamp}}, {{user_name}}
      </div>

      <div style="display:flex;gap:8px;margin-top:16px">
        <button onclick="saveNotifSettings()" style="flex:1;padding:10px;border-radius:8px;border:none;background:var(--teal);color:#fff;font-size:13px;font-weight:500;cursor:pointer">Save &amp; enable</button>
        <button onclick="testEmail()" style="padding:10px 14px;border-radius:8px;border:0.5px solid var(--border-2);background:none;font-size:13px;cursor:pointer;color:var(--text-2)">Send test</button>
      </div>
      <div id="notif-status" style="margin-top:8px;font-size:12px;text-align:center"></div>
    </div>`;
  document.body.appendChild(modal);
};

window.saveNotifSettings = function () {
  const email    = document.getElementById('notif-email').value.trim();
  const pubkey   = document.getElementById('notif-pubkey').value.trim();
  const service  = document.getElementById('notif-service').value.trim();
  const template = document.getElementById('notif-template').value.trim();

  EMAILJS_CONFIG.toEmail    = email;
  EMAILJS_CONFIG.publicKey  = pubkey;
  EMAILJS_CONFIG.serviceId  = service;
  EMAILJS_CONFIG.templateId = template;
  EMAILJS_CONFIG.enabled    = !!(email && pubkey && service && template);

  localStorage.setItem('ss_alert_email',       email);
  localStorage.setItem('ss_emailjs_key',        pubkey);
  localStorage.setItem('ss_emailjs_service',    service);
  localStorage.setItem('ss_emailjs_template',   template);

  if (EMAILJS_CONFIG.enabled && typeof emailjs !== 'undefined') {
    emailjs.init({ publicKey: pubkey });
  }

  updateNotifBadge();

  const status = document.getElementById('notif-status');
  if (EMAILJS_CONFIG.enabled) {
    status.textContent = '✓ Email alerts enabled';
    status.style.color = 'var(--teal)';
    setTimeout(() => document.getElementById('notif-modal')?.remove(), 1200);
  } else {
    status.textContent = 'Fill all fields to enable alerts';
    status.style.color = 'var(--amber)';
  }
};

window.testEmail = async function () {
  const status = document.getElementById('notif-status');
  status.textContent = 'Sending test…';
  status.style.color = 'var(--text-2)';
  window.saveNotifSettings();
  await sendAlertEmail('bad', 'Test alert from SmartSpend AI', 'This is a test email to confirm your alerts are working correctly.', { merchant: 'Test Merchant', amount: '99.99' });
  status.textContent = 'Test sent! Check your inbox.';
  status.style.color = 'var(--teal)';
};

function updateNotifBadge() {
  const btn = document.getElementById('notif-btn');
  if (!btn) return;
  if (EMAILJS_CONFIG.enabled) {
    btn.style.color      = 'var(--teal-dark)';
    btn.style.background = 'var(--teal-light)';
    btn.title = 'Email alerts: ON';
  } else {
    btn.style.color      = '';
    btn.style.background = '';
    btn.title = 'Email alerts: OFF — click to configure';
  }
}

// ─── Hook into addAlert in app.js ─────────────────────────────────────────────
// This is called by app.js whenever a new alert fires
window.onNewAlert = function (type, title, desc, extra) {
  if (type === 'bad' || type === 'warn') {
    sendAlertEmail(type, title, desc, extra);
  }
};

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Re-init EmailJS if keys are already saved
  if (EMAILJS_CONFIG.publicKey && typeof emailjs !== 'undefined') {
    emailjs.init({ publicKey: EMAILJS_CONFIG.publicKey });
    EMAILJS_CONFIG.enabled = !!(EMAILJS_CONFIG.toEmail && EMAILJS_CONFIG.serviceId && EMAILJS_CONFIG.templateId);
  }
  setTimeout(updateNotifBadge, 500);

  // Add slideIn animation CSS
  const style = document.createElement('style');
  style.textContent = `@keyframes slideIn{from{opacity:0;transform:translateX(20px)}to{opacity:1;transform:none}}`;
  document.head.appendChild(style);
});
