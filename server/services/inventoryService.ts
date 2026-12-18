import crypto from 'node:crypto';
import {
  DataTidakDitemukanError,
  StokTidakCukupError,
  TidakBerhakError,
  ValidasiError,
} from '../core/exceptions';
import { EventBus } from '../core/eventBus';
import { sanitizeText, validatePositiveNumber } from '../core/security';
import { getStockStatus } from '../models/Product';
import { DataRepository } from '../repository/repository';
import {
  DatabaseSchema,
  Order,
  OrderItem,
  PublicUser,
  StockMovement,
  StockMovementType,
} from '../types/domain';
import { appendAuditLog } from './auditService';
import { ProductView } from './productService';

export class InventoryService {
  constructor(
    private readonly repo: DataRepository,
    private readonly eventBus: EventBus,
  ) {}

  public movements(actor: PublicUser, productId?: string): StockMovement[] {
    if (actor.role !== 'ADMIN' && actor.role !== 'STAFF_GUDANG' && actor.role !== 'OWNER') {
      throw new TidakBerhakError('Akses riwayat stok khusus Admin, Staff Gudang, atau Owner.');
    }
    const items = this.repo.read().stockMovements;
    if (productId && productId !== 'ALL') {
      return items.filter((m) => m.product_id === productId);
    }
    return items;
  }

  public lowStock(actor: PublicUser): ProductView[] {
    if (actor.role !== 'ADMIN' && actor.role !== 'STAFF_GUDANG' && actor.role !== 'OWNER') {
      throw new TidakBerhakError('Akses peringatan stok khusus pengelola UMKM.');
    }
    return this.repo
      .read()
      .products.filter((p) => p.is_active && p.stok <= p.stok_minimum)
      .map((p) => ({
        ...p,
        stock_status: getStockStatus(p.stok, p.stok_minimum),
      }));
  }

  public async addMovement(
    actor: PublicUser,
    input: {
      product_id: string;
      tipe: StockMovementType;
      quantity: number;
      keterangan: string;
    },
  ): Promise<{ movement: StockMovement; product: ProductView }> {
    if (actor.role !== 'ADMIN' && actor.role !== 'STAFF_GUDANG') {
      throw new TidakBerhakError('Hanya Admin atau Staff Gudang yang dapat mencatat pergerakan stok.');
    }

    const validTypes: StockMovementType[] = [
      'MASUK',
      'KELUAR_TERJUAL',
      'KELUAR_RUSAK',
      'KELUAR_EXPIRED',
      'OPNAME',
    ];
    if (!validTypes.includes(input.tipe)) {
      throw new ValidasiError('Tipe pergerakan stok tidak valid.');
    }

    const qty = Math.floor(
      validatePositiveNumber(input.quantity, 'Jumlah stok', input.tipe === 'OPNAME'),
    );
    const keterangan = sanitizeText(input.keterangan, 'Keterangan', 250, true);

    const result = await this.repo.withLock((db) => {
      const product = db.products.find((p) => p.id === input.product_id);
      if (!product) {
        throw new DataTidakDitemukanError('Produk tidak ditemukan.');
      }

      const sebelum = product.stok;
      let sesudah = sebelum;

      if (input.tipe === 'MASUK') {
        sesudah = sebelum + qty;
      } else if (input.tipe === 'OPNAME') {
        sesudah = qty;
      } else {
        if (sebelum < qty) {
          throw new StokTidakCukupError(
            `Stok ${product.nama_produk} tidak cukup (tersedia ${sebelum}, diminta ${qty}).`,
          );
        }
        sesudah = sebelum - qty;
      }

      product.stok = sesudah;

      const movement: StockMovement = {
        id: crypto.randomUUID(),
        product_id: product.id,
        product_name: product.nama_produk,
        tipe: input.tipe,
        quantity: input.tipe === 'OPNAME' ? Math.abs(sesudah - sebelum) : qty,
        stok_sebelum: sebelum,
        stok_sesudah: sesudah,
        keterangan,
        created_by: actor.nama_lengkap,
        created_at: new Date().toISOString(),
      };
      db.stockMovements.unshift(movement);

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: `STOCK_${input.tipe}`,
        entity: 'Product',
        entityId: product.id,
        oldValue: `Stok: ${sebelum}`,
        newValue: `Stok: ${sesudah} (${keterangan})`,
      });

      return {
        movement,
        product: {
          ...product,
          stock_status: getStockStatus(product.stok, product.stok_minimum),
        },
        deltaValue:
          input.tipe === 'MASUK'
            ? qty * product.hpp
            : input.tipe === 'KELUAR_RUSAK' || input.tipe === 'KELUAR_EXPIRED'
              ? qty * product.hpp
              : 0,
      };
    });

    // Publish events for accounting & low stock notifications
    if (input.tipe === 'MASUK' && result.deltaValue > 0) {
      await this.eventBus.publish('StockRestocked', {
        movement: result.movement,
        amount: result.deltaValue,
      });
    } else if (
      (input.tipe === 'KELUAR_RUSAK' || input.tipe === 'KELUAR_EXPIRED') &&
      result.deltaValue > 0
    ) {
      await this.eventBus.publish('StockDamaged', {
        movement: result.movement,
        amount: result.deltaValue,
      });
    }

    if (result.product.stok <= result.product.stok_minimum) {
      await this.eventBus.publish('StockLow', { product: result.product });
    }

    return { movement: result.movement, product: result.product };
  }

  /**
   * Deducts stock atomically inside a locked transaction when an order is confirmed.
   */
  public deductForOrderInDb(
    db: DatabaseSchema,
    order: Order,
    items: OrderItem[],
    actorName: string,
  ): void {
    // Validate all items first before mutating
    for (const item of items) {
      const product = db.products.find((p) => p.id === item.product_id);
      if (!product) {
        throw new DataTidakDitemukanError(`Produk ${item.nama_produk} tidak ditemukan.`);
      }
      if (product.stok < item.quantity) {
        throw new StokTidakCukupError(
          `Stok ${product.nama_produk} tidak mencukupi (tersedia ${product.stok}, dibutuhkan ${item.quantity}).`,
        );
      }
    }

    const now = new Date().toISOString();
    for (const item of items) {
      const product = db.products.find((p) => p.id === item.product_id)!;
      const sebelum = product.stok;
      const sesudah = sebelum - item.quantity;
      product.stok = sesudah;

      db.stockMovements.unshift({
        id: crypto.randomUUID(),
        product_id: product.id,
        product_name: product.nama_produk,
        tipe: 'KELUAR_TERJUAL',
        quantity: item.quantity,
        stok_sebelum: sebelum,
        stok_sesudah: sesudah,
        keterangan: `Terjual pada pesanan ${order.order_number}`,
        created_by: actorName,
        created_at: now,
      });
    }
  }

  public restoreForOrderInDb(
    db: DatabaseSchema,
    order: Order,
    items: OrderItem[],
    actorName: string,
  ): void {
    const now = new Date().toISOString();
    for (const item of items) {
      const product = db.products.find((p) => p.id === item.product_id);
      if (!product) continue;
      const sebelum = product.stok;
      const sesudah = sebelum + item.quantity;
      product.stok = sesudah;

      db.stockMovements.unshift({
        id: crypto.randomUUID(),
        product_id: product.id,
        product_name: product.nama_produk,
        tipe: 'MASUK',
        quantity: item.quantity,
        stok_sebelum: sebelum,
        stok_sesudah: sesudah,
        keterangan: `Pengembalian stok pembatalan ${order.order_number}`,
        created_by: actorName,
        created_at: now,
      });
    }
  }
}
