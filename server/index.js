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

// Verify certs exist, fall back to http if not (though plan requires https)
if (fs.existsSync(keyPath) && fs.existsSync(certPath)) {
  const options = {
    key: fs.readFileSync(keyPath),
    cert: fs.readFileSync(certPath)
  };
  server = https.createServer(options, app);
  console.log("Starting in HTTPS mode");
} else {
  console.warn("Certificates not found, falling back to HTTP. Some features (WebRTC on LAN) will not work.");
  const http = require('http');
  server = http.createServer(app);
}

const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  console.log('User connected:', socket.id);

  socket.emit('me', socket.id);

  socket.on('disconnect', () => {
    socket.broadcast.emit("callEnded");
    console.log('User disconnected:', socket.id);
  });

  // Explicit hangup event
  socket.on("endCall", (data) => {
    // Notify the other peer
    if (data && data.to) {
      io.to(data.to).emit("callEnded");
    }
  });

  socket.on("callUser", (data) => {
    io.to(data.userToCall).emit("callUser", { signal: data.signalData, from: data.from, name: data.name });
  });

  socket.on("answerCall", (data) => {
    io.to(data.to).emit("callAccepted", data.signal);
  });

  socket.on("ice-candidate", (data) => {
    io.to(data.to).emit("ice-candidate", data.candidate);
  })
});

const PORT = process.env.PORT || 3001;

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server is running on port ${PORT}`);
});
