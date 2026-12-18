const mongoose = require('mongoose');

const pingSchema = new mongoose.Schema({
  medicineName: { 
    type: String, 
    required: true 
  },
  patientLocation: {
    type: {
      type: String,
      enum: ['Point'],
      required: true
    },
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    }
  },
  status: {
    type: String,
    enum: ['pending', 'claimed', 'expired'],
    default: 'pending'
  },
  claimedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Pharmacy',
    default: null
  },
  claimedAt: { 
    type: Date, 
    default: null 
  },
  // Allows the server to emit the "ping_resolved" event back to the exact patient
  patientSocketId: { 
    type: String, 
    required: true 
  }
}, { timestamps: true });

// Useful if you want to analyze heatmaps of where pings originate later
pingSchema.index({ patientLocation: '2dsphere' });

module.exports = mongoose.model('Ping', pingSchema);