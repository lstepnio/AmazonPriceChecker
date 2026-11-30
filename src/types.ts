export interface Product {
  asin: string;
  sourceId?: string;
  retailer?: {name:string; domain:string};
  title: string;
  brand: string;
  model: string;
  gtin: string;
  attributes: string[];
  price: number | null;
}

export type Match = 'exact' | 'variant' | 'alternative' | 'uncertain';

export interface Offer {
  title: string;
  seller: string;
  url: string;
  match: Match;
  available: boolean | null;
  knownRetailer: boolean;
  price: number;
  shipping: number | null;
  note: string;
}

export interface Comparison {
  product: Product;
  zip: string;
  checkedAt: number;
  offers: Offer[];
  estimatedCost: number | null;
  searchError?: string;
}

export interface EbayQuote {
  listing: string;
  scope?: string;
  offer?: Offer;
  zip: string;
  price: number;
  shipping: number;
  checkedAt: number;
}
