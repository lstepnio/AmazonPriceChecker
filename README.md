# Price Checker 2.1.2

Open the extension on a supported US retailer product page to see up to five offers in AI-ranked order. Each offer shows its seller, match, price, and shipping status. Expand it to see the evidence and retailer link. **Known retailers only** filters the shortlist by AI merchant recognition backed by the listing domain. Marketplace sellers can differ from the recognized platform.

The extension uses one GPT-6.1 Sol Responses request with web search per fresh comparison. The model searches for the selected configuration, compares evidence, and ranks the offers. The extension checks that each offer links to a web-search source, calculates totals in cents, and shows shipping as unknown when the result lacks an explicit rate for your ZIP. Comparison results are cached for 15 minutes.

For an eBay offer with unknown shipping, open the listing, open **See details for shipping**, check the ZIP, and click the extension on eBay. The popup reads the retailer's quote for quantity one. Open the eBay link from the Amazon comparison before reading the quote. The saved offer stays in that product and ZIP comparison for 15 minutes, even if a new search omits it. If the same eBay listing returns with a changed item price, it needs a fresh quote. Open other retailers directly for their shipping terms.

Your saved OpenAI key and ZIP carry forward from earlier versions. Settings lets you save both and grant OpenAI API access if needed. The selected item details and ZIP go to OpenAI. eBay quote checks read the active tab locally and use no AI credits. Search has a local daily budget of about $5 based on estimated costs and reservations.

## What the experiments taught us

| Stage | What we observed | Decision for 2.0 |
| --- | --- | --- |
| Rule matching and manual AI review | Rules removed relevant candidates before AI saw them. Manual review of the survivors could not recover those offers. | Let AI handle product identity and ranking within the search request. |
| AI with SerpApi planning and retailer details | Low and Medium both passed 23 labeled examples, including color, capacity, and accessory differences. The final red Nerf run cost about $0.03, took 32 seconds, and reviewed 46 listings without finding a strong match with known shipping. | Keep distinctions between the same item, a variant, and a substitute. Use Low as the existing economical default. The fixture result does not establish real-world accuracy parity. |
| Retailer-page verification | Tractor Supply's listing showed the red Nerf 82184C2 was unavailable for delivery to the test destination even though the feed showed a delivered price. Across ten additional public listings, we saw useful specifications, seller and stock evidence, but no destination-specific quotes. | Require explicit ZIP evidence for shipping. Use retailer links for confirmation. |
| AI merchant recognition and weighted ranking | AI retained Dell when the known-retailer filter was enabled and identified its Twilight Blue Bose headphones as a color variant. Ranking penalties were subjective. | Keep the filter and concise evidence. Let AI weigh tradeoffs directly instead of applying fixed percentages. |
| Paired provider comparison and fallback | OpenAI surfaced plausible BIC and Beelink leads. Some Beelink matches had sold or differed in memory or storage. The paired SerpApi runs were incomplete. After fixing the exact-match fallback, one live Beelink fallback added no close offer. | Retire the SerpApi and benchmark controls from the daily app. Use the available alternatives when no exact match turns up. These small trials do not rule out better results from another provider on other products. |
| Direct eBay quote | The Official BIC Store showed a $13.49 10-pack with $0 Economy Shipping to the test destination. That was stronger shipping evidence than either search provider produced. | Retain the specific workflow that worked. Read the open eBay shipping panel and label the verified rate. |

See [AI comparison experiments](AI-IMPLEMENTATION.md) and [retailer-page audit](RETAILER-VERIFICATION.md) for the historical test details. Their workflow instructions apply to the earlier builds.

## Build and test

Run `npm test` and `npm run build`. The installed unpacked extension loads `dist/`. Use **Reload** on the Chrome extension details page after building. The runtime checks cover API scope and cost controls, source-backed results, ZIP and quantity validation, and Amazon variant selection.

[OpenAI model pricing](https://developers.openai.com/api/docs/models/gpt-6.1-sol) and [web search tool pricing](https://developers.openai.com/api/docs/pricing) apply to live comparisons.

## Version 2.0 verification

The live Beelink check on November 16, 2026 returned a 16 GB / 500 GB substitute at a reported $499 against the selected 24 GB / 500 GB Amazon item at $489. It showed the RAM difference, no exact match, and unknown ZIP shipping. The request cost an estimated $0.103.

The BIC live replay found the Official BIC Store at $13.49. The eBay reader verified free Economy Shipping to the test destination and the Amazon comparison showed the saved quote after the same listing reappeared in search. One intervening search omitted eBay. A primary-price fallback fixed quote reuse when the listing price was missing from structured data.

Version 2.0.1 passes 30 automated tests. See [Functional review](FUNCTIONAL-REVIEW.md) for the reliability changes and external project research. The BIC regression test covers a later search with the eBay offer omitted, quote expiration, duplicate prevention, and isolation by product and ZIP.

Version 2.0.2 uses the same OpenAI request to search by UPC (including zero-padded equivalents) and look for official brand storefronts. A fresh BIC test found the Official BIC Store on eBay at $13.49 as the top exact match. Shipping was unknown in the search. All 36 tests passed.

Version 2.1 adds product-page routes for Best Buy, Target, Walmart, Costco, Home Depot, Lowe’s, Newegg, eBay, Dell and Tractor Supply, alongside the Amazon reader. The shared reader requires structured metadata that identifies the displayed product or a URL-matched variant. Use **Compare prices** on eBay to start a search, or open its shipping panel to verify a quote. For other retailers, ZIP-specific shipping is shown only when the search finds it. No new retailer host permissions are required. The live Best Buy check read the $679 Beelink listing and kept the $539 smaller-SSD alternative distinct. Version 2.1.1 uses the larger green dollar-sign icon. All 39 tests passed.

Version 2.1.2 reads the visible selected item and current sale price on Walmart and Target. The four-product live check covered the BIC 10-pack, Lodge 10.25-inch dual-handle pan, Sony WH-1000XM6 in two colors, and Owala 24-ounce Read My Lips bottle. All selected prices were read correctly. All 41 automated tests passed. Direct shipping verification is currently implemented for eBay.
