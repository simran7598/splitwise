const express = require('express');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');
const swaggerUi = require('swagger-ui-express');

const { applySecurityMiddleware } = require('./middlewares/security');
const { apiLimiter } = require('./middlewares/rateLimiter');
const { errorHandler, notFoundHandler } = require('./middlewares/errorHandler');
const swaggerSpec = require('./swagger/swaggerConfig');
const apiRoutes = require('./routes/index');
const webhookRoutes = require('./routes/webhookRoutes');
const logger = require('./utils/logger');

const app = express();

// Security middleware (helmet, cors, mongo-sanitize, xss, hpp)
applySecurityMiddleware(app);

// Payment gateway webhooks MUST be mounted before express.json() - Stripe and
// Razorpay both verify a signature computed over the exact raw request bytes,
// which is impossible to reconstruct once a JSON body-parser has touched it.
app.use('/api/v1/webhooks', webhookRoutes);

// Body parsing
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Request logging
const morganStream = { write: (message) => logger.http?.(message.trim()) || logger.info(message.trim()) };
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev', { stream: morganStream }));

// Global rate limiting
app.use('/api', apiLimiter);

// API documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

// Root
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'SplitWise++ Enterprise API is running',
    docs: '/api-docs',
  });
});

// Versioned API routes
app.use('/api/v1', apiRoutes);

// 404 + centralized error handling (must be last)
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
