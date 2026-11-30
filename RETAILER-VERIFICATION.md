# Retailer verification

From an Amazon comparison, expand an offer and choose **Open for verification**, or paste a retailer product URL into the verification field. On the retailer tab, reopen the extension. Set the delivery ZIP on the retailer page if needed and reopen or refresh the extension report. The report reads the selected page locally under Chrome's existing active-tab permission. It keeps the retailer result separate from the shopping-feed comparison. It does not submit checkout forms.

The verifier reads the displayed product's structured listing when the heading identifies one product and the product identifies a single offer. It reports product identifiers, listed seller, listing availability and price independently. A published shipping rate must name the exact ZIP and be an unconditional USD rate on an in-stock offer. Delivery and pickup are distinct. Tractor Supply's visible ZIP-specific delivery rejection overrides a published rate. Stores that expose a quote only in a cart or checkout remain unresolved.

## November 16, 2026 validation

**Live extension test in Chrome.** Starting from Amazon ASIN B08P29SC84, the comparison feed showed $19.78 including reported shipping for its lowest strong match. The direct [Tractor Supply red 82184C2 listing](https://www.tractorsupply.com/tsc/product/nerf-nerf-vortex-aero-howler-red-82184c2-2461035) showed delivery unavailable at the test destination. The extension reported the same unavailability, unknown shipping, unconfirmed seller and unresolved exact variant. The Amazon model is F2875 and the retailer page identifies 82184C2. The retailer page also showed stock for pickup at a selected store, which the verifier did not use as delivery stock.

**Public page audit.** Ten products were randomly drawn without replacement from a judgment-selected pool of 16 mainstream products using a seeded shuffle (20261116). This is a convenience sample. These were retailer-page inspections, separate from the live Chrome extension test. Public pages may reflect default destinations or cached content. No the test destination-specific quote was established on these ten public captures.

| Sample | Retailer evidence observed |
| --- | --- |
| Ninja AF101 | [Home Depot](https://www.homedepot.com/p/307348719) identifies the AF101 and 4 qt size. |
| Nintendo Switch 2 + Mario Kart World | [Target](https://www.target.com/p/-/A-1013129025) identifies the bundle and lists it in stock without ZIP evidence in the capture. |
| LEGO Rivendell | [LEGO Shop](https://www.lego.com/en-us/product/the-lord-of-the-rings-rivendell-10316) identifies set 10316 and shows a conditional store-wide shipping promotion. |
| Logitech MX Master 3S | [Best Buy](https://www.bestbuy.com/product/logitech-mx-master-3s-wireless-usb-a-laser-mouse-with-ultrafast-scrolling-wireless-black/J7H7ZY8XTK) identifies 910-006556 and calls it black. A model lookup is needed to reconcile the sampled Graphite label. |
| Instant Pot Duo 6 qt | [Target's near match](https://www.target.com/p/-/A-94612737) is Duo Plus. Treat it as a different edition from Duo. |
| Dyson V8 Origin Red | [Target](https://www.target.com/p/-/A-85269288) identifies the red Origin and lists it in stock without ZIP evidence in the capture. |
| Apple AirPods Pro 3 | [Best Buy](https://www.bestbuy.com/product/apple-airpods-pro-3-white/JJGCQLYK5F/sku/6376563) identifies the white Pro 3 and shows a shipping section. |
| Anker 735 Nano II 65 W | [Anker](https://www.anker.com/products/a2667) identifies A2667 and shows stock and general free-shipping copy. |
| Bose QuietComfort Black | [Best Buy](https://www.bestbuy.com/product/bose-quietcomfort-headphones-noise-cancelling-black/13051189) identifies the black headphones and shows a shipping section. |
| Sony WH-1000XM6 Black | [Best Buy](https://www.bestbuy.com/product/sony-wh1000xm6-best-wireless-noise-canceling-headphones-black/J7XSRH5RCF/sku/6620467) explicitly lists Best Buy as seller. |

TypeScript and Vite build passed. 77 automated tests passed, including exact-ZIP rate extraction, rejection of ambiguous sellers and the Tractor Supply pickup-versus-delivery regression. The public audit does not qualify ten complete extension runs or demonstrate checkout-quote coverage.
