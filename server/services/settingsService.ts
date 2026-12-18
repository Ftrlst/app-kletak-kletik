import { TidakBerhakError } from '../core/exceptions';
import { sanitizeText, validatePositiveNumber } from '../core/security';
import { DataRepository } from '../repository/repository';
import { CouponConfig, PublicUser, StoreSettings } from '../types/domain';
import { appendAuditLog } from './auditService';

export class SettingsService {
  constructor(private readonly repo: DataRepository) {}

  public getPublic(): StoreSettings {
    return this.repo.read().settings;
  }

  public async update(
    actor: PublicUser,
    input: Partial<{
      nama_toko: string;
      jam_buka: string;
      minimum_order: number;
      tarif_ongkir: number;
      rekening_bank: string;
      qris_info: string;
      ewallet_info: string;
      lokasi_toko_list: string[];
      whatsapp_number: string;
      maps_url: string;
      batas_expire_jam: number;
      kupon_list: CouponConfig[];
    }>,
  ): Promise<StoreSettings> {
    if (actor.role !== 'ADMIN' && actor.role !== 'OWNER') {
      throw new TidakBerhakError('Hanya Admin atau Owner yang dapat mengubah pengaturan toko.');
    }

    return this.repo.withLock((db) => {
      const s = db.settings;
      if (input.nama_toko !== undefined) {
        s.nama_toko = sanitizeText(input.nama_toko, 'Nama toko', 100, true);
      }
      if (input.jam_buka !== undefined) {
        s.jam_buka = sanitizeText(input.jam_buka, 'Jam buka', 120, true);
      }
      if (input.minimum_order !== undefined) {
        s.minimum_order = validatePositiveNumber(input.minimum_order, 'Minimum order', true);
      }
      if (input.tarif_ongkir !== undefined) {
        s.tarif_ongkir = validatePositiveNumber(input.tarif_ongkir, 'Tarif ongkir', true);
      }
      if (input.rekening_bank !== undefined) {
        s.rekening_bank = sanitizeText(input.rekening_bank, 'Rekening bank', 150, true);
      }
      if (input.qris_info !== undefined) {
        s.qris_info = sanitizeText(input.qris_info, 'Info QRIS', 150, true);
      }
      if (input.ewallet_info !== undefined) {
        s.ewallet_info = sanitizeText(input.ewallet_info, 'Info E-Wallet', 150, true);
      }
      if (input.whatsapp_number !== undefined) {
        s.whatsapp_number = sanitizeText(input.whatsapp_number, 'Nomor WhatsApp', 25, true);
      }
      if (input.maps_url !== undefined) {
        s.maps_url = sanitizeText(input.maps_url, 'URL Google Maps', 250, true);
      }
      if (input.batas_expire_jam !== undefined) {
        s.batas_expire_jam = Math.floor(validatePositiveNumber(input.batas_expire_jam, 'Batas expire (jam)', false));
      }
      if (Array.isArray(input.lokasi_toko_list)) {
        s.lokasi_toko_list = input.lokasi_toko_list
          .map((loc) => sanitizeText(loc, 'Lokasi toko', 180, false))
          .filter(Boolean);
      }
      if (Array.isArray(input.kupon_list)) {
        s.kupon_list = input.kupon_list.map((k) => ({
          code: sanitizeText(k.code, 'Kode kupon', 30, true).toUpperCase(),
          type: k.type === 'FIXED' ? 'FIXED' : 'PERCENT',
          value: validatePositiveNumber(k.value, 'Nilai diskon', false),
          min_order: validatePositiveNumber(k.min_order, 'Min belanja kupon', true),
          active: Boolean(k.active),
        }));
      }

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'SETTINGS_UPDATED',
        entity: 'Settings',
        entityId: 'store-settings',
        oldValue: '-',
        newValue: `Min Order Rp ${s.minimum_order}, Ongkir Rp ${s.tarif_ongkir}`,
      });

      return s;
    });
  }
}
