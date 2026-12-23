import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { prisma } from '../../config/prisma';
import { getPermissionsForRole } from '../../config/permissions';
import { ConflictError, UnauthorizedError } from '../../utils/errors';
import { hashToken, signAccessToken, signRefreshToken, verifyRefreshToken } from '../../utils/jwt';
import { ChangePasswordInput, LoginInput, RegisterInput } from './auth.schemas';

const BCRYPT_ROUNDS = 10;

function sanitizeUser(user: {
  id: string;
  name: string;
  email: string;
  role: 'CUSTOMER' | 'STAFF' | 'ADMIN';
  cpfCnpj: string | null;
  phone: string | null;
  isActive: boolean;
  createdAt: Date;
}) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    permissions: getPermissionsForRole(user.role),
    cpfCnpj: user.cpfCnpj,
    phone: user.phone,
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

async function issueTokens(user: { id: string; email: string; role: 'CUSTOMER' | 'STAFF' | 'ADMIN' }) {
  const accessToken = signAccessToken({
    sub: user.id,
    email: user.email,
    role: user.role,
  });
  const refreshToken = signRefreshToken(user.id);
  const refreshTokenHash = hashToken(refreshToken);

  await prisma.user.update({
    where: { id: user.id },
    data: { refreshTokenHash },
  });

  return { accessToken, refreshToken };
}

export const authService = {
  async register(input: RegisterInput) {
    const existing = await prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictError('E-mail já cadastrado');
    }

    const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        cpfCnpj: input.cpfCnpj,
        phone: input.phone,
        role: 'CUSTOMER',
        cart: { create: {} },
      },
    });

    const tokens = await issueTokens(user);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({ where: { email: input.email } });
    if (!user || !user.isActive) {
      throw new UnauthorizedError('Credenciais inválidas');
    }

    const validPassword = await bcrypt.compare(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedError('Credenciais inválidas');
    }

    const tokens = await issueTokens(user);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  async refresh(refreshToken: string) {
    let payload: { sub: string };
    try {
      payload = verifyRefreshToken(refreshToken);
    } catch {
      throw new UnauthorizedError('Refresh token inválido ou expirado');
    }

    const user = await prisma.user.findUnique({ where: { id: payload.sub } });
    if (!user || !user.isActive || !user.refreshTokenHash) {
      throw new UnauthorizedError('Sessão inválida ou encerrada');
    }

    const incomingHash = hashToken(refreshToken);
    const storedBuf = Buffer.from(user.refreshTokenHash, 'utf8');
    const incomingBuf = Buffer.from(incomingHash, 'utf8');
    const matches =
      storedBuf.length === incomingBuf.length && crypto.timingSafeEqual(storedBuf, incomingBuf);

    if (!matches) {
      // Possible token reuse: revoke active session
      await prisma.user.update({
        where: { id: user.id },
        data: { refreshTokenHash: null },
      });
      throw new UnauthorizedError('Refresh token já utilizado ou revogado');
    }

    const tokens = await issueTokens(user);
    return {
      user: sanitizeUser(user),
      ...tokens,
    };
  },

  async logout(userId: string) {
    await prisma.user.update({
      where: { id: userId },
      data: { refreshTokenHash: null },
    });
  },

  async changePassword(userId: string, input: ChangePasswordInput) {
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user) {
      throw new UnauthorizedError('Usuário não encontrado');
    }

    const matches = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!matches) {
      throw new UnauthorizedError('Senha atual incorreta');
    }

    const passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_ROUNDS);
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash, refreshTokenHash: null },
    });
  },
};
