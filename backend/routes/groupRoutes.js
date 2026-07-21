const express = require('express');
const groupController = require('../controllers/groupController');
const validate = require('../middlewares/validate');
const { authenticate } = require('../middlewares/authenticate');
const {
  createGroupValidator,
  updateGroupValidator,
  groupIdParamValidator,
  memberActionValidator,
  promoteMemberValidator,
  inviteMemberValidator,
  invitationIdValidator,
  inviteCodeValidator,
  joinRequestActionValidator,
} = require('../validators/groupValidator');

const router = express.Router();

/**
 * @swagger
 * tags:
 *   name: Groups
 *   description: Group creation, membership, invites, and join requests
 */

router.use(authenticate); // every group route requires a logged-in user

// ---- Pending invites (must be registered before /:groupId) ----
router.get('/invites/pending', groupController.listMyPendingInvites);
router.post('/invites/:invitationId/accept', invitationIdValidator, validate, groupController.acceptInvite);
router.post('/invites/:invitationId/reject', invitationIdValidator, validate, groupController.rejectInvite);

// ---- Invite-link join flow (must be registered before /:groupId) ----
router.get('/join/:inviteCode/preview', inviteCodeValidator, validate, groupController.getGroupPreview);
router.post('/join/:inviteCode', inviteCodeValidator, validate, groupController.joinViaLink);

// ---- Core CRUD ----
router.post('/', createGroupValidator, validate, groupController.createGroup);
router.get('/', groupController.listMyGroups);
router.get('/:groupId', groupIdParamValidator, validate, groupController.getGroup);
router.patch('/:groupId', updateGroupValidator, validate, groupController.updateGroup);
router.delete('/:groupId', groupIdParamValidator, validate, groupController.deleteGroup);

// ---- Membership ----
router.post('/:groupId/leave', groupIdParamValidator, validate, groupController.leaveGroup);
router.delete('/:groupId/members/:userId', memberActionValidator, validate, groupController.removeMember);
router.patch('/:groupId/members/:userId/role', promoteMemberValidator, validate, groupController.promoteMember);
router.post('/:groupId/transfer-ownership/:userId', memberActionValidator, validate, groupController.transferOwnership);

// ---- Email invitations (sent by group admin) ----
router.post('/:groupId/invite', inviteMemberValidator, validate, groupController.inviteMember);
router.post('/:groupId/invite-link/regenerate', groupIdParamValidator, validate, groupController.regenerateInviteLink);

// ---- Join requests (invite-link with approval required) ----
router.get('/:groupId/join-requests', groupIdParamValidator, validate, groupController.listJoinRequests);
router.post(
  '/:groupId/join-requests/:requestId/approve',
  joinRequestActionValidator,
  validate,
  groupController.approveJoinRequest
);
router.post(
  '/:groupId/join-requests/:requestId/reject',
  joinRequestActionValidator,
  validate,
  groupController.rejectJoinRequest
);

module.exports = router;
