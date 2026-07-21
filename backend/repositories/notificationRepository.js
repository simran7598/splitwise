const { Notification } = require('../models/Notification');

class NotificationRepository {
  async create(data) {
    return Notification.create(data);
  }

  async createMany(dataArray) {
    if (dataArray.length === 0) return [];
    return Notification.insertMany(dataArray);
  }

  async findForUser(userId, { page = 1, limit = 20, unreadOnly = false } = {}) {
    const filter = { user: userId };
    if (unreadOnly) filter.isRead = false;

    const skip = (page - 1) * limit;
    const [items, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort('-createdAt')
        .skip(skip)
        .limit(limit)
        .populate('relatedGroup', 'name')
        .populate('relatedUser', 'name avatar'),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: userId, isRead: false }),
    ]);

    return { items, total, unreadCount, page: Number(page), limit: Number(limit) };
  }

  async findByIdForUser(id, userId) {
    return Notification.findOne({ _id: id, user: userId });
  }

  async markAsRead(id, userId) {
    return Notification.findOneAndUpdate(
      { _id: id, user: userId },
      { isRead: true, readAt: new Date() },
      { new: true }
    );
  }

  async markAllAsRead(userId) {
    return Notification.updateMany({ user: userId, isRead: false }, { isRead: true, readAt: new Date() });
  }

  async deleteById(id, userId) {
    return Notification.findOneAndDelete({ _id: id, user: userId });
  }

  async deleteAllForUser(userId) {
    return Notification.deleteMany({ user: userId });
  }
}

module.exports = new NotificationRepository();
