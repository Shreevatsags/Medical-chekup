const Queue = require('bull');
require('dotenv').config();

const redisConfig = {
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT, 10) || 6379,
  password: process.env.REDIS_PASSWORD || undefined,
};

// Queue factory
const createQueue = (name, options = {}) => {
  return new Queue(name, {
    redis: redisConfig,
    defaultJobOptions: {
      removeOnComplete: 100,
      removeOnFail: 50,
      attempts: 3,
      backoff: {
        type: 'exponential',
        delay: 2000,
      },
      ...options,
    },
  });
};

// Create queues
const notificationQueue = createQueue('notifications');
const slotMigrationQueue = createQueue('slot-migration');
const waitlistPromotionQueue = createQueue('waitlist-promotion');
const tomorrowSuggestionQueue = createQueue('tomorrow-suggestion', {
  delay: 0, // will be set per-job
});

module.exports = {
  createQueue,
  notificationQueue,
  slotMigrationQueue,
  waitlistPromotionQueue,
  tomorrowSuggestionQueue,
};
