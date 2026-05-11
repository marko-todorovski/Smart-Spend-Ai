// ─── SmartSpend AI — Plaid Backend Server ───
// Run: node server/index.js
// Requires: npm install  (installs express, plaid, cors, dotenv)

require('dotenv').config();

const express   = require('express');
const cors      = require('cors');
const path      = require('path');
const { PlaidApi, PlaidEnvironments, Configuration, Products, CountryCode } = require('plaid');

const app  = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ───────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Serve the frontend from project root
app.use(express.static(path.join(__dirname, '..')));

// ─── Plaid client setup ───────────────────────────────────────────────────────
const plaidConfig = new Configuration({
  basePath: PlaidEnvironments[process.env.PLAID_ENV || 'sandbox'],
  baseOptions: {
    headers: {
      'PLAID-CLIENT-ID': process.env.PLAID_CLIENT_ID,
      'PLAID-SECRET':    process.env.PLAID_SECRET,
    },
  },
});

const plaidClient = new PlaidApi(plaidConfig);

// In-memory store for access tokens (use a database in production)
const tokenStore = {};

// ─── Routes ───────────────────────────────────────────────────────────────────

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', env: process.env.PLAID_ENV || 'sandbox' });
});

// Step 1: Create a Link token (used by Plaid Link UI)
app.post('/api/plaid/create-link-token', async (req, res) => {
  try {
    const response = await plaidClient.linkTokenCreate({
      user:          { client_user_id: 'smartspend-demo-user' },
      client_name:   'SmartSpend AI',
      products:      [Products.Transactions, Products.Auth],
      country_codes: [CountryCode.Us],
      language:      'en',
    });
    res.json({ link_token: response.data.link_token });
  } catch (err) {
    console.error('create-link-token error:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error_message || err.message });
  }
});

// Step 2: Exchange public token for access token
app.post('/api/plaid/exchange-token', async (req, res) => {
  const { public_token } = req.body;
  try {
    const response = await plaidClient.itemPublicTokenExchange({ public_token });
    const accessToken = response.data.access_token;
    const itemId      = response.data.item_id;

    // Store in memory (use a real DB in production)
    tokenStore[itemId] = accessToken;

    // Return item_id to client so it can reference the account
    res.json({ item_id: itemId, access_token: accessToken });
  } catch (err) {
    console.error('exchange-token error:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error_message || err.message });
  }
});

// Step 3: Get account balances
app.post('/api/plaid/balances', async (req, res) => {
  const { access_token } = req.body;
  try {
    const response = await plaidClient.accountsBalanceGet({ access_token });
    const accounts = response.data.accounts.map(a => ({
      id:              a.account_id,
      name:            a.name,
      type:            a.type,
      subtype:         a.subtype,
      balance_current: a.balances.current,
      balance_available: a.balances.available,
      currency:        a.balances.iso_currency_code,
    }));
    res.json({ accounts });
  } catch (err) {
    console.error('balances error:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error_message || err.message });
  }
});

// Step 4: Get transactions (last 90 days)
app.post('/api/plaid/transactions', async (req, res) => {
  const { access_token } = req.body;

  // Date range: last 90 days
  const endDate   = new Date().toISOString().split('T')[0];
  const startDate = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0];

  try {
    // Use transactions/sync for real-time updates (recommended over get)
    let cursor   = null;
    let added    = [];
    let hasMore  = true;

    while (hasMore) {
      const params = { access_token, options: { include_personal_finance_category: true } };
      if (cursor) params.cursor = cursor;

      const response = await plaidClient.transactionsSync(params);
      added   = added.concat(response.data.added);
      hasMore = response.data.has_more;
      cursor  = response.data.next_cursor;
    }

    // Normalise to SmartSpend format
    const transactions = added
      .filter(t => !t.pending)
      .map(t => ({
        id:          t.transaction_id,
        name:        t.merchant_name || t.name,
        amount:      Math.abs(t.amount),
        isCredit:    t.amount < 0,
        date:        t.date,
        category:    mapPlaidCategory(t.personal_finance_category?.primary),
        rawCategory: t.personal_finance_category?.primary,
        logo:        t.logo_url,
        merchant:    t.merchant_name,
        pending:     t.pending,
      }))
      .sort((a, b) => new Date(b.date) - new Date(a.date));

    res.json({ transactions, count: transactions.length });
  } catch (err) {
    console.error('transactions error:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error_message || err.message });
  }
});

// Step 5: Get spending summary (aggregated by category for current month)
app.post('/api/plaid/spending-summary', async (req, res) => {
  const { access_token } = req.body;

  const now       = new Date();
  const startDate = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
  const endDate   = now.toISOString().split('T')[0];

  try {
    const params   = { access_token, options: { include_personal_finance_category: true } };
    const response = await plaidClient.transactionsSync(params);
    const txns     = response.data.added.filter(t => !t.pending && t.date >= startDate);

    const summary = {};
    txns.forEach(t => {
      const cat = mapPlaidCategory(t.personal_finance_category?.primary);
      summary[cat] = (summary[cat] || 0) + Math.abs(t.amount);
    });

    const totalSpent = Object.values(summary).reduce((a, b) => a + b, 0);
    res.json({ summary, totalSpent, txnCount: txns.length });
  } catch (err) {
    console.error('spending-summary error:', err.response?.data || err.message);
    res.status(500).json({ error: err.response?.data?.error_message || err.message });
  }
});

// ─── Category mapping ─────────────────────────────────────────────────────────
// Maps Plaid's personal finance categories to SmartSpend's 5 categories
function mapPlaidCategory(plaidCat) {
  if (!plaidCat) return 'Other';
  const cat = plaidCat.toUpperCase();

  if (cat.includes('RENT') || cat.includes('MORTGAGE') || cat.includes('HOME'))       return 'Housing';
  if (cat.includes('FOOD') || cat.includes('RESTAURANT') || cat.includes('GROCERY'))  return 'Food';
  if (cat.includes('TRANSPORT') || cat.includes('TRAVEL') || cat.includes('GAS') || cat.includes('AUTO')) return 'Transport';
  if (cat.includes('SHOP') || cat.includes('RETAIL') || cat.includes('MERCHANDISE'))  return 'Shopping';
  return 'Other';
}

// ─── Start server ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log('');
  console.log('  ✦ SmartSpend AI server running');
  console.log(`  ✦ Open: http://localhost:${PORT}`);
  console.log(`  ✦ Plaid env: ${process.env.PLAID_ENV || 'sandbox'}`);
  console.log('');

  if (!process.env.PLAID_CLIENT_ID || process.env.PLAID_CLIENT_ID === 'your_plaid_client_id_here') {
    console.log('  ⚠  No Plaid keys found.');
    console.log('  ⚠  Copy .env.example → .env and add your keys.');
    console.log('  ⚠  Get free sandbox keys at: https://dashboard.plaid.com/signup');
    console.log('');
  }
});
