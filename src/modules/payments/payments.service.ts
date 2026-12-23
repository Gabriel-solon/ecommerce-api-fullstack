import crypto from 'crypto';
import { PaymentMethod, PaymentStatus, Role } from '@prisma/client';
import { env } from '../../config/env';
import { hasAllPermissions } from '../../config/permissions';
import { prisma } from '../../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/errors';
import { inventoryService } from '../inventory/inventory.service';

function detectCardBrand(cardNumber: string): string {
  if (cardNumber.startsWith('4')) return 'VISA';
  if (/^(5[1-5]|2[2-7])/.test(cardNumber)) return 'MASTERCARD';
  if (/^3[47]/.test(cardNumber)) return 'AMEX';
  return 'ELO';
}

function generatePixCode(transactionId: string, amountCents: number): string {
  const amount = (amountCents / 100).toFixed(2);
  return `00020126580014BR.GOV.BCB.PIX0136${transactionId}5204000053039865406${amount}5802BR5913ECOMMERCE-API6009SAO PAULO6304SIM1`;
}

function generateBoletoCode(amountCents: number): string {
  const paddedAmount = String(amountCents).padStart(10, '0');
  const randomDigits = crypto.randomInt(10000000, 99999999);
  return `34191.79001 01043.510047 91020.150008 1 ${randomDigits}${paddedAmount}`;
}

export function signWebhookPayload(rawPayload: string): string {
  return crypto
    .createHmac('sha256', env.PAYMENT_WEBHOOK_SECRET)
    .update(rawPayload)
    .digest('hex');
}

export const paymentsService = {
  async initiatePayment(
    actorUserId: string,
    actorRole: Role,
    input: {
      orderId: string;
      method: PaymentMethod;
      idempotencyKey?: string;
      simulateOutcome?: 'APPROVED' | 'DECLINED' | 'PENDING';
      card?: {
        holderName: string;
        number: string;
        expMonth: number;
        expYear: number;
        cvv: string;
      };
    },
  ) {
    const idempotencyKey = input.idempotencyKey ?? crypto.randomUUID();

    const existingByKey = await prisma.payment.findUnique({
      where: { idempotencyKey },
    });
    if (existingByKey) {
      if (existingByKey.orderId !== input.orderId) {
        throw new ConflictError('Idempotency key já utilizada em outro pedido');
      }
      return { payment: existingByKey, idempotentReplay: true };
    }

    const order = await prisma.order.findUnique({
      where: { id: input.orderId },
      include: { items: true, payments: true },
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado');
    }

    const isAdminOrStaff = hasAllPermissions(actorRole, ['payments:read_all']);
    if (!isAdminOrStaff && order.userId !== actorUserId) {
      throw new ForbiddenError('Você não tem permissão para pagar este pedido');
    }

    if (order.status !== 'PENDING_PAYMENT') {
      throw new ConflictError(
        `Pedido ${order.orderNumber} não está aguardando pagamento (status atual: ${order.status})`,
      );
    }

    const transactionId = `SIM-TX-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;

    let status: PaymentStatus = 'PENDING';
    let failureReason: string | null = null;
    let cardLast4: string | null = null;
    let cardBrand: string | null = null;
    let pixCode: string | null = null;
    let boletoCode: string | null = null;

    if (input.method === 'CREDIT_CARD' && input.card) {
      cardLast4 = input.card.number.slice(-4);
      cardBrand = detectCardBrand(input.card.number);

      if (input.simulateOutcome) {
        status = input.simulateOutcome;
      } else if (cardLast4 === '0000') {
        status = 'DECLINED';
        failureReason = 'Transação recusada pelo emissor do cartão (simulação 0000)';
      } else if (cardLast4 === '9999') {
        status = 'PENDING';
      } else {
        status = 'APPROVED';
      }

      if (status === 'DECLINED' && !failureReason) {
        failureReason = 'Pagamento recusado pelo gateway simulado';
      }
    } else if (input.method === 'PIX') {
      pixCode = generatePixCode(transactionId, order.totalCents);
      status = input.simulateOutcome ?? 'PENDING';
      if (status === 'DECLINED') {
        failureReason = 'PIX expirado ou cancelado (simulado)';
      }
    } else if (input.method === 'BOLETO') {
      boletoCode = generateBoletoCode(order.totalCents);
      status = input.simulateOutcome ?? 'PENDING';
      if (status === 'DECLINED') {
        failureReason = 'Boleto recusado na compensação (simulado)';
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          orderId: order.id,
          idempotencyKey,
          transactionId,
          method: input.method,
          status,
          amountCents: order.totalCents,
          cardLast4,
          cardBrand,
          pixCode,
          boletoCode,
          failureReason,
          paidAt: status === 'APPROVED' ? new Date() : null,
          gatewayPayload: JSON.stringify({
            gateway: 'SimulatedPay',
            simulatedAt: new Date().toISOString(),
            method: input.method,
          }),
        },
      });

      if (status === 'APPROVED') {
        await tx.order.update({
          where: { id: order.id },
          data: { status: 'PAID' },
        });

        await inventoryService.confirmReservedStockInTx(
          tx,
          order.items.map((item) => ({
            productId: item.productId,
            productName: item.productName,
            quantity: item.quantity,
          })),
          order.id,
          actorUserId,
        );
      }

      return payment;
    });

    return { payment: result, idempotentReplay: false };
  },

  async processWebhook(
    rawBody: string,
    signatureHeader: string | undefined,
    payload: {
      transactionId: string;
      event: 'payment.approved' | 'payment.declined' | 'payment.refunded';
      failureReason?: string;
    },
  ) {
    if (!signatureHeader) {
      throw new UnauthorizedError('Assinatura do webhook ausente (x-webhook-signature)');
    }

    const expectedSig = signWebhookPayload(rawBody);
    const sigBuffer = Buffer.from(signatureHeader, 'utf8');
    const expectedBuffer = Buffer.from(expectedSig, 'utf8');

    if (
      sigBuffer.length !== expectedBuffer.length ||
      !crypto.timingSafeEqual(sigBuffer, expectedBuffer)
    ) {
      throw new UnauthorizedError('Assinatura HMAC do webhook inválida');
    }

    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { transactionId: payload.transactionId },
        include: {
          order: { include: { items: true } },
        },
      });

      if (!payment) {
        throw new NotFoundError('Transação de pagamento não encontrada');
      }

      if (payload.event === 'payment.approved') {
        if (payment.status === 'APPROVED') {
          return { payment, orderStatus: payment.order.status, alreadyProcessed: true };
        }
        if (payment.status !== 'PENDING') {
          throw new ConflictError(
            `Não é possível aprovar pagamento no status ${payment.status}`,
          );
        }
        if (payment.order.status !== 'PENDING_PAYMENT') {
          throw new ConflictError(
            `Pedido ${payment.order.orderNumber} não está mais pendente de pagamento`,
          );
        }

        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: { status: 'APPROVED', paidAt: new Date() },
        });

        await tx.order.update({
          where: { id: payment.orderId },
          data: { status: 'PAID' },
        });

        await inventoryService.confirmReservedStockInTx(
          tx,
          payment.order.items.map((i) => ({
            productId: i.productId,
            productName: i.productName,
            quantity: i.quantity,
          })),
          payment.orderId,
        );

        return { payment: updatedPayment, orderStatus: 'PAID', alreadyProcessed: false };
      }

      if (payload.event === 'payment.declined') {
        if (payment.status === 'DECLINED') {
          return { payment, orderStatus: payment.order.status, alreadyProcessed: true };
        }
        if (payment.status !== 'PENDING') {
          throw new ConflictError(
            `Não é possível recusar pagamento no status ${payment.status}`,
          );
        }

        const updatedPayment = await tx.payment.update({
          where: { id: payment.id },
          data: {
            status: 'DECLINED',
            failureReason: payload.failureReason ?? 'Pagamento recusado via webhook',
          },
        });

        return { payment: updatedPayment, orderStatus: payment.order.status, alreadyProcessed: false };
      }

      // payment.refunded
      if (payment.status === 'REFUNDED') {
        return { payment, orderStatus: payment.order.status, alreadyProcessed: true };
      }
      if (payment.status !== 'APPROVED') {
        throw new ConflictError('Apenas pagamentos aprovados podem ser estornados');
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED', refundedAt: new Date() },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: 'REFUNDED' },
      });

      await inventoryService.restoreOrderStockInTx(
        tx,
        payment.order.items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
        })),
        payment.orderId,
        false,
        `Estorno via webhook da transação ${payment.transactionId}`,
      );

      return { payment: updatedPayment, orderStatus: 'REFUNDED', alreadyProcessed: false };
    });
  },

  async refundPayment(paymentId: string, performedById: string, reason?: string) {
    return prisma.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({
        where: { id: paymentId },
        include: {
          order: { include: { items: true } },
        },
      });

      if (!payment) {
        throw new NotFoundError('Pagamento não encontrado');
      }
      if (payment.status !== 'APPROVED') {
        throw new BadRequestError('Apenas pagamentos aprovados podem ser estornados');
      }
      if (payment.order.status === 'SHIPPED' || payment.order.status === 'DELIVERED') {
        throw new ConflictError(
          `Não é possível estornar automaticamente um pedido já ${payment.order.status}`,
        );
      }

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: { status: 'REFUNDED', refundedAt: new Date() },
      });

      await tx.order.update({
        where: { id: payment.orderId },
        data: { status: 'REFUNDED' },
      });

      await inventoryService.restoreOrderStockInTx(
        tx,
        payment.order.items.map((i) => ({
          productId: i.productId,
          productName: i.productName,
          quantity: i.quantity,
        })),
        payment.orderId,
        false,
        reason ?? `Estorno administrativo do pagamento ${payment.transactionId}`,
        performedById,
      );

      return updatedPayment;
    });
  },

  async listByOrder(orderId: string, actorUserId: string, actorRole: Role) {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundError('Pedido não encontrado');
    }

    const canReadAll = hasAllPermissions(actorRole, ['payments:read_all']);
    if (!canReadAll && order.userId !== actorUserId) {
      throw new ForbiddenError('Você não tem permissão para consultar pagamentos deste pedido');
    }

    return prisma.payment.findMany({
      where: { orderId },
      orderBy: { createdAt: 'desc' },
    });
  },
};
