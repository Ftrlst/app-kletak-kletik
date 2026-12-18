import crypto from 'node:crypto';
import { DataTidakDitemukanError, TidakBerhakError } from '../core/exceptions';
import { EventBus } from '../core/eventBus';
import { sanitizeText } from '../core/security';
import { DraftJournalLine, validateBalancedJournalLines } from '../models/JournalEntry';
import { DataRepository } from '../repository/repository';
import {
  ChartOfAccount,
  DatabaseSchema,
  JournalEntry,
  JournalLine,
  Order,
  OrderItem,
  Payment,
  PublicUser,
} from '../types/domain';
import { appendAuditLog } from './auditService';

export interface JournalView extends JournalEntry {
  lines: (JournalLine & { account_name: string })[];
  total_debit: number;
  total_credit: number;
}

export interface LedgerEntryRow {
  journal_entry_id: string;
  entry_number: string;
  tanggal: string;
  deskripsi: string;
  debit: number;
  credit: number;
  saldo: number;
}

export interface TrialBalanceRow {
  code: string;
  nama_akun: string;
  tipe: ChartOfAccount['tipe'];
  saldo_normal: 'DEBIT' | 'KREDIT';
  total_debit: number;
  total_credit: number;
  saldo_akhir_debit: number;
  saldo_akhir_credit: number;
}

export class AccountingService {
  constructor(
    private readonly repo: DataRepository,
    eventBus?: EventBus,
  ) {
    if (eventBus) {
      this.registerEventListeners(eventBus);
    }
  }

  private registerEventListeners(eventBus: EventBus): void {
    eventBus.subscribe<{ order: Order; items: OrderItem[]; payment: Payment }>(
      'OrderConfirmed',
      async ({ order, items, payment }) => {
        await this.repo.withLock((db) => {
          this.recordOrderConfirmedInDb(db, order, items, payment);
        });
      },
    );

    eventBus.subscribe<{ order: Order }>('OrderCodCollected', async ({ order }) => {
      await this.repo.withLock((db) => {
        this.recordJournalInDb(db, {
          tanggal: new Date().toISOString().slice(0, 10),
          deskripsi: `Pelunasan COD Pesanan ${order.order_number} (${order.customer_name})`,
          reference_id: order.id,
          reference_type: 'ORDER_COD_PAID',
          lines: [
            { account_code: '1101', debit: order.total, credit: 0 },
            { account_code: '1201', debit: 0, credit: order.total },
          ],
        });
      });
    });

    eventBus.subscribe<{ order: Order; items: OrderItem[] }>(
      'OrderCancelledAfterConfirm',
      async ({ order, items }) => {
        await this.repo.withLock((db) => {
          this.recordOrderReversalInDb(db, order, items);
        });
      },
    );

    eventBus.subscribe<{ movement: { id: string; product_name: string; quantity: number }; amount: number }>(
      'StockRestocked',
      async ({ movement, amount }) => {
        if (amount <= 0) return;
        await this.repo.withLock((db) => {
          this.recordJournalInDb(db, {
            tanggal: new Date().toISOString().slice(0, 10),
            deskripsi: `Pembelian Stok Masuk: ${movement.product_name} (${movement.quantity} unit)`,
            reference_id: movement.id,
            reference_type: 'STOCK_RESTOCK',
            lines: [
              { account_code: '1301', debit: amount, credit: 0 },
              { account_code: '1101', debit: 0, credit: amount },
            ],
          });
        });
      },
    );

    eventBus.subscribe<{ movement: { id: string; product_name: string; quantity: number }; amount: number }>(
      'StockDamaged',
      async ({ movement, amount }) => {
        if (amount <= 0) return;
        await this.repo.withLock((db) => {
          this.recordJournalInDb(db, {
            tanggal: new Date().toISOString().slice(0, 10),
            deskripsi: `Penghapusan Stok Rusak/Expired: ${movement.product_name} (${movement.quantity} unit)`,
            reference_id: movement.id,
            reference_type: 'STOCK_DAMAGED',
            lines: [
              { account_code: '5202', debit: amount, credit: 0 },
              { account_code: '1301', debit: 0, credit: amount },
            ],
          });
        });
      },
    );
  }

  public recordJournalInDb(
    db: DatabaseSchema,
    input: {
      tanggal: string;
      deskripsi: string;
      reference_id: string;
      reference_type: string;
      lines: DraftJournalLine[];
    },
  ): JournalEntry {
    validateBalancedJournalLines(input.lines);
    for (const line of input.lines) {
      const exists = db.chartOfAccounts.some((c) => c.code === line.account_code);
      if (!exists) {
        throw new DataTidakDitemukanError(`Kode akun ${line.account_code} tidak ditemukan di COA.`);
      }
    }

    const seq = String(db.journalEntries.length + 1).padStart(4, '0');
    const year = input.tanggal.slice(0, 4) || String(new Date().getFullYear());
    const entry: JournalEntry = {
      id: crypto.randomUUID(),
      entry_number: `JU-${year}-${seq}`,
      tanggal: input.tanggal,
      deskripsi: input.deskripsi,
      reference_id: input.reference_id,
      reference_type: input.reference_type,
      created_at: new Date().toISOString(),
    };

    db.journalEntries.push(entry);
    for (const line of input.lines) {
      db.journalLines.push({
        id: crypto.randomUUID(),
        journal_entry_id: entry.id,
        account_code: line.account_code,
        debit: Number(line.debit) || 0,
        credit: Number(line.credit) || 0,
      });
    }

    return entry;
  }

  private recordOrderConfirmedInDb(
    db: DatabaseSchema,
    order: Order,
    items: OrderItem[],
    payment: Payment,
  ): void {
    const tanggal = new Date().toISOString().slice(0, 10);
    const debitAccount = payment.metode === 'COD' ? '1201' : '1101';

    const saleLines: DraftJournalLine[] = [
      { account_code: debitAccount, debit: order.total, credit: 0 },
    ];
    if (order.diskon > 0) {
      saleLines.push({ account_code: '4201', debit: order.diskon, credit: 0 });
    }
    saleLines.push({ account_code: '4101', debit: 0, credit: order.subtotal });
    if (order.ongkir > 0) {
      saleLines.push({ account_code: '4102', debit: 0, credit: order.ongkir });
    }

    this.recordJournalInDb(db, {
      tanggal,
      deskripsi: `Penjualan Pesanan ${order.order_number} (${order.customer_name})`,
      reference_id: order.id,
      reference_type: 'ORDER_SALE',
      lines: saleLines,
    });

    const totalHpp = items.reduce((sum, item) => sum + item.hpp_satuan * item.quantity, 0);
    if (totalHpp > 0) {
      this.recordJournalInDb(db, {
        tanggal,
        deskripsi: `Pengakuan HPP Pesanan ${order.order_number}`,
        reference_id: order.id,
        reference_type: 'ORDER_COGS',
        lines: [
          { account_code: '5101', debit: totalHpp, credit: 0 },
          { account_code: '1301', debit: 0, credit: totalHpp },
        ],
      });
    }
  }

  private recordOrderReversalInDb(db: DatabaseSchema, order: Order, items: OrderItem[]): void {
    const tanggal = new Date().toISOString().slice(0, 10);
    // Reverse sale journal
    const payment = db.payments.find((p) => p.order_id === order.id);
    const assetAccount = payment?.metode === 'COD' ? '1201' : '1101';

    const reverseLines: DraftJournalLine[] = [
      { account_code: '4101', debit: order.subtotal, credit: 0 },
    ];
    if (order.ongkir > 0) {
      reverseLines.push({ account_code: '4102', debit: order.ongkir, credit: 0 });
    }
    if (order.diskon > 0) {
      reverseLines.push({ account_code: '4201', debit: 0, credit: order.diskon });
    }
    reverseLines.push({ account_code: assetAccount, debit: 0, credit: order.total });

    this.recordJournalInDb(db, {
      tanggal,
      deskripsi: `Jurnal Pembalik Pembatalan Pesanan ${order.order_number}`,
      reference_id: order.id,
      reference_type: 'ORDER_REVERSAL',
      lines: reverseLines,
    });

    const totalHpp = items.reduce((sum, item) => sum + item.hpp_satuan * item.quantity, 0);
    if (totalHpp > 0) {
      this.recordJournalInDb(db, {
        tanggal,
        deskripsi: `Pembalik HPP Pembatalan Pesanan ${order.order_number}`,
        reference_id: order.id,
        reference_type: 'ORDER_COGS_REVERSAL',
        lines: [
          { account_code: '1301', debit: totalHpp, credit: 0 },
          { account_code: '5101', debit: 0, credit: totalHpp },
        ],
      });
    }
  }

  public coa(actor: PublicUser): ChartOfAccount[] {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Data akuntansi hanya dapat diakses Owner atau Admin.');
    }
    return this.repo.read().chartOfAccounts;
  }

  public journals(actor: PublicUser): JournalView[] {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Data jurnal hanya dapat diakses Owner atau Admin.');
    }
    const db = this.repo.read();
    const coaMap = new Map(db.chartOfAccounts.map((c) => [c.code, c.nama_akun]));

    return [...db.journalEntries]
      .sort((a, b) => b.created_at.localeCompare(a.created_at))
      .map((entry) => {
        const lines = db.journalLines
          .filter((l) => l.journal_entry_id === entry.id)
          .map((l) => ({
            ...l,
            account_name: coaMap.get(l.account_code) || l.account_code,
          }));
        return {
          ...entry,
          lines,
          total_debit: lines.reduce((s, l) => s + l.debit, 0),
          total_credit: lines.reduce((s, l) => s + l.credit, 0),
        };
      });
  }

  public async createManualJournal(
    actor: PublicUser,
    input: { tanggal: string; deskripsi: string; lines: DraftJournalLine[] },
  ): Promise<JournalEntry> {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Hanya Owner atau Admin yang dapat membuat jurnal umum.');
    }
    const tanggal = sanitizeText(input.tanggal, 'Tanggal jurnal', 20, true);
    const deskripsi = sanitizeText(input.deskripsi, 'Deskripsi jurnal', 250, true);

    return this.repo.withLock((db) => {
      const entry = this.recordJournalInDb(db, {
        tanggal,
        deskripsi,
        reference_id: 'MANUAL',
        reference_type: 'MANUAL',
        lines: input.lines,
      });

      appendAuditLog(db, {
        userId: actor.id,
        userName: actor.nama_lengkap,
        action: 'MANUAL_JOURNAL_CREATED',
        entity: 'JournalEntry',
        entityId: entry.id,
        oldValue: '-',
        newValue: `${entry.entry_number}: ${deskripsi}`,
      });

      return entry;
    });
  }

  public ledger(
    actor: PublicUser,
    accountCode: string,
  ): { account: ChartOfAccount; rows: LedgerEntryRow[]; ending_balance: number } {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Data buku besar hanya dapat diakses Owner atau Admin.');
    }
    const db = this.repo.read();
    const account = db.chartOfAccounts.find((c) => c.code === accountCode);
    if (!account) {
      throw new DataTidakDitemukanError('Akun tidak ditemukan.');
    }

    const entryMap = new Map(db.journalEntries.map((e) => [e.id, e]));
    const matchingLines = db.journalLines
      .filter((l) => l.account_code === accountCode)
      .map((l) => ({ line: l, entry: entryMap.get(l.journal_entry_id) }))
      .filter((item): item is { line: JournalLine; entry: JournalEntry } => Boolean(item.entry))
      .sort((a, b) => a.entry.created_at.localeCompare(b.entry.created_at));

    let running = 0;
    const rows: LedgerEntryRow[] = matchingLines.map(({ line, entry }) => {
      if (account.saldo_normal === 'DEBIT') {
        running += line.debit - line.credit;
      } else {
        running += line.credit - line.debit;
      }
      return {
        journal_entry_id: entry.id,
        entry_number: entry.entry_number,
        tanggal: entry.tanggal,
        deskripsi: entry.deskripsi,
        debit: line.debit,
        credit: line.credit,
        saldo: running,
      };
    });

    return { account, rows, ending_balance: running };
  }

  public trialBalance(actor: PublicUser): {
    rows: TrialBalanceRow[];
    grand_debit: number;
    grand_credit: number;
    is_balanced: boolean;
  } {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Neraca saldo hanya dapat diakses Owner atau Admin.');
    }
    const db = this.repo.read();
    const totals = new Map<string, { debit: number; credit: number }>();

    for (const line of db.journalLines) {
      const current = totals.get(line.account_code) || { debit: 0, credit: 0 };
      current.debit += line.debit;
      current.credit += line.credit;
      totals.set(line.account_code, current);
    }

    let grandDebit = 0;
    let grandCredit = 0;

    const rows: TrialBalanceRow[] = db.chartOfAccounts.map((acc) => {
      const t = totals.get(acc.code) || { debit: 0, credit: 0 };
      const net = t.debit - t.credit;
      const saldoDebit = net > 0 ? net : 0;
      const saldoCredit = net < 0 ? Math.abs(net) : 0;
      grandDebit += saldoDebit;
      grandCredit += saldoCredit;
      return {
        code: acc.code,
        nama_akun: acc.nama_akun,
        tipe: acc.tipe,
        saldo_normal: acc.saldo_normal,
        total_debit: t.debit,
        total_credit: t.credit,
        saldo_akhir_debit: saldoDebit,
        saldo_akhir_credit: saldoCredit,
      };
    });

    return {
      rows,
      grand_debit: grandDebit,
      grand_credit: grandCredit,
      is_balanced: Math.abs(grandDebit - grandCredit) < 0.01,
    };
  }
}
