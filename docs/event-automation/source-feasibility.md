# P2 source feasibility: first bounded spike

Date: 2026-12-04. Read-only research; no production adapter/source registry entry
approved, no event bundle generated. This assessment is not permission to ingest
or republish source content.
The later generic JSON-LD discovery and normalized-page ingestion implementations
do not establish support for these specific Microsoft sites. The live registry
remains empty; fixture success is not source qualification.

## Verified observations

| Source | Observation |
| --- | --- |
| https://www.microsoft.com/en-us/events | Raw HTML is accessible; featured Ignite 2026 content is labeled available on demand, not upcoming |
| https://www.microsoft.com/en-us/events/search-catalog | Client-driven search component; a POST-method marker is not a documented catalog API. No endpoint/pagination contract qualified |
| https://build.microsoft.com/en-US/home | Public promotional metadata advertises a 2027 edition, but embedded application settings include 2026 scheduler/registration data. Do not combine them into a fabricated edition |
| https://build.microsoft.com/sitemap.xml | Accessible XML urlset with home/archive/session links. Sitemap URLs alone do not supply upcoming-edition dates |
| https://build.microsoft.com/robots.txt | Allows public crawling and advertises the sitemap |
| https://build.microsoft.com/ai.txt | Welcomes public-content agents with polite rates and cache/ETag handling; not a blanket content-reuse license |

Build sitemap + canonical homepage is a promising bounded, single-family
discovery adapter. Exclude session URLs from discovery; catalog ingestion remains
a separate capability. Detect edition/date conflicts and emit needs-review
instead of choosing the most convenient configuration field.

The research tool's sitemap output was truncated. Full XML closing-document
validation, counts, sitemap-index handling, response limits and edition coverage
have not been established. Fetching one sitemap cannot prove coverage of all
Microsoft events. Public response metadata/version strings are not verified
historical timestamps.

## Qualification work remaining

1. Establish applicable access/reuse terms.
2. Retrieve/reconcile the complete sitemap within enforced network bounds.
3. Pin an edition-specific metadata rule and independent fixtures; cover the
   observed stale-config/promotion mismatch as a regression.
4. Prove exact host/redirect/DNS/IP/rate limits in the P2 fetch boundary before
   consuming the source definition. A syntactically valid P1 source is not access
   approval.
5. Broader Microsoft directory discovery needs its own proven interface; do not
   infer a private endpoint from page configuration.

This records a partial source spike, not completed DISC-001..005 implementation.
No live source is enabled, and no catalog or guide completeness claim is made.
