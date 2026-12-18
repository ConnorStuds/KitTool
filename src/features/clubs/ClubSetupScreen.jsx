import { CANVAS_SIZE } from '../../services/composition/clubComposition.js';
import { createDefaultKitColour } from './kitColours.js';

export default function ClubSetupScreen({ data, actions, refs }) {
  const { clubDraft, clubDraftSaving } = data;
  const { cancelClubSetup, saveClubSetup, updateClubDraft, uploadClubDraftImage, removeClubDraftImage, addClubDraftSponsors, updateClubDraftSponsor, removeClubDraftSponsor, updateClubDraftKit, removeClubDraftKit, addClubDraftKit } = actions;
  const { clubBrandPreviewRef } = refs; {
  return (
    <main className="club-setup-stage">
              <div className="club-setup-header">
                <div>
                  <span className="eyebrow">CLUB PRESET</span>
                  <h1>{clubDraft?.id ? 'EDIT CLUB SETUP' : 'NEW CLUB SETUP'}</h1>
                  <p>Set up the club identity, artwork, sponsors and kit colours.</p>
                </div>
                <div className="club-setup-header-actions">
                  <button
                    type="button"
                    className="workflow-secondary-button"
                    onClick={cancelClubSetup}
                    disabled={clubDraftSaving}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="workflow-primary-button"
                    onClick={saveClubSetup}
                    disabled={clubDraftSaving || !clubDraft?.name?.trim()}
                  >
                    {clubDraftSaving ? 'Saving…' : 'Save Club'}
                  </button>
                </div>
              </div>
    
              {clubDraft && (
                <div className="club-setup-grid">
                  <div className="club-setup-form-list">
                    <section className="club-setup-card club-setup-details">
                    <div className="club-setup-card-heading">
                      <span>01</span>
                      <div>
                        <h2>Club details</h2>
                        <p>Give this club preset a name.</p>
                      </div>
                    </div>
                    <label className="club-setup-field">
                      <span>CLUB NAME</span>
                      <input
                        type="text"
                        maxLength={80}
                        value={clubDraft.name || ''}
                        onChange={(event) => updateClubDraft('name', event.target.value)}
                        placeholder="Enter club name..."
                        autoFocus
                      />
                    </label>
                  </section>
    
                  <section className="club-setup-card club-setup-artwork">
                    <div className="club-setup-card-heading">
                      <span>02</span>
                      <div>
                        <h2>Club artwork</h2>
                        <p>Your background is generated from the first kit's colours. Add the club badge and sponsor logos.</p>
                      </div>
                    </div>
    
                    <div className="club-setup-upload-grid">
                      <div className="club-setup-upload-wrap">
                        <label className="club-setup-upload-card">
                          {clubDraft.badge ? (
                            <img className="club-setup-badge-preview" src={clubDraft.badge} alt="Club badge preview" />
                          ) : (
                            <span className="club-setup-upload-placeholder"> <span aria-hidden="true">◇</span>Club badge</span>
                          )}
                          <span className="club-setup-upload-caption">
                            <strong>{clubDraft.badge ? 'Replace badge' : 'Upload badge'}</strong>
                            <small>{clubDraft.badge ? 'Image selected' : 'Club crest or logo'}</small>
                          </span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(event) => {
                              const file = event.target.files?.[0];
                              if (file) uploadClubDraftImage('badge', file);
                              event.target.value = '';
                            }}
                          />
                        </label>
                        {clubDraft.badge && (
                          <button type="button" className="club-setup-remove-image" onClick={() => removeClubDraftImage('badge')}>
                            Remove badge
                          </button>
                        )}
                      </div>
                    </div>
    
                    <div className="club-setup-sponsors-heading">
                      <div>
                        <h3>Sponsor logos</h3>
                        <p>{(clubDraft.sponsors || []).length} sponsors added</p>
                      </div>
                      <label className="club-setup-add-sponsor">
                        + Add sponsors
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          onChange={(event) => {
                            const files = Array.from(event.target.files || []);
                            if (files.length) addClubDraftSponsors(files);
                            event.target.value = '';
                          }}
                        />
                      </label>
                    </div>
    
                    {(clubDraft.sponsors || []).length ? (
                      <div className="club-setup-sponsor-list">
                        {clubDraft.sponsors.map((sponsor) => (
                          <div className="club-setup-sponsor-row" key={sponsor.id}>
                            <img src={sponsor.image} alt="" />
                            <input
                              type="text"
                              value={sponsor.name || ''}
                              maxLength={60}
                              onChange={(event) => updateClubDraftSponsor(sponsor.id, event.target.value)}
                              aria-label="Sponsor name"
                            />
                            <button
                              type="button"
                              onClick={() => removeClubDraftSponsor(sponsor.id)}
                              title="Remove sponsor"
                              aria-label={`Remove ${sponsor.name || 'sponsor'}`}
                            >×</button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="club-setup-empty">No sponsors added yet. You can add as many as you need.</p>
                    )}
                  </section>
    
                  <section className="club-setup-card club-setup-kits">
                    <div className="club-setup-card-heading">
                      <span>03</span>
                      <div>
                        <h2>Team colours</h2>
                        <p>Start with one kit. Add Away, Third or any extra kits when needed.</p>
                      </div>
                    </div>
    
                    <div className="club-setup-kit-list">
                      {(clubDraft.kitColours?.length ? clubDraft.kitColours : [createDefaultKitColour()]).map((kit, index) => (
                        <article className="club-setup-kit-card" key={kit.id}>
                          <div className="club-setup-kit-heading">
                            <span className="club-setup-kit-number">{index + 1}</span>
                            <input
                              type="text"
                              value={kit.name || ''}
                              maxLength={30}
                              onChange={(event) => updateClubDraftKit(kit.id, 'name', event.target.value)}
                              aria-label={`Kit ${index + 1} name`}
                            />
                            {clubDraft.kitColours.length > 1 && (
                              <button
                                type="button"
                                className="club-setup-remove-kit"
                                onClick={() => removeClubDraftKit(kit.id)}
                                title="Remove kit"
                                aria-label={`Remove ${kit.name || 'kit'}`}
                              >×</button>
                            )}
                          </div>
                          <div className="club-setup-kit-colours">
                            <label>
                              <span>PRIMARY COLOUR</span>
                              <span className="club-setup-colour-input">
                                <input
                                  type="color"
                                  value={kit.primary || '#263b30'}
                                  onChange={(event) => updateClubDraftKit(kit.id, 'primary', event.target.value)}
                                />
                                <code>{(kit.primary || '#263b30').toUpperCase()}</code>
                              </span>
                            </label>
                            <label>
                              <span>SECONDARY COLOUR</span>
                              <span className="club-setup-colour-input">
                                <input
                                  type="color"
                                  value={kit.secondary || '#ffffff'}
                                  onChange={(event) => updateClubDraftKit(kit.id, 'secondary', event.target.value)}
                                />
                                <code>{(kit.secondary || '#ffffff').toUpperCase()}</code>
                              </span>
                            </label>
                          </div>
                        </article>
                      ))}
                    </div>
    
                    <button
                      type="button"
                      className="club-setup-add-kit"
                      onClick={addClubDraftKit}
                    >
                      + Add another kit
                    </button>
                    </section>
                  </div>
    
                  <aside className="club-brand-preview-panel" aria-live="polite">
                    <div className="club-brand-preview-heading">
                      <h2>Club branding</h2>
                      <span className="eyebrow club-brand-preview-label">LIVE PREVIEW</span>
                    </div>
    
                    <div className="club-brand-preview-hero club-brand-preview-generated">
                      <canvas
                        ref={clubBrandPreviewRef}
                        className="club-brand-preview-canvas"
                        width={CANVAS_SIZE}
                        height={CANVAS_SIZE}
                        role="img"
                        aria-label="Square club background preview with the club badge in the top-left corner"
                      />
                    </div>
    
                    <section className="club-brand-preview-section">
                      <div className="club-brand-preview-section-heading">
                        <h3>Sponsors</h3>
                        <span>{(clubDraft.sponsors || []).length}</span>
                      </div>
                      {(clubDraft.sponsors || []).length ? (
                        <div className="club-brand-preview-sponsors">
                          {clubDraft.sponsors.map((sponsor) => (
                            <div className="club-brand-preview-sponsor" key={sponsor.id}>
                              <div>
                                <img src={sponsor.image} alt="" />
                              </div>
                              <small>{sponsor.name || 'Sponsor'}</small>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="club-brand-preview-empty">Sponsor logos will appear here as you add them.</p>
                      )}
                    </section>
    
                    <section className="club-brand-preview-section club-brand-preview-kits">
                      <div className="club-brand-preview-section-heading">
                        <h3>Team colours</h3>
                        <span>{(clubDraft.kitColours || []).length} {(clubDraft.kitColours || []).length === 1 ? 'kit' : 'kits'}</span>
                      </div>
                      {(clubDraft.kitColours || []).map((kit, index) => (
                        <div className="club-brand-preview-kit" key={kit.id}>
                          <div
                            className="club-brand-preview-shirt"
                            style={{
                              '--kit-primary': kit.primary || '#263b30',
                              '--kit-secondary': kit.secondary || '#ffffff',
                            }}
                            aria-hidden="true"
                          >
                            <span />
                          </div>
                          <div className="club-brand-preview-kit-copy">
                            <strong>{kit.name || `Kit ${index + 1}`}</strong>
                            <div className="club-brand-preview-swatches">
                              <span style={{ backgroundColor: kit.primary || '#263b30' }} />
                              <span style={{ backgroundColor: kit.secondary || '#ffffff' }} />
                            </div>
                          </div>
                          <small>{(kit.primary || '#263b30').toUpperCase()} / {(kit.secondary || '#ffffff').toUpperCase()}</small>
                        </div>
                      ))}
                    </section>
    
                  </aside>
                </div>
              )}
            </main>
  );
}
