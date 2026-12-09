const express = require('express');
const mysql = require('mysql2/promise');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// Koneksi MySQL Server Perpus Pusat
const poolPusat = mysql.createPool({
  host: '127.0.0.1',
  user: 'root',
  password: 'Rumahkyta1',
  database: 'db_perpus_pusat',
  allowPublicKeyRetrieval: true,
  ssl: false,
  waitForConnections: true,
  connectionLimit: 10
});

// Koneksi MySQL Server Perpus Cabang
const poolCabang = mysql.createPool({
  host: '127.0.0.1',
  user: 'root',
  password: 'Rumahkyta1',
  database: 'db_perpus_cabang',
  allowPublicKeyRetrieval: true,
  ssl: false,
  waitForConnections: true,
  connectionLimit: 10
});

// 1. Endpoint Autentikasi (Member & Default Admin)
app.post('/api/login', async (req, res) => {
  const { role, email, username, password } = req.body;

  if (role === 'admin') {
    if (username === 'admin' && password === 'admin') {
      return res.json({
        success: true,
        role: 'admin',
        user: { username: 'admin', name: 'Administrator Sistem Pusat' }
      });
    }
    return res.status(401).json({ success: false, message: 'Username atau password admin salah.' });
  }

  try {
    let rows;
    try {
      [rows] = await poolPusat.query(
        'SELECT id, name, email, nim, home_branch, joined_date FROM members WHERE email = ? AND password = ?',
        [email, password]
      );
    } catch (errPusat) {
      // Failover ke Server Cabang berkat Replikasi
      [rows] = await poolCabang.query(
        'SELECT id, name, email, nim, home_branch, joined_date FROM members WHERE email = ? AND password = ?',
        [email, password]
      );
    }

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Email atau password member tidak ditemukan.' });
    }
    res.json({ success: true, role: 'member', user: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 2. Registrasi Member Baru (REPLIKASI ke Pusat & Cabang)
app.post('/api/register', async (req, res) => {
  const { name, email, nim, home_branch, password } = req.body;
  try {
    const [existing] = await poolPusat.query('SELECT id FROM members WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Email sudah terdaftar.' });
    }

    const [countRows] = await poolPusat.query('SELECT COUNT(*) AS total FROM members');
    const id = `MBR-${String(countRows[0].total + 1).padStart(3, '0')}`;
    const joined_date = new Date().toISOString().split('T')[0];

    const sql = 'INSERT INTO members (id, name, email, nim, home_branch, password, joined_date) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const params = [id, name, email, nim, home_branch, password, joined_date];

    await Promise.all([
      poolPusat.query(sql, params),
      poolCabang.query(sql, params)
    ]);

    res.json({
      success: true,
      role: 'member',
      user: { id, name, email, nim, home_branch, joined_date }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 3. Ambil Daftar Buku (Replikasi dengan Failover)
app.get('/api/books', async (req, res) => {
  try {
    let rows;
    try {
      [rows] = await poolPusat.query('SELECT * FROM books ORDER BY id ASC');
    } catch (e) {
      [rows] = await poolCabang.query('SELECT * FROM books ORDER BY id ASC');
    }
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 4. Tambah Buku Baru oleh Admin (REPLIKASI ke Pusat & Cabang)
app.post('/api/books', async (req, res) => {
  const { title, author, category, year, stock, description } = req.body;
  try {
    const [countRows] = await poolPusat.query('SELECT COUNT(*) AS total FROM books');
    const id = `BK-${String(countRows[0].total + 1).padStart(3, '0')}`;

    const sql = 'INSERT INTO books (id, title, author, category, year, stock, description) VALUES (?, ?, ?, ?, ?, ?, ?)';
    const params = [id, title, author, category, year || new Date().getFullYear(), stock, description || 'Koleksi tereplikasi Pusat & Cabang.'];

    await Promise.all([
      poolPusat.query(sql, params),
      poolCabang.query(sql, params)
    ]);

    res.json({ success: true, message: 'Buku berhasil ditambahkan & direplikasi ke kedua server.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 5. Peminjaman Buku (FRAGMENTASI HORIZONTAL sesuai server_node)
app.post('/api/borrow', async (req, res) => {
  const { member_id, member_name, book_id, book_title, borrow_date, return_deadline, server_node } = req.body;
  const targetPool = server_node === 'Cabang' ? poolCabang : poolPusat;

  try {
    const [bookRows] = await poolPusat.query('SELECT stock FROM books WHERE id = ?', [book_id]);
    if (bookRows.length === 0 || bookRows[0].stock <= 0) {
      return res.status(400).json({ success: false, message: 'Stok buku tidak tersedia.' });
    }

    const id = `TRX-${Date.now().toString().slice(-5)}`;
    const insertSql = `
      INSERT INTO peminjaman (id, member_id, member_name, book_id, book_title, borrow_date, return_deadline, server_node, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Dipinjam')
    `;
    await targetPool.query(insertSql, [
      id, member_id, member_name, book_id, book_title, borrow_date, return_deadline, server_node
    ]);

    // Sinkronisasi pengurangan stok secara replikasi di kedua server
    await Promise.all([
      poolPusat.query('UPDATE books SET stock = stock - 1 WHERE id = ? AND stock > 0', [book_id]),
      poolCabang.query('UPDATE books SET stock = stock - 1 WHERE id = ? AND stock > 0', [book_id])
    ]);

    res.json({ success: true, message: `Peminjaman dicatat di Server ${server_node}.` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 6. Pengembalian Buku oleh Member
app.put('/api/return/:id', async (req, res) => {
  const { id } = req.params;
  const { server_node, book_id } = req.body;
  const targetPool = server_node === 'Cabang' ? poolCabang : poolPusat;

  try {
    await targetPool.query(
      "UPDATE peminjaman SET status = 'Dikembalikan', actual_return_date = CURDATE() WHERE id = ?",
      [id]
    );

    // Sinkronisasi penambahan stok secara replikasi di kedua server
    await Promise.all([
      poolPusat.query('UPDATE books SET stock = stock + 1 WHERE id = ?', [book_id]),
      poolCabang.query('UPDATE books SET stock = stock + 1 WHERE id = ?', [book_id])
    ]);

    res.json({ success: true, message: 'Buku berhasil dikembalikan.' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 7. Ambil Riwayat Peminjaman Member (Gabungan Fragmen Pusat & Cabang)
app.get('/api/borrowings/member/:memberId', async (req, res) => {
  const { memberId } = req.params;
  try {
    const [pusatRows] = await poolPusat.query('SELECT * FROM peminjaman WHERE member_id = ?', [memberId]);
    const [cabangRows] = await poolCabang.query('SELECT * FROM peminjaman WHERE member_id = ?', [memberId]);
    const combined = [...pusatRows, ...cabangRows].sort((a, b) => new Date(b.borrow_date) - new Date(a.borrow_date));
    res.json({ success: true, data: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 8. Admin: Ambil Semua Peminjaman (Federated Query Pusat + Cabang)
app.get('/api/admin/borrowings', async (req, res) => {
  try {
    const [pusatRows] = await poolPusat.query('SELECT * FROM peminjaman');
    const [cabangRows] = await poolCabang.query('SELECT * FROM peminjaman');
    const combined = [...pusatRows, ...cabangRows].sort((a, b) => new Date(b.borrow_date) - new Date(a.borrow_date));
    res.json({ success: true, data: combined });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// 9. Admin: Ambil Daftar Anggota
app.get('/api/admin/members', async (req, res) => {
  try {
    const [rows] = await poolPusat.query('SELECT id, name, email, nim, home_branch, joined_date FROM members ORDER BY id ASC');
    res.json({ success: true, data: rows });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

const PORT = 3003;
app.listen(PORT, () => {
  console.log(`Server SIPERPUS Nusantara berjalan di http://localhost:${PORT}`);
});

