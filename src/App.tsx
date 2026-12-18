import React, { useCallback, useEffect, useState } from 'react';
import { AdminDashboard } from './components/AdminDashboard';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ChatPage } from './components/ChatPage';
import { ActiveTab, Navbar } from './components/Navbar';
import { OfflineIndicator } from './components/OfflineIndicator';
import { OrdersPage } from './components/OrdersPage';
import { StorefrontPage } from './components/StorefrontPage';
import { api } from './services/api';
import {
  clearCart,
  loadCart,
  loadCatalogCache,
  loadSettingsCache,
  saveCart,
  saveCatalogCache,
  saveSettingsCache,
} from './services/cart';
import { CartItem, Order, Product, PublicUser, StoreSettings } from './types/app';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('katalog');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  const [cart, setCart] = useState<CartItem[]>(() => loadCart());
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [authPortal, setAuthPortal] = useState<'pelanggan' | 'pengelola'>('pelanggan');
  const [unreadChat, setUnreadChat] = useState(0);
  const [toast, setToast] = useState<string>('');

  const openAuthModal = (portal: 'pelanggan' | 'pengelola' = 'pelanggan') => {
    setAuthPortal(portal);
    setAuthOpen(true);
  };

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((cur) => (cur === msg ? '' : cur));
    }, 3200);
  };

  const fetchCatalogAndSettings = useCallback(async (includeInactive = false) => {
    try {
      const [prods, pubSettings] = await Promise.all([
        api<Product[]>('products.list', { includeInactive }),
        api<StoreSettings>('settings.public'),
      ]);
      setProducts(prods);
      setSettings(pubSettings);
      if (!includeInactive) {
        saveCatalogCache(prods);
      }
      saveSettingsCache(pubSettings);
    } catch {
      // Offline fallback from cached catalog & settings
      const cachedProds = loadCatalogCache();
      const cachedSettings = loadSettingsCache();
      if (cachedProds) setProducts(cachedProds.products);
      if (cachedSettings) setSettings(cachedSettings);
    } finally {
      setLoadingProducts(false);
    }
  }, []);

  const fetchOrders = useCallback(async () => {
    if (!user) {
      setOrders([]);
      return;
    }
    setLoadingOrders(true);
    try {
      const list = await api<Order[]>('orders.list');
      setOrders(list);
    } catch {
      // ignore
    } finally {
      setLoadingOrders(false);
    }
  }, [user]);

  const fetchUnreadChat = useCallback(async () => {
    if (!user) {
      setUnreadChat(0);
      return;
    }
    try {
      const res = await api<{ unread: number }>('chat.unreadCount');
      setUnreadChat(res.unread);
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    const isAdminOrStaff =
      user && (user.role === 'ADMIN' || user.role === 'STAFF_GUDANG' || user.role === 'OWNER');
    fetchCatalogAndSettings(Boolean(isAdminOrStaff));
  }, [user, fetchCatalogAndSettings]);

  useEffect(() => {
    fetchOrders();
    fetchUnreadChat();
  }, [fetchOrders, fetchUnreadChat]);

  useEffect(() => {
    saveCart(cart);
  }, [cart]);

  const handleAddToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const existing = prev.find((i) => i.product_id === product.id);
      if (existing) {
        const nextQty = Math.min(product.stok, existing.quantity + qty);
        return prev.map((i) =>
          i.product_id === product.id ? { ...i, quantity: nextQty, stok_tersedia: product.stok } : i,
        );
      }
      return [
        ...prev,
        {
          product_id: product.id,
          nama_produk: product.nama_produk,
          harga: product.harga,
          foto_url: product.foto_url,
          berat_gram: product.berat_gram,
          quantity: Math.min(product.stok, qty),
          stok_tersedia: product.stok,
        },
      ];
    });
    showToast(`${product.nama_produk} ditambahkan ke keranjang.`);
  };

  const handleUpdateQty = (productId: string, qty: number) => {
    if (qty <= 0) {
      setCart((prev) => prev.filter((i) => i.product_id !== productId));
      return;
    }
    setCart((prev) =>
      prev.map((i) =>
        i.product_id === productId ? { ...i, quantity: Math.min(i.stok_tersedia, qty) } : i,
      ),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCart((prev) => prev.filter((i) => i.product_id !== productId));
  };

  const handleClearCart = () => {
    setCart([]);
    clearCart();
  };

  const handleOrderCreated = (order: Order) => {
    setOrders((prev) => [order, ...prev]);
    setActiveTab('pesanan');
    showToast(`Pesanan ${order.order_number} berhasil dibuat.`);
  };

  const handleAuthenticated = (nextUser: PublicUser | null) => {
    setUser(nextUser);
    if (!nextUser && activeTab === 'kelola') {
      setActiveTab('katalog');
    } else if (
      nextUser &&
      (nextUser.role === 'ADMIN' || nextUser.role === 'STAFF_GUDANG' || nextUser.role === 'OWNER')
    ) {
      setActiveTab('kelola');
    }
  };

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
  const isManager =
    user && (user.role === 'ADMIN' || user.role === 'STAFF_GUDANG' || user.role === 'OWNER');

  return (
    <div className="flex min-h-screen flex-col text-slate-100">
      <Navbar
        activeTab={activeTab}
        onNavigate={setActiveTab}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        user={user}
        onOpenAuth={openAuthModal}
        unreadChat={unreadChat}
      />

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 right-4 z-50 rounded-xl border border-emerald-400/35 bg-[#0F173D]/95 px-4 py-2.5 text-xs font-semibold text-white shadow-xl backdrop-blur-sm no-print"
        >
          {toast}
        </div>
      )}

      <div className="flex-1">
        {(activeTab === 'katalog' || activeTab === 'info') && (
          <StorefrontPage
            products={products.filter((p) => p.is_active)}
            loading={loadingProducts}
            settings={settings}
            onAddToCart={handleAddToCart}
            onNavigateChat={() => setActiveTab('chat')}
            viewMode={activeTab === 'info' ? 'info' : 'katalog'}
          />
        )}

        {activeTab === 'pesanan' && (
          <OrdersPage
            user={user}
            orders={orders}
            loading={loadingOrders}
            settings={settings}
            onRefresh={fetchOrders}
            onRequireAuth={() => openAuthModal('pelanggan')}
          />
        )}

        {activeTab === 'chat' && (
          <ChatPage
            user={user}
            settings={settings}
            onRequireAuth={() => openAuthModal('pelanggan')}
            onUnreadRefresh={fetchUnreadChat}
          />
        )}

        {activeTab === 'kelola' && isManager && user && (
          <AdminDashboard
            user={user}
            products={products}
            orders={orders}
            settings={settings}
            onRefreshAll={() => {
              fetchCatalogAndSettings(true);
              fetchOrders();
            }}
            onSettingsUpdated={(next) => setSettings(next)}
          />
        )}
      </div>

      <footer className="mt-12 border-t border-indigo-400/20 bg-[#080C24]/95 py-7 text-xs text-slate-300 no-print">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 sm:px-6">
          <p className="font-medium text-white">
            © 2026 <span className="text-[#34D399]">{settings?.nama_toko || 'Kletak-Kletik Snack'}</span>. Camilan Tradisional UMKM.
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => setActiveTab('katalog')}
              className="text-slate-300 hover:text-[#60A5FA] transition-colors cursor-pointer"
            >
              Katalog
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('info')}
              className="text-slate-300 hover:text-[#34D399] transition-colors cursor-pointer"
            >
              Info Toko
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('chat')}
              className="text-slate-300 hover:text-[#F472B6] transition-colors cursor-pointer"
            >
              Hubungi Penjual
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('pengelola')}
              className="font-semibold text-[#F472B6] hover:text-pink-300 transition-colors cursor-pointer"
            >
              Portal Pengelola
            </button>
          </div>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        onClose={() => setCartOpen(false)}
        items={cart}
        onUpdateQty={handleUpdateQty}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
        settings={settings}
        user={user}
        onRequireAuth={() => {
          setCartOpen(false);
          openAuthModal('pelanggan');
        }}
        onOrderCreated={handleOrderCreated}
      />

      <AuthModal
        open={authOpen}
        initialPortal={authPortal}
        onClose={() => setAuthOpen(false)}
        user={user}
        onAuthenticated={handleAuthenticated}
      />

      <OfflineIndicator />
    </div>
  );
}
