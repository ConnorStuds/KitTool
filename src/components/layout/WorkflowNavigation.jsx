export default function WorkflowNavigation({ workflowPage, workflowPreviewStep, returningReviewSelectionRef, activeClubId, activeGarmentId, activeVariantId, setWorkflowPage, activeClub, continueToGarments, continueToReview }) {
  return (
    <nav
            className={`workflow-steps ${workflowPage >= 4 ? 'club-setup-nav-hidden' : ''}`}
            aria-label="Club shop workflow"
          >
            {workflowPage > 1 && (
              <button
                type="button"
                className="workflow-back-button"
                onClick={() => {
                  if (workflowPage === 3) {
                    returningReviewSelectionRef.current = {
                      clubId: activeClubId,
                      garmentId: activeGarmentId,
                      variantId: activeVariantId,
                    };
                  } else {
                    returningReviewSelectionRef.current = null;
                  }
                  setWorkflowPage((current) => Math.max(1, current - 1));
                }}
                aria-label="Go back one step"
              >
                <span aria-hidden="true">←</span>
                Back
              </button>
            )}
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === 1 ? 'active' : workflowPreviewStep > 1 ? 'complete' : ''}`}
              aria-current={workflowPreviewStep === 1 ? 'step' : undefined}
              onClick={() => {
                returningReviewSelectionRef.current = null;
                setWorkflowPage(1);
              }}
            >
              <span>1</span><strong>Choose club</strong>
            </button>
            <div className={`workflow-step-line ${workflowPreviewStep > 1 ? 'complete' : ''}`} />
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === 2 ? 'active' : workflowPreviewStep > 2 ? 'complete' : ''}`}
              disabled={!activeClub}
              aria-current={workflowPreviewStep === 2 ? 'step' : undefined}
              onClick={() => {
                if (workflowPage === 3) {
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
            <div className={`workflow-step-line ${workflowPreviewStep > 2 ? 'complete' : ''}`} />
            <button
              type="button"
              className={`workflow-step ${workflowPreviewStep === 3 ? 'active' : ''}`}
              disabled={!activeClub || workflowPage === 3}
              aria-current={workflowPreviewStep === 3 ? 'step' : undefined}
              onClick={() => {
                continueToReview();
              }}
            >
              <span>3</span><strong>Review &amp; export</strong>
            </button>
          </nav>
  );
}
