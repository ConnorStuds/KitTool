# Page 4 — Customer-facing Club Shop Preview

**Status:** Design scope agreed; standalone HTML mock created for review. This document is the source of truth for future implementation chats. The production app has not been changed for Page 4.

## Purpose

Page 4 is a customer-facing presentation of the garments selected by the club and designed in the existing Page 3 workflow. It is a read-only shop preview, not a live ecommerce store.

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

- Flat white main storefront background.
- A club banner with the club name/identity and styling derived from the full kit colour palette.
- Use the club's background artwork as a decorative branding layer, without placing the club badge in that background treatment. The badge may appear separately in the shop header or garment artwork.
- Existing PNG artwork only; do not generate new images.
- Use CSS for layout, colour, decorative treatments and interaction.
- Preserve PNG proportions and do not enlarge the assets excessively. Prefer natural or smaller display sizes; use opacity, positioning and cropping rather than stretching.
- Product catalogue contains garments only.
- No visible borders or boxed cards around individual products. Use whitespace and image staging to define the grid.
- Target four products across on desktop. Adapt to three/two columns at narrower widths; mobile is secondary but should remain usable.
- Use the full garment image/colourway without stretching it.

The existing PNG references are:
- `src/assets/Background-Element-Top.png`
- `src/assets/Background-Element-Mid.png`
- `src/assets/Background-Element-Bot.png`

The HTML mock uses CSS-drawn garment silhouettes only as placeholders for the real composed artwork. These are not intended to replace the existing garment images in production.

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

Clicking a garment opens a centred overlay above the shop. It is not a route change or new window.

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

- No live checkout, payments, basket, order submission or fulfilment.
- No new image generation.
- No admin pricing editor in this task.
- No design-status filtering in this task.
- No changes to Page 1–3 design behaviour beyond replacing Page 3's bottom export area with the Page 4 action.
- No new window or external browser.

## Review mock

Standalone HTML mock: `Dev Ref/club-shop-preview-mock.html`.

It demonstrates the Page 3 entry action, same-window transition, Page 4 store layout, Senior/Junior switch, product overview modal, footer export settings, and return to Page 3. It is a prototype only: sample club/products and CSS garment shapes are illustrative; its export button does not create files.

