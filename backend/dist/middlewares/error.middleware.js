"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ApiError = void 0;
exports.notImplementedError = notImplementedError;
exports.errorMiddleware = errorMiddleware;
class ApiError extends Error {
    code;
    statusCode;
    details;
    constructor(params) {
        super(params.message);
        this.code = params.code;
        this.statusCode = params.statusCode;
        this.details = params.details;
        this.name = 'ApiError';
    }
}
exports.ApiError = ApiError;
function notImplementedError() {
    throw new ApiError({
        code: 'INTERNAL_ERROR',
        statusCode: 500,
        message: 'Not Implemented',
    });
}
// eslint-disable-next-line @typescript-eslint/no-unused-vars
function errorMiddleware(err, req, res, _next) {
    if (res.headersSent) {
        return;
    }
    const requestId = req.headers['x-request-id'] ?? undefined;
    if (err instanceof ApiError) {
        res.status(err.statusCode).json({
            success: false,
            error: {
                code: err.code,
                message: err.message,
                details: err.details ?? undefined,
                requestId,
            },
        });
        return;
    }
    // Handle common express errors
    const message = err instanceof Error ? err.message : 'Internal Server Error';
    // Keep response safe (do not leak stack traces in production).
    res.status(500).json({
        success: false,
        error: {
            code: 'INTERNAL_ERROR',
            message,
            details: undefined,
            requestId,
        },
    });
}
//# sourceMappingURL=error.middleware.js.map