import Opportunity from '../models/Opportunity.js';
import Membership from '../models/Membership.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';

const NOT_FOUND = 'Opportunity not found';
const FORBIDDEN = 'You are not authorized to perform this action';
const NOT_A_MEMBER = 'You are not a member of this group';

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CLOSING_SOON_DAYS = 7;

// Fields the client is allowed to write. groupId and createdBy are always
// derived from the route param and the session, never from the request body.
const EDITABLE_FIELDS = [
  'company',
  'role',
  'description',
  'location',
  'deadline',
  'applicationType',
  'applicationUrl',
  'recruiterEmail',
];

const CREATOR_FIELDS = 'name email';

const getDeadlineStatus = (deadline) => {
  if (!deadline) return 'noDeadline';
  const time = new Date(deadline).getTime();
  if (Number.isNaN(time)) return 'noDeadline';
  if (time <= Date.now()) return 'closed';
  if (time - Date.now() <= CLOSING_SOON_DAYS * ONE_DAY_MS) return 'closingSoon';
  return 'open';
};

const escapeRegExp = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Single serializer for both Mongoose documents and .lean() plain objects.
 * Returns `createdBy` as the raw id string and `creator` as display info.
 */
const serializeOpportunity = (opportunity) => {
  const obj = opportunity?.toObject ? opportunity.toObject() : { ...opportunity };

  const id = String(obj._id ?? obj.id ?? '');
  const createdBy = obj.createdBy && typeof obj.createdBy === 'object'
    ? String(obj.createdBy._id)
    : String(obj.createdBy ?? '');

  const creator = obj.createdBy && typeof obj.createdBy === 'object'
    ? { id: String(obj.createdBy._id), name: obj.createdBy.name, email: obj.createdBy.email }
    : null;

  delete obj._id;
  delete obj.__v;
  delete obj.createdBy;

  return {
    ...obj,
    id,
    createdBy,
    creator,
    deadlineStatus: getDeadlineStatus(obj.deadline),
  };
};

const withCreator = (query) => query.populate('createdBy', CREATOR_FIELDS);

/** Active membership is required for every opportunity operation. */
const requireActiveMembership = async (userId, groupId) => {
  const membership = await Membership.findOne({ userId, groupId, status: 'active' });
  if (!membership) throw new ApiError(403, NOT_A_MEMBER);
  return membership;
};

const loadOpportunity = async (opportunityId, groupId) => {
  const opportunity = await Opportunity.findOne({ _id: opportunityId, groupId });
  if (!opportunity) throw new ApiError(404, NOT_FOUND);
  return opportunity;
};

/** Only the creator or the group owner may edit or delete. */
const requireManagePermission = async (userId, groupId, opportunityId) => {
  const opportunity = await Opportunity.findById(opportunityId).select('groupId createdBy');
  if (!opportunity || String(opportunity.groupId) !== groupId) {
    throw new ApiError(404, NOT_FOUND);
  }

  const membership = await Membership.findOne({ userId, groupId, status: 'active' });
  if (!membership) throw new ApiError(403, NOT_A_MEMBER);

  const isCreator = String(opportunity.createdBy) === String(userId);
  const isGroupOwner = membership.role === 'owner';
  if (!isCreator && !isGroupOwner) throw new ApiError(403, FORBIDDEN);

  return opportunity;
};

const validateApplicationTarget = ({ applicationType, applicationUrl, recruiterEmail }) => {
  if (applicationType === 'LINK' && !applicationUrl) {
    throw new ApiError(400, 'Validation failed', [
      { path: 'applicationUrl', message: 'Application URL is required for LINK type' },
    ]);
  }
  if (applicationType === 'EMAIL' && !recruiterEmail) {
    throw new ApiError(400, 'Validation failed', [
      { path: 'recruiterEmail', message: 'Recruiter email is required for EMAIL type' },
    ]);
  }
};

/**
 * Builds the list filter as an array of conditions combined with $and.
 * search and deadlineStatus both need their own $or, so the conditions are
 * never merged into a single shared $or.
 */
const buildListConditions = (groupId, { search, applicationType, deadlineStatus }) => {
  const conditions = [{ groupId }];

  if (search) {
    const pattern = new RegExp(escapeRegExp(search), 'i');
    conditions.push({
      $or: [{ company: pattern }, { role: pattern }, { description: pattern }, { location: pattern }],
    });
  }

  if (applicationType) conditions.push({ applicationType });

  if (deadlineStatus) {
    const now = new Date();
    if (deadlineStatus === 'noDeadline') {
      conditions.push({ $or: [{ deadline: { $exists: false } }, { deadline: null }] });
    } else if (deadlineStatus === 'closed') {
      conditions.push({ deadline: { $lt: now } });
    } else if (deadlineStatus === 'closingSoon') {
      conditions.push({
        deadline: { $gte: now, $lte: new Date(Date.now() + CLOSING_SOON_DAYS * ONE_DAY_MS) },
      });
    } else if (deadlineStatus === 'open') {
      conditions.push({ deadline: { $gte: now } });
    }
  }

  return conditions;
};

const getSortOptions = (sort) => {
  switch (sort) {
    case 'oldest':
      return { createdAt: 1 };
    case 'deadline':
      return { deadline: 1, createdAt: -1 };
    case 'deadlineLatest':
      return { deadline: -1, createdAt: -1 };
    case 'newest':
    default:
      return { createdAt: -1 };
  }
};

export const createOpportunity = async (req, res, next) => {
  try {
    const { groupId } = req.params;

    await requireActiveMembership(req.user._id, groupId);

    const {
      company,
      role,
      description,
      location,
      deadline,
      applicationType,
      applicationUrl,
      recruiterEmail,
    } = req.body;

    validateApplicationTarget({ applicationType, applicationUrl, recruiterEmail });

    const opportunity = await Opportunity.create({
      company,
      role,
      description: description || undefined,
      location: location || undefined,
      deadline: deadline || undefined,
      applicationType,
      // Keep only the field that matches the chosen application type.
      applicationUrl: applicationType === 'LINK' ? applicationUrl : undefined,
      recruiterEmail: applicationType === 'EMAIL' ? recruiterEmail : undefined,
      groupId,
      createdBy: req.user._id,
    });

    await withCreator(opportunity);

    return sendSuccess(res, {
      status: 201,
      message: 'Opportunity created successfully',
      data: { opportunity: serializeOpportunity(opportunity) },
    });
  } catch (error) {
    return next(error);
  }
};

export const getOpportunities = async (req, res, next) => {
  try {
    const { groupId } = req.params;
    const { sort, search, applicationType, deadlineStatus, page, limit } = req.query;

    await requireActiveMembership(req.user._id, groupId);

    const conditions = buildListConditions(groupId, { search, applicationType, deadlineStatus });
    const query = conditions.length > 1 ? { $and: conditions } : conditions[0];

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(50, Math.max(1, Number(limit) || 20));
    const skip = (pageNum - 1) * limitNum;

    const [opportunities, total] = await Promise.all([
      withCreator(
        Opportunity.find(query).sort(getSortOptions(sort)).skip(skip).limit(limitNum).lean()
      ),
      Opportunity.countDocuments(query),
    ]);

    return sendSuccess(res, {
      message: 'Opportunities fetched',
      data: {
        opportunities: opportunities.map(serializeOpportunity),
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          totalPages: Math.ceil(total / limitNum),
        },
      },
    });
  } catch (error) {
    return next(error);
  }
};

export const getOpportunity = async (req, res, next) => {
  try {
    const { groupId, id } = req.params;

    await requireActiveMembership(req.user._id, groupId);

    const opportunity = await loadOpportunity(id, groupId);
    await withCreator(opportunity);

    return sendSuccess(res, {
      message: 'Opportunity fetched',
      data: { opportunity: serializeOpportunity(opportunity) },
    });
  } catch (error) {
    return next(error);
  }
};

export const updateOpportunity = async (req, res, next) => {
  try {
    const { groupId, id } = req.params;

    await requireManagePermission(req.user._id, groupId, id);

    const opportunity = await loadOpportunity(id, groupId);
    const patch = req.body;

    for (const field of EDITABLE_FIELDS) {
      if (Object.hasOwn(patch, field)) opportunity[field] = patch[field] || undefined;
    }

    const nextType = opportunity.applicationType;

    validateApplicationTarget({
      applicationType: nextType,
      applicationUrl: opportunity.applicationUrl,
      recruiterEmail: opportunity.recruiterEmail,
    });

    // Drop the field that no longer applies after an application type switch.
    if (nextType === 'LINK') opportunity.recruiterEmail = undefined;
    if (nextType === 'EMAIL') opportunity.applicationUrl = undefined;

    await opportunity.save();
    await withCreator(opportunity);

    return sendSuccess(res, {
      message: 'Opportunity updated successfully',
      data: { opportunity: serializeOpportunity(opportunity) },
    });
  } catch (error) {
    return next(error);
  }
};

export const deleteOpportunity = async (req, res, next) => {
  try {
    const { groupId, id } = req.params;

    await requireManagePermission(req.user._id, groupId, id);

    await Opportunity.deleteOne({ _id: id, groupId });

    return sendSuccess(res, {
      message: 'Opportunity deleted successfully',
      data: {},
    });
  } catch (error) {
    return next(error);
  }
};
