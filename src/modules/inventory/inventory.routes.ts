import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  adjustStockSchema,
  inventorySummaryQuerySchema,
  movementsQuerySchema,
  productIdInventoryParamSchema,
} from './inventory.schemas';
import { inventoryService } from './inventory.service';

export const inventoryRouter = Router();

inventoryRouter.use(authenticate);

inventoryRouter.get(
  '/',
  authorize('inventory:read'),
  validate({ query: inventorySummaryQuerySchema }),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.getSummary(req.query as never);
    res.status(200).json(result);
  }),
);

inventoryRouter.get(
  '/:productId',
  authorize('inventory:read'),
  validate({ params: productIdInventoryParamSchema }),
  asyncHandler(async (req, res) => {
    const inventory = await inventoryService.getProductInventory(req.params.productId as string);
    res.status(200).json({ inventory });
  }),
);

inventoryRouter.get(
  '/:productId/movements',
  authorize('inventory:read'),
  validate({ params: productIdInventoryParamSchema, query: movementsQuerySchema }),
  asyncHandler(async (req, res) => {
    const { page, limit } = req.query as unknown as { page: number; limit: number };
    const result = await inventoryService.getProductMovements(req.params.productId as string, page, limit);
    res.status(200).json(result);
  }),
);

inventoryRouter.post(
  '/:productId/adjust',
  authorize('inventory:manage'),
  validate({ params: productIdInventoryParamSchema, body: adjustStockSchema }),
  asyncHandler(async (req, res) => {
    const result = await inventoryService.adjustStock(
      req.params.productId as string,
      req.body,
      req.user!.id,
    );
    res.status(200).json(result);
  }),
);
