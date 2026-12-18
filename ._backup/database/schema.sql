-- Skema Relasional DB_KletakKletik (Referensi SQL untuk Struktur Data Blueprint)

CREATE TABLE users (
  id VARCHAR(64) PRIMARY KEY,
  username VARCHAR(40) UNIQUE,
  nama_lengkap VARCHAR(100) NOT NULL,
  email VARCHAR(120) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  password_hash TEXT NOT NULL,
  salt VARCHAR(64) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('PELANGGAN', 'ADMIN', 'STAFF_GUDANG', 'OWNER')),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE sessions (
  token VARCHAR(128) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMP NOT NULL
);

CREATE TABLE products (
  id VARCHAR(64) PRIMARY KEY,
  nama_produk VARCHAR(120) NOT NULL,
  kategori VARCHAR(40) NOT NULL,
  harga INTEGER NOT NULL CHECK (harga > 0),
  hpp INTEGER NOT NULL CHECK (hpp >= 0),
  stok INTEGER NOT NULL CHECK (stok >= 0),
  stok_minimum INTEGER NOT NULL DEFAULT 5,
  foto_url TEXT,
  deskripsi TEXT NOT NULL,
  berat_gram INTEGER NOT NULL DEFAULT 250,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE orders (
  id VARCHAR(64) PRIMARY KEY,
  order_number VARCHAR(32) NOT NULL UNIQUE,
  user_id VARCHAR(64) NOT NULL REFERENCES users(id),
  status VARCHAR(24) NOT NULL,
  pengambilan VARCHAR(16) NOT NULL CHECK (pengambilan IN ('DIANTAR', 'DIAMBIL')),
  alamat_kirim TEXT,
  lokasi_toko VARCHAR(200),
  tanggal_pesanan DATE NOT NULL,
  kode_kupon VARCHAR(40),
  diskon INTEGER NOT NULL DEFAULT 0,
  subtotal INTEGER NOT NULL,
  ongkir INTEGER NOT NULL DEFAULT 0,
  total INTEGER NOT NULL,
  catatan TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE order_items (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id VARCHAR(64) NOT NULL REFERENCES products(id),
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  harga_satuan INTEGER NOT NULL,
  hpp_satuan INTEGER NOT NULL,
  subtotal INTEGER NOT NULL
);

CREATE TABLE payments (
  id VARCHAR(64) PRIMARY KEY,
  order_id VARCHAR(64) NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  metode VARCHAR(24) NOT NULL CHECK (metode IN ('TRANSFER_BANK', 'QRIS', 'EWALLET', 'COD')),
  jumlah INTEGER NOT NULL,
  status VARCHAR(24) NOT NULL,
  bukti_url TEXT,
  catatan_verifikasi TEXT,
  verified_by VARCHAR(100),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE stock_movements (
  id VARCHAR(64) PRIMARY KEY,
  product_id VARCHAR(64) NOT NULL REFERENCES products(id),
  tipe VARCHAR(24) NOT NULL,
  quantity INTEGER NOT NULL,
  stok_sebelum INTEGER NOT NULL,
  stok_sesudah INTEGER NOT NULL,
  keterangan TEXT NOT NULL,
  created_by VARCHAR(100) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE chart_of_accounts (
  code VARCHAR(10) PRIMARY KEY,
  nama_akun VARCHAR(100) NOT NULL,
  tipe VARCHAR(20) NOT NULL,
  kategori VARCHAR(60) NOT NULL,
  saldo_normal VARCHAR(10) NOT NULL CHECK (saldo_normal IN ('DEBIT', 'KREDIT'))
);

CREATE TABLE journal_entries (
  id VARCHAR(64) PRIMARY KEY,
  entry_number VARCHAR(32) NOT NULL UNIQUE,
  tanggal DATE NOT NULL,
  deskripsi TEXT NOT NULL,
  reference_id VARCHAR(64),
  reference_type VARCHAR(40),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE journal_lines (
  id VARCHAR(64) PRIMARY KEY,
  journal_entry_id VARCHAR(64) NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  account_code VARCHAR(10) NOT NULL REFERENCES chart_of_accounts(code),
  debit INTEGER NOT NULL DEFAULT 0,
  credit INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE audit_log (
  id VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(64) NOT NULL,
  user_name VARCHAR(100) NOT NULL,
  action VARCHAR(64) NOT NULL,
  entity VARCHAR(64) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  old_value TEXT,
  new_value TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
