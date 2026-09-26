import Group from '../models/Group.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';
import { generateInviteCode } from '../utils/inviteCode.js';

const ALREADY_IN_GROUP = 'You already belong to a group. Leave your current group first.';
const NO_GROUP = 'You are not a member of any group';

const groupRoleOf = (userId, group) =>
  String(userId) === String(group.createdBy) ? 'owner' : 'member';

const toSafeMember = (user, group) => ({
  id: String(user._id),
  name: user.name,
  email: user.email,
  role: groupRoleOf(user._id, group),
  createdAt: user.createdAt,
});

const loadGroupForUser = async (user) => {
  if (!user.groupId) throw new ApiError(404, NO_GROUP);
  const group = await Group.findById(user.groupId);
  if (!group) throw new ApiError(404, NO_GROUP);
  return group;
};

const loadMembers = async (group) => {
  const users = await User.find({ groupId: group._id })
    .select('name email createdAt')
    .sort({ createdAt: 1 });
  const members = users.map((user) => toSafeMember(user, group));
  return members.sort((a, b) => {
    if (a.role === 'owner') return -1;
    if (b.role === 'owner') return 1;
    return 0;
  });
};

const refreshUser = (userId) => User.findById(userId);

const createGroupWithUniqueCode = async (name, ownerId) => {
  let lastError = null;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      return await Group.create({ name, inviteCode: generateInviteCode(), createdBy: ownerId });
    } catch (error) {
      if (error?.code === 11000) {
        lastError = error;
        continue;
      }
      throw error;
    }
  }
  throw lastError ?? new ApiError(500, 'Could not generate a unique invite code');
};

export const createGroup = async (req, res, next) => {
  try {
    if (req.user.groupId) {
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before creating a new one' },
      ]);
    }

    const { name } = req.body;
    const group = await createGroupWithUniqueCode(name, req.user._id);

    // Only claim the group if the user is still group-less (guards against races).
    const claim = await User.updateOne(
      { _id: req.user._id, groupId: null },
      { $set: { groupId: group._id } }
    );
    if (claim.modifiedCount === 0) {
      await Group.deleteOne({ _id: group._id });
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before creating a new one' },
      ]);
    }

    const [members, user] = await Promise.all([loadMembers(group), refreshUser(req.user._id)]);

    return sendSuccess(res, {
      status: 201,
      message: 'Group created successfully',
      data: {
        group: group.toSafeObject(),
        role: 'owner',
        members,
        user: user.toSafeObject(),
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const joinGroup = async (req, res, next) => {
  try {
    if (req.user.groupId) {
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before joining another one' },
      ]);
    }

    const { inviteCode } = req.body;
    const group = await Group.findOne({ inviteCode });
    if (!group) {
      throw new ApiError(404, 'Invalid invite code', [
        { path: 'inviteCode', message: 'Invalid invite code' },
      ]);
    }

    const claim = await User.updateOne(
      { _id: req.user._id, groupId: null },
      { $set: { groupId: group._id } }
    );
    if (claim.modifiedCount === 0) {
      throw new ApiError(409, ALREADY_IN_GROUP, [
        { path: 'group', message: 'Leave your current group before joining another one' },
      ]);
    }

    const [members, user] = await Promise.all([loadMembers(group), refreshUser(req.user._id)]);

    return sendSuccess(res, {
      message: 'Joined the group successfully',
      data: {
        group: group.toSafeObject(),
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
    const members = await loadMembers(group);

    return sendSuccess(res, {
      message: 'Current group fetched',
      data: {
        group: group.toSafeObject(),
        role: groupRoleOf(req.user._id, group),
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

export const getInviteCode = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);

    return sendSuccess(res, {
      message: 'Invite code fetched',
      data: {
        inviteCode: group.inviteCode,
        group: { id: group.id, name: group.name },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const leaveGroup = async (req, res, next) => {
  try {
    const group = await loadGroupForUser(req.user);
    const isOwner = String(req.user._id) === String(group.createdBy);

    if (isOwner) {
      const otherMembers = await User.countDocuments({
        groupId: group._id,
        _id: { $ne: req.user._id },
      });
      if (otherMembers > 0) {
        throw new ApiError(
          409,
          'The group owner cannot leave while other members exist. Remove all members first.',
          [{ path: 'group', message: 'Owner must remove all other members before leaving' }]
        );
      }
    }

    await User.updateOne(
      { _id: req.user._id, groupId: group._id },
      { $set: { groupId: null } }
    );

    // Owner left an otherwise empty group: remove the orphaned group.
    if (isOwner) {
      const remaining = await User.countDocuments({ groupId: group._id });
      if (remaining === 0) await Group.deleteOne({ _id: group._id });
    }

    const user = await refreshUser(req.user._id);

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

    if (String(req.user._id) !== String(group.createdBy)) {
      throw new ApiError(403, 'Only the group owner can remove members', [
        { path: 'role', message: 'Owner role required' },
      ]);
    }

    const { userId } = req.params;
    const target = await User.findOne({ _id: userId, groupId: group._id }).select(
      'name email createdAt'
    );
    if (!target) {
      throw new ApiError(404, 'Member not found in your group', [
        { path: 'userId', message: 'User is not a member of your group' },
      ]);
    }
    if (String(target._id) === String(group.createdBy)) {
      throw new ApiError(403, 'The group owner cannot be removed', [
        { path: 'userId', message: 'Owner cannot be removed' },
      ]);
    }

    await User.updateOne({ _id: target._id }, { $set: { groupId: null } });
    const members = await loadMembers(group);

    return sendSuccess(res, {
      message: 'Member removed from the group',
      data: { removedUserId: String(target._id), members },
    });
  } catch (error) {
    return next(error);
  }
};
