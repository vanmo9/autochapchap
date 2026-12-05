import { Link } from 'react-router-dom';
import { photoUrl } from '../api';

export default function CarCard({ car, query = '', days = 0, rating }) {
  const verified = car.hostId?.verificationStatus === 'verified';
  return (
    <Link to={`/cars/${car._id}${query}`} className="car-card">
      <div className="car-media">
        {car.photos?.length > 0 ? (
          <img src={photoUrl(car.photos[0])} alt={`${car.make} ${car.model}`} className="car-photo" />
        ) : (
          <div className="photo">No photo</div>
        )}
        {verified && <span className="badge">Verified host</span>}
      </div>
      <h3>{car.make} {car.model} ({car.year})</h3>
      <p className="muted">{car.location}</p>
      <p>
        <strong>KES {car.dailyPrice.toLocaleString()} / day</strong>
        {rating?.count > 0 && (
          <span className="muted"> · <span className="stars">★</span> {rating.avg} ({rating.count})</span>
        )}
      </p>
      {days > 0 && (
        <p className="muted">KES {(car.dailyPrice * days).toLocaleString()} for {days} day{days === 1 ? '' : 's'}</p>
      )}
      <p className="muted">{car.vehicleType} · {car.fuelType} · {car.seats} seats</p>
    </Link>
  );
}