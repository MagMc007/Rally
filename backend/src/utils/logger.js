import pino from 'pino';

const isProduction = process.env.NODE_ENV === 'production';

export const LOGGER_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-chapa-signature"]',
  'req.headers["chapa-signature"]',
  'req.headers["x-api-key"]',
  'password',
  'token',
  'secret',
  'emailPass',
  'databaseUrl',
  'directUrl',
  'chapaSecretKey',
  'chapaWebhookSecret',
  'qrSigningSecret',
  'googleClientSecret',
  'googleRefreshToken',
  'supabaseAnonKey',
  'supabaseServiceRoleKey',
  'qr_token',
  'qrToken',
  '*.password',
  '*.token',
  '*.secret',
  '*.emailPass',
  '*.databaseUrl',
  '*.directUrl',
  '*.chapaSecretKey',
  '*.chapaWebhookSecret',
  '*.qrSigningSecret',
  '*.supabaseServiceRoleKey',
  '*.qr_token',
  '*.qrToken',
];

/**
 * Builds a configured Pino logger instance with secret redaction enabled.
 *
 * @param {import('pino').DestinationStream} [destination]
 * @returns {import('pino').Logger}
 */
export function createLogger(destination) {
  const options = {
    level: process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug'),
    redact: {
      paths: LOGGER_REDACT_PATHS,
      censor: '[REDACTED]',
    },
    timestamp: pino.stdTimeFunctions.isoTime,
    ...(!destination && !isProduction
      ? {
          transport: {
            target: 'pino-pretty',
            options: {
              colorize: true,
              translateTime: 'SYS:standard',
              ignore: 'pid,hostname',
            },
          },
        }
      : {}),
  };

  return destination ? pino(options, destination) : pino(options);
}

export const logger = createLogger();

export default logger;
