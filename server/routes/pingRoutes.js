const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const Ping = require('../models/Ping');
const { createPing, claimPing } = require('../controllers/pingController');

// POST /api/pings
router.post('/', createPing);

// POST /api/pings/:pingId/claim
router.post('/:pingId/claim', claimPing);

// GET /api/pings/:pingId
router.get('/:pingId', async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.pingId)) {
      return res.status(400).json({ success: false, message: 'Invalid pingId.' });
    }

    const ping = await Ping.findById(req.params.pingId).populate(
      'claimedBy',
      'name address location'
    );

    if (!ping) {
      return res.status(404).json({ success: false, message: 'Ping not found.' });
    }

    res.status(200).json({ success: true, ping });
  } catch (error) {
    console.error('Error fetching ping:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
});

module.exports = router;