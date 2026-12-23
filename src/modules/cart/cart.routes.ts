import { Router } from 'express';
import { authenticate, authorize } from '../../middlewares/auth';
import { validate } from '../../middlewares/validate';
import { asyncHandler } from '../../utils/asyncHandler';
import {
  addCartItemSchema,
  cartItemParamSchema,
  updateCartItemSchema,
} from './cart.schemas';
import { cartService } from './cart.service';

export const cartRouter = Router();

cartRouter.use(authenticate, authorize('cart:manage_self'));

cartRouter.get(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await cartService.getCart(req.user!.id);
    res.status(200).json({ cart });
  }),
);

cartRouter.post(
  '/items',
  validate({ body: addCartItemSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.addItem(req.user!.id, req.body.productId, req.body.quantity);
    res.status(200).json({ cart });
  }),
);

cartRouter.patch(
  '/items/:itemId',
  validate({ params: cartItemParamSchema, body: updateCartItemSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.updateItemQuantity(
      req.user!.id,
      req.params.itemId as string,
      req.body.quantity,
    );
    res.status(200).json({ cart });
  }),
);

cartRouter.delete(
  '/items/:itemId',
  validate({ params: cartItemParamSchema }),
  asyncHandler(async (req, res) => {
    const cart = await cartService.removeItem(req.user!.id, req.params.itemId as string);
    res.status(200).json({ cart });
  }),
);

cartRouter.delete(
  '/',
  asyncHandler(async (req, res) => {
    const cart = await cartService.clearCart(req.user!.id);
    res.status(200).json({ cart });
  }),
);
