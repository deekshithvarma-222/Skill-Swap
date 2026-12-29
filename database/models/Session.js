const mongoose = require('mongoose');

const attachmentSchema = new mongoose.Schema(
  {
    filename: {
      type: String,
      required: true,
    },
    originalName: {
      type: String,
      default: '',
    },
    mimetype: {
      type: String,
      default: 'application/octet-stream',
    },
    path: {
      type: String,
      required: true,
    },
    size: {
      type: Number,
      required: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { _id: true, timestamps: { createdAt: 'uploadedAt', updatedAt: false } }
);

const sessionSchema = new mongoose.Schema(
  {
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Teacher is required'],
    },
    learner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Learner is required'],
    },
    skill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill',
      required: [true, 'Skill is required'],
    },
    date: {
      type: Date,
      required: [true, 'Session date is required'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time (HH:MM) is required'],
      match: [/^([01]\d|2[0-3]):([0-5]\d)$/, 'startTime must be in HH:MM 24-hour format'],
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Duration in minutes is required'],
      min: [15, 'Duration must be at least 15 minutes'],
      max: [480, 'Duration cannot exceed 480 minutes'],
    },
    mode: {
      type: String,
      enum: {
        values: ['online', 'offline'],
        message: 'Session mode must be online or offline',
      },
      default: 'online',
    },
    status: {
      type: String,
      enum: {
        values: ['pending', 'confirmed', 'completed', 'cancelled'],
        message: 'Invalid session status',
      },
      default: 'pending',
    },
    notes: {
      type: String,
      default: '',
      trim: true,
      maxlength: [1000, 'Notes cannot exceed 1000 characters'],
    },
    attachments: [attachmentSchema],
  },
  {
    timestamps: true,
  }
);

sessionSchema.index({ teacher: 1, date: 1, status: 1 });
sessionSchema.index({ learner: 1, date: 1, status: 1 });

module.exports = mongoose.model('Session', sessionSchema);
