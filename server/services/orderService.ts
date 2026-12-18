import crypto from 'node:crypto';
import {
  DataTidakDitemukanError,
  StokTidakCukupError,
  TidakBerhakError,
  TransisiStatusTidakValidError,
  ValidasiError,
} from '../core/exceptions';
import { EventBus } from '../core/eventBus';
import { sanitizeText, validatePositiveNumber } from '../core/security';
import { OrderModel } from '../models/Order';
import { DataRepository } from '../repository/repository';
import {
  DeliveryMethod,
  Order,
  OrderItem,
  OrderStatus,
  Payment,
  PaymentMethod,
  PublicUser,
} from '../types/domain';
import { appendAuditLog } from './auditService';
import { InventoryService } from './inventoryService';

export interface OrderDetailView extends Order {
  items: OrderItem[];
  payment: Payment | null;
}

export class OrderService {
  constructor(
    private readonly repo: DataRepository,
    private readonly inventoryService: InventoryService,
    private readonly eventBus: EventBus,
  ) {}

  public async create(
    actor: PublicUser,
    input: {
      items: { product_id: string; quantity: number }[];
      pengambilan: DeliveryMethod;
      alamat_kirim?: string;
      lokasi_toko?: string;
      tanggal_pesanan: string;
      metode_pembayaran: PaymentMethod;
      kode_kupon?: string;
      catatan?: string;
    },
  ): Promise<OrderDetailView> {
    if (!Array.isArray(input.items) || input.items.length === 0) {
      throw new ValidasiError('Keranjang pesanan tidak boleh kosong.');
    }

    const pengambilan = input.pengambilan;
    if (pengambilan !== 'DIANTAR' && pengambilan !== 'DIAMBIL') {
      throw new ValidasiError('Metode pengambilan harus DIANTAR atau DIAMBIL.');
    }

    const metodePembayaran = input.metode_pembayaran;
    const validPayments: PaymentMethod[] = ['TRANSFER_BANK', 'QRIS', 'EWALLET', 'COD'];
    if (!validPayments.includes(metodePembayaran)) {
      throw new ValidasiError('Metode pembayaran tidak valid.');
    }
    if (metodePembayaran === 'COD' && pengambilan !== 'DIANTAR') {
      throw new ValidasiError('Metode COD hanya tersedia untuk pengambilan Diantar.');
    }

    const tanggalPesanan = sanitizeText(input.tanggal_pesanan, 'Tanggal pesanan', 20, true);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(tanggalPesanan)) {
      throw new ValidasiError('Format tanggal pesanan harus YYYY-MM-DD.');
    }

    const alamatKirim =
      pengambilan === 'DIANTAR'
        ? sanitizeText(input.alamat_kirim, 'Alamat pengiriman', 300, true)
        : '';
    const lokasiToko =
      pengambilan === 'DIAMBIL'
        ? sanitizeText(input.lokasi_toko, 'Lokasi toko pengambilan', 200, true)
        : '';
    const catatan = sanitizeText(input.catatan || '', 'Catatan pesanan', 250, false);
    const rawCoupon = sanitizeText(input.kode_kupon || '', 'Kode kupon', 40, false).toUpperCase();

    const created = await this.repo.withLock((db) => {
      // Aggregate duplicate product IDs safely
      const qtyMap = new Map<string, number>();
      for (const row of input.items) {
        const qty = Math.floor(validatePositiveNumber(row.quantity, 'Jumlah produk', false));
        qtyMap.set(row.product_id, (qtyMap.get(row.product_id) || 0) + qty);
      }

      const orderItems: OrderItem[] = [];
      let subtotal = 0;

      const orderId = crypto.randomUUID();
      for (const [productId, quantity] of qtyMap.entries()) {
        const product = db.products.find((p) => p.id === productId && p.is_active);
        if (!product) {
          throw new DataTidakDitemukanError(`Produk tidak tersedia atau tidak ditemukan.`);
        }
        if (product.stok < quantity) {
          throw new StokTidakCukupError(
            `Stok ${product.nama_produk} tidak mencukupi (tersedia ${product.stok}).`,
          );
        }

        const itemSubtotal = product.harga * quantity;
        subtotal += itemSubtotal;
        orderItems.push({
          id: crypto.randomUUID(),
          order_id: orderId,
          product_id: product.id,
          nama_produk: product.nama_produk,
          quantity,
          harga_satuan: product.harga,
          hpp_satuan: product.hpp,
          subtotal: itemSubtotal,
        });
      }

      if (subtotal < db.settings.minimum_order) {
        throw new ValidasiError(
          `Minimum pemesanan adalah Rp ${db.settings.minimum_order.toLocaleString('id-ID')}.`,
        );
      }

      let diskon = 0;
      let appliedCoupon = '';
      if (rawCoupon) {
        const coupon = db.settings.kupon_list.find(
          (k) => k.code.toUpperCase() === rawCoupon && k.active,
        );
        if (!coupon) {
          throw new ValidasiError(`Kode kupon "${rawCoupon}" tidak valid atau tidak aktif.`);
        }
        if (subtotal < coupon.min_order) {
          throw new ValidasiError(
            `Kupon ${coupon.code} memerlukan minimum belanja Rp ${coupon.min_order.toLocaleString('id-ID')}.`,
          );
        }
        appliedCoupon = coupon.code;
        diskon =
          coupon.type === 'PERCENT'
            ? Math.round((subtotal * coupon.value) / 100)
            : Math.min(subtotal, coupon.value);
      }

      const ongkir = pengambilan === 'DIANTAR' ? db.settings.tarif_ongkir : 0;
      const total = Math.max(0, subtotal - diskon + ongkir);

      const now = new Date().toISOString();
      const seq = String(db.orders.length + 1).padStart(4, '0');
      const ym = now.slice(0, 7).replace('-', '');
      const orderNumber = `KK-${ym}-${seq}`;

      const order: Order = {
        id: orderId,
        order_number: orderNumber,
        user_id: actor.id,
        customer_name: actor.nama_lengkap,
        status: 'PENDING',
        pengambilan,
        alamat_kirim: alamatKirim,
        lokasi_toko: lokasiToko,
        tanggal_pesanan: tanggalPesanan,
        kode_kupon: appliedCoupon,
        diskon,
        subtotal,
        ongkir,
        total,
        catatan,
        status_history: [
          {
            status: 'PENDING',
            timestamp: now,
            actor_name: actor.nama_lengkap,
            note: `Pesanan dibuat (${metodePembayaran})`,
          },
        ],
        created_at: now,
      };

      const payment: Payment = {
        id: crypto.randomUUID(),
        order_id: orderId,
        metode: metodePembayaran,
        jumlah: total,
        status: 'UNPAID',
        bukti_url: '',
        catatan_verifikasi: '',
        verified_by: '',
        created_at: now,
      };

      db.orders.unshift(order);
      db.orderItems.push(...orderItems);
      db.payments.unshift(payment);

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'ORDER_CREATED',
        entity: 'Order',
        entityId: order.id,
        oldValue: '-',
        newValue: `${order.order_number} (Rp ${total})`,
      });

      return { ...order, items: orderItems, payment };
    });

    await this.eventBus.publish('OrderCreated', { order: created });
    return created;
  }

  public list(actor: PublicUser): OrderDetailView[] {
    const db = this.repo.read();
    const isStaff = actor.role === 'ADMIN' || actor.role === 'STAFF_GUDANG' || actor.role === 'OWNER';
    const filtered = isStaff
      ? db.orders
      : db.orders.filter((o) => o.user_id === actor.id);

    return filtered.map((o) => ({
      ...o,
      items: db.orderItems.filter((i) => i.order_id === o.id),
      payment: db.payments.find((p) => p.order_id === o.id) || null,
    }));
  }

  public get(actor: PublicUser, orderId: string): OrderDetailView {
    const db = this.repo.read();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) {
      throw new DataTidakDitemukanError('Pesanan tidak ditemukan.');
    }
    const isStaff = actor.role === 'ADMIN' || actor.role === 'STAFF_GUDANG' || actor.role === 'OWNER';
    if (!isStaff && order.user_id !== actor.id) {
      throw new TidakBerhakError('Anda hanya dapat mengakses pesanan milik Anda sendiri.');
    }
    return {
      ...order,
      items: db.orderItems.filter((i) => i.order_id === order.id),
      payment: db.payments.find((p) => p.order_id === order.id) || null,
    };
  }

  public tracking(actor: PublicUser, orderId: string) {
    const order = this.get(actor, orderId);
    return {
      order_id: order.id,
      order_number: order.order_number,
      status: order.status,
      pengambilan: order.pengambilan,
      status_history: order.status_history,
    };
  }

  public async updateStatus(
    actor: PublicUser,
    orderId: string,
    statusBaru: OrderStatus,
    note?: string,
  ): Promise<OrderDetailView> {
    if (actor.role !== 'ADMIN' && actor.role !== 'STAFF_GUDANG') {
      throw new TidakBerhakError('Hanya Admin atau Staff Gudang yang dapat mengubah status pesanan.');
    }

    const cleanNote = sanitizeText(note || '', 'Catatan status', 200, false);

    let codCollectedOrder: Order | null = null;

    const updated = await this.repo.withLock((db) => {
      const idx = db.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) throw new DataTidakDitemukanError('Pesanan tidak ditemukan.');

      const existing = db.orders[idx];
      const oldStatus = existing.status;

      // For COD orders still PENDING, Admin/Staff can confirm them directly with stock deduction
      if (oldStatus === 'PENDING' && statusBaru === 'DIKONFIRMASI') {
        const payment = db.payments.find((p) => p.order_id === existing.id);
        if (payment && payment.metode !== 'COD' && payment.status !== 'PAID') {
          throw new TransisiStatusTidakValidError(
            'Pesanan non-COD harus diverifikasi pembayarannya melalui modul Pembayaran.',
          );
        }
        const items = db.orderItems.filter((i) => i.order_id === existing.id);
        this.inventoryService.deductForOrderInDb(db, existing, items, actor.nama_lengkap);
      }

      const model = new OrderModel(existing);
      const nextOrder = model.ubahStatus(statusBaru, actor.nama_lengkap, cleanNote || undefined);
      db.orders[idx] = nextOrder;

      const payment = db.payments.find((p) => p.order_id === nextOrder.id) || null;
      if (statusBaru === 'SELESAI' && payment && payment.metode === 'COD' && payment.status !== 'PAID') {
        payment.status = 'PAID';
        payment.verified_by = actor.nama_lengkap;
        payment.catatan_verifikasi = 'Pembayaran COD diterima saat pesanan selesai';
        codCollectedOrder = nextOrder;
      }

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'ORDER_STATUS_UPDATED',
        entity: 'Order',
        entityId: nextOrder.id,
        oldValue: oldStatus,
        newValue: statusBaru,
      });

      return {
        ...nextOrder,
        items: db.orderItems.filter((i) => i.order_id === nextOrder.id),
        payment,
      };
    });

    if (updated.status === 'DIKONFIRMASI' && updated.payment?.metode === 'COD') {
      await this.eventBus.publish('OrderConfirmed', {
        order: updated,
        items: updated.items,
        payment: updated.payment,
      });
    }

    if (codCollectedOrder) {
      await this.eventBus.publish('OrderCodCollected', { order: codCollectedOrder });
    }

    await this.eventBus.publish('OrderStatusUpdated', { order: updated });
    return updated;
  }

  public async cancel(
    actor: PublicUser,
    orderId: string,
    reason?: string,
  ): Promise<OrderDetailView> {
    const cleanReason = sanitizeText(reason || 'Dibatalkan oleh pengguna', 'Alasan pembatalan', 200, false);

    let wasConfirmed = false;
    const cancelled = await this.repo.withLock((db) => {
      const idx = db.orders.findIndex((o) => o.id === orderId);
      if (idx === -1) throw new DataTidakDitemukanError('Pesanan tidak ditemukan.');

      const existing = db.orders[idx];
      const isAdmin = actor.role === 'ADMIN';
      if (!isAdmin && existing.user_id !== actor.id) {
        throw new TidakBerhakError('Anda tidak berhak membatalkan pesanan ini.');
      }
      if (!isAdmin && existing.status !== 'PENDING') {
        throw new TransisiStatusTidakValidError(
          'Pelanggan hanya dapat membatalkan pesanan yang masih berstatus PENDING.',
        );
      }

      const oldStatus = existing.status;
      wasConfirmed = oldStatus === 'DIKONFIRMASI';

      const model = new OrderModel(existing);
      const nextOrder = model.ubahStatus('DIBATALKAN', actor.nama_lengkap, cleanReason);
      db.orders[idx] = nextOrder;

      const items = db.orderItems.filter((i) => i.order_id === nextOrder.id);
      if (wasConfirmed) {
        this.inventoryService.restoreForOrderInDb(db, nextOrder, items, actor.nama_lengkap);
      }

      const payment = db.payments.find((p) => p.order_id === nextOrder.id) || null;
      if (payment && payment.status !== 'PAID') {
        payment.status = 'EXPIRED';
      }

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'ORDER_CANCELLED',
        entity: 'Order',
        entityId: nextOrder.id,
        oldValue: oldStatus,
        newValue: `DIBATALKAN (${cleanReason})`,
      });

      return { ...nextOrder, items, payment };
    });

    if (wasConfirmed) {
      await this.eventBus.publish('OrderCancelledAfterConfirm', {
        order: cancelled,
        items: cancelled.items,
      });
    }
    await this.eventBus.publish('OrderCancelled', { order: cancelled });
    return cancelled;
  }

  public async expireOverduePending(nowMs = Date.now()): Promise<number> {
    return this.repo.withLock((db) => {
      const ttlMs = (db.settings.batas_expire_jam || 24) * 60 * 60 * 1000;
      let count = 0;

      for (let i = 0; i < db.orders.length; i++) {
        const order = db.orders[i];
        if (order.status !== 'PENDING') continue;
        const createdMs = new Date(order.created_at).getTime();
        if (nowMs - createdMs > ttlMs) {
          const model = new OrderModel(order);
          db.orders[i] = model.ubahStatus(
            'EXPIRED',
            'Sistem (Trigger Otomatis)',
            'Melewati batas waktu pembayaran',
          );
          const payment = db.payments.find((p) => p.order_id === order.id);
          if (payment && payment.status !== 'PAID') {
            payment.status = 'EXPIRED';
          }
          appendAuditLog(db, {
            userId: 'system-trigger',
            userName: 'Sistem Trigger',
            action: 'ORDER_EXPIRED',
            entity: 'Order',
            entityId: order.id,
            oldValue: 'PENDING',
            newValue: 'EXPIRED',
          });
          count++;
        }
      }
      return count;
    });
  }
}
