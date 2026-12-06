document.addEventListener('DOMContentLoaded', async () => {
  const session = requireRole('member');
  if (!session) return;

  const member = session.user;
  const greetingEl = document.getElementById('member-greeting');
  if (greetingEl) greetingEl.textContent = member.name;

  // =========================================================================
  // 1. LOGIKA HALAMAN DASHBOARD MEMBER (dashboard-member.html)
  // =========================================================================
  const booksGrid = document.getElementById('books-grid');
  if (booksGrid) {
    let allBooks = [];
    const searchInput = document.getElementById('search-book-input');

    function renderBooks(list) {
      if (list.length === 0) {
        booksGrid.innerHTML = `<div class="col-span-full bg-white p-8 rounded-2xl border text-center text-slate-500">Buku tidak ditemukan.</div>`;
        return;
      }

      booksGrid.innerHTML = list.map((book) => `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition flex flex-col justify-between p-5">
          <div>
            <div class="flex items-center justify-between mb-3">
              <span class="px-2.5 py-1 rounded-md bg-blue-50 text-blue-700 font-mono text-xs font-bold">${book.id}</span>
              <span class="px-2.5 py-1 rounded-full text-xs font-bold ${book.stock > 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}">
                ${book.stock > 0 ? `Stok: ${book.stock}` : 'Habis'}
              </span>
            </div>
            <span class="text-[11px] font-bold uppercase tracking-wider text-slate-400">${book.category}</span>
            <h3 class="text-base font-bold text-slate-900 mt-1">${book.title}</h3>
            <p class="text-xs font-medium text-slate-600 mt-1">${book.author} (${book.year})</p>
            <p class="text-xs text-slate-500 mt-2 line-clamp-3">${book.description || ''}</p>
          </div>
          <div class="pt-4 mt-4 border-t border-slate-100">
            <a href="peminjaman.html?bookId=${encodeURIComponent(book.id)}"
              class="w-full py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition ${book.stock > 0 ? 'bg-blue-600 hover:bg-blue-700 text-white shadow-sm' : 'bg-slate-200 text-slate-400 pointer-events-none'}">
              <span>${book.stock > 0 ? 'Pinjam Buku' : 'Stok Habis'}</span>
            </a>
          </div>
        </div>
      `).join('');
    }

    try {
      const res = await apiRequest('/books');
      allBooks = res.data;
      renderBooks(allBooks);
    } catch (err) {
      showToast('Gagal Memuat Buku', err.message, 'error');
    }

    searchInput.addEventListener('input', (e) => {
      const q = e.target.value.toLowerCase();
      const filtered = allBooks.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          b.author.toLowerCase().includes(q) ||
          b.category.toLowerCase().includes(q) ||
          b.id.toLowerCase().includes(q)
      );
      renderBooks(filtered);
    });
  }

  // =========================================================================
  // 2. LOGIKA HALAMAN PEMINJAMAN BUKU (peminjaman.html)
  // =========================================================================
  const borrowForm = document.getElementById('form-peminjaman');
  if (borrowForm) {
    const params = new URLSearchParams(window.location.search);
    const preselectedBookId = params.get('bookId');

    const bookSelect = document.getElementById('borrow-book-select');
    const memberInput = document.getElementById('borrow-member-name');
    const serverSelect = document.getElementById('borrow-server-node');
    const borrowDateInput = document.getElementById('borrow-date');
    const returnDeadlineInput = document.getElementById('return-deadline');

    // Prefill data member, cabang default, tanggal hari ini, & deadline +7 hari
    memberInput.value = `${member.name} (${member.id})`;
    serverSelect.value = member.home_branch || 'Pusat';
    borrowDateInput.value = getTodayISO();
    returnDeadlineInput.value = addDaysISO(7);
    returnDeadlineInput.min = getTodayISO();

    let booksCache = [];
    try {
      const res = await apiRequest('/books');
      booksCache = res.data;
      bookSelect.innerHTML = booksCache.map((b) => `
        <option value="${b.id}" ${b.id === preselectedBookId ? 'selected' : ''} ${b.stock <= 0 ? 'disabled' : ''}>
          [${b.id}] ${b.title} (Stok: ${b.stock})
        </option>
      `).join('');
    } catch (err) {
      showToast('Gagal Memuat Katalog', err.message, 'error');
    }

    borrowForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const selectedBook = booksCache.find((b) => b.id === bookSelect.value);
      if (!selectedBook) return;

      try {
        await apiRequest('/borrow', {
          method: 'POST',
          body: JSON.stringify({
            member_id: member.id,
            member_name: member.name,
            book_id: selectedBook.id,
            book_title: selectedBook.title,
            borrow_date: borrowDateInput.value,
            return_deadline: returnDeadlineInput.value,
            server_node: serverSelect.value
          })
        });
        showToast('Berhasil Dipinjam', 'Buku berhasil dipinjam. Mengalihkan ke profil...', 'success');
        setTimeout(() => {
          window.location.href = 'profil-member.html';
        }, 900);
      } catch (err) {
        showToast('Peminjaman Gagal', err.message, 'error');
      }
    });
  }

  // =========================================================================
  // 3. LOGIKA HALAMAN PROFIL MEMBER (profil-member.html)
  // =========================================================================
  const activeLoansContainer = document.getElementById('active-loans-list');
  if (activeLoansContainer) {
    document.getElementById('profile-name').textContent = member.name;
    document.getElementById('profile-email').textContent = member.email;
    document.getElementById('profile-nim').textContent = member.nim;
    document.getElementById('profile-id').textContent = member.id;
    document.getElementById('profile-branch').textContent = `Perpustakaan ${member.home_branch}`;

    async function loadMemberLoans() {
      try {
        const res = await apiRequest(`/borrowings/member/${encodeURIComponent(member.id)}`);
        const activeLoans = res.data.filter((item) => item.status === 'Dipinjam');

        if (activeLoans.length === 0) {
          activeLoansContainer.innerHTML = `
            <div class="p-8 text-center text-slate-500 text-sm">
              Anda tidak memiliki buku yang sedang dipinjam saat ini.
            </div>
          `;
          return;
        }

        activeLoansContainer.innerHTML = activeLoans.map((loan) => {
          const daysLeft = getDaysDiffFromToday(loan.return_deadline);
          const isOverdue = daysLeft < 0;
          return `
            <div class="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${isOverdue ? 'bg-rose-50/70' : ''}">
              <div class="space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2 py-0.5 rounded bg-slate-100 font-mono text-xs font-bold text-slate-700">${loan.id}</span>
                  <span class="px-2.5 py-0.5 rounded-full text-xs font-bold ${loan.server_node === 'Pusat' ? 'bg-indigo-100 text-indigo-800' : 'bg-teal-100 text-teal-800'}">
                    Server ${loan.server_node}
                  </span>
                  ${isOverdue
                    ? `<span class="px-2.5 py-0.5 rounded-full bg-rose-600 text-white text-xs font-bold">Terlambat ${Math.abs(daysLeft)} Hari</span>`
                    : `<span class="px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">Deadline: ${formatDateID(loan.return_deadline)}</span>`
                  }
                </div>
                <h4 class="text-base font-bold text-slate-900">${loan.book_title}</h4>
                <p class="text-xs text-slate-600">
                  Dipinjam: <strong>${formatDateID(loan.borrow_date)}</strong> •
                  Deadline Pengembalian: <strong class="${isOverdue ? 'text-rose-700' : ''}">${formatDateID(loan.return_deadline)}</strong>
                </p>
              </div>
              <button
                onclick="returnBorrowedBook('${loan.id}', '${loan.server_node}', '${loan.book_id}')"
                class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition shrink-0">
                Kembalikan Buku
              </button>
            </div>
          `;
        }).join('');
      } catch (err) {
        showToast('Gagal Memuat Pinjaman', err.message, 'error');
      }
    }

    window.returnBorrowedBook = async (trxId, serverNode, bookId) => {
      try {
        await apiRequest(`/return/${encodeURIComponent(trxId)}`, {
          method: 'PUT',
          body: JSON.stringify({ server_node: serverNode, book_id: bookId })
        });
        showToast('Buku Dikembalikan', 'Terima kasih, buku telah dikembalikan.', 'success');
        loadMemberLoans();
      } catch (err) {
        showToast('Gagal Mengembalikan', err.message, 'error');
      }
    };

    loadMemberLoans();
  }
});
