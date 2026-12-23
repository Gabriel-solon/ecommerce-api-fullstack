import { z } from 'zod';

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(300).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const createProductSchema = z.object({
  sku: z.string().trim().min(2).max(50).toUpperCase(),
  name: z.string().trim().min(2).max(150),
  slug: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().min(2).max(2000),
  priceCents: z.number().int().positive('Preço deve ser maior que zero (em centavos)'),
  stockQuantity: z.number().int().nonnegative().default(0),
  minStockAlert: z.number().int().nonnegative().default(5),
  isActive: z.boolean().default(true),
  categoryId: z.string().uuid().nullable().optional(),
});

export const updateProductSchema = createProductSchema
  .omit({ stockQuantity: true })
  .partial();

export const listProductsQuerySchema = z.object({
  search: z.string().trim().optional(),
  categoryId: z.string().uuid().optional(),
  categorySlug: z.string().trim().optional(),
  minPriceCents: z.coerce.number().int().nonnegative().optional(),
  maxPriceCents: z.coerce.number().int().positive().optional(),
  inStockOnly: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  includeInactive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sort: z
    .enum(['newest', 'price_asc', 'price_desc', 'name_asc'])
    .default('newest'),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const productIdParamSchema = z.object({
  id: z.string().uuid('ID inválido'),
});
