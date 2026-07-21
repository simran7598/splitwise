const swaggerJsdoc = require('swagger-jsdoc');

const options = {
  definition: {
    openapi: '3.0.0',
    info: {
      title: 'SplitWise++ Enterprise API',
      version: '1.0.0',
      description:
        'AI-Powered Expense Sharing & Smart Group Wallet Platform - REST API documentation. ' +
        'This document currently covers the Authentication module; further modules (Groups, Expenses, ' +
        'Wallet, Payments, Analytics, Admin) are documented as they are built.',
      contact: { name: 'SplitWise++ Enterprise Team' },
    },
    servers: [
      { url: '/api/v1', description: 'Base API path' },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
        },
      },
    },
  },
  apis: ['./routes/*.js'],
};

const swaggerSpec = swaggerJsdoc(options);

module.exports = swaggerSpec;
