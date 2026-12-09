import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { errorHandler } from './middleware/error-handler.js';
import openapiSpec from '../../../openapi.json' with { type: 'json' };
import { requestIdMiddleware, getRequestId } from './middleware/request-id.js';
import { authenticate, requireRole } from './middleware/auth.js';
import { idempotencyMiddleware, captureIdempotentResponse } from './middleware/idempotency.js';
import { getConfig } from './config.js';
import * as authRoutes from './modules/auth/routes.js';
import * as propertiesRoutes from './modules/properties/routes.js';
import * as inventoryRoutes from './modules/inventory/routes.js';
import * as holdsRoutes from './modules/holds/routes.js';
import * as reservationsRoutes from './modules/reservations/routes.js';
import * as paymentsRoutes from './modules/payments/routes.js';
import * as cancellationsRoutes from './modules/cancellations/routes.js';
import * as refundsRoutes from './modules/refunds/routes.js';
import * as guestsRoutes from './modules/guests/routes.js';
import * as itineraryRoutes from './modules/itinerary/routes.js';
import * as notificationsRoutes from './modules/notifications/routes.js';
import * as searchRoutes from './modules/search/routes.js';
import * as pricingRoutes from './modules/pricing/routes.js';
import * as integrationsRoutes from './modules/integrations/routes.js';

const config = getConfig();

export function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  app.use(helmet({ crossOriginResourcePolicy: false }));

  // config.WEB_URL is a normalized list of allowed origins (no trailing slashes).
  const allowedOrigins = new Set(config.WEB_URL);
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (same-origin, server-to-server,
        // curl, health checks) are not subject to CORS.
        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        callback(null, allowedOrigins.has(normalizedOrigin));
      },
      credentials: true
    })
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(requestIdMiddleware);

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'booking-api', request_id: getRequestId(_req) });
  });

  app.get('/ready', async (_req, res) => {
    try {
      const { getPool } = await import('./db/pool.js');
      const client = await getPool().connect();
      try {
        await client.query('SELECT 1');
        res.json({ status: 'ready', service: 'booking-api', request_id: getRequestId(_req) });
      } finally {
        client.release();
      }
    } catch (err) {
      res.status(503).json({ status: 'not ready', service: 'booking-api', error: String(err) });
    }
  });

  // OpenAPI docs (served from static spec)
  app.get('/openapi.json', (_req, res) => {
    res.type('application/json').send(openapiSpec);
  });

  app.use('/api/v1/auth', authRoutes.router);
  app.use('/api/v1/properties', propertiesRoutes.router);
  app.use('/api/v1/inventory', authenticate, inventoryRoutes.router);
  app.use('/api/v1/holds', authenticate, idempotencyMiddleware, captureIdempotentResponse, holdsRoutes.router);
  app.use('/api/v1/reservations', authenticate, idempotencyMiddleware, captureIdempotentResponse, reservationsRoutes.router);
  app.use('/api/v1/payments', authenticate, idempotencyMiddleware, captureIdempotentResponse, paymentsRoutes.router);
  app.use('/api/v1/cancellations', authenticate, idempotencyMiddleware, captureIdempotentResponse, cancellationsRoutes.router);
  app.use('/api/v1/refunds', authenticate, idempotencyMiddleware, captureIdempotentResponse, refundsRoutes.router);
  app.use('/api/v1/guests', authenticate, guestsRoutes.router);
  app.use('/api/v1/itinerary', authenticate, itineraryRoutes.router);
  app.use('/api/v1/notifications', authenticate, requireRole('platform_administrator', 'booking_support_agent'), notificationsRoutes.router);
  app.use('/api/v1/search', authenticate, searchRoutes.router);
  app.use('/api/v1/pricing', authenticate, pricingRoutes.router);
  app.use('/api/v1/integrations', authenticate, integrationsRoutes.integrationsRouter);

  // Public auth routes (no authentication)
  app.use('/api/v1/public/auth', authRoutes.publicRouter);

  // Sandbox integration endpoints (public, for provider callbacks / demo)
  app.use('/api/v1/sandbox', integrationsRoutes.sandboxRouter);
  app.use('/api/v1/sandbox/webhook', express.raw({ type: 'application/json' }), integrationsRoutes.webhookRouter);

  app.use(errorHandler);

  return app;
}
