# Diagram UML Sistem Kletak-Kletik Snack (Blueprint Bagian 8)

## 1. State Diagram — Status Pesanan
```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> DIKONFIRMASI : Admin verifikasi bayar / COD
    PENDING --> DIBATALKAN : Pelanggan / Admin batal
    PENDING --> EXPIRED : Trigger lewat batas waktu
    DIKONFIRMASI --> DISIAPKAN : Staff Gudang
    DIKONFIRMASI --> DIBATALKAN : Admin batal (stok kembali + jurnal pembalik)
    DISIAPKAN --> DIKEMAS : Staff Gudang
    DIKEMAS --> SIAP_DIANTAR : Metode DIANTAR
    DIKEMAS --> SIAP_DIAMBIL : Metode DIAMBIL
    SIAP_DIANTAR --> SELESAI
    SIAP_DIAMBIL --> SELESAI
```

## 2. State Diagram — Status Pembayaran
```mermaid
stateDiagram-v2
    [*] --> UNPAID
    UNPAID --> MENUNGGU_VERIFIKASI : Pelanggan upload bukti (JPG/PNG)
    UNPAID --> PAID : COD saat pesanan selesai
    UNPAID --> EXPIRED : Pesanan expired/batal
    MENUNGGU_VERIFIKASI --> PAID : Admin verifikasi
    MENUNGGU_VERIFIKASI --> DITOLAK : Admin tolak bukti
    DITOLAK --> MENUNGGU_VERIFIKASI : Pelanggan upload ulang
```

## 3. Sequence Diagram — Verifikasi Pembayaran & EventBus Akuntansi
```mermaid
sequenceDiagram
    actor Admin
    participant Router as API Router
    participant Pay as PaymentService
    participant Inv as InventoryService
    participant Bus as EventBus
    participant Acc as AccountingService

    Admin->>Router: POST /api/action (payments.verify)
    Router->>Pay: verify(actor, order_id)
    Pay->>Inv: deductForOrderInDb(order, items)
    Pay-->>Bus: publish("OrderConfirmed", order, items, payment)
    Bus->>Acc: recordOrderConfirmedInDb()
    Acc-->>Acc: Jurnal Penjualan + Jurnal HPP (Debit == Kredit)
    Pay-->>Admin: { ok: true, order: DIKONFIRMASI }
```
