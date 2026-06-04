"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.healthHandler = healthHandler;
const mysql_1 = require("../config/mysql");
const redis_1 = require("../config/redis");
async function healthHandler(req, res) {
    const requestId = req.headers['x-request-id'] ?? undefined;
    let mysqlOk = false;
    let redisOk = false;
    try {
        const [rows] = await mysql_1.mysqlPool.query('SELECT 1 AS ok');
        mysqlOk = Array.isArray(rows) && rows[0]?.ok !== undefined;
    }
    catch {
        mysqlOk = false;
    }
    try {
        await (0, redis_1.ensureRedisConnected)();
        const pong = await redis_1.redisClient.ping();
        redisOk = typeof pong === 'string' && pong.toUpperCase() === 'PONG';
    }
    catch {
        redisOk = false;
    }
    const ok = mysqlOk && redisOk;
    if (!ok) {
        res.status(503).json({
            success: false,
            service: 'kaizenix-backend',
            health: {
                database: { ok: mysqlOk },
                redis: { ok: redisOk },
            },
            requestId,
        });
        return;
    }
    res.status(200).json({
        success: true,
        service: 'kaizenix-backend',
        health: {
            database: { ok: mysqlOk },
            redis: { ok: redisOk },
        },
        requestId,
    });
}
//# sourceMappingURL=health.js.map