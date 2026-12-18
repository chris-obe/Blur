# blur · reliable albums and usable comparisons

## Problem

Photographers use blur to work back from a photograph to a camera and lens. They also share albums with clients. A failed save can remove every album membership. Adding an image can change an already public page without a deliberate Save. A phone user can add a camera and still see a blank graph. A visitor seeing an empty gallery cannot tell whether there are no matches or the service is down.

## Product outcome

Owners decide when their collection changes. Visitors see a useful first page quickly, can send a link to the exact photo, and can compare its look on a phone or desktop. Keep the monochrome interface, single chart, shared gallery, existing identity boundary and separation between public albums and gallery approval.

## Issues and acceptance criteria

Issue numbers match the initial audit at a401b8b. Each story can be verified independently. Within each batch, work can run in parallel unless a dependency is named.

### Batch A · protect work and restore Compare

1. **B01 · Atomic albums.** As an owner I want a failed save to leave my previous album intact so that I can retry without rebuilding it. Save and list 0, 1, 99, 100, 101 and 200 items within the D1 parameter limit. Validate eligibility before writing. Invalid, duplicate and ineligible references must never silently replace a collection. An explicit empty list is valid. Force a write failure and verify title, slug, cover, privacy, order, captions and visibility survive. Exercise owner and admin paths.
2. **B02 · Deliberate publication.** As an owner I want to upload into a draft so that visitors see only what I save. Upload stores private library files. No membership, title, password or visibility changes reach the album until Save. Warn before abandoning a dirty draft. Keep edits recoverable after failures and explain any partial progress. Verify existing and new albums, Settings, reload and navigation. Integrate with B01 before release.
3. **B03 · Responsive Compare.** As a photographer I want to see and inspect my plotted systems alongside examples on any device. Plot a visible curve on Chromium and WebKit at 320, 390, 768, 1023, 1024, 1280 and 1440 px. Keep controls reachable, examples legible and the plot usable with examples open. Preserve framing, fixed distance and range behaviour. Use the same chart for touch, keyboard and pointer.

### Batch B · speed and recovery

4. **B04 · Image requests.** As an owner I want a grid to use cached thumbnails so that opening an album does not download the whole library. A 40-photo album should request zero full versions before opening a photo and reuse cached thumbnails on refresh. Prune only after a complete successful load. Invalidate changed versions and clear on account change or logout. Use thumbnails for small suggestions and examples. Coordinate with B02 and B03.
5. **B05 · Incremental collections.** As a visitor I want the first photos while the rest load. Landing needs at most eight records. Render page one independently, bound mounted cards and keep later pages reachable. Preserve filters, deep links and recommendations across the collection. Detect repeated cursors and remove silent truncation after 50 pages. Test a 1,000-photo collection and a failure on page two.
6. **B06 · Honest states.** As a visitor I want an appropriate action after a slow, empty, missing, protected or failed request. Distinguish these from unmatched filters. Retain usable results and give a retry on transient errors. Preserve password handling. Shares gallery state with B05.
7. **B08 · Shareable photo navigation.** As a viewer I want the URL to follow the current photo so that copying and reloading it opens that same image. Verify keyboard and button navigation, Back and Escape in gallery and public album routes. Escape returns to the collection. Landing thumbnails open their own photo. Coordinate with B05.

### Batch C · accessibility, first visit and safeguards

8. **B07 · Keyboard and visual access.** As a keyboard or low-vision user I want named controls, visible focus and readable metadata. Tab stays inside open dialogs and returns on close. Filters work with Enter and Space. Test both themes, reduced motion and touch targets. Keep shared primitives and photo lightbox behaviour.
9. **B09 · Trustworthy first use.** As a new visitor I want the app to distinguish my actual gear from examples. Start empty or offer explicit sample gear. Preserve existing user data. Remove unavailable demo actions and unsupported promises about saved comparisons. Give a direct working path to Compare.
10. **B10 · Screen availability.** As an operator I want disabled screens to stay unmounted while initial settings load. With a delayed disabled flag, issue no screen requests. Provide an explicit failure policy and recovery. Continue to enforce authorisation on the server.
11. **B11 · Lean entry and embeds.** As a reader I want landing and embed pages to skip unnecessary catalogue downloads and reject empty photo selections with a useful message. Lazy-load the catalogue when needed. Verify direct and in-app navigation, fallback data, and both embed layouts.
12. **B12 · Local regression checks.** As a maintainer I want repeatable tests of optics, database limits and key journeys so a passing build cannot hide a broken task. Assert equivalence with tolerances. Run the app type check and build, catalogue checks, database fixtures and local browser checks. Keep production data and hosted CI out of the test loop.

### Batch D · independent UX review and implementation

13. **B13 · Measured improvements.** As a photographer I want a clear next action and readable, consistent controls. Assess the same desktop and mobile evidence in three independent reviews. Cover all five experience planes, eleven rubric categories and five geometry rules. Reconcile recommendations against measurements and product constraints. Implement the combined supported changes. Repeat the evaluation on the final build and document residual issues.

## Implementation and release decisions

Keep optically significant calculations in the engine and existing matching helpers. Use the existing query cache and cursor contract. Distinguish the thumbnail lifecycle from full image display. Keep the viewport within the app shell. Maintain separate owner, approved-gallery and protected-album paths. Do not install a new identity provider, introduce a new gallery, redesign the brand, or persist private drafts to shared browser storage.

Verify changes locally with synthetic accounts, photos and delayed or failed responses. Record the environments and limitations alongside the results. The release target is the fork's master branch. No data migration, remote writes to user libraries, or separate deployment is part of this work.

## Running the checks locally

Use Node 24. From the repository root run `npm run build` to install locked app dependencies, type-check the client and build the production bundle. Run `npm test` for optics, catalogue validation, transactional album fixtures, gallery pagination and the Pages Functions type check. Once per Playwright version install the browsers with `cd app && npx playwright install chromium webkit`. Back at the root run `npm run test:browser` after building. The browser test intercepts all traffic and serves the build from disk.

The browser suite covers landing request limits, deep links, Back, Escape, delayed screen settings, empty embeds, catalogue fallback and keyboard inspection of plotted systems at seven widths with examples open and closed. The database tests run against SQLite with simulated D1 parameter limits. These checks do not certify a live identity provider, database or object store.

The owner upload and cache checks require a separate local signed-in fixture. Open a 40-photo album with an empty browser cache. Check for 40 thumbnail requests and zero full images. Reload and check for zero repeat image requests. Edit a title and add a file. Confirm only the private file was posted. Cancel Reload and navigation and verify the draft survives. Force a photo update failure midway through Save. Check the count of completed updates and retry the remaining changes. Album membership and settings commit together. Photo metadata writes commit individually before that transaction.

## Delivery record

B01–B12 shipped to the fork in the first batch ending at `eb22b02`. The [three independent reviews, decision record and final assessment](ux/README.md) cover B13 and the checks against each batch. GitHub Issues were disabled for the fork, so this document is the issue register.

### Follow-up issues from verification

14. **B14 · Dependency maintenance.** As a maintainer I want supported build and routing dependencies so that local development and user navigation remain reliable. Review npm and Bun resolutions, handle compatible updates separately from major migrations and compare the audit reports. Recheck the Pages build, local admin proxy, metadata grid, login redirects and unsaved-change guards.
15. **B15 · Entry cost.** As a visitor I want a small download on the first visit. Profile the entry dependencies, isolate heavy route-only code and compare compressed bytes with the initial 236.44 kB baseline. Preserve the reliable landing handoff, deferred catalogue and first-page gallery timings.
