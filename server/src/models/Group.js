import mongoose from 'mongoose';

const groupSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Group name is required'],
      trim: true,
      minlength: [2, 'Group name must be at least 2 characters'],
      maxlength: [60, 'Group name must be at most 60 characters'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

groupSchema.methods.toJSON = function toJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    createdBy: this.createdBy?.toString?.() ?? String(this.createdBy),
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

const Group = mongoose.model('Group', groupSchema);

export default Group;
