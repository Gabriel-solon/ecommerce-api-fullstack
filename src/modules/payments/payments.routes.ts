import { Request, Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  initiatePaymentSchema,
  orderPaymentsParamSchema,
  paymentIdParamSchema,
  paymentWebhookSchema,
  refundPaymentSchema,
} from './payments.schemas';
import { paymentsService } from './payments.service';

export const paymentsRouter = Router();

paymentsRouter.post(
  '/checkout',
  authenticate,
  authorize('payments:create_self'),
  validate({ body: initiatePaymentSchema }),
  asyncHandler(async (req, res) => {
    const result = await paymentsService.initiatePayment(
      req.user!.id,
      req.user!.role,
      req.body,
    );
    res.status(result.idempotentReplay ? 200 : 201).json(result);
  }),
);

paymentsRouter.post(
  '/webhook',
  validate({ body: paymentWebhookSchema }),
  asyncHandler(async (req: Request & { rawBody?: string }, res) => {
    const rawBody = req.rawBody ?? JSON.stringify(req.body);
    const signature = req.header('x-webhook-signature');
    const result = await paymentsService.processWebhook(rawBody, signature, req.body);
    res.status(200).json(result);
  }),
);

paymentsRouter.get(
  '/order/:orderId',
  authenticate,
  authorize('payments:read_self'),
  validate({ params: orderPaymentsParamSchema }),
  asyncHandler(async (req, res) => {
    const items = await paymentsService.listByOrder(
      req.params.orderId as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({ items });
  }),
);

paymentsRouter.post(
  '/:id/refund',
  authenticate,
  authorize('payments:refund'),
  validate({ params: paymentIdParamSchema, body: refundPaymentSchema }),
  asyncHandler(async (req, res) => {
    const payment = await paymentsService.refundPayment(
      req.params.id as string,
      req.user!.id,
      req.body.reason,
    );
    res.status(200).json({ payment });
  }),
);
