import { Server, Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import db from '../db/database.js';
import { sanitizeInput } from '../utils/sanitize.js';

const JWT_SECRET = process.env.JWT_SECRET || 'efootball-center-secret-key-2024';

interface AuthSocket extends Socket {
  userId?: number;
  username?: string;
  role?: string;
}

export function setupSocket(io: Server) {
  // Auth middleware for socket
  io.use((socket: AuthSocket, next) => {
    const token = socket.handshake.auth.token;
    if (!token) {
      return next(new Error('Authentication required'));
    }
    try {
      const decoded = jwt.verify(token, JWT_SECRET) as { userId: number };
      const user = db.prepare('SELECT id, username, role FROM users WHERE id = ?').get(decoded.userId) as any;
      if (!user) return next(new Error('User not found'));
      socket.userId = user.id;
      socket.username = user.username;
      socket.role = user.role;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  io.on('connection', (socket: AuthSocket) => {
    console.log(`🔌 User connected: ${socket.username} (${socket.userId})`);
    socket.join(`user-${socket.userId}`);
    
    // Update online status
    db.prepare('UPDATE users SET is_online = 1 WHERE id = ?').run(socket.userId);

    // Join room
    socket.on('join-room', (roomId: number) => {
      socket.join(`room-${roomId}`);
      console.log(`${socket.username} joined room-${roomId}`);
    });

    // Leave room
    socket.on('leave-room', (roomId: number) => {
      socket.leave(`room-${roomId}`);
    });

    // Send message
    socket.on('send-message', (data: { roomId: number; message: string; type?: 'text' | 'image' }, ack?: (response: { ok?: boolean; error?: string }) => void) => {
      const roomId = Number(data?.roomId);
      const rawMessage = typeof data?.message === 'string' ? data.message.trim() : '';
      const type = data?.type === 'image' ? 'image' : 'text';
      
      const message = type === 'text' ? sanitizeInput(rawMessage) : rawMessage;

      if (!Number.isFinite(roomId) || !message) {
        ack?.({ error: 'กรุณาพิมพ์ข้อความก่อนส่ง' });
        return;
      }

      const room = db.prepare('SELECT creator_id, opponent_id FROM rooms WHERE id = ?').get(roomId) as any;
      if (!room) {
        ack?.({ error: 'ไม่พบห้องนี้' });
        return;
      }

      if (socket.role !== 'admin' && room.creator_id !== socket.userId && room.opponent_id !== socket.userId) {
        ack?.({ error: 'ต้องเป็นผู้เล่นในห้องนี้ก่อนจึงจะแชทได้' });
        return;
      }
      
      // Save to database
      const result = db.prepare(`
        INSERT INTO chat_messages (room_id, user_id, message, type)
        VALUES (?, ?, ?, ?)
      `).run(roomId, socket.userId, message, type);

      const chatMsg = db.prepare(`
        SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
        FROM chat_messages m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE m.id = ?
      `).get(result.lastInsertRowid);

      // Broadcast to room
      io.to(`room-${roomId}`).emit('new-message', chatMsg);
      ack?.({ ok: true });
    });

    // Room update notification
    socket.on('room-update', (roomId: number) => {
      io.to(`room-${roomId}`).emit('room-updated', { roomId });
    });

    // Typing indicator
    socket.on('typing', (data: { roomId: number; isTyping: boolean }) => {
      socket.to(`room-${data.roomId}`).emit('user-typing', {
        userId: socket.userId,
        username: socket.username,
        isTyping: data.isTyping,
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      console.log(`🔌 User disconnected: ${socket.username}`);
      db.prepare('UPDATE users SET is_online = 0 WHERE id = ?').run(socket.userId);
    });
  });
}
