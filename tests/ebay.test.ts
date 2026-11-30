// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { ebayListing, ebayShipping, readEbayPage } from '../src/ebay';

const url = 'https://www.ebay.com/itm/164148734330';
const page = {
  url,title:'BIC Maxi 10-pack',price:13.49,quantity:'1',zip:'10001',
  shippingText:'Economy Shipping\nEstimated Nov 19 to Nov 24 to 10001\nShipping: Free shipping',
};

it('uses the exact ZIP and quantity from the eBay shipping panel', () => {
  expect(ebayShipping(page,'10001')).toBe(0);
  expect(ebayShipping({...page,shippingText:page.shippingText.replace('Free shipping','US $4.95')},'10001')).toBe(495);
  expect(ebayShipping({...page,zip:'90210'},'10001')).toBeNull();
  expect(ebayShipping({...page,quantity:'2'},'10001')).toBeNull();
  expect(ebayShipping({...page,shippingText:page.shippingText.replace('10001','90210')},'10001')).toBeNull();
  expect(ebayShipping({...page,shippingText:page.shippingText+' on orders over $35'},'10001')).toBeNull();
});

it('matches eBay listing URLs while keeping explicit listing variants separate', () => {
  expect(ebayListing(url+'?utm_source=example')).toBe('164148734330');
  expect(ebayListing('https://ebay.com/itm/bic-lighters/164148734330?var=123')).toBe('164148734330:123');
  expect(ebayListing('https://ebay.com.example.com/itm/164148734330')).toBeNull();
});

it('reads the item price and ZIP quote from a BIC listing and its open shipping panel', () => {
  document.body.innerHTML = `
    <h1>BIC Pocket Lighters, Assorted Colors, 10-Pack</h1>
    <input name="quantity" value="1">
    <script type="application/ld+json">
      {"@type":"Product","name":"BIC Pocket Lighters, Assorted Colors, 10-Pack",
       "offers":{"@type":"Offer","price":"13.49","priceCurrency":"USD"}}
    </script>
    <section role="dialog"><label>ZIP code <input value="10001"></label></section>
  `;
  const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
  dialog.innerText = 'ZIP code\nEconomy Shipping\nEstimated Nov 19 to Nov 24 to 10001\nShipping: Free shipping';
  dialog.getClientRects = () => [{ width: 200, height: 120 }] as unknown as DOMRectList;
  const reading = readEbayPage();
  expect(reading.price).toBe(13.49);
  expect(ebayShipping(reading,'10001')).toBe(0);
  dialog.remove();
  expect(ebayShipping(readEbayPage(),'10001')).toBeNull();
});

it('reads the listing primary USD price if structured price is missing', () => {
  document.body.innerHTML = '<div class="x-price-primary"><span>US $13.49</span></div>';
  expect(readEbayPage().price).toBe(13.49);
  document.querySelector('span')!.textContent = 'From $13.49 per month';
  expect(readEbayPage().price).toBeNull();
});

it('keeps the verified BIC offer when a later search omits eBay, for 15 minutes in its own product and ZIP only', async () => {
  const { ebayOfferKey, withVerifiedEbayOffer } = await import('../src/ebay');
  const bic = {
    product: {asin:'B086R3LFBW',title:'BIC Maxi 10-pack',brand:'BIC',model:'',gtin:'',attributes:['Assorted'],price:1349},
    zip:'10001', offers:[], checkedAt:2000, estimatedCost:null,
  };
  const offer = {
    url, title:page.title, seller:'The Official BIC Store', match:'exact' as const,
    available:true, knownRetailer:true, price:1349, shipping:null, note:'',
  };
  const saved = {listing:'164148734330',scope:ebayOfferKey(bic),offer,zip:'10001',price:1349,shipping:0,checkedAt:1000};
  expect(withVerifiedEbayOffer(bic,saved,2000)).toEqual([{...offer,shipping:0}]);
  expect(withVerifiedEbayOffer({...bic,offers:[offer]},saved,2000)).toHaveLength(1);
  expect(withVerifiedEbayOffer({...bic,offers:[{...offer,price:1499}]},saved,2000)[0].shipping).toBeNull();
  expect(withVerifiedEbayOffer(bic,saved,901000)).toEqual([]);
  expect(withVerifiedEbayOffer({...bic,zip:'80202'},saved,2000)).toEqual([]);
  expect(withVerifiedEbayOffer({...bic,product:{...bic.product,asin:'B000000000'}},saved,2000)).toEqual([]);
});
