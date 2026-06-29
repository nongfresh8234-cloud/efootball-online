import { Request, Response, NextFunction } from 'express';

const ipRequestMap = new Map<string, { count: number; resetTime: number }>();

/**
 * Clean up expired rate limiting entries periodically
 */
setInterval(() => {
  const now = Date.now();
  for (const [ip, data] of ipRequestMap.entries()) {
    if (now > data.resetTime) {
      ipRequestMap.delete(ip);
    }
  }
}, 60000); // every 1 minute

/**
 * Lightweight, dependency-free in-memory rate limiter middleware.
 */
export function rateLimiter(windowMs: number, maxRequests: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const clientData = ipRequestMap.get(ip);

    if (!clientData || now > clientData.resetTime) {
      ipRequestMap.set(ip, {
        count: 1,
        resetTime: now + windowMs
      });
      return next();
    }

    clientData.count++;
    if (clientData.count > maxRequests) {
      const retryAfter = Math.ceil((clientData.resetTime - now) / 1000);
      res.setHeader('Retry-After', String(retryAfter));
      return res.status(429).json({
        error: `กรุณาลองใหม่ในอีก ${retryAfter} วินาที (Rate Limit Exceeded)`
      });
    }

    next();
  };
}
