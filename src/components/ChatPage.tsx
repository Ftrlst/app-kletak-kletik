import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { api } from '../services/api';
import { formatDateTime, formatRupiah } from '../services/format';
import { ChatMessage, ChatRoom, PublicUser, StoreSettings } from '../types/app';

interface ChatPageProps {
  user: PublicUser | null;
  settings: StoreSettings | null;
  onRequireAuth: () => void;
  onUnreadRefresh: () => void;
}

export const ChatPage: React.FC<ChatPageProps> = ({
  user,
  settings,
  onRequireAuth,
  onUnreadRefresh,
}) => {
  const [rooms, setRooms] = useState<ChatRoom[]>([]);
  const [activeRoomId, setActiveRoomId] = useState<string>('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const lastIdRef = useRef<string | undefined>(undefined);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadRooms = useCallback(async () => {
    if (!user) return;
    try {
      const list = await api<ChatRoom[]>('chat.rooms');
      setRooms(list);
      if (list.length > 0 && !activeRoomId) {
        setActiveRoomId(list[0].id);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar chat.');
    }
  }, [user, activeRoomId]);

  const loadFullMessages = useCallback(
    async (roomId: string) => {
      if (!user || !roomId) return;
      try {
        const msgs = await api<ChatMessage[]>('chat.getMessages', { room_id: roomId });
        setMessages(msgs);
        lastIdRef.current = msgs[msgs.length - 1]?.id;
        onUnreadRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat pesan.');
      }
    },
    [user, onUnreadRefresh],
  );

  // Initial rooms fetch
  useEffect(() => {
    loadRooms();
  }, [loadRooms]);

  // Load full history when room changes
  useEffect(() => {
    lastIdRef.current = undefined;
    if (activeRoomId) {
      loadFullMessages(activeRoomId);
    }
  }, [activeRoomId, loadFullMessages]);

  // 5-second incremental polling using afterId ONLY when tab is active (Blueprint 3.3 & 11)
  useEffect(() => {
    if (!user || !activeRoomId) return;

    const interval = window.setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const newMsgs = await api<ChatMessage[]>('chat.getMessages', {
          room_id: activeRoomId,
          afterId: lastIdRef.current,
        });
        if (newMsgs.length > 0) {
          setMessages((prev) => {
            const existingIds = new Set(prev.map((m) => m.id));
            const unique = newMsgs.filter((m) => !existingIds.has(m.id));
            return unique.length > 0 ? [...prev, ...unique] : prev;
          });
          lastIdRef.current = newMsgs[newMsgs.length - 1].id;
          onUnreadRefresh();
        }
      } catch {
        // silent polling fallback
      }
    }, 5000);

    return () => window.clearInterval(interval);
  }, [user, activeRoomId, onUnreadRefresh]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim() || !activeRoomId) return;
    setSending(true);
    setError('');
    try {
      const sent = await api<ChatMessage>('chat.send', {
        room_id: activeRoomId,
        message: draft.trim(),
      });
      setDraft('');
      setMessages((prev) => {
        if (prev.some((m) => m.id === sent.id)) return prev;
        return [...prev, sent];
      });
      lastIdRef.current = sent.id;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  if (!user) {
    return (
      <main className="mx-auto max-w-4xl px-4 py-14 sm:px-6">
        <div className="rounded-3xl border border-indigo-300/25 bg-gradient-to-br from-[#23215C] via-[#1B2256] to-[#121740] p-10 text-center shadow-xl">
          <h1 className="font-display text-2xl font-bold text-white">Chat Penjual — Pelanggan</h1>
          <p className="mt-2 text-sm text-slate-200">
            Masuk ke akun Anda untuk mengirim pesan langsung kepada pengelola toko Kletak-Kletik Snack.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={onRequireAuth}
              className="rounded-xl bg-white px-5 py-2.5 text-sm font-semibold text-[#131942] hover:bg-sky-50 cursor-pointer"
            >
              Masuk untuk Chat
            </button>
            {settings?.whatsapp_number && (
              <a
                href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack!')}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-[#064E3B]/70 px-5 py-2.5 text-sm font-semibold text-emerald-100 hover:bg-[#065F46]"
              >
                <MessageCircle className="h-4 w-4 text-[#34D399]" />
                WhatsApp Langsung
              </a>
            )}
          </div>
        </div>
      </main>
    );
  }

  const isSellerTeam = user.role !== 'PELANGGAN';

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-indigo-300/25 bg-gradient-to-r from-[#4C3592] via-[#342F82] to-[#1D3B8B] p-5 text-white shadow-xl sm:p-6">
        <div>
          <p className="text-xs font-semibold text-[#34D399]">Layanan Pelanggan Langsung</p>
          <h1 className="mt-0.5 font-display text-2xl font-bold text-white">Chat Penjual & Pelanggan</h1>
          <p className="mt-1 text-sm text-slate-200">
            Pesan diperbarui otomatis setiap 5 detik selama halaman aktif.
          </p>
        </div>
        {settings?.whatsapp_number && (
          <a
            href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack, saya ingin bertanya tentang pesanan.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#065F46] hover:bg-emerald-50"
          >
            <MessageCircle className="h-4 w-4 text-[#059669]" />
            Lanjut ke WhatsApp
          </a>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-xl border border-pink-300/40 bg-pink-950/70 px-4 py-2.5 text-sm text-pink-100">
          {error}
        </div>
      )}

      <div className="mt-6 rounded-3xl border border-indigo-400/20 bg-[#171E4B]/90 p-4 shadow-xl sm:p-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Room List (for Seller Team) or Store Info Card (for Pelanggan) */}
          <aside className="space-y-4 lg:col-span-4">
            {isSellerTeam && (
              <div className="rounded-2xl border border-indigo-100 bg-white p-4 text-slate-900">
                <h2 className="text-xs font-semibold text-slate-500">Daftar Percakapan Pelanggan</h2>
                <div className="mt-3 space-y-1.5">
                  {rooms.length === 0 ? (
                    <p className="text-xs text-slate-500">Belum ada percakapan.</p>
                  ) : (
                    rooms.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => setActiveRoomId(r.id)}
                        className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                          activeRoomId === r.id
                            ? 'border-[#2563EB] bg-blue-50'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#0F173D]">{r.customer_name}</span>
                          {r.unread_count > 0 && (
                            <span className="font-mono-num text-xs font-bold text-[#DB2777]">
                              {r.unread_count} baru
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-500">{r.last_message_preview}</p>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}

            <div className="rounded-2xl border border-indigo-100 bg-white p-5 text-slate-900">
              <h2 className="font-display text-base font-bold text-[#6D28D9]">Info Toko Cepat</h2>
              <dl className="mt-3 space-y-2 text-xs text-slate-700">
                <div>
                  <dt className="text-slate-500">Jam Operasional</dt>
                  <dd className="font-medium text-[#0F173D]">{settings?.jam_buka}</dd>
                </div>
                <div>
                  <dt className="text-slate-500">Minimum Pemesanan</dt>
                  <dd className="font-mono-num font-semibold text-[#059669]">
                    {formatRupiah(settings?.minimum_order ?? 35000)}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-500">Tarif Ongkos Kirim</dt>
                  <dd className="font-mono-num font-semibold text-[#2563EB]">
                    {formatRupiah(settings?.tarif_ongkir ?? 10000)}
                  </dd>
                </div>
              </dl>
            </div>
          </aside>

          {/* Chat Thread */}
          <section className="flex h-[520px] flex-col overflow-hidden rounded-2xl border border-indigo-100 bg-white text-slate-900 lg:col-span-8">
            <div className="border-b border-indigo-300/20 bg-gradient-to-r from-[#0F173D] via-[#2A236B] to-[#4C1D95] px-5 py-3.5 text-white">
              <h2 className="text-sm font-bold text-white">
                {isSellerTeam
                  ? rooms.find((r) => r.id === activeRoomId)?.customer_name || 'Pilih Percakapan'
                  : 'Admin Kletak-Kletik Snack'}
              </h2>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto bg-[#EFF3FF] p-5">
              {messages.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">
                  Belum ada pesan. Mulailah percakapan di bawah.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.sender_id === user.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm shadow-2xs ${
                          isMine
                            ? 'bg-gradient-to-r from-[#2563EB] to-[#6D28D9] text-white'
                            : 'border border-pink-200/80 bg-white text-slate-900'
                        }`}
                      >
                        <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                      </div>
                      <span className="mt-1 text-[11px] text-slate-500">
                        {msg.sender_name} · {formatDateTime(msg.created_at)}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={bottomRef} />
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2.5 border-t border-slate-200 bg-white p-4">
              <input
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Tulis pesan Anda..."
                aria-label="Tulis pesan chat"
                disabled={!activeRoomId || sending}
                className="flex-1 rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-[#2563EB] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!draft.trim() || !activeRoomId || sending}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#1D4ED8] disabled:bg-slate-200 disabled:text-slate-500 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Send className="h-4 w-4" />
                Kirim
              </button>
            </form>
          </section>
        </div>
      </div>
    </main>
  );
};
