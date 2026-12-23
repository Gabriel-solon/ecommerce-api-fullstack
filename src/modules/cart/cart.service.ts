import { env } from '../../config/env';
import { prisma } from '../../config/prisma';
import { NotFoundError, UnprocessableError } from '../../utils/errors';

export function calculateShippingCents(subtotalCents: number): number {
  if (subtotalCents === 0) return 0;
  return subtotalCents >= env.FREE_SHIPPING_THRESHOLD_CENTS ? 0 : env.DEFAULT_SHIPPING_CENTS;
}

async function getOrCreateCart(userId: string) {
  let cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            select: {
              id: true,
              sku: true,
              name: true,
              slug: true,
              priceCents: true,
              stockQuantity: true,
              isActive: true,
            },
          },
        },
        orderBy: { createdAt: 'asc' },
      },
    },
  });

  if (!cart) {
    cart = await prisma.cart.create({
      data: { userId },
      include: {
        items: {
          include: {
            product: {
              select: {
                id: true,
                sku: true,
                name: true,
                slug: true,
                priceCents: true,
                stockQuantity: true,
                isActive: true,
              },
            },
          },
        },
      },
    });
  }

  return cart;
}

function formatCart(cart: Awaited<ReturnType<typeof getOrCreateCart>>) {
  let subtotalCents = 0;
  let totalItems = 0;

  const items = cart.items.map((item) => {
    const lineTotalCents = item.product.priceCents * item.quantity;
    subtotalCents += lineTotalCents;
    totalItems += item.quantity;

    const available = item.product.isActive && item.product.stockQuantity >= item.quantity;

    return {
      id: item.id,
      productId: item.productId,
      quantity: item.quantity,
      unitPriceCents: item.product.priceCents,
      lineTotalCents,
      available,
      product: item.product,
    };
  });

  const estimatedShippingCents = calculateShippingCents(subtotalCents);
  const estimatedTotalCents = subtotalCents + estimatedShippingCents;

  return {
    id: cart.id,
    userId: cart.userId,
    items,
    summary: {
      totalItems,
      subtotalCents,
      estimatedShippingCents,
      estimatedTotalCents,
      freeShippingThresholdCents: env.FREE_SHIPPING_THRESHOLD_CENTS,
      hasUnavailableItems: items.some((i) => !i.available),
    },
    updatedAt: cart.updatedAt,
  };
}

export const cartService = {
  async getCart(userId: string) {
    const cart = await getOrCreateCart(userId);
    return formatCart(cart);
  },

  async addItem(userId: string, productId: string, quantity: number) {
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product || !product.isActive) {
      throw new NotFoundError('Produto não encontrado ou inativo');
    }

    const cart = await getOrCreateCart(userId);
    const existingItem = cart.items.find((i) => i.productId === productId);
    const nextQty = (existingItem?.quantity ?? 0) + quantity;

    if (product.stockQuantity < nextQty) {
      throw new UnprocessableError(
        `Estoque insuficiente para "${product.name}". Disponível: ${product.stockQuantity}`,
      );
    }

    if (existingItem) {
      await prisma.cartItem.update({
        where: { id: existingItem.id },
        data: { quantity: nextQty },
      });
    } else {
      await prisma.cartItem.create({
        data: {
          cartId: cart.id,
          productId,
          quantity,
        },
      });
    }

    const updated = await getOrCreateCart(userId);
    return formatCart(updated);
  },

  async updateItemQuantity(userId: string, itemId: string, quantity: number) {
    const cart = await getOrCreateCart(userId);
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) {
      throw new NotFoundError('Item não encontrado no carrinho');
    }

    if (quantity === 0) {
      await prisma.cartItem.delete({ where: { id: itemId } });
      const updated = await getOrCreateCart(userId);
      return formatCart(updated);
    }

    if (!item.product.isActive || item.product.stockQuantity < quantity) {
      throw new UnprocessableError(
        `Estoque insuficiente para "${item.product.name}". Disponível: ${item.product.stockQuantity}`,
      );
    }

    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });

    const updated = await getOrCreateCart(userId);
    return formatCart(updated);
  },

  async removeItem(userId: string, itemId: string) {
    const cart = await getOrCreateCart(userId);
    const item = cart.items.find((i) => i.id === itemId);
    if (!item) {
      throw new NotFoundError('Item não encontrado no carrinho');
    }

    await prisma.cartItem.delete({ where: { id: itemId } });
    const updated = await getOrCreateCart(userId);
    return formatCart(updated);
  },

  async clearCart(userId: string) {
    const cart = await getOrCreateCart(userId);
    await prisma.cartItem.deleteMany({ where: { cartId: cart.id } });
    const updated = await getOrCreateCart(userId);
    return formatCart(updated);
  },
};
