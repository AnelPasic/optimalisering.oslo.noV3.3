# DataComparison

A CMS-authored comparison of 2–6 alternatives, with one shared definition per row. This is a data display, not a calculator or a pricing/proof authority. No SEO-specific fields or new dependencies are required.

## Editing

Add **DataComparison** to a page's ordered section list. Set a unique section anchor, heading and optional eyebrow/introduction. Use the existing section surface and heading alignment controls. Leave visibility empty to publish; choose Hidden to retain the source without rendering it.

1. Add 2–6 options. Each has a stable, unique `id`, title and optional description. The list length determines the desktop column count.
2. Add shared rows. Enter each row label once, then one value for every option ID. Reordering options or values preserves the associations. Renaming an option ID requires updating its value references.
3. Choose Text, Number, Percentage, Meter or Stat. Text requires `text`; other presentations require a numeric `value`. The optional unit can be shared by a row or overridden per value. Percentages use `%` by default.
4. Meter rows always show a bar. Percentage, number and Stat rows can also enable `showMeter`. The common row maximum is either explicitly authored, 100 for percentages, or the highest value in that row. An all-zero row uses a maximum of 1. Meter values must be nonnegative and cannot exceed the common maximum. Never compare differing units on the same meter row.
5. Optional semantic colors use the existing daisyUI theme. Cell color overrides row color. Stat surfaces use the matching content color; ordinary numbers remain readable in the normal text color. Colors never replace visible labels and values.
6. Add optional summary Stats, explanation, display-only formula and named source links. Summary numbers and formulas are authored, not automatically calculated or executed. Keep them consistent with the data and clearly identify illustrative examples.

All numeric fields store JSON numbers, including decimals. Row and option IDs must be unique. Every row must cover the complete option set, without unknown or duplicate references. Malformed data fails schema validation/build instead of silently dropping values. Source links accept root-relative paths and HTTP(S), excluding credentials and executable URLs. All prose is escaped plain text.

## Minimal source example

```json
{
  "_block": "dataComparison",
  "id": "comparison",
  "heading": "Compare the alternatives",
  "dataComparison": {
    "options": [
      { "id": "one", "title": "Alternative one" },
      { "id": "two", "title": "Alternative two" }
    ],
    "rows": [
      {
        "id": "availability",
        "label": "Availability",
        "presentation": "text",
        "values": [
          { "optionId": "one", "text": "Included" },
          { "optionId": "two", "text": "Optional" }
        ]
      },
      {
        "id": "capacity",
        "label": "Capacity",
        "presentation": "stat",
        "unit": "units",
        "showMeter": true,
        "maximum": 100,
        "values": [
          { "optionId": "one", "value": 40 },
          { "optionId": "two", "value": 80 }
        ]
      }
    ]
  }
}
```

## Rendering and accessibility

`DataComparison.astro` uses native daisyUI `stats`, `stat`, `stat-title`, `stat-value`, `stat-desc`, `list` and `list-row`. Shared `stat-value` typography remains authoritative; no local font scale, palette or CSS file is added. Section spacing, shell, surface choices and `rounded-box` follow the existing design system.

At 900px and above, Tailwind Grid/subgrid aligns option headings and corresponding rows even with long titles or descriptions. Below 900px, complete option lists stack with all row labels retained. No horizontal scrolling or JavaScript is required. The progress component's visual track is reused on a labeled `role="meter"` element for a static measurement, with min/max/current values and readable value text. It does not use progressbar semantics or animation.

The `/design-system/#data-comparison-demo` gallery includes the requested fictional solar-shading illustration. Its final row has values 5, 20 and 36 on a shared maximum of 36. The demonstration is explicitly labeled illustrative and is independent of commercial proof.

## Verification

- `node --test tests/data-comparison.test.mjs tests/data-comparison-integration.test.mjs`
- `npm run check` and `npm run build`
- Inspect the affected page and gallery on desktop/small mobile and both existing themes. Check row alignment, long labels, meter scale, visible numbers, contrast and keyboard-accessible source links.

The integration tests exercise configured field projection, actual temporary JSON save/reopen, schema reparse and page-builder dispatch. This is a file-based CMS contract test, not evidence of an authenticated hosted Pages CMS save. Owner inspection of the published demonstration remains separate from automated checks.
