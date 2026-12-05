const express = require('express');
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const User = require('../models/User');
const Booking = require('../models/Booking');
const { protect, allowRoles } = require('../middleware/auth');

const router = express.Router();
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const GONE = ['removed', 'deleted'];

// Host adds a car
router.post('/', protect, allowRoles('host'), async (req, res) => {
  try {
    const { make, model, year, vehicleType, fuelType, seats, location, dailyPrice, description, photos } = req.body;
    const vehicle = await Vehicle.create({
      hostId: req.user.id, make, model, year, vehicleType, fuelType,
      seats, location, dailyPrice, description, photos
    });
    res.status(201).json(vehicle);
  } catch (err) {
    res.status(400).json({ message: 'Could not create listing', error: err.message });
  }
});

// Host sees their own cars
router.get('/mine', protect, allowRoles('host'), async (req, res) => {
  const vehicles = await Vehicle.find({ hostId: req.user.id, listingStatus: { $nin: GONE } });
  res.json(vehicles);
});

// Anyone can search active cars (cars of suspended hosts are hidden).
// With startDate and endDate, cars already confirmed for those dates are left out.
router.get('/', async (req, res) => {
  const { vehicleType, fuelType, location, minPrice, maxPrice, startDate, endDate } = req.query;
  const suspendedHosts = await User.find({ accountStatus: 'suspended' }).distinct('_id');
  const filter = { listingStatus: 'active', hostId: { $nin: suspendedHosts } };
  if (vehicleType) filter.vehicleType = vehicleType;
  if (fuelType) filter.fuelType = fuelType;
  if (location) filter.location = new RegExp(escapeRegex(location), 'i');
  if (minPrice || maxPrice) {
    filter.dailyPrice = {};
    if (minPrice) filter.dailyPrice.$gte = Number(minPrice);
    if (maxPrice) filter.dailyPrice.$lte = Number(maxPrice);
  }
  if (startDate || endDate) {
    const s = new Date(startDate);
    const e = new Date(endDate);
    if (!startDate || !endDate || isNaN(s) || isNaN(e) || e <= s)
      return res.status(400).json({ message: 'Choose a valid pick-up date and a later return date' });
    const busy = await Booking.find({
      status: 'confirmed',
      startDate: { $lt: e },
      endDate: { $gt: s }
    }).distinct('vehicleId');
    filter._id = { $nin: busy };
  }
  const vehicles = await Vehicle.find(filter)
    .populate('hostId', 'fullName verificationStatus')
    .sort({ createdAt: -1 });
  res.json(vehicles);
});

// Dates when one car is already booked (no customer details)
router.get('/:id/availability', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const booked = await Booking.find({
    vehicleId: req.params.id,
    status: 'confirmed',
    endDate: { $gte: today }
  }).select('startDate endDate -_id').sort({ startDate: 1 });
  res.json(booked);
});

// One car's details
router.get('/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const vehicle = await Vehicle.findById(req.params.id).populate('hostId', 'fullName verificationStatus');
  if (!vehicle || GONE.includes(vehicle.listingStatus))
    return res.status(404).json({ message: 'Car not found' });
  res.json(vehicle);
});

// Host updates their own car (not one the Admin removed or the host deleted)
router.put('/:id', protect, allowRoles('host'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const vehicle = await Vehicle.findOne({
    _id: req.params.id,
    hostId: req.user.id,
    listingStatus: { $nin: GONE }
  });
  if (!vehicle) return res.status(404).json({ message: 'Car not found' });
  if (req.body.listingStatus !== undefined && !['active', 'paused'].includes(req.body.listingStatus))
    return res.status(400).json({ message: 'Listing status must be active or paused' });
  const allowed = ['dailyPrice', 'description', 'location', 'photos', 'listingStatus'];
  allowed.forEach((k) => { if (req.body[k] !== undefined) vehicle[k] = req.body[k]; });
  await vehicle.save();
  res.json(vehicle);
});

// Host deletes their own car (kept in the database so booking history stays intact)
router.delete('/:id', protect, allowRoles('host'), async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const vehicle = await Vehicle.findOne({
    _id: req.params.id,
    hostId: req.user.id,
    listingStatus: { $nin: GONE }
  });
  if (!vehicle) return res.status(404).json({ message: 'Car not found' });
  const open = await Booking.countDocuments({
    vehicleId: vehicle._id,
    status: { $in: ['requested', 'confirmed'] }
  });
  if (open > 0)
    return res.status(400).json({
      message: `This car has ${open} open booking${open === 1 ? '' : 's'}. Decline requests and finish or cancel trips first.`
    });
  await Vehicle.updateOne({ _id: vehicle._id }, { listingStatus: 'deleted' });
  res.json({ message: 'Car deleted' });
});

module.exports = router;