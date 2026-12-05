require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Vehicle = require('../models/Vehicle');
const Booking = require('../models/Booking');
const VerificationDocument = require('../models/VerificationDocument');
const Payment = require('../models/Payment');
const Review = require('../models/Review');

const DEMO_PASSWORD = 'Demo12345';
const DOMAIN = '@demo.autochapchap.com';
const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (n) => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() + n * DAY);
};

const PHOTO_SRC = path.join(__dirname, 'seed-photos');
const UPLOAD_DIR = path.join(__dirname, '..', 'uploads', 'vehicles');
const UPLOAD_URL = '/uploads/vehicles';

// Copies the photos into the uploads folder and groups them by type (suv, sedan, ...)
function loadPhotos() {
  if (!fs.existsSync(PHOTO_SRC)) {
    console.error('Folder not found: server/scripts/seed-photos. Add your photos first.');
    process.exit(1);
  }
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  const groups = {};
  const files = fs.readdirSync(PHOTO_SRC).filter((f) => /\.(jpe?g|png|webp)$/i.test(f)).sort();
  for (const file of files) {
    const type = file.toLowerCase().match(/^[a-z]+/)[0];
    const dest = 'seed-' + file.toLowerCase().replace(/[^a-z0-9.]/g, '-');
    fs.copyFileSync(path.join(PHOTO_SRC, file), path.join(UPLOAD_DIR, dest));
    (groups[type] = groups[type] || []).push(`${UPLOAD_URL}/${dest}`);
  }
  if (files.length === 0) {
    console.error('No photos found in server/scripts/seed-photos.');
    process.exit(1);
  }
  return groups;
}

async function main() {
  const groups = loadPhotos();
  const allPhotos = Object.values(groups).flat();
  const photosFor = (type, i) => {
    const list = groups[type] && groups[type].length ? groups[type] : allPhotos;
    const first = list[i % list.length];
    const second = list[(i + 1) % list.length];
    return first === second ? [first] : [first, second];
  };

  await mongoose.connect(process.env.MONGO_URI);

  // remove earlier demo data only
  const old = await User.find({ email: new RegExp(DOMAIN.replace(/\./g, '\\.') + '$') }).select('_id');
  const oldIds = old.map((u) => u._id);
  await Review.deleteMany({ $or: [{ customerId: { $in: oldIds } }, { hostId: { $in: oldIds } }] });
  await Payment.deleteMany({ $or: [{ customerId: { $in: oldIds } }, { hostId: { $in: oldIds } }] });
  await Booking.deleteMany({ $or: [{ customerId: { $in: oldIds } }, { hostId: { $in: oldIds } }] });
  await Vehicle.deleteMany({ hostId: { $in: oldIds } });
  await VerificationDocument.deleteMany({ userId: { $in: oldIds } });
  await User.deleteMany({ _id: { $in: oldIds } });

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const make = (fullName, key, phone, role, verificationStatus) => ({
    fullName, email: key + DOMAIN, phone, passwordHash, role, verificationStatus
  });

  const [grace, samuel, david, faith, peter, aisha, mary, brian] = await User.insertMany([
    make('Grace Wanjiru', 'grace', '0711000001', 'host', 'verified'),
    make('Samuel Otieno', 'samuel', '0711000002', 'host', 'verified'),
    make('David Kiprop', 'david', '0711000003', 'host', 'pending'),
    make('Faith Achieng', 'faith', '0711000004', 'host', 'verified'),
    make('Peter Kamau', 'peter', '0711000005', 'host', 'verified'),
    make('Aisha Hassan', 'aisha', '0711000006', 'host', 'verified'),
    make('Mary Njeri', 'mary', '0722000001', 'customer', 'verified'),
    make('Brian Mutua', 'brian', '0722000002', 'customer', 'verified')
  ]);

  // host, make, model, year, type, fuel, seats, location, price per day, description
  const rows = [
    [grace, 'Toyota', 'Land Cruiser V8', 2017, 'suv', 'diesel', 7, 'Nairobi, Westlands', 12000, 'Powerful diesel V8, ideal for long trips and events.'],
    [grace, 'Mazda', 'CX-5', 2019, 'suv', 'petrol', 5, 'Nairobi, Karen', 6500, 'Comfortable and fuel efficient, low mileage.'],
    [grace, 'Toyota', 'Axio', 2016, 'sedan', 'petrol', 5, 'Nairobi, CBD', 3500, 'Reliable city car, easy to park.'],
    [grace, 'Honda', 'Vezel', 2018, 'suv', 'hybrid', 5, 'Nairobi, Parklands', 5500, 'Compact hybrid SUV with very low fuel use.'],
    [grace, 'Toyota', 'Prius', 2017, 'sedan', 'hybrid', 5, 'Nairobi, South B', 4500, 'Quiet hybrid, great for daily driving.'],

    [samuel, 'Subaru', 'Forester', 2017, 'suv', 'petrol', 5, 'Nairobi, Kilimani', 5500, 'All-wheel drive, great for upcountry roads.'],
    [samuel, 'Toyota', 'Harrier', 2018, 'suv', 'petrol', 5, 'Nairobi, Lavington', 7000, 'Premium interior, smooth ride.'],
    [samuel, 'Toyota', 'Hiace', 2015, 'van', 'diesel', 14, 'Mombasa, Nyali', 9000, '14-seater van for groups and tours.'],
    [samuel, 'Toyota', 'Hilux', 2018, 'pickup', 'diesel', 5, 'Nairobi, Embakasi', 8500, 'Double cab pickup, strong on rough roads.'],
    [samuel, 'Mercedes-Benz', 'C200', 2018, 'sedan', 'petrol', 5, 'Nairobi, Westlands', 8000, 'Executive sedan for weddings and business.'],
    [samuel, 'Toyota', 'Noah', 2016, 'van', 'petrol', 8, 'Mombasa, Bamburi', 5500, 'Roomy 8-seater for families.'],

    [david, 'Nissan', 'X-Trail', 2016, 'suv', 'petrol', 5, 'Nairobi, Kileleshwa', 6000, 'Spacious family SUV.'],
    [david, 'Toyota', 'Vitz', 2014, 'hatchback', 'petrol', 5, 'Nakuru, Milimani', 2500, 'Cheap and economical small car.'],
    [david, 'Mazda', 'Demio', 2015, 'hatchback', 'petrol', 5, 'Nairobi, South B', 3000, 'Small, nippy and easy on fuel.'],
    [david, 'Suzuki', 'Swift', 2017, 'hatchback', 'petrol', 5, 'Nakuru, Section 58', 2800, 'Lightweight and fun to drive.'],

    [faith, 'Toyota', 'Fortuner', 2018, 'suv', 'diesel', 7, 'Nairobi, Runda', 10500, 'Seven seats, diesel, comfortable on long drives.'],
    [faith, 'Toyota', 'Land Cruiser Prado', 2017, 'suv', 'diesel', 7, 'Nairobi, Kilimani', 11000, 'Classic Prado, ready for safari trips.'],
    [faith, 'Volkswagen', 'Polo', 2018, 'hatchback', 'petrol', 5, 'Kisumu, Milimani', 3200, 'Neat city hatchback with good boot space.'],
    [faith, 'Toyota', 'Corolla', 2017, 'sedan', 'petrol', 5, 'Kisumu, Milimani', 3800, 'Dependable sedan, fuel efficient.'],
    [faith, 'Isuzu', 'D-Max', 2019, 'pickup', 'diesel', 5, 'Kisumu, Tom Mboya', 7500, 'Tough double cab for work or travel.'],
    [faith, 'Honda', 'Fit', 2016, 'hatchback', 'petrol', 5, 'Mombasa, Nyali', 2800, 'Compact with surprisingly roomy interior.'],

    [peter, 'Mercedes-Benz', 'E250', 2017, 'sedan', 'petrol', 5, 'Nairobi, Kilimani', 11500, 'Luxury sedan for special occasions.'],
    [peter, 'Audi', 'Q5', 2018, 'suv', 'petrol', 5, 'Nairobi, Runda', 13000, 'Premium SUV with quattro all-wheel drive.'],
    [peter, 'Toyota', 'Premio', 2016, 'sedan', 'petrol', 5, 'Eldoret, Elgon View', 4000, 'Smooth and comfortable family sedan.'],
    [peter, 'Mitsubishi', 'Pajero', 2015, 'suv', 'diesel', 7, 'Eldoret, Elgon View', 8500, 'Rugged seven-seater for rough roads.'],
    [peter, 'Ford', 'Ranger', 2019, 'pickup', 'diesel', 5, 'Nakuru, Milimani', 9000, 'Modern pickup with a spacious cabin.'],
    [peter, 'Nissan', 'Note', 2017, 'hatchback', 'petrol', 5, 'Nairobi, Ngong Road', 2700, 'Great value small car for town driving.'],

    [aisha, 'Toyota', 'Alphard', 2016, 'van', 'petrol', 7, 'Mombasa, Nyali', 12000, 'Luxury people carrier for airport transfers.'],
    [aisha, 'Hyundai', 'Tucson', 2018, 'suv', 'petrol', 5, 'Mombasa, Nyali', 6500, 'Stylish SUV with a comfortable ride.'],
    [aisha, 'Toyota', 'Camry', 2017, 'sedan', 'hybrid', 5, 'Mombasa, Tudor', 6000, 'Spacious hybrid sedan.'],
    [aisha, 'Toyota', 'RAV4', 2017, 'suv', 'petrol', 5, 'Naivasha, Town', 6200, 'Handy for weekend trips to the lake.'],
    [aisha, 'Nissan', 'Navara', 2018, 'pickup', 'diesel', 5, 'Naivasha, Town', 8000, 'Double cab with a big load bed.'],
    [aisha, 'Mazda', 'Axela', 2016, 'sedan', 'petrol', 5, 'Nairobi, Syokimau', 3600, 'Sporty sedan, close to the airport.'],
    [aisha, 'Nissan', 'Leaf', 2018, 'hatchback', 'electric', 5, 'Nairobi, Karen', 4800, 'Fully electric, silent and cheap to run.']
  ];

  const cars = await Vehicle.insertMany(
    rows.map(([host, mk, model, year, vehicleType, fuelType, seats, location, dailyPrice, description], i) => ({
      hostId: host._id, make: mk, model, year, vehicleType, fuelType, seats, location, dailyPrice, description,
      photos: photosFor(vehicleType, i)
    }))
  );

  const byModel = (m) => cars.find((c) => c.model === m);
  const booking = (customer, vehicle, from, to, status) => {
    const days = Math.round((daysFromNow(to) - daysFromNow(from)) / DAY);
    return {
      customerId: customer._id, vehicleId: vehicle._id, hostId: vehicle.hostId,
      startDate: daysFromNow(from), endDate: daysFromNow(to),
      days, totalPrice: days * vehicle.dailyPrice, status
    };
  };

  await Booking.insertMany([
    booking(brian, byModel('Forester'), 10, 13, 'confirmed'),
    booking(mary, byModel('CX-5'), 5, 7, 'requested'),
    booking(mary, byModel('Axio'), 20, 22, 'declined'),
    booking(mary, byModel('Harrier'), -10, -7, 'completed')
  ]);

  // reviews for past trips (a few cars have none yet)
  const feedback = [
    [5, 'Clean car and a smooth handover. Would hire again.'],
    [5, 'Good value and the owner replied fast.'],
    [4, 'Car was as described. Pick-up was easy.'],
    [4, 'Comfortable ride, a little dusty inside but fine.'],
    [5, 'Great for our weekend trip.'],
    [3, 'Okay overall. Handover was 30 minutes late.'],
    [5, 'Very reliable and fuel efficient.'],
    [4, 'Owner was helpful and flexible with timing.']
  ];
  const pastTrips = [];
  cars.forEach((c, i) => {
    if (i % 5 === 4) return;
    pastTrips.push(booking(i % 2 ? brian : mary, c, -30 - i, -27 - i, 'completed'));
    if (i % 3 === 0) pastTrips.push(booking(i % 2 ? mary : brian, c, -60 - i, -57 - i, 'completed'));
  });
  const doneTrips = await Booking.insertMany(pastTrips);
  await Review.insertMany(doneTrips.map((b, k) => ({
    bookingId: b._id, vehicleId: b.vehicleId, hostId: b.hostId, customerId: b.customerId,
    rating: feedback[k % feedback.length][0], comment: feedback[k % feedback.length][1]
  })));

  console.log(`Demo data ready: ${cars.length} cars with photos.`);
  console.log(`Demo accounts (password ${DEMO_PASSWORD}):`);
  console.log('  Hosts:     grace / samuel / david / faith / peter / aisha' + DOMAIN);
  console.log('  Customers: mary / brian' + DOMAIN);
  await mongoose.disconnect();
}

main().catch((err) => { console.error(err.message); process.exit(1); });