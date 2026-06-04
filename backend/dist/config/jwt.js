"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.issueAccessToken = issueAccessToken;
exports.issueRefreshToken = issueRefreshToken;
exports.verifyAccessToken = verifyAccessToken;
exports.verifyRefreshToken = verifyRefreshToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("./env");
function signToken(token, expiresInSeconds, secret) {
    return jsonwebtoken_1.default.sign(token, secret, { expiresIn: expiresInSeconds });
}
function issueAccessToken(userUuid) {
    const token = {
        sub: userUuid,
        token_type: 'access',
    };
    return signToken(token, env_1.env.ACCESS_TOKEN_EXPIRY_SECONDS, env_1.env.ACCESS_TOKEN_SECRET);
}
function issueRefreshToken(userUuid) {
    const token = {
        sub: userUuid,
        token_type: 'refresh',
    };
    return signToken(token, env_1.env.REFRESH_TOKEN_EXPIRY_SECONDS, env_1.env.REFRESH_TOKEN_SECRET);
}
function verifyAccessToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.ACCESS_TOKEN_SECRET);
    if (typeof decoded !== 'object' || decoded === null) {
        throw new Error('Invalid access token payload');
    }
    const payload = decoded;
    if (payload.token_type !== 'access') {
        throw new Error('Invalid token_type for access token');
    }
    return payload;
}
function verifyRefreshToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.REFRESH_TOKEN_SECRET);
    if (typeof decoded !== 'object' || decoded === null) {
        throw new Error('Invalid refresh token payload');
    }
    const payload = decoded;
    if (payload.token_type !== 'refresh') {
        throw new Error('Invalid token_type for refresh token');
    }
    return payload;
}
//# sourceMappingURL=jwt.js.map