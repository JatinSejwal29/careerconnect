const Notification = require('../models/Notification');

// Creates a notification. Never throws: a failed notification must not break the main action.
module.exports = async (user, title, message, extra = {}) => {
  try {
    await Notification.create({ user, title, message, ...extra });
  } catch (err) {
    console.error('Notification failed:', err.message);
  }
};
