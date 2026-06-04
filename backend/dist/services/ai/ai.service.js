"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createAiChatSseStream = createAiChatSseStream;
const error_middleware_1 = require("../../middlewares/error.middleware");
const env_1 = require("../../config/env");
const mysql_1 = require("../../config/mysql");
const redis_1 = require("../../config/redis");
function validateMessage(message) {
    const trimmed = message.trim();
    if (trimmed.length === 0) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Message is required',
        });
    }
    if (trimmed.length > 4000) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Message too long',
        });
    }
    return trimmed;
}
async function resolveUserContext(userUuid) {
    await mysql_1.mysqlPool.query('SELECT 1 AS ok');
    const connection = await mysql_1.mysqlPool.getConnection();
    try {
        const [rows] = await connection.query(`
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
      `, [userUuid]);
        const list = Array.isArray(rows) ? rows : [];
        const r = list[0];
        if (!r) {
            throw new error_middleware_1.ApiError({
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
    }
    finally {
        connection.release();
    }
}
function buildSystemPrompt(ctx) {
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
function getProvider() {
    const p = env_1.env.AI_PROVIDER;
    if (p !== 'openai' && p !== 'gemini')
        return 'openai';
    return p;
}
async function createAiChatSseStream(params) {
    const { userUuid, sessionId, message, onToken, onDone } = params;
    const validatedMessage = validateMessage(message);
    let history = [];
    const provider = getProvider();
    try {
        await (0, redis_1.ensureRedisConnected)();
        const key = `kaizenix:ai:session:${sessionId}`;
        const raw = await redis_1.redisClient.get(key);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) {
                history = parsed
                    .filter((m) => m && (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string')
                    .slice(-12);
            }
        }
    }
    catch {
        // Redis unavailable: proceed without history.
    }
    const ctx = await resolveUserContext(userUuid);
    const systemPrompt = buildSystemPrompt(ctx);
    const inputHistory = [
        { role: 'system', content: systemPrompt },
        ...history,
        { role: 'user', content: validatedMessage },
    ].map((m) => ({ role: m.role, content: String(m.content) }));
    const persistHistory = async (assistantText) => {
        history = [...history, { role: 'user', content: validatedMessage }, { role: 'assistant', content: assistantText }].slice(-12);
        try {
            const key = `kaizenix:ai:session:${sessionId}`;
            const ttlSeconds = env_1.env.AI_SESSION_TTL_SECONDS;
            await (0, redis_1.ensureRedisConnected)();
            await redis_1.redisClient.set(key, JSON.stringify(history), { EX: ttlSeconds });
        }
        catch {
            // ignore
        }
    };
    try {
        if (provider === 'gemini') {
            const { GoogleGenerativeAI } = await Promise.resolve().then(() => __importStar(require('@google/generative-ai')));
            const genAI = new GoogleGenerativeAI(env_1.env.GEMINI_API_KEY);
            const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash', generationConfig: { temperature: 0.4 } });
            const promptText = inputHistory.map((m) => (m.role === 'system' ? m.content : `[${m.role}] ${m.content}`)).join('\n');
            const result = await model.generateContentStream(promptText);
            let assembled = '';
            for await (const chunk of result.stream) {
                const textPart = chunk?.text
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
        }
        else {
            const { OpenAI } = await Promise.resolve().then(() => __importStar(require('openai')));
            const openai = new OpenAI({ apiKey: env_1.env.OPENAI_API_KEY });
            const messages = inputHistory.map((m) => ({ role: m.role === 'system' ? 'system' : m.role, content: m.content }));
            const stream = await openai.chat.completions.create({
                model: 'gpt-4o-mini',
                messages,
                stream: true,
                temperature: 0.4,
            });
            let assembled = '';
            for await (const part of stream) {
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
    }
    catch (err) {
        if (err instanceof error_middleware_1.ApiError)
            throw err;
        throw new error_middleware_1.ApiError({
            code: 'INTERNAL_ERROR',
            statusCode: 500,
            message: 'AI chat failed',
        });
    }
}
//# sourceMappingURL=ai.service.js.map