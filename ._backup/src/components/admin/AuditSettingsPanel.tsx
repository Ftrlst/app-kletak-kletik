import React, { useCallback, useEffect, useState } from 'react';
import { api } from '../../services/api';
import { formatDateTime } from '../../services/format';
import { AuditLog, StoreSettings } from '../../types/app';

interface AuditSettingsPanelProps {
  settings: StoreSettings | null;
  onSettingsUpdated: (next: StoreSettings) => void;
}

export const AuditSettingsPanel: React.FC<AuditSettingsPanelProps> = ({
  settings,
  onSettingsUpdated,
}) => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [entityFilter, setEntityFilter] = useState('ALL');

  const [namaToko, setNamaToko] = useState(settings?.nama_toko || '');
  const [jamBuka, setJamBuka] = useState(settings?.jam_buka || '');
  const [minOrder, setMinOrder] = useState(String(settings?.minimum_order ?? 35000));
  const [ongkir, setOngkir] = useState(String(settings?.tarif_ongkir ?? 10000));
  const [rekening, setRekening] = useState(settings?.rekening_bank || '');
  const [qris, setQris] = useState(settings?.qris_info || '');
  const [ewallet, setEwallet] = useState(settings?.ewallet_info || '');
  const [wa, setWa] = useState(settings?.whatsapp_number || '');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; msg: string } | null>(null);

  const loadLogs = useCallback(async () => {
    try {
      const res = await api<AuditLog[]>('audit.list', { entity: entityFilter });
      setLogs(res);
    } catch {
      // ignore
    }
  }, [entityFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const updated = await api<StoreSettings>('settings.update', {
        nama_toko: namaToko,
        jam_buka: jamBuka,
        minimum_order: Number(minOrder),
        tarif_ongkir: Number(ongkir),
        rekening_bank: rekening,
        qris_info: qris,
        ewallet_info: ewallet,
        whatsapp_number: wa,
      });
      onSettingsUpdated(updated);
      setFeedback({ type: 'ok', msg: 'Pengaturan toko berhasil diperbarui dan dicatat di AuditLog.' });
      await loadLogs();
    } catch (err) {
      setFeedback({
        type: 'err',
        msg: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.',
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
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

      {/* Store Settings Form */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <h2 className="font-display text-base font-bold text-stone-900">Pengaturan Toko (Settings)</h2>
        <form onSubmit={handleSaveSettings} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700">Nama Usaha</label>
            <input
              type="text"
              required
              value={namaToko}
              onChange={(e) => setNamaToko(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Jam Operasional</label>
            <input
              type="text"
              required
              value={jamBuka}
              onChange={(e) => setJamBuka(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Minimum Order (Rp)</label>
            <input
              type="number"
              required
              min={0}
              value={minOrder}
              onChange={(e) => setMinOrder(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Tarif Ongkir (Rp)</label>
            <input
              type="number"
              required
              min={0}
              value={ongkir}
              onChange={(e) => setOngkir(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Rekening Bank</label>
            <input
              type="text"
              required
              value={rekening}
              onChange={(e) => setRekening(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Info QRIS</label>
            <input
              type="text"
              required
              value={qris}
              onChange={(e) => setQris(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Info E-Wallet</label>
            <input
              type="text"
              required
              value={ewallet}
              onChange={(e) => setEwallet(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700">Nomor WhatsApp (628...)</label>
            <input
              type="text"
              required
              value={wa}
              onChange={(e) => setWa(e.target.value)}
              className="mt-1 w-full rounded-lg border border-stone-300 px-3 py-2 font-mono-num text-xs"
            />
          </div>
          <div className="sm:col-span-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-[#166534] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </button>
          </div>
        </form>
      </section>

      {/* Audit Log */}
      <section className="rounded-xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-stone-900">Audit Log Sistem</h2>
          <select
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            aria-label="Filter entitas Audit Log"
            className="rounded-lg border border-stone-300 px-3 py-1.5 text-xs"
          >
            <option value="ALL">Semua Entitas</option>
            <option value="Order">Order</option>
            <option value="Payment">Payment</option>
            <option value="Product">Product / Stok</option>
            <option value="JournalEntry">JournalEntry</option>
            <option value="Settings">Settings</option>
            <option value="User">User</option>
          </select>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-stone-200 text-stone-500">
                <th className="py-2 font-semibold">Waktu</th>
                <th className="py-2 font-semibold">Aktor</th>
                <th className="py-2 font-semibold">Aksi & Entitas</th>
                <th className="py-2 font-semibold">Nilai Lama</th>
                <th className="py-2 font-semibold">Nilai Baru</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {logs.map((log) => (
                <tr key={log.id}>
                  <td className="py-2 font-mono-num text-stone-500">{formatDateTime(log.created_at)}</td>
                  <td className="py-2 font-medium text-stone-900">{log.user_name}</td>
                  <td className="py-2 text-stone-700">
                    <span className="font-semibold">{log.action}</span> ({log.entity})
                  </td>
                  <td className="py-2 text-stone-500">{log.old_value}</td>
                  <td className="py-2 text-stone-800">{log.new_value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
