const mongoose = require('mongoose');
const Listing = require('../../database/models/Listing');
const Skill = require('../../database/models/Skill');
const User = require('../../database/models/User');
const { AppError } = require('../middleware/errorHandler');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * POST /api/listings (Student)
 */
const createListing = async (req, res, next) => {
  try {
    const { skill, type, level, description, availability, mode } = req.body;

    const skillDoc = await Skill.findById(skill);
    if (!skillDoc) {
      return next(new AppError('Referenced skill not found in catalogue', 404));
    }

    const listing = await Listing.create({
      user: req.user._id,
      skill: skillDoc._id,
      type,
      level,
      description: description ? description.trim() : '',
      availability: availability ? availability.trim() : '',
      mode: mode || 'online',
    });

    const populated = await Listing.findById(listing._id)
      .populate('user', 'name email department year averageRating ratingCount role')
      .populate('skill', 'name category description');

    res.status(201).json({
      success: true,
      message: 'Skill listing created successfully',
      data: { listing: populated },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/listings?type=&skill=&level=&mode=&search=&sort=&page=&limit=
 */
const getListings = async (req, res, next) => {
  try {
    const {
      type,
      skill,
      level,
      mode,
      search,
      sort = '-createdAt',
      page = 1,
      limit = 12,
      mine,
    } = req.query;

    const filter = { isActive: true };

    if (type) filter.type = type;
    if (level) filter.level = level;
    if (mode) filter.mode = mode;
    if (mine === 'true') filter.user = req.user._id;

    if (skill && skill.trim()) {
      if (mongoose.Types.ObjectId.isValid(skill.trim())) {
        filter.skill = skill.trim();
      } else {
        const skillRegex = new RegExp(escapeRegex(skill.trim()), 'i');
        const matchedSkills = await Skill.find({ name: skillRegex }).select('_id');
        filter.skill = { $in: matchedSkills.map((s) => s._id) };
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      const [matchedSkills, matchedUsers] = await Promise.all([
        Skill.find({ $or: [{ name: regex }, { category: regex }] }).select('_id'),
        User.find({ $or: [{ name: regex }, { department: regex }] }).select('_id'),
      ]);

      filter.$or = [
        { description: regex },
        { availability: regex },
        { skill: { $in: matchedSkills.map((s) => s._id) } },
        { user: { $in: matchedUsers.map((u) => u._id) } },
      ];
    }

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
    const skip = (pageNum - 1) * limitNum;

    const allowedSorts = ['createdAt', '-createdAt', 'level', '-level', 'type', '-type'];
    const sortOption = allowedSorts.includes(sort) ? sort : '-createdAt';

    const [listings, total] = await Promise.all([
      Listing.find(filter)
        .populate('user', 'name email department year averageRating ratingCount role')
        .populate('skill', 'name category description')
        .sort(sortOption)
        .skip(skip)
        .limit(limitNum),
      Listing.countDocuments(filter),
    ]);

    res.status(200).json({
      success: true,
      message: 'Listings fetched successfully',
      data: {
        listings,
        pagination: {
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum) || 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/listings/:id (Owner, Moderator, Admin)
 */
const updateListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return next(new AppError('Listing not found', 404));
    }

    const isOwner = listing.user.toString() === req.user._id.toString();
    const isPrivileged = ['admin', 'moderator'].includes(req.user.role);

    if (!isOwner && !isPrivileged) {
      return next(new AppError('Forbidden: you can only edit your own listings', 403));
    }

    if (req.body.skill !== undefined) {
      const skillDoc = await Skill.findById(req.body.skill);
      if (!skillDoc) {
        return next(new AppError('Referenced skill not found', 404));
      }
      listing.skill = skillDoc._id;
    }

    const updatable = ['type', 'level', 'description', 'availability', 'mode', 'isActive'];
    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        listing[field] =
          typeof req.body[field] === 'string' ? req.body[field].trim() : req.body[field];
      }
    }

    await listing.save();
    await listing.populate('user', 'name email department year averageRating ratingCount role');
    await listing.populate('skill', 'name category description');

    res.status(200).json({
      success: true,
      message: 'Listing updated successfully',
      data: { listing },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/listings/:id (Owner, Moderator, Admin)
 */
const deleteListing = async (req, res, next) => {
  try {
    const listing = await Listing.findById(req.params.id);
    if (!listing) {
      return next(new AppError('Listing not found', 404));
    }

    const isOwner = listing.user.toString() === req.user._id.toString();
    const isPrivileged = ['admin', 'moderator'].includes(req.user.role);

    if (!isOwner && !isPrivileged) {
      return next(new AppError('Forbidden: you can only delete your own listings', 403));
    }

    await listing.deleteOne();

    res.status(200).json({
      success: true,
      message: 'Listing deleted successfully',
      data: { listing },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createListing,
  getListings,
  updateListing,
  deleteListing,
};
