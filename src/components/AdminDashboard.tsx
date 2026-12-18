import React, { useState } from 'react';
import { Order, Product, PublicUser, StoreSettings } from '../types/app';
import { AccountingReportsPanel } from './admin/AccountingReportsPanel';
import { AuditSettingsPanel } from './admin/AuditSettingsPanel';
import { InventoryProductsPanel } from './admin/InventoryProductsPanel';
import { OrdersVerificationPanel } from './admin/OrdersVerificationPanel';

interface AdminDashboardProps {
  user: PublicUser;
  products: Product[];
  orders: Order[];
  settings: StoreSettings | null;
  onRefreshAll: () => void;
  onSettingsUpdated: (next: StoreSettings) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  user,
  products,
  orders,
  settings,
  onRefreshAll,
  onSettingsUpdated,
}) => {
  const canSeeAccounting = user.role === 'ADMIN' || user.role === 'OWNER';
  const canSeeOrdersOrStock =
    user.role === 'ADMIN' || user.role === 'STAFF_GUDANG' || user.role === 'OWNER';

  const [tab, setTab] = useState<'orders' | 'inventory' | 'accounting' | 'audit'>(
    user.role === 'OWNER' ? 'accounting' : 'orders',
  );
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = () => {
    setRefreshKey((k) => k + 1);
    onRefreshAll();
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-4 rounded-3xl border border-indigo-300/25 bg-gradient-to-r from-[#0F1742] via-[#2B2570] to-[#5B2186] p-5 text-white shadow-xl sm:p-6">
        <div>
          <p className="text-xs font-bold text-[#F9A8D4]">
            Workspace Pengelola UMKM · Peran: {user.role}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-white">
            Operasional, Stok & Akuntansi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-indigo-300/20 bg-[#0B102B]/65 p-1">
          {canSeeOrdersOrStock && (
            <>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'orders'
                    ? 'bg-white text-[#1E1B4B] shadow-xs'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                Pesanan & Verifikasi
              </button>
              <button
                type="button"
                onClick={() => setTab('inventory')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'inventory'
                    ? 'bg-white text-[#1E1B4B] shadow-xs'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                Produk & Stok
              </button>
            </>
          )}

          {canSeeAccounting && (
            <>
              <button
                type="button"
                onClick={() => setTab('accounting')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'accounting'
                    ? 'bg-white text-[#1E1B4B] shadow-xs'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                Akuntansi & Laporan
              </button>
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
                  tab === 'audit'
                    ? 'bg-white text-[#1E1B4B] shadow-xs'
                    : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                }`}
              >
                Audit & Pengaturan
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6 rounded-3xl border border-indigo-400/20 bg-[#171E4B]/90 p-4 shadow-xl sm:p-6">
        {tab === 'orders' && (
          <OrdersVerificationPanel user={user} orders={orders} onRefresh={handleRefresh} />
        )}
        {tab === 'inventory' && (
          <InventoryProductsPanel
            user={user}
            products={products}
            onProductsChanged={handleRefresh}
          />
        )}
        {tab === 'accounting' && canSeeAccounting && (
          <AccountingReportsPanel refreshKey={refreshKey} />
        )}
        {tab === 'audit' && canSeeAccounting && (
          <AuditSettingsPanel settings={settings} onSettingsUpdated={onSettingsUpdated} />
        )}
      </div>
    </main>
  );
};
