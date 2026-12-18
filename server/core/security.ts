import crypto from 'node:crypto';
import { ValidasiError } from './exceptions';

/**
 * Hash password with per-user random salt using Node crypto.scryptSync.
 */
export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  if (!password || password.length < 6) {
    throw new ValidasiError('Kata sandi minimal harus terdiri dari 6 karakter.');
  }
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

/**
 * Constant-time verification of a password against a stored scrypt hash.
 */
export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (!password || !salt || !expectedHash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

/**
 * Formula injection mitigation as specified in Blueprint Section 7 & 10:
 * Prefix strings starting with =, +, -, or @ with a single quote before persistence.
 */
export function sanitizeFormulaInjection(value: string): string {
  const trimmed = value.trim();
  if (/^[=+\-@]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

/**
 * Strips unsafe control characters and enforces length bounds.
 */
export function sanitizeText(value: unknown, fieldName: string, maxLength = 500, required = true): string {
  if (typeof value !== 'string') {
    if (required) {
      throw new ValidasiError(`${fieldName} wajib diisi.`);
    }
    return '';
  }
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, '').trim();
  if (required && cleaned.length === 0) {
    throw new ValidasiError(`${fieldName} tidak boleh kosong.`);
  }
  if (cleaned.length > maxLength) {
    throw new ValidasiError(`${fieldName} maksimal ${maxLength} karakter.`);
  }
  return sanitizeFormulaInjection(cleaned);
}

export function validateEmail(email: unknown): string {
  const cleaned = sanitizeText(email, 'Email', 120, true).toLowerCase();
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!re.test(cleaned)) {
    throw new ValidasiError('Format email tidak valid.');
  }
  return cleaned;
}

export function validateUsername(username: unknown): string {
  const cleaned = sanitizeText(username, 'Username', 40, true).toLowerCase();
  const re = /^[a-z0-9_.-]{3,40}$/;
  if (!re.test(cleaned)) {
    throw new ValidasiError('Username harus terdiri dari 3-40 karakter huruf, angka, titik, atau garis bawah.');
  }
  return cleaned;
}

export function validatePositiveNumber(value: unknown, fieldName: string, allowZero = false): number {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    throw new ValidasiError(`${fieldName} harus berupa angka yang valid.`);
  }
  if (allowZero ? num < 0 : num <= 0) {
    throw new ValidasiError(`${fieldName} harus ${allowZero ? '>= 0' : '> 0'}.`);
  }
  return num;
}

/**
 * Validates payment proof uploads (data:image/jpeg or data:image/png <= 2MB) or safe relative/https image URLs.
 */
export function validateProofImageUrl(url: unknown): string {
  if (typeof url !== 'string' || url.trim().length === 0) {
    throw new ValidasiError('Bukti pembayaran wajib diunggah.');
  }
  const trimmed = url.trim();
  if (trimmed.startsWith('data:')) {
    const match = /^data:image\/(jpeg|jpg|png);base64,([A-Za-z0-9+/=]+)$/i.exec(trimmed);
    if (!match) {
      throw new ValidasiError('Format bukti bayar hanya mendukung gambar JPG atau PNG.');
    }
    const byteSize = Math.ceil((match[2].length * 3) / 4);
    if (byteSize > 2 * 1024 * 1024) {
      throw new ValidasiError('Ukuran bukti bayar maksimal 2 MB.');
    }
    return trimmed;
  }
  if (trimmed.startsWith('/src/assets/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') {
      throw new ValidasiError('URL bukti bayar harus menggunakan HTTPS.');
    }
    return trimmed;
  } catch {
    throw new ValidasiError('URL atau file bukti bayar tidak valid.');
  }
}

export function validateProductPhotoUrl(url: unknown): string {
  if (typeof url !== 'string' || url.trim().length === 0) {
    return '';
  }
  const trimmed = url.trim();
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('/')) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
  } catch {
    // fall through
  }
  throw new ValidasiError('URL foto produk tidak valid.');
}
