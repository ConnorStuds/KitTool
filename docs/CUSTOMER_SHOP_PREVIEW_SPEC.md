# Page 4 — Customer-facing Club Shop Preview

**Status:** Version A — Riverside Athletic — was approved on 2026-12-19. The first production implementation and the approved Page 4 style refinement batch are on `main`. The user has signed off the local page-ID/routing test. Final Page 4 visual review and a fresh lint run after the React hooks dependency fix remain outstanding. The user previously reported a successful Vite build. This document remains the source of truth for the implementation.

## Purpose

Page 4 is a customer-facing shop presentation of the garments selected by the club and designed with the customer in the existing designer workflow. It is a read-only shop preview, not a live ecommerce store. Design walkthrough and approval happen in the designer; do not add a separate approval panel, approval status, or approval action to Page 4.

- Internal route ID: `APP_PAGE.CUSTOMER_SHOP_PREVIEW = 4`.
- It is not a fourth step in the visible 1–2–3 workflow navigation.
- Page 4 can be entered only from Page 3.
- Page 3's current bottom export-controls/action area is replaced by **Preview & Submit**.
- The preview stays in the existing application window; do not open a new Electron/browser window.
- Page 4 provides **Back to editing**, returning to Page 3.
- Do not add cart, checkout, payment, ordering, or customer account behaviour.

## Page 3 entry and Page 4 exit

On Page 3, replace the bottom export settings and export button area with one clear **Preview & Submit** action. Activating it changes the current app route to Page 4.

Page 4 does not display the 1–2–3 workflow bar. It has a discreet **Back to editing** action that returns to Page 3. The existing Page 3 editing state and selected club/garment should remain intact.

## Garment catalogue

For the first implementation:

- Show all garments selected for the active club in the Page 2 shop selection.
- Include the selected colour variants/design images belonging to those garments.
- Keep product order consistent with the club's garment selection.
- Present one catalogue entry per garment. When a garment has multiple selected colourways, show the colourways as choices in its product overview rather than duplicating the same garment in the catalogue.
- Use the existing generated/composed garment artwork; do not create replacement/generated product images.
- Do not add or require a new design-completion status yet. For now, assume every garment in the club selection is ready to display.
- A later designer-workflow task should introduce an explicit per-variant/image status (for example, draft / ready for shop) and have Page 4 filter on it. This is deferred, not a Page 4 implementation requirement.

Current data references to inspect during implementation:
- `activeClub.shopGarmentIds`
- `activeClub.shopVariantIds[garment.id]`
- `garment.variants[].id` and `garment.variants[].image`

Keep stable garment and variant IDs as references. Do not copy image bytes into a new shop-specific record or change the existing persistence schema for this screen.

## Storefront layout and branding

Two visual directions are included in the current HTML mock. They are alternatives for discussion, not two separate production pages.

### Shared identity and colour rules
- The customer-facing header uses a simple **MACRON** wordmark placeholder. Do not display the club name or a club badge beside it; this space is reserved for the site's own brand identity.
- The club name belongs in the banner as **“Made for [Club Name]”**, followed by one small subtitle such as **“Your club collection, ready to explore.”**
- Each club has exactly **two team colours** in this design: primary and secondary. Do not add a third team-colour swatch. Neutral white/off-white page surfaces are layout backgrounds, not team colours.
- The banner's static base must use a much darker, presentation-only derived shade of the club's **first / primary team colour**. Keep the original stored colour unchanged and use that original primary as the source for the banner's animated colour treatment. The second team colour is used for restrained accents and supporting details.
- The mock's top comparison bar contains exactly two live-updating team-colour swatches beside the Version A/B controls. Switching example club updates both swatches. This is for design review only and is not part of the customer-facing shop.

### Version A — Riverside Athletic
- Compact forest-green banner using a darker OKLCH-derived shade of the first / primary team colour as its static base; the animated colour treatment samples the original primary.
- Lime is the second / accent team colour.
- A simple “Made for Riverside Athletic” heading with the shared small subtitle.
- MACRON wordmark placeholder in the shop header.

### Version B — Northshore Rovers
- Compact navy banner using a darker derived shade of the first / primary team colour as its static base; the animated colour treatment samples the original primary.
- Coral is the second / accent team colour.
- A simple “Made for Northshore Rovers” heading with the shared small subtitle.
- MACRON wordmark placeholder in the light editorial-style shop header.

Both versions follow these rules:
- Keep the banner compact and subordinate to the storefront content, but allow enough height for the three-part club artwork to read clearly.
- Render the three existing club-background PNGs as one overlapping composite on the right side of the banner, matching `drawClubBackgroundTemplate` exactly: bottom/primary, middle/secondary, top/primary, all tinted by `tintTemplateLayer` and drawn into identical 1200 × 1200 bounds. Enlarge the square composite so it overhangs the banner's top and bottom and is clipped by the banner. Preserve exact tint values/strength on mobile; adjust scale/position only to keep the copy legible.
- Keep the main shop background white and the product layout modern and unboxed: no borders/cards around individual garments.
- Product catalogue contains garments only.
- Target four products across on desktop. Adapt to three/two columns at narrower widths; mobile is secondary but should remain usable.
- Use the club's background artwork as decoration, separate from the site-branding wordmark.
- Use existing PNGs and CSS only; do not generate new imagery.
- Preserve PNG proportions and crispness. Scale the three shapes together as a balanced composition; use enough opacity/contrast to make them visible without overpowering the banner copy.
- Use the full garment image/colourway without distortion.

The two existing club-background PNG references are:
- `src/assets/Background-Element-Top.png`
- `src/assets/Background-Element-Mid.png`
- `src/assets/Background-Element-Bot.png`

The previous temporary sample club crest PNGs have been removed; the mock now uses the text placeholder **MACRON** instead.

The mock uses CSS-drawn garment silhouettes only as placeholders for the real composed artwork. These are not intended to replace the existing garment images in production.

## Senior / Junior selection

Provide a clear Senior / Junior segmented switch. Only one catalogue is displayed at a time.

- Both views have identical products, images, layout and product information.
- The only price difference between the tiers is the base garment price.
- Switching tier updates the catalogue prices and the open price overview, if one is open.
- Closing a product overview must not reset the tier selection or otherwise change the underlying shop.

## Pricing: UI data contract

Pricing values are temporary until the central pricing/admin work is implemented.

Current agreed demonstration values:

| Component | Senior | Junior |
|---|---:|---:|
| Base garment | £14.00 | £9.00 |
| Club badge | £2.00 | £2.00 |
| Sponsor | £2.50 | £2.50 |
| Initials | £2.00 | £2.00 |
| Number | £2.00 | £2.00 |

A fully decorated example is therefore £22.50 Senior and £17.50 Junior. Only the base garment price changes between tiers. Component charges appear only when that design uses the component.

**Current implementation boundary:** The present designer/composition model supports the club badge and positioned sponsor artwork, but does not yet represent initials or shirt numbers as design components. Page 4 currently itemises only the components it can verify from the existing design data. The agreed initials/number values remain part of the future pricing contract; do not add charges for them until those design components are modelled and rendered.

Future sources:
- The base garment price should come from the main garment listing/catalogue on Page 2.
- Badge, sponsor, initials and number prices will eventually be editable through the Admin menu.
- These values may change. Keep them outside the Page 4 component so custom values can be supplied later.
- The central pricing logic owns the calculations. Page 4 only displays the supplied total and line items; it must not become a second pricing engine.

Recommended presentation contract (amounts represented in pence to avoid floating-point currency errors):

```js
{
  currency: "GBP",
  tier: "senior", // or "junior"
  totalPence: 2250,
  lines: [
    { key: "garment", label: "Garment", amountPence: 1400 },
    { key: "badge", label: "Club badge", amountPence: 200 },
    { key: "sponsor", label: "Sponsor", amountPence: 250 },
    { key: "initials", label: "Initials", amountPence: 200 },
    { key: "number", label: "Number", amountPence: 200 }
  ]
}
```

The data provider supplies the pre-calculated `totalPence` and the actual `lines` for each garment/tier. Page 4 formats and displays them. If a component is not used on a particular design, it is omitted from that product's line items. The example is illustrative; the central pricing service/admin work is outside this issue.

## Product overview modal

Clicking a garment opens a centred overlay above the shop. It is not a route change or new window. Both visual concepts use the same modal behaviour and show the active club's accent palette.

Show:
- A larger version of the garment artwork.
- Garment name and selected colourway.
- Senior/Junior price.
- The itemised price breakdown and supplied total.
- Colourway choices where the garment has multiple selected designs.

Close behaviour:
- X button.
- Click on the dimmed area outside the modal.
- Escape key.

Interaction guarantees:
- Clicking inside the modal does not close it.
- The rest of the page is inert to pointer interaction while the modal is open.
- Closing it does not change the selected Senior/Junior view, product data, club settings, or Page 4 route.
- Lock background scrolling while open.
- Keep keyboard focus in the modal and return focus to the selected product when closed.
- Fit the modal within smaller windows without clipping the content.

## Export controls on Page 4

The current Page 3 export controls move to a small, low-emphasis control at the bottom of Page 4. It should blend into the shop footer and not compete visually with the garments.

Reuse the existing export operation and its current controls; do not create a second export implementation:
- Format: WebP or PNG.
- Square output size: 1200, 1000, 800, 700, 600 or 500.
- Export all selected shop images as the existing ZIP operation.

Current production references:
- `src/features/editor/EditorWorkspaceScreen.jsx` — existing export controls in the Page 3 preview panel.
- `src/features/review-export/useClubShopExport.js` — existing ZIP export implementation.
- `exportSize`, `batchFormat`, and `exportClubShopZip` are already passed through the App composition.

## Non-goals and future work

- No separate customer approval panel or approval action; design walkthrough and approval happen in the designer.
- No live checkout, payments, basket, order submission or fulfilment.
- No new image generation for production. The mock reuses the three existing club-background PNGs; it contains no temporary sample club crest images.
- No admin pricing editor in this task.
- No design-status filtering in this task.
- No changes to Page 1–3 design behaviour beyond replacing Page 3's bottom export area with the Page 4 action.
- No new window or external browser.

## Review mock

Standalone HTML mock: `Dev Ref/club-shop-preview-mock.html`.

The file now contains two shop-only design concepts that can be switched at the top:
- Version A: Riverside Athletic, forest primary / lime secondary palette, MACRON site-brand wordmark in the header, and a clear three-shape motif on the right side of the forest banner.
- Version B: Northshore Rovers, navy primary / coral secondary palette, MACRON site-brand wordmark in the header, and the same three-shape motif on the right side of the navy banner.
- The top comparison bar includes exactly two team-colour swatches (primary and secondary), which update when switching versions.
- Both banners display all three existing club-background PNGs as a larger, high-visibility decorative composition on the right. The images retain their proportions; desktop uses a stronger treatment, with a quieter but still visible treatment on mobile.

The Page 3 approval/entry screen is deliberately not shown in the mock. The customer is walked through designs and approves them in the designer; Page 4 is just the finished shop presentation. Production navigation remains: Page 3 is the only route into Page 4 via **Preview & Submit**, and Page 4 returns to Page 3 via **Back to editing**.

Both mock variants demonstrate the Senior/Junior switch, product overview modal, footer export settings and responsive garment grid. The mock uses the real existing club-background PNGs; it contains no sample club badge/crest images. The sample products and CSS garment shapes are illustrative, and the mock export button does not create files.



## Page 4 style refinements — implemented on `main` (2026-12-19)

The user approved and authorised this styling batch. The implementation is committed to `main`; final visual sign-off follows the user's local review. Changes are isolated to the Page 4 component and stylesheet; `src/App.css` (which contains the Page 1/2 backgrounds and animation rules) was not changed.

### Banner motif: colour, stacking and scale

The three PNGs must match the Club Setup background designer exactly, not appear as three adjacent images. The existing source of truth is `drawClubBackgroundTemplate` in `src/services/composition/clubComposition.js`:

- Bottom layer: `Background-Element-Bot.png`, tinted with the first kit's primary colour.
- Middle layer: `Background-Element-Mid.png`, tinted with the first kit's secondary colour.
- Top layer: `Background-Element-Top.png`, tinted with the first kit's primary colour.
- Draw order is bottom → middle → top. All three source images use identical 1200 × 1200 destination bounds, so their transparent artwork overlaps as a single stacked composition.
- Use the same `tintTemplateLayer` behaviour from `src/services/images/canvas.js` so colour values match the Club Setup designer; do not approximate the tint with CSS opacity or a generic filter.
- In Page 4's banner, scale the complete stack larger than the banner height and centre it vertically so both its top and bottom overhang the bar and are clipped by the banner's existing overflow boundary. Keep the stack on the right, clear of the copy, and visible at narrower widths.

### Banner base colour and ambient animation

- Continue sampling the active club's first kit primary colour as the original source colour.
- The banner's static base should be a much darker derived shade of that source. This must be a presentation-only derived value; do not change the stored kit colour.
- Implemented method: convert the sampled primary to OKLCH and lower its lightness by 0.15 while preserving hue. Reduce chroma only as needed to keep the result within sRGB. The value is derived for presentation only; the stored club colour is not changed.
- Add the same layered ambient movement used on Page 1 and Page 2, but tint its glow/wave colours from the original undarkened primary colour. The darkened derivative is only the static banner base.
- Page 4 reproduces the active Page 1/Page 2 movement/timing using its own namespaced `customer-shop-banner-wave` (16-second cycle) and `customer-shop-banner-trail` (23-second cycle). Its two translucent animation layers sample the original undarkened active-club primary instead of using the fixed green/olive colours in the existing Page 1/2 rules. Page 1/2 keyframes and selectors remain untouched. Reduced-motion preferences disable both Page 4 banner animations.
  
### Typography scaling

- All text inside the banner: 200% of its current font size (a 100% increase), preserving hierarchy between heading, supporting text and small label.
- All other Page 4 text outside the banner: 150% of its current font size (a 50% increase). This includes the site header, catalogue headings and product text, tier controls, modal, price breakdown, export controls and footer.
- Banner text is doubled (200% of previous sizes); all other Page 4 text is 150% of previous sizes. Line-height, responsive banner heights, controls, modal dimensions and wrapping were adjusted where needed. These changes apply to Page 4 only.



## Page 4 refinement follow-up — banner and collection intro (2026-12-19)

The user requested a final visual tightening pass after reviewing the committed banner and storefront:

- Darken the static banner base so it reads almost black, retaining a restrained trace of the active primary hue. This remains a presentation-only OKLCH derivative; the original kit colour continues to drive the glow.
- Reduce the scale of the animated glow/trail textures so more of their swirls are visible within the banner. Keep the 16-second / 23-second timing, reduced-motion support, and contained pseudo-element bounds.
- Enlarge the existing three-layer PNG composite by 20% without changing its tint, layer order, or right-side alignment. The banner clips the larger square more noticeably at its top and bottom.
- Remove the “Selected for your club” eyebrow above “Explore the collection”, retaining a clear top margin before the heading.
- Increase the supporting sentence beneath the collection heading by one Poppins weight step (400 to 500), in keeping with TYPE-06 body copy.

These are Page 4-only presentation changes. Do not alter the stored club palette or Page 1/2 animation rules.


## Page 4 banner animation visibility follow-up — 2026-12-19

After reviewing the near-black banner, the user reported that the animated treatment was still difficult to see. The previous treatment consisted of two sets of soft radial-gradient ellipses, with both layers blurred enough that their forms largely disappeared against the dark base. The updated treatment keeps the same two-layer CSS-only approach and original club-primary RGB source, but makes the geometry legible:

- The ambient layer now uses larger overlapping colour fields with stronger opacity and less blur, so the moving colour is visible as broad flowing areas rather than a barely perceptible haze.
- The trail layer now uses three large elliptical ring contours with clearer edges, stronger primary-colour opacity and only a small blur. The overlapping arcs should read as flowing ribbons/swirl contours.
- Both layers move their background positions and drift slightly in opposite directions. The original 16-second and 23-second cycles remain unchanged.
- Both layers remain clipped by the banner's overflow boundary; the existing reduced-motion rule still disables them.
- The three-PNG artwork stack is moved down by 10px without changing its scale, tint, layer order or horizontal position.

This is a Page 4-only CSS adjustment. It does not change the club's stored colours, the Page 1/2 animation rules, or the PNG artwork assets. Local visual review is still required to tune the balance against the actual club colours and banner dimensions.


### Issue #13 — denser banner swirls and artwork scale follow-up (2026-12-19)

The user asked to retain the prior animation as a fallback and try a denser version, while enlarging the PNG composition by 5% and moving it down another 5px.

- Artwork stack: desktop width increased by 5% (from 312/36vw/408px to approximately 328/37.8vw/428px); tablet and mobile widths increased from 324px/312px to 340px/328px. Vertical centre offset is now +15px (previously +10px), i.e. another 5px down. Horizontal alignment, tint, layer order and clipping are unchanged.
- Animation: kept the same two-layer ambient-field + elliptical-ring approach, but increased density from three ambient fields / three contours to six ambient fields / six contours. The extra contours overlap at varied scales and positions to create a fuller swirl/ribbon pattern. Reduced the ring blur slightly further for definition.
- The existing 16s/23s cycles, primary-colour source, banner clipping and reduced-motion handling are unchanged.
- The previous, less-dense animation remains recoverable in the preceding commit `43d98e01df64dc621b881294acec34124d516711`; this new iteration is committed separately for easy comparison/revert.

Latest CSS commit: `c2ca918b39fafd869684eb6738f701a2ac4c536d`.

No local screenshot, lint or build was run from the connected workflow; visual review is still required.
