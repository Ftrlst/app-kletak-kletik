import test from 'node:test';
import assert from 'node:assert/strict';
import { AppContainer } from '../core/router';
import { createMemoryRepository } from '../repository/repository';
import { sanitizeFormulaInjection, validateProofImageUrl } from '../core/security';
import { AutentikasiError, TidakBerhakError, ValidasiError } from '../core/exceptions';

test('Formula injection sanitizer prefixes =, +, -, @ with single quote', () => {
  assert.equal(sanitizeFormulaInjection('=SUM(A1:A5)'), "'=SUM(A1:A5)");
  assert.equal(sanitizeFormulaInjection('+12345'), "'+12345");
  assert.equal(sanitizeFormulaInjection('-cmd'), "'-cmd");
  assert.equal(sanitizeFormulaInjection('@user'), "'@user");
  assert.equal(sanitizeFormulaInjection('Normal text'), 'Normal text');
});

test('Payment proof upload validator rejects non-image payloads', () => {
  assert.throws(() => validateProofImageUrl('data:text/html;base64,PHNjcmlwdD4='), ValidasiError);
  assert.throws(() => validateProofImageUrl('http://insecure.example.com/a.png'), ValidasiError);
  assert.ok(
    validateProofImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAA==').startsWith('data:image/jpeg'),
  );
});

test('Separated login enforces email-only for Pelanggan and username-only for Pengelola', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  await app.dispatch({
    action: 'auth.setupManagers',
    data: { password: 'managerPassword123' },
  });

  await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Pelanggan Email',
      email: 'pelanggan@contoh.id',
      phone: '08123456',
      password: 'custPassword123',
    },
  });

  // Manager can log in via username on loginManager
  const adminSession = (await app.dispatch({
    action: 'auth.loginManager',
    data: { username: 'admin', password: 'managerPassword123' },
  })) as { user: { role: string; username: string } };
  assert.equal(adminSession.user.role, 'ADMIN');
  assert.equal(adminSession.user.username, 'admin');

  const ownerSession = (await app.dispatch({
    action: 'auth.loginManager',
    data: { username: 'owner', password: 'managerPassword123' },
  })) as { user: { role: string } };
  assert.equal(ownerSession.user.role, 'OWNER');

  // Manager cannot log in through customer email portal
  await assert.rejects(
    () =>
      app.dispatch({
        action: 'auth.loginCustomer',
        data: { email: 'admin@kletakkletik.internal', password: 'managerPassword123' },
      }),
    AutentikasiError,
  );

  // Customer cannot log in through manager username portal
  await assert.rejects(
    () =>
      app.dispatch({
        action: 'auth.loginManager',
        data: { username: 'pelanggan@contoh.id', password: 'custPassword123' },
      }),
    ValidasiError,
  );

  // Customer logs in cleanly with email
  const custSession = (await app.dispatch({
    action: 'auth.loginCustomer',
    data: { email: 'pelanggan@contoh.id', password: 'custPassword123' },
  })) as { user: { role: string } };
  assert.equal(custSession.user.role, 'PELANGGAN');
});

test('RBAC blocks customer from admin/accounting routes and enforces order ownership', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  const cust1 = (await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Pelanggan 1',
      email: 'p1@contoh.id',
      phone: '081234',
      password: 'password123',
    },
  })) as { token: string };

  const cust2 = (await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Pelanggan 2',
      email: 'p2@contoh.id',
      phone: '085678',
      password: 'password123',
    },
  })) as { token: string };

  await assert.rejects(
    () =>
      app.dispatch({
        action: 'accounting.trialBalance',
        token: cust1.token,
      }),
    TidakBerhakError,
  );

  const ord1 = (await app.dispatch({
    action: 'orders.create',
    token: cust1.token,
    data: {
      items: [{ product_id: 'prod-1', quantity: 2 }],
      pengambilan: 'DIAMBIL',
      lokasi_toko: 'Gerai Pusat',
      tanggal_pesanan: '2026-12-12',
      metode_pembayaran: 'QRIS',
    },
  })) as { id: string };

  await assert.rejects(
    () =>
      app.dispatch({
        action: 'orders.get',
        token: cust2.token,
        data: { id: ord1.id },
      }),
    TidakBerhakError,
  );
});
