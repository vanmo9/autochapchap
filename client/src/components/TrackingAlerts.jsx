import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';

export default function TrackingAlerts() {
  const [alerts, setAlerts] = useState([]);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const a = await api('/tracking/alerts');
        if (alive) setAlerts(a);
      } catch {
        /* ignore: the dashboard still works without alerts */
      }
    }
    load();
    const timer = setInterval(load, 5000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  if (alerts.length === 0) return null;

  return (
    <div className="alert-stack">
      {alerts.map((a) => (
        <div key={a.vehicleId} className="alert-card">
          <div>
            <strong>{a.name} is outside its allowed area</strong>
            <p className="muted" style={{ margin: '2px 0 0' }}>
              {a.distanceKm} km from the centre (limit {a.radiusKm} km).{' '}
              {a.rented ? `Rented by ${a.renter}.` : 'Not rented right now.'}
            </p>
          </div>
          <Link to={`/host/cars/${a.vehicleId}/track`}><button className="small">View on map</button></Link>
        </div>
      ))}
    </div>
  );
}