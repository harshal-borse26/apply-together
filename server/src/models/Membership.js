import mongoose from 'mongoose';

const membershipSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
    },
    role: {
      type: String,
      enum: ['owner', 'member'],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['active', 'removed', 'left'],
      default: 'active',
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for the required query patterns
membershipSchema.index({ userId: 1, groupId: 1 }, { unique: true });
membershipSchema.index({ groupId: 1, status: 1 });
membershipSchema.index({ userId: 1, status: 1 });

const Membership = mongoose.model('Membership', membershipSchema);

export default Membership;