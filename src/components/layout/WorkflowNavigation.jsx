import { APP_PAGE } from '../../utils/appPages.js';

export default function WorkflowNavigation({ workflowPage, workflowPreviewStep, returningReviewSelectionRef, activeClubId, activeGarmentId, activeVariantId, setWorkflowPage, activeClub, continueToGarments, continueToReview }) {
  return (
    <nav
            className={`workflow-steps ${workflowPage < APP_PAGE.CLUB_SELECTION || workflowPage > APP_PAGE.REVIEW_EXPORT ? 'internal-page-nav-hidden' : ''}`}
            aria-label="Club shop workflow"
          >
            {workflowPage > APP_PAGE.CLUB_SELECTION && workflowPage <= APP_PAGE.REVIEW_EXPORT && (
              <button
                type="button"
                className="workflow-back-button"
                onClick={() => {
                  if (workflowPage === APP_PAGE.REVIEW_EXPORT) {
                    returningReviewSelectionRef.current = {
                      clubId: activeClubId,
                      garmentId: activeGarmentId,
                      variantId: activeVariantId,
                    };
                  } else {
                    returningReviewSelectionRef.current = null;
                  }
                  setWorkflowPage(
                    workflowPage === APP_PAGE.REVIEW_EXPORT
                      ? APP_PAGE.GARMENT_SELECTION
                      : APP_PAGE.CLUB_SELECTION
                  );
                }}
                aria-label="Go back one step"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>
            )}
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === APP_PAGE.CLUB_SELECTION ? 'active' : workflowPreviewStep > APP_PAGE.CLUB_SELECTION ? 'complete' : ''}`}
              aria-current={workflowPreviewStep === APP_PAGE.CLUB_SELECTION ? 'step' : undefined}
              onClick={() => {
                returningReviewSelectionRef.current = null;
                setWorkflowPage(APP_PAGE.CLUB_SELECTION);
              }}
            >
              <span>1</span><strong>Choose club</strong>
            </button>
            <div className={`workflow-step-line ${workflowPreviewStep > APP_PAGE.CLUB_SELECTION ? 'complete' : ''}`} />
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === APP_PAGE.GARMENT_SELECTION ? 'active' : workflowPreviewStep > APP_PAGE.GARMENT_SELECTION ? 'complete' : ''}`}
              disabled={!activeClub}
              aria-current={workflowPreviewStep === APP_PAGE.GARMENT_SELECTION ? 'step' : undefined}
              onClick={() => {
                if (workflowPage === APP_PAGE.REVIEW_EXPORT) {
                  returningReviewSelectionRef.current = {
                    clubId: activeClubId,
                    garmentId: activeGarmentId,
                    variantId: activeVariantId,
                  };
                }
                continueToGarments();
              }}
            >
              <span>2</span><strong>Choose garments</strong>
            </button>
            <div className={`workflow-step-line ${workflowPreviewStep > APP_PAGE.GARMENT_SELECTION ? 'complete' : ''}`} />
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === APP_PAGE.REVIEW_EXPORT ? 'active' : ''}`}
              disabled={!activeClub || workflowPage === APP_PAGE.REVIEW_EXPORT}
              aria-current={workflowPreviewStep === APP_PAGE.REVIEW_EXPORT ? 'step' : undefined}
              onClick={() => {
                continueToReview();
              }}
            >
              <span>3</span><strong>Review &amp; export</strong>
            </button>
          </nav>
  );
}
