const fs = require('fs');
const path = require('path');
const { Readable, Transform } = require('stream');
const Session = require('../../database/models/Session');
const Listing = require('../../database/models/Listing');
const User = require('../../database/models/User');
const Skill = require('../../database/models/Skill');
const { AppError } = require('../middleware/errorHandler');
const { UPLOAD_DIR } = require('../middleware/upload');

function parseDateOnly(dateInput) {
  const str = String(dateInput).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return {
      year: Number(y),
      month: Number(m),
      day: Number(d),
      utcMidnight: new Date(Date.UTC(Number(y), Number(m) - 1, Number(d))),
      ymd: `${y}-${m}-${d}`,
    };
  }
  const parsed = new Date(dateInput);
  if (Number.isNaN(parsed.getTime())) return null;
  const y = parsed.getUTCFullYear();
  const m = parsed.getUTCMonth() + 1;
  const d = parsed.getUTCDate();
  return {
    year: y,
    month: m,
    day: d,
    utcMidnight: new Date(Date.UTC(y, m - 1, d)),
    ymd: `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`,
  };
}

function timeToMinutes(timeStr) {
  const [hh, mm] = String(timeStr).split(':').map(Number);
  return hh * 60 + mm;
}

function buildLocalDateTime(dateObj, timeStr) {
  const parsed = parseDateOnly(dateObj instanceof Date ? dateObj.toISOString() : dateObj);
  if (!parsed) return null;
  const [hh, mm] = String(timeStr).split(':').map(Number);
  return new Date(parsed.year, parsed.month - 1, parsed.day, hh, mm, 0, 0);
}

function escapeCsvCell(val) {
  const str = val === undefined || val === null ? '' : String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * POST /api/sessions
 */
const bookSession = async (req, res, next) => {
  try {
    const { teacher, skill, date, startTime, durationMinutes, mode = 'online', notes = '' } =
      req.body;
    const learnerId = req.user._id.toString();

    if (teacher.toString() === learnerId) {
      return next(new AppError('You cannot book a session with yourself', 400));
    }

    const [teacherDoc, skillDoc] = await Promise.all([
      User.findById(teacher),
      Skill.findById(skill),
    ]);

    if (!teacherDoc || !teacherDoc.isActive) {
      return next(new AppError('Selected teacher does not exist or is inactive', 404));
    }
    if (!skillDoc) {
      return next(new AppError('Selected skill not found', 404));
    }

    // Verify teacher has an active offer for this skill
    const activeOffer = await Listing.findOne({
      user: teacher,
      skill,
      type: 'offer',
      isActive: true,
    });

    if (!activeOffer) {
      return next(
        new AppError('Teacher does not have an active offer listing for this skill', 400)
      );
    }

    const parsedDate = parseDateOnly(date);
    if (!parsedDate) {
      return next(new AppError('Invalid session date format (use YYYY-MM-DD)', 400));
    }

    const sessionStartLocal = buildLocalDateTime(parsedDate.ymd, startTime);
    if (!sessionStartLocal || sessionStartLocal <= new Date()) {
      return next(new AppError('Session date and start time must be in the future', 400));
    }

    const newStart = timeToMinutes(startTime);
    const duration = Number(durationMinutes);
    const newEnd = newStart + duration;

    // Overlap clash check on same date for both teacher and learner
    const existingSessions = await Session.find({
      date: parsedDate.utcMidnight,
      status: { $in: ['pending', 'confirmed'] },
      $or: [
        { teacher },
        { learner: teacher },
        { teacher: learnerId },
        { learner: learnerId },
      ],
    });

    for (const existing of existingSessions) {
      const exStart = timeToMinutes(existing.startTime);
      const exEnd = exStart + existing.durationMinutes;
      if (newStart < exEnd && newEnd > exStart) {
        return next(
          new AppError(
            `Booking clash: an existing ${existing.status} session overlaps (${existing.startTime} for ${existing.durationMinutes} min)`,
            409
          )
        );
      }
    }

    const session = await Session.create({
      teacher,
      learner: learnerId,
      skill,
      date: parsedDate.utcMidnight,
      startTime,
      durationMinutes: duration,
      mode,
      notes: notes ? notes.trim() : '',
    });

    const populated = await Session.findById(session._id)
      .populate('teacher', 'name email department averageRating')
      .populate('learner', 'name email department averageRating')
      .populate('skill', 'name category');

    res.status(201).json({
      success: true,
      message: 'Session booked successfully',
      data: { session: populated },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions?status=
 */
const getSessions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.user.role !== 'admin') {
      filter.$or = [{ teacher: req.user._id }, { learner: req.user._id }];
    }

    if (req.query.status) {
      filter.status = req.query.status;
    }

    const sessions = await Session.find(filter)
      .populate('teacher', 'name email department averageRating')
      .populate('learner', 'name email department averageRating')
      .populate('skill', 'name category')
      .sort({ date: -1, startTime: -1 });

    res.status(200).json({
      success: true,
      message: 'Sessions fetched successfully',
      data: { sessions },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PUT /api/sessions/:id/status
 * Lifecycle:
 * - pending -> confirmed: teacher only
 * - confirmed -> completed: teacher or learner, only after session end time
 * - pending | confirmed -> cancelled: teacher, learner, or admin
 */
const updateSessionStatus = async (req, res, next) => {
  try {
    const { status: targetStatus } = req.body;
    const session = await Session.findById(req.params.id);

    if (!session) {
      return next(new AppError('Session not found', 404));
    }

    const userId = req.user._id.toString();
    const isTeacher = session.teacher.toString() === userId;
    const isLearner = session.learner.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isTeacher && !isLearner && !isAdmin) {
      return next(new AppError('Forbidden: you are not part of this session', 403));
    }

    if (targetStatus === 'confirmed') {
      if (!isTeacher) {
        return next(new AppError('Forbidden: only the teacher can confirm a session', 403));
      }
      if (session.status !== 'pending') {
        return next(new AppError(`Cannot confirm a session in '${session.status}' state`, 400));
      }
    } else if (targetStatus === 'completed') {
      if (!isTeacher && !isLearner) {
        return next(
          new AppError('Forbidden: only session participants can mark it completed', 403)
        );
      }
      if (session.status !== 'confirmed') {
        return next(new AppError('Only confirmed sessions can be marked completed', 400));
      }
      const startLocal = buildLocalDateTime(session.date, session.startTime);
      const endLocal = new Date(startLocal.getTime() + session.durationMinutes * 60 * 1000);
      if (new Date() < endLocal) {
        return next(
          new AppError('Session can only be marked completed after its scheduled end time', 400)
        );
      }
    } else if (targetStatus === 'cancelled') {
      if (!['pending', 'confirmed'].includes(session.status)) {
        return next(new AppError(`Cannot cancel a session in '${session.status}' state`, 400));
      }
    } else {
      return next(new AppError('Invalid status transition requested', 400));
    }

    session.status = targetStatus;
    await session.save();

    await session.populate('teacher', 'name email department averageRating');
    await session.populate('learner', 'name email department averageRating');
    await session.populate('skill', 'name category');

    res.status(200).json({
      success: true,
      message: `Session status updated to '${targetStatus}'`,
      data: { session },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/sessions/:id/attachments
 */
const uploadAttachment = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        await fs.promises.unlink(req.file.path).catch(() => {});
      }
      return next(new AppError('Session not found', 404));
    }

    const userId = req.user._id.toString();
    const isParticipant =
      session.teacher.toString() === userId || session.learner.toString() === userId;

    if (!isParticipant) {
      if (req.file && req.file.path && fs.existsSync(req.file.path)) {
        await fs.promises.unlink(req.file.path).catch(() => {});
      }
      return next(
        new AppError('Forbidden: only session participants can upload attachments', 403)
      );
    }

    if (!req.file) {
      return next(new AppError('Please attach a file using the "file" form field', 400));
    }

    session.attachments.push({
      filename: req.file.filename,
      originalName: req.file.originalname,
      mimetype: req.file.mimetype,
      path: req.file.path,
      size: req.file.size,
      uploadedBy: req.user._id,
    });

    await session.save();

    const attachment = session.attachments[session.attachments.length - 1];
    res.status(201).json({
      success: true,
      message: 'Attachment uploaded successfully',
      data: { attachment, sessionId: session._id },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions/:id/attachments/:fileId
 * Streams file via fs.createReadStream().pipe(res) with error handling.
 */
const downloadAttachment = async (req, res, next) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) {
      return next(new AppError('Session not found', 404));
    }

    const userId = req.user._id.toString();
    const isAuthorized =
      session.teacher.toString() === userId ||
      session.learner.toString() === userId ||
      req.user.role === 'admin';

    if (!isAuthorized) {
      return next(
        new AppError('Forbidden: you do not have access to this session attachment', 403)
      );
    }

    const attachment = session.attachments.id(req.params.fileId);
    if (!attachment) {
      return next(new AppError('Attachment not found on this session', 404));
    }

    const safeFilePath = path.resolve(UPLOAD_DIR, path.basename(attachment.filename));
    try {
      await fs.promises.access(safeFilePath, fs.constants.R_OK);
    } catch {
      return next(new AppError('Attachment file is missing from server storage', 404));
    }

    const downloadName = (attachment.originalName || attachment.filename).replace(/["\r\n]/g, '');
    res.setHeader('Content-Type', attachment.mimetype || 'application/octet-stream');
    res.setHeader('Content-Disposition', `attachment; filename="${downloadName}"`);

    const readStream = fs.createReadStream(safeFilePath);
    readStream.on('error', (streamErr) => {
      if (!res.headersSent) {
        return next(new AppError('Error reading attachment stream', 500));
      }
      res.destroy(streamErr);
    });

    readStream.pipe(res);
  } catch (err) {
    next(err);
  }
};

/**
 * GET /api/sessions/export/csv
 * Uses Node.js Transform stream to pipe the user's session history as downloadable CSV.
 */
const exportSessionsCsv = async (req, res, next) => {
  try {
    const filter =
      req.user.role === 'admin'
        ? {}
        : { $or: [{ teacher: req.user._id }, { learner: req.user._id }] };

    const sessions = await Session.find(filter)
      .populate('teacher', 'name email')
      .populate('learner', 'name email')
      .populate('skill', 'name category')
      .sort({ date: 1, startTime: 1 })
      .lean();

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="skillswap-sessions.csv"');

    let headerEmitted = false;
    const headerRow =
      'SessionID,Date,StartTime,DurationMinutes,Skill,Category,Teacher,Learner,Mode,Status,Notes\n';

    const csvTransform = new Transform({
      objectMode: true,
      transform(session, encoding, callback) {
        try {
          if (!headerEmitted) {
            this.push(headerRow);
            headerEmitted = true;
          }
          const dateStr = session.date
            ? new Date(session.date).toISOString().slice(0, 10)
            : '';
          const row = [
            session._id,
            dateStr,
            session.startTime,
            session.durationMinutes,
            session.skill?.name || '',
            session.skill?.category || '',
            session.teacher?.name || '',
            session.learner?.name || '',
            session.mode,
            session.status,
            session.notes || '',
          ]
            .map(escapeCsvCell)
            .join(',');

          callback(null, `${row}\n`);
        } catch (err) {
          callback(err);
        }
      },
      flush(callback) {
        if (!headerEmitted) {
          this.push(headerRow);
          headerEmitted = true;
        }
        callback();
      },
    });

    const sourceStream = Readable.from(sessions);

    sourceStream.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });

    csvTransform.on('error', (err) => {
      if (!res.headersSent) next(err);
      else res.destroy(err);
    });

    sourceStream.pipe(csvTransform).pipe(res);
  } catch (err) {
    next(err);
  }
};

module.exports = {
  bookSession,
  getSessions,
  updateSessionStatus,
  uploadAttachment,
  downloadAttachment,
  exportSessionsCsv,
};
