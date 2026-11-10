import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { describe, it, expect, afterEach } from 'vitest';
import request from 'supertest';
import { app } from '../src/app.js';
import { env } from '../src/config/env.js';
import { createLogger } from '../src/utils/logger.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SRC_DIR = path.resolve(__dirname, '../src');

/**
 * Recursively collects all .js file paths beneath a root directory.
 *
 * @param {string} dir
 * @returns {string[]}
 */
function collectJsFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectJsFiles(fullPath));
    } else if (entry.isFile() && entry.name.endsWith('.js')) {
      results.push(fullPath);
    }
  }
  return results;
}

describe('Security Review & Hardening', () => {
  const originalNodeEnv = env.NODE_ENV;
  const originalCorsOrigins = [...env.corsOriginsList];

  afterEach(() => {
    env.NODE_ENV = originalNodeEnv;
    env.corsOriginsList = [...originalCorsOrigins];
  });

  describe('SQL Parameterization Static Audit', () => {
    it('contains zero occurrences of $queryRawUnsafe, $executeRawUnsafe, or Prisma.raw in src/', () => {
      const files = collectJsFiles(SRC_DIR);
      expect(files.length).toBeGreaterThan(0);

      const violations = [];
      const forbiddenPattern = /\$(?:queryRawUnsafe|executeRawUnsafe)|Prisma\.raw\s*\(/;

      for (const filePath of files) {
        const content = fs.readFileSync(filePath, 'utf8');
        if (forbiddenPattern.test(content)) {
          violations.push(path.relative(SRC_DIR, filePath));
        }
      }

      expect(violations).toEqual([]);
    });
  });

  describe('Secret Redaction in Structured Logs', () => {
    it('redacts credentials, tokens, database URLs, and webhook signatures', () => {
      const chunks = [];
      const stream = new Writable({
        write(chunk, _encoding, callback) {
          chunks.push(chunk.toString('utf8'));
          callback();
        },
      });

      const testLogger = createLogger(stream);
      testLogger.info(
        {
          req: {
            headers: {
              authorization: 'Bearer top-secret-jwt',
              cookie: 'access_token=secret-cookie',
              'x-chapa-signature': 'hmac-sig-value',
            },
          },
          password: 'user-password-123',
          token: 'raw-token-abc',
          secret: 'raw-secret-xyz',
          emailPass: 'smtp-app-password',
          databaseUrl: 'postgresql://user:pass@host:5432/db',
          directUrl: 'postgresql://user:pass@host:5432/db',
          chapaSecretKey: 'CHASECK_TEST-123456',
          qrToken: 'signed.qr.payload',
          safeField: 'visible-value',
        },
        'Security redaction check'
      );

      const logged = JSON.parse(chunks.join(''));
      expect(logged.req.headers.authorization).toBe('[REDACTED]');
      expect(logged.req.headers.cookie).toBe('[REDACTED]');
      expect(logged.req.headers['x-chapa-signature']).toBe('[REDACTED]');
      expect(logged.password).toBe('[REDACTED]');
      expect(logged.token).toBe('[REDACTED]');
      expect(logged.secret).toBe('[REDACTED]');
      expect(logged.emailPass).toBe('[REDACTED]');
      expect(logged.databaseUrl).toBe('[REDACTED]');
      expect(logged.directUrl).toBe('[REDACTED]');
      expect(logged.chapaSecretKey).toBe('[REDACTED]');
      expect(logged.qrToken).toBe('[REDACTED]');
      expect(logged.safeField).toBe('visible-value');
    });
  });

  describe('HTTP Security Headers, CORS & Body Limits', () => {
    it('applies Helmet security headers and hides x-powered-by', async () => {
      const res = await request(app).get('/');
      expect(res.status).toBe(200);
      expect(res.headers['x-content-type-options']).toBe('nosniff');
      expect(res.headers['x-powered-by']).toBeUndefined();
    });

    it('enforces restrictive frame-ancestors CSP on /api-docs', async () => {
      const res = await request(app).get('/api-docs/');
      expect(res.status).toBe(200);
      expect(res.headers['content-security-policy']).toContain("frame-ancestors 'none'");
      expect(res.headers['content-security-policy']).toContain("object-src 'none'");
    });

    it('rejects JSON request bodies larger than 256kb with 413 PAYLOAD_TOO_LARGE', async () => {
      const oversizedPayload = { data: 'a'.repeat(300 * 1024) };
      const res = await request(app).post('/api/auth/login').send(oversizedPayload);

      expect(res.status).toBe(413);
      expect(res.body).toMatchObject({
        success: false,
        error: {
          code: 'PAYLOAD_TOO_LARGE',
        },
      });
    });

    it('returns 403 FORBIDDEN for disallowed CORS origins in production', async () => {
      env.NODE_ENV = 'production';
      env.corsOriginsList = ['https://rally.events'];

      const deniedRes = await request(app)
        .get('/')
        .set('Origin', 'https://evil.example.com');
      expect(deniedRes.status).toBe(403);
      expect(deniedRes.body).toMatchObject({
        success: false,
        error: {
          code: 'FORBIDDEN',
        },
      });

      const allowedRes = await request(app)
        .get('/')
        .set('Origin', 'https://rally.events');
      expect(allowedRes.status).toBe(200);
      expect(allowedRes.headers['access-control-allow-origin']).toBe('https://rally.events');
    });
  });
});

