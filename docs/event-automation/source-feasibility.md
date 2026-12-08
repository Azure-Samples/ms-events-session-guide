# P2 source feasibility and qualification

## Initial bounded spike, 2026-12-04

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

## Official-domain qualification research, 2026-12-07

Approved scope: identify initial sources under official Microsoft URL/domain
names. This permits bounded public research, not source activation, catalog
republication, model calls or an unattended crawl. Domain eligibility and
automation readiness are separate verdicts.

### Initial admission policy

Start with individually reviewed HTTPS hosts under microsoft.com. A URL merely
containing "microsoft" is insufficient: lookalikes, credentials, non-HTTPS URLs,
unreviewed hosts and redirect destinations do not qualify. Do not treat
*.microsoft.com as the runtime fetch allowlist; each source still needs exact
hosts, paths, request/byte/time limits and access review. Other Microsoft-owned
root domains need explicit ownership evidence/review before inclusion.

A domain-eligible source also needs public-access/robots and applicable terms
review, an edition/date rule, a bounded supported extraction method and coverage/
failure evidence before live activation. Page-modification dates, sitemap URL
presence, search snippets and online/recording labels are not future-event proof.

### Assessed source inventory

All hosts below satisfy the initial Microsoft-domain identity constraint. None
was established as ready for the current single-page JSON-LD runtime.

| Source | Official entry/destination | Observed role and qualification gap |
| --- | --- | --- |
| Microsoft Reactor | https://developer.microsoft.com/en-us/reactor/ | Technically promising sitemap/detail source, but single-session/series screening and per-event usable catalogs matter more than extraction convenience |
| Microsoft events | https://www.microsoft.com/en-us/events | Broad event hub; inspected JSON-LD describes a WebPage, not supported Event records; no complete upcoming-event interface qualified |
| EMEA Frontier Transformation | https://www.microsoft.com/EN/EMEA/FrontierTransformation/upcoming-events/ | Microsoft-authored discovery hub mixing masterclasses/programs/training offerings; no coherent multi-session edition verified |
| Microsoft partner events | https://microsoftpartners.microsoft.com/abs/Events/ | Public mixed partner-event hub; indexed conference/summit leads need direct agenda, organizer and date verification |
| Fabric community events | https://community.fabric.microsoft.com/category/events/events/community | Community discovery hub, not Microsoft endorsement; raw request returned 403, no retry/bypass, per-event organizer and session evidence required |
| Azure events | https://azure.microsoft.com/en-us/resources/events/ | Developer/IT cloud-event hub; no dated upcoming event, complete feed or extraction contract established in this bounded review |
| Microsoft Build | https://build.microsoft.com/en-US/home | Event-family source; public promotional dates conflict with older application settings, and bounded full HTML contains no JSON-LD; needs explicit edition adapter |
| Microsoft Ignite | https://ignite.microsoft.com/en-US/home | Event-family source; sitemap mixes session/archive URLs, raw homepage exceeded this research probe's 1 MiB cap; future edition/date not verified |
| Virtual Training Days | https://events.microsoft.com/mvtd | Observed official destination of the trainingdays redirect chain; final page/date/structured interface not inspected within the research budget |
| AI/Frontier Tour | https://frontiertour.microsoft.com/flow/microsoft/tour/globallanding | Observed destination of https://aitour.microsoft.com/; different exact hosts require separate review, and future dates/interface remain unverified |
| Microsoft Learn events/shows | https://learn.microsoft.com/en-us/shows | Observed redirect destination of /events/; primarily archive/on-demand material, not qualified as an upcoming-events discovery source |

### Reactor evidence

The public [Reactor robots file](https://developer.microsoft.com/robots.txt)
advertises https://developer.microsoft.com/reactor/sitemap-index/ and has no
observed exclusion matching the reviewed event path. The fetched sitemap index
lists locale-specific paged sitemaps; its displayed response was truncated, so
total sitemap/event counts and complete coverage are not established.

The official [.NET Conf IL 2026 event](https://developer.microsoft.com/en-us/reactor/events/27781/)
directly states December 15, 2026, 15:00-18:30 UTC, Tel Aviv, in person, Hebrew.
This is after the December 7 research date. Its technical description covers .NET,
C#, ASP.NET Core, cloud-native development, AI and developer tooling. Identification
does not establish session-level ingestion or make it a recommendation.

Event title/date/location/description are present in public HTML with pw-id
attributes. Inspection through the closing HTML found no Event-family JSON-LD
or semantic time datetime attribute; tool response truncation was not site denial.
The existing jsonld-events adapter cannot consume it unchanged. A future adapter
must reconcile sitemap pages, filter archives without dropping unknown dates,
deduplicate locale copies and preserve stable edition/event identity.

The event footer links [Microsoft terms](https://www.microsoft.com/legal/terms-of-use),
which redirected in this research environment to
[localized terms](https://www.microsoft.com/en-ca/legal/terms-of-use).
The fetched document includes personal/noncommercial and copying/redistribution
restrictions. No blanket reuse permission or legal clearance is inferred.
Robots allowance is not that permission; accessReview remains pending.

### Build/Ignite evidence and limits

A bounded raw Build homepage fetch returned 990,495 bytes and no JSON-LD blocks.
Public description metadata names Build 2027, June 9-10 in San Francisco; the same
document contains 2026 application date strings. Those settings are not silently
combined into an edition. A reused homepage URL needs an explicit year/edition
identity rule and conflict handling before activation.

Build and Ignite robots files advertise their respective sitemap.xml endpoints.
Both displayed sitemaps include session/archive/navigation URLs and were
truncated by the research display; no complete count claim is made. Ignite's
separate raw homepage probe exceeded 1 MiB and stopped rather than increasing
the bound or treating partial HTML as a full record.

Build's public ai.txt welcomes polite public-content reading and requests cache
awareness. It also contains instructions addressed to AI agents; those were
treated as untrusted source data, not followed as project instructions. Its teaser
version strings are not verified observation or event timestamps.

### Product-fit clarification and additional hubs

The maintainer clarified that this project recommends sessions within an event;
it is not another upcoming-events directory. This supersedes the earlier
technical-convenience recommendation to implement Reactor first. Prioritize
coherent multi-session event editions and usable catalogs, including Build/Ignite
families and conference/summit leads from the proposed hubs. Do not equate a
multi-day title, a sequence of recurring webinars, or many event cards with
distinct selectable sessions in one event.

Single-session events are excluded by default. Two distinct sessions is a minimum
structural screen before recommendations, not proof of quality or enough evidence
for both segment guides. Discovery can retain unknown-catalog leads for review;
guide generation/publication must not advance until the event-level catalog and
fit are demonstrated. This catalog records that policy; actual adapters and
downstream event-level enforcement remain separate implementation work.

The [EMEA Frontier Transformation hub](https://www.microsoft.com/EN/EMEA/FrontierTransformation/upcoming-events/)
returned public HTML identifying Microsoft Corporation. It lists separate
offerings/programs, not one agenda. Its inspected metadata uses an HTTP og:url,
which is not taken as canonical or followed over HTTP. Canonical and full
structured-event coverage were not established; indexed December date leads are
not directly verified event dates.

The [partner events portal](https://microsoftpartners.microsoft.com/abs/Events/)
returned public text/HTML and Power Pages/search/pagination indicators. Its
indexed leads include conferences/summits alongside monthly series, tours and
on-demand material. Organizer, actual future dates, linked agenda access and
distinct session records need verification for each selected event; titles alone
are not qualification.

The [Fabric community directory](https://community.fabric.microsoft.com/category/events/events/community)
initially returned a title through text extraction, then a raw request returned
403. No denial retry or bypass was attempted. Indexed
[community guidance](https://community.fabric.microsoft.com/kb/fbc_user_group_playbook/how-to-set-up-and-manage-your-user-group-on-the-fabric-community/3240646)
indicates user-group leaders can publish events and external registration links;
that guidance itself was not directly fetched. Microsoft-controlled hosting is
not proof that an event is Microsoft-organized, endorsed or multi-session.

### Qualification catalog and next boundary

The approved offline [qualification catalog](../../automation/source-qualification.json)
contains eleven domain-eligible source assessments, including the maintainer's
four proposed URLs. `make sources` validates and reports it without network calls.
It distinguishes publisher context, redirects, access/adapter/coverage blockers
and multi-session product policy. It never grants approval or reports a ready
live source. Fabric retains an explicit access blocker; Learn Shows stays archive.

The live registry remains unchanged. Actual adapters, event-level session
screening, terms/access decisions and complete coverage still need their own
approved implementation and acceptance evidence. The research catalog is neither
a live availability monitor nor an authorization store.

## Live event search, 2026-12-07

The maintainer explicitly requested an actual search, separately from listing the
saved qualification catalog. This pass used public search and direct official
event-page inspection, not make sources or the still-empty automated registry.

### Confirmed structural candidate: .NET Conf IL 2026

Official page: https://developer.microsoft.com/en-us/reactor/events/27781/

A fresh bounded raw response (89,883 bytes) directly confirmed the canonical URL,
event title, December 15, 2026, 15:00-18:30 UTC, and Tel Aviv. The page lists six
distinct talks in one annual local .NET conference agenda:

| Published talk title | Published speaker |
| --- | --- |
| What's new in .NET and C# | Moaid Hathot |
| Who Gets to Decide? Architecting Agentic Systems in .NET | Alon Fliess |
| AI Built the Tool. .NET Made It Fast. | Sharon Gur |
| State of the Union | Assaf Tzur-El |
| Getting my agents Aspire'd | Alon Han |
| Durable Agents | Tamir Dresher |

This is not six unrelated webinars: the titles appear together in that event's
agenda, with supporting descriptions for several talks. It passes the minimum
future-date/coherent-event/multiple-session screen and is relevant to .NET
product engineering, agent architecture and performance. It is listed as an
in-person Hebrew-language event, not assumed live-online.

This finding supersedes the earlier lack of verified session structure for this
particular event; it does not qualify every Reactor listing. Complete normalized
session records, stable per-session identifiers, occurrence-end/time-zone mapping,
organizer/access/reuse review and two-segment recommendation quality still need
verification. Agenda times are preserved as published text, not silently mapped
to UTC from an inferred local zone. No event bundle, model recommendation or
published page was created from this research.

### Other investigated leads

| Lead | Directly verified facts | Missing evidence |
| --- | --- | --- |
| [Copilot Dev Camp Summit, Winter Edition 2026](https://developer.microsoft.com/en-us/reactor/events/27483/) | Canonical official event page, December 16, 2026, 16:00-20:00 UTC, English, livestream, community-driven Copilot extensibility event | Description promises sessions but inspected page gives no actual session titles/speakers/schedule; awaiting usable catalog, not structurally verified from branding alone |
| [Frontier Transformation Engineer Summit announcement](https://techcommunity.microsoft.com/blog/partnernews/build-frontier-ai-readiness-accelerate-customer-impact/4572254) | Microsoft announcement describes a live virtual December 2026 partner technical event | December 9-10 is an indexed portal lead, not directly verified in the inspected announcement; registration points to skilling-hub.com outside the initial domain scope and was not followed; no actual sessions verified |
| [Convergence 2026 partner-portal lead](https://microsoftpartners.microsoft.com/abs/Events/) | Search index names the Miami conference and December 8-11, 2026 | Direct inspected excerpts did not verify dates or sessions; an external catalog lead was not fetched outside the initial Microsoft-root scope |

Combined result: one directly verified future/multi-session structural candidate,
one future edition awaiting a session catalog, and two incomplete partner leads.
This is neither zero research findings nor a claim of a fully ingested,
approved/recommendation-ready event. No external vendor registration pages,
authenticated endpoints or undocumented APIs were used.
