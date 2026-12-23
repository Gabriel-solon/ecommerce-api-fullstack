export type Role = 'CUSTOMER' | 'STAFF' | 'ADMIN';

export type OrderStatus =
  | 'PENDING_PAYMENT'
  | 'PAID'
  | 'PROCESSING'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED';

export type PaymentMethod = 'CREDIT_CARD' | 'PIX' | 'BOLETO';
export type PaymentStatus = 'PENDING' | 'APPROVED' | 'DECLINED' | 'REFUNDED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  permissions?: string[];
  cpfCnpj?: string | null;
  phone?: string | null;
  isActive?: boolean;
  createdAt?: string;
}

export interface Address {
  id: string;
  label: string;
  street: string;
  number: string;
  complement?: string | null;
  district: string;
  city: string;
  state: string;
  zipCode: string;
  country: string;
  isDefault: boolean;
}

export interface CustomerProfile extends User {
  addresses: Address[];
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  _count?: { products: number };
}

export interface Product {
  id: string;
  sku: string;
  name: string;
  slug: string;
  description: string;
  priceCents: number;
  stockQuantity: number;
  reservedQuantity: number;
  minStockAlert: number;
  isActive: boolean;
  categoryId?: string | null;
  category?: { id: string; name: string; slug: string } | null;
  createdAt: string;
}

export interface CartItem {
  id: string;
  productId: string;
  quantity: number;
  unitPriceCents: number;
  lineTotalCents: number;
  available: boolean;
  product: {
    id: string;
    sku: string;
    name: string;
    slug: string;
    priceCents: number;
    stockQuantity: number;
    isActive: boolean;
  };
}

export interface Cart {
  id: string;
  userId: string;
  items: CartItem[];
  summary: {
    totalItems: number;
    subtotalCents: number;
    estimatedShippingCents: number;
    estimatedTotalCents: number;
    freeShippingThresholdCents: number;
    hasUnavailableItems: boolean;
  };
}

export interface OrderItem {
  id: string;
  productId: string;
  productName: string;
  productSku: string;
  unitPriceCents: number;
  quantity: number;
  totalCents: number;
}

export interface Payment {
  id: string;
  orderId: string;
  idempotencyKey: string;
  transactionId: string;
  method: PaymentMethod;
  status: PaymentStatus;
  amountCents: number;
  cardLast4?: string | null;
  cardBrand?: string | null;
  pixCode?: string | null;
  boletoCode?: string | null;
  failureReason?: string | null;
  paidAt?: string | null;
  refundedAt?: string | null;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  userId: string;
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  shippingAddress: {
    label?: string;
    street: string;
    number: string;
    complement?: string | null;
    district: string;
    city: string;
    state: string;
    zipCode: string;
    country?: string;
  };
  notes?: string | null;
  items: OrderItem[];
  payments: Payment[];
  user?: { id: string; name: string; email: string };
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  stockQuantity: number;
  reservedQuantity: number;
  minStockAlert: number;
  isActive: boolean;
  isLowStock: boolean;
  totalPhysicalStock: number;
}

export interface StockMovement {
  id: string;
  productId: string;
  type: 'INBOUND' | 'OUTBOUND' | 'RESERVATION' | 'RELEASE' | 'ADJUSTMENT';
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  referenceId?: string | null;
  performedBy?: { id: string; name: string; email: string; role: Role } | null;
  createdAt: string;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
