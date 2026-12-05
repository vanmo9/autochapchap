import { useEffect, useRef, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { MapContainer, TileLayer, Circle, Polyline, Marker, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { api } from '../api';

const NAIROBI = [-1.2921, 36.8219];
const fmt = (d) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short' });

const carIcon = (outside) =>
  L.divIcon({
    className: 'car-pin-wrap',
    html: `<div class="car-pin${outside ? ' out' : ''}"></div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13]
  });
const centreIcon = L.divIcon({
  className: 'car-pin-wrap',
  html: '<div class="centre-pin"></div>',
  iconSize: [14, 14],
  iconAnchor: [7, 7]
});

function Follow({ position, on }) {
  const map = useMap();
  const lat = position ? position[0] : null;
  const lng = position ? position[1] : null;
  useEffect(() => {
    if (on && lat != null) map.panTo([lat, lng], { animate: true });
  }, [lat, lng, on, map]);
  return null;
}

function PickCentre({ active, onPick }) {
  useMapEvents({
    click(e) {
      if (active) onPick([e.latlng.lat, e.latlng.lng]);
    }
  });
  return null;
}

export default function TrackCar() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [follow, setFollow] = useState(true);
  const [picking, setPicking] = useState(false);
  const [centre, setCentre] = useState(null);
  const [radius, setRadius] = useState('40');
  const [busy, setBusy] = useState(false);
  const initDone = useRef(false);

  async function load() {
    try {
      const d = await api(`/tracking/${id}`);
      setData(d);
      setError('');
      if (!initDone.current) {
        initDone.current = true;
        if (d.allowedArea) {
          setCentre([d.allowedArea.lat, d.allowedArea.lng]);
          setRadius(String(d.allowedArea.radiusKm));
        }
      }
    } catch (err) {
      setError(err.message);
    }
  }

  useEffect(() => {
    load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [id]);

  async function saveArea() {
    setError('');
    setNotice('');
    if (!centre) return setError('Click "Pick centre on map", then click the map, or use the Nairobi preset.');
    setBusy(true);
    try {
      await api(`/tracking/${id}/area`, {
        method: 'PUT',
        body: { lat: centre[0], lng: centre[1], radiusKm: Number(radius) }
      });
      setNotice('Allowed area saved.');
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function simulate(action) {
    setError('');
    setNotice('');
    try {
      await api(`/tracking/${id}/simulate`, { method: 'POST', body: { action } });
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  if (!data) {
    return <div className="container">{error ? <p className="error">{error}</p> : <p>Loading...</p>}</div>;
  }

  const pos = data.lastPosition ? [data.lastPosition.lat, data.lastPosition.lng] : null;
  const outside = data.status.outside;

  return (
    <div className="container">
      <Link to="/host" className="back-link">&larr; Back to dashboard</Link>
      <h1>Track {data.car.make} {data.car.model} ({data.car.year})</h1>
      {error && <p className="error">{error}</p>}
      {notice && <p className="notice">{notice}</p>}

      <div className="track-layout">
        <div className={`track-map-wrap${picking ? ' picking' : ''}`}>
          <MapContainer center={pos || centre || NAIROBI} zoom={10} className="track-map" scrollWheelZoom>
            <TileLayer
              attribution="&copy; OpenStreetMap contributors"
              url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            {centre && Number(radius) > 0 && (
              <Circle
                center={centre}
                radius={Number(radius) * 1000}
                pathOptions={{ color: outside ? '#B42318' : '#0B6E4F', weight: 2, fillOpacity: 0.08 }}
              />
            )}
            {centre && <Marker position={centre} icon={centreIcon} />}
            {data.trail.length > 1 && (
              <Polyline positions={data.trail} pathOptions={{ color: '#0B6E4F', weight: 3, opacity: 0.7 }} />
            )}
            {pos && <Marker position={pos} icon={carIcon(outside)} />}
            <Follow position={pos} on={follow && !picking} />
            <PickCentre active={picking} onPick={(c) => { setCentre(c); setPicking(false); }} />
          </MapContainer>
        </div>

        <div className="track-panel">
          <div className="card">
            {!pos ? (
              <span className="pill pill-idle">No position yet</span>
            ) : outside ? (
              <span className="pill pill-out">Outside allowed area</span>
            ) : data.status.hasArea ? (
              <span className="pill pill-ok">Inside allowed area</span>
            ) : (
              <span className="pill pill-idle">No allowed area set</span>
            )}
            {pos && data.status.distanceKm != null && (
              <p style={{ margin: '10px 0 0' }}>
                <strong>{data.status.distanceKm} km</strong> from the centre (limit {data.allowedArea.radiusKm} km)
              </p>
            )}
            {pos && (
              <p className="muted" style={{ margin: '6px 0 0' }}>
                Speed {data.lastPosition.speedKph} km/h. Updated {new Date(data.lastPosition.at).toLocaleTimeString('en-GB')}.
              </p>
            )}
            <label className="check">
              <input type="checkbox" checked={follow} onChange={(e) => setFollow(e.target.checked)} />
              Follow the car on the map
            </label>
          </div>

          <div className="card">
            <h3>Rental</h3>
            {data.rental ? (
              <p style={{ margin: 0 }}>
                Rented now by <strong>{data.rental.renter}</strong>
                <br />
                <span className="muted">{fmt(data.rental.startDate)} to {fmt(data.rental.endDate)}</span>
              </p>
            ) : (
              <p className="muted" style={{ margin: 0 }}>Not rented right now.</p>
            )}
          </div>

          <div className="card">
            <h3>Allowed area</h3>
            <label>Radius (km)</label>
            <input type="number" min="1" max="2000" value={radius} onChange={(e) => setRadius(e.target.value)} />
            <div className="actions" style={{ marginTop: 12 }}>
              <button type="button" className={picking ? '' : 'secondary'} onClick={() => setPicking(!picking)}>
                {picking ? 'Click the map...' : 'Pick centre on map'}
              </button>
              <button type="button" className="secondary" onClick={() => { setCentre(NAIROBI); setRadius('40'); }}>
                Nairobi, 40 km
              </button>
            </div>
            <button type="button" onClick={saveArea} disabled={busy} style={{ width: '100%', marginTop: 12 }}>
              Save allowed area
            </button>
          </div>

          <div className="card">
            <h3>Demo drive</h3>
            <p className="muted" style={{ marginTop: 0 }}>
              Real positions will come from a GPS tracker in the car. Until then, this drives the car out of Nairobi towards Naivasha.
            </p>
            {data.simulating ? (
              <button type="button" className="secondary" onClick={() => simulate('stop')}>Stop demo drive</button>
            ) : (
              <button type="button" onClick={() => simulate('start')}>Start demo drive</button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}