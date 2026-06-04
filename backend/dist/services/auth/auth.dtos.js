"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.logoutSchema = exports.googleSchema = exports.loginSchema = exports.registerSchema = void 0;
const zod_1 = require("zod");
const email_1 = require("../../security/email");
exports.registerSchema = zod_1.z.object({
    email: zod_1.z
        .string()
        .trim()
        .min(6)
        .max(254)
        .refine((v) => (0, email_1.validateEmailBasic)(v), { message: 'Invalid email format' })
        .transform((v) => (0, email_1.normalizeEmail)(v)),
    password: zod_1.z.string().min(8).max(200),
    username: zod_1.z.string().trim().min(3).max(50),
    preferred_lang: zod_1.z.enum(['id', 'en']).optional(),
    bio: zod_1.z.string().trim().max(160).optional(),
    avatar_url: zod_1.z.string().trim().max(500).optional(),
});
exports.loginSchema = zod_1.z.object({
    email: zod_1.z
        .string()
        .trim()
        .min(6)
        .max(254)
        .refine((v) => (0, email_1.validateEmailBasic)(v), { message: 'Invalid email format' })
        .transform((v) => (0, email_1.normalizeEmail)(v)),
    password: zod_1.z.string().min(1).max(200),
});
exports.googleSchema = zod_1.z.object({
    idToken: zod_1.z.string().trim().min(1).max(5000),
});
exports.logoutSchema = zod_1.z.object({
    refreshToken: zod_1.z.string().trim().min(10).max(8000),
});
//# sourceMappingURL=auth.dtos.js.map