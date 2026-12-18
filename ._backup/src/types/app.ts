export type UserRole = 'PELANGGAN' | 'ADMIN' | 'STAFF_GUDANG' | 'OWNER';

export type OrderStatus =
  | 'PENDING'
  | 'DIKONFIRMASI'
  | 'DISIAPKAN'
  | 'DIKEMAS'
  | 'SIAP_DIANTAR'
  | 'SIAP_DIAMBIL'
  | 'SELESAI'
  | 'DIBATALKAN'
  | 'EXPIRED';

export type DeliveryMethod = 'DIANTAR' | 'DIAMBIL';
export type PaymentMethod = 'TRANSFER_BANK' | 'QRIS' | 'EWALLET' | 'COD';
export type PaymentStatus = 'UNPAID' | 'MENUNGGU_VERIFIKASI' | 'PAID' | 'DITOLAK' | 'EXPIRED';
export type StockStatus = 'TERSEDIA' | 'STOK_MINIMUM' | 'HABIS';
export type StockMovementType = 'MASUK' | 'KELUAR_TERJUAL' | 'KELUAR_RUSAK' | 'KELUAR_EXPIRED' | 'OPNAME';

export interface PublicUser {
  id: string;
  username?: string;
  nama_lengkap: string;
  email: string;
  phone: string;
  role: UserRole;
  created_at: string;
}

export interface Product {
  id: string;
  nama_produk: string;
  kategori: string;
  harga: number;
  hpp: number;
  stok: number;
  stok_minimum: number;
  foto_url: string;
  deskripsi: string;
  berat_gram: number;
  is_active: boolean;
  stock_status: StockStatus;
}

export interface OrderItem {
  id: string;
  order_id: string;
  product_id: string;
  nama_produk: string;
  quantity: number;
  harga_satuan: number;
  hpp_satuan: number;
  subtotal: number;
}

export interface Payment {
  id: string;
  order_id: string;
  metode: PaymentMethod;
  jumlah: number;
  status: PaymentStatus;
  bukti_url: string;
  catatan_verifikasi: string;
  verified_by: string;
  created_at: string;
}

export interface StatusHistoryItem {
  status: OrderStatus;
  timestamp: string;
  actor_name: string;
  note?: string;
}

export interface Order {
  id: string;
  order_number: string;
  user_id: string;
  customer_name: string;
  status: OrderStatus;
  pengambilan: DeliveryMethod;
  alamat_kirim: string;
  lokasi_toko: string;
  tanggal_pesanan: string;
  kode_kupon: string;
  diskon: number;
  subtotal: number;
  ongkir: number;
  total: number;
  catatan: string;
  status_history: StatusHistoryItem[];
  created_at: string;
  items: OrderItem[];
  payment: Payment | null;
}

export interface StockMovement {
  id: string;
  product_id: string;
  product_name: string;
  tipe: StockMovementType;
  quantity: number;
  stok_sebelum: number;
  stok_sesudah: number;
  keterangan: string;
  created_by: string;
  created_at: string;
}

export interface ChatRoom {
  id: string;
  customer_id: string;
  customer_name: string;
  seller_id: string;
  last_message_at: string;
  unread_count: number;
  last_message_preview: string;
}

export interface ChatMessage {
  id: string;
  room_id: string;
  sender_id: string;
  sender_name: string;
  sender_role: UserRole;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface ChartOfAccount {
  code: string;
  nama_akun: string;
  tipe: 'ASET' | 'LIABILITAS' | 'EKUITAS' | 'PENDAPATAN' | 'BEBAN';
  kategori: string;
  saldo_normal: 'DEBIT' | 'KREDIT';
}

export interface JournalView {
  id: string;
  entry_number: string;
  tanggal: string;
  deskripsi: string;
  reference_id: string;
  reference_type: string;
  created_at: string;
  lines: {
    id: string;
    journal_entry_id: string;
    account_code: string;
    account_name: string;
    debit: number;
    credit: number;
  }[];
  total_debit: number;
  total_credit: number;
}

export interface AuditLog {
  id: string;
  user_id: string;
  user_name: string;
  action: string;
  entity: string;
  entity_id: string;
  old_value: string;
  new_value: string;
  created_at: string;
}

export interface CouponConfig {
  code: string;
  type: 'PERCENT' | 'FIXED';
  value: number;
  min_order: number;
  active: boolean;
}

export interface StoreSettings {
  nama_toko: string;
  jam_buka: string;
  minimum_order: number;
  tarif_ongkir: number;
  rekening_bank: string;
  qris_info: string;
  ewallet_info: string;
  lokasi_toko_list: string[];
  whatsapp_number: string;
  maps_url: string;
  batas_expire_jam: number;
  kupon_list: CouponConfig[];
}

export interface CartItem {
  product_id: string;
  nama_produk: string;
  harga: number;
  foto_url: string;
  berat_gram: number;
  quantity: number;
  stok_tersedia: number;
}
