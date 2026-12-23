import crypto from 'crypto';
import { OrderStatus, Prisma, Role } from '@prisma/client';
import { hasAllPermissions } from '../../config/permissions';
import { prisma } from '../../config/prisma';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../../utils/errors';
import { calculateShippingCents } from '../cart/cart.service';
import { inventoryService } from '../inventory/inventory.service';

const ALLOWED_STATUS_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: [],
  PAID: ['PROCESSING', 'SHIPPED'],
  PROCESSING: ['SHIPPED'],
  SHIPPED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REFUNDED: [],
};

function generateOrderNumber(): string {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

function formatOrder<T extends { shippingAddress: string }>(order: T) {
  let parsedAddress: unknown = order.shippingAddress;
  try {
    parsedAddress = JSON.parse(order.shippingAddress);
  } catch {
    // keep raw string if not JSON
  }
  return {
    ...order,
    shippingAddress: parsedAddress,
  };
}

export const ordersService = {
  async createFromCart(
    userId: string,
    input: {
      addressId?: string;
      shippingAddress?: Record<string, unknown>;
      notes?: string;
    },
  ) {
    let resolvedAddress: Record<string, unknown> | null = input.shippingAddress ?? null;

    if (!resolvedAddress) {
      const address = input.addressId
        ? await prisma.address.findFirst({ where: { id: input.addressId, userId } })
        : await prisma.address.findFirst({
            where: { userId },
            orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
          });

      if (!address) {
        throw new BadRequestError(
          'Informe um endereço de entrega (addressId ou shippingAddress) ou cadastre um endereço padrão',
        );
      }

      resolvedAddress = {
        label: address.label,
        street: address.street,
        number: address.number,
        complement: address.complement,
        district: address.district,
        city: address.city,
        state: address.state,
        zipCode: address.zipCode,
        country: address.country,
      };
    }

    const order = await prisma.$transaction(async (tx) => {
      const cart = await tx.cart.findUnique({
        where: { userId },
        include: {
          items: {
            include: { product: true },
          },
        },
      });

      if (!cart || cart.items.length === 0) {
        throw new BadRequestError('Seu carrinho está vazio');
      }

      const subtotalCents = cart.items.reduce(
        (sum, item) => sum + item.product.priceCents * item.quantity,
        0,
      );
      const shippingCents = calculateShippingCents(subtotalCents);
      const discountCents = 0;
      const totalCents = subtotalCents + shippingCents - discountCents;

      const createdOrder = await tx.order.create({
        data: {
          orderNumber: generateOrderNumber(),
          userId,
          status: 'PENDING_PAYMENT',
          subtotalCents,
          shippingCents,
          discountCents,
          totalCents,
          shippingAddress: JSON.stringify(resolvedAddress),
          notes: input.notes,
          items: {
            create: cart.items.map((item) => ({
              productId: item.productId,
              productName: item.product.name,
              productSku: item.product.sku,
              unitPriceCents: item.product.priceCents,
              quantity: item.quantity,
              totalCents: item.product.priceCents * item.quantity,
            })),
          },
        },
        include: {
          items: true,
          payments: true,
        },
      });

      await inventoryService.reserveStockInTx(
        tx,
        cart.items.map((item) => ({
          productId: item.productId,
          productName: item.product.name,
          quantity: item.quantity,
        })),
        createdOrder.id,
        userId,
      );

      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });

      return createdOrder;
    });

    return formatOrder(order);
  },

  async listOrders(
    actorUserId: string,
    actorRole: Role,
    query: { status?: OrderStatus; userId?: string; page: number; limit: number },
  ) {
    const canReadAll = hasAllPermissions(actorRole, ['orders:read_all']);

    const where: Prisma.OrderWhereInput = {
      ...(canReadAll ? (query.userId ? { userId: query.userId } : {}) : { userId: actorUserId }),
      ...(query.status ? { status: query.status } : {}),
    };

    const [items, total] = await Promise.all([
      prisma.order.findMany({
        where,
        include: {
          items: true,
          payments: {
            orderBy: { createdAt: 'desc' },
          },
          ...(canReadAll
            ? { user: { select: { id: true, name: true, email: true } } }
            : {}),
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.order.count({ where }),
    ]);

    return {
      items: items.map(formatOrder),
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getOrderById(orderId: string, actorUserId: string, actorRole: Role) {
    const canReadAll = hasAllPermissions(actorRole, ['orders:read_all']);

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        items: true,
        payments: { orderBy: { createdAt: 'desc' } },
        user: { select: { id: true, name: true, email: true } },
      },
    });

    if (!order) {
      throw new NotFoundError('Pedido não encontrado');
    }

    if (!canReadAll && order.userId !== actorUserId) {
      throw new ForbiddenError('Você não tem permissão para visualizar este pedido');
    }

    return formatOrder(order);
  },

  async updateStatus(orderId: string, nextStatus: 'PROCESSING' | 'SHIPPED' | 'DELIVERED') {
    const order = await prisma.order.findUnique({ where: { id: orderId } });
    if (!order) {
      throw new NotFoundError('Pedido não encontrado');
    }

    const allowed = ALLOWED_STATUS_TRANSITIONS[order.status] ?? [];
    if (!allowed.includes(nextStatus)) {
      throw new ConflictError(
        `Transição de status inválida: ${order.status} -> ${nextStatus}`,
      );
    }

    const updated = await prisma.order.update({
      where: { id: orderId },
      data: { status: nextStatus },
      include: { items: true, payments: true },
    });

    return formatOrder(updated);
  },

  async cancelOrder(
    orderId: string,
    actorUserId: string,
    actorRole: Role,
    reason?: string,
  ) {
    const canManageAll = hasAllPermissions(actorRole, ['orders:update_status']);

    const updated = await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { items: true, payments: true },
      });

      if (!order) {
        throw new NotFoundError('Pedido não encontrado');
      }

      if (!canManageAll && order.userId !== actorUserId) {
        throw new ForbiddenError('Você não tem permissão para cancelar este pedido');
      }

      const cancellableStatuses: OrderStatus[] = canManageAll
        ? ['PENDING_PAYMENT', 'PAID', 'PROCESSING']
        : ['PENDING_PAYMENT', 'PAID'];

      if (!cancellableStatuses.includes(order.status)) {
        throw new ConflictError(
          `Não é possível cancelar um pedido no status ${order.status}`,
        );
      }

      const wasPendingPayment = order.status === 'PENDING_PAYMENT';
      const hasApprovedPayment = order.payments.some((p) => p.status === 'APPROVED');

      await inventoryService.restoreOrderStockInTx(
        tx,
        order.items.map((item) => ({
          productId: item.productId,
          productName: item.productName,
          quantity: item.quantity,
        })),
        order.id,
        wasPendingPayment,
        reason ?? `Cancelamento do pedido ${order.orderNumber}`,
        actorUserId,
      );

      if (wasPendingPayment) {
        await tx.payment.updateMany({
          where: { orderId: order.id, status: 'PENDING' },
          data: { status: 'CANCELLED' },
        });
      }

      if (hasApprovedPayment) {
        await tx.payment.updateMany({
          where: { orderId: order.id, status: 'APPROVED' },
          data: { status: 'REFUNDED', refundedAt: new Date() },
        });
      }

      const nextStatus: OrderStatus = hasApprovedPayment ? 'REFUNDED' : 'CANCELLED';

      return tx.order.update({
        where: { id: order.id },
        data: { status: nextStatus },
        include: { items: true, payments: true },
      });
    });

    return formatOrder(updated);
  },
};
