// Keep the customer-facing workflow fixed at pages 1–3.
// Internal destinations start at 10 so they never become extra workflow steps.
export const APP_PAGE = Object.freeze({
  CLUB_SELECTION: 1,
  GARMENT_SELECTION: 2,
  REVIEW_EXPORT: 3,

  INTERNAL_PAGE_START: 10,
  CLUB_SETUP: 10,
  STYLE_GUIDE: 11,

  // Customer-facing preview route; deliberately excluded from the 1–3 workflow bar.
  CUSTOMER_SHOP_PREVIEW: 4,
});
