import type { Pool } from 'mysql2/promise';
import { mysqlPool } from '../config/mysql';
import { uuidV4 } from '../utils/uuid';
import { encryptEmailDeterministic, normalizeEmail } from '../security/email';
import { hashPassword, verifyPassword } from '../security/password';
import { issueAccessToken, issueRefreshToken, verifyRefreshToken } from '../config/jwt';
import { ensureFirebaseAdminInitialized, getFirebaseAuth } from '../integrations/firebase/admin';
import { redisClient } from '../config/redis';
import { ensureRedisReady, isRefreshTokenRevoked, revokeRefreshToken } from './auth/refreshTokenStore';
import type { RegisterInput, LoginInput, GoogleInput } from './auth/auth.dtos';
import type { RowDataPacket } from 'mysql2';

export type AuthTokens = {
  accessToken: string;
  refreshToken: string;
};

export type RegisterResult = AuthTokens;
export type LoginResult = AuthTokens;
export type GoogleResult = AuthTokens;

export type LogoutResult = {
  success: boolean;
};

function assertNoBlank(s: string): void {
  if (!s || s.trim().length === 0) {
    throw new Error('Invalid input');
  }
}

type UserByEncryptedEmailRow = RowDataPacket & {
  id: bigint;
  uuid: string;
  password_hash: string | null;
  google_id: string | null;
  username: string;
  level_id: number;
  total_xp: number;
};

async function getUserByEncryptedEmail(pool: Pool, encryptedEmail: string): Promise<
  | {
      id: bigint;
      uuid: string;
      passwordHash: string | null;
      googleId: string | null;
      username: string;
      levelId: number;
      totalXp: number;
    }
  | null
> {
  const [rows] = await pool.query<UserByEncryptedEmailRow[]>(
    `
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
    `,
    [encryptedEmail],
  );

  const r0 = rows[0];
  if (!r0) return null;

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

type UuidRow = RowDataPacket & { uuid: string };

async function upsertUserByGoogle(
  pool: Pool,
  params: { encryptedEmail: string; uuid: string; googleId: string; username: string; avatarUrl: string | null; preferredLang: 'id' | 'en' },
): Promise<{ uuid: string }> {
  const [existingByGoogle] = await pool.query<UuidRow[]>(
    `
    SELECT uuid
    FROM users
    WHERE google_id = ?
    LIMIT 1
    `,
    [params.googleId],
  );

  const existingGoogleUuid = existingByGoogle[0]?.uuid ?? null;

  if (existingGoogleUuid !== null && existingGoogleUuid !== params.uuid) {
    return { uuid: existingGoogleUuid };
  }

  const [existingByEmail] = await pool.query<UuidRow[]>(
    `
    SELECT uuid
    FROM users
    WHERE email = ?
    LIMIT 1
    `,
    [params.encryptedEmail],
  );

  const existingUuid = existingByEmail[0]?.uuid ?? null;

  if (existingUuid) {
    await pool.query(
      `
      UPDATE users
      SET
        google_id = ?,
        username = ?,
        avatar_url = ?,
        preferred_lang = ?,
        updated_at = CURRENT_TIMESTAMP
      WHERE uuid = ?
      `,
      [params.googleId, params.username, params.avatarUrl, params.preferredLang, existingUuid],
    );

    return { uuid: existingUuid };
  }

  await pool.query(
    `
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
    `,
    [params.uuid, params.encryptedEmail, params.googleId, params.username, params.avatarUrl, params.preferredLang],
  );

  return { uuid: params.uuid };
}

export async function register(input: RegisterInput): Promise<RegisterResult> {
  const emailCanonical = normalizeEmail(input.email);
  assertNoBlank(emailCanonical);
  assertNoBlank(input.password);
  assertNoBlank(input.username);

  const encryptedEmail = encryptEmailDeterministic(emailCanonical).encryptedEmail;

  const existing = await getUserByEncryptedEmail(mysqlPool, encryptedEmail);
  if (existing !== null) {
    throw new Error('Email is already registered');
  }

  const uuid = uuidV4();
  const { passwordHash } = await hashPassword(input.password);

  const avatarUrl = input.avatar_url ?? null;
  const bio = input.bio ?? null;
  const preferredLang = input.preferred_lang ?? 'en';

  await mysqlPool.query(
    `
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
    `,
    [uuid, encryptedEmail, passwordHash, input.username.trim(), bio, avatarUrl, preferredLang],
  );

  const accessToken = issueAccessToken(uuid);
  const refreshToken = issueRefreshToken(uuid);

  return { accessToken, refreshToken };
}

export async function login(input: LoginInput): Promise<LoginResult> {
  const emailCanonical = normalizeEmail(input.email);
  assertNoBlank(emailCanonical);
  assertNoBlank(input.password);

  const encryptedEmail = encryptEmailDeterministic(emailCanonical).encryptedEmail;

  const user = await getUserByEncryptedEmail(mysqlPool, encryptedEmail);
  if (!user || !user.passwordHash) {
    throw new Error('Invalid credentials');
  }

  const verified = await verifyPassword(input.password, user.passwordHash);
  if (!verified.verified) {
    throw new Error('Invalid credentials');
  }

  const accessToken = issueAccessToken(user.uuid);
  const refreshToken = issueRefreshToken(user.uuid);

  return { accessToken, refreshToken };
}

export async function loginGoogle(input: GoogleInput): Promise<GoogleResult> {
  await ensureFirebaseAdminInitialized();

  const idToken = input.idToken;
  assertNoBlank(idToken);

  const auth = getFirebaseAuth();
  const decoded = await auth.verifyIdToken(idToken);

  const email = decoded.email;
  const uid = decoded.uid;

  if (!email || !uid) {
    throw new Error('Google token missing email or uid');
  }

  const emailCanonical = normalizeEmail(email);
  const encryptedEmail = encryptEmailDeterministic(emailCanonical).encryptedEmail;
  const uuid = uuidV4();

  const usernameFromToken = (decoded.name ?? decoded.email ?? 'user').toString();
  const avatarUrl = decoded.picture ? decoded.picture.toString() : null;

  const preferredLang: 'id' | 'en' = 'en';

  const { uuid: finalUuid } = await upsertUserByGoogle(mysqlPool, {
    encryptedEmail,
    uuid,
    googleId: uid,
    username: usernameFromToken.slice(0, 50),
    avatarUrl,
    preferredLang,
  });

  const accessToken = issueAccessToken(finalUuid);
  const refreshToken = issueRefreshToken(finalUuid);

  return { accessToken, refreshToken };
}

export async function logout(refreshToken: string): Promise<LogoutResult> {
  await ensureRedisReady();

  const refreshClaims = verifyRefreshToken(refreshToken);
  if (refreshClaims.token_type !== 'refresh') {
    throw new Error('Invalid refresh token');
  }

  const revokedCheck = await isRefreshTokenRevoked(refreshToken);
  if (revokedCheck.revoked) {
    return { success: true };
  }

  const exp = refreshClaims.exp;
  if (!exp) {
    throw new Error('Invalid refresh token payload');
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  const remainingSeconds = Math.max(1, exp - nowSeconds);

  await revokeRefreshToken(refreshToken, remainingSeconds);
  await redisClient.quit().catch(() => undefined);

  return { success: true };
}
