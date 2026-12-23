import { Role } from '@prisma/client';
import { z } from 'zod';

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  cpfCnpj: z
    .string()
    .trim()
    .regex(/^\d{11}(\d{3})?$/, 'CPF (11 dígitos) ou CNPJ (14 dígitos) inválido')
    .nullable()
    .optional(),
  phone: z.string().trim().min(8).max(20).nullable().optional(),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1).max(60).default('Principal'),
  street: z.string().trim().min(2).max(150),
  number: z.string().trim().min(1).max(20),
  complement: z.string().trim().max(100).optional(),
  district: z.string().trim().min(2).max(100),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().length(2, 'UF deve conter 2 caracteres').toUpperCase(),
  zipCode: z.string().trim().regex(/^\d{5}-?\d{3}$/, 'CEP inválido (ex: 01001-000)'),
  country: z.string().trim().length(2).toUpperCase().default('BR'),
  isDefault: z.boolean().default(false),
});

export const updateAddressSchema = addressSchema.partial();

export const listCustomersQuerySchema = z.object({
  search: z.string().trim().optional(),
  role: z.nativeEnum(Role).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const adminUpdateCustomerSchema = z.object({
  role: z.nativeEnum(Role).optional(),
  isActive: z.boolean().optional(),
});

export const idParamSchema = z.object({
  id: z.string().uuid('ID inválido'),
});

export const addressIdParamSchema = z.object({
  addressId: z.string().uuid('ID do endereço inválido'),
});
