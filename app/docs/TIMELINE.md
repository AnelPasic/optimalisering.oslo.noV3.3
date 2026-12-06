# Timeline

`TimelineSection.astro` is a Pages CMS section for an ordered process or chronological sequence. It uses native daisyUI `timeline`, `timeline-vertical`, `timeline-start`, `timeline-middle`, `timeline-end` and connecting `hr` elements. It adds no dependency, custom CSS file, palette, tracking or dashboard integration.

## Editing

Add **Timeline** to the page's ordered section list. Choose a unique section anchor, heading and optional eyebrow/introduction. Existing section surface and heading alignment controls follow theme defaults. Hidden retains the source without rendering it.

- **Split:** left-aligned labels share a fixed 12rem time column at desktop widths, aligned with the section's left content edge. Native Timeline column variables leave the remaining width for content. Icons have theme-based spacing, and connecting lines use the inherited foreground at 50% opacity for visibility in the current theme. Small screens retain the compact layout.
- **Alternating:** complete entries alternate sides on desktop.
- **Compact:** all entries stay on one side.
- **Showcase:** complete numbered steps on the left and one selected illustration on the right at desktop widths. Click or focus a heading to select its visual. On mobile each illustration follows its own step. Without JavaScript the complete list, descriptions and illustrations remain readable. This layout uses native daisyUI List, Card, Badge and Button, with existing spacing, radius and typography. `boxed` applies to the ordinary Timeline layouts.

Small screens use native `timeline-compact`. Optional boxes use native `timeline-box`, the active theme's surface/radius and existing typography tokens.

Each of 1–30 entries has a required label (for example a week, date or phase), heading, optional Markdown description, optional Phosphor Regular icon name and semantic icon color. Labels are free text, not fabricated machine dates. Blank icons show a neutral circle; markers do not imply completion. Entries render in CMS array order and can be reordered. Rich text uses the existing safe Markdown renderer. Arbitrary classes or HTML are not accepted.

The neutral gallery at `/design-system/#timeline-demo` documents the component. Customer schedules belong to the customer page, not the shared fixture. Weekly descriptions are authored delivery plans, never automatic ranking/result guarantees. Mentioning a dashboard does not create or connect one.

## Verification

`node --test tests/timeline.test.mjs tests/timeline-integration.test.mjs`, `npm run check` and `npm run build` cover structure and dispatch. The CMS test projects configured fields, saves/reopens a temporary JSON file and reparses its schema; this is distinct from an authenticated hosted Pages CMS save.

Inspect representative desktop/mobile widths and the existing themes for long labels, native line/icon placement, optional boxes, chronological reading order and no horizontal overflow. Markers and connecting lines are decorative; the ordered list retains all labels and descriptions.

Reference: [native daisyUI Timeline](https://daisyui.com/components/timeline/).

## Showcase media and interaction

Each item optionally accepts `image` and `caption`. `image` reuses the Card max-one image list/object schema, local `/images/` paths, required alt text and 0–100 crop values. In Pages CMS select from **Bilder til Cards**, which stores files in `public/images/cards` (under `app/` in Oslo). Remove the image row to clear it. Caption uses the existing safe Markdown renderer. Missing/unavailable media leaves the item's text visible and its unnecessary selection button disabled. No arbitrary CMS markup or script is accepted.

The renderer moves the same visual nodes into a desktop panel and returns them to their ordered items below 64rem. Controls are ordinary buttons, not a tablist: all descriptions remain visible, and Tab/Shift+Tab plus Enter/Space use normal button behavior. `aria-pressed`, `aria-controls` and a visible border identify selection without relying on color. Browser find-in-page reveals an inactive caption through `hidden="until-found"`/`beforematch` where supported; other browsers use ordinary hidden-panel selection. No auto-advance, observer, tracking or scroll hijacking. The short opacity transition respects reduced motion. Instances have separate state and section-derived IDs.

See `/design-system/#timeline-showcase-demo` for a neutral, editable demonstration. Its images are illustrations, not live status, evidence of performance or an available customer portal. Replace these with approved assets in the same CMS controls. Existing Split/Alternating/Compact markup is unchanged.

Focused checks: `node --test tests/timeline.test.mjs tests/timeline-showcase.test.mjs tests/timeline-integration.test.mjs`. Local serialization tests are distinct from hosted Pages CMS acceptance. Follow Modern Web Guidance for progressive enhancement, browser search and reduced-motion behavior; no additional dependency is required.
