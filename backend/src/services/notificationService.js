const store = require('../models/store');
const { generateId } = require('../utils/helpers');

/**
 * Notification Service - Console-based notifications
 * 
 * PostgreSQL Migration:
 * - Store notifications in the database
 * - Add read/unread status tracking
 * 
 * Production Migration:
 * - Integrate with email (Nodemailer/SendGrid)
 * - Integrate with SMS (Twilio)
 * - Use WebSocket (Socket.IO) for real-time updates
 * - Use Bull queue for async processing
 */
class NotificationService {
  /**
   * Send a notification
   * 
   * PostgreSQL: INSERT INTO notifications (user_id, type, message, ...) VALUES (...);
   * Production: Push to Bull queue → Worker sends email/SMS/WebSocket
   */
  notify(userId, type, data = {}) {
    const user = store.findById('users', userId);
    const userName = user ? `${user.firstName} ${user.lastName}` : 'Unknown';

    const notification = store.add('notifications', {
      id: generateId(),
      userId,
      type,
      data,
      read: false,
      sentAt: new Date().toISOString(),
    });

    // ─── CONSOLE NOTIFICATION (Mock) ──────────────
    const messages = {
      'BOOKING_CONFIRMED': () =>
        `📋 BOOKING CONFIRMED for ${userName}\n` +
        `   📅 Date: ${data.date}\n` +
        `   ⏰ Time: ${data.time}\n` +
        `   👨‍⚕️ Doctor: ${data.doctor}\n` +
        `   🆔 Booking ID: ${data.bookingId}`,

      'BOOKING_CANCELLED': () =>
        `❌ BOOKING CANCELLED for ${userName}\n` +
        `   📅 Date: ${data.date}\n` +
        `   ⏰ Time: ${data.time}\n` +
        `   🆔 Booking ID: ${data.bookingId}`,

      'WAITLIST_JOINED': () =>
        `📝 WAITLIST JOINED - ${userName}\n` +
        `   📊 Position: #${data.position}\n` +
        `   📅 Slot: ${data.slotDate} ${data.slotTime}\n` +
        `   👨‍⚕️ Doctor: ${data.doctor}`,

      'WAITLIST_PROMOTED': () =>
        `🎉 WAITLIST PROMOTION - ${userName}\n` +
        `   📅 Slot: ${data.slotDate} ${data.slotTime}\n` +
        `   ⏳ Confirm before: ${data.expiresAt}\n` +
        `   💬 ${data.message}`,

      'WAITLIST_EXPIRED': () =>
        `⏰ WAITLIST EXPIRED - ${userName}\n` +
        `   💬 ${data.message}`,

      'DOCTOR_UNAVAILABLE': () =>
        `⚠️ DOCTOR UNAVAILABLE - Notice for ${userName}\n` +
        `   👨‍⚕️ Doctor: ${data.doctorName}\n` +
        `   📅 Date: ${data.date}\n` +
        `   💬 ${data.message}`,

      'BOOKING_MIGRATED': () =>
        `🔄 BOOKING MIGRATED - ${userName}\n` +
        `   👨‍⚕️ New Doctor: ${data.newDoctor}\n` +
        `   📅 Date: ${data.date}\n` +
        `   ⏰ Time: ${data.time}`,

      'TOMORROW_SUGGESTION': () =>
        `💡 SLOT SUGGESTION for ${userName}\n` +
        `   📅 Tomorrow's available slots:\n` +
        `   ${data.slots || 'No slots available'}`,
    };

    const formatter = messages[type];
    if (formatter) {
      console.log('\n' + '═'.repeat(50));
      console.log('🔔 NOTIFICATION');
      console.log('═'.repeat(50));
      console.log(formatter());
      console.log('═'.repeat(50) + '\n');
    } else {
      console.log(`🔔 Notification [${type}] for ${userName}:`, data);
    }

    return notification;
  }

  /**
   * Get notifications for a user
   * PostgreSQL: SELECT * FROM notifications WHERE user_id = $1 ORDER BY sent_at DESC;
   */
  getUserNotifications(userId) {
    return store.findByField('notifications', 'userId', userId)
      .sort((a, b) => new Date(b.sentAt) - new Date(a.sentAt));
  }

  /**
   * Mark notification as read
   * PostgreSQL: UPDATE notifications SET read = true WHERE id = $1 AND user_id = $2;
   */
  markAsRead(notificationId, userId) {
    const notification = store.findById('notifications', notificationId);
    if (notification && notification.userId === userId) {
      store.updateById('notifications', notificationId, { read: true });
      return true;
    }
    return false;
  }
}

module.exports = new NotificationService();
