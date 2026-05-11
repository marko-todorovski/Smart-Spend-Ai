// ─── SmartSpend AI — Demo Data ───

const CATS = [
  { name: 'Housing',   color: '#1D9E75', budget: 1200 },
  { name: 'Food',      color: '#378ADD', budget: 600  },
  { name: 'Transport', color: '#BA7517', budget: 350  },
  { name: 'Shopping',  color: '#D4537E', budget: 400  },
  { name: 'Other',     color: '#888780', budget: 200  },
];

const TXN_POOL = [
  { name: 'Whole Foods',       cat: 'Food',      range: [18, 140], bg: '#FAEEDA', emoji: '🛒' },
  { name: 'Uber',              cat: 'Transport',  range: [8,  45],  bg: '#E6F1FB', emoji: '🚗' },
  { name: 'Netflix',           cat: 'Other',      range: [14, 16],  bg: '#FCEBEB', emoji: '📺' },
  { name: 'Starbucks',         cat: 'Food',       range: [4,  12],  bg: '#FAEEDA', emoji: '☕' },
  { name: 'Amazon',            cat: 'Shopping',   range: [20, 180], bg: '#FAEEDA', emoji: '📦' },
  { name: 'Shell Gas',         cat: 'Transport',  range: [50, 90],  bg: '#E6F1FB', emoji: '⛽' },
  { name: 'Zara',              cat: 'Shopping',   range: [40, 150], bg: '#FBEAF0', emoji: '👗' },
  { name: 'Spotify',           cat: 'Other',      range: [9,  11],  bg: '#E1F5EE', emoji: '🎵' },
  { name: 'Unknown Merchant',  cat: 'Other',      range: [80, 400], bg: '#FCEBEB', emoji: '❓', suspicious: true },
  { name: 'Le Bistro',         cat: 'Food',       range: [30, 90],  bg: '#FAEEDA', emoji: '🍽️' },
  { name: 'Gym Membership',    cat: 'Other',      range: [29, 50],  bg: '#E1F5EE', emoji: '💪' },
  { name: 'IKEA',              cat: 'Shopping',   range: [60, 320], bg: '#FAEEDA', emoji: '🪑' },
];

const GOALS = [
  { name: 'Europe trip',    emoji: '✈️', target: 3000,  saved: 1860, color: '#1D9E75', pctColor: '#085041', eta: 'Aug 2025' },
  { name: 'Emergency fund', emoji: '🏠', target: 10000, saved: 4500, color: '#378ADD', pctColor: '#185FA5', eta: 'Mar 2026' },
  { name: 'New laptop',     emoji: '💻', target: 1250,  saved: 1100, color: '#D4537E', pctColor: '#993556', eta: 'Jun 2025' },
  { name: 'Investment fund',emoji: '📈', target: 2500,  saved: 700,  color: '#BA7517', pctColor: '#854F0B', eta: 'Dec 2026' },
];

const SUBS = [
  { id:1,  name: 'Netflix',           cat: 'Entertainment', price: 15.99, freq: 'monthly', icon: 'N',  bg: '#FCEBEB', iconColor: '#791F1F', lastUsed: 'Today',       tags: ['duplicate'], aiScore: 82, aiLabel: 'cancel' },
  { id:2,  name: 'Spotify',           cat: 'Music',         price: 9.99,  freq: 'monthly', icon: 'S',  bg: '#E1F5EE', iconColor: '#085041', lastUsed: 'Today',       tags: [],            aiScore: 12, aiLabel: 'keep'   },
  { id:3,  name: 'Disney+',           cat: 'Entertainment', price: 10.99, freq: 'monthly', icon: 'D',  bg: '#E6F1FB', iconColor: '#0C447C', lastUsed: '3 days ago',  tags: ['duplicate'], aiScore: 60, aiLabel: 'cancel' },
  { id:4,  name: 'Adobe CC',          cat: 'Creative',      price: 54.99, freq: 'monthly', icon: 'A',  bg: '#FCEBEB', iconColor: '#791F1F', lastUsed: '2 days ago',  tags: [],            aiScore: 18, aiLabel: 'keep'   },
  { id:5,  name: 'Adobe Stock',       cat: 'Creative',      price: 29.99, freq: 'monthly', icon: 'AS', bg: '#FAEEDA', iconColor: '#412402', lastUsed: '52 days ago', tags: ['unused'],    aiScore: 91, aiLabel: 'cancel' },
  { id:6,  name: 'Duolingo Plus',     cat: 'Education',     price: 6.99,  freq: 'monthly', icon: 'Du', bg: '#FAEEDA', iconColor: '#412402', lastUsed: '48 days ago', tags: ['unused'],    aiScore: 88, aiLabel: 'cancel' },
  { id:7,  name: 'iCloud 200GB',      cat: 'Storage',       price: 2.99,  freq: 'monthly', icon: 'iC', bg: '#E6F1FB', iconColor: '#0C447C', lastUsed: 'Today',       tags: [],            aiScore: 8,  aiLabel: 'keep'   },
  { id:8,  name: 'Calm',              cat: 'Wellness',      price: 14.99, freq: 'monthly', icon: 'C',  bg: '#FBEAF0', iconColor: '#72243E', lastUsed: '47 days ago', tags: ['unused'],    aiScore: 85, aiLabel: 'cancel' },
  { id:9,  name: 'GitHub Pro',        cat: 'Dev tools',     price: 4.00,  freq: 'monthly', icon: 'GH', bg: '#F1EFE8', iconColor: '#2C2C2A', lastUsed: 'Today',       tags: [],            aiScore: 5,  aiLabel: 'keep'   },
  { id:10, name: 'StreamService Plus',cat: 'Entertainment', price: 14.99, freq: 'monthly', icon: 'SP', bg: '#FAEEDA', iconColor: '#412402', lastUsed: '8 days ago',  tags: ['waste'],     aiScore: 74, aiLabel: 'cancel' },
  { id:11, name: '1Password',         cat: 'Security',      price: 2.99,  freq: 'monthly', icon: '1P', bg: '#E1F5EE', iconColor: '#085041', lastUsed: 'Today',       tags: [],            aiScore: 4,  aiLabel: 'keep'   },
];

const HIST_ACTUAL = [2800, 2950, 2700, 3100, 2847];
const HIST_LABELS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct'];
const SPEEDS      = { 1: 'Slow', 2: 'Normal', 3: 'Fast', 4: 'Turbo', 5: 'Chaos' };
const DELAYS      = { 1: 4500,  2: 2800,    3: 1600,   4: 800,    5: 300   };
