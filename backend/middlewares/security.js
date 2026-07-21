const helmet = require('helmet');
const cors = require('cors');
const mongoSanitize = require('express-mongo-sanitize');
const xss = require('xss-clean');
const hpp = require('hpp');

const corsOptions = {
  origin: process.env.CLIENT_URL || 'http://localhost:5173',
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

/**
 * Applies all security-hardening middleware to the Express app in one place.
 */
const applySecurityMiddleware = (app) => {
  app.use(helmet());
  app.use(cors(corsOptions));
  app.use(mongoSanitize()); // Prevents NoSQL injection ($gt, $ne, etc.)
  app.use(xss()); // Sanitizes user input from malicious HTML/JS
  app.use(hpp()); // Prevents HTTP parameter pollution
  app.disable('x-powered-by');
};

module.exports = { applySecurityMiddleware, corsOptions };
