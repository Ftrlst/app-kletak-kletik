import React, { useState } from 'react';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { api } from '../../services/api';
import {
  formatDate,
  formatRupiah,
  ORDER_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_STATUS_LABELS,
} from '../../services/format';
import { Order, OrderStatus, PublicUser } from '../../types/app';

interface OrdersVerificationPanelProps {
  user: PublicUser;
  orders: Order[];
  onRefresh: () => void;
}

function getNextStatuses(order: Order): OrderStatus[] {
  switch (order.status) {
    case 'PENDING':
      return order.payment?.metode === 'COD' ? ['DIKONFIRMASI'] : [];
    case 'DIKONFIRMASI':
      return ['DISIAPKAN'];
    case 'DISIAPKAN':
      return ['DIKEMAS'];
    case 'DIKEMAS':
      return [order.pengambilan === 'DIANTAR' ? 'SIAP_DIANTAR' : 'SIAP_DIAMBIL'];
    case 'SIAP_DIANTAR':
    case 'SIAP_DIAMBIL':
      return ['SELESAI'];
    default:
      return [];
  }
}

export const OrdersVerificationPanel: React.FC<OrdersVerificationPanelProps> = ({
  user,
  orders,
  onRefresh,
}) => {
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [rejectOrderId, setRejectOrderId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [triggerResult, setTriggerResult] = useState<string>('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const isAdmin = user.role === 'ADMIN';
  const canUpdateStatus = user.role === 'ADMIN' || user.role === 'STAFF_GUDANG';

  const filtered = orders.filter((o) => (statusFilter === 'ALL' ? true : o.status === statusFilter));

  const handleVerifyPayment = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      await api('payments.verify', {
        order_id: orderId,
        catatan: 'Pembayaran terverifikasi oleh Admin',
      });
      setFeedback({
        type: 'ok',
        msg: 'Pembayaran diverifikasi! Stok dikurangi & jurnal akuntansi dicatat otomatis.',
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectOrderId) return;
    setBusyId(rejectOrderId);
    setFeedback(null);
    try {
      await api('payments.reject', { order_id: rejectOrderId, alasan: rejectReason });
      setRejectOrderId(null);
      setRejectReason('');
      setFeedback({ type: 'ok', msg: 'Bukti pembayaran ditolak. Pelanggan dapat mengunggah ulang.' });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menolak pembayaran.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleStatusUpdate = async (orderId: string, nextStatus: OrderStatus) => {
    setBusyId(orderId);
    setFeedback(null);
    try {
      await api('orders.updateStatus', { id: orderId, status: nextStatus });
      setFeedback({
        type: 'ok',
        msg: `Status pesanan diperbarui menjadi ${ORDER_STATUS_LABELS[nextStatus]}.`,
      });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal memperbarui status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleRunDailyTrigger = async () => {
    setFeedback(null);
    try {
      const res = await api<{
        expired_orders_count: number;
        low_stock_count: number;
      }>('triggers.runDaily');
      setTriggerResult(
        `Pemeriksaan harian selesai: ${res.expired_orders_count} pesanan kedaluwarsa, ${res.low_stock_count} produk di bawah stok minimum.`,
      );
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menjalankan pemeriksaan harian.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto rounded-xl border border-indigo-300/20 bg-[#0D1234] p-1">
          {['ALL', 'PENDING', 'DIKONFIRMASI', 'DISIAPKAN', 'DIKEMAS', 'SELESAI'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                statusFilter === st
                  ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                  : 'text-slate-300 hover:bg-white/10 hover:text-white'
              }`}
            >
              {st === 'ALL' ? 'Semua Pesanan' : ORDER_STATUS_LABELS[st as OrderStatus]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleRunDailyTrigger}
          className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3.5 py-2 text-xs font-semibold text-[#0F173D] shadow-xs hover:bg-sky-50 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Clock className="h-3.5 w-3.5 text-[#6D28D9]" />
          Jalankan Trigger Harian
        </button>
      </div>

      {triggerResult && (
        <div className="rounded-xl border border-emerald-300/40 bg-emerald-950/75 px-4 py-2.5 text-xs text-emerald-100">
          {triggerResult}
        </div>
      )}

      {feedback && (
        <div
          role="alert"
          className={`rounded-xl border px-4 py-2.5 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-300/40 bg-emerald-950/75 text-emerald-100'
              : 'border-pink-300/40 bg-pink-950/75 text-pink-100'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-indigo-100 bg-white p-10 text-center text-sm text-slate-600 shadow-sm">
          Tidak ada pesanan pada filter status ini.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-indigo-100 bg-white text-slate-900 shadow-sm">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-indigo-100 bg-[#F4F6FF] text-slate-700">
                <th className="px-4 py-3 font-semibold">Nomor & Pelanggan</th>
                <th className="px-4 py-3 font-semibold">Tanggal & Pengambilan</th>
                <th className="px-4 py-3 text-right font-semibold">Total</th>
                <th className="px-4 py-3 font-semibold">Pembayaran</th>
                <th className="px-4 py-3 font-semibold">Status Pesanan</th>
                <th className="px-4 py-3 text-right font-semibold">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-indigo-50">
              {filtered.map((order) => {
                const nextStatuses = getNextStatuses(order);
                const pay = order.payment;
                const canVerify =
                  isAdmin &&
                  order.status === 'PENDING' &&
                  pay &&
                  pay.metode !== 'COD' &&
                  pay.status === 'MENUNGGU_VERIFIKASI';

                return (
                  <tr key={order.id} className="hover:bg-indigo-50/40">
                    <td className="px-4 py-3">
                      <p className="font-mono-num font-bold text-[#0F173D]">{order.order_number}</p>
                      <p className="text-slate-700">{order.customer_name}</p>
                      <p className="mt-0.5 text-[11px] text-slate-500">
                        {order.items.map((i) => `${i.nama_produk} (${i.quantity})`).join(', ')}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      <p>{formatDate(order.tanggal_pesanan)}</p>
                      <p className="text-[11px] text-slate-500">
                        {order.pengambilan === 'DIANTAR' ? order.alamat_kirim : order.lokasi_toko}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-[#0F173D]">
                      {formatRupiah(order.total)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-slate-800">
                        {pay ? PAYMENT_METHOD_LABELS[pay.metode] : '-'}
                      </p>
                      <p
                        className={`font-semibold ${
                          pay?.status === 'PAID'
                            ? 'text-[#059669]'
                            : pay?.status === 'DITOLAK'
                              ? 'text-[#BE185D]'
                              : 'text-[#6D28D9]'
                        }`}
                      >
                        {pay ? PAYMENT_STATUS_LABELS[pay.status] : '-'}
                      </p>
                      {pay?.bukti_url && (
                        <a
                          href={pay.bukti_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[11px] font-semibold text-[#2563EB] underline hover:text-[#1D4ED8]"
                        >
                          Lihat Bukti
                        </a>
                      )}
                    </td>
                    <td className="px-4 py-3 font-semibold text-[#1E3A8A]">
                      {ORDER_STATUS_LABELS[order.status]}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        {canVerify && (
                          <>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => handleVerifyPayment(order.id)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#047857] cursor-pointer whitespace-nowrap"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Verifikasi
                            </button>
                            <button
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => setRejectOrderId(order.id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-pink-200 bg-pink-50 px-2.5 py-1.5 text-[11px] font-semibold text-[#BE185D] hover:bg-pink-100 cursor-pointer whitespace-nowrap"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Tolak
                            </button>
                          </>
                        )}

                        {canUpdateStatus &&
                          nextStatuses.map((ns) => (
                            <button
                              key={ns}
                              type="button"
                              disabled={busyId === order.id}
                              onClick={() => handleStatusUpdate(order.id, ns)}
                              className="rounded-lg border border-indigo-200 bg-indigo-50/70 px-2.5 py-1.5 text-[11px] font-semibold text-[#1E3A8A] hover:bg-indigo-100 cursor-pointer whitespace-nowrap"
                            >
                              {ORDER_STATUS_LABELS[ns]}
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {rejectOrderId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#060919]/75 p-4 backdrop-blur-xs">
          <form
            onSubmit={handleRejectPayment}
            className="w-full max-w-sm rounded-2xl border border-indigo-100 bg-white p-5 text-slate-900 shadow-2xl"
          >
            <h3 className="font-display text-base font-bold text-[#0F173D]">Tolak Bukti Pembayaran</h3>
            <p className="mt-1 text-xs text-slate-600">
              Tuliskan alasan agar pelanggan dapat mengunggah ulang bukti bayar yang benar.
            </p>
            <textarea
              required
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Contoh: Nominal transfer belum sesuai atau foto buram."
              className="mt-3 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-[#2563EB] focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectOrderId(null)}
                className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-lg bg-[#BE185D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#9D174D] cursor-pointer"
              >
                Kirim Penolakan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
