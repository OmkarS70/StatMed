const mongoose = require('mongoose');

const pharmacySchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true 
  },
  address: { 
    type: String, 
    required: true 
  },
  // GeoJSON format for MongoDB spatial queries
  location: {
    type: {
      type: String,
      enum: ['Point'],
      required: true
    },
    coordinates: {
      type: [Number], // MUST be [longitude, latitude]
      required: true
    }
  },
  // Tracks the active socket connection for real-time routing
  socketId: { 
    type: String, 
    default: null 
  }
}, { timestamps: true });

// This index allows $geoNear queries to function
pharmacySchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Pharmacy', pharmacySchema);