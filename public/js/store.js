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
    var total = Number(loan.totalAmount);
    var paid = loanPaid(loan, collections);
    return Math.max(0, Math.round((total - paid) * 100) / 100);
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
      for (var i = 0; i < db.users.length; i++) {
        if (db.users[i].username === username && db.users[i].password === password) {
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

    customers: function () {
      var db = readDb();
      var list = db.customers.map(function (c) {
        var loans = db.loans.filter(function (l) {
          return l.customerId === c.id;
        });
        var due = 0;
        var lent = 0;
        for (var i = 0; i < loans.length; i++) {
          due += loanBalance(loans[i], db.collections);
          lent += Number(loans[i].principal);
        }
        return Object.assign({}, c, {
          loanCount: loans.length,
          totalLent: lent,
          totalDue: due
        });
      });
      list.sort(function (a, b) {
        return new Date(b.createdAt) - new Date(a.createdAt);
      });
      return list;
    },

    addCustomer: function (data) {
      if (!data.name || !String(data.name).trim()) throw new Error('Customer name is required');
      if (!data.phone || !String(data.phone).trim()) throw new Error('Phone number is required');
      var db = readDb();
      var customer = {
        id: uid(),
        name: String(data.name).trim(),
        phone: String(data.phone).trim(),
        address: String(data.address || '').trim(),
        notes: String(data.notes || '').trim(),
        createdAt: new Date().toISOString()
      };
      db.customers.push(customer);
      writeDb(db);
      return customer;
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
        return Object.assign({}, l, {
          customerName: customer ? customer.name : 'Unknown',
          customerPhone: customer ? customer.phone : '',
          paid: paid,
          due: due,
          status: due <= 0 ? 'closed' : l.status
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
      var rateNum = Number(data.interestRate);
      var daysNum = Number(data.durationDays);
      if (!(principalNum > 0)) throw new Error('Principal must be greater than 0');
      if (isNaN(rateNum) || rateNum < 0) throw new Error('Invalid interest rate');
      if (!(daysNum > 0)) throw new Error('Duration days must be greater than 0');

      var db = readDb();
      var found = false;
      for (var i = 0; i < db.customers.length; i++) {
        if (db.customers[i].id === data.customerId) {
          found = true;
          break;
        }
      }
      if (!found) throw new Error('Customer not found');

      var interestAmount = Math.round(principalNum * (rateNum / 100) * 100) / 100;
      var totalAmount = Math.round((principalNum + interestAmount) * 100) / 100;
      var computedDaily =
        data.dailyAmount && Number(data.dailyAmount) > 0
          ? Number(data.dailyAmount)
          : Math.round((totalAmount / daysNum) * 100) / 100;

      var loan = {
        id: uid(),
        customerId: data.customerId,
        principal: principalNum,
        interestRate: rateNum,
        interestAmount: interestAmount,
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
      }
      writeDb(db);
      return collection;
    },

    dashboard: function () {
      var db = readDb();
      var today = new Date().toISOString().slice(0, 10);
      var totalLending = 0;
      var totalCollected = 0;
      var dailyCollection = 0;
      var overallDue = 0;
      var profit = 0;
      var activeLoans = 0;
      var i;

      for (i = 0; i < db.loans.length; i++) {
        totalLending += Number(db.loans[i].principal);
        var due = loanBalance(db.loans[i], db.collections);
        overallDue += due;
        if (due > 0) activeLoans += 1;
        var paid = loanPaid(db.loans[i], db.collections);
        var interestRealized = Math.min(
          Number(db.loans[i].interestAmount),
          Math.max(0, paid - Number(db.loans[i].principal))
        );
        profit += interestRealized;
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
    }
  };

  global.FinStore = Store;
})(window);
