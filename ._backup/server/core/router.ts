import { DataTidakDitemukanError, ValidasiError } from './exceptions';
import { EventBus } from './eventBus';
import { DataRepository } from '../repository/repository';
import { AccountingService } from '../services/accountingService';
import { AuditService } from '../services/auditService';
import { AuthService } from '../services/authService';
import { ChatService } from '../services/chatService';
import { InventoryService } from '../services/inventoryService';
import { OrderService } from '../services/orderService';
import { PaymentService } from '../services/paymentService';
import { ProductService } from '../services/productService';
import { ReportService } from '../services/reportService';
import { SettingsService } from '../services/settingsService';
import { OrderStatus, StockMovementType } from '../types/domain';

export interface ApiRequestEnvelope {
  action: string;
  token?: string | null;
  data?: Record<string, unknown>;
}

export class AppContainer {
  public readonly eventBus = new EventBus();
  public readonly authService: AuthService;
  public readonly productService: ProductService;
  public readonly inventoryService: InventoryService;
  public readonly orderService: OrderService;
  public readonly paymentService: PaymentService;
  public readonly chatService: ChatService;
  public readonly accountingService: AccountingService;
  public readonly reportService: ReportService;
  public readonly auditService: AuditService;
  public readonly settingsService: SettingsService;

  constructor(public readonly repo: DataRepository) {
    this.authService = new AuthService(repo);
    this.productService = new ProductService(repo);
    this.inventoryService = new InventoryService(repo, this.eventBus);
    this.accountingService = new AccountingService(repo, this.eventBus);
    this.orderService = new OrderService(repo, this.inventoryService, this.eventBus);
    this.paymentService = new PaymentService(repo, this.inventoryService, this.eventBus);
    this.chatService = new ChatService(repo);
    this.reportService = new ReportService(repo);
    this.auditService = new AuditService(repo);
    this.settingsService = new SettingsService(repo);
  }

  public async dispatch(req: ApiRequestEnvelope): Promise<unknown> {
    if (!req || typeof req.action !== 'string' || !req.action.trim()) {
      throw new ValidasiError('Parameter action wajib disertakan.');
    }

    const action = req.action.trim();
    const data = (req.data || {}) as Record<string, any>;
    const token = req.token || null;

    // Public endpoints
    switch (action) {
      case 'auth.claimStatus':
        return this.authService.getClaimStatus();
      case 'auth.setupManagers':
        return this.authService.setupManagers({
          password: data.password,
          adminPassword: data.adminPassword,
          staffPassword: data.staffPassword,
          ownerPassword: data.ownerPassword,
          passcode: data.passcode,
          loginAs: data.loginAs,
        });
      case 'auth.claimAccess':
        return this.authService.claimStaffAccess({
          nama_lengkap: data.nama_lengkap,
          email: data.email,
          password: data.password,
          passcode: data.passcode,
        });
      case 'auth.register':
        return this.authService.register({
          nama_lengkap: data.nama_lengkap,
          email: data.email,
          phone: data.phone,
          password: data.password,
        });
      case 'auth.loginCustomer':
      case 'auth.login':
        return this.authService.loginCustomer({
          email: data.email,
          password: data.password,
        });
      case 'auth.loginManager':
        return this.authService.loginManager({
          username: data.username,
          password: data.password,
        });
      case 'auth.logout':
        return this.authService.logout(token);
      case 'settings.public':
        return this.settingsService.getPublic();
      case 'products.list':
        return this.productService.list({
          kategori: data.kategori,
          search: data.search,
          includeInactive: Boolean(data.includeInactive),
        });
      case 'products.get':
        return this.productService.get(String(data.id || ''));
    }

    // Authenticated endpoints
    const actor = this.authService.authenticate(token);

    switch (action) {
      case 'users.me':
        return actor;
      case 'users.updateMe':
        return this.authService.updateMe(actor, {
          nama_lengkap: data.nama_lengkap,
          phone: data.phone,
        });

      case 'products.create':
        return this.productService.create(actor, {
          nama_produk: data.nama_produk,
          kategori: data.kategori,
          harga: data.harga,
          hpp: data.hpp,
          stok: data.stok,
          stok_minimum: data.stok_minimum,
          foto_url: data.foto_url,
          deskripsi: data.deskripsi,
          berat_gram: data.berat_gram,
        });
      case 'products.update':
        return this.productService.update(actor, String(data.id || ''), data);
      case 'products.deactivate':
        return this.productService.deactivate(actor, String(data.id || ''));

      case 'inventory.movements':
        return this.inventoryService.movements(actor, data.product_id);
      case 'inventory.lowStock':
        return this.inventoryService.lowStock(actor);
      case 'inventory.addMovement':
        return this.inventoryService.addMovement(actor, {
          product_id: String(data.product_id || ''),
          tipe: data.tipe as StockMovementType,
          quantity: Number(data.quantity),
          keterangan: String(data.keterangan || ''),
        });

      case 'orders.create':
        return this.orderService.create(actor, {
          items: data.items,
          pengambilan: data.pengambilan,
          alamat_kirim: data.alamat_kirim,
          lokasi_toko: data.lokasi_toko,
          tanggal_pesanan: data.tanggal_pesanan,
          metode_pembayaran: data.metode_pembayaran,
          kode_kupon: data.kode_kupon,
          catatan: data.catatan,
        });
      case 'orders.list':
        return this.orderService.list(actor);
      case 'orders.get':
        return this.orderService.get(actor, String(data.id || ''));
      case 'orders.tracking':
        return this.orderService.tracking(actor, String(data.id || ''));
      case 'orders.updateStatus':
        return this.orderService.updateStatus(
          actor,
          String(data.id || ''),
          data.status as OrderStatus,
          data.note,
        );
      case 'orders.cancel':
        return this.orderService.cancel(actor, String(data.id || ''), data.reason);

      case 'payments.uploadProof':
        return this.paymentService.uploadProof(actor, {
          order_id: String(data.order_id || ''),
          bukti_url: data.bukti_url,
        });
      case 'payments.verify':
        return this.paymentService.verify(actor, {
          order_id: String(data.order_id || ''),
          catatan: data.catatan,
        });
      case 'payments.reject':
        return this.paymentService.reject(actor, {
          order_id: String(data.order_id || ''),
          alasan: data.alasan,
        });

      case 'chat.rooms':
        return this.chatService.rooms(actor);
      case 'chat.getMessages':
        return this.chatService.getMessages(actor, {
          room_id: String(data.room_id || ''),
          afterId: data.afterId,
        });
      case 'chat.send':
        return this.chatService.send(actor, {
          room_id: String(data.room_id || ''),
          message: data.message,
        });
      case 'chat.unreadCount':
        return this.chatService.unreadCount(actor);

      case 'accounting.coa':
        return this.accountingService.coa(actor);
      case 'accounting.journals':
        return this.accountingService.journals(actor);
      case 'accounting.createJournal':
        return this.accountingService.createManualJournal(actor, {
          tanggal: data.tanggal,
          deskripsi: data.deskripsi,
          lines: data.lines,
        });
      case 'accounting.ledger':
        return this.accountingService.ledger(actor, String(data.account_code || '1101'));
      case 'accounting.trialBalance':
        return this.accountingService.trialBalance(actor);

      case 'reports.incomeStatement':
        return this.reportService.incomeStatement(actor, { from: data.from, to: data.to });
      case 'reports.equityStatement':
        return this.reportService.equityStatement(actor, { from: data.from, to: data.to });
      case 'reports.balanceSheet':
        return this.reportService.balanceSheet(actor, { asOf: data.asOf });
      case 'reports.cashFlow':
        return this.reportService.cashFlow(actor, { from: data.from, to: data.to });
      case 'reports.sales':
        return this.reportService.salesReport(actor, { from: data.from, to: data.to });

      case 'audit.list':
        return this.auditService.list(actor, data.entity);

      case 'settings.update':
        return this.settingsService.update(actor, data);

      case 'triggers.runDaily': {
        this.authService.requireRole(actor, ['ADMIN', 'STAFF_GUDANG', 'OWNER']);
        const expiredCount = await this.orderService.expireOverduePending();
        const lowStockProducts = this.inventoryService.lowStock(actor);
        return {
          expired_orders_count: expiredCount,
          low_stock_count: lowStockProducts.length,
          low_stock_products: lowStockProducts.map((p) => ({
            id: p.id,
            nama_produk: p.nama_produk,
            stok: p.stok,
            stok_minimum: p.stok_minimum,
          })),
          executed_at: new Date().toISOString(),
        };
      }

      default:
        throw new DataTidakDitemukanError(`Action "${action}" tidak dikenali.`);
    }
  }
}
