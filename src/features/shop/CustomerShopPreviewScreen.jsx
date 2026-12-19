import { useEffect, useMemo, useRef, useState } from 'react';
import {
  makeComposition,
} from '../../services/composition/clubComposition.js';
import { defaultPlacement } from '../../utils/placement.js';
import { APP_PAGE } from '../../utils/appPages.js';
import {
  getClubShopPriceSummary,
  formatShopPrice,
} from '../../services/pricing/clubShopPricing.js';
import backgroundTop from '../../assets/Background-Element-Top.png';
import backgroundMid from '../../assets/Background-Element-Mid.png';
import backgroundBottom from '../../assets/Background-Element-Bot.png';
import './CustomerShopPreviewScreen.css';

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
    '--shop-accent': secondaryColour,
  };

  async function ensureArtwork(garment, variant) {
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
  }

  useEffect(() => {
    products.forEach(({ garment, variants }) => {
      ensureArtwork(garment, variants[0]);
    });
    // The selected club and its selected garment collection define this preview.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeClub?.id, products]);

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalProduct?.garment.id, modalVariant?.id]);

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
          <img className="banner-shape-top" src={backgroundTop} alt="" />
          <img className="banner-shape-mid" src={backgroundMid} alt="" />
          <img className="banner-shape-bottom" src={backgroundBottom} alt="" />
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
