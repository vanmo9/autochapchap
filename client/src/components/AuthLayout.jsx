import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';

const SLIDES = Array.from({ length: 7 }, (_, n) => `/auth/slide${n + 1}.jpg`);

function Logo({ light }) {
  return (
    <Link to="/" className={`auth-logo${light ? ' light' : ''}`}>
      <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={light ? '#fff' : '#0B6E4F'} />
        <path d="M7 20h18M9 20l1.8-5.2A2 2 0 0 1 12.7 13.5h6.6a2 2 0 0 1 1.9 1.3L23 20" fill="none" stroke={light ? '#0B6E4F' : '#fff'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="12" cy="21.5" r="1.8" fill={light ? '#0B6E4F' : '#fff'} />
        <circle cx="20" cy="21.5" r="1.8" fill={light ? '#0B6E4F' : '#fff'} />
      </svg>
      AutoChapChap
    </Link>
  );
}

export default function AuthLayout({ active, title, children }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % SLIDES.length), 5000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="auth-page">
      <section className="auth-side">
        <div className="auth-slides" aria-hidden="true">
          {SLIDES.map((src, i) => (
            <img
              key={src}
              src={src}
              alt=""
              className={i === index ? 'on' : ''}
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          ))}
        </div>
        <div className="auth-shade" />
        <Logo light />
        <div className="auth-copy">
          <h2>Get a car directly from the person who owns it.</h2>
          <p>No chain of brokers, no guessing the price.</p>
          <ul>
            <li>Search cars by type, location, fuel and price</li>
            <li>See who is verified before you book</li>
            <li>Send a booking request straight to the owner</li>
          </ul>
          <div className="auth-dots">
            {SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                className={i === index ? 'on' : ''}
                onClick={() => setIndex(i)}
                aria-label={`Show photo ${i + 1}`}
              />
            ))}
          </div>
        </div>
      </section>

      <section className="auth-main">
        <div className="auth-box">
          <div className="auth-mobile-logo"><Logo /></div>
          <h1>{title}</h1>
          <div className="auth-tabs">
            <Link to="/login" className={active === 'login' ? 'on' : ''}>Log in</Link>
            <Link to="/register" className={active === 'register' ? 'on' : ''}>Register</Link>
          </div>
          {children}
        </div>
      </section>
    </div>
  );
}