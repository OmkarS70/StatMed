const { io } = require('socket.io-client');

const PHARMACY_ID = '6b1ea9057eb022be405dde6f';
const socket = io('http://localhost:5000');

socket.on('connect', () => {
  console.log('Connected socket ID:', socket.id);
  socket.emit('register_pharmacy', PHARMACY_ID);
});

socket.on('incoming_ping', (payload) => {
  console.log('Received incoming_ping:', payload);
});

socket.on('ping_resolved', (payload) => {
  console.log('Received ping_resolved:', payload);
});

socket.on('ping_closed', (payload) => {
  console.log('Received ping_closed:', payload);
});