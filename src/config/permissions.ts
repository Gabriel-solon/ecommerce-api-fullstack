import { Role } from '@prisma/client';

export type Permission =
  | 'customers:read_self'
  | 'customers:update_self'
  | 'customers:read_all'
  | 'customers:manage'
  | 'products:read'
  | 'products:write'
  | 'products:delete'
  | 'inventory:read'
  | 'inventory:manage'
  | 'cart:manage_self'
  | 'orders:create'
  | 'orders:read_self'
  | 'orders:cancel_self'
  | 'orders:read_all'
  | 'orders:update_status'
  | 'payments:create_self'
  | 'payments:read_self'
  | 'payments:read_all'
  | 'payments:refund';

const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  CUSTOMER: [
    'customers:read_self',
    'customers:update_self',
    'products:read',
    'cart:manage_self',
    'orders:create',
    'orders:read_self',
    'orders:cancel_self',
    'payments:create_self',
    'payments:read_self',
  ],
  STAFF: [
    'customers:read_self',
    'customers:update_self',
    'customers:read_all',
    'products:read',
    'products:write',
    'inventory:read',
    'inventory:manage',
    'cart:manage_self',
    'orders:create',
    'orders:read_self',
    'orders:cancel_self',
    'orders:read_all',
    'orders:update_status',
    'payments:create_self',
    'payments:read_self',
    'payments:read_all',
  ],
  ADMIN: [
    'customers:read_self',
    'customers:update_self',
    'customers:read_all',
    'customers:manage',
    'products:read',
    'products:write',
    'products:delete',
    'inventory:read',
    'inventory:manage',
    'cart:manage_self',
    'orders:create',
    'orders:read_self',
    'orders:cancel_self',
    'orders:read_all',
    'orders:update_status',
    'payments:create_self',
    'payments:read_self',
    'payments:read_all',
    'payments:refund',
  ],
};

export function getPermissionsForRole(role: Role): readonly Permission[] {
  return ROLE_PERMISSIONS[role] ?? [];
}

export function hasAllPermissions(role: Role, required: Permission[]): boolean {
  const granted = new Set(getPermissionsForRole(role));
  return required.every((perm) => granted.has(perm));
}
