import { useEffect, useState } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { api, photoUrl } from '../api';
import { useAuth } from '../AuthContext';
import ReviewsSection from '../components/ReviewsSection';

const DAY_MS = 24 * 60 * 60 * 1000;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default function CarDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [car, setCar] = useState(null);
  const [busy, setBusy] = useState([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [startDate, setStartDate] = useState(DATE_RE.test(params.get('start') || '') ? params.get('start') : '');
  const [endDate, setEndDate] = useState(DATE_RE.test(params.get('end') || '') ? params.get('end') : '');
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    api(`/vehicles/${id}`).then(setCar).catch((err) => setLoadError(err.message));
    api(`/vehicles/${id}/availability`).then(setBusy).catch(() => setBusy([]));
  }, [id]);

  if (loadError) return <div className="container"><p className="error">{loadError}</p></div>;
  if (!car) return <div className="container"><p>Loading...</p></div>;

  const photos = car.photos || [];
  const days = startDate && endDate
    ? Math.ceil((new Date(endDate) - new Date(startDate)) / DAY_MS)
    : 0;
  const total = days > 0 ? days * car.dailyPrice : 0;
  const verified = car.hostId?.verificationStatus === 'verified';
  const today = new Date().toISOString().split('T')[0];
  const hostName = car.hostId?.fullName || 'Host';
  const conflict = days > 0 && busy.some(
    (b) => new Date(startDate) < new Date(b.endDate) && new Date(endDate) > new Date(b.startDate)
  );

  async function requestBooking(e) {
    e.preventDefault();
    setError('');
    setSending(true);
    try {
      await api('/bookings', { method: 'POST', body: { vehicleId: car._id, startDate, endDate } });
      navigate('/my-bookings');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="container details">
      <div>
        <Link to="/" className="back-link">&larr; Back to all cars</Link>
        {photos.length > 0 ? (
          <>
            <img src={photoUrl(photos[photoIndex])} alt={`${car.make} ${car.model}`} className="main-photo" />
            {photos.length > 1 && (
              <div className="thumbs">
                {photos.map((p, i) => (
                  <img
                    key={p}
                    src={photoUrl(p)}
                    alt=""
                    className={`thumb${i === photoIndex ? ' active' : ''}`}
                    onClick={() => setPhotoIndex(i)}
                  />
                ))}
              </div>
            )}
          </>
        ) : (
          <div className="photo big">No photos yet</div>
        )}
        <h3>About this car</h3>
        <p className="muted desc">{car.description || 'No description provided.'}</p>

        <ReviewsSection vehicleId={car._id} />

        {busy.length > 0 && (
          <>
            <h3>Already booked</h3>
            <div className="spec-row">
              {busy.map((b, i) => <span key={i}>{fmt(b.startDate)} to {fmt(b.endDate)}</span>)}
            </div>
          </>
        )}
      </div>

      <div>
        <h1 className="car-title">{car.make} {car.model} <span className="muted">({car.year})</span></h1>
        <p className="muted">{car.location}</p>

        <div className="spec-row">
          <span>{car.vehicleType}</span>
          <span>{car.fuelType}</span>
          <span>{car.seats} seats</span>
          <span>Self-drive only</span>
        </div>

        <div className="host-box host-row">
          <div className="avatar">{hostName.charAt(0).toUpperCase()}</div>
          <div>
            <strong>Hosted by {hostName}</strong>
            <p className={verified ? 'ok-text' : 'muted'}>
              {verified ? 'ID and licence verified by Admin' : 'Host not yet verified'}
            </p>
          </div>
        </div>

        <div className="card book-card">
          <p className="book-price"><strong>KES {car.dailyPrice.toLocaleString()}</strong> <span className="muted">/ day</span></p>

          {!user && (
            <p><Link to="/login">Log in</Link> as a customer to request this car.</p>
          )}
          {user && user.role !== 'customer' && (
            <p className="muted">Only customer accounts can request bookings.</p>
          )}
          {user?.role === 'customer' && (
            <form onSubmit={requestBooking}>
              <div className="two-col">
                <div>
                  <label>Pick-up</label>
                  <input type="date" min={today} value={startDate} onChange={(e) => setStartDate(e.target.value)} required />
                </div>
                <div>
                  <label>Return</label>
                  <input type="date" min={startDate || today} value={endDate} onChange={(e) => setEndDate(e.target.value)} required />
                </div>
              </div>
              {conflict && (
                <p className="error">This car is already booked for part of those dates. Please choose other dates.</p>
              )}
              {days > 0 && (
                <div className="price-lines">
                  <div className="price-row">
                    <span>KES {car.dailyPrice.toLocaleString()} x {days} day{days === 1 ? '' : 's'}</span>
                    <span>KES {total.toLocaleString()}</span>
                  </div>
                  <div className="price-row muted"><span>Broker fee</span><span>KES 0</span></div>
                  <div className="price-row total"><span>Total</span><span>KES {total.toLocaleString()}</span></div>
                </div>
              )}
              {error && <p className="error">{error}</p>}
              <button type="submit" disabled={sending || conflict} style={{ width: '100%', marginTop: 16 }}>
                {sending ? 'Sending...' : 'Request to book'}
              </button>
              <p className="muted" style={{ textAlign: 'center', margin: '10px 0 0' }}>You won't be charged yet. The owner accepts or declines first.</p>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}