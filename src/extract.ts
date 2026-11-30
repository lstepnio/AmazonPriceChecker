import type { Product } from './types';

// Must be self-contained: Chrome serializes this function into the active tab.
export function extractProduct(): Product {
 const text=(selector:string)=>document.querySelector(selector)?.textContent?.replace(/\s+/g,' ').trim()??'';
 const visible=(el:Element)=>!!(el as HTMLElement).getClientRects().length && getComputedStyle(el).visibility!=='hidden';
 const firstVisible=(selector:string)=>[...document.querySelectorAll(selector)].find(visible);
 const value=(selector:string)=>firstVisible(selector)?.textContent?.replace(/\s+/g,' ').trim()??'';
 const asin=(document.querySelector('#ASIN') as HTMLInputElement|null)?.value || location.pathname.match(/\/(?:dp|gp\/product)\/([A-Z0-9]{10})/i)?.[1]||'';
 const title=text('#productTitle');
 if(!/^[A-Z0-9]{10}$/i.test(asin)||!title)throw new Error('Cannot identify the selected product. Open a standard Amazon product page and try again.');
 const attrRows=[...document.querySelectorAll('#prodDetails tr, #productDetails_techSpec_section_1 tr, #productDetails_detailBullets_sections1 tr, #productOverview_feature_div tr')];
 const field=(labels:RegExp)=>{for(const row of attrRows){const cells=row.querySelectorAll('th,td');if(cells.length>=2&&labels.test(cells[0].textContent?.trim()??''))return cells[1].textContent?.replace(/[\u200e\u200f]/g,'').trim()??'';}return '';};
 const attributes=[...document.querySelectorAll('[id^="variation_"]')].filter(visible).map(el=>el.querySelector('.selection')?.textContent?.trim() || (el.querySelector('select') as HTMLSelectElement|null)?.selectedOptions[0]?.textContent?.trim() || '').filter(Boolean);
 for (const row of document.querySelectorAll('[id^="inline-twister-row-"]')) {
   if (!visible(row)) continue;
   const header = row.querySelector('[id^="inline-twister-expander-header-"]');
   const selected = header?.getAttribute('aria-label')?.match(/^Selected .+? is (.+?)\. Tap to/i)?.[1];
   if (selected) attributes.push(selected.trim());
 }
 const priceText=value('#corePriceDisplay_desktop_feature_div .a-price:not(.a-text-price) .a-offscreen, #corePrice_feature_div .a-price:not(.a-text-price) .a-offscreen, #apex_desktop .priceToPay .a-offscreen, #priceblock_ourprice, #priceblock_dealprice');
 const prices=[...priceText.matchAll(/\$\s*(\d[\d,]*\.\d{2})/g)];
 const price=prices.length===1?Math.round(Number(prices[0][1].replace(/,/g,''))*100):null;
 const quantity=(document.querySelector('#quantity') as HTMLSelectElement|null)?.value;
 if(quantity&&quantity!=='1')throw new Error('Select quantity 1 before comparing. Cart-wide shipping is not supported.');
 const selectedRestricted=document.querySelector('#snsAccordionRow input:checked, #snsAccordionRow [aria-checked="true"], #usedAccordionRow input:checked, #usedAccordionRow [aria-checked="true"]');
 if(selectedRestricted||/\b(renewed|refurbished|pre-owned)\b/i.test(title))throw new Error('Only new, one-time purchases are supported. Select the one-time purchase option first.');
 return {asin,title,brand:field(/^brand(?: name)?$/i)||text('#bylineInfo').match(/^Visit the (.+?) Store$/i)?.[1]||'',model:field(/^(item model number|model number|manufacturer part number|model name)$/i),gtin:field(/^(UPC|EAN|GTIN)$/i),attributes:[...new Set(attributes)],price};
}
