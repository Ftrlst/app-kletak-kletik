import { CartItem, Product, StoreSettings } from '../types/app';

const CART_KEY = 'kletak_cart_v1';
const CATALOG_CACHE_KEY = 'kletak_catalog_cache_v1';
const SETTINGS_CACHE_KEY = 'kletak_settings_cache_v1';

export function loadCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveCart(items: CartItem[]): void {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota issues
  }
}

export function clearCart(): void {
  try {
    localStorage.removeItem(CART_KEY);
  } catch {
    // ignore
  }
}

export function saveCatalogCache(products: Product[]): void {
  try {
    localStorage.setItem(
      CATALOG_CACHE_KEY,
      JSON.stringify({ updated_at: new Date().toISOString(), products }),
    );
  } catch {
    // ignore
  }
}

export function loadCatalogCache(): { updated_at: string; products: Product[] } | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function saveSettingsCache(settings: StoreSettings): void {
  try {
    localStorage.setItem(SETTINGS_CACHE_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadSettingsCache(): StoreSettings | null {
  try {
    const raw = localStorage.getItem(SETTINGS_CACHE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
