# UX Audit & Evaluation Report — Review 2

- **Build:** `eb22b02` (production Vite build of `master`, synthetic fixture data)
- **Method:** UX Evaluation & Uplift skill — Garrett's five planes, Laws of UX,
  deterministic vision rules V1–V5, 11-category rubric, prioritised uplift plan.
- **Evidence set:** 34 screenshot/geometry pairs (`<viewport>-<theme>-<view>.png`
  + `.json`) covering landing, gallery, album editor, lightbox, My Kit and
  Compare (empty, plotted, gallery examples) at 1440×900 and 390×844 in light and
  dark, plus 1024×768 light for Compare (plotted and examples). Each JSON holds
  the theme tokens, horizontal overflow, interactive controls
  (`label, x, y, width, height, state`), rendered words (`font, colour,
  background, scroll overflow`) and axe-core violations.

## 1. Executive Context

- **Primary user goal (Strategy):** understand why a photograph looks the way it
  does (focal length, aperture, format, subject distance) and reproduce that
  look on another camera. Secondary goals: curate and share personal albums,
  keep a kit, browse a public gallery.
- **Target platform:** desktop cursor-first with a full phone layout (bottom
  tab bar at 390 px).
- **Key visual entry points:** landing headline + `BROWSE THE GALLERY`; Compare's
  single blur/background graph; album editor's black `SAVE`.

### Five planes

| Plane | Assessment |
| :--- | :--- |
| **Strategy** | Clear. The landing headline "Understand the look of any frame." and the Compare sub-line "Compare background blur at the same framing or camera position." state the value plainly. Lightbox → `COMPARE THIS LOOK` connects the gallery to the core task. |
| **Scope** | Mostly lean. Compare keeps one graph as intended. Album editor exposes a lot at once (two rails, toolbar of 7 controls, upload card, grid); on phone all of this stacks into one column. Lightbox has an orphan empty metadata cell. |
| **Structure** | Sensible IA: Gallery / Albums / Compare / My Kit / Suggestions / Settings, consistent in sidebar and bottom tabs. Weak spots: Compare empty state points "below" to a picker that sits *above* (desktop) or below a 390 px-tall empty chart (phone); phone album editor nests a short internal scroll region between stacked rails. |
| **Skeleton** | Toolbars are dense and icon-led. Several primary actions are shorter than recommended target sizes; `CLEAR ALL` is a 10 px-tall target. Field grids drift on phone (My Kit) and in Compare system rows. |
| **Surface** | Restrained, hard-edged monochrome system applied consistently; strong polarity inversion for active states in both themes. Overuse of 10 px tracked uppercase metadata reduces readability and causes truncation in album cards. |

### Laws of UX applied

- **Jakob's Law:** sidebar + bottom tab bar, breadcrumbs, prev/next lightbox and
  thumbs reactions are conventional. Two native `<select>` elements (album
  `Cover`, lightbox `Equivalent on`) break the custom-dropdown convention used
  elsewhere.
- **Fitts's Law:** see V3 — 30 px primary buttons, 36 px phone icon buttons, a
  10 px `CLEAR ALL`, 17 px `Back to albums`.
- **Hick's Law:** Compare toolbar (Frame, Mode, per-system distance, BG,
  Examples) plus chart menus (Summary, Views) is 7 choices before the graph —
  acceptable because each is a compact dropdown; album editor toolbar exposes 7
  actions at once.
- **Miller / chunking:** lightbox metadata is well chunked into a 2-column grid
  and separate equivalence / crop / kit cards.
- **Proximity & Common Region:** rails and cards use clear borders; issues are
  the index badge overlapping card metadata and the phone toolbar indented
  relative to its region.
- **Von Restorff:** solid black (light) / white (dark) primary buttons isolate
  the main action well. In the album editor both `SAVE` and the active view
  toggles share the same treatment, diluting focus.
- **Aesthetic-Usability:** high; the visual language feels deliberate.
- **Postel's Law:** Compare accepts manual focal/aperture, kit or catalog entry
  (good tolerance); format field truncates/wraps rather than adapting.

## 2. Deterministic Vision Scan (Defect Report)

Excluded as intentional: modal scrim and blurred background behind the
lightbox, the hover tooltip mechanism itself, page scroll position in phone
Compare captures, the horizontally scrolling phone album toolbar's *existence*,
grey placeholder thumbnails/slate hero (synthetic SVG photos), and screen-reader
only labels reported as 1 px-wide words with overflow (subject-preset `Face`,
`Half body`, `Full body`, `Group`, `∞`). No capture has page-level horizontal
overflow (`horizontalOverflow: 0` in all 34).

| Defect ID | Defect Type | Location / Component | Rule | Measurement & Exact Fix |
| :--- | :--- | :--- | :--- | :--- |
| DEF-01 | Overlap / clipping | Album editor photo cards, all 8 (`1440-light-editor`, `1440-dark-editor`) | V1 | Index badge (`01`…`08`, ~22×18 at x≈505,y≈643) sits on top of the camera/format lines, which render as "ION EOS…" / "L FRAM…". Words `Canon EOS R5 · 50mm` overflow by 54 px, `Full frame (35mm)` by 38 px, title `Frame 1` by 1 px at an 83 px column. Fix: move the badge into the card's top-left image corner (`position:absolute; top:4px; left:4px`) or give metadata `padding-left: 28px`; in editor density show one metadata line (`camera · focal`) with `title` attribute for the full value. |
| DEF-02 | Clipping | Album title on phone (`390-light-editor`, `390-dark-editor`) | V1 | "My portfolio" at 30 px truncates to "My por…" (overflow 33 px) because the four 36 px mode buttons + divider take 190 px. Fix: on `<640px` wrap the header (`flex-wrap: wrap`), put the mode group on its own row below the title, and drop the decorative divider. |
| DEF-03 | Container leakage / nested scroll | Phone album editor centre pane (`390-*-editor`) | V5 | The "Add more photos" card is cut at y≈575 by the `OPTIONS` rail header at y=591; the gallery pane is a ~170 px-tall internal scroller sandwiched between rails. axe: `scrollable-region-focusable` (1). Fix: below `lg` drop the bounded `h-full min-h-0` pane so the stacked layout uses the shell's main scroller (`height:auto; overflow:visible`), and collapse both rails by default on phone. |
| DEF-04 | Clipping | Phone album toolbar (`390-*-editor`) | V1 | `Embed selected` at x=365,w=36 ends at 401 px > 390 viewport; the scroller is not keyboard-focusable (axe). Fix: add `tabindex="0"` + `aria-label` to the scroller, or move Reload/Upload/Embed into the existing `⋮` overflow menu on phone so the row fits in 342 px. |
| DEF-05 | Target size | `CLEAR ALL` in Compare systems header (all `*-plot`, `*-examples`) | V3 | 65×**10** px. Fix: `min-height:32px; padding:0 8px` (44 px on touch). |
| DEF-06 | Target size | Desktop primary/secondary buttons | V3 | `ADD TO COMPARE` 158×30, `SAVE` 236×30 (options rail), `CHOOSE IMAGES` 151×30, `NEW ALBUM` 198×30, landing CTAs 189×30 / 148×30, format select 219×30, focal/aperture inputs 106×30, `BY MOUNT`/`BY FORMAT` 90×28, `Back to albums` 57×17, brand home link 32×28. All below 32 px desktop minimum. Fix: a shared control height token `--control-h: 32px` (desktop) / `44px` (`pointer:coarse`). |
| DEF-07 | Target size & spacing | Phone controls | V3 | Album mode toggles 36×36 with **0 px** separation (211→247); toolbar `SAVE` 79×36, `Select all` 130×36, Reload/Upload/Embed 36×36 with 6 px gaps; `Remove Frame n` 32×32; lightbox reactions `Not for me`/`Like`/`Love` 44×**36**; kit `Sony α7` 150×30, `ADD CAMERA` 129×30; landing CTAs 30 px tall. Fix: under `@media (pointer:coarse)` set `min-height:44px; min-width:44px` and `gap:8px` between independent targets (segmented groups may stay joined if the group's outer box is ≥44 px tall). |
| DEF-08 | Contrast (non-text) | Input and card boundaries, both themes | V4 | Border token `line` is #e5e5e5 on #fff = **1.26:1** (light) and #242424 on #0a0a0a = **1.28:1** (dark); this is the only boundary on text inputs (Focal, Aperture, Title, Slug, Tags) — WCAG 1.4.11 requires 3:1. Fix: add `--line-strong` (light `#8c8c8c`: 3.36:1 on #fff, 3.06:1 on #f4f4f4; dark `#666666`: 3.45:1 on #0a0a0a, 3.15:1 on #161616) and apply to `input, select, textarea, [role=combobox]`; keep `--line` for decorative dividers. |
| DEF-09 | Overlap | Compare Summary readout (all `*-plot`, `*-examples`) | V1 | Readout box (≈593–788 × 826–850 at 1440) sits at the plot's bottom-left and covers the first ~0.1–0.3 m of the curve and the curve's origin. Project guidance pins Summary top-left below depth-band labels. Fix: anchor at `top: calc(depthLabelHeight + 8px); left: 8px` inside the plot area. |
| DEF-10 | Overlap (persisting tooltip) | `EXAMPLES` tooltip (`1440-*-examples`, `1024-light-examples`) | V1 | After activation the tooltip (≈833–1087 × 193–237) stays open and covers the chart header's `Summary` / `Views 2` controls (1440) and truncates the axis subtitle to "Y BLU…" (1024). Fix: dismiss tooltips on click/`aria-expanded` change and when the controlled panel opens; place with `side="bottom" align="end"` collision handling. |
| DEF-11 | Clipping / wrap | Compare system row (`*-plot`, `*-examples`) | V1 | Name "Full frame · 1.0x · 50mm ƒ/1.8" truncates (overflow 17 px at 149 px); read-only `FORMAT` box wraps "Full frame (35mm) · 1.0x" onto two lines inside a 30 px field at 1440 and 1024 while it fits on one line in the wider 1024 bottom layout. Fix: use the short format label (`FF · 1.0x`) in the row and expose the full label via tooltip; give the format cell `white-space:nowrap; text-overflow:ellipsis`. |
| DEF-12 | Proximity / alignment | My Kit phone (`390-*-kit`) | V2 / V1 | Label "LENSES (251 COMPATIBLE)" wraps to two lines, so the lens field starts at y=139 vs camera field y=129, and the lens select is 46 px tall with centred two-line text vs camera 30 px. Fix: stack the two fields full-width below 480 px (`grid-template-columns:1fr`), or shorten the label to "LENSES · 251". |
| DEF-13 | Proximity | Gallery phone header (`390-*-gallery`) | V2 | `8 IMAGES` count sits between the FORMAT chips and the TAGS row with equal 16–18 px gaps, reading as a third filter label. Fix: move the count to the right of the TAGS row (`justify-content:space-between`) as on desktop. |
| DEF-14 | Empty grid cell | Lightbox metadata grid (`*-lightbox`) | V5 | `FIELD OF VIEW` has an empty grey-filled sibling cell (≈1230–1419 × 297–344) in both themes. Fix: `grid-column: span 2` on the last odd item, or move `SENSOR` into that slot. |

No V4 text-contrast failures were found: muted text #6b6b6b on #fff is 5.33:1
(4.85:1 on the #f4f4f4 faint surface); dark muted #8a8a8a on #0a0a0a is 5.73:1
(5.24:1 on #161616). Automated low-ratio hits on active nav labels were false
positives (transparent element background over an inverted parent fill) and
were checked visually.

### Other observations (not geometric defects)

- **Empty-state copy points the wrong way:** Compare systems panel says "No
  systems yet — add one below to plot it." while the picker is *above*
  (`1440-*-empty`); on phone the 390 px empty chart pushes the picker below the
  fold (`390-*-empty`).
- **Pluralisation:** "1 SYSTEMS" (`*-plot`, `*-examples`).
- **Native selects:** album `Cover` (`*-editor`) and lightbox `Equivalent on`
  (`*-lightbox`; chevron touches the value text) use browser-native styling,
  unlike every other dropdown.
- **Unnamed buttons:** axe `button-name` × 8 on album editor (both viewports) —
  the photo card selection buttons expose no accessible name.
- **Selector-state glyph:** Compare `FROM KIT` / `CAMERA + LENS` / `MANUAL` use a
  ~4 px square as the only selected/unselected indicator; active state is
  otherwise conveyed by a faint #f4f4f4 fill.
- **Depth-band glyphs** (house, building, tree, mountain) have no visible
  labels at rest; acceptable given tooltip policy but they rely on hover.

## 3. Rubric Category Scores (0–10)

- **Typography: 6/10** — Clear scale on landing (60/36 px headline) and
  editor (30 px title), but 10 px tracked uppercase dominates working screens
  (57 of 94 words in `1440-light-examples`, 43 of 71 in editor). This size with
  letter-spacing causes DEF-01/02/11 truncation and is below a comfortable
  reading size for metadata users actually need.
- **Color & Contrast: 6/10** — All measured text passes AA; input/card
  boundaries fail non-text 3:1 in both themes (DEF-08). Active states use
  polarity inversion, not colour alone — good.
- **Spacing & Rhythm: 6/10** — Desktop rhythm is consistent (16/24 px
  gutters). Phone album editor indents its toolbar 24 px more than its rails
  and the centre pane collapses (DEF-03); phone gallery count sits in label limbo
  (DEF-13).
- **Alignment: 6/10** — Desktop grids align well; misalignments in phone My
  Kit fields (DEF-12), Compare row format cell (DEF-11), and the editor badge
  collision (DEF-01).
- **Iconography: 6/10** — Single stroke icon family, consistent sizing. Many
  icon-only controls (album mode group, Reload/Upload/Embed, depth bands,
  distance chain) rely on tooltips; the 4 px selector square is too small to
  read as state.
- **Hierarchy & Info Density: 7/10** — Strong focal points (headline, graph,
  `SAVE`), lightbox well chunked. Album editor on phone is overloaded; Compare
  empty state misdirects.
- **Consistency: 6/10** — Shared button, rail and card language across
  routes; but five different control heights (17, 28, 30, 36, 44 px), two
  native selects, and "1 SYSTEMS".
- **Interaction States: 6/10** — Clear active/selected and disabled states
  (`Embed selected` disabled, dimmed `ADD TO COMPARE` when kit is empty). A
  persistent tooltip obscures controls after click (DEF-10); no visible focus
  ring could be verified from static captures.
- **Craft & Polish: 6/10** — Hard-edged style executed with care; detracted
  by the badge collision, orphan grey lightbox cell, wrapped format text and
  the readout covering the curve.
- **Light/Dark Parity: 8/10** — Layouts are pixel-identical across themes,
  tokens invert cleanly (#0a0a0a / #fafafa, 18.97:1), surfaces use #161616
  elevation rather than pure black. Shared weakness: low-contrast line token in
  both.
- **Accessibility: 5/10** — 8 unnamed buttons and an unfocusable scroll
  region (axe), many targets under 44 px on phone and 32 px on desktop,
  a 10 px-tall target, sub-3:1 input boundaries.

**Overall UX Index:** (6+6+6+6+6+7+6+6+6+8+5) / 11 = 68 / 11 = **6.18 / 10**

## 4. Actionable Uplift & Optimisation Plan

### Priority 1: High-Impact Structural Fixes

1. **Phone album editor layout (DEF-02, DEF-03, DEF-04).** Below `lg`, remove
   the bounded pane so the stacked editor scrolls with the `AppShell` main
   region (`.album-detail { height:auto; min-height:0; overflow:visible }`),
   collapse both rails by default, wrap the header so the mode group sits on
   its own row, and move Reload/Upload/Embed into the `⋮` menu. Give any
   remaining horizontal scroller `tabindex="0" role="region" aria-label="Album
   actions"`.
2. **Album card metadata collision (DEF-01).** Position the index badge inside
   the thumbnail (`position:absolute; top:4px; left:4px`) and show a single
   metadata line in editor density.
3. **Target sizes (DEF-05–07).** Introduce `--control-h: 32px` and
   `@media (pointer:coarse){ --control-h: 44px }`; apply to buttons, inputs,
   selects, segmented controls, toolbar icon buttons and lightbox reactions.
   Give `CLEAR ALL` and `Back to albums` padded hit areas (`min-height:32px`
   desktop / `44px` touch). Keep ≥8 px between independent targets.
4. **Compare empty state.** Change copy to "No systems yet — add one above."
   on desktop (or neutral "Add a system to start."), and on phone render the
   `SELECT CAMERA` block before the empty chart, or shrink the empty chart to
   `min-height: 160px` until a system exists.
5. **Accessible names.** Add `aria-label="Select Frame n"` (and
   `aria-pressed`) to the 8 photo-card selection buttons flagged by axe.

### Priority 2: Visual Hierarchy & Contrast Refinements

1. **Boundary contrast (DEF-08).** Add `--line-strong` (light `#8c8c8c`, dark
   `#666666`) for form control borders and keep `--line` for dividers.
2. **Metadata type size.** Raise tracked uppercase metadata from 10 px to
   11 px (`letter-spacing: 0.06em` instead of the current wider tracking) and
   use sentence-case 12 px for values that users read (camera, lens, format).
3. **Summary readout placement (DEF-09).** Anchor top-left below depth-band
   glyphs per project guidance so it never covers the curve origin.
4. **Compare row format (DEF-11).** Short label `FF · 1.0x` with nowrap +
   ellipsis; full label in tooltip. Fix "1 SYSTEMS" → "1 SYSTEM".
5. **Selector state.** Replace the 4 px square in `FROM KIT / CAMERA + LENS /
   MANUAL` with a 12 px radio-style glyph or a 2 px left border on the active
   option.

### Priority 3: Polish & Micro-Interactions

1. Dismiss tooltips on activation and when their panel opens (DEF-10).
2. Replace native `Cover` and `Equivalent on` selects with the shared custom
   dropdown; add `padding-right: 24px` so the chevron never touches the value.
3. Span the last odd lightbox metadata cell across both columns (DEF-14).
4. My Kit phone: single-column fields below 480 px; shorter lens label
   (DEF-12).
5. Phone gallery: move `8 IMAGES` to the TAGS row's trailing edge (DEF-13).
6. Verify and, if needed, add a 2 px `outline` focus ring
   (`outline-offset: 2px`, colour `currentColor`) on all inverted (black/white)
   buttons, since static captures could not confirm focus visibility.

## 5. Limitations

- Static screenshots only: hover, focus-visible, motion, loading and error
  states were not observed beyond what the captures show; focus-ring quality is
  unverified.
- Photos are synthetic flat-colour SVG placeholders and the identity is a mock
  account, so image-led aesthetics, real EXIF lengths and long catalog names
  were not exercised; truncation findings likely worsen with real data.
- Contrast was computed from reported computed colours and theme tokens; text
  over images and semi-transparent overlays was checked visually only.
- Several automated "low contrast" and "overflow" hits were false positives
  (transparent element backgrounds over inverted parents; 1 px screen-reader
  labels) and were excluded after visual inspection.
- Coverage is one album, one compared system and an empty kit; dense states
  (many systems, many albums, populated kit) and Settings/Suggestions/admin
  were not captured.
- 1024 px was captured in light theme only.
