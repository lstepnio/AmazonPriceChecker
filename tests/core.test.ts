import { expect, it } from 'vitest';
import { amazonProductUrl, cacheKey, cents, httpsUrl } from '../src/core';
import type { Product } from '../src/types';

const product: Product = {
  asin:'B012345678', title:'Acme X100 256GB Black', brand:'Acme', model:'X100',
  gtin:'', attributes:['Black','256GB'], price:10000,
};

it.each([
  'https://www.amazon.com/dp/B012345678',
  'https://amazon.com/name/dp/B012345678/ref=abc',
  'https://www.amazon.com/gp/product/B012345678?th=1',
])('accepts Amazon product page %s', url => expect(amazonProductUrl(url)).toBe(true));

it.each([
  'https://amazon.com.example.test/dp/B012345678',
  'https://www.amazon.com/gp/cart/view.html',
  'http://amazon.com/dp/B012345678',
  'https://www.amazon.ca/dp/B012345678',
])('rejects page %s', url => expect(amazonProductUrl(url)).toBe(false));

it('validates URLs and converts prices to cents without treating missing amounts as zero', () => {
  expect(httpsUrl('javascript:alert(1)')).toBeNull();
  expect(httpsUrl('https://user:pass@example.com/item')).toBeNull();
  expect(cents(19.99)).toBe(1999);
  expect(cents(0)).toBe(0);
  expect(cents(null)).toBeNull();
  expect(cents(-1)).toBeNull();
});

it('distinguishes selected configuration, Amazon price and ZIP in cached results', () => {
  const key = cacheKey(product,'10001');
  expect(cacheKey({...product,attributes:['White']},'10001')).not.toBe(key);
  expect(cacheKey({...product,price:11000},'10001')).not.toBe(key);
  expect(cacheKey(product,'80202')).not.toBe(key);
});
