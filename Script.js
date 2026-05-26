/* ============================================================
   OldCab Barangay Help — script.js  (v6 — Complete + Certificate Forms)
   ============================================================ */

'use strict';

// ============================================================
// STORAGE HELPERS
// ============================================================
function getUsers()   { try { return JSON.parse(localStorage.getItem('brgy_users') || '[]'); } catch(e) { return []; } }
function saveUsers(a) { localStorage.setItem('brgy_users', JSON.stringify(a)); }
function getSession() { try { return JSON.parse(localStorage.getItem('brgy_session') || 'null'); } catch(e) { return null; } }
function saveSession(u) { localStorage.setItem('brgy_session', JSON.stringify(u)); }
function clearSession() { localStorage.removeItem('brgy_session'); }
function requestKey(email) { return 'brgy_requests_' + btoa(unescape(encodeURIComponent(email))); }
function getUserRequests(email) { try { return JSON.parse(localStorage.getItem(requestKey(email)) || '[]'); } catch(e) { return []; } }
function saveUserRequests(email, arr) { localStorage.setItem(requestKey(email), JSON.stringify(arr)); }

// ============================================================
// GLOBAL STATE
// ============================================================
let currentUser     = null;
let currentReqType  = '';
let currentDetailId = '';
let currentCertType = '';

// ============================================================
// DARK MODE
// ============================================================
(function initDarkMode() {
  if (localStorage.getItem('darkMode') === 'true') {
    document.body.classList.add('dark');
  }
})();

function setupDarkToggle() {
  const btn = document.getElementById('darkToggle');
  if (!btn) return;
  btn.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
  btn.addEventListener('click', () => {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    btn.textContent = isDark ? '☀️' : '🌙';
    localStorage.setItem('darkMode', isDark);
  });
}

// ============================================================
// CLOCK
// ============================================================
function updateClock() {
  const now    = new Date();
  const pad    = n => String(n).padStart(2, '0');
  const elC    = document.getElementById('live-clock');
  const elD    = document.getElementById('live-date');
  if (elC) elC.textContent = `${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;
  const days   = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  if (elD) elD.textContent = `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`;
}
setInterval(updateClock, 1000);

// ============================================================
// PASSWORD VISIBILITY TOGGLE
// ============================================================
function setupPasswordToggles() {
  document.querySelectorAll('.pw-toggle').forEach(btn => {
    btn.addEventListener('click', function () {
      const input = document.getElementById(this.dataset.target);
      if (!input) return;
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      const icon = this.querySelector('i');
      if (icon) {
        icon.classList.toggle('fa-eye', !isHidden);
        icon.classList.toggle('fa-eye-slash', isHidden);
      }
      input.focus();
    });
  });
}

// ============================================================
// NAME VALIDATION & AUTO-CAPITALISATION
// ============================================================
const NAME_MAX_LENGTH = 60;

const BAD_CLUSTERS_RE = /bx|cx|dx|fx|gx|hx|jx|kx|lx|mx|nx|px|qx|rx|sx|tx|vx|wx|xx|yx|zx|bq|cq|dq|fq|gq|hq|jq|kq|lq|mq|nq|pq|rq|sq|tq|vq|wq|xq|yq|zq|fhei|fhui|thv|shv|ghv|vhf|vhk|vhs|jhv|hfv|huih/i;
const KEYBOARD_WALK_RE = /qwert|werty|ertyu|rtyui|tyuio|yuiop|asdfg|sdfgh|dfghj|fghjk|ghjkl|zxcvb|xcvbn|cvbnm/i;

function vowelCount(str) {
  const m = str.match(/[aeiou]/gi);
  return m ? m.length : 0;
}
function isInitial(seg)       { return /^[A-Za-z]\.$/.test(seg); }
function isDoubleInitial(seg) { return /^[A-Za-z]\.[A-Za-z]\.$/.test(seg); }

function validateSegment(seg) {
  if (!seg) return { ok: true };
  if (isInitial(seg) || isDoubleInitial(seg)) return { ok: true };
  if (/\.$/.test(seg)) return { ok: false, reason: `"${seg}" — dots are only valid for single-letter initials (e.g. "C.").` };
  if (!/^[A-Za-z]+$/.test(seg)) return { ok: false, reason: `"${seg}" contains an invalid character.` };
  if (seg.length < 2) return { ok: false, reason: 'Each name part must be at least 2 letters long.' };
  if (/(.)\1{3,}/.test(seg)) return { ok: false, reason: `"${seg}" looks like a typo — too many repeated letters.` };
  if (KEYBOARD_WALK_RE.test(seg)) return { ok: false, reason: `"${seg}" doesn't look like a real name.` };
  if (seg.length >= 4 && vowelCount(seg) === 0) return { ok: false, reason: `"${seg}" has no vowels — please enter a real name.` };
  if (seg.length >= 7 && vowelCount(seg) / seg.length < 0.15) return { ok: false, reason: `"${seg}" doesn't look like a real name.` };
  if (BAD_CLUSTERS_RE.test(seg)) return { ok: false, reason: `"${seg}" contains an unusual letter combination — please double-check.` };
  return { ok: true };
}

function validateName(raw) {
  if (!raw || !raw.trim()) return { ok: false, reason: 'This field is required.' };
  const trimmed = raw.trim();
  if (trimmed.length > NAME_MAX_LENGTH) return { ok: false, reason: `Name must be ${NAME_MAX_LENGTH} characters or fewer.` };
  if (!/^[A-Za-z\s\-'.]+$/.test(trimmed)) return { ok: false, reason: "Only letters, spaces, hyphens ( - ), apostrophes ( ' ) and dots ( . ) are allowed." };
  if (!/[A-Za-z]/.test(trimmed)) return { ok: false, reason: 'Please enter a valid name.' };
  for (const word of trimmed.split(/\s+/)) {
    for (const part of word.split('-')) {
      for (const seg of part.split("'")) {
        const result = validateSegment(seg);
        if (!result.ok) return result;
      }
    }
  }
  return { ok: true };
}

function capitaliseName(raw) {
  return raw.trim().split(/\s+/).map(word =>
    word.split('-').map(part =>
      part.split("'").map(seg => {
        if (!seg) return seg;
        if (isInitial(seg))       return seg[0].toUpperCase() + '.';
        if (isDoubleInitial(seg)) return seg[0].toUpperCase() + '.' + seg[2].toUpperCase() + '.';
        return seg.charAt(0).toUpperCase() + seg.slice(1).toLowerCase();
      }).join("'")
    ).join('-')
  ).join(' ');
}

function setupNameFields() {
  const fields = [
    { id: 'regFirstName', errId: 'errRegFirst' },
    { id: 'regLastName',  errId: 'errRegLast'  },
  ];
  fields.forEach(({ id, errId }) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.addEventListener('blur', () => {
      if (!el.value.trim()) return;
      el.value = capitaliseName(el.value);
      const result = validateName(el.value);
      if (!result.ok) {
        const errEl = document.getElementById(errId);
        if (errEl) errEl.querySelector('span').textContent = result.reason;
        show(errId); mark(id, false);
      } else { hide(errId); mark(id, true); }
    });
    el.addEventListener('input', () => {
      if (el.value.length < 2) { el.classList.remove('invalid', 'valid'); return; }
      const result = validateName(el.value);
      el.classList.toggle('invalid', !result.ok);
      el.classList.toggle('valid',    result.ok);
    });
  });
}

// ============================================================
// PHONE VALIDATION
// ============================================================
function validatePhone(raw) {
  if (!raw || !raw.trim()) return { ok: false, reason: 'Contact number is required.' };
  const digits = raw.trim().replace(/[\s\-()]/g, '');
  if (!/^\d+$/.test(digits)) return { ok: false, reason: 'Contact number must contain digits only.' };
  if (!digits.startsWith('09')) return { ok: false, reason: 'Contact number must start with 09 (e.g. 09813203735).' };
  if (digits.length < 11) return { ok: false, reason: `Contact number is too short — ${digits.length} of 11 digits entered.` };
  if (digits.length > 11) return { ok: false, reason: 'Contact number must be exactly 11 digits (e.g. 09813203735).' };
  return { ok: true };
}

function setupPhoneFields() {
  const phoneIds = ['regPhone', 'f-phone'];
  phoneIds.forEach(id => {
    const el    = document.getElementById(id);
    const errId = id === 'regPhone' ? 'errRegPhone' : 'err-phone';
    if (!el) return;

    el.addEventListener('keydown', function (e) {
      const allowed = ['Backspace','Delete','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Tab','Home','End'];
      if (allowed.includes(e.key)) return;
      if (e.ctrlKey || e.metaKey) return;
      if (!/^\d$/.test(e.key)) e.preventDefault();
    });

    el.addEventListener('paste', function (e) {
      e.preventDefault();
      const pasted  = (e.clipboardData || window.clipboardData).getData('text');
      const cleaned = pasted.replace(/\D/g, '').slice(0, 11);
      const start   = el.selectionStart;
      const end     = el.selectionEnd;
      const current = el.value;
      const next    = (current.slice(0, start) + cleaned + current.slice(end)).slice(0, 11);
      el.value = next;
      el.dispatchEvent(new Event('input'));
    });

    el.addEventListener('input', function () {
      let val = el.value.replace(/\D/g, '');
      if (val.length > 11) val = val.slice(0, 11);
      if (el.value !== val) el.value = val;
      if (val.length < 2) { el.classList.remove('invalid', 'valid'); return; }
      const result = validatePhone(val);
      el.classList.toggle('invalid', !result.ok);
      el.classList.toggle('valid',    result.ok);
      if (!result.ok && val.length >= 2) {
        const errEl = document.getElementById(errId);
        if (errEl) { const span = errEl.querySelector('span') || errEl; span.textContent = result.reason; }
        show(errId);
      } else { hide(errId); }
    });

    el.addEventListener('blur', function () {
      if (!el.value) return;
      const result = validatePhone(el.value);
      if (!result.ok) {
        const errEl = document.getElementById(errId);
        if (errEl) { const span = errEl.querySelector('span') || errEl; span.textContent = result.reason; }
        show(errId); mark(id, false);
      } else { hide(errId); mark(id, true); }
    });
  });
}

// ============================================================
// PUROK DROPDOWN
// ============================================================
function buildPurokDropdown() {
  const sel = document.getElementById('regPurok');
  if (!sel) return;
  for (let i = 1; i <= 13; i++) {
    const opt = document.createElement('option');
    opt.value = String(i);
    opt.textContent = `Purok ${i}`;
    sel.appendChild(opt);
  }
}

// ============================================================
// AUTH GATE VISIBILITY
// ============================================================
function showAuthGate() {
  document.getElementById('authGate').classList.add('show');
  document.getElementById('appShell').style.display = 'none';
}

function showApp() {
  document.getElementById('authGate').classList.remove('show');
  document.getElementById('appShell').style.display = 'block';
  updateNavUser();
  renderRequests();
  updateClock();
}

// ============================================================
// TAB SWITCHING
// ============================================================
function switchTab(tab) {
  ['login', 'register'].forEach(t => {
    const tabBtn = document.getElementById('tab' + capitalise(t));
    const panel  = document.getElementById('panel' + capitalise(t));
    tabBtn.classList.toggle('active', t === tab);
    tabBtn.setAttribute('aria-selected', t === tab);
    panel.classList.toggle('active', t === tab);
  });
  ['loginError','loginSuccess','registerError','registerSuccess'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('show');
  });
}

function capitalise(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

// ============================================================
// FORGOT PASSWORD
// ============================================================
function handleForgotPassword(e) {
  e.preventDefault();
  const emailEl  = document.getElementById('loginEmail');
  const infoBox  = document.getElementById('forgotInfo');
  const emailVal = emailEl ? emailEl.value.trim().toLowerCase() : '';
  if (infoBox) infoBox.classList.remove('show');
  if (!emailVal) { showToast('Enter your registered email address first, then click Forgot Password.', 'info'); if (emailEl) emailEl.focus(); return; }
  const account = getUsers().find(u => u.email === emailVal);
  if (!account) { showLoginError('No account found for that email address.'); return; }
  if (infoBox) { document.getElementById('forgotInfoEmail').textContent = emailVal; infoBox.classList.add('show'); }
  showToast(`📧 Password reset instructions sent to ${emailVal}.`, 'info');
}

// ============================================================
// LOGIN
// ============================================================
function showLoginError(msg) {
  document.getElementById('loginErrorMsg').textContent = msg;
  document.getElementById('loginError').classList.add('show');
}
function hideLoginError() {
  document.getElementById('loginError').classList.remove('show');
  document.getElementById('loginSuccess').classList.remove('show');
}

function doLogin() {
  hideLoginError();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const pass  = document.getElementById('loginPassword').value;
  let valid   = true;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { show('errLoginEmail'); mark('loginEmail', false); valid = false; } else { hide('errLoginEmail'); mark('loginEmail', true); }
  if (!pass) { show('errLoginPass'); mark('loginPassword', false); valid = false; } else { hide('errLoginPass'); mark('loginPassword', true); }
  if (!valid) return;
  setAuthBtnLoading('loginBtn', 'loginSpinner', 'loginBtnText', true);
  setTimeout(() => {
    setAuthBtnLoading('loginBtn', 'loginSpinner', 'loginBtnText', false);
    const users = getUsers();
    const user  = users.find(u => u.email === email);
    if (!user)                            { showLoginError('No account found with that email. Please sign up first.'); return; }
    if (user.passwordHash !== btoa(pass)) { showLoginError('Incorrect password. Please try again.');                  return; }
    currentUser = user;
    saveSession(user);
    showApp();
    showToast(`👋 Welcome back, ${user.firstName}!`, 'success');
  }, 900);
}

// ============================================================
// EMAIL DOMAIN VALIDATION (NEW)
// ============================================================
function validateEmailDomain(email) {
  if (!email || !email.trim()) return { ok: false, reason: 'Email is required.' };
  const domain = email.trim().toLowerCase().split('@')[1];
  const allowed = ['gmail.com', 'yahoo.com', 'outlook.com'];
  if (!domain || !allowed.includes(domain)) {
    return { ok: false, reason: 'Only @gmail.com, @yahoo.com, or @outlook.com emails are allowed.' };
  }
  return { ok: true };
}

// ============================================================
// REGISTER (UPDATED with email domain validation)
// ============================================================
function doRegister() {
  const errBar = document.getElementById('registerError');
  errBar.classList.remove('show');
  const firstName = document.getElementById('regFirstName').value.trim();
  const lastName  = document.getElementById('regLastName').value.trim();
  const email     = document.getElementById('regEmail').value.trim().toLowerCase();
  const phone     = document.getElementById('regPhone').value.trim();
  const purok     = document.getElementById('regPurok').value;
  const pass      = document.getElementById('regPassword').value;
  const passConf  = document.getElementById('regPasswordConfirm').value;
  let valid = true;

  const fnResult = validateName(firstName);
  if (!fnResult.ok) { const errEl = document.getElementById('errRegFirst'); if (errEl) errEl.querySelector('span').textContent = fnResult.reason; show('errRegFirst'); mark('regFirstName', false); valid = false; } else { hide('errRegFirst'); mark('regFirstName', true); }
  const lnResult = validateName(lastName);
  if (!lnResult.ok) { const errEl = document.getElementById('errRegLast'); if (errEl) errEl.querySelector('span').textContent = lnResult.reason; show('errRegLast'); mark('regLastName', false); valid = false; } else { hide('errRegLast'); mark('regLastName', true); }
  
  // UPDATED: Email domain validation
  const emailResult = validateEmailDomain(email);
  if (!emailResult.ok) {
    const errEl = document.getElementById('errRegEmail');
    if (errEl) errEl.querySelector('span').textContent = emailResult.reason;
    show('errRegEmail'); mark('regEmail', false); valid = false;
  } else { hide('errRegEmail'); mark('regEmail', true); }
  
  const phoneResult = validatePhone(phone);
  if (!phoneResult.ok) { const errEl = document.getElementById('errRegPhone'); if (errEl) { const span = errEl.querySelector('span') || errEl; span.textContent = phoneResult.reason; } show('errRegPhone'); mark('regPhone', false); valid = false; } else { hide('errRegPhone'); mark('regPhone', true); }
  if (!purok) { show('errRegPurok'); mark('regPurok', false); valid = false; } else { hide('errRegPurok'); mark('regPurok', true); }
  if (pass.length < 8) { show('errRegPass'); mark('regPassword', false); valid = false; } else { hide('errRegPass'); mark('regPassword', true); }
  if (pass !== passConf) { show('errRegPassConfirm'); mark('regPasswordConfirm', false); valid = false; } else { hide('errRegPassConfirm'); mark('regPasswordConfirm', true); }
  if (!valid) return;

  setAuthBtnLoading('registerBtn', 'registerSpinner', 'registerBtnText', true);
  setTimeout(() => {
    setAuthBtnLoading('registerBtn', 'registerSpinner', 'registerBtnText', false);
    const users = getUsers();
    if (users.find(u => u.email === email)) { document.getElementById('registerErrorMsg').textContent = 'An account with that email already exists.'; errBar.classList.add('show'); return; }
    const newUser = { id: 'U' + Date.now(), firstName: capitaliseName(firstName), lastName: capitaliseName(lastName), email, phone, purok: 'Purok ' + purok, passwordHash: btoa(pass), createdAt: new Date().toISOString() };
    users.push(newUser);
    saveUsers(users);
    const successBar = document.getElementById('registerSuccess');
    successBar.classList.add('show');
    showToast('✅ Account created! Please sign in.', 'success');
    setTimeout(() => {
      successBar.classList.remove('show');
      switchTab('login');
      document.getElementById('loginEmail').value = email;
      const ls = document.getElementById('loginSuccess');
      document.getElementById('loginSuccessMsg').textContent = 'Account created successfully! Please sign in.';
      ls.classList.add('show');
    }, 1500);
  }, 1000);
}

// ============================================================
// LOGOUT
// ============================================================
function doLogout() {
  if (!confirm('Sign out of OldCab Barangay Help?')) return;
  clearSession();
  currentUser = null;
  const dd = document.getElementById('userDropdown');
  if (dd) dd.classList.remove('open');
  ['loginEmail','loginPassword'].forEach(id => { const el = document.getElementById(id); if (el) { el.value = ''; el.classList.remove('invalid','valid'); } });
  ['loginError','loginSuccess'].forEach(id => document.getElementById(id).classList.remove('show'));
  showAuthGate();
  switchTab('login');
}

// ============================================================
// CLEAR MY DATA (NEW)
// ============================================================
function clearMyData() {
  if (!currentUser) return;
  if (confirm('⚠️ WARNING: This will delete ALL your data from this device/browser.\n\n- Your profile information\n- All certificate requests\n- Your preferences\n\nThis cannot be undone.\n\nAre you sure?')) {
    localStorage.removeItem('brgy_users');
    localStorage.removeItem('brgy_session');
    localStorage.removeItem('brgy_requests_' + btoa(unescape(encodeURIComponent(currentUser.email))));
    localStorage.removeItem('darkMode');
    showToast('All your data has been cleared. You will be signed out.', 'info');
    setTimeout(() => { doLogout(); }, 1500);
  }
}

// ============================================================
// NAV USER DISPLAY
// ============================================================
function updateNavUser() {
  if (!currentUser) return;
  const initials = (currentUser.firstName[0] + currentUser.lastName[0]).toUpperCase();
  document.getElementById('navAvatar').textContent     = initials;
  document.getElementById('navUserName').textContent   = currentUser.firstName;
  document.getElementById('dropdownName').textContent  = `${currentUser.firstName} ${currentUser.lastName}`;
  document.getElementById('dropdownEmail').textContent = currentUser.email;
  document.getElementById('heroName').textContent      = currentUser.firstName + '!';
}

// ============================================================
// USER DROPDOWN
// ============================================================
function toggleUserDropdown() { document.getElementById('userDropdown').classList.toggle('open'); }

// ============================================================
// PROFILE MODAL
// ============================================================
function openProfileModal() {
  document.getElementById('userDropdown').classList.remove('open');
  if (!currentUser) return;
  document.getElementById('profileModalBody').innerHTML = `
    <div style="display:flex;align-items:center;gap:16px;margin-bottom:22px;padding-bottom:18px;border-bottom:1px solid var(--gray-200);">
      <div style="width:64px;height:64px;border-radius:50%;background:linear-gradient(135deg,var(--primary),var(--primary-mid));display:flex;align-items:center;justify-content:center;font-size:24px;font-weight:800;color:white;flex-shrink:0;">
        ${(currentUser.firstName[0] + currentUser.lastName[0]).toUpperCase()}
      </div>
      <div>
        <div style="font-family:'Outfit',sans-serif;font-size:20px;font-weight:800;color:var(--dark);">${currentUser.firstName} ${currentUser.lastName}</div>
        <div style="font-size:13px;color:var(--gray-600);">Registered Resident · Barangay Old Cabalan</div>
      </div>
    </div>
    <div class="profile-field"><label>Email Address</label><p>${currentUser.email}</p></div>
    <div class="profile-field"><label>Contact Number</label><p>${currentUser.phone}</p></div>
    <div class="profile-field"><label>Purok</label><p>${currentUser.purok || '—'}</p></div>
    <div class="profile-field"><label>Account Created</label><p>${new Date(currentUser.createdAt).toLocaleDateString('en-PH',{year:'numeric',month:'long',day:'numeric'})}</p></div>
    <div class="profile-field"><label>Total Requests Submitted</label><p>${getUserRequests(currentUser.email).length}</p></div>
  `;
  openOverlay('profileModal');
}

// ============================================================
// CHANGE PASSWORD MODAL
// ============================================================
function openChangePasswordModal() {
  document.getElementById('userDropdown').classList.remove('open');
  ['cpCurrent','cpNew','cpConfirm'].forEach(id => { const el = document.getElementById(id); if (el) { el.value = ''; el.classList.remove('invalid','valid'); } });
  ['errCpCurrent','errCpNew','errCpConfirm'].forEach(id => hide(id));
  document.getElementById('changePwError').classList.remove('show');
  openOverlay('changePwModal');
}

function doChangePassword() {
  const current = document.getElementById('cpCurrent').value;
  const newPw   = document.getElementById('cpNew').value;
  const conf    = document.getElementById('cpConfirm').value;
  document.getElementById('changePwError').classList.remove('show');
  let valid = true;
  if (!current)         { show('errCpCurrent'); valid = false; } else hide('errCpCurrent');
  if (newPw.length < 8) { show('errCpNew');     valid = false; } else hide('errCpNew');
  if (newPw !== conf)   { show('errCpConfirm'); valid = false; } else hide('errCpConfirm');
  if (!valid) return;
  if (currentUser.passwordHash !== btoa(current)) { document.getElementById('changePwErrorMsg').textContent = 'Current password is incorrect.'; document.getElementById('changePwError').classList.add('show'); return; }
  const users = getUsers();
  const idx   = users.findIndex(u => u.email === currentUser.email);
  if (idx > -1) { users[idx].passwordHash = btoa(newPw); saveUsers(users); currentUser = users[idx]; saveSession(currentUser); }
  closeOverlay('changePwModal');
  showToast('🔑 Password changed successfully!', 'success');
}

// ============================================================
// PASSWORD STRENGTH METER
// ============================================================
function checkPasswordStrength(val) {
  const fill  = document.getElementById('strengthFill');
  const label = document.getElementById('strengthLabel');
  if (!fill || !label) return;
  if (!val) { fill.style.width = '0%'; label.textContent = 'Enter a password'; return; }
  let score = 0;
  if (val.length >= 8)           score++;
  if (val.length >= 12)          score++;
  if (/[A-Z]/.test(val))         score++;
  if (/[0-9]/.test(val))         score++;
  if (/[^A-Za-z0-9]/.test(val))  score++;
  const levels = [['0%','#e53935','Too short'],['25%','#ff7043','Weak'],['50%','#ffc107','Fair'],['75%','#66bb6a','Good'],['90%','#43a047','Strong'],['100%','#2e7d32','Very strong']];
  const [width, color, text] = levels[Math.min(score, 5)];
  fill.style.width = width; fill.style.background = color;
  label.textContent = text; label.style.color = color;
}

// ============================================================
// REQUEST MODAL (original - keep for backwards compatibility)
// ============================================================
function openModal(type) {
  currentReqType = type;
  const titles = { clearance: 'Request Barangay Clearance', certificate: 'Request Certificate' };
  document.getElementById('modalTitle').textContent = titles[type] || 'Request Document';
  document.getElementById('f-type').value = type === 'clearance' ? 'Barangay Clearance' : 'Certificate of Indigency/Residency';
  if (currentUser) {
    document.getElementById('f-name').value  = `${currentUser.firstName} ${currentUser.lastName}`;
    document.getElementById('f-email').value = currentUser.email;
    document.getElementById('f-phone').value = currentUser.phone;
  }
  loadDraft();
  openOverlay('requestModal');
  document.getElementById('f-purpose').focus();
}

function closeModal() { closeOverlay('requestModal'); clearRequestErrors(); }

function clearRequestErrors() {
  ['f-purpose','f-notes'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  ['err-name','err-email','err-phone','err-purpose'].forEach(id => hide(id));
  ['f-name','f-email','f-phone','f-purpose'].forEach(id => { const el = document.getElementById(id); if (el) el.classList.remove('valid','invalid'); });
  localStorage.removeItem('brgy_draft_' + currentReqType);
}

function validateRequestForm() {
  let ok = true;
  const nameVal    = document.getElementById('f-name').value.trim();
  const nameResult = validateName(nameVal);
  if (!nameResult.ok) {
    const errEl = document.getElementById('err-name');
    if (errEl) errEl.innerHTML = `<i class="fas fa-exclamation-circle"></i> ${nameResult.reason}`;
    show('err-name'); markInput('f-name', false); ok = false;
  } else { hide('err-name'); markInput('f-name', true); }

  const email = document.getElementById('f-email').value.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { show('err-email'); markInput('f-email', false); ok = false; } else { hide('err-email'); markInput('f-email', true); }

  const phone = document.getElementById('f-phone').value.trim();
  const reqPhoneResult = validatePhone(phone);
  if (!reqPhoneResult.ok) {
    const errEl = document.getElementById('err-phone');
    if (errEl) errEl.innerHTML = '<i class="fas fa-exclamation-circle"></i> ' + reqPhoneResult.reason;
    show('err-phone'); markInput('f-phone', false); ok = false;
  } else { hide('err-phone'); markInput('f-phone', true); }

  const purpose = document.getElementById('f-purpose').value.trim();
  if (!purpose) { show('err-purpose'); markInput('f-purpose', false); ok = false; } else { hide('err-purpose'); markInput('f-purpose', true); }
  return ok;
}

function saveDraft() {
  const draft = { purpose: document.getElementById('f-purpose').value, notes: document.getElementById('f-notes').value };
  localStorage.setItem('brgy_draft_' + currentReqType, JSON.stringify(draft));
  const dn = document.getElementById('draftNotice');
  if (dn) dn.style.display = 'flex';
}

function loadDraft() {
  try {
    const draft = JSON.parse(localStorage.getItem('brgy_draft_' + currentReqType) || 'null');
    const dn    = document.getElementById('draftNotice');
    if (draft) { document.getElementById('f-purpose').value = draft.purpose || ''; document.getElementById('f-notes').value = draft.notes || ''; if (dn) dn.style.display = 'flex'; }
    else { if (dn) dn.style.display = 'none'; }
  } catch(e) {}
}

// ============================================================
// SUBMIT REQUEST (original)
// ============================================================
function submitRequest() {
  if (!validateRequestForm()) { showToast('Please fix the errors in the form.', 'error'); return; }
  const btn = document.getElementById('submitBtn');
  const spinner = document.getElementById('submitSpinner');
  const txt = document.getElementById('submitText');
  btn.disabled = true; spinner.classList.add('show'); txt.style.display = 'none';
  setTimeout(() => {
    const now      = new Date();
    const pad      = n => String(n).padStart(2, '0');
    const dateStr  = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}`;
    const months   = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const userReqs = getUserRequests(currentUser.email);
    const id       = `OLD-${dateStr}-${String(userReqs.length + 1).padStart(4,'0')}`;
    const newReq   = {
      id, type: document.getElementById('f-type').value,
      date: `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`,
      status: 'pending',
      name: document.getElementById('f-name').value.trim(),
      email: document.getElementById('f-email').value.trim(),
      phone: document.getElementById('f-phone').value.trim(),
      purpose: document.getElementById('f-purpose').value.trim(),
      notes: document.getElementById('f-notes').value.trim(),
      updated: `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    };
    userReqs.push(newReq);
    saveUserRequests(currentUser.email, userReqs);
    localStorage.removeItem('brgy_draft_' + currentReqType);
    btn.disabled = false; spinner.classList.remove('show'); txt.style.display = '';
    closeModal();
    renderRequests();
    showToast(`✅ Request submitted! ID: ${id}`, 'success');
  }, 1400);
}

// ============================================================
// CERTIFICATE FORM FUNCTIONS (NEW)
// ============================================================
function openCertForm(type) {
  currentCertType = type;
  const titles = {
    clearance: 'Request Barangay Clearance',
    residency: 'Request Certificate of Residency',
    indigency: 'Request Certificate of Indigency',
    goodmoral: 'Request Certificate of Good Moral Character',
    business: 'Request Barangay Business Clearance',
    noobjection: 'Request Certificate of No Objection'
  };
  document.getElementById('certModalTitle').textContent = titles[type];
  document.getElementById('certType').value = type;
  
  // Auto-fill from currentUser profile
  if (currentUser) {
    document.getElementById('certFirst').value = currentUser.firstName || '';
    document.getElementById('certLast').value = currentUser.lastName || '';
    document.getElementById('certMobile').value = currentUser.phone || '';
    document.getElementById('certEmail').value = currentUser.email || '';
    // Extract purok from currentUser.purok (format "Purok X")
    const purokMatch = currentUser.purok ? currentUser.purok.match(/Purok (\d+)/) : null;
    if (purokMatch) document.getElementById('certPurok').value = `Purok ${purokMatch[1]}`;
  }
  
  showCertExtraFields(type);
  openOverlay('certModal');
}

function showCertExtraFields(type) {
  const container = document.getElementById('certExtraFields');
  let html = '';
  if (type === 'clearance') {
    html = `<div class="form-section-title"><i class="fas fa-clock"></i> Residency</div>
            <div class="form-group"><label>Length of Residency <span class="req">*</span></label>
            <select id="certLength" class="form-control"><option value="">Select</option><option>Less than 1 year</option><option>1-3 years</option><option>3-5 years</option><option>5+ years</option></select></div>`;
  } else if (type === 'residency') {
    html = `<div class="form-section-title"><i class="fas fa-clock"></i> Residency</div>
            <div class="form-group"><label>Length of Residency <span class="req">*</span></label>
            <select id="certLength" class="form-control" onchange="togglePrevAddress()"><option value="">Select</option><option>Less than 1 year</option><option>1-3 years</option><option>3-5 years</option><option>5+ years</option></select></div>
            <div id="prevAddrGroup" style="display:none;"><div class="form-group"><label>Previous Address</label><input type="text" id="certPrevAddress" class="form-control" placeholder="Previous address before moving to Old Cabalan"></div></div>`;
  } else if (type === 'indigency') {
    html = `<div class="form-section-title"><i class="fas fa-chart-line"></i> Financial Information</div>
            <div class="form-row"><div class="form-group"><label>Monthly Income <span class="req">*</span></label><select id="certIncome" class="form-control"><option value="">Select</option><option>Below ₱5,000</option><option>₱5,000-₱10,000</option><option>₱10,000-₱15,000</option><option>Above ₱15,000</option></select></div>
            <div class="form-group"><label>Number of Dependents <span class="req">*</span></label><input type="number" id="certDependents" class="form-control" min="0"></div></div>`;
  } else if (type === 'goodmoral') {
    html = `<div class="form-section-title"><i class="fas fa-users"></i> Character References</div>
            <div class="form-row"><div class="form-group"><label>Reference 1 Name <span class="req">*</span></label><input type="text" id="certRef1" class="form-control"></div>
            <div class="form-group"><label>Reference 1 Purok <span class="req">*</span></label><input type="text" id="certRef1Purok" class="form-control"></div></div>
            <div class="form-row"><div class="form-group"><label>Reference 2 Name <span class="req">*</span></label><input type="text" id="certRef2" class="form-control"></div>
            <div class="form-group"><label>Reference 2 Purok <span class="req">*</span></label><input type="text" id="certRef2Purok" class="form-control"></div></div>`;
  } else if (type === 'business') {
    html = `<div class="form-section-title"><i class="fas fa-store"></i> Business Information</div>
            <div class="form-group"><label>Business Name <span class="req">*</span></label><input type="text" id="certBusinessName" class="form-control"></div>
            <div class="form-group"><label>Business Type <span class="req">*</span></label><select id="certBusinessType" class="form-control"><option value="">Select</option><option>Sari-sari store</option><option>Carinderia</option><option>Retail</option><option>Service</option><option>Other</option></select></div>`;
  } else if (type === 'noobjection') {
    html = `<div class="form-section-title"><i class="fas fa-calendar-alt"></i> Activity Details</div>
            <div class="form-group"><label>Activity/Event Name <span class="req">*</span></label><input type="text" id="certActivityName" class="form-control"></div>
            <div class="form-group"><label>Date of Activity <span class="req">*</span></label><input type="date" id="certActivityDate" class="form-control"></div>`;
  }
  container.innerHTML = html;
}

function togglePrevAddress() {
  const len = document.getElementById('certLength')?.value;
  const prevGroup = document.getElementById('prevAddrGroup');
  if (prevGroup) prevGroup.style.display = len === 'Less than 1 year' ? 'block' : 'none';
}

function closeCertModal() {
  closeOverlay('certModal');
  document.getElementById('certForm').reset();
  document.getElementById('certFormError').classList.remove('show');
}

function clearCertForm() {
  document.getElementById('certForm').reset();
  document.getElementById('certFormError').classList.remove('show');
  showCertExtraFields(currentCertType);
  showToast('Form cleared.', 'info');
}

function validateCertForm() {
  let isValid = true;
  const required = ['certFirst', 'certLast', 'certBirthday', 'certGender', 'certCivil', 'certMobile', 'certEmail', 'certPurok', 'certHouseNo', 'certIdType', 'certPurpose'];
  for (let id of required) {
    const el = document.getElementById(id);
    if (!el.value.trim()) {
      document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> Please fill in all required fields.`;
      document.getElementById('certFormError').classList.add('show');
      isValid = false;
      break;
    }
  }
  if (!isValid) return false;
  
  const emailResult = validateEmailDomain(document.getElementById('certEmail').value);
  if (!emailResult.ok) {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> ${emailResult.reason}`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  const mobile = document.getElementById('certMobile').value.replace(/\D/g, '');
  if (!mobile.startsWith('09') || mobile.length !== 11) {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> Mobile number must be 11 digits starting with 09.`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  const birthday = document.getElementById('certBirthday').value;
  const age = new Date().getFullYear() - new Date(birthday).getFullYear();
  if (age < 18 && currentCertType !== 'indigency') {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> You must be at least 18 years old.`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  const idType = document.getElementById('certIdType').value;
  const idNum = document.getElementById('certIdNumber').value.trim();
  if (idType !== 'None' && !idNum) {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> ID Number is required when ID type is selected.`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  if (!document.getElementById('certSignature').checked) {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> You must certify that the information is true.`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  // Certificate-specific validations
  if (currentCertType === 'clearance') {
    if (!document.getElementById('certLength')?.value) isValid = false;
  } else if (currentCertType === 'residency') {
    if (!document.getElementById('certLength')?.value) isValid = false;
    const len = document.getElementById('certLength')?.value;
    if (len === 'Less than 1 year' && !document.getElementById('certPrevAddress')?.value.trim()) isValid = false;
  } else if (currentCertType === 'indigency') {
    if (!document.getElementById('certIncome')?.value || !document.getElementById('certDependents')?.value) isValid = false;
  } else if (currentCertType === 'goodmoral') {
    if (!document.getElementById('certRef1')?.value || !document.getElementById('certRef1Purok')?.value ||
        !document.getElementById('certRef2')?.value || !document.getElementById('certRef2Purok')?.value) isValid = false;
  } else if (currentCertType === 'business') {
    if (!document.getElementById('certBusinessName')?.value || !document.getElementById('certBusinessType')?.value) isValid = false;
  } else if (currentCertType === 'noobjection') {
    if (!document.getElementById('certActivityName')?.value || !document.getElementById('certActivityDate')?.value) isValid = false;
  }
  
  if (!isValid) {
    document.getElementById('certFormError').innerHTML = `<i class="fas fa-exclamation-circle"></i> Please complete all certificate-specific fields.`;
    document.getElementById('certFormError').classList.add('show');
    return false;
  }
  
  document.getElementById('certFormError').classList.remove('show');
  return true;
}

function submitCertRequest() {
  if (!validateCertForm()) return;
  const btn = document.getElementById('certSubmitBtn');
  btn.disabled = true;
  btn.innerHTML = '<span class="spinner show"></span> Submitting...';
  
  setTimeout(() => {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const dateStr = `${now.getFullYear()}${pad(now.getMonth()+1)}${pad(now.getDate())}`;
    const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const userReqs = getUserRequests(currentUser.email);
    const id = `OLD-${dateStr}-${String(userReqs.length + 1).padStart(4,'0')}`;
    
    // Build full name
    const firstName = document.getElementById('certFirst').value;
    const middleName = document.getElementById('certMiddle').value;
    const lastName = document.getElementById('certLast').value;
    const fullName = middleName ? `${firstName} ${middleName} ${lastName}` : `${firstName} ${lastName}`;
    
    const newReq = {
      id, type: document.getElementById('certModalTitle').innerText,
      date: `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()}`,
      status: 'pending',
      name: fullName,
      firstName: firstName,
      middleName: middleName,
      lastName: lastName,
      birthday: document.getElementById('certBirthday').value,
      gender: document.getElementById('certGender').value,
      civilStatus: document.getElementById('certCivil').value,
      email: document.getElementById('certEmail').value,
      phone: document.getElementById('certMobile').value,
      address: `${document.getElementById('certPurok').value}, ${document.getElementById('certHouseNo').value}, Old Cabalan, Olongapo City, Zambales`,
      purok: document.getElementById('certPurok').value,
      houseNo: document.getElementById('certHouseNo').value,
      idType: document.getElementById('certIdType').value,
      idNumber: document.getElementById('certIdNumber').value,
      purpose: document.getElementById('certPurpose').value,
      updated: `${months[now.getMonth()]} ${now.getDate()}, ${now.getFullYear()} ${pad(now.getHours())}:${pad(now.getMinutes())}`,
    };
    
    // Add extra fields based on certificate type
    if (currentCertType === 'clearance') {
      newReq.lengthResidency = document.getElementById('certLength').value;
    } else if (currentCertType === 'residency') {
      newReq.lengthResidency = document.getElementById('certLength').value;
      if (document.getElementById('certLength').value === 'Less than 1 year') {
        newReq.previousAddress = document.getElementById('certPrevAddress').value;
      }
    } else if (currentCertType === 'indigency') {
      newReq.monthlyIncome = document.getElementById('certIncome').value;
      newReq.dependents = document.getElementById('certDependents').value;
    } else if (currentCertType === 'goodmoral') {
      newReq.reference1 = document.getElementById('certRef1').value;
      newReq.reference1Purok = document.getElementById('certRef1Purok').value;
      newReq.reference2 = document.getElementById('certRef2').value;
      newReq.reference2Purok = document.getElementById('certRef2Purok').value;
    } else if (currentCertType === 'business') {
      newReq.businessName = document.getElementById('certBusinessName').value;
      newReq.businessType = document.getElementById('certBusinessType').value;
    } else if (currentCertType === 'noobjection') {
      newReq.activityName = document.getElementById('certActivityName').value;
      newReq.activityDate = document.getElementById('certActivityDate').value;
    }
    
    userReqs.push(newReq);
    saveUserRequests(currentUser.email, userReqs);
    
    btn.disabled = false;
    btn.innerHTML = 'Submit Request';
    closeCertModal();
    renderRequests();
    showToast(`✅ Request submitted! ID: ${id}`, 'success');
  }, 1400);
}

// ============================================================
// DELETE SINGLE REQUEST
// ============================================================
function deleteRequest(id) {
  if (!currentUser) return;
  if (!confirm(`Delete request ${id}?\n\nThis action cannot be undone.`)) return;
  const all     = getUserRequests(currentUser.email);
  const updated = all.filter(r => r.id !== id);
  saveUserRequests(currentUser.email, updated);
  renderRequests();
  showToast(`🗑️ Request ${id} deleted.`, 'info');
}

// ============================================================
// RENDER REQUESTS TABLE
// ============================================================
function statusBadge(status) {
  const map = {
    pending:    ['badge-pending',    '⏳', 'Pending'],
    processing: ['badge-processing', '🔄', 'Processing'],
    ready:      ['badge-ready',      '✅', 'Ready for Pickup'],
    completed:  ['badge-completed',  '🏁', 'Completed'],
  };
  const [cls, icon, label] = map[status] || ['badge-pending','⏳','Pending'];
  return `<span class="badge-status ${cls}">${icon} ${label}</span>`;
}

function renderRequests(showAll = false) {
  if (!currentUser) return;
  const all     = getUserRequests(currentUser.email).slice().reverse();
  const display = showAll ? all : all.slice(0, 5);
  const tbody   = document.getElementById('requestTableBody');
  const mobile  = document.getElementById('mobileRequestCards');
  tbody.innerHTML  = '';
  mobile.innerHTML = '';

  if (!all.length) {
    tbody.innerHTML  = '<tr><td colspan="5" style="text-align:center;color:var(--gray-600);padding:28px 12px;">No requests yet. Click a Quick Action above to get started!</td></tr>';
    mobile.innerHTML = '<p style="text-align:center;color:var(--gray-600);padding:20px;">No requests yet.</p>';
    updateStats([]);
    return;
  }

  display.forEach(r => {
    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="req-id">${r.id}</span></td>
      <td>${r.type}</td>
      <td>${r.date}</td>
      <td>${statusBadge(r.status)}</td>
      <td><div class="table-actions"><button class="btn-view" onclick="viewDetail('${r.id}')">View</button><button class="btn-delete-row" onclick="deleteRequest('${r.id}')"><i class="fas fa-trash-alt"></i> Delete</button></div></td>`;
    tbody.appendChild(tr);

    const mc = document.createElement('div');
    mc.className = 'req-mobile-card';
    mc.innerHTML = `<div class="req-id">${r.id}</div><div class="req-type">${r.type} · ${r.date}</div><div class="req-row">${statusBadge(r.status)}<div class="req-actions"><button class="btn-view" onclick="viewDetail('${r.id}')">Details</button><button class="btn-delete-row" onclick="deleteRequest('${r.id}')"><i class="fas fa-trash-alt"></i></button></div></div>`;
    mobile.appendChild(mc);
  });

  updateStats(all);
}

function updateStats(all) {
  document.getElementById('stat-total').textContent     = all.length;
  document.getElementById('stat-completed').textContent = all.filter(r => r.status === 'completed').length;
  document.getElementById('stat-pending').textContent   = all.filter(r => r.status === 'pending').length;
  document.getElementById('stat-ready').textContent     = all.filter(r => r.status === 'ready').length;
}

function showAllRequests() {
  renderRequests(true);
  document.getElementById('requests').scrollIntoView({ behavior: 'smooth' });
}

// ============================================================
// DETAIL MODAL
// ============================================================
function viewDetail(id) {
  currentDetailId = id;
  const all = currentUser ? getUserRequests(currentUser.email) : [];
  const req = all.find(r => r.id === id);
  if (!req) return;
  document.getElementById('detailTitle').textContent = `📋 ${req.type}`;
  document.getElementById('detailModalBody').innerHTML = `
    <div class="detail-row"><label>Request ID</label><p><strong>${req.id}</strong></p></div>
    <div class="detail-row"><label>Document Type</label><p>${req.type}</p></div>
    <div class="detail-row"><label>Resident Name</label><p>${req.name}</p></div>
    <div class="detail-row"><label>Email</label><p>${req.email}</p></div>
    <div class="detail-row"><label>Contact Number</label><p>${req.phone}</p></div>
    <div class="detail-row"><label>Date Requested</label><p>${req.date}</p></div>
    <div class="detail-row"><label>Status</label><p>${statusBadge(req.status)}</p></div>
    <div class="detail-row"><label>Last Updated</label><p>${req.updated || req.date}</p></div>
    <div class="detail-row"><label>Purpose</label><p>${req.purpose}</p></div>
    ${req.notes ? `<div class="detail-row"><label>Notes</label><p>${req.notes}</p></div>` : ''}
    ${req.address ? `<div class="detail-row"><label>Address</label><p>${req.address}</p></div>` : ''}
  `;
  openOverlay('detailModal');
}

function printDetail() { window.print(); }

function copyRequestLink() {
  const link = `${location.origin}${location.pathname}?track=${currentDetailId}`;
  navigator.clipboard.writeText(link)
    .then(() => showToast('Link copied!', 'success'))
    .catch(() => showToast(currentDetailId, 'info'));
}

// ============================================================
// TRACKER
// ============================================================
function trackRequest() {
  const id = document.getElementById('trackerId').value.trim().toUpperCase();
  hide_el('trackerError');
  document.getElementById('trackerResult').classList.remove('show');
  if (!id) { showToast('Please enter a Request ID.', 'error'); return; }
  const all = currentUser ? getUserRequests(currentUser.email) : [];
  const req = all.find(r => r.id.toUpperCase() === id);
  if (!req) { show_el('trackerError'); return; }
  const labels = { pending:'⏳ Pending', processing:'🔄 Processing', ready:'✅ Ready for Pickup', completed:'🏁 Completed' };
  document.getElementById('trackerResultGrid').innerHTML = `
    <div class="result-item"><label>Request ID</label><p>${req.id}</p></div>
    <div class="result-item"><label>Document Type</label><p>${req.type}</p></div>
    <div class="result-item"><label>Date Requested</label><p>${req.date}</p></div>
    <div class="result-item"><label>Status</label><p>${labels[req.status] || req.status}</p></div>
    <div class="result-item"><label>Requested By</label><p>${req.name}</p></div>
    <div class="result-item"><label>Last Updated</label><p>${req.updated || req.date}</p></div>
    <div class="result-item" style="grid-column:1/-1"><label>Purpose</label><p>${req.purpose}</p></div>
  `;
  document.getElementById('trackerResult').classList.add('show');
}

// ============================================================
// EMERGENCY SOS
// ============================================================
function emergencySOS() {
  if (confirm('⚠️ EMERGENCY SOS\n\nThis will initiate an emergency alert to Barangay Old Cabalan.\n\nProceed?')) {
    showToast('🆘 Emergency alert sent! Barangay responders are being notified.', 'error');
    showToast('📞 Emergency Hotline: 911', 'info');
  }
}

// ============================================================
// CLEAR ALL REQUESTS
// ============================================================
function confirmClearAll() {
  if (!currentUser) return;
  if (confirm('⚠️ Clear ALL your requests?\n\nThis cannot be undone.')) {
    saveUserRequests(currentUser.email, []);
    renderRequests();
    showToast('All your requests cleared.', 'info');
  }
}

// ============================================================
// ANNOUNCEMENTS
// ============================================================
function readMore(e, title, body) {
  e.preventDefault();
  document.getElementById('annModalTitle').textContent = title;
  document.getElementById('annModalBody').innerHTML = `<p style="font-size:15px;line-height:1.7;color:var(--gray-800);">${body}</p>`;
  openOverlay('annModal');
}

// ============================================================
// LEGAL MODAL — Privacy Policy & Terms of Use
// ============================================================
const LEGAL_CONTENT = {
  privacy: {
    title: '🔒 Privacy Policy',
    html: `<span class="legal-effective">Effective Date: January 1, 2026</span>
      <div class="legal-content">
        <h3>1. Introduction</h3>
        <p>Barangay Old Cabalan is committed to protecting your privacy in accordance with the Data Privacy Act of 2012.</p>
        <h3>2. Information We Collect</h3>
        <p>We collect your name, email, contact number, purok, and request details for barangay services.</p>
        <h3>3. Data Storage</h3>
        <p>All data is stored locally on your device. No data is transmitted to external servers.</p>
        <h3>4. Your Rights</h3>
        <p>You may request access, correction, or deletion of your data by contacting the Barangay Hall.</p>
      </div>`
  },
  terms: {
    title: '📋 Terms of Use',
    html: `<span class="legal-effective">Effective Date: January 1, 2026</span>
      <div class="legal-content">
        <h3>1. Acceptance</h3>
        <p>By using this portal, you agree to these terms.</p>
        <h3>2. Eligibility</h3>
        <p>You must be a resident of Barangay Old Cabalan, Olongapo City.</p>
        <h3>3. Account Responsibility</h3>
        <p>You are responsible for maintaining the confidentiality of your account.</p>
        <h3>4. Prohibited Activities</h3>
        <p>Submitting false information or impersonating another resident is prohibited.</p>
      </div>`
  }
};

function openLegalModal(type) {
  const content = LEGAL_CONTENT[type];
  if (!content) return;
  document.getElementById('legalModalTitle').textContent = content.title;
  document.getElementById('legalModalBody').innerHTML = content.html;
  openOverlay('legalModal');
}

// ============================================================
// TOAST
// ============================================================
function showToast(msg, type = 'success') {
  const container = document.getElementById('toastContainer');
  const toast     = document.createElement('div');
  const icons     = { success:'✅', error:'❌', info:'ℹ️' };
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-icon">${icons[type] || '✅'}</span><span class="toast-msg">${msg}</span><button class="toast-close" onclick="this.parentElement.remove()">✕</button>`;
  container.appendChild(toast);
  setTimeout(() => { toast.classList.add('out'); setTimeout(() => toast.remove(), 300); }, 4500);
}

// ============================================================
// OVERLAY HELPERS
// ============================================================
function openOverlay(id)  { document.getElementById(id).classList.add('open'); }
function closeOverlay(id) { document.getElementById(id).classList.remove('open'); }
function show(id)    { const el = document.getElementById(id); if (el) el.classList.add('show'); }
function hide(id)    { const el = document.getElementById(id); if (el) el.classList.remove('show'); }
function show_el(id) { const el = document.getElementById(id); if (el) el.classList.add('show'); }
function hide_el(id) { const el = document.getElementById(id); if (el) el.classList.remove('show'); }
function mark(id, valid)      { const el = document.getElementById(id); if (!el) return; el.classList.toggle('invalid', !valid); el.classList.toggle('valid', valid); }
function markInput(id, valid) { const el = document.getElementById(id); if (!el) return; el.classList.toggle('invalid', !valid); el.classList.toggle('valid', valid); }
function setAuthBtnLoading(btnId, spinnerId, textId, loading) {
  const btn = document.getElementById(btnId); const spinner = document.getElementById(spinnerId); const txt = document.getElementById(textId);
  if (!btn) return;
  btn.disabled = loading;
  if (spinner) spinner.classList.toggle('show', loading);
  if (txt)     txt.style.display = loading ? 'none' : '';
}

// ============================================================
// NAV / SCROLL
// ============================================================
function setupNav() {
  const hamburger = document.getElementById('hamburger');
  if (hamburger) {
    hamburger.addEventListener('click', function () {
      const menu = document.getElementById('mobileMenu');
      menu.classList.toggle('open');
      this.setAttribute('aria-expanded', menu.classList.contains('open'));
    });
  }
  document.querySelectorAll('.mobile-menu a').forEach(a => {
    a.addEventListener('click', () => { const m = document.getElementById('mobileMenu'); if (m) m.classList.remove('open'); });
  });
  const sections = ['home','requests','announcements','contact'];
  window.addEventListener('scroll', () => {
    let current = '';
    sections.forEach(id => { const el = document.getElementById(id); if (el && window.scrollY >= el.offsetTop - 80) current = id; });
    document.querySelectorAll('.nav-links a').forEach(a => { a.classList.toggle('active', a.getAttribute('href') === '#' + current); });
  });
  document.querySelectorAll('a[href^="#"]').forEach(a => {
    a.addEventListener('click', e => { const target = document.querySelector(a.getAttribute('href')); if (target) { e.preventDefault(); target.scrollIntoView({ behavior: 'smooth' }); } });
  });
  document.addEventListener('click', e => {
    const pill = document.getElementById('userPill');
    const dd   = document.getElementById('userDropdown');
    if (pill && !pill.contains(e.target) && dd && !dd.contains(e.target)) dd.classList.remove('open');
  });
}

// ============================================================
// KEYBOARD ACCESSIBILITY
// ============================================================
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  ['certModal', 'detailModal', 'annModal', 'profileModal', 'changePwModal', 'legalModal'].forEach(id => closeOverlay(id));
});

// ============================================================
// DRAFT AUTO-SAVE
// ============================================================
function setupDraftListeners() {
  ['f-purpose','f-notes'].forEach(id => { const el = document.getElementById(id); if (el) el.addEventListener('input', saveDraft); });
}

// ============================================================
// URL TRACKER PARAM
// ============================================================
function checkUrlTracker() {
  const params = new URLSearchParams(location.search);
  const track  = params.get('track');
  if (track) {
    const el = document.getElementById('trackerId');
    if (el) { el.value = track; trackRequest(); }
    const sec = document.getElementById('trackerSection');
    if (sec) sec.scrollIntoView({ behavior: 'smooth' });
  }
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  setupDarkToggle();
  setupPasswordToggles();
  setupNameFields();
  setupPhoneFields();
  buildPurokDropdown();
  setupNav();
  setupDraftListeners();

  const regPw = document.getElementById('regPassword');
  if (regPw) regPw.addEventListener('input', e => checkPasswordStrength(e.target.value));

  const forgotLink = document.getElementById('forgotPasswordLink');
  if (forgotLink) forgotLink.addEventListener('click', handleForgotPassword);

  ['loginPassword','loginEmail'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('keydown', e => { if (e.key === 'Enter') doLogin(); });
  });

  const trackerIn = document.getElementById('trackerId');
  if (trackerIn) trackerIn.addEventListener('keydown', e => { if (e.key === 'Enter') trackRequest(); });

  const session = getSession();
  if (session) { currentUser = session; showApp(); checkUrlTracker(); }
  else { showAuthGate(); }
});