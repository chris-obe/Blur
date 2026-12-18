# blur UX review 1 · Astra · eb22b02

**6.73/10. Fix the album editor first.** Photo numbers obscure the camera and format on every desktop card. The accessibility scan also found eight unnamed buttons in the editor. The next priority is helping someone with an empty kit start a comparison.

## 1. Executive context

The main task is to find a photograph, understand its optics and choose settings that reproduce the look on another camera. The high-contrast **Browse the gallery** button leads on desktop and phone. Compare systems offers a direct route for people who already know their equipment.

| Garrett plane | What helps or interrupts that task |
| --- | --- |
| Strategy | The landing headline promises a recognisable result. The lightbox delivers focal length, aperture and a target-format equivalent next to the photo on desktop. |
| Scope | The gallery offers six format filters and a tag search. My Kit explicitly lets people defer lens selection. Both reduce the number of decisions needed to begin, in line with Hick’s Law. |
| Structure | A single Compare graph connects settings to examples. With an empty kit, the desktop opens From kit with a disabled action and says to add a system “below” even though the picker is above. On the phone the first source starts at y=806, beyond the visible content ending at y=791. This is a discovery cost, not evidence of an unreachable control. |
| Skeleton | The gallery’s two phone columns and labelled navigation support scanning. Opening both desktop editor rails leaves five narrow cards across. Their labels lose the information needed to distinguish similar frames. |
| Surface | Inverted fills make the primary action and selected destination distinctive in both themes (Von Restorff effect). Small uppercase labels and faint field edges make the forms harder to scan than the landing page. |

### Evidence and limits

Reviewed 34 PNGs and their matching JSON files. Each stem below takes both `.png` and `.json`. Braces list the exact filename alternatives.

- `{390,1440}-{light,dark}-{landing,gallery,lightbox,kit,editor}.png` and matching JSON.
- `{390,1440}-{light,dark}-{empty,plot,examples}.png` and matching JSON cover Compare before adding a system, with one system and with examples open.
- `1024-light-plot.png` and `1024-light-examples.png` and their JSON files show the intermediate layout.

The captures use synthetic SVG photos and a mock identity. They cannot establish real photo quality, optical accuracy, authentication behaviour, keyboard operation, screen reader output, animation, loading or error recovery. Scores reflect visible states and supplied measurements. The accessibility results are from the supplied scans. No live interaction was tested.

## 2. Deterministic vision scan

Measurements are in CSS pixels from the top left. I checked reported overflow and control bounds against the images. All 34 records report zero document horizontal overflow. I excluded intentional lightbox arrows, graph readouts, tooltips, hidden preset labels, joined navigation segments and content outside scrolling panes from collision findings. V3 uses the review’s target and spacing goals, not a WCAG conformance test.

| ID and rule | Evidence | Measurement and fix |
| --- | --- | --- |
| 01 · V1 overlap | `1440-light-editor.json`, `1440-dark-editor.png` | On all eight cards the number intersects **each** of two metadata lines by 22 × 10. On card 1 the badge spans x=505–531 and y=640–665. Camera text starts at x=509, y=641 and format at y=655. Anchor the badge inside the thumbnail with an 8px inset. |
| 02 · V5 enclosure | Same editor pairs | The first thumbnail ends at y=613. Its number begins 27px below that edge, inside the caption. This is the same defect as 01 viewed through the Law of Common Region. Give the image wrapper `position: relative` and keep the caption outside it. Require the entire badge to remain within the image. |
| 03 · V2 proximity | `1440-light-editor.png`, `1440-dark-editor.json` | Title ends at y=326 and its field begins at 334. The field ends at 370 and Description begins at 382. The internal/external ratio is 8/12 = 0.67. It misses the 0.5 goal but does **not** reach the violation threshold of 1. Use 4px inside groups and 12px between them, as in the Compare manual form. |
| 04 · V3 touch | `390-light-editor.png`, `390-dark-editor.json` | Arrange and Details are 36 × 36 with zero gap. Save, Select all, Reload and Upload are 36 high with 6px gaps. Use 44px minimum targets and 8px gaps. Wrap the action row before shrinking targets. |
| 05 · V3 touch | `390-light-landing.json`, `390-dark-kit.json`, `390-light-lightbox.json` | Both landing actions and Add camera are 30 high. The kit grouping buttons are 28 high. Reactions are 44 × 36 with adequate 8px gaps. Raise heights to 44px. Preserve the 48px photo arrows and 44px gallery filters. |
| 06 · V3 pointer | `1440-light-plot.json`, `1024-light-plot.png` | Clear all measures 65 × 10. Manual fields and Add to compare are 30 high. Give desktop controls a minimum height of 32px and retain 8px between neighbouring actions. |
| 07 · V4 contrast | `390-light-kit.png`, `390-dark-kit.png` and JSON | At (41,140) the camera field border against the adjacent fill at (42,140) measures 1.26:1 in light and 1.28:1 in dark using relative luminance. Both miss 3:1 where the outline identifies the input. Use #767676 on white and #626262 on #0a0a0a (4.54:1 and 3.25:1). Muted text on those base fills passes 4.5:1 at 5.33:1 and 5.73:1 respectively. Leave decorative rules subtle. |

**Additional accessibility finding.** All four editor JSON files report eight `button-name` failures per capture. The desktop control list shows eight generic thumbnail buttons. Give each button a name that describes its actual action and photo. Include the position when titles repeat. Confirm the action in the running editor before choosing “Open” or “Select”.

## 3. Rubric scores

| Category | /10 | Evidence |
| --- | ---: | --- |
| Typography | 7 | The landing hierarchy reads clearly. The 30px phone album title loses 33px of content in a 130px box. Desktop editor captions use 10px text. |
| Color & contrast | 6 | Muted body text passes on the base fills. Both camera field outlines fall well below 3:1. |
| Spacing & rhythm | 6 | Gallery filters follow an 8px rhythm. Editor actions and label groups weaken proximity cues. |
| Alignment | 7 | Gallery columns share edges. The phone kit lens picker starts 10px below the camera picker because its label wraps. |
| Iconography | 8 | Familiar arrows and labelled destinations follow Jakob’s Law. Four adjacent icon-only editor switches require more interpretation. |
| Hierarchy & information density | 6 | The lightbox groups related optics well, supporting chunking and reducing memory load. Empty Compare gives its largest region to a graph with no data. |
| Consistency | 8 | Shared gallery cards, square controls and selection fills carry across routes. Action heights vary across the same phone. |
| Interaction states | 7 | Active navigation, open Examples and disabled kit submission are distinguishable. Empty Compare offers weak guidance to the next usable action. |
| Craft & polish | 6 | Restrained edges support the aesthetic-usability effect. Obscured captions and “1 systems” undermine that precision. |
| Light/dark parity | 8 | Layout, graph polarity and active fills translate well. The faint field boundary persists in both modes. |
| Accessibility | 5 | Unnamed editor buttons and small targets impede identification and acquisition under Fitts’s Law. Gallery filter targets show a workable alternative. |

**Arithmetic mean = 74 ÷ 11 = 6.73/10**, equally weighted. Findings 01 and 02 share one cause.

## 4. Prioritised uplift plan

### Priority 1 · Make each photo identifiable and Compare easy to start

1. Fix badge placement and button names together in the shared card. Size editor columns from the available gallery width using `repeat(auto-fit, minmax(min(100%, 168px), 1fr))` with a 12px gap. At 1440px the current 83px caption area loses 54px of camera text and 38px of format. Verify three readable columns with both rails open, zero badge intersections and zero unnamed buttons in all four editor scans.
2. When Compare has no systems, put a **Choose camera and lens** action in the empty graph that opens and focuses the existing picker. Keep all three sources available. Replace the directional instruction with “Choose a camera and lens or enter settings manually.” Verify the first useful action is visible above y=791 on phone and that adding a system restores the single graph.

### Priority 2 · Improve control acquisition and legibility

3. Apply the V3 dimensions above to the shared controls. At 390px keep the editor switches right-aligned in the header and let the title wrap independently. Stack the kit fields below 480px with 4px label gaps and 12px group gaps. Check that both labels fit and the toolbar remains usable at 200% text size.
4. Apply the V4 colours to essential field edges only. Test keyboard focus with a 2px high-contrast outline and 2px offset in both themes. Verify that the focused control remains visible inside each scroll pane.

### Priority 3 · Refine feedback

5. Use “1 system” and pluralise other counts. In the 149px Compare row label, prioritise “50mm ƒ/1.8” since format already has a dedicated field. Check both 1024px states with Examples open and closed. Verify that the active source and selected preset remain apparent after keyboard and touch changes.
