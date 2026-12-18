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

const CATEGORY_TEXT_COLORS: Record<string, string> = {
  Keripik: 'text-[#2563EB]',
  Peyek: 'text-[#059669]',
  Pedas: 'text-[#DB2777]',
  Klasik: 'text-[#7C3AED]',
  Paket: 'text-[#0F766E]',
};

const ProductGalaxyFallback: React.FC<{ name: string; category: string }> = ({ name, category }) => (
  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#EDE9FE] via-[#FCE7F3]/70 to-[#DBEAFE] p-6 text-center">
    <svg
      viewBox="0 0 80 80"
      className="h-14 w-14 text-[#4C1D95]/85"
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
    <span className={`mt-2.5 text-xs font-bold ${CATEGORY_TEXT_COLORS[category] || 'text-[#6D28D9]'}`}>
      {category}
    </span>
    <span className="mt-0.5 text-xs text-slate-700 line-clamp-1">{name}</span>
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
        <div className="rounded-3xl border border-indigo-300/25 bg-gradient-to-r from-[#4C3592] via-[#373080] to-[#1D3B8B] p-6 text-white shadow-xl sm:p-8">
          <p className="text-xs font-semibold text-[#F9A8D4]">Layanan & Pengambilan</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-white text-balance">
            Informasi Toko & Pengiriman
          </h1>
          <p className="mt-2 max-w-2xl text-base text-slate-200">
            Ketahui jam operasional, ketentuan minimum pemesanan, tarif pengantaran, serta lokasi gerai pengambilan langsung.
          </p>
        </div>

        <div className="mt-8 rounded-3xl border border-indigo-400/20 bg-[#171E4B]/90 p-5 shadow-xl sm:p-6">
          <div className="grid gap-6 md:grid-cols-2">
            <div className="rounded-2xl border border-indigo-100 bg-white p-6 text-slate-900 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#1E3A8A]">Operasional & Tarif</h2>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-600">Nama Usaha</dt>
                  <dd className="font-semibold text-slate-900">{settings?.nama_toko || 'Kletak-Kletik Snack'}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-600">Jam Buka</dt>
                  <dd className="font-semibold text-slate-900">{settings?.jam_buka || '-'}</dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-600">Minimum Pemesanan</dt>
                  <dd className="font-mono-num font-semibold text-[#059669]">
                    {formatRupiah(settings?.minimum_order ?? 35000)}
                  </dd>
                </div>
                <div className="flex justify-between border-b border-slate-100 pb-2.5">
                  <dt className="text-slate-600">Tarif Ongkos Kirim (Diantar)</dt>
                  <dd className="font-mono-num font-semibold text-[#2563EB]">
                    {formatRupiah(settings?.tarif_ongkir ?? 10000)}
                  </dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-600">Batas Waktu Pembayaran</dt>
                  <dd className="font-mono-num font-semibold text-[#7C3AED]">
                    {settings?.batas_expire_jam ?? 24} jam
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-indigo-100 bg-white p-6 text-slate-900 shadow-sm">
              <h2 className="font-display text-lg font-bold text-[#6D28D9]">Kanal Pembayaran & Lokasi Gerai</h2>
              <div className="mt-4 space-y-3 text-sm text-slate-700">
                <div>
                  <p className="text-xs font-semibold text-[#2563EB]">Transfer Bank</p>
                  <p className="mt-0.5 font-medium text-slate-900">{settings?.rekening_bank}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#059669]">QRIS</p>
                  <p className="mt-0.5 font-medium text-slate-900">{settings?.qris_info}</p>
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#DB2777]">E-Wallet</p>
                  <p className="mt-0.5 font-medium text-slate-900">{settings?.ewallet_info}</p>
                </div>
                <div className="border-t border-slate-100 pt-2">
                  <p className="text-xs font-semibold text-[#1E3A8A]">Lokasi Pengambilan Sendiri</p>
                  <ul className="mt-1.5 space-y-1.5">
                    {(settings?.lokasi_toko_list || []).map((loc) => (
                      <li key={loc} className="flex items-start gap-2 text-slate-800">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#059669]" />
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
                    className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-indigo-100"
                  >
                    <MapPin className="h-3.5 w-3.5 text-[#6D28D9]" />
                    Buka Google Maps
                  </a>
                )}
                {settings?.whatsapp_number && (
                  <a
                    href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack, saya ingin bertanya tentang pesanan.')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 rounded-lg bg-[#059669] px-4 py-2 text-xs font-semibold text-white hover:bg-[#047857]"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                    Chat via WhatsApp
                  </a>
                )}
                <button
                  type="button"
                  onClick={onNavigateChat}
                  className="inline-flex items-center gap-2 rounded-lg border border-pink-200 bg-pink-50 px-4 py-2 text-xs font-semibold text-[#BE185D] hover:bg-pink-100 cursor-pointer"
                >
                  Chat In-App
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-10">
      {/* Block 1: Layered Galaxy Purple-Blue Hero Block with Nested Navy Media Panel */}
      <section className="grid items-stretch gap-8 rounded-3xl border border-indigo-300/25 bg-gradient-to-br from-[#4C3592] via-[#342F82] to-[#1D3B8B] p-6 shadow-xl sm:p-8 lg:grid-cols-12">
        <div className="flex flex-col justify-center lg:col-span-6">
          <p className="text-xs font-semibold tracking-wide text-[#F9A8D4]">
            UMKM Camilan Tradisional · Produksi Harian Segar
          </p>
          <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-white sm:text-5xl text-balance leading-[1.12]">
            Camilan Renyah Nusantara untuk Meja Keluarga
          </h1>
          <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-200">
            Pesan keripik pisang kepok, peyek kacang daun jeruk, hingga rengginang ketan gurih langsung dari dapur produksi kami. Pilih tanggal pengiriman dan lacak proses pengemasan secara transparan.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="#katalog-produk"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#131942] shadow-sm hover:bg-sky-50 transition-colors"
            >
              <ShoppingBag className="h-4 w-4 text-[#2563EB]" />
              Pesan Snack Sekarang
            </a>
            <button
              type="button"
              onClick={onNavigateChat}
              className="inline-flex items-center gap-2 rounded-xl border border-pink-300/35 bg-[#121640]/85 px-5 py-3 text-sm font-semibold text-white hover:bg-[#1A2059] transition-colors cursor-pointer"
            >
              Tanya Penjual
            </button>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="h-full min-h-[260px] rounded-2xl border border-indigo-200/20 bg-[#10153C]/90 p-2.5 shadow-inner">
            <div className="h-full overflow-hidden rounded-xl border border-white/10">
              <img
                src="/src/assets/images/hero_snack_spread_1796957309223.jpg"
                alt="Sajian aneka snack tradisional Kletak-Kletik seperti keripik pisang, peyek kacang, dan keripik tempe"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Block 2: Cosmic Navy-Blue Info Block featuring White, Blue, Green & Pink Accents */}
      <section
        aria-label="Informasi singkat toko"
        className="mt-6 grid grid-cols-2 gap-4 rounded-2xl border border-sky-400/20 bg-gradient-to-r from-[#132054] via-[#212363] to-[#3B1F6E] px-6 py-4 text-white shadow-lg sm:grid-cols-4 sm:divide-x sm:divide-white/15"
      >
        <div className="sm:pr-4">
          <p className="text-xs text-sky-200">Jam Operasional</p>
          <p className="mt-0.5 text-sm font-semibold text-white">
            {settings?.jam_buka || 'Senin - Sabtu, 08:00 - 17:00'}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-emerald-200">Minimum Pemesanan</p>
          <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#34D399]">
            {formatRupiah(settings?.minimum_order ?? 35000)}
          </p>
        </div>
        <div className="sm:px-4">
          <p className="text-xs text-sky-200">Ongkir Pengantaran</p>
          <p className="mt-0.5 font-mono-num text-sm font-semibold text-[#7DD3FC]">
            {formatRupiah(settings?.tarif_ongkir ?? 10000)}
          </p>
        </div>
        <div className="sm:pl-4">
          <p className="text-xs text-pink-200">Kode Kupon Aktif</p>
          <p className="mt-0.5 font-mono-num text-sm font-bold text-[#F472B6]">
            {settings?.kupon_list?.filter((k) => k.active).map((k) => k.code).join(' / ') || 'KLETAK10'}
          </p>
        </div>
      </section>

      {/* Block 3: Layered Indigo-Purple Catalog Block enclosing Crisp White Product Cards */}
      <section
        id="katalog-produk"
        className="mt-8 rounded-3xl border border-indigo-400/20 bg-gradient-to-b from-[#23215C]/95 via-[#181E4F]/95 to-[#121740]/95 p-5 shadow-xl sm:p-8"
      >
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#34D399]">Pilihan Camilan Favorit</p>
            <h2 className="mt-0.5 font-display text-2xl font-bold text-white">Katalog Produk</h2>
            <p className="mt-1 text-sm text-slate-300">
              Pilih varian camilan favorit Anda dan tambahkan ke keranjang belanja.
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6D28D9]" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari keripik, peyek..."
                aria-label="Cari produk snack"
                className="w-full rounded-xl border border-indigo-200/70 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#38BDF8] focus:outline-none sm:w-56"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-indigo-300/20 bg-[#0D1234] p-1">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#7C3AED] text-white shadow-xs'
                      : 'text-slate-300 hover:bg-white/10 hover:text-white'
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
              <div key={idx} className="h-80 animate-pulse rounded-2xl border border-indigo-400/20 bg-white/10" />
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-indigo-200 bg-white p-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Tidak ada produk yang cocok dengan pencarian Anda.
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('Semua');
                setSearchQuery('');
              }}
              className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-[#1E3A8A] hover:bg-indigo-100 cursor-pointer"
            >
              Tampilkan Semua Produk
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stok <= 0;
              const showFallback = !product.foto_url || failedImages[product.id];
              const categoryColor = CATEGORY_TEXT_COLORS[product.kategori] || 'text-[#2563EB]';
              return (
                <article
                  key={product.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-indigo-100/90 bg-white text-slate-900 shadow-md transition-all duration-200 hover:-translate-y-0.5 hover:border-pink-300 hover:shadow-xl"
                >
                  <button
                    type="button"
                    onClick={() => openDetail(product)}
                    className="relative aspect-[4/3] w-full overflow-hidden bg-slate-100 text-left cursor-pointer"
                  >
                    {showFallback ? (
                      <ProductGalaxyFallback name={product.nama_produk} category={product.kategori} />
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
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="text-slate-500">
                          <span className={`font-bold ${categoryColor}`}>{product.kategori}</span> · {product.berat_gram}g
                        </span>
                        <span
                          className={`font-semibold ${
                            product.stock_status === 'HABIS'
                              ? 'text-[#BE185D]'
                              : product.stock_status === 'STOK_MINIMUM'
                                ? 'text-[#7C3AED]'
                                : 'text-[#059669]'
                          }`}
                        >
                          {STOCK_STATUS_LABELS[product.stock_status]} ({product.stok})
                        </span>
                      </div>

                      <h3 className="mt-1.5 font-display text-lg font-bold text-[#0F173D]">
                        <button
                          type="button"
                          onClick={() => openDetail(product)}
                          className="text-left hover:text-[#2563EB] cursor-pointer"
                        >
                          {product.nama_produk}
                        </button>
                      </h3>
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                        {product.deskripsi}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <span className="font-mono-num text-base font-bold text-[#1E3A8A]">
                        {formatRupiah(product.harga)}
                      </span>
                      <button
                        type="button"
                        disabled={outOfStock}
                        onClick={() => onAddToCart(product, 1)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-500 disabled:cursor-not-allowed cursor-pointer whitespace-nowrap shrink-0 transition-colors"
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
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pdp-title"
        >
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-indigo-200 bg-white text-slate-900 shadow-2xl">
            <div className="relative aspect-[16/10] bg-slate-100">
              {!detailProduct.foto_url || failedImages[detailProduct.id] ? (
                <ProductGalaxyFallback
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
                className="absolute right-3 top-3 rounded-lg bg-white/95 p-2 text-slate-700 shadow hover:bg-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  <span className={`font-bold ${CATEGORY_TEXT_COLORS[detailProduct.kategori] || 'text-[#2563EB]'}`}>
                    {detailProduct.kategori}
                  </span>{' '}
                  · Berat bersih {detailProduct.berat_gram} gram
                </span>
                <span className="font-semibold text-[#059669]">
                  Stok tersedia: {detailProduct.stok}
                </span>
              </div>
              <h2 id="pdp-title" className="mt-2 font-display text-2xl font-bold text-[#0F173D]">
                {detailProduct.nama_produk}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {detailProduct.deskripsi}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <div>
                  <p className="text-xs text-slate-500">Harga Satuan</p>
                  <p className="font-mono-num text-xl font-bold text-[#1E3A8A]">
                    {formatRupiah(detailProduct.harga)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="flex items-center rounded-lg border border-slate-300 bg-white">
                    <button
                      type="button"
                      onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                      aria-label="Kurangi jumlah"
                      className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
                    >
                      -
                    </button>
                    <span className="font-mono-num px-3 text-sm font-semibold text-slate-900">
                      {detailQty}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setDetailQty((q) => Math.min(Math.max(1, detailProduct.stok), q + 1))
                      }
                      aria-label="Tambah jumlah"
                      className="px-3 py-2 text-sm font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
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
                    className="rounded-lg bg-[#2563EB] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-slate-300 cursor-pointer"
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
