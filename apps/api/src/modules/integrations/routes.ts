import { Router } from 'express';
import crypto from 'crypto';
import { authenticate } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../middleware/error-handler.js';
import { getPool } from '../../db/pool.js';
import { logger } from '../../logger.js';
import { getConfig } from '../../config.js';

const config = getConfig();

const sandboxRouter = Router();
const webhookRouter = Router();
const integrationsRouter = Router();

sandboxRouter.post(
  '/payment-intent',
  asyncHandler(async (req, res) => {
    const { amount, currency, reservation_id } = req.body as any;
    if (!amount || !currency) {
      throw new AppError('amount and currency required', 400, 'ERR_INVALID_PAYMENT_INTENT');
    }
    const paymentReference = `PAY-${crypto.randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase()}`;
    const clientSecret = `cs_${crypto.randomUUID().replace(/-/g, '')}`;
    res.status(201).json({
      data: {
        payment_reference: paymentReference,
        client_secret: clientSecret,
        amount,
        currency,
        status: 'requires_capture',
        reservation_id: reservation_id ?? null
      }
    });
  })
);

sandboxRouter.post(
  '/payment-intent/:reference/capture',
  asyncHandler(async (req, res) => {
    const { reference } = req.params;
    const simulateFailure = req.headers['x-simulate-failure'] === 'true';
    const status = simulateFailure ? 'failed' : 'succeeded';
    res.json({
      data: {
        payment_reference: reference,
        provider_payment_id: `sandbox_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`,
        status,
        captured_at: new Date().toISOString()
      }
    });
  })
);

webhookRouter.post(
  '/',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-signature'] as string | undefined;
    const body = req.body as Buffer;
    if (!signature) {
      throw new AppError('Missing signature', 401, 'ERR_WEBHOOK_SIGNATURE_MISSING');
    }
    const expected = crypto.createHmac('sha256', config.PAYMENT_WEBHOOK_SECRET).update(body).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      throw new AppError('Invalid signature', 401, 'ERR_WEBHOOK_SIGNATURE_INVALID');
    }
    const { event_type, payment_reference, status } = JSON.parse(body.toString() || '{}');
    if (!event_type || !payment_reference) {
      throw new AppError('Invalid webhook payload', 400, 'ERR_INVALID_WEBHOOK_PAYLOAD');
    }
    // Idempotent: record event in outbox for reconciliation
    await getPool().query(
      `INSERT INTO outbox (aggregate_type, aggregate_id, event_type, payload) VALUES ('payment_webhook', $1, $2, $3)`,
      [payment_reference, event_type, JSON.stringify({ payment_reference, status, received_at: new Date().toISOString() })]
    );
    res.json({ data: { received: true } });
  })
);

integrationsRouter.post(
  '/email/send',
  authenticate,
  asyncHandler(async (req, res) => {
    const { to, subject, body } = req.body as any;
    if (!to || !subject) {
      throw new AppError('to and subject required', 400, 'ERR_INVALID_EMAIL');
    }
    logger.warn({ to, subject }, '[email mock] sending email');
    if (getConfig().ENABLE_EMAIL_NOTIFICATIONS) {
      await getPool().query(
        `INSERT INTO notifications (user_id, type, channel, recipient, status, payload) VALUES ($1, $2, 'email', $3, 'sent', $4)`,
        ['00000000-0000-0000-0000-000000000000', 'email_sent', to, JSON.stringify({ subject, body })]
      );
    }
    res.json({ data: { accepted: true, provider: 'smtp_mock' } });
  })
);

integrationsRouter.get(
  '/maps/geocode',
  authenticate,
  asyncHandler(async (req, res) => {
    const { address } = req.query as any;
    if (!address) {
      throw new AppError('address required', 400, 'ERR_INVALID_GEOCODE');
    }
    const hash = crypto.createHash('md5').update(String(address)).digest('hex');
    const lat = 18 + parseInt(hash.slice(0, 2), 16) / 255 * 56;
    const lng = -130 + parseInt(hash.slice(2, 4), 16) / 255 * 260;
    res.json({
      data: { address, latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)), provider: 'maps_mock' }
    });
  })
);

integrationsRouter.get(
  '/hotel-inventory/hotels',
  authenticate,
  asyncHandler(async (_req, res) => {
    const { getPool } = await import('../../db/pool.js');
    const rows = await getPool().query(`SELECT id, name, city, country FROM properties WHERE status = 'active' LIMIT 20`);
    res.json({ data: { hotels: rows.rows, provider: 'inventory_mock' } });
  })
);

integrationsRouter.get(
  '/hotel-inventory/hotels/:hotelId/rooms',
  authenticate,
  asyncHandler(async (req, res) => {
    const { hotelId } = req.params;
    const { getPool } = await import('../../db/pool.js');
    const rows = await getPool().query(`SELECT id, name, total_units FROM room_types WHERE property_id = $1 AND status = 'active'`, [hotelId]);
    res.json({ data: { hotel_id: hotelId, rooms: rows.rows, provider: 'inventory_mock' } });
  })
);

export { sandboxRouter, webhookRouter, integrationsRouter };
