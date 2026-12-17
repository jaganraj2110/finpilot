var state = {
  user: null,
  customers: [],
  loans: [],
  collections: [],
  pendingAadharImage: '',
  pendingAadharName: ''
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

function moneyNeg(n) {
  var num = Number(n) || 0;
  if (num <= 0) return money(0);
  return '−' + money(num);
}

function formatDate(value) {
  if (!value) return '—';
  var str = String(value);
  if (str.length >= 10) return str.slice(0, 10);
  return str;
}

function loanCreatedDate(loan) {
  return formatDate(loan.startDate || loan.createdAt);
}

function loanClosedDate(loan) {
  if (loan.status === 'closed' || loan.closedAt) return formatDate(loan.closedAt);
  return '—';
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

function isAdminUser(user) {
  return !!(user && String(user.username).toLowerCase() === 'admin');
}

function setSignedInUser(user) {
  state.user = user;
  if ($('userChip')) {
    $('userChip').textContent = user.name + ' (@' + user.username + ')';
  }
  if ($('userAvatar')) {
    $('userAvatar').textContent = String(user.name || user.username || 'U')
      .charAt(0)
      .toUpperCase();
  }
  if ($('dashGreeting')) {
    $('dashGreeting').textContent = 'Welcome back, ' + (user.name || user.username);
  }
  if ($('clearDataBtn')) {
    if (isAdminUser(user)) $('clearDataBtn').classList.remove('hidden');
    else $('clearDataBtn').classList.add('hidden');
  }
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
  var btns = document.querySelectorAll('.nav-btn, .bottom-nav-btn');
  for (var i = 0; i < panels.length; i++) panels[i].classList.remove('active');
  for (var j = 0; j < btns.length; j++) btns[j].classList.remove('active');
  $('panel-' + name).classList.add('active');
  document.querySelectorAll('[data-panel="' + name + '"]').forEach(function (btn) {
    btn.classList.add('active');
  });
  closeSidebar();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function openSidebar() {
  var shell = $('appShell');
  if (shell) shell.classList.add('sidebar-open');
}

function closeSidebar() {
  var shell = $('appShell');
  if (shell) shell.classList.remove('sidebar-open');
}

function emptyRow(cols, text) {
  return '<tr><td colspan="' + cols + '" class="empty">' + text + '</td></tr>';
}

function td(label, content, className) {
  return (
    '<td data-label="' +
    escapeHtml(label) +
    '"' +
    (className ? ' class="' + className + '"' : '') +
    '>' +
    content +
    '</td>'
  );
}

function loanGivenAmount(loan) {
  if (loan.disbursedAmount != null && loan.disbursedAmount !== '') {
    return Number(loan.disbursedAmount);
  }
  // Older loans stored principal as cash given and total = principal + interest.
  if (Number(loan.totalAmount) > Number(loan.principal)) {
    return Number(loan.principal);
  }
  return Math.max(0, Number(loan.principal) - Number(loan.interestAmount || 0));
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
  if ($('statShortfall')) $('statShortfall').textContent = moneyNeg(d.overallShortfall);

  var body = $('recentCollectionsBody');
  if (!d.recentCollections.length) {
    body.innerHTML = emptyRow(4, 'No collections yet');
    return;
  }
  body.innerHTML = d.recentCollections
    .map(function (c) {
      return (
        '<tr>' +
        td('Date', c.date) +
        td('Customer', escapeHtml(c.customerName)) +
        td('Amount', money(c.amount), 'money') +
        td('Notes', escapeHtml(c.notes || '—')) +
        '</tr>'
      );
    })
    .join('');
}

function clearAadharSelection() {
  state.pendingAadharImage = '';
  state.pendingAadharName = '';
  if ($('custAadhar')) $('custAadhar').value = '';
  if ($('aadharPreview')) $('aadharPreview').classList.add('hidden');
  if ($('aadharPreviewImg')) $('aadharPreviewImg').removeAttribute('src');
}

function showAadharPreview(dataUrl) {
  $('aadharPreviewImg').src = dataUrl;
  $('aadharPreview').classList.remove('hidden');
}

function compressImageFile(file, maxWidth, quality) {
  return new Promise(function (resolve, reject) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      reject(new Error('Please select an image file'));
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      reject(new Error('Image is too large. Use a file under 8 MB'));
      return;
    }

    var reader = new FileReader();
    reader.onerror = function () {
      reject(new Error('Could not read image'));
    };
    reader.onload = function () {
      var img = new Image();
      img.onerror = function () {
        reject(new Error('Invalid image file'));
      };
      img.onload = function () {
        var width = img.width;
        var height = img.height;
        var scale = Math.min(1, (maxWidth || 1200) / Math.max(width, height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        var ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', quality || 0.72));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });
}

function openAadharViewer(customerId) {
  var customer = FinStore.getCustomer(customerId);
  if (!customer || !customer.aadharImage) {
    alert('No Aadhaar image attached for this customer.');
    return;
  }
  $('aadharModalTitle').textContent = 'Aadhaar — ' + customer.name;
  $('aadharModalImg').src = customer.aadharImage;
  openModal('aadharModal');
}

function loadCustomers() {
  state.customers = FinStore.customers();
  var body = $('customersBody');
  if (!state.customers.length) {
    body.innerHTML = emptyRow(9, 'No customers yet. Create one to start lending.');
    return;
  }
  body.innerHTML = state.customers
    .map(function (c) {
      var aadharCell = c.aadharImage
        ? '<button type="button" class="btn btn-secondary btn-sm view-aadhar-btn" data-customer-id="' +
          escapeHtml(c.id) +
          '">View</button>'
        : '<span class="muted-text">No file</span>';
      return (
        '<tr>' +
        td('Name', '<strong>' + escapeHtml(c.name) + '</strong>') +
        td('Phone', escapeHtml(c.phone)) +
        td('Address', escapeHtml(c.address || '—')) +
        td('Aadhaar', aadharCell) +
        td('Loans', String(c.loanCount)) +
        td('Total lent', money(c.totalLent), 'money') +
        td('Due', money(c.totalDue), 'money') +
        td('Shortfall', moneyNeg(c.totalShortfall), 'money negative') +
        td(
          'Profile',
          '<button type="button" class="btn btn-secondary btn-sm view-profile-btn" data-customer-id="' +
            escapeHtml(c.id) +
            '">Profile</button>'
        ) +
        '</tr>'
      );
    })
    .join('');
}

function loadLoans() {
  state.loans = FinStore.loans();
  var body = $('loansBody');
  if (!state.loans.length) {
    body.innerHTML = emptyRow(12, 'No loans yet. Create a lending entry for a customer.');
    return;
  }
  body.innerHTML = state.loans
    .map(function (l) {
      var closed = l.status === 'closed';
      var action = closed
        ? '<span class="muted-text">—</span>'
        : '<button type="button" class="btn btn-accent btn-sm close-loan-btn" data-loan-id="' +
          escapeHtml(l.id) +
          '">Close</button>';
      return (
        '<tr>' +
        td(
          'Customer',
          '<strong>' +
            escapeHtml(l.customerName) +
            '</strong><br /><small style="color:var(--muted)">' +
            escapeHtml(l.customerPhone || '') +
            '</small>'
        ) +
        td('Loan', money(l.principal), 'money') +
        td(
          'Interest',
          money(l.interestAmount) +
            (l.interestRate ? ' <small style="color:var(--muted)">(' + l.interestRate + '%)</small>' : '')
        ) +
        td('Given', money(loanGivenAmount(l)), 'money') +
        td('Daily', money(l.dailyAmount), 'money') +
        td('Paid', money(l.paid), 'money') +
        td('Due', money(l.due), 'money') +
        td('Shortfall', moneyNeg(l.shortfall), 'money negative') +
        td('Created', loanCreatedDate(l)) +
        td('Closed', loanClosedDate(l)) +
        td(
          'Status',
          '<span class="badge ' +
            (closed ? 'badge-closed' : 'badge-active') +
            '">' +
            (closed ? 'Closed' : 'Active') +
            '</span>'
        ) +
        td('Action', action) +
        '</tr>'
      );
    })
    .join('');
}

function updateCloseLoanPreview() {
  var due = Number($('closeLoanDue').getAttribute('data-due') || 0);
  var collect = Number($('closeCollectAmount').value);
  if (isNaN(collect) || collect < 0) collect = 0;
  if (collect > due) collect = due;
  var shortfall = Math.max(0, Math.round((due - collect) * 100) / 100);
  $('closeLoanCollectPreview').textContent = money(collect);
  $('closeLoanShortfall').textContent = moneyNeg(shortfall);
}

function openCloseLoanModal(loanId) {
  var loan = FinStore.getLoan(loanId);
  if (!loan) {
    alert('Loan not found');
    return;
  }
  if (loan.status === 'closed') {
    alert('This loan is already closed');
    return;
  }
  var enriched = null;
  for (var i = 0; i < state.loans.length; i++) {
    if (state.loans[i].id === loanId) {
      enriched = state.loans[i];
      break;
    }
  }
  $('closeLoanForm').reset();
  $('closeLoanError').textContent = '';
  $('closeLoanId').value = loanId;
  $('closeLoanCustomer').textContent = enriched
    ? enriched.customerName
    : 'Customer';
  $('closeLoanDue').textContent = money(loan.due);
  $('closeLoanDue').setAttribute('data-due', String(loan.due));
  $('closeCollectAmount').value = String(loan.due);
  $('closeCollectAmount').max = String(loan.due);
  $('closeLoanDate').value = todayStr();
  updateCloseLoanPreview();
  openModal('closeLoanModal');
}

function openCustomerProfile(customerId) {
  var profile = FinStore.customerProfile(customerId);
  if (!profile) {
    alert('Customer not found');
    return;
  }
  $('customerProfileTitle').textContent = profile.name;
  $('profileLent').textContent = money(profile.totalLent);
  $('profilePaid').textContent = money(profile.totalPaid);
  $('profileDue').textContent = money(profile.totalDue);
  $('profileShortfall').textContent = moneyNeg(profile.totalShortfall);
  $('profileMeta').innerHTML =
    '<div><strong>Phone:</strong> ' +
    escapeHtml(profile.phone) +
    '</div><div><strong>Address:</strong> ' +
    escapeHtml(profile.address || '—') +
    '</div>';

  var body = $('profileLoansBody');
  if (!profile.loans.length) {
    body.innerHTML = emptyRow(8, 'No loans for this customer.');
  } else {
    body.innerHTML = profile.loans
      .map(function (l) {
        var closed = l.status === 'closed';
        return (
          '<tr>' +
          td('Loan', money(l.principal), 'money') +
          td('Given', money(loanGivenAmount(l)), 'money') +
          td('Paid', money(l.paid), 'money') +
          td('Due', money(l.due), 'money') +
          td('Shortfall', moneyNeg(l.shortfall), 'money negative') +
          td('Created', loanCreatedDate(l)) +
          td('Closed', loanClosedDate(l)) +
          td(
            'Status',
            '<span class="badge ' +
              (closed ? 'badge-closed' : 'badge-active') +
              '">' +
              (closed ? 'Closed' : 'Active') +
              '</span>'
          ) +
          '</tr>'
        );
      })
      .join('');
  }
  openModal('customerProfileModal');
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
        '<tr>' +
        td('Date', c.date) +
        td('Customer', escapeHtml(c.customerName)) +
        td('Amount', money(c.amount), 'money') +
        td('Notes', escapeHtml(c.notes || '—')) +
        '</tr>'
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
    return l.status !== 'closed' && Number(l.due) > 0;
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

function getInterestMode() {
  return $('loanInterestMode').value === 'amount' ? 'amount' : 'percent';
}

function setInterestMode(mode) {
  var next = mode === 'amount' ? 'amount' : 'percent';
  $('loanInterestMode').value = next;
  document.querySelectorAll('[data-interest-mode]').forEach(function (btn) {
    btn.classList.toggle('active', btn.getAttribute('data-interest-mode') === next);
  });
  $('loanInterestPercentGroup').classList.toggle('hidden', next !== 'percent');
  $('loanInterestAmountGroup').classList.toggle('hidden', next !== 'amount');
  updateLoanPreview();
}

function calcLoanPreview() {
  var principal = Number($('loanPrincipal').value) || 0;
  var days = Number($('loanDays').value) || 0;
  var mode = getInterestMode();
  var interest = 0;
  var rate = 0;

  if (mode === 'amount') {
    interest = Math.round((Number($('loanInterestAmount').value) || 0) * 100) / 100;
    rate = principal > 0 ? Math.round((interest / principal) * 10000) / 100 : 0;
  } else {
    rate = Number($('loanInterest').value) || 0;
    interest = Math.round(principal * (rate / 100) * 100) / 100;
  }

  var given = Math.round((principal - interest) * 100) / 100;
  var daily = days > 0 ? Math.round((principal / days) * 100) / 100 : 0;

  return {
    principal: principal,
    interest: interest,
    rate: rate,
    given: given,
    daily: daily,
    days: days,
    valid: principal > 0 && interest >= 0 && interest < principal && days > 0
  };
}

function updateLoanPreview() {
  var p = calcLoanPreview();
  $('previewPrincipal').textContent = money(p.principal);
  $('previewInterest').textContent =
    money(p.interest) + (p.rate ? ' (' + p.rate + '%)' : '');
  $('previewGiven').textContent = money(Math.max(0, p.given));
  $('previewDaily').textContent = money(p.daily);
  $('previewDays').textContent = String(p.days || 0);
}

function loadUsers() {
  var body = $('usersBody');
  if (!body) return;
  var users = FinStore.users();
  if (!users.length) {
    body.innerHTML = emptyRow(3, 'No users yet.');
    return;
  }
  body.innerHTML = users
    .map(function (u) {
      var created = u.createdAt ? String(u.createdAt).slice(0, 10) : '—';
      return (
        '<tr>' +
        td('Name', '<strong>' + escapeHtml(u.name) + '</strong>') +
        td('Username', escapeHtml(u.username)) +
        td('Created', created) +
        '</tr>'
      );
    })
    .join('');
}

function openChangePasswordModal() {
  $('passwordForm').reset();
  $('passwordError').textContent = '';
  openModal('passwordModal');
}

function refreshAll() {
  loadDashboard();
  loadCustomers();
  loadLoans();
  loadCollections($('filterDate').value || '');
  loadUsers();
  updateSyncStatus();
}

function updateSyncStatus() {
  var el = $('syncStatus');
  if (!el || !FinStore.getSyncStatus) return;
  var st = FinStore.getSyncStatus();
  el.classList.remove('sync-cloud', 'sync-local', 'sync-error');
  if (st.mode === 'cloud') {
    el.classList.add('sync-cloud');
    el.textContent = 'Cloud sync on';
  } else if (st.mode === 'error') {
    el.classList.add('sync-error');
    el.textContent = 'Sync error';
    el.title = st.error || '';
  } else {
    el.classList.add('sync-local');
    el.textContent = 'Local only';
    el.title = 'Add Firebase config to sync across devices';
  }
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
  updateSyncStatus();
  if (!state.user) {
    showLogin();
    return;
  }
  setSignedInUser(state.user);
  showApp();
  refreshAll();
}

function startLiveSync() {
  FinStore.onChange(function () {
    if (!FinStore.me()) {
      updateSyncStatus();
      return;
    }
    refreshAll();
  });

  window.addEventListener('focus', function () {
    if (FinStore.me()) refreshAll();
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && FinStore.me()) refreshAll();
  });

  // Safety poll so both devices stay aligned even if a listener blips
  setInterval(function () {
    updateSyncStatus();
    if (FinStore.me() && FinStore.isCloudSynced && FinStore.isCloudSynced()) {
      refreshAll();
    }
  }, 5000);
}

$('loginForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('loginError').textContent = '';
  try {
    setSignedInUser(FinStore.login($('username').value.trim(), $('password').value));
    $('password').value = '';
    showApp();
    refreshAll();
  } catch (err) {
    $('loginError').textContent = err.message;
  }
});

$('logoutBtn').addEventListener('click', logout);

document.querySelectorAll('.nav-btn, .bottom-nav-btn').forEach(function (btn) {
  btn.addEventListener('click', function () {
    switchPanel(btn.getAttribute('data-panel'));
  });
});

if ($('menuToggle')) {
  $('menuToggle').addEventListener('click', openSidebar);
}

if ($('sidebarClose')) {
  $('sidebarClose').addEventListener('click', closeSidebar);
}

if ($('sidebarBackdrop')) {
  $('sidebarBackdrop').addEventListener('click', closeSidebar);
}

if ($('quickCollectBtnMobile')) {
  $('quickCollectBtnMobile').addEventListener('click', openCollectionModal);
}

document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') closeSidebar();
});

// Block mouse-wheel from changing number input values.
document.addEventListener(
  'wheel',
  function (e) {
    var el = e.target;
    if (el && el.tagName === 'INPUT' && el.type === 'number' && el === document.activeElement) {
      e.preventDefault();
    }
  },
  { passive: false }
);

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
  clearAadharSelection();
  openModal('customerModal');
});

if ($('custPhone')) {
  $('custPhone').addEventListener('input', function () {
    var digits = String($('custPhone').value || '').replace(/\D/g, '').slice(0, 10);
    $('custPhone').value = digits;
  });
}

if ($('custAadhar')) {
  $('custAadhar').addEventListener('change', function () {
    var file = $('custAadhar').files && $('custAadhar').files[0];
    $('customerError').textContent = '';
    if (!file) {
      clearAadharSelection();
      return;
    }
    compressImageFile(file, 1200, 0.72)
      .then(function (dataUrl) {
        state.pendingAadharImage = dataUrl;
        state.pendingAadharName = file.name || 'aadhaar.jpg';
        showAadharPreview(dataUrl);
      })
      .catch(function (err) {
        clearAadharSelection();
        $('customerError').textContent = err.message || 'Could not attach image';
      });
  });
}

if ($('clearAadharBtn')) {
  $('clearAadharBtn').addEventListener('click', function () {
    clearAadharSelection();
  });
}

$('customersBody').addEventListener('click', function (e) {
  var aadharBtn = e.target.closest('.view-aadhar-btn');
  if (aadharBtn) {
    openAadharViewer(aadharBtn.getAttribute('data-customer-id'));
    return;
  }
  var profileBtn = e.target.closest('.view-profile-btn');
  if (profileBtn) {
    openCustomerProfile(profileBtn.getAttribute('data-customer-id'));
  }
});

$('loansBody').addEventListener('click', function (e) {
  var btn = e.target.closest('.close-loan-btn');
  if (!btn) return;
  openCloseLoanModal(btn.getAttribute('data-loan-id'));
});

if ($('closeCollectAmount')) {
  $('closeCollectAmount').addEventListener('input', updateCloseLoanPreview);
}

if ($('closeLoanForm')) {
  $('closeLoanForm').addEventListener('submit', function (e) {
    e.preventDefault();
    $('closeLoanError').textContent = '';
    try {
      FinStore.closeLoan({
        loanId: $('closeLoanId').value,
        collectAmount: $('closeCollectAmount').value,
        date: $('closeLoanDate').value,
        notes: $('closeLoanNotes').value
      });
      closeModal('closeLoanModal');
      refreshAll();
      switchPanel('loans');
    } catch (err) {
      $('closeLoanError').textContent = err.message;
    }
  });
}

$('customerForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('customerError').textContent = '';
  try {
    FinStore.addCustomer({
      name: $('custName').value,
      phone: $('custPhone').value,
      address: $('custAddress').value,
      notes: $('custNotes').value,
      aadharImage: state.pendingAadharImage,
      aadharImageName: state.pendingAadharName
    });
    clearAadharSelection();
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
  $('loanInterest').value = '15';
  $('loanInterestAmount').value = '';
  $('loanDays').value = '100';
  $('loanStart').value = todayStr();
  $('loanError').textContent = '';
  setInterestMode('percent');
  openModal('loanModal');
});

document.querySelectorAll('[data-interest-mode]').forEach(function (btn) {
  btn.addEventListener('click', function () {
    setInterestMode(btn.getAttribute('data-interest-mode'));
  });
});

['loanPrincipal', 'loanInterest', 'loanInterestAmount', 'loanDays'].forEach(function (id) {
  $(id).addEventListener('input', updateLoanPreview);
});

$('loanForm').addEventListener('submit', function (e) {
  e.preventDefault();
  $('loanError').textContent = '';
  try {
    FinStore.addLoan({
      customerId: $('loanCustomer').value,
      principal: $('loanPrincipal').value,
      interestMode: getInterestMode(),
      interestRate: $('loanInterest').value,
      interestAmount: $('loanInterestAmount').value,
      durationDays: $('loanDays').value,
      startDate: $('loanStart').value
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

if ($('addUserBtn')) {
  $('addUserBtn').addEventListener('click', function () {
    $('userForm').reset();
    $('userError').textContent = '';
    openModal('userModal');
  });
}

if ($('userForm')) {
  $('userForm').addEventListener('submit', function (e) {
    e.preventDefault();
    $('userError').textContent = '';
    try {
      FinStore.addUser({
        name: $('newUserName').value,
        username: $('newUsername').value,
        password: $('newUserPassword').value,
        confirmPassword: $('newUserPasswordConfirm').value
      });
      closeModal('userModal');
      refreshAll();
      switchPanel('users');
    } catch (err) {
      $('userError').textContent = err.message;
    }
  });
}

if ($('changePasswordBtn')) {
  $('changePasswordBtn').addEventListener('click', openChangePasswordModal);
}

if ($('changePasswordBtnMain')) {
  $('changePasswordBtnMain').addEventListener('click', openChangePasswordModal);
}

if ($('passwordForm')) {
  $('passwordForm').addEventListener('submit', function (e) {
    e.preventDefault();
    $('passwordError').textContent = '';
    try {
      FinStore.changePassword({
        currentPassword: $('currentPassword').value,
        newPassword: $('newPassword').value,
        confirmPassword: $('confirmNewPassword').value
      });
      closeModal('passwordModal');
      alert('Password updated successfully.');
    } catch (err) {
      $('passwordError').textContent = err.message;
    }
  });
}

if ($('exportBtn')) {
  $('exportBtn').addEventListener('click', function () {
    var blob = new Blob([FinStore.exportJson()], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'finpilot_backup_' + todayStr() + '.json';
    a.click();
    URL.revokeObjectURL(a.href);
  });
}

if ($('clearDataBtn')) {
  $('clearDataBtn').addEventListener('click', function () {
    if (!isAdminUser(state.user)) {
      alert('Only admin can clear all data');
      return;
    }
    var ok = window.confirm(
      'Clear ALL customers, loans, collections, and extra users?\n\nAdmin login will be kept.\nThis cannot be undone.'
    );
    if (!ok) return;
    var ok2 = window.confirm('Final confirm: delete all business data now?');
    if (!ok2) return;
    try {
      FinStore.clearAllDataKeepAdmin();
      alert('All data cleared. Admin login kept.');
      boot();
      switchPanel('dashboard');
    } catch (err) {
      alert(err.message || 'Could not clear data');
    }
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

FinStore.init().then(function () {
  startLiveSync();
  boot();
});
