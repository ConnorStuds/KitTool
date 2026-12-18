export function cleanName(value) {
  const normalized = String(value || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '');

  const cleaned = normalized
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return cleaned || 'product';
}

export function buildProductFilename(club, garment, variant, size, format) {
  return [
    cleanName(club?.name),
    cleanName(garment?.name),
    cleanName(variant?.name),
  ].join('-') + `-${size}x${size}.${format}`;
}
