# Functional review of Amazon Price Check 2.0.1

The first improvements address loss of verified evidence and incorrect product or ZIP association. The single OpenAI discovery request and explicitly opened eBay shipping panel remain the two main steps. The last live BIC test established $13.49 with free Economy Shipping to the test destination. This release was loaded in Chrome and tested with fixtures for failure and ZIP changes. A fresh live shopping run was outside this verification pass.

| Finding | Effect | Action |
| --- | --- | --- |
| A pending check was keyed by eBay listing alone | Opening the same eBay listing from two different Amazon comparisons could overwrite the association. | Bind the action to the specific eBay tab and listing. Consume the association when the quote is saved. |
| Search errors cleared the popup before the quote could render | A confirmed 15-minute quote disappeared when the API failed. | Render an eligible saved offer with the search error. Failed searches do not replace the search cache. |
| The popup timestamp came from AI search | Users could mistake a saved quote for shipping checked again at search time. | Show the independent verification time and ZIP in the offer details. |
| Settings could change while a search was running | Results for the old ZIP could finish after the new ZIP was saved. | Recheck ZIP and Amazon selection before delivery. |
| Concurrent searches rewrote the same cache map | One result could overwrite another and cause a later paid request. | Serialize cache writes. |
| The rendered eBay price could disagree with structured metadata | The stale item price could prevent reuse or attach a quote to the wrong price. | Prefer the visible primary USD price, with the structured offer as fallback. |

## Lessons from existing projects and standards

- **Keepa.** Its product request has a freshness control and independent history retrieval. We adopted explicit observation time for shipping and kept cached evidence separate from a new search. A price-history integration would add data and credentials without resolving destination-specific shipping. [Keepa product request source](https://github.com/keepacom/api_backend/blob/master/src/main/java/com/keepa/api/backend/structs/Request.java)
- **changedetection.io.** Its API supports both JSON-LD price tracking and browser steps, reflecting that published product data and interactive page state are different inputs. We kept the eBay reader bounded to the user-opened shipping panel. General polling and a browser-script registry would add ongoing maintenance to a click-to-check utility. [changedetection.io API specification](https://github.com/dgtlmoon/changedetection.io/blob/master/docs/api-spec.yaml)
- **Google merchant structured data.** Product variants, concrete offers, and shipping regions are distinct. A product-group price or country-level shipping rule cannot resolve the price of a selected variant delivered to a particular ZIP. [Product variants](https://developers.google.com/search/docs/appearance/structured-data/product-variants) · [Merchant listings](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing)

## Remaining priorities

1. Build a small set of recorded public product-page fixtures across ambiguous variants, seller changes, and unavailable stock. Test real search outputs against those observations before changing models or adding providers. Start with BIC, Beelink and the Nerf case. Score exact-match precision, saved-quote retention, and correct treatment of missing shipping.
2. Consider a second retailer-specific quote reader only after a repeatable live purchase-page workflow is confirmed. Prior runs showed that product markup and general free-shipping policies rarely prove destination-specific delivery.
3. Search discovery remains variable. A verified quote does not establish ongoing stock or that no better retailer exists, and the app keeps the 15-minute window as a practical limit.

The approved helper router could not open its lock file in this sandbox. The review and changes were completed in the main session without independent worker review.
