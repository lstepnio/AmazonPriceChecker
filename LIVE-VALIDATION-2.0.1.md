# Live validation of version 2.0.1

November 16, 2026. Shipping destination the test destination. Prices in USD, before tax.

| Amazon selection | Live search in Chrome | Shipping |
| --- | --- | --- |
| BIC Maxi assorted 10-pack, $13.49 | Both queries omitted the known official eBay listing. Both returned the BIC Store on TikTok Shop at $17.54 as a match. | Search left shipping unknown. Opening the official eBay listing independently and using the extension confirmed $13.49 plus $0 Economy Shipping. |
| Beelink SER5 MAX 24 GB / 500 GB, $489 | No exact match. The $679 Best Buy marketplace offer was unconfirmed. Its title says 1 TB and the response noted conflicting RAM fields. | Unknown. |
| Red Nerf Vortex Aero Howler, $12.47 | Two offers labeled same item. Lifestyles Sports at $15.99 cited the matching UPC, which is visible on the retailer page. The eBay offer at $19.97 cited matching model and UPC. | Unknown for both. Dispatch timing does not establish a shipping charge. |

The live BIC test revealed a discovery miss despite the direct quote working. A direct eBay check entered from outside the Amazon offer list does not establish the product association for a saved comparison, so this run could not exercise a fresh live save and subsequent real outage. The controlled worker and popup tests simulate HTTP 503 with the recorded BIC quote associated. They confirm the failure and quote appear together, the quote expires after 15 minutes, and other products are excluded.

The fixtures are curated listing observations and minimal markup, with the evidence limits documented in their README. They do not claim to measure model precision across retailers. No production code changed.
