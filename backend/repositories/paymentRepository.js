const { Payment } = require('../models/Payment');

class PaymentRepository {
  async create(data) {
    return Payment.create(data);
  }

  async findById(id) {
    return Payment.findById(id);
  }

  async findByStripePaymentIntentId(id) {
    return Payment.findOne({ stripePaymentIntentId: id });
  }

  async findByRazorpayOrderId(id) {
    return Payment.findOne({ razorpayOrderId: id });
  }

  async updateById(id, update) {
    return Payment.findByIdAndUpdate(id, update, { new: true });
  }

  async findForGroup(groupId, { page = 1, limit = 20 } = {}) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      Payment.find({ group: groupId }).sort('-createdAt').skip(skip).limit(limit).populate('user', 'name email avatar'),
      Payment.countDocuments({ group: groupId }),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }
}

module.exports = new PaymentRepository();
