const Skill = require('../../database/models/Skill');
const { AppError } = require('../middleware/errorHandler');

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * GET /api/skills?search=&category=&sort=
 */
const getSkills = async (req, res, next) => {
  try {
    const { search, category, sort = 'name' } = req.query;
    const filter = {};

    if (search && search.trim()) {
      const regex = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: regex }, { description: regex }];
    }

    if (category && category.trim()) {
      filter.category = new RegExp(`^${escapeRegex(category.trim())}$`, 'i');
    }

    const allowedSorts = ['name', '-name', 'category', '-category', 'createdAt', '-createdAt'];
    const sortOption = allowedSorts.includes(sort) ? sort : 'name';

    const skills = await Skill.find(filter)
      .populate('createdBy', 'name role')
      .sort(sortOption);

    res.status(200).json({
      success: true,
      message: 'Skills fetched successfully',
      data: { skills },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/skills (Admin, Moderator)
 */
const createSkill = async (req, res, next) => {
  try {
    const { name, category, description } = req.body;
    const trimmedName = name.trim();

    const duplicate = await Skill.findOne({ name: trimmedName }).collation({
      locale: 'en',
      strength: 2,
    });
    if (duplicate) {
      return next(new AppError(`Skill '${trimmedName}' already exists`, 409));
    }

    const skill = await Skill.create({
      name: trimmedName,
      category: category.trim(),
      description: description ? description.trim() : '',
      createdBy: req.user._id,
    });

    res.status(201).json({
      success: true,
      message: 'Skill created successfully',
      data: { skill },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/skills/:id (Admin, Moderator)
 */
const updateSkill = async (req, res, next) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.category !== undefined) updates.category = req.body.category.trim();
    if (req.body.description !== undefined) updates.description = req.body.description.trim();

    const skill = await Skill.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!skill) {
      return next(new AppError('Skill not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Skill updated successfully',
      data: { skill },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * DELETE /api/skills/:id (Admin, Moderator)
 */
const deleteSkill = async (req, res, next) => {
  try {
    const skill = await Skill.findByIdAndDelete(req.params.id);
    if (!skill) {
      return next(new AppError('Skill not found', 404));
    }

    res.status(200).json({
      success: true,
      message: 'Skill deleted successfully',
      data: { skill },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getSkills,
  createSkill,
  updateSkill,
  deleteSkill,
};
