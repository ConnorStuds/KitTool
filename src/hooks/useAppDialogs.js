import { useCallback, useRef, useState } from 'react';

export function useAppDialogs() {
  const [dialogs, setDialogs] = useState([]);
  const dialogsRef = useRef([]);
  const resolversRef = useRef(new Map());
  const nextIdRef = useRef(0);

  const enqueueDialog = useCallback((dialog) => new Promise((resolve) => {
    const id = ++nextIdRef.current;
    const next = [...dialogsRef.current, { ...dialog, id }];
    dialogsRef.current = next;
    resolversRef.current.set(id, resolve);
    setDialogs(next);
  }), []);

  const confirmAction = useCallback((message, options = {}) => enqueueDialog({
    type: 'confirm',
    title: options.title || 'Confirm action',
    message: String(message ?? ''),
    confirmLabel: options.confirmLabel || 'Confirm',
    cancelLabel: options.cancelLabel || 'Cancel',
    tone: options.tone || 'danger',
  }), [enqueueDialog]);

  const showMessage = useCallback((message, options = {}) => enqueueDialog({
    type: 'alert',
    title: options.title || 'Notice',
    message: String(message ?? ''),
    confirmLabel: options.confirmLabel || 'OK',
    tone: 'neutral',
  }).then(() => undefined), [enqueueDialog]);

  const resolveDialog = useCallback((id, result) => {
    const resolve = resolversRef.current.get(id);
    if (!resolve) return;

    resolversRef.current.delete(id);
    const next = dialogsRef.current.filter((dialog) => dialog.id !== id);
    dialogsRef.current = next;
    setDialogs(next);
    resolve(result);
  }, []);

  return { dialogs, confirmAction, showMessage, resolveDialog };
}
