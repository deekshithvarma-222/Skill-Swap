const mongoose = require('mongoose');
const Review = require('../../database/models/Review');
const Session = require('../../database/models/Session');
const User = require('../../database/models/User');
const { AppError } = require('../middleware/errorHandler');

async function recalculateUserRating(userId) {
  const stats = await Review.aggregate([
    { $match: { reviewee: new mongoose.Types.ObjectId(userId) } },
    {
      $group: {
        _id: '$reviewee',
        averageRating: { $avg: '$rating' },
        ratingCount: { $sum: 1 },
      },
    },
  ]);

  const averageRating = stats.length > 0 ? Number(stats[0].averageRating.toFixed(2)) : 0;
  const ratingCount = stats.length > 0 ? stats[0].ratingCount : 0;

  await User.findByIdAndUpdate(userId, { averageRating, ratingCount });
}

/**
 * POST /api/reviews
 */
const createReview = async (req, res, next) => {
  try {
    const { session: sessionId, rating, comment = '' } = req.body;
    const reviewerId = req.user._id.toString();

    const session = await Session.findById(sessionId);
    if (!session) {
      return next(new AppError('Session not found', 404));
    }

    if (session.status !== 'completed') {
      return next(new AppError('Reviews can only be submitted for completed sessions', 400));
    }

    const teacherId = session.teacher.toString();
    const learnerId = session.learner.toString();

    if (reviewerId !== teacherId && reviewerId !== learnerId) {
      return next(
        new AppError('Forbidden: only participants of this session can leave a review', 403)
      );
    }

    const revieweeId = reviewerId === teacherId ? learnerId : teacherId;
    if (req.body.reviewee && req.body.reviewee.toString() !== revieweeId) {
      return next(new AppError('reviewee must be the other participant of the session', 400));
    }

    const review = await Review.create({
      session: session._id,
      reviewer: reviewerId,
      reviewee: revieweeId,
      rating: Number(rating),
      comment: comment ? comment.trim() : '',
    });

    await recalculateUserRating(revieweeId);

    const populated = await Review.findById(review._id)
      .populate('reviewer', 'name department year')
      .populate('reviewee', 'name averageRating ratingCount')
      .populate('session', 'date startTime skill');

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: { review: populated },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users/:id/reviews
 */
const getUserReviews = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select(
      'name email department year averageRating ratingCount'
    );
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    const reviews = await Review.find({ reviewee: req.params.id })
      .populate('reviewer', 'name department year')
      .populate({
        path: 'session',
        select: 'date startTime skill',
        populate: { path: 'skill', select: 'name category' },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'User reviews fetched successfully',
      data: { user, reviews },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/reviews (Admin, Moderator)
 */
const getAllReviews = async (req, res, next) => {
  try {
    const reviews = await Review.find()
      .populate('reviewer', 'name email department')
      .populate('reviewee', 'name email averageRating ratingCount')
      .populate({
        path: 'session',
        select: 'date startTime skill',
        populate: { path: 'skill', select: 'name category' },
      })
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      message: 'All reviews fetched successfully',
      data: { reviews },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/reviews/:id (Moderator, Admin)
 */
const deleteReview = async (req, res, next) => {
  try {
    const review = await Review.findByIdAndDelete(req.params.id);
    if (!review) {
      return next(new AppError('Review not found', 404));
    }

    await recalculateUserRating(review.reviewee);

    res.status(200).json({
      success: true,
      message: 'Review deleted and rating recalculated',
      data: { review },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createReview,
  getAllReviews,
  getUserReviews,
  deleteReview,
};
