import test from 'node:test';
import assert from 'node:assert/strict';
import { AppContainer } from '../core/router';
import { createMemoryRepository } from '../repository/repository';
import { validateBalancedJournalLines } from '../models/JournalEntry';
import { JurnalTidakSeimbangError } from '../core/exceptions';

test('Double-entry validator rejects unbalanced journal lines', () => {
  assert.throws(
    () =>
      validateBalancedJournalLines([
        { account_code: '1101', debit: 50000, credit: 0 },
        { account_code: '4101', debit: 0, credit: 40000 },
      ]),
    JurnalTidakSeimbangError,
  );
});

test('Payment verification triggers EventBus OrderConfirmed -> balanced double-entry journals & financial reports', async () => {
  const repo = createMemoryRepository();
  const app = new AppContainer(repo);

  // Claim admin & owner access
  const claim = (await app.dispatch({
    action: 'auth.claimAccess',
    data: {
      nama_lengkap: 'Fitriani',
      email: 'admin@kletakkletik.id',
      password: 'managerPassword123',
    },
  })) as { token: string };

  // Register customer & place order
  const cust = (await app.dispatch({
    action: 'auth.register',
    data: {
      nama_lengkap: 'Andi Wijaya',
      email: 'andi@contoh.id',
      phone: '0812999888',
      password: 'custPassword123',
    },
  })) as { token: string };

  const order = (await app.dispatch({
    action: 'orders.create',
    token: cust.token,
    data: {
      items: [{ product_id: 'prod-1', quantity: 2 }], // 2 * 22,000 = 44,000 (HPP 2 * 13,000 = 26,000)
      pengambilan: 'DIANTAR',
      alamat_kirim: 'Jl. Asia Afrika No. 10',
      tanggal_pesanan: '2026-12-12',
      metode_pembayaran: 'TRANSFER_BANK',
    },
  })) as { id: string; total: number };

  // Upload valid PNG proof
  await app.dispatch({
    action: 'payments.uploadProof',
    token: cust.token,
    data: {
      order_id: order.id,
      bukti_url: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    },
  });

  // Verify payment as Admin -> deducts stock & posts Sale + COGS journals
  const verified = (await app.dispatch({
    action: 'payments.verify',
    token: claim.token,
    data: { order_id: order.id, catatan: 'Mutasi BCA sesuai' },
  })) as { order: { status: string }; payment: { status: string } };

  assert.equal(verified.order.status, 'DIKONFIRMASI');
  assert.equal(verified.payment.status, 'PAID');

  const trialBalance = (await app.dispatch({
    action: 'accounting.trialBalance',
    token: claim.token,
  })) as { grand_debit: number; grand_credit: number; is_balanced: boolean };

  assert.equal(trialBalance.is_balanced, true);
  assert.equal(trialBalance.grand_debit, trialBalance.grand_credit);

  const balanceSheet = (await app.dispatch({
    action: 'reports.balanceSheet',
    token: claim.token,
  })) as { aset: { total_aset: number }; total_liabilitas_ekuitas: number; is_balanced: boolean };

  assert.equal(balanceSheet.is_balanced, true);
  assert.equal(balanceSheet.aset.total_aset, balanceSheet.total_liabilitas_ekuitas);
});
