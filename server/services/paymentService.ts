import { DataTidakDitemukanError, TidakBerhakError } from '../core/exceptions';
import { EventBus } from '../core/eventBus';
import { sanitizeText, validateProofImageUrl } from '../core/security';
import { OrderModel } from '../models/Order';
import { PaymentModel } from '../models/Payment';
import { DataRepository } from '../repository/repository';
import { Order, OrderItem, Payment, PublicUser } from '../types/domain';
import { appendAuditLog } from './auditService';
import { InventoryService } from './inventoryService';

export class PaymentService {
  constructor(
    private readonly repo: DataRepository,
    private readonly inventoryService: InventoryService,
    private readonly eventBus: EventBus,
  ) {}

  public async uploadProof(
    actor: PublicUser,
    input: { order_id: string; bukti_url: string },
  ): Promise<Payment> {
    const safeProofUrl = validateProofImageUrl(input.bukti_url);

    const updatedPayment = await this.repo.withLock((db) => {
      const order = db.orders.find((o) => o.id === input.order_id);
      if (!order) throw new DataTidakDitemukanError('Pesanan tidak ditemukan.');
      if (order.user_id !== actor.id && actor.role !== 'ADMIN') {
        throw new TidakBerhakError('Anda tidak berhak mengunggah bukti untuk pesanan ini.');
      }

      const payIdx = db.payments.findIndex((p) => p.order_id === order.id);
      if (payIdx === -1) throw new DataTidakDitemukanError('Data pembayaran tidak ditemukan.');

      const oldStatus = db.payments[payIdx].status;
      const model = new PaymentModel(db.payments[payIdx]);
      const next = model.uploadProof(safeProofUrl);
      db.payments[payIdx] = next;

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'PAYMENT_PROOF_UPLOADED',
        entity: 'Payment',
        entityId: next.id,
        oldValue: oldStatus,
        newValue: next.status,
      });

      return next;
    });

    await this.eventBus.publish('PaymentUploaded', { payment: updatedPayment });
    return updatedPayment;
  }

  public async verify(
    actor: PublicUser,
    input: { order_id: string; catatan?: string },
  ): Promise<{ order: Order; payment: Payment }> {
    if (actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Hanya Admin yang dapat memverifikasi pembayaran.');
    }

    const catatan = sanitizeText(input.catatan || 'Pembayaran terverifikasi oleh Admin', 'Catatan', 200, false);

    let confirmedItems: OrderItem[] = [];

    const result = await this.repo.withLock((db) => {
      const orderIdx = db.orders.findIndex((o) => o.id === input.order_id);
      if (orderIdx === -1) throw new DataTidakDitemukanError('Pesanan tidak ditemukan.');
      const payIdx = db.payments.findIndex((p) => p.order_id === input.order_id);
      if (payIdx === -1) throw new DataTidakDitemukanError('Data pembayaran tidak ditemukan.');

      const existingOrder = db.orders[orderIdx];
      const existingPayment = db.payments[payIdx];
      const items = db.orderItems.filter((i) => i.order_id === existingOrder.id);

      // Deduct stock first inside the lock so insufficient stock aborts cleanly
      this.inventoryService.deductForOrderInDb(db, existingOrder, items, actor.nama_lengkap);

      const paymentModel = new PaymentModel(existingPayment);
      const nextPayment = paymentModel.verify(actor.nama_lengkap, catatan);
      db.payments[payIdx] = nextPayment;

      const orderModel = new OrderModel(existingOrder);
      const nextOrder = orderModel.ubahStatus('DIKONFIRMASI', actor.nama_lengkap, catatan);
      db.orders[orderIdx] = nextOrder;

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'PAYMENT_VERIFIED',
        entity: 'Order',
        entityId: nextOrder.id,
        oldValue: `${existingOrder.status} / ${existingPayment.status}`,
        newValue: `${nextOrder.status} / ${nextPayment.status}`,
      });

      confirmedItems = items;
      return { order: nextOrder, payment: nextPayment };
    });

    await this.eventBus.publish('OrderConfirmed', {
      order: result.order,
      items: confirmedItems,
      payment: result.payment,
    });

    return result;
  }

  public async reject(
    actor: PublicUser,
    input: { order_id: string; alasan: string },
  ): Promise<Payment> {
    if (actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Hanya Admin yang dapat menolak bukti pembayaran.');
    }

    const alasan = sanitizeText(input.alasan, 'Alasan penolakan', 250, true);

    const rejected = await this.repo.withLock((db) => {
      const payIdx = db.payments.findIndex((p) => p.order_id === input.order_id);
      if (payIdx === -1) throw new DataTidakDitemukanError('Data pembayaran tidak ditemukan.');

      const oldStatus = db.payments[payIdx].status;
      const model = new PaymentModel(db.payments[payIdx]);
      const next = model.reject(actor.nama_lengkap, alasan);
      db.payments[payIdx] = next;

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'PAYMENT_REJECTED',
        entity: 'Payment',
        entityId: next.id,
        oldValue: oldStatus,
        newValue: `DITOLAK (${alasan})`,
      });

      return next;
    });

    await this.eventBus.publish('PaymentRejected', { payment: rejected });
    return rejected;
  }
}
