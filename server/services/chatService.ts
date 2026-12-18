import crypto from 'node:crypto';
import { DataTidakDitemukanError, TidakBerhakError } from '../core/exceptions';
import { sanitizeText } from '../core/security';
import { DataRepository } from '../repository/repository';
import { ChatMessage, ChatRoom, PublicUser } from '../types/domain';

export interface ChatRoomView extends ChatRoom {
  unread_count: number;
  last_message_preview: string;
}

export class ChatService {
  constructor(private readonly repo: DataRepository) {}

  private isSellerTeam(user: PublicUser): boolean {
    return user.role === 'ADMIN' || user.role === 'STAFF_GUDANG' || user.role === 'OWNER';
  }

  public async rooms(actor: PublicUser): Promise<ChatRoomView[]> {
    const db = this.repo.read();

    // Ensure a customer always has a dedicated room with the seller
    if (!this.isSellerTeam(actor)) {
      const existing = db.chatRooms.find((r) => r.customer_id === actor.id);
      if (!existing) {
        await this.repo.withLock((lockedDb) => {
          const recheck = lockedDb.chatRooms.find((r) => r.customer_id === actor.id);
          if (!recheck) {
            const now = new Date().toISOString();
            const room: ChatRoom = {
              id: `room-${crypto.randomUUID().slice(0, 8)}`,
              customer_id: actor.id,
              customer_name: actor.nama_lengkap,
              seller_id: 'seller-umkm',
              last_message_at: now,
            };
            lockedDb.chatRooms.unshift(room);
            lockedDb.chatMessages.push({
              id: `msg-${crypto.randomUUID().slice(0, 8)}`,
              room_id: room.id,
              sender_id: 'seller-umkm',
              sender_name: 'Admin Kletak-Kletik',
              sender_role: 'ADMIN',
              message: `Halo ${actor.nama_lengkap}! Ada yang bisa kami bantu terkait pesanan snack atau stok produk?`,
              is_read: false,
              created_at: now,
            });
          }
        });
      }
    }

    const latestDb = this.repo.read();
    const visibleRooms = this.isSellerTeam(actor)
      ? latestDb.chatRooms
      : latestDb.chatRooms.filter((r) => r.customer_id === actor.id);

    return [...visibleRooms]
      .sort((a, b) => b.last_message_at.localeCompare(a.last_message_at))
      .map((room) => {
        const roomMsgs = latestDb.chatMessages.filter((m) => m.room_id === room.id);
        const lastMsg = roomMsgs[roomMsgs.length - 1];
        const unread = roomMsgs.filter((m) => {
          if (m.is_read) return false;
          if (this.isSellerTeam(actor)) return m.sender_role === 'PELANGGAN';
          return m.sender_role !== 'PELANGGAN';
        }).length;

        return {
          ...room,
          unread_count: unread,
          last_message_preview: lastMsg ? lastMsg.message : '',
        };
      });
  }

  public async getMessages(
    actor: PublicUser,
    input: { room_id: string; afterId?: string },
  ): Promise<ChatMessage[]> {
    const db = this.repo.read();
    const room = db.chatRooms.find((r) => r.id === input.room_id);
    if (!room) {
      throw new DataTidakDitemukanError('Chat room tidak ditemukan.');
    }
    if (!this.isSellerTeam(actor) && room.customer_id !== actor.id) {
      throw new TidakBerhakError('Anda tidak berhak membaca percakapan ini.');
    }

    // Mark incoming messages as read
    await this.repo.withLock((lockedDb) => {
      for (const m of lockedDb.chatMessages) {
        if (m.room_id !== room.id || m.is_read) continue;
        if (this.isSellerTeam(actor) && m.sender_role === 'PELANGGAN') {
          m.is_read = true;
        } else if (!this.isSellerTeam(actor) && m.sender_role !== 'PELANGGAN') {
          m.is_read = true;
        }
      }
    });

    const allRoomMsgs = this.repo
      .read()
      .chatMessages.filter((m) => m.room_id === room.id)
      .sort((a, b) => a.created_at.localeCompare(b.created_at));

    if (input.afterId) {
      const idx = allRoomMsgs.findIndex((m) => m.id === input.afterId);
      if (idx !== -1) {
        return allRoomMsgs.slice(idx + 1);
      }
    }

    return allRoomMsgs;
  }

  public async send(
    actor: PublicUser,
    input: { room_id: string; message: string },
  ): Promise<ChatMessage> {
    const messageText = sanitizeText(input.message, 'Pesan chat', 1000, true);

    return this.repo.withLock((db) => {
      const room = db.chatRooms.find((r) => r.id === input.room_id);
      if (!room) {
        throw new DataTidakDitemukanError('Chat room tidak ditemukan.');
      }
      if (!this.isSellerTeam(actor) && room.customer_id !== actor.id) {
        throw new TidakBerhakError('Anda tidak berhak mengirim pesan ke room ini.');
      }

      const now = new Date().toISOString();
      const msg: ChatMessage = {
        id: `msg-${crypto.randomUUID().slice(0, 8)}`,
        room_id: room.id,
        sender_id: actor.id,
        sender_name: actor.nama_lengkap,
        sender_role: actor.role,
        message: messageText,
        is_read: false,
        created_at: now,
      };
      db.chatMessages.push(msg);
      room.last_message_at = now;
      return msg;
    });
  }

  public unreadCount(actor: PublicUser): { unread: number } {
    const db = this.repo.read();
    if (this.isSellerTeam(actor)) {
      const unread = db.chatMessages.filter(
        (m) => !m.is_read && m.sender_role === 'PELANGGAN',
      ).length;
      return { unread };
    }
    const myRooms = new Set(db.chatRooms.filter((r) => r.customer_id === actor.id).map((r) => r.id));
    const unread = db.chatMessages.filter(
      (m) => myRooms.has(m.room_id) && !m.is_read && m.sender_role !== 'PELANGGAN',
    ).length;
    return { unread };
  }
}
