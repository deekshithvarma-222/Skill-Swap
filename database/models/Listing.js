const mongoose = require('mongoose');

const listingSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User is required'],
    },
    skill: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Skill',
      required: [true, 'Skill is required'],
    },
    type: {
      type: String,
      enum: {
        values: ['offer', 'request'],
        message: 'Type must be offer or request',
      },
      required: [true, 'Listing type is required'],
    },
    level: {
      type: String,
      enum: {
        values: ['beginner', 'intermediate', 'advanced'],
        message: 'Level must be beginner, intermediate, or advanced',
      },
      required: [true, 'Skill level is required'],
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: [600, 'Description cannot exceed 600 characters'],
    },
    availability: {
      type: String,
      default: '',
      trim: true,
      maxlength: [200, 'Availability cannot exceed 200 characters'],
    },
    mode: {
      type: String,
      enum: {
        values: ['online', 'offline', 'both'],
        message: 'Mode must be online, offline, or both',
      },
      default: 'online',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

listingSchema.index({ user: 1, skill: 1, type: 1 });
listingSchema.index({ isActive: 1, type: 1, mode: 1, level: 1 });

module.exports = mongoose.model('Listing', listingSchema);
