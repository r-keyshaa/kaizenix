"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createCheckin = createCheckin;
exports.getCheckinCalendar = getCheckinCalendar;
exports.getYearConsistency = getYearConsistency;
const mysql_1 = require("../config/mysql");
const error_middleware_1 = require("../middlewares/error.middleware");
const jakartaDate_1 = require("../utils/jakartaDate");
async function getLevels(connection) {
    const [rows] = await connection.query(`
    SELECT id, min_xp, max_xp
    FROM levels
    ORDER BY id ASC
    `);
    const typed = [];
    for (const r of rows) {
        typed.push({
            id: Number(r.id),
            min_xp: Number(r.min_xp),
            max_xp: Number(r.max_xp),
        });
    }
    return typed;
}
function determineLevelIdFromTotalXp(levels, totalXp) {
    for (const lvl of levels) {
        if (totalXp >= lvl.min_xp && totalXp <= lvl.max_xp)
            return lvl.id;
    }
    const last = levels[levels.length - 1];
    return last ? last.id : 1;
}
function determineNextLevelId(levels, currentLevelId, totalXp) {
    const currentIndex = levels.findIndex((l) => l.id === currentLevelId);
    if (currentIndex < 0)
        return null;
    for (let i = currentIndex + 1; i < levels.length; i += 1) {
        const candidate = levels[i];
        if (candidate === undefined) {
            continue;
        }
        if (totalXp >= candidate.min_xp && totalXp <= candidate.max_xp)
            return candidate.id;
    }
    return null;
}
async function createCheckin(userId, checkinDateIso) {
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid user id',
        });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(checkinDateIso)) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid checkin_date',
        });
    }
    // WIB rule: checkinDateIso should already be computed in Asia/Jakarta by controller.
    // Enforce one check-in per day via UNIQUE (user_id, checkin_date).
    const connection = await mysql_1.mysqlPool.getConnection();
    try {
        await connection.beginTransaction();
        // Lock user row for consistent streak/xp updates.
        const [userRows] = await connection.query(`
      SELECT id, level_id, total_xp, streak_count, streak_best, last_checkin_at
      FROM users
      WHERE id = ?
      FOR UPDATE
      `, [userId]);
        const userRowList = Array.isArray(userRows) ? userRows : [];
        const u = userRowList[0];
        if (!u) {
            throw new error_middleware_1.ApiError({
                code: 'NOT_FOUND',
                statusCode: 404,
                message: 'User not found',
            });
        }
        const todayIso = checkinDateIso;
        const yesterdayIso = (0, jakartaDate_1.addDaysToJakartaDate)(todayIso, -1);
        // Check if checkin already exists (unique index will enforce too, but we want friendly error).
        const [existingCheckins] = await connection.query(`
      SELECT id
      FROM checkins
      WHERE user_id = ? AND checkin_date = ?
      LIMIT 1
      `, [userId, todayIso]);
        const existingList = Array.isArray(existingCheckins) ? existingCheckins : [];
        if (existingList.length > 0) {
            throw new error_middleware_1.ApiError({
                code: 'CONFLICT',
                statusCode: 409,
                message: 'Already checked in for today',
            });
        }
        // Determine streak.
        const lastCheckinAtIso = u.last_checkin_at ? String(u.last_checkin_at) : null;
        let newStreakCount;
        let streakBest = u.streak_best;
        const checkedInYesterday = lastCheckinAtIso === yesterdayIso;
        if (checkedInYesterday) {
            newStreakCount = u.streak_count + 1;
        }
        else {
            // If they missed a day (or first check-in), reset to 1.
            newStreakCount = 1;
        }
        // Milestone bonuses:
        // 7 days streak gives +50 XP bonus
        // 30 days streak gives +200 XP bonus
        const baseXp = 10;
        let milestoneBonus = 0;
        if (newStreakCount === 7)
            milestoneBonus += 50;
        if (newStreakCount === 30)
            milestoneBonus += 200;
        const xpEarned = baseXp + milestoneBonus;
        const newTotalXp = u.total_xp + xpEarned;
        // Insert checkin row
        await connection.query(`
      INSERT INTO checkins (user_id, checkin_date, xp_earned)
      VALUES (?, ?, ?)
      `, [userId, todayIso, xpEarned]);
        // Update users: total_xp, streak_count, streak_best, last_checkin_at, and level_id if needed.
        const levels = await getLevels(connection);
        if (!u) {
            throw new error_middleware_1.ApiError({
                code: 'NOT_FOUND',
                statusCode: 404,
                message: 'User not found',
            });
        }
        const currentLevelId = u.level_id;
        const newLevelId = determineLevelIdFromTotalXp(levels, newTotalXp);
        const levelUp = newLevelId !== currentLevelId;
        if (newStreakCount > streakBest)
            streakBest = newStreakCount;
        await connection.query(`
      UPDATE users
      SET
        total_xp = ?,
        streak_count = ?,
        streak_best = ?,
        last_checkin_at = ?,
        level_id = ?
      WHERE id = ?
      `, [newTotalXp, newStreakCount, streakBest, todayIso, newLevelId, userId]);
        const nextLevelId = levelUp ? determineNextLevelId(levels, newLevelId, newTotalXp) : null;
        await connection.commit();
        return {
            xpEarned,
            totalXp: newTotalXp,
            streakCount: newStreakCount,
            streakBest: streakBest,
            levelId: newLevelId,
            levelUp,
            nextLevelId,
        };
    }
    catch (err) {
        try {
            await connection.rollback();
        }
        catch {
            // ignore rollback errors
        }
        if (err instanceof error_middleware_1.ApiError)
            throw err;
        throw new error_middleware_1.ApiError({
            code: 'INTERNAL_ERROR',
            statusCode: 500,
            message: 'Failed to create check-in',
            details: err instanceof Error ? err.message : undefined,
        });
    }
    finally {
        connection.release();
    }
}
async function getCheckinCalendar(userId, endIsoDate, days) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(endIsoDate)) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid end date',
        });
    }
    if (!Number.isInteger(days) || days <= 0) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid days count',
        });
    }
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid user id',
        });
    }
    const startIso = (0, jakartaDate_1.addDaysToJakartaDate)(endIsoDate, -(days - 1));
    const connection = await mysql_1.mysqlPool.getConnection();
    try {
        const [rows] = await connection.query(`
      SELECT checkin_date
      FROM checkins
      WHERE user_id = ?
        AND checkin_date BETWEEN ? AND ?
      `, [userId, startIso, endIsoDate]);
        const list = Array.isArray(rows) ? rows : [];
        const set = new Set(list
            .map((r) => r.checkin_date)
            .filter((v) => typeof v === 'string')
            .map((v) => String(v)));
        const result = [];
        for (let i = 0; i < days; i += 1) {
            const dateIso = (0, jakartaDate_1.addDaysToJakartaDate)(endIsoDate, -(days - 1 - i));
            result.push({ date: dateIso, checkedIn: set.has(dateIso) });
        }
        return result;
    }
    finally {
        connection.release();
    }
}
async function getYearConsistency(userId, year) {
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid user id',
        });
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid year',
        });
    }
    const startIso = `${year}-01-01`;
    const endIso = `${year}-12-31`;
    const connection = await mysql_1.mysqlPool.getConnection();
    try {
        const [rows] = await connection.query(`
      SELECT checkin_date
      FROM checkins
      WHERE user_id = ?
        AND checkin_date BETWEEN ? AND ?
      `, [userId, startIso, endIso]);
        const list = Array.isArray(rows) ? rows : [];
        const set = new Set(list
            .map((r) => r.checkin_date)
            .filter((v) => typeof v === 'string')
            .map((v) => String(v)));
        // Build all days in the year in Asia/Jakarta (ISO dates are timezone agnostic).
        const result = [];
        const start = new Date(Date.UTC(year, 0, 1));
        const end = new Date(Date.UTC(year + 1, 0, 1));
        for (let d = new Date(start); d < end; d = new Date(d.getTime() + 24 * 60 * 60 * 1000)) {
            const iso = (0, jakartaDate_1.toJakartaISODate)(d);
            result.push({ date: iso, checkedIn: set.has(iso) });
        }
        return result;
    }
    finally {
        connection.release();
    }
}
//# sourceMappingURL=checkin.service.js.map