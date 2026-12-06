const API_BASE_URL = '/api';
const SESSION_KEY = 'siperpus_user_session';

// Helper Request API ke Backend Express
async function apiRequest(endpoint, options = {}) {
  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const result = await response.json();
  if (!response.ok || !result.success) {
    throw new Error(result.message || 'Terjadi kesalahan pada server.');
  }
  return result;
}

// Manajemen Sesi Login
function saveSession(sessionObj) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(sessionObj));
}

function getSession() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY));
  } catch {
    return null;
  }
}

function clearSession() {
  localStorage.removeItem(SESSION_KEY);
  window.location.href = 'index.html';
}

function requireRole(expectedRole) {
  const session = getSession();
  if (!session || session.role !== expectedRole) {
    window.location.href = 'login.html';
    return null;
  }
  return session;
}

// Utilitas Tanggal
function getTodayISO() {
  const d = new Date();
  return d.toISOString().split('T')[0];
}

function addDaysISO(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function formatDateID(dateStr) {
  if (!dateStr) return '-';
  const cleanDate = String(dateStr).split('T')[0];
  const [y, m, d] = cleanDate.split('-');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[parseInt(m, 10) - 1] || m} ${y}`;
}

function getDaysDiffFromToday(deadlineStr) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const cleanDate = String(deadlineStr).split('T')[0];
  const target = new Date(`${cleanDate}T00:00:00`);
  return Math.round((target - today) / (1000 * 60 * 60 * 24));
}

// Komponen Notifikasi Toast
function showToast(title, message, type = 'success') {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.className = 'fixed top-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4';
    document.body.appendChild(container);
  }

  const borderColors = {
    success: 'border-emerald-500',
    error: 'border-rose-500',
    warning: 'border-amber-500',
    info: 'border-blue-600'
  };

  const toast = document.createElement('div');
  toast.className = `pointer-events-auto bg-white border-l-4 ${borderColors[type] || borderColors.info} rounded-xl shadow-lg p-4 transition-all duration-300`;
  toast.innerHTML = `
    <p class="text-sm font-bold text-slate-900">${title}</p>
    <p class="text-xs text-slate-600 mt-0.5">${message}</p>
  `;
  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3800);
}

