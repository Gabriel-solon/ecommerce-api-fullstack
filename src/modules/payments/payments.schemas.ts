import { PaymentMethod } from '@prisma/client';
import { z } from 'zod';

const cardSchema = z.object({
  holderName: z.string().trim().min(2).max(100),
  number: z
    .string()
    .trim()
    .transform((v) => v.replace(/\s+/g, ''))
    .refine((v) => /^\d{13,19}$/.test(v), 'Número do cartão deve conter entre 13 e 19 dígitos'),
  expMonth: z.number().int().min(1).max(12),
  expYear: z.number().int().min(2025).max(2045),
  cvv: z.string().trim().regex(/^\d{3,4}$/, 'CVV inválido'),
});

export const initiatePaymentSchema = z
  .object({
    orderId: z.string().uuid('ID do pedido inválido'),
    method: z.nativeEnum(PaymentMethod),
    idempotencyKey: z.string().trim().min(8).max(100).optional(),
    simulateOutcome: z.enum(['APPROVED', 'DECLINED', 'PENDING']).optional(),
    card: cardSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.method === 'CREDIT_CARD' && !data.card) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['card'],
        message: 'Dados do cartão são obrigatórios para pagamento via CREDIT_CARD',
      });
    }
  });

export const paymentWebhookSchema = z.object({
  transactionId: z.string().trim().min(4),
  event: z.enum(['payment.approved', 'payment.declined', 'payment.refunded']),
  failureReason: z.string().trim().max(250).optional(),
});

export const paymentIdParamSchema = z.object({
  id: z.string().uuid('ID do pagamento inválido'),
});

export const orderPaymentsParamSchema = z.object({
  orderId: z.string().uuid('ID do pedido inválido'),
});

export const refundPaymentSchema = z.object({
  reason: z.string().trim().min(3).max(300).optional(),
});
