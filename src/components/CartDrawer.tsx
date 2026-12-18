import React, { useMemo, useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { api } from '../services/api';
import { formatRupiah, PAYMENT_METHOD_LABELS } from '../services/format';
import {
  CartItem,
  DeliveryMethod,
  Order,
  PaymentMethod,
  PublicUser,
  StoreSettings,
} from '../types/app';

interface CartDrawerProps {
  open: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQty: (productId: string, qty: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  settings: StoreSettings | null;
  user: PublicUser | null;
  onRequireAuth: () => void;
  onOrderCreated: (order: Order) => void;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  onClose,
  items,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  settings,
  user,
  onRequireAuth,
  onOrderCreated,
}) => {
  const tomorrow = useMemo(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  }, []);
  const today = useMemo(() => new Date().toISOString().slice(0, 10), []);

  const [pengambilan, setPengambilan] = useState<DeliveryMethod>('DIANTAR');
  const [alamatKirim, setAlamatKirim] = useState('');
  const [lokasiToko, setLokasiToko] = useState(settings?.lokasi_toko_list?.[0] || 'Gerai Pusat — Jl. Suryakencana No. 45, Bandung');
  const [tanggalPesanan, setTanggalPesanan] = useState(tomorrow);
  const [metodePembayaran, setMetodePembayaran] = useState<PaymentMethod>('TRANSFER_BANK');
  const [kodeKupon, setKodeKupon] = useState('');
  const [catatan, setCatatan] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const minOrder = settings?.minimum_order ?? 35000;
  const ongkir = pengambilan === 'DIANTAR' ? settings?.tarif_ongkir ?? 10000 : 0;
  const subtotal = items.reduce((s, it) => s + it.harga * it.quantity, 0);

  // Preview coupon locally (server recalculates authoritatively)
  const cleanCoupon = kodeKupon.trim().toUpperCase();
  const matchedCoupon = settings?.kupon_list?.find(
    (k) => k.code.toUpperCase() === cleanCoupon && k.active && subtotal >= k.min_order,
  );
  const estimatedDiscount = matchedCoupon
    ? matchedCoupon.type === 'PERCENT'
      ? Math.round((subtotal * matchedCoupon.value) / 100)
      : Math.min(subtotal, matchedCoupon.value)
    : 0;
  const estimatedTotal = Math.max(0, subtotal - estimatedDiscount + ongkir);

  const handleDeliveryChange = (method: DeliveryMethod) => {
    setPengambilan(method);
    if (method === 'DIAMBIL' && metodePembayaran === 'COD') {
      setMetodePembayaran('QRIS');
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const order = await api<Order>('orders.create', {
        items: items.map((it) => ({ product_id: it.product_id, quantity: it.quantity })),
        pengambilan,
        alamat_kirim: alamatKirim,
        lokasi_toko: lokasiToko,
        tanggal_pesanan: tanggalPesanan,
        metode_pembayaran: metodePembayaran,
        kode_kupon: cleanCoupon,
        catatan,
      });
      onClearCart();
      onOrderCreated(order);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat pesanan.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
    >
      <div className="flex h-full w-full max-w-lg flex-col bg-white text-slate-900 shadow-2xl">
        <div className="flex items-center justify-between border-b border-indigo-300/20 bg-gradient-to-r from-[#172554] via-[#312E81] to-[#581C87] px-6 py-4 text-white">
          <h2 id="cart-drawer-title" className="font-display text-lg font-bold text-white">
            Keranjang & Checkout
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup keranjang belanja"
            className="rounded-lg p-1.5 text-indigo-100 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5">
          {items.length === 0 ? (
            <div className="py-16 text-center">
              <p className="text-sm font-medium text-slate-600">
                Keranjang belanja Anda masih kosong.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-4 rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Pilih Snack di Katalog
              </button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Cart Items */}
              <ul className="divide-y divide-slate-200 border-b border-slate-200 pb-4">
                {items.map((item) => (
                  <li key={item.product_id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[#0F173D]">
                        {item.nama_produk}
                      </p>
                      <p className="mt-0.5 font-mono-num text-xs text-slate-600">
                        {formatRupiah(item.harga)} × {item.quantity} ={' '}
                        <strong className="text-[#1E3A8A]">
                          {formatRupiah(item.harga * item.quantity)}
                        </strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product_id, item.quantity - 1)}
                        aria-label={`Kurangi ${item.nama_produk}`}
                        className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-indigo-50 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="font-mono-num w-6 text-center text-xs font-semibold text-slate-900">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.product_id, item.quantity + 1)}
                        aria-label={`Tambah ${item.nama_produk}`}
                        className="rounded border border-slate-300 p-1.5 text-slate-700 hover:bg-indigo-50 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.product_id)}
                        aria-label={`Hapus ${item.nama_produk}`}
                        className="ml-1 rounded p-1.5 text-slate-400 hover:bg-pink-50 hover:text-[#BE185D] cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>

              {subtotal < minOrder && (
                <div className="rounded-lg border border-pink-200 bg-pink-50 px-3.5 py-2.5 text-xs text-pink-900">
                  Minimum pemesanan adalah{' '}
                  <strong className="font-mono-num">{formatRupiah(minOrder)}</strong>. Tambahkan{' '}
                  <strong className="font-mono-num">{formatRupiah(minOrder - subtotal)}</strong> lagi untuk melanjutkan checkout.
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <form id="checkout-form" onSubmit={handleCheckout} className="space-y-4">
                <div>
                  <label htmlFor="checkout-tanggal" className="block text-xs font-semibold text-slate-700">
                    Tanggal Pengiriman / Pengambilan
                  </label>
                  <input
                    id="checkout-tanggal"
                    type="date"
                    required
                    min={today}
                    value={tanggalPesanan}
                    onChange={(e) => setTanggalPesanan(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                  />
                </div>

                <div>
                  <span className="block text-xs font-semibold text-slate-700">Metode Pengambilan</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDeliveryChange('DIANTAR')}
                      className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        pengambilan === 'DIANTAR'
                          ? 'border-[#2563EB] bg-blue-50 text-[#1E3A8A]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Diantar Kurir (+{formatRupiah(settings?.tarif_ongkir ?? 10000)})
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeliveryChange('DIAMBIL')}
                      className={`rounded-lg border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                        pengambilan === 'DIAMBIL'
                          ? 'border-[#059669] bg-emerald-50 text-[#065F46]'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Ambil di Toko (Gratis Ongkir)
                    </button>
                  </div>
                </div>

                {pengambilan === 'DIANTAR' ? (
                  <div>
                    <label htmlFor="checkout-alamat" className="block text-xs font-semibold text-slate-700">
                      Alamat Pengiriman Lengkap
                    </label>
                    <textarea
                      id="checkout-alamat"
                      required
                      rows={2}
                      value={alamatKirim}
                      onChange={(e) => setAlamatKirim(e.target.value)}
                      placeholder="Nama jalan, nomor rumah, RT/RW, patokan..."
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                ) : (
                  <div>
                    <label htmlFor="checkout-lokasi" className="block text-xs font-semibold text-slate-700">
                      Pilih Lokasi Gerai Pengambilan
                    </label>
                    <select
                      id="checkout-lokasi"
                      value={lokasiToko}
                      onChange={(e) => setLokasiToko(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    >
                      {(settings?.lokasi_toko_list || ['Gerai Pusat — Jl. Suryakencana No. 45, Bandung']).map(
                        (loc) => (
                          <option key={loc} value={loc}>
                            {loc}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                )}

                <div>
                  <label htmlFor="checkout-payment" className="block text-xs font-semibold text-slate-700">
                    Metode Pembayaran
                  </label>
                  <select
                    id="checkout-payment"
                    value={metodePembayaran}
                    onChange={(e) => setMetodePembayaran(e.target.value as PaymentMethod)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                  >
                    <option value="TRANSFER_BANK">{PAYMENT_METHOD_LABELS.TRANSFER_BANK}</option>
                    <option value="QRIS">{PAYMENT_METHOD_LABELS.QRIS}</option>
                    <option value="EWALLET">{PAYMENT_METHOD_LABELS.EWALLET}</option>
                    {pengambilan === 'DIANTAR' && (
                      <option value="COD">{PAYMENT_METHOD_LABELS.COD}</option>
                    )}
                  </select>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="checkout-kupon" className="block text-xs font-semibold text-slate-700">
                      Kode Kupon (Opsional)
                    </label>
                    <input
                      id="checkout-kupon"
                      type="text"
                      value={kodeKupon}
                      onChange={(e) => setKodeKupon(e.target.value)}
                      placeholder="Contoh: KLETAK10"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-catatan" className="block text-xs font-semibold text-slate-700">
                      Catatan (Opsional)
                    </label>
                    <input
                      id="checkout-catatan"
                      type="text"
                      value={catatan}
                      onChange={(e) => setCatatan(e.target.value)}
                      placeholder="Packing kardus, dll"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-[#2563EB] focus:outline-none"
                    />
                  </div>
                </div>
              </form>
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-indigo-100 bg-[#F4F6FF] px-6 py-4">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal Produk</span>
                <span className="font-mono-num">{formatRupiah(subtotal)}</span>
              </div>
              {estimatedDiscount > 0 && (
                <div className="flex justify-between text-[#059669]">
                  <span>Diskon Kupon ({matchedCoupon?.code})</span>
                  <span className="font-mono-num">-{formatRupiah(estimatedDiscount)}</span>
                </div>
              )}
              <div className="flex justify-between text-slate-600">
                <span>Ongkos Kirim</span>
                <span className="font-mono-num">{formatRupiah(ongkir)}</span>
              </div>
              <div className="flex justify-between border-t border-indigo-200/70 pt-2 text-base font-bold text-[#0F173D]">
                <span>Total Tagihan</span>
                <span className="font-mono-num text-[#6D28D9]">{formatRupiah(estimatedTotal)}</span>
              </div>
            </div>

            {user ? (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting || subtotal < minOrder}
                className="mt-4 w-full rounded-lg bg-[#2563EB] py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer"
              >
                {submitting ? 'Membuat Pesanan...' : 'Konfirmasi & Buat Pesanan'}
              </button>
            ) : (
              <button
                type="button"
                onClick={onRequireAuth}
                className="mt-4 w-full rounded-lg bg-[#2563EB] py-3 text-sm font-semibold text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Masuk / Daftar untuk Checkout
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
