const mongoose = require('mongoose');
const Ping = require('../models/Ping');
const Pharmacy = require('../models/Pharmacy');

const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const parseCoordinates = (coordinates) => {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) return null;
  const lng = Number(coordinates[0]);
  const lat = Number(coordinates[1]);
  if (!Number.isFinite(lng) || !Number.isFinite(lat)) return null;
  if (lng < -180 || lng > 180 || lat < -90 || lat > 90) return null;
  return [lng, lat];
};

exports.createPing = async (req, res) => {
  try {
    const { medicineName, coordinates, patientSocketId } = req.body;

    if (!medicineName || typeof medicineName !== 'string' || !medicineName.trim()) {
      return res.status(400).json({
        success: false,
        message: 'medicineName is required.'
      });
    }

    if (!patientSocketId || typeof patientSocketId !== 'string' || !patientSocketId.trim()) {
      return res.status(400).json({
        success: false,
        message: 'patientSocketId is required.'
      });
    }

    const parsedCoords = parseCoordinates(coordinates);
    if (!parsedCoords) {
      return res.status(400).json({
        success: false,
        message: 'coordinates must be a valid [longitude, latitude] pair.'
      });
    }

    const [lng, lat] = parsedCoords;

    // Step 1: Save the incoming request as 'pending'
    const newPing = await Ping.create({
      medicineName: medicineName.trim(),
      patientLocation: {
        type: 'Point',
        coordinates: [lng, lat]
      },
      patientSocketId: patientSocketId.trim()
    });

    // Step 2: GeoSpatial Query ($near) within strict 500m radius
    const nearbyPharmacies = await Pharmacy.find({
      location: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [lng, lat]
          },
          $maxDistance: 500
        }
      }
    });

    // Step 3: Real-time broadcast to rooms
    let pingedCount = 0;
    for (const pharmacy of nearbyPharmacies) {
      req.io?.to(`pharmacy_${pharmacy._id}`).emit('incoming_ping', {
        pingId: newPing._id,
        medicineName: newPing.medicineName,
        timestamp: newPing.createdAt
      });
      pingedCount++;
    }

    return res.status(201).json({
      success: true,
      message: `StatMed Ping broadcasted to ${pingedCount} nearby pharmacies.`,
      pingId: newPing._id,
      pingedCount
    });
  } catch (error) {
    console.error('Error creating StatMed ping:', error);
    return res.status(500).json({ success: false, message: 'Server Error' });
  }
};

exports.claimPing = async (req, res) => {
  try {
    const { pingId } = req.params;
    const { pharmacyId } = req.body;

    if (!isValidObjectId(pingId)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid pingId format.'
      });
    }

    if (!pharmacyId || !isValidObjectId(pharmacyId)) {
      return res.status(400).json({
        success: false,
        message: 'Valid pharmacyId is required to claim a ping.'
      });
    }

    // Atomic lock: updates ONLY if the ping is still 'pending'
    const claimedPing = await Ping.findOneAndUpdate(
      { _id: pingId, status: 'pending' },
      {
        $set: {
          status: 'claimed',
          claimedBy: pharmacyId
        }
      },
      { new: true }
    ).populate('claimedBy', 'name address location');

    if (!claimedPing) {
      const existingPing = await Ping.findById(pingId);
      if (!existingPing) {
        return res.status(404).json({
          success: false,
          message: 'Ping not found.'
        });
      }

      return res.status(409).json({
        success: false,
        message: 'Too late — another pharmacy already claimed this ping.'
      });
    }

    if (claimedPing.patientSocketId) {
      req.io?.to(claimedPing.patientSocketId).emit('ping_resolved', {
        pingId: claimedPing._id,
        medicineName: claimedPing.medicineName,
        pharmacy: claimedPing.claimedBy
      });
    }

    req.io?.emit('ping_closed', {
      pingId: claimedPing._id,
      claimedByPharmacyId: pharmacyId
    });

    return res.status(200).json({
      success: true,
      message: 'Ping claimed successfully!',
      ping: claimedPing
    });
  } catch (error) {
    console.error('Error claiming StatMed ping:', error);
    return res.status(500).json({
      success: false,
      message: 'Server Error'
    });
  }
};