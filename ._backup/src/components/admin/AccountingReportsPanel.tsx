import React, { useCallback, useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { api } from '../../services/api';
import { formatDate, formatRupiah } from '../../services/format';
import { ChartOfAccount, JournalView } from '../../types/app';

interface AccountingReportsPanelProps {
  refreshKey: number;
}

export const AccountingReportsPanel: React.FC<AccountingReportsPanelProps> = ({ refreshKey }) => {
  const [subTab, setSubTab] = useState<'overview' | 'journals' | 'ledger' | 'statements'>('overview');

  const [coa, setCoa] = useState<ChartOfAccount[]>([]);
  const [journals, setJournals] = useState<JournalView[]>([]);
  const [selectedAccount, setSelectedAccount] = useState('1101');
  const [ledger, setLedger] = useState<any>(null);
  const [trialBalance, setTrialBalance] = useState<any>(null);
  const [income, setIncome] = useState<any>(null);
  const [equity, setEquity] = useState<any>(null);
  const [balanceSheet, setBalanceSheet] = useState<any>(null);
  const [cashFlow, setCashFlow] = useState<any>(null);
  const [sales, setSales] = useState<any>(null);

  // Manual Journal form
  const [jTanggal, setJTanggal] = useState(new Date().toISOString().slice(0, 10));
  const [jDesc, setJDesc] = useState('');
  const [debitCode, setDebitCode] = useState('5201');
  const [creditCode, setCreditCode] = useState('1101');
  const [jAmount, setJAmount] = useState('50000');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const productChartRef = useRef<HTMLCanvasElement | null>(null);
  const chartInstanceRef = useRef<Chart | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [c, j, tb, inc, eq, bs, cf, sl] = await Promise.all([
        api<ChartOfAccount[]>('accounting.coa'),
        api<JournalView[]>('accounting.journals'),
        api('accounting.trialBalance'),
        api('reports.incomeStatement'),
        api('reports.equityStatement'),
        api('reports.balanceSheet'),
        api('reports.cashFlow'),
        api('reports.sales'),
      ]);
      setCoa(c);
      setJournals(j);
      setTrialBalance(tb);
      setIncome(inc);
      setEquity(eq);
      setBalanceSheet(bs);
      setCashFlow(cf);
      setSales(sl);
    } catch {
      // handled gracefully
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll, refreshKey]);

  useEffect(() => {
    api('accounting.ledger', { account_code: selectedAccount })
      .then(setLedger)
      .catch(() => {});
  }, [selectedAccount, journals]);

  // Render Chart.js product sales bar chart on Overview tab
  useEffect(() => {
    if (subTab !== 'overview' || !productChartRef.current || !sales?.per_produk) return;
    if (chartInstanceRef.current) {
      chartInstanceRef.current.destroy();
    }
    const labels = sales.per_produk.map((p: any) => p.nama_produk);
    const values = sales.per_produk.map((p: any) => p.omzet);

    chartInstanceRef.current = new Chart(productChartRef.current, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Omzet Penjualan (Rp)',
            data: values,
            backgroundColor: '#166534',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
        },
        scales: {
          y: {
            beginAtZero: true,
          },
        },
      },
    });

    return () => {
      if (chartInstanceRef.current) {
        chartInstanceRef.current.destroy();
        chartInstanceRef.current = null;
      }
    };
  }, [subTab, sales]);

  const handleManualJournal = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const nominal = Number(jAmount);
    try {
      await api('accounting.createJournal', {
        tanggal: jTanggal,
        deskripsi: jDesc,
        lines: [
          { account_code: debitCode, debit: nominal, credit: 0 },
          { account_code: creditCode, debit: 0, credit: nominal },
        ],
      });
      setJDesc('');
      setFeedback({ type: 'ok', msg: 'Jurnal umum manual berhasil dicatat (Debit = Kredit).' });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal mencatat jurnal.',
      });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-stone-100 p-1 w-fit">
        {[
          { id: 'overview', label: 'Ringkasan & Grafik' },
          { id: 'journals', label: 'COA & Jurnal Umum' },
          { id: 'ledger', label: 'Buku Besar & Neraca Saldo' },
          { id: 'statements', label: 'Laporan Keuangan Lengkap' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id as any)}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
              subTab === tab.id
                ? 'bg-white text-stone-900 shadow-sm'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          role="alert"
          className={`rounded-lg border px-4 py-2.5 text-sm ${
            feedback.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {feedback.msg}
        </div>
      )}

      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Strip */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-xs text-stone-500">Total Omzet Penjualan</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-stone-900">
                {formatRupiah(sales?.total_omzet ?? 0)}
              </p>
              <p className="mt-1 text-xs text-stone-500">{sales?.total_pesanan ?? 0} pesanan terkonfirmasi</p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-xs text-stone-500">Laba Bersih</p>
              <p
                className={`mt-1 font-mono-num text-xl font-bold ${
                  (income?.laba_bersih ?? 0) < 0 ? 'text-red-700' : 'text-[#166534]'
                }`}
              >
                {formatRupiah(income?.laba_bersih ?? 0)}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Laba Kotor: {formatRupiah(income?.laba_kotor ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-xs text-stone-500">Saldo Kas & Bank</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-stone-900">
                {formatRupiah(balanceSheet?.aset?.kas_bank ?? 0)}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Persediaan: {formatRupiah(balanceSheet?.aset?.persediaan ?? 0)}
              </p>
            </div>
            <div className="rounded-xl border border-stone-200 bg-white p-5">
              <p className="text-xs text-stone-500">Status Keseimbangan Neraca</p>
              <p className="mt-1 font-mono-num text-xl font-bold text-emerald-800">
                {balanceSheet?.is_balanced ? 'Seimbang' : 'Cek Jurnal'}
              </p>
              <p className="mt-1 text-xs text-stone-500">
                Total Aset: {formatRupiah(balanceSheet?.aset?.total_aset ?? 0)}
              </p>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
              <h2 className="font-display text-base font-bold text-stone-900">
                Grafik Penjualan per Produk
              </h2>
              <div className="mt-4 h-64">
                <canvas ref={productChartRef} />
              </div>
            </div>

            <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5">
              <h2 className="font-display text-base font-bold text-stone-900">
                Produk Terlaris
              </h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-stone-200 text-left text-stone-500">
                      <th className="py-2 font-semibold">Produk</th>
                      <th className="py-2 text-right font-semibold">Terjual</th>
                      <th className="py-2 text-right font-semibold">Omzet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {(sales?.per_produk || []).map((row: any) => (
                      <tr key={row.nama_produk}>
                        <td className="py-2 font-medium text-stone-900">{row.nama_produk}</td>
                        <td className="py-2 text-right font-mono-num">{row.qty}</td>
                        <td className="py-2 text-right font-mono-num font-semibold">
                          {formatRupiah(row.omzet)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {subTab === 'journals' && (
        <div className="space-y-6">
          {/* Manual Journal Form */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">
              Buat Jurnal Umum Manual (Double-Entry)
            </h2>
            <form onSubmit={handleManualJournal} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div>
                <label className="block text-xs font-semibold text-stone-700">Tanggal</label>
                <input
                  type="date"
                  required
                  value={jTanggal}
                  onChange={(e) => setJTanggal(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Akun Debit</label>
                <select
                  value={debitCode}
                  onChange={(e) => setDebitCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                >
                  {coa.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.nama_akun}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Akun Kredit</label>
                <select
                  value={creditCode}
                  onChange={(e) => setCreditCode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                >
                  {coa.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.code} - {c.nama_akun}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Nominal (Rp)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={jAmount}
                  onChange={(e) => setJAmount(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700">Deskripsi</label>
                <input
                  type="text"
                  required
                  value={jDesc}
                  onChange={(e) => setJDesc(e.target.value)}
                  placeholder="Biaya listrik, kemasan..."
                  className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
                />
              </div>
              <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
                <button
                  type="submit"
                  className="rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D] cursor-pointer"
                >
                  Simpan Jurnal Umum
                </button>
              </div>
            </form>
          </section>

          {/* Journal Entries List */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Daftar Jurnal Umum</h2>
            <div className="mt-4 space-y-4">
              {journals.map((j) => (
                <div key={j.id} className="rounded-lg border border-stone-200 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div>
                      <span className="font-mono-num font-bold text-stone-900">{j.entry_number}</span>
                      <span className="mx-2 text-stone-400">·</span>
                      <span className="text-stone-600">{formatDate(j.tanggal)}</span>
                      <span className="mx-2 text-stone-400">·</span>
                      <span className="font-medium text-stone-800">{j.deskripsi}</span>
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-emerald-800">
                      Seimbang ({formatRupiah(j.total_debit)})
                    </span>
                  </div>

                  <table className="mt-3 w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-stone-100 text-left text-stone-400">
                        <th className="py-1 font-medium">Akun</th>
                        <th className="py-1 text-right font-medium">Debit</th>
                        <th className="py-1 text-right font-medium">Kredit</th>
                      </tr>
                    </thead>
                    <tbody>
                      {j.lines.map((l) => (
                        <tr key={l.id}>
                          <td className="py-1 text-stone-800">
                            <span className="font-mono-num text-stone-500">{l.account_code}</span>{' '}
                            {l.account_name}
                          </td>
                          <td className="py-1 text-right font-mono-num">
                            {l.debit > 0 ? formatRupiah(l.debit) : '-'}
                          </td>
                          <td className="py-1 text-right font-mono-num">
                            {l.credit > 0 ? formatRupiah(l.credit) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}
            </div>
          </section>

          {/* Chart of Accounts */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Bagan Akun (Chart of Accounts)</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 font-semibold">Kode</th>
                    <th className="py-2 font-semibold">Nama Akun</th>
                    <th className="py-2 font-semibold">Tipe</th>
                    <th className="py-2 font-semibold">Kategori</th>
                    <th className="py-2 font-semibold">Saldo Normal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {coa.map((c) => (
                    <tr key={c.code}>
                      <td className="py-2 font-mono-num font-bold text-stone-900">{c.code}</td>
                      <td className="py-2 font-medium text-stone-800">{c.nama_akun}</td>
                      <td className="py-2 text-stone-600">{c.tipe}</td>
                      <td className="py-2 text-stone-600">{c.kategori}</td>
                      <td className="py-2 font-mono-num text-stone-700">{c.saldo_normal}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {subTab === 'ledger' && (
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Buku Besar */}
          <section className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-stone-900">Buku Besar (General Ledger)</h2>
              <select
                value={selectedAccount}
                onChange={(e) => setSelectedAccount(e.target.value)}
                aria-label="Pilih akun buku besar"
                className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
              >
                {coa.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} - {c.nama_akun}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 font-semibold">No. Jurnal</th>
                    <th className="py-2 font-semibold">Keterangan</th>
                    <th className="py-2 text-right font-semibold">Debit</th>
                    <th className="py-2 text-right font-semibold">Kredit</th>
                    <th className="py-2 text-right font-semibold">Saldo</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(ledger?.rows || []).map((r: any, idx: number) => (
                    <tr key={idx}>
                      <td className="py-2 font-mono-num text-stone-700">{r.entry_number}</td>
                      <td className="py-2 text-stone-800">{r.deskripsi}</td>
                      <td className="py-2 text-right font-mono-num">
                        {r.debit > 0 ? formatRupiah(r.debit) : '-'}
                      </td>
                      <td className="py-2 text-right font-mono-num">
                        {r.credit > 0 ? formatRupiah(r.credit) : '-'}
                      </td>
                      <td className="py-2 text-right font-mono-num font-semibold text-stone-900">
                        {formatRupiah(r.saldo)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* Neraca Saldo */}
          <section className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-stone-900">Neraca Saldo (Trial Balance)</h2>
              <span className="text-xs font-semibold text-emerald-800">
                {trialBalance?.is_balanced ? 'Debit = Kredit (Seimbang)' : 'Tidak Seimbang'}
              </span>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-stone-200 text-stone-500">
                    <th className="py-2 font-semibold">Akun</th>
                    <th className="py-2 text-right font-semibold">Saldo Debit</th>
                    <th className="py-2 text-right font-semibold">Saldo Kredit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {(trialBalance?.rows || [])
                    .filter((r: any) => r.saldo_akhir_debit > 0 || r.saldo_akhir_credit > 0)
                    .map((r: any) => (
                      <tr key={r.code}>
                        <td className="py-2 text-stone-800">
                          <span className="font-mono-num text-stone-500">{r.code}</span> {r.nama_akun}
                        </td>
                        <td className="py-2 text-right font-mono-num">
                          {r.saldo_akhir_debit > 0 ? formatRupiah(r.saldo_akhir_debit) : '-'}
                        </td>
                        <td className="py-2 text-right font-mono-num">
                          {r.saldo_akhir_credit > 0 ? formatRupiah(r.saldo_akhir_credit) : '-'}
                        </td>
                      </tr>
                    ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-stone-300 font-bold text-stone-900">
                    <td className="py-2.5">Total Neraca Saldo</td>
                    <td className="py-2.5 text-right font-mono-num">
                      {formatRupiah(trialBalance?.grand_debit ?? 0)}
                    </td>
                    <td className="py-2.5 text-right font-mono-num">
                      {formatRupiah(trialBalance?.grand_credit ?? 0)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </section>
        </div>
      )}

      {subTab === 'statements' && (
        <div className="grid gap-6 md:grid-cols-2">
          {/* 1. Laba Rugi */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Laporan Laba Rugi</h2>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-stone-600">Penjualan Snack</dt>
                <dd className="font-mono-num">{formatRupiah(income?.penjualan ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Pendapatan Ongkos Kirim</dt>
                <dd className="font-mono-num">{formatRupiah(income?.pendapatan_ongkir ?? 0)}</dd>
              </div>
              <div className="flex justify-between text-red-700">
                <dt>Potongan Penjualan (Kupon)</dt>
                <dd className="font-mono-num">({formatRupiah(income?.potongan_penjualan ?? 0)})</dd>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
                <dt>Pendapatan Bersih</dt>
                <dd className="font-mono-num">{formatRupiah(income?.pendapatan_bersih ?? 0)}</dd>
              </div>
              <div className="flex justify-between text-stone-600">
                <dt>Harga Pokok Penjualan (HPP)</dt>
                <dd className="font-mono-num">({formatRupiah(income?.hpp ?? 0)})</dd>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
                <dt>Laba Kotor</dt>
                <dd className="font-mono-num">{formatRupiah(income?.laba_kotor ?? 0)}</dd>
              </div>
              <div className="flex justify-between text-stone-600">
                <dt>Beban Operasional & Kemasan</dt>
                <dd className="font-mono-num">({formatRupiah(income?.beban_operasional ?? 0)})</dd>
              </div>
              <div className="flex justify-between text-stone-600">
                <dt>Beban Stok Rusak / Kedaluwarsa</dt>
                <dd className="font-mono-num">({formatRupiah(income?.beban_stok_rusak ?? 0)})</dd>
              </div>
              <div
                className={`flex justify-between border-t-2 border-stone-300 pt-2.5 text-sm font-bold ${
                  (income?.laba_bersih ?? 0) < 0 ? 'text-red-700' : 'text-[#166534]'
                }`}
              >
                <dt>Laba Bersih</dt>
                <dd className="font-mono-num">{formatRupiah(income?.laba_bersih ?? 0)}</dd>
              </div>
            </dl>
          </section>

          {/* 2. Perubahan Modal */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Laporan Perubahan Modal</h2>
            <dl className="mt-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-stone-600">Modal Pemilik Disetor</dt>
                <dd className="font-mono-num">{formatRupiah(equity?.modal_disetor ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Ditambah: Laba Bersih Periode Berjalan</dt>
                <dd
                  className={`font-mono-num ${
                    (equity?.laba_bersih ?? 0) < 0 ? 'text-red-700' : 'text-emerald-800'
                  }`}
                >
                  {formatRupiah(equity?.laba_bersih ?? 0)}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Dikurangi: Prive Pemilik</dt>
                <dd className="font-mono-num">({formatRupiah(equity?.prive ?? 0)})</dd>
              </div>
              <div className="flex justify-between border-t-2 border-stone-300 pt-2.5 text-sm font-bold text-stone-900">
                <dt>Modal Akhir Pemilik</dt>
                <dd className="font-mono-num">{formatRupiah(equity?.modal_akhir ?? 0)}</dd>
              </div>
            </dl>
          </section>

          {/* 3. Neraca */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-bold text-stone-900">Neraca (Balance Sheet)</h2>
              <span className="text-xs font-semibold text-emerald-800">
                {balanceSheet?.is_balanced ? 'Seimbang' : 'Tidak Seimbang'}
              </span>
            </div>
            <dl className="mt-4 space-y-2 text-xs">
              <p className="font-semibold text-stone-500">ASET</p>
              <div className="flex justify-between">
                <dt className="text-stone-600">Kas & Bank</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.aset?.kas_bank ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Piutang Usaha (COD)</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.aset?.piutang_cod ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Persediaan Barang Dagang</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.aset?.persediaan ?? 0)}</dd>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-bold text-stone-900">
                <dt>Total Aset</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.aset?.total_aset ?? 0)}</dd>
              </div>

              <p className="pt-3 font-semibold text-stone-500">LIABILITAS & EKUITAS</p>
              <div className="flex justify-between">
                <dt className="text-stone-600">Hutang Usaha</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.liabilitas?.hutang_usaha ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Total Ekuitas (Modal Akhir)</dt>
                <dd className="font-mono-num">{formatRupiah(balanceSheet?.ekuitas?.total_ekuitas ?? 0)}</dd>
              </div>
              <div className="flex justify-between border-t-2 border-stone-300 pt-2 font-bold text-stone-900">
                <dt>Total Liabilitas + Ekuitas</dt>
                <dd className="font-mono-num">
                  {formatRupiah(balanceSheet?.total_liabilitas_ekuitas ?? 0)}
                </dd>
              </div>
            </dl>
          </section>

          {/* 4. Arus Kas */}
          <section className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Laporan Arus Kas</h2>
            <dl className="mt-4 space-y-2 text-xs">
              <p className="font-semibold text-stone-500">AKTIVITAS OPERASI</p>
              <div className="flex justify-between">
                <dt className="text-stone-600">Penerimaan Kas dari Penjualan</dt>
                <dd className="font-mono-num">{formatRupiah(cashFlow?.operasi?.kas_masuk_penjualan ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Pengeluaran Kas Operasional & Stok</dt>
                <dd className="font-mono-num">({formatRupiah(cashFlow?.operasi?.kas_keluar_operasional ?? 0)})</dd>
              </div>
              <div className="flex justify-between border-t border-stone-200 pt-2 font-semibold text-stone-900">
                <dt>Arus Kas Bersih Aktivitas Operasi</dt>
                <dd className="font-mono-num">{formatRupiah(cashFlow?.operasi?.total_operasi ?? 0)}</dd>
              </div>

              <p className="pt-3 font-semibold text-stone-500">AKTIVITAS PENDANAAN</p>
              <div className="flex justify-between">
                <dt className="text-stone-600">Setoran Modal Awal</dt>
                <dd className="font-mono-num">{formatRupiah(cashFlow?.pendanaan?.setoran_modal ?? 0)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-stone-600">Penarikan Prive</dt>
                <dd className="font-mono-num">({formatRupiah(cashFlow?.pendanaan?.penarikan_prive ?? 0)})</dd>
              </div>
              <div className="flex justify-between border-t-2 border-stone-300 pt-2.5 text-sm font-bold text-stone-900">
                <dt>Saldo Kas Akhir Periode</dt>
                <dd className="font-mono-num">{formatRupiah(cashFlow?.saldo_kas_akhir ?? 0)}</dd>
              </div>
            </dl>
          </section>
        </div>
      )}
    </div>
  );
};
