require('dotenv').config();
const app = require('./app');
const connectDB = require('./config/db');
const logger = require('./utils/logger');
const { startScheduledJobs } = require('./utils/scheduler');

const PORT = process.env.PORT || 5000;

let server;

const startServer = async () => {
  await connectDB();
  startScheduledJobs();

  server = app.listen(PORT, () => {
    logger.info(`SplitWise++ Enterprise API running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
    logger.info(`Swagger docs available at http://localhost:${PORT}/api-docs`);
  });
};

process.on('unhandledRejection', (err) => {
  logger.error(`UNHANDLED REJECTION: ${err.message}`);
  if (server) {
    server.close(() => process.exit(1));
  } else {
    process.exit(1);
  }
});

process.on('uncaughtException', (err) => {
  logger.error(`UNCAUGHT EXCEPTION: ${err.message}`);
  process.exit(1);
});

process.on('SIGTERM', () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  if (server) server.close(() => process.exit(0));
});

startServer();
