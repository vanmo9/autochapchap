import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../AuthContext';
import { ConfirmHost } from '../confirm';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const hideBar = pathname === '/login' || pathname === '/register';

  return (
    <>
      <ConfirmHost />
      {!hideBar && (
        <nav className="nav">
          <Link to="/" className="logo">
            <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#0B6E4F" />
              <path d="M7 20h18M9 20l1.8-5.2A2 2 0 0 1 12.7 13.5h6.6a2 2 0 0 1 1.9 1.3L23 20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              <circle cx="12" cy="21.5" r="1.8" fill="#fff" />
              <circle cx="20" cy="21.5" r="1.8" fill="#fff" />
            </svg>
            AutoChapChap
          </Link>
          <div className="nav-links">
            <Link to="/">Browse cars</Link>
            {user?.role === 'customer' && <Link to="/my-bookings">My bookings</Link>}
            {user?.role === 'host' && <Link to="/host">Host dashboard</Link>}
            {(user?.role === 'customer' || user?.role === 'host') && <Link to="/verify">Verify identity</Link>}
            {user?.role === 'admin' && <Link to="/admin">Verification queue</Link>}
            {user?.role === 'admin' && <Link to="/admin/moderation">Moderation</Link>}
            {user?.role === 'admin' && <Link to="/admin/comparison">Comparison</Link>}
            {user ? (
              <>
                <span>{user.fullName} ({user.role})</span>
                <button className="secondary" onClick={() => { logout(); navigate('/'); }}>Logout</button>
              </>
            ) : (
              <>
                <Link to="/login">Login</Link>
                <Link to="/register" className="btn-link">Register</Link>
              </>
            )}
          </div>
        </nav>
      )}
    </>
  );
}