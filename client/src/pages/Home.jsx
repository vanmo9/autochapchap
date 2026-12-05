import { useEffect, useState } from 'react';
import { api } from '../api';
import CarCard from '../components/CarCard';

const DAY_MS = 24 * 60 * 60 * 1000;
const EMPTY = { location: '', vehicleType: '', fuelType: '', maxPrice: '', startDate: '', endDate: '' };
const TYPES = [
  { value: '', label: 'All cars' },
  { value: 'sedan', label: 'Sedan' },
  { value: 'suv', label: 'SUV' },
  { value: 'hatchback', label: 'Hatchback' },
  { value: 'van', label: 'Van' },
  { value: 'pickup', label: 'Pickup' }
];
const fmtDay = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

export default function Home() {
  const [filters, setFilters] = useState(EMPTY);
  const [applied, setApplied] = useState(EMPTY);
  const [ratings, setRatings] = useState({});
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const today = new Date().toISOString().split('T')[0];

  async function search(f) {
    setError('');
    if ((f.startDate && !f.endDate) || (!f.startDate && f.endDate))
      return setError('Choose both a pick-up date and a return date.');
    if (f.startDate && f.endDate && f.endDate <= f.startDate)
      return setError('The return date must be after the pick-up date.');
    setLoading(true);
    const params = new URLSearchParams();
    Object.entries(f).forEach(([key, value]) => { if (value) params.append(key, value); });
    try {
      const list = await api(`/vehicles?${params.toString()}`);
      setCars(list);
      api(`/reviews/summary?ids=${list.map((c) => c._id).join(',')}`).then(setRatings).catch(() => setRatings({}));
      setApplied(f);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { search(EMPTY); }, []);

  const update = (field) => (e) => setFilters({ ...filters, [field]: e.target.value });

  function pickType(value) {
    const next = { ...filters, vehicleType: value };
    setFilters(next);
    search(next);
  }

  const days = applied.startDate && applied.endDate
    ? Math.ceil((new Date(applied.endDate) - new Date(applied.startDate)) / DAY_MS)
    : 0;
  const query = days > 0 ? `?start=${applied.startDate}&end=${applied.endDate}` : '';

  return (
    <div className="container wide">
      <section className="hero">
        <p className="hero-eyebrow">Car hire in Kenya, owner to renter</p>
        <h1>Hire a car straight from its owner.</h1>
        <p className="hero-sub">No broker chain and no WhatsApp group. Pick a car, ask for your dates, and the owner answers you directly.</p>
      </section>

      <form
        className="card filters"
        onSubmit={(e) => { e.preventDefault(); search(filters); }}
      >
        <div>
          <label>Location</label>
          <input placeholder="e.g. Nairobi" value={filters.location} onChange={update('location')} />
        </div>
        <div>
          <label>Pick-up</label>
          <input type="date" min={today} value={filters.startDate} onChange={update('startDate')} />
        </div>
        <div>
          <label>Return</label>
          <input type="date" min={filters.startDate || today} value={filters.endDate} onChange={update('endDate')} />
        </div>
        <div>
          <label>Car type</label>
          <select value={filters.vehicleType} onChange={update('vehicleType')}>
            <option value="">Any</option>
            <option value="sedan">Sedan</option>
            <option value="suv">SUV</option>
            <option value="hatchback">Hatchback</option>
            <option value="van">Van</option>
            <option value="pickup">Pickup</option>
          </select>
        </div>
        <div>
          <label>Fuel</label>
          <select value={filters.fuelType} onChange={update('fuelType')}>
            <option value="">Any</option>
            <option value="petrol">Petrol</option>
            <option value="diesel">Diesel</option>
            <option value="hybrid">Hybrid</option>
            <option value="electric">Electric</option>
          </select>
        </div>
        <div>
          <label>Max price / day (KES)</label>
          <input type="number" min="0" value={filters.maxPrice} onChange={update('maxPrice')} />
        </div>
        <div className="filter-buttons">
          <button type="submit">Search cars</button>
          <button
            type="button"
            className="secondary"
            onClick={() => { setFilters(EMPTY); setError(''); search(EMPTY); }}
          >
            Clear
          </button>
        </div>
      </form>

      <div className="chips">
        {TYPES.map((t) => (
          <button
            key={t.value || 'all'}
            type="button"
            className={filters.vehicleType === t.value ? 'on' : ''}
            onClick={() => pickType(t.value)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="error">{error}</p>}
      {loading ? (
        <p>Loading cars...</p>
      ) : cars.length === 0 ? (
        <p>No cars found{days > 0 ? ' for those dates' : ''}. Try changing the filters or dates.</p>
      ) : (
        <>
          <h2>
            {cars.length} car{cars.length === 1 ? '' : 's'} available
            {days > 0 ? ` from ${fmtDay(applied.startDate)} to ${fmtDay(applied.endDate)}` : ''}
          </h2>
          <div className="grid">
            {cars.map((car) => <CarCard key={car._id} car={car} query={query} days={days} rating={ratings[car._id]} />)}
          </div>
        </>
      )}

      <section className="trust">
        <h2>Why renters and owners deal here</h2>
        <p className="muted">In a survey of 24 people, hiring through a broker put 2.3 people between the renter and the owner on average.</p>
        <div className="trust-grid">
          <div className="trust-item">
            <h3>Ask the owner directly</h3>
            <p>Send a request for your dates. The owner accepts or declines. Nobody sits in the middle taking a cut.</p>
          </div>
          <div className="trust-item">
            <h3>ID checked once, visible to both</h3>
            <p>Upload your national ID, driving licence and a live selfie. An admin reviews them and owners see your verified status.</p>
          </div>
          <div className="trust-item">
            <h3>The price you see is the price</h3>
            <p>The total is the daily price times the days, worked out by the system. No broker margin on top.</p>
          </div>
        </div>
      </section>
    </div>
  );
}