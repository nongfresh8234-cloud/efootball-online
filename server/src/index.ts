import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { existsSync } from 'fs';
import { mkdir, writeFile } from 'fs/promises';
import { randomUUID } from 'crypto';
import multer from 'multer';

// Dev Server Reload Trigger
// Import routes
import authRoutes from './routes/auth.js';
import creditRoutes from './routes/credits.js';
import roomRoutes from './routes/rooms.js';
import adminRoutes from './routes/admin.js';
import statsRoutes from './routes/stats.js';
import notificationRoutes from './routes/notifications.js';
import { authMiddleware } from './middleware/auth.js';
import { rateLimiter } from './middleware/rateLimit.js';
import { securityHeaders } from './middleware/security.js';

// Import socket
import { setupSocket } from './socket/handler.js';

// Import notification & scheduler services
import { setGlobalIo } from './services/notification.js';
import { startScheduler } from './services/scheduler.js';

// Import db to initialize
import './db/database.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const app = express();
const server = createServer(app);

function splitOrigins(value?: string) {
  return value
    ? value.split(',').map((origin) => origin.trim()).filter(Boolean)
    : [];
}

const allowedOrigins = new Set([
  'http://localhost:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
  'http://localhost:3000',
  ...splitOrigins(process.env.CORS_ORIGIN),
  ...splitOrigins(process.env.APP_ORIGIN),
  ...splitOrigins(process.env.PUBLIC_ORIGIN),
  ...splitOrigins(process.env.FRONTEND_ORIGIN),
]);

function isOriginAllowed(origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) {
  if (!origin || allowedOrigins.has('*') || allowedOrigins.has(origin)) {
    callback(null, true);
    return;
  }

  callback(null, false);
}

// Socket.IO
const io = new Server(server, {
  cors: {
    origin: isOriginAllowed,
    methods: ['GET', 'POST'],
    credentials: true,
  },
});

// Middleware
app.set('trust proxy', 1);
app.use(securityHeaders);
app.use((req: any, res, next) => {
  req.io = io;
  next();
});
app.use(cors({
  origin: isOriginAllowed,
  credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Multer Upload Configuration
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      cb(new Error('รองรับเฉพาะไฟล์รูปภาพเท่านั้น'));
      return;
    }
    cb(null, true);
  },
});

const imageSignatures = [
  { ext: 'png', mime: 'image/png', matches: (buffer: Buffer) => buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: 'jpg', mime: 'image/jpeg', matches: (buffer: Buffer) => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  { ext: 'gif', mime: 'image/gif', matches: (buffer: Buffer) => buffer.subarray(0, 6).toString('ascii') === 'GIF87a' || buffer.subarray(0, 6).toString('ascii') === 'GIF89a' },
  { ext: 'webp', mime: 'image/webp', matches: (buffer: Buffer) => buffer.subarray(0, 4).toString('ascii') === 'RIFF' && buffer.subarray(8, 12).toString('ascii') === 'WEBP' },
];

function getVerifiedImageType(buffer: Buffer) {
  return imageSignatures.find((signature) => signature.matches(buffer));
}

function runUpload(req: express.Request, res: express.Response, next: express.NextFunction) {
  upload.single('file')(req, res, (error) => {
    if (!error) {
      next();
      return;
    }

    if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(400).json({ error: 'ไฟล์รูปภาพต้องมีขนาดไม่เกิน 5MB' });
      return;
    }

    res.status(400).json({ error: error.message || 'อัปโหลดไฟล์ไม่สำเร็จ' });
  });
}

// Upload endpoint
app.post('/api/upload', authMiddleware, runUpload, async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'กรุณาอัปโหลดไฟล์' });
  }

  const imageType = getVerifiedImageType(req.file.buffer);
  if (!imageType || req.file.mimetype !== imageType.mime) {
    return res.status(400).json({ error: 'ไฟล์รูปภาพไม่ถูกต้องหรือชนิดไฟล์ไม่ตรงกัน' });
  }

  const uploadDir = join(__dirname, '..', 'uploads');
  await mkdir(uploadDir, { recursive: true });

  const filename = `${Date.now()}-${randomUUID()}.${imageType.ext}`;
  await writeFile(join(uploadDir, filename), req.file.buffer);

  res.json({ file_url: `/uploads/${filename}` });
});

// Static uploads
app.use('/uploads', express.static(join(__dirname, '..', 'uploads')));

const clientDistDir = process.env.CLIENT_DIST_DIR || join(__dirname, '..', '..', 'client', 'dist');
const clientIndexFile = join(clientDistDir, 'index.html');
if (existsSync(clientIndexFile)) {
  app.use(express.static(clientDistDir));
}

// API Rate Limiter: Max 200 requests per 1 minute for all API endpoints
app.use('/api', rateLimiter(60 * 1000, 200));

// Stricter Rate Limiter for Authentication: Max 20 requests per 1 minute
app.use('/api/auth', rateLimiter(60 * 1000, 20));

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/credits', creditRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stats', statsRoutes);
app.use('/api/notifications', notificationRoutes);

// Health check
app.get('/api/health', (_, res) => {
  res.json({ status: 'ok', time: new Date().toISOString() });
});

if (existsSync(clientIndexFile)) {
  app.use((req, res, next) => {
    if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/socket.io')) {
      next();
      return;
    }

    res.sendFile(clientIndexFile);
  });
}

// Setup WebSocket
setupSocket(io);

// Connect global Socket.IO and launch background scheduler
setGlobalIo(io);
startScheduler();

// Start server
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
server.listen(Number(PORT), HOST, () => {
  console.log(`\n🏟️  eFootball Center Server`);
  console.log(`   API:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/api`);
  console.log(`   Socket: ws://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
  console.log(`   Ready for connections!\n`);
});
