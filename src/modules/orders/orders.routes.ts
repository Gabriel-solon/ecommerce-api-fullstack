import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  cancelOrderSchema,
  createOrderSchema,
  listOrdersQuerySchema,
  orderIdParamSchema,
  updateOrderStatusSchema,
} from './orders.schemas';
import { ordersService } from './orders.service';

export const ordersRouter = Router();

ordersRouter.use(authenticate);

ordersRouter.post(
  '/',
  authorize('orders:create'),
  validate({ body: createOrderSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.createFromCart(req.user!.id, req.body);
    res.status(201).json({ order });
  }),
);

ordersRouter.get(
  '/',
  authorize('orders:read_self'),
  validate({ query: listOrdersQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await ordersService.listOrders(
      req.user!.id,
      req.user!.role,
      req.query as never,
    );
    res.status(200).json(result);
  }),
);

ordersRouter.get(
  '/:id',
  authorize('orders:read_self'),
  validate({ params: orderIdParamSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.getOrderById(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
    );
    res.status(200).json({ order });
  }),
);

ordersRouter.patch(
  '/:id/status',
  authorize('orders:update_status'),
  validate({ params: orderIdParamSchema, body: updateOrderStatusSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.updateStatus(req.params.id as string, req.body.status);
    res.status(200).json({ order });
  }),
);

ordersRouter.post(
  '/:id/cancel',
  authorize('orders:cancel_self'),
  validate({ params: orderIdParamSchema, body: cancelOrderSchema }),
  asyncHandler(async (req, res) => {
    const order = await ordersService.cancelOrder(
      req.params.id as string,
      req.user!.id,
      req.user!.role,
      req.body.reason,
    );
    res.status(200).json({ order });
  }),
);
