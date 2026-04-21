/**
 * Queue Service - Simulated job queue using JavaScript
 * 
 * =====================================================
 * REDIS + BULL MIGRATION GUIDE:
 * =====================================================
 * 
 * 1. Install: npm install bull ioredis
 * 
 * 2. Replace this file with:
 *    const Queue = require('bull');
 *    const notificationQueue = new Queue('notifications', { redis: { host: '...', port: 6379 } });
 *    const waitlistQueue = new Queue('waitlist-expiration', { redis: { ... } });
 *    
 * 3. Add workers:
 *    notificationQueue.process(async (job) => { ... });
 *    waitlistQueue.process(async (job) => { ... });
 *
 * 4. Add jobs:
 *    notificationQueue.add(data, { delay: 0 });
 *    waitlistQueue.add(data, { delay: 7200000 }); // 2 hours
 * =====================================================
 */

class QueueService {
  constructor() {
    /** @type {Map<string, Array>} */
    this.queues = new Map();
    /** @type {Map<string, NodeJS.Timeout[]>} */
    this.timers = new Map();
    /** @type {Map<string, Function>} */
    this.processors = new Map();

    console.log('📦 In-memory queue service initialized');
  }

  /**
   * Register a job processor
   * Bull equivalent: queue.process(async (job) => { ... })
   */
  registerProcessor(queueName, processor) {
    this.processors.set(queueName, processor);
    console.log(`📦 Processor registered for queue: ${queueName}`);
  }

  /**
   * Add a job to the queue
   * Bull equivalent: queue.add(data, { delay })
   * 
   * @param {string} queueName - Name of the queue
   * @param {object} data - Job data
   * @param {number} delay - Delay in milliseconds (0 = immediate)
   */
  addJob(queueName, data, delay = 0) {
    const job = {
      id: `job_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
      queueName,
      data,
      status: 'pending',
      createdAt: new Date().toISOString(),
    };

    // Initialize queue if needed
    if (!this.queues.has(queueName)) {
      this.queues.set(queueName, []);
      this.timers.set(queueName, []);
    }

    this.queues.get(queueName).push(job);

    console.log(`📦 Job added to [${queueName}]: ${job.id} (delay: ${delay}ms)`);

    // Process with delay (simulates Bull delayed jobs)
    const timer = setTimeout(async () => {
      await this.processJob(queueName, job);
    }, delay);

    this.timers.get(queueName).push(timer);

    return job;
  }

  /**
   * Process a job
   * Bull equivalent: Internal processing by Bull worker
   */
  async processJob(queueName, job) {
    const processor = this.processors.get(queueName);
    if (!processor) {
      console.log(`⚠️ No processor for queue: ${queueName}`);
      job.status = 'failed';
      return;
    }

    try {
      job.status = 'processing';
      await processor(job);
      job.status = 'completed';
      console.log(`✅ Job completed [${queueName}]: ${job.id}`);
    } catch (error) {
      job.status = 'failed';
      job.error = error.message;
      console.error(`❌ Job failed [${queueName}]: ${job.id} - ${error.message}`);
    }
  }

  /**
   * Get queue stats
   * Bull equivalent: queue.getJobCounts()
   */
  getStats() {
    const stats = {};
    for (const [name, jobs] of this.queues) {
      stats[name] = {
        total: jobs.length,
        pending: jobs.filter(j => j.status === 'pending').length,
        processing: jobs.filter(j => j.status === 'processing').length,
        completed: jobs.filter(j => j.status === 'completed').length,
        failed: jobs.filter(j => j.status === 'failed').length,
      };
    }
    return stats;
  }

  /**
   * Clear all timers (for graceful shutdown)
   */
  shutdown() {
    for (const [, timers] of this.timers) {
      timers.forEach(timer => clearTimeout(timer));
    }
    console.log('📦 Queue service shut down');
  }
}

// Singleton
module.exports = new QueueService();
