import { useEffect, useState } from 'react';
import { api } from '../api';
import { Stars } from './Stars';

const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { month: 'short', year: 'numeric' });

export default function ReviewsSection({ vehicleId }) {
  const [data, setData] = useState(null);

  useEffect(() => {
    api(`/reviews/vehicle/${vehicleId}`)
      .then(setData)
      .catch(() => setData({ summary: { avg: 0, count: 0 }, reviews: [] }));
  }, [vehicleId]);

  if (!data) return null;
  const { summary, reviews } = data;

  return (
    <section className="reviews">
      <h3>
        Reviews{' '}
        {summary.count > 0 && (
          <span className="muted"><Stars value={summary.avg} /> {summary.avg} ({summary.count})</span>
        )}
      </h3>
      {summary.count === 0 ? (
        <p className="muted">No reviews yet. Renters can review a car after a completed trip.</p>
      ) : (
        reviews.map((r) => (
          <div key={r.id} className="review">
            <div className="row-between">
              <strong>{r.name}</strong>
              <span className="muted">{fmt(r.createdAt)}</span>
            </div>
            <Stars value={r.rating} />
            {r.comment && <p>{r.comment}</p>}
          </div>
        ))
      )}
    </section>
  );
}