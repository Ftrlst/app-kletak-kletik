import React, { useState } from 'react';
import { Check, FileText, Printer, Upload, X } from 'lucide-react';
import { api } from '../services/api';
import {
  formatDate,
  formatDateTime,
  formatRupiah,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../services/format';
import { Order, OrderStatus, PublicUser, StoreSettings } from '../types/app';

interface OrdersPageProps {
  user: PublicUser | null;
  orders: Order[];
  loading: boolean;
  settings: StoreSettings | null;
  onRefresh: () => void;
  onRequireAuth: () => void;
}

const PROGRESS_STEPS_DELIVERY: OrderStatus[] = [
  'PENDING',
  'DIKONFIRMASI',
  'DISIAPKAN',
  'DIKEMAS',
  'SIAP_DIANTAR',
  'SELESAI',
];

const PROGRESS_STEPS_PICKUP: OrderStatus[] = [
  'PENDING',
  'DIKONFIRMASI',
  'DISIAPKAN',
  'DIKEMAS',
  'SIAP_DIAMBIL',
  'SELESAI',
];

export const OrdersPage: React.FC<OrdersPageProps> = ({
  user,
  orders,
  loading,
  settings,
  onRefresh,
  onRequireAuth,
}) => {
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [invoiceOrder, setInvoiceOrder] = useState<Order | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-indigo-300/25 bg-gradient-to-br from-[#23215C] via-[#1B2256] to-[#121740] p-10 text-center shadow-xl">
          <h1 className="font-display text-2xl font-bold text-white">Riwayat & Pelacakan Pesanan</h1>
          <p className="mt-2 text-sm text-slate-200">
            Silakan masuk ke akun Anda untuk melihat daftar pesanan, mengunggah bukti pembayaran, dan melacak proses pengemasan.
          </p>
          <button
            type="button"
            onClick={onRequireAuth}
            className="mt-5 rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#131942] hover:bg-sky-50 cursor-pointer"
          >
            Masuk ke Akun
          </button>
        </div>
      </main>
    );
  }

  const handleFileChange = async (orderId: string, file: File | undefined) => {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/jpg'].includes(file.type)) {
      setFeedback({ type: 'err', msg: 'Format file hanya mendukung gambar JPG atau PNG.' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFeedback({ type: 'err', msg: 'Ukuran file bukti bayar maksimal 2 MB.' });
      return;
    }

    setUploadingId(orderId);
    setFeedback(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        await api('payments.uploadProof', {
          order_id: orderId,
          bukti_url: String(reader.result || ''),
        });
        setFeedback({ type: 'ok', msg: 'Bukti pembayaran berhasil diunggah. Menunggu verifikasi Admin.' });
        onRefresh();
      } catch (err) {
        setFeedback({
          type: 'err',
          msg: err instanceof Error ? err.message : 'Gagal mengunggah bukti pembayaran.',
        });
      } finally {
        setUploadingId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancellingId(orderId);
    setFeedback(null);
    try {
      await api('orders.cancel', { id: orderId, reason: 'Dibatalkan oleh pelanggan' });
      setFeedback({ type: 'ok', msg: 'Pesanan berhasil dibatalkan.' });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal membatalkan pesanan.',
      });
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-300/25 bg-gradient-to-r from-[#4C3592] via-[#342F82] to-[#1D3B8B] p-5 text-white shadow-xl sm:p-6">
        <div>
          <p className="text-xs font-semibold text-[#F9A8D4]">Riwayat Transaksi Pelanggan</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-white">Pesanan & Pelacakan</h1>
          <p className="mt-1 text-sm text-slate-200">
            Pantau status pesanan dari pembayaran hingga siap diantar atau diambil.
          </p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#131942] hover:bg-sky-50 cursor-pointer"
        >
          Muat Ulang Status
        </button>
      </div>

      {feedback && (
        <div
          role="alert"
          className={`mt-5 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-300/40 bg-emerald-950/70 text-emerald-100'
              : 'border-pink-300/40 bg-pink-950/70 text-pink-100'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {loading ? (
        <div className="mt-6 space-y-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 animate-pulse rounded-2xl border border-indigo-400/20 bg-white/10" />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <div className="mt-8 rounded-2xl border border-indigo-200 bg-white p-10 text-center text-slate-900">
          <p className="text-sm font-medium text-slate-700">Anda belum memiliki pesanan.</p>
        </div>
      ) : (
        <div className="mt-6 rounded-3xl border border-indigo-400/20 bg-[#171E4B]/90 p-4 shadow-xl sm:p-6">
          <div className="space-y-6">
            {orders.map((order) => {
              const steps =
                order.pengambilan === 'DIANTAR' ? PROGRESS_STEPS_DELIVERY : PROGRESS_STEPS_PICKUP;
              const currentIdx = steps.indexOf(order.status);
              const isTerminalNegative = order.status === 'DIBATALKAN' || order.status === 'EXPIRED';
              const payment = order.payment;
              const canUploadProof =
                !isTerminalNegative &&
                payment &&
                payment.metode !== 'COD' &&
                (payment.status === 'UNPAID' || payment.status === 'DITOLAK');

              return (
                <section
                  key={order.id}
                  className="rounded-2xl border border-indigo-100 bg-white p-5 text-slate-900 shadow-sm sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono-num font-bold text-[#2563EB]">{order.order_number}</span>
                        <span aria-hidden="true">·</span>
                        <span>Tanggal pesan: {formatDate(order.tanggal_pesanan)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{order.pengambilan === 'DIANTAR' ? 'Diantar Kurir' : 'Ambil di Toko'}</span>
                      </div>
                      <p className="mt-1 text-sm font-semibold text-[#0F173D]">
                        Status:{' '}
                        <span
                          className={
                            isTerminalNegative
                              ? 'text-[#BE185D]'
                              : order.status === 'SELESAI'
                                ? 'text-[#059669]'
                                : order.status === 'PENDING'
                                  ? 'text-[#6D28D9]'
                                  : 'text-[#2563EB]'
                          }
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setInvoiceOrder(order)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-indigo-100 cursor-pointer"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Lihat Invoice
                      </button>
                      {order.status === 'PENDING' && (
                        <button
                          type="button"
                          disabled={cancellingId === order.id}
                          onClick={() => handleCancelOrder(order.id)}
                          className="rounded-lg border border-pink-200 bg-pink-50 px-3 py-1.5 text-xs font-semibold text-[#BE185D] hover:bg-pink-100 cursor-pointer"
                        >
                          {cancellingId === order.id ? 'Membatalkan...' : 'Batalkan'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Status Machine Stepper */}
                  {!isTerminalNegative && (
                    <div className="mt-4 overflow-x-auto pb-2">
                      <ol className="flex min-w-[540px] items-center justify-between gap-2">
                        {steps.map((step, idx) => {
                          const completed = currentIdx >= idx;
                          return (
                            <li key={step} className="flex flex-1 items-center gap-2">
                              <div
                                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                  completed
                                    ? 'bg-[#059669] text-white'
                                    : 'border border-slate-300 bg-slate-50 text-slate-400'
                                }`}
                              >
                                {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                              </div>
                              <span
                                className={`text-xs whitespace-nowrap ${
                                  completed ? 'font-semibold text-[#0F173D]' : 'text-slate-400'
                                }`}
                              >
                                {ORDER_STATUS_LABELS[step]}
                              </span>
                              {idx < steps.length - 1 && (
                                <div
                                  className={`h-px flex-1 ${
                                    currentIdx > idx ? 'bg-[#059669]' : 'bg-slate-200'
                                  }`}
                                />
                              )}
                            </li>
                          );
                        })}
                      </ol>
                    </div>
                  )}

                  {/* Items & Payment grid */}
                  <div className="mt-4 grid gap-6 md:grid-cols-2">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-500">Rincian Item</h3>
                      <ul className="mt-2 space-y-1.5 text-sm">
                        {order.items.map((item) => (
                          <li key={item.id} className="flex justify-between text-slate-700">
                            <span>
                              {item.nama_produk} × {item.quantity}
                            </span>
                            <span className="font-mono-num font-medium text-[#0F173D]">
                              {formatRupiah(item.subtotal)}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <div className="mt-3 space-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600">
                        {order.diskon > 0 && (
                          <div className="flex justify-between text-[#059669]">
                            <span>Diskon ({order.kode_kupon})</span>
                            <span className="font-mono-num">-{formatRupiah(order.diskon)}</span>
                          </div>
                        )}
                        <div className="flex justify-between">
                          <span>Ongkos Kirim</span>
                          <span className="font-mono-num">{formatRupiah(order.ongkir)}</span>
                        </div>
                        <div className="flex justify-between pt-1 text-sm font-bold text-[#0F173D]">
                          <span>Total Bayar</span>
                          <span className="font-mono-num text-[#6D28D9]">{formatRupiah(order.total)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Payment Action Panel */}
                    <div className="rounded-xl border border-indigo-100 bg-[#F4F6FF] p-4 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0F173D]">
                          Pembayaran: {payment ? PAYMENT_METHOD_LABELS[payment.metode] : '-'}
                        </span>
                        <span
                          className={`font-bold ${
                            payment?.status === 'PAID'
                              ? 'text-[#059669]'
                              : payment?.status === 'DITOLAK'
                                ? 'text-[#BE185D]'
                                : 'text-[#6D28D9]'
                          }`}
                        >
                          {payment ? PAYMENT_STATUS_LABELS[payment.status] : '-'}
                        </span>
                      </div>

                      {payment && payment.metode !== 'COD' && payment.status !== 'PAID' && (
                        <div className="mt-2.5 leading-relaxed text-slate-600">
                          <p className="font-medium text-[#0F173D]">Tujuan Pembayaran:</p>
                          <p className="mt-0.5">
                            {payment.metode === 'TRANSFER_BANK'
                              ? settings?.rekening_bank
                              : payment.metode === 'QRIS'
                                ? settings?.qris_info
                                : settings?.ewallet_info}
                          </p>
                        </div>
                      )}

                      {payment?.catatan_verifikasi && (
                        <p className="mt-2 text-slate-700">
                          <strong>Catatan Admin:</strong> {payment.catatan_verifikasi}
                        </p>
                      )}

                      {payment?.bukti_url && (
                        <div className="mt-3">
                          <p className="text-[11px] font-medium text-slate-500">Bukti Bayar Terunggah:</p>
                          <img
                            src={payment.bukti_url}
                            alt={`Bukti bayar ${order.order_number}`}
                            className="mt-1 h-24 w-auto rounded border border-indigo-200 object-cover"
                          />
                        </div>
                      )}

                      {canUploadProof && (
                        <div className="mt-3">
                          <label className="inline-flex items-center gap-2 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer">
                            <Upload className="h-3.5 w-3.5" />
                            <span>
                              {uploadingId === order.id
                                ? 'Mengunggah...'
                                : payment?.status === 'DITOLAK'
                                  ? 'Unggah Ulang Bukti (JPG/PNG)'
                                  : 'Unggah Bukti Bayar (JPG/PNG)'}
                            </span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png"
                              disabled={uploadingId === order.id}
                              onChange={(e) => handleFileChange(order.id, e.target.files?.[0])}
                              className="sr-only"
                            />
                          </label>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      )}

      {/* Printable Invoice Modal */}
      {invoiceOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="invoice-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-indigo-200 bg-white p-6 text-slate-900 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 id="invoice-title" className="font-display text-xl font-bold text-[#0F173D]">
                  Invoice Pesanan
                </h2>
                <p className="font-mono-num text-xs text-[#2563EB]">{invoiceOrder.order_number}</p>
              </div>
              <div className="flex items-center gap-2 no-print">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-[#1E3A8A] hover:bg-indigo-100 cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Cetak
                </button>
                <button
                  type="button"
                  onClick={() => setInvoiceOrder(null)}
                  aria-label="Tutup invoice"
                  className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 text-xs text-slate-700">
              <div>
                <p className="font-semibold text-[#0F173D]">{settings?.nama_toko}</p>
                <p className="mt-0.5">{settings?.jam_buka}</p>
              </div>
              <div className="text-right">
                <p className="font-semibold text-[#0F173D]">{invoiceOrder.customer_name}</p>
                <p className="mt-0.5">Dibuat: {formatDateTime(invoiceOrder.created_at)}</p>
                <p>Jadwal: {formatDate(invoiceOrder.tanggal_pesanan)}</p>
              </div>
            </div>

            <table className="mt-5 w-full border-collapse text-xs">
              <thead>
                <tr className="border-y border-slate-200 text-left text-slate-500">
                  <th className="py-2 font-semibold">Produk</th>
                  <th className="py-2 text-right font-semibold">Qty</th>
                  <th className="py-2 text-right font-semibold">Harga</th>
                  <th className="py-2 text-right font-semibold">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceOrder.items.map((it) => (
                  <tr key={it.id}>
                    <td className="py-2 font-medium text-[#0F173D]">{it.nama_produk}</td>
                    <td className="py-2 text-right font-mono-num">{it.quantity}</td>
                    <td className="py-2 text-right font-mono-num">{formatRupiah(it.harga_satuan)}</td>
                    <td className="py-2 text-right font-mono-num font-semibold">{formatRupiah(it.subtotal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-4 space-y-1 border-t border-slate-200 pt-3 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span className="font-mono-num">{formatRupiah(invoiceOrder.subtotal)}</span>
              </div>
              {invoiceOrder.diskon > 0 && (
                <div className="flex justify-between text-[#059669]">
                  <span>Diskon ({invoiceOrder.kode_kupon})</span>
                  <span className="font-mono-num">-{formatRupiah(invoiceOrder.diskon)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Ongkos Kirim ({invoiceOrder.pengambilan})</span>
                <span className="font-mono-num">{formatRupiah(invoiceOrder.ongkir)}</span>
              </div>
              <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-bold text-[#0F173D]">
                <span>Total Invoice</span>
                <span className="font-mono-num text-[#6D28D9]">{formatRupiah(invoiceOrder.total)}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
