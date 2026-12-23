import { Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { ConflictError, NotFoundError } from '../../utils/errors';
import { slugify } from '../../utils/slugify';

export const productsService = {
  async listCategories() {
    return prisma.category.findMany({
      orderBy: { name: 'asc' },
      include: {
        _count: { select: { products: true } },
      },
    });
  },

  async createCategory(data: { name: string; slug?: string; description?: string }) {
    const slug = data.slug ? slugify(data.slug) : slugify(data.name);
    const existing = await prisma.category.findFirst({
      where: { OR: [{ name: data.name }, { slug }] },
    });
    if (existing) {
      throw new ConflictError('Já existe uma categoria com esse nome ou slug');
    }

    return prisma.category.create({
      data: {
        name: data.name,
        slug,
        description: data.description,
      },
    });
  },

  async updateCategory(
    id: string,
    data: Partial<{ name: string; slug?: string; description?: string }>,
  ) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Categoria não encontrada');
    }

    const nextSlug = data.slug
      ? slugify(data.slug)
      : data.name
        ? slugify(data.name)
        : undefined;

    return prisma.category.update({
      where: { id },
      data: {
        ...(data.name ? { name: data.name } : {}),
        ...(nextSlug ? { slug: nextSlug } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
      },
    });
  },

  async deleteCategory(id: string) {
    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Categoria não encontrada');
    }
    await prisma.category.delete({ where: { id } });
  },

  async listProducts(
    query: {
      search?: string;
      categoryId?: string;
      categorySlug?: string;
      minPriceCents?: number;
      maxPriceCents?: number;
      inStockOnly?: boolean;
      includeInactive?: boolean;
      sort: 'newest' | 'price_asc' | 'price_desc' | 'name_asc';
      page: number;
      limit: number;
    },
    canViewInactive = false,
  ) {
    const showInactive = Boolean(query.includeInactive && canViewInactive);

    const where: Prisma.ProductWhereInput = {
      ...(!showInactive ? { isActive: true } : {}),
      ...(query.categoryId ? { categoryId: query.categoryId } : {}),
      ...(query.categorySlug ? { category: { slug: query.categorySlug } } : {}),
      ...(query.minPriceCents !== undefined || query.maxPriceCents !== undefined
        ? {
            priceCents: {
              ...(query.minPriceCents !== undefined ? { gte: query.minPriceCents } : {}),
              ...(query.maxPriceCents !== undefined ? { lte: query.maxPriceCents } : {}),
            },
          }
        : {}),
      ...(query.inStockOnly ? { stockQuantity: { gt: 0 } } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search } },
              { sku: { contains: query.search } },
              { description: { contains: query.search } },
            ],
          }
        : {}),
    };

    const orderBy: Prisma.ProductOrderByWithRelationInput =
      query.sort === 'price_asc'
        ? { priceCents: 'asc' }
        : query.sort === 'price_desc'
          ? { priceCents: 'desc' }
          : query.sort === 'name_asc'
            ? { name: 'asc' }
            : { createdAt: 'desc' };

    const [items, total] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
        orderBy,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.product.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
      },
    };
  },

  async getProductById(id: string, canViewInactive = false) {
    const product = await prisma.product.findUnique({
      where: { id },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
    if (!product || (!product.isActive && !canViewInactive)) {
      throw new NotFoundError('Produto não encontrado');
    }
    return product;
  },

  async createProduct(
    data: {
      sku: string;
      name: string;
      slug?: string;
      description: string;
      priceCents: number;
      stockQuantity: number;
      minStockAlert: number;
      isActive: boolean;
      categoryId?: string | null;
    },
    performedById?: string,
  ) {
    const slug = data.slug ? slugify(data.slug) : `${slugify(data.name)}-${data.sku.toLowerCase()}`;

    if (data.categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!cat) {
        throw new NotFoundError('Categoria informada não encontrada');
      }
    }

    const duplicate = await prisma.product.findFirst({
      where: { OR: [{ sku: data.sku }, { slug }] },
    });
    if (duplicate) {
      throw new ConflictError('Já existe um produto com o mesmo SKU ou slug');
    }

    return prisma.$transaction(async (tx) => {
      const product = await tx.product.create({
        data: {
          sku: data.sku,
          name: data.name,
          slug,
          description: data.description,
          priceCents: data.priceCents,
          stockQuantity: data.stockQuantity,
          minStockAlert: data.minStockAlert,
          isActive: data.isActive,
          categoryId: data.categoryId ?? null,
        },
        include: {
          category: { select: { id: true, name: true, slug: true } },
        },
      });

      if (data.stockQuantity > 0) {
        await tx.stockMovement.create({
          data: {
            productId: product.id,
            type: 'INBOUND',
            quantity: data.stockQuantity,
            previousStock: 0,
            newStock: data.stockQuantity,
            reason: 'Estoque inicial no cadastro do produto',
            performedById,
          },
        });
      }

      return product;
    });
  },

  async updateProduct(
    id: string,
    data: Partial<{
      sku: string;
      name: string;
      slug?: string;
      description: string;
      priceCents: number;
      minStockAlert: number;
      isActive: boolean;
      categoryId?: string | null;
    }>,
  ) {
    const existing = await prisma.product.findUnique({ where: { id } });
    if (!existing) {
      throw new NotFoundError('Produto não encontrado');
    }

    if (data.categoryId) {
      const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
      if (!cat) {
        throw new NotFoundError('Categoria informada não encontrada');
      }
    }

    const nextSlug = data.slug ? slugify(data.slug) : undefined;

    return prisma.product.update({
      where: { id },
      data: {
        ...data,
        ...(nextSlug ? { slug: nextSlug } : {}),
      },
      include: {
        category: { select: { id: true, name: true, slug: true } },
      },
    });
  },

  async deleteProduct(id: string) {
    const existing = await prisma.product.findUnique({
      where: { id },
      include: { _count: { select: { orderItems: true } } },
    });
    if (!existing) {
      throw new NotFoundError('Produto não encontrado');
    }

    if (existing._count.orderItems > 0) {
      // Preserve order history by deactivating instead of hard deleting
      const deactivated = await prisma.product.update({
        where: { id },
        data: { isActive: false },
      });
      return { softDeleted: true, product: deactivated };
    }

    await prisma.product.delete({ where: { id } });
    return { softDeleted: false };
  },
};
