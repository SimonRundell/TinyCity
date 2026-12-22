import { useEffect, useRef } from 'react';

const AUTO_DISMISS_MS = 4500;

/**
 * Toasts.jsx — a small, deduplicated toast stack. Never more than three
 * at once (the engine already caps this; this just renders it). Each toast
 * dismisses itself after AUTO_DISMISS_MS, in real time regardless of the
 * game's pause state or speed.
 */

/** @param {{toasts:Array<{id:string,text:string}>, onDismiss:(id:string)=>void}} props */
export default function Toasts({ toasts, onDismiss }) {
  const timers = useRef(new Map());

  useEffect(() => {
    for (const t of toasts) {
      if (timers.current.has(t.id)) continue;
      const timer = setTimeout(() => {
        timers.current.delete(t.id);
        onDismiss(t.id);
      }, AUTO_DISMISS_MS);
      timers.current.set(t.id, timer);
    }
    const liveIds = new Set(toasts.map((t) => t.id));
    for (const [id, timer] of timers.current) {
      if (!liveIds.has(id)) {
        clearTimeout(timer);
        timers.current.delete(id);
      }
    }
  }, [toasts, onDismiss]);

  useEffect(
    () => () => {
      for (const timer of timers.current.values()) clearTimeout(timer);
    },
    [],
  );

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span className="toast__text">{t.text}</span>
          <button type="button" className="toast__dismiss" onClick={() => onDismiss(t.id)} aria-label="Dismiss notification">
            ×
          </button>
        </div>
      ))}
    </div>
  );
}
