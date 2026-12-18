import { OrderStatus, PaymentMethod, PaymentStatus, StockMovementType, StockStatus } from '../types/app';

const rupiahFormatter = new Intl.NumberFormat('id-ID', {
  style: 'currency',
  currency: 'IDR',
  maximumFractionDigits: 0,
});

export function formatRupiah(amount: number): string {
  return rupiahFormatter.format(Number.isFinite(amount) ? amount : 0);
}

export function formatDate(isoDate: string): string {
  if (!isoDate) return '-';
  const d = new Date(isoDate.length === 10 ? `${isoDate}T00:00:00` : isoDate);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDateTime(iso: string): string {
  if (!iso) return '-';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  PENDING: 'Menunggu Pembayaran',
  DIKONFIRMASI: 'Dikonfirmasi',
  DISIAPKAN: 'Sedang Disiapkan',
  DIKEMAS: 'Sedang Dikemas',
  SIAP_DIANTAR: 'Siap Diantar',
  SIAP_DIAMBIL: 'Siap Diambil',
  SELESAI: 'Selesai',
  DIBATALKAN: 'Dibatalkan',
  EXPIRED: 'Kedaluwarsa',
};

export const PAYMENT_STATUS_LABELS: Record<PaymentStatus, string> = {
  UNPAID: 'Belum Dibayar',
  MENUNGGU_VERIFIKASI: 'Menunggu Verifikasi',
  PAID: 'Lunas',
  DITOLAK: 'Bukti Ditolak',
  EXPIRED: 'Kedaluwarsa',
};

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  TRANSFER_BANK: 'Transfer Bank',
  QRIS: 'QRIS',
  EWALLET: 'E-Wallet',
  COD: 'COD (Bayar di Tempat)',
};

export const STOCK_STATUS_LABELS: Record<StockStatus, string> = {
  TERSEDIA: 'Tersedia',
  STOK_MINIMUM: 'Stok Menipis',
  HABIS: 'Stok Habis',
};

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  MASUK: 'Stok Masuk (Restock)',
  KELUAR_TERJUAL: 'Keluar — Terjual',
  KELUAR_RUSAK: 'Keluar — Rusak',
  KELUAR_EXPIRED: 'Keluar — Kedaluwarsa',
  OPNAME: 'Stok Opname',
};
