const express = require('express');
const router = express.Router();
const { register, login, logout, getMe } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');
const { validate } = require('../middleware/validate');

const registerRules = {
  body: {
    name: { required: true, type: 'string', min: 2, max: 80 },
    email: { required: true, type: 'string', email: true },
    password: { required: true, type: 'string', min: 6, max: 128 },
    bio: { type: 'string', max: 500 },
    department: { type: 'string', max: 100 },
  },
};

const loginRules = {
  body: {
    email: { required: true, type: 'string', email: true },
    password: { required: true, type: 'string', min: 1 },
  },
};

router.post('/register', validate(registerRules), register);
router.post('/login', validate(loginRules), login);
router.post('/logout', logout);
router.get('/me', protect, getMe);

module.exports = router;
