export default function ClubSelectionScreen({ data, actions }) {
  const { activeClub, activeClubId, clubSearch, clubEditListOpen, filteredClubs, clubs } = data;
  const { continueToGarments, setClubSearch, setClubEditListOpen, setActiveClubId, removeClub, openClubSetup } = actions; {
  return (
    <main className="workflow-stage club-stage">
              <div className="workflow-club-header-row">
                <header className="workflow-club-page-heading">
                  <h1>CHOOSE YOUR CLUB SHOP</h1>
                  <p>Open an existing club shop or create a new club preset to get started.</p>
                </header>
    
                <div className="workflow-page-one-actions">
                {activeClub && (
                  <button
                    type="button"
                    key={activeClubId}
                    className="workflow-page-one-continue"
                    onClick={continueToGarments}
                  >
                    <span className="workflow-page-one-continue-label">
                      <span className="workflow-page-one-continue-first">Continue</span>
                      <span className="workflow-page-one-continue-second">to garments</span>
                    </span>
                    <span className="workflow-page-one-continue-arrow" aria-hidden="true">→</span>
                  </button>
                )}
                </div>
              </div>
    
              <div className="workflow-club-content">
                <section className="workflow-club-list-area" aria-label="Existing club shops">
                  <div className="workflow-club-list-panel">
                    <div className="workflow-club-list-toolbar">
                      <input
                        className="workflow-club-search"
                        type="search"
                        value={clubSearch}
                        onChange={(event) => setClubSearch(event.target.value)}
                        placeholder="Search club shops..."
                        aria-label="Search club shops by name"
                      />
                      <button
                        type="button"
                        className="workflow-club-library-edit"
                        onClick={() => setClubEditListOpen(true)}
                        aria-haspopup="dialog"
                        aria-expanded={clubEditListOpen}
                      >EDIT CLUBS</button>
                      
    
                    </div>
                    <div className="workflow-club-list-scroll">
                      {filteredClubs.length ? (
                        <div className="workflow-club-grid">
                          {filteredClubs.map((club) => (
                            <article
                              className={`workflow-club-card ${activeClubId === club.id ? 'selected' : ''}`}
                              key={club.id}
                            >
                              <button
                                type="button"
                                className="workflow-club-select"
                                onClick={() => setActiveClubId(club.id)}
                              >
                                <span className="workflow-club-avatar">
                                  {club.badge
                                    ? <img src={club.badge} alt="" />
                                    : club.name?.slice(0, 1).toUpperCase() || 'C'}
                                </span>
                                <span className="workflow-club-copy">
                                  <strong>{club.name}</strong>
                                  <small>{Object.values(club.shopVariantIds || {}).filter((ids) => Array.isArray(ids) && ids.length).length} garments in shop</small>
                                </span>
                              </button>
                              <button
                                type="button"
                                className="workflow-card-delete"
                                onClick={() => removeClub(club.id)}
                                title={`Delete ${club.name}`}
                                aria-label={`Delete ${club.name}`}
                              ><span className="workflow-delete-x" aria-hidden="true" /></button>
                            </article>
                          ))}
                        </div>
                      ) : (
                        <div className="workflow-empty compact">
                          <strong>{clubs.length ? 'No matching club shops' : 'No club shops yet'}</strong>
                          <span>{clubs.length ? 'Try another club name.' : 'Set up your first club to start its shop.'}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
    
                <aside className="workflow-create-panel workflow-create-panel-compact">
                  <h2>NEW CLUB</h2>
                  <p>Create a new club preset to add it to your club shops.</p>
                  <button
                    type="button"
                    className="workflow-secondary-button workflow-create-launch"
                    onClick={() => openClubSetup()}
                  >
                    START
                  </button>
                </aside>
              </div>
              {clubEditListOpen && (
                <div className="club-edit-dialog-backdrop" onMouseDown={(event) => {
                  if (event.target === event.currentTarget) setClubEditListOpen(false);
                }}>
                  <section className="club-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="club-edit-dialog-title">
                    <div className="club-edit-dialog-heading">
                      <div>
                        <span className="eyebrow">CLUB LIBRARY</span>
                        <h2 id="club-edit-dialog-title">EDIT A CLUB</h2>
                      </div>
                      <button type="button" className="club-edit-dialog-close" onClick={() => setClubEditListOpen(false)} aria-label="Close club editor list"><span aria-hidden="true" /></button>
                    </div>
                    {clubs.length ? (
                      <div className="club-edit-dialog-list">
                        {clubs.map((club) => (
                          <button
                            type="button"
                            className="club-edit-dialog-item"
                            key={club.id}
                            onClick={() => {
                              setClubEditListOpen(false);
                              openClubSetup(club);
                            }}
                          >
                            <span>{club.name || 'Unnamed club'}</span>
                            <span aria-hidden="true">EDIT <b>→</b></span>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <p className="club-edit-dialog-empty">There are no clubs to edit yet.</p>
                    )}
                  </section>
                </div>
              )}
            </main>
  );
}
