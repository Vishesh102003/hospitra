import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import { config } from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load env BEFORE other imports so top-level code in marketplace.js can read
// MESSAGE_BIRD_KEY / MONGODB_URI / SENDGRID_API_KEY etc.
const __dirname0 = dirname(fileURLToPath(import.meta.url));
config({ path: join(__dirname0, '.env') });

import contactRoutes from './routes/contact.js';
import marketplaceRoutes from './routes/marketplace.js';
import { flushAll } from './db/store.js';
import { disconnectMongo } from './db/mongo.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3001;

app.get('/sitemap.xml', (req, res) => {
  const sitemapPath = join(__dirname, '..', 'public', 'sitemap.xml');
  res.setHeader('Content-Type', 'application/xml');
  res.sendFile(sitemapPath, (err) => { if (err) res.status(404).send('Sitemap not found'); });
});

app.get('/robots.txt', (req, res) => {
  const robotsPath = join(__dirname, '..', 'public', 'robots.txt');
  res.setHeader('Content-Type', 'text/plain');
  res.sendFile(robotsPath, (err) => { if (err) res.status(404).send('robots.txt not found'); });
});

app.use(helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
}));

const allowedOrigins = [
  'http://localhost:8000',
  'http://localhost:5173',
  'https://hospitra.com',
  'https://www.hospitra.com',
  process.env.FRONTEND_URL,
].filter(Boolean);

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      callback(new Error('Not allowed by CORS'));
    }
  },
  credentials: true,
}));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 1500),
  standardHeaders: true,
  legacyHeaders: false,
  // Skip auth-protected dashboards & static uploads from the rate counter so
  // dashboards polling every few seconds don't hit the cap during normal use.
  skip: (req) => req.path === '/api/health' || req.path.startsWith('/uploads/'),
  message: { success: false, message: 'Too many requests, please try again later.' },
});

app.use(limiter);
app.use(morgan('combined'));
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// Serve uploaded media (provider photos/videos/banners)
app.use('/uploads', express.static(join(__dirname, '..', 'uploads'), {
  maxAge: '7d',
  immutable: true,
}));

app.get('/api/health', (req, res) => {
  res.json({
    success: true,
    message: 'Hospitra API is running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

app.use('/api/contact', contactRoutes);
app.use('/api/marketplace', marketplaceRoutes);

if (process.env.NODE_ENV === 'production') {
  const distPath = join(__dirname, '..', 'dist');
  app.use(express.static(distPath));
  app.get('*', (req, res) => {
    if (!req.path.startsWith('/api')) {
      res.sendFile(join(distPath, 'index.html'));
    }
  });
}

app.use((err, req, res, next) => {
  console.error('Server error:', err.message);
  res.status(err.status || 500).json({
    success: false,
    message: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message,
  });
});

app.use('/api/*', (req, res) => {
  res.status(404).json({ success: false, message: 'API endpoint not found' });
});

const server = app.listen(PORT, () => {
  console.log(`\n🚀 Hospitra API Server running on port ${PORT}`);
  console.log(`   Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`   Health: http://localhost:${PORT}/api/health\n`);
});

// Graceful shutdown — flush any pending in-memory writes to Mongo before exit
// so we never lose the last few seconds of activity.
async function shutdown(signal) {
  console.log(`\n${signal} received — flushing stores before exit...`);
  try {
    await flushAll();
    await disconnectMongo();
  } catch (err) {
    console.error('Shutdown error:', err.message);
  }
  server.close(() => process.exit(0));
  // Hard kill if we hang for >5s.
  setTimeout(() => process.exit(1), 5000).unref();
}
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

export default app;
