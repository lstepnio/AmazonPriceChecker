// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { extractRetailProduct, retailerFor } from '../src/retailers';

afterEach(()=>vi.restoreAllMocks());

it('recognizes the major retailer product routes without enabling arbitrary domains or a search page',()=>{
  expect(retailerFor('https://www.bestbuy.com/product/beelink/J3GW9S8Y25')?.name).toBe('Best Buy');
  expect(retailerFor('https://www.target.com/p/-/A-85269288')?.name).toBe('Target');
  expect(retailerFor('https://www.walmart.com/ip/product/562642131')?.name).toBe('Walmart');
  expect(retailerFor('https://www.bestbuy.com/site/searchpage.jsp?st=beelink')).toBeNull();
  expect(retailerFor('https://www.bestbuy.com.example.test/product/beelink')).toBeNull();
});

const product={'@type':'Product',name:'Beelink SER5 MAX 1TB',brand:{name:'Beelink'},sku:'J3GW9S8Y25',
  color:'Black',mpn:'SER5 MAX',offers:{'@type':'Offer',price:'679.00',priceCurrency:'USD'}};
function load(metadata:unknown){
  vi.spyOn(HTMLElement.prototype,'getClientRects').mockReturnValue([{width:1,height:1}] as unknown as DOMRectList);
  document.body.innerHTML='<h1>Beelink SER5 MAX 1TB</h1><script type="application/ld+json"></script>';
  document.querySelector('script')!.textContent=JSON.stringify(metadata);
}

it('reads the displayed product and ignores unrelated tiles and aggregated prices',()=>{
  load({'@graph':[product,{...product,name:'Another product',offers:{...product.offers,price:1}}]});
  expect(extractRetailProduct()).toMatchObject({title:product.name,brand:'Beelink',model:'SER5 MAX',price:67900,attributes:['Black']});
  load({...product,offers:{'@type':'AggregateOffer',lowPrice:49,priceCurrency:'USD'}});
  expect(extractRetailProduct().price).toBeNull();
});

it('does not guess which variant is selected from a product group without the exact variant URL',()=>{
  load({'@type':'ProductGroup',hasVariant:[product,{...product,name:'Beelink SER5 MAX 500GB'}]});
  expect(()=>extractRetailProduct()).toThrow('selected variant');
});

it('uses the selected Target TCIN and sale price instead of the parent listing and regular price', () => {
  load({...product, name:'Black headphones', sku:'94760871'});
  vi.stubGlobal('location', new URL('https://www.target.com/p/-/A-94760871?preselect=94649373'));
  try {
    document.querySelector('h1')!.textContent='Sony WH-1000XM6 - Platinum Silver';
    document.body.insertAdjacentHTML('beforeend', '<div data-test="price-cdui-row"><span data-test="text-quill-insert-0">$379.99</span> reg <span data-test="text-quill-insert-2">$458.99</span></div>');
    expect(extractRetailProduct()).toMatchObject({
      title:'Sony WH-1000XM6 - Platinum Silver', price:37999, gtin:'',
      sourceId:JSON.stringify(['target.com', '94649373']),
    });
  } finally { vi.unstubAllGlobals(); }
});

it('reads the current Walmart price from the selected option without mixing in other pack sizes', () => {
  load({...product, name:'BIC pocket lighters'});
  vi.stubGlobal('location', new URL('https://www.walmart.com/ip/BIC/562642131'));
  try {
    document.querySelector('h1')!.textContent='BIC pocket lighters, 10-pack';
    document.body.insertAdjacentHTML('beforeend', `
      <div data-testid="price-wrap"><span data-testid="price-display">Now $13.49</span></div>
      <button role="radio" aria-checked="false" aria-label="5, $5.44"></button>
      <button role="radio" aria-checked="true" aria-label="10, Now $13.49, was $23.00"></button>
    `);
    expect(extractRetailProduct()).toMatchObject({ price:1349, attributes:['10'] });
  } finally { vi.unstubAllGlobals(); }
});
