# Admin Catalogue — Planning Specification

Status: agreed direction / planning only. No admin catalogue implementation has been started. This document records the user's decisions so future work can be scoped without reopening settled questions.

## Product purpose

The admin catalogue is a product-information catalogue for ClubKit Studio. It is not an e-commerce shop and does not manage stock or orders. The initial goal is straightforward listing management, with data structured sensibly for a possible future website-hosted webapp.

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

### Future annual price update process

The likely workflow is manual and occasional (perhaps annually), not automatic synchronisation:
1. User supplies a current SKU/price spreadsheet from the website team.
2. Match spreadsheet SKUs against ClubKit listing SKUs.
3. Prepare a preview/report showing matched rows, changed prices, unmatched ClubKit listings, unknown spreadsheet SKUs, and duplicate/ambiguous SKUs.
4. Do not change unmatched or ambiguous listings.
5. Let the user review and approve proposed price changes before applying them.
6. Keep a record of previous price and update date if practical.

Do not build automatic website sync or e-commerce functionality unless the user changes this direction.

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

Build and verify in small increments:
1. Admin catalogue layout and listing browse / add / edit / delete.
2. Colour management, image upload, and default image selection.
3. Dynamic sport and garment-type management and multi-category assignments.
4. SKU uniqueness checks and shared GBP pricing.
5. Reference-aware deletion safeguards and final regression checks.

The order can be adjusted after inspecting the existing code and data structures. Before implementation, inspect the current IndexedDB garment records, portable catalogue writer, manifest relationships, and all places that reference garment/image IDs. Avoid casually changing IndexedDB version or existing persisted shapes; plan and test any migration.

## User workflow and scope control

- The user is currently spending time using the app and collecting quality-of-life ideas.
- Do not start implementing this plan until the user explicitly says they are ready.
- Work one small task at a time; do not bundle unrelated improvements.
- GitHub `main` is the source of truth. Inspect current files before changes, commit focused updates directly to `main`, and report exact commits/files.
- Do not claim local build/runtime testing unless it was actually performed. The user pulls and tests locally.
