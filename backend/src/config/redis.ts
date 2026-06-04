import { createClient, RedisClientType } from 'redis';

function getEnv(name: string, defaultValue: string): string {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  return raw;
}

export type RedisConfig = {
  url: string;
};

export const redisConfig: RedisConfig = {
  url: getEnv('REDIS_URL', 'redis://127.0.0.1:6379'),
};

export const redisClient: RedisClientType = createClient({
  url: redisConfig.url,
});

export async function ensureRedisConnected(): Promise<void> {
  // Safe to call multiple times; redis client manages connection state.
  if (!redisClient.isOpen) {
    await redisClient.connect();
  }
}
