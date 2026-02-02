const express = require('express');
const https = require('https');
const fs = require('fs');
const path = require('path');
const { Server } = require('socket.io');
const cors = require('cors');

const app = express();
app.use(cors());

// Load SSL certificates
const keyPath = path.join(__dirname, '../certs/key.pem');
const certPath = path.join(__dirname, '../certs/cert.pem');

let server;

if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  const options = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath)
  };
  server = https.createServer(options, app);
  console.log("Starting in HTTPS mode");
} else {
  console.warn("Certificates not found, falling back to HTTP.");
  const http = require('http');
  server = http.createServer(app);
}

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Map: socketId -> roomId
const socketToRoom = {};
// Map: roomId -> [socketId, socketId, ...]
const users = {};

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.on("join-room", (roomId) => {
    if (socketToRoom[socket.id]) return; // Already joined

    if (users[roomId]) {
      const length = users[roomId].length;
      if (length === 4) {
        socket.emit("room-full");
        return;
      }
      users[roomId].push(socket.id);
    } else {
      users[roomId] = [socket.id];
    }

    socketToRoom[socket.id] = roomId;
    const usersInThisRoom = users[roomId].filter(id => id !== socket.id);

    socket.emit("all-users", usersInThisRoom);
  });

  socket.on("sending-signal", (payload) => {
    console.log(`[Signal] ${socket.id} sending offer to ${payload.userToSignal}`);
    io.to(payload.userToSignal).emit('user-joined', { signal: payload.signal, callerID: payload.callerID });
  });

  socket.on("returning-signal", (payload) => {
    console.log(`[Signal] ${socket.id} sending answer to ${payload.callerID}`);
    io.to(payload.callerID).emit('receiving-returned-signal', { signal: payload.signal, id: socket.id });
  });

  socket.on("ice-candidate", (payload) => {
    console.log(`[ICE] ${socket.id} sending candidate to ${payload.target}`);
    io.to(payload.target).emit('ice-candidate', { candidate: payload.candidate, from: payload.from });
  });

  socket.on('disconnect', () => {
    const roomId = socketToRoom[socket.id];
    let room = users[roomId];
    if (room) {
      room = room.filter(id => id !== socket.id);
      users[roomId] = room;
      // Notify others to remove this peer
      room.forEach(socketId => {
        io.to(socketId).emit('user-left', socket.id);
      });
    }
    delete socketToRoom[socket.id];
    console.log('User disconnected:', socket.id);
  });

  // Keep legacy for compatibility checks if needed, but primarily relying on mesh above
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
