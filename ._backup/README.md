# Kletak-Kletik Snack — Aplikasi Web PWA Digitalisasi UMKM

Aplikasi web **Progressive Web App (PWA)** untuk digitalisasi operasional UMKM camilan tradisional **Kletak-Kletik Snack**: pemesanan produk, pelacakan status pesanan berbasis *state machine*, chat penjual-pelanggan (*polling*), manajemen stok gudang, serta sistem akuntansi *double-entry* dan laporan keuangan standar akuntansi Indonesia.

> **Identitas Tugas UTS Pemrograman Website**  
> **Nama:** Fitriani Lestari  
> **NIM:** 60225030  
> **Arsitektur:** Modular Monolith (React + TypeScript + Vite PWA + Express Modular Services + EventBus + Repository Pattern)

---

## Daftar Fitur Utama (Sesuai Blueprint & RBAC)

### 1. Pelanggan (`PELANGGAN`)
- **Katalog Produk & Pencarian:** Filter kategori (`Keripik`, `Peyek`, `Klasik`, `Pedas`, `Paket`), pencarian nama/deskripsi, detail produk, dan status ketersediaan stok (`Tersedia`, `Stok Menipis`, `Habis`).
- **Keranjang & Checkout:** Tersimpan di `localStorage`, validasi minimum order dari pengaturan toko, tanggal pesanan (`<input type="date">`), pilihan **Diantar Kurir** (input alamat + tarif ongkir) atau **Ambil di Toko** (pilih lokasi gerai, gratis ongkir), kupon diskon (`KLETAK10`, `HEMAT5000`), serta metode bayar (`Transfer Bank`, `QRIS`, `E-Wallet`, atau `COD` khusus pengantaran).
- **Pembayaran & Pelacakan Status:** Unggah bukti pembayaran (JPG/PNG maks 2 MB) dan unggah ulang jika ditolak, pelacakan *state machine* visual (`PENDING -> DIKONFIRMASI -> DISIAPKAN -> DIKEMAS -> SIAP_DIANTAR/DIAMBIL -> SELESAI`), pembatalan pesanan `PENDING`, dan cetak **Invoice** (`window.print()`).
- **Chat Penjual — Pelanggan:** Polling otomatis tiap 5 detik menggunakan `afterId` hanya saat tab aktif, riwayat chat persisten, serta tautan *click-to-chat* WhatsApp.
- **PWA & Offline-Tolerant:** Dapat diinstal (*Add to Home Screen*), memiliki ikon PWA (`192x192`, `512x512`, `maskable`), dan menyimpan cache katalog terakhir untuk mode offline baca-saja.

### 2. Penjual / Admin (`ADMIN`)
- **Verifikasi Pembayaran:** Memeriksa bukti bayar pelanggan; aksi **Verifikasi** secara atomik mengurangi stok dan memicu `EventBus` (`OrderConfirmed`) untuk mencatat jurnal penjualan & HPP secara otomatis.
- **CRUD Produk:** Tambah produk baru, edit harga/HPP/stok minimum, serta aktif/nonaktifkan produk.
- **Manajemen Pesanan & Trigger Harian:** Memproses status pesanan hingga selesai serta menjalankan pemeriksaan harian (*expire* pesanan `PENDING` melewati batas waktu + cek stok minimum).

### 3. Staff Gudang (`STAFF_GUDANG`)
- **Manajemen Stok & Kartu Stok:** Mencatat stok masuk (*restock*), stok keluar (rusak/kedaluwarsa), dan stok opname fisik dengan pencatatan `stok_sebelum` → `stok_sesudah` di `StockMovements`.
- **Peringatan Stok Minimum:** Pemantauan otomatis produk dengan `stok <= stok_minimum`.
- **Pembaruan Status Produksi:** Mengubah status pesanan (`DISIAPKAN` → `DIKEMAS` → `SIAP_DIANTAR` / `SIAP_DIAMBIL`).

### 4. Pemilik Usaha (`OWNER`)
- **Akuntansi Double-Entry:** Bagan Akun (*Chart of Accounts*), Jurnal Umum otomatis & manual (validasi `Debit === Kredit`), Buku Besar per akun, dan Neraca Saldo (*Trial Balance*).
- **Laporan Keuangan Lengkap & Grafik:**
  - Laporan Laba Rugi (*Income Statement*)
  - Laporan Perubahan Modal (*Equity Statement*)
  - Neraca (*Balance Sheet* dengan validasi keseimbangan `Aset = Liabilitas + Ekuitas`)
  - Laporan Arus Kas (*Cash Flow*)
  - Laporan & Grafik Penjualan per Produk (`Chart.js`)
- **Audit Log & Pengaturan Toko:** Riwayat perubahan status/stok/pembayaran serta konfigurasi tarif ongkir, minimum order, rekening bank, QRIS, dan jam operasional.

---

## Struktur Direktori Proyek

```text
kletak-kletik-snack/
├── server.ts                          # Entry point server Express + Vite middleware (Port 3000)
├── server/
│   ├── core/                          # Exception, EventBus, Security (scrypt, XSS, formula injection), API Router
│   ├── models/                        # State machine Order, Payment, StockStatus, JournalEntry validator
│   ├── repository/                    # DataRepository (abstraksi penyimpanan + write lock)
│   ├── services/                      # Auth, Product, Inventory, Order, Payment, Chat, Accounting, Report, Audit, Settings
│   ├── types/                         # Tipe domain TypeScript
│   └── tests/                         # Unit test otomatis (node:test via tsx)
├── src/
│   ├── components/                    # Navbar, StorefrontPage, CartDrawer, OrdersPage, ChatPage, AuthModal, PWA UI
│   │   └── admin/                     # OrdersVerificationPanel, InventoryProductsPanel, AccountingReportsPanel, AuditSettingsPanel
│   ├── hooks/                         # usePWAInstall, useOnlineStatus
│   ├── services/                      # api.ts (Bearer in-memory), cart.ts (localStorage + offline cache), format.ts
│   ├── types/                         # Tipe frontend
│   └── assets/images/                 # Aset fotografi produk UMKM
├── public/                            # Ikon PWA SVG & PNG (192x192, 512x512, maskable, apple-touch-icon)
├── database/                          # struktur_sheet.md & schema.sql
├── docs/uml/                          # Diagram UML Mermaid (State & Sequence)
└── .github/workflows/test.yml         # CI GitHub Actions (lint, test, build)
```

---

## Cara Menjalankan di Lokal

### Prasyarat
- **Node.js** versi 20 atau 22+
- **npm**

### Langkah Instalasi & Menjalankan
1. **Salin konfigurasi environment:**
   ```bash
   cp .env.example .env
   ```
2. **Instal dependensi:**
   ```bash
   npm install
   ```
3. **Jalankan mode pengembangan (Frontend + Backend pada Port 3000):**
   ```bash
   npm run dev
   ```
   Buka browser ke `http://localhost:3000`.
4. **Jalankan Unit Tests & Type Check:**
   ```bash
   npm run lint
   npm test
   ```
5. **Build produksi:**
   ```bash
   npm run build
   npm start
   ```

---

## Panduan Login & Aktivasi Akun (Pemisahan Portal)

Aplikasi memisahkan akses **Pelanggan** dan **Pengelola UMKM** demi keamanan dan kejelasan peran:
1. **Pelanggan (Login & Daftar dengan Email):**
   - Klik tombol **Masuk** pada navigasi atas -> pilih tab **Daftar Akun Baru** atau **Masuk Pelanggan** menggunakan alamat **email** dan kata sandi.
2. **Pengelola UMKM (`admin`, `gudang`, `owner` — Login dengan Username):**
   - Klik **Portal Pengelola** pada navigasi atas (atau *footer*).
   - Ketiga akun pengelola (`admin` untuk Admin/Penjual, `gudang` untuk Staff Gudang, dan `owner` untuk Owner) sudah terdaftar di awal sistem.
   - Kredensial awal dapat dikonfigurasi lewat *environment variable* (`ADMIN_PASSWORD`, `STAFF_PASSWORD`, `OWNER_PASSWORD` atau `ADMIN_PASSCODE` pada `.env`), atau diaktifkan langsung satu kali pada form **Aktivasi Password Awal Pengelola** saat pertama kali membuka Portal Pengelola.
   - Setelah aktif, masuk cukup memakai **username** (`admin` / `gudang` / `owner`) dan kata sandi.

---

## Keamanan & Pengendalian Mutu
- **Password Hashing:** `crypto.scryptSync` + 16-byte random salt per pengguna dengan verifikasi `crypto.timingSafeEqual`.
- **Sesi & RBAC:** Token acak 256-bit (masa berlaku 24 jam) disimpan di memori klien (`Authorization: Bearer`) dan divalidasi di setiap aksi *Router* server.
- **Anti Formula Injection & XSS:** Input teks berawalan `=`, `+`, `-`, `@` diawali tanda petik tunggal sebelum disimpan, dan seluruh tampilan menggunakan binding aman React.
- **Validasi Upload & Harga:** Bukti bayar dibatasi JPG/PNG maks 2 MB; harga, kupon, ongkir, dan stok selalu dihitung ulang di sisi server.
