import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { BadRequestError, ConflictError, NotFoundError, UnprocessableError } from '../../utils/errors';

export interface StockOrderLine {
  productId: string;
  productName?: string;
  quantity: number;
}

export const inventoryService = {
  async getSummary(query: { lowStockOnly?: boolean; page: number; limit: number }) {
    const allProducts = await prisma.product.findMany({
      select: {
        id: true,
        sku: true,
        name: true,
        stockQuantity: true,
        reservedQuantity: true,
        minStockAlert: true,
        isActive: true,
      },
      orderBy: { stockQuantity: 'asc' },
    });

    const mapped = allProducts.map((p) => ({
      ...p,
      isLowStock: p.stockQuantity <= p.minStockAlert,
      totalPhysicalStock: p.stockQuantity + p.reservedQuantity,
    }));

    const filtered = query.lowStockOnly ? mapped.filter((p) => p.isLowStock) : mapped;
    const total = filtered.length;
    const start = (query.page - 1) * query.limit;
    const items = filtered.slice(start, start + query.limit);

    return {
      items,
      summary: {
        totalProducts: mapped.length,
        lowStockCount: mapped.filter((p) => p.isLowStock).length,
        outOfStockCount: mapped.filter((p) => p.stockQuantity === 0).length,
      },
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getProductInventory(productId: string) {
    const product = await prisma.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        sku: true,
        name: true,
        stockQuantity: true,
        reservedQuantity: true,
        minStockAlert: true,
        isActive: true,
        updatedAt: true,
      },
    });
    if (!product) {
      throw new NotFoundError('Produto não encontrado');
    }

    return {
      ...product,
      isLowStock: product.stockQuantity <= product.minStockAlert,
      totalPhysicalStock: product.stockQuantity + product.reservedQuantity,
    };
  },

  async getProductMovements(productId: string, page: number, limit: number) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) {
      throw new NotFoundError('Produto não encontrado');
    }

    const [items, total] = await Promise.all([
      prisma.stockMovement.findMany({
        where: { productId },
        include: {
          performedBy: { select: { id: true, name: true, email: true, role: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.stockMovement.count({ where: { productId } }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  },

  async adjustStock(
    productId: string,
    input: { type: 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT'; quantity: number; reason: string },
    performedById: string,
  ) {
    if ((input.type === 'INBOUND' || input.type === 'OUTBOUND') && input.quantity < 0) {
      throw new BadRequestError('Para INBOUND ou OUTBOUND, informe quantidade positiva');
    }

    return prisma.$transaction(async (tx) => {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) {
        throw new NotFoundError('Produto não encontrado');
      }

      const delta =
        input.type === 'INBOUND'
          ? input.quantity
          : input.type === 'OUTBOUND'
            ? -input.quantity
            : input.quantity;

      const nextStock = product.stockQuantity + delta;
      if (nextStock < 0) {
        throw new UnprocessableError(
          `Estoque insuficiente para saída. Disponível: ${product.stockQuantity}`,
        );
      }

      if (delta < 0) {
        const updated = await tx.product.updateMany({
          where: { id: productId, stockQuantity: { gte: Math.abs(delta) } },
          data: { stockQuantity: { decrement: Math.abs(delta) } },
        });
        if (updated.count === 0) {
          throw new ConflictError('Conflito de concorrência ao atualizar estoque');
        }
      } else {
        await tx.product.update({
          where: { id: productId },
          data: { stockQuantity: { increment: delta } },
        });
      }

      const movement = await tx.stockMovement.create({
        data: {
          productId,
          type: input.type,
          quantity: delta,
          previousStock: product.stockQuantity,
          newStock: nextStock,
          reason: input.reason,
          performedById,
        },
      });

      const updatedProduct = await tx.product.findUniqueOrThrow({ where: { id: productId } });
      return { product: updatedProduct, movement };
    });
  },

  /**
   * Atomically reserves stock when an order is created in PENDING_PAYMENT.
   * Prevents overselling under concurrent requests via conditional updateMany.
   */
  async reserveStockInTx(
    tx: Prisma.TransactionClient,
    lines: StockOrderLine[],
    orderId: string,
    userId: string,
  ) {
    for (const line of lines) {
      const current = await tx.product.findUnique({ where: { id: line.productId } });
      if (!current || !current.isActive) {
        throw new UnprocessableError(
          `Produto "${line.productName ?? line.productId}" está indisponível`,
        );
      }

      const updated = await tx.product.updateMany({
        where: {
          id: line.productId,
          isActive: true,
          stockQuantity: { gte: line.quantity },
        },
        data: {
          stockQuantity: { decrement: line.quantity },
          reservedQuantity: { increment: line.quantity },
        },
      });

      if (updated.count === 0) {
        throw new UnprocessableError(
          `Estoque insuficiente para "${current.name}". Disponível: ${current.stockQuantity}, solicitado: ${line.quantity}`,
        );
      }

      await tx.stockMovement.create({
        data: {
          productId: line.productId,
          type: 'RESERVATION',
          quantity: -line.quantity,
          previousStock: current.stockQuantity,
          newStock: current.stockQuantity - line.quantity,
          reason: 'Reserva de estoque para pedido pendente de pagamento',
          referenceId: orderId,
          performedById: userId,
        },
      });
    }
  },

  /**
   * Finalizes stock deduction when payment is approved (clears reservedQuantity).
   */
  async confirmReservedStockInTx(
    tx: Prisma.TransactionClient,
    lines: StockOrderLine[],
    orderId: string,
    userId?: string,
  ) {
    for (const line of lines) {
      const current = await tx.product.findUniqueOrThrow({ where: { id: line.productId } });
      const decrementBy = Math.min(current.reservedQuantity, line.quantity);
      if (decrementBy > 0) {
        await tx.product.update({
          where: { id: line.productId },
          data: { reservedQuantity: { decrement: decrementBy } },
        });
      }

      await tx.stockMovement.create({
        data: {
          productId: line.productId,
          type: 'OUTBOUND',
          quantity: 0,
          previousStock: current.stockQuantity,
          newStock: current.stockQuantity,
          reason: 'Confirmação de venda após pagamento aprovado',
          referenceId: orderId,
          performedById: userId ?? null,
        },
      });
    }
  },

  /**
   * Restores stock when an order is cancelled or refunded.
   */
  async restoreOrderStockInTx(
    tx: Prisma.TransactionClient,
    lines: StockOrderLine[],
    orderId: string,
    fromReserved: boolean,
    reason: string,
    performedById?: string,
  ) {
    for (const line of lines) {
      const current = await tx.product.findUniqueOrThrow({ where: { id: line.productId } });
      const releaseReserved = fromReserved ? Math.min(current.reservedQuantity, line.quantity) : 0;

      await tx.product.update({
        where: { id: line.productId },
        data: {
          stockQuantity: { increment: line.quantity },
          ...(releaseReserved > 0
            ? { reservedQuantity: { decrement: releaseReserved } }
            : {}),
        },
      });

      await tx.stockMovement.create({
        data: {
          productId: line.productId,
          type: 'RELEASE',
          quantity: line.quantity,
          previousStock: current.stockQuantity,
          newStock: current.stockQuantity + line.quantity,
          reason,
          referenceId: orderId,
          performedById: performedById ?? null,
        },
      });
    }
  },
};
