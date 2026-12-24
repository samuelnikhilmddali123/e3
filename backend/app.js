const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const connectDB = require('./config/db');
const authRoutes = require('./routes/authRoutes');
const salesRoutes = require('./routes/salesRoutes');
const expenseRoutes = require('./routes/expenseRoutes');
const adminRoutes = require('./routes/adminRoutes');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const { getTodayIST, formatDateDisplay, TIMEZONE } = require('./utils/dateUtils');

const app = express();

// Trust Vercel / reverse proxy headers so rate limiting & IPs work accurately
app.set('trust proxy', 1);

// Security headers
app.use(helmet());

// CORS configuration (handles same-origin Vercel deployments + configured origins)
const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);
      if (allowedOrigins.includes(origin)) return callback(null, true);
      // Allow same-project Vercel preview/production URLs if set automatically
      if (process.env.VERCEL_URL && origin === `https://${process.env.VERCEL_URL}`) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsing
app.use(express.json({ limit: '100kb' }));

// Health check
app.get('/api/health', (_req, res) => {
  const today = getTodayIST();
  res.status(200).json({
    status: 'ok',
    service: 'ETHREE Food Court API',
    serverDate: {
      iso: today,
      display: formatDateDisplay(today),
      timezone: TIMEZONE,
    },
    configured: {
      mongoUri: Boolean(process.env.MONGODB_URI),
      jwtSecret: Boolean(process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 16),
    },
  });
});

// Ensure environment & cached MongoDB connection on API routes (serverless-safe)
app.use('/api', async (req, res, next) => {
  if (req.path === '/health') return next();

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 16) {
    return res.status(500).json({
      message: 'Server configuration error: JWT_SECRET must be set (min 16 characters).',
    });
  }

  try {
    await connectDB();
    return next();
  } catch (err) {
    console.error('Database connection error:', err.message);
    return res.status(503).json({
      message: 'Unable to connect to MongoDB. Please verify MONGODB_URI in environment variables.',
    });
  }
});

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/sales', salesRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/admin', adminRoutes);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
