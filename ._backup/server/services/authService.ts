import crypto from 'node:crypto';
import {
  AutentikasiError,
  TidakBerhakError,
  ValidasiError,
} from '../core/exceptions';
import {
  generateSessionToken,
  hashPassword,
  sanitizeText,
  validateEmail,
  validateUsername,
  verifyPassword,
} from '../core/security';
import { DataRepository } from '../repository/repository';
import { PublicUser, User, UserRole } from '../types/domain';
import { appendAuditLog } from './auditService';

const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours per Blueprint section 10
export const MANAGER_ROLES: UserRole[] = ['ADMIN', 'STAFF_GUDANG', 'OWNER'];

const DEFAULT_MANAGERS: { id: string; username: string; nama_lengkap: string; email: string; phone: string; role: UserRole }[] = [
  {
    id: 'user-admin',
    username: 'admin',
    nama_lengkap: 'Admin Penjual UMKM',
    email: 'admin@kletakkletik.internal',
    phone: '081200000001',
    role: 'ADMIN',
  },
  {
    id: 'user-staff-gudang',
    username: 'gudang',
    nama_lengkap: 'Staff Gudang UMKM',
    email: 'gudang@kletakkletik.internal',
    phone: '081200000002',
    role: 'STAFF_GUDANG',
  },
  {
    id: 'user-owner',
    username: 'owner',
    nama_lengkap: 'Owner UMKM',
    email: 'owner@kletakkletik.internal',
    phone: '081200000003',
    role: 'OWNER',
  },
];

export function toPublicUser(user: User): PublicUser {
  const { password_hash: _ph, salt: _s, ...pub } = user;
  return pub;
}

function getEnvPasswordForRole(role: UserRole): string | null {
  const roleVar =
    role === 'ADMIN'
      ? process.env.ADMIN_PASSWORD
      : role === 'STAFF_GUDANG'
        ? process.env.STAFF_PASSWORD
        : role === 'OWNER'
          ? process.env.OWNER_PASSWORD
          : undefined;

  if (roleVar && roleVar.trim().length > 0) {
    return roleVar.trim();
  }
  const sharedPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (sharedPasscode.length >= 6) {
    return sharedPasscode;
  }
  return null;
}

function constantTimeMatch(input: string, expected: string): boolean {
  const h1 = crypto.createHash('sha256').update(input).digest();
  const h2 = crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(h1, h2);
}

export class AuthService {
  constructor(private readonly repo: DataRepository) {}

  private ensureManagerAccountsExist(users: User[]): User[] {
    const now = new Date().toISOString();
    for (const def of DEFAULT_MANAGERS) {
      const existing = users.find((u) => u.role === def.role);
      if (!existing) {
        users.push({
          ...def,
          password_hash: '',
          salt: '',
          created_at: now,
        });
      } else if (!existing.username) {
        existing.username = def.username;
      }
    }
    return users.filter((u) => MANAGER_ROLES.includes(u.role));
  }

  public getClaimStatus(): {
    isClaimed: boolean;
    hasEnvPasscode: boolean;
    hasEnvCredentials: boolean;
    managers: { username: string; nama_lengkap: string; role: UserRole; isReady: boolean }[];
    managerEmails: { role: UserRole; email: string }[];
  } {
    const db = this.repo.read();
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim().length > 0);
    const managers = DEFAULT_MANAGERS.map((def) => {
      const found = db.users.find((u) => u.role === def.role);
      const envPass = getEnvPasswordForRole(def.role);
      const isReady = Boolean(envPass || (found && found.password_hash));
      return {
        username: found?.username || def.username,
        nama_lengkap: found?.nama_lengkap || def.nama_lengkap,
        role: def.role,
        isReady,
        email: found?.email || def.email,
      };
    });

    const isClaimed = managers.every((m) => m.isReady);
    const hasEnvCredentials = DEFAULT_MANAGERS.every((def) => Boolean(getEnvPasswordForRole(def.role)));

    return {
      isClaimed,
      hasEnvPasscode,
      hasEnvCredentials,
      managers: managers.map(({ username, nama_lengkap, role, isReady }) => ({
        username,
        nama_lengkap,
        role,
        isReady,
      })),
      managerEmails: managers.map(({ role, email }) => ({ role, email })),
    };
  }

  /**
   * One-time atomic activation of initial passwords for pre-registered Pengelola accounts
   * (admin, gudang, owner). Locks once all 3 accounts have hashed passwords unless ADMIN_PASSCODE matches.
   */
  public async setupManagers(input: {
    password?: string;
    adminPassword?: string;
    staffPassword?: string;
    ownerPassword?: string;
    passcode?: string;
    loginAs?: string;
  }): Promise<{
    token: string;
    user: PublicUser;
    accounts: { username: string; role: UserRole }[];
  }> {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const adminPass = (input.adminPassword || input.password || '').trim();
    const staffPass = (input.staffPassword || input.password || '').trim();
    const ownerPass = (input.ownerPassword || input.password || '').trim();

    if (!adminPass || !staffPass || !ownerPass) {
      throw new ValidasiError('Kata sandi awal wajib diisi (minimal 6 karakter).');
    }

    const adminCreds = hashPassword(adminPass);
    const staffCreds = hashPassword(staffPass);
    const ownerCreds = hashPassword(ownerPass);

    return this.repo.withLock((db) => {
      const managers = this.ensureManagerAccountsExist(db.users);
      const alreadyActivated = managers.every((m) => Boolean(m.password_hash));

      if (envPasscode.length > 0) {
        if (!input.passcode || input.passcode.trim() !== envPasscode) {
          throw new TidakBerhakError('Kode akses pengelola (ADMIN_PASSCODE) tidak sesuai.');
        }
      } else if (alreadyActivated) {
        throw new TidakBerhakError(
          'Akun pengelola sudah diaktifkan. Silakan masuk melalui Portal Pengelola menggunakan username.',
        );
      }

      const roleCredMap: Record<string, { hash: string; salt: string }> = {
        ADMIN: adminCreds,
        STAFF_GUDANG: staffCreds,
        OWNER: ownerCreds,
      };

      for (const m of managers) {
        const creds = roleCredMap[m.role];
        if (creds) {
          m.password_hash = creds.hash;
          m.salt = creds.salt;
        }
      }

      const targetUsername = (input.loginAs || 'admin').toLowerCase();
      const loginUser =
        managers.find((m) => (m.username || '').toLowerCase() === targetUsername) ||
        managers.find((m) => m.role === 'ADMIN')!;

      const nowMs = Date.now();
      db.sessions = db.sessions.filter((s) => new Date(s.expires_at).getTime() > nowMs);
      const token = generateSessionToken();
      db.sessions.push({
        token,
        user_id: loginUser.id,
        expires_at: new Date(nowMs + SESSION_TTL_MS).toISOString(),
      });

      appendAuditLog(db, {
        userId: loginUser.id,
        userName: loginUser.nama_lengkap,
        action: 'SETUP_MANAGERS',
        entity: 'User',
        entityId: loginUser.id,
        oldValue: alreadyActivated ? 'RESET' : 'INITIAL',
        newValue: 'ACTIVATED (admin, gudang, owner)',
      });

      return {
        token,
        user: toPublicUser(loginUser),
        accounts: managers.map((m) => ({
          username: m.username || m.role.toLowerCase(),
          role: m.role,
        })),
      };
    });
  }

  /**
   * Backward-compatible alias that activates the pre-seeded Pengelola accounts (admin, gudang, owner).
   */
  public async claimStaffAccess(input: {
    nama_lengkap?: string;
    email?: string;
    password: string;
    passcode?: string;
  }): Promise<{ token: string; user: PublicUser; createdAccounts: { role: UserRole; email: string }[] }> {
    const res = await this.setupManagers({
      password: input.password,
      passcode: input.passcode,
      loginAs: 'admin',
    });
    const db = this.repo.read();
    const managers = db.users.filter((u) => MANAGER_ROLES.includes(u.role));
    return {
      token: res.token,
      user: res.user,
      createdAccounts: managers.map((m) => ({ role: m.role, email: m.email })),
    };
  }

  /**
   * Customer registration — strictly creates PELANGGAN accounts authenticated by email.
   */
  public async register(input: {
    nama_lengkap: string;
    email: string;
    phone: string;
    password: string;
  }): Promise<{ token: string; user: PublicUser }> {
    const nama = sanitizeText(input.nama_lengkap, 'Nama lengkap', 80, true);
    const email = validateEmail(input.email);
    const phone = sanitizeText(input.phone, 'Nomor HP', 25, true);
    const { hash, salt } = hashPassword(input.password);

    if (email.endsWith('.internal')) {
      throw new ValidasiError('Domain email tersebut khusus akun internal pengelola.');
    }

    return this.repo.withLock((db) => {
      const exists = db.users.some((u) => u.email === email);
      if (exists) {
        throw new ValidasiError('Email sudah terdaftar. Silakan login.');
      }

      const newUser: User = {
        id: crypto.randomUUID(),
        nama_lengkap: nama,
        email,
        phone,
        password_hash: hash,
        salt,
        role: 'PELANGGAN',
        created_at: new Date().toISOString(),
      };

      db.users.push(newUser);
      const token = generateSessionToken();
      db.sessions.push({
        token,
        user_id: newUser.id,
        expires_at: new Date(Date.now() + SESSION_TTL_MS).toISOString(),
      });

      return { token, user: toPublicUser(newUser) };
    });
  }

  /**
   * Customer login — strictly uses Email + Password and only authenticates PELANGGAN accounts.
   */
  public async loginCustomer(input: { email: string; password: string }): Promise<{ token: string; user: PublicUser }> {
    const email = validateEmail(input.email);
    const password = typeof input.password === 'string' ? input.password : '';
    if (!password) {
      throw new ValidasiError('Kata sandi wajib diisi.');
    }

    return this.repo.withLock((db) => {
      const user = db.users.find((u) => u.email === email);
      if (!user) {
        throw new AutentikasiError('Email atau kata sandi pelanggan salah.');
      }
      if (MANAGER_ROLES.includes(user.role)) {
        throw new AutentikasiError(
          'Akun pengelola masuk melalui Portal Pengelola menggunakan username (admin, gudang, atau owner).',
        );
      }
      if (!user.password_hash || !verifyPassword(password, user.salt, user.password_hash)) {
        throw new AutentikasiError('Email atau kata sandi pelanggan salah.');
      }

      const nowMs = Date.now();
      db.sessions = db.sessions.filter((s) => new Date(s.expires_at).getTime() > nowMs);

      const token = generateSessionToken();
      db.sessions.push({
        token,
        user_id: user.id,
        expires_at: new Date(nowMs + SESSION_TTL_MS).toISOString(),
      });

      return { token, user: toPublicUser(user) };
    });
  }

  /**
   * Manager login — strictly uses Username + Password and only authenticates ADMIN, STAFF_GUDANG, or OWNER.
   */
  public async loginManager(input: { username: string; password: string }): Promise<{ token: string; user: PublicUser }> {
    const username = validateUsername(input.username);
    const password = typeof input.password === 'string' ? input.password : '';
    if (!password) {
      throw new ValidasiError('Kata sandi wajib diisi.');
    }

    return this.repo.withLock((db) => {
      this.ensureManagerAccountsExist(db.users);
      const user = db.users.find(
        (u) => MANAGER_ROLES.includes(u.role) && (u.username || '').toLowerCase() === username,
      );

      if (!user) {
        throw new AutentikasiError('Username atau kata sandi pengelola salah.');
      }

      const envPass = getEnvPasswordForRole(user.role);
      let isValid = false;

      if (envPass) {
        isValid = constantTimeMatch(password, envPass);
      } else if (user.password_hash) {
        isValid = verifyPassword(password, user.salt, user.password_hash);
      } else {
        throw new AutentikasiError(
          'Password awal pengelola belum diaktivasi. Silakan buat password awal di form Aktivasi Pengelola.',
        );
      }

      if (!isValid) {
        throw new AutentikasiError('Username atau kata sandi pengelola salah.');
      }

      const nowMs = Date.now();
      db.sessions = db.sessions.filter((s) => new Date(s.expires_at).getTime() > nowMs);

      const token = generateSessionToken();
      db.sessions.push({
        token,
        user_id: user.id,
        expires_at: new Date(nowMs + SESSION_TTL_MS).toISOString(),
      });

      return { token, user: toPublicUser(user) };
    });
  }

  /**
   * Routes generic auth.login strictly to customer email login (separated from auth.loginManager).
   */
  public async login(input: { email: string; password: string }): Promise<{ token: string; user: PublicUser }> {
    return this.loginCustomer(input);
  }

  public async logout(token: string | null): Promise<{ loggedOut: boolean }> {
    if (!token) return { loggedOut: true };
    return this.repo.withLock((db) => {
      db.sessions = db.sessions.filter((s) => s.token !== token);
      return { loggedOut: true };
    });
  }

  public authenticate(token: string | null | undefined): PublicUser {
    if (!token) {
      throw new AutentikasiError('Silakan login terlebih dahulu.');
    }
    const db = this.repo.read();
    const session = db.sessions.find((s) => s.token === token);
    if (!session) {
      throw new AutentikasiError('Token sesi tidak ditemukan.');
    }
    if (new Date(session.expires_at).getTime() <= Date.now()) {
      throw new AutentikasiError('Sesi telah berakhir. Silakan login kembali.');
    }
    const user = db.users.find((u) => u.id === session.user_id);
    if (!user) {
      throw new AutentikasiError('Pengguna tidak ditemukan.');
    }
    return toPublicUser(user);
  }

  public requireRole(user: PublicUser, allowed: UserRole[]): void {
    if (!allowed.includes(user.role)) {
      throw new TidakBerhakError(
        `Akses ditolak. Fitur ini hanya untuk peran: ${allowed.join(', ')}.`,
      );
    }
  }

  public async updateMe(
    user: PublicUser,
    input: { nama_lengkap?: string; phone?: string },
  ): Promise<PublicUser> {
    const nama = input.nama_lengkap !== undefined ? sanitizeText(input.nama_lengkap, 'Nama lengkap', 80, true) : undefined;
    const phone = input.phone !== undefined ? sanitizeText(input.phone, 'Nomor HP', 25, true) : undefined;

    return this.repo.withLock((db) => {
      const target = db.users.find((u) => u.id === user.id);
      if (!target) throw new AutentikasiError('Pengguna tidak ditemukan.');
      if (nama !== undefined) target.nama_lengkap = nama;
      if (phone !== undefined) target.phone = phone;
      return toPublicUser(target);
    });
  }
}
