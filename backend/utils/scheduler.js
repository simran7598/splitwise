const cron = require('node-cron');
const recurringBillService = require('../services/recurringBillService');
const logger = require('../utils/logger');

/**
 * Registers scheduled jobs. Called once from server.js after the DB connects.
 * Uses node-cron (in-process scheduling) rather than a separate worker/queue
 * service, which is an appropriate tradeoff for this app's scale - if this
 * were horizontally scaled across multiple server instances, this should
 * move to a distributed job queue (e.g. BullMQ) to avoid duplicate runs.
 */
const startScheduledJobs = () => {
  // Every day at 06:00 server time: generate expenses for any recurring bill
  // whose nextDueDate has arrived.
  cron.schedule('0 6 * * *', async () => {
    logger.info('Running scheduled recurring-bill generation...');
    try {
      await recurringBillService.runDueGeneration();
    } catch (err) {
      logger.error(`Scheduled recurring-bill generation failed: ${err.message}`);
    }
  });

  // Every day at 08:00 server time: send reminder emails for bills entering
  // their reminder window.
  cron.schedule('0 8 * * *', async () => {
    logger.info('Running scheduled recurring-bill reminders...');
    try {
      await recurringBillService.runDueReminders();
    } catch (err) {
      logger.error(`Scheduled recurring-bill reminders failed: ${err.message}`);
    }
  });

  logger.info('Recurring bill scheduler registered (generation @ 06:00, reminders @ 08:00 daily)');
};

module.exports = { startScheduledJobs };
