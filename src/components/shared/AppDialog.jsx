import { useEffect, useRef } from 'react';

export default function AppDialog({ dialog, onResolve }) {
  const dialogRef = useRef(null);
  const cancelButtonRef = useRef(null);
  const confirmButtonRef = useRef(null);

  useEffect(() => {
    if (!dialog) return undefined;

    const previousFocus = document.activeElement;
    const initialFocus = dialog.type === 'confirm'
      ? cancelButtonRef.current
      : confirmButtonRef.current;

    (initialFocus || dialogRef.current)?.focus();

    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onResolve(dialog.id, dialog.type === 'confirm' ? false : true);
        return;
      }

      if (event.key !== 'Tab') return;
      const buttons = Array.from(
        dialogRef.current?.querySelectorAll('button:not([disabled])') || []
      );
      if (!buttons.length) return;

      const firstButton = buttons[0];
      const lastButton = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === firstButton) {
        event.preventDefault();
        lastButton.focus();
      } else if (!event.shiftKey && document.activeElement === lastButton) {
        event.preventDefault();
        firstButton.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
      if (
        previousFocus?.isConnected
        && !previousFocus.closest?.('[inert]')
      ) {
        previousFocus.focus();
      }
    };
  }, [dialog, onResolve]);

  if (!dialog) return null;

  const isConfirmation = dialog.type === 'confirm';
  const titleId = 'app-dialog-title';
  const messageId = 'app-dialog-message';

  return (
    <div className="app-dialog-backdrop">
      <section
        ref={dialogRef}
        className="app-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        tabIndex={-1}
      >
        <span className="app-dialog-eyebrow">
          {isConfirmation ? 'CONFIRM ACTION' : 'MESSAGE'}
        </span>
        <h2 id={titleId}>{dialog.title}</h2>
        <p id={messageId} className="app-dialog-message">{dialog.message}</p>
        <div className="app-dialog-actions">
          {isConfirmation && (
            <button
              ref={cancelButtonRef}
              type="button"
              className="app-dialog-cancel"
              onClick={() => onResolve(dialog.id, false)}
            >
              {dialog.cancelLabel}
            </button>
          )}
          <button
            ref={confirmButtonRef}
            type="button"
            className={`app-dialog-confirm${dialog.tone === 'danger' ? ' is-danger' : ''}`}
            onClick={() => onResolve(dialog.id, true)}
          >
            {dialog.confirmLabel}
          </button>
        </div>
      </section>
    </div>
  );
}
