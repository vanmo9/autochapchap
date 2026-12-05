import { useEffect, useState } from 'react';

let show = null;
let lastTarget = null;
const WIDTH = 300;

// Call this instead of window.confirm. It returns true or false.
export function confirmAction({ title = 'Are you sure?', message = '', confirmLabel = 'Confirm', danger = false } = {}) {
  return new Promise((resolve) => {
    if (!show) return resolve(window.confirm(message || title));
    const rect = lastTarget && document.contains(lastTarget) ? lastTarget.getBoundingClientRect() : null;
    show({ title, message, confirmLabel, danger, rect, resolve });
  });
}

// Mounted once (in the Navbar). Shows a small pop-up next to the button that was clicked.
export function ConfirmHost() {
  const [req, setReq] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onClick = (e) => { lastTarget = e.target.closest('button, a'); };
    document.addEventListener('click', onClick, true);
    show = (r) => {
      setReq(r);
      setTimeout(() => setOpen(true), 10);
    };
    return () => {
      document.removeEventListener('click', onClick, true);
      show = null;
    };
  }, []);

  function close(result) {
    if (!req) return;
    req.resolve(result);
    setOpen(false);
    setTimeout(() => setReq(null), 160);
  }

  useEffect(() => {
    if (!req) return;
    const onKey = (e) => { if (e.key === 'Escape') close(false); };
    const away = () => close(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', away);
    window.addEventListener('scroll', away, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', away);
      window.removeEventListener('scroll', away, true);
    };
  });

  if (!req) return null;

  const a = req.rect;
  let style;
  if (a) {
    const left = Math.min(Math.max(12, a.right - WIDTH), window.innerWidth - WIDTH - 12);
    const below = a.bottom + 190 < window.innerHeight;
    style = below ? { top: a.bottom + 8, left } : { bottom: window.innerHeight - a.top + 8, left };
  } else {
    style = { top: '30%', left: Math.max(12, (window.innerWidth - WIDTH) / 2) };
  }

  return (
    <div className="pop-backdrop" onClick={() => close(false)}>
      <div
        className={`pop${open ? ' open' : ''}`}
        style={{ ...style, width: WIDTH }}
        role="alertdialog"
        aria-labelledby="pop-title"
        onClick={(e) => e.stopPropagation()}
      >
        <strong id="pop-title">{req.title}</strong>
        {req.message && <p className="muted">{req.message}</p>}
        <div className="pop-actions">
          <button type="button" className="secondary small" onClick={() => close(false)} autoFocus>Cancel</button>
          <button type="button" className={`small${req.danger ? ' danger-solid' : ''}`} onClick={() => close(true)}>
            {req.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}