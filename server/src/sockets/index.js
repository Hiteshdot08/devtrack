const { Server } = require('socket.io');
const { prisma } = require('../config/db');
const { verifyAccessToken } = require('../utils/jwt');

let io;

function initSocket(server) {
  io = new Server(server, { cors: { origin: process.env.CLIENT_ORIGIN } });

  io.use((socket, next) => {
    try {
      socket.userId = verifyAccessToken(socket.handshake.auth.token).sub;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.on('join_workspace', async (workspaceId) => {
      try {
        const member = await prisma.workspaceMember.findFirst({
          where: { workspaceId: String(workspaceId), userId: socket.userId },
        });
        if (member) socket.join(`workspace:${workspaceId}`);
      } catch (err) {
        console.error('join_workspace failed:', err.message);
      }
    });
  });
}

// Runs after the response is sent, so the database change is already committed
function broadcastChanges(req, res, next) {
  const { workspaceId } = req.params;
  res.on('finish', () => {
    if (['POST', 'PATCH', 'DELETE'].includes(req.method) && res.statusCode < 300) {
      io?.to(`workspace:${workspaceId}`).emit('board_changed');
    }
  });
  next();
}

function emitToUser(userId, event, payload) {
  io?.to(`user:${userId}`).emit(event, payload);
}

module.exports = { initSocket, broadcastChanges, emitToUser };
