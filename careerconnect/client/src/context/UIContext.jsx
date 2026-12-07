import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const UICtx = createContext(null);
export const useUI = () => useContext(UICtx);

// Provides toast notifications (success/error) and a promise-based confirm dialog.
export function UIProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const [dialog, setDialog] = useState(null);

  const push = useCallback((type, msg) => {
    const id = Math.random();
    setToasts((t) => [...t, { id, type, msg }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4500);
  }, []);
  const toast = useMemo(() => ({ success: (m) => push('success', m), error: (m) => push('error', m) }), [push]);
  const confirm = useCallback((opts) => new Promise((resolve) => setDialog({ ...opts, resolve })), []);
  const close = (v) => { dialog.resolve(v); setDialog(null); };

  return (
    <UICtx.Provider value={{ toast, confirm }}>
      {children}
      <div className="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast toast-${t.type}`} role="status">{t.msg}</div>
        ))}
      </div>
      {dialog && (
        <div className="overlay" onClick={() => close(false)}>
          <div className="modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
            <h3>{dialog.title || 'Are you sure?'}</h3>
            <p className="muted">{dialog.message}</p>
            <div className="row end">
              <button className="btn btn-ghost" onClick={() => close(false)}>Cancel</button>
              <button className={`btn ${dialog.danger === false ? 'btn-primary' : 'btn-danger'}`} onClick={() => close(true)}>{dialog.confirmText || 'Confirm'}</button>
            </div>
          </div>
        </div>
      )}
    </UICtx.Provider>
  );
}
