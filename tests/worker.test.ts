import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Product } from '../src/types';

const url='https://www.amazon.com/dp/B012345678';
const offerUrl='https://example.com/item';
const product: Product = {
  asin:'B012345678',title:'Acme X100 Black',brand:'Acme',model:'X100',gtin:'',
  attributes:['Black'],price:10000,
};
const offer = {
  title:product.title,seller:'Example',url:offerUrl,match:'exact',available:true,
  retailerDomain:'example.com',itemPrice:80,shippingAmount:null,shippingZip:null,note:'Same model.',
};

let listener: (...args: any[]) => unknown;
let state: Record<string, any>;
let session: Record<string, unknown>;
let current: Product;
let tabUrl: string;
const popup={id:'extension',url:'chrome-extension://extension/popup.html'};

function storage(data: Record<string, unknown>) {
  return {
    setAccessLevel: vi.fn(async()=>{}),
    get: vi.fn(async(keys: string | string[]) => Object.fromEntries([keys].flat().map(key=>[key,structuredClone(data[key])]))),
    set: vi.fn(async(values:object) => Object.assign(data,structuredClone(values))),
  };
}

function success(offers: unknown[] = [offer]) {
  return new Response(JSON.stringify({
    status:'completed',usage:{input_tokens:1000,output_tokens:100},
    output:[
      {type:'web_search_call',action:{sources:[{url:offerUrl}]}},
      {type:'message',content:[{type:'output_text',text:JSON.stringify({offers})}]},
    ],
  }));
}

function check(refresh=false) {
  return new Promise<any>(resolve=>listener({type:'CHECK',tabId:1,refresh},popup,resolve));
}

beforeEach(async () => {
  vi.resetModules();
  state={settings:{apiKey:'unused-legacy-key',zip:'10001'},openAIKey:'fixture-api-key'};
  session={};
  current=structuredClone(product);
  tabUrl=url;
  vi.stubGlobal('chrome',{
    storage:{local:storage(state),session:storage(session)},
    permissions:{contains:vi.fn(async()=>true)},
    tabs:{get:vi.fn(async()=>({active:true,url:tabUrl}))},
    scripting:{executeScript:vi.fn(async()=>[{result:structuredClone(current)}])},
    runtime:{id:'extension',getURL:(name:string)=>'chrome-extension://extension/'+name,
      onMessage:{addListener:(handler:typeof listener)=>{listener=handler;}}},
  });
  vi.stubGlobal('fetch',vi.fn(async()=>success()));
  await import('../src/worker');
});
afterEach(()=>vi.unstubAllGlobals());

it('reads existing settings and uses only OpenAI, then reuses a recent result', async () => {
  expect((await check()).result.offers[0]).toMatchObject({match:'exact',shipping:null});
  await check();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(vi.mocked(fetch).mock.calls[0][0]).toBe('https://api.openai.com/v1/responses');
  expect(state.aiUsage.calls).toBe(1);
  await check(true);
  expect(fetch).toHaveBeenCalledTimes(2);
});

it('keeps a search with no exact matches to one request', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(success([{...offer,match:'alternative'}]));
  expect((await check()).result.offers[0].match).toBe('alternative');
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('never sends a search from other websites or for missing credentials', async () => {
  const reply=vi.fn();
  expect(listener({type:'CHECK',tabId:1},{...popup,url:'https://example.com'},reply)).toBeUndefined();
  tabUrl='https://example.com';
  expect((await check()).error).toContain('supported retailer');
  tabUrl=url;
  delete state.openAIKey;
  expect((await check()).error).toContain('Settings');
  expect(fetch).not.toHaveBeenCalled();
});

it('does not bypass a failed search with a different provider', async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response('{}',{status:503}));
  expect((await check()).error).toContain('HTTP 503');
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(session['comparisons-v2']).toBeUndefined();
});

it('avoids charging twice for simultaneous checks and rejects a stale selection', async () => {
  vi.mocked(fetch).mockImplementationOnce(async()=>{
    current.attributes=['White'];
    return success();
  });
  const replies=await Promise.all([check(),check()]);
  expect(replies.every(reply=>reply.error?.includes('selection changed'))).toBe(true);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('keeps the local usage budget across upgrades', async () => {
  state.aiUsage={day:new Date().toISOString().slice(0,10),calls:40,reservedUSD:4.95,estimatedUSD:4.95};
  expect((await check()).error).toContain('budget');
  expect(fetch).not.toHaveBeenCalled();
});

it('returns a recent verified quote in the correct product scope after search failure',async()=>{
  const {ebayOfferKey} = await import('../src/ebay');
  const scope = ebayOfferKey({product,zip:'10001'});
  session[scope] = {scope,listing:'164148734330',zip:'10001',price:8000,shipping:0,checkedAt:Date.now(),
    offer:{title:product.title,seller:'Example eBay shop',url:'https://www.ebay.com/itm/164148734330',
      match:'exact',available:true,knownRetailer:true,price:8000,shipping:null,note:''}};
  vi.mocked(fetch).mockImplementation(()=>Promise.resolve(new Response('{}',{status:503})));
  expect((await check(true)).result.searchError).toContain('503');
  expect(session['comparisons-v2']).toBeUndefined();
  current.attributes=['White'];
  expect((await check(true)).error).toContain('503');
});

it('does not display a completed comparison for a ZIP changed during the request',async()=>{
  vi.mocked(fetch).mockImplementationOnce(async()=>{
    state.settings.zip='80202';
    return success();
  });
  expect((await check()).error).toContain('ZIP was updated');
});
