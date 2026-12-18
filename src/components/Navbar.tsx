import React, { useState } from 'react';
import { Menu, ShoppingBag, User, X } from 'lucide-react';
import { PublicUser } from '../types/app';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveTab = 'katalog' | 'pesanan' | 'chat' | 'info' | 'kelola';

interface NavbarProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  cartCount: number;
  onOpenCart: () => void;
  user: PublicUser | null;
  onOpenAuth: (portal?: 'pelanggan' | 'pengelola') => void;
  unreadChat: number;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  onNavigate,
  cartCount,
  onOpenCart,
  user,
  onOpenAuth,
  unreadChat,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isManager =
    user && (user.role === 'ADMIN' || user.role === 'STAFF_GUDANG' || user.role === 'OWNER');

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'katalog', label: 'Katalog' },
    { id: 'pesanan', label: 'Pesanan' },
    { id: 'chat', label: unreadChat > 0 ? `Chat (${unreadChat})` : 'Chat' },
    { id: 'info', label: 'Info Toko' },
    ...(isManager ? [{ id: 'kelola' as ActiveTab, label: 'Kelola' }] : []),
  ];

  const handleNavClick = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-indigo-400/20 bg-[#0D1333]/92 backdrop-blur-md no-print">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:gap-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('katalog')}
          className="font-display text-lg font-bold tracking-tight whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#38BDF8]"
        >
          <span className="text-white">Kletak-</span>
          <span className="text-[#34D399]">Kletik</span>
        </button>

        {/* Zone 2: Concise single-line nav links */}
        <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-6">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 cursor-pointer ${
                  active
                    ? 'border-[#F472B6] text-white font-semibold'
                    : 'border-transparent text-slate-300 hover:text-white hover:border-sky-400/70'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary action area */}
        <div className="flex items-center gap-2.5 shrink-0">
          <PWAInstallButton />

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Buka keranjang belanja, ${cartCount} item`}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-300/25 bg-[#192252] px-3 py-2 text-xs font-semibold text-white hover:bg-[#222D6B] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShoppingBag className="h-4 w-4 text-[#34D399]" />
            <span className="hidden sm:inline">Keranjang</span>
            <span className="font-mono-num text-[#F9A8D4]">({cartCount})</span>
          </button>

          {!user && (
            <button
              type="button"
              onClick={() => onOpenAuth('pengelola')}
              className="hidden sm:inline-flex items-center rounded-lg border border-purple-300/30 bg-[#2E1E5E] px-3 py-2 text-xs font-semibold text-purple-100 hover:bg-[#3B2678] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Portal Pengelola
            </button>
          )}

          <button
            type="button"
            onClick={() => onOpenAuth('pelanggan')}
            className="inline-flex items-center gap-2 rounded-lg bg-white px-3.5 py-2 text-xs font-semibold text-[#0F173D] hover:bg-sky-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
          >
            <User className="h-3.5 w-3.5 text-[#2563EB]" />
            <span className="max-w-[110px] truncate">
              {user ? user.nama_lengkap.split(' ')[0] : 'Masuk'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
            aria-expanded={mobileMenuOpen}
            className="inline-flex md:hidden items-center justify-center rounded-lg border border-indigo-300/25 bg-[#192252] p-2 text-white hover:bg-[#222D6B] cursor-pointer"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Menu navigasi mobile"
          className="border-t border-indigo-400/20 bg-[#10173D] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-medium cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white font-semibold'
                      : 'text-slate-200 hover:bg-white/10'
                  }`}
                >
                  <span>{item.label}</span>
                </button>
              );
            })}
            {!user && (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('pengelola');
                }}
                className="mt-1 flex w-full items-center justify-between rounded-lg border border-pink-400/30 bg-[#2E1E5E] px-3 py-2.5 text-left text-sm font-semibold text-pink-100 hover:bg-[#3B2678] cursor-pointer"
              >
                <span>Portal Pengelola (Admin / Gudang / Owner)</span>
              </button>
            )}
          </div>
        </nav>
      )}
    </header>
  );
};
