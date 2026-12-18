import React, { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, PackagePlus, Plus } from 'lucide-react';
import { api } from '../../services/api';
import {
  formatDateTime,
  formatRupiah,
  MOVEMENT_TYPE_LABELS,
  STOCK_STATUS_LABELS,
} from '../../services/format';
import { Product, PublicUser, StockMovement, StockMovementType } from '../../types/app';

interface InventoryProductsPanelProps {
  user: PublicUser;
  products: Product[];
  onProductsChanged: () => void;
}

export const InventoryProductsPanel: React.FC<InventoryProductsPanelProps> = ({
  user,
  products,
  onProductsChanged,
}) => {
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [showAddProduct, setShowAddProduct] = useState(false);

  // Stock Movement form
  const [moveProductId, setMoveProductId] = useState(products[0]?.id || '');
  const [moveType, setMoveType] = useState<StockMovementType>('MASUK');
  const [moveQty, setMoveQty] = useState('10');
  const [moveNote, setMoveNote] = useState('');

  // New Product form
  const [prodNama, setProdNama] = useState('');
  const [prodKategori, setProdKategori] = useState('Keripik');
  const [prodHarga, setProdHarga] = useState('20000');
  const [prodHpp, setProdHpp] = useState('12000');
  const [prodStok, setProdStok] = useState('25');
  const [prodMin, setProdMin] = useState('8');
  const [prodBerat, setProdBerat] = useState('250');
  const [prodDesc, setProdDesc] = useState('');

  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const isAdmin = user.role === 'ADMIN';
  const canEditStock = user.role === 'ADMIN' || user.role === 'STAFF_GUDANG';

  const loadInventoryData = useCallback(async () => {
    try {
      const [mvs, lows] = await Promise.all([
        api<StockMovement[]>('inventory.movements'),
        api<Product[]>('inventory.lowStock'),
      ]);
      setMovements(mvs);
      setLowStock(lows);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadInventoryData();
  }, [loadInventoryData, products]);

  useEffect(() => {
    if (!moveProductId && products.length > 0) {
      setMoveProductId(products[0].id);
    }
  }, [products, moveProductId]);

  const handleRecordMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api('inventory.addMovement', {
        product_id: moveProductId,
        tipe: moveType,
        quantity: Number(moveQty),
        keterangan: moveNote,
      });
      setMoveNote('');
      setFeedback({ type: 'ok', msg: 'Pergerakan stok berhasil dicatat ke Kartu Stok.' });
      await loadInventoryData();
      onProductsChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mencatat stok.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setFeedback(null);
    try {
      await api('products.create', {
        nama_produk: prodNama,
        kategori: prodKategori,
        harga: Number(prodHarga),
        hpp: Number(prodHpp),
        stok: Number(prodStok),
        stok_minimum: Number(prodMin),
        berat_gram: Number(prodBerat),
        deskripsi: prodDesc,
      });
      setProdNama('');
      setProdDesc('');
      setShowAddProduct(false);
      setFeedback({ type: 'ok', msg: 'Produk baru berhasil ditambahkan ke katalog.' });
      await loadInventoryData();
      onProductsChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menambahkan produk.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleProduct = async (product: Product) => {
    try {
      await api('products.update', { id: product.id, is_active: !product.is_active });
      onProductsChanged();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mengubah status produk.',
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Low Stock Warning */}
      {lowStock.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            <span>Peringatan Stok Minimum ({lowStock.length} produk perlu restock)</span>
          </div>
          <p className="mt-1 text-xs text-amber-800">
            {lowStock.map((p) => `${p.nama_produk} (sisa ${p.stok}/${p.stok_minimum})`).join(' · ')}
          </p>
        </div>
      )}

      {feedback && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {/* Stock Movement Form (Admin & Staff Gudang) */}
      {canEditStock && (
        <section className="rounded-xl border border-stone-200 bg-white p-5">
          <div className="flex items-center gap-2">
            <PackagePlus className="h-4 w-4 text-[#166534]" />
            <h2 className="font-display text-base font-bold text-stone-900">
              Catat Stok Masuk / Keluar / Opname
            </h2>
          </div>

          <form onSubmit={handleRecordMovement} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="lg:col-span-2">
              <label htmlFor="move-product" className="block text-xs font-semibold text-stone-700">
                Produk
              </label>
              <select
                id="move-product"
                value={moveProductId}
                onChange={(e) => setMoveProductId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#166534] focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nama_produk} (Stok: {p.stok})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="move-type" className="block text-xs font-semibold text-stone-700">
                Jenis Pergerakan
              </label>
              <select
                id="move-type"
                value={moveType}
                onChange={(e) => setMoveType(e.target.value as StockMovementType)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#166534] focus:outline-none"
              >
                <option value="MASUK">Stok Masuk (Restock)</option>
                <option value="OPNAME">Stok Opname (Fisik)</option>
                <option value="KELUAR_RUSAK">Keluar — Rusak</option>
                <option value="KELUAR_EXPIRED">Keluar — Kedaluwarsa</option>
              </select>
            </div>

            <div>
              <label htmlFor="move-qty" className="block text-xs font-semibold text-stone-700">
                {moveType === 'OPNAME' ? 'Stok Fisik Aktual' : 'Jumlah Unit'}
              </label>
              <input
                id="move-qty"
                type="number"
                required
                min={moveType === 'OPNAME' ? 0 : 1}
                value={moveQty}
                onChange={(e) => setMoveQty(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-xs focus:border-[#166534] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="move-note" className="block text-xs font-semibold text-stone-700">
                Keterangan
              </label>
              <input
                id="move-note"
                type="text"
                required
                value={moveNote}
                onChange={(e) => setMoveNote(e.target.value)}
                placeholder="Batch produksi / opname"
                className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs focus:border-[#166534] focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Menyimpan...' : 'Simpan Pergerakan Stok'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Product Catalog Table */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-stone-900">Daftar Produk & Stok</h2>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setShowAddProduct((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14532D] cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              {showAddProduct ? 'Tutup Form' : 'Tambah Produk Baru'}
            </button>
          )}
        </div>

        {isAdmin && showAddProduct && (
          <form
            onSubmit={handleCreateProduct}
            className="mt-4 grid gap-3 rounded-lg border border-stone-200 bg-stone-50 p-4 sm:grid-cols-3"
          >
            <div>
              <label className="block text-xs font-semibold text-stone-700">Nama Produk</label>
              <input
                type="text"
                required
                value={prodNama}
                onChange={(e) => setProdNama(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Kategori</label>
              <select
                value={prodKategori}
                onChange={(e) => setProdKategori(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs"
              >
                <option value="Keripik">Keripik</option>
                <option value="Peyek">Peyek</option>
                <option value="Klasik">Klasik</option>
                <option value="Pedas">Pedas</option>
                <option value="Paket">Paket</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Berat (gram)</label>
              <input
                type="number"
                required
                min={10}
                value={prodBerat}
                onChange={(e) => setProdBerat(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono-num text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">Harga Jual (Rp)</label>
              <input
                type="number"
                required
                min={1000}
                value={prodHarga}
                onChange={(e) => setProdHarga(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono-num text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-stone-700">HPP / Modal (Rp)</label>
              <input
                type="number"
                required
                min={500}
                value={prodHpp}
                onChange={(e) => setProdHpp(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono-num text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Stok Awal</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={prodStok}
                  onChange={(e) => setProdStok(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Stok Min.</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={prodMin}
                  onChange={(e) => setProdMin(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 font-mono-num text-xs"
                />
              </div>
            </div>
            <div className="sm:col-span-3">
              <label className="block text-xs font-semibold text-stone-700">Deskripsi Singkat</label>
              <input
                type="text"
                required
                value={prodDesc}
                onChange={(e) => setProdDesc(e.target.value)}
                className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs"
              />
            </div>
            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={busy}
                className="rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D] cursor-pointer"
              >
                Simpan Produk
              </button>
            </div>
          </form>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2.5 font-semibold">Produk</th>
                <th className="py-2.5 font-semibold">Kategori</th>
                <th className="py-2.5 text-right font-semibold">Harga Jual</th>
                <th className="py-2.5 text-right font-semibold">HPP</th>
                <th className="py-2.5 text-right font-semibold">Stok / Min</th>
                <th className="py-2.5 font-semibold">Status</th>
                {isAdmin && <th className="py-2.5 text-right font-semibold">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="py-2.5 font-semibold text-stone-900">{p.nama_produk}</td>
                  <td className="py-2.5 text-stone-600">{p.kategori}</td>
                  <td className="py-2.5 text-right font-mono-num">{formatRupiah(p.harga)}</td>
                  <td className="py-2.5 text-right font-mono-num text-stone-500">{formatRupiah(p.hpp)}</td>
                  <td className="py-2.5 text-right font-mono-num font-semibold">
                    {p.stok} / {p.stok_minimum}
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`font-semibold ${
                        p.stock_status === 'HABIS'
                          ? 'text-red-700'
                          : p.stock_status === 'STOK_MINIMUM'
                            ? 'text-amber-700'
                            : 'text-emerald-800'
                      }`}
                    >
                      {STOCK_STATUS_LABELS[p.stock_status]}
                    </span>
                  </td>
                  {isAdmin && (
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleProduct(p)}
                        className="rounded border border-stone-300 px-2.5 py-1 text-[11px] font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
                      >
                        {p.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                      </button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Kartu Stok / Stock Movement History */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-stone-900">
          Kartu Stok (Riwayat Pergerakan Stok)
        </h2>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2.5 font-semibold">Waktu</th>
                <th className="py-2.5 font-semibold">Produk</th>
                <th className="py-2.5 font-semibold">Tipe</th>
                <th className="py-2.5 text-right font-semibold">Qty</th>
                <th className="py-2.5 text-right font-semibold">Sebelum → Sesudah</th>
                <th className="py-2.5 font-semibold">Keterangan & Pelaku</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {movements.map((m) => (
                <tr key={m.id}>
                  <td className="py-2.5 font-mono-num text-stone-500">{formatDateTime(m.created_at)}</td>
                  <td className="py-2.5 font-semibold text-stone-900">{m.product_name}</td>
                  <td className="py-2.5 text-stone-700">{MOVEMENT_TYPE_LABELS[m.tipe]}</td>
                  <td className="py-2.5 text-right font-mono-num font-semibold">{m.quantity}</td>
                  <td className="py-2.5 text-right font-mono-num">
                    {m.stok_sebelum} → <strong>{m.stok_sesudah}</strong>
                  </td>
                  <td className="py-2.5 text-stone-600">
                    {m.keterangan} <span className="text-stone-400">({m.created_by})</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
