import crypto from 'node:crypto';
import express from 'express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import cors from 'cors';
import { env } from './config/env.js';
import { logger } from './utils/logger.js';
import { ForbiddenError, NotFoundError } from './utils/errors.js';
import { errorHandler } from './middleware/error.js';
import { globalLimiter, verifyWebhookIp } from './middleware/rateLimit.js';
import { healthRouter } from './routes/health.js';
import { authRouter } from './modules/auth/routes.js';
import { usersRouter } from './modules/users/routes.js';
import { notificationsRouter } from './modules/notifications/routes.js';
import { organizerRouter } from './modules/organizer/routes.js';
import { eventsRouter } from './modules/events/routes.js';
import { ticketTypesRouter, ticketsRouter } from './modules/tickets/routes.js';
import { ordersRouter } from './modules/orders/routes.js';
import { paymentsRouter } from './modules/payments/routes.js';
import { adminRouter } from './modules/admin/routes.js';
import { handleWebhook } from './modules/payments/controller.js';
import { handlePayoutWebhook } from './modules/organizer/controller.js';
import { swaggerSpec, swaggerUi } from './docs/swagger.js';

export const app = express();

// Trust reverse proxy headers when configured for accurate client IP resolution
app.set('trust proxy', env.TRUST_PROXY);

// 1. Security headers
app.use(helmet());
app.use(cookieParser());

// 2. CORS configuration with allowlist
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);

      if (
        env.corsOriginsList.includes('*') ||
        env.corsOriginsList.includes(origin) ||
        env.NODE_ENV !== 'production'
      ) {
        return callback(null, true);
      }

      return callback(new ForbiddenError(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
  })
);

// 2b. Origin / Referer CSRF protection for state-changing requests in production
const CSRF_EXEMPT_PATHS = new Set([
  '/api/webhooks/chapa',
  '/api/payouts/webhook',
  '/api/payments/webhook',
]);

app.use((req, res, next) => {
  if (env.NODE_ENV !== 'production') {
    return next();
  }

  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method) || CSRF_EXEMPT_PATHS.has(req.path)) {
    return next();
  }

  if (env.corsOriginsList.includes('*')) {
    return next();
  }

  let requestOrigin = req.headers.origin;
  if (!requestOrigin && req.headers.referer) {
    try {
      requestOrigin = new URL(req.headers.referer).origin;
    } catch {
      requestOrigin = undefined;
    }
  }

  if (!requestOrigin) {
    // Allow non-browser/Bearer requests without Origin/Referer when no auth cookies are attached
    const hasAuthCookies = Boolean(req.cookies?.access_token || req.cookies?.refresh_token);
    if (hasAuthCookies) {
      return next(new ForbiddenError('Cross-site request origin not allowed'));
    }
    return next();
  }

  if (!env.corsOriginsList.includes(requestOrigin)) {
    return next(new ForbiddenError('Cross-site request origin not allowed'));
  }

  return next();
});

// Body parsing with strict size limit and rawBody capture for webhook signature verification
app.use(
  express.json({
    limit: '256kb',
    verify: (req, res, buf) => {
      req.rawBody = buf;
    },
  })
);
app.use(express.urlencoded({ extended: true, limit: '256kb' }));

// 4. Request ID and correlation tracing middleware
app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('x-request-id', req.id);
  next();
});

// 5. Request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info(
      {
        reqId: req.id,
        method: req.method,
        url: req.originalUrl,
        statusCode: res.statusCode,
        duration: `${duration}ms`,
      },
      'Incoming Request'
    );
  });
  next();
});

// 6. Audit context initialization middleware
app.use((req, res, next) => {
  req.auditContext = {
    userId: null,
    ip: req.ip || req.socket?.remoteAddress || null,
  };
  next();
});

// 7. Global Rate Limiting & Routes
app.use(globalLimiter);
app.use(healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/users', usersRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/organizers', organizerRouter);
app.use('/api/events', eventsRouter);
app.use('/api/ticket-types', ticketTypesRouter);
app.use('/api/tickets', ticketsRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/payments', paymentsRouter);
app.use('/api/admin', adminRouter);
// Webhook route alias for external gateway (Chapa configured endpoint)
app.post('/api/webhooks/chapa', verifyWebhookIp, handleWebhook);
app.post('/api/payouts/webhook', verifyWebhookIp, handlePayoutWebhook);


// Swagger Documentation
app.get('/api-docs/json', (req, res) => {
  res.setHeader('Content-Type', 'application/json');
  res.send(swaggerSpec);
});
app.use(
  '/api-docs',
  (req, res, next) => {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none';"
    );
    next();
  },
  swaggerUi.serve,
  swaggerUi.setup(swaggerSpec)
);
app.use('/docs', (req, res) => res.redirect('/api-docs'));

// Root route
app.get('/', (req, res) => {
  res.status(200).json({
    success: true,
    data: {
      name: 'Rally API',
      version: '1.0.0',
      status: 'operational',
    },
  });
});

// 7. 404 Route Not Found Handler
app.use((req, res, next) => {
  next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
});

// 8. Global Error Handler (must be registered last)
app.use(errorHandler);

export default app;
