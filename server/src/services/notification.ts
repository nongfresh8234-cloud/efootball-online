import db from '../db/database.js';

let globalIo: any = null;

export function setGlobalIo(io: any) {
  globalIo = io;
}

export function getGlobalIo() {
  return globalIo;
}

export function createNotification(userId: number, title: string, message: string) {
  try {
    const result = db.prepare(`
      INSERT INTO notifications (user_id, title, message)
      VALUES (?, ?, ?)
    `).run(userId, title, message);

    const notification = db.prepare('SELECT * FROM notifications WHERE id = ?').get(result.lastInsertRowid);

    if (globalIo) {
      globalIo.to(`user-${userId}`).emit('new-notification', notification);
    }
    return notification;
  } catch (err) {
    console.error('Failed to create notification:', err);
    return null;
  }
}
