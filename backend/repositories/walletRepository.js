const Wallet = require('../models/Wallet');
const { WalletTransaction } = require('../models/WalletTransaction');

class WalletRepository {
  async findByGroup(groupId) {
    return Wallet.findOne({ group: groupId });
  }

  async createForGroup(groupId, currency = 'USD') {
    return Wallet.create({ group: groupId, balance: 0, currency });
  }

  async incrementBalance(groupId, amount) {
    return Wallet.findOneAndUpdate({ group: groupId }, { $inc: { balance: amount } }, { new: true });
  }

  async decrementBalance(groupId, amount) {
    return Wallet.findOneAndUpdate(
      { group: groupId, balance: { $gte: amount } },
      { $inc: { balance: -amount } },
      { new: true }
    );
  }

  async logTransaction(data) {
    return WalletTransaction.create(data);
  }

  async findTransactions(groupId, { page = 1, limit = 20 } = {}) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      WalletTransaction.find({ group: groupId })
        .sort('-createdAt')
        .skip(skip)
        .limit(limit)
        .populate('user', 'name email avatar'),
      WalletTransaction.countDocuments({ group: groupId }),
    ]);
    return { items, total, page: Number(page), limit: Number(limit) };
  }
}

module.exports = new WalletRepository();
