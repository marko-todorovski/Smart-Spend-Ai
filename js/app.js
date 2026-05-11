// ─── SmartSpend AI — Application Logic ───

const state = {
  spent:      { Housing: 0, Food: 0, Transport: 0, Shopping: 0, Other: 0 },
  totalSpent: 0,
  savedAmt:   640,
  txnCount:   0,
  alerts:     [],
  goalSaved:  GOALS.map(g => g.saved),
  predicted:  [null,null,null,null,null, 2900,3050,2800,3200,3100],
  cancelled:  new Set(),
  subFilter:  'all',
  simInterval: null,
  speed:      2,
  fcChart:    null,
};

// ─── Utilities ───────────────────────────────
function rand(a, b) { return Math.round(a + Math.random() * (b - a)); }
function fmt(n)     { return '$' + Math.round(n).toLocaleString(); }
function now()      {
  const d = new Date();
  return d.getHours() + ':' + String(d.getMinutes()).padStart(2, '0');
}

// ─── Tab navigation ──────────────────────────
document.querySelectorAll('.nav-item').forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + tab).classList.add('active');
  });
});

// ─── Speed slider ─────────────────────────────
document.getElementById('speed-slider').addEventListener('input', function () {
  state.speed = +this.value;
  document.getElementById('speed-label').textContent = SPEEDS[state.speed];
  restartSim();
});

// ─── Simulation ──────────────────────────────
function restartSim() {
  if (state.simInterval) clearInterval(state.simInterval);
  state.simInterval = setInterval(addTxn, DELAYS[state.speed]);
}

function addTxn() {
  const t      = TXN_POOL[rand(0, TXN_POOL.length - 1)];
  const amt    = rand(t.range[0], t.range[1]);
  const isSusp = t.suspicious && Math.random() < 0.3;
  const isHigh = amt > t.range[0] * 2.2;

  state.spent[t.cat]  = (state.spent[t.cat] || 0) + amt;
  state.totalSpent   += amt;
  state.txnCount++;
  state.savedAmt     += rand(10, 40);

  // Alerts
  if (isSusp) {
    addAlert('bad', 'Suspicious transaction', `$${amt} from "${t.name}" flagged — unusual pattern detected.`);
  } else if (isHigh) {
    addAlert('warn', t.cat + ' spending spike', `${t.name}: $${amt} is ${Math.round(amt / t.range[0] * 100 - 100)}% above your average.`);
  }
  if (state.totalSpent > 2900 && !state.alerts.find(a => a.type === 'info')) {
    addAlert('info', 'Approaching budget limit', `You've spent ${fmt(state.totalSpent)} — ${Math.round(state.totalSpent / 3200 * 100)}% of your $3,200 monthly budget.`);
  }

  // ── Real Claude anomaly detection (overrides rule-based flags if API key set) ──
  if (window.claudeAnalyseTxnHook) {
    const history = Array.from(document.querySelectorAll('.txn-name')).slice(0,10).map(el => el.textContent);
    claudeAnalyseTxnHook({ name: t.name, cat: t.cat }, amt, history).then(result => {
      if (!result) return;
      const el = document.querySelector('#txn-feed .txn:first-child .flag');
      if (el) {
        el.textContent = result.label;
        el.className   = 'flag ' + (result.flag === 'bad' ? 'f-bad' : result.flag === 'warn' ? 'f-warn' : 'f-ok');
      }
      if (result.flag === 'bad')       addAlert('bad',  'AI: Suspicious transaction', result.reason + ' ($' + amt + ' at ' + t.name + ')');
      else if (result.flag === 'warn') addAlert('warn', 'AI: Spending anomaly',       result.reason + ' ($' + amt + ' at ' + t.name + ')');
    });
  }

  // ── Real Claude forecast + risk (every 5 and 8 transactions) ──
  if (window.claudeForecastHook) claudeForecastHook(state.totalSpent, state.spent, state.txnCount);
  if (window.claudeRiskHook)     claudeRiskHook(state.totalSpent, state.alerts, state.spent, state.txnCount);

  renderTxn(t, amt, isSusp, isHigh);
  renderCats();
  renderMetrics();
  renderGoals();
  updateForecast();
}

// ─── Render transaction ───────────────────────
function renderTxn(t, amt, isSusp, isHigh) {
  const feed     = document.getElementById('txn-feed');
  const empty    = feed.querySelector('.empty-state');
  if (empty) empty.remove();

  const flagCls  = isSusp ? 'f-bad' : isHigh ? 'f-warn' : 'f-ok';
  const flagText = isSusp ? 'suspicious' : isHigh ? 'above avg' : 'normal';

  const el = document.createElement('div');
  el.className = 'txn';
  el.innerHTML = `
    <div class="txn-ico" style="background:${t.bg}">${t.emoji}</div>
    <div class="txn-info">
      <div class="txn-name">${t.name}</div>
      <div class="txn-cat">${t.cat}</div>
    </div>
    <div class="txn-r">
      <div class="txn-amt">-$${amt}</div>
      <div class="txn-dt">${now()}</div>
      <div class="flag ${flagCls}">${flagText}</div>
    </div>`;
  feed.insertBefore(el, feed.firstChild);
  if (feed.children.length > 8) feed.removeChild(feed.lastChild);
}

window.clearTxns = function () {
  document.getElementById('txn-feed').innerHTML = '<p class="empty-state">Waiting for transactions…</p>';
};

// ─── Render categories ────────────────────────
function renderCats() {
  const total = Math.max(1, state.totalSpent);
  document.getElementById('spend-cats').innerHTML = CATS.map(c => {
    const amt  = state.spent[c.name] || 0;
    const pct  = Math.min(100, Math.round(amt / c.budget * 100));
    const disp = Math.round(amt / total * 100);
    return `<div class="sr">
      <span class="sl">${c.name}</span>
      <div class="st"><div class="sf" style="width:${pct}%;background:${c.color}"></div></div>
      <span class="sa">${fmt(amt)}</span>
      <span class="sp" style="color:${c.color}">${disp}%</span>
    </div>`;
  }).join('');
}

// ─── Render metrics ───────────────────────────
function renderMetrics() {
  const pct  = Math.round(state.totalSpent / 3200 * 100);
  const diff = pct - 60;
  const riskEl = document.getElementById('m-risk-s');
  const risk = Math.min(10, +(1 + state.alerts.length * 1.2 + (state.totalSpent > 2800 ? 1.5 : 0)).toFixed(1));

  document.getElementById('m-spent').textContent   = fmt(state.totalSpent);
  document.getElementById('m-spent-s').textContent = (diff > 0 ? '+' : '') + diff + '% vs avg';
  document.getElementById('m-spent-s').style.color = diff > 15 ? '#A32D2D' : diff > 0 ? '#BA7517' : '#1D9E75';
  document.getElementById('m-saved').textContent   = fmt(state.savedAmt);
  document.getElementById('m-txns').textContent    = state.txnCount;
  document.getElementById('m-risk').textContent    = risk.toFixed(1);

  if (risk < 4)       { riskEl.textContent = 'low';      riskEl.style.color = '#1D9E75'; }
  else if (risk < 7)  { riskEl.textContent = 'moderate'; riskEl.style.color = '#BA7517'; }
  else                { riskEl.textContent = 'high';     riskEl.style.color = '#A32D2D'; }
}

// ─── Alerts ──────────────────────────────────
let alertIdSeq = 0;
function addAlert(type, title, desc) {
  alertIdSeq++;
  state.alerts.push({ id: alertIdSeq, type, title, desc });

  // Update nav badge
  const badge = document.getElementById('nav-alert-count');
  badge.textContent = state.alerts.length;
  badge.classList.add('visible');

  const feed  = document.getElementById('alert-feed');
  const empty = feed.querySelector('.empty-state');
  if (empty) empty.remove();

  const iconChar = type === 'bad' ? '!' : type === 'warn' ? '▲' : 'i';
  const el = document.createElement('div');
  el.className = `al ${type === 'bad' ? 'bad' : type === 'warn' ? 'warn' : 'info'}`;
  el.innerHTML = `
    <div class="al-hd">
      <div class="al-icon ${type === 'bad' ? 'bad' : type === 'warn' ? 'warn' : 'info'}">${iconChar}</div>
      <div class="al-title">${title}</div>
    </div>
    <div class="al-desc">${desc}</div>`;
  feed.insertBefore(el, feed.firstChild);

  // Fire email notification if configured
  if (window.onNewAlert) window.onNewAlert(type, title, desc, {});
}

// ─── Goals ───────────────────────────────────
function renderGoals() {
  document.getElementById('goals-grid').innerHTML = GOALS.map((g, i) => {
    const sv  = state.goalSaved[i];
    const pct = Math.min(100, Math.round(sv / g.target * 100));
    return `<div class="gc">
      <div class="gc-hd">
        <span class="gc-name">${g.emoji} ${g.name}</span>
        <span class="gc-pct" style="color:${g.pctColor}">${pct}%</span>
      </div>
      <div class="gt"><div class="gf" style="width:${pct}%;background:${g.color}"></div></div>
      <div class="gs"><span>${fmt(sv)} / ${fmt(g.target)}</span><span>ETA: ${g.eta}</span></div>
    </div>`;
  }).join('');
}

// ─── Forecast chart ───────────────────────────
function initChart() {
  const isDark = matchMedia('(prefers-color-scheme: dark)').matches;
  const gc     = isDark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.06)';
  const tc     = '#888780';

  state.fcChart = new Chart(document.getElementById('fcChart'), {
    type: 'line',
    data: {
      labels: HIST_LABELS,
      datasets: [
        {
          label: 'Actual',
          data: [...HIST_ACTUAL],
          borderColor: '#1D9E75', backgroundColor: 'rgba(29,158,117,.08)',
          borderWidth: 2, pointRadius: 4, pointBackgroundColor: '#1D9E75',
          tension: .4, fill: true,
        },
        {
          label: 'Predicted',
          data: [...state.predicted],
          borderColor: '#378ADD', backgroundColor: 'rgba(55,138,221,.05)',
          borderWidth: 2, borderDash: [5, 4], pointRadius: 4, pointBackgroundColor: '#378ADD',
          tension: .4, fill: true,
        },
        {
          label: 'Budget',
          data: Array(10).fill(3200),
          borderColor: '#D4537E', borderWidth: 1.5, borderDash: [3, 3],
          pointRadius: 0, fill: false,
        },
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { mode: 'index', intersect: false } },
      scales: {
        x: { grid: { color: gc }, ticks: { color: tc, font: { size: 11 } } },
        y: {
          min: 2200, max: 3600,
          grid: { color: gc },
          ticks: { color: tc, font: { size: 11 }, callback: v => '$' + v.toLocaleString() },
        },
      },
    },
  });
}

function updateForecast() {
  state.predicted[5] = Math.round(2900 + (state.totalSpent - 2847) * 0.6);

  if (state.fcChart) {
    const actual = [...HIST_ACTUAL];
    actual[4] = Math.round(state.totalSpent > 0 ? state.totalSpent : 2847);
    state.fcChart.data.datasets[0].data = actual;
    state.fcChart.data.datasets[1].data = [...state.predicted];
    state.fcChart.update('none');
  }

  const over = state.totalSpent > 3200;
  document.getElementById('ai-insights').innerHTML = `
    <div class="insight-item info">
      <strong>Current pace:</strong> At today's rate you'll spend ${fmt(state.totalSpent)} —
      ${over ? `<span style="color:#A32D2D">$${Math.round(state.totalSpent - 3200)} over budget</span>` : 'on track'}.
    </div>
    <div class="insight-item warn">
      <strong>September forecast:</strong> Predicted $${state.predicted[8].toLocaleString()} —
      ${state.predicted[8] >= 3200 ? 'will hit budget ceiling' : 'within safe range'}.
    </div>
    <div class="insight-item ok">
      <strong>Auto-saved:</strong> SmartSpend AI has set aside ${fmt(state.savedAmt)} across your goals this month.
    </div>`;
}

// ─── Subscriptions ───────────────────────────
function scoreClass(s) { return s >= 70 ? 'high' : s >= 40 ? 'med' : 'low'; }

function renderSubs() {
  const list = document.getElementById('sub-list');
  const shown = SUBS.filter(s => {
    if (state.subFilter === 'cancel') return s.aiLabel === 'cancel';
    if (state.subFilter === 'keep')   return s.aiLabel === 'keep';
    return true;
  });

  list.innerHTML = shown.map(s => {
    const cancelled = state.cancelled.has(s.id);
    const tagHtml   = s.tags.map(t => `<span class="stag stag-${t}">${t}</span>`).join('');
    const actionBtn = cancelled
      ? `<button class="cancel-btn done" disabled>✓ Cancelled</button>`
      : s.aiLabel === 'cancel'
        ? `<button class="cancel-btn" onclick="cancelSub(${s.id})">✕ Cancel</button>`
        : `<button class="keep-btn">✓ Keeping</button>`;

    return `<div class="sub${cancelled ? ' cancelled' : ''}" id="sub-${s.id}">
      <div class="sub-ico" style="background:${s.bg};color:${s.iconColor}">${s.icon}</div>
      <div class="sub-info">
        <div class="sub-name">${s.name}</div>
        <div class="sub-meta">${s.cat} · Last used: ${s.lastUsed}</div>
        <div class="sub-tags">${tagHtml}</div>
      </div>
      <div class="score-wrap">
        <div class="score-ring ${scoreClass(s.aiScore)}">${s.aiScore}</div>
        <div class="score-lbl">cancel score</div>
      </div>
      <div class="sub-right">
        <div><div class="sub-price">$${s.price.toFixed(2)}</div><div class="sub-freq">${s.freq}</div></div>
        ${actionBtn}
      </div>
    </div>`;
  }).join('');

  updateSubMetrics();
}

window.cancelSub = function (id) {
  state.cancelled.add(id);
  renderSubs();
};

window.filterSubs = function (f, btn) {
  state.subFilter = f;
  document.querySelectorAll('.fil').forEach(b => b.classList.remove('active'));
  btn.classList.add('active');
  renderSubs();
};

function updateSubMetrics() {
  const savedMo = Array.from(state.cancelled).reduce((a, id) => {
    const s = SUBS.find(x => x.id === id);
    return a + (s ? s.price : 0);
  }, 0);

  document.getElementById('sub-save').textContent = '$' + savedMo.toFixed(0);

  const banner = document.getElementById('savings-banner');
  if (state.cancelled.size > 0) {
    banner.style.display = 'flex';
    document.getElementById('sb-count').textContent = state.cancelled.size;
    document.getElementById('sb-amt').textContent   = '$' + savedMo.toFixed(2) + '/mo saved';
  } else {
    banner.style.display = 'none';
  }
}

// ─── Init ─────────────────────────────────────
renderCats();
renderMetrics();
renderGoals();
renderSubs();
updateForecast();
setTimeout(initChart, 100);
restartSim();
