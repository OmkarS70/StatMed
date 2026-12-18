const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();

const pharmacyRoutes = require('./routes/pharmacyRoutes');
const pingRoutes = require('./routes/pingRoutes');

const app = express();
const server = http.createServer(app);

// Env-driven CORS (supports comma-separated origins)
const rawOrigins = process.env.ALLOWED_ORIGINS || 'http://localhost:5173,http://localhost:3000';
const allowedOrigins = rawOrigins
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
};

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST']
  }
});


const isValidObjectId = (id) => mongoose.Types.ObjectId.isValid(id);

const isValidCoordinates = (coords) =>
  Array.isArray(coords) &&
  coords.length === 2 &&
  Number.isFinite(Number(coords[0])) &&
  Number.isFinite(Number(coords[1])) &&
  Number(coords[0]) >= -180 &&
  Number(coords[0]) <= 180 &&
  Number(coords[1]) >= -90 &&
  Number(coords[1]) <= 90;


app.use(cors(corsOptions));
app.use(express.json({ limit: '100kb' }));

app.use((req, res, next) => {
  req.io = io;
  next();
});

// Routes
app.get('/health', (req, res) => res.status(200).send('MediPing Router Active'));
app.get('/', (req, res) => {
  res.status(200).json({ service: 'StatMed API', status: 'running' });
});
app.use('/api/pharmacies', pharmacyRoutes);
app.use('/api/pings', pingRoutes);

// Database & Socket.io listeners
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log('MongoDB Connected (GeoSpatial Ready)'))
  .catch((err) => console.error('MongoDB Connection Error:', err));

io.on('connection', (socket) => {
  console.log(`New client connected: ${socket.id}`);

  socket.on('register_pharmacy', (pharmacyId) => {
    socket.join(`pharmacy_${pharmacyId}`);
    console.log(`Pharmacy ${pharmacyId} joined their alert room`);
  });

  socket.on('register_patient', () => {
    socket.join(socket.id);
    console.log(`Patient ready to receive routing at ${socket.id}`);
  });

  socket.on('disconnect', () => {
    console.log(`Client disconnected: ${socket.id}`);
  });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`MediPing Server running on port ${PORT}`);
});