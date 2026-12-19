import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CANVAS_SIZE,
  drawClubBackgroundTemplate,
  makeComposition,
} from '../../services/composition/clubComposition.js';
import { defaultPlacement } from '../../utils/placement.js';
import { APP_PAGE } from '../../utils/appPages.js';
import {
  getClubShopPriceSummary,
  formatShopPrice,
} from '../../services/pricing/clubShopPricing.js';
import './CustomerShopPreviewScreen.css';

function parseHexColour(colour) {
  const value = String(colour || '').trim();
  const shortHex = value.match(/^#([\da-f]{3})$/i);
  const fullHex = value.match(/^#([\da-f]{6})$/i);
  const hex = shortHex
    ? shortHex[1].split('').map((channel) => channel + channel).join('')
    : fullHex?.[1];
  if (!hex) return [38, 59, 48];
  return [0, 2, 4].map((index) => Number.parseInt(hex.slice(index, index + 2), 16));
}

function toLinearSrgb(channel) {
  const value = channel / 255;
  return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
}

function fromLinearSrgb(channel) {
  const value = Math.min(1, Math.max(0, channel));
  return value <= 0.0031308 ? value * 12.92 : 1.055 * (value ** (1 / 2.4)) - 0.055;
}

function toOklch(rgb) {
  const r = toLinearSrgb(rgb[0]);
  const g = toLinearSrgb(rgb[1]);
  const b = toLinearSrgb(rgb[2]);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const axisB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { lightness, chroma: Math.hypot(a, axisB), hue: Math.atan2(axisB, a) };
}

function oklchToLinearSrgb(lightness, chroma, hue) {
  const a = chroma * Math.cos(hue);
  const b = chroma * Math.sin(hue);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function toHexColour(linearRgb) {
  return '#' + linearRgb.map((channel) => {
    const value = Math.round(fromLinearSrgb(channel) * 255);
    return value.toString(16).padStart(2, '0');
  }).join('');
}

function deriveDarkBannerColour(colour) {
  const source = toOklch(parseHexColour(colour));
  const darkerLightness = Math.max(0.06, source.lightness - 0.15);
  let low = 0;
  let high = source.chroma;
  let best = oklchToLinearSrgb(darkerLightness, 0, source.hue);
  // Preserve hue and reduce chroma only as much as needed to stay in sRGB.
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const candidateChroma = (low + high) / 2;
    const candidate = oklchToLinearSrgb(darkerLightness, candidateChroma, source.hue);
    if (candidate.every((channel) => channel >= 0 && channel <= 1)) {
      low = candidateChroma;
      best = candidate;
    } else {
      high = candidateChroma;
    }
  }
  return toHexColour(best);
}

function getRgbCssValue(colour) {
  return parseHexColour(colour).join(', ');
}
function getSelectedVariants(club, garment) {
  const selectedIds = club?.shopVariantIds?.[garment.id] || [];
  return (garment.variants || []).filter(
    (variant) => selectedIds.includes(variant.id) && !!variant.image
  );
}

async function createShopArtwork(club, garment, variant) {
  const composed = await makeComposition(
    club,
    {
      ...garment,
      placement: club?.shopPlacements?.[garment.id]
        || garment.placement
        || defaultPlacement(),
    },
    variant
  );
  const output = document.createElement('canvas');
  output.width = 640;
  output.height = 640;
  const context = output.getContext('2d');
  if (!context) throw new Error('Could not prepare the shop artwork');
  context.drawImage(composed, 0, 0, output.width, output.height);
  return output.toDataURL('image/webp', 0.88);
}

function Artwork({ src, name, loading }) {
  if (loading && !src) {
    return <div className="customer-shop-artwork-loading" aria-label={`Preparing ${name} artwork`}><span /></div>;
  }
  return src
    ? <img src={src} alt={`${name} designed garment`} />
    : <div className="customer-shop-artwork-fallback" aria-label={`${name} artwork unavailable`}><span>◈</span><small>Preview unavailable</small></div>;
}

export default function CustomerShopPreviewScreen({ data, actions }) {
  const {
    activeClub,
    activeShopGarments,
    working,
    batchFormat,
    exportSize,
  } = data;
  const {
    setWorkflowPage,
    setBatchFormat,
    setExportSize,
    exportClubShopZip,
  } = actions;

  const [tier, setTier] = useState('senior');
  const [modalProductId, setModalProductId] = useState('');
  const [modalVariantId, setModalVariantId] = useState('');
  const [imageSources, setImageSources] = useState({});
  const [loadingImages, setLoadingImages] = useState({});
  const [exportOptionsOpen, setExportOptionsOpen] = useState(false);
  const [bannerArtwork, setBannerArtwork] = useState('');
  const imageCacheRef = useRef(new Map());
  const imagePromisesRef = useRef(new Map());
  const returnFocusRef = useRef(null);
  const modalRef = useRef(null);
  const closeButtonRef = useRef(null);

  const products = useMemo(() => activeShopGarments.map((garment) => ({
    garment,
    variants: getSelectedVariants(activeClub, garment),
  })).filter((product) => product.variants.length), [activeClub, activeShopGarments]);

  const modalProduct = products.find(
    (product) => product.garment.id === modalProductId
  ) || null;
  const modalVariant = modalProduct?.variants.find(
    (variant) => variant.id === modalVariantId
  ) || modalProduct?.variants[0] || null;

  const primaryColour = activeClub?.kitColours?.[0]?.primary || '#263b30';
  const secondaryColour = activeClub?.kitColours?.[0]?.secondary || '#b5cc46';
  const shopStyle = {
    '--shop-primary': primaryColour,
    '--shop-primary-rgb': getRgbCssValue(primaryColour),
    '--shop-banner-base': deriveDarkBannerColour(primaryColour),
    '--shop-accent': secondaryColour,
  };

  useEffect(() => {
    let cancelled = false;
    if (!activeClub) {
      setBannerArtwork('');
      return undefined;
    }

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_SIZE;
    canvas.height = CANVAS_SIZE;
    const context = canvas.getContext('2d');
    if (!context) {
      setBannerArtwork('');
      return undefined;
    }

    drawClubBackgroundTemplate(context, activeClub)
      .then(() => {
        if (!cancelled) setBannerArtwork(canvas.toDataURL('image/png'));
      })
      .catch((error) => {
        console.warn('Could not prepare the club shop banner artwork:', error);
        if (!cancelled) setBannerArtwork('');
      });

    return () => {
      cancelled = true;
    };
  }, [activeClub]);
  const ensureArtwork = useCallback(async (garment, variant) => {
    if (!activeClub || !garment || !variant) return;
    const key = `${garment.id}:${variant.id}`;
    const cached = imageCacheRef.current.get(key);
    if (cached) {
      setImageSources((current) => current[key] ? current : { ...current, [key]: cached });
      return cached;
    }
    const pending = imagePromisesRef.current.get(key);
    if (pending) return pending;

    setLoadingImages((current) => ({ ...current, [key]: true }));
    const promise = createShopArtwork(activeClub, garment, variant);
    imagePromisesRef.current.set(key, promise);
    try {
      const source = await promise;
      imageCacheRef.current.set(key, source);
      setImageSources((current) => ({ ...current, [key]: source }));
      return source;
    } catch (error) {
      console.error(`Could not compose ${garment.name} shop artwork:`, error);
      return null;
    } finally {
      imagePromisesRef.current.delete(key);
      setLoadingImages((current) => ({ ...current, [key]: false }));
    }
  }, [activeClub]);

  useEffect(() => {
    products.forEach(({ garment, variants }) => {
      ensureArtwork(garment, variants[0]);
    });
  }, [ensureArtwork, products]);

  useEffect(() => {
    if (!modalProduct || !modalVariant) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        setModalProductId('');
        return;
      }
      if (event.key !== 'Tab') return;

      const focusable = modalRef.current?.querySelectorAll(
        'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
      );
      if (!focusable?.length) {
        event.preventDefault();
        modalRef.current?.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = previousOverflow;
      returnFocusRef.current?.focus?.();
    };
  }, [modalProduct?.garment.id]);

  useEffect(() => {
    if (modalProduct && modalVariant) {
      ensureArtwork(modalProduct.garment, modalVariant);
    }
  }, [ensureArtwork, modalProduct?.garment.id, modalVariant?.id]);

  function openProduct(event, product) {
    returnFocusRef.current = event.currentTarget;
    setModalVariantId(product.variants[0].id);
    setModalProductId(product.garment.id);
  }

  function closeProduct() {
    setModalProductId('');
    setModalVariantId('');
  }

  const modalPrice = modalProduct
    ? getClubShopPriceSummary({ club: activeClub, garment: modalProduct.garment, tier })
    : null;
  const selectedImageKey = modalProduct && modalVariant
    ? `${modalProduct.garment.id}:${modalVariant.id}`
    : '';

  return (
    <div className={`customer-shop-screen${modalProduct ? ' is-modal-open' : ''}`} style={shopStyle}>
      <header className="customer-shop-header" inert={Boolean(modalProduct)}>
        <button
          type="button"
          className="customer-shop-back"
          onClick={() => setWorkflowPage(APP_PAGE.REVIEW_EXPORT)}
        >
          <span aria-hidden="true">←</span> Back to editing
        </button>
        <div className="customer-shop-wordmark" aria-label="Macron">MACRON</div>
        <div className="customer-shop-header-meta">
          <span>THE COLLECTION</span>
          <span className="customer-shop-preview-label">Shop preview</span>
        </div>
      </header>

      <section className="customer-shop-banner" inert={Boolean(modalProduct)} aria-label={`${activeClub?.name || 'Club'} shop collection`}>
        <div className="customer-shop-banner-copy">
          <span className="customer-shop-banner-eyebrow">YOUR CLUB COLLECTION</span>
          <h1>Made for {activeClub?.name || 'your club'}</h1>
          <p>Your club collection, ready to explore.</p>
        </div>
        <div className="customer-shop-banner-art" aria-hidden="true">
          {bannerArtwork && <img src={bannerArtwork} alt="" />}
        </div>
      </section>

      <main className="customer-shop-content" inert={Boolean(modalProduct)}>
        <div className="customer-shop-intro">
          <div>
            <span className="customer-shop-eyebrow">SELECTED FOR YOUR CLUB</span>
            <h2>Explore the collection</h2>
            <p>Choose a garment to see its details and price breakdown.</p>
          </div>
          <div className="customer-shop-tier-wrap">
            <span className="customer-shop-tier-caption">Shop range</span>
            <div className="customer-shop-tier-switch" role="group" aria-label="Shop age category">
              <button type="button" aria-pressed={tier === 'senior'} onClick={() => setTier('senior')}>Senior</button>
              <button type="button" aria-pressed={tier === 'junior'} onClick={() => setTier('junior')}>Junior</button>
            </div>
          </div>
        </div>

        <div className="customer-shop-collection-meta">
          <span>Club garments</span>
          <span>{products.length} {products.length === 1 ? 'garment' : 'garments'}</span>
        </div>

        {products.length ? (
          <div className="customer-shop-grid">
            {products.map(({ garment, variants }) => {
              const firstVariant = variants[0];
              const key = `${garment.id}:${firstVariant.id}`;
              const price = getClubShopPriceSummary({ club: activeClub, garment, tier });
              return (
                <button
                  type="button"
                  className="customer-shop-product"
                  key={garment.id}
                  onClick={(event) => openProduct(event, { garment, variants })}
                  aria-label={`View ${garment.name} details`}
                >
                  <span className="customer-shop-product-image">
                    <Artwork src={imageSources[key]} name={garment.name} loading={loadingImages[key]} />
                    {variants.length > 1 && <span className="customer-shop-colour-count">{variants.length} colourways</span>}
                  </span>
                  <span className="customer-shop-product-details">
                    <span className="customer-shop-product-name">{garment.name}</span>
                    <span className="customer-shop-product-price">{formatShopPrice(price.totalPence, price.currency)}</span>
                    <span className="customer-shop-product-cta">View details <span aria-hidden="true">↗</span></span>
                  </span>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="customer-shop-empty">
            <span>◈</span>
            <h2>No garments selected yet</h2>
            <p>Return to editing and select at least one garment colour to build this club collection.</p>
          </div>
        )}
      </main>

      <footer className="customer-shop-footer" inert={Boolean(modalProduct)}>
        <div className="customer-shop-footer-row">
          <p>{activeClub?.name || 'Club'} · ClubKit Studio shop preview</p>
          <button
            type="button"
            className="customer-shop-export-toggle"
            aria-expanded={exportOptionsOpen}
            onClick={() => setExportOptionsOpen((open) => !open)}
          >
            Export shop artwork <span aria-hidden="true">{exportOptionsOpen ? '⌃' : '⌄'}</span>
          </button>
        </div>
        {exportOptionsOpen && (
          <div className="customer-shop-export-options">
            <div>
              <strong>SHOP IMAGE EXPORT</strong>
              <small>Export all selected colour images</small>
            </div>
            <label>
              <span>FORMAT</span>
              <select value={batchFormat} onChange={(event) => setBatchFormat(event.target.value)} disabled={working}>
                <option value="webp">WebP</option>
                <option value="png">PNG</option>
              </select>
            </label>
            <label>
              <span>SIZE</span>
              <select value={exportSize} onChange={(event) => setExportSize(Number(event.target.value))} disabled={working}>
                {[1200, 1000, 800, 700, 600, 500].map((size) => (
                  <option key={size} value={size}>{size} × {size}</option>
                ))}
              </select>
            </label>
            <button type="button" onClick={exportClubShopZip} disabled={working || !products.length}>
              {working ? 'Preparing…' : 'Export ZIP'}
            </button>
          </div>
        )}
      </footer>

      {modalProduct && modalVariant && (
        <div className="customer-shop-modal-backdrop" onMouseDown={(event) => {
          if (event.target === event.currentTarget) closeProduct();
        }}>
          <section
            className="customer-shop-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="customer-shop-modal-title"
            ref={modalRef}
            tabIndex={-1}
          >
            <button
              ref={closeButtonRef}
              type="button"
              className="customer-shop-modal-close"
              onClick={closeProduct}
              aria-label="Close product details"
            >×</button>
            <div className="customer-shop-modal-art">
              <Artwork
                src={imageSources[selectedImageKey]}
                name={modalProduct.garment.name}
                loading={loadingImages[selectedImageKey]}
              />
            </div>
            <div className="customer-shop-modal-details">
              <span className="customer-shop-eyebrow">CLUB COLLECTION</span>
              <h2 id="customer-shop-modal-title">{modalProduct.garment.name}</h2>
              <p className="customer-shop-modal-colour">{modalVariant.name || 'Selected colourway'}</p>

              {modalProduct.variants.length > 1 && (
                <div className="customer-shop-colourways">
                  <span>AVAILABLE COLOURWAYS</span>
                  <div>
                    {modalProduct.variants.map((variant) => (
                      <button
                        key={variant.id}
                        type="button"
                        className={variant.id === modalVariant.id ? 'selected' : ''}
                        aria-pressed={variant.id === modalVariant.id}
                        onClick={() => setModalVariantId(variant.id)}
                      >
                        {variant.name || 'Colourway'}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="customer-shop-modal-tier" role="group" aria-label="Shop age category">
                <span>SHOP RANGE</span>
                <div>
                  <button type="button" aria-pressed={tier === 'senior'} onClick={() => setTier('senior')}>Senior</button>
                  <button type="button" aria-pressed={tier === 'junior'} onClick={() => setTier('junior')}>Junior</button>
                </div>
              </div>
              <div className="customer-shop-price-heading">
                <span>{tier === 'senior' ? 'Senior price' : 'Junior price'}</span>
                <strong>{formatShopPrice(modalPrice.totalPence, modalPrice.currency)}</strong>
              </div>
              <div className="customer-shop-price-breakdown">
                <h3>Price breakdown</h3>
                {modalPrice.lines.map((line) => (
                  <div className="customer-shop-price-line" key={line.key}>
                    <span>{line.label}</span>
                    <span>{formatShopPrice(line.amountPence, modalPrice.currency)}</span>
                  </div>
                ))}
                <div className="customer-shop-price-total">
                  <strong>Total</strong>
                  <strong>{formatShopPrice(modalPrice.totalPence, modalPrice.currency)}</strong>
                </div>
              </div>
              <p className="customer-shop-price-note">Prices shown are temporary guide prices for this preview.</p>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
