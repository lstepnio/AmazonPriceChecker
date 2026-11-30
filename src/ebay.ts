import type { Comparison, EbayQuote, Offer } from './types';
import { cents, FRESH_FOR_MS, httpsUrl, isZip } from './core';

// A variant parameter can change the specific item being quoted.
export function ebayListing(value: unknown): string | null {
  const url = httpsUrl(value);
  if (!url || !['ebay.com', 'www.ebay.com'].includes(url.hostname)) return null;
  const id = url.pathname.match(/^\/itm\/(?:[^/]+\/)?(\d+)\/?$/)?.[1];
  if (!id) return null;
  const variant = url.searchParams.get('var');
  return id + (variant ? ':' + variant : '');
}

// Chrome injects this function in the selected eBay tab after the user's click.
export function readEbayPage() {
  const heading = document.querySelector('h1')?.textContent?.trim() ?? '';
  const quantity = document.querySelector<HTMLInputElement>('input[name="quantity"], #qtyTextBox')?.value ?? '1';
  const panel = [...document.querySelectorAll<HTMLElement>('[role="dialog"], dialog')]
    .find(element => element.getClientRects().length && /zip code/i.test(element.innerText));
  const zip = panel ? [...panel.querySelectorAll('input')].find(input => /^\d{5}$/.test(input.value))?.value : undefined;

  let price: number | null = null;
  for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const data = JSON.parse(script.textContent ?? '');
      const products = [data, ...(data?.['@graph'] ?? [])];
      const product = products.find(entry => entry?.['@type'] === 'Product' &&
        typeof entry.name === 'string' &&
        entry.name.replace(/\W/g, '').toLowerCase() === heading.replace(/\W/g, '').toLowerCase());
      if (product?.offers?.priceCurrency === 'USD' && /^[0-9]+(?:\.[0-9]{1,2})?$/.test(String(product.offers.price))) {
        price = Number(product.offers.price);
        break;
      }
    } catch { /* Ignore a malformed metadata block. */ }
  }
  // Use the visible one-time price when it differs from structured metadata.
  const shownPrice = document.querySelector('.x-price-primary > span, .x-price-primary .ux-textspans')
    ?.textContent?.trim().match(/^(?:US\s*)?\$([0-9,]+\.[0-9]{2})$/);
  if (shownPrice) price = Number(shownPrice[1].replace(/,/g, ''));
  return { url: location.href, title: heading, quantity, price, zip, shippingText: panel?.innerText.slice(0, 5000) ?? '' };
}

export function ebayShipping(page: ReturnType<typeof readEbayPage>, zip: string): number | null {
  if (!isZip(zip) || page.zip !== zip || page.quantity !== '1') return null;
  const text = page.shippingText.replace(/\s+/g, ' ');
  const quote = text.match(new RegExp(
    '\\bto ' + zip + '\\s+Shipping:\\s*(Free shipping|(?:US\\s*)?\\$[0-9,]+\\.[0-9]{2})' +
    '(?!\\s+(?:on|with|for|if|when|over|or)\\b)(?=\\s|$)', 'i',
  ));
  if (!quote) return null;
  return /^free/i.test(quote[1]) ? 0 : cents(Number(quote[1].replace(/[^0-9.]/g, '')));
}


export function ebayOfferKey({ product, zip }: Pick<Comparison, 'product' | 'zip'>): string {
  return 'ebay-offer:' + JSON.stringify([product.sourceId ?? product.asin, product.attributes, zip]);
}

export function withVerifiedEbayOffer(comparison: Comparison, saved?: EbayQuote, now = Date.now()) {
  if (!saved?.offer || saved.scope !== ebayOfferKey(comparison) || saved.zip !== comparison.zip ||
      now - saved.checkedAt >= FRESH_FOR_MS) return comparison.offers;
  const matching = comparison.offers.find(offer => ebayListing(offer.url) === saved.listing);
  // A new price needs its own shipping check.
  if (matching && matching.price !== saved.price) return comparison.offers;
  const verified: Offer = { ...(matching ?? saved.offer), shipping: saved.shipping };
  return [verified, ...comparison.offers.filter(offer => ebayListing(offer.url) !== saved.listing)];
}
