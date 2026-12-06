# Timeline Showcase candidate

Scope: [issue 139](https://github.com/AnelPasic/optimalisering.oslo.noV3.3/issues/139). Based on Oslo main `bf67f828`. Only A1 `seo-systemet` changes presentation and gains three clearly labelled illustrations. Existing text, position, Golden width, A2 and all other page values are preserved. The generic layout also ships in MWS.

## Verified locally

- 11 focused Timeline schema/CMS/integration tests pass. New fields survive home, service and ordinary-page dispatch. Unsafe paths, missing alt, invalid crops and multiple images are rejected.
- `npm run check`: zero errors/warnings (17 existing hints). `npm run build`, including Pagefind, passes.
- Built `/seo/` and `/design-system/` checked in Chromium at 1440px/390px in `optimalisering` and `sunset`. All description text stays visible. Keyboard selection, `aria-pressed`, browser-search synchronization, reduced motion, independent instances, missing visual, long title and desktop/mobile resize pass. No horizontal overflow or page errors. Mobile content and images also checked with JavaScript disabled.
- Exact source comparison preserves all incoming SEO values except A1 layout and new images/captions. Existing static Timeline markup is unchanged. New sources and neutral fixtures match MWS; normal starter export includes all new files/media.
- 21 new copy values pass current punctuation/phrase checks. The repository-wide `npm run qa:copy` fails on pre-existing `lokal-seo.json` text containing `ikke bare`; this file and the audit are unchanged.

## Not acceptance

No manual Actions, production publication, merge or OWNER visual acceptance. The complete test suite, full-site accessibility audit and cross-browser matrix were not run for this scoped frontend change. Hosted branch CMS validation/save/reopen is reported separately from local serialization tests.

Section-only screenshots below omit the sticky header while capturing a tall element; source header behavior is unchanged.

[Desktop](desktop.png) | [Mobile](mobile.png)

![Desktop](desktop.png)
