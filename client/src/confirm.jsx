import { useEffect, useState } from 'react';

let show = null;

// Call this instead of window.confirm. It returns true or false.
export function confirmAction({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm(message || title));
    show({ title, message, confirmLabel, danger, resolve });
  });
}

// Mounted once (in the Navbar). Shows the side panel.
export function ConfirmHost() {
  const [req, setReq] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    show = (r) => {
      setReq(r);
      setTimeout(() => setOpen(true), 10);
    };
    return () => { show = null; };
  }, []);

  function close(result) {
    if (!req) return;
    req.resolve(result);
    setOpen(false);
    setTimeout(() => setReq(null), 250);
  }

  useEffect(() => {
    if (!req) return;
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!req) return null;

  return (
    <div className={`drawer-backdrop${open ? ' open' : ''}`} onClick={() => close(false)}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" onClick={(e) => e.stopPropagation()}>
        <h3 id="drawer-title">{req.title}</h3>
        <p className="muted">{req.message}</p>
        <div className="drawer-actions">
          <button type="button" className={req.danger ? 'danger-solid' : ''} onClick={() => close(true)}>
            {req.confirmLabel}
          </button>
          <button type="button" className="secondary" onClick={() => close(false)} autoFocus>Cancel</button>
        </div>
      </aside>
    </div>
  );
}