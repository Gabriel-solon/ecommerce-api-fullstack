import { Prisma, Role } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { BadRequestError, NotFoundError } from '../../utils/errors';

const customerSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  cpfCnpj: true,
  phone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  addresses: true,
} satisfies Prisma.UserSelect;

export const customersService = {
  async getProfile(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: customerSelect,
    });
    if (!user) {
      throw new NotFoundError('Cliente não encontrado');
    }
    return user;
  },

  async updateProfile(
    userId: string,
    data: { name?: string; cpfCnpj?: string | null; phone?: string | null },
  ) {
    return prisma.user.update({
      where: { id: userId },
      data,
      select: customerSelect,
    });
  },

  async listAddresses(userId: string) {
    return prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
    });
  },

  async createAddress(
    userId: string,
    data: {
      label: string;
      street: string;
      number: string;
      complement?: string;
      district: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
      isDefault: boolean;
    },
  ) {
    return prisma.$transaction(async (tx) => {
      const existingCount = await tx.address.count({ where: { userId } });
      const shouldBeDefault = data.isDefault || existingCount === 0;

      if (shouldBeDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.create({
        data: {
          ...data,
          userId,
          isDefault: shouldBeDefault,
        },
      });
    });
  },

  async updateAddress(
    userId: string,
    addressId: string,
    data: Partial<{
      label: string;
      street: string;
      number: string;
      complement?: string;
      district: string;
      city: string;
      state: string;
      zipCode: string;
      country: string;
      isDefault: boolean;
    }>,
  ) {
    const existing = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundError('Endereço não encontrado');
    }

    return prisma.$transaction(async (tx) => {
      if (data.isDefault) {
        await tx.address.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
      }

      return tx.address.update({
        where: { id: addressId },
        data,
      });
    });
  },

  async deleteAddress(userId: string, addressId: string) {
    const existing = await prisma.address.findFirst({
      where: { id: addressId, userId },
    });
    if (!existing) {
      throw new NotFoundError('Endereço não encontrado');
    }
    await prisma.address.delete({ where: { id: addressId } });
  },

  async listAll(query: {
    search?: string;
    role?: Role;
    isActive?: boolean;
    page: number;
    limit: number;
  }) {
    const where: Prisma.UserWhereInput = {
      ...(query.role ? { role: query.role } : {}),
      ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
      ...(query.search
        ? {
            OR: [
              { name: { contains: query.search } },
              { email: { contains: query.search } },
              { cpfCnpj: { contains: query.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.user.findMany({
        where,
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          cpfCnpj: true,
          phone: true,
          isActive: true,
          createdAt: true,
        },
        orderBy: { createdAt: 'desc' },
        skip: (query.page - 1) * query.limit,
        take: query.limit,
      }),
      prisma.user.count({ where }),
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

  async getById(id: string) {
    const user = await prisma.user.findUnique({
      where: { id },
      select: customerSelect,
    });
    if (!user) {
      throw new NotFoundError('Cliente não encontrado');
    }
    return user;
  },

  async adminUpdate(
    targetUserId: string,
    actorUserId: string,
    data: { role?: Role; isActive?: boolean },
  ) {
    if (targetUserId === actorUserId && data.isActive === false) {
      throw new BadRequestError('Você não pode desativar sua própria conta');
    }
    if (targetUserId === actorUserId && data.role && data.role !== 'ADMIN') {
      throw new BadRequestError('Você não pode rebaixar sua própria permissão de ADMIN');
    }

    const existing = await prisma.user.findUnique({ where: { id: targetUserId } });
    if (!existing) {
      throw new NotFoundError('Cliente não encontrado');
    }

    return prisma.user.update({
      where: { id: targetUserId },
      data: {
        ...data,
        ...(data.isActive === false ? { refreshTokenHash: null } : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        updatedAt: true,
      },
    });
  },
};
