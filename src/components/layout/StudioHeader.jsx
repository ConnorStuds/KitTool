import { isDesktopApp } from '../../services/imageLibrary/desktopBridge.js';
import { APP_PAGE } from '../../utils/appPages.js';

export default function StudioHeader({ desktopLibraryInfo, libraryHealth, verifyDesktopLibrary, projectActionBusy, setLibraryLogOpen, libraryLog, saveWorkspace, isRestoring, chooseDesktopLibraryFolder, backupWorkspace, createMasterBackup, restoreMasterBackup, backupFileInputRef, setWorkflowPage, importWorkspaceBackup }) {
  return (
    <header className="topbar">
            <div className="brand">
              <div className="brand-copy">
                <div className="brand-name">CLUB KIT STUDIO</div>
              </div>
            </div>
    
            <div className="topbar-right">
              {isDesktopApp() && desktopLibraryInfo && (
                <div className="library-health-wrap">
                  <button
                    type="button"
                    className={`library-health-indicator library-health-${libraryHealth}`}
                    onClick={() => {
                      if (libraryHealth === 'error') verifyDesktopLibrary({ quiet: true });
                    }}
                    disabled={libraryHealth !== 'error' || projectActionBusy}
                    aria-label={libraryHealth === 'error' ? 'Verify image library' : 'Image library status'}
                    title={
                      libraryHealth === 'ok'
                        ? 'Portable image library is up to date'
                        : libraryHealth === 'error'
                          ? 'A portable image library issue was detected'
                          : 'Portable image library is updating'
                    }
                  >
                    <span className="library-health-dot" />
                    {libraryHealth === 'ok' ? 'LIBRARY UP TO DATE' : libraryHealth === 'error' ? 'LIBRARY ISSUE' : 'LIBRARY WORKING'}
                  </button>
                  <div className="library-health-hover-menu">
                    <button type="button" onClick={() => setLibraryLogOpen(true)}>
                      Open library log
                      {libraryLog.length > 0 && <span>{libraryLog.length}</span>}
                    </button>
                  </div>
                </div>
              )}
              <details className="project-actions">
                <summary
                  className="project-actions-trigger"
                  aria-label="Open project actions"
                  title="Save, backup or restore project data"
                >
                  <span className="project-action-icon">☰</span>
                  <span>Project</span>
                  <span className="project-actions-chevron" aria-hidden="true">▾</span>
                </summary>
                <div className="project-actions-menu" aria-label="Project actions">
                  <button
                    type="button"
                    className="project-action-button project-save-button"
                    onClick={(event) => {
                      event.currentTarget.closest('details')?.removeAttribute('open');
                      saveWorkspace();
                    }}
                    disabled={projectActionBusy || isRestoring}
                    title="Save all studio data locally"
                  >
                    <span className="project-action-icon">✓</span>
                    <span>Save</span>
                  </button>
                  {isDesktopApp() && (
                    <button
                      type="button"
                      className="project-action-button"
                      onClick={(event) => {
                        event.currentTarget.closest('details')?.removeAttribute('open');
                        chooseDesktopLibraryFolder();
                      }}
                      disabled={projectActionBusy || isRestoring}
                      title="Choose or create your portable image library folder"
                    >
                      <span className="project-action-icon">▣</span>
                      <span>{desktopLibraryInfo ? 'Change image library' : 'Choose image library'}</span>
                    </button>
                  )}
                  {isDesktopApp() && desktopLibraryInfo && (
                    <button
                      type="button"
                      className="project-action-button"
                      onClick={(event) => {
                        event.currentTarget.closest('details')?.removeAttribute('open');
                        verifyDesktopLibrary();
                      }}
                      disabled={projectActionBusy || isRestoring}
                      title="Check that library files exist and match their recorded hashes"
                    >
                      <span className="project-action-icon">✓</span>
                      <span>Verify image library</span>
                    </button>
                  )}
                  {isDesktopApp() && (
                    <>
                      <button
                        type="button"
                        className="project-action-button project-save-button"
                        onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          createMasterBackup();
                        }}
                        disabled={projectActionBusy || isRestoring}
                        title="Pack all clubs, shop setups, garments and portable library images into one transfer file"
                      >
                        <span className="project-action-icon">⇩</span>
                        <span>Create Master Backup</span>
                      </button>
                      <button
                        type="button"
                        className="project-action-button"
                        onClick={(event) => {
                          event.currentTarget.closest('details')?.removeAttribute('open');
                          restoreMasterBackup();
                        }}
                        disabled={projectActionBusy || isRestoring}
                        title="Restore a complete ClubKit setup from a master backup file"
                      >
                        <span className="project-action-icon">⇧</span>
                        <span>Restore Master Backup</span>
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="project-action-button"
                    onClick={(event) => {
                      event.currentTarget.closest('details')?.removeAttribute('open');
                      backupWorkspace();
                    }}
                    disabled={projectActionBusy || isRestoring}
                    title="Download a full project backup"
                  >
                    <span className="project-action-icon">↓</span>
                    <span>Backup</span>
                  </button>
                  <button
                    type="button"
                    className="project-action-button"
                    onClick={(event) => {
                      event.currentTarget.closest('details')?.removeAttribute('open');
                      backupFileInputRef.current?.click();
                    }}
                    disabled={projectActionBusy || isRestoring}
                    title="Restore a project backup"
                  >
                    <span className="project-action-icon">↑</span>
                    <span>Restore</span>
                  </button>
                  <div className="project-actions-version">STUDIO 1.4</div>
                  <button type="button" className="project-actions-version project-actions-admin" onClick={(event) => { event.currentTarget.closest('details')?.removeAttribute('open'); setWorkflowPage(APP_PAGE.STYLE_GUIDE); }} title="Open the Admin Area">Admin Area</button>
                </div>
              </details>
              <input
                ref={backupFileInputRef}
                className="project-backup-input"
                type="file"
                accept=".json,application/json"
                onChange={(event) => {
                  const selectedFile = event.target.files?.[0];
                  if (selectedFile) importWorkspaceBackup(selectedFile);
                }}
                aria-label="Choose a project backup to restore"
              />
              
            </div>
          </header>
  );
}
