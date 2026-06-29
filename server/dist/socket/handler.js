import jwt from 'jsonwebtoken';
import db from '../db/database.js';
const JWT_SECRET = process.env.JWT_SECRET || 'efootball-center-secret-key-2024';
export function setupSocket(io) {
    // Auth middleware for socket
    io.use((socket, next) => {
        const token = socket.handshake.auth.token;
        if (!token) {
            return next(new Error('Authentication required'));
        }
        try {
            const decoded = jwt.verify(token, JWT_SECRET);
            const user = db.prepare('SELECT id, username FROM users WHERE id = ?').get(decoded.userId);
            if (!user)
                return next(new Error('User not found'));
            socket.userId = user.id;
            socket.username = user.username;
            next();
        }
        catch {
            next(new Error('Invalid token'));
        }
    });
    io.on('connection', (socket) => {
        console.log(`🔌 User connected: ${socket.username} (${socket.userId})`);
        // Update online status
        db.prepare('UPDATE users SET is_online = 1 WHERE id = ?').run(socket.userId);
        // Join room
        socket.on('join-room', (roomId) => {
            socket.join(`room-${roomId}`);
            console.log(`${socket.username} joined room-${roomId}`);
        });
        // Leave room
        socket.on('leave-room', (roomId) => {
            socket.leave(`room-${roomId}`);
        });
        // Send message
        socket.on('send-message', (data) => {
            const { roomId, message } = data;
            // Save to database
            const result = db.prepare(`
        INSERT INTO chat_messages (room_id, user_id, message, type)
        VALUES (?, ?, ?, 'text')
      `).run(roomId, socket.userId, message);
            const chatMsg = db.prepare(`
        SELECT m.*, u.username, u.display_name, u.avatar_url
        FROM chat_messages m
        LEFT JOIN users u ON m.user_id = u.id
        WHERE m.id = ?
      `).get(result.lastInsertRowid);
            // Broadcast to room
            io.to(`room-${roomId}`).emit('new-message', chatMsg);
        });
        // Room update notification
        socket.on('room-update', (roomId) => {
            io.to(`room-${roomId}`).emit('room-updated', { roomId });
        });
        // Typing indicator
        socket.on('typing', (data) => {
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
