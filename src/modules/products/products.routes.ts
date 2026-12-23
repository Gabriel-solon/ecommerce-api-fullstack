import { Router } from 'express';
import { hasAllPermissions } from '../../config/permissions';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import { verifyAccessToken } from '../../utils/jwt';
import {
  createCategorySchema,
  createProductSchema,
  listProductsQuerySchema,
  productIdParamSchema,
  updateCategorySchema,
  updateProductSchema,
} from './products.schemas';
import { productsService } from './products.service';

export const productsRouter = Router();

function canReadInactiveFromHeader(authHeader?: string): boolean {
  if (!authHeader?.startsWith('Bearer ')) return false;
  try {
    const payload = verifyAccessToken(authHeader.slice(7).trim());
    return hasAllPermissions(payload.role, ['products:write']);
  } catch {
    return false;
  }
}

// Categories
productsRouter.get(
  '/categories',
  asyncHandler(async (_req, res) => {
    const items = await productsService.listCategories();
    res.status(200).json({ items });
  }),
);

productsRouter.post(
  '/categories',
  authenticate,
  authorize('products:write'),
  validate({ body: createCategorySchema }),
  asyncHandler(async (req, res) => {
    const category = await productsService.createCategory(req.body);
    res.status(201).json({ category });
  }),
);

productsRouter.patch(
  '/categories/:id',
  authenticate,
  authorize('products:write'),
  validate({ params: productIdParamSchema, body: updateCategorySchema }),
  asyncHandler(async (req, res) => {
    const category = await productsService.updateCategory(req.params.id as string, req.body);
    res.status(200).json({ category });
  }),
);

productsRouter.delete(
  '/categories/:id',
  authenticate,
  authorize('products:delete'),
  validate({ params: productIdParamSchema }),
  asyncHandler(async (req, res) => {
    await productsService.deleteCategory(req.params.id as string);
    res.status(204).send();
  }),
);

// Products
productsRouter.get(
  '/',
  validate({ query: listProductsQuerySchema }),
  asyncHandler(async (req, res) => {
    const canViewInactive = canReadInactiveFromHeader(req.headers.authorization);
    const result = await productsService.listProducts(req.query as never, canViewInactive);
    res.status(200).json(result);
  }),
);

productsRouter.get(
  '/:id',
  validate({ params: productIdParamSchema }),
  asyncHandler(async (req, res) => {
    const canViewInactive = canReadInactiveFromHeader(req.headers.authorization);
    const product = await productsService.getProductById(req.params.id as string, canViewInactive);
    res.status(200).json({ product });
  }),
);

productsRouter.post(
  '/',
  authenticate,
  authorize('products:write'),
  validate({ body: createProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await productsService.createProduct(req.body, req.user!.id);
    res.status(201).json({ product });
  }),
);

productsRouter.patch(
  '/:id',
  authenticate,
  authorize('products:write'),
  validate({ params: productIdParamSchema, body: updateProductSchema }),
  asyncHandler(async (req, res) => {
    const product = await productsService.updateProduct(req.params.id as string, req.body);
    res.status(200).json({ product });
  }),
);

productsRouter.delete(
  '/:id',
  authenticate,
  authorize('products:delete'),
  validate({ params: productIdParamSchema }),
  asyncHandler(async (req, res) => {
    const result = await productsService.deleteProduct(req.params.id as string);
    if (result.softDeleted) {
      res.status(200).json({
        message: 'Produto possui histórico de pedidos e foi desativado em vez de excluído',
        product: result.product,
      });
      return;
    }
    res.status(204).send();
  }),
);
