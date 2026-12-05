import { useEffect, useState } from 'react';
import { api } from '../api';
import { confirmAction } from '../confirm';
import { Stars, StarInput } from '../components/Stars';

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });

export default function MyBookings() {
  const [bookings, setBookings] = useState(null);
  const [payments, setPayments] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState('');
  const [payingId, setPayingId] = useState('');
  const [phone, setPhone] = useState('');
  const [payError, setPayError] = useState('');
  const [notice, setNotice] = useState('');
  const [reviewingId, setReviewingId] = useState('');
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState('');
  const [reviewError, setReviewError] = useState('');

  async function load() {
    try {
      const [b, p, r] = await Promise.all([
        api('/bookings/mine'),
        api('/payments/mine'),
        api('/reviews/mine')
      ]);
      setBookings(b);
      setPayments(p);
      setReviews(r);
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => { load(); }, []);

  const paymentFor = (b) => payments.find((p) => p.bookingId === b._id);
  const reviewFor = (b) => reviews.find((r) => r.bookingId === b._id);

  const canCancel = (b) =>
    b.status === 'requested' || (b.status === 'confirmed' && new Date(b.startDate) > new Date());

  async function cancel(b) {
    const paid = paymentFor(b)?.status === 'paid';
    const ok = await confirmAction({
      title: 'Cancel this booking?',
      message: paid ? 'Your payment will be refunded.' : 'This cannot be undone.',
      confirmLabel: 'Cancel booking',
      danger: true
    });
    if (!ok) return;
    setError('');
    setNotice('');
    setBusyId(b._id);
    try {
      await api(`/bookings/${b._id}/cancel`, { method: 'PATCH' });
      if (payingId === b._id) setPayingId('');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId('');
    }
  }

  async function pay(e, b) {
    e.preventDefault();
    setPayError('');
    setNotice('');
    setBusyId(b._id);
    try {
      const payment = await api('/payments', { method: 'POST', body: { bookingId: b._id, phone } });
      setNotice(`Payment of KES ${payment.amount.toLocaleString()} received. Reference ${payment.reference}.`);
      setPayingId('');
      setPhone('');
      await load();
    } catch (err) {
      setPayError(err.message);
    } finally {
      setBusyId('');
    }
  }

  function startReview(b) {
    setReviewingId(b._id);
    setPayingId('');
    setStars(0);
    setComment('');
    setReviewError('');
    setNotice('');
  }

  async function submitReview(e, b) {
    e.preventDefault();
    setReviewError('');
    if (stars < 1) return setReviewError('Please choose a star rating.');
    setBusyId(b._id);
    try {
      await api('/reviews', { method: 'POST', body: { bookingId: b._id, rating: stars, comment } });
      setReviewingId('');
      setNotice('Thank you for your review.');
      await load();
    } catch (err) {
      setReviewError(err.message);
    } finally {
      setBusyId('');
    }
  }

  const payingBooking = bookings?.find((b) => b._id === payingId);
  const reviewingBooking = bookings?.find((b) => b._id === reviewingId);

  return (
    <div className="container">
      <h1>My bookings</h1>
      {notice && <p className="notice">{notice}</p>}
      {error && <p className="error">{error}</p>}
      {!bookings && !error && <p>Loading...</p>}
      {bookings && bookings.length === 0 && <p>You have no bookings yet.</p>}
      {bookings && bookings.length > 0 && (
        <table>
          <thead>
            <tr><th>Car</th><th>Host</th><th>Dates</th><th>Total</th><th>Status</th><th>Payment</th><th>Action</th></tr>
          </thead>
          <tbody>
            {bookings.map((b) => {
              const p = paymentFor(b);
              const review = reviewFor(b);
              const canRate = b.status === 'completed' && !review;
              return (
                <tr key={b._id}>
                  <td>{b.vehicleId?.make} {b.vehicleId?.model}</td>
                  <td>{b.hostId?.fullName}</td>
                  <td>{fmt(b.startDate)} to {fmt(b.endDate)}</td>
                  <td>KES {b.totalPrice.toLocaleString()}</td>
                  <td><span className={`badge st-${b.status}`}>{b.status}</span></td>
                  <td>
                    {p ? (
                      <>
                        <span className="badge">{p.status === 'paid' ? 'Paid' : 'Refunded'}</span>
                        <br />
                        <span className="muted">{p.reference}</span>
                      </>
                    ) : b.status === 'confirmed' ? (
                      <span className="badge">Unpaid</span>
                    ) : (
                      <span className="muted">-</span>
                    )}
                  </td>
                  <td>
                    <div className="actions">
                      {b.status === 'confirmed' && !p && (
                        <button className="small" onClick={() => { setPayingId(b._id); setReviewingId(''); setPayError(''); setNotice(''); }}>
                          Pay now
                        </button>
                      )}
                      {canCancel(b) && (
                        <button className="secondary small" disabled={busyId === b._id} onClick={() => cancel(b)}>
                          Cancel
                        </button>
                      )}
                      {canRate && (
                        <button className="small" onClick={() => startReview(b)}>Rate trip</button>
                      )}
                      {review && <span title="Your rating"><Stars value={review.rating} /></span>}
                      {!(b.status === 'confirmed' && !p) && !canCancel(b) && !canRate && !review && (
                        <span className="muted">-</span>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {payingBooking && (
        <form onSubmit={(e) => pay(e, payingBooking)} className="card" style={{ maxWidth: 440, marginTop: 24 }}>
          <h3>Pay for {payingBooking.vehicleId?.make} {payingBooking.vehicleId?.model}</h3>
          <p><strong>Amount: KES {payingBooking.totalPrice.toLocaleString()}</strong></p>
          <p className="muted">Demo payment. No real money is charged.</p>
          <label>M-Pesa phone number</label>
          <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0712345678" required />
          {payError && <p className="error">{payError}</p>}
          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
            <button type="submit" disabled={busyId === payingBooking._id}>
              {busyId === payingBooking._id ? 'Processing...' : 'Confirm payment'}
            </button>
            <button type="button" className="secondary" onClick={() => setPayingId('')}>Close</button>
          </div>
        </form>
      )}

      {reviewingBooking && (
        <form onSubmit={(e) => submitReview(e, reviewingBooking)} className="card" style={{ maxWidth: 440, marginTop: 24 }}>
          <h3>Rate your trip in the {reviewingBooking.vehicleId?.make} {reviewingBooking.vehicleId?.model}</h3>
          <StarInput value={stars} onChange={setStars} />
          <label>Comment (optional)</label>
          <textarea
            rows="3"
            maxLength={600}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="How was the car and the handover?"
          />
          {reviewError && <p className="error">{reviewError}</p>}
          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
            <button type="submit" disabled={busyId === reviewingBooking._id}>
              {busyId === reviewingBooking._id ? 'Sending...' : 'Submit review'}
            </button>
            <button type="button" className="secondary" onClick={() => setReviewingId('')}>Close</button>
          </div>
        </form>
      )}
    </div>
  );
}