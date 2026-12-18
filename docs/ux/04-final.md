# 04 · Final UX evaluation of blur · a5f6002

**8.55/10.** Photographers can now start a comparison directly from the empty graph. All 718 recorded control boxes meet the size thresholds. The biggest remaining obstacle is finding photos in the phone album editor. Only 28 px of the first row appear above navigation.

## Five planes

- **Strategy.** The landing headline promises to explain a photograph’s look. The prominent Browse the gallery action starts that journey, and Compare this look connects the desktop lightbox to the graph (Von Restorff effect).
- **Scope.** The graph answers one question about background blur. Optional examples and three grouped camera sources limit competing choices (Hick’s Law).
- **Structure.** Familiar gallery cards, lightbox arrows and persistent navigation support Jakob’s Law. Optional lenses and manual entry accommodate incomplete gear information (Postel’s Law). Input recovery remains untested.
- **Skeleton.** The editor separates navigation, photos and options on desktop (Common Region). Stacking both collapsed rails, actions and upload instructions ahead of photos on phones delays selection.
- **Surface.** Consistent square edges and inverted primary actions lend polish (Aesthetic-Usability Effect). Small chart labels and faint selector outlines make the graph harder to scan.

## Deterministic checks

Measurements in CSS pixels. Each filename stem refers to its matching PNG and JSON.

| Rule | Finding and disposition |
|---|---|
| V1 · Overlap and clipping | All 34 captures report zero horizontal overflow. The only positive word overflow values belong to five intentionally hidden 1×1 preset labels in each desktop Examples capture. In `390-light-plot`, Frame ends at y36 behind the 56 px header. Mode starts at y44 and shows 32 of 44 px. This is a scrolled view, with no painted header collision. |
| V2 · Proximity | In `390-light-kit`, Camera ends at y135, the field runs from 139 to 183 and Lenses starts at 195. The ratio is 4/12 = 0.33. Album Title in `1440-light-editor` gives 3/16 = 0.19. Both meet the 0.5 limit. |
| V3 · Size and clearance | Zero recorded boxes below 44×44 on phones or 32×32 on desktop (Fitts’s Law). Phone editor mode buttons are 44×44 with 8 px gaps. The 1024 preset buttons are 49×32 with 8 px gaps. Joined navigation cells, photo and caption pairs, contiguous result rows and inset selection actions are deliberate. No independent gap below 8 px confirmed. |
| V4 · Contrast | Camera labels in `390-{light,dark}-kit` measure 5.33:1 and 5.73:1 against their panels. Field borders measure 3.79:1 and 4.00:1. **Contrast risk** in `390-{light,dark}-empty` at (16,145) — Frame borders measure only 1.26:1 and 1.28:1. These fail 3:1 if needed to identify the control. Text and chevrons also cue interaction. |
| V5 · Enclosure | In `1024-light-examples`, the first result spans y478–617 in layout. Its scrolling parent clips it near y611, before Clear all at y640. Later results do not paint over the system fields. In `390-light-gallery`, two 171 px images and a 14 px gutter fit between x17 and x373. No unintended panel escape confirmed. |

## Independent scores

Scored before opening prior reviews or earlier captures.

| Category | /10 | Evidence |
|---|---:|---|
| Typography | 8 | The 24 px album title fits. Chart ticks at 10 px and instructions at 11 px demand close reading. |
| Color and contrast | 9 | Muted labels clear 4.5:1 in both samples. Compare outlines are much weaker than Kit fields. |
| Spacing and rhythm | 9 | Tight label groups and regular 8 px action gaps work well. Phone editor sections consume most of the first screen. |
| Alignment | 9 | Desktop system labels share y573 and inputs y591. Opening Examples at 1024 moves camera entry below the graph. |
| Iconography | 8 | Familiar arrows and filters help. Four adjacent phone editor icons give little indication that they control two separate choices. |
| Hierarchy and information density | 8 | Chunked optics values aid recall (Miller’s Law). Upload instructions dominate existing photos on phones. |
| Consistency | 9 | Gallery and album cards share a grid language. Compare selectors look less interactive than Kit selectors. |
| Interaction states | 8 | Selected presets, disabled selection actions and actionable empty states are distinct. Empty Compare still highlights From kit with no combinations available. |
| Craft and polish | 9 | Clean lightbox metadata spans and tidy chart readouts. The phone Examples heading barely clears navigation. |
| Light/dark parity | 9 | Layout and selected fills persist across themes. Both retain faint Compare borders. |
| Accessibility | 8 | Generous targets and arrow-key guidance help. Small type and icon-only mode choices remain barriers. |

**Total 94/110. Equal-weight mean 94 ÷ 11 = 8.55/10**, rounded to two decimals.

## Changes since the earlier captures

Comparing matching filenames in `rounds` and `final`, undersized control instances fell from **146 of 728 to 0 of 718**. These counts include repeated controls across captures.

- `390-light-kit` now stacks fields. The camera target grew from 150×30 to 308×44.
- `390-light-editor` shows the full album title and collapses both rails. Save grew from 36 to 44 px high.
- `390-light-empty` replaces a passive prompt with a 174×44 Choose camera and lens action. In `1024-light-examples`, preset spacing grew from 4 to 8 px.
- `390-light-lightbox` gives Field of view a full row. In `390-light-plot`, the summary sits above the curve and clear of the distance ticks.

## Remaining work, in priority order

1. **Bring existing photos into reach.** In `390-light-editor`, images start at y763 and navigation at y791. Below 640 px, put the two collapsed rails in a two-column grid with an 8 px gap. For populated albums, let the existing Upload action expand the 44 px minimum-height picker and help text. Aim to show one complete photo row before scrolling.
2. **Make Compare controls easier to identify.** Reuse the Kit field border colors (#838383 light and #707070 dark) on interactive selectors. Keep passive dividers subtle. Test 11 px chart ticks at 390 px with the existing tick count.
3. **Clarify mode and state changes.** Separate the two editor icon pairs with 16 px while retaining 8 px within each pair. Show action names on focus and hover. Check keyboard focus, touch discovery and the empty Kit path before release.

## Evidence and limits

The 34 pairs comprise `{1440,390}-{light,dark}-{landing,gallery,lightbox,kit,editor,empty,plot,examples}.{png,json}` and `1024-light-{plot,examples}.{png,json}`. Desktop was 1440×900, phone 390×844 and compact desktop 1024×768.

Synthetic photos and mock identity limit judgments about real images and account content. Static evidence cannot establish effective hit areas, keyboard order, focus visibility, screen-reader output, validation, loading, upload failures or multi-curve behavior. Contrast checks sampled specific fills. Empty automated violation lists do not establish WCAG conformance.
