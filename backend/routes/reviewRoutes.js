const express = require('express');
const router = express.Router();
const { createReview, getAllReviews, deleteReview } = require('../controllers/reviewController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');

const createReviewRules = {
  body: {
    session: { required: true, type: 'objectId' },
    reviewee: { type: 'objectId' },
    rating: { required: true, type: 'integer', min: 1, max: 5 },
    comment: { type: 'string', max: 1000 },
  },
};

const idParamRule = {
  params: {
    id: { required: true, type: 'objectId' },
  },
};

router.get('/', protect, authorize('moderator', 'admin'), getAllReviews);
router.post('/', protect, validate(createReviewRules), createReview);
router.delete('/:id', protect, authorize('moderator', 'admin'), validate(idParamRule), deleteReview);

module.exports = router;
