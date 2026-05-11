# SmartSpend AI – Predictive Personal Finance Assistant

> Business Innovation Hackathon — Workshop 1
> Team: Stojovski Andrej, Tasevski Matej, Todorovski Marko, Trecenska Mihaela, Stojkovski Viktor, Pavlevska Ana

---

## Quick start (demo mode — no setup)

Just open `index.html` in your browser. The app runs with simulated data, no install needed.

---

## Full setup with real bank data (Plaid) + real AI (Claude)

### Step 1 — Install dependencies
```bash
npm install
```

### Step 2 — Get your free Plaid sandbox keys
1. Sign up at https://dashboard.plaid.com/signup (free)
2. Go to Team Settings → Keys
3. Copy your Client ID and Sandbox Secret

### Step 3 — Get your Claude API key
1. Sign up at https://console.anthropic.com (free credits included)
2. Go to API Keys → Create key
3. Copy the key (starts with sk-ant-)

### Step 4 — Create your .env file
```bash
cp .env.example .env
```
Open .env and fill in:
```
PLAID_CLIENT_ID=your_client_id_here
PLAID_SECRET=your_sandbox_secret_here
PLAID_ENV=sandbox
PORT=3001
```

### Step 5 — Start the server
```bash
npm start
```
Open http://localhost:3001 in your browser.

### Step 6 — Connect your bank
1. Click "Connect bank (Plaid)" in the sidebar
2. Use Plaid sandbox test credentials:
   - Username: user_good
   - Password: pass_good
3. Select any bank and your transactions load instantly

### Step 7 — Connect Claude AI
1. Click "Claude API settings" in the sidebar
2. Paste your sk-ant- API key
3. AI-powered anomaly detection, forecasting, and subscription scoring activate

---

## Project structure

```
smartspend-ai/
├── index.html          # App shell
├── package.json        # Node dependencies
├── .env.example        # Environment variable template
├── .env                # Your keys (never commit this!)
├── server/
│   └── index.js        # Express + Plaid backend
├── css/
│   └── style.css       # All styles (light + dark mode)
├── js/
│   ├── data.js         # Demo data & constants
│   ├── app.js          # Core app logic & chart rendering
│   ├── claude.js       # Real Claude AI integration
│   └── plaid.js        # Plaid Link & bank data integration
└── README.md
```

---

## Plaid sandbox test credentials

Username: user_good
Password: pass_good
MFA code: 1234

These give you a fake bank with realistic transactions, balances, and account data.

---

## .gitignore reminder
Never commit .env or node_modules/:
```
.env
node_modules/
```
