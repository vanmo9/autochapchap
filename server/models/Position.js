const mongoose = require('mongoose');

const schema = new mongoose.Schema({
  vehicleId: { type: mongoose.Schema.Types.ObjectId, ref: 'Vehicle', required: true },
  lat: { type: Number, required: true },
  lng: { type: Number, required: true },
  speedKph: { type: Number, default: 0 },
  // old positions are deleted automatically after 30 days
  at: { type: Date, default: Date.now, expires: '30d' }
});

schema.index({ vehicleId: 1, at: -1 });

module.exports = mongoose.model('Position', schema);