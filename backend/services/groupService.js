const groupRepository = require('../repositories/groupRepository');
const userRepository = require('../repositories/userRepository');
const ApiError = require('../utils/ApiError');
const { sendEmail } = require('../utils/emailService');
const logger = require('../utils/logger');
const notificationService = require('./notificationService');

const INVITE_EXPIRY_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

class GroupService {
  async createGroup(userId, { name, description, category, defaultCurrency }) {
    const group = await groupRepository.create({
      name,
      description,
      category,
      defaultCurrency,
      createdBy: userId,
      members: [{ user: userId, role: 'admin' }],
    });
    return groupRepository.findById(group._id);
  }

  async getGroupById(userId, groupId) {
    const group = await groupRepository.findById(groupId);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isMember(userId)) throw ApiError.forbidden('You are not a member of this group');
    return group;
  }

  async listMyGroups(userId, options) {
    return groupRepository.findAllForUser(userId, options);
  }

  async updateGroup(userId, groupId, updates) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can edit group settings');

    const allowedFields = ['name', 'description', 'category', 'defaultCurrency', 'image', 'expenseCategories', 'settings'];
    allowedFields.forEach((field) => {
      if (updates[field] !== undefined) {
        if (field === 'settings') {
          group.settings = { ...group.settings.toObject(), ...updates.settings };
        } else {
          group[field] = updates[field];
        }
      }
    });

    await group.save();
    return groupRepository.findById(groupId);
  }

  async deleteGroup(userId, groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can delete the group');

    // NOTE: once the Expense module exists, this should also verify all balances
    // are settled (or cascade-archive expenses) before allowing hard delete.
    await groupRepository.deleteById(groupId);
    return { message: 'Group deleted successfully' };
  }

  async leaveGroup(userId, groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isMember(userId)) throw ApiError.badRequest('You are not a member of this group');

    const isLastAdmin = group.isAdmin(userId) && group.members.filter((m) => m.role === 'admin').length === 1;
    if (isLastAdmin && group.members.length > 1) {
      throw ApiError.badRequest('Transfer ownership before leaving, since you are the only admin');
    }

    group.members = group.members.filter((m) => m.user.toString() !== userId.toString());

    if (group.members.length === 0) {
      await groupRepository.deleteById(groupId);
      return { message: 'You left the group. It had no other members, so it was deleted.' };
    }

    await group.save();
    return { message: 'You have left the group' };
  }

  async removeMember(userId, groupId, targetUserId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can remove members');
    if (userId.toString() === targetUserId.toString()) {
      throw ApiError.badRequest('Use the leave-group endpoint to remove yourself');
    }
    if (!group.isMember(targetUserId)) throw ApiError.notFound('That user is not a member of this group');

    // NOTE: once the Expense module exists, block removal if the member has an
    // outstanding non-zero balance in the group.
    group.members = group.members.filter((m) => m.user.toString() !== targetUserId.toString());
    await group.save();

    notificationService
      .notifyUser(targetUserId, {
        type: 'member_removed',
        title: `You were removed from "${group.name}"`,
        message: `An admin removed you from the group "${group.name}".`,
        relatedGroup: groupId,
      })
      .catch((err) => logger.error(`Notification dispatch failed (member_removed): ${err.message}`));

    return groupRepository.findById(groupId);
  }

  async promoteMember(userId, groupId, targetUserId, role) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can change member roles');
    if (!group.isMember(targetUserId)) throw ApiError.notFound('That user is not a member of this group');

    const member = group.members.find((m) => m.user.toString() === targetUserId.toString());
    member.role = role;
    await group.save();

    notificationService
      .notifyUser(targetUserId, {
        type: 'role_changed',
        title: `Your role changed in "${group.name}"`,
        message: `You are now ${role === 'admin' ? 'an admin' : 'a member'} of "${group.name}".`,
        relatedGroup: groupId,
      })
      .catch((err) => logger.error(`Notification dispatch failed (role_changed): ${err.message}`));

    return groupRepository.findById(groupId);
  }

  async transferOwnership(userId, groupId, newAdminUserId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only the current admin can transfer ownership');
    if (!group.isMember(newAdminUserId)) throw ApiError.badRequest('New owner must already be a group member');

    const newAdminMember = group.members.find((m) => m.user.toString() === newAdminUserId.toString());
    newAdminMember.role = 'admin';
    group.createdBy = newAdminUserId;

    await group.save();
    return groupRepository.findById(groupId);
  }

  // ---- Email invitations ----

  async inviteMemberByEmail(userId, groupId, email) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can invite members');

    const normalizedEmail = email.toLowerCase();
    const existingUser = await userRepository.findByEmail(normalizedEmail);
    if (existingUser && group.isMember(existingUser._id)) {
      throw ApiError.conflict('This user is already a member of the group');
    }

    const existingInvite = await groupRepository.findPendingInvitation(groupId, normalizedEmail);
    if (existingInvite) {
      throw ApiError.conflict('An invitation to this email is already pending');
    }

    const invitation = await groupRepository.createInvitation({
      group: groupId,
      invitedEmail: normalizedEmail,
      invitedUser: existingUser ? existingUser._id : null,
      invitedBy: userId,
      expiresAt: new Date(Date.now() + INVITE_EXPIRY_MS),
    });

    try {
      await sendEmail({
        to: normalizedEmail,
        subject: `You've been invited to join "${group.name}" on SplitWise++`,
        html: `<p>You've been invited to join the group <strong>${group.name}</strong>. Log in or sign up to accept the invitation.</p>`,
      });
    } catch (err) {
      logger.error(`Group invite email failed for ${normalizedEmail}: ${err.message}`);
    }

    if (existingUser) {
      notificationService
        .notifyUser(existingUser._id, {
          type: 'group_invite',
          title: `Invitation to join "${group.name}"`,
          message: `You've been invited to join the group "${group.name}".`,
          relatedGroup: groupId,
          relatedUser: userId,
        })
        .catch((err) => logger.error(`Notification dispatch failed (group_invite): ${err.message}`));
    }

    return invitation;
  }

  async listMyPendingInvites(email) {
    return groupRepository.findPendingInvitationsForEmail(email);
  }

  async acceptInvite(userId, userEmail, invitationId) {
    const invitation = await groupRepository.findInvitationById(invitationId);
    if (!invitation) throw ApiError.notFound('Invitation not found');
    if (invitation.status !== 'pending') throw ApiError.badRequest('This invitation is no longer pending');
    if (invitation.expiresAt < new Date()) {
      await groupRepository.updateInvitationStatus(invitationId, 'expired');
      throw ApiError.badRequest('This invitation has expired');
    }
    if (invitation.invitedEmail !== userEmail.toLowerCase()) {
      throw ApiError.forbidden('This invitation was not sent to your account');
    }

    const group = await groupRepository.findById(invitation.group._id, false);
    if (!group.isMember(userId)) {
      group.members.push({ user: userId, role: 'member' });
      await group.save();
    }

    await groupRepository.updateInvitationStatus(invitationId, 'accepted');
    return groupRepository.findById(group._id);
  }

  async rejectInvite(userEmail, invitationId) {
    const invitation = await groupRepository.findInvitationById(invitationId);
    if (!invitation) throw ApiError.notFound('Invitation not found');
    if (invitation.invitedEmail !== userEmail.toLowerCase()) {
      throw ApiError.forbidden('This invitation was not sent to your account');
    }
    await groupRepository.updateInvitationStatus(invitationId, 'rejected');
    return { message: 'Invitation declined' };
  }

  // ---- Invite links & join requests ----

  async getGroupPreviewByInviteCode(inviteCode) {
    const group = await groupRepository.findByInviteCode(inviteCode);
    if (!group) throw ApiError.notFound('Invalid or expired invite link');
    return {
      _id: group._id,
      name: group.name,
      description: group.description,
      image: group.image,
      memberCount: group.members.length,
      requireApprovalToJoin: group.settings.requireApprovalToJoin,
    };
  }

  async joinViaLink(userId, inviteCode) {
    const group = await groupRepository.findByInviteCode(inviteCode);
    if (!group) throw ApiError.notFound('Invalid or expired invite link');
    if (group.isMember(userId)) throw ApiError.conflict('You are already a member of this group');

    if (group.settings.requireApprovalToJoin) {
      const alreadyRequested = group.joinRequests.some(
        (r) => r.user.toString() === userId.toString() && r.status === 'pending'
      );
      if (alreadyRequested) throw ApiError.conflict('You already have a pending join request for this group');

      group.joinRequests.push({ user: userId, status: 'pending' });
      await group.save();
      return { requiresApproval: true, message: 'Join request sent. Waiting for admin approval.' };
    }

    group.members.push({ user: userId, role: 'member' });
    await group.save();
    return { requiresApproval: false, group: await groupRepository.findById(group._id) };
  }

  async regenerateInviteLink(userId, groupId) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can regenerate the invite link');

    group.regenerateInviteCode();
    await group.save();
    return { inviteCode: group.inviteCode };
  }

  async listJoinRequests(userId, groupId) {
    const group = await groupRepository.findById(groupId);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can view join requests');

    return group.joinRequests.filter((r) => r.status === 'pending');
  }

  async resolveJoinRequest(userId, groupId, requestId, approve) {
    const group = await groupRepository.findById(groupId, false);
    if (!group) throw ApiError.notFound('Group not found');
    if (!group.isAdmin(userId)) throw ApiError.forbidden('Only group admins can resolve join requests');

    const request = group.joinRequests.id(requestId);
    if (!request) throw ApiError.notFound('Join request not found');
    if (request.status !== 'pending') throw ApiError.badRequest('This request has already been resolved');

    request.status = approve ? 'approved' : 'rejected';
    request.resolvedAt = new Date();
    request.resolvedBy = userId;

    if (approve && !group.isMember(request.user)) {
      group.members.push({ user: request.user, role: 'member' });
    }

    await group.save();

    notificationService
      .notifyUser(request.user, {
        type: 'group_join_approved',
        title: approve ? `You joined "${group.name}"` : `Join request declined`,
        message: approve
          ? `Your request to join "${group.name}" was approved.`
          : `Your request to join "${group.name}" was declined.`,
        relatedGroup: groupId,
      })
      .catch((err) => logger.error(`Notification dispatch failed (group_join_approved): ${err.message}`));

    return groupRepository.findById(groupId);
  }
}

module.exports = new GroupService();
