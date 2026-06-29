import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { Server } from 'socket.io';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
// Import routes
import authRoutes from './routes/auth.js';
import creditRoutes from './routes/credits.js';
import roomRoutes from './routes/rooms.js';
import adminRoutes from './routes/admin.js';
import statsRoutes from './routes/stats.js';
// Import socket
import { setupSocket } from './socket/handler.js';
// Import db to initialize
import './db/database.js';
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const app = express();
const server = createServer(app);
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'http://127.0.0.1:5174',
    'http://localhost:3000',
    ...(process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((origin) => origin.trim()) : []),
];
// Socket.IO
const io = new Server(server, {
    cors: {
        origin: allowedOrigins,
        methods: ['GET', 'POST'],
    },
});
// Middleware
app.use(cors({
    origin: allowedOrigins,
    credentials: true,
}));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
// Static uploads
app.use('/uploads', express.static(join(__dirname, '..', 'uploads')));
// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/credits', creditRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/stats', statsRoutes);
// Health check
app.get('/api/health', (_, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
});
// Setup WebSocket
setupSocket(io);
// Start server
const PORT = process.env.PORT || 3001;
const HOST = process.env.HOST || '0.0.0.0';
server.listen(Number(PORT), HOST, () => {
    console.log(`\n🏟️  eFootball Center Server`);
    console.log(`   API:    http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}/api`);
    console.log(`   Socket: ws://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}`);
    console.log(`   Ready for connections!\n`);
});
