document.addEventListener('DOMContentLoaded', () => {
  const tabButtons = document.querySelectorAll('[data-auth-tab]');
  const tabPanels = document.querySelectorAll('[data-auth-panel]');

  function switchAuthTab(targetTab) {
    tabButtons.forEach((btn) => {
      const active = btn.dataset.authTab === targetTab;
      btn.className = active
        ? 'py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold bg-white text-blue-700 shadow-sm transition'
        : 'py-2.5 px-2 rounded-xl text-xs sm:text-sm font-bold text-slate-600 hover:text-slate-900 transition';
    });

    tabPanels.forEach((panel) => {
      panel.classList.toggle('hidden', panel.dataset.authPanel !== targetTab);
    });
  }

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => switchAuthTab(btn.dataset.authTab));
  });

  // Auto-fill tombol demo
  const btnDemoMember = document.getElementById('btn-fill-member');
  if (btnDemoMember) {
    btnDemoMember.addEventListener('click', () => {
      document.getElementById('member-email').value = 'budi@perpus.id';
      document.getElementById('member-password').value = '123';
    });
  }

  const btnDemoAdmin = document.getElementById('btn-fill-admin');
  if (btnDemoAdmin) {
    btnDemoAdmin.addEventListener('click', () => {
      document.getElementById('admin-username').value = 'admin';
      document.getElementById('admin-password').value = 'admin';
    });
  }

  // Form Login Member
  document.getElementById('form-member-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/login', {
        method: 'POST',
        body: JSON.stringify({
          role: 'member',
          email: document.getElementById('member-email').value.trim(),
          password: document.getElementById('member-password').value.trim()
        })
      });
      saveSession({ role: 'member', user: res.user });
      window.location.href = 'dashboard-member.html';
    } catch (err) {
      showToast('Login Gagal', err.message, 'error');
    }
  });

  // Form Registrasi Member
  document.getElementById('form-member-register').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/register', {
        method: 'POST',
        body: JSON.stringify({
          name: document.getElementById('reg-name').value.trim(),
          email: document.getElementById('reg-email').value.trim(),
          nim: document.getElementById('reg-nim').value.trim(),
          home_branch: document.getElementById('reg-branch').value,
          password: document.getElementById('reg-password').value.trim()
        })
      });
      saveSession({ role: 'member', user: res.user });
      window.location.href = 'dashboard-member.html';
    } catch (err) {
      showToast('Registrasi Gagal', err.message, 'error');
    }
  });

  // Form Login Admin
  document.getElementById('form-admin-login').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiRequest('/login', {
        method: 'POST',
        body: JSON.stringify({
          role: 'admin',
          username: document.getElementById('admin-username').value.trim(),
          password: document.getElementById('admin-password').value.trim()
        })
      });
      saveSession({ role: 'admin', user: res.user });
      window.location.href = 'dashboard-admin.html';
    } catch (err) {
      showToast('Login Admin Gagal', err.message, 'error');
    }
  });
});

