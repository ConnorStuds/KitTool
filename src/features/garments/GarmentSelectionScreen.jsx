import { getVariantColourSwatch } from '../../utils/garmentColours.js';

export default function GarmentSelectionScreen({ data, actions, refs }) {
  const { garments, shopExportCount, garmentName, garmentSearch, filteredGarments, activeShopVariantIds, activeGarmentId, garmentPreviewUrls, garmentListEditOpen, selectedGarmentIdsForDeletion, activeGarment, selectedVariantIdsForActiveGarment, knownGarmentColours, variantPreviewUrls, variantListEditOpen, editingVariantId, editingVariantName, pendingUnrecognisedColour, manualColourName, manualColourHex, bulkDeleteInProgress, unrecognisedColourQueue } = data;
  const { continueToReview, setGarmentName, createGarment, setGarmentSearch, openGarmentForShop, setGarmentListEditOpen, setSelectedGarmentIdsForDeletion, deleteSelectedGarments, addGarmentVariants, toggleShopVariant, setVariantListEditOpen, setEditingVariantId, setEditingVariantName, renameGarmentVariant, cancelRenameVariant, beginRenameVariant, removeGarmentVariant, setManualColourName, setManualColourHex, deleteUnrecognisedGarmentColour, addManualGarmentColour, deleteAllUnrecognisedGarmentColours } = actions;
  const { fileInputRef } = refs;
  return (
    <main className="workflow-stage garment-stage">
              <div className="workflow-page-heading workflow-garment-heading">
                <div>
                  <h1>SELECT YOUR BASE GARMENTS</h1>
                  <p>Select the garments you want for this club</p>
                </div>
                <div
                  className={`workflow-heading-actions workflow-garment-heading-actions${shopExportCount > 0 ? '' : ' is-hidden'}`}
                  aria-hidden={shopExportCount === 0}
                >
                  {shopExportCount > 0 && (
                    <button
                      type="button"
                      className="workflow-primary-button workflow-garment-continue workflow-page-one-continue"
                      onClick={continueToReview}
                    >
                      <span className="workflow-page-one-continue-label">
                        <span className="workflow-page-one-continue-first">Customise</span>
                        <span className="workflow-page-one-continue-second">Garments</span>
                      </span>
                      <span className="workflow-page-one-continue-arrow" aria-hidden="true">→</span>
                    </button>
                  )}
                </div>
              </div>
    
              <div className="workflow-garment-layout">
                <section className="workflow-card workflow-garment-library">
                  <div className="workflow-card-heading">
                    <div>
                      <h2>Select Garments</h2>
                    </div>
                    <span className="workflow-count">{garments.length} in library</span>
                  </div>
    
                  <div className="workflow-tools-row">
                    <div className="workflow-garment-create-row">
                      <input
                        className="workflow-new-garment-input"
                        value={garmentName}
                        onChange={(event) => setGarmentName(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter') createGarment();
                        }}
                        placeholder="New garment name"
                        aria-label="New garment name"
                      />
                      <button type="button" className="workflow-secondary-button" onClick={createGarment}>
                        + Add New Garment
                      </button>
                    </div>
                    <input
                      className="workflow-search"
                      type="search"
                      value={garmentSearch}
                      onChange={(event) => setGarmentSearch(event.target.value)}
                      placeholder="Search garments..."
                      aria-label="Search garment library"
                    />
                  </div>
    
                  <div className="workflow-garment-list">
                    {filteredGarments.map((garment) => {
                      const selectedColourCount = (activeShopVariantIds[garment.id] || []).filter(
                        (variantId) => garment.variants?.some((variant) => variant.id === variantId && !!variant.image)
                      ).length;
                      const isInShop = selectedColourCount > 0;
                      const isFocused = activeGarmentId === garment.id;
                      return (
                        <article
                          className={`workflow-garment-card ${isInShop ? 'in-shop' : ''} ${isFocused ? 'focused' : ''}`}
                          key={garment.id}
                        >
                          <button
                            type="button"
                            className="workflow-garment-focus"
                            onClick={() => openGarmentForShop(garment)}
                          >
                            <span className="workflow-garment-icon">
                              {garmentPreviewUrls[garment.id]
                                ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                                : '◈'}
                            </span>
                            <span>
                              <strong>{garment.name}</strong>
                            </span>
                            {isFocused && <span className="workflow-selected-mark">✓</span>}
                          </button>
                          <span className={`workflow-garment-count ${isInShop ? 'selected' : ''}`}>
                            {isInShop
                              ? `${selectedColourCount} colours selected`
                              : 'Choose colours'}
                          </span>
                        </article>
                      );
                    })}
                    {!garments.length && (
                      <div className="workflow-empty compact">
                        <strong>Your garment library is empty</strong>
                        <span>Create your first garment above.</span>
                      </div>
                    )}
                    {!!garments.length && !filteredGarments.length && (
                      <div className="workflow-empty compact">
                        <strong>No matching garments</strong>
                        <span>Try another search term.</span>
                      </div>
                    )}
                  </div>
    
                  <div className="workflow-garment-list-editor">
                    <button
                      type="button"
                      className="workflow-garment-edit-list-button"
                      onClick={() => {
                        setGarmentListEditOpen((open) => !open);
                        setSelectedGarmentIdsForDeletion([]);
                      }}
                      aria-expanded={garmentListEditOpen}
                    >
                      {garmentListEditOpen ? 'Close edit list' : 'Edit list'}
                    </button>
    
                    {garmentListEditOpen && (
                      <div className="workflow-garment-edit-panel">
                        <div className="workflow-garment-edit-heading">
                          <strong>MANAGE GARMENT LIST</strong>
                          <button
                            type="button"
                            className="workflow-garment-select-all"
                            onClick={() => setSelectedGarmentIdsForDeletion(
                              selectedGarmentIdsForDeletion.length === garments.length
                                ? []
                                : garments.map((garment) => garment.id)
                            )}
                          >
                            {selectedGarmentIdsForDeletion.length === garments.length ? 'Clear selection' : 'Select all'}
                          </button>
                        </div>
                        <div className="workflow-garment-edit-items">
                          {garments.map((garment) => (
                            <label className="workflow-garment-edit-item" key={garment.id}>
                              <input
                                type="checkbox"
                                checked={selectedGarmentIdsForDeletion.includes(garment.id)}
                                onChange={(event) => setSelectedGarmentIdsForDeletion((current) =>
                                  event.target.checked
                                    ? [...current, garment.id]
                                    : current.filter((id) => id !== garment.id)
                                )}
                              />
                              <span className="workflow-garment-edit-thumb">
                                {garmentPreviewUrls[garment.id]
                                  ? <img src={garmentPreviewUrls[garment.id]} alt="" />
                                  : '◈'}
                              </span>
                              <span className="workflow-garment-edit-name">{garment.name}</span>
                              <span className="workflow-garment-edit-count">
                                {garment.variants?.length || 0} colours
                              </span>
                            </label>
                          ))}
                        </div>
                        <div className="workflow-garment-edit-actions">
                          <span>{selectedGarmentIdsForDeletion.length} selected</span>
                          <button
                            type="button"
                            className="workflow-garment-delete-selected"
                            disabled={!selectedGarmentIdsForDeletion.length}
                            onClick={deleteSelectedGarments}
                          >
                            Delete selected
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </section>
    
                <aside className="workflow-card workflow-garment-detail">
                  {activeGarment ? (
                    <>
                      <div className="workflow-card-heading">
                        <div>
                          <h2>{activeGarment.name}</h2>
                          <p>Choose the garment colours below</p>
                        </div>
                      </div>
                      <label className="upload-dropzone garment-upload-dropzone workflow-upload-dropzone">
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
                      <div className="workflow-variant-heading">
                        <strong>COLOUR IMAGES</strong>
                        <span>{activeGarment.variants?.length || 0}</span>
                      </div>
                      <div className="workflow-variant-list">
                        {(activeGarment.variants || []).map((variant) => {
                          const selected = selectedVariantIdsForActiveGarment.includes(variant.id);
                          const swatch = getVariantColourSwatch(variant, knownGarmentColours);
                          return (
                            <div className={`workflow-variant-row ${selected ? 'selected' : ''}`} key={variant.id}>
                              <div
                                className="workflow-colour-choice"
                                role="checkbox"
                                aria-checked={selected}
                                aria-label={`${selected ? 'Remove' : 'Include'} ${variant.name} in this club shop`}
                                tabIndex={0}
                                onClick={(event) => {
                                  if (event.target.closest('input, button')) return;
                                  toggleShopVariant(activeGarment, variant.id, !selected);
                                }}
                                onKeyDown={(event) => {
                                  if (event.target.closest('input, button')) return;
                                  if (event.key === ' ' || event.key === 'Enter') {
                                    event.preventDefault();
                                    toggleShopVariant(activeGarment, variant.id, !selected);
                                  }
                                }}
                              >
                                <span className="workflow-colour-image">
                                  {variantPreviewUrls[variant.id]
                                    ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                    : <span aria-hidden="true">◈</span>}
                                </span>
                                {swatch ? (
                                  <span
                                    className="workflow-colour-swatch"
                                    aria-hidden="true"
                                    style={{
                                      background: swatch.first === swatch.second
                                        ? swatch.first
                                        : `linear-gradient(135deg, ${swatch.first} 0 50%, ${swatch.second} 50% 100%)`,
                                    }}
                                  />
                                ) : (
                                  <span className="workflow-colour-swatch is-unknown" aria-label="Unrecognised colour">?</span>
                                )}
                                <strong>{variant.name}</strong>
                              </div>
                            </div>
                          );
                        })}
                        {!activeGarment.variants?.length && (
                          <p className="empty-message compact">No colours uploaded yet.</p>
                        )}
                      </div>
                      <div className="workflow-variant-list-editor">
                        <button
                          type="button"
                          className="workflow-garment-edit-list-button"
                          onClick={() => {
                            setVariantListEditOpen((open) => !open);
                            setEditingVariantId('');
                            setEditingVariantName('');
                          }}
                          aria-expanded={variantListEditOpen}
                        >
                          {variantListEditOpen ? 'Close edit list' : 'Edit colour list'}
                        </button>
                        {variantListEditOpen && (
                          <div className="workflow-garment-edit-panel workflow-variant-edit-panel">
                            <div className="workflow-garment-edit-heading">
                              <strong>MANAGE COLOURS</strong>
                              <span>{activeGarment.variants?.length || 0} colours</span>
                            </div>
                            <div className="workflow-garment-edit-items">
                              {(activeGarment.variants || []).map((variant) => {
                                const editing = editingVariantId === variant.id;
                                return (
                                  <div className="workflow-variant-edit-item" key={variant.id}>
                                    <span className="workflow-garment-edit-thumb">
                                      {variantPreviewUrls[variant.id]
                                        ? <img src={variantPreviewUrls[variant.id]} alt="" />
                                        : '◈'}
                                    </span>
                                    {editing ? (
                                      <input
                                        className="workflow-colour-name-input"
                                        type="text"
                                        maxLength={60}
                                        value={editingVariantName}
                                        onChange={(event) => setEditingVariantName(event.target.value)}
                                        onKeyDown={(event) => {
                                          if (event.key === 'Enter') renameGarmentVariant(variant.id, editingVariantName);
                                          if (event.key === 'Escape') cancelRenameVariant();
                                        }}
                                        aria-label={`New name for ${variant.name}`}
                                        autoFocus
                                      />
                                    ) : (
                                      <span className="workflow-garment-edit-name">{variant.name}</span>
                                    )}
                                    {editing ? (
                                      <>
                                        <button
                                          type="button"
                                          className="workflow-inline-save"
                                          onClick={() => renameGarmentVariant(variant.id, editingVariantName)}
                                          disabled={!editingVariantName.trim()}
                                        >Save</button>
                                        <button
                                          type="button"
                                          className="workflow-inline-cancel"
                                          onClick={cancelRenameVariant}
                                        >Cancel</button>
                                      </>
                                    ) : (
                                      <button
                                        type="button"
                                        className="variant-rename-button"
                                        onClick={() => beginRenameVariant(variant)}
                                        title={`Rename ${variant.name}`}
                                        aria-label={`Rename ${variant.name}`}
                                      >✎</button>
                                    )}
                                    <button
                                      type="button"
                                      className="remove-button variant-delete-button"
                                      onClick={() => removeGarmentVariant(variant.id)}
                                      title={`Delete ${variant.name}`}
                                      aria-label={`Delete ${variant.name}`}
                                    >×</button>
                                  </div>
                                );
                              })}
                              {!activeGarment.variants?.length && (
                                <p className="empty-message compact">No colours to manage.</p>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  ) : (
                    <div className="workflow-empty">
                      <strong>Select a garment</strong>
                      <span>Choose a garment from the library to manage its colour images.</span>
                    </div>
                  )}
                </aside>
              </div>
    
              {pendingUnrecognisedColour && (
                <div className="workflow-unknown-colour-backdrop">
                  <section
                    className="workflow-unknown-colour-dialog"
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="workflow-unknown-colour-title"
                  >
                    <div className="workflow-unknown-colour-heading">
                      <span>COLOUR NOT RECOGNISED</span>
                      <strong id="workflow-unknown-colour-title">{pendingUnrecognisedColour.unknownWord}</strong>
                    </div>
                    <p>
                      This uploaded image contains a colour name the studio does not know yet.
                      Add its correct name and swatch to your known colours, or delete this image.
                    </p>
                    <div className="workflow-unknown-colour-preview">
                      <span className="workflow-unknown-colour-thumb">
                        {variantPreviewUrls[pendingUnrecognisedColour.variantId]
                          ? <img src={variantPreviewUrls[pendingUnrecognisedColour.variantId]} alt="" />
                          : '◈'}
                      </span>
                      <span>
                        <strong>{pendingUnrecognisedColour.variantName}</strong>
                        <small>Unrecognised colour term: {pendingUnrecognisedColour.unknownWord}</small>
                      </span>
                    </div>
                    <label className="workflow-unknown-colour-name">
                      <span>CORRECT COLOUR NAME</span>
                      <input
                        type="text"
                        value={manualColourName}
                        onChange={(event) => setManualColourName(event.target.value)}
                        placeholder="e.g. Bottle Green or Neon Coral"
                        autoComplete="off"
                      />
                    </label>
                    <label className="workflow-unknown-colour-picker">
                      <span>SWATCH COLOUR</span>
                      <input
                        type="color"
                        value={manualColourHex}
                        onChange={(event) => setManualColourHex(event.target.value)}
                        aria-label="Choose the swatch colour"
                      />
                    </label>
                    <div className="workflow-unknown-colour-actions">
                      <button
                        type="button"
                        className="workflow-unknown-colour-delete"
                        onClick={deleteUnrecognisedGarmentColour}
                        disabled={bulkDeleteInProgress}
                      >
                        Delete image
                      </button>
                      <button
                        type="button"
                        className="workflow-unknown-colour-add"
                        onClick={addManualGarmentColour}
                        disabled={bulkDeleteInProgress || !/^(?!neon$)[a-z]+(?:[ -][a-z]+)*$/i.test(manualColourName.trim())}
                      >
                        Save colour &amp; continue
                      </button>
                    </div>
                    <button
                      type="button"
                      className="workflow-unknown-colour-bulk-delete"
                      onClick={deleteAllUnrecognisedGarmentColours}
                      disabled={bulkDeleteInProgress}
                    >
                      {bulkDeleteInProgress
                        ? 'Deleting queued colours…'
                        : `Delete all unrecognised (${new Set(unrecognisedColourQueue.map((item) => JSON.stringify([item.garmentId, item.variantId]))).size})`}
                    </button>
                  </section>
                </div>
              )}
      </main>
  );
}
