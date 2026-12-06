CREATE DATABASE IF NOT EXISTS db_perpus_pusat;
CREATE DATABASE IF NOT EXISTS db_perpus_cabang;

-- =========================================================================
-- 1. TABEL MASTER BUKU (DIREPLIKASI IDENTIK DI PUSAT & CABANG)
-- =========================================================================
DROP TABLE IF EXISTS db_perpus_pusat.books;
CREATE TABLE db_perpus_pusat.books (
  id VARCHAR(20) PRIMARY KEY,
  title VARCHAR(255) NOT NULL,
  author VARCHAR(150) NOT NULL,
  category VARCHAR(100) NOT NULL,
  year INT NOT NULL,
  stock INT NOT NULL DEFAULT 0,
  description TEXT
);

DROP TABLE IF EXISTS db_perpus_cabang.books;
CREATE TABLE db_perpus_cabang.books LIKE db_perpus_pusat.books;

-- =========================================================================
-- 2. TABEL MASTER ANGGOTA (DIREPLIKASI IDENTIK DI PUSAT & CABANG)
-- =========================================================================
DROP TABLE IF EXISTS db_perpus_pusat.members;
CREATE TABLE db_perpus_pusat.members (
  id VARCHAR(20) PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  nim VARCHAR(50) NOT NULL,
  home_branch ENUM('Pusat', 'Cabang') NOT NULL,
  password VARCHAR(255) NOT NULL,
  joined_date DATE NOT NULL
);

DROP TABLE IF EXISTS db_perpus_cabang.members;
CREATE TABLE db_perpus_cabang.members LIKE db_perpus_pusat.members;

-- =========================================================================
-- 3. TABEL PEMINJAMAN (FRAGMENTASI HORIZONTAL PER LOKASI TRANSAKSI)
-- =========================================================================
DROP TABLE IF EXISTS db_perpus_pusat.peminjaman;
CREATE TABLE db_perpus_pusat.peminjaman (
  id VARCHAR(20) PRIMARY KEY,
  member_id VARCHAR(20) NOT NULL,
  member_name VARCHAR(150) NOT NULL,
  book_id VARCHAR(20) NOT NULL,
  book_title VARCHAR(255) NOT NULL,
  borrow_date DATE NOT NULL,
  return_deadline DATE NOT NULL,
  actual_return_date DATE NULL,
  server_node ENUM('Pusat', 'Cabang') NOT NULL,
  status ENUM('Dipinjam', 'Dikembalikan') DEFAULT 'Dipinjam'
);

DROP TABLE IF EXISTS db_perpus_cabang.peminjaman;
CREATE TABLE db_perpus_cabang.peminjaman LIKE db_perpus_pusat.peminjaman;

-- =========================================================================
-- 4. DATA AWAL (SEED DATA)
-- =========================================================================
INSERT INTO db_perpus_pusat.books (id, title, author, category, year, stock, description) VALUES
('BK-001', 'Basis Data Terdistribusi: Konsep & Implementasi', 'Prof. Dr. Hendra Wijaya', 'Basis Data', 2024, 5, 'Membahas arsitektur replikasi data, fragmentasi horizontal & vertikal, serta transaksi terdistribusi.'),
('BK-002', 'Arsitektur Sistem Informasi Modern', 'Rina Kartika, M.Kom', 'Sistem Informasi', 2023, 4, 'Panduan perancangan sistem enterprise skala besar dengan pendekatan high-availability.'),
('BK-003', 'Algoritma & Struktur Data dengan JavaScript', 'Budi Raharjo', 'Pemrograman', 2024, 7, 'Implementasi praktis algoritma pencarian, pengurutan, graf, dan optimasi memori.'),
('BK-004', 'Jaringan Komputer & Cloud Infrastructure', 'Ahmad Fauzi, Ph.D', 'Jaringan', 2022, 3, 'Konsep routing antar server pusat dan cabang serta replikasi basis data lintas wilayah.'),
('BK-005', 'Filosofi Teras: Filsafat Yunani-Romawi Kuno', 'Henry Manampiring', 'Pengembangan Diri', 2019, 6, 'Penerapan filsafat Stoikisme dalam menghadapi tekanan hidup modern secara rasional.'),
('BK-006', 'Clean Code: Agile Software Craftsmanship', 'Robert C. Martin', 'Rekayasa Perangkat Lunak', 2020, 4, 'Standar penulisan kode bersih, modular, mudah dipelihara, dan terstruktur.');

-- Replikasi data buku ke Server Cabang
INSERT INTO db_perpus_cabang.books SELECT * FROM db_perpus_pusat.books;

INSERT INTO db_perpus_pusat.members (id, name, email, nim, home_branch, password, joined_date) VALUES
('MBR-001', 'Budi Santoso', 'budi@perpus.id', '2023101045', 'Pusat', '123', '2025-01-12'),
('MBR-002', 'Siti Nurhaliza', 'siti@perpus.id', '2023101088', 'Cabang', '123', '2025-02-04'),
('MBR-003', 'Andi Pratama', 'andi@perpus.id', '2022101019', 'Pusat', '123', '2024-09-20');

-- Replikasi data member ke Server Cabang
INSERT INTO db_perpus_cabang.members SELECT * FROM db_perpus_pusat.members;

-- Fragmentasi Horizontal: Peminjaman Pusat masuk ke db_perpus_pusat
INSERT INTO db_perpus_pusat.peminjaman VALUES
('TRX-1001', 'MBR-001', 'Budi Santoso', 'BK-001', 'Basis Data Terdistribusi: Konsep & Implementasi', DATE_SUB(CURDATE(), INTERVAL 2 DAY), DATE_ADD(CURDATE(), INTERVAL 5 DAY), NULL, 'Pusat', 'Dipinjam'),
('TRX-1003', 'MBR-003', 'Andi Pratama', 'BK-002', 'Arsitektur Sistem Informasi Modern', DATE_SUB(CURDATE(), INTERVAL 12 DAY), DATE_SUB(CURDATE(), INTERVAL 4 DAY), NULL, 'Pusat', 'Dipinjam');

-- Fragmentasi Horizontal: Peminjaman Cabang masuk ke db_perpus_cabang
INSERT INTO db_perpus_cabang.peminjaman VALUES
('TRX-1002', 'MBR-001', 'Budi Santoso', 'BK-005', 'Filosofi Teras: Filsafat Yunani-Romawi Kuno', DATE_SUB(CURDATE(), INTERVAL 5 DAY), DATE_ADD(CURDATE(), INTERVAL 2 DAY), NULL, 'Cabang', 'Dipinjam'),
('TRX-1004', 'MBR-002', 'Siti Nurhaliza', 'BK-004', 'Jaringan Komputer & Cloud Infrastructure', DATE_SUB(CURDATE(), INTERVAL 10 DAY), DATE_SUB(CURDATE(), INTERVAL 2 DAY), NULL, 'Cabang', 'Dipinjam');

