import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { createApp } from '../src/app';
import { prisma } from '../src/config/prisma';
import { signWebhookPayload } from '../src/modules/payments/payments.service';

const TEST_DB_FILE = path.resolve(process.cwd(), 'prisma', 'test.db');

const app = createApp();

async function resetDatabase() {
  await prisma.payment.deleteMany();
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.cartItem.deleteMany();
  await prisma.cart.deleteMany();
  await prisma.stockMovement.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.address.deleteMany();
  await prisma.user.deleteMany();
}

async function createStaffAndAdmin() {
  const adminPasswordHash = await bcrypt.hash('Admin@123456', 10);
  const staffPasswordHash = await bcrypt.hash('Staff@123456', 10);

  await prisma.user.create({
    data: {
      name: 'Admin User',
      email: 'admin@test.local',
      passwordHash: adminPasswordHash,
      role: 'ADMIN',
      cart: { create: {} },
    },
  });

  await prisma.user.create({
    data: {
      name: 'Staff User',
      email: 'staff@test.local',
      passwordHash: staffPasswordHash,
      role: 'STAFF',
      cart: { create: {} },
    },
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@test.local', password: 'Admin@123456' });

  const staffLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'staff@test.local', password: 'Staff@123456' });

  return {
    adminToken: adminLogin.body.accessToken as string,
    staffToken: staffLogin.body.accessToken as string,
  };
}

describe('E-Commerce API End-to-End', () => {
  beforeAll(() => {
    if (fs.existsSync(TEST_DB_FILE)) {
      fs.unlinkSync(TEST_DB_FILE);
    }
    execSync('npx prisma db push --skip-generate', {
      stdio: 'pipe',
      env: { ...process.env },
    });
  });

  beforeEach(async () => {
    await resetDatabase();
  });

  afterAll(async () => {
    await prisma.$disconnect();
    if (fs.existsSync(TEST_DB_FILE)) {
      fs.unlinkSync(TEST_DB_FILE);
    }
  });

  it('returns health status and OpenAPI spec', async () => {
    const healthRes = await request(app).get('/health');
    expect(healthRes.status).toBe(200);
    expect(healthRes.body.status).toBe('ok');

    const docsRes = await request(app).get('/api/docs.json');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.openapi).toBe('3.0.3');
  });

  it('handles JWT registration, login, refresh rotation, logout, and RBAC permissions', async () => {
    const { adminToken, staffToken } = await createStaffAndAdmin();

    // Register customer
    const registerRes = await request(app).post('/api/auth/register').send({
      name: 'Ana Paula',
      email: 'ana@test.local',
      password: 'Password123',
      cpfCnpj: '12345678909',
    });
    expect(registerRes.status).toBe(201);
    expect(registerRes.body.user.role).toBe('CUSTOMER');
    const customerToken = registerRes.body.accessToken as string;
    const refreshToken = registerRes.body.refreshToken as string;

    // Duplicate email rejected
    const dupRes = await request(app).post('/api/auth/register').send({
      name: 'Ana Clone',
      email: 'ana@test.local',
      password: 'Password123',
    });
    expect(dupRes.status).toBe(409);

    // Refresh token rotation
    const refreshRes = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
    expect(refreshRes.body.refreshToken).toBeTruthy();

    // Reusing rotated refresh token fails and revokes session
    const reuseRes = await request(app).post('/api/auth/refresh').send({ refreshToken });
    expect(reuseRes.status).toBe(401);

    // RBAC checks: CUSTOMER cannot create product or read all customers
    const forbiddenProduct = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        sku: 'SKU-NOPE',
        name: 'Produto Proibido',
        description: 'Cliente não pode criar produto',
        priceCents: 1000,
        stockQuantity: 5,
      });
    expect(forbiddenProduct.status).toBe(403);

    const forbiddenCustomers = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(forbiddenCustomers.status).toBe(403);

    // STAFF can list customers and create products, but cannot promote roles (ADMIN only)
    const staffCustomers = await request(app)
      .get('/api/customers')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(staffCustomers.status).toBe(200);

    const staffPromote = await request(app)
      .patch(`/api/customers/${registerRes.body.user.id}`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ role: 'ADMIN' });
    expect(staffPromote.status).toBe(403);

    // ADMIN can manage roles
    const adminUpdate = await request(app)
      .patch(`/api/customers/${registerRes.body.user.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ isActive: true });
    expect(adminUpdate.status).toBe(200);

    // Logout
    const logoutRes = await request(app)
      .post('/api/auth/logout')
      .set('Authorization', `Bearer ${customerToken}`);
    expect(logoutRes.status).toBe(204);
  });

  it('manages products, inventory adjustments, low-stock alerts, and audit movements', async () => {
    const { staffToken } = await createStaffAndAdmin();

    const catRes = await request(app)
      .post('/api/products/categories')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ name: 'Periféricos', description: 'Mouses e teclados' });
    expect(catRes.status).toBe(201);

    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        sku: 'MOUSE-01',
        name: 'Mouse Gamer',
        description: 'Mouse 16000 DPI',
        priceCents: 12000,
        stockQuantity: 3,
        minStockAlert: 5,
        categoryId: catRes.body.category.id,
      });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.product.id as string;

    // Low stock summary includes MOUSE-01 (3 <= 5)
    const invSummary = await request(app)
      .get('/api/inventory?lowStockOnly=true')
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invSummary.status).toBe(200);
    expect(invSummary.body.items).toHaveLength(1);
    expect(invSummary.body.items[0].isLowStock).toBe(true);

    // Adjust stock inbound +10
    const adjustIn = await request(app)
      .post(`/api/inventory/${productId}/adjust`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ type: 'INBOUND', quantity: 10, reason: 'Reposição de fornecedor' });
    expect(adjustIn.status).toBe(200);
    expect(adjustIn.body.product.stockQuantity).toBe(13);

    // Prevent negative stock
    const badOutbound = await request(app)
      .post(`/api/inventory/${productId}/adjust`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ type: 'OUTBOUND', quantity: 99, reason: 'Baixa inválida' });
    expect(badOutbound.status).toBe(422);

    // Check movement audit trail (initial +10 inbound = 2 movements)
    const movementsRes = await request(app)
      .get(`/api/inventory/${productId}/movements`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(movementsRes.status).toBe(200);
    expect(movementsRes.body.items).toHaveLength(2);
  });

  it('runs complete cart -> checkout -> stock reservation -> simulated credit card payment -> fulfillment -> refund', async () => {
    const { adminToken, staffToken } = await createStaffAndAdmin();

    // Create product with 10 units
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        sku: 'KB-MECH-99',
        name: 'Teclado Mecânico Pro',
        description: 'Switches táteis',
        priceCents: 15000,
        stockQuantity: 10,
      });
    const productId = prodRes.body.product.id as string;

    // Register customer & add address
    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Carlos Buyer',
      email: 'carlos@test.local',
      password: 'Password123',
    });
    const customerToken = regRes.body.accessToken as string;

    const addrRes = await request(app)
      .post('/api/customers/me/addresses')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        label: 'Trabalho',
        street: 'Rua das Flores',
        number: '250',
        district: 'Centro',
        city: 'Curitiba',
        state: 'PR',
        zipCode: '80010-000',
        isDefault: true,
      });
    expect(addrRes.status).toBe(201);

    // Cannot add more than stock
    const overCartRes = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 11 });
    expect(overCartRes.status).toBe(422);

    // Add 2 units -> subtotal = 30000 (>= 25000 free shipping!)
    const cartRes = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 2 });
    expect(cartRes.status).toBe(200);
    expect(cartRes.body.cart.summary.subtotalCents).toBe(30000);
    expect(cartRes.body.cart.summary.estimatedShippingCents).toBe(0);

    // Checkout -> creates order & reserves 2 units
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ notes: 'Entregar em horário comercial' });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.order.id as string;
    expect(orderRes.body.order.status).toBe('PENDING_PAYMENT');
    expect(orderRes.body.order.totalCents).toBe(30000);

    // Verify stock was reserved (available = 8, reserved = 2)
    const invAfterOrder = await request(app)
      .get(`/api/inventory/${productId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invAfterOrder.body.inventory.stockQuantity).toBe(8);
    expect(invAfterOrder.body.inventory.reservedQuantity).toBe(2);

    // Simulated declined card ending in 0000
    const declinedPay = await request(app)
      .post('/api/payments/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        orderId,
        method: 'CREDIT_CARD',
        idempotencyKey: 'pay-attempt-declined-001',
        card: {
          holderName: 'Carlos Buyer',
          number: '4111111111110000',
          expMonth: 12,
          expYear: 2029,
          cvv: '123',
        },
      });
    expect(declinedPay.status).toBe(201);
    expect(declinedPay.body.payment.status).toBe('DECLINED');

    // Simulated approved card ending in 4242 + idempotency replay check
    const payPayload = {
      orderId,
      method: 'CREDIT_CARD',
      idempotencyKey: 'pay-attempt-approved-002',
      card: {
        holderName: 'Carlos Buyer',
        number: '4111111111114242',
        expMonth: 12,
        expYear: 2029,
        cvv: '456',
      },
    };
    const approvedPay = await request(app)
      .post('/api/payments/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(payPayload);
    expect(approvedPay.status).toBe(201);
    expect(approvedPay.body.payment.status).toBe('APPROVED');
    expect(approvedPay.body.payment.cardLast4).toBe('4242');
    expect(approvedPay.body.payment.cardBrand).toBe('VISA');

    // Idempotent replay returns 200 and same payment ID
    const replayPay = await request(app)
      .post('/api/payments/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send(payPayload);
    expect(replayPay.status).toBe(200);
    expect(replayPay.body.idempotentReplay).toBe(true);
    expect(replayPay.body.payment.id).toBe(approvedPay.body.payment.id);

    // Order is now PAID and reservedQuantity cleared
    const orderAfterPay = await request(app)
      .get(`/api/orders/${orderId}`)
      .set('Authorization', `Bearer ${customerToken}`);
    expect(orderAfterPay.body.order.status).toBe('PAID');

    const invAfterPay = await request(app)
      .get(`/api/inventory/${productId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invAfterPay.body.inventory.stockQuantity).toBe(8);
    expect(invAfterPay.body.inventory.reservedQuantity).toBe(0);

    // Staff transitions PAID -> PROCESSING
    const procRes = await request(app)
      .patch(`/api/orders/${orderId}/status`)
      .set('Authorization', `Bearer ${staffToken}`)
      .send({ status: 'PROCESSING' });
    expect(procRes.status).toBe(200);
    expect(procRes.body.order.status).toBe('PROCESSING');

    // Admin refunds payment -> order becomes REFUNDED and stock returns to 10
    const refundRes = await request(app)
      .post(`/api/payments/${approvedPay.body.payment.id}/refund`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ reason: 'Solicitação de estorno antes do envio' });
    expect(refundRes.status).toBe(200);
    expect(refundRes.body.payment.status).toBe('REFUNDED');

    const invAfterRefund = await request(app)
      .get(`/api/inventory/${productId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invAfterRefund.body.inventory.stockQuantity).toBe(10);
  });

  it('processes PIX payment via signed HMAC webhook and supports cancelling unpaid orders', async () => {
    const { staffToken } = await createStaffAndAdmin();

    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${staffToken}`)
      .send({
        sku: 'WEBCAM-HD',
        name: 'Webcam Full HD',
        description: '1080p 60fps',
        priceCents: 20000,
        stockQuantity: 5,
      });
    const productId = prodRes.body.product.id as string;

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Joao Pix',
      email: 'joao@test.local',
      password: 'Password123',
    });
    const customerToken = regRes.body.accessToken as string;

    // Order 1: PIX + Webhook confirmation
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 1 });

    const order1Res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          street: 'Av. Brasil',
          number: '500',
          district: 'Jardins',
          city: 'São Paulo',
          state: 'SP',
          zipCode: '01430-000',
        },
      });
    const order1Id = order1Res.body.order.id as string;

    const pixRes = await request(app)
      .post('/api/payments/checkout')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ orderId: order1Id, method: 'PIX' });
    expect(pixRes.status).toBe(201);
    expect(pixRes.body.payment.status).toBe('PENDING');
    expect(pixRes.body.payment.pixCode).toContain('BR.GOV.BCB.PIX');

    const webhookBody = JSON.stringify({
      transactionId: pixRes.body.payment.transactionId,
      event: 'payment.approved',
    });

    // Reject invalid HMAC signature
    const badWebhook = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', 'invalid-signature')
      .send(webhookBody);
    expect(badWebhook.status).toBe(401);

    // Accept valid HMAC signature
    const signature = signWebhookPayload(webhookBody);
    const validWebhook = await request(app)
      .post('/api/payments/webhook')
      .set('Content-Type', 'application/json')
      .set('x-webhook-signature', signature)
      .send(webhookBody);
    expect(validWebhook.status).toBe(200);
    expect(validWebhook.body.orderStatus).toBe('PAID');

    // Order 2: Cancel unpaid order releases reserved stock
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ productId, quantity: 2 });

    const order2Res = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({
        shippingAddress: {
          street: 'Av. Brasil',
          number: '500',
          district: 'Jardins',
          city: 'São Paulo',
          state: 'SP',
          zipCode: '01430-000',
        },
      });
    const order2Id = order2Res.body.order.id as string;

    const cancelRes = await request(app)
      .post(`/api/orders/${order2Id}/cancel`)
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ reason: 'Desisti da compra' });
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.order.status).toBe('CANCELLED');

    const invFinal = await request(app)
      .get(`/api/inventory/${productId}`)
      .set('Authorization', `Bearer ${staffToken}`);
    expect(invFinal.body.inventory.stockQuantity).toBe(4);
    expect(invFinal.body.inventory.reservedQuantity).toBe(0);
  });
});
