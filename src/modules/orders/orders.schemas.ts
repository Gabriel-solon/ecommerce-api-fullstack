import { OrderStatus } from '@prisma/client';
import { z } from 'zod';

const inlineShippingAddressSchema = z.object({
  street: z.string().trim().min(2).max(150),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(100).optional(),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().length(2).toUpperCase(),
  zipCode: z.string().trim().regex(/^\d{5}-?\d{3}$/, 'CEP inválido'),
  country: z.string().trim().length(2).toUpperCase().default('BR'),
});

export const createOrderSchema = z.object({
  addressId: z.string().uuid('ID de endereço inválido').optional(),
  shippingAddress: inlineShippingAddressSchema.optional(),
  notes: z.string().trim().max(500).optional(),
});

export const listOrdersQuerySchema = z.object({
  status: z.nativeEnum(OrderStatus).optional(),
  userId: z.string().uuid().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const orderIdParamSchema = z.object({
  id: z.string().uuid('ID de pedido inválido'),
});

export const updateOrderStatusSchema = z.object({
  status: z.enum(['PROCESSING', 'SHIPPED', 'DELIVERED']),
});

export const cancelOrderSchema = z.object({
  reason: z.string().trim().min(3).max(300).optional(),
});
