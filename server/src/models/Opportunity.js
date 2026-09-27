import mongoose from 'mongoose';

const opportunitySchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    company: {
      type: String,
      required: [true, 'Company name is required'],
      trim: true,
      maxlength: [100, 'Company name must be at most 100 characters'],
    },
    role: {
      type: String,
      required: [true, 'Role title is required'],
      trim: true,
      maxlength: [100, 'Role title must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [5000, 'Description must be at most 5000 characters'],
    },
    location: {
      type: String,
      trim: true,
      maxlength: [200, 'Location must be at most 200 characters'],
    },
    deadline: {
      type: Date,
    },
    applicationType: {
      type: String,
      enum: ['LINK', 'EMAIL'],
      required: [true, 'Application type is required'],
    },
    applicationUrl: {
      type: String,
      trim: true,
    },
    recruiterEmail: {
      type: String,
      trim: true,
      lowercase: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for the supported query patterns (group scoping + sorting/filtering)
opportunitySchema.index({ groupId: 1, createdAt: -1 });
opportunitySchema.index({ groupId: 1, deadline: 1 });
opportunitySchema.index({ groupId: 1, applicationType: 1, createdAt: -1 });

// NOTE: API response shaping lives in the opportunity controller
// (serializeOpportunity) so documents and .lean() results are serialized the
// same way. Do not add a custom toJSON here.

const Opportunity = mongoose.model('Opportunity', opportunitySchema);

export default Opportunity;