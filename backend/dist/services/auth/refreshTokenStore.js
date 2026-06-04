"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getRefreshTokenJti = getRefreshTokenJti;
exports.revokeRefreshToken = revokeRefreshToken;
exports.isRefreshTokenRevoked = isRefreshTokenRevoked;
exports.ensureRedisReady = ensureRedisReady;
const redis_1 = require("../../config/redis");
const PREFIX = 'kaizenix:revoked-refresh:';
function getKey(refreshTokenJti) {
    return `${PREFIX}${refreshTokenJti}`;
}
function getRefreshTokenJti(refreshToken) {
    // Use a deterministic hash of the refresh token as redis key material.
    // This avoids storing raw tokens in Redis.
    const crypto = require('crypto');
    const h = crypto.createHash('sha256').update(refreshToken).digest('hex');
    return h;
}
async function revokeRefreshToken(refreshToken, expiresInSeconds) {
    const jti = getRefreshTokenJti(refreshToken);
    const key = getKey(jti);
    // Set with TTL equal to remaining refresh expiry to avoid unbounded storage.
    await redis_1.redisClient.set(key, '1', {
        EX: Math.max(1, Math.floor(expiresInSeconds)),
    });
}
async function isRefreshTokenRevoked(refreshToken) {
    const jti = getRefreshTokenJti(refreshToken);
    const key = getKey(jti);
    const v = await redis_1.redisClient.get(key);
    return { revoked: v !== null };
}
async function ensureRedisReady() {
    if (!redis_1.redisClient.isOpen) {
        await redis_1.redisClient.connect();
    }
}
//# sourceMappingURL=refreshTokenStore.js.map