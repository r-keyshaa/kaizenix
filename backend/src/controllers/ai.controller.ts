import type { Request, Response } from 'express';
import type { AuthenticatedRequest } from '../middlewares/auth.accessToken.middleware';
import { ApiError } from '../middlewares/error.middleware';
import { createAiChatSseStream } from '../services/ai/ai.service';
import { mysqlPool } from '../config/mysql';
import { v4 as uuidv4 } from 'uuid';

type AiChatRequestBody = {
  message: string;
  sessionId?: string;
};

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

function writeSse(res: Response, payload: { event?: string; data: unknown }): void {
  const { event, data } = payload;
  if (event) {
    res.write(`event: ${event}\n`);
  }
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export async function aiChatSseController(req: Request, res: Response): Promise<void> {
  const authedReq = req as AuthenticatedRequest;
  const userUuid = authedReq.auth?.userUuid;

  if (!userUuid) {
    throw new ApiError({
      code: 'UNAUTHORIZED',
      statusCode: 401,
      message: 'Missing or invalid access token',
    });
  }

  const body = (req.body ?? {}) as AiChatRequestBody;
  if (!body || typeof body !== 'object') {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'Request body is required',
    });
  }

  const message = typeof body.message === 'string' ? body.message : '';
  const sessionId = typeof body.sessionId === 'string' && body.sessionId.trim().length > 0 ? body.sessionId.trim() : uuidv4();

  if (typeof message !== 'string' || message.trim().length === 0) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'message is required',
    });
  }

  // Ensure SSE headers
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');

  // Flush initial comment to establish stream in some proxies.
  res.write(':ok\n\n');

  let userId: number;
  try {
    userId = await resolveUserIdFromUuid(userUuid);
  } catch (err) {
    writeSse(res, { event: 'error', data: { code: 'UNAUTHORIZED', message: err instanceof Error ? err.message : 'Unauthorized' } });
    res.end();
    return;
  }

  const onToken = async (text: string): Promise<void> => {
    // text chunk event
    writeSse(res, { event: 'chunk', data: { text } });
  };

  const onDone = async (): Promise<void> => {
    writeSse(res, { event: 'done', data: { ok: true, sessionId } });
    res.end();
  };

  try {
    const result = await createAiChatSseStream({
      userUuid,
      sessionId,
      message,
      onToken,
      onDone,
    });

    // In case provider finishes without onDone (defensive), ensure final event.
    writeSse(res, { event: 'meta', data: { systemPrompt: result.systemPrompt, userId } });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'AI chat failed';
    writeSse(res, { event: 'error', data: { code: 'INTERNAL_ERROR', message: msg, sessionId } });
    res.end();
  }
}

