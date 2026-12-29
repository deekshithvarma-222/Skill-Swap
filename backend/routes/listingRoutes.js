const express = require('express');
const router = express.Router();
const {
  createListing,
  getListings,
  updateListing,
  deleteListing,
} = require('../controllers/listingController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');

const idParamRule = {
  params: {
    id: { required: true, type: 'objectId' },
  },
};

const createListingRules = {
  body: {
    skill: { required: true, type: 'objectId' },
    type: { required: true, type: 'string', enum: ['offer', 'request'] },
    level: { required: true, type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
    mode: { type: 'string', enum: ['online', 'offline', 'both'] },
    description: { type: 'string', max: 600 },
    availability: { type: 'string', max: 200 },
  },
};

const updateListingRules = {
  params: {
    id: { required: true, type: 'objectId' },
  },
  body: {
    skill: { type: 'objectId' },
    type: { type: 'string', enum: ['offer', 'request'] },
    level: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
    mode: { type: 'string', enum: ['online', 'offline', 'both'] },
    description: { type: 'string', max: 600 },
    availability: { type: 'string', max: 200 },
    isActive: { type: 'boolean' },
  },
};

router.post('/', protect, authorize('student'), validate(createListingRules), createListing);
router.get('/', protect, getListings);
router.put(
  '/:id',
  protect,
  authorize('student', 'moderator', 'admin'),
  validate(updateListingRules),
  updateListing
);
router.delete(
  '/:id',
  protect,
  authorize('student', 'moderator', 'admin'),
  validate(idParamRule),
  deleteListing
);

module.exports = router;
