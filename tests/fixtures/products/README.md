# Observed product-page facts

These narrow fixtures record public listing facts and the BIC shipping panel shown for quantity one. The markup used by the tests is reconstructed around the observed fields and selectors. It contains no full page dumps, account content, cookies or credentials.

- BIC: Amazon ASIN B086R3LFBW and eBay listing 164148734330. The eBay 13-digit identifier includes a leading zero. Its remaining digits match the Amazon UPC. The shipping panel is a live observation for the test destination, not a general eBay shipping policy.
- Beelink: Amazon ASIN B0CFDPLMNM is the 24 GB / 500 GB selection. The Best Buy listing names a 1 TB SSD, and the live search reported conflicting RAM fields. The SSD difference alone rules out an exact configuration match.
- Nerf: Amazon ASIN B08P29SC84 has the red selection. Tractor Supply lists a different manufacturer part number. Red color and the same product family are insufficient to confirm exact identity. An earlier direct check showed delivery unavailable to the test destination.

The fixture tests exercise data extraction, quote parsing, and rendering of a saved quote after a simulated provider error. The live comparisons evaluate model discovery and presentation separately. Stable facts such as pack count and capacity are useful across runs. Prices, stock and shipping quotes are observations that can change.

Destination ZIP values in the published fixtures are synthetic replacements. Recorded prices and shipping observations are historical and do not establish availability at the synthetic destination.
