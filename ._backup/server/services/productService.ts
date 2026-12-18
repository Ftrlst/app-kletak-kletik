import crypto from 'node:crypto';
import { DataTidakDitemukanError, TidakBerhakError } from '../core/exceptions';
import { sanitizeText, validatePositiveNumber, validateProductPhotoUrl } from '../core/security';
import { getStockStatus } from '../models/Product';
import { DataRepository } from '../repository/repository';
import { Product, PublicUser, StockStatus } from '../types/domain';
import { appendAuditLog } from './auditService';

export interface ProductView extends Product {
  stock_status: StockStatus;
}

export class ProductService {
  constructor(private readonly repo: DataRepository) {}

  public list(params?: {
    kategori?: string;
    search?: string;
    includeInactive?: boolean;
  }): ProductView[] {
    const db = this.repo.read();
    const kategori = (params?.kategori || '').trim();
    const search = (params?.search || '').trim().toLowerCase();
    const includeInactive = Boolean(params?.includeInactive);

    return db.products
      .filter((p) => (includeInactive ? true : p.is_active))
      .filter((p) => (!kategori || kategori === 'Semua' ? true : p.kategori === kategori))
      .filter((p) =>
        !search
          ? true
          : p.nama_produk.toLowerCase().includes(search) ||
            p.deskripsi.toLowerCase().includes(search) ||
            p.kategori.toLowerCase().includes(search),
      )
      .map((p) => ({
        ...p,
        stock_status: getStockStatus(p.stok, p.stok_minimum),
      }));
  }

  public get(id: string): ProductView {
    const product = this.repo.read().products.find((p) => p.id === id);
    if (!product) {
      throw new DataTidakDitemukanError('Produk tidak ditemukan.');
    }
    return {
      ...product,
      stock_status: getStockStatus(product.stok, product.stok_minimum),
    };
  }

  public async create(
    actor: PublicUser,
    input: {
      nama_produk: string;
      kategori: string;
      harga: number;
      hpp?: number;
      stok: number;
      stok_minimum: number;
      foto_url?: string;
      deskripsi: string;
      berat_gram?: number;
    },
  ): Promise<ProductView> {
    if (actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Hanya Admin yang dapat menambah produk.');
    }

    const nama = sanitizeText(input.nama_produk, 'Nama produk', 100, true);
    const kategori = sanitizeText(input.kategori, 'Kategori', 40, true);
    const deskripsi = sanitizeText(input.deskripsi, 'Deskripsi', 600, true);
    const harga = validatePositiveNumber(input.harga, 'Harga jual', false);
    const hpp =
      input.hpp !== undefined && Number(input.hpp) > 0
        ? validatePositiveNumber(input.hpp, 'HPP', false)
        : Math.round(harga * 0.6);
    const stok = Math.floor(validatePositiveNumber(input.stok, 'Stok awal', true));
    const stokMinimum = Math.floor(validatePositiveNumber(input.stok_minimum, 'Stok minimum', true));
    const beratGram =
      input.berat_gram !== undefined
        ? Math.floor(validatePositiveNumber(input.berat_gram, 'Berat (gram)', false))
        : 250;
    const fotoUrl = validateProductPhotoUrl(input.foto_url || '');

    return this.repo.withLock((db) => {
      const product: Product = {
        id: `prod-${crypto.randomUUID().slice(0, 8)}`,
        nama_produk: nama,
        kategori,
        harga,
        hpp,
        stok,
        stok_minimum: stokMinimum,
        foto_url: fotoUrl,
        deskripsi,
        berat_gram: beratGram,
        is_active: true,
      };
      db.products.push(product);

      if (stok > 0) {
        db.stockMovements.unshift({
          id: crypto.randomUUID(),
          product_id: product.id,
          product_name: product.nama_produk,
          tipe: 'MASUK',
          quantity: stok,
          stok_sebelum: 0,
          stok_sesudah: stok,
          keterangan: 'Stok awal produk baru',
          created_by: actor.nama_lengkap,
          created_at: new Date().toISOString(),
        });
      }

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'PRODUCT_CREATED',
        entity: 'Product',
        entityId: product.id,
        oldValue: '-',
        newValue: `${product.nama_produk} (Rp ${product.harga}, Stok: ${product.stok})`,
      });

      return { ...product, stock_status: getStockStatus(product.stok, product.stok_minimum) };
    });
  }

  public async update(
    actor: PublicUser,
    id: string,
    input: Partial<{
      nama_produk: string;
      kategori: string;
      harga: number;
      hpp: number;
      stok_minimum: number;
      foto_url: string;
      deskripsi: string;
      berat_gram: number;
      is_active: boolean;
    }>,
  ): Promise<ProductView> {
    if (actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Hanya Admin yang dapat mengubah produk.');
    }

    return this.repo.withLock((db) => {
      const target = db.products.find((p) => p.id === id);
      if (!target) throw new DataTidakDitemukanError('Produk tidak ditemukan.');

      const oldSummary = `${target.nama_produk} | Rp ${target.harga} | aktif=${target.is_active}`;

      if (input.nama_produk !== undefined) {
        target.nama_produk = sanitizeText(input.nama_produk, 'Nama produk', 100, true);
      }
      if (input.kategori !== undefined) {
        target.kategori = sanitizeText(input.kategori, 'Kategori', 40, true);
      }
      if (input.deskripsi !== undefined) {
        target.deskripsi = sanitizeText(input.deskripsi, 'Deskripsi', 600, true);
      }
      if (input.harga !== undefined) {
        target.harga = validatePositiveNumber(input.harga, 'Harga jual', false);
      }
      if (input.hpp !== undefined) {
        target.hpp = validatePositiveNumber(input.hpp, 'HPP', false);
      }
      if (input.stok_minimum !== undefined) {
        target.stok_minimum = Math.floor(validatePositiveNumber(input.stok_minimum, 'Stok minimum', true));
      }
      if (input.berat_gram !== undefined) {
        target.berat_gram = Math.floor(validatePositiveNumber(input.berat_gram, 'Berat (gram)', false));
      }
      if (input.foto_url !== undefined) {
        target.foto_url = validateProductPhotoUrl(input.foto_url);
      }
      if (typeof input.is_active === 'boolean') {
        target.is_active = input.is_active;
      }

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'PRODUCT_UPDATED',
        entity: 'Product',
        entityId: target.id,
        oldValue: oldSummary,
        newValue: `${target.nama_produk} | Rp ${target.harga} | aktif=${target.is_active}`,
      });

      return { ...target, stock_status: getStockStatus(target.stok, target.stok_minimum) };
    });
  }

  public async deactivate(actor: PublicUser, id: string): Promise<ProductView> {
    return this.update(actor, id, { is_active: false });
  }
}
