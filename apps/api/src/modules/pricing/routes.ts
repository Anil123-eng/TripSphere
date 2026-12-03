import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { asyncHandler, AppError } from '../../middleware/error-handler.js';
import { validate } from '../../middleware/validation.js';
import { pricingClient } from '../../services/pricing-client.js';

const router = Router();

const calculateSchema = z.object({
  room_type_id: z.string().uuid(),
  check_in: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  check_out: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  rate_plan_id: z.string().uuid().optional()
});

router.post(
  '/calculate',
  authenticate,
  validate(calculateSchema, 'body'),
  asyncHandler(async (req, res) => {
    const { room_type_id, check_in, check_out, rate_plan_id } = (req as any).validated_body as any;
    try {
      const result = await pricingClient.calculate({ room_type_id, check_in, check_out, rate_plan_id });
      res.json({ data: result });
    } catch {
      throw new AppError('Pricing service unavailable', 502, 'ERR_PRICING_SERVICE_UNAVAILABLE');
    }
  })
);

export { router };
