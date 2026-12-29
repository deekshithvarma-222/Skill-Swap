const express = require('express');
const router = express.Router();
const {
  bookSession,
  getSessions,
  updateSessionStatus,
  uploadAttachment,
  downloadAttachment,
  exportSessionsCsv,
} = require('../controllers/sessionController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');
const { upload } = require('../middleware/upload');

const idParamRule = {
  params: {
    id: { required: true, type: 'objectId' },
  },
};

const bookSessionRules = {
  body: {
    teacher: { required: true, type: 'objectId' },
    skill: { required: true, type: 'objectId' },
    date: { required: true, type: 'string' },
    startTime: {
      required: true,
      type: 'string',
      pattern: /^([01]\d|2[0-3]):([0-5]\d)$/,
      patternMessage: 'startTime must be in HH:MM 24-hour format',
    },
    durationMinutes: { required: true, type: 'integer', min: 15, max: 480 },
    mode: { type: 'string', enum: ['online', 'offline'] },
    notes: { type: 'string', max: 1000 },
  },
};

const statusRules = {
  params: {
    id: { required: true, type: 'objectId' },
  },
  body: {
    status: { required: true, type: 'string', enum: ['confirmed', 'completed', 'cancelled'] },
  },
};

const attachmentParamsRule = {
  params: {
    id: { required: true, type: 'objectId' },
    fileId: { required: true, type: 'objectId' },
  },
};

// Export CSV route must be defined before /:id routes
router.get('/export/csv', protect, exportSessionsCsv);

router.post('/', protect, validate(bookSessionRules), bookSession);
router.get('/', protect, getSessions);
router.put('/:id/status', protect, validate(statusRules), updateSessionStatus);

router.post(
  '/:id/attachments',
  protect,
  validate(idParamRule),
  upload.single('file'),
  uploadAttachment
);
router.get(
  '/:id/attachments/:fileId',
  protect,
  validate(attachmentParamsRule),
  downloadAttachment
);

module.exports = router;
