import jwt, { JwtPayload } from 'jsonwebtoken';
import { env } from './env';

export type AccessTokenClaims = JwtPayload & {
  sub: string;
  token_type: 'access';
};

export type RefreshTokenClaims = JwtPayload & {
  sub: string;
  token_type: 'refresh';
};

function signToken<T extends JwtPayload>(token: Omit<T, 'iat' | 'exp'>, expiresInSeconds: number, secret: string): string {
  return jwt.sign(token, secret, { expiresIn: expiresInSeconds });
}

export function issueAccessToken(userUuid: string): string {
  const token: AccessTokenClaims = {
    sub: userUuid,
    token_type: 'access',
  };
  return signToken(token, env.ACCESS_TOKEN_EXPIRY_SECONDS, env.ACCESS_TOKEN_SECRET);
}

export function issueRefreshToken(userUuid: string): string {
  const token: RefreshTokenClaims = {
    sub: userUuid,
    token_type: 'refresh',
  };
  return signToken(token, env.REFRESH_TOKEN_EXPIRY_SECONDS, env.REFRESH_TOKEN_SECRET);
}

export function verifyAccessToken(token: string): AccessTokenClaims {
  const decoded = jwt.verify(token, env.ACCESS_TOKEN_SECRET);
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid access token payload');
  }
  const payload = decoded as AccessTokenClaims;
  if (payload.token_type !== 'access') {
    throw new Error('Invalid token_type for access token');
  }
  return payload;
}

export function verifyRefreshToken(token: string): RefreshTokenClaims {
  const decoded = jwt.verify(token, env.REFRESH_TOKEN_SECRET);
  if (typeof decoded !== 'object' || decoded === null) {
    throw new Error('Invalid refresh token payload');
  }
  const payload = decoded as RefreshTokenClaims;
  if (payload.token_type !== 'refresh') {
    throw new Error('Invalid token_type for refresh token');
  }
  return payload;
}
