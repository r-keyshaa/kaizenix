"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.register = register;
exports.login = login;
exports.google = google;
exports.logout = logout;
const auth_dtos_1 = require("../services/auth/auth.dtos");
const authService = __importStar(require("../services/auth.service"));
const error_middleware_1 = require("../middlewares/error.middleware");
const redis_1 = require("../config/redis");
function parseBody(schema, body) {
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
        throw new error_middleware_1.ApiError({
            code: 'VALIDATION_ERROR',
            statusCode: 400,
            message: 'Invalid request body',
            details: parsed.error.flatten(),
        });
    }
    return parsed.data;
}
async function register(req, res, next) {
    try {
        const input = parseBody(auth_dtos_1.registerSchema, req.body);
        const tokens = await authService.register(input);
        res.status(201).json({
            success: true,
            data: {
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
            },
        });
    }
    catch (err) {
        next(err);
    }
}
async function login(req, res, next) {
    try {
        const input = parseBody(auth_dtos_1.loginSchema, req.body);
        const tokens = await authService.login(input);
        res.status(200).json({
            success: true,
            data: {
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
            },
        });
    }
    catch (err) {
        next(err);
    }
}
async function google(req, res, next) {
    try {
        const input = parseBody(auth_dtos_1.googleSchema, req.body);
        // Ensure redis connection for refresh token issuance/blacklisting consistency.
        await (0, redis_1.ensureRedisConnected)().catch(() => undefined);
        const tokens = await authService.loginGoogle(input);
        res.status(200).json({
            success: true,
            data: {
                accessToken: tokens.accessToken,
                refreshToken: tokens.refreshToken,
            },
        });
    }
    catch (err) {
        next(err);
    }
}
async function logout(req, res, next) {
    try {
        const input = parseBody(auth_dtos_1.logoutSchema, req.body);
        await (0, redis_1.ensureRedisConnected)().catch(() => undefined);
        const result = await authService.logout(input.refreshToken);
        res.status(200).json({
            success: result.success,
            data: { success: result.success },
        });
    }
    catch (err) {
        next(err);
    }
}
//# sourceMappingURL=auth.controller.js.map