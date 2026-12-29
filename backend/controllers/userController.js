const User = require('../../database/models/User');
const { AppError } = require('../middleware/errorHandler');

/**
 * GET /api/users/me
 */
const getMyProfile = async (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Profile fetched successfully',
    data: { user: req.user },
  });
};

/**
 * PUT /api/users/me
 */
const updateMyProfile = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.bio !== undefined) updates.bio = req.body.bio.trim();
    if (req.body.department !== undefined) updates.department = req.body.department.trim();
    if (req.body.year !== undefined) updates.year = String(req.body.year).trim();

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      message: 'Profile updated successfully',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users (Admin only)
 */
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    res.status(200).json({
      success: true,
      message: 'Users fetched successfully',
      data: { users },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/users/:id
 */
const getUserById = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'User profile fetched successfully',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/users/:id/role (Admin only)
 */
const updateUserRole = async (req, res, next) => {
  try {
    const { role } = req.body;
    const user = await User.findByIdAndUpdate(
      req.params.id,
      { role },
      { new: true, runValidators: true }
    );

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.status(200).json({
      success: true,
      message: `User role updated to '${role}'`,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/users/:id (Admin only - soft-deactivates user)
 */
const deleteUser = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id.toString()) {
      return next(new AppError('Administrators cannot deactivate their own account', 400));
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );

    if (!user) {
      return next(new AppError('User not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'User deactivated successfully',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getMyProfile,
  updateMyProfile,
  getAllUsers,
  getUserById,
  updateUserRole,
  deleteUser,
};
