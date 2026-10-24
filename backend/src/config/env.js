import dotenv from 'dotenv';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

// Load .env file
dotenv.config();

const isTest = process.env.NODE_ENV === 'test';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().default(5000),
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

  // Chapa Payments
  CHAPA_SECRET_KEY: isTest
    ? z.string().default('CHASECK_TEST-mock')
    : z.string().min(1, 'CHAPA_SECRET_KEY is required'),
  CHAPA_WEBHOOK_SECRET: isTest
    ? z.string().default('mock-chapa-webhook-secret')
    : z.string().min(1, 'CHAPA_WEBHOOK_SECRET is required'),
  CHAPA_CALLBACK_URL: isTest
    ? z.string().default('http://localhost:5000/api/payments/callback')
    : z.string().url('CHAPA_CALLBACK_URL must be a valid URL'),
  CHAPA_RETURN_URL: isTest
    ? z.string().default('http://localhost:3000/orders/confirmation')
    : z.string().url('CHAPA_RETURN_URL must be a valid URL'),

  // QR Code & Tickets
  QR_SIGNING_SECRET: isTest
    ? z.string().default('mock-qr-signing-secret-minimum-32-chars-long')
    : z.string().min(16, 'QR_SIGNING_SECRET must be at least 16 characters'),

  // Google OAuth & Mailer
  GOOGLE_CLIENT_ID: isTest
    ? z.string().default('mock-google-client-id')
    : z.string().min(1, 'GOOGLE_CLIENT_ID is required'),
  GOOGLE_CLIENT_SECRET: isTest
    ? z.string().default('mock-google-client-secret')
    : z.string().min(1, 'GOOGLE_CLIENT_SECRET is required'),
  GOOGLE_REFRESH_TOKEN: isTest
    ? z.string().default('mock-google-refresh-token')
    : z.string().min(1, 'GOOGLE_REFRESH_TOKEN is required'),
  EMAIL_FROM: z.string().email().default('no-reply@rally.events'),
  ADMIN_NOTIFICATION_EMAIL: z.string().email().default('admin@rally.events'),

  // Platform settings
  HOLD_MINUTES: z.coerce.number().default(10),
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
  corsOriginsList: parsed.data.CORS_ORIGINS.split(',').map((origin) => origin.trim()),
};

export default env;
