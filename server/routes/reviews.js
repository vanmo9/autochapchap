const express = require('express');
const mongoose = require('mongoose');
const Booking = require('../models/Booking');
const Review = require('../models/Review');
const { protect, allowRoles } = require('../middleware/auth');

const router = express.Router();

const wrap = (fn) => (req, res) =>
  fn(req, res).catch((e) => res.status(500).json({ message: 'Server error', error: e.message }));

// "Mary Njeri" becomes "Mary N."
const shortName = (name = '') => {
  const parts = name.trim().split(/\s+/);
  if (parts.length > 1) return `${parts[0]} ${parts[parts.length - 1][0]}.`;
  return parts[0] || 'Renter';
};

// A customer rates a completed trip (once)
router.post('/', protect, allowRoles('customer'), wrap(async (req, res) => {
  const { bookingId } = req.body;
  const rating = Number(req.body.rating);
  const comment = String(req.body.comment || '').trim();

  if (!mongoose.isValidObjectId(bookingId))
    return res.status(400).json({ message: 'Invalid booking id' });
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    return res.status(400).json({ message: 'Choose a rating from 1 to 5 stars' });
  if (comment.length > 600)
    return res.status(400).json({ message: 'Comment must be 600 characters or fewer' });

  const booking = await Booking.findOne({ _id: bookingId, customerId: req.user.id });
  if (!booking) return res.status(404).json({ message: 'Booking not found' });
  if (booking.status !== 'completed')
    return res.status(409).json({ message: 'You can review a trip after the host marks it completed' });
  if (await Review.exists({ bookingId: booking._id }))
    return res.status(409).json({ message: 'You have already reviewed this trip' });

  try {
    const review = await Review.create({
      bookingId: booking._id,
      vehicleId: booking.vehicleId,
      hostId: booking.hostId,
      customerId: req.user.id,
      rating,
      comment
    });
    res.status(201).json(review);
  } catch (err) {
    if (err.code === 11000) return res.status(409).json({ message: 'You have already reviewed this trip' });
    throw err;
  }
}));

// Which of my trips have I already reviewed
router.get('/mine', protect, allowRoles('customer'), wrap(async (req, res) => {
  const mine = await Review.find({ customerId: req.user.id }).select('bookingId rating -_id');
  res.json(mine);
}));

// Average rating and count for many cars at once (used by the home page cards)
router.get('/summary', wrap(async (req, res) => {
  const ids = String(req.query.ids || '')
    .split(',')
    .filter((x) => mongoose.isValidObjectId(x))
    .slice(0, 100)
    .map((x) => new mongoose.Types.ObjectId(x));
  const rows = await Review.aggregate([
    { $match: { vehicleId: { $in: ids } } },
    { $group: { _id: '$vehicleId', avg: { $avg: '$rating' }, count: { $sum: 1 } } }
  ]);
  res.json(Object.fromEntries(
    rows.map((r) => [String(r._id), { avg: Math.round(r.avg * 10) / 10, count: r.count }])
  ));
}));

// Reviews for one car
router.get('/vehicle/:id', wrap(async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id))
    return res.status(400).json({ message: 'Invalid car id' });
  const vehicleId = new mongoose.Types.ObjectId(req.params.id);
  const [reviews, agg] = await Promise.all([
    Review.find({ vehicleId }).sort({ createdAt: -1 }).limit(50).populate('customerId', 'fullName').lean(),
    Review.aggregate([
      { $match: { vehicleId } },
      { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } }
    ])
  ]);
  res.json({
    summary: agg[0]
      ? { avg: Math.round(agg[0].avg * 10) / 10, count: agg[0].count }
      : { avg: 0, count: 0 },
    reviews: reviews.map((r) => ({
      id: r._id,
      rating: r.rating,
      comment: r.comment,
      name: shortName(r.customerId?.fullName),
      createdAt: r.createdAt
    }))
  });
}));

module.exports = router;