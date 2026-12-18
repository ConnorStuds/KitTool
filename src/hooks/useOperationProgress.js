import { useCallback, useRef, useState } from 'react';

export function useOperationProgress() {
  const [operations, setOperations] = useState([]);
  const operationsRef = useRef([]);
  const nextIdRef = useRef(0);

  const beginOperation = useCallback((label) => {
    const id = ++nextIdRef.current;
    const operation = { id, label, progress: null };
    const next = [...operationsRef.current, operation];
    operationsRef.current = next;
    setOperations(next);

    let finished = false;

    return {
      update(nextLabel, progress = null) {
        if (finished) return;
        const updated = operationsRef.current.map((item) => (
          item.id === id
            ? {
                ...item,
                label: nextLabel || item.label,
                progress: Number.isFinite(progress)
                  ? Math.min(100, Math.max(0, progress))
                  : null,
              }
            : item
        ));
        operationsRef.current = updated;
        setOperations(updated);
      },
      finish() {
        if (finished) return;
        finished = true;
        const updated = operationsRef.current.filter((item) => item.id !== id);
        operationsRef.current = updated;
        setOperations(updated);
      },
    };
  }, []);

  return { operations, beginOperation };
}
