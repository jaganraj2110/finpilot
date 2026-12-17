/* Offline data store — saved in browser localStorage (no server needed) */
(function (global) {
  var DB_KEY = 'fin_v1_db';
  var SESSION_KEY = 'fin_v1_session';

  function uid() {
    return (
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 10)
    );
  }

  function defaultDb() {
    return {
      users: [
        {
          id: 'admin',
          username: 'admin',
          password: 'admin123',
          name: 'Admin'
        }
      ],
      customers: [],
      loans: [],
      collections: []
    };
  }

  function readDb() {
    try {
      var raw = localStorage.getItem(DB_KEY);
      if (!raw) {
        var seed = defaultDb();
        writeDb(seed);
        return seed;
      }
      return JSON.parse(raw);
    } catch (e) {
      var fresh = defaultDb();
      writeDb(fresh);
      return fresh;
    }
  }

  function writeDb(db) {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  }

  function loanPaid(loan, collections) {
    var sum = 0;
    for (var i = 0; i < collections.length; i++) {
      if (collections[i].loanId === loan.id) sum += Number(collections[i].amount);
    }
    return sum;
  }

  function loanBalance(loan, collections) {
    // Closed loans are settled — remaining uncollected sits in writtenOff, not due.
    if (loan.status === 'closed') return 0;
    var total = Number(loan.totalAmount);
    var paid = loanPaid(loan, collections);
    return Math.max(0, Math.round((total - paid) * 100) / 100);
  }

  function loanWrittenOff(loan) {
    return Math.round((Number(loan.writtenOff) || 0) * 100) / 100;
  }

  function getSession() {
    try {
      var s = localStorage.getItem(SESSION_KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) {
      return null;
    }
  }

  function setSession(session) {
    if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    else localStorage.removeItem(SESSION_KEY);
  }

  var Store = {
    login: function (username, password) {
      var db = readDb();
      var user = null;
      var loginName = String(username || '').trim().toLowerCase();
      for (var i = 0; i < db.users.length; i++) {
        if (
          String(db.users[i].username).toLowerCase() === loginName &&
          db.users[i].password === password
        ) {
          user = db.users[i];
          break;
        }
      }
      if (!user) throw new Error('Invalid username or password');
      var session = { userId: user.id, name: user.name, username: user.username };
      setSession(session);
      return session;
    },

    logout: function () {
      setSession(null);
    },

    me: function () {
      return getSession();
    },

    users: function () {
      var db = readDb();
      return db.users
        .map(function (u) {
          return {
            id: u.id,
            username: u.username,
            name: u.name,
            createdAt: u.createdAt || ''
          };
        })
        .sort(function (a, b) {
          return String(a.username).localeCompare(String(b.username));
        });
    },

    addUser: function (data) {
      var session = getSession();
      if (!session) throw new Error('Please sign in first');

      var name = String(data.name || '').trim();
      var username = String(data.username || '').trim().toLowerCase();
      var password = String(data.password || '');
      var confirm = String(data.confirmPassword || '');

      if (!name) throw new Error('Full name is required');
      if (!username) throw new Error('Username is required');
      if (!/^[a-z0-9._-]{3,20}$/.test(username)) {
        throw new Error('Username must be 3–20 characters (letters, numbers, . _ -)');
      }
      if (password.length < 6) throw new Error('Password must be at least 6 characters');
      if (password !== confirm) throw new Error('Passwords do not match');

      var db = readDb();
      for (var i = 0; i < db.users.length; i++) {
        if (String(db.users[i].username).toLowerCase() === username) {
          throw new Error('Username already exists');
        }
      }

      var user = {
        id: uid(),
        username: username,
        password: password,
        name: name,
        createdAt: new Date().toISOString()
      };
      db.users.push(user);
      writeDb(db);
      return { id: user.id, username: user.username, name: user.name };
    },

    changePassword: function (data) {
      var session = getSession();
      if (!session) throw new Error('Please sign in first');

      var currentPassword = String(data.currentPassword || '');
      var newPassword = String(data.newPassword || '');
      var confirmPassword = String(data.confirmPassword || '');

      if (!currentPassword) throw new Error('Current password is required');
      if (newPassword.length < 6) throw new Error('New password must be at least 6 characters');
      if (newPassword !== confirmPassword) throw new Error('New passwords do not match');
      if (currentPassword === newPassword) {
        throw new Error('New password must be different from current password');
      }

      var db = readDb();
      var user = null;
      for (var i = 0; i < db.users.length; i++) {
        if (db.users[i].id === session.userId) {
          user = db.users[i];
          break;
        }
      }
      if (!user) throw new Error('User not found');
      if (user.password !== currentPassword) throw new Error('Current password is incorrect');

      user.password = newPassword;
      writeDb(db);
      return true;
    },

    customers: function () {
      var db = readDb();
      var list = db.customers.map(function (c) {
        var loans = db.loans.filter(function (l) {
          return l.customerId === c.id;
        });
        var due = 0;
        var lent = 0;
        var shortfall = 0;
        for (var i = 0; i < loans.length; i++) {
          due += loanBalance(loans[i], db.collections);
          lent += Number(loans[i].principal);
          shortfall += loanWrittenOff(loans[i]);
        }
        return Object.assign({}, c, {
          loanCount: loans.length,
          totalLent: lent,
          totalDue: Math.round(due * 100) / 100,
          totalShortfall: Math.round(shortfall * 100) / 100
        });
      });
      list.sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
      return list;
    },

    addCustomer: function (data) {
      if (!data.name || !String(data.name).trim()) throw new Error('Customer name is required');
      var phone = String(data.phone || '').replace(/\D/g, '');
      if (!phone) throw new Error('Phone number is required');
      if (!/^\d{10}$/.test(phone)) {
        throw new Error('Phone number must be exactly 10 digits');
      }
      var db = readDb();
      var customer = {
        id: uid(),
        name: String(data.name).trim(),
        phone: phone,
        address: String(data.address || '').trim(),
        notes: String(data.notes || '').trim(),
        aadharImage: data.aadharImage || '',
        aadharImageName: String(data.aadharImageName || '').trim(),
        createdAt: new Date().toISOString()
      };
      db.customers.push(customer);
      writeDb(db);
      return customer;
    },

    getCustomer: function (id) {
      var db = readDb();
      for (var i = 0; i < db.customers.length; i++) {
        if (db.customers[i].id === id) return db.customers[i];
      }
      return null;
    },

    customerProfile: function (id) {
      var db = readDb();
      var customer = null;
      for (var i = 0; i < db.customers.length; i++) {
        if (db.customers[i].id === id) {
          customer = db.customers[i];
          break;
        }
      }
      if (!customer) return null;

      var loans = db.loans
        .filter(function (l) {
          return l.customerId === id;
        })
        .map(function (l) {
          var paid = loanPaid(l, db.collections);
          var due = loanBalance(l, db.collections);
          var shortfall = loanWrittenOff(l);
          return Object.assign({}, l, {
            paid: paid,
            due: due,
            shortfall: shortfall,
            status: l.status === 'closed' || due <= 0 ? 'closed' : 'active'
          });
        });

      var totalDue = 0;
      var totalShortfall = 0;
      var totalLent = 0;
      var totalPaid = 0;
      for (var j = 0; j < loans.length; j++) {
        totalDue += Number(loans[j].due) || 0;
        totalShortfall += Number(loans[j].shortfall) || 0;
        totalLent += Number(loans[j].principal) || 0;
        totalPaid += Number(loans[j].paid) || 0;
      }

      return Object.assign({}, customer, {
        loans: loans,
        totalLent: Math.round(totalLent * 100) / 100,
        totalPaid: Math.round(totalPaid * 100) / 100,
        totalDue: Math.round(totalDue * 100) / 100,
        totalShortfall: Math.round(totalShortfall * 100) / 100
      });
    },

    getLoan: function (id) {
      var db = readDb();
      for (var i = 0; i < db.loans.length; i++) {
        if (db.loans[i].id === id) {
          var loan = db.loans[i];
          var paid = loanPaid(loan, db.collections);
          var due = loanBalance(loan, db.collections);
          return Object.assign({}, loan, {
            paid: paid,
            due: due,
            shortfall: loanWrittenOff(loan)
          });
        }
      }
      return null;
    },

    loans: function () {
      var db = readDb();
      var list = db.loans.map(function (l) {
        var customer = null;
        for (var i = 0; i < db.customers.length; i++) {
          if (db.customers[i].id === l.customerId) {
            customer = db.customers[i];
            break;
          }
        }
        var paid = loanPaid(l, db.collections);
        var due = loanBalance(l, db.collections);
        var closed = l.status === 'closed' || due <= 0;
        return Object.assign({}, l, {
          customerName: customer ? customer.name : 'Unknown',
          customerPhone: customer ? customer.phone : '',
          paid: paid,
          due: due,
          shortfall: loanWrittenOff(l),
          status: closed ? 'closed' : 'active'
        });
      });
      list.sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
      return list;
    },

    addLoan: function (data) {
      if (!data.customerId) throw new Error('Select a customer');
      var principalNum = Number(data.principal);
      var daysNum = Number(data.durationDays);
      var mode = data.interestMode === 'amount' ? 'amount' : 'percent';
      if (!(principalNum > 0)) throw new Error('Loan amount must be greater than 0');
      if (!(daysNum > 0)) throw new Error('Duration days must be greater than 0');

      var interestAmount = 0;
      var rateNum = 0;
      if (mode === 'amount') {
        interestAmount = Math.round((Number(data.interestAmount) || 0) * 100) / 100;
        if (isNaN(interestAmount) || interestAmount < 0) {
          throw new Error('Invalid interest amount');
        }
        rateNum =
          principalNum > 0
            ? Math.round((interestAmount / principalNum) * 10000) / 100
            : 0;
      } else {
        rateNum = Number(data.interestRate);
        if (isNaN(rateNum) || rateNum < 0) throw new Error('Invalid interest percentage');
        interestAmount = Math.round(principalNum * (rateNum / 100) * 100) / 100;
      }

      if (interestAmount >= principalNum) {
        throw new Error('Interest must be less than the loan amount');
      }

      var db = readDb();
      var found = false;
      for (var i = 0; i < db.customers.length; i++) {
        if (db.customers[i].id === data.customerId) {
          found = true;
          break;
        }
      }
      if (!found) throw new Error('Customer not found');

      // Upfront interest: customer receives loan − interest; collect full loan amount.
      var disbursedAmount = Math.round((principalNum - interestAmount) * 100) / 100;
      var totalAmount = principalNum;
      var computedDaily =
        data.dailyAmount && Number(data.dailyAmount) > 0
          ? Number(data.dailyAmount)
          : Math.round((totalAmount / daysNum) * 100) / 100;

      var loan = {
        id: uid(),
        customerId: data.customerId,
        principal: principalNum,
        interestMode: mode,
        interestRate: rateNum,
        interestAmount: interestAmount,
        disbursedAmount: disbursedAmount,
        totalAmount: totalAmount,
        durationDays: daysNum,
        dailyAmount: computedDaily,
        startDate: data.startDate || new Date().toISOString().slice(0, 10),
        notes: String(data.notes || '').trim(),
        status: 'active',
        createdAt: new Date().toISOString()
      };
      db.loans.push(loan);
      writeDb(db);
      return loan;
    },

    collections: function (date) {
      var db = readDb();
      var list = db.collections.map(function (c) {
        var loan = null;
        for (var i = 0; i < db.loans.length; i++) {
          if (db.loans[i].id === c.loanId) {
            loan = db.loans[i];
            break;
          }
        }
        var customer = null;
        if (loan) {
          for (var j = 0; j < db.customers.length; j++) {
            if (db.customers[j].id === loan.customerId) {
              customer = db.customers[j];
              break;
            }
          }
        }
        return Object.assign({}, c, {
          customerName: customer ? customer.name : 'Unknown',
          loanPrincipal: loan ? loan.principal : 0
        });
      });

      if (date) {
        list = list.filter(function (c) {
          return c.date === date;
        });
      }

      list.sort(function (a, b) {
        if (a.date === b.date) return new Date(b.createdAt) - new Date(a.createdAt);
        return a.date < b.date ? 1 : -1;
      });
      return list;
    },

    addCollection: function (data) {
      var amountNum = Number(data.amount);
      if (!data.loanId) throw new Error('Select a loan');
      if (!(amountNum > 0)) throw new Error('Amount must be greater than 0');

      var db = readDb();
      var loan = null;
      for (var i = 0; i < db.loans.length; i++) {
        if (db.loans[i].id === data.loanId) {
          loan = db.loans[i];
          break;
        }
      }
      if (!loan) throw new Error('Loan not found');
      if (loan.status === 'closed') throw new Error('This loan is already closed');

      var due = loanBalance(loan, db.collections);
      if (amountNum > due + 0.001) {
        throw new Error('Amount exceeds due balance (₹' + due.toFixed(2) + ')');
      }

      var collection = {
        id: uid(),
        loanId: data.loanId,
        amount: amountNum,
        date: data.date || new Date().toISOString().slice(0, 10),
        notes: String(data.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      db.collections.push(collection);

      if (loanBalance(loan, db.collections) <= 0) {
        loan.status = 'closed';
        loan.writtenOff = 0;
        loan.closedAt = collection.date;
      }
      writeDb(db);
      return collection;
    },

    closeLoan: function (data) {
      if (!data.loanId) throw new Error('Select a loan');
      var collectAmount = Number(data.collectAmount);
      if (isNaN(collectAmount) || collectAmount < 0) {
        throw new Error('Enter a valid collection amount (0 or more)');
      }

      var db = readDb();
      var loan = null;
      for (var i = 0; i < db.loans.length; i++) {
        if (db.loans[i].id === data.loanId) {
          loan = db.loans[i];
          break;
        }
      }
      if (!loan) throw new Error('Loan not found');
      if (loan.status === 'closed') throw new Error('This loan is already closed');

      var dueBefore = loanBalance(loan, db.collections);
      if (!(dueBefore > 0)) {
        loan.status = 'closed';
        loan.writtenOff = 0;
        loan.closedAt = data.date || new Date().toISOString().slice(0, 10);
        writeDb(db);
        return loan;
      }

      if (collectAmount > dueBefore + 0.001) {
        throw new Error('Collection cannot exceed due balance (₹' + dueBefore.toFixed(2) + ')');
      }

      var closeDate = data.date || new Date().toISOString().slice(0, 10);
      if (collectAmount > 0) {
        db.collections.push({
          id: uid(),
          loanId: loan.id,
          amount: Math.round(collectAmount * 100) / 100,
          date: closeDate,
          notes: String(data.notes || 'Closing collection').trim(),
          createdAt: new Date().toISOString()
        });
      }

      var remaining = Math.round((dueBefore - collectAmount) * 100) / 100;
      loan.status = 'closed';
      loan.writtenOff = Math.max(0, remaining);
      loan.closedAt = closeDate;
      loan.closeNotes = String(data.notes || '').trim();
      writeDb(db);
      return Object.assign({}, loan, {
        due: 0,
        shortfall: loan.writtenOff
      });
    },

    dashboard: function () {
      var db = readDb();
      var today = new Date().toISOString().slice(0, 10);
      var totalLending = 0;
      var totalCollected = 0;
      var dailyCollection = 0;
      var overallDue = 0;
      var overallShortfall = 0;
      var profit = 0;
      var activeLoans = 0;
      var i;

      for (i = 0; i < db.loans.length; i++) {
        totalLending += Number(db.loans[i].principal);
        var due = loanBalance(db.loans[i], db.collections);
        overallDue += due;
        overallShortfall += loanWrittenOff(db.loans[i]);
        if (db.loans[i].status !== 'closed' && due > 0) activeLoans += 1;
        // Interest is deducted upfront when the loan is given.
        profit += Number(db.loans[i].interestAmount) || 0;
      }

      for (i = 0; i < db.collections.length; i++) {
        totalCollected += Number(db.collections[i].amount);
        if (db.collections[i].date === today) {
          dailyCollection += Number(db.collections[i].amount);
        }
      }

      var recent = db.collections.slice().sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      }).slice(0, 8);

      var recentCollections = recent.map(function (c) {
        var loan = null;
        for (var k = 0; k < db.loans.length; k++) {
          if (db.loans[k].id === c.loanId) {
            loan = db.loans[k];
            break;
          }
        }
        var customer = null;
        if (loan) {
          for (var m = 0; m < db.customers.length; m++) {
            if (db.customers[m].id === loan.customerId) {
              customer = db.customers[m];
              break;
            }
          }
        }
        return Object.assign({}, c, {
          customerName: customer ? customer.name : 'Unknown'
        });
      });

      return {
        totalLending: Math.round(totalLending * 100) / 100,
        dailyCollection: Math.round(dailyCollection * 100) / 100,
        overallDue: Math.round(overallDue * 100) / 100,
        overallShortfall: Math.round(overallShortfall * 100) / 100,
        profit: Math.round(profit * 100) / 100,
        totalCollected: Math.round(totalCollected * 100) / 100,
        customerCount: db.customers.length,
        activeLoans: activeLoans,
        recentCollections: recentCollections
      };
    },

    exportJson: function () {
      return JSON.stringify(readDb(), null, 2);
    },

    importJson: function (text) {
      var data = JSON.parse(text);
      if (!data || !data.users || !data.customers) {
        throw new Error('Invalid backup file');
      }
      writeDb(data);
    },

    clearAllDataKeepAdmin: function () {
      var session = getSession();
      if (!session) throw new Error('Please sign in first');
      if (String(session.username).toLowerCase() !== 'admin') {
        throw new Error('Only admin can clear all data');
      }

      var db = readDb();
      var admin = null;
      for (var i = 0; i < db.users.length; i++) {
        if (String(db.users[i].username).toLowerCase() === 'admin') {
          admin = db.users[i];
          break;
        }
      }
      if (!admin) {
        admin = {
          id: 'admin',
          username: 'admin',
          password: 'admin123',
          name: 'Admin'
        };
      }

      writeDb({
        users: [admin],
        customers: [],
        loans: [],
        collections: []
      });

      // Keep current session only if still admin.
      if (String(session.username).toLowerCase() === 'admin') {
        setSession({
          userId: admin.id,
          name: admin.name,
          username: admin.username
        });
      } else {
        setSession(null);
      }

      return true;
    }
  };

  global.FinStore = Store;
})(window);
