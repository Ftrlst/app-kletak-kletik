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
      <main className="mx-auto max-w-4xl px-4 py-14 text-center sm:px-6">
        <h1 className="font-display text-2xl font-bold text-stone-900">Chat Penjual — Pelanggan</h1>
        <p className="mt-2 text-sm text-stone-600">
          Masuk ke akun Anda untuk mengirim pesan langsung kepada pengelola toko Kletak-Kletik Snack.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRequireAuth}
            className="rounded-lg bg-[#166534] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] cursor-pointer"
          >
            Masuk untuk Chat
          </button>
          {settings?.whatsapp_number && (
            <a
              href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack!')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-5 py-2.5 text-sm font-semibold text-stone-800 hover:bg-stone-100"
            >
              <MessageCircle className="h-4 w-4 text-[#166534]" />
              WhatsApp Langsung
            </a>
          )}
        </div>
      </main>
    );
  }

  const isSellerTeam = user.role !== 'PELANGGAN';

  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">Chat Penjual & Pelanggan</h1>
          <p className="mt-1 text-sm text-stone-600">
            Pesan diperbarui otomatis setiap 5 detik selama halaman aktif.
          </p>
        </div>
        {settings?.whatsapp_number && (
          <a
            href={`https://wa.me/${settings.whatsapp_number}?text=${encodeURIComponent('Halo Admin Kletak-Kletik Snack, saya ingin bertanya tentang pesanan.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-100"
          >
            <MessageCircle className="h-4 w-4 text-[#166534]" />
            Lanjut ke WhatsApp
          </a>
        )}
      </div>

      {error && (
        <div role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-800">
          {error}
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Room List (for Seller Team) or Store Info Card (for Pelanggan) */}
        <aside className="lg:col-span-4 space-y-4">
          {isSellerTeam && (
            <div className="rounded-xl border border-stone-200 bg-white p-4">
              <h2 className="text-xs font-semibold text-stone-500">Daftar Percakapan Pelanggan</h2>
              <div className="mt-3 space-y-1.5">
                {rooms.length === 0 ? (
                  <p className="text-xs text-stone-500">Belum ada percakapan.</p>
                ) : (
                  rooms.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setActiveRoomId(r.id)}
                      className={`w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                        activeRoomId === r.id
                          ? 'border-[#166534] bg-emerald-50'
                          : 'border-stone-200 bg-white hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-semibold text-stone-900">{r.customer_name}</span>
                        {r.unread_count > 0 && (
                          <span className="font-mono-num text-xs font-bold text-[#166534]">
                            {r.unread_count} baru
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-xs text-stone-500">{r.last_message_preview}</p>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-stone-200 bg-white p-5">
            <h2 className="font-display text-base font-bold text-stone-900">Info Toko Cepat</h2>
            <dl className="mt-3 space-y-2 text-xs text-stone-600">
              <div>
                <dt className="text-stone-400">Jam Operasional</dt>
                <dd className="font-medium text-stone-900">{settings?.jam_buka}</dd>
              </div>
              <div>
                <dt className="text-stone-400">Minimum Pemesanan</dt>
                <dd className="font-mono-num font-medium text-stone-900">
                  {formatRupiah(settings?.minimum_order ?? 35000)}
                </dd>
              </div>
              <div>
                <dt className="text-stone-400">Tarif Ongkos Kirim</dt>
                <dd className="font-mono-num font-medium text-stone-900">
                  {formatRupiah(settings?.tarif_ongkir ?? 10000)}
                </dd>
              </div>
            </dl>
          </div>
        </aside>

        {/* Chat Thread */}
        <section className="flex h-[520px] flex-col rounded-xl border border-stone-200 bg-white lg:col-span-8">
          <div className="border-b border-stone-200 px-5 py-3.5">
            <h2 className="text-sm font-bold text-stone-900">
              {isSellerTeam
                ? rooms.find((r) => r.id === activeRoomId)?.customer_name || 'Pilih Percakapan'
                : 'Admin Kletak-Kletik Snack'}
            </h2>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <p className="py-12 text-center text-sm text-stone-500">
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
                      className={`max-w-[80%] rounded-xl px-4 py-2.5 text-sm ${
                        isMine
                          ? 'bg-[#166534] text-white'
                          : 'border border-stone-200 bg-stone-50 text-stone-900'
                      }`}
                    >
                      <p className="whitespace-pre-wrap break-words">{msg.message}</p>
                    </div>
                    <span className="mt-1 text-[11px] text-stone-400">
                      {msg.sender_name} · {formatDateTime(msg.created_at)}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="flex items-center gap-2.5 border-t border-stone-200 p-4">
            <input
              type="text"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Tulis pesan Anda..."
              aria-label="Tulis pesan chat"
              disabled={!activeRoomId || sending}
              className="flex-1 rounded-lg border border-stone-300 px-3.5 py-2.5 text-sm focus:border-[#166534] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!draft.trim() || !activeRoomId || sending}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:bg-stone-300 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="h-4 w-4" />
              Kirim
            </button>
          </form>
        </section>
      </div>
    </main>
  );
};
