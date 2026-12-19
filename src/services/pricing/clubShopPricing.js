const TEMPORARY_BASE_PRICE_PENCE = Object.freeze({
  senior: 1400,
  junior: 900,
});

const DECORATION_PRICE_PENCE = Object.freeze({
  badge: 200,
  sponsor: 250,
});

/**
 * Central Page 4 pricing adapter.
 *
 * The screen consumes this pre-calculated summary only. When catalogue/admin
 * pricing is introduced, replace the temporary defaults here rather than
 * adding calculations to the storefront component.
 */
export function getClubShopPriceSummary({ club, garment, tier }) {
  const safeTier = tier === 'junior' ? 'junior' : 'senior';
  const configuredBasePrice = garment?.basePricePence
    ?? garment?.pricing?.basePricePence;
  const basePricePence = Number.isInteger(configuredBasePrice) && configuredBasePrice >= 0
    ? configuredBasePrice
    : TEMPORARY_BASE_PRICE_PENCE[safeTier];

  const placement = club?.shopPlacements?.[garment?.id]
    || garment?.placement
    || {};
  const lines = [
    { key: 'garment', label: 'Garment', amountPence: basePricePence },
  ];

  if (club?.badge) {
    lines.push({
      key: 'badge',
      label: 'Club badge',
      amountPence: DECORATION_PRICE_PENCE.badge,
    });
  }

  const placedSponsorIds = new Set(
    (placement.sponsors || []).map((item) => item.id)
  );
  const hasPlacedSponsor = (club?.sponsors || []).some(
    (sponsor) => sponsor?.image && placedSponsorIds.has(sponsor.id)
  );
  if (hasPlacedSponsor) {
    lines.push({
      key: 'sponsor',
      label: 'Sponsor',
      amountPence: DECORATION_PRICE_PENCE.sponsor,
    });
  }

  return {
    currency: 'GBP',
    tier: safeTier,
    lines,
    totalPence: lines.reduce((total, line) => total + line.amountPence, 0),
  };
}

export function formatShopPrice(amountPence, currency = 'GBP') {
  return new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency,
  }).format((Number(amountPence) || 0) / 100);
}
