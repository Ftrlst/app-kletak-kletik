import fs from 'node:fs';
import path from 'node:path';
import { ChartOfAccount, DatabaseSchema } from '../types/domain';

export const DEFAULT_COA: ChartOfAccount[] = [
  { code: '1101', nama_akun: 'Kas & Bank', tipe: 'ASET', kategori: 'Aset Lancar', saldo_normal: 'DEBIT' },
  { code: '1201', nama_akun: 'Piutang Usaha (COD)', tipe: 'ASET', kategori: 'Aset Lancar', saldo_normal: 'DEBIT' },
  { code: '1301', nama_akun: 'Persediaan Barang Dagang', tipe: 'ASET', kategori: 'Aset Lancar', saldo_normal: 'DEBIT' },
  { code: '2101', nama_akun: 'Hutang Usaha', tipe: 'LIABILITAS', kategori: 'Liabilitas Jangka Pendek', saldo_normal: 'KREDIT' },
  { code: '3101', nama_akun: 'Modal Pemilik', tipe: 'EKUITAS', kategori: 'Ekuitas', saldo_normal: 'KREDIT' },
  { code: '3201', nama_akun: 'Prive Pemilik', tipe: 'EKUITAS', kategori: 'Ekuitas', saldo_normal: 'DEBIT' },
  { code: '4101', nama_akun: 'Penjualan Snack', tipe: 'PENDAPATAN', kategori: 'Pendapatan Usaha', saldo_normal: 'KREDIT' },
  { code: '4102', nama_akun: 'Pendapatan Ongkos Kirim', tipe: 'PENDAPATAN', kategori: 'Pendapatan Lainnya', saldo_normal: 'KREDIT' },
  { code: '4201', nama_akun: 'Potongan Penjualan', tipe: 'PENDAPATAN', kategori: 'Kontra Pendapatan', saldo_normal: 'DEBIT' },
  { code: '5101', nama_akun: 'Harga Pokok Penjualan', tipe: 'BEBAN', kategori: 'Beban Pokok Penjualan', saldo_normal: 'DEBIT' },
  { code: '5201', nama_akun: 'Beban Operasional & Kemasan', tipe: 'BEBAN', kategori: 'Beban Operasional', saldo_normal: 'DEBIT' },
  { code: '5202', nama_akun: 'Beban Stok Rusak / Kedaluwarsa', tipe: 'BEBAN', kategori: 'Beban Operasional', saldo_normal: 'DEBIT' },
];

export function createInitialSeedData(): DatabaseSchema {
  const now = new Date();
  const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();
  const twoDaysAgo = new Date(now.getTime() - 48 * 60 * 60 * 1000).toISOString();
  const todayStr = now.toISOString().slice(0, 10);
  const yesterdayStr = yesterday.slice(0, 10);
  const twoDaysAgoStr = twoDaysAgo.slice(0, 10);

  return {
    users: [
      {
        id: 'user-admin',
        username: 'admin',
        nama_lengkap: 'Admin Penjual UMKM',
        email: 'admin@kletakkletik.internal',
        phone: '081200000001',
        password_hash: '',
        salt: '',
        role: 'ADMIN',
        created_at: twoDaysAgo,
      },
      {
        id: 'user-staff-gudang',
        username: 'gudang',
        nama_lengkap: 'Staff Gudang UMKM',
        email: 'gudang@kletakkletik.internal',
        phone: '081200000002',
        password_hash: '',
        salt: '',
        role: 'STAFF_GUDANG',
        created_at: twoDaysAgo,
      },
      {
        id: 'user-owner',
        username: 'owner',
        nama_lengkap: 'Owner UMKM',
        email: 'owner@kletakkletik.internal',
        phone: '081200000003',
        password_hash: '',
        salt: '',
        role: 'OWNER',
        created_at: twoDaysAgo,
      },
      {
        id: 'user-customer-sample',
        nama_lengkap: 'Siti Rahmawati',
        email: 'siti.pelanggan@contoh.id',
        phone: '081234567890',
        password_hash: '',
        salt: '',
        role: 'PELANGGAN',
        created_at: twoDaysAgo,
      },
    ],
    sessions: [],
    products: [
      {
        id: 'prod-1',
        nama_produk: 'Keripik Pisang Kepok Manis',
        kategori: 'Keripik',
        harga: 22000,
        hpp: 13000,
        stok: 45,
        stok_minimum: 10,
        foto_url: '/src/assets/images/snack_keripik_pisang_1796957310966.jpg',
        deskripsi: 'Irisan tipis pisang kepok pilihan digoreng renyah dengan balutan gula aren alami tanpa pengawet.',
        berat_gram: 250,
        is_active: true,
      },
      {
        id: 'prod-2',
        nama_produk: 'Peyek Kacang Tanah Daun Jeruk',
        kategori: 'Peyek',
        harga: 25000,
        hpp: 15000,
        stok: 36,
        stok_minimum: 10,
        foto_url: '/src/assets/images/snack_peyek_kacang_1796957311531.jpg',
        deskripsi: 'Adonan tepung beras berbumbu rempah kencur dan irisan daun jeruk dengan taburan kacang tanah melimpah.',
        berat_gram: 220,
        is_active: true,
      },
      {
        id: 'prod-3',
        nama_produk: 'Keripik Tempe Sagu Renyah',
        kategori: 'Peyek',
        harga: 24000,
        hpp: 14000,
        stok: 30,
        stok_minimum: 8,
        foto_url: '/src/assets/images/snack_peyek_tempe_1796957311769.jpg',
        deskripsi: 'Tempe kedelai fermentasi sagu diiris tipis dan digoreng garing dengan bumbu bawang ketumbar.',
        berat_gram: 200,
        is_active: true,
      },
      {
        id: 'prod-4',
        nama_produk: 'Keripik Singkong Balado Pedas',
        kategori: 'Keripik',
        harga: 19000,
        hpp: 11000,
        stok: 8,
        stok_minimum: 10,
        foto_url: '/src/assets/images/snack_keripik_singkong_1796957312187.jpg',
        deskripsi: 'Singkong mentega renyah dibalut sambal balado Padang manis pedas yang dimasak perlahan.',
        berat_gram: 250,
        is_active: true,
      },
      {
        id: 'prod-5',
        nama_produk: 'Rengginang Ketan Gurih Bawang',
        kategori: 'Klasik',
        harga: 28000,
        hpp: 16500,
        stok: 24,
        stok_minimum: 6,
        foto_url: '/src/assets/images/snack_rengginang_gurih_1796957313539.jpg',
        deskripsi: 'Beras ketan pulen dikukus bumbu bawang putih, dijemur alami, lalu digoreng mekar sempurna.',
        berat_gram: 300,
        is_active: true,
      },
      {
        id: 'prod-6',
        nama_produk: 'Basreng Daun Jeruk Ekstra Pedas',
        kategori: 'Pedas',
        harga: 21000,
        hpp: 12500,
        stok: 0,
        stok_minimum: 8,
        foto_url: '',
        deskripsi: 'Bakso ikan goreng iris tipis dengan racikan cabai rawit kering dan tumisan daun jeruk segar.',
        berat_gram: 200,
        is_active: true,
      },
      {
        id: 'prod-7',
        nama_produk: 'Paket Hampers Camilan Nusantara',
        kategori: 'Paket',
        harga: 89000,
        hpp: 54000,
        stok: 15,
        stok_minimum: 5,
        foto_url: '/src/assets/images/hero_snack_spread_1796957309223.jpg',
        deskripsi: 'Paket isi 4 varian unggulan (Keripik Pisang, Peyek Kacang, Keripik Tempe, Rengginang) dalam kotak anyaman.',
        berat_gram: 900,
        is_active: true,
      },
    ],
    orders: [
      {
        id: 'ord-sample-1',
        order_number: 'KK-202612-0001',
        user_id: 'user-customer-sample',
        customer_name: 'Siti Rahmawati',
        status: 'SELESAI',
        pengambilan: 'DIANTAR',
        alamat_kirim: 'Jl. Melati No. 14, Kec. Sukajadi, Bandung',
        lokasi_toko: '',
        tanggal_pesanan: yesterdayStr,
        kode_kupon: '',
        diskon: 0,
        subtotal: 92000,
        ongkir: 10000,
        total: 102000,
        catatan: 'Tolong dikemas kardus rapi untuk oleh-oleh.',
        status_history: [
          { status: 'PENDING', timestamp: yesterday, actor_name: 'Siti Rahmawati', note: 'Pesanan dibuat' },
          { status: 'DIKONFIRMASI', timestamp: yesterday, actor_name: 'Admin Toko', note: 'Pembayaran QRIS terverifikasi' },
          { status: 'DISIAPKAN', timestamp: yesterday, actor_name: 'Staff Gudang' },
          { status: 'DIKEMAS', timestamp: yesterday, actor_name: 'Staff Gudang' },
          { status: 'SIAP_DIANTAR', timestamp: yesterday, actor_name: 'Staff Gudang' },
          { status: 'SELESAI', timestamp: yesterday, actor_name: 'Admin Toko', note: 'Diterima pelanggan' },
        ],
        created_at: yesterday,
      },
    ],
    orderItems: [
      {
        id: 'oi-sample-1',
        order_id: 'ord-sample-1',
        product_id: 'prod-1',
        nama_produk: 'Keripik Pisang Kepok Manis',
        quantity: 2,
        harga_satuan: 22000,
        hpp_satuan: 13000,
        subtotal: 44000,
      },
      {
        id: 'oi-sample-2',
        order_id: 'ord-sample-1',
        product_id: 'prod-3',
        nama_produk: 'Keripik Tempe Sagu Renyah',
        quantity: 2,
        harga_satuan: 24000,
        hpp_satuan: 14000,
        subtotal: 48000,
      },
    ],
    payments: [
      {
        id: 'pay-sample-1',
        order_id: 'ord-sample-1',
        metode: 'QRIS',
        jumlah: 102000,
        status: 'PAID',
        bukti_url: '/src/assets/images/hero_snack_spread_1796957309223.jpg',
        catatan_verifikasi: 'Dana masuk sesuai nominal invoice.',
        verified_by: 'Admin Toko',
        created_at: yesterday,
      },
    ],
    stockMovements: [
      {
        id: 'sm-sample-1',
        product_id: 'prod-1',
        product_name: 'Keripik Pisang Kepok Manis',
        tipe: 'KELUAR_TERJUAL',
        quantity: 2,
        stok_sebelum: 47,
        stok_sesudah: 45,
        keterangan: 'Terjual pada pesanan KK-202612-0001',
        created_by: 'Sistem (OrderConfirmed)',
        created_at: yesterday,
      },
      {
        id: 'sm-sample-2',
        product_id: 'prod-3',
        product_name: 'Keripik Tempe Sagu Renyah',
        tipe: 'KELUAR_TERJUAL',
        quantity: 2,
        stok_sebelum: 32,
        stok_sesudah: 30,
        keterangan: 'Terjual pada pesanan KK-202612-0001',
        created_by: 'Sistem (OrderConfirmed)',
        created_at: yesterday,
      },
    ],
    chatRooms: [
      {
        id: 'room-sample-1',
        customer_id: 'user-customer-sample',
        customer_name: 'Siti Rahmawati',
        seller_id: 'seller-umkm',
        last_message_at: yesterday,
      },
    ],
    chatMessages: [
      {
        id: 'msg-sample-1',
        room_id: 'room-sample-1',
        sender_id: 'user-customer-sample',
        sender_name: 'Siti Rahmawati',
        sender_role: 'PELANGGAN',
        message: 'Halo kak, apakah Keripik Pisang Kepok ready untuk dikirim besok?',
        is_read: true,
        created_at: yesterday,
      },
      {
        id: 'msg-sample-2',
        room_id: 'room-sample-1',
        sender_id: 'seller-umkm',
        sender_name: 'Admin Kletak-Kletik',
        sender_role: 'ADMIN',
        message: 'Halo Kak Siti! Ready stok ya kak, produksi baru pagi ini. Silakan langsung checkout.',
        is_read: true,
        created_at: yesterday,
      },
    ],
    chartOfAccounts: DEFAULT_COA,
    journalEntries: [
      {
        id: 'je-sample-1',
        entry_number: 'JU-2026-0001',
        tanggal: twoDaysAgoStr,
        deskripsi: 'Setoran Modal Awal Kas & Persediaan Awal Produk UMKM',
        reference_id: 'INIT-MODAL',
        reference_type: 'MODAL_AWAL',
        created_at: twoDaysAgo,
      },
      {
        id: 'je-sample-2',
        entry_number: 'JU-2026-0002',
        tanggal: yesterdayStr,
        deskripsi: 'Penjualan Pesanan KK-202612-0001 (Siti Rahmawati)',
        reference_id: 'ord-sample-1',
        reference_type: 'ORDER_SALE',
        created_at: yesterday,
      },
      {
        id: 'je-sample-3',
        entry_number: 'JU-2026-0003',
        tanggal: yesterdayStr,
        deskripsi: 'Pengakuan HPP Pesanan KK-202612-0001',
        reference_id: 'ord-sample-1',
        reference_type: 'ORDER_COGS',
        created_at: yesterday,
      },
      {
        id: 'je-sample-4',
        entry_number: 'JU-2026-0004',
        tanggal: todayStr,
        deskripsi: 'Pembelian Kemasan Kraft & Label Produk',
        reference_id: 'OPS-001',
        reference_type: 'MANUAL',
        created_at: now.toISOString(),
      },
    ],
    journalLines: [
      // JE-1: Kas 5,000,000 + Persediaan 2,893,000 = Modal 7,893,000
      { id: 'jl-1', journal_entry_id: 'je-sample-1', account_code: '1101', debit: 5000000, credit: 0 },
      { id: 'jl-2', journal_entry_id: 'je-sample-1', account_code: '1301', debit: 2893000, credit: 0 },
      { id: 'jl-3', journal_entry_id: 'je-sample-1', account_code: '3101', debit: 0, credit: 7893000 },
      // JE-2: Kas 102,000 = Penjualan 92,000 + Ongkir 10,000
      { id: 'jl-4', journal_entry_id: 'je-sample-2', account_code: '1101', debit: 102000, credit: 0 },
      { id: 'jl-5', journal_entry_id: 'je-sample-2', account_code: '4101', debit: 0, credit: 92000 },
      { id: 'jl-6', journal_entry_id: 'je-sample-2', account_code: '4102', debit: 0, credit: 10000 },
      // JE-3: HPP 54,000 = Persediaan 54,000 (2*13000 + 2*14000 = 54000)
      { id: 'jl-7', journal_entry_id: 'je-sample-3', account_code: '5101', debit: 54000, credit: 0 },
      { id: 'jl-8', journal_entry_id: 'je-sample-3', account_code: '1301', debit: 0, credit: 54000 },
      // JE-4: Beban Kemasan 15,000 = Kas 15,000
      { id: 'jl-9', journal_entry_id: 'je-sample-4', account_code: '5201', debit: 15000, credit: 0 },
      { id: 'jl-10', journal_entry_id: 'je-sample-4', account_code: '1101', debit: 0, credit: 15000 },
    ],
    auditLogs: [
      {
        id: 'aud-sample-1',
        user_id: 'system',
        user_name: 'Admin Toko',
        action: 'PAYMENT_VERIFIED',
        entity: 'Order',
        entity_id: 'ord-sample-1',
        old_value: 'PENDING',
        new_value: 'DIKONFIRMASI',
        created_at: yesterday,
      },
    ],
    settings: {
      nama_toko: 'Kletak-Kletik Snack Nusantara',
      jam_buka: 'Senin - Sabtu, 08:00 - 17:00 WIB',
      minimum_order: 35000,
      tarif_ongkir: 10000,
      rekening_bank: 'BCA 1234567890 a.n. UMKM Kletak-Kletik',
      qris_info: 'QRIS Resmi Kletak-Kletik Snack (NMID: ID102030405060)',
      ewallet_info: 'GoPay / OVO / DANA: 0812-9988-7766 a.n. Kletak-Kletik',
      lokasi_toko_list: [
        'Gerai Pusat — Jl. Suryakencana No. 45, Bandung',
        'Outlet Timur — Jl. Soekarno Hatta No. 112, Bandung',
      ],
      whatsapp_number: '6281299887766',
      maps_url: 'https://maps.google.com/?q=Jl.+Suryakencana+Bandung',
      batas_expire_jam: 24,
      kupon_list: [
        { code: 'KLETAK10', type: 'PERCENT', value: 10, min_order: 50000, active: true },
        { code: 'HEMAT5000', type: 'FIXED', value: 5000, min_order: 40000, active: true },
      ],
    },
  };
}

/**
 * DataRepository abstracts persistence (equivalent to SheetRepository in Blueprint Section 5).
 * Supports atomic JSON file storage with an in-process write lock (LockService equivalent)
 * and pure in-memory mode for fast deterministic unit tests.
 */
export class DataRepository {
  private data: DatabaseSchema;
  private readonly filePath: string | null;
  private writeQueue: Promise<void> = Promise.resolve();

  constructor(options?: { filePath?: string | null; seed?: DatabaseSchema }) {
    this.filePath = options?.filePath ?? null;
    if (this.filePath && fs.existsSync(this.filePath)) {
      const raw = fs.readFileSync(this.filePath, 'utf-8');
      this.data = JSON.parse(raw) as DatabaseSchema;
    } else {
      this.data = options?.seed ?? createInitialSeedData();
      if (this.filePath) {
        this.persistSync();
      }
    }
  }

  public read(): DatabaseSchema {
    return this.data;
  }

  /**
   * Executes a critical mutation sequentially (simulating Apps Script LockService).
   */
  public async withLock<T>(mutator: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
    let release!: () => void;
    const prev = this.writeQueue;
    this.writeQueue = new Promise<void>((resolve) => {
      release = resolve;
    });

    await prev;
    try {
      const result = await mutator(this.data);
      if (this.filePath) {
        this.persistSync();
      }
      return result;
    } finally {
      release();
    }
  }

  private persistSync(): void {
    if (!this.filePath) return;
    const dir = path.dirname(this.filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmpPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tmpPath, JSON.stringify(this.data, null, 2), 'utf-8');
    fs.renameSync(tmpPath, this.filePath);
  }
}

export function createMemoryRepository(seed?: DatabaseSchema): DataRepository {
  return new DataRepository({ filePath: null, seed });
}
