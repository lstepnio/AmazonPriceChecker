// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { extractProduct } from '../src/extract';
import { ebayOfferKey, ebayShipping, readEbayPage, withVerifiedEbayOffer } from '../src/ebay';
import type { Comparison, Offer } from '../src/types';
import cases from './fixtures/products/cases.json';

afterEach(() => vi.restoreAllMocks());

it.each(cases)('reads the selected identity for $case', fixture => {
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{width:1,height:1}] as unknown as DOMRectList);
  // Minimal markup using the observed fields and selectors from the product page.
  document.body.innerHTML = `
    <input id="ASIN" value="${fixture.asin}">
    <span id="productTitle">${fixture.title}</span>
    <div id="corePriceDisplay_desktop_feature_div"><span class="a-price"><span class="a-offscreen">$${(fixture.amazonCents/100).toFixed(2)}</span></span></div>
    <div id="prodDetails"><table><tr><th>Brand</th><td>${fixture.brand}</td></tr>
    <tr><th>Item model number</th><td>${fixture.model}</td></tr><tr><th>UPC</th><td>${fixture.gtin}</td></tr></table></div>
    ${fixture.selection ? `<div id="inline-twister-row-0"><button id="inline-twister-expander-header-0" aria-label="Selected option is ${fixture.selection}. Tap to expand"></button></div>` : ''}
  `;
  expect(extractProduct()).toMatchObject({
    asin:fixture.asin, model:fixture.model, gtin:fixture.gtin, price:fixture.amazonCents,
    attributes:fixture.selection ? [fixture.selection] : [],
  });
});

it('keeps the live-observed BIC quote through a failed discovery result, with source price and ZIP', () => {
  const fixture = cases[0];
  const facts = fixture.retailer;
  const shipping = facts.shipping!;
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{width:1,height:1}] as unknown as DOMRectList);
  document.body.innerHTML = `<h1>${facts.title}</h1>
    <div class="x-price-primary"><span>US $${(facts.cents!/100).toFixed(2)}</span></div>
    <input name="quantity" value="1"><section role="dialog"><input value="${shipping.zip}"></section>`;
  document.querySelector<HTMLElement>('[role=dialog]')!.innerText = 'ZIP code\n' + shipping.panel;
  const page = readEbayPage();
  expect(page.price).toBe(13.49);
  expect(ebayShipping(page,shipping.zip)).toBe(0);
  expect(ebayShipping(page,'80202')).toBeNull();

  const product = {asin:fixture.asin, title:fixture.title, brand:fixture.brand, model:fixture.model,
    gtin:fixture.gtin, attributes:[], price:fixture.amazonCents};
  const failed: Comparison = {product,zip:shipping.zip,offers:[],searchError:'OpenAI search returned HTTP 503.',
    checkedAt:2000,estimatedCost:null};
  const offer: Offer = {title:facts.title,seller:facts.name,url:facts.url,match:'exact',available:true,
    knownRetailer:true,price:facts.cents!,shipping:null,note:facts.evidence};
  const saved={listing:'164148734330',scope:ebayOfferKey(failed),offer,zip:shipping.zip,
    price:offer.price,shipping:shipping.cents,checkedAt:1000};
  expect(withVerifiedEbayOffer(failed,saved,2000)).toEqual([{...offer,shipping:0}]);
  expect(withVerifiedEbayOffer(failed,saved,901000)).toEqual([]);
});
