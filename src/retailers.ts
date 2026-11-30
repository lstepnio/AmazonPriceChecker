import { amazonProductUrl, httpsUrl } from './core';
import type { Product } from './types';

const retailers = [
  ['bestbuy.com', 'Best Buy', /^\/(?:product\/[^/]+|site\/[^/]+\/\d+\.p)(?:\/|$)/],
  ['target.com', 'Target', /^\/p\/.*\/A-\d+\/?$/i],
  ['walmart.com', 'Walmart', /^\/ip\/.*\d+\/?$/],
  ['costco.com', 'Costco', /(?:\.product\.\d+\.html|^\/p\/.*\/\d+\/?)$/],
  ['homedepot.com', 'Home Depot', /^\/p\/.*\d+\/?$/],
  ['lowes.com', 'Lowe’s', /^\/pd\/.*\d+\/?$/],
  ['newegg.com', 'Newegg', /\/p\/[A-Z\d-]+\/?$/i],
  ['ebay.com', 'eBay', /^\/itm\/(?:[^/]+\/)?\d+\/?$/],
  ['dell.com', 'Dell', /\/(?:apd|spd)\//],
  ['tractorsupply.com', 'Tractor Supply', /^\/tsc\/product\/[^/]+/],
] as const;

export function retailerFor(value: unknown) {
  const url = httpsUrl(value);
  if (!url) return null;
  if (amazonProductUrl(value)) return {domain:'amazon.com',name:'Amazon'};
  const found = retailers.find(([domain,,path]) =>
    (url.hostname===domain || url.hostname==='www.'+domain || url.hostname==='m.'+domain) && path.test(url.pathname));
  return found ? {domain:found[0],name:found[1]} : null;
}

// Self-contained for Chrome's executeScript. Read listing data, not recommendations or cart content.
export function extractRetailProduct(): Product {
  type RecordData = Record<string, unknown>;
  const object = (value: unknown) => value && typeof value==='object' && !Array.isArray(value) ? value as RecordData : {};
  const list = (value: unknown): unknown[] => Array.isArray(value) ? value : value == null ? [] : [value];
  const text = (value: unknown) => typeof value==='string' ? value.replace(/\s+/g,' ').trim() : '';
  const normalize = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
  const visible = (element: Element) =>
    element.getClientRects().length > 0 && getComputedStyle(element).visibility !== 'hidden';
  const cents = (value: string) => {
    const amount = value.match(/^\$?\s*(\d+(?:,\d{3})*(?:\.\d{1,2})?)$/)?.[1];
    const price = amount ? Math.round(Number(amount.replace(/,/g, '')) * 100) : null;
    return Number.isSafeInteger(price) ? price : null;
  };
  const kind = (node:RecordData, name:string) => list(node['@type']).some(type=>text(type).split('/').pop()===name);
  const urlKey = (value: unknown) => {
    if (!text(value)) return '';
    try { const url = new URL(text(value),location.href); return url.origin + url.pathname.replace(/\/$/,'') + url.search; }
    catch { return ''; }
  };
  const headingText = [...new Set([...document.querySelectorAll('h1')].filter(visible)
    .map(el=>text(el.textContent)).filter(Boolean))];
  const headings = headingText.map(normalize);
  const rows:RecordData[] = [];
  for (const script of [...document.querySelectorAll('script[type="application/ld+json"]')].slice(0,25)) {
    const body=script.textContent ?? '';
    if (body.length>500_000) continue;
    try {
      for (const node of list(JSON.parse(body)).map(object)) {
        rows.push(node,...list(node['@graph']).map(object));
      }
    } catch { /* Other structured blocks may still be usable. */ }
  }
  const products = rows.flatMap(node=>kind(node,'ProductGroup') ? list(node.hasVariant).map(object) : [node])
    .filter(node=>kind(node,'Product') && text(node.name));
  const byUrl = products.filter(node=>urlKey(node.url)===urlKey(location.href));
  const byHeading = products.filter(node=>headings.includes(normalize(text(node.name))));
  const groupVariants = rows.some(node=>kind(node,'ProductGroup') && list(node.hasVariant).length>1);
  const candidates = byUrl.length ? byUrl : groupVariants ? [] : byHeading;
  const host = location.hostname.replace(/^(?:www|m)\./, '');
  if ((host === 'target.com' || host === 'walmart.com') && headingText.length === 1) {
    const title = headingText[0];
    const target = host === 'target.com';
    const url = new URL(location.href);
    const id = target
      ? url.searchParams.get('preselect') || url.pathname.match(/A-(\d+)\/?$/i)?.[1]
      : url.pathname.match(/\/(\d+)\/?$/)?.[1];
    const selected = target ? [] : [...document.querySelectorAll('[role="radio"][aria-checked="true"], input[type="radio"]:checked')]
      .map(el => el.closest('label') || el).filter(visible)
      .map(el => text(el.getAttribute('aria-label')) || text(el.textContent))
      .filter(label => /\$\d/.test(label));
    // These selectors are scoped to the primary item price or the selected buy-box option.
    const priceNodes = [...document.querySelectorAll(target
      ? '[data-test="product-price"]'
      : '[data-testid="price-wrap"] [itemprop="price"], #price [itemprop="price"], [data-testid="price-wrap"] [data-testid="price-display"]')]
      .filter(visible);
    const targetPriceRows = [...document.querySelectorAll('[data-test="price-cdui-row"] [data-test="text-quill-insert-0"]')]
      .filter(visible).map(el => text(el.textContent)).filter(value => /^\$[\d,]+\.\d{2}$/.test(value));
    const priceTexts = priceNodes.length ? priceNodes.map(el => text(el.textContent)) : target ? targetPriceRows : [];
    const selectedPrices = selected.map(label => label.match(/\$\s*[\d,]+\.\d{2}/)?.[0] ?? '');
    const prices = [...new Set((priceTexts.length ? priceTexts : selectedPrices)
      .map(value => cents(value.match(/^(?:Now\s+)?\$\s*[\d,]+\.\d{2}(?=\s|$)/i)?.[0].replace(/^Now\s+/i, '') ?? '')).filter(value => value !== null))];
    if (/\b(refurbished|renewed|pre[- ]owned)\b/i.test([title, ...selected].join(' '))) {
      throw new Error('Select a new item to compare prices.');
    }
    if (id && /^\d+$/.test(id) && prices.length === 1) {
      // Metadata can enrich the displayed variant only when its title matches.
      const matches = products.filter(node => normalize(text(node.name)) === normalize(title));
      const data = matches.length === 1 ? matches[0] : {};
      return {
        asin:'', title:title.slice(0,500), brand:text(object(data.brand).name)||text(data.brand),
        model:text(data.mpn)||text(data.model),
        gtin:['gtin14','gtin13','gtin12','gtin8','gtin','upc'].map(key=>text(data[key])).filter(Boolean).join(' '),
        attributes:selected.map(label=>label.split(/,?\s*(?:Now\s+)?\$/i)[0].trim()).filter(Boolean),
        price:prices[0], sourceId:JSON.stringify([host,id]),
      };
    }
    throw new Error('Could not confirm the current price for the selected variant on this page.');
  }
  if (candidates.length!==1) throw new Error('Could not confirm the product or selected variant on this retailer page.');
  const product=candidates[0];
  const brand=text(object(product.brand).name)||text(product.brand);
  const gtin=['gtin14','gtin13','gtin12','gtin8','gtin','upc'].map(key=>text(product[key])).filter(Boolean).join(' ');
  const offers=list(product.offers).map(object).filter(offer=>kind(offer,'Offer'));
  const offer=offers.length===1 ? offers[0] : undefined;
  const condition=text(offer?.itemCondition);
  if (/usedcondition|refurbishedcondition/i.test(condition)) throw new Error('Select a new item to compare prices.');
  const usd=offer?.priceCurrency==='USD' ? String(offer.price??'') : '';
  const price=/^\d+(?:\.\d{1,2})?$/.test(usd) ? Math.round(Number(usd)*100) : null;
  return {
    asin:'', title:text(product.name).slice(0,500), brand, model:text(product.mpn)||text(product.model)||text(object(product.model).name),
    gtin, attributes:[text(product.color),text(product.size)].filter(Boolean),
    price:Number.isSafeInteger(price) ? price : null,
    sourceId:JSON.stringify([urlKey(location.href), text(product.sku)]),
  };
}
