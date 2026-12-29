const connectDB = require('../database/config/db');
const app = require('../backend/server');

let dbPromise = null;

async function ensureDB() {
  if (!dbPromise) {
    dbPromise = connectDB().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  return dbPromise;
}

module.exports = async (req, res) => {
  const url = req.url || '/';
  const needsDb = url.startsWith('/api') && !url.startsWith('/api/health');

  if (needsDb) {
    try {
      await ensureDB();
    } catch (err) {
      return res.status(500).json({
        success: false,
        message: `Database connection error: ${err.message}`,
        data: null,
      });
    }
  }

  return app(req, res);
};
