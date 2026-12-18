import test from 'node:test';
import assert from 'node:assert/strict';
import { AppContainer } from '../core/router';
import { createMemoryRepository } from '../repository/repository';
import { OrderModel } from '../models/Order';
import { TransisiStatusTidakValidError, ValidasiError } from '../core/exceptions';

test('OrderModel state machine validates allowed transitions', () => {
  const order = new OrderModel({
    id: 'ord-1',
    order_number: 'KK-202612-0001',
    user_id: 'u1',
    customer_name: 'Budi',
    status: 'PENDING',
    pengambilan: 'DIANTAR',
    alamat_kirim: 'Jl. Merdeka 1',
    lokasi_toko: '',
    tanggal_pesanan: '2026-12-12',
    kode_kupon: '',
    diskon: 0,
    subtotal: 50000,
    ongkir: 10000,
    total: 60000,
    catatan: '',
    status_history: [],
    created_at: new Date().toISOString(),
  });

  order.ubahStatus('DIKONFIRMASI', 'Admin');
  order.ubahStatus('DISIAPKAN', 'Staff');
  order.ubahStatus('DIKEMAS', 'Staff');
  assert.throws(
    () => order.ubahStatus('SIAP_DIAMBIL', 'Staff'),
    TransisiStatusTidakValidError,
  );
  order.ubahStatus('SIAP_DIANTAR', 'Staff');
  order.ubahStatus('SELESAI', 'Admin');
  assert.equal(order.data.status, 'SELESAI');
  assert.throws(
    () => order.ubahStatus('PENDING', 'Admin'),
    TransisiStatusTidakValidError,
  );
});

test('OrderService enforces COD only for delivery, minimum order, and coupon calculation', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  const reg = (await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Dewi Lestari',
      email: 'dewi@contoh.id',
      phone: '08123456789',
      password: 'password123',
    },
  })) as { token: string };

  // Below minimum order (22,000 < 35,000)
  await assert.rejects(
    () =>
      app.dispatch({
        action: 'orders.create',
        token: reg.token,
        data: {
          items: [{ product_id: 'prod-1', quantity: 1 }],
          pengambilan: 'DIAMBIL',
          lokasi_toko: 'Gerai Pusat',
          tanggal_pesanan: '2026-12-12',
          metode_pembayaran: 'QRIS',
        },
      }),
    ValidasiError,
  );

  // COD disallowed for DIAMBIL
  await assert.rejects(
    () =>
      app.dispatch({
        action: 'orders.create',
        token: reg.token,
        data: {
          items: [{ product_id: 'prod-1', quantity: 2 }],
          pengambilan: 'DIAMBIL',
          lokasi_toko: 'Gerai Pusat',
          tanggal_pesanan: '2026-12-12',
          metode_pembayaran: 'COD',
        },
      }),
    ValidasiError,
  );

  // Valid DIANTAR order with coupon KLETAK10 (2 * 25000 = 50000 -> 10% = 5000 + 10000 ongkir = 55000)
  const created = (await app.dispatch({
    action: 'orders.create',
    token: reg.token,
    data: {
      items: [{ product_id: 'prod-2', quantity: 2 }],
      pengambilan: 'DIANTAR',
      alamat_kirim: 'Jl. Dago No. 99',
      tanggal_pesanan: '2026-12-12',
      metode_pembayaran: 'TRANSFER_BANK',
      kode_kupon: 'kletak10',
    },
  })) as { subtotal: number; diskon: number; ongkir: number; total: number; status: string };

  assert.equal(created.subtotal, 50000);
  assert.equal(created.diskon, 5000);
  assert.equal(created.ongkir, 10000);
  assert.equal(created.total, 55000);
  assert.equal(created.status, 'PENDING');
});

test('OrderService expires overdue PENDING orders via scheduled trigger logic', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  const reg = (await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Rina',
      email: 'rina@contoh.id',
      phone: '08111111111',
      password: 'password123',
    },
  })) as { token: string };

  const order = (await app.dispatch({
    action: 'orders.create',
    token: reg.token,
    data: {
      items: [{ product_id: 'prod-1', quantity: 2 }],
      pengambilan: 'DIAMBIL',
      lokasi_toko: 'Gerai Pusat',
      tanggal_pesanan: '2026-12-12',
      metode_pembayaran: 'QRIS',
    },
  })) as { id: string };

  // Simulate 48 hours later
  const futureMs = Date.now() + 48 * 60 * 60 * 1000;
  const expiredCount = await app.orderService.expireOverduePending(futureMs);
  assert.equal(expiredCount, 1);

  const fetched = (await app.dispatch({
    action: 'orders.get',
    token: reg.token,
    data: { id: order.id },
  })) as { status: string; payment: { status: string } };
  assert.equal(fetched.status, 'EXPIRED');
  assert.equal(fetched.payment.status, 'EXPIRED');
});
