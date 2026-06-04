import { app } from './app';
import { mysqlPool } from './config/mysql';
import { ensureRedisConnected } from './config/redis';

function getEnvNumber(name: string, defaultValue: number): number {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  const n = Number(raw);
  if (!Number.isFinite(n)) return defaultValue;
  return n;
}

function getEnvString(name: string, defaultValue: string): string {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return defaultValue;
  return raw;
}

const port = getEnvNumber('PORT', 3000);
const host = getEnvString('HOST', '0.0.0.0');

async function warmup(): Promise<void> {
  // Establish connectivity early, but do not hard-fail so that /health can still respond.
  try {
    await mysqlPool.query('SELECT 1 AS ok');
    // eslint-disable-next-line no-console
    console.log('MySQL warmup: OK');
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('MySQL warmup: FAILED', err);
  }

  try {
    await ensureRedisConnected();
    // eslint-disable-next-line no-console
    console.log('Redis warmup: OK');
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error('Redis warmup: FAILED', err);
  }
}

async function main(): Promise<void> {
  await warmup();

  const server = app.listen(port, host, () => {
    // eslint-disable-next-line no-console
    console.log(`Kaizenix backend listening on http://${host}:${port}`);
  });

  const shutdown = async (signal: string): Promise<void> => {
    // eslint-disable-next-line no-console
    console.log(`Received ${signal}. Shutting down...`);

    server.close(async (err) => {
      if (err) {
        // eslint-disable-next-line no-console
        console.error('Error during server close:', err);
      }

      try {
        await mysqlPool.end();
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Error during MySQL pool shutdown:', e);
      }

      // Redis client is optional here; close only if open.
      try {
        // Lazy import to avoid circular deps
        const redisModule = await import('./config/redis');
        const redisClient = redisModule.redisClient;
        if (redisClient.isOpen) {
          await redisClient.quit();
        }
      } catch (e) {
        // eslint-disable-next-line no-console
        console.error('Error during Redis shutdown:', e);
      }

      process.exit(0);
    });
  };

  process.on('SIGINT', () => {
    void shutdown('SIGINT');
  });

  process.on('SIGTERM', () => {
    void shutdown('SIGTERM');
  });
}

void main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal startup error:', err);
  process.exit(1);
});
