const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const connectDB = require('../database/config/db');
const { errorHandler, AppError } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const skillRoutes = require('./routes/skillRoutes');
const listingRoutes = require('./routes/listingRoutes');
const matchRoutes = require('./routes/matchRoutes');
const sessionRoutes = require('./routes/sessionRoutes');
const reviewRoutes = require('./routes/reviewRoutes');

const app = express();

// Trust reverse proxy headers on Render / Railway / cloud hosts
app.set('trust proxy', 1);

const allowedOrigins = process.env.CLIENT_ORIGIN
  ? process.env.CLIENT_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : [];

// Core middleware
app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(cookieParser());
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));

// Static frontend assets (served from ../frontend)
const FRONTEND_DIR = path.join(__dirname, '..', 'frontend');
app.use(express.static(FRONTEND_DIR));

// Health check
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'SkillSwap API is running',
    data: {
      status: 'healthy',
      environment: process.env.NODE_ENV || 'development',
      timestamp: new Date().toISOString(),
    },
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/skills', skillRoutes);
app.use('/api/listings', listingRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/sessions', sessionRoutes);
app.use('/api/reviews', reviewRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (req, res, next) => {
  next(new AppError(`API route not found: ${req.method} ${req.originalUrl}`, 404));
});

// Return 404 for missing animation assets so client fallback never gets index.html
app.use('/animations/*', (req, res) => {
  res.status(404).json({ success: false, message: 'Animation asset not found', data: null });
});

// Direct single-click source archive download
app.get('/download/skillswap.zip', async (req, res, next) => {
  try {
    const zipPath = path.join(__dirname, '..', 'SkillSwap_For_Friend.zip');
    const stat = await fs.promises.stat(zipPath).catch(() => null);
    if (!stat || !stat.isFile()) {
      return next(new AppError('SkillSwap_For_Friend.zip archive not found on server', 404));
    }

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', 'attachment; filename="SkillSwap_For_Friend.zip"');
    res.setHeader('Content-Length', stat.size);

    const stream = fs.createReadStream(zipPath);
    stream.on('error', (err) => {
      if (!res.headersSent) return next(err);
      res.destroy(err);
    });
    stream.pipe(res);
  } catch (err) {
    next(err);
  }
});

// Fallback for SPA/static pages
app.get('*', (req, res) => {
  res.sendFile(path.join(FRONTEND_DIR, 'index.html'));
});

// Central error handler
app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function startServer() {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`SkillSwap server listening on http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start SkillSwap server:', err.message);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = app;
