const express = require('express');
const router = express.Router();
const {
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  getUserById,
  updateUserRole,
  deleteUser,
} = require('../controllers/userController');
const { getUserReviews } = require('../controllers/reviewController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');

const idParamRule = {
  params: {
    id: { required: true, type: 'objectId' },
  },
};

const updateProfileRules = {
  body: {
    name: { type: 'string', min: 2, max: 80 },
    bio: { type: 'string', max: 500 },
    department: { type: 'string', max: 100 },
  },
};

const updateRoleRules = {
  params: {
    id: { required: true, type: 'objectId' },
  },
  body: {
    role: { required: true, type: 'string', enum: ['admin', 'moderator', 'student'] },
  },
};

router.get('/me', protect, getMyProfile);
router.put('/me', protect, validate(updateProfileRules), updateMyProfile);

router.get('/', protect, authorize('admin'), getAllUsers);
router.get('/:id/reviews', protect, validate(idParamRule), getUserReviews);
router.get('/:id', protect, validate(idParamRule), getUserById);
router.put('/:id/role', protect, authorize('admin'), validate(updateRoleRules), updateUserRole);
router.delete('/:id', protect, authorize('admin'), validate(idParamRule), deleteUser);

module.exports = router;
