// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { ebayOfferKey } from '../src/ebay';
import cases from './fixtures/products/cases.json';
import type { Comparison, EbayQuote } from '../src/types';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it('renders the BIC quote and the search error together on HTTP 503, until expiry', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-16T23:00:00Z'));
  const fixture = cases[0];
  const store = fixture.retailer;
  const product = {asin:fixture.asin,title:fixture.title,brand:fixture.brand,model:fixture.model,
    gtin:fixture.gtin,attributes:[],price:fixture.amazonCents};
  const result: Comparison = {product,zip:'10001',offers:[],checkedAt:Date.now(),
    estimatedCost:null,searchError:'OpenAI search returned HTTP 503.'};
  const scope = ebayOfferKey(result);
  const quote: EbayQuote = {scope,listing:'164148734330',zip:result.zip,price:1349,shipping:0,checkedAt:Date.now(),
    offer:{title:store.title,seller:store.name,url:store.url,match:'exact',available:true,knownRetailer:true,
      price:1349,shipping:null,note:store.evidence}};
  document.documentElement.innerHTML = readFileSync('popup.html','utf8');
  vi.stubGlobal('chrome',{
    tabs:{query:vi.fn(async()=>[{id:1,url:fixture.amazon}])},
    runtime:{sendMessage:vi.fn(async()=>({result}))},
    storage:{session:{get:vi.fn(async()=>({[scope]:quote}))}},
  });
  await import('../src/popup');
  await vi.advanceTimersByTimeAsync(0);
  expect(document.getElementById('status')?.textContent).toContain('HTTP 503');
  const offers = document.getElementById('results')!;
  expect(offers.textContent).toContain('The Official BIC Store');
  expect(offers.textContent).toContain('$13.49');
  expect(offers.textContent).toContain('$0.00 shipping');
  await vi.advanceTimersByTimeAsync(15*60_000);
  expect(offers.textContent).not.toContain('The Official BIC Store');
  expect(document.getElementById('status')?.textContent).toContain('HTTP 503');
});
