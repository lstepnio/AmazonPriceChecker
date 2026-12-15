# Price Checker

I wanted to know if I could get the same thing for less somewhere else. Turns out the hard part is **the same thing**.

In one test, I was looking at a Beelink mini PC with 24 GB of RAM and a 500 GB drive. Search turned up another Beelink with the same storage and only 16 GB of RAM. Price Checker flagged it as a substitute. That's the difference I want to see before I click Buy.

Price Checker is a Chrome extension that compares the item you've selected with up to five offers from other listings. It shows what matches, what changed, who's selling it, and whether there's a shipping quote for your ZIP code.

## Try it

With Node.js and npm installed, run these commands from the project root.

```sh
npm ci
npm run build
```

1. Open `chrome://extensions`, turn on **Developer mode**, choose **Load unpacked**, and select the generated `dist/` folder.
2. Open **Settings** in Price Checker. Save your OpenAI API key and U.S. ZIP code and grant API access if prompted.
3. Choose the size, color, or configuration you want on a supported product page. Open the extension. On eBay, choose **Compare prices**.
4. Expand an offer to check the evidence and open the seller's listing. **Known retailers only** filters by the site. A marketplace listing can still come from a third-party seller.

You can start on Amazon, Best Buy, Target, Walmart, Costco, Home Depot, Lowe's, Newegg, eBay, Dell, or Tractor Supply. Some pages don't expose enough product information to identify the selected item.

## What does “unknown shipping” mean?

It means the search didn't find an explicit rate for your ZIP code. A missing quote never counts as free shipping.

For an eBay offer in an Amazon comparison, follow the offer link, open **See details for shipping**, confirm the ZIP, and click the extension again. It reads the quote for one item directly from the open tab. The quote stays with that product and ZIP for 15 minutes, even if the next search misses the listing. A price change requires a fresh quote. For other retailers, check shipping on the seller's site.

## Search and cost

Each fresh comparison sends the selected product details and ZIP to OpenAI in one GPT-6.1 Sol request with web search. The model ranks the offers. The extension checks each link against the search sources and calculates totals in cents. It caches comparisons for 15 minutes. The local daily budget of about $5 uses estimated costs and reservations. Reading an eBay quote happens locally and uses no AI credits.

[Model pricing](https://developers.openai.com/api/docs/models/gpt-6.1-sol) · [Web search pricing](https://developers.openai.com/api/docs/pricing)

## Build and test

Run `npm test` for the automated checks and `npm run build` to rebuild `dist/`. Click **Reload** on the Chrome extension details page after rebuilding. Your saved key and ZIP carry forward when you update.

## What the experiments taught us

<details>
<summary>Product matching, search providers, and why shipping needs its own check</summary>

| Stage | What we observed | Decision for 2.0 |
| --- | --- | --- |
| Rule matching and manual AI review | Rules removed relevant candidates before AI saw them. Manual review of the survivors could not recover those offers. | Let AI handle product identity and ranking within the search request. |
| AI with SerpApi planning and retailer details | Low and Medium both passed 23 labeled examples, including color, capacity, and accessory differences. The final red Nerf run cost about $0.03, took 32 seconds, and reviewed 46 listings without finding a strong match with known shipping. | Keep distinctions between the same item, a variant, and a substitute. Use Low as the existing economical default. The fixture result does not establish real-world accuracy parity. |
| Retailer-page verification | Tractor Supply's listing showed the red Nerf 82184C2 was unavailable for delivery to the test destination even though the feed showed a delivered price. Across ten additional public listings, we saw useful specifications, seller and stock evidence, but no destination-specific quotes. | Require explicit ZIP evidence for shipping. Use retailer links for confirmation. |
| AI merchant recognition and weighted ranking | AI retained Dell when the known-retailer filter was enabled and identified its Twilight Blue Bose headphones as a color variant. Ranking penalties were subjective. | Keep the filter and concise evidence. Let AI weigh tradeoffs directly instead of applying fixed percentages. |
| Paired provider comparison and fallback | OpenAI surfaced plausible BIC and Beelink leads. Some Beelink matches had sold or differed in memory or storage. The paired SerpApi runs were incomplete. After fixing the exact-match fallback, one live Beelink fallback added no close offer. | Retire the SerpApi and benchmark controls from the daily app. Use the available alternatives when no exact match turns up. These small trials do not rule out better results from another provider on other products. |
| Direct eBay quote | The Official BIC Store showed a $13.49 10-pack with $0 Economy Shipping to the test destination. That was stronger shipping evidence than either search provider produced. | Retain the specific workflow that worked. Read the open eBay shipping panel and label the verified rate. |

See [AI comparison experiments](AI-IMPLEMENTATION.md) and [retailer-page audit](RETAILER-VERIFICATION.md) for the historical test details. Their workflow instructions apply to the earlier builds.

</details>

## Version 2.0 verification

<details>
<summary>Live comparisons and regression tests through version 2.1.2</summary>

The live Beelink check on November 16, 2026 returned a 16 GB / 500 GB substitute at a reported $499 against the selected 24 GB / 500 GB Amazon item at $489. It showed the RAM difference, no exact match, and unknown ZIP shipping. The request cost an estimated $0.103.

The BIC live replay found the Official BIC Store at $13.49. The eBay reader verified free Economy Shipping to the test destination and the Amazon comparison showed the saved quote after the same listing reappeared in search. One intervening search omitted eBay. A primary-price fallback fixed quote reuse when the listing price was missing from structured data.

Version 2.0.1 passes 30 automated tests. See [Functional review](FUNCTIONAL-REVIEW.md) for the reliability changes and external project research. The BIC regression test covers a later search with the eBay offer omitted, quote expiration, duplicate prevention, and isolation by product and ZIP.

Version 2.0.2 uses the same OpenAI request to search by UPC (including zero-padded equivalents) and look for official brand storefronts. A fresh BIC test found the Official BIC Store on eBay at $13.49 as the top exact match. Shipping was unknown in the search. All 36 tests passed.

Version 2.1 adds product-page routes for Best Buy, Target, Walmart, Costco, Home Depot, Lowe’s, Newegg, eBay, Dell and Tractor Supply, alongside the Amazon reader. The shared reader requires structured metadata that identifies the displayed product or a URL-matched variant. Use **Compare prices** on eBay to start a search, or open its shipping panel to verify a quote. For other retailers, ZIP-specific shipping is shown only when the search finds it. No new retailer host permissions are required. The live Best Buy check read the $679 Beelink listing and kept the $539 smaller-SSD alternative distinct. Version 2.1.1 uses the larger green dollar-sign icon. All 39 tests passed.

Version 2.1.2 reads the visible selected item and current sale price on Walmart and Target. The four-product live check covered the BIC 10-pack, Lodge 10.25-inch dual-handle pan, Sony WH-1000XM6 in two colors, and Owala 24-ounce Read My Lips bottle. All selected prices were read correctly. All 41 automated tests passed. Direct shipping verification is currently implemented for eBay.

</details>
