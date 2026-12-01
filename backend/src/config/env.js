import dotenv from 'dotenv';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

// Load .env file
dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
  TRUST_PROXY: z.preprocess(
    (val) => {
      if (val === undefined || val === '') return undefined;
      if (typeof val === 'boolean' || typeof val === 'number') return val;
      const trimmed = String(val).trim().toLowerCase();
      if (trimmed === 'true') return true;
      if (trimmed === 'false') return false;
      if (/^\d+$/.test(trimmed)) return Number(trimmed);
      return String(val).trim();
    },
    z
      .union([z.boolean(), z.number().int().nonnegative(), z.string().min(1)])
      .default(process.env.NODE_ENV === 'production' ? 1 : false)
  ),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://localhost:5173'),
  FRONTEND_URL: z.string().url().default('http://localhost:3000'),

  // Database
  DATABASE_URL: isTest
    ? z.string().default('postgresql://postgres:postgres@localhost:5432/rally_test')
    : z.string().min(1, 'DATABASE_URL is required'),
  DIRECT_URL: isTest
    ? z.string().default('postgresql://postgres:postgres@localhost:5432/rally_test')
    : z.string().min(1, 'DIRECT_URL is required'),

  // Supabase
  SUPABASE_URL: isTest
    ? z.string().default('https://mock.supabase.co')
    : z.string().url('SUPABASE_URL must be a valid URL'),
  SUPABASE_ANON_KEY: isTest
    ? z.string().default('mock-anon-key')
    : z.string().min(1, 'SUPABASE_ANON_KEY is required'),
  SUPABASE_SERVICE_ROLE_KEY: isTest
    ? z.string().default('mock-service-role-key')
    : z.string().min(1, 'SUPABASE_SERVICE_ROLE_KEY is required'),
  SUPABASE_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),

  // Chapa Payments
  CHAPA_SECRET_KEY: isTest
    ? z.string().default('CHASECK_TEST-mock')
    : z.string().min(1, 'CHAPA_SECRET_KEY is required'),
  CHAPA_WEBHOOK_SECRET: isTest
    ? z.string().default('mock-chapa-webhook-secret')
    : z.string().min(1, 'CHAPA_WEBHOOK_SECRET is required'),
  CHAPA_WEBHOOK_IPS: z.string().default(''),
  CHAPA_CALLBACK_URL: isTest
    ? z.string().default('http://localhost:5000/api/payments/callback')
    : z.string().url('CHAPA_CALLBACK_URL must be a valid URL'),
  // Fallback only; live checkouts send a per-order URL built from FRONTEND_URL
  CHAPA_RETURN_URL: isTest
    ? z.string().default('http://localhost:3000/orders/confirmation')
    : z.string().url('CHAPA_RETURN_URL must be a valid URL'),

  // QR Code & Tickets
  QR_SIGNING_SECRET: isTest
    ? z.string().default('mock-qr-signing-secret-minimum-32-chars-long')
    : z.string().min(16, 'QR_SIGNING_SECRET must be at least 16 characters'),

  // Transactional Email (Google SMTP / Nodemailer)
  EMAIL_HOST: z.string().default('smtp.gmail.com'),
  EMAIL_PORT: z.coerce.number().default(465),
  EMAIL_SECURE: z.preprocess((val) => {
    if (typeof val === 'string') return val.toLowerCase() === 'true';
    if (typeof val === 'boolean') return val;
    return undefined;
  }, z.boolean().default(true)),
  EMAIL_USER: isTest
    ? z.string().default('mock-smtp-user@gmail.com')
    : z.string().default(''),
  EMAIL_PASS: isTest
    ? z.string().default('mock-smtp-password')
    : z.string().default(''),
  EMAIL_FROM: z.string().min(1).default('Rally <no-reply@rally.events>'),
  ADMIN_NOTIFICATION_EMAIL: z.string().min(1).default('admin@rally.events'),

  // Platform settings
  HOLD_MINUTES: z.coerce.number().default(10),

  // Cross-site auth cookie overrides (optional; leave COOKIE_DOMAIN unset for host-only Azure cookies)
  COOKIE_SAME_SITE: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim() !== '' ? val.trim().toLowerCase() : undefined),
      z.enum(['lax', 'strict', 'none']).optional()
    ),
  COOKIE_DOMAIN: z
    .preprocess(
      (val) => (typeof val === 'string' && val.trim() !== '' ? val.trim() : undefined),
      z.string().min(1).optional()
    ),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const formattedErrors = parsed.error.issues.map((issue) => {
    return `${issue.path.join('.')}: ${issue.message}`;
  });

  logger.fatal(
    { errors: formattedErrors },
    '❌ Invalid environment configuration. Application boot aborted.'
  );

  throw new Error(`Invalid environment configuration:\n  ${formattedErrors.join('\n  ')}`);
}

export const env = {
  ...parsed.data,
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()).filter(Boolean),
  chapaWebhookIpsList: parsed.data.CHAPA_WEBHOOK_IPS
    ? parsed.data.CHAPA_WEBHOOK_IPS.split(',').map((ip) => ip.trim()).filter(Boolean)
    : [],
};

export default env;
