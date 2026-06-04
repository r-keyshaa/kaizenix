"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireAccessToken = requireAccessToken;
const jwt_1 = require("../config/jwt");
const error_middleware_1 = require("./error.middleware");
function requireAccessToken(req, _res, next) {
    const authHeader = req.header('authorization');
    if (!authHeader) {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Missing Authorization header',
        }));
        return;
    }
    const parts = authHeader.trim().split(/\s+/);
    if (parts.length !== 2) {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Invalid Authorization header format',
        }));
        return;
    }
    const scheme = parts[0];
    const token = parts[1];
    if (!scheme || scheme.toLowerCase() !== 'bearer') {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Invalid Authorization scheme',
        }));
        return;
    }
    if (!token || token.trim().length === 0) {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Missing Bearer token',
        }));
        return;
    }
    try {
        const claims = (0, jwt_1.verifyAccessToken)(token);
        const userUuid = claims.sub;
        if (!userUuid) {
            next(new error_middleware_1.ApiError({
                code: 'UNAUTHORIZED',
                statusCode: 401,
                message: 'Invalid access token',
            }));
            return;
        }
        req.auth = {
            userUuid,
            claims,
        };
        next();
    }
    catch {
        next(new error_middleware_1.ApiError({
            code: 'UNAUTHORIZED',
            statusCode: 401,
            message: 'Invalid or expired access token',
        }));
    }
}
//# sourceMappingURL=auth.accessToken.middleware.js.map