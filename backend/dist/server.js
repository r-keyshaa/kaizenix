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
const app_1 = require("./app");
const mysql_1 = require("./config/mysql");
const redis_1 = require("./config/redis");
function getEnvNumber(name, defaultValue) {
    const raw = process.env[name];
    if (raw === undefined || raw === '')
        return defaultValue;
    const n = Number(raw);
    if (!Number.isFinite(n))
        return defaultValue;
    return n;
}
function getEnvString(name, defaultValue) {
    const raw = process.env[name];
    if (raw === undefined || raw === '')
        return defaultValue;
    return raw;
}
const port = getEnvNumber('PORT', 3000);
const host = getEnvString('HOST', '0.0.0.0');
async function warmup() {
    // Establish connectivity early, but do not hard-fail so that /health can still respond.
    try {
        await mysql_1.mysqlPool.query('SELECT 1 AS ok');
        // eslint-disable-next-line no-console
        console.log('MySQL warmup: OK');
    }
    catch (err) {
        // eslint-disable-next-line no-console
        console.error('MySQL warmup: FAILED', err);
    }
    try {
        await (0, redis_1.ensureRedisConnected)();
        // eslint-disable-next-line no-console
        console.log('Redis warmup: OK');
    }
    catch (err) {
        // eslint-disable-next-line no-console
        console.error('Redis warmup: FAILED', err);
    }
}
async function main() {
    await warmup();
    const server = app_1.app.listen(port, host, () => {
        // eslint-disable-next-line no-console
        console.log(`Kaizenix backend listening on http://${host}:${port}`);
    });
    const shutdown = async (signal) => {
        // eslint-disable-next-line no-console
        console.log(`Received ${signal}. Shutting down...`);
        server.close(async (err) => {
            if (err) {
                // eslint-disable-next-line no-console
                console.error('Error during server close:', err);
            }
            try {
                await mysql_1.mysqlPool.end();
            }
            catch (e) {
                // eslint-disable-next-line no-console
                console.error('Error during MySQL pool shutdown:', e);
            }
            // Redis client is optional here; close only if open.
            try {
                // Lazy import to avoid circular deps
                const redisModule = await Promise.resolve().then(() => __importStar(require('./config/redis')));
                const redisClient = redisModule.redisClient;
                if (redisClient.isOpen) {
                    await redisClient.quit();
                }
            }
            catch (e) {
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
//# sourceMappingURL=server.js.map