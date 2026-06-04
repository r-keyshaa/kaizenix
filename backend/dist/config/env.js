"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
function requireEnv(name) {
    const value = process.env[name];
    if (value === undefined || value.trim().length === 0) {
        throw new Error(`Missing required environment variable: ${name}`);
    }
    return value;
}
function getEnv(name, defaultValue) {
    const value = process.env[name];
    if (value === undefined || value.trim().length === 0)
        return defaultValue;
    return value;
}
function getEnvNumber(name, defaultValue) {
    const raw = process.env[name];
    if (raw === undefined || raw.trim().length === 0)
        return defaultValue;
    const n = Number(raw);
    if (!Number.isFinite(n))
        return defaultValue;
    return n;
}
exports.env = {
    NODE_ENV: getEnv('NODE_ENV', 'development'),
    // Server
    PORT: getEnvNumber('PORT', 3000),
    HOST: getEnv('HOST', '0.0.0.0'),
    // JWT
    ACCESS_TOKEN_SECRET: requireEnv('ACCESS_TOKEN_SECRET'),
    REFRESH_TOKEN_SECRET: requireEnv('REFRESH_TOKEN_SECRET'),
    ACCESS_TOKEN_EXPIRY_SECONDS: getEnvNumber('ACCESS_TOKEN_EXPIRY_SECONDS', 900), // 15m
    REFRESH_TOKEN_EXPIRY_SECONDS: getEnvNumber('REFRESH_TOKEN_EXPIRY_SECONDS', 7 * 24 * 60 * 60), // 7d
    // Deterministic AES for encrypted email at rest
    EMAIL_ENC_KEY_32B: requireEnv('EMAIL_ENC_KEY_32B'),
    EMAIL_ENC_HMAC_KEY_32B: requireEnv('EMAIL_ENC_HMAC_KEY_32B'),
    // MySQL
    MYSQL_DATABASE: getEnv('MYSQL_DATABASE', 'kaizenix'),
    // Redis
    REDIS_URL: getEnv('REDIS_URL', 'redis://127.0.0.1:6379'),
    // Firebase Admin (service account is typically loaded from GOOGLE_APPLICATION_CREDENTIALS)
    FIREBASE_PROJECT_ID: requireEnv('FIREBASE_PROJECT_ID'),
    // OpenAI / Gemini
    AI_PROVIDER: getEnv('AI_PROVIDER', 'openai'), // 'openai' | 'gemini'
    OPENAI_API_KEY: getEnv('OPENAI_API_KEY', ''),
    GEMINI_API_KEY: getEnv('GEMINI_API_KEY', ''),
    // Session history
    AI_SESSION_TTL_SECONDS: getEnvNumber('AI_SESSION_TTL_SECONDS', 60 * 60 * 24 * 3), // 3 days
};
//# sourceMappingURL=env.js.map