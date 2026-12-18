import { TransisiStatusTidakValidError } from '../core/exceptions';
import { Payment, PaymentStatus } from '../types/domain';

export const TRANSISI_PAYMENT: Record<PaymentStatus, PaymentStatus[]> = {
  UNPAID: ['MENUNGGU_VERIFIKASI', 'PAID', 'EXPIRED'],
  MENUNGGU_VERIFIKASI: ['PAID', 'DITOLAK', 'EXPIRED'],
  DITOLAK: ['MENUNGGU_VERIFIKASI', 'EXPIRED'],
  PAID: [],
  EXPIRED: [],
};

export class PaymentModel {
  public data: Payment;

  constructor(data: Payment) {
    this.data = { ...data, status: data.status || 'UNPAID' };
  }

  public transition(nextStatus: PaymentStatus): Payment {
    const allowed = TRANSISI_PAYMENT[this.data.status] || [];
    if (!allowed.includes(nextStatus)) {
      throw new TransisiStatusTidakValidError(
        `Transisi status pembayaran tidak valid: ${this.data.status} -> ${nextStatus}`,
      );
    }
    this.data.status = nextStatus;
    return this.data;
  }

  public uploadProof(buktiUrl: string): Payment {
    this.transition('MENUNGGU_VERIFIKASI');
    this.data.bukti_url = buktiUrl;
    this.data.catatan_verifikasi = '';
    return this.data;
  }

  public verify(verifiedBy: string, catatan = 'Pembayaran terverifikasi'): Payment {
    this.transition('PAID');
    this.data.verified_by = verifiedBy;
    this.data.catatan_verifikasi = catatan;
    return this.data;
  }

  public reject(verifiedBy: string, reason: string): Payment {
    this.transition('DITOLAK');
    this.data.verified_by = verifiedBy;
    this.data.catatan_verifikasi = reason;
    return this.data;
  }
}
