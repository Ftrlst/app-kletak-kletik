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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5">
        <div>
          <p className="text-xs font-semibold text-[#166534]">
            Workspace Pengelola UMKM · Peran: {user.role}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-stone-900">
            Operasional, Stok & Akuntansi
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 p-1">
          {canSeeOrdersOrStock && (
            <>
              <button
                type="button"
                onClick={() => setTab('orders')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'orders'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Pesanan & Verifikasi
              </button>
              <button
                type="button"
                onClick={() => setTab('inventory')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'inventory'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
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
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'accounting'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Akuntansi & Laporan
              </button>
              <button
                type="button"
                onClick={() => setTab('audit')}
                className={`rounded-md px-3.5 py-2 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                  tab === 'audit'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                Audit & Pengaturan
              </button>
            </>
          )}
        </div>
      </div>

      <div className="mt-6">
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
