"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRefreshToken = requireRefreshToken;
const jwt_1 = require("../config/jwt");
const error_middleware_1 = require("./error.middleware");
function readRefreshToken(req) {
    const headerToken = req.header('x-refresh-token') ?? req.header('x-refresh');
    if (headerToken && headerToken.trim().length > 0)
        return headerToken.trim();
    if (req.body && typeof req.body === 'object') {
        const bodyToken = req.body.refreshToken;
        if (typeof bodyToken === 'string' && bodyToken.trim().length > 0)
            return bodyToken.trim();
    }
    return null;
}
function requireRefreshToken(req, _res, next) {
    const token = readRefreshToken(req);
    if (!token) {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Missing refresh token',
        }));
        return;
    }
    try {
        const claims = (0, jwt_1.verifyRefreshToken)(token);
        if (claims.token_type !== 'refresh') {
            next(new error_middleware_1.ApiError({
                code: 'UNAUTHORIZED',
                statusCode: 401,
                message: 'Invalid refresh token',
            }));
            return;
        }
        const userUuid = claims.sub;
        if (!userUuid) {
            next(new error_middleware_1.ApiError({
                code: 'UNAUTHORIZED',
                statusCode: 401,
                message: 'Invalid refresh token payload',
            }));
            return;
        }
        req.refreshAuth = {
            userUuid,
            claims,
        };
        next();
    }
    catch {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Invalid or expired refresh token',
        }));
    }
}
//# sourceMappingURL=auth.refreshToken.middleware.js.map