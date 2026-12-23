import { z } from 'zod';

export const addCartItemSchema = z.object({
  productId: z.string().uuid('ID do produto inválido'),
  quantity: z.number().int().positive('Quantidade deve ser ao menos 1').max(999),
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().nonnegative('Quantidade deve ser >= 0').max(999),
});

export const cartItemParamSchema = z.object({
  itemId: z.string().uuid('ID do item do carrinho inválido'),
});
