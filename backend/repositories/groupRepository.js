const { Group } = require('../models/Group');
const Invitation = require('../models/Invitation');

class GroupRepository {
  async create(data) {
    return Group.create(data);
  }

  async findById(id, populate = true) {
    const query = Group.findById(id);
    if (populate) {
      query.populate('members.user', 'name email avatar').populate('createdBy', 'name email avatar');
    }
    return query;
  }

  async findByInviteCode(inviteCode) {
    return Group.findOne({ inviteCode });
  }

  async findAllForUser(userId, { includeArchived = false } = {}) {
    const filter = { 'members.user': userId };
    if (!includeArchived) filter['settings.isArchived'] = false;
    return Group.find(filter).sort('-updatedAt').populate('members.user', 'name email avatar');
  }

  async updateById(id, update) {
    return Group.findByIdAndUpdate(id, update, { new: true, runValidators: true });
  }

  async deleteById(id) {
    return Group.findByIdAndDelete(id);
  }

  async save(groupDoc) {
    return groupDoc.save();
  }

  // ---- Invitations ----

  async createInvitation(data) {
    return Invitation.create(data);
  }

  async findPendingInvitation(groupId, email) {
    return Invitation.findOne({ group: groupId, invitedEmail: email.toLowerCase(), status: 'pending' });
  }

  async findInvitationById(id) {
    return Invitation.findById(id).populate('group').populate('invitedBy', 'name email');
  }

  async findPendingInvitationsForEmail(email) {
    return Invitation.find({ invitedEmail: email.toLowerCase(), status: 'pending', expiresAt: { $gt: new Date() } })
      .populate('group', 'name description image')
      .populate('invitedBy', 'name email');
  }

  async updateInvitationStatus(id, status) {
    return Invitation.findByIdAndUpdate(id, { status }, { new: true });
  }
}

module.exports = new GroupRepository();
