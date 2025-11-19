const { Server } = require('socket.io');

let io;

function initializeSocket(server) {
  io = new Server(server, {
    cors: {
      origin: process.env.CLIENT_URL || "http://localhost:3000",
      methods: ["GET", "POST"],
    },
  });

  io.on('connection', (socket) => {
    console.log('User connected:', socket.id);

    socket.on('join-room', (userId) => {
      socket.join(`user-${userId}`);
    });

    socket.on('new-match', (data) => {
      // Notify both users about the match
      io.to(`user-${data.userId1}`).emit('match', data);
      io.to(`user-${data.userId2}`).emit('match', data);
    });

    socket.on('disconnect', () => {
      console.log('User disconnected:', socket.id);
    });
  });

  return io;
}

module.exports = { initializeSocket, getIO: () => io };

