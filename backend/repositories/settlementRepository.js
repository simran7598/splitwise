const { Settlement } = require('../models/Settlement');

const POPULATE_USER_FIELDS = 'name email avatar';

class SettlementRepository {
  async create(data) {
    return Settlement.create(data);
  }

  async findAllForGroup(groupId) {
    return Settlement.find({ group: groupId })
      .sort('-settledAt')
      .populate('payer', POPULATE_USER_FIELDS)
      .populate('payee', POPULATE_USER_FIELDS)
      .populate('recordedBy', POPULATE_USER_FIELDS);
  }

  async findAllActiveForGroupRaw(groupId) {
    // Raw (unpopulated) - used internally for balance math where only ids/amounts matter
    return Settlement.find({ group: groupId });
  }

  async findById(id) {
    return Settlement.findById(id)
      .populate('payer', POPULATE_USER_FIELDS)
      .populate('payee', POPULATE_USER_FIELDS);
  }

  async deleteById(id) {
    return Settlement.findByIdAndDelete(id);
  }
}

module.exports = new SettlementRepository();
