const mongoose = require('mongoose');
require('dotenv').config();
const Pharmacy = require('./models/Pharmacy');

const samplePharmacies = [
  {
    name: 'StatMed Wellness Pharmacy',
    address: 'Phadke Road, Dombivli West',
    location: {
      type: 'Point',
      coordinates: [73.0869, 19.2183] // [longitude, latitude]
    }
  },
  {
    name: 'Apollo Care Medicals',
    address: 'Station Road, Dombivli West',
    location: {
      type: 'Point',
      coordinates: [73.0892, 19.2195]
    }
  },
  {
    name: 'Nitin Medical',
    address: 'Thakurwadi, Dombivli West',
    location: {
      type: 'Point',
      coordinates: [73.0750, 19.2188],
    }
  }
];

async function runSeed() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    await Pharmacy.deleteMany({});
    const inserted = await Pharmacy.insertMany(samplePharmacies);
    console.log('Seeded pharmacies:');
    inserted.forEach((p) => console.log(`  - ${p.name}: ${p._id}`));
  } catch (err) {
    console.error('Seed failed:', err);
  } finally {
    await mongoose.disconnect();
  }
}

runSeed();