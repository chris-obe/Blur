# UX Audit & Evaluation Report — `blur` (Independent Review 3)

- **Build ID**: `eb22b02`
- **Audit Scope**: 34 viewport captures (`34` PNG screenshots + `34` matching JSON telemetry snapshots) covering desktop (`1440×900`), compact desktop (`1024×768`), and phone (`390×844`) across both `light` and `dark` themes for Landing, Gallery, Lightbox, My Kit, Album Editor, and Compare (`empty`, `plot`, and `examples` states).
- **Methodology**: Jesse James Garrett's *Five Planes of User Experience*, *Laws of UX*, Deterministic Vision & Geometric Audit Rules (V1–V5), and the 11-Category UX Rubric (0–10 scale with arithmetic mean).

---

## 1. Executive Context

- **Primary User Goal**: Explore real-world photographic optics in a curated public gallery, inspect lens/sensor equivalence across camera formats, compare background blur behavior across camera-lens systems at matched framing or standing distance, manage a personal gear kit, and organize/edit photo albums for sharing or embedding.
- **Target Platforms**: Desktop cursor (`1440×900`, `1024×768`) with collapsible persistent left navigation and fixed-viewport `AppShell` scrolling; Mobile touch (`390×844`) with sticky top header and 6-tab fixed bottom navigation bar.
- **Key Visual Entry Points**:
  - **Landing** (`1440-light-landing.png`, `390-light-landing.png`): Monochrome editorial headline (`Understand the look of any frame.`), primary solid CTA (`BROWSE THE GALLERY →`), secondary outline CTA (`COMPARE SYSTEMS`), and featured hero frame.
  - **Gallery & Lightbox** (`1440-light-gallery.png`, `1440-light-lightbox.png`): Format filter strip, drop-to-match/submit bar, square contact-sheet cards, and split-pane optical equivalence inspector.
  - **Compare** (`1440-light-plot.png`, `1440-light-examples.png`): Stacked three-source camera selector (`From kit`, `Camera + lens`, `Manual`), compact single-graph control strip (`FRAME`, `MODE`, standing-distance readout, `BG`, `EXAMPLES`), logarithmic blur-vs-distance plot, and slide-in `Gallery examples` drawer.
  - **My Kit & Album Editor** (`1440-light-kit.png`, `1440-light-editor.png`): Kit camera/lens builder with mount/format views, and single-shell `GallerySurface` album editor with slide-in `ALBUMS` and `OPTIONS` rails staged behind one album-level `SAVE`.

### Garrett's Five Planes Analysis

1. **Strategy Plane (User Needs & Product Objectives)**: Clear, cohesive product positioning. Landing communicates the core optical equivalence value proposition immediately, and cross-surface flows (`Gallery → Lightbox → Compare this look`, `Compare → Examples`, `My Kit → From kit`) align tightly with photographer mental models.
2. **Scope Plane (Functional Specifications & Content Requirements)**: Appropriately focused feature scope without promotional bloat. However, several micro-copy and state gaps add friction: `1 SYSTEMS` pluralization error (`1440-light-plot.png`), empty-state directional mismatch (`"No systems yet — add one below to plot it."` when `SELECT CAMERA` sits *above* on desktop in `1440-light-empty.png`), and an orphaned empty grey cell in Lightbox's 2-column optics table (`1440-light-lightbox.png`).
3. **Structure Plane (Interaction Design & Information Architecture)**: `AppShell` preserves clean viewport ownership and consistent top-level navigation across desktop and mobile. Three structural breakdowns damage task completion at `eb22b02`: (a) on `390×844` Album Editor (`390-light-editor.png`, `390-dark-editor.png`), the `OPTIONS` rail collides directly over the central upload dropzone and photo grid, rendering photos inaccessible in-viewport; (b) on `1024×768` Compare with Examples open (`1024-light-examples.png`), the bottom `1 SYSTEMS` panel collides over `Frame 3` and `Frame 5` inside the `Gallery examples` sidebar; and (c) on `390×844` Lightbox (`390-light-lightbox.png`), placing the counter and `×` close control *below* a tall letterboxed frame (`y=462`) disrupts modal dismissal expectations.
4. **Skeleton Plane (Interface, Navigation, & Information Design)**: Base controls suffer from inconsistent vertical sizing (`10px`, `19px`, `28px`, `30px`, `32px`, `36px`, `44px`) and pervasive Fitts's Law violations (`17` undersized targets in `390-*-editor`, `12` in `1440-*-examples`, `6` in `1440-*-kit` and `1440-*-plot`). In `1440-*-editor`, maintaining a 5-column photo grid between two open rails shrinks cards to `107px` wide, forcing `01`–`08` badges on top of card metadata and clipping titles to `Fram...`. In `390-*-kit`, side-by-side `CAMERA` and `LENSES (251 COMPATIBLE)` fields misalign vertically when the second label and placeholder wrap to two lines.
5. **Surface Plane (Sensory Design)**: The strict monochrome, `0px`-radius museum-wall aesthetic is distinctive and legible for primary/muted typography (`18.97:1–19.80:1` primary; `5.33:1–5.73:1` muted). However, interactive control borders use the decorative `--line` token (`#e5e5e5` light = `1.26:1`; `#242424` dark = `1.28:1`), failing WCAG 2.1 SC 1.4.11 (`>= 3.0:1`), and `54.5%` (`645 / 1,184`) of all visible text nodes render at `10px`. In dark mode Album Editor (`1440-dark-editor.png`), stacking solid `#fafafa` surfaces (`ALBUMS` header, `+ NEW ALBUM`, selected album card) creates excessive glare and flattens CTA hierarchy.

### Laws of UX Synthesis

- **Fitts's Law**: Violated systematically on both touch and pointer viewports — mobile Landing CTAs (`30px` tall), mobile Editor toolbar/mode controls (`30px–36px` tall), desktop `CLEAR ALL` (`65×10px`), Compare Examples range slider (`277×4px`), and Lightbox `EQUIVALENT ON` selector (`249×19px`) all fall below minimum acquisition thresholds.
- **Jakob's Law**: Mostly respected in sidebar/bottom navigation and gallery browsing, but violated by placing mobile Lightbox dismiss `×` below the photo (`y=462`), relying on four unlabeled icon-only toggles in the Album Editor header, and rendering native-looking `<select>` chevrons (`Auto v`, `Full frame (35mm) - 1.00x∨`) alongside custom comboboxes.
- **Law of Proximity (Gestalt)**: Violated in the Album Options rail (`1440-*-editor`), where `8px` label-to-input gaps vs `12px` inter-field gaps produce a `0.67` proximity ratio (`> 0.50` threshold), and where the `ALBUM OPTIONS` section header shares the exact same `10px` muted typography and `12px` spacing as `TITLE`.
- **Law of Common Region (Gestalt)**: Violated when `1024-light-examples` lets Compare's `1 SYSTEMS` card bleed across the `Gallery examples` rail boundary, when `390-*-editor` lets `OPTIONS` overlap the central dropzone and grid, and when `390-*-editor` clips `Embed selected` (`x2=401 > 390`) past the viewport edge.
- **Hick's Law & Miller's Law**: Compare manages optical complexity well through compact dropdowns (`FRAME`, `MODE`, `BG`, `Summary`, `Views 2`) and stacked source accordions. On mobile, placing 6 equal-weight destinations in the bottom nav bar (`GALLERY`, `ALBUMS`, `COMPARE`, `MY KIT`, `SUGGESTIONS`, `SETTINGS`) crowds `SUGGESTIONS` (`74px` wide vs `63px` peers) with `0px` inter-tab margin.
- **Von Restorff Effect**: Effective on Landing (`BROWSE THE GALLERY`), My Kit (`+ ADD CAMERA`), and Compare (`+ ADD TO COMPARE`), but diluted in dark Album Editor where rail headers, `+ NEW ALBUM`, selected album rows, `SAVE`, and `PUBLIC` all compete with identical solid `#fafafa` fills.
- **Aesthetic-Usability Effect**: High baseline aesthetic credibility from the Swiss monochrome system, undermined by high-visibility layout glitches (`01`–`08` text collision, mobile Editor collapse, 1024px Examples overlap, `1.00x∨` flush chevron, orphaned Lightbox cell).
- **Postel's Law**: Compare Manual inputs and tag/camera pickers accept flexible inputs cleanly, while strict canonical formats are preserved in readouts; however, missing `button-name` semantics on editor photo cards fail strict accessibility output standards.

---

## 2. Deterministic Vision Scan (Defect Report)

### Visual-Context Exclusions Verified Before Scoring
The following geometric intersections in the raw JSON were visually inspected against the PNGs and **excluded** from defect counts because they represent intentional overlays, scrolling, or accessibility utilities:
- **Intentional `AppShell` viewport scrolling**: Main-region cards and accordions scrolling beneath the fixed mobile bottom nav (`y >= 791` in `390-*-gallery`, `390-*-empty`, `390-*-plot`, `390-*-examples`) and slightly under the sticky mobile top bar (`y = -6` for `FRAME Full body` in `390-*-plot`), plus vertical scroll continuation beyond the fold in `1440-*-landing`, `1440-*-examples`, and `1440-*-editor` (`SAVE` in the scrollable right rail).
- **Visually hidden `sr-only` labels**: `Face`, `Half body`, `Full body`, `Group`, and `∞` inside `1024-light-examples.json` and `1440-*-examples.json` report `1×1px` boxes with `scrollOverflow > 0`; visual inspection confirms these are intentional screen-reader labels for icon buttons.
- **Hover/focus tooltip overlay on `EXAMPLES`**: In `1440-light-examples.png`, `1440-dark-examples.png`, and `1024-light-examples.png`, the tooltip `"Open matching public gallery examples for the compared looks."` (`256×48px`) overlaps `Summary`/`Views 2` (`864px²` / `704px²`) or the chart subtitle (`496px²`). Because this is an intentional tooltip triggered by pointer/focus remaining on the clicked `EXAMPLES` button, it is excluded from static V1 layout defects — though suppressing button tooltips while their controlled drawer is open is recommended in Priority 3.

### Measured Deterministic Defects (Rules V1–V5)

| Defect ID | Defect Type | Location / Component | Rule Violated | Measured Evidence & Exact Fix |
| :--- | :--- | :--- | :--- | :--- |
| **DEF-01** | Severe Pane Overlap & Enclosure Leakage | Mobile Album Editor (`390-light-editor`, `390-dark-editor`) — `OPTIONS` rail vs upload dropzone & photo grid | **Rule V1 & Rule V5** | `OPTIONS` header (`y=591..635`) and `Album options`/`Title`/`Add a description` (`y=660..832`) paint directly over `CHOOSE IMAGES` (`174,627,151×30`, overlap `1,208px²`), dropzone copy (`65,629,97×96`, overlap `970px²`), and photo cards `1–2` (`49,767,139×139`, overlap `8,970px²`). Only the dropzone icon peeks above `OPTIONS`; all 8 photos are obscured. **Fix**: Below `xl` (`<1280px`), remove fixed/bounded vertical grid height on `.album-detail` (`height: auto; overflow: visible`) and stack `ALBUMS`, central `GallerySurface`, and `OPTIONS` in normal document flow (`display: flex; flex-direction: column; gap: 16px`), defaulting rails collapsed on `<1280px`. |
| **DEF-02** | Multi-Pane Overlap & Boundary Breach | Compact Desktop Compare Examples (`1024-light-examples`) — `1 SYSTEMS` card vs `Gallery examples` rail | **Rule V1 & Rule V5** | Bottom Compare systems panel (`Clear all` at `921,640`, `Remove` at `958,667`, `Focal`/`Aperture` inputs at `854..990,721`) collides directly over `Frame 3` (`706,588,301×139`) and `Frame 5` (`706,727,301×139`) in the right examples rail (`6` control overlaps up to `1,664px²`; `10` word overlaps up to `2,128px²`). **Fix**: Constrain `.compare-with-examples .compare-systems` to column `1 / 2` (never `1 / -1` while the `21rem` examples rail spans full height) or place the examples rail in an explicit non-overlapping row/grid area (`grid-template-areas` with `min-width: 0; overflow-y: auto`). |
| **DEF-03** | Badge-on-Text Collision & Severe Truncation | Desktop Album Editor (`1440-light-editor`, `1440-dark-editor`) — Photo cards `01`–`08` | **Rule V1** | On all 8 cards, order badge `01`–`08` (`26×25px`, e.g., `505,640`) overlaps both `Canon EOS R5 · 50mm` (`509,641,83×10`, `220px²`) and `Full frame (35mm)` (`509,655,83×10`, `220px²`) — `16` word overlaps total. Every card also overflows (`24` truncated words: `Frame 1` → `Fram...` `+1px`; camera line `+54px`; format line `+38px`), and thumbnail buttons (`y=506..613`) overlap metadata blocks (`y=612..673`) by `1px`. **Fix**: Place `01`–`08` index badge pinned inside the thumbnail corner (`top: 6px; left: 6px` on the image wrapper, never inside the metadata footer) and use container-query responsive card columns (`grid-template-columns: repeat(auto-fill, minmax(176px, 1fr))`) so open rails step down from 5 to 3 columns cleanly. |
| **DEF-04** | Right-Edge Clipping & Unfocusable Scroller | Mobile Album Editor (`390-light-editor`, `390-dark-editor`) — Toolbar & Header | **Rule V1 & Rule V5** | `Embed selected` button (`365,465,36×36`, `x2=401 > 390`) clips `11px` past the viewport right edge and pushes `Selection actions` (`…`) completely off-screen; album `<h1>` `"My portfolio"` (`24,114,130×36`) overflows `33px` (`"My por..."`); `axe` reports `scrollable-region-focusable` on the `No filters` horizontal scroller. **Fix**: Allow toolbar actions to wrap (`flex-wrap: wrap; gap: 8px`) on `<640px`, move the 4 mode-toggle buttons onto their own compact row below the title on `<640px` (preserving the right-aligned divider layout at `>=640px`), and remove unnecessary `overflow-x-auto` on the empty `No filters` span (or add `tabIndex={0}` only when scrollable chips exist). |
| **DEF-05** | Systemic Non-Text Contrast Failure | All 34 captures — Inputs, selects, secondary buttons, filter chips, dropdown triggers | **Rule V4** | Interactive control borders render in `--line`: `#e5e5e5` on `#ffffff` (**`1.26:1`** light) and `#242424` on `#0a0a0a` (**`1.28:1`** dark; **`1.23:1`** on `#0f0f0f` Lightbox surface) — far below WCAG 2.1 SC 1.4.11 (`>= 3.0:1`). Additionally, disabled `+ ADD TO COMPARE` drops to **`2.71:1`** in light mode (`rgb(255,255,255)` on `rgb(157,157,157)`), and disabled `Embed selected` icon drops to **`1.61:1`** in both themes. **Fix**: Introduce a dedicated `--control-border` token (`#767676` light = `4.54:1` on `#fff`; `#757575` dark = `4.34:1` on `#0a0a0a` / `4.19:1` on `#0f0f0f`) applied to all interactive primitives in `components/ui/`, keeping `--line` strictly for decorative dividers. Raise disabled button text/icon contrast to `>= 3.0:1` with explicit muted surface + border rather than raw `opacity: 0.4`. |
| **DEF-06** | Pervasive Touch & Pointer Target Violations | All 34 captures (`1`–`17` undersized targets per screen) | **Rule V3** | **Mobile (`<44px`)**: `390-*-editor` has **17** undersized controls (`Arrange/Edit/View/Edit` `36×36`, `SAVE` `79×36`, `Select all` `130×36`, `Reload/Upload/Embed` `36×36`, `NEW ALBUM` `316×30`, `CHOOSE IMAGES` `151×30`, `Remove Frame` `32×32`, `Add a title` `290×36`, `Back to albums` `57×17`, `blur — home` `32×28`); `390-*-kit` has **5** (`Sony α7` `150×30`, `ADD CAMERA` `129×30`, `BY MOUNT/FORMAT` `90×28`/`94×28`, `blur — home` `32×28`); `390-*-landing` CTAs are `30px` tall; `390-*-lightbox` reaction buttons are `44×36`. **Desktop (`<32px`)**: `CLEAR ALL` is **`65×10px`** (`1440-*-plot`, `1024-light-plot`, `1440-*-examples`), Examples subject slider is **`277×4px`**, preset icon buttons are `52×28px`, Lightbox `EQUIVALENT ON` select is **`249×19px`**, `Back to albums` is `57×17px`, and base `Button`/`Select`/`Input` instances render at `30px`. **Fix**: Enforce `min-height: 36px` (`md`) / `32px` (`sm`) on desktop and `min-height: 44px; min-width: 44px` on `<1024px` / `(pointer: coarse)` across `components/ui/`, add `padding: 8px 6px` to inline text buttons (`CLEAR ALL`, `Back to albums`), and expand the `<input type="range">` wrapper hit target to `height: 32px` desktop / `44px` mobile. |
| **DEF-07** | Target Separation Clearance Violations | Album Editor toolbar & rail (`1440/390-*-editor`), Compare Examples presets (`1440/1024-*-examples`), Mobile bottom nav (`390-*`) | **Rule V3** | Non-segmented sibling controls fall below the `8px` clearance threshold: Editor toolbar actions (`SAVE`, `Select all`, `Reload`, `Upload`, `Embed`, `More`) have **`6px`** gap; Compare Examples preset icons (`Face`–`∞`) have **`4px–5px`** gap; `ALBUMS` rail `+ NEW ALBUM` and `My portfolio` card have **`1px`** gap; mobile bottom nav tabs sit at **`0px–1px`** gap with `SUGGESTIONS` (`74px`) crowding adjacent `63px` cells. **Fix**: Set toolbar and preset button row gaps to `gap: 8px`, add `margin-bottom: 8px` below `+ NEW ALBUM`, and shorten or compact mobile bottom-nav labels (`SUGGESTIONS` → `IDEAS` or `FOR YOU`, or add `4px` inner cell padding with `text-[11px]`/`truncate`) to eliminate horizontal crowding. |
| **DEF-08** | Label Limbo (Proximity Ratio Violation) | Album Options rail (`1440-light-editor`, `1440-dark-editor`) | **Rule V2** | Across `Title`, `Description`, `Slug`, `Album password`, and `Cover`, internal label-to-control spacing is **`8px`** (`y=326→334`, `564→572`, `630→638`, `767→775`) while external control-to-next-label spacing is **`12px`** (`y=370→382`, `608→620`, `745→757`), yielding a Proximity Ratio of **`0.67`** (fails `D_internal <= 0.5 × D_external`). `Album options` heading (`y=294..304`) also sits `12px` above `Title` in identical `10px` muted type. **Fix**: Tighten label-to-input gap to `4px` (`gap: 4px`) and increase field-group vertical gap to `16px` (`gap: 16px`, ratio `0.25`), while elevating section headings (`ALBUM OPTIONS`, `ACTIONS`) to `11px`/`12px` semibold `--fg` with a bottom hairline. |
| **DEF-09** | Missing Accessible Button Names (`axe-core`) | Album Editor photo cards (`1440-light-editor`, `1440-dark-editor`, `390-light-editor`, `390-dark-editor`) | **Accessibility / Rule V1 (1px overlap)** | `axe-core` flags **8 `button-name` violations** per capture on `<button type="button" class="block w-full text-left">` (the clickable photo thumbnail wrapper has no accessible text or `aria-label`). **Fix**: Add `aria-label={`Select ${photo.title}`}` (or `Open ${photo.title}`) on the thumbnail button, or unify thumbnail + caption into one semantic interactive card container with explicit accessible name, also resolving the `1px` vertical overlap between thumbnail and caption buttons. |
| **DEF-10** | Responsive Field Misalignment & Text Truncation | Mobile My Kit (`390-*-kit`), Desktop Compare system row (`1440-*-plot`), Lightbox (`1440/390-*-lightbox`) | **Rule V1 & Alignment** | (a) In `390-*-kit`, `LENSES (251 COMPATIBLE)` wraps to 2 lines (`h=20`), pushing its select to `y=139, h=46` while `CAMERA` sits at `y=129, h=30` (`10px` top offset, `16px` height mismatch). (b) In `1440-*-plot`, Compare system title `Full frame · 1.0x · 50mm ƒ/1.8` overflows `17px` (`50mm...`), `Format` label (`y=532`) sits `2px` higher than `Focal`/`Aperture` (`y=534`), and the `Format` read-only box (`y=547`) is `1px` higher than inputs (`y=548`). (c) In `1440-*-lightbox`, `EQUIVALENT ON` chevron touches `1.00x` with `0px` gap and `FIELD OF VIEW` leaves an orphaned empty grey cell. **Fix**: Stack `CAMERA` and `LENSES` into 1 column (`grid-cols-1 sm:grid-cols-2`) on `<640px`; align Compare system metadata grid with `items-end` / uniform `align-items: start` label row and `min-h-[32px]` boxes; give Lightbox `FIELD OF VIEW` `col-span-2` (or pair with Sensor diagonal) and add `padding-right: 24px` to the `EQUIVALENT ON` select. |

---

## 3. Rubric Category Scores (0 – 10)

| # | Rubric Category | Score | Key Research-Backed Finding |
| :-: | :--- | :-: | :--- |
| 1 | **Typography** | **6.0 / 10** | Strong editorial scale on Landing (`60px`/`36px`) and Lightbox (`24px` equivalent), but `54.5%` (`645 / 1,184`) of visible text nodes are `10px` (89% `<= 12px`), `24` words truncate in desktop Album Editor (`Fram...`, `+54px` EXIF overflow), mobile Editor title truncates (`My por...`, `+33px`), Compare row title overflows `17px`, and copy slips (`1 SYSTEMS`, `"add one below"` above-form empty state) reduce precision. |
| 2 | **Color & Contrast** | **5.5 / 10** | Text contrast is solid (`19.80:1`/`18.97:1` primary, `5.33:1`/`5.73:1` muted, `4.69:1–5.22:1` chart SVG text, `9.69:1`/`7.49:1` match badges), but **every interactive control border fails WCAG 2.1 SC 1.4.11** (`1.26:1` light, `1.23:1–1.28:1` dark), disabled light `+ ADD TO COMPARE` measures `2.71:1`, and disabled `Embed selected` measures `1.61:1`. |
| 3 | **Spacing & Rhythm** | **6.0 / 10** | Clean `4px`/`8px` rhythm on Landing, Gallery, and desktop Compare, but Album Options fails Rule V2 Proximity Ratio (`8px` internal vs `12px` external = `0.67`), Editor toolbar (`6px`), Examples presets (`4px–5px`), and `NEW ALBUM`/card (`1px`) breach Rule V3 `8px` separation, and mobile Lightbox wastes vertical viewport above/below the photo. |
| 4 | **Alignment** | **5.5 / 10** | Crisp baseline grids on Gallery and Landing are offset by major layout collisions in `1024-light-examples` (`2,128px²` overlap), `390-*-editor` (`8,970px²` overlap), and `1440-*-editor` (`01`–`08` badges over card text), plus `390-*-kit` misaligned `CAMERA`/`LENSES` fields (`10px` top offset), `2px` label skew in Compare system rows, and flush `1.00x∨` chevron in Lightbox. |
| 5 | **Iconography** | **7.0 / 10** | Cohesive, crisp monochrome stroke iconography (including optics chains and depth-band glyphs). Docked for four unlabeled icon-only mode toggles in Album Editor, five unlabeled preset icon squares in Compare Examples, and tight collision proximity between `TAP, HOVER OR USE ARROW KEYS` and the building depth-band glyph at `390px`. |
| 6 | **Hierarchy & Info Density** | **6.5 / 10** | Strong focal points on Landing, Gallery, Lightbox (`24px` equivalent readout), and single-graph Compare. Docked for 5-column card density collapse in desktop Album Editor (`107px` cards), undifferentiated `ALBUM OPTIONS` section header vs field labels, heavy white-slab competition in dark Album Editor, and bottom-placed mobile Lightbox close/counter bar. |
| 7 | **Consistency** | **6.5 / 10** | Highly consistent monochrome hard-edged visual language and shared `AppShell`/`GallerySurface` patterns. Docked for fragmented interactive control heights (`10px`, `19px`, `28px`, `30px`, `32px`, `36px`, `44px`), native-styled selects (`COVER`, `EQUIVALENT ON`) alongside custom comboboxes, and un-wrapped mobile Editor toolbar overflow. |
| 8 | **Interaction States** | **6.0 / 10** | Active route/tab inversion and empty-state guidance work cleanly on desktop and mobile. Docked for low-contrast disabled states (`1.61:1`–`2.71:1`), `EXAMPLES` button tooltip lingering over `Summary`/`Views 2` once the drawer is active, and spatially inaccurate empty-state copy (`"add one below"`). |
| 9 | **Craft & Polish** | **6.0 / 10** | Museum-wall monochrome craft is distinctive when uncrowded, but visible finish defects — `01`–`08` overlapping text, crushed mobile Editor dropzone, 1024px Examples overlap, orphaned Lightbox grey cell, `1 SYSTEMS`, `My por...`, `1.00x∨` — materially undercut perceived reliability. |
| 10 | **Light/Dark Parity** | **7.5 / 10** | Strongest category: faithful dual-theme token polarity, slightly stronger muted text (`5.73:1` vs `5.33:1`) and disabled primary CTA (`3.66:1` vs `2.71:1`) contrast in dark mode, and clean dark chart legibility. Docked for glaring stacked solid-white blocks in dark Album Editor (`ALBUMS` header + `NEW ALBUM` + active card) and shared `1.23:1–1.28:1` border deficit. |
| 11 | **Accessibility** | **4.5 / 10** | Zero `axe` issues on 5 of 6 screens, but active `axe-core` failures on Album Editor (`8` `button-name` violations across all 4 captures; `1` `scrollable-region-focusable` on mobile), pervasive Fitts's Law target-size violations (`1–17` per screen), systemic `1.26:1`/`1.28:1` control-border contrast failure, and `54.5%` `10px` typography. |

**Overall UX Index (Arithmetic Mean)**: **`6.09 / 10`** (`67.0 / 11`)

---

## 4. Actionable Uplift & Optimization Plan

All recommendations below preserve `blur`'s recorded architecture (`AppShell` viewport ownership, single-graph Compare with three stacked selectors, shared `GallerySurface` album detail shell with persistent toggleable rails and single album-level `SAVE`, `0px`-radius monochrome aesthetic, and `components/ui/` primitives).

### Priority 1: High-Impact Structural Fixes (Broken Layouts & Accessibility Blockers)

1. **Unblock Mobile Album Editor Stacking & Toolbar Wrapping (`DEF-01`, `DEF-04`)**
   - Keep desktop (`>=1280px`) as the bounded three-pane `AppShell` workspace, and switch `<1280px` to stacked document flow inside the `AppShell` scroll region with rails collapsed by default on entry:
     ```css
     @media (max-width: 1279px) {
       .album-detail { height: auto; min-height: auto; overflow: visible; }
       .album-detail-grid { display: flex; flex-direction: column; gap: 16px; overflow: visible; }
       .album-toolbar-actions { flex-wrap: wrap; gap: 8px; }
     }
     ```
   - On `<640px`, place the album header's 4 mode-toggle buttons on a clean secondary row (`flex-wrap: wrap; row-gap: 8px`) so `"My portfolio"` renders unabbreviated (`font-size: 24px`) while preserving the single-line right-aligned divider layout on `>=640px`.
   - Remove `overflow-x-auto` from the empty `No filters` indicator (or apply `tabIndex={0}` only when filter chips overflow) to clear the `scrollable-region-focusable` `axe` error.

2. **Fix 1024px Compare + Examples Grid Collision (`DEF-02`)**
   - In Compare's medium-desktop layout (`1024px–1279px`) when `Gallery examples` is open, prevent `.compare-systems` from spanning across the right sidebar's track:
     ```css
     @media (min-width: 1024px) and (max-width: 1279px) {
       .compare.compare-with-examples {
         grid-template-columns: minmax(0, 1fr) 20rem;
         grid-template-rows: auto minmax(0, 1fr);
       }
       .compare.compare-with-examples .compare-systems {
         grid-column: 1 / 2; /* never 1 / -1 over the right rail */
         overflow: visible;
       }
       .compare.compare-with-examples .compare-examples-rail {
         grid-column: 2 / 3;
         grid-row: 1 / -1;
         min-height: 0;
         overflow-y: auto;
       }
     }
     ```

3. **Fix Desktop Album Editor Card Density, `01`–`08` Badge Overlap, & `axe` `button-name` (`DEF-03`, `DEF-09`)**
   - Move the `01`–`08` sequence badge out of the metadata footer and anchor it inside the thumbnail frame (`position: absolute; top: 6px; left: 6px;`), eliminating all 16 badge-on-text collisions.
   - Switch the `GallerySurface` grid inside the album detail center pane to a container-aware minimum card width (`grid-template-columns: repeat(auto-fill, minmax(176px, 1fr)); gap: 12px;`) so opening both rails gracefully reflows from 5 columns to 3 readable columns without truncating `Frame 1` to `Fram...`.
   - Add an explicit `aria-label` (e.g., `aria-label={`Select ${photo.title}`}`) to every album photo thumbnail `<button>` (or combine image + caption into one button/card) and remove the `1px` negative/overlapping vertical boundary between thumbnail and footer — resolving all 8 `axe` `button-name` failures.

4. **Enforce Fitts's Law Minimum Target Sizes Across `components/ui/` (`DEF-06`)**
   - Standardize interactive primitives on desktop (`>=1024px`, fine pointer) to `min-height: 32px` (`sm`) / `36px` (`md`) and on touch/mobile (`<1024px` or `pointer: coarse`) to `min-height: 44px; min-width: 44px`:
     - Upgrade Landing CTAs, `ADD CAMERA`, `ADD TO COMPARE`, `NEW ALBUM`, `CHOOSE IMAGES`, `SAVE`, Manual inputs, Kit selects, and Lightbox reactions from `28px–30px`/`36px` to `>=36px` desktop / `>=44px` mobile.
     - Give `CLEAR ALL` (`65×10px` → `min-height: 32px; padding: 6px 8px`), `Back to albums` (`57×17px` → `min-height: 32px` desktop / `44px` mobile), Lightbox `EQUIVALENT ON` select (`19px` → `32px`/`44px`), and the `blur — home` link (`32×28` → `min-height: 36px`/`44px; display: inline-flex; align-items: center;`) compliant hit areas.
     - Increase the Compare Examples subject-preset `<input type="range">` hit height from `4px` to `32px` desktop / `44px` mobile (keeping the visual track `4px` centered via `background: linear-gradient(...) center / 100% 4px no-repeat`), and enlarge the 5 preset icon buttons from `52×28px` to `min-height: 32px` desktop / `44px` mobile.

### Priority 2: Visual Hierarchy & Contrast Refinements

5. **Fix Systemic WCAG 2.1 SC 1.4.11 Control-Border & Disabled-State Contrast (`DEF-05`)**
   - Define a dedicated interactive-border token separate from decorative hairlines (`--line`):
     ```css
     :root, [data-theme='light'] {
       --control-border: #767676; /* 4.54:1 on #ffffff */
     }
     [data-theme='dark'] {
       --control-border: #757575; /* 4.34:1 on #0a0a0a; 4.19:1 on #0f0f0f */
     }
     ```
   - Apply `border-color: var(--control-border)` inside `components/ui/` (`Button`, `Select`, `TextField`, `TextArea`, `NumberField`, `SearchSelect`, `IconButton`, `Chip`, `Dropdown`) so every interactive boundary exceeds `3.0:1` while structural card/section dividers stay crisp in `--line`.
   - Replace `disabled:opacity-40` on solid buttons and toolbar icon buttons with explicit muted tokens (`background: var(--faint); color: var(--muted); border-color: var(--control-border);` → `4.85:1` light / `5.24:1` dark text contrast, visually distinct without dropping below `3.0:1`).

6. **Elevate Micro-Typography Floor & Fix Album Options Proximity (`DEF-08`)**
   - Raise `.label` / `.micro-label` and card/bottom-nav captions from `10px` to at least `11px` (`line-height: 1.35`) for uppercase metadata and `12px` (`line-height: 1.4`) for interactive labels (`CLEAR ALL`, form inputs, card titles, filter chips).
   - In the Album Options rail (`1440-*-editor`), tighten internal label-to-input gaps to `4px` (`gap: 4px`) and widen inter-field spacing to `16px` (`gap: 16px`, achieving Proximity Ratio `0.25 <= 0.50`). Differentiate `ALBUM OPTIONS` / `ACTIONS` section headings with `font-size: 11px; font-weight: 600; color: var(--fg); padding-bottom: 6px; border-bottom: 1px solid var(--line); margin-bottom: 12px;`.

7. **Resolve Dark-Mode White-Slab Glare & Mobile Lightbox Anchoring**
   - In dark Album Editor (`1440-dark-editor`, `390-dark-editor`), render rail headers (`ALBUMS`, `OPTIONS`) using elevated surface `#161616` (`--faint`) with `--fg` text and a `1px` `--control-border` bottom rule, reserve solid `#fafafa` fill for primary actions (`SAVE`, `PUBLIC`), and style the active album row with `#161616` fill + a `3px solid var(--fg)` left accent bar.
   - On `<768px` Lightbox (`390-*-lightbox`), pin a compact `48px` top header bar containing `1 / 8` and the `44×44px` `×` close button *above* the photo stage, and cap the mobile photo stage height to `max-height: 46dvh` (`padding: 12px`) so photo title, reactions, and optical specs remain visible above the fold.

### Priority 3: Polish & Micro-Interactions

8. **Fix Alignment Micro-Defects, Clearance Gaps, & Copy Precision (`DEF-07`, `DEF-10`)**
   - **Mobile My Kit** (`390-*-kit`): Change the `CAMERA` + `LENSES` row from 2 squeezed columns to `grid-template-columns: 1fr` on `<640px` (`sm:grid-cols-2`) so both fields align cleanly and preserve `>=44px` height without multi-line placeholder wrapping.
   - **Compare System Row** (`1440-*-plot`): Align the `Format` / `Focal` / `Aperture` field grid using a single CSS grid (`grid-template-columns: minmax(0, 1.5fr) 64px 64px; gap: 8px; align-items: end;`) so all three labels share an identical baseline (`y=534`) and all three boxes share uniform height (`32px`); allow the system title to wrap cleanly or trim redundant format repetition so `ƒ/1.8` is never clipped.
   - **Lightbox Optics Panel** (`1440/390-*-lightbox`): Make `FIELD OF VIEW` `col-span-2` (or pair it with `SENSOR DIAGONAL` `⌀ 43.3 mm`) to eliminate the orphaned empty grey cell; add `padding-right: 24px` to the `EQUIVALENT ON` selector and replace its native-styled chevron with the shared `Select` chevron icon.
   - **Clearance & Spacing**: Increase Album Editor toolbar gap from `6px` to `8px`, Compare Examples preset button gap from `4px–5px` to `8px`, and `+ NEW ALBUM` bottom margin from `1px` to `8px`.
   - **Chart & Tooltip Polish**: Suppress the `EXAMPLES` button tooltip while the Examples drawer is open (matching existing dropdown tooltip suppression); add `margin-top: 8px` (or `y += 10px`) below the depth-band icon row for `TAP, HOVER OR USE ARROW KEYS` so it clears the building icon at `390px`.
   - **Copy Fixes**: Pluralize Compare system count (`1 system` / `N systems`) and update the empty Compare list message from `"No systems yet — add one below to plot it."` to `"No systems yet — add one in Select Camera to plot it."` so it holds true on both desktop (form above) and mobile (form below).

---

## 5. Evidence Inventory & Limitations

### Inspected Evidence Filenames (`eb22b02`, 34 PNG + 34 JSON pairs)
- **Desktop `1440×900` Light**: `1440-light-landing.{png,json}`, `1440-light-gallery.{png,json}`, `1440-light-lightbox.{png,json}`, `1440-light-kit.{png,json}`, `1440-light-editor.{png,json}`, `1440-light-empty.{png,json}`, `1440-light-plot.{png,json}`, `1440-light-examples.{png,json}`
- **Desktop `1440×900` Dark**: `1440-dark-landing.{png,json}`, `1440-dark-gallery.{png,json}`, `1440-dark-lightbox.{png,json}`, `1440-dark-kit.{png,json}`, `1440-dark-editor.{png,json}`, `1440-dark-empty.{png,json}`, `1440-dark-plot.{png,json}`, `1440-dark-examples.{png,json}`
- **Compact Desktop `1024×768` Light**: `1024-light-plot.{png,json}`, `1024-light-examples.{png,json}`
- **Mobile `390×844` Light**: `390-light-landing.{png,json}`, `390-light-gallery.{png,json}`, `390-light-lightbox.{png,json}`, `390-light-kit.{png,json}`, `390-light-editor.{png,json}`, `390-light-empty.{png,json}`, `390-light-plot.{png,json}`, `390-light-examples.{png,json}`
- **Mobile `390×844` Dark**: `390-dark-landing.{png,json}`, `390-dark-gallery.{png,json}`, `390-dark-lightbox.{png,json}`, `390-dark-kit.{png,json}`, `390-dark-editor.{png,json}`, `390-dark-empty.{png,json}`, `390-dark-plot.{png,json}`, `390-dark-examples.{png,json}`

### Audit Limitations
1. **Synthetic Media & Mock Identity**: Photographs are flat synthetic SVG placeholders and account identity is mocked; real photographic luminance/aspect-ratio variation (panoramas, tall portraits, high-key imagery against white borders) could not be stress-tested here.
2. **Static Capture Scope**: Captures represent static initial states. Live keyboard focus rings, hover transitions, Compare curve scrubbing (`Summary` vs `Follow line` active readouts), dropdown menus, upload progress/error states, and multi-system (3+ curves) chart legibility were not captured.
3. **Route & Breakpoint Coverage**: `1024×768` captures exist only for Compare (`plot` and `examples`, light theme). Album index (`/albums`), Album Editor details spreadsheet view, Suggestions, Settings (including embed preview), and Admin routes were outside the provided capture set.
