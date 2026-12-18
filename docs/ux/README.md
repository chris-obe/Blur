# blur · UX decisions and verification

Three reviewers inspected the same 34 screenshot and measurement pairs from `eb22b02`. We built one set of changes at `a5f6002` and repeated the captures. Each set covers eight states at 390 × 844 and 1440 × 900 in light and dark themes, plus two light Compare states at 1024 × 768. Chromium rendered the production build with intercepted data. The album editor used a second build with a simulated signed-in owner. Flat placeholders remove the influence of photographic quality.

## Review quality

The [PRD](../uplift-prd.md) defines the stories. These are independent assessments of the same release, so their scores do not form a progression. Each score is the unweighted mean of eleven categories. All three sums check out.

| Review | Recalculated score | Where the review helped and where it needed checking |
| --- | ---: | --- |
| [Astra 6.3](01-astra.md) | 74 ÷ 11 = 6.73 | Best distinction between a measured failure and a design goal. The 8px label gap versus 12px group gap missed the half-distance target without reversing proximity. The document width check missed overflow inside the editor. |
| [Opus 5.5](02-opus.md) | 68 ÷ 11 = 6.18 | Traced the mobile editor failure to its nested scrolling panes. Correctly identified the obstructed curve origin. That box was the idle distance legend. The active Summary already occupied the upper left. |
| [Google Neon](03-neon.md) | 67 ÷ 11 = 6.09 | Identified valuable details in disabled controls, dark-mode emphasis and mobile photo inspection. Some raw box intersections were outside a scroll viewport. Disabled-control contrast is a usability goal here. It does not have the same WCAG requirement as active controls. |

## Fourth evaluation

[The independent fourth review](04-final.md) scored the revised build 94 ÷ 11 = **8.55/10**. Astra scored the new captures before reading the earlier reviews. The original Astra assessment scored 6.73. These are expert judgements on simulated tasks, without user testing.

The fourth review exposed two gaps the automated size scan missed. The first phone photo started at y=763 and the navigation started at y=791. The framing selector inherited a decorative border through a nested element. In a targeted follow-up we placed collapsed rails side by side, separated the two pairs of mode controls by 16px, and kept a single toolbar Upload action for populated albums below 640px. Empty albums still show the upload instructions. At 390px the first 171px photo now starts at y=517 and ends at y=688. The caption also fits. At 320px the larger single-column image still extends slightly below the fold.

We also moved the default border rule into the CSS base layer so component borders work, increased chart ticks to 11px and added a regression assertion for the computed framing-selector border. Chromium and WebKit passed picker activation, rail toggling and a check for intersecting tick labels at 320, 390 and 1440px. The computed edges matched the theme tokens in both engines. These checks followed the score and did not change it.

## Decisions against the evidence

- **Album editor.** A 390px screen hid 77px of the action row. At 320px it hid 147px. Below 1280px the editor now scrolls with the main region, and the rails start collapsed. Open Options to edit the title. Actions wrap, and mode controls stay in the header. Desktop retains separate scrolling panes. At 1440px with both rails open, three 193px photo buttons fit across the first row. Number and cover badges sit inside the image, away from both captions and the selection control. Opening and selecting a photo have distinct accessible names.
- **Compare.** The empty graph now offers a 174 × 44px camera action at y=409 on the phone. It opens the existing catalogue section and focuses the picker. The three entry methods remain. The idle legend moved above the curve origin. The tooltip disappears when Examples opens. The current focal length and aperture take precedence over duplicate format text. The preset slider has a 32px desktop hit area with a 4px track. Single-system counts use the singular.
- **Disputed overlap.** At 1024px the examples pane ended at y=611.36 and the systems row started at the same coordinate. The next card’s unscrolled midpoint was y=682.75, outside the pane. Hit-testing there reached the systems row. After scrolling, the photo passed a pointer actionability check. We kept the full-width gear row. Narrowing it would sacrifice the room needed for the editable fields. Likewise, the phone album panel clipped its contents inside separate scroll panes. The apparent overlap was a real usability problem even though the images did not paint through the panel.
- **Photo viewer and gallery.** The phone header now sits above the photo, with a 44px Close button. Reactions reach 44px. The last unpaired optical fact fills both columns. The shared searchable picker handles equivalent formats and album covers. Escape dismisses an open picker before the photo. Tab stays inside the dialog in WebKit and Chromium. The mobile image count sits beside tag search.
- **Forms and appearance.** Kit fields stack on small screens. Album form labels have 4px internal and 16px group spacing. Uppercase labels use 11px and card values use 12px. Form edges use #838383 on white (3.79 to 1) and #707070 on the dark base (4.00 to 1). Dividers stay subtle. Disabled controls retain readable text on a faint background. Dark rails and the current album use quieter fills.
- **Control spacing.** Independent toolbar and preset actions have 8px gaps. Navigation tabs and the image and caption for one photo remain adjacent. A minimum-size pass does not establish universal spacing compliance or screen-reader usability.

## Local checks

The first suite passed after correcting two test assumptions. Manual entry intentionally skips the catalogue. WebKit initially tabbed into the native format selector, so an arrow there correctly changed the value. Replacing that picker later exposed a real WebKit focus escape. The shared dialog now cycles in both directions. The test explicitly checks picker dismissal, focus return and photo navigation.

| Check | Observed result |
| --- | --- |
| Clean npm install, client type check, Vite build, Functions type check | Passed. Vite still reports Glide annotation warnings and an entry chunk over 500 kB. |
| Optics and catalogue | Assertions passed. Catalogue contained 453 cameras, 821 lenses and 69 fixed bindings. |
| Album writes | Owner and admin fixtures passed at 0, 1, 99, 100, 101 and 200 items, including forced rollback. The highest bind counts were 100 and 99. |
| Private images | A cold 40-photo view and edit each fetched 40 thumbnails and zero full images. Reload fetched none. Upload wrote a private file without an album PATCH. Cancelling Reload retained the title. |
| Browser journeys | Chromium and WebKit passed deep links, Back, Escape, feature gates, empty embed, catalogue fallback and Compare with examples open and closed at seven widths from 320 to 1440px. Signed-in checks also exercised title editing, mode changes, cancelling Reload and Save at 320, 390, 768, 1280 and 1440px. |
| Automated scans | Across 34 states, 146 of 728 measured control instances were below the size threshold initially. The revised captures had 0 of 718. Automated accessibility findings fell from 34 affected node instances to zero. These repeated counts include both themes. They are not unique defects. |

### Gallery performance

Three fresh Chromium contexts per case, normal motion, 100 records per page and a simulated 100ms delay per response. Values are medians from navigation until the first image element enters the document. This measures readiness to render, independent of a real image download. The initial audit used `a401b8b`. The repeat used `a5f6002`.

| Photos | Landing before | Landing after | Gallery before | Gallery after | Gallery elements before | Gallery elements after |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 967 ms | 965 ms | 176 ms | 189 ms | 3,055 | 1,320 |
| 500 | 1,384 ms | 965 ms | 616 ms | 180 ms | 14,655 | 1,320 |
| 1,000 | 1,886 ms | 960 ms | 1,178 ms | 182 ms | 29,155 | 1,320 |

The small gallery was 13ms slower in this run. At 1,000 photos, first insertion took 996ms less. The gallery still downloads later metadata for complete filters and rankings. It mounts 40 cards at a time. Landing requests eight photos and reuses the first in the hero. The entry script grew from 236.44 to 253.95 kB gzipped. Landing and empty selected-photo embeds now skip the catalogue.

## Remaining work and limits

Album membership and settings are transactional. Per-photo metadata saves separately and the editor reports which writes completed before a failure. The tests simulated D1 limits, login, storage and media. They did not perform live writes, verify a deployment or certify assistive technologies.

The clean install reported 17 npm advisories, including a critical development dependency finding for Vite. The production dependency scan reported 12 findings, three high and nine moderate. Treat dependency upgrades as a separate compatibility exercise. The suggested automatic changes include a major Vite upgrade and a downgrade of the spreadsheet library. Verify the editor, dev proxy and static build before adopting either. No forced dependency changes or hosted CI were used.
