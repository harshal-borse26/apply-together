import Group from '../models/Group.js';
import Membership from '../models/Membership.js';
import Invitation from '../models/Invitation.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import crypto from 'node:crypto';

const ALREADY_IN_GROUP = 'You already belong to a group. Leave your current group first.';
const NO_GROUP = 'You are not a member of any group';

const loadActiveMembership = async (userId, groupId = null) => {
  const query = { userId, status: 'active' };
  if (groupId) query.groupId = groupId;
  return Membership.findOne(query).populate('groupId');
};

const loadGroupForUser = async (user) => {
  const membership = await loadActiveMembership(user._id);
  if (!membership) throw new ApiError(404, NO_GROUP);
  return membership.groupId;
};

const getUserRoleInGroup = async (userId, groupId) => {
  const membership = await Membership.findOne({ userId, groupId, status: 'active' });
  return membership?.role ?? null;
};

const toSafeMember = (user, membership) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: membership.role,
  joinedAt: membership.joinedAt,
});

const loadMembers = async (group) => {
  const memberships = await Membership.find({ groupId: group._id, status: 'active' })
    .populate({ path: 'userId', select: 'name email createdAt' })
    .sort({ joinedAt: 1 });

  const members = memberships
    .filter((m) => m.userId)
    .map((m) => toSafeMember(m.userId, m));

  return members.sort((a, b) => {
    if (a.role === 'owner') return -1;
    if (b.role === 'owner') return 1;
    return 0;
  });
};

export const createGroup = async (req, res, next) => {
  try {
    const existing = await loadActiveMembership(req.user._id);
    if (existing) {
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before creating a new one' },
      ]);
    }

    const { name } = req.body;
    const group = await Group.create({ name, createdBy: req.user._id });

    // Create owner membership
    await Membership.create({
      userId: req.user._id,
      groupId: group._id,
      role: 'owner',
      status: 'active',
    });

    const members = await loadMembers(group);
    const user = await User.findById(req.user._id);

    return sendSuccess(res, {
      status: 201,
      message: 'Group created successfully',
      data: {
        group: group.toJSON(),
        role: 'owner',
        members,
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getInvitations = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);

    if (role !== 'owner') {
      throw new ApiError(403, 'Only the group owner can view invitations', [
        { path: 'role', message: 'Owner role required' },
      ]);
    }

    const invitations = await Invitation.find({ groupId: group._id })
      .select('email status expiresAt createdAt acceptedAt')
      .sort({ createdAt: -1 })
      .lean();

    return sendSuccess(res, {
      message: 'Invitations fetched',
      data: {
        invitations: invitations.map((inv) => ({
          id: String(inv._id),
          email: inv.email,
          status: inv.status,
          expiresAt: inv.expiresAt,
          createdAt: inv.createdAt,
          ...(inv.acceptedAt ? { acceptedAt: inv.acceptedAt } : {}),
        })),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const createInvitation = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);

    if (role !== 'owner') {
      throw new ApiError(403, 'Only the group owner can create invitations', [
        { path: 'role', message: 'Owner role required' },
      ]);
    }

    const { email } = req.body;
    const normalizedEmail = String(email).trim().toLowerCase();

    // Check if there's already a pending invitation for this email in this group
    const existing = await Invitation.findOne({
      groupId: group._id,
      email: normalizedEmail,
      status: 'PENDING',
    });
    if (existing) {
      throw new ApiError(409, 'An invitation is already pending for this email', [
        { path: 'email', message: 'Pending invitation already exists' },
      ]);
    }

    // Check if user is already an active member
    const existingMembers = await Membership.find({
      groupId: group._id,
      status: 'active',
    }).populate({ path: 'userId', select: 'email' });

    const memberEmails = existingMembers.map((m) => m.userId?.email?.toLowerCase()).filter(Boolean);
    if (memberEmails.includes(normalizedEmail)) {
      throw new ApiError(409, 'This user is already a member of the group', [
        { path: 'email', message: 'User is already a member' },
      ]);
    }

    // Generate secure token and hash it
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const expiresAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48 hours

    const invitation = await Invitation.create({
      groupId: group._id,
      email: normalizedEmail,
      tokenHash,
      invitedBy: req.user._id,
      expiresAt,
    });

    // Return the plain token only once (for the owner to share)
    return sendSuccess(res, {
      status: 201,
      message: 'Invitation created successfully',
      data: {
        invitation: {
          id: invitation._id,
          email: invitation.email,
          status: invitation.status,
          expiresAt: invitation.expiresAt,
          token, // only returned once
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const revokeInvitation = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);

    if (role !== 'owner') {
      throw new ApiError(403, 'Only the group owner can revoke invitations', [
        { path: 'role', message: 'Owner role required' },
      ]);
    }

    const { id } = req.params;
    const invitation = await Invitation.findOne({ _id: id, groupId: group._id });
    if (!invitation) {
      throw new ApiError(404, 'Invitation not found');
    }
    if (invitation.status !== 'PENDING') {
      throw new ApiError(400, 'Only pending invitations can be revoked');
    }

    invitation.status = 'REVOKED';
    await invitation.save();

    return sendSuccess(res, { message: 'Invitation revoked', data: {} });
  } catch (error) {
    return next(error);
  }
};

export const acceptInvitation = async (req, res, next) => {
  try {
    const { token } = req.params;

    // Validate token format first (64-character hex string)
    if (!/^[0-9a-f]{64}$/i.test(token)) {
      throw new ApiError(400, 'Invalid invitation token format', [
        { path: 'token', message: 'Invalid token format' },
      ]);
    }

    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

    const invitation = await Invitation.findOne({ tokenHash });
    if (!invitation) {
      throw new ApiError(404, 'Invalid or expired invitation', [
        { path: 'token', message: 'Invitation not found' },
      ]);
    }
    if (invitation.status !== 'PENDING') {
      throw new ApiError(400, 'Invitation is no longer valid');
    }
    if (invitation.expiresAt < new Date()) {
      invitation.status = 'EXPIRED';
      await invitation.save();
      throw new ApiError(400, 'Invitation has expired');
    }

    // Verify authenticated user's email matches invitation
    const userEmail = req.user.email.toLowerCase();
    if (userEmail !== invitation.email.toLowerCase()) {
      throw new ApiError(403, 'This invitation is for a different email address', [
        { path: 'email', message: 'Email mismatch' },
      ]);
    }

    // Check one-group rule
    const existing = await loadActiveMembership(req.user._id);
    if (existing) {
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before joining another one' },
      ]);
    }

    // Create membership (or reactivate a previous one: the unique
    // { userId, groupId } index allows only one row per user+group,
    // so leaving and rejoining flips the same row back to active).
    const previousMembership = await Membership.findOne({
      userId: req.user._id,
      groupId: invitation.groupId,
    });
    if (previousMembership) {
      previousMembership.status = 'active';
      previousMembership.role = 'member';
      previousMembership.joinedAt = new Date();
      await previousMembership.save();
    } else {
      await Membership.create({
        userId: req.user._id,
        groupId: invitation.groupId,
        role: 'member',
        status: 'active',
      });
    }

    // Mark invitation as accepted
    invitation.status = 'ACCEPTED';
    invitation.acceptedAt = new Date();
    await invitation.save();

    const group = await Group.findById(invitation.groupId);
    const members = await loadMembers(group);
    const user = await User.findById(req.user._id);

    return sendSuccess(res, {
      message: 'Joined the group successfully',
      data: {
        group: group.toJSON(),
        role: 'member',
        members,
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getCurrentGroup = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);
    const members = await loadMembers(group);

    return sendSuccess(res, {
      message: 'Current group fetched',
      data: {
        group: group.toJSON(),
        role,
        members,
        memberCount: members.length,
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMembers = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const members = await loadMembers(group);

    return sendSuccess(res, {
      message: 'Group members fetched',
      data: { members, memberCount: members.length },
    });
  } catch (error) {
    return next(error);
  }
};

export const leaveGroup = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);
    const isOwner = role === 'owner';

    if (isOwner) {
      const otherMembers = await Membership.countDocuments({
        groupId: group._id,
        status: 'active',
        userId: { $ne: req.user._id },
      });
      if (otherMembers > 0) {
        throw new ApiError(
          409,
          'The group owner cannot leave while other members exist. Remove all members first.',
          [{ path: 'group', message: 'Owner must remove all other members before leaving' }]
        );
      }
    }

    await Membership.findOneAndUpdate(
      { userId: req.user._id, groupId: group._id, status: 'active' },
      { status: 'left' },
      { new: true }
    );

    // If owner leaves alone, clean up the group
    if (isOwner) {
      const remaining = await Membership.countDocuments({ groupId: group._id, status: 'active' });
      if (remaining === 0) {
        await Group.deleteOne({ _id: group._id });
      }
    }

    const user = await User.findById(req.user._id);

    return sendSuccess(res, {
      message: 'You left the group',
      data: { user: user.toSafeObject() },
    });
  } catch (error) {
    return next(error);
  }
};

export const removeMember = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const role = await getUserRoleInGroup(req.user._id, group._id);

    if (role !== 'owner') {
      throw new ApiError(403, 'Only the group owner can remove members', [
        { path: 'role', message: 'Owner role required' },
      ]);
    }

    const { userId } = req.params;
    const targetMembership = await Membership.findOne({ userId, groupId: group._id, status: 'active' })
      .populate({ path: 'userId', select: 'name email' });
    if (!targetMembership) {
      throw new ApiError(404, 'Member not found in your group', [
        { path: 'userId', message: 'User is not a member of your group' },
      ]);
    }
    if (targetMembership.role === 'owner') {
      throw new ApiError(403, 'The group owner cannot be removed', [
        { path: 'userId', message: 'Owner cannot be removed' },
      ]);
    }

    targetMembership.status = 'removed';
    await targetMembership.save();

    const members = await loadMembers(group);

    return sendSuccess(res, {
      message: 'Member removed from the group',
      data: { removedUserId: String(targetMembership.userId._id), members },
    });
  } catch (error) {
    return next(error);
  }
};