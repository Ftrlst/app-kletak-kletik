import test from 'node:test';
import assert from 'node:assert/strict';
import { AppContainer } from '../core/router';
import { createMemoryRepository } from '../repository/repository';
import { getStockStatus } from '../models/Product';
import { StokTidakCukupError } from '../core/exceptions';

test('getStockStatus returns TERSEDIA, STOK_MINIMUM, and HABIS accurately', () => {
  assert.equal(getStockStatus(15, 10), 'TERSEDIA');
  assert.equal(getStockStatus(10, 10), 'STOK_MINIMUM');
  assert.equal(getStockStatus(0, 10), 'HABIS');
});

test('InventoryService handles restock, opname, and prevents negative stock', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  await app.dispatch({
    action: 'auth.setupManagers',
    data: {
      password: 'managerPassword123',
    },
  });

  const staffLogin = (await app.dispatch({
    action: 'auth.loginManager',
    data: { username: 'gudang', password: 'managerPassword123' },
  })) as { token: string };

  // Restock prod-6 (starts at 0) by 20 units
  const restocked = (await app.dispatch({
    action: 'inventory.addMovement',
    token: staffLogin.token,
    data: {
      product_id: 'prod-6',
      tipe: 'MASUK',
      quantity: 20,
      keterangan: 'Produksi batch pagi',
    },
  })) as { product: { stok: number; stock_status: string } };

  assert.equal(restocked.product.stok, 20);
  assert.equal(restocked.product.stock_status, 'TERSEDIA');

  // Trying to remove 25 units throws StokTidakCukupError
  await assert.rejects(
    () =>
      app.dispatch({
        action: 'inventory.addMovement',
        token: staffLogin.token,
        data: {
          product_id: 'prod-6',
          tipe: 'KELUAR_RUSAK',
          quantity: 25,
          keterangan: 'Test melebihi stok',
        },
      }),
    StokTidakCukupError,
  );

  // Opname to 5 units triggers STOK_MINIMUM
  const opnamed = (await app.dispatch({
    action: 'inventory.addMovement',
    token: staffLogin.token,
    data: {
      product_id: 'prod-6',
      tipe: 'OPNAME',
      quantity: 5,
      keterangan: 'Hasil hitung fisik rak B',
    },
  })) as { product: { stok: number; stock_status: string } };

  assert.equal(opnamed.product.stok, 5);
  assert.equal(opnamed.product.stock_status, 'STOK_MINIMUM');
});
