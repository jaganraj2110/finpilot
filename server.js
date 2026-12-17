const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = 3000;
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function uuidv4() {
  return crypto.randomBytes(16).toString('hex');
}

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

function ensureDb() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const seed = {
      users: [
        {
          id: uuidv4(),
          username: 'admin',
          passwordHash: bcrypt.hashSync('admin123', 8),
          name: 'Admin'
        }
      ],
      customers: [],
      loans: [],
      collections: [],
      sessions: {}
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(seed, null, 2));
  }
}

function readDb() {
  ensureDb();
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
}

function writeDb(db) {
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
}

function auth(req, res, next) {
  const token = req.headers['x-auth-token'];
  if (!token) return res.status(401).json({ error: 'Not logged in' });
  const db = readDb();
  const session = db.sessions[token];
  if (!session) return res.status(401).json({ error: 'Session expired' });
  req.userId = session.userId;
  next();
}

function loanBalance(loan, collections) {
  const paid = collections
    .filter((c) => c.loanId === loan.id)
    .reduce((sum, c) => sum + Number(c.amount), 0);
  const total = Number(loan.totalAmount);
  return Math.max(0, Math.round((total - paid) * 100) / 100);
}

function loanPaid(loan, collections) {
  return collections
    .filter((c) => c.loanId === loan.id)
    .reduce((sum, c) => sum + Number(c.amount), 0);
}

// Auth
app.post('/api/login', (req, res) => {
  const { username, password } = req.body || {};
  const db = readDb();
  const user = db.users.find((u) => u.username === username);
  if (!user || !bcrypt.compareSync(password || '', user.passwordHash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  const token = uuidv4();
  db.sessions[token] = { userId: user.id, createdAt: new Date().toISOString() };
  writeDb(db);
  res.json({ token, name: user.name, username: user.username });
});

app.post('/api/logout', auth, (req, res) => {
  const token = req.headers['x-auth-token'];
  const db = readDb();
  delete db.sessions[token];
  writeDb(db);
  res.json({ ok: true });
});

app.get('/api/me', auth, (req, res) => {
  const db = readDb();
  const user = db.users.find((u) => u.id === req.userId);
  if (!user) return res.status(401).json({ error: 'User not found' });
  res.json({ name: user.name, username: user.username });
});

// Customers
app.get('/api/customers', auth, (req, res) => {
  const db = readDb();
  const list = db.customers
    .map((c) => {
      const loans = db.loans.filter((l) => l.customerId === c.id);
      const due = loans.reduce((sum, l) => sum + loanBalance(l, db.collections), 0);
      const lent = loans.reduce((sum, l) => sum + Number(l.principal), 0);
      return { ...c, loanCount: loans.length, totalLent: lent, totalDue: due };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

app.post('/api/customers', auth, (req, res) => {
  const { name, phone, address, notes } = req.body || {};
  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: 'Customer name is required' });
  }
  if (!phone || !String(phone).trim()) {
    return res.status(400).json({ error: 'Phone number is required' });
  }
  const db = readDb();
  const customer = {
    id: uuidv4(),
    name: String(name).trim(),
    phone: String(phone).trim(),
    address: String(address || '').trim(),
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString()
  };
  db.customers.push(customer);
  writeDb(db);
  res.status(201).json(customer);
});

app.get('/api/customers/:id', auth, (req, res) => {
  const db = readDb();
  const customer = db.customers.find((c) => c.id === req.params.id);
  if (!customer) return res.status(404).json({ error: 'Customer not found' });
  const loans = db.loans
    .filter((l) => l.customerId === customer.id)
    .map((l) => ({
      ...l,
      paid: loanPaid(l, db.collections),
      due: loanBalance(l, db.collections)
    }));
  res.json({ ...customer, loans });
});

// Loans
app.get('/api/loans', auth, (req, res) => {
  const db = readDb();
  const list = db.loans
    .map((l) => {
      const customer = db.customers.find((c) => c.id === l.customerId);
      const paid = loanPaid(l, db.collections);
      const due = loanBalance(l, db.collections);
      return {
        ...l,
        customerName: customer ? customer.name : 'Unknown',
        customerPhone: customer ? customer.phone : '',
        paid,
        due,
        status: due <= 0 ? 'closed' : l.status
      };
    })
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  res.json(list);
});

app.post('/api/loans', auth, (req, res) => {
  const {
    customerId,
    principal,
    interestRate,
    durationDays,
    dailyAmount,
    startDate,
    notes
  } = req.body || {};

  if (!customerId) return res.status(400).json({ error: 'Select a customer' });
  const principalNum = Number(principal);
  const rateNum = Number(interestRate);
  const daysNum = Number(durationDays);

  if (!(principalNum > 0)) return res.status(400).json({ error: 'Principal must be greater than 0' });
  if (isNaN(rateNum) || rateNum < 0) return res.status(400).json({ error: 'Invalid interest rate' });
  if (!(daysNum > 0)) return res.status(400).json({ error: 'Duration days must be greater than 0' });

  const db = readDb();
  const customer = db.customers.find((c) => c.id === customerId);
  if (!customer) return res.status(404).json({ error: 'Customer not found' });

  const interestAmount = Math.round(principalNum * (rateNum / 100) * 100) / 100;
  const totalAmount = Math.round((principalNum + interestAmount) * 100) / 100;
  const computedDaily =
    dailyAmount && Number(dailyAmount) > 0
      ? Number(dailyAmount)
      : Math.round((totalAmount / daysNum) * 100) / 100;

  const loan = {
    id: uuidv4(),
    customerId,
    principal: principalNum,
    interestRate: rateNum,
    interestAmount,
    totalAmount,
    durationDays: daysNum,
    dailyAmount: computedDaily,
    startDate: startDate || new Date().toISOString().slice(0, 10),
    notes: String(notes || '').trim(),
    status: 'active',
    createdAt: new Date().toISOString()
  };

  db.loans.push(loan);
  writeDb(db);
  res.status(201).json(loan);
});

// Collections
app.get('/api/collections', auth, (req, res) => {
  const db = readDb();
  const { date, loanId } = req.query;
  let list = db.collections.map((c) => {
    const loan = db.loans.find((l) => l.id === c.loanId);
    const customer = loan
      ? db.customers.find((cu) => cu.id === loan.customerId)
      : null;
    return {
      ...c,
      customerName: customer ? customer.name : 'Unknown',
      loanPrincipal: loan ? loan.principal : 0
    };
  });

  if (date) list = list.filter((c) => c.date === date);
  if (loanId) list = list.filter((c) => c.loanId === loanId);

  list.sort((a, b) => {
    if (a.date === b.date) return new Date(b.createdAt) - new Date(a.createdAt);
    return a.date < b.date ? 1 : -1;
  });
  res.json(list);
});

app.post('/api/collections', auth, (req, res) => {
  const { loanId, amount, date, notes } = req.body || {};
  const amountNum = Number(amount);
  if (!loanId) return res.status(400).json({ error: 'Select a loan' });
  if (!(amountNum > 0)) return res.status(400).json({ error: 'Amount must be greater than 0' });

  const db = readDb();
  const loan = db.loans.find((l) => l.id === loanId);
  if (!loan) return res.status(404).json({ error: 'Loan not found' });

  const due = loanBalance(loan, db.collections);
  if (amountNum > due + 0.001) {
    return res.status(400).json({
      error: `Amount exceeds due balance (₹${due.toFixed(2)})`
    });
  }

  const collection = {
    id: uuidv4(),
    loanId,
    amount: amountNum,
    date: date || new Date().toISOString().slice(0, 10),
    notes: String(notes || '').trim(),
    createdAt: new Date().toISOString()
  };

  db.collections.push(collection);

  const newDue = loanBalance(loan, db.collections);
  if (newDue <= 0) {
    loan.status = 'closed';
  }

  writeDb(db);
  res.status(201).json(collection);
});

// Dashboard summary
app.get('/api/dashboard', auth, (req, res) => {
  const db = readDb();
  const today = new Date().toISOString().slice(0, 10);

  const totalLending = db.loans.reduce((sum, l) => sum + Number(l.principal), 0);
  const totalInterestExpected = db.loans.reduce(
    (sum, l) => sum + Number(l.interestAmount),
    0
  );
  const totalCollectable = db.loans.reduce(
    (sum, l) => sum + Number(l.totalAmount),
    0
  );
  const totalCollected = db.collections.reduce(
    (sum, c) => sum + Number(c.amount),
    0
  );
  const dailyCollection = db.collections
    .filter((c) => c.date === today)
    .reduce((sum, c) => sum + Number(c.amount), 0);
  const overallDue = db.loans.reduce(
    (sum, l) => sum + loanBalance(l, db.collections),
    0
  );

  // Profit = interest portion realized from collections
  // For each loan: collected interest = max(0, paid - principal) capped by interestAmount
  let profit = 0;
  for (const loan of db.loans) {
    const paid = loanPaid(loan, db.collections);
    const interestRealized = Math.min(
      Number(loan.interestAmount),
      Math.max(0, paid - Number(loan.principal))
    );
    profit += interestRealized;
  }
  profit = Math.round(profit * 100) / 100;

  const activeLoans = db.loans.filter(
    (l) => loanBalance(l, db.collections) > 0
  ).length;

  const recentCollections = db.collections
    .slice()
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 8)
    .map((c) => {
      const loan = db.loans.find((l) => l.id === c.loanId);
      const customer = loan
        ? db.customers.find((cu) => cu.id === loan.customerId)
        : null;
      return {
        ...c,
        customerName: customer ? customer.name : 'Unknown'
      };
    });

  res.json({
    totalLending: Math.round(totalLending * 100) / 100,
    dailyCollection: Math.round(dailyCollection * 100) / 100,
    overallDue: Math.round(overallDue * 100) / 100,
    profit,
    totalInterestExpected: Math.round(totalInterestExpected * 100) / 100,
    totalCollectable: Math.round(totalCollectable * 100) / 100,
    totalCollected: Math.round(totalCollected * 100) / 100,
    customerCount: db.customers.length,
    activeLoans,
    recentCollections
  });
});

ensureDb();

app.listen(PORT, () => {
  console.log(`FinPilot Money Lending running at http://localhost:${PORT}`);
  console.log('Login: admin / admin123');
});
