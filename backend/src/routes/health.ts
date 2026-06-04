import type { Request, Response } from 'express';
import { mysqlPool } from '../config/mysql';
import { ensureRedisConnected, redisClient } from '../config/redis';

export async function healthHandler(req: Request, res: Response): Promise<void> {
  const requestId = (req.headers['x-request-id'] as string | undefined) ?? undefined;

  let mysqlOk = false;
  let redisOk = false;

  try {
    const [rows] = await mysqlPool.query('SELECT 1 AS ok');
    mysqlOk = Array.isArray(rows) && (rows as Array<{ ok?: unknown }>)[0]?.ok !== undefined;
  } catch {
    mysqlOk = false;
  }

  try {
    await ensureRedisConnected();
    const pong = await redisClient.ping();
    redisOk = typeof pong === 'string' && pong.toUpperCase() === 'PONG';
  } catch {
    redisOk = false;
  }

  const ok = mysqlOk && redisOk;

  if (!ok) {
    res.status(503).json({
      success: false,
      service: 'kaizenix-backend',
      health: {
        database: { ok: mysqlOk },
        redis: { ok: redisOk },
      },
      requestId,
    });
    return;
  }

  res.status(200).json({
    success: true,
    service: 'kaizenix-backend',
    health: {
      database: { ok: mysqlOk },
      redis: { ok: redisOk },
    },
    requestId,
  });
}
