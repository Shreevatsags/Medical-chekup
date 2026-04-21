require('dotenv').config();
const app = require('./app');
const seedData = require('./utils/seedData');
const queueService = require('./services/queueService');
const waitlistService = require('./services/waitlistService');

const PORT = process.env.PORT || 3000;

/**
 * Register queue processors (simulated Bull workers)
 * 
 * Bull Migration:
 *   const { waitlistPromotionQueue } = require('./config/bull');
 *   waitlistPromotionQueue.process(async (job) => { ... });
 */
queueService.registerProcessor('waitlist-expiration', async (job) => {
  console.log(`⏰ Processing waitlist expiration: ${job.data.waitlistId}`);
  await waitlistService.handleExpiredPromotion(job.data.waitlistId, job.data.slotId);
});

/**
 * Start Server
 */
const startServer = async () => {
  try {
    // Seed test data in development
    if (process.env.NODE_ENV !== 'production') {
      await seedData();
    }

    app.listen(PORT, () => {
      console.log('\n' + '═'.repeat(55));
      console.log('🏥 Patient-Doctor Smart Slot Booking System');
      console.log('═'.repeat(55));
      console.log(`🚀 Server running on  : http://localhost:${PORT}`);
      console.log(`📋 API Documentation  : http://localhost:${PORT}/`);
      console.log(`❤️  Health Check       : http://localhost:${PORT}/health`);
      console.log(`🗄️  Storage            : In-Memory (PostgreSQL-ready)`);
      console.log(`📦 Queue              : In-Memory (Redis/Bull-ready)`);
      console.log(`🌍 Environment        : ${process.env.NODE_ENV || 'development'}`);
      console.log('═'.repeat(55));
      console.log('\n📌 Test Credentials:');
      console.log('   Admin   → admin@hospital.com / Admin@123');
      console.log('   Doctor  → dr.smith@hospital.com / Doctor@123');
      console.log('   Patient → alice@gmail.com / Patient@123');
      console.log('═'.repeat(55) + '\n');
    });
  } catch (error) {
    console.error('❌ Server failed to start:', error.message);
    process.exit(1);
  }
};

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down gracefully...');
  queueService.shutdown();
  process.exit(0);
});

process.on('SIGINT', () => {
  console.log('\n👋 Shutting down...');
  queueService.shutdown();
  process.exit(0);
});

startServer();
