import db from '../db/database.js';
import { releaseCredits } from './escrow.js';
import { createNotification, getGlobalIo } from './notification.js';

export function startScheduler() {
  console.log('⏰ Starting Match & Room Scheduler...');
  
  // Run scheduler check every 60 seconds
  setInterval(async () => {
    try {
      await checkAutoClaims();
    } catch (error) {
      console.error('Scheduler error:', error);
    }
  }, 60000);
}

/**
 * Auto-claim match results after 2 hours of no response
 */
async function checkAutoClaims() {
  const io = getGlobalIo();
  
  // Find rooms in confirming state where claim time is older than 2 hours
  const disputedRooms = db.prepare(`
    SELECT r.*, 
      c.username as creator_username,
      o.username as opponent_username
    FROM rooms r
    LEFT JOIN users c ON r.creator_id = c.id
    LEFT JOIN users o ON r.opponent_id = o.id
    WHERE r.status = 'confirming'
      AND r.claimed_winner_id IS NOT NULL
      AND r.claimed_at IS NOT NULL
      AND r.claimed_at <= datetime('now', '-2 hours')
  `).all() as any[];

  for (const room of disputedRooms) {
    console.log(`[Auto-Claim] Room #${room.id} (${room.room_code}) is being auto-claimed by user #${room.claimed_winner_id}`);
    
    // Release credits to the claimed winner
    const success = releaseCredits(room.id, room.claimed_winner_id);
    if (!success) continue;

    // Post system message
    const msgResult = db.prepare(`
      INSERT INTO chat_messages (room_id, user_id, message, type)
      VALUES (?, NULL, 'หมดเวลารอบคัดค้านผลการแข่งขัน ระบบตัดสินให้ผู้ส่งผลคนแรกเป็นฝ่ายชนะโดยอัตโนมัติ', 'system')
    `).run(room.id);

    const systemMsg = db.prepare(`
      SELECT m.*, u.username, u.display_name, u.avatar_url, u.role
      FROM chat_messages m
      LEFT JOIN users u ON m.user_id = u.id
      WHERE m.id = ?
    `).get(msgResult.lastInsertRowid);

    // Emit socket events
    if (io) {
      const payload = { roomId: room.id };
      io.to(`room-${room.id}`).emit('room-updated', payload);
      io.to(`user-${room.creator_id}`).emit('room-updated', payload);
      if (room.opponent_id) {
        io.to(`user-${room.opponent_id}`).emit('room-updated', payload);
      }
      io.emit('rooms-updated', payload);
      io.to(`room-${room.id}`).emit('new-message', systemMsg);
    }

    // Send notifications to both players
    const winnerId = room.claimed_winner_id;
    const loserId = room.creator_id === winnerId ? room.opponent_id : room.creator_id;

    createNotification(
      winnerId,
      '🏆 ชนะการแข่งขันโดยอัตโนมัติ',
      `ระบบหมดเวลารับการคัดค้านในห้อง #${room.room_code} และตัดสินให้คุณชนะ ได้รับเงินรางวัลเรียบร้อย`
    );

    if (loserId) {
      createNotification(
        loserId,
        '⚠️ หมดเวลารายงานผลการแข่ง',
        `หมดเวลารายงานหรือคัดค้านผลห้อง #${room.room_code} ระบบจึงตัดสินสิทธิ์ชนะให้คู่แข่ง`
      );
    }
  }
}
