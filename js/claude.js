// ─── SmartSpend AI — Real Claude API Integration ───
// Replaces all rule-based fake AI with genuine Claude intelligence.
// Set your API key on the settings screen when the app loads.

const CLAUDE = {
  apiKey: localStorage.getItem('smartspend_api_key') || '',
  model:  'claude-sonnet-4-20250514',
  busy:   { forecast: false, anomaly: false, subs: false },
};

// ─── Core API call ────────────────────────────────────────────────────────────
async function callClaude(systemPrompt, userMessage, maxTokens = 600) {
  if (!CLAUDE.apiKey) {
    showApiKeyModal();
    throw new Error('No API key set.');
  }

  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type':         'application/json',
      'x-api-key':            CLAUDE.apiKey,
      'anthropic-version':    '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model:      CLAUDE.model,
      max_tokens: maxTokens,
      system:     systemPrompt,
      messages:   [{ role: 'user', content: userMessage }],
    }),
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err?.error?.message || `API error ${res.status}`);
  }

  const data = await res.json();
  return data.content?.[0]?.text || '';
}

// ─── 1. ANOMALY DETECTION ─────────────────────────────────────────────────────
// Called for every new transaction. Claude decides if it's suspicious or unusual.
async function claudeAnalyseTransaction(txn, spendHistory) {
  if (CLAUDE.busy.anomaly) return null; // debounce
  CLAUDE.busy.anomaly = true;

  const system = `You are a financial anomaly detection engine for SmartSpend AI.
Analyse a single transaction and return ONLY valid JSON — no markdown, no explanation.
Return exactly: {"flag":"ok"|"warn"|"bad", "label":"normal"|"above avg"|"suspicious"|"duplicate"|"unusual merchant", "reason":"one short sentence"}`;

  const user = `Transaction: ${JSON.stringify(txn)}
Recent spending history (last 10 txns): ${JSON.stringify(spendHistory)}
Monthly category averages: Food $420, Transport $280, Shopping $320, Other $160, Housing $1200`;

  try {
    const raw  = await callClaude(system, user, 120);
    const json = JSON.parse(raw.replace(/```json|```/g, '').trim());
    CLAUDE.busy.anomaly = false;
    return json;
  } catch (e) {
    CLAUDE.busy.anomaly = false;
    return null;
  }
}

// ─── 2. EXPENSE FORECAST ─────────────────────────────────────────────────────
// Called after every 5th transaction. Claude predicts next 5 months of spending.
async function claudeForecastSpending(currentMonthSpent, spentByCategory, txnCount) {
  if (CLAUDE.busy.forecast) return null;
  CLAUDE.busy.forecast = true;

  showForecastLoading(true);

  const system = `You are a predictive financial forecasting engine for SmartSpend AI.
Analyse current spending and return ONLY valid JSON — no markdown, no explanation.
Return exactly:
{
  "predicted": [number, number, number, number, number],
  "insight_pace": "one sentence about current spending pace",
  "insight_risk": "one sentence about the biggest risk month",
  "insight_tip":  "one actionable saving tip"
}
The 5 predicted values are monthly spend forecasts for Jun, Jul, Aug, Sep, Oct.`;

  const user = `Current month (May) spent so far: $${currentMonthSpent}
Transactions this month: ${txnCount}
Spending breakdown: ${JSON.stringify(spentByCategory)}
Historical monthly totals: Jan $2800, Feb $2950, Mar $2700, Apr $3100
Monthly budget: $3200`;

  try {
    const raw  = await callClaude(system, user, 200);
    const json = JSON.parse(raw.replace(/```json|```/g, '').trim());
    CLAUDE.busy.forecast = false;
    showForecastLoading(false);
    return json;
  } catch (e) {
    CLAUDE.busy.forecast = false;
    showForecastLoading(false);
    return null;
  }
}

// ─── 3. SUBSCRIPTION SCORING ─────────────────────────────────────────────────
// Called once on load. Claude scores every subscription for cancellation.
async function claudeScoreSubscriptions(subs) {
  if (CLAUDE.busy.subs) return null;
  CLAUDE.busy.subs = true;

  showSubsLoading(true);

  const system = `You are a subscription optimisation engine for SmartSpend AI.
Analyse a list of subscriptions and return ONLY valid JSON — no markdown, no explanation.
Return an array where each item matches the input id:
[{"id": number, "score": 0-100, "label": "cancel"|"keep", "reason": "one short sentence"}]
Score 0 = definitely keep. Score 100 = definitely cancel.
Consider: last used date, price, duplicate services, category overlap.`;

  const user = JSON.stringify(subs.map(s => ({
    id:       s.id,
    name:     s.name,
    category: s.cat,
    price:    s.price,
    lastUsed: s.lastUsed,
    tags:     s.tags,
  })));

  try {
    const raw  = await callClaude(system, user, 500);
    const json = JSON.parse(raw.replace(/```json|```/g, '').trim());
    CLAUDE.busy.subs = false;
    showSubsLoading(false);
    return json;
  } catch (e) {
    CLAUDE.busy.subs = false;
    showSubsLoading(false);
    return null;
  }
}

// ─── 4. RISK SCORE ────────────────────────────────────────────────────────────
// Called periodically. Claude computes an intelligent risk score 1–10.
async function claudeComputeRisk(totalSpent, alerts, spentByCategory) {
  const system = `You are a financial risk assessment engine for SmartSpend AI.
Return ONLY valid JSON: {"score": 1-10, "label": "low"|"moderate"|"high", "reason": "one sentence"}
1 = no risk, 10 = critical financial risk.`;

  const user = `Total spent this month: $${totalSpent} of $3200 budget
Active alerts: ${alerts.length} (${alerts.filter(a=>a.type==='bad').length} suspicious, ${alerts.filter(a=>a.type==='warn').length} warnings)
Category breakdown: ${JSON.stringify(spentByCategory)}`;

  try {
    const raw  = await callClaude(system, user, 100);
    return JSON.parse(raw.replace(/```json|```/g, '').trim());
  } catch (e) {
    return null;
  }
}

// ─── UI helpers ───────────────────────────────────────────────────────────────
function showForecastLoading(on) {
  const el = document.getElementById('ai-insights');
  if (!el) return;
  if (on) {
    el.innerHTML = `<div class="insight-item info" style="display:flex;align-items:center;gap:8px">
      <span class="ai-spin"></span> Claude is analysing your spending patterns…
    </div>`;
  }
}

function showSubsLoading(on) {
  const el = document.getElementById('sub-list');
  if (!el) return;
  if (on) {
    el.innerHTML = `<div style="padding:16px;font-size:13px;color:var(--text-2);display:flex;align-items:center;gap:8px">
      <span class="ai-spin"></span> Claude is scoring your subscriptions…
    </div>`;
  }
}

// ─── API Key Modal ────────────────────────────────────────────────────────────
function showApiKeyModal() {
  if (document.getElementById('api-modal')) return;

  const modal = document.createElement('div');
  modal.id = 'api-modal';
  modal.style.cssText = `
    position:fixed;inset:0;background:rgba(0,0,0,.5);
    display:flex;align-items:center;justify-content:center;z-index:1000;`;

  modal.innerHTML = `
    <div style="background:var(--surface);border-radius:16px;padding:28px 32px;width:420px;max-width:90vw;border:0.5px solid var(--border)">
      <div style="font-size:18px;font-weight:600;margin-bottom:6px">Connect Claude AI</div>
      <div style="font-size:13px;color:var(--text-2);margin-bottom:20px;line-height:1.6">
        Enter your Anthropic API key to enable real AI-powered anomaly detection,
        expense forecasting, and subscription scoring.
      </div>
      <div style="font-size:12px;color:var(--text-3);margin-bottom:6px">API Key</div>
      <input id="api-key-input" type="password" placeholder="sk-ant-api03-..."
        style="width:100%;margin-bottom:8px;font-family:var(--font-mono,monospace);font-size:13px" />
      <div style="font-size:11px;color:var(--text-3);margin-bottom:20px">
        Get your key at <a href="https://console.anthropic.com" target="_blank" style="color:var(--teal)">console.anthropic.com</a>.
        Your key is stored only in your browser's localStorage — never sent anywhere except Anthropic.
      </div>
      <div style="display:flex;gap:8px">
        <button id="api-key-save" style="flex:1;padding:10px;border-radius:8px;border:none;background:var(--teal);color:#fff;font-size:13px;font-weight:500;cursor:pointer">
          Connect
        </button>
        <button id="api-key-cancel" style="padding:10px 16px;border-radius:8px;border:0.5px solid var(--border-2);background:none;font-size:13px;cursor:pointer;color:var(--text-2)">
          Use demo mode
        </button>
      </div>
      <div id="api-key-error" style="margin-top:10px;font-size:12px;color:var(--red);display:none"></div>
    </div>`;

  document.body.appendChild(modal);

  document.getElementById('api-key-save').addEventListener('click', async () => {
    const key = document.getElementById('api-key-input').value.trim();
    if (!key.startsWith('sk-ant-')) {
      document.getElementById('api-key-error').textContent = 'Key should start with sk-ant-…';
      document.getElementById('api-key-error').style.display = 'block';
      return;
    }
    CLAUDE.apiKey = key;
    localStorage.setItem('smartspend_api_key', key);
    modal.remove();
    // Trigger initial AI scoring of subscriptions
    await runInitialAI();
  });

  document.getElementById('api-key-cancel').addEventListener('click', () => {
    modal.remove();
  });
}

// ─── Run initial AI on page load ──────────────────────────────────────────────
async function runInitialAI() {
  if (!CLAUDE.apiKey) return;

  // Score all subscriptions with real Claude
  const scores = await claudeScoreSubscriptions(SUBS);
  if (scores && Array.isArray(scores)) {
    scores.forEach(s => {
      const sub = SUBS.find(x => x.id === s.id);
      if (sub) {
        sub.aiScore  = s.score;
        sub.aiLabel  = s.label;
        sub.reason   = s.reason;
      }
    });
    if (typeof renderSubs === 'function') renderSubs();
  }
}

// ─── Hook into app.js functions ───────────────────────────────────────────────
// These override app.js behaviour when API key is present.

// Override addTxn to use Claude for anomaly detection
const _origAddTxn = window._addTxnHook;
window.claudeAnalyseTxnHook = async function (t, amt, txnHistory) {
  if (!CLAUDE.apiKey) return null;
  const result = await claudeAnalyseTransaction(
    { merchant: t.name, category: t.cat, amount: amt, time: new Date().toISOString() },
    txnHistory.slice(-10)
  );
  return result;
};

// Override forecast update to use Claude every 5 transactions
window.claudeForecastHook = async function (totalSpent, spentByCategory, txnCount) {
  if (!CLAUDE.apiKey) return null;
  if (txnCount % 5 !== 0) return null; // only every 5 txns
  const result = await claudeForecastSpending(totalSpent, spentByCategory, txnCount);
  if (!result) return null;

  // Update predicted values in state
  if (Array.isArray(result.predicted) && result.predicted.length === 5) {
    for (let i = 0; i < 5; i++) state.predicted[5 + i] = result.predicted[i];
    if (state.fcChart) {
      state.fcChart.data.datasets[1].data = [...state.predicted];
      state.fcChart.update('none');
    }
  }

  // Update insight cards
  document.getElementById('ai-insights').innerHTML = `
    <div class="insight-item info"><strong>Current pace:</strong> ${result.insight_pace}</div>
    <div class="insight-item warn"><strong>Forecast risk:</strong> ${result.insight_risk}</div>
    <div class="insight-item ok"><strong>AI tip:</strong> ${result.insight_tip}</div>`;

  return result;
};

// Override risk score to use Claude every 8 transactions
window.claudeRiskHook = async function (totalSpent, alerts, spentByCategory, txnCount) {
  if (!CLAUDE.apiKey) return null;
  if (txnCount % 8 !== 0) return null;
  const result = await claudeComputeRisk(totalSpent, alerts, spentByCategory);
  if (!result) return null;

  document.getElementById('m-risk').textContent    = result.score.toFixed(1);
  const riskEl = document.getElementById('m-risk-s');
  riskEl.textContent  = result.label;
  riskEl.style.color  = result.label === 'low' ? '#1D9E75' : result.label === 'moderate' ? '#BA7517' : '#A32D2D';
  return result;
};

// ─── Settings button (gear icon in sidebar footer) ────────────────────────────
window.openApiSettings = function () { showApiKeyModal(); };

// ─── Init ─────────────────────────────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  // Add AI spinner CSS
  const style = document.createElement('style');
  style.textContent = `
    .ai-spin {
      width: 14px; height: 14px; border-radius: 50%;
      border: 2px solid var(--teal-light);
      border-top-color: var(--teal);
      animation: spin .7s linear infinite;
      display: inline-block; flex-shrink: 0;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    #api-key-input { padding: 9px 12px; border-radius: 8px; border: 0.5px solid var(--border-2); background: var(--surface-2); color: var(--text); }
  `;
  document.head.appendChild(style);

  // Show modal on first load if no key stored
  if (!CLAUDE.apiKey) {
    setTimeout(showApiKeyModal, 800);
  } else {
    // Key already saved — run AI scoring silently
    setTimeout(runInitialAI, 1000);
  }
});
