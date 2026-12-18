import { StockStatus } from '../types/domain';

export function getStockStatus(stok: number, stokMinimum: number): StockStatus {
  if (stok <= 0) return 'HABIS';
  if (stok <= stokMinimum) return 'STOK_MINIMUM';
  return 'TERSEDIA';
}
