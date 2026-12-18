import { TidakBerhakError } from '../core/exceptions';
import { DataRepository } from '../repository/repository';
import { PublicUser } from '../types/domain';

export class ReportService {
  constructor(private readonly repo: DataRepository) {}

  private assertAccess(actor: PublicUser): void {
    if (actor.role !== 'OWNER' && actor.role !== 'ADMIN') {
      throw new TidakBerhakError('Laporan keuangan hanya dapat diakses oleh Owner atau Admin.');
    }
  }

  private getAccountNetBalances(from?: string, to?: string): Map<string, number> {
    const db = this.repo.read();
    const entryMap = new Map(db.journalEntries.map((e) => [e.id, e]));
    const coaMap = new Map(db.chartOfAccounts.map((c) => [c.code, c]));
    const balances = new Map<string, number>();

    for (const line of db.journalLines) {
      const entry = entryMap.get(line.journal_entry_id);
      if (!entry) continue;
      if (from && entry.tanggal < from) continue;
      if (to && entry.tanggal > to) continue;

      const acc = coaMap.get(line.account_code);
      if (!acc) continue;

      const delta =
        acc.saldo_normal === 'DEBIT' ? line.debit - line.credit : line.credit - line.debit;
      balances.set(acc.code, (balances.get(acc.code) || 0) + delta);
    }

    return balances;
  }

  public incomeStatement(actor: PublicUser, params?: { from?: string; to?: string }) {
    this.assertAccess(actor);
    const bal = this.getAccountNetBalances(params?.from, params?.to);

    const penjualan = bal.get('4101') || 0;
    const pendapatanOngkir = bal.get('4102') || 0;
    const potonganPenjualan = bal.get('4201') || 0;
    const pendapatanBersih = penjualan + pendapatanOngkir - potonganPenjualan;

    const hpp = bal.get('5101') || 0;
    const labaKotor = pendapatanBersih - hpp;

    const bebanOperasional = bal.get('5201') || 0;
    const bebanStokRusak = bal.get('5202') || 0;
    const totalBeban = bebanOperasional + bebanStokRusak;

    const labaBersih = labaKotor - totalBeban;

    return {
      penjualan,
      pendapatan_ongkir: pendapatanOngkir,
      potongan_penjualan: potonganPenjualan,
      pendapatan_bersih: pendapatanBersih,
      hpp,
      laba_kotor: labaKotor,
      beban_operasional: bebanOperasional,
      beban_stok_rusak: bebanStokRusak,
      total_beban: totalBeban,
      laba_bersih: labaBersih,
    };
  }

  public equityStatement(actor: PublicUser, params?: { from?: string; to?: string }) {
    this.assertAccess(actor);
    const bal = this.getAccountNetBalances(params?.from, params?.to);
    const income = this.incomeStatement(actor, params);

    const modalDisetor = bal.get('3101') || 0;
    const prive = bal.get('3201') || 0;
    const modalAkhir = modalDisetor + income.laba_bersih - prive;

    return {
      modal_disetor: modalDisetor,
      laba_bersih: income.laba_bersih,
      prive,
      modal_akhir: modalAkhir,
    };
  }

  public balanceSheet(actor: PublicUser, params?: { asOf?: string }) {
    this.assertAccess(actor);
    const bal = this.getAccountNetBalances(undefined, params?.asOf);
    const equity = this.equityStatement(actor, { to: params?.asOf });

    const kasBank = bal.get('1101') || 0;
    const piutangCod = bal.get('1201') || 0;
    const persediaan = bal.get('1301') || 0;
    const totalAset = kasBank + piutangCod + persediaan;

    const hutangUsaha = bal.get('2101') || 0;
    const totalLiabilitas = hutangUsaha;

    const totalEkuitas = equity.modal_akhir;
    const totalLiabilitasDanEkuitas = totalLiabilitas + totalEkuitas;

    return {
      aset: {
        kas_bank: kasBank,
        piutang_cod: piutangCod,
        persediaan,
        total_aset: totalAset,
      },
      liabilitas: {
        hutang_usaha: hutangUsaha,
        total_liabilitas: totalLiabilitas,
      },
      ekuitas: {
        modal_disetor: equity.modal_disetor,
        laba_ditahan: equity.laba_bersih,
        prive: equity.prive,
        total_ekuitas: totalEkuitas,
      },
      total_liabilitas_ekuitas: totalLiabilitasDanEkuitas,
      is_balanced: Math.abs(totalAset - totalLiabilitasDanEkuitas) < 0.01,
    };
  }

  public cashFlow(actor: PublicUser, params?: { from?: string; to?: string }) {
    this.assertAccess(actor);
    const db = this.repo.read();
    const entryMap = new Map(db.journalEntries.map((e) => [e.id, e]));

    let kasMasukPenjualan = 0;
    let kasKeluarStokDanOperasional = 0;
    let kasMasukModal = 0;
    let kasKeluarPrive = 0;

    for (const line of db.journalLines) {
      if (line.account_code !== '1101') continue;
      const entry = entryMap.get(line.journal_entry_id);
      if (!entry) continue;
      if (params?.from && entry.tanggal < params.from) continue;
      if (params?.to && entry.tanggal > params.to) continue;

      if (entry.reference_type === 'MODAL_AWAL') {
        kasMasukModal += line.debit;
      } else if (
        entry.reference_type === 'ORDER_SALE' ||
        entry.reference_type === 'ORDER_COD_PAID'
      ) {
        kasMasukPenjualan += line.debit;
      } else if (entry.reference_type === 'ORDER_REVERSAL') {
        kasMasukPenjualan -= line.credit;
      } else {
        if (line.debit > 0) kasMasukPenjualan += line.debit;
        if (line.credit > 0) {
          if (entry.deskripsi.toLowerCase().includes('prive')) {
            kasKeluarPrive += line.credit;
          } else {
            kasKeluarStokDanOperasional += line.credit;
          }
        }
      }
    }

    const arusKasOperasi = kasMasukPenjualan - kasKeluarStokDanOperasional;
    const arusKasPendanaan = kasMasukModal - kasKeluarPrive;
    const saldoKasAkhir = arusKasOperasi + arusKasPendanaan;

    return {
      operasi: {
        kas_masuk_penjualan: kasMasukPenjualan,
        kas_keluar_operasional: kasKeluarStokDanOperasional,
        total_operasi: arusKasOperasi,
      },
      pendanaan: {
        setoran_modal: kasMasukModal,
        penarikan_prive: kasKeluarPrive,
        total_pendanaan: arusKasPendanaan,
      },
      saldo_kas_akhir: saldoKasAkhir,
    };
  }

  public salesReport(actor: PublicUser, params?: { from?: string; to?: string }) {
    this.assertAccess(actor);
    const db = this.repo.read();

    const validOrders = db.orders.filter((o) => {
      if (o.status === 'DIBATALKAN' || o.status === 'EXPIRED' || o.status === 'PENDING') {
        return false;
      }
      if (params?.from && o.tanggal_pesanan < params.from) return false;
      if (params?.to && o.tanggal_pesanan > params.to) return false;
      return true;
    });

    const validOrderIds = new Set(validOrders.map((o) => o.id));
    const totalOmzet = validOrders.reduce((s, o) => s + o.total, 0);
    const totalPesanan = validOrders.length;

    const byProductMap = new Map<string, { nama_produk: string; qty: number; omzet: number }>();
    for (const item of db.orderItems) {
      if (!validOrderIds.has(item.order_id)) continue;
      const cur = byProductMap.get(item.product_id) || {
        nama_produk: item.nama_produk,
        qty: 0,
        omzet: 0,
      };
      cur.qty += item.quantity;
      cur.omzet += item.subtotal;
      byProductMap.set(item.product_id, cur);
    }

    const byDateMap = new Map<string, { tanggal: string; omzet: number; pesanan: number }>();
    for (const o of validOrders) {
      const cur = byDateMap.get(o.tanggal_pesanan) || {
        tanggal: o.tanggal_pesanan,
        omzet: 0,
        pesanan: 0,
      };
      cur.omzet += o.total;
      cur.pesanan += 1;
      byDateMap.set(o.tanggal_pesanan, cur);
    }

    return {
      total_omzet: totalOmzet,
      total_pesanan: totalPesanan,
      rata_rata_order: totalPesanan > 0 ? Math.round(totalOmzet / totalPesanan) : 0,
      per_produk: Array.from(byProductMap.values()).sort((a, b) => b.omzet - a.omzet),
      per_tanggal: Array.from(byDateMap.values()).sort((a, b) => a.tanggal.localeCompare(b.tanggal)),
    };
  }
}
