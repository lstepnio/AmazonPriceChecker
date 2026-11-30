import { afterEach, expect, it, vi } from 'vitest';
import { searchOffers } from '../src/openai';
import type { Product } from '../src/types';

const product: Product = {
  asin:'B012345678',title:'Acme 10-pack',brand:'Acme',model:'X100',gtin:'123456789012',
  attributes:['Black'],price:1499,
};
const exact = {
  title:product.title,seller:'Example Store',url:'https://www.example.com/product',match:'exact',
  available:true,retailerDomain:'example.com',itemPrice:10,shippingAmount:0,shippingZip:'10001',note:'Matching UPC.',
};

function response(offers: unknown[], urls: string[]) {
  return new Response(JSON.stringify({
    status:'completed',usage:{input_tokens:100,output_tokens:100},
    output:[
      {type:'web_search_call',action:{sources:urls.map(url=>({url}))}},
      {type:'message',content:[{type:'output_text',text:JSON.stringify({offers})}]},
    ],
  }));
}

afterEach(() => vi.unstubAllGlobals());

it('uses one web-enabled request with the selected variant and keeps the model’s order', async () => {
  const second = {...exact,url:'https://www.example.com/alternative',match:'alternative',itemPrice:9,shippingZip:'80202'};
  const fetch = vi.fn().mockResolvedValue(response([exact,second],[exact.url,second.url]));
  vi.stubGlobal('fetch',fetch);
  const {offers,estimatedCost} = await searchOffers('fixture-key',product,'10001');
  expect(fetch).toHaveBeenCalledTimes(1);
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body).toMatchObject({store:false,reasoning:{effort:'low'},tools:[{type:'web_search'}]});
  expect(JSON.parse(body.input)).toMatchObject({selected:['Black'],deliveryZip:'10001',identifierForms:['123456789012','0123456789012']});
  expect(body.instructions).toContain('site:ebay.com/itm');
  expect(offers).toMatchObject([{match:'exact',price:1000,shipping:0,knownRetailer:true},
    {match:'alternative',price:900,shipping:null}]);
  expect(estimatedCost).toBeCloseTo(.0112);
});

it('drops unsourced, unsafe, unavailable and duplicate results and labels unknown stock', async () => {
  const uncertain = {...exact,url:'https://dell.com.other.test/product',retailerDomain:'dell.com',available:null};
  const sold = {...exact,url:'https://example.com/sold',available:false};
  const invented = {...exact,url:'https://example.com/invented'};
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response([exact,{...exact},uncertain,sold,invented],
    [exact.url,uncertain.url,sold.url])));
  const {offers} = await searchOffers('fixture-key',product,'10001');
  expect(offers).toHaveLength(2);
  expect(offers[1]).toMatchObject({match:'uncertain',available:null,knownRetailer:false,shipping:null});
});

it('surfaces a provider error when web search never runs', async () => {
  vi.stubGlobal('fetch',vi.fn().mockResolvedValue(new Response(JSON.stringify({status:'completed',output:[]}))));
  await expect(searchOffers('fixture-key',product,'10001')).rejects.toThrow('did not finish');
});

it('preserves the observed Beelink and Nerf match distinctions without imputing shipping', async () => {
  const { default: cases } = await import('./fixtures/products/cases.json');
  for (const fixture of cases.slice(1)) {
    const reference = fixture.retailer;
    const candidate = {...exact, title:reference.title,seller:reference.name,url:reference.url,
      match:reference.match,itemPrice:20,shippingAmount:null,shippingZip:null,note:reference.evidence};
    vi.stubGlobal('fetch',vi.fn().mockResolvedValue(response([candidate],[reference.url])));
    const result = await searchOffers('fixture-key',
      {asin:fixture.asin,title:fixture.title,brand:fixture.brand,model:fixture.model,gtin:fixture.gtin,
        attributes:fixture.selection?[fixture.selection]:[],price:fixture.amazonCents}, '10001');
    expect(result.offers[0]).toMatchObject({match:reference.match,shipping:null});
  }
});
