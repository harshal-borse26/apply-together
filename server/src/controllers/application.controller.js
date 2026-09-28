import Application from '../models/Application.js';
import ApplicationSubmission, { getTrackingStatus } from '../models/ApplicationSubmission.js';
import Opportunity from '../models/Opportunity.js';
import Membership from '../models/Membership.js';
import User from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { sendSuccess } from '../utils/response.js';

const NOT_FOUND = 'Application not found';
const NOT_A_MEMBER = 'You are not a member of this group';

/** Require active group membership. */
const requireActiveMembership = async (userId, groupId) => {
  const membership = await Membership.findOne({ userId, groupId, status: 'active' });
  if (!membership) throw new ApiError(403, NOT_A_MEMBER);
  return membership;
};

/** Require that the opportunity belongs to the given group. */
const loadOpportunity = async (opportunityId, groupId) => {
  const opportunity = await Opportunity.findOne({ _id: opportunityId, groupId });
  if (!opportunity) throw new ApiError(404, NOT_FOUND);
  return opportunity;
};

/** Resolve a possibly-populated ref down to a plain id string. */
const refId = (value) => {
  if (!value) return null;
  if (typeof value === 'object') return String(value._id ?? '');
  return String(value);
};

/**
 * Serialise an application. applicantId/submittedBy are always returned as plain
 * id strings (never populated objects) and the display fields are resolved
 * separately, so callers can safely compare applicantId against a session id.
 */
const serializeApplication = async (application, userRepository) => {
  const obj = application.toObject ? application.toObject() : { ...application };

  const applicantId = refId(obj.applicantId);
  const submittedBy = refId(obj.submittedBy);
  const applicant = applicantId ? await userRepository(applicantId) : null;
  const submitter = submittedBy ? await userRepository(submittedBy) : null;

  return {
    id: String(obj._id ?? obj.id ?? ''),
    opportunityId: refId(obj.opportunityId),
    applicantId,
    submittedBy,
    status: obj.status,
    appliedAt: obj.appliedAt,
    createdAt: obj.createdAt,
    updatedAt: obj.updatedAt,
    applicantName: applicant ? applicant.name : null,
    applicantEmail: applicant ? applicant.email : null,
    submittedByName: submitter ? submitter.name : null,
    submittedByEmail: submitter ? submitter.email : null,
  };
};

export const createOrUpdateApplication = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;
    const { status } = req.body;
    // applicantId/submittedBy always come from the session, never the body.
    const applicantId = req.user._id;

    await requireActiveMembership(applicantId, groupId);
    await loadOpportunity(opportunityId, groupId);

    // Upsert: one record per (opportunity, applicant). The unique compound index
    // on { opportunityId, applicantId } is the real duplicate guard.
    // submittedBy is stamped from the session only on first insert, so later
    // status changes do not rewrite who recorded it.
    const application = await Application.findOneAndUpdate(
      { opportunityId, applicantId },
      { status, appliedAt: new Date(), $setOnInsert: { submittedBy: applicantId } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    const userRepo = (id) => User.findById(id).select('name email');

    return sendSuccess(res, {
      message: 'Application status updated',
      data: { application: await serializeApplication(application, userRepo) },
    });
  } catch (error) {
    return next(error);
  }
};

/** Ids of the users who are currently active members of the group. */
const getActiveMemberIds = (groupId) =>
  Membership.find({ groupId, status: 'active' }).distinct('userId');

/**
 * The shared status table only ever covers ACTIVE members. Applications belonging
 * to someone who was removed or left the group must stop being exposed, so the
 * applicant id is constrained to the current active membership set.
 */
export const getGroupApplicationStatuses = async (req, res, next) => {
  try {
    const { groupId, opportunityId } = req.params;

    await requireActiveMembership(req.user._id, groupId);
    await loadOpportunity(opportunityId, groupId);

    const activeMemberIds = await getActiveMemberIds(groupId);
    const applications = await Application.find({
      opportunityId,
      applicantId: { $in: activeMemberIds },
    }).sort({ appliedAt: -1 });

    const userRepo = (id) => User.findById(id).select('name email');

    return sendSuccess(res, {
      message: 'Group application statuses fetched',
      data: { applications: await Promise.all(applications.map((app) => serializeApplication(app, userRepo))) },
    });
  } catch (error) {
    return next(error);
  }
};

export const getMyApplications = async (req, res, next) => {
  try {
    const applicantId = req.user._id;

    const applications = await Application.find({ applicantId })
      .populate('opportunityId', 'company role deadline applicationType groupId')
      .sort({ appliedAt: -1 });

    // Enrich: verify user is still in the opportunity's group, and add company/role/deadline
    const enriched = await Promise.all(applications.map(async (app) => {
      const opp = app.opportunityId;
      if (!opp) return { ...app._doc, applicantName: app.applicantId?.name || null };

      // Verify user is in this opportunity's group
      const isMember = await Membership.findOne({
        userId: applicantId,
        groupId: opp.groupId,
        status: 'active',
      });
      if (!isMember) return null; // skip applications from groups user no longer belongs to

      const latestSub = await ApplicationSubmission.findOne({
        applicationId: app._id,
        applicantId,
      }).sort({ createdAt: -1 });

      return {
        id: app._id,
        opportunityId: opp._id,
        company: opp.company,
        role: opp.role,
        deadline: opp.deadline,
        applicationType: opp.applicationType,
        status: app.status,
        appliedAt: app.appliedAt,
        submittedBy: app.submittedBy,
        groupId: opp.groupId,
        applicantName: app.applicantId?.name || null,
        latestSubmission: latestSub
          ? {
              id: String(latestSub._id),
              status: latestSub.status,
              sentAt: latestSub.sentAt,
              senderEmail: latestSub.senderEmail,
              recipientEmail: latestSub.recipientEmail,
              subject: latestSub.subject,
              resumeFilename: latestSub.resumeFilename,
              failureCode: latestSub.failureCode,
              trackingEnabled: Boolean(latestSub.trackingEnabled),
              trackingStatus: getTrackingStatus(latestSub),
              firstOpenDetectedAt: latestSub.firstOpenDetectedAt || null,
              trackingExpiresAt: latestSub.trackingExpiresAt || null,
            }
          : null,
      };
    }));

    const valid = enriched.filter((a) => a !== null);

    return sendSuccess(res, {
      message: 'My applications fetched',
      data: { applications: valid },
    });
  } catch (error) {
    return next(error);
  }
};