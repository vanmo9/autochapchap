import { useEffect, useState } from 'react';
import { api } from '../api';
import CarCard from '../components/CarCard';

const EMPTY = { location: '', vehicleType: '', fuelType: '', maxPrice: '' };
const TYPES = [
  { value: '', label: 'All cars' },
  { value: 'sedan', label: 'Sedan' },
  { value: 'suv', label: 'SUV' },
  { value: 'hatchback', label: 'Hatchback' },
  { value: 'van', label: 'Van' },
  { value: 'pickup', label: 'Pickup' }
];

export default function Home() {
  const [filters, setFilters] = useState(EMPTY);
  const [cars, setCars] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function search(f) {
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    Object.entries(f).forEach(([key, value]) => { if (value) params.append(key, value); });
    try {
      setCars(await api(`/vehicles?${params.toString()}`));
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
            onClick={() => { setFilters(EMPTY); search(EMPTY); }}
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
        <p>No cars found. Try changing the filters.</p>
      ) : (
        <>
          <h2>{cars.length} car{cars.length === 1 ? '' : 's'} available</h2>
          <div className="grid">
            {cars.map((car) => <CarCard key={car._id} car={car} />)}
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
            <p>Upload your national ID and driving licence. An admin reviews them and owners see your verified status.</p>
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