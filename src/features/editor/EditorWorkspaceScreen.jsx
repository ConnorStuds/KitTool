import { CANVAS_SIZE } from '../../services/composition/clubComposition.js';
import { getGarmentColourSwatch } from '../../utils/garmentColours.js';
import { getRangeProgress } from '../../utils/range.js';
import { APP_PAGE } from '../../utils/appPages.js';

export default function EditorWorkspaceScreen({ data, actions, refs }) {
  const { leftOpen, clubs, clubsSectionOpen, clubSearch, filteredClubs, activeClubId, activeShopGarments, garmentsSectionOpen, garmentName, garmentSearch, filteredShopGarments, activeGarmentId, activeGarment, selectedVariantsForActiveGarment, activeVariantId, shopVariantSwatches, knownGarmentColours, previewZoom, historyStatus, showWarpHandles, warpOutline, warpCanvasPoints, previewReady, workflowPage, batchFormat, working, exportSize, activeClub, shopExportCount, rightOpen, sponsorLogosAccordionOpen, positionSizeAccordionOpen, layoutPresetName, layoutPresets, placementTarget, target, targetLabel, activeLayerWarp, activeLayerImageSource, warpEditMode } = data;
  const { setLeftOpen, openClubSetup, setClubSearch, setActiveClubId, removeClub, setClubsSectionOpen, setGarmentName, createGarment, setGarmentSearch, openGarmentForReview, removeGarment, addGarmentVariants, setActiveVariantId, setGarmentsSectionOpen, changePreviewZoom, resetPreviewZoom, undoPlacement, redoPlacement, resetPlacement, handlePointerDown, handlePointerMove, handlePointerUp, handleWarpPointerMove, handleWarpPointerUp, handleWarpPointerDown, setBatchFormat, setExportSize, exportClubShopZip, setRightOpen, addSponsor, removeSponsor, setSponsorLogosAccordionOpen, setLayoutPresetName, saveLayoutPreset, applySavedLayoutPreset, deleteLayoutPreset, selectTarget, updateTargetPlacement, disableLayerWarp, enableLayerWarp, setWarpEditMode, resetLayerWarp, setPositionSizeAccordionOpen } = actions;
  const { fileInputRef, canvasStageRef, previewRef } = refs;
  return (
    <main className="studio-main">
            <section className={`sidebar sidebar-left ${leftOpen ? '' : 'collapsed'}`}>
              <div className="sidebar-heading">
                {leftOpen && (
                  <div className="sidebar-title-wrap">
                    <h2>SHOP ITEMS</h2>
                  </div>
                )}
    
                <button
                  className="edge-collapse-button edge-collapse-left"
                  onClick={() => setLeftOpen((value) => !value)}
                  title={leftOpen ? 'Collapse library' : 'Expand library'}
                  aria-label={leftOpen ? 'Collapse library' : 'Expand library'}
                >
                  {leftOpen ? '‹' : '›'}
                </button>
              </div>
    
              {leftOpen && (
                <div className="sidebar-content">
                  <section className="panel-section library-accordion">
                    <div className="section-title-row library-section-heading">
                      <h3>CLUBS</h3>
                      <span className="count-pill">{clubs.length}</span>
                    </div>
                    <div className="library-section-content" id="shop-items-clubs-content" hidden={!clubsSectionOpen}>
    
                    <div className="create-row club-library-create">
                      <button
                        type="button"
                        className="club-library-setup-button"
                        onClick={() => openClubSetup()}
                      >
                        + Set up new club
                      </button>
                    </div>
    
                    <input
                      className="library-search"
                      type="search"
                      value={clubSearch}
                      onChange={(event) => setClubSearch(event.target.value)}
                      placeholder="Search clubs..."
                      aria-label="Search clubs"
                    />
    
                    <div className="library-list club-library-list">
                      {filteredClubs.map((club) => (
                        <div className={`club-library-item ${activeClubId === club.id ? 'selected' : ''}`} key={club.id}>
                          <button
                            className={`library-item club-select-button ${activeClubId === club.id ? 'selected' : ''}`}
                            onClick={() => setActiveClubId(club.id)}
                          >
                            <span className="club-avatar">
                              {club.name?.slice(0, 1).toUpperCase() || 'C'}
                            </span>
                            <span className="library-item-copy">
                              <strong>{club.name}</strong>
    
                            </span>
                            {activeClubId === club.id && <span className="selected-mark">●</span>}
                          </button>
                          <button
                            className="remove-button library-delete-button"
                            onClick={() => removeClub(club.id)}
                            title={`Delete ${club.name}`}
                            aria-label={`Delete ${club.name}`}
                          >×</button>
                        </div>
                      ))}
    
                      {!clubs.length && (
                        <p className="empty-message">
                          Create a club to start building your product images.
                        </p>
                      )}
                      {!!clubs.length && !filteredClubs.length && (
                        <p className="empty-message compact">No clubs match that search.</p>
                      )}
                      </div>
                    </div>
                  </section>
                  <button
                    type="button"
                    className="accordion-panel-toggle"
                    aria-expanded={clubsSectionOpen}
                    aria-controls="shop-items-clubs-content"
                    aria-label={clubsSectionOpen ? 'Collapse clubs section' : 'Expand clubs section'}
                    onClick={() => setClubsSectionOpen((value) => !value)}
                  >
                    <span aria-hidden="true">{clubsSectionOpen ? '⌃' : '⌄'}</span>
                  </button>
    
                  <div className="sidebar-divider" />
    
                  <section className="panel-section garment-library-section library-accordion">
                    <div className="section-title-row library-section-heading">
                      <h3>SHOP GARMENTS</h3>
                      <span className="count-pill">{activeShopGarments.length}</span>
                    </div>
                    <div className="library-section-content" id="shop-items-garments-content" hidden={!garmentsSectionOpen}>
    
                    <div className="create-row">
                      <input
                        value={garmentName}
                        onChange={(event) => setGarmentName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') createGarment();
                        }}
                        placeholder="New garment name"
                      />
                      <button className="add-button" onClick={createGarment}>+</button>
                    </div>
    
                    <input
                      className="library-search"
                      type="search"
                      value={garmentSearch}
                      onChange={(event) => setGarmentSearch(event.target.value)}
                      placeholder="Search garments..."
                      aria-label="Search garments"
                    />
    
                    <div className="library-list garment-library-list">
                      {filteredShopGarments.map((garment) => (
                        <div className={`garment-library-item ${activeGarmentId === garment.id ? 'selected' : ''}`} key={garment.id}>
                          <button
                            className="library-item garment-select-button"
                            onClick={() => openGarmentForReview(garment)}
                          >
                            <span className="library-item-copy">
                              <strong>{garment.name}</strong>
                              <small>{(garment.variants || []).length} colour images</small>
                            </span>
                            {activeGarmentId === garment.id && <span className="selected-mark">●</span>}
                          </button>
                          <button
                            className="remove-button library-delete-button"
                            onClick={() => removeGarment(garment.id)}
                            title={`Delete ${garment.name}`}
                            aria-label={`Delete ${garment.name}`}
                          >×</button>
                        </div>
                      ))}
                      {!activeShopGarments.length && (
                        <p className="empty-message">
                          This club shop has no garments yet. Go back to Choose Garments to add some.
                        </p>
                      )}
                      {!!activeShopGarments.length && !filteredShopGarments.length && (
                        <p className="empty-message compact">No garments available in this shop.</p>
                      )}
                    </div>
    
                    <div className="garment-colour-heading">
                      <strong>{activeGarment ? `COLOURS · ${activeGarment.name}` : 'COLOURS'}</strong>
                      <span className="count-pill">{selectedVariantsForActiveGarment.length}</span>
                    </div>
    
                    {!activeGarment ? (
                      <p className="empty-message compact">Select a garment to add and manage its colours.</p>
                    ) : (
                      <>
                        <label className="upload-dropzone garment-upload-dropzone">
                          <span className="upload-plus">+</span>
                          <strong>Upload garment colours</strong>
                          <small>Select one or more PNG, JPG or WebP images</small>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(event) => {
                              addGarmentVariants(event.target.files);
                              event.target.value = '';
                            }}
                          />
                        </label>
    
                        {!!activeGarment.variants?.length && (
                          <>
                            <div className="batch-colour-list-heading">
                              <span>COLOUR</span>
                            </div>
                            <div className="variant-list">
                            {selectedVariantsForActiveGarment.map((variant) => (
                                <div className={`variant-library-item ${activeVariantId === variant.id ? 'selected' : ''}`} key={variant.id}>
                                  <button
                                    className="variant-item"
                                    onClick={() => setActiveVariantId(variant.id)}
                                  >
                                    <span className="variant-item-name">{variant.name}</span>
                                    <span
                                      className="variant-name-swatch"
                                      aria-hidden="true"
                                      style={{
                                        background: (() => {
                                          const swatch = shopVariantSwatches.get(variant.id)
                                            || getGarmentColourSwatch(variant.name, knownGarmentColours);
                                          if (!swatch) {
                                            return 'repeating-linear-gradient(135deg, #28291f 0, #28291f 4px, #39382a 4px, #39382a 8px)';
                                          }
                                          return swatch.first === swatch.second
                                            ? swatch.first
                                            : `linear-gradient(135deg, ${swatch.first} 0 50%, ${swatch.second} 50% 100%)`;
                                        })(),
                                      }}
                                    />
                                    {activeVariantId === variant.id && <span className="variant-check">✓</span>}
                                  </button>
                                </div>
                              ))}
                            </div>
    
                          </>
                        )}
                        {!activeGarment.variants?.length && (
                          <p className="empty-message compact">No colours uploaded for this garment yet.</p>
                        )}
                      </>
                    )}
                      </div>
                    </section>
                    <button
                      type="button"
                      className="accordion-panel-toggle"
                      aria-expanded={garmentsSectionOpen}
                      aria-controls="shop-items-garments-content"
                      aria-label={garmentsSectionOpen ? 'Collapse shop garments section' : 'Expand shop garments section'}
                      onClick={() => setGarmentsSectionOpen((value) => !value)}
                    >
                      <span aria-hidden="true">{garmentsSectionOpen ? '⌃' : '⌄'}</span>
                    </button>
                </div>
              )}
    
              {!leftOpen && (
                <div className="collapsed-icons">
                  <span title="Clubs">♧</span>
                  <span title="Garments">◈</span>
                </div>
              )}
            </section>
    
            <section className="workspace">
              <div className="preview-area">
                <div className="preview-heading">
                  <div>
                    <h1>Product preview</h1>
                  </div>
    
                  <div className="preview-heading-actions">
                    <div className="preview-zoom-controls">
                      <button
                        className="zoom-button"
                        onClick={() => changePreviewZoom(-0.1)}
                        disabled={previewZoom <= 0.5}
                        title="Zoom out"
                        aria-label="Zoom out"
                      >
                        −
                      </button>
                      <button
                        className="zoom-level"
                        onClick={resetPreviewZoom}
                        title="Reset zoom"
                      >
                        {Math.round(previewZoom * 100)}%
                      </button>
                      <button
                        className="zoom-button"
                        onClick={() => changePreviewZoom(0.1)}
                        disabled={previewZoom >= 2.5}
                        title="Zoom in"
                        aria-label="Zoom in"
                      >
                        +
                      </button>
                    </div>
                    <div className="toolbar-actions">
                      <button
                        className="toolbar-button history-button"
                        onClick={undoPlacement}
                        disabled={!activeGarment || !historyStatus.canUndo}
                        title="Undo (Ctrl/Cmd + Z)"
                        aria-label="Undo last placement change"
                      >
                        ↶ <span>Undo</span>
                      </button>
                      <button
                        className="toolbar-button history-button"
                        onClick={redoPlacement}
                        disabled={!activeGarment || !historyStatus.canRedo}
                        title="Redo (Ctrl/Cmd + Shift + Z or Ctrl + Y)"
                        aria-label="Redo placement change"
                      >
                        ↷ <span>Redo</span>
                      </button>
                      <button
                        className="toolbar-button"
                        onClick={resetPlacement}
                        disabled={!activeGarment}
                        aria-label="Reset position"
                      >
                        ↺ <span>Reset</span>
                      </button>
                    </div>
                  </div>
                </div>
    
                <div className="canvas-stage" ref={canvasStageRef}>
                  <div
                    className="canvas-wrap"
                    style={{
                      position: 'relative',
                      transform: `scale(${previewZoom})`,
                      transformOrigin: 'center center',
                    }}
                  >
                    <canvas
                      ref={previewRef}
                      width={CANVAS_SIZE}
                      height={CANVAS_SIZE}
                      className="product-canvas"
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                    />
    
                    {showWarpHandles && (
                      <svg
                        viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
                        preserveAspectRatio="none"
                        className="warp-overlay"
                        onPointerMove={handleWarpPointerMove}
                        onPointerUp={handleWarpPointerUp}
                        onPointerCancel={handleWarpPointerUp}
                      >
                        <polyline
                          points={warpOutline}
                          fill="none"
                          stroke="#e3222b"
                          strokeWidth="2"
                          vectorEffect="non-scaling-stroke"
                          pointerEvents="none"
                        />
    
                        {warpCanvasPoints.map((point, index) => (
                          <circle
                            key={`handle-${index}`}
                            cx={point.x}
                            cy={point.y}
                            r="9"
                            fill="#ffffff"
                            stroke="#e3222b"
                            strokeWidth="3"
                            vectorEffect="non-scaling-stroke"
                            style={{
                              pointerEvents: 'auto',
                              cursor: 'grab',
                              touchAction: 'none',
                            }}
                            onPointerDown={(event) =>
                              handleWarpPointerDown(event, index)
                            }
                          />
                        ))}
                      </svg>
                    )}
    
                    {!previewReady && (
                      <div className={`canvas-empty ${workflowPage === APP_PAGE.REVIEW_EXPORT ? 'canvas-empty-shop' : ''}`}>
                        <div className="empty-symbol">◈</div>
                        {workflowPage === APP_PAGE.REVIEW_EXPORT ? (
                          activeShopGarments.length ? (
                            <>
                              <h3>Loading garment preview</h3>
                              <p>Your first selected shop image is being prepared.</p>
                            </>
                          ) : (
                            <>
                              <h3>Select a garment to get started</h3>
                              <p>Return to Choose Garments and tick at least one colour image for this club. Your selected garment will appear here.</p>
                            </>
                          )
                        ) : (
                          <>
                            <h3>Your product preview</h3>
                            <p>
                              Select a club, add a garment image and your design will
                              appear here.
                            </p>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                </div>
    
                
              </div>
    
              <div className="preview-export-panel">
                <strong className="preview-export-title">Export</strong>
                <div className="preview-export-controls">
                  <label className="batch-format-control">
                    <span>FORMAT</span>
                    <select
                      value={batchFormat}
                      onChange={(event) => setBatchFormat(event.target.value)}
                      aria-label="Export format"
                      disabled={working}
                    >
                      <option value="webp">WebP</option>
                      <option value="png">PNG</option>
                    </select>
                  </label>
                  <label className="export-size-control">
                    <span>SIZE</span>
                    <select
                      value={exportSize}
                      onChange={(event) => setExportSize(Number(event.target.value))}
                      aria-label="Export resolution"
                      disabled={working}
                    >
                      <option value="1200">1200 × 1200</option>
                      <option value="1000">1000 × 1000</option>
                      <option value="800">800 × 800</option>
                      <option value="700">700 × 700</option>
                      <option value="600">600 × 600</option>
                      <option value="500">500 × 500</option>
                    </select>
                  </label>
                  <button
                    className="export-button export-primary preview-export-button"
                    disabled={working || !activeClub || shopExportCount < 1}
                    onClick={exportClubShopZip}
                    title="Export all selected shop images as a ZIP"
                  >
                    {working ? 'Preparing…' : 'Export'}
                  </button>
                </div>
              </div>
            </section>
    
            <section className={`sidebar sidebar-right ${rightOpen ? '' : 'collapsed'}`}>
              <div className="sidebar-heading">
                {rightOpen && (
                  <div className="sidebar-title-wrap">
                    <h2>DESIGN CONTROLS</h2>
                  </div>
                )}
    
                <button
                  className="edge-collapse-button edge-collapse-right"
                  onClick={() => setRightOpen((value) => !value)}
                  title={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
                  aria-label={rightOpen ? 'Collapse design controls' : 'Expand design controls'}
                >
                  {rightOpen ? '›' : '‹'}
                </button>
              </div>
    
              {rightOpen && (
                <div className="sidebar-content inspector-content">
                  <div className="panel-section inspector-panel">
                    <h3 className="inspector-accordion-title">SPONSOR LOGOS</h3>
                    <div className="inspector-accordion" id="sponsor-logos-content" hidden={!sponsorLogosAccordionOpen}>
                      <div className="inspector-accordion-content">
                    {!activeClub ? (
                      <p className="empty-message">
                        Select or create a club first.
                      </p>
                    ) : (
                      <>
                        <div className="upload-card add-sponsor-upload-card">
                          <div className="upload-card-copy">
                            <strong>Sponsor logos</strong>
                            <small>
                              {activeClub.sponsors?.length
                                ? `${activeClub.sponsors.length} logos uploaded`
                                : 'Add a sponsor logo'}
                            </small>
                          </div>
                          <label className="small-upload-button add-sponsor-upload-button">
                            + Add logo
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(event) =>
                                addSponsor(event.target.files?.[0])
                              }
                            />
                          </label>
                        </div>
    
                        {(activeClub.sponsors || []).map((sponsor) => (
                          <div className="sponsor-row" key={sponsor.id}>
                            <img src={sponsor.image} alt="" />
                            <span>{sponsor.name}</span>
                            <button
                              className="remove-button"
                              onClick={() => removeSponsor(sponsor.id)}
                              title="Remove sponsor"
                            >
                              ×
                            </button>
                          </div>
                        ))}
    
                        {!activeClub.sponsors?.length && (
                          <p className="empty-message compact">
                            Sponsor logos will appear here.
                          </p>
                        )}
                      </>
                    )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="accordion-panel-toggle"
                    aria-expanded={sponsorLogosAccordionOpen}
                    aria-controls="sponsor-logos-content"
                    aria-label={sponsorLogosAccordionOpen ? 'Collapse sponsor logos' : 'Expand sponsor logos'}
                    onClick={() => setSponsorLogosAccordionOpen((value) => !value)}
                  >
                    <span aria-hidden="true">{sponsorLogosAccordionOpen ? '⌃' : '⌄'}</span>
                  </button>
    
                  <div className="panel-section positioning-section inspector-panel">
                    <h3 className="inspector-accordion-title">POSITION & SIZE</h3>
                    <div className="inspector-accordion" id="position-size-content" hidden={!positionSizeAccordionOpen}>
                      <div className="inspector-accordion-content">
                    {!activeGarment ? (
                      <p className="empty-message">
                        Choose a garment to edit its position.
                      </p>
                    ) : (
                      <>
                        <div className="layout-presets">
                          <div className="layout-presets-heading">
                            <span>MY LAYOUT PRESETS</span>
                          </div>
                          <div className="layout-preset-save-row">
                            <input
                              className="layout-preset-name"
                              type="text"
                              maxLength={60}
                              value={layoutPresetName}
                              onChange={(event) => setLayoutPresetName(event.target.value)}
                              onKeyDown={(event) => {
                                if (event.key === 'Enter') saveLayoutPreset();
                              }}
                              placeholder="Name this layout..."
                              aria-label="Name for new layout preset"
                            />
                            <button
                              type="button"
                              className="layout-preset-save-button"
                              disabled={!layoutPresetName.trim()}
                              onClick={saveLayoutPreset}
                            >
                              Save preset as
                            </button>
                          </div>
                          {layoutPresets.length ? (
                            <div className="layout-preset-list">
                              {layoutPresets.map((preset) => (
                                <div className="layout-preset-item" key={preset.id}>
                                  <button
                                    type="button"
                                    className="layout-preset-apply"
                                    onClick={() => applySavedLayoutPreset(preset)}
                                    title={`Apply ${preset.name}`}
                                  >
                                    <strong>{preset.name}</strong>
                                  </button>
                                  <button
                                    type="button"
                                    className="layout-preset-delete"
                                    onClick={() => deleteLayoutPreset(preset.id)}
                                    title={`Delete ${preset.name}`}
                                    aria-label={`Delete layout preset ${preset.name}`}
                                  >
                                    ×
                                  </button>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <p className="layout-preset-empty">
                              No saved layouts yet. Arrange the kit, then save it here.
                            </p>
                          )}
                        </div>
    
                        <label className="field-label">EDITING LAYER</label>
                        <select
                          className="layer-select"
                          value={placementTarget}
                          onChange={(event) => selectTarget(event.target.value)}
                        >
                          <option value="badge">Club badge</option>
                          {(activeClub?.sponsors || []).map((sponsor) => (
                            <option
                              key={sponsor.id}
                              value={`sponsor:${sponsor.id}`}
                            >
                              Sponsor: {sponsor.name}
                            </option>
                          ))}
                        </select>
    
                        {target && (
                          <>
                            <div className="editing-layer-label">
                              <span className="editing-dot" />
                              Editing {targetLabel}
                            </div>
    
                            <div className="range-control range-x-position">
                              <div className="range-heading">
                                <label>Horizontal position</label>
                                <input
                                  className="precision-number"
                                  type="number"
                                  min="0"
                                  max="1200"
                                  step="1"
                                  value={target.x}
                                  onChange={(event) =>
                                    updateTargetPlacement('x', event.target.value)
                                  }
                                  aria-label="Horizontal position in pixels"
                                />
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="1200"
                                step="1"
                                disabled={placementTarget === 'garment'}
                                style={{ '--range-progress': getRangeProgress(target.x, 0, 1200) }}
                                value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.x}
                                onChange={(event) =>
                                  updateTargetPlacement('x', event.target.value)
                                }
                              />
                            </div>
    
                            <div className="range-control range-y-position">
                              <div className="range-heading">
                                <label>Vertical position</label>
                                <input
                                  className="precision-number"
                                  type="number"
                                  min="0"
                                  max="1200"
                                  step="1"
                                  disabled={placementTarget === 'garment'}
                                  value={target.y}
                                  onChange={(event) =>
                                    updateTargetPlacement('y', event.target.value)
                                  }
                                  aria-label="Vertical position in pixels"
                                />
                              </div>
                              <input
                                type="range"
                                min="0"
                                max="1200"
                                step="1"
                                disabled={placementTarget === 'garment'}
                                style={{ '--range-progress': getRangeProgress(target.y, 0, 1200) }}
                                value={placementTarget === 'garment' ? CANVAS_SIZE / 2 : target.y}
                                onChange={(event) =>
                                  updateTargetPlacement('y', event.target.value)
                                }
                              />
                            </div>
    
                            <div className="range-control range-layer-size">
                              <div className="range-heading">
                                <label>Layer size</label>
                                <input
                                  className="precision-number"
                                  type="number"
                                  min="30"
                                  max="350"
                                  step="1"
                                  value={target.size}
                                  onChange={(event) =>
                                    updateTargetPlacement('size', event.target.value)
                                  }
                                  aria-label="Layer size in pixels"
                                />
                              </div>
                              <input
                                type="range"
                                min="30"
                                max="350"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.size, 30, 350) }}
                                value={target.size}
                                onChange={(event) =>
                                  updateTargetPlacement('size', event.target.value)
                                }
                              />
                            </div>
    
                            <div className="range-control range-rotation">
                              <div className="range-heading">
                                <label>Rotation</label>
                                <input
                                  className="precision-number"
                                  type="number"
                                  min="-180"
                                  max="180"
                                  step="1"
                                  value={target.rotation || 0}
                                  onChange={(event) =>
                                    updateTargetPlacement(
                                      'rotation',
                                      event.target.value
                                    )
                                  }
                                  aria-label="Layer rotation in degrees"
                                />
                              </div>
                              <input
                                type="range"
                                min="-180"
                                max="180"
                                step="1"
                                style={{ '--range-progress': getRangeProgress(target.rotation || 0, -180, 180) }}
                                value={target.rotation || 0}
                                onChange={(event) =>
                                  updateTargetPlacement(
                                    'rotation',
                                    event.target.value
                                  )
                                }
                              />
                            </div>
                            {placementTarget !== 'garment' && (
                              <>
                                <div className="range-control range-horizontal-skew">
                                  <div className="range-heading">
                                    <label>Horizontal skew</label>
                                    <output>{Math.round(target.skewX || 0)}°</output>
                                  </div>
                                  <input
                                    type="range"
                                    min="-35"
                                    max="35"
                                    step="1"
                                    style={{ '--range-progress': getRangeProgress(target.skewX || 0, -35, 35) }}
                                    value={target.skewX || 0}
                                    onChange={(event) =>
                                      updateTargetPlacement('skewX', event.target.value)
                                    }
                                    aria-label="Horizontal artwork skew in degrees"
                                  />
                                </div>
                                <div className="range-control range-vertical-skew">
                                  <div className="range-heading">
                                    <label>Vertical skew</label>
                                    <output>{Math.round(target.skewY || 0)}°</output>
                                  </div>
                                  <input
                                    type="range"
                                    min="-35"
                                    max="35"
                                    step="1"
                                    style={{ '--range-progress': getRangeProgress(target.skewY || 0, -35, 35) }}
                                    value={target.skewY || 0}
                                    onChange={(event) =>
                                      updateTargetPlacement('skewY', event.target.value)
                                    }
                                    aria-label="Vertical artwork skew in degrees"
                                  />
                                </div>
                              </>
                            )}
    
                            {(placementTarget === 'badge' || placementTarget.startsWith('sponsor:')) && (
                              <section className="badge-warp-section" aria-label="Badge Warp settings">
                                <div className="badge-warp-section-heading">BADGE WARP</div>
                                <div className="warp-panel badge-warp-panel">
                                  <div className="badge-warp-control-row">
                                  <button
                                    type="button"
                                    className={`badge-warp-toggle ${activeLayerWarp?.enabled ? 'enabled' : ''}`}
                                    disabled={!activeLayerImageSource && !activeLayerWarp?.enabled}
                                    onClick={() =>
                                      activeLayerWarp?.enabled
                                        ? disableLayerWarp()
                                        : enableLayerWarp()
                                    }
                                    aria-pressed={!!activeLayerWarp?.enabled}
                                    title={activeLayerWarp?.enabled ? 'Turn Badge Warp off' : 'Turn Badge Warp on'}
                                  >
                                    <span>Badge Warp</span>
                                    <strong>{activeLayerWarp?.enabled ? 'ON' : 'OFF'}</strong>
                                  </button>
                                  <button
                                    type="button"
                                    className={`toolbar-button badge-warp-action ${warpEditMode ? 'warp-editing' : ''}`}
                                    disabled={!activeLayerWarp?.enabled}
                                    onClick={() => setWarpEditMode((value) => !value)}
                                  >
                                    {warpEditMode ? 'Finish editing' : 'Edit corners'}
                                  </button>
                                  <button
                                    type="button"
                                    className="toolbar-button badge-warp-action"
                                    disabled={!activeLayerWarp?.enabled}
                                    onClick={resetLayerWarp}
                                  >
                                    Reset
                                  </button>
                                </div>
                                {activeLayerWarp?.enabled && warpEditMode && (
                                  <p className="warp-edit-hint badge-warp-hint">
                                    Drag the four preview corners to shape the artwork.
                                  </p>
                                )}
                                </div>
                              </section>
                            )}
                          </>
                        )}
                      </>
                    )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="accordion-panel-toggle"
                    aria-expanded={positionSizeAccordionOpen}
                    aria-controls="position-size-content"
                    aria-label={positionSizeAccordionOpen ? 'Collapse position and size' : 'Expand position and size'}
                    onClick={() => setPositionSizeAccordionOpen((value) => !value)}
                  >
                    <span aria-hidden="true">{positionSizeAccordionOpen ? '⌃' : '⌄'}</span>
                  </button>
    
                  <div className="inspector-note">
                    <span>✥</span>
                    <p>
                      Tip: You can drag the selected layer directly on the product
                      preview for quick positioning.
                    </p>
                  </div>
                </div>
              )}
            </section>
          </main>
  );
}
