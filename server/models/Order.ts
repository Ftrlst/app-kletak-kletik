import { TransisiStatusTidakValidError } from '../core/exceptions';
import { Order, OrderStatus } from '../types/domain';

export const TRANSISI_ORDER: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['DIKONFIRMASI', 'DIBATALKAN', 'EXPIRED'],
  DIKONFIRMASI: ['DISIAPKAN', 'DIBATALKAN'],
  DISIAPKAN: ['DIKEMAS'],
  DIKEMAS: ['SIAP_DIANTAR', 'SIAP_DIAMBIL'],
  SIAP_DIANTAR: ['SELESAI'],
  SIAP_DIAMBIL: ['SELESAI'],
  SELESAI: [],
  DIBATALKAN: [],
  EXPIRED: [],
};

export class OrderModel {
  public data: Order;

  constructor(data: Order) {
    this.data = {
      ...data,
      status: data.status || 'PENDING',
      status_history: Array.isArray(data.status_history) ? [...data.status_history] : [],
    };
  }

  public ubahStatus(statusBaru: OrderStatus, actorName: string, note?: string): Order {
    const allowed = TRANSISI_ORDER[this.data.status] || [];
    if (!allowed.includes(statusBaru)) {
      throw new TransisiStatusTidakValidError(
        `Transisi status tidak valid: ${this.data.status} -> ${statusBaru}`,
      );
    }

    if (statusBaru === 'SIAP_DIANTAR' && this.data.pengambilan !== 'DIANTAR') {
      throw new TransisiStatusTidakValidError(
        'Pesanan dengan metode DIAMBIL tidak dapat diubah ke SIAP_DIANTAR.',
      );
    }
    if (statusBaru === 'SIAP_DIAMBIL' && this.data.pengambilan !== 'DIAMBIL') {
      throw new TransisiStatusTidakValidError(
        'Pesanan dengan metode DIANTAR tidak dapat diubah ke SIAP_DIAMBIL.',
      );
    }

    this.data.status = statusBaru;
    this.data.status_history.push({
      status: statusBaru,
      timestamp: new Date().toISOString(),
      actor_name: actorName,
      note,
    });

    return this.data;
  }
}
