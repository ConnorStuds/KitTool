import { useEffect, useRef } from 'react';

export default function OperationProgressModal({ operations }) {
  const modalRef = useRef(null);
  const activeOperations = operations.filter(Boolean);
  const currentOperation = activeOperations[0];
  const isActive = Boolean(currentOperation);

  useEffect(() => {
    if (!isActive) return undefined;

    const previousFocus = document.activeElement;
    modalRef.current?.focus();

    const blockKeyboard = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };

    window.addEventListener('keydown', blockKeyboard, true);
    return () => {
      window.removeEventListener('keydown', blockKeyboard, true);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [isActive]);

  if (!currentOperation) return null;

  const hasProgress = Number.isFinite(currentOperation.progress);
  const additionalCount = activeOperations.length - 1;

  return (
    <div className="operation-progress-backdrop">
      <section
        ref={modalRef}
        className="operation-progress-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="operation-progress-title"
        aria-describedby="operation-progress-description"
        tabIndex={-1}
      >
        <span className="operation-progress-eyebrow">PLEASE WAIT</span>
        <h2 id="operation-progress-title">Working on your project</h2>
        <p id="operation-progress-description" aria-live="polite">{currentOperation.label}</p>
        <div
          className={`operation-progress-track ${hasProgress ? 'is-determinate' : 'is-indeterminate'}`}
          role="progressbar"
          aria-label={currentOperation.label}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={hasProgress ? currentOperation.progress : undefined}
        >
          <span
            className="operation-progress-fill"
            style={hasProgress ? { width: `${currentOperation.progress}%` } : undefined}
          />
        </div>
        {hasProgress && (
          <span className="operation-progress-percent">{Math.round(currentOperation.progress)}%</span>
        )}
        {additionalCount > 0 && (
          <p className="operation-progress-additional">
            {additionalCount} other {additionalCount === 1 ? 'operation is' : 'operations are'} also running.
          </p>
        )}
        <p className="operation-progress-note">Please keep this window open. The app will be ready when the operation finishes.</p>
      </section>
    </div>
  );
}
