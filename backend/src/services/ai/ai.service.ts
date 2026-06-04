import { ApiError } from '../../middlewares/error.middleware';
import { env } from '../../config/env';
import { mysqlPool } from '../../config/mysql';
import { ensureRedisConnected, redisClient } from '../../config/redis';

export type AiChatMessage = {
  role: 'user' | 'assistant' | 'system';
  content: string;
};

export type AiChatSseResult = {
  systemPrompt: string;
};

function validateMessage(message: string): string {
  const trimmed = message.trim();
  if (trimmed.length === 0) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'Message is required',
    });
  }
  if (trimmed.length > 4000) {
    throw new ApiError({
      code: 'VALIDATION_ERROR',
      statusCode: 400,
      message: 'Message too long',
    });
  }
  return trimmed;
}

type UserContext = {
  levelNameEn: string;
  levelBadgeColor: string;
  weightLatestKg: number | null;
  pushupLatest: number | null;
  pushupMilestone: number | null;
};

async function resolveUserContext(userUuid: string): Promise<UserContext> {
  await mysqlPool.query('SELECT 1 AS ok');

  const connection = await mysqlPool.getConnection();
  try {
    const [rows] = await connection.query(
      `
      SELECT
        u.level_id,
        l.name_en,
        l.badge_color,
        (
          SELECT pe.value
          FROM progress_entries pe
          WHERE pe.user_id = u.id AND pe.metric_type = 'weight'
          ORDER BY pe.recorded_at DESC, pe.created_at DESC, pe.id DESC
          LIMIT 1
        ) AS weight_latest,
        (
          SELECT pe.value
          FROM progress_entries pe
          WHERE pe.user_id = u.id AND pe.metric_type = 'pushup'
          ORDER BY pe.recorded_at DESC, pe.created_at DESC, pe.id DESC
          LIMIT 1
        ) AS pushup_latest
      FROM users u
      JOIN levels l ON l.id = u.level_id
      WHERE u.uuid = ?
      LIMIT 1
      `,
      [userUuid],
    );

    const list = Array.isArray(rows) ? (rows as unknown[]) : [];
    const r = list[0] as any;

    if (!r) {
      throw new ApiError({
        code: 'UNAUTHORIZED',
        statusCode: 401,
        message: 'User context not found',
      });
    }

    const weightLatestKg = typeof r.weight_latest === 'number' ? r.weight_latest : r.weight_latest === null ? null : Number(r.weight_latest);
    const pushupLatest = typeof r.pushup_latest === 'number' ? r.pushup_latest : r.pushup_latest === null ? null : Number(r.pushup_latest);

    const pushupMilestone = typeof pushupLatest === 'number' && Number.isFinite(pushupLatest) ? Math.floor(pushupLatest / 10) * 10 : null;

    return {
      levelNameEn: String(r.name_en),
      levelBadgeColor: String(r.badge_color),
      weightLatestKg: weightLatestKg ?? null,
      pushupLatest: pushupLatest ?? null,
      pushupMilestone,
    };
  } finally {
    connection.release();
  }
}

function buildSystemPrompt(ctx: UserContext): string {
  const weightText = ctx.weightLatestKg === null ? 'unknown' : `${ctx.weightLatestKg.toFixed(1)} kg`;
  const pushupsText = ctx.pushupLatest === null ? 'unknown' : `${ctx.pushupLatest} reps`;
  const milestoneText = ctx.pushupMilestone === null ? 'unknown' : `${ctx.pushupMilestone} reps`;

  return [
    'You are Kaizenix AI Coach. You are fitness-focused, concise, and safety-first.',
    'You must never provide medical diagnosis. If a request is potentially dangerous, advise consulting a qualified professional.',
    'Always respond in Markdown.',
    '',
    `User tier: ${ctx.levelNameEn} (badge color: ${ctx.levelBadgeColor}).`,
    `Latest weight: ${weightText}.`,
    `Latest push-ups: ${pushupsText}.`,
    `Push-up milestone (approx): ${milestoneText}.`,
    '',
    'Ask clarifying questions only when necessary.',
    'Prefer actionable steps, warm-ups, form cues, and recovery guidance.',
  ].join('\n');
}

function getProvider(): 'openai' | 'gemini' {
  const p = env.AI_PROVIDER;
  if (p !== 'openai' && p !== 'gemini') return 'openai';
  return p;
}

export async function createAiChatSseStream(params: {
  userUuid: string;
  sessionId: string;
  message: string;
  onToken: (text: string) => Promise<void>;
  onDone: () => Promise<void>;
}): Promise<AiChatSseResult> {
  const { userUuid, sessionId, message, onToken, onDone } = params;
  const validatedMessage = validateMessage(message);

  let history: AiChatMessage[] = [];
  const provider = getProvider();

  try {
    await ensureRedisConnected();
    const key = `kaizenix:ai:session:${sessionId}`;
    const raw = await redisClient.get(key);
    if (raw) {
      const parsed = JSON.parse(raw) as AiChatMessage[];
      if (Array.isArray(parsed)) {
        history = parsed
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
          .slice(-12);
      }
    }
  } catch {
    // Redis unavailable: proceed without history.
  }

  const ctx = await resolveUserContext(userUuid);
  const systemPrompt = buildSystemPrompt(ctx);

  const inputHistory: AiChatMessage[] = [
    { role: 'system', content: systemPrompt },
    ...history,
    { role: 'user', content: validatedMessage },
  ];

  const openAiMessages = inputHistory.map((m) => {
    const role = m.role;
    return {
      role: role === 'system' ? ('system' as const) : role === 'user' ? ('user' as const) : ('assistant' as const),
      content: m.content,
    };
  });





  const persistHistory = async (assistantText: string): Promise<void> => {
    history = [...history, { role: 'user', content: validatedMessage }, { role: 'assistant', content: assistantText }].slice(-12);
    try {
      const key = `kaizenix:ai:session:${sessionId}`;
      const ttlSeconds = env.AI_SESSION_TTL_SECONDS;
      await ensureRedisConnected();
      await redisClient.set(key, JSON.stringify(history), { EX: ttlSeconds });
    } catch {
      // ignore
    }
  };

  try {
    if (provider === 'gemini') {
      const { GoogleGenerativeAI } = await import('@google/generative-ai');
      const genAI = new GoogleGenerativeAI(env.GEMINI_API_KEY);
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash', generationConfig: { temperature: 0.4 } });

      const promptText = inputHistory.map((m) => (m.role === 'system' ? m.content : `[${m.role}] ${m.content}`)).join('\n');

      const result = await model.generateContentStream(promptText);

      let assembled = '';
      for await (const chunk of result.stream as any) {
        const textPart =
          chunk?.text
            ? String(chunk.text)
            : chunk?.candidates?.[0]?.content?.parts?.[0]?.text
              ? String(chunk.candidates[0].content.parts[0].text)
              : '';
        if (textPart) {
          assembled += textPart;
          await onToken(textPart);
        }
      }

      await persistHistory(assembled);
    } else {
      const { OpenAI } = await import('openai');
      const openai = new OpenAI({ apiKey: env.OPENAI_API_KEY });

      const messages = inputHistory.map((m) => {
        if (m.role === 'system') {
          return { role: 'system' as const, content: m.content };
        }
        if (m.role === 'user') {
          return { role: 'user' as const, content: m.content };
        }
        return { role: 'assistant' as const, content: m.content };
      });


      const stream = await openai.chat.completions.create({
        model: 'gpt-4o-mini',
        messages,
        stream: true,
        temperature: 0.4,
      });

      let assembled = '';
      for await (const part of stream as any) {
        const token = part?.choices?.[0]?.delta?.content;
        if (typeof token === 'string' && token.length > 0) {
          assembled += token;
          await onToken(token);
        }
      }

      await persistHistory(assembled);
    }

    await onDone();
    return { systemPrompt };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    throw new ApiError({
      code: 'INTERNAL_ERROR',
      statusCode: 500,
      message: 'AI chat failed',
    });
  }
}

