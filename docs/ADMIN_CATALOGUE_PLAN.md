# Admin Catalogue — Planning Specification

Status: agreed direction / planning only. No admin catalogue implementation has been started. This document records the user's decisions so future work can be scoped without reopening settled questions.

## Product purpose

The admin catalogue/menu is a product-information catalogue for ClubKit Studio. It is not an e-commerce shop and does not manage stock or orders. Its main practical purpose is to make the garment range easy to maintain, especially the base prices that are reviewed and updated each year. Data should be structured sensibly for a possible future website-hosted webapp.

## Delivery order and dependency

The agreed approach is to build up a useful, well-organised garment image library first. The Admin Catalogue/menu work comes afterwards, once there is a good library of garment images to catalogue. Do not make the image library dependent on website SKUs or pricing, and do not delay image-library organisation while waiting for SKU information.

When the catalogue is introduced, it should reference the existing library assets using stable internal IDs. Website SKUs are external matching references added to garment styles later; they must not be used as image IDs or as the identity of a library asset. The catalogue and image library should remain cleanly separated so that SKU or price changes do not break image links.

## Core data model

Keep these concepts separate:

1. **Product listing** — one garment record with a stable product ID, name, one shared GBP price, and one unique SKU.
2. **Colour variation** — a colour belonging to a product listing, with its own front-facing image for the initial version. No separate SKU or price per colour.
3. **Category assignment** — links a product to one or more sport / garment-type combinations. Categories organise products; they do not own them.
4. **Product information** — shared product-level fields such as SKU and price. Descriptions, tags, and further metadata can be considered later.

Example: a product called “Club Home Shirt” can be assigned to Football → Shirt and Rugby → Shirt, have one SKU and one GBP price, and contain Red / Blue / Black colour variations with one front image per colour.

## Listing management

Required initial capabilities:
- Add a listing.
- Edit an existing listing.
- Delete a listing.
- Enter the garment name.
- Add one or more colours and upload one front-facing image for each colour.
- Select the default display image from the images belonging to that listing.
- Add a single SKU for the whole listing.
- Add one shared price in GBP (£), applying across all colours.
- Assign the listing to multiple sports and garment types.

The simple add-listing workflow should be: garment name → sports / garment types → colours and image uploads → choose default display image → SKU and price → save. The exact screen layout can be designed later; keep it uncomplicated.

For now, each colour has one front image only. Rear views and additional image angles are explicitly deferred, but the data model should not make adding them later difficult.

## Colours

- Colours are managed on each listing.
- Admins can add or delete colours.
- Colour naming conventions are expected to be standardised before upload.
- Do not add colour renaming in the initial admin workflow.
- Each colour has one front-facing image for now.
- The listing has a selectable default display image from its available colour images.

## Sports and garment categories

Use a dynamic two-level structure:
- Sport (for example Football, Rugby, Basketball).
- Garment type within a sport (for example Shirt, Shorts, Socks, Goalkeeper).

Requirements:
- Admins can create and manage sports.
- Admins can create and manage garment types under each sport.
- Check for duplicate category names when creating a category. Comparison should be sensible about case and surrounding whitespace.
- A listing can be assigned to multiple sports and garment types. The same product must not need duplicate product records just because it is used in multiple sports.
- Changing or removing a category assignment must not otherwise change the product listing.
- Renaming or deleting a category must not delete products.
- When a category is deleted, only the category and its assignments are removed; product records, images, colours, SKU, and price remain intact.
- Confirm category deletion and explain the effect before proceeding.

## SKU and pricing

- One SKU per product listing, shared by all colour variations.
- SKU must be unique across listings.
- Check for duplicate SKUs when adding or editing a listing; block saving and clearly identify the conflict.
- One shared price per listing, in GBP (£). All colours share that price.
- Prefer storing money as integer pence internally (for example £34.99 = 3499) to avoid floating-point rounding errors.
- The SKU is intended to match an existing product in the website team's product database. ClubKit is not creating a separate website listing.

### Annual base-price update process

The user's intended routine is to update the base price of garment styles as the range is reviewed each year. This is an occasional annual maintenance task, not live or automatic website synchronisation.

The planned workflow should support both:
- Editing a garment style's base price directly in the Admin Catalogue/menu.
- Importing the website team's current SKU/price spreadsheet, matching rows by SKU, and preparing a review before applying changes.

For spreadsheet updates:
1. Match spreadsheet SKUs against the SKU stored on each ClubKit garment style/listing.
2. Prepare a preview showing matched rows, proposed price changes, unchanged prices, ClubKit styles missing from the spreadsheet, unknown spreadsheet SKUs, and duplicate/ambiguous SKUs.
3. Never change unmatched or ambiguous styles automatically.
4. Let the user review and approve the proposed changes before applying them.
5. Keep a record of the previous base price and update date if practical.

The base price belongs to the garment style/listing and is shared across its colour variations; colours do not get separate prices or SKUs in the initial design. Store money as integer pence internally.

Page 4 / Customer Shop Preview should read the current base price from the catalogue as its single source of truth. Once a garment's base price is updated, future previews should use the new price automatically, without the user editing each club separately. Existing temporary pricing defaults should be replaced by catalogue values when this integration is implemented.

Do not build automatic website sync, checkout, or e-commerce functionality unless the user changes this direction.

## Deletion and reference safety

### Product listing deletion
- Always show a confirmation before deleting a listing.
- Check whether its images or other linked assets are referenced elsewhere in the app/library.
- Explain what is linked and what will be affected.
- Offer an explicit override to proceed when references exist, after a clear warning and a second deliberate confirmation where destructive consequences warrant it.
- Do not silently break references or remove shared assets that are still used elsewhere.

### Image deletion
- Check whether the image is linked to a product, colour variation, club/project, or another app/library record.
- If in use, explain the references and offer an explicit override.
- Prefer preserving shared assets by default. An override must clearly explain that other records may lose access to that image.

### Category deletion
- Always confirm.
- Explain that category assignments will be removed.
- Never delete the product listings or their product data as a side effect.

### General
- Re-check references immediately before deletion, not only when opening the confirmation.
- Use safe, recoverable deletion behaviour where possible.
- Never automatically delete unrelated or unassigned library assets as a side effect.

## Explicit exclusions

Do not build these as part of the planned catalogue:
- Stock levels or inventory.
- Quantity management.
- Sizes or size variations.
- E-commerce listings, ordering, or checkout.
- Automatic website synchronisation.

## Later / deferred product information

Descriptions, tags, richer metadata, and more advanced organisation can be added after the basic catalogue is working and the user has decided what is genuinely useful. Do not add these fields to the first version speculatively.

## Suggested implementation sequence

The agreed high-level order is:
1. Build and organise a useful garment image library first. Keep library assets identified by stable internal IDs, independently of any website SKU.
2. Once the image library is in good shape, begin the Admin Catalogue/menu in small, reviewable increments.
3. Catalogue garment styles and link them to existing library images; support listing browse / add / edit / delete and the agreed colour-image/default-image workflow.
4. Add sport and garment-type management and multi-category assignments.
5. Add one external website SKU per garment style/listing, with uniqueness checks, and one shared GBP base price across all colours.
6. Add easy annual price maintenance: direct base-price editing plus an optional SKU-matched spreadsheet import with preview, exception reporting and explicit approval.
7. Connect Page 4 to the catalogue's current base prices so future previews automatically reflect annual price updates.
8. Add reference-aware deletion safeguards and complete regression checks.

The detailed order can be adjusted after inspecting the existing code and data structures. Before catalogue implementation, inspect the current IndexedDB garment records, portable catalogue writer, manifest relationships, and all places that reference garment/image IDs. Before changing any persistence shape, plan and test the migration carefully. Avoid casually changing the IndexedDB version or existing persisted shapes.

## User workflow and scope control

- The user is currently spending time using the app and collecting quality-of-life ideas.
- Do not start implementing this plan until the user explicitly says they are ready.
- Work one small task at a time; do not bundle unrelated improvements.
- GitHub `main` is the source of truth. Inspect current files before changes, commit focused updates directly to `main`, and report exact commits/files.
- Do not claim local build/runtime testing unless it was actually performed. The user pulls and tests locally.
