import React, { useMemo, useState } from 'react';
import { MapPin, MessageCircle, Plus, Search, ShoppingBag, X } from 'lucide-react';
import { formatRupiah, STOCK_STATUS_LABELS } from '../services/format';
import { Product, StoreSettings } from '../types/app';

interface StorefrontPageProps {
  products: Product[];
  loading: boolean;
  settings: StoreSettings | null;
  onAddToCart: (product: Product, qty?: number) => void;
  onNavigateChat: () => void;
  viewMode: 'katalog' | 'info';
}

const ProductArtisanalFallback: React.FC<{ name: string; category: string }> = ({ name, category }) => (
  <div className="flex h-full w-full flex-col items-center justify-center bg-stone-100 p-6 text-center">
    <svg
      viewBox="0 0 80 80"
      className="h-14 w-14 text-[#166534]/75"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <rect x="18" y="18" width="44" height="48" rx="6" />
      <path d="M26 18V13a2 2 0 0 1 2-2h24a2 2 0 0 1 2 2v5" />
      <circle cx="40" cy="42" r="10" />
      <path d="M35 42l3 3 7-7" />
    </svg>
    <span className="mt-2.5 text-xs font-semibold text-stone-600">{category}</span>
    <span className="mt-0.5 text-xs text-stone-500 line-clamp-1">{name}</span>
  </div>
);

export const StorefrontPage: React.FC<StorefrontPageProps> = ({
  products,
  loading,
  settings,
  onAddToCart,
  onNavigateChat,
  viewMode,
}) => {
  const [selectedCategory, setSelectedCategory] = useState('Semua');
  const [searchQuery, setSearchQuery] = useState('');
  const [detailProduct, setDetailProduct] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    products.forEach((p) => set.add(p.kategori));
    return Array.from(set);
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (selectedCategory !== 'Semua' && p.kategori !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.nama_produk.toLowerCase().includes(q) ||
        p.deskripsi.toLowerCase().includes(q) ||
        p.kategori.toLowerCase().includes(q)
      );
    });
  }, [products, selectedCategory, searchQuery]);

  const openDetail = (p: Product) => {
    setDetailProduct(p);
    setDetailQty(1);
  };

  if (viewMode === 'info') {
    return (
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl font-bold tracking-tight text-stone-900 text-balance">
            Informasi Toko & Pengiriman
          </h1>
          <p className="mt-2 text-base text-stone-600">
            Ketahui jam operasional, ketentuan minimum pemesanan, tarif pengantaran, serta lokasi gerai pengambilan langsung.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-stone-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-stone-900">Operasional & Tarif</h2>
            <dl className="mt-4 space-y-3 text-sm">
              <div className="flex justify-between border-b border-stone-100 pb-2.5">
                <dt className="text-stone-600">Nama Usaha</dt>
                <dd className="font-semibold text-stone-900">{settings?.nama_toko || 'Kletak-Kletik Snack'}</dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2.5">
                <dt className="text-stone-600">Jam Buka</dt>
                <dd className="font-semibold text-stone-900">{settings?.jam_buka || '-'}</dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2.5">
                <dt className="text-stone-600">Minimum Pemesanan</dt>
                <dd className="font-mono-num font-semibold text-stone-900">
                  {formatRupiah(settings?.minimum_order ?? 35000)}
                </dd>
              </div>
              <div className="flex justify-between border-b border-stone-100 pb-2.5">
                <dt className="text-stone-600">Tarif Ongkos Kirim (Diantar)</dt>
                <dd className="font-mono-num font-semibold text-stone-900">
                  {formatRupiah(settings?.tarif_ongkir ?? 10000)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Batas Waktu Pembayaran</dt>
                <dd className="font-mono-num font-semibold text-stone-900">
                  {settings?.batas_expire_jam ?? 24} jam
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-xl border border-stone-200 bg-white p-6">
            <h2 className="font-display text-lg font-bold text-stone-900">Kanal Pembayaran & Lokasi Gerai</h2>
            <div className="mt-4 space-y-3 text-sm text-stone-700">
              <div>
                <p className="text-xs font-semibold text-stone-500">Transfer Bank</p>
                <p className="mt-0.5 font-medium text-stone-900">{settings?.rekening_bank}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-500">QRIS</p>
                <p className="mt-0.5 font-medium text-stone-900">{settings?.qris_info}</p>
              </div>
              <div>
                <p className="text-xs font-semibold text-stone-500">E-Wallet</p>
                <p className="mt-0.5 font-medium text-stone-900">{settings?.ewallet_info}</p>
              </div>
              <div className="pt-2 border-t border-stone-100">
                <p className="text-xs font-semibold text-stone-500">Lokasi Pengambilan Sendiri</p>
                <ul className="mt-1.5 space-y-1.5">
                  {(settings?.lokasi_toko_list || []).map((loc) => (
                    <li key={loc} className="flex items-start gap-2 text-stone-800">
                      <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#166534]" />
                      <span>{loc}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap gap-3">
              {settings?.maps_url && (
                <a
                  href={settings.maps_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#166534]" />
                  Buka Google Maps
                </a>
              )}
              {settings?.whatsapp_number && (
                <a
                  href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack, saya ingin bertanya tentang pesanan.')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D]"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Chat via WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={onNavigateChat}
                className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 cursor-pointer"
              >
                Chat In-App
              </button>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Section 1: Storefront Hero */}
      <section className="grid items-stretch gap-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold text-[#166534]">
            UMKM Camilan Tradisional · Produksi Harian Segar
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-stone-900 sm:text-5xl text-balance leading-[1.12]">
            Camilan Renyah Nusantara untuk Meja Keluarga
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-stone-600">
            Pesan keripik pisang kepok, peyek kacang daun jeruk, hingga rengginang ketan gurih langsung dari dapur produksi kami. Pilih tanggal pengiriman dan lacak proses pengemasan secara transparan.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="#katalog-produk"
              className="inline-flex items-center gap-2 rounded-lg bg-[#166534] px-5 py-3 text-sm font-semibold text-white hover:bg-[#14532D] transition-colors"
            >
              <ShoppingBag className="h-4 w-4" />
              Pesan Snack Sekarang
            </a>
            <button
              type="button"
              onClick={onNavigateChat}
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 hover:bg-stone-100 transition-colors cursor-pointer"
            >
              Tanya Penjual
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[260px] overflow-hidden rounded-xl border border-stone-200 bg-stone-100">
            <img
              src="/src/assets/images/hero_snack_spread_1796957309223.jpg"
              alt="Sajian aneka snack tradisional Kletak-Kletik seperti keripik pisang, peyek kacang, dan keripik tempe"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Full-width Store Facts Strip below hero */}
      <section
        aria-label="Informasi singkat toko"
        className="mt-8 grid grid-cols-2 gap-4 border-y border-stone-200 py-4 sm:grid-cols-4"
      >
        <div>
          <p className="text-xs text-stone-500">Jam Operasional</p>
          <p className="mt-0.5 text-sm font-semibold text-stone-900">
            {settings?.jam_buka || 'Senin - Sabtu, 08:00 - 17:00'}
          </p>
        </div>
        <div>
          <p className="text-xs text-stone-500">Minimum Pemesanan</p>
          <p className="mt-0.5 font-mono-num text-sm font-semibold text-stone-900">
            {formatRupiah(settings?.minimum_order ?? 35000)}
          </p>
        </div>
        <div>
          <p className="text-xs text-stone-500">Ongkir Pengantaran</p>
          <p className="mt-0.5 font-mono-num text-sm font-semibold text-stone-900">
            {formatRupiah(settings?.tarif_ongkir ?? 10000)}
          </p>
        </div>
        <div>
          <p className="text-xs text-stone-500">Kode Kupon Aktif</p>
          <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#166534]">
            {settings?.kupon_list?.filter((k) => k.active).map((k) => k.code).join(' / ') || 'KLETAK10'}
          </p>
        </div>
      </section>

      {/* Section 2: Product Catalog */}
      <section id="katalog-produk" className="mt-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <h2 className="font-display text-2xl font-bold text-stone-900">Katalog Produk</h2>
            <p className="mt-1 text-sm text-stone-600">
              Pilih varian camilan favorit Anda dan tambahkan ke keranjang belanja.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari keripik, peyek..."
                aria-label="Cari produk snack"
                className="w-full rounded-lg border border-stone-300 bg-white py-2 pl-9 pr-3 text-sm text-stone-900 focus:border-[#166534] focus:outline-none sm:w-56"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-stone-100 p-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-white text-stone-900 shadow-sm'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((idx) => (
              <div key={idx} className="h-80 animate-pulse rounded-xl border border-stone-200 bg-stone-100" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 rounded-xl border border-stone-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-stone-700">
              Tidak ada produk yang cocok dengan pencarian Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Semua');
                setSearchQuery('');
              }}
              className="mt-3 rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100 cursor-pointer"
            >
              Tampilkan Semua Produk
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stok <= 0;
              const showFallback = !product.foto_url || failedImages[product.id];
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md"
                >
                  <button
                    type="button"
                    onClick={() => openDetail(product)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100 text-left cursor-pointer"
                  >
                    {showFallback ? (
                      <ProductArtisanalFallback name={product.nama_produk} category={product.kategori} />
                    ) : (
                      <img
                        src={product.foto_url}
                        alt={product.nama_produk}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [product.id]: true }))
                        }
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                    )}
                  </button>

                  <div className="flex flex-1 flex-col justify-between p-5">
                    <div>
                      <div className="flex items-center justify-between gap-2 text-xs text-stone-500">
                        <span>
                          {product.kategori} · {product.berat_gram}g
                        </span>
                        <span
                          className={`font-semibold ${
                            product.stock_status === 'HABIS'
                              ? 'text-red-700'
                              : product.stock_status === 'STOK_MINIMUM'
                                ? 'text-amber-700'
                                : 'text-emerald-800'
                          }`}
                        >
                          {STOCK_STATUS_LABELS[product.stock_status]} ({product.stok})
                        </span>
                      </div>

                      <h3 className="mt-1.5 font-display text-lg font-bold text-stone-900">
                        <button
                          type="button"
                          onClick={() => openDetail(product)}
                          className="text-left hover:text-[#166534] cursor-pointer"
                        >
                          {product.nama_produk}
                        </button>
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-sm text-stone-600">
                        {product.deskripsi}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-stone-100 pt-4">
                      <span className="font-mono-num text-base font-bold text-stone-900">
                        {formatRupiah(product.harga)}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(product, 1)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14532D] disabled:bg-stone-300 disabled:text-stone-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        {outOfStock ? 'Habis' : 'Tambah'}
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Product Detail Modal */}
      {detailProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xl">
            <div className="relative aspect-[16/10] bg-stone-100">
              {!detailProduct.foto_url || failedImages[detailProduct.id] ? (
                <ProductArtisanalFallback
                  name={detailProduct.nama_produk}
                  category={detailProduct.kategori}
                />
              ) : (
                <img
                  src={detailProduct.foto_url}
                  alt={detailProduct.nama_produk}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={() => setDetailProduct(null)}
                aria-label="Tutup detail produk"
                className="absolute right-3 top-3 rounded-lg bg-white/95 p-2 text-stone-700 shadow hover:bg-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between text-xs text-stone-500">
                <span>
                  {detailProduct.kategori} · Berat bersih {detailProduct.berat_gram} gram
                </span>
                <span className="font-semibold text-stone-800">
                  Stok tersedia: {detailProduct.stok}
                </span>
              </div>
              <h2 id="pdp-title" className="mt-2 font-display text-2xl font-bold text-stone-900">
                {detailProduct.nama_produk}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-stone-600">
                {detailProduct.deskripsi}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-stone-200 pt-4">
                <div>
                  <p className="text-xs text-stone-500">Harga Satuan</p>
                  <p className="font-mono-num text-xl font-bold text-stone-900">
                    {formatRupiah(detailProduct.harga)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-lg border border-stone-300">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      aria-label="Kurangi jumlah"
                      className="px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono-num px-3 text-sm font-semibold text-stone-900">
                      {detailQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailQty((q) => Math.min(Math.max(1, detailProduct.stok), q + 1))
                      }
                      aria-label="Tambah jumlah"
                      className="px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      +
                    </button>
                  </div>

                  <button
                    type="button"
                    disabled={detailProduct.stok <= 0}
                    onClick={() => {
                      onAddToCart(detailProduct, detailQty);
                      setDetailProduct(null);
                    }}
                    className="rounded-lg bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:bg-stone-300 cursor-pointer"
                  >
                    {detailProduct.stok <= 0 ? 'Stok Habis' : 'Masukkan Keranjang'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
