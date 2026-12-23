import {
  Address,
  Cart,
  Category,
  CustomerProfile,
  InventoryItem,
  Order,
  Pagination,
  Payment,
  PaymentMethod,
  Product,
  Role,
  StockMovement,
  User,
} from '../types';

const API_BASE = '/api';
const STORAGE_KEY = 'novastore_auth_session';

export interface StoredSession {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export class ApiError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(message: string, status: number, code = 'API_ERROR', details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export function getStoredSession(): StoredSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredSession) : null;
  } catch {
    return null;
  }
}

export function setStoredSession(session: StoredSession | null): void {
  if (!session) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}

let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const current = getStoredSession();
    if (!current?.refreshToken) return null;

    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken: current.refreshToken }),
    });

    if (!res.ok) {
      setStoredSession(null);
      return null;
    }

    const data = (await res.json()) as StoredSession;
    setStoredSession(data);
    return data.accessToken;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}

async function request<T>(
  path: string,
  options: RequestInit & { auth?: boolean; retryOn401?: boolean } = {},
): Promise<T> {
  const { auth = true, retryOn401 = true, ...fetchOpts } = options;
  const session = getStoredSession();
  const headers = new Headers(fetchOpts.headers);

  if (!headers.has('Content-Type') && fetchOpts.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (auth && session?.accessToken) {
    headers.set('Authorization', `Bearer ${session.accessToken}`);
  }

  let res = await fetch(`${API_BASE}${path}`, { ...fetchOpts, headers });

  if (res.status === 401 && auth && retryOn401 && session?.refreshToken) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      headers.set('Authorization', `Bearer ${newAccessToken}`);
      res = await fetch(`${API_BASE}${path}`, { ...fetchOpts, headers });
    }
  }

  if (res.status === 204) {
    return undefined as T;
  }

  const text = await res.text();
  const json = text ? JSON.parse(text) : {};

  if (!res.ok) {
    const err = json?.error ?? {};
    throw new ApiError(
      err.message ?? `Erro na requisição (${res.status})`,
      res.status,
      err.code,
      err.details,
    );
  }

  return json as T;
}

export const api = {
  // Auth
  login(email: string, password: string) {
    return request<StoredSession>('/auth/login', {
      method: 'POST',
      auth: false,
      body: JSON.stringify({ email, password }),
    });
  },
  register(payload: {
    name: string;
    email: string;
    password: string;
    cpfCnpj?: string;
    phone?: string;
  }) {
    return request<StoredSession>('/auth/register', {
      method: 'POST',
      auth: false,
      body: JSON.stringify(payload),
    });
  },
  logout() {
    return request<void>('/auth/logout', { method: 'POST' });
  },
  changePassword(currentPassword: string, newPassword: string) {
    return request<{ message: string }>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  // Products & Categories
  listCategories() {
    return request<{ items: Category[] }>('/products/categories', { auth: false });
  },
  createCategory(payload: { name: string; description?: string }) {
    return request<{ category: Category }>('/products/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  listProducts(params: {
    search?: string;
    categorySlug?: string;
    inStockOnly?: boolean;
    includeInactive?: boolean;
    sort?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params.search) q.set('search', params.search);
    if (params.categorySlug) q.set('categorySlug', params.categorySlug);
    if (params.inStockOnly) q.set('inStockOnly', 'true');
    if (params.includeInactive) q.set('includeInactive', 'true');
    if (params.sort) q.set('sort', params.sort);
    if (params.page) q.set('page', String(params.page));
    if (params.limit) q.set('limit', String(params.limit));
    return request<{ items: Product[]; pagination: Pagination }>(`/products?${q.toString()}`, {
      auth: Boolean(params.includeInactive),
    });
  },
  createProduct(payload: {
    sku: string;
    name: string;
    description: string;
    priceCents: number;
    stockQuantity: number;
    minStockAlert: number;
    categoryId?: string | null;
  }) {
    return request<{ product: Product }>('/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateProduct(
    id: string,
    payload: Partial<{
      name: string;
      description: string;
      priceCents: number;
      minStockAlert: number;
      isActive: boolean;
      categoryId: string | null;
    }>,
  ) {
    return request<{ product: Product }>(`/products/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Cart
  getCart() {
    return request<{ cart: Cart }>('/cart');
  },
  addToCart(productId: string, quantity: number) {
    return request<{ cart: Cart }>('/cart/items', {
      method: 'POST',
      body: JSON.stringify({ productId, quantity }),
    });
  },
  updateCartItem(itemId: string, quantity: number) {
    return request<{ cart: Cart }>(`/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    });
  },
  removeCartItem(itemId: string) {
    return request<{ cart: Cart }>(`/cart/items/${itemId}`, { method: 'DELETE' });
  },
  clearCart() {
    return request<{ cart: Cart }>('/cart', { method: 'DELETE' });
  },

  // Customers & Addresses
  getProfile() {
    return request<{ customer: CustomerProfile }>('/customers/me');
  },
  updateProfile(payload: { name?: string; cpfCnpj?: string | null; phone?: string | null }) {
    return request<{ customer: CustomerProfile }>('/customers/me', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  createAddress(payload: Omit<Address, 'id'>) {
    return request<{ address: Address }>('/customers/me/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  updateAddress(addressId: string, payload: Partial<Omit<Address, 'id'>>) {
    return request<{ address: Address }>(`/customers/me/addresses/${addressId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },
  deleteAddress(addressId: string) {
    return request<void>(`/customers/me/addresses/${addressId}`, { method: 'DELETE' });
  },
  listAllCustomers() {
    return request<{ items: User[]; pagination: Pagination }>('/customers?limit=50');
  },
  adminUpdateCustomer(id: string, payload: { role?: Role; isActive?: boolean }) {
    return request<{ customer: User }>(`/customers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  // Orders
  createOrder(payload: {
    addressId?: string;
    shippingAddress?: Omit<Address, 'id' | 'label' | 'isDefault'>;
    notes?: string;
  }) {
    return request<{ order: Order }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  listOrders(params: { status?: string; limit?: number } = {}) {
    const q = new URLSearchParams();
    if (params.status) q.set('status', params.status);
    q.set('limit', String(params.limit ?? 30));
    return request<{ items: Order[]; pagination: Pagination }>(`/orders?${q.toString()}`);
  },
  updateOrderStatus(id: string, status: 'PROCESSING' | 'SHIPPED' | 'DELIVERED') {
    return request<{ order: Order }>(`/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },
  cancelOrder(id: string, reason?: string) {
    return request<{ order: Order }>(`/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Payments
  checkoutPayment(payload: {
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
  }) {
    return request<{ payment: Payment; idempotentReplay: boolean }>('/payments/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  refundPayment(paymentId: string, reason?: string) {
    return request<{ payment: Payment }>(`/payments/${paymentId}/refund`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  },

  // Inventory
  getInventorySummary(lowStockOnly = false) {
    return request<{
      items: InventoryItem[];
      summary: { totalProducts: number; lowStockCount: number; outOfStockCount: number };
    }>(`/inventory?limit=100${lowStockOnly ? '&lowStockOnly=true' : ''}`);
  },
  getInventoryMovements(productId: string) {
    return request<{ items: StockMovement[] }>(`/inventory/${productId}/movements?limit=30`);
  },
  adjustInventory(
    productId: string,
    payload: { type: 'INBOUND' | 'OUTBOUND' | 'ADJUSTMENT'; quantity: number; reason: string },
  ) {
    return request<{ product: Product; movement: StockMovement }>(
      `/inventory/${productId}/adjust`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    );
  },
};
