import { z } from 'zod';

export const inventorySummaryQuerySchema = z.object({
  lowStockOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const productIdInventoryParamSchema = z.object({
  productId: z.string().uuid('ID de produto inválido'),
});

export const adjustStockSchema = z.object({
  type: z.enum(['INBOUND', 'OUTBOUND', 'ADJUSTMENT']),
  quantity: z
    .number()
    .int()
    .refine((n) => n !== 0, 'Quantidade não pode ser zero'),
  reason: z.string().trim().min(3, 'Motivo é obrigatório').max(250),
});

export const movementsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
