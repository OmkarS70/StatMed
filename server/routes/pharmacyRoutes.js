const express = require('express');
const router = express.Router();
const Pharmacy = require('../models/Pharmacy');

// GET /api/pharmacies
router.get('/', async (req, res) => {
  try {
    const pharmacies = await Pharmacy.find().select('name address location');
    res.status(200).json({ success: true, pharmacies });
  } catch (error) {
    console.error('Error fetching pharmacies:', error);
    res.status(500).json({ success: false, message: 'Server Error' });
  }
});

module.exports = router;