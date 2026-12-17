var state = {
  user: null,
  customers: [],
  loans: [],
  collections: []
};

function $(id) {
  return document.getElementById(id);
}

function money(n) {
  var num = Number(n) || 0;
  return '₹' + num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
  });
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showLogin() {
  $('loginPage').classList.remove('hidden');
  $('appShell').classList.add('hidden');
}

function showApp() {
  $('loginPage').classList.add('hidden');
  $('appShell').classList.remove('hidden');
}

function logout() {
  FinStore.logout();
  state.user = null;
  showLogin();
}

function openModal(id) {
  $(id).classList.remove('hidden');
}

function closeModal(id) {
  $(id).classList.add('hidden');
}

function switchPanel(name) {
  var panels = document.querySelectorAll('.panel');
  var btns = document.querySelectorAll('.nav-btn');
  for (var i = 0; i < panels.length; i++) panels[i].classList.remove('active');
  for (var j = 0; j < btns.length; j++) btns[j].classList.remove('active');
  $('panel-' + name).classList.add('active');
  document.querySelector('.nav-btn[data-panel="' + name + '"]').classList.add('active');
}

function emptyRow(cols, text) {
  return '<tr><td colspan="' + cols + '" class="empty">' + text + '</td></tr>';
}

function loadDashboard() {
  var d = FinStore.dashboard();
  $('statLending').textContent = money(d.totalLending);
  $('statDaily').textContent = money(d.dailyCollection);
  $('statDue').textContent = money(d.overallDue);
  $('statProfit').textContent = money(d.profit);
  $('statCustomers').textContent = d.customerCount;
  $('statActiveLoans').textContent = d.activeLoans;
  $('statTotalCollected').textContent = money(d.totalCollected);

  var body = $('recentCollectionsBody');
  if (!d.recentCollections.length) {
    body.innerHTML = emptyRow(4, 'No collections yet');
    return;
  }
  body.innerHTML = d.recentCollections
    .map(function (c) {
      return (
        '<tr><td>' +
        c.date +
        '</td><td>' +
        escapeHtml(c.customerName) +
        '</td><td class="money">' +
        money(c.amount) +
        '</td><td>' +
        escapeHtml(c.notes || '—') +
        '</td></tr>'
      );
    })
    .join('');
}

function loadCustomers() {
  state.customers = FinStore.customers();
  var body = $('customersBody');
  if (!state.customers.length) {
    body.innerHTML = emptyRow(6, 'No customers yet. Create one to start lending.');
    return;
  }
  body.innerHTML = state.customers
    .map(function (c) {
      return (
        '<tr><td><strong>' +
        escapeHtml(c.name) +
        '</strong></td><td>' +
        escapeHtml(c.phone) +
        '</td><td>' +
        escapeHtml(c.address || '—') +
        '</td><td>' +
        c.loanCount +
        '</td><td class="money">' +
        money(c.totalLent) +
        '</td><td class="money">' +
        money(c.totalDue) +
        '</td></tr>'
      );
    })
    .join('');
}

function loadLoans() {
  state.loans = FinStore.loans();
  var body = $('loansBody');
  if (!state.loans.length) {
    body.innerHTML = emptyRow(8, 'No loans yet. Create a lending entry for a customer.');
    return;
  }
  body.innerHTML = state.loans
    .map(function (l) {
      var closed = Number(l.due) <= 0;
      return (
        '<tr><td><strong>' +
        escapeHtml(l.customerName) +
        '</strong><br /><small style="color:var(--muted)">' +
        escapeHtml(l.customerPhone || '') +
        '</small></td><td class="money">' +
        money(l.principal) +
        '</td><td>' +
        l.interestRate +
        '% (' +
        money(l.interestAmount) +
        ')</td><td class="money">' +
        money(l.totalAmount) +
        '</td><td class="money">' +
        money(l.dailyAmount) +
        '</td><td class="money">' +
        money(l.paid) +
        '</td><td class="money">' +
        money(l.due) +
        '</td><td><span class="badge ' +
        (closed ? 'badge-closed' : 'badge-active') +
        '">' +
        (closed ? 'Closed' : 'Active') +
        '</span></td></tr>'
      );
    })
    .join('');
}

function loadCollections(date) {
  state.collections = FinStore.collections(date || '');
  var body = $('collectionsBody');
  if (!state.collections.length) {
    body.innerHTML = emptyRow(
      4,
      date ? 'No collections on this date.' : 'No collections yet.'
    );
    return;
  }
  body.innerHTML = state.collections
    .map(function (c) {
      return (
        '<tr><td>' +
        c.date +
        '</td><td>' +
        escapeHtml(c.customerName) +
        '</td><td class="money">' +
        money(c.amount) +
        '</td><td>' +
        escapeHtml(c.notes || '—') +
        '</td></tr>'
      );
    })
    .join('');
}

function fillCustomerSelect() {
  var sel = $('loanCustomer');
  if (!state.customers.length) {
    sel.innerHTML = '<option value="">No customers — create one first</option>';
    return;
  }
  sel.innerHTML = state.customers
    .map(function (c) {
      return (
        '<option value="' +
        c.id +
        '">' +
        escapeHtml(c.name) +
        ' (' +
        escapeHtml(c.phone) +
        ')</option>'
      );
    })
    .join('');
}

function fillLoanSelect() {
  var active = state.loans.filter(function (l) {
    return Number(l.due) > 0;
  });
  var sel = $('collectLoan');
  if (!active.length) {
    sel.innerHTML = '<option value="">No active loans</option>';
    $('collectDueHint').textContent = '';
    return;
  }
  sel.innerHTML = active
    .map(function (l) {
      return (
        '<option value="' +
        l.id +
        '" data-due="' +
        l.due +
        '" data-daily="' +
        l.dailyAmount +
        '">' +
        escapeHtml(l.customerName) +
        ' — due ' +
        money(l.due) +
        '</option>'
      );
    })
    .join('');
  updateCollectHint();
}

function updateCollectHint() {
  var sel = $('collectLoan');
  var opt = sel.options[sel.selectedIndex];
  if (!opt || !opt.value) {
    $('collectDueHint').textContent = '';
    return;
  }
  var due = Number(opt.getAttribute('data-due') || 0);
  var daily = Number(opt.getAttribute('data-daily') || 0);
  $('collectDueHint').textContent =
    'Remaining due: ' + money(due) + ' · Suggested daily: ' + money(daily);
  if (!$('collectAmount').value) {
    $('collectAmount').value = Math.min(daily, due) || '';
  }
}

function updateLoanPreview() {
  var principal = Number($('loanPrincipal').value) || 0;
  var rate = Number($('loanInterest').value) || 0;
  var days = Number($('loanDays').value) || 0;
  var interest = Math.round(principal * (rate / 100) * 100) / 100;
  var total = Math.round((principal + interest) * 100) / 100;
  var daily =
    Number($('loanDaily').value) > 0
      ? Number($('loanDaily').value)
      : days > 0
        ? Math.round((total / days) * 100) / 100
        : 0;
  $('loanPreview').textContent = principal
    ? 'Interest: ' +
      money(interest) +
      ' · Total repayable: ' +
      money(total) +
      ' · Daily: ' +
      money(daily)
    : '';
}

function refreshAll() {
  loadDashboard();
  loadCustomers();
  loadLoans();
  loadCollections($('filterDate').value || '');
}

function openCollectionModal() {
  loadLoans();
  fillLoanSelect();
  $('collectionForm').reset();
  $('collectDate').value = todayStr();
  $('collectionError').textContent = '';
  updateCollectHint();
  openModal('collectionModal');
}

function boot() {
  state.user = FinStore.me();
  if (!state.user) {
    showLogin();
    return;
  }
  $('userChip').textContent = state.user.name + ' (@' + state.user.username + ')';
  showApp();
  refreshAll();
}

$('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('loginError').textContent = '';
  try {
    state.user = FinStore.login($('username').value.trim(), $('password').value);
    $('userChip').textContent = state.user.name + ' (@' + state.user.username + ')';
    $('password').value = '';
    showApp();
    refreshAll();
  } catch (err) {
    $('loginError').textContent = err.message;
  }
});

$('logoutBtn').addEventListener('click', logout);

document.querySelectorAll('.nav-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    switchPanel(btn.getAttribute('data-panel'));
  });
});

document.querySelectorAll('[data-close]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    closeModal(btn.getAttribute('data-close'));
  });
});

document.querySelectorAll('.modal-backdrop').forEach(function (backdrop) {
  backdrop.addEventListener('click', function (e) {
    if (e.target === backdrop) backdrop.classList.add('hidden');
  });
});

$('addCustomerBtn').addEventListener('click', function () {
  $('customerForm').reset();
  $('customerError').textContent = '';
  openModal('customerModal');
});

$('customerForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('customerError').textContent = '';
  try {
    FinStore.addCustomer({
      name: $('custName').value,
      phone: $('custPhone').value,
      address: $('custAddress').value,
      notes: $('custNotes').value
    });
    closeModal('customerModal');
    refreshAll();
    switchPanel('customers');
  } catch (err) {
    $('customerError').textContent = err.message;
  }
});

$('addLoanBtn').addEventListener('click', function () {
  loadCustomers();
  fillCustomerSelect();
  $('loanForm').reset();
  $('loanInterest').value = '10';
  $('loanDays').value = '100';
  $('loanStart').value = todayStr();
  $('loanError').textContent = '';
  updateLoanPreview();
  openModal('loanModal');
});

['loanPrincipal', 'loanInterest', 'loanDays', 'loanDaily'].forEach(function (id) {
  $(id).addEventListener('input', updateLoanPreview);
});

$('loanForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('loanError').textContent = '';
  try {
    FinStore.addLoan({
      customerId: $('loanCustomer').value,
      principal: $('loanPrincipal').value,
      interestRate: $('loanInterest').value,
      durationDays: $('loanDays').value,
      dailyAmount: $('loanDaily').value,
      startDate: $('loanStart').value,
      notes: $('loanNotes').value
    });
    closeModal('loanModal');
    refreshAll();
    switchPanel('loans');
  } catch (err) {
    $('loanError').textContent = err.message;
  }
});

$('addCollectionBtn').addEventListener('click', openCollectionModal);
$('quickCollectBtn').addEventListener('click', openCollectionModal);

$('collectLoan').addEventListener('change', function () {
  $('collectAmount').value = '';
  updateCollectHint();
});

$('collectionForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('collectionError').textContent = '';
  try {
    FinStore.addCollection({
      loanId: $('collectLoan').value,
      amount: $('collectAmount').value,
      date: $('collectDate').value,
      notes: $('collectNotes').value
    });
    closeModal('collectionModal');
    refreshAll();
    switchPanel('collections');
  } catch (err) {
    $('collectionError').textContent = err.message;
  }
});

$('filterDate').addEventListener('change', function () {
  loadCollections($('filterDate').value || '');
});

$('clearDateFilter').addEventListener('click', function () {
  $('filterDate').value = '';
  loadCollections('');
});

if ($('exportBtn')) {
  $('exportBtn').addEventListener('click', function () {
    var blob = new Blob([FinStore.exportJson()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'fin_v1_backup_' + todayStr() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

if ($('importBtn') && $('importFile')) {
  $('importBtn').addEventListener('click', function () {
    $('importFile').click();
  });
  $('importFile').addEventListener('change', function () {
    var file = $('importFile').files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        FinStore.importJson(reader.result);
        alert('Backup restored successfully.');
        boot();
      } catch (err) {
        alert(err.message || 'Import failed');
      }
      $('importFile').value = '';
    };
    reader.readAsText(file);
  });
}

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(function () {});
}

boot();
