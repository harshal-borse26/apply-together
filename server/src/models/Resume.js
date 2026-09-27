import mongoose from 'mongoose';

/**
 * Resume metadata. The file itself lives in Cloudinary as a raw, authenticated
 * PDF asset; only metadata is stored here. A resume always belongs to exactly
 * one user and is never tied to a group, so a member keeps their resumes when
 * they move between groups.
 */
const resumeSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
      index: true,
    },
    label: {
      type: String,
      required: [true, 'Label is required'],
      trim: true,
      maxlength: [80, 'Label must be at most 80 characters'],
    },
    originalFilename: {
      type: String,
      required: [true, 'Original filename is required'],
      trim: true,
      maxlength: 200,
    },
    publicId: {
      type: String,
      required: [true, 'Cloudinary public id is required'],
      trim: true,
    },
    assetId: {
      type: String,
      trim: true,
    },
    resourceType: {
      type: String,
      default: 'raw',
      enum: ['raw'],
    },
    deliveryType: {
      type: String,
      default: 'authenticated',
      enum: ['authenticated'],
    },
    format: {
      type: String,
      default: 'pdf',
      enum: ['pdf'],
    },
    bytes: {
      type: Number,
      required: [true, 'File size is required'],
      min: 0,
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.publicId;
        delete ret.assetId;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Listing resumes for one user, newest first.
resumeSchema.index({ userId: 1, createdAt: -1 });

// At most ONE default resume per user. The partial index only covers documents
// where isDefault is true, so any number of non-default resumes can coexist.
resumeSchema.index(
  { userId: 1 },
  {
    unique: true,
    name: 'uniq_user_default_resume',
    partialFilterExpression: { isDefault: true },
  }
);

const Resume = mongoose.model('Resume', resumeSchema);

export default Resume;
