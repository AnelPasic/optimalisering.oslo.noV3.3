# Timeline Showcase candidate

Scope: [issue 139](https://github.com/AnelPasic/optimalisering.oslo.noV3.3/issues/139). Based on Oslo main `bf67f828`. Only A1 `seo-systemet` changes presentation and gains three clearly labelled illustrations. Existing text, position, Golden width, A2 and all other page values are preserved. The generic layout also ships in MWS.

## Verified locally

- 11 focused Timeline schema/CMS/integration tests pass. New fields survive home, service and ordinary-page dispatch. Unsafe paths, missing alt, invalid crops and multiple images are rejected.
- `npm run check`: zero errors/warnings (17 existing hints). `npm run build`, including Pagefind, passes.
- Built `/seo/` and `/design-system/` checked in Chromium at 1440px/390px in `optimalisering` and `sunset`. All description text stays visible. Keyboard selection, `aria-pressed`, browser-search synchronization, reduced motion, independent instances, missing visual, long title and desktop/mobile resize pass. No horizontal overflow or page errors. Mobile content and images also checked with JavaScript disabled.
- Exact source comparison preserves all incoming SEO values except A1 layout and new images/captions. Existing static Timeline markup is unchanged. New sources and neutral fixtures match MWS; normal starter export includes all new files/media.
- 21 new copy values pass current punctuation/phrase checks. The repository-wide `npm run qa:copy` fails on pre-existing `lokal-seo.json` text containing `ikke bare`; this file and the audit are unchanged.
- Authenticated Pages CMS on `anel/139-timeline-showcase`: image crop 50 -> 51, Save, reload and reopen confirmed 51 with the Showcase choice and caption retained and zero validation errors; restored to 50 and saved again. Git readback confirms preservation of every candidate value. The CMS added four empty optional `image: []` fields in A2; these harmless defaults were removed from the final patch to retain A2's exact source. MWS's upstream repository has no root editor config; its starter/export CMS evidence remains local serialization.
- The automatic PR check found two existing pinned PageList title choices out of sync with current page SEO titles. Regenerated those labels through `sync-page-list-select.mjs`; both PageList choices (17) and CMS URL suggestions (19) pass their checks, without changing page content or URLs.

## Not acceptance

No manual Actions, production publication, merge or OWNER visual acceptance. The complete test suite, full-site accessibility audit and cross-browser matrix were not run for this scoped frontend change. The authenticated branch CMS save is distinct from deployment; no externally hosted preview was verified.

Section-only screenshots below omit the sticky header while capturing a tall element; source header behavior is unchanged.

[Desktop](desktop.png) | [Mobile](mobile.png)

![Desktop](desktop.png)
