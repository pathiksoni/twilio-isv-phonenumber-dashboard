import express, { Express } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import compression from 'compression';
import dotenv from 'dotenv';
import { getDatabaseService, closeDatabaseService } from './services/database';
import { getCronScheduler } from './services/cron-scheduler';
import { errorHandler, notFoundHandler } from './middleware/errorHandler';
import { DEFAULT_CONFIG } from '../shared/constants';

// Import API routes
import healthRouter from './api/health';
import numbersRouter from './api/numbers';
import subaccountsRouter from './api/subaccounts';
import aggregatesRouter from './api/aggregates';
import authRouter from './api/auth';
import syncRouter from './api/sync';
import cronRouter from './api/cron';

// Load environment variables
dotenv.config();

// Configuration
const PORT = process.env.PORT || DEFAULT_CONFIG.PORT;
const NODE_ENV = process.env.NODE_ENV || 'development';
const CORS_ORIGIN = process.env.CORS_ORIGIN || 'http://localhost:3000';

// Initialize Express app
const app: Express = express();

// ============================================
// Middleware
// ============================================

// Security middleware
app.use(helmet());

// CORS configuration
app.use(
  cors({
    origin: CORS_ORIGIN.split(','),
    credentials: true,
  })
);

// Compression middleware
app.use(compression());

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Request logging middleware (simple)
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// ============================================
// API Routes
// ============================================

app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/sync', syncRouter);
app.use('/api/cron', cronRouter);
app.use('/api/numbers', numbersRouter);
app.use('/api/subaccounts', subaccountsRouter);
app.use('/api/aggregates', aggregatesRouter);

// Root endpoint
app.get('/', (_req, res) => {
  res.json({
    name: 'Twilio Number Explorer API',
    version: '3.0.0',
    status: 'running',
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      sync: '/api/sync',
      cron: '/api/cron',
      numbers: '/api/numbers',
      subaccounts: '/api/subaccounts',
      aggregates: '/api/aggregates',
    },
  });
});

// ============================================
// Error Handling
// ============================================

// 404 handler (must be after all routes)
app.use(notFoundHandler);

// Error handler (must be last)
app.use(errorHandler);

// ============================================
// Database Initialization
// ============================================

async function initializeDatabase(): Promise<void> {
  try {
    console.log('Initializing database...');
    const dbService = getDatabaseService();

    // Run migrations
    await dbService.migrate();

    console.log('Database initialized successfully');
  } catch (error) {
    console.error('Database initialization failed:', error);
    throw error;
  }
}

// ============================================
// Server Startup
// ============================================

async function startServer(): Promise<void> {
  try {
    // Initialize database
    await initializeDatabase();

    // Initialize cron scheduler
    const cronScheduler = getCronScheduler();
    cronScheduler.loadDefaultSchedules();

    // Start HTTP server
    const server = app.listen(PORT, () => {
      console.log('');
      console.log('='.repeat(50));
      console.log(`🚀 Twilio Number Explorer v3.0.0`);
      console.log(`📡 Server running on port ${PORT}`);
      console.log(`🌍 Environment: ${NODE_ENV}`);
      console.log(`🔍 API available at: http://localhost:${PORT}/api`);
      console.log('='.repeat(50));
      console.log('');
    });

    // Graceful shutdown handlers
    const gracefulShutdown = (signal: string) => {
      console.log(`\n${signal} received, shutting down gracefully...`);

      server.close(() => {
        console.log('HTTP server closed');

        // Stop all scheduled cron jobs
        cronScheduler.stopAll();

        // Close database connection
        closeDatabaseService();

        console.log('Shutdown complete');
        process.exit(0);
      });

      // Force shutdown after 10 seconds
      setTimeout(() => {
        console.error('Forced shutdown after timeout');
        process.exit(1);
      }, 10000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      console.error('Uncaught Exception:', error);
      process.exit(1);
    });

    process.on('unhandledRejection', (reason, promise) => {
      console.error('Unhandled Rejection at:', promise, 'reason:', reason);
      process.exit(1);
    });
  } catch (error) {
    console.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Start the server
startServer();

// Export app for testing
export { app };
