export default function LibraryLogDialog({ libraryLogOpen, setLibraryLogOpen, libraryLog, verifyDesktopLibrary, projectActionBusy }) {
  return (
    <>
      {libraryLogOpen && (
            <div className="library-log-backdrop" onMouseDown={(event) => {
              if (event.target === event.currentTarget) setLibraryLogOpen(false);
            }}>
              <section className="library-log-panel" role="dialog" aria-modal="true" aria-labelledby="library-log-title">
                <div className="library-log-heading">
                  <div><span className="eyebrow">IMAGE LIBRARY</span><h2 id="library-log-title">Library log</h2></div>
                  <button type="button" onClick={() => setLibraryLogOpen(false)} aria-label="Close library log">×</button>
                </div>
                {libraryLog.length ? (
                  <div className="library-log-list">
                    {libraryLog.map((entry, index) => (
                      <article className="library-log-entry" key={`${entry.source}-${entry.status}-${entry.name}-${index}`}>
                        <div className="library-log-entry-top"><strong>{entry.name}</strong><span>{entry.status}</span></div>
                        <small>{entry.source}</small><p>{entry.details}</p>
                      </article>
                    ))}
                  </div>
                ) : <p className="library-log-empty">No library problems are currently recorded.</p>}
                <div className="library-log-actions">
                  <button type="button" onClick={() => verifyDesktopLibrary({ quiet: true })} disabled={projectActionBusy}>Run check again</button>
                  <button type="button" onClick={() => setLibraryLogOpen(false)}>Close</button>
                </div>
              </section>
            </div>
          )}
    </>
  );
}
