import { redisClient } from '../../config/redis';

export type TokenRevocationResult = {
  revoked: boolean;
};

const PREFIX = 'kaizenix:revoked-refresh:';

function getKey(refreshTokenJti: string): string {
  return `${PREFIX}${refreshTokenJti}`;
}

export function getRefreshTokenJti(refreshToken: string): string {
  // Use a deterministic hash of the refresh token as redis key material.
  // This avoids storing raw tokens in Redis.
  const crypto = require('crypto') as typeof import('crypto');
  const h = crypto.createHash('sha256').update(refreshToken).digest('hex');
  return h;
}

export async function revokeRefreshToken(refreshToken: string, expiresInSeconds: number): Promise<void> {
  const jti = getRefreshTokenJti(refreshToken);
  const key = getKey(jti);

  // Set with TTL equal to remaining refresh expiry to avoid unbounded storage.
  await redisClient.set(key, '1', {
    EX: Math.max(1, Math.floor(expiresInSeconds)),
  });
}

export async function isRefreshTokenRevoked(refreshToken: string): Promise<TokenRevocationResult> {
  const jti = getRefreshTokenJti(refreshToken);
  const key = getKey(jti);
  const v = await redisClient.get(key);
  return { revoked: v !== null };
}

export async function ensureRedisReady(): Promise<void> {
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
}
