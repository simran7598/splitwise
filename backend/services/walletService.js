const walletRepository = require('../repositories/walletRepository');
const groupRepository = require('../repositories/groupRepository');
const ApiError = require('../utils/ApiError');

class WalletService {
  async _getGroupOrThrow(groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    return group;
  }

  async _getOrCreateWallet(groupId, currency) {
    let wallet = await walletRepository.findByGroup(groupId);
    if (!wallet) {
      wallet = await walletRepository.createForGroup(groupId, currency);
    }
    return wallet;
  }

  async getWallet(userId, groupId) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    return this._getOrCreateWallet(groupId, group.defaultCurrency);
  }

  async listTransactions(userId, groupId, pagination) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    return walletRepository.findTransactions(groupId, pagination);
  }

  /**
   * Records a manual (cash) contribution to the wallet - does not require a
   * payment gateway. Any group member can top up the pool this way.
   */
  async manualRecharge(userId, groupId, { amount, note }) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');

    await this._getOrCreateWallet(groupId, group.defaultCurrency);
    const wallet = await walletRepository.incrementBalance(groupId, amount);

    await walletRepository.logTransaction({
      group: groupId,
      type: 'recharge',
      amount,
      balanceAfter: wallet.balance,
      user: userId,
      note,
    });

    return wallet;
  }

  /**
   * Withdraws funds from the wallet (e.g. to pay a vendor for the group).
   * Restricted to group admins, and cannot overdraw the balance.
   */
  async withdraw(userId, groupId, { amount, note }) {
    const group = await this._getGroupOrThrow(groupId);
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can withdraw from the wallet');

    const wallet = await this._getOrCreateWallet(groupId, group.defaultCurrency);
    if (wallet.balance < amount) {
      throw ApiError.badRequest(`Insufficient wallet balance. Available: ${wallet.balance}`);
    }

    const updated = await walletRepository.decrementBalance(groupId, amount);
    if (!updated) {
      // Race condition guard: balance changed between the check and the update
      throw ApiError.badRequest('Insufficient wallet balance');
    }

    await walletRepository.logTransaction({
      group: groupId,
      type: 'withdrawal',
      amount,
      balanceAfter: updated.balance,
      user: userId,
      note,
    });

    return updated;
  }

  /**
   * Internal - called by paymentService once a gateway payment for a
   * wallet_recharge purpose has succeeded.
   */
  async creditFromPayment(groupId, userId, amount, paymentId) {
    await this._getOrCreateWallet(groupId);
    const wallet = await walletRepository.incrementBalance(groupId, amount);
    await walletRepository.logTransaction({
      group: groupId,
      type: 'recharge',
      amount,
      balanceAfter: wallet.balance,
      user: userId,
      paymentRef: paymentId,
      note: 'Online payment',
    });
    return wallet;
  }
}

module.exports = new WalletService();
