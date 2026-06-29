import db from '../db/database.js';

/**
 * Lock credits from user's balance into escrow for a room
 */
export function lockCredits(userId: number, amount: number, roomId: number): boolean {
  const user = db.prepare('SELECT credits FROM users WHERE id = ?').get(userId) as any;
  if (!user || user.credits < amount) {
    return false;
  }

  const newBalance = user.credits - amount;

  const transaction = db.transaction(() => {
    db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, userId);
    
    db.prepare(`
      INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
      VALUES (?, 'escrow_lock', ?, ?, ?, 'completed', ?)
    `).run(userId, -amount, newBalance, `ROOM-${roomId}`, `กักเครดิตห้อง #${roomId}`);
  });

  transaction();
  return true;
}

/**
 * Calculate progressive commission fee based on room credit amount:
 * - 10 to 40 credits: 1 credit
 * - 41 to 100 credits: 3 credits
 * - 101 to 500 credits: 5 credits
 * - 501+ credits: 10 credits
 */
export function calculateCommissionFee(betAmount: number): number {
  if (betAmount >= 10 && betAmount <= 40) return 1;
  if (betAmount >= 41 && betAmount <= 100) return 3;
  if (betAmount >= 101 && betAmount <= 500) return 5;
  if (betAmount >= 501) return 10;
  return 1; // Fallback default minimum
}

/**
 * Release escrow credits to the winner
 */
export function releaseCredits(roomId: number, winnerId: number): boolean {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId) as any;
  if (!room) return false;

  const totalPayout = room.credit_amount * 2; // Both players' stakes
  const fee = calculateCommissionFee(room.credit_amount);
  const finalPayout = totalPayout - fee;

  const winner = db.prepare('SELECT credits FROM users WHERE id = ?').get(winnerId) as any;
  if (!winner) return false;

  const newBalance = winner.credits + finalPayout;

  const transaction = db.transaction(() => {
    // Credit the winner
    db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(newBalance, winnerId);
    
    db.prepare(`
      INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
      VALUES (?, 'payout', ?, ?, ?, 'completed', ?)
    `).run(winnerId, finalPayout, newBalance, `PAYOUT-${roomId}`, `ชนะห้อง #${room.room_code} (หักค่าธรรมเนียม ${fee} เครดิต)`);

    // Update room
    db.prepare(`UPDATE rooms SET winner_id = ?, status = 'completed', updated_at = datetime('now') WHERE id = ?`).run(winnerId, roomId);
  });

  transaction();
  return true;
}

/**
 * Refund credits to both players (e.g., room cancelled or expired)
 */
export function refundCredits(roomId: number): boolean {
  const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(roomId) as any;
  if (!room) return false;

  const transaction = db.transaction(() => {
    // Refund creator
    const creator = db.prepare('SELECT credits FROM users WHERE id = ?').get(room.creator_id) as any;
    const creatorNewBalance = creator.credits + room.credit_amount;
    db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(creatorNewBalance, room.creator_id);
    db.prepare(`
      INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
      VALUES (?, 'refund', ?, ?, ?, 'completed', ?)
    `).run(room.creator_id, room.credit_amount, creatorNewBalance, `REFUND-${roomId}`, `คืนเครดิตห้อง #${room.room_code}`);

    // Refund opponent if exists
    if (room.opponent_id) {
      const opponent = db.prepare('SELECT credits FROM users WHERE id = ?').get(room.opponent_id) as any;
      const opponentNewBalance = opponent.credits + room.credit_amount;
      db.prepare(`UPDATE users SET credits = ?, updated_at = datetime('now') WHERE id = ?`).run(opponentNewBalance, room.opponent_id);
      db.prepare(`
        INSERT INTO credit_transactions (user_id, type, amount, balance_after, reference_code, status, note)
        VALUES (?, 'refund', ?, ?, ?, 'completed', ?)
      `).run(room.opponent_id, room.credit_amount, opponentNewBalance, `REFUND-${roomId}`, `คืนเครดิตห้อง #${room.room_code}`);
    }

    // Update room status
    db.prepare(`UPDATE rooms SET status = 'cancelled', updated_at = datetime('now') WHERE id = ?`).run(roomId);
  });

  transaction();
  return true;
}
