import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema(
  {
    opportunityId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Opportunity',
      required: true,
    },
    applicantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['INTERESTED', 'APPLIED', 'SKIPPED'],
      default: 'INTERESTED',
    },
    appliedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Unique compound index: one application per applicant per opportunity
applicationSchema.index({ opportunityId: 1, applicantId: 1 }, { unique: true });

const Application = mongoose.model('Application', applicationSchema);

export default Application;