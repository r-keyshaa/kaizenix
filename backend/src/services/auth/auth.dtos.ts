import { z } from 'zod';
import { validateEmailBasic, normalizeEmail } from '../../security/email';

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .min(6)
    .max(254)
    .refine((v) => validateEmailBasic(v), { message: 'Invalid email format' })
    .transform((v) => normalizeEmail(v)),
  password: z.string().min(8).max(200),
  username: z.string().trim().min(3).max(50),
  preferred_lang: z.enum(['id', 'en']).optional(),
  bio: z.string().trim().max(160).optional(),
  avatar_url: z.string().trim().max(500).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(6)
    .max(254)
    .refine((v) => validateEmailBasic(v), { message: 'Invalid email format' })
    .transform((v) => normalizeEmail(v)),
  password: z.string().min(1).max(200),
});

export const googleSchema = z.object({
  idToken: z.string().trim().min(1).max(5000),
});

export const logoutSchema = z.object({
  refreshToken: z.string().trim().min(10).max(8000),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type GoogleInput = z.infer<typeof googleSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
