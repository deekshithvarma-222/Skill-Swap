const express = require('express');
const router = express.Router();
const {
  getSkills,
  createSkill,
  updateSkill,
  deleteSkill,
} = require('../controllers/skillController');
const { protect } = require('../middleware/authMiddleware');
const { authorize } = require('../middleware/roleMiddleware');
const { validate } = require('../middleware/validate');

const idParamRule = {
  params: {
    id: { required: true, type: 'objectId' },
  },
};

const createSkillRules = {
  body: {
    name: { required: true, type: 'string', min: 2, max: 80 },
    category: { required: true, type: 'string', min: 2, max: 60 },
    description: { type: 'string', max: 500 },
  },
};

const updateSkillRules = {
  params: {
    id: { required: true, type: 'objectId' },
  },
  body: {
    name: { type: 'string', min: 2, max: 80 },
    category: { type: 'string', min: 2, max: 60 },
    description: { type: 'string', max: 500 },
  },
};

router.get('/', protect, getSkills);
router.post('/', protect, authorize('admin', 'moderator'), validate(createSkillRules), createSkill);
router.put('/:id', protect, authorize('admin', 'moderator'), validate(updateSkillRules), updateSkill);
router.delete('/:id', protect, authorize('admin', 'moderator'), validate(idParamRule), deleteSkill);

module.exports = router;
