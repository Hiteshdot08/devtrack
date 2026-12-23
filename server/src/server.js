require('dotenv').config();
require('./config/env').checkEnv();

const http = require('http');
const app = require('./app');
const { initSocket } = require('./sockets');
const { prisma, connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();

  const server = http.createServer(app);
  initSocket(server);
  server.listen(PORT, () => {
    console.log(`DevTrack API listening on port ${PORT}`);
  });

  const shutdown = async () => {
    console.log('Shutting down...');
    server.close();
    await prisma.$disconnect();
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
});
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception:', err);
  process.exit(1);
});

start();
