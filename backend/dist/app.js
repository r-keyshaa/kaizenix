"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.app = exports.sensitiveRouteMiddleware = void 0;
const express_1 = __importDefault(require("express"));
const helmet_1 = __importDefault(require("helmet"));
const cors_1 = __importDefault(require("cors"));
const cookie_parser_1 = __importDefault(require("cookie-parser"));
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
const health_1 = require("./routes/health");
const auth_routes_1 = __importDefault(require("./routes/auth.routes"));
const checkin_routes_1 = __importDefault(require("./routes/checkin.routes"));
const ai_routes_1 = __importDefault(require("./routes/ai.routes"));
const error_middleware_1 = require("./middlewares/error.middleware");
const app = (0, express_1.default)();
exports.app = app;
const allowedCorsOrigins = [];
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use((0, helmet_1.default)({
    contentSecurityPolicy: false,
}));
app.use((0, cors_1.default)({
    origin: function (origin, callback) {
        // Allow requests with no origin (e.g., mobile apps, curl).
        if (!origin)
            return callback(null, true);
        if (allowedCorsOrigins.length === 0)
            return callback(null, true);
        if (allowedCorsOrigins.includes(origin))
            return callback(null, true);
        return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
}));
app.use((0, cookie_parser_1.default)());
app.use(express_1.default.json({
    limit: '1mb',
    strict: true,
}));
app.use(express_1.default.urlencoded({
    extended: false,
    limit: '1mb',
}));
function getRequestId(req) {
    const raw = req.headers['x-request-id'];
    return typeof raw === 'string' && raw.trim().length > 0 ? raw : undefined;
}
app.use((req, _res, next) => {
    const requestId = getRequestId(req);
    if (requestId) {
        req.headers['x-request-id'] = requestId;
    }
    next();
});
function ipKey(req) {
    const forwarded = req.headers['x-forwarded-for'];
    if (typeof forwarded === 'string') {
        const first = forwarded.split(',')[0]?.trim();
        if (first && first.length > 0)
            return first;
    }
    return typeof req.ip === 'string' && req.ip.length > 0 ? req.ip : 'unknown';
}
const generalRateLimiter = (0, express_rate_limit_1.default)({
    windowMs: 60_000,
    limit: 100,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    keyGenerator: (req) => ipKey(req),
    message: {
        success: false,
        error: {
            code: 'RATE_LIMITED',
            message: 'Too many requests. Please try again later.',
        },
    },
});
const sensitiveRateLimiter = (0, express_rate_limit_1.default)({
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
/**
 * Apply general rate limiting to all API calls.
 * Note: sensitive routes can be wrapped using `sensitiveRouteMiddleware`.
 */
app.use('/api/v1', generalRateLimiter);
/**
 * API base prefix.
 * Auth + features are mounted under /api/v1
 */
app.use('/api/v1/auth', auth_routes_1.default);
// Check-in & streaks
app.use('/api/v1/checkin', checkin_routes_1.default);
// AI Coach (SSE streaming)
app.use('/api/v1/ai', ai_routes_1.default);
// Health (no JWT required)
app.get('/health', health_1.healthHandler);
// Health for missing routes under API prefix.
app.use('/api/v1', (req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: 'Endpoint not found',
        },
        requestId: getRequestId(req),
    });
});
const sensitiveRouteMiddleware = (req, res, next) => {
    sensitiveRateLimiter(req, res, next);
};
exports.sensitiveRouteMiddleware = sensitiveRouteMiddleware;
// Global error handler must be last.
app.use((err, req, res, next) => {
    if (err)
        return (0, error_middleware_1.errorMiddleware)(err, req, res, next);
});
// Fallback 404 handler for non-API paths.
app.use((req, res) => {
    res.status(404).json({
        success: false,
        error: {
            code: 'NOT_FOUND',
            message: 'Route not found',
        },
        requestId: getRequestId(req),
    });
});
//# sourceMappingURL=app.js.map