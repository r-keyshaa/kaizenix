"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCheckin = createCheckin;
exports.getCheckinCalendar = getCheckinCalendar;
const error_middleware_1 = require("../middlewares/error.middleware");
const jakartaDate_1 = require("../utils/jakartaDate");
const checkin_service_1 = require("../services/checkin.service");
const mysql_1 = require("../config/mysql");
async function resolveUserIdFromUuid(userUuid) {
    if (!userUuid || userUuid.trim().length === 0) {
        throw new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Invalid user identity',
        });
    }
    const connection = await mysql_1.mysqlPool.getConnection();
    try {
        const [rows] = await connection.query(`
      SELECT id
      FROM users
      WHERE uuid = ?
      LIMIT 1
      `, [userUuid]);
        const list = Array.isArray(rows) ? rows : [];
        const rawId = list[0]?.id;
        const userId = typeof rawId === 'number' ? rawId : typeof rawId === 'bigint' ? Number(rawId) : undefined;
        if (!userId || !Number.isInteger(userId) || userId <= 0) {
            throw new error_middleware_1.ApiError({
                code: 'UNAUTHORIZED',
                statusCode: 401,
                message: 'User not found for access token',
            });
        }
        return userId;
    }
    finally {
        connection.release();
    }
}
async function createCheckin(req, res) {
    const requestId = req.headers['x-request-id'] ?? undefined;
    const authedReq = req;
    const userUuid = authedReq.auth?.userUuid;
    if (!userUuid) {
        throw new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Missing or invalid access token',
            details: { requestId },
        });
    }
    const todayIso = (0, jakartaDate_1.getJakartaTodayISO)();
    const userId = await resolveUserIdFromUuid(userUuid);
    const result = await (0, checkin_service_1.createCheckin)(userId, todayIso);
    res.status(201).json({
        success: true,
        data: {
            xpEarned: result.xpEarned,
            totalXp: result.totalXp,
            streakCount: result.streakCount,
            streakBest: result.streakBest,
            levelId: result.levelId,
            levelUp: result.levelUp,
            nextLevelId: result.nextLevelId,
            checkinDate: todayIso,
        },
        requestId,
    });
}
async function getCheckinCalendar(req, res) {
    const requestId = req.headers['x-request-id'] ?? undefined;
    const authedReq = req;
    const userUuid = authedReq.auth?.userUuid;
    if (!userUuid) {
        throw new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Missing or invalid access token',
            details: { requestId },
        });
    }
    const endIsoDate = (0, jakartaDate_1.getJakartaTodayISO)();
    const days = 30;
    const userId = await resolveUserIdFromUuid(userUuid);
    const calendar = await (0, checkin_service_1.getCheckinCalendar)(userId, endIsoDate, days);
    res.status(200).json({
        success: true,
        data: {
            endIsoDate,
            days,
            items: calendar,
        },
        requestId,
    });
}
//# sourceMappingURL=checkin.controller.js.map