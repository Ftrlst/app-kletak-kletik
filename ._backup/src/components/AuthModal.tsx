import React, { useEffect, useState } from 'react';
import { Briefcase, LogOut, ShieldCheck, UserCheck, Users, X } from 'lucide-react';
import { api, setAuthToken } from '../services/api';
import { PublicUser, UserRole } from '../types/app';

interface ManagerSummary {
  username: string;
  nama_lengkap: string;
  role: UserRole;
  isReady: boolean;
}

interface ManagerPortalStatus {
  isClaimed: boolean;
  hasEnvPasscode: boolean;
  hasEnvCredentials: boolean;
  managers: ManagerSummary[];
}

interface AuthModalProps {
  open: boolean;
  initialPortal?: 'pelanggan' | 'pengelola';
  onClose: () => void;
  user: PublicUser | null;
  onAuthenticated: (user: PublicUser | null) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  PELANGGAN: 'Pelanggan',
  ADMIN: 'Admin / Penjual',
  STAFF_GUDANG: 'Staff Gudang',
  OWNER: 'Owner',
};

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialPortal = 'pelanggan',
  onClose,
  user,
  onAuthenticated,
}) => {
  const [portal, setPortal] = useState<'pelanggan' | 'pengelola'>(initialPortal);
  const [customerMode, setCustomerMode] = useState<'login' | 'register'>('login');
  const [portalStatus, setPortalStatus] = useState<ManagerPortalStatus | null>(null);

  // Customer form state (Email-based)
  const [email, setEmail] = useState('');
  const [customerPassword, setCustomerPassword] = useState('');
  const [namaLengkap, setNamaLengkap] = useState('');
  const [phone, setPhone] = useState('');

  // Manager form state (Username-based: admin, gudang, owner)
  const [username, setUsername] = useState('admin');
  const [managerPassword, setManagerPassword] = useState('');

  // First-run manager password activation state (when server env passwords are not set yet)
  const [setupSharedPassword, setSetupSharedPassword] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupLoginAs, setSetupLoginAs] = useState<'admin' | 'gudang' | 'owner'>('admin');
  const [showSetupReset, setShowSetupReset] = useState(false);

  // Profile edit state
  const [editNama, setEditNama] = useState('');
  const [editPhone, setEditPhone] = useState('');

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');

  useEffect(() => {
    if (!open) return;
    setPortal(initialPortal);
    setError('');
    setInfoMsg('');
    setShowSetupReset(false);
    api<ManagerPortalStatus>('auth.claimStatus')
      .then((res) => setPortalStatus(res))
      .catch(() => setPortalStatus(null));
  }, [open, initialPortal]);

  useEffect(() => {
    if (user) {
      setEditNama(user.nama_lengkap);
      setEditPhone(user.phone);
    }
  }, [user]);

  if (!open) return null;

  const handleCustomerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{ token: string; user: PublicUser }>('auth.loginCustomer', {
        email,
        password: customerPassword,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk sebagai pelanggan.');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{ token: string; user: PublicUser }>('auth.register', {
        nama_lengkap: namaLengkap,
        email,
        phone,
        password: customerPassword,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mendaftar.');
    } finally {
      setLoading(false);
    }
  };

  const handleManagerLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{ token: string; user: PublicUser }>('auth.loginManager', {
        username,
        password: managerPassword,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke Portal Pengelola.');
    } finally {
      setLoading(false);
    }
  };

  const handleSetupManagers = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api<{
        token: string;
        user: PublicUser;
        accounts: { username: string; role: UserRole }[];
      }>('auth.setupManagers', {
        password: setupSharedPassword,
        passcode: setupPasscode,
        loginAs: setupLoginAs,
      });
      setAuthToken(res.token);
      onAuthenticated(res.user);
      const list = res.accounts.map((a) => `${a.username} (${ROLE_LABELS[a.role]})`).join(' · ');
      setInfoMsg(`Password awal aktif! Akun siap masuk dengan username: ${list}`);
      setShowSetupReset(false);
      api<ManagerPortalStatus>('auth.claimStatus').then(setPortalStatus).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengaktifkan password pengelola.');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfoMsg('');
    try {
      const updated = await api<PublicUser>('users.updateMe', {
        nama_lengkap: editNama,
        phone: editPhone,
      });
      onAuthenticated(updated);
      setInfoMsg('Profil berhasil diperbarui.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    setLoading(true);
    try {
      await api('auth.logout');
    } catch {
      // ignore
    } finally {
      setAuthToken(null);
      onAuthenticated(null);
      setLoading(false);
      onClose();
    }
  };

  const managersNeedActivation = portalStatus ? !portalStatus.isClaimed && !portalStatus.hasEnvCredentials : false;
  const showActivationForm = managersNeedActivation || showSetupReset;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between border-b border-stone-200 pb-4">
          <h2 id="auth-modal-title" className="font-display text-xl font-bold text-stone-900">
            {user
              ? 'Profil Akun'
              : portal === 'pengelola'
                ? 'Portal Pengelola UMKM'
                : 'Portal Pelanggan'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog akun"
            className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
            {error}
          </div>
        )}

        {infoMsg && (
          <div role="status" className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-900">
            {infoMsg}
          </div>
        )}

        {user ? (
          <div className="mt-5 space-y-5">
            <div className="rounded-lg border border-stone-200 bg-stone-50 p-4 text-sm">
              <div className="flex items-center gap-2 font-semibold text-stone-900">
                <UserCheck className="h-4 w-4 text-[#166534]" />
                <span>{user.nama_lengkap}</span>
              </div>
              <p className="mt-1 text-xs text-stone-600">
                {user.username ? (
                  <>
                    Username: <strong className="font-mono-num text-stone-900">{user.username}</strong>
                  </>
                ) : (
                  <>
                    Email: <strong className="text-stone-900">{user.email}</strong>
                  </>
                )}{' '}
                · Peran: <strong className="text-stone-900">{ROLE_LABELS[user.role]}</strong>
              </p>
            </div>

            <form onSubmit={handleUpdateProfile} className="space-y-3.5">
              <div>
                <label htmlFor="edit-nama" className="block text-xs font-semibold text-stone-700">
                  Nama Lengkap
                </label>
                <input
                  id="edit-nama"
                  type="text"
                  required
                  value={editNama}
                  onChange={(e) => setEditNama(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="edit-phone" className="block text-xs font-semibold text-stone-700">
                  Nomor HP / WhatsApp
                </label>
                <input
                  id="edit-phone"
                  type="text"
                  required
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
              >
                {loading ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
              </button>
            </form>

            <button
              type="button"
              onClick={handleLogout}
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white py-2.5 text-sm font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              Keluar dari Sesi
            </button>
          </div>
        ) : (
          <div className="mt-5">
            {/* Primary Separation Switcher: Pelanggan vs Pengelola */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-stone-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setPortal('pelanggan');
                  setError('');
                  setInfoMsg('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  portal === 'pelanggan'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Users className="h-3.5 w-3.5" />
                <span>Pelanggan (Email)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setPortal('pengelola');
                  setError('');
                  setInfoMsg('');
                }}
                className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  portal === 'pengelola'
                    ? 'bg-white text-stone-900 shadow-sm'
                    : 'text-stone-600 hover:text-stone-900'
                }`}
              >
                <Briefcase className="h-3.5 w-3.5" />
                <span>Pengelola (Username)</span>
              </button>
            </div>

            {portal === 'pelanggan' ? (
              <div className="mt-4">
                <div className="grid grid-cols-2 gap-1 border-b border-stone-200 pb-2 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('login');
                      setError('');
                    }}
                    className={`rounded-md py-1.5 cursor-pointer ${
                      customerMode === 'login'
                        ? 'bg-emerald-50 text-[#166534]'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Masuk Pelanggan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCustomerMode('register');
                      setError('');
                    }}
                    className={`rounded-md py-1.5 cursor-pointer ${
                      customerMode === 'register'
                        ? 'bg-emerald-50 text-[#166534]'
                        : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    Daftar Akun Baru
                  </button>
                </div>

                {customerMode === 'login' ? (
                  <form onSubmit={handleCustomerLogin} className="mt-4 space-y-4">
                    <div>
                      <label htmlFor="login-email" className="block text-xs font-semibold text-stone-700">
                        Email Pelanggan
                      </label>
                      <input
                        id="login-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="login-customer-password" className="block text-xs font-semibold text-stone-700">
                        Kata Sandi
                      </label>
                      <input
                        id="login-customer-password"
                        type="password"
                        required
                        value={customerPassword}
                        onChange={(e) => setCustomerPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-lg bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Memproses...' : 'Masuk Pelanggan'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleCustomerRegister} className="mt-4 space-y-3.5">
                    <div>
                      <label htmlFor="reg-nama" className="block text-xs font-semibold text-stone-700">
                        Nama Lengkap
                      </label>
                      <input
                        id="reg-nama"
                        type="text"
                        required
                        value={namaLengkap}
                        onChange={(e) => setNamaLengkap(e.target.value)}
                        placeholder="Contoh: Budi Santoso"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-email" className="block text-xs font-semibold text-stone-700">
                        Email
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="budi@contoh.id"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-phone" className="block text-xs font-semibold text-stone-700">
                        Nomor WhatsApp / HP
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="081234567890"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-password" className="block text-xs font-semibold text-stone-700">
                        Kata Sandi
                      </label>
                      <input
                        id="reg-password"
                        type="password"
                        required
                        minLength={6}
                        value={customerPassword}
                        onChange={(e) => setCustomerPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-lg bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Mendaftarkan...' : 'Daftar Akun Pelanggan'}
                    </button>
                  </form>
                )}
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div className="rounded-lg border border-stone-200 bg-stone-50 p-3 text-xs text-stone-700">
                  <div className="flex items-center gap-1.5 font-semibold text-stone-900">
                    <ShieldCheck className="h-4 w-4 text-[#166534]" />
                    <span>Akses Internal Pengelola (Username)</span>
                  </div>
                  <p className="mt-1">
                    Pilih username peran yang sudah tersedia lalu masukkan kata sandi pengelola.
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    {(portalStatus?.managers || [
                      { username: 'admin', nama_lengkap: 'Admin Penjual', role: 'ADMIN' as UserRole, isReady: false },
                      { username: 'gudang', nama_lengkap: 'Staff Gudang', role: 'STAFF_GUDANG' as UserRole, isReady: false },
                      { username: 'owner', nama_lengkap: 'Owner', role: 'OWNER' as UserRole, isReady: false },
                    ]).map((m) => (
                      <button
                        key={m.username}
                        type="button"
                        onClick={() => setUsername(m.username)}
                        className={`rounded border px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          username.toLowerCase() === m.username.toLowerCase()
                            ? 'border-[#166534] bg-[#166534] text-white'
                            : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                        }`}
                      >
                        <span className="font-mono-num">{m.username}</span> · {ROLE_LABELS[m.role]}
                      </button>
                    ))}
                  </div>
                </div>

                {showActivationForm ? (
                  <form onSubmit={handleSetupManagers} className="space-y-3.5 rounded-lg border border-amber-200 bg-amber-50/70 p-4">
                    <p className="text-xs font-semibold text-stone-900">
                      Aktivasi Password Awal Pengelola (admin, gudang, owner)
                    </p>
                    <p className="text-xs text-stone-600 leading-relaxed">
                      Akun pengelola (<span className="font-mono-num font-semibold">admin</span>,{' '}
                      <span className="font-mono-num font-semibold">gudang</span>,{' '}
                      <span className="font-mono-num font-semibold">owner</span>) sudah terdaftar di sistem.
                      Tentukan kata sandi awal untuk mengaktifkan login username.
                    </p>
                    <div>
                      <label htmlFor="setup-login-as" className="block text-xs font-semibold text-stone-700">
                        Langsung Masuk Sebagai
                      </label>
                      <select
                        id="setup-login-as"
                        value={setupLoginAs}
                        onChange={(e) => setSetupLoginAs(e.target.value as 'admin' | 'gudang' | 'owner')}
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                      >
                        <option value="admin">admin — Admin / Penjual</option>
                        <option value="gudang">gudang — Staff Gudang</option>
                        <option value="owner">owner — Owner</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="setup-password" className="block text-xs font-semibold text-stone-700">
                        Kata Sandi Awal Pengelola (min. 6 karakter)
                      </label>
                      <input
                        id="setup-password"
                        type="password"
                        required
                        minLength={6}
                        value={setupSharedPassword}
                        onChange={(e) => setSetupSharedPassword(e.target.value)}
                        placeholder="Masukkan kata sandi awal"
                        className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    {portalStatus?.hasEnvPasscode && (
                      <div>
                        <label htmlFor="setup-passcode" className="block text-xs font-semibold text-stone-700">
                          ADMIN_PASSCODE Server
                        </label>
                        <input
                          id="setup-passcode"
                          type="password"
                          required
                          value={setupPasscode}
                          onChange={(e) => setSetupPasscode(e.target.value)}
                          className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-lg bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Mengaktifkan...' : 'Aktifkan & Masuk Pengelola'}
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handleManagerLogin} className="space-y-4">
                    <div>
                      <label htmlFor="manager-username" className="block text-xs font-semibold text-stone-700">
                        Username Pengelola
                      </label>
                      <input
                        id="manager-username"
                        type="text"
                        required
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin / gudang / owner"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="manager-password" className="block text-xs font-semibold text-stone-700">
                        Kata Sandi Pengelola
                      </label>
                      <input
                        id="manager-password"
                        type="password"
                        required
                        value={managerPassword}
                        onChange={(e) => setManagerPassword(e.target.value)}
                        placeholder="Masukkan kata sandi pengelola"
                        className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm focus:border-[#166534] focus:outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full rounded-lg bg-[#166534] py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
                    >
                      {loading ? 'Memproses...' : 'Masuk Portal Pengelola'}
                    </button>

                    {portalStatus?.hasEnvPasscode && (
                      <p className="text-center text-xs text-stone-600">
                        Ingin mengatur ulang sandi dengan ADMIN_PASSCODE?{' '}
                        <button
                          type="button"
                          onClick={() => setShowSetupReset(true)}
                          className="font-semibold text-[#166534] underline cursor-pointer"
                        >
                          Atur sandi pengelola
                        </button>
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
