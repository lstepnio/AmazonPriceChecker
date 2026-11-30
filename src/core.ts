import type { Product } from './types';

export const FRESH_FOR_MS = 15 * 60_000;

export function httpsUrl(value: unknown): URL | null {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

export function amazonProductUrl(value: unknown): boolean {
  const url = httpsUrl(value);
  return !!url && ['amazon.com', 'www.amazon.com', 'smile.amazon.com'].includes(url.hostname)
    && /\/(?:dp|gp\/product)\/[A-Z0-9]{10}(?:\/|$)/i.test(url.pathname);
}

export function cents(value: unknown): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) return null;
  const amount = Math.round(value * 100);
  return Number.isSafeInteger(amount) ? amount : null;
}

const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
export const money = (value: number | null) => value === null ? 'Unknown' : currency.format(value / 100);

export const isZip = (value: unknown): value is string => typeof value === 'string' && /^\d{5}$/.test(value);

export function cacheKey(product: Product, zip: string): string {
  return JSON.stringify([zip, product.retailer?.domain ?? 'amazon.com', product.sourceId ?? product.asin, product.title, product.brand, product.model,
    product.gtin, product.attributes, product.price]);
}
