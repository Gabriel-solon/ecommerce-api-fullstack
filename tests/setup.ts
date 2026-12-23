import path from 'path';

const TEST_DB_FILE = path.resolve(process.cwd(), 'prisma', 'test.db');
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = `file:${TEST_DB_FILE.replace(/\\/g, '/')}`;
process.env.JWT_ACCESS_SECRET = 'test-access-secret-at-least-32-chars-long';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars-long';
process.env.PAYMENT_WEBHOOK_SECRET = 'test-webhook-hmac-secret-1234';
