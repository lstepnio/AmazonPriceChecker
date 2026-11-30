import './style.css';
import { retailerFor } from './retailers';
import { cents, FRESH_FOR_MS, isZip, money } from './core';
import { ebayListing, ebayShipping, readEbayPage, ebayOfferKey, withVerifiedEbayOffer } from './ebay';
import type { Comparison, EbayQuote, Match, Offer } from './types';

const byId = (id: string) => document.getElementById(id)!;
const status = byId('status');
const results = byId('results');
const refresh = byId('refresh') as HTMLButtonElement;
const knownOnly = byId('knownOnly') as HTMLInputElement;
let comparison: Comparison | undefined;
let savedQuote: EbayQuote | undefined;

const labels: Record<Match, string> = {
  exact: 'Same item',
  variant: 'Different variant',
  alternative: 'Similar product',
  uncertain: 'Unconfirmed match',
};

function node(tag: string, text = '', className = '') {
  const element = document.createElement(tag);
  element.textContent = text;
  element.className = className;
  return element;
}

function showProduct(title: string, detail: string) {
  const heading = node('h2', title);
  heading.title = title;
  byId('product').replaceChildren(heading, node('p', detail, 'muted'));
  byId('product').hidden = false;
}

function renderOffers() {
  if (!comparison) return;
  status.hidden = false;
  const offers = withVerifiedEbayOffer(comparison, savedQuote).filter(offer => !knownOnly.checked || offer.knownRetailer);
  byId('retailerFilter').hidden = !withVerifiedEbayOffer(comparison, savedQuote).length;
  status.textContent = comparison.searchError
    ? (offers.length ? 'Showing a saved eBay quote. ' : '') + comparison.searchError
    : !offers.length
    ? knownOnly.checked ? 'No offers from known retailers in this shortlist.' : 'No convincing offers found.'
    : offers.some(offer => offer.match === 'exact') ? '' : 'No exact match found. These are the closest offers.';
  status.hidden = !status.textContent;
  results.replaceChildren();

  for (const offer of offers) {
    const quote = savedQuote;
    const verified = quote && quote.zip === comparison.zip && quote.price === offer.price &&
      Date.now() - quote.checkedAt < FRESH_FOR_MS && quote.listing === ebayListing(offer.url);
    const shipping = verified ? quote.shipping : offer.shipping;
    const total = shipping === null ? null : offer.price + shipping;

    const row = node('details', '', 'offer');
    const summary = node('summary', '', 'offer-summary');
    const merchant = node('span', '', 'offer-merchant');
    const label = offer.available === null ? 'Stock unconfirmed' : labels[offer.match];
    merchant.append(node('strong', offer.seller), node('span', label, 'muted'));
    const price = node('span', '', 'offer-price');
    price.append(node('strong', money(total ?? offer.price)),
      node('span', total === null ? 'Item only · Shipping unknown' : verified ? 'Includes verified eBay shipping' : 'Includes reported shipping', 'muted'));
    summary.append(merchant, price);

    const detail = node('div', '', 'offer-detail');
    detail.append(node('p', offer.title));
    if (shipping !== null) detail.append(node('p', money(offer.price) + ' item · ' + money(shipping) + ' shipping'));
    if (verified) {
      const checked = new Date(quote.checkedAt).toLocaleTimeString([], {hour:'numeric', minute:'2-digit'});
      detail.append(node('p', 'eBay verified for ZIP ' + quote.zip + ' at ' + checked, 'muted'));
    }
    if (offer.note) detail.append(node('p', offer.note, 'muted'));
    const link = document.createElement('a');
    link.href = offer.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const listing = ebayListing(offer.url);
    if (listing) {
      const scope = ebayOfferKey(comparison);
      const zip = comparison.zip;
      link.addEventListener('click', event => {
        event.preventDefault();
        void (async () => {
          const tab = await chrome.tabs.create({url:offer.url, active:false});
          if (tab.id === undefined) throw new Error('Could not open the eBay tab.');
          const key = 'ebay-check-tab:' + tab.id;
          await chrome.storage.session.set({[key]:{scope, listing, offer, zip, openedAt:Date.now()}});
          await chrome.tabs.update(tab.id, {active:true});
        })()
          .catch(()=>{status.hidden=false;status.textContent='Could not open the eBay listing. Try again.';});
      });
    }
    const checkEbay = shipping === null && !!listing;
    link.textContent = checkEbay ? 'Open eBay shipping' : 'Open listing';
    detail.append(link);
    if (checkEbay) detail.append(node('p', 'On eBay, open See details for shipping and click this extension again.', 'muted'));
    row.append(summary, detail);
    results.append(row);
  }
}

async function checkEbay(tabId: number, listing: string) {
  const { settings } = await chrome.storage.local.get('settings') as { settings?: { zip?: string } };
  const zip = settings?.zip;
  if (!isZip(zip)) throw new Error('Save your delivery ZIP in Settings.');
  const [page] = await chrome.scripting.executeScript({ target: { tabId }, func: readEbayPage });
  if (!page.result || ebayListing(page.result.url) !== listing) throw new Error('Open the eBay item to check shipping.');
  const shipping = ebayShipping(page.result, zip);
  const price = cents(page.result.price);
  showProduct(page.result.title || 'eBay shipping', 'ZIP ' + zip + (price === null ? '' : ' · ' + money(price) + ' item'));
  if (shipping === null) {
    status.textContent = 'Open eBay’s See details for shipping, select quantity 1 and ZIP ' + zip + ', then reopen the extension.';
    return;
  }
  status.textContent = 'Shipping to ' + zip + ' · ' + money(shipping);
  if (price !== null) {
    results.append(node('p', money(price + shipping) + ' total before tax'));
    const ebayQuote: EbayQuote = { listing, zip, price, shipping, checkedAt: Date.now() };
    const key = 'ebay-check-tab:' + tabId;
    const pending = (await chrome.storage.session.get(key))[key] as
      {scope:string; listing:string; offer:Offer; zip:string; openedAt:number}|undefined;
    if (pending && pending.listing===listing && pending.zip===zip && Date.now()-pending.openedAt<FRESH_FOR_MS &&
        pending.offer.price===price) {
      await chrome.storage.session.set({[pending.scope]:{...ebayQuote,scope:pending.scope,offer:pending.offer}});
      await chrome.storage.session.remove(key);
    }
    await chrome.storage.session.set({ ebayQuote });
  }
}

async function check(force = false, compareEbay = false) {
  comparison = undefined;
  refresh.disabled = true;
  status.hidden = false;
  status.className = '';
  status.textContent = 'Reading the page…';
  results.replaceChildren();
  byId('compareEbay').hidden = true;
  for (const id of ['product', 'toolbar', 'retailerFilter', 'checked']) byId(id).hidden = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.id === undefined) throw new Error('Open a product page on a supported retailer to compare prices.');
    const listing = ebayListing(tab.url);
    if (listing && !compareEbay) {
      byId('compareEbay').hidden = false;
      byId('toolbar').hidden = false;
      await checkEbay(tab.id, listing);
      return;
    }
    if (!retailerFor(tab.url)) throw new Error('Open a product page on a supported retailer to compare prices.');
    status.textContent = 'Searching retailer listings…';
    byId('toolbar').hidden = false;
    const reply = await chrome.runtime.sendMessage({ type: 'CHECK', tabId: tab.id, refresh: force });
    if (!reply?.result) throw new Error(reply?.error || 'Comparison interrupted. Try again.');
    const result = reply.result as Comparison;
    const scope = ebayOfferKey(result);
    const quotes = await chrome.storage.session.get([scope,'ebayQuote']);
    savedQuote = (quotes[scope] ?? quotes.ebayQuote) as EbayQuote|undefined;
    comparison = result;
    const { product, zip, checkedAt, estimatedCost } = result;
    showProduct(product.title, [...product.attributes, (product.retailer?.name ?? 'Amazon') + ' ' + money(product.price) + ' item', 'ZIP ' + zip].join(' · '));
    if (savedQuote && Date.now()-savedQuote.checkedAt<FRESH_FOR_MS) {
      const expiry = savedQuote.checkedAt+FRESH_FOR_MS;
      window.setTimeout(()=>{if(comparison===result)renderOffers();},expiry-Date.now());
    }
    byId('checked').textContent = (result.searchError ? 'Search attempted ' : 'Search checked ') + new Date(checkedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) +
      (estimatedCost === null ? '' : ' · AI ~$' + estimatedCost.toFixed(3)) + ' · Before tax';
    byId('checked').hidden = false;
    renderOffers();
  } catch (error) {
    status.textContent = error instanceof Error ? error.message : 'Unable to check prices.';
    status.className = 'error';
  } finally {
    refresh.disabled = false;
  }
}

byId('settings').addEventListener('click', () => void chrome.runtime.openOptionsPage());
refresh.addEventListener('click', () => void check(true, !!comparison));
byId('compareEbay').addEventListener('click', () => void check(false, true));
knownOnly.addEventListener('change', renderOffers);
void check();
