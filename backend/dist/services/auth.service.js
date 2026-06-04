"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.loginGoogle = loginGoogle;
exports.logout = logout;
const mysql_1 = require("../config/mysql");
const uuid_1 = require("../utils/uuid");
const email_1 = require("../security/email");
const password_1 = require("../security/password");
const jwt_1 = require("../config/jwt");
const admin_1 = require("../integrations/firebase/admin");
const redis_1 = require("../config/redis");
const refreshTokenStore_1 = require("./auth/refreshTokenStore");
function assertNoBlank(s) {
    if (!s || s.trim().length === 0) {
        throw new Error('Invalid input');
    }
}
async function getUserByEncryptedEmail(pool, encryptedEmail) {
    const [rows] = await pool.query(`
    SELECT
      id,
      uuid,
      password_hash,
      google_id,
      username,
      level_id,
      total_xp
    FROM users
    WHERE email = ?
    LIMIT 1
    `, [encryptedEmail]);
    const r0 = rows[0];
    if (!r0)
        return null;
    return {
        id: r0.id,
        uuid: r0.uuid,
        passwordHash: r0.password_hash,
        googleId: r0.google_id,
        username: r0.username,
        levelId: r0.level_id,
        totalXp: r0.total_xp,
    };
}
async function upsertUserByGoogle(pool, params) {
    const [existingByGoogle] = await pool.query(`
    SELECT uuid
    FROM users
    WHERE google_id = ?
    LIMIT 1
    `, [params.googleId]);
    const existingGoogleUuid = existingByGoogle[0]?.uuid ?? null;
    if (existingGoogleUuid !== null && existingGoogleUuid !== params.uuid) {
        return { uuid: existingGoogleUuid };
    }
    const [existingByEmail] = await pool.query(`
    SELECT uuid
    FROM users
    WHERE email = ?
    LIMIT 1
    `, [params.encryptedEmail]);
    const existingUuid = existingByEmail[0]?.uuid ?? null;
    if (existingUuid) {
        await pool.query(`
      UPDATE users
      SET
        google_id = ?,
        username = ?,
        avatar_url = ?,
        preferred_lang = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE uuid = ?
      `, [params.googleId, params.username, params.avatarUrl, params.preferredLang, existingUuid]);
        return { uuid: existingUuid };
    }
    await pool.query(`
    INSERT INTO users (
      uuid,
      email,
      password_hash,
      google_id,
      username,
      bio,
      avatar_url,
      level_id,
      total_xp,
      streak_count,
      streak_best,
      last_checkin_at,
      preferred_lang
    ) VALUES (
      ?,
      ?,
      NULL,
      ?,
      ?,
      NULL,
      ?,
      1,
      0,
      0,
      0,
      NULL,
      ?
    )
    `, [params.uuid, params.encryptedEmail, params.googleId, params.username, params.avatarUrl, params.preferredLang]);
    return { uuid: params.uuid };
}
async function register(input) {
    const emailCanonical = (0, email_1.normalizeEmail)(input.email);
    assertNoBlank(emailCanonical);
    assertNoBlank(input.password);
    assertNoBlank(input.username);
    const encryptedEmail = (0, email_1.encryptEmailDeterministic)(emailCanonical).encryptedEmail;
    const existing = await getUserByEncryptedEmail(mysql_1.mysqlPool, encryptedEmail);
    if (existing !== null) {
        throw new Error('Email is already registered');
    }
    const uuid = (0, uuid_1.uuidV4)();
    const { passwordHash } = await (0, password_1.hashPassword)(input.password);
    const avatarUrl = input.avatar_url ?? null;
    const bio = input.bio ?? null;
    const preferredLang = input.preferred_lang ?? 'en';
    await mysql_1.mysqlPool.query(`
    INSERT INTO users (
      uuid,
      email,
      password_hash,
      google_id,
      username,
      bio,
      avatar_url,
      level_id,
      total_xp,
      streak_count,
      streak_best,
      last_checkin_at,
      preferred_lang
    ) VALUES (
      ?,
      ?,
      ?,
      NULL,
      ?,
      ?,
      ?,
      1,
      0,
      0,
      0,
      NULL,
      ?
    )
    `, [uuid, encryptedEmail, passwordHash, input.username.trim(), bio, avatarUrl, preferredLang]);
    const accessToken = (0, jwt_1.issueAccessToken)(uuid);
    const refreshToken = (0, jwt_1.issueRefreshToken)(uuid);
    return { accessToken, refreshToken };
}
async function login(input) {
    const emailCanonical = (0, email_1.normalizeEmail)(input.email);
    assertNoBlank(emailCanonical);
    assertNoBlank(input.password);
    const encryptedEmail = (0, email_1.encryptEmailDeterministic)(emailCanonical).encryptedEmail;
    const user = await getUserByEncryptedEmail(mysql_1.mysqlPool, encryptedEmail);
    if (!user || !user.passwordHash) {
        throw new Error('Invalid credentials');
    }
    const verified = await (0, password_1.verifyPassword)(input.password, user.passwordHash);
    if (!verified.verified) {
        throw new Error('Invalid credentials');
    }
    const accessToken = (0, jwt_1.issueAccessToken)(user.uuid);
    const refreshToken = (0, jwt_1.issueRefreshToken)(user.uuid);
    return { accessToken, refreshToken };
}
async function loginGoogle(input) {
    await (0, admin_1.ensureFirebaseAdminInitialized)();
    const idToken = input.idToken;
    assertNoBlank(idToken);
    const auth = (0, admin_1.getFirebaseAuth)();
    const decoded = await auth.verifyIdToken(idToken);
    const email = decoded.email;
    const uid = decoded.uid;
    if (!email || !uid) {
        throw new Error('Google token missing email or uid');
    }
    const emailCanonical = (0, email_1.normalizeEmail)(email);
    const encryptedEmail = (0, email_1.encryptEmailDeterministic)(emailCanonical).encryptedEmail;
    const uuid = (0, uuid_1.uuidV4)();
    const usernameFromToken = (decoded.name ?? decoded.email ?? 'user').toString();
    const avatarUrl = decoded.picture ? decoded.picture.toString() : null;
    const preferredLang = 'en';
    const { uuid: finalUuid } = await upsertUserByGoogle(mysql_1.mysqlPool, {
        encryptedEmail,
        uuid,
        googleId: uid,
        username: usernameFromToken.slice(0, 50),
        avatarUrl,
        preferredLang,
    });
    const accessToken = (0, jwt_1.issueAccessToken)(finalUuid);
    const refreshToken = (0, jwt_1.issueRefreshToken)(finalUuid);
    return { accessToken, refreshToken };
}
async function logout(refreshToken) {
    await (0, refreshTokenStore_1.ensureRedisReady)();
    const refreshClaims = (0, jwt_1.verifyRefreshToken)(refreshToken);
    if (refreshClaims.token_type !== 'refresh') {
        throw new Error('Invalid refresh token');
    }
    const revokedCheck = await (0, refreshTokenStore_1.isRefreshTokenRevoked)(refreshToken);
    if (revokedCheck.revoked) {
        return { success: true };
    }
    const exp = refreshClaims.exp;
    if (!exp) {
        throw new Error('Invalid refresh token payload');
    }
    const nowSeconds = Math.floor(Date.now() / 1000);
    const remainingSeconds = Math.max(1, exp - nowSeconds);
    await (0, refreshTokenStore_1.revokeRefreshToken)(refreshToken, remainingSeconds);
    await redis_1.redisClient.quit().catch(() => undefined);
    return { success: true };
}
//# sourceMappingURL=auth.service.js.map