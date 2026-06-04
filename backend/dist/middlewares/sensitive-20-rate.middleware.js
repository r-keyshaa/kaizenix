"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.sensitive20RateLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
function ipKey(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
        const first = forwarded.split(',')[0]?.trim();
        if (first && first.length > 0)
            return first;
    }
    return typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';
}
exports.sensitive20RateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: 20,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => ipKey(req),
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests on this endpoint. Please try again later.',
        },
    },
});
//# sourceMappingURL=sensitive-20-rate.middleware.js.map