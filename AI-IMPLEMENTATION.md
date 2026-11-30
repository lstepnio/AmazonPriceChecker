# AI comparison implementation and evaluation

Date: 2026-11-16. Version: 1.4.0.

## Diagnosis

The previous flow formed an oversized query from Amazon marketing copy, removed candidates using brittle title matching, then offered a manual GPT-4o-mini review of at most eight surviving titles. AI could neither recover discarded candidates nor surface a strong match. Model choice alone could not solve that architecture.

The new flow uses AI for concise search planning and evidence-based candidate assessment. Candidate generation uses two complementary searches. AI evaluates candidates before the old semantic rejection filters. Explicit invalid-price, unavailable and conditional-purchase safeguards remain deterministic. Review runs in the service worker rather than the transient popup, and successful results include the AI assessments in the session cache.

## Model and setting

GPT-6.1 Sol, Standard service. Low reasoning for two-query planning; Medium for both candidate and retailer review. The initial default is conservative and explicit, not an assertion that Medium is empirically optimal. No automatic upgrade to premium models or higher reasoning.

Published prices used for estimates: $2 per million uncached input tokens and $10 per million output tokens, including reasoning. Cached-input discounts are deliberately ignored in the displayed estimate. Source: https://developers.openai.com/api/docs/models/gpt-6.1-sol

## Experiment 1: identical-evidence reasoning comparison

22 hand-labeled text cases, 3 products, 6 API requests. Labels and prompts fixed before the live run. Saved Chrome key used by the extension; no key exported.

| Setting | Correct | False strong matches | Missed strong matches | Total API time |
| --- | ---: | ---: | ---: | ---: |
| Sol Low | 22 / 22 | 0 | 0 | 15.965 s |
| Sol Medium | 22 / 22 | 0 | 0 | 15.468 s |

Combined estimated token cost: $0.027798. This measures classification of supplied text, not retrieval recall or truth of retailer data. Each setting ran once, so timing differences are noise. There is no demonstrated accuracy benefit for Medium on this corpus. Retaining Medium for heterogeneous live listings is provisional; a larger held-out comparison could justify Low as the default.

## Quality boundaries

- Decisions must cite exact substrings from the relevant candidate's evidence. Invalid schema, absent/duplicate indices, incomplete output and invented quotations fail closed.
- Missing selected variants remain possible. Conflicting manufacturer numbers are unresolved unless evidence connects them. Retailer SKU differences alone are not treated as product conflicts.
- Shared Google product-group titles cannot independently establish a retailer-specific variant. They stay tentative even when the group appears identical.
- Product prices, shipping totals, availability and seller reputation are not model-generated. Domain familiarity is explicitly labeled as such.
- A maximum of 24 candidates per stage and three detailed product groups bounds cost and latency but limits recall. No claim of exhaustive internet coverage.

## Next evaluation stage

Use 8-12 held-out products across toys, electronics, clothing sizes, grocery packs and replacement parts. Label actual retailer pages, including no-match cases, before comparing settings. Track strong-match precision, missed valid offers, availability conflicts, shipping unknown rate, total SerpApi calls, OpenAI token cost and end-to-end latency. Repeat runs to measure variance. Do not promote a cheaper or more expensive setting based on the training fixtures alone.

For unresolved offers, the largest likely quality gain is richer retailer evidence: explicit model/UPC, selected variant, sold-by identity, and a ZIP-specific delivery quote. Add a supported retailer data source or explicit user-triggered retailer-page verification before claiming these facts. Extra reasoning tokens cannot substitute for that evidence.

## Live findings that changed implementation

Initial live checks of Amazon ASIN B08P29SC84 showed that unquoted queries were broadened into unrelated Nerf blasters. They also exposed unstable classification of the same Black/Red listing against Amazon's Red selection. Search planning now quotes the distinctive product line and prefers a supplied UPC for the complementary query. Composite colors containing the selected color remain uncertain unless evidence resolves the difference. The live color case was added to fixture version 2, bringing the corpus to 23 cases.

Retailer detail requests now use SerpApi's supported `more_stores=true` to retrieve additional stores without another request. API documentation: https://serpapi.com/google-immersive-product-api

The popup includes a collapsed comparison-details section containing the actual search queries and decision explanations, so omitted products can be audited without cluttering the main results.

## Experiment 2: expanded regression corpus

Fixture version 2 adds the live Black/Red ambiguity case. Both Sol Low and Medium classified all 23 cases correctly, with zero false strong matches and zero missed strong matches. Total API time: Low 16.558 seconds, Medium 15.703 seconds. Combined estimated token cost: $0.029758. This remains a one-run diagnostic comparison, not evidence of universal accuracy or a significant latency difference.

The revised retrieval flow pairs a quoted identifier with the brand instead of submitting a bare UPC, and ranks the interleaved search pool by brand, model, product-name and variant evidence before applying the 24-candidate limit. Missing variants are not discarded. This prevents unrelated numerical-query results from consuming half of the AI review slots. Detail acquisition similarly prioritizes product evidence before price.

Validation: TypeScript and Vite build passed; 74 unit/integration tests passed. Coverage includes automatic AI invocation, cache reuse, spend reservation before network access, message-origin checks, partial-failure retention, source quotation validation and candidate prioritization.

## Final live verification

The installed Chrome extension version 1.4.0 completed a fresh check on the selected Red Nerf Vortex Aero Howler, ASIN B08P29SC84, at approximately 4:22 PM America/Denver on 2026-11-16. Amazon item price read as $12.47; shipping remained unknown because its terms were conditional.

Final run: 46 listing assessments across search and retailer stages, 26 rejected mismatches, 20 retained tentative offers, estimated OpenAI token cost about $0.030, elapsed 31.8 seconds. No API warning was displayed. There were no strong matches with known shipping, so the app made no cheaper delivered-price claim. Review counts include multiple stages and are not counts of unique physical products.

This confirms automatic execution, source-based filtering and bounded cost in the user's Chrome profile. It does not verify retailer checkout availability, establish real-world precision/recall, or demonstrate that the lowest available price was found. Those remain the priorities for the next evaluation stage.
