import { amazonProductUrl, cacheKey, FRESH_FOR_MS, isZip } from './core';
import { ebayOfferKey, withVerifiedEbayOffer } from './ebay';
import { extractRetailProduct, retailerFor } from './retailers';
import { extractProduct } from './extract';
import { OPENAI_ORIGIN, searchOffers } from './openai';
import type { Comparison, EbayQuote, Product } from './types';

const ready = Promise.all([
  chrome.storage.local.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
  chrome.storage.session.setAccessLevel({ accessLevel: 'TRUSTED_CONTEXTS' }),
]);
const inFlight = new Map<string, Promise<Comparison>>();
const RESERVATION = 0.12;
let usageQueue: Promise<unknown> = Promise.resolve();
let cacheWrites: Promise<void> = Promise.resolve();

interface Usage {
  day: string;
  calls: number;
  estimatedUSD: number;
  reservedUSD: number;
}

function recordUsage(day: string, cost?: number) {
  const update = usageQueue.then(async () => {
    const { aiUsage } = await chrome.storage.local.get('aiUsage') as { aiUsage?: Usage };
    if (cost !== undefined && aiUsage?.day !== day) return;
    const usage = aiUsage?.day === day ? aiUsage : { day, calls: 0, estimatedUSD: 0, reservedUSD: 0 };
    if (cost === undefined) {
      if (usage.reservedUSD + RESERVATION > 5 || usage.calls >= 100) {
        throw new Error('Daily OpenAI search budget reached. Try again tomorrow.');
      }
      usage.calls++;
      usage.reservedUSD += RESERVATION;
    } else {
      usage.estimatedUSD += cost;
      usage.reservedUSD = Math.max(0, usage.reservedUSD - RESERVATION + cost);
    }
    await chrome.storage.local.set({ aiUsage: usage });
  });
  usageQueue = update.catch(() => {});
  return update;
}

async function currentProduct(tabId: number): Promise<Product> {
  const tab = await chrome.tabs.get(tabId);
  const retailer = retailerFor(tab.url);
  if (!tab.active || !retailer) throw new Error('Open a product page on a supported retailer to compare prices.');
  const func = amazonProductUrl(tab.url) ? extractProduct : extractRetailProduct;
  const [page] = await chrome.scripting.executeScript({ target: { tabId }, func });
  if (!page?.result) throw new Error('Could not read the selected item. Reload the page and try again.');
  return {...page.result,retailer};
}

async function check(tabId: number, refresh: boolean) {
  await ready;
  if (!Number.isInteger(tabId)) throw new Error('No active product tab.');
  const product = await currentProduct(tabId);
  const { settings, openAIKey } = await chrome.storage.local.get(['settings', 'openAIKey']) as {
    settings?: { zip?: string };
    openAIKey?: string;
  };
  const zip = settings?.zip;
  if (!isZip(zip) || !openAIKey) throw new Error('Save your OpenAI key and delivery ZIP in Settings.');
  if (!await chrome.permissions.contains({ origins: [OPENAI_ORIGIN] })) {
    throw new Error('Enable OpenAI access in Settings.');
  }

  const key = cacheKey(product, zip);
  const { ['comparisons-v2']: comparisons = {} } = await chrome.storage.session.get('comparisons-v2') as {
    'comparisons-v2'?: Record<string, Comparison>;
  };
  const cached = comparisons[key];
  if (!refresh && cached && Date.now() - cached.checkedAt < FRESH_FOR_MS) return cached;

  let job = inFlight.get(key);
  if (!job) {
    job = (async () => {
      const day = new Date().toISOString().slice(0, 10);
      await recordUsage(day);
      const { offers, estimatedCost } = await searchOffers(openAIKey, product, zip);
      if (estimatedCost !== null) await recordUsage(day, estimatedCost);
      const result = { product, zip, offers, checkedAt: Date.now(), estimatedCost };

      const write = cacheWrites.then(async () => {
        const saved = await chrome.storage.session.get('comparisons-v2') as { 'comparisons-v2'?: Record<string, Comparison> };
        const recent = Object.entries(saved['comparisons-v2'] ?? {})
          .filter(([entryKey, entry]) => entryKey !== key && Date.now() - entry.checkedAt < FRESH_FOR_MS)
          .slice(-19);
        await chrome.storage.session.set({ 'comparisons-v2': { ...Object.fromEntries(recent), [key]: result } });
      });
      cacheWrites = write.catch(() => {});
      await write;
      return result;
    })();
    inFlight.set(key, job);
    void job.finally(() => inFlight.delete(key)).catch(() => {});
  }
  const result = await job.catch(async error => {
    const scope = ebayOfferKey({product, zip});
    const saved = (await chrome.storage.session.get(scope))[scope] as EbayQuote | undefined;
    const partial: Comparison = {product, zip, offers:[], checkedAt:Date.now(), estimatedCost:null,
      searchError:error instanceof Error ? error.message : 'Unable to search retailer listings.'};
    if (!withVerifiedEbayOffer(partial, saved).length) throw error;
    return partial;
  });
  const { settings: currentSettings } = await chrome.storage.local.get('settings') as {settings?: {zip?: string}};
  if (currentSettings?.zip !== zip || key !== cacheKey(await currentProduct(tabId), zip)) {
    throw new Error('The product selection changed or the ZIP was updated. Refresh to use the current settings.');
  }
  return result;
}

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  if (sender.id !== chrome.runtime.id || sender.url !== chrome.runtime.getURL('popup.html') ||
      message?.type !== 'CHECK') return;
  void check(message.tabId, message.refresh === true)
    .then(result => reply({ result }))
    .catch(error => reply({ error: error instanceof Error ? error.message : 'Unable to compare prices.' }));
  return true;
});
