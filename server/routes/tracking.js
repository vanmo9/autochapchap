const express = require('express');
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const Booking = require('../models/Booking');
const Position = require('../models/Position');
const { protect, allowRoles } = require('../middleware/auth');

const router = express.Router();

const NAIROBI = { lat: -1.2921, lng: 36.8219 };
const DEMO_DESTINATION = { lat: -0.7172, lng: 36.431 }; // Naivasha
const DEMO_STEPS = 50;
const DEMO_EVERY_MS = 1500;
const GONE = ['removed', 'deleted'];
const sims = new Map();

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => res.status(500).json({ message: 'Server error', error: e.message }));

const toRad = (d) => (d * Math.PI) / 180;
function distanceKm(a, b) {
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const hasPos = (car) => car.lastPosition && car.lastPosition.lat != null && car.lastPosition.lng != null;
const hasArea = (car) =>
  car.allowedArea && car.allowedArea.lat != null && car.allowedArea.lng != null && car.allowedArea.radiusKm != null;

function areaStatus(car) {
  if (!hasPos(car) || !hasArea(car)) return { hasArea: !!hasArea(car), distanceKm: null, outside: false };
  const d = distanceKm(car.lastPosition, car.allowedArea);
  return { hasArea: true, distanceKm: Math.round(d * 10) / 10, outside: d > car.allowedArea.radiusKm };
}

async function record(vehicleId, lat, lng, speedKph) {
  const at = new Date();
  await Position.create({ vehicleId, lat, lng, speedKph, at });
  await Vehicle.updateOne({ _id: vehicleId }, { lastPosition: { lat, lng, speedKph, at } });
}

async function activeRental(vehicleId) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return Booking.findOne({
    vehicleId,
    status: 'confirmed',
    startDate: { $lte: new Date() },
    endDate: { $gte: startOfToday }
  }).populate('customerId', 'fullName');
}

// Finds a car the person may track (a host: their own; an admin: any)
async function findCar(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    res.status(400).json({ message: 'Invalid car id' });
    return null;
  }
  const filter = { _id: req.params.id, listingStatus: { $nin: GONE } };
  if (req.user.role !== 'admin') filter.hostId = req.user.id;
  const car = await Vehicle.findOne(filter);
  if (!car) {
    res.status(404).json({ message: 'Car not found' });
    return null;
  }
  return car;
}

// Cars that are outside their allowed area right now
router.get('/alerts', protect, allowRoles('host', 'admin'), wrap(async (req, res) => {
  const filter = {
    listingStatus: { $nin: GONE },
    'allowedArea.radiusKm': { $ne: null },
    'lastPosition.lat': { $ne: null }
  };
  if (req.user.role !== 'admin') filter.hostId = req.user.id;
  const cars = await Vehicle.find(filter);
  const alerts = [];
  for (const car of cars) {
    const s = areaStatus(car);
    if (!s.outside) continue;
    const rental = await activeRental(car._id);
    alerts.push({
      vehicleId: car._id,
      name: `${car.make} ${car.model}`,
      distanceKm: s.distanceKm,
      radiusKm: car.allowedArea.radiusKm,
      rented: !!rental,
      renter: rental?.customerId?.fullName || null
    });
  }
  res.json(alerts);
}));

// Live view of one car
router.get('/:id', protect, allowRoles('host', 'admin'), wrap(async (req, res) => {
  const car = await findCar(req, res);
  if (!car) return;
  const [trail, rental] = await Promise.all([
    Position.find({ vehicleId: car._id }).sort({ at: -1 }).limit(150).lean(),
    activeRental(car._id)
  ]);
  res.json({
    car: { id: car._id, make: car.make, model: car.model, year: car.year, location: car.location },
    lastPosition: hasPos(car)
      ? { lat: car.lastPosition.lat, lng: car.lastPosition.lng, speedKph: car.lastPosition.speedKph, at: car.lastPosition.at }
      : null,
    allowedArea: hasArea(car)
      ? { lat: car.allowedArea.lat, lng: car.allowedArea.lng, radiusKm: car.allowedArea.radiusKm }
      : null,
    status: areaStatus(car),
    trail: trail.reverse().map((p) => [p.lat, p.lng]),
    rental: rental
      ? { renter: rental.customerId?.fullName || 'Customer', startDate: rental.startDate, endDate: rental.endDate }
      : null,
    simulating: sims.has(String(car._id))
  });
}));

// Host sets the allowed area for a car
router.put('/:id/area', protect, allowRoles('host', 'admin'), wrap(async (req, res) => {
  const car = await findCar(req, res);
  if (!car) return;
  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  const radiusKm = Number(req.body.radiusKm);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180)
    return res.status(400).json({ message: 'Pick a centre on the map' });
  if (!Number.isFinite(radiusKm) || radiusKm < 1 || radiusKm > 2000)
    return res.status(400).json({ message: 'Radius must be between 1 and 2000 km' });
  await Vehicle.updateOne({ _id: car._id }, { allowedArea: { lat, lng, radiusKm } });
  res.json({ message: 'Allowed area saved' });
}));

// Demo drive: moves the car from the middle of its allowed area out towards Naivasha
router.post('/:id/simulate', protect, allowRoles('host', 'admin'), wrap(async (req, res) => {
  if (process.env.NODE_ENV === 'production')
    return res.status(403).json({ message: 'The demo drive is turned off on the live site' });
  const car = await findCar(req, res);
  if (!car) return;
  const id = String(car._id);

  if (req.body.action === 'stop') {
    if (sims.has(id)) {
      clearInterval(sims.get(id));
      sims.delete(id);
    }
    return res.json({ simulating: false });
  }

  if (sims.has(id)) return res.json({ simulating: true });

  const from = hasArea(car) ? { lat: car.allowedArea.lat, lng: car.allowedArea.lng } : NAIROBI;
  await Position.deleteMany({ vehicleId: car._id });
  await record(car._id, from.lat, from.lng, 0);

  let step = 0;
  const timer = setInterval(async () => {
    step += 1;
    const t = step / DEMO_STEPS;
    const jitter = () => (Math.random() - 0.5) * 0.002;
    const lat = from.lat + (DEMO_DESTINATION.lat - from.lat) * t + jitter();
    const lng = from.lng + (DEMO_DESTINATION.lng - from.lng) * t + jitter();
    try {
      await record(car._id, lat, lng, Math.round(55 + Math.random() * 35));
    } catch (e) {
      console.error('Demo drive error:', e.message);
    }
    if (step >= DEMO_STEPS) {
      clearInterval(timer);
      sims.delete(id);
    }
  }, DEMO_EVERY_MS);
  sims.set(id, timer);
  res.json({ simulating: true });
}));

// For a real GPS tracker: it sends its position with a secret key (TRACKER_KEY in .env)
router.post('/:id/position', wrap(async (req, res) => {
  const key = process.env.TRACKER_KEY;
  if (!key || req.get('x-tracker-key') !== key)
    return res.status(401).json({ message: 'Invalid tracker key' });
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const lat = Number(req.body.lat);
  const lng = Number(req.body.lng);
  const speedKph = Number(req.body.speedKph) || 0;
  if (!Number.isFinite(lat) || !Number.isFinite(lng))
    return res.status(400).json({ message: 'lat and lng are required' });
  const car = await Vehicle.findById(req.params.id).select('_id');
  if (!car) return res.status(404).json({ message: 'Car not found' });
  await record(car._id, lat, lng, speedKph);
  res.status(201).json({ ok: true });
}));

module.exports = router;