import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middlewares/auth.accessToken.middleware';
import { ApiError } from '../middlewares/error.middleware';
import { getJakartaTodayISO } from '../utils/jakartaDate';
import { createCheckin as createCheckinService, getCheckinCalendar as getCheckinCalendarService } from '../services/checkin.service';
import { mysqlPool } from '../config/mysql';

async function resolveUserIdFromUuid(userUuid: string): Promise<number> {
  if (!userUuid || userUuid.trim().length === 0) {
    throw new ApiError({
      code: 'UNAUTHORIZED',
      statusCode: 401,
      message: 'Invalid user identity',
    });
  }

  const connection = await mysqlPool.getConnection();
  try {
    const [rows] = await connection.query(
      `
      SELECT id
      FROM users
      WHERE uuid = ?
      LIMIT 1
      `,
      [userUuid],
    );

    const list = Array.isArray(rows) ? (rows as Array<{ id?: unknown }>) : [];
    const rawId = list[0]?.id;

    const userId = typeof rawId === 'number' ? rawId : typeof rawId === 'bigint' ? Number(rawId) : undefined;

    if (!userId || !Number.isInteger(userId) || userId <= 0) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'User not found for access token',
      });
    }

    return userId;
  } finally {
    connection.release();
  }
}

export async function createCheckin(req: Request, res: Response): Promise<void> {
  const requestId = (req.headers['x-request-id'] as string | undefined) ?? undefined;

  const authedReq = req as AuthenticatedRequest;

  const userUuid = authedReq.auth?.userUuid;
  if (!userUuid) {
    throw new ApiError({
      code: 'UNAUTHORIZED',
      statusCode: 401,
      message: 'Missing or invalid access token',
      details: { requestId },
    });
  }

  const todayIso = getJakartaTodayISO();

  const userId = await resolveUserIdFromUuid(userUuid);

  const result = await createCheckinService(userId, todayIso);

  res.status(201).json({
    success: true,
    data: {
      xpEarned: result.xpEarned,
      totalXp: result.totalXp,
      streakCount: result.streakCount,
      streakBest: result.streakBest,
      levelId: result.levelId,
      levelUp: result.levelUp,
      nextLevelId: result.nextLevelId,
      checkinDate: todayIso,
    },
    requestId,
  });
}

export async function getCheckinCalendar(req: Request, res: Response): Promise<void> {
  const requestId = (req.headers['x-request-id'] as string | undefined) ?? undefined;

  const authedReq = req as AuthenticatedRequest;

  const userUuid = authedReq.auth?.userUuid;
  if (!userUuid) {
    throw new ApiError({
      code: 'UNAUTHORIZED',
      statusCode: 401,
      message: 'Missing or invalid access token',
      details: { requestId },
    });
  }

  const endIsoDate = getJakartaTodayISO();
  const days = 30;

  const userId = await resolveUserIdFromUuid(userUuid);

  const calendar = await getCheckinCalendarService(userId, endIsoDate, days);

  res.status(200).json({
    success: true,
    data: {
      endIsoDate,
      days,
      items: calendar,
    },
    requestId,
  });
}
