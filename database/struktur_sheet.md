# Struktur Data & Tabel `DB_KletakKletik`

Dokumen ini merinci skema 14 entitas pada sistem **Kletak-Kletik Snack** sesuai Blueprint Bagian 7 (Model Data).

| Entitas / Sheet | Kolom Utama | Relasi & Keterangan |
|---|---|---|
| `Users` | `id`, `nama_lengkap`, `email`, `phone`, `password_hash`, `salt`, `role`, `created_at` | 1 user memiliki banyak `Orders` dan `Sessions` |
| `Sessions` | `token`, `user_id`, `expires_at` | Masa berlaku 24 jam, diverifikasi di server |
| `Products` | `id`, `nama_produk`, `kategori`, `harga`, `hpp`, `stok`, `stok_minimum`, `foto_url`, `deskripsi`, `berat_gram`, `is_active` | Dipakai oleh `OrderItems` dan `StockMovements` |
| `Orders` | `id`, `order_number`, `user_id`, `customer_name`, `status`, `pengambilan`, `alamat_kirim`, `lokasi_toko`, `tanggal_pesanan`, `kode_kupon`, `diskon`, `subtotal`, `ongkir`, `total`, `catatan`, `status_history`, `created_at` | 1 order memiliki banyak `OrderItems` dan `Payments` |
| `OrderItems` | `id`, `order_id`, `product_id`, `nama_produk`, `quantity`, `harga_satuan`, `hpp_satuan`, `subtotal` | Penghubung `Orders` dan `Products` |
| `Payments` | `id`, `order_id`, `metode`, `jumlah`, `status`, `bukti_url`, `catatan_verifikasi`, `verified_by`, `created_at` | Mendukung `TRANSFER_BANK`, `QRIS`, `EWALLET`, dan `COD` |
| `StockMovements` | `id`, `product_id`, `product_name`, `tipe`, `quantity`, `stok_sebelum`, `stok_sesudah`, `keterangan`, `created_by`, `created_at` | Kartu stok untuk `MASUK`, `KELUAR_*`, dan `OPNAME` |
| `ChatRooms` | `id`, `customer_id`, `customer_name`, `seller_id`, `last_message_at` | 1 room memiliki banyak `ChatMessages` |
| `ChatMessages` | `id`, `room_id`, `sender_id`, `sender_name`, `sender_role`, `message`, `is_read`, `created_at` | Mendukung polling bertahap dengan parameter `afterId` |
| `ChartOfAccounts` | `code`, `nama_akun`, `tipe`, `kategori`, `saldo_normal` | Bagan akun standar akuntansi UMKM |
| `JournalEntries` | `id`, `entry_number`, `tanggal`, `deskripsi`, `reference_id`, `reference_type`, `created_at` | 1 entry memiliki minimal 2 `JournalLines` |
| `JournalLines` | `id`, `journal_entry_id`, `account_code`, `debit`, `credit` | Invarian wajib: `SUM(debit) == SUM(credit)` |
| `AuditLog` | `id`, `user_id`, `user_name`, `action`, `entity`, `entity_id`, `old_value`, `new_value`, `created_at` | Mencatat seluruh mutasi status, stok, pembayaran, dan pengaturan |
| `Settings` | `nama_toko`, `jam_buka`, `minimum_order`, `tarif_ongkir`, `rekening_bank`, `qris_info`, `ewallet_info`, `lokasi_toko_list`, `whatsapp_number`, `maps_url`, `batas_expire_jam`, `kupon_list` | Konfigurasi toko dan promosi |
