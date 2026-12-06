document.addEventListener('DOMContentLoaded', async () => {
  const session = requireRole('admin');
  if (!session) return;

  // Navigasi Tab Admin
  const tabButtons = document.querySelectorAll('[data-admin-tab]');
  const tabPanels = document.querySelectorAll('[data-admin-panel]');

  tabButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.adminTab;
      tabButtons.forEach((b) => {
        const active = b.dataset.adminTab === target;
        b.className = active
          ? 'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 text-white shadow transition'
          : 'px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white text-slate-700 border border-slate-200 hover:bg-slate-50 transition';
      });
      tabPanels.forEach((panel) => {
        panel.classList.toggle('hidden', panel.dataset.adminPanel !== target);
      });
    });
  });

  // Muat Data Peminjaman (Dengan Highlight Merah Jika Melewati Deadline)
  async function loadAdminBorrowings() {
    try {
      const res = await apiRequest('/admin/borrowings');
      const list = res.data;
      const tbody = document.getElementById('admin-borrowings-tbody');

      let overdueCount = 0;
      tbody.innerHTML = list.map((row) => {
        const diff = getDaysDiffFromToday(row.return_deadline);
        const isOverdue = row.status === 'Dipinjam' && diff < 0;
        if (isOverdue) overdueCount++;

        return `
          <tr class="${isOverdue ? 'row-overdue' : 'hover:bg-slate-50'} transition">
            <td class="py-3.5 px-4 font-mono text-xs font-bold">${row.id}</td>
            <td class="py-3.5 px-4">
              <p class="font-bold text-slate-900">${row.member_name}</p>
              <p class="text-xs text-slate-500">${row.member_id}</p>
            </td>
            <td class="py-3.5 px-4 font-semibold text-slate-800">${row.book_title}</td>
            <td class="py-3.5 px-4 text-xs text-slate-600">${formatDateID(row.borrow_date)}</td>
            <td class="py-3.5 px-4">
              <span class="text-xs font-bold ${isOverdue ? 'text-rose-700 underline' : 'text-slate-800'}">
                ${formatDateID(row.return_deadline)}
              </span>
              ${isOverdue ? `<span class="block text-[11px] font-extrabold text-rose-600">Terlewat ${Math.abs(diff)} hari!</span>` : ''}
            </td>
            <td class="py-3.5 px-4">
              <span class="px-2.5 py-1 rounded-full text-xs font-bold ${row.server_node === 'Pusat' ? 'bg-indigo-100 text-indigo-800' : 'bg-teal-100 text-teal-800'}">
                Server ${row.server_node}
              </span>
            </td>
            <td class="py-3.5 px-4">
              ${row.status === 'Dikembalikan'
                ? `<span class="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Dikembalikan</span>`
                : isOverdue
                  ? `<span class="px-2.5 py-1 rounded-full bg-rose-600 text-white text-xs font-extrabold">DEADLINE TERLEWAT</span>`
                  : `<span class="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">Dipinjam</span>`
              }
            </td>
          </tr>
        `;
      }).join('');

      document.getElementById('stat-overdue').textContent = overdueCount;
      document.getElementById('stat-active').textContent = list.filter((r) => r.status === 'Dipinjam').length;
    } catch (err) {
      showToast('Gagal Memuat Peminjaman', err.message, 'error');
    }
  }

  // Muat Daftar Buku (Tereplikasi di Pusat & Cabang)
  async function loadAdminBooks() {
    try {
      const res = await apiRequest('/books');
      const tbody = document.getElementById('admin-books-tbody');
      document.getElementById('stat-books').textContent = res.data.length;

      tbody.innerHTML = res.data.map((b) => `
        <tr class="hover:bg-slate-50">
          <td class="py-3.5 px-4 font-mono text-xs font-bold">${b.id}</td>
          <td class="py-3.5 px-4 font-bold text-slate-900">${b.title}</td>
          <td class="py-3.5 px-4 text-slate-600">${b.author}</td>
          <td class="py-3.5 px-4 text-xs">${b.category}</td>
          <td class="py-3.5 px-4 font-bold">${b.stock} eks</td>
          <td class="py-3.5 px-4">
            <span class="px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">Synced (Pusat & Cabang)</span>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      showToast('Gagal Memuat Buku', err.message, 'error');
    }
  }

  // Muat Daftar Anggota
  async function loadAdminMembers() {
    try {
      const res = await apiRequest('/admin/members');
      const tbody = document.getElementById('admin-members-tbody');
      document.getElementById('stat-members').textContent = res.data.length;

      tbody.innerHTML = res.data.map((m) => `
        <tr class="hover:bg-slate-50">
          <td class="py-3.5 px-4 font-mono text-xs font-bold">${m.id}</td>
          <td class="py-3.5 px-4 font-bold text-slate-900">${m.name}</td>
          <td class="py-3.5 px-4 font-mono text-xs">${m.nim}</td>
          <td class="py-3.5 px-4 text-slate-600">${m.email}</td>
          <td class="py-3.5 px-4">
            <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${m.home_branch === 'Pusat' ? 'bg-indigo-100 text-indigo-800' : 'bg-teal-100 text-teal-800'}">
              Perpus ${m.home_branch}
            </span>
          </td>
        </tr>
      `).join('');
    } catch (err) {
      showToast('Gagal Memuat Anggota', err.message, 'error');
    }
  }

  // Tambah Buku Baru (Replikasi)
  document.getElementById('form-add-book').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiRequest('/books', {
        method: 'POST',
        body: JSON.stringify({
          title: document.getElementById('book-title').value.trim(),
          author: document.getElementById('book-author').value.trim(),
          category: document.getElementById('book-category').value.trim(),
          stock: parseInt(document.getElementById('book-stock').value, 10) || 1
        })
      });
      e.target.reset();
      showToast('Buku Ditambahkan', 'Buku berhasil disimpan & direplikasi ke Pusat dan Cabang.', 'success');
      loadAdminBooks();
    } catch (err) {
      showToast('Gagal Menambah Buku', err.message, 'error');
    }
  });

  await Promise.all([loadAdminBorrowings(), loadAdminBooks(), loadAdminMembers()]);
});
