import { APP_PAGE } from '../../utils/appPages.js';

export default function StyleGuideScreen({ workflowPage, setWorkflowPage }) {
  return (
    <main className={`workflow-stage style-guide-stage style-guide-stage-${workflowPage}`}>
              <header className="style-guide-heading">
                <div>
                  <span className="eyebrow">MONOLITH / DESIGN SYSTEM</span>
                  <h1>MONOLITH</h1>
                  <p>The locked visual reference: near-black planes, quiet typography, deliberate negative space and precise lime focus keylines.</p>
                </div>
                <div className="style-guide-heading-actions">
                  
                  <button type="button" className="workflow-secondary-button" onClick={() => setWorkflowPage(APP_PAGE.CLUB_SELECTION)}>
                    ← Back to Page 1
                  </button>
                </div>
              </header>
    
              {/* Typography inventory: these are the existing CSS text treatments, not separate saved user presets. */}
              <section className="style-guide-section">
                <div className="style-guide-section-heading">
                  <div><span className="eyebrow">01 / TYPE SYSTEM</span><h2>Current text styles</h2></div>
                  <p>No independent text-preset records currently exist. These samples identify the typography treatments already used by the app.</p>
                </div>
                <div className="style-guide-type-grid">
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-01 · BRAND WORDMARK</span>
                    <div className="style-guide-wordmark">CLUB KIT STUDIO</div>
                    <p>Bitcount Grid Double · lime accent · reserved for the app identity.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-02 · PAGE TITLE</span>
                    <div className="style-guide-page-title">CHOOSE YOUR CLUB SHOP</div>
                    <p>Large Poppins heading · medium weight · primary page hierarchy.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-03 · PANEL TITLE</span>
                    <div className="style-guide-panel-title">Select Garments</div>
                    <p>Poppins bold · compact title for cards and panels.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-04 · SECTION HEADING</span>
                    <div className="style-guide-section-title">Club details</div>
                    <p>Poppins bold · sub-section title within a larger panel.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-05 · EYEBROW / OVERLINE</span>
                    <div className="style-guide-eyebrow">CLUB PRESET · LIVE PREVIEW</div>
                    <p>Uppercase, tracked, lime or muted green utility label.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-06 · BODY COPY</span>
                    <div className="style-guide-body">Open an existing club shop or create a new club preset to get started.</div>
                    <p>Regular/light Poppins · readable supporting description.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-07 · HELPER / CAPTION</span>
                    <div className="style-guide-helper">Your background is generated from the first kit's colours.</div>
                    <p>Small muted green copy for hints, empty states and secondary context.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-08 · FIELD LABEL</span>
                    <div className="style-guide-field-label">PRIMARY COLOUR</div>
                    <p>Uppercase, compact and tracked · used above inputs and controls.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-09 · CONTROL / BUTTON</span>
                    <button type="button" className="workflow-primary-button">Save changes <span aria-hidden="true">→</span></button>
                    <p>Compact semibold Poppins · clear action contrast.</p>
                  </article>
                  <article className="style-guide-type-sample">
                    <span className="style-guide-token">TYPE-10 · DATA / CODE</span>
                    <code className="style-guide-code">#B5CC46 · 1200 × 1200</code>
                    <p>Monospaced or tabular data for values, dimensions and colour codes.</p>
                  </article>
                </div>
              </section>
    
              {/* Each sample below reuses an existing app panel class; the note records its current purpose. */}
              <section className="style-guide-section">
                <div className="style-guide-section-heading">
                  <div><span className="eyebrow">02 / PANEL LIBRARY</span><h2>Existing panel types</h2></div>
                  <p>Panel surfaces follow screen position: left-side panels keep the highlight at the upper-left; right-side panels mirror it to the upper-right. These examples show the shared panel family.</p>
                </div>
                <div className="style-guide-panel-grid">
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-01</span><h3>Club Library Panel</h3><code>workflow-club-list-panel</code></div>
                    <div className="workflow-club-list-panel style-guide-live-panel">
                      <div className="workflow-club-list-toolbar"><input className="workflow-club-search" value="Search club shops..." readOnly aria-label="Search example"/><span className="workflow-count">2 clubs</span></div>
                      <div className="workflow-club-grid">
                        <article className="workflow-club-card selected"><div className="workflow-club-select"><span className="workflow-club-avatar">N</span><span className="workflow-club-copy"><strong>Northside FC</strong><small>4 garments in shop</small></span><span className="workflow-selected-mark">✓</span></div></article>
                        <article className="workflow-club-card"><div className="workflow-club-select"><span className="workflow-club-avatar">R</span><span className="workflow-club-copy"><strong>Riverside United</strong><small>2 garments in shop</small></span></div></article>
                      </div>
                    </div>
                    <p className="style-guide-note"><strong>Note:</strong> Large Page 1 content container for browsing and selecting existing clubs. Preserve the approved Luminous bevel treatment.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-02</span><h3>Action / Create Panel</h3><code>workflow-create-panel-compact</code></div>
                    <aside className="workflow-create-panel workflow-create-panel-compact style-guide-live-panel">
                      <div><h2>NEW CLUB</h2><p>Create a new club preset to add it to your club shops.</p></div>
                      <button type="button" className="workflow-secondary-button workflow-create-launch">START</button>
                    </aside>
                    <p className="style-guide-note"><strong>Note:</strong> Compact companion panel for a single primary action. Should visually belong to the same family as the Club Library Panel.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-03</span><h3>Standard Content Card</h3><code>workflow-card</code></div>
                    <section className="workflow-card style-guide-live-panel">
                      <div className="workflow-card-heading"><div><h2>Select Garments</h2><p>Choose the garments you want for this club.</p></div><span className="workflow-count">6 in library</span></div>
                      <div className="style-guide-inline-row"><span className="workflow-garment-icon">◈</span><strong>Training Shirt</strong><span className="workflow-garment-count selected">3 colours selected</span></div>
                    </section>
                    <p className="style-guide-note"><strong>Note:</strong> General-purpose Page 2 card used for garment library and detail content. Candidate for a shared standard panel token.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-04</span><h3>Garment Row Card</h3><code>workflow-garment-card</code></div>
                    <article className="workflow-garment-card focused style-guide-live-panel">
                      <span className="workflow-garment-icon">◈</span><span><strong>Training Shirt</strong></span><span className="workflow-garment-count selected">In shop</span>
                    </article>
                    <p className="style-guide-note"><strong>Note:</strong> Repeated selectable row, not a full content container. Keep its density and selected state distinct from standard cards.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-05</span><h3>Inline Management Panel</h3><code>workflow-garment-edit-panel</code></div>
                    <div className="workflow-garment-edit-panel style-guide-live-panel">
                      <div className="workflow-garment-edit-heading"><strong>MANAGE GARMENT LIST</strong><span>2 selected</span></div>
                      <div className="style-guide-inline-row"><span className="style-guide-check">✓</span><span>Training Shirt</span><span className="workflow-garment-edit-count">3 colours</span></div>
                      <div className="style-guide-inline-row"><span className="style-guide-check">✓</span><span>Match Shorts</span><span className="workflow-garment-edit-count">2 colours</span></div>
                    </div>
                    <p className="style-guide-note"><strong>Note:</strong> Nested, denser utility surface inside another card. Should read as a subordinate level, not compete with its parent.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-06</span><h3>Setup Form Card</h3><code>club-setup-card</code></div>
                    <section className="club-setup-card style-guide-live-panel">
                      <div className="club-setup-card-heading"><span>01</span><div><h2>Club details</h2><p>Give this club preset a name.</p></div></div>
                      <label className="club-setup-field"><span>CLUB NAME</span><input value="Northside FC" readOnly aria-label="Club name example"/></label>
                    </section>
                    <p className="style-guide-note"><strong>Note:</strong> Numbered form section used during club setup. Its hierarchy comes from the step marker, heading and field spacing.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-07</span><h3>Live Preview Panel</h3><code>club-brand-preview-panel</code></div>
                    <aside className="club-brand-preview-panel style-guide-live-panel">
                      <div className="club-brand-preview-heading"><h2>Club branding</h2><span className="eyebrow club-brand-preview-label">LIVE PREVIEW</span></div>
                      <div className="club-brand-preview-hero club-brand-preview-generated style-guide-preview-placeholder"><span>PREVIEW CANVAS</span></div>
                      <div className="club-brand-preview-section-heading"><h3>Team colours</h3><span>2 kits</span></div>
                    </aside>
                    <p className="style-guide-note"><strong>Note:</strong> Sticky preview surface pairing live visual output with supporting information. The canvas itself keeps its white background.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-08</span><h3>Dialog / Utility Panel</h3><code>library-log-panel</code></div>
                    <section className="library-log-panel style-guide-dialog-sample">
                      <div className="library-log-heading"><div><span className="eyebrow">IMAGE LIBRARY</span><h2>Library log</h2></div><span className="style-guide-close">×</span></div>
                      <div className="library-log-list"><div className="library-log-entry"><div className="library-log-entry-top"><strong>Example asset check</strong><span>ISSUE</span></div><small>Images / Garments</small><p>A missing file would be described here with enough context to diagnose it.</p></div></div>
                      <div className="library-log-actions"><button type="button">Close</button></div>
                    </section>
                    <p className="style-guide-note"><strong>Note:</strong> Elevated utility/dialog surface. Retain stronger separation from the page and a clear header/footer structure.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">PANEL-09</span><h3>Empty State Panel</h3><code>workflow-empty</code></div>
                    <div className="workflow-empty compact style-guide-empty-sample"><strong>No club shops yet</strong><span>Set up your first club to start its shop.</span></div>
                    <p className="style-guide-note"><strong>Note:</strong> Not a content card; a dashed empty-state boundary used when a collection has no items.</p>
                  </article>
                </div>
                <p className="style-guide-note"><strong>PRODUCT IMAGE RULE:</strong> Keep garment and colourway thumbnail image wells, their immediate parent rows/cards, and the product-preview canvas on a flat near-black <code>#090b09</code> surface with no gradient. This applies to the garment and colourway rows in the library and edit lists as well as the image holders themselves. Do not carry the panel gradient into either the image well or its thumbnail-row/card parent. Larger surrounding panels remain separate: left-side panels keep the Luminous highlight at upper-left; right-side panels mirror it to upper-right.</p>
              </section>
              <section className="style-guide-section style-guide-control-section">
                <div className="style-guide-section-heading">
                  <div><span className="eyebrow">03 / CONTROL LIBRARY</span><h2>Interactive elements</h2></div>
                  <p>Reference examples for the control families used by the workflow. Samples show representative normal, selected, focus and disabled states without triggering app actions.</p>
                </div>
                <div className="style-guide-panel-grid style-guide-control-grid">
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-01</span><h3>Text entry</h3><code>search · text · number</code></div>
                    <div className="style-guide-control-fields">
                      <label className="style-guide-control-field"><span className="style-guide-field-label">SEARCH / TEXT</span><input className="workflow-club-search style-guide-control-input is-focused" type="search" value="Search club shops..." readOnly aria-label="Search field example"/></label>
                      <label className="style-guide-control-field"><span className="style-guide-field-label">CLUB NAME</span><input className="style-guide-control-input" type="text" value="Northside FC" readOnly aria-label="Text field example"/></label>
                      <label className="style-guide-control-field"><span className="style-guide-field-label">PRECISE VALUE</span><input className="precision-number style-guide-control-input style-guide-control-number" type="number" value="1200" readOnly aria-label="Number field example"/></label>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Near-black fill, fine dark green-grey border, 2px corners, pale text, muted placeholder and a quiet focus border. Preserve each field's own dimensions.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-02</span><h3>Selection controls</h3><code>select · checkbox</code></div>
                    <div className="style-guide-control-fields">
                      <label className="style-guide-control-field"><span className="style-guide-field-label">EDITING LAYER</span><select className="style-guide-control-select" defaultValue="badge" aria-label="Select example"><option value="badge">Club badge</option><option value="sponsor">Sponsor logo</option></select></label>
                      <label className="style-guide-control-check"><input type="checkbox" defaultChecked disabled/><span>Include in this shop</span></label>
                      <label className="style-guide-control-check"><input type="checkbox" disabled/><span>Optional setting</span></label>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Use the same restrained palette and lime accent, but retain the correct native interaction and a clear checked/unchecked state.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-03</span><h3>Range and colour</h3><code>range · colour input</code></div>
                    <div className="style-guide-control-fields">
                      <label className="style-guide-control-field"><span className="style-guide-field-label">LAYER SIZE</span><input className="style-guide-control-range" type="range" min="30" max="350" defaultValue="210" aria-label="Range example"/></label>
                      <label className="style-guide-control-colour"><span className="style-guide-field-label">KIT COLOUR</span><input type="color" defaultValue="#b5cc46" aria-label="Colour picker example"/><code>#B5CC46</code></label>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Sliders use a slim track and the brand lime for progress/thumb emphasis. Colour inputs show the actual colour clearly and remain distinct from text fields.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-04</span><h3>File upload</h3><code>upload-dropzone</code></div>
                    <label className="upload-dropzone style-guide-control-upload">
                      <span className="upload-plus">+</span><strong>Upload garment colour</strong><small>PNG, JPG or WebP image</small>
                      <input type="file" accept="image/*" disabled aria-label="Disabled upload example"/>
                    </label>
                    <p className="style-guide-note"><strong>Rule:</strong> A clear, spacious drop target with a fine dashed boundary, simple upload symbol and concise file guidance. Keep uploaded image previews on their separate flat surface.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-05</span><h3>Action buttons</h3><code>primary · secondary · Hero · utility · destructive</code></div>
                    <div className="style-guide-control-buttons">
                      <button type="button" className="workflow-primary-button">Save changes</button>
                      <button type="button" className="workflow-secondary-button">Cancel</button>
                      <button type="button" className="style-guide-control-hero"><span>START</span></button>
                      <button type="button" className="toolbar-button">Undo</button>
                      <button type="button" className="style-guide-control-danger">×</button>
                      <button type="button" className="workflow-primary-button" disabled>Unavailable</button>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Keep primary, secondary, Hero, utility and destructive actions distinct. Hover/press effects are subtle; the shimmer belongs only to Hero. Disabled actions must remain visibly unavailable.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-06</span><h3>Workflow navigation</h3><code>workflow-step · progress line</code></div>
                    <div className="style-guide-control-steps">
                      <span className="workflow-step complete"><span>1</span><strong>Choose club</strong></span>
                      <div className="workflow-step-line complete"/>
                      <span className="workflow-step active"><span>2</span><strong>Garments</strong></span>
                      <div className="workflow-step-line"/>
                      <span className="workflow-step"><span>3</span><strong>Review</strong></span>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Completed and active steps use the lime accent; future steps stay muted. Keep step labels readable and the connecting line understated.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-07</span><h3>Counts and status</h3><code>count · selected · library health</code></div>
                    <div className="style-guide-control-status">
                      <span className="workflow-count">6 in library</span>
                      <span className="workflow-garment-count selected">3 selected</span>
                      <span className="library-health-indicator library-health-ok"><i className="library-health-dot"/>READY</span>
                      <span className="library-health-indicator library-health-working"><i className="library-health-dot"/>WORKING</span>
                      <span className="library-health-indicator library-health-error"><i className="library-health-dot"/>ISSUE</span>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Small counts remain quiet and pill-shaped. Health states use green for ready, amber for working and red for an issue, always with a text label as well as colour.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-08</span><h3>Accordion panel toggle</h3><code>accordion-panel-toggle</code></div>
                    <div className="style-guide-control-accordion-wrap">
                      <section className="panel-section inspector-panel style-guide-control-accordion-panel">
                        <h3 className="inspector-accordion-title">POSITION &amp; SIZE</h3>
                        <div className="inspector-accordion-content" id="style-guide-accordion-content">
                          <p>Expandable settings and secondary controls sit within the parent panel without creating another full panel level.</p>
                        </div>
                      </section>
                      <button
                        type="button"
                        className="accordion-panel-toggle"
                        aria-expanded={true}
                        aria-controls="style-guide-accordion-content"
                        aria-label="Collapse Position and Size example"
                      >
                        <span aria-hidden="true" />
                      </button>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Keep the trigger outside, directly below and flush against its panel edge. Use a 22px-high button at 95% of the panel width, centered beneath it. Draw the lime chevron with CSS and position its own visible shape at the exact horizontal and vertical centre; rotate the same shape 180° for the opposite state instead of relying on font glyph metrics. Retain the flat <code>#090b09</code> finish, <code>1px #30362c</code> border, <code>2px</code> corners, restrained hover/press feedback and visible keyboard focus ring.</p>
                  </article>
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-09</span><h3>On / off toggle</h3><code>badge-warp-toggle</code></div>
                    <div className="style-guide-control-toggle-row">
                      <button type="button" className="badge-warp-toggle enabled"><span>Badge Warp</span><strong>ON</strong></button>
                      <button type="button" className="badge-warp-toggle"><span>Badge Warp</span><strong>OFF</strong></button>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Keep a clear label and explicit ON/OFF state. Enabled uses the lime accent; disabled remains readable and subdued.</p>
                  </article>
    
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">CONTROL-10</span><h3>Menu / popover</h3><code>project-actions</code></div>
                    <div className="style-guide-control-menu-wrap">
                      <details className="project-actions style-guide-control-project-menu" open>
                        <summary className="project-actions-trigger"><span className="project-action-icon">☰</span><span>Project</span><span className="project-actions-chevron">▾</span></summary>
                        <div className="project-actions-menu">
                          <button type="button" className="project-action-button"><span>✓</span><span>Save</span></button>
                          <button type="button" className="project-action-button"><span>▣</span><span>Choose image library</span></button>
                          <button type="button" className="project-action-button"><span>↶</span><span>Restore backup</span></button>
                        </div>
                      </details>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Anchor the menu to its trigger, keep the surface distinct from the page, align actions consistently and close it after an action is chosen.</p>
                  </article>
                </div>
                <p className="style-guide-note"><strong>TEXT FIELD STANDARD:</strong> The Page 1 club-list search field is the reference for mock Pages 2 and 3: <code>#090b09</code> fill, <code>#30362c</code> border, <code>2px</code> corners, <code>#f0f1ec</code> text, <code>#777f70</code> placeholder and a restrained <code>#454c3e</code> focus border. Keep role-specific dimensions.</p>
              <section className="style-guide-section style-guide-media-section">
                <div className="style-guide-section-heading">
                  <div><span className="eyebrow">04 / IMAGE &amp; MEDIA</span><h2>Artwork surfaces</h2></div>
                  <p>Image wells, product canvases, badges and colour swatches are media elements, not structural panels. Keep their surfaces and fit behaviour distinct.</p>
                </div>
                <div className="style-guide-panel-grid style-guide-media-grid">
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">MEDIA-01</span><h3>Garment thumbnail and product canvas</h3><code>workflow-garment-icon · product-canvas</code></div>
                    <div className="style-guide-media-surfaces">
                      <div className="style-guide-media-thumbnail"><span>◈</span><small>GARMENT THUMBNAIL</small></div>
                      <div className="style-guide-media-canvas"><span>◈</span><small>PRODUCT PREVIEW</small></div>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Both surfaces stay flat near-black <code>#090b09</code>, with no panel gradient or ambient glow. Contain artwork without cropping; keep transparent image backgrounds transparent.</p>
                  </article>
                  <article className="style-guide-sample">
                    <div className="style-guide-sample-meta"><span className="style-guide-token">MEDIA-02</span><h3>Club identity and kit swatches</h3><code>club avatar · colour swatches</code></div>
                    <div className="style-guide-media-brand">
                      <span className="workflow-club-avatar">N</span>
                      <div className="style-guide-media-brand-copy"><strong>Northside FC</strong><small>Club badge / identity</small></div>
                      <div className="style-guide-media-swatches"><i/><i/><i/></div>
                    </div>
                    <p className="style-guide-note"><strong>Rule:</strong> Keep avatars circular and legible at small sizes. Swatches are simple, accurately coloured chips; they do not inherit the panel gradient.</p>
                  </article>
                </div>
              </section>
    
                <p className="style-guide-note"><strong>PANEL GEOMETRY &amp; EXCEPTIONS:</strong> Structural Monolith panels use square <code>2px</code> corners, a fine muted lime/green rim and subtle edge glow over the approved Luminous bevel. Right-side panels mirror the upper-left highlight to the upper-right. This does not apply to intentionally pill-shaped counters, circular avatars or flat near-black product image wells and canvas.</p>
              </section>
              <section className="style-guide-section style-guide-motion-section">
                <div className="style-guide-section-heading">
                  <div><span className="eyebrow">05 / MOTION SYSTEM</span><h2>Page entry</h2></div>
                  <p>The default opening treatment for app pages: quiet, brief and consistent. Use it for the page heading and main content, not every individual control.</p>
                </div>
                <article className="style-guide-motion-demo" aria-label="Page entry animation example">
                  <div className="style-guide-motion-heading">
                    <span className="style-guide-token">MOTION-01 · PAGE HEADING</span>
                    <strong>CHOOSE YOUR CLUB SHOP</strong>
                    <small>Fade in · settle upward 4px · 240ms</small>
                  </div>
                  <div className="style-guide-motion-content">
                    <span className="style-guide-token">MAIN CONTENT · 35MS LATER</span>
                    <div className="style-guide-motion-lines"><i /><i /><i /></div>
                    <small>Fade in · settle upward 4px · 280ms</small>
                  </div>
                </article>
                <p className="style-guide-note"><strong>Standard:</strong> ease-out, one-time entrance; heading first, content just behind. No bounce, glow or looping. Disable the animation when <code>prefers-reduced-motion: reduce</code> is active.</p>
                <div className="style-guide-shimmer-reference">
                  <div>
                    <span className="style-guide-token">MOTION-02 · ACTION SHIMMER</span>
                    <p>One narrow highlight sweeps across the action in about 4 seconds, then rests before repeating on a 10-second cycle.</p>
                  </div>
                  <button type="button" className="style-guide-shimmer-demo"><span>START</span></button>
                </div>
                <p className="style-guide-note"><strong>Standard:</strong> use sparingly on a primary start action. Keep the highlight soft, preserve the button's normal contrast, and disable it for reduced-motion preferences.</p>
              </section>
              <footer className="style-guide-footer">
                <strong>WORKING RULE</strong>
                <span>Agree the named treatments here first. Then apply them across the app in focused passes, verify each pass, and only after that remove CSS selectors proven to be unused.</span>
              </footer>
            </main>
  );
}
