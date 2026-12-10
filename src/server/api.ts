import { Router, type Request, type Response, type NextFunction } from 'express';
import rateLimit from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import { jwtVerify, SignJWT } from 'jose';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { Prisma } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { calculateCommission } from '../lib/commission';

export const marketplaceApi = Router();
marketplaceApi.use(expressJson());
function expressJson() { return require('express').json({ limit: '32kb', verify: (req: Request & { rawBody?: Buffer }, _res: Response, body: Buffer) => { req.rawBody = Buffer.from(body); } }); }
const authLimiter = rateLimit({ windowMs: 60_000, limit: 8, standardHeaders: true, legacyHeaders: false });
const checkoutLimiter = rateLimit({ windowMs: 60_000, limit: 5, standardHeaders: true, legacyHeaders: false });
const secret = () => { const value = process.env.SESSION_SECRET; if (!value || value.length < 32) throw new Error('SESSION_SECRET is not configured'); return new TextEncoder().encode(value); };
type SessionUser = { id: string; email: string; name: string; role: 'BUYER' | 'SELLER' | 'ADMIN' };
async function session(request: Request): Promise<SessionUser | null> {
  try {
    const token = request.cookies?.cbay_session ?? request.headers.cookie?.split(';').map(x => x.trim()).find(x => x.startsWith('cbay_session='))?.slice('cbay_session='.length);
    if (!token) return null;
    const { payload } = await jwtVerify(decodeURIComponent(token), secret());
    if (!payload.sub) return null;
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, name: true, role: true, disabledAt: true } });
    return user && !user.disabledAt ? { id: user.id, email: user.email, name: user.name, role: user.role } : null;
  } catch { return null; }
}
function requireUser(...roles: SessionUser['role'][]) { return async (req: Request, res: Response, next: NextFunction) => { const user = await session(req); if (!user) return res.status(401).json({ error: 'Authentication required.' }); if (roles.length && !roles.includes(user.role)) return res.status(403).json({ error: 'Insufficient permissions.' }); res.locals.user = user; next(); }; }
function setSession(res: Response, token: string) { res.cookie('cbay_session', token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 7 * 86400_000 }); }

marketplaceApi.get('/health', (_req, res) => res.json({ status: 'ok', service: 'cbay-api', time: new Date().toISOString() }));
marketplaceApi.post('/v1/auth/register', authLimiter, async (req, res) => {
  const schema = z.object({ email: z.email().max(254).transform(v => v.toLowerCase()), password: z.string().min(10).max(128), name: z.string().trim().min(2).max(80), role: z.enum(['BUYER', 'SELLER']).default('BUYER'), storeName: z.string().trim().min(2).max(60).optional() });
  const parsed = schema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid registration details.' });
  const input = parsed.data;
  if (input.role === 'SELLER' && !input.storeName) return res.status(400).json({ error: 'A store name is required for seller accounts.' });
  try {
    const user = await prisma.user.create({ data: { email: input.email, name: input.name, passwordHash: await bcrypt.hash(input.password, 12), role: input.role, buyerProfile: input.role === 'BUYER' ? { create: {} } : undefined, sellerProfile: input.role === 'SELLER' ? { create: { storeName: input.storeName! } } : undefined }, select: { id: true, email: true, name: true, role: true } });
    const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(user.id).setIssuedAt().setExpirationTime('7d').sign(secret());
    setSession(res, token); return res.status(201).json({ user });
  } catch { return res.status(409).json({ error: 'Account email or store name is already in use.' }); }
});
marketplaceApi.post('/v1/auth/login', authLimiter, async (req, res) => {
  const parsed = z.object({ email: z.email().transform(v => v.toLowerCase()), password: z.string().min(1).max(128) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid sign-in request.' });
  const user = await prisma.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || user.disabledAt || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
  const token = await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setSubject(user.id).setIssuedAt().setExpirationTime('7d').sign(secret());
  setSession(res, token); return res.json({ user: { id: user.id, email: user.email, name: user.name, role: user.role } });
});
marketplaceApi.post('/v1/auth/logout', (_req, res) => { res.clearCookie('cbay_session', { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/' }); res.status(204).end(); });
marketplaceApi.get('/v1/products', async (req, res) => {
  const query = z.object({ q: z.string().trim().max(100).optional(), category: z.string().optional(), sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'), page: z.coerce.number().int().min(1).max(1000).default(1) }).safeParse(req.query);
  if (!query.success) return res.status(400).json({ error: 'Invalid search filters.' });
  const { q, category, sort, page } = query.data;
  const products = await prisma.product.findMany({ where: { status: 'ACTIVE', seller: { status: 'APPROVED' }, ...(q ? { name: { contains: q, mode: 'insensitive' } } : {}), ...(category ? { category: { slug: category } } : {}) }, include: { category: { select: { name: true, slug: true } }, images: { orderBy: { sortOrder: 'asc' }, take: 1 }, seller: { select: { storeName: true } } }, orderBy: sort === 'price_asc' ? { price: 'asc' } : sort === 'price_desc' ? { price: 'desc' } : { createdAt: 'desc' }, take: 24, skip: (page - 1) * 24 });
  return res.json({ products, page });
});
marketplaceApi.get('/v1/categories', async (_req, res) => res.json(await prisma.category.findMany({ orderBy: { name: 'asc' } })));
marketplaceApi.post('/v1/cart/items', requireUser('BUYER'), async (req, res) => {
  const parsed = z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(99) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Invalid cart item.' });
  const user: SessionUser = res.locals.user;
  const product = await prisma.product.findFirst({ where: { id: parsed.data.productId, status: 'ACTIVE', seller: { status: 'APPROVED' }, stock: { gte: parsed.data.quantity } } });
  if (!product) return res.status(409).json({ error: 'Product unavailable or stock insufficient.' });
  const cart = await prisma.cart.upsert({ where: { userId: user.id }, create: { userId: user.id }, update: {} });
  const item = await prisma.cartItem.upsert({ where: { cartId_productId: { cartId: cart.id, productId: product.id } }, create: { cartId: cart.id, productId: product.id, quantity: parsed.data.quantity }, update: { quantity: parsed.data.quantity } });
  return res.status(200).json({ item });
});
marketplaceApi.get('/v1/cart', requireUser('BUYER'), async (_req, res) => {
  const user: SessionUser = res.locals.user;
  const cart = await prisma.cart.findUnique({ where: { userId: user.id }, include: { items: { include: { product: { include: { images: { take: 1, orderBy: { sortOrder: 'asc' } }, seller: { select: { storeName: true, status: true } } } } } } } });
  return res.json(cart ?? { items: [] });
});
marketplaceApi.post('/v1/checkout', checkoutLimiter, requireUser('BUYER'), async (_req, res) => {
  const user: SessionUser = res.locals.user;
  try {
    const result = await prisma.$transaction(async tx => {
      const cart = await tx.cart.findUnique({ where: { userId: user.id }, include: { items: { include: { product: { include: { seller: true } } } } } });
      if (!cart?.items.length) throw new Error('Cart is empty.');
      const items = cart.items;
      if (items.some(i => i.product.status !== 'ACTIVE' || i.product.seller.status !== 'APPROVED' || i.product.stock < i.quantity)) throw new Error('A product is unavailable or stock changed.');
      const totalCents = items.reduce((sum, i) => sum + Math.round(Number(i.product.price) * 100) * i.quantity, 0);
      if (!Number.isSafeInteger(totalCents) || totalCents <= 0) throw new Error('Invalid cart total.');
      for (const i of items) {
        const changed = await tx.product.updateMany({ where: { id: i.productId, status: 'ACTIVE', stock: { gte: i.quantity } }, data: { stock: { decrement: i.quantity } } });
        if (changed.count !== 1) throw new Error('Product stock changed. Please retry.');
      }
      const total = new Prisma.Decimal((totalCents / 100).toFixed(2));
      const order = await tx.order.create({ data: { userId: user.id, subtotal: total, total, currency: items[0].product.currency, items: { create: items.map(i => { const lineCents = Math.round(Number(i.product.price) * 100) * i.quantity; const split = calculateCommission(lineCents / 100); return { productId: i.productId, sellerId: i.product.sellerId, name: i.product.name, quantity: i.quantity, unitPrice: i.product.price, lineTotal: new Prisma.Decimal((lineCents / 100).toFixed(2)), commissionRate: new Prisma.Decimal('0.1000'), commissionAmount: split.commissionAmount, sellerAmount: split.sellerAmount }; }) } } });
      const payment = await tx.payment.create({ data: { orderId: order.id, provider: process.env.PAYMENT_PROVIDER || 'manual', providerReference: `cbay_${order.id}`, amount: total, currency: order.currency } });
      await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
      return { orderId: order.id, paymentId: payment.id, total: total.toFixed(2), currency: order.currency, paymentStatus: 'PENDING' };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return res.status(202).json({ ...result, message: 'Order reserved. Payment provider integration must be configured before this order can be paid.' });
  } catch (error) { return res.status(409).json({ error: error instanceof Error ? error.message : 'Checkout failed.' }); }
});

const webhookSchema = z.object({ id: z.string().min(1).max(200), type: z.enum(['payment.succeeded', 'payment.failed', 'payment.refunded']), paymentReference: z.string().min(1).max(200), amount: z.number().finite().nonnegative(), currency: z.string().length(3).transform(v => v.toUpperCase()) });
marketplaceApi.post('/v1/payments/webhook', async (req: Request & { rawBody?: Buffer }, res) => {
  const signingSecret = process.env.PAYMENT_WEBHOOK_SECRET;
  if (!signingSecret || process.env.PAYMENT_PROVIDER === 'manual') return res.status(503).json({ error: 'Payment provider webhook is not configured.' });
  const signature = req.header('x-provider-signature') ?? '';
  const expected = createHmac('sha256', signingSecret).update(req.rawBody ?? Buffer.alloc(0)).digest();
  let received: Buffer; try { received = Buffer.from(signature.replace(/^sha256=/, ''), 'hex'); } catch { received = Buffer.alloc(0); }
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return res.status(401).json({ error: 'Invalid payment signature.' });
  const parsed = webhookSchema.safeParse(req.body); if (!parsed.success) return res.status(400).json({ error: 'Invalid payment event.' });
  const event = parsed.data;
  try {
    await prisma.$transaction(async tx => {
      const payment = await tx.payment.findUnique({ where: { providerReference: event.paymentReference }, include: { order: { include: { items: true } } } });
      if (!payment) throw new Error('Unknown payment reference.');
      if (payment.amount.toFixed(2) !== event.amount.toFixed(2) || payment.currency !== event.currency) throw new Error('Payment amount or currency mismatch.');
      await tx.paymentEvent.create({ data: { eventId: event.id, paymentId: payment.id, eventType: event.type, providerReference: event.paymentReference } });
      if (event.type === 'payment.succeeded') {
        if (payment.status !== 'PENDING') { if (payment.status === 'SUCCEEDED') return; throw new Error('Payment is not eligible for success.'); }
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'SUCCEEDED' } });
        await tx.order.update({ where: { id: payment.orderId }, data: { status: 'PAID' } });
        for (const item of payment.order.items) await tx.commission.create({ data: { orderId: payment.orderId, orderItemId: item.id, rate: item.commissionRate, amount: item.commissionAmount } });
      } else if (event.type === 'payment.failed') {
        if (payment.status === 'PENDING') { await tx.payment.update({ where: { id: payment.id }, data: { status: 'FAILED' } }); await tx.order.update({ where: { id: payment.orderId }, data: { status: 'CANCELLED' } }); }
      } else {
        if (payment.status !== 'SUCCEEDED') throw new Error('Only successful payments may be refunded.');
        await tx.payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
        await tx.order.update({ where: { id: payment.orderId }, data: { status: 'REFUNDED' } });
        for (const item of payment.order.items) {
          await tx.orderItem.update({ where: { id: item.id }, data: { refundedAmount: item.lineTotal } });
          await tx.commission.updateMany({ where: { orderItemId: item.id }, data: { adjustment: { decrement: item.commissionAmount } } });
          await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
        }
      }
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return res.json({ received: true });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return res.json({ received: true, duplicate: true });
    return res.status(400).json({ error: error instanceof Error ? error.message : 'Could not apply payment event.' });
  }
});
marketplaceApi.get('/v1/admin/metrics', requireUser('ADMIN'), async (_req, res) => {
  const [buyers, sellers, products, orders, commissions] = await Promise.all([
    prisma.user.count({ where: { role: 'BUYER' } }), prisma.sellerProfile.count(), prisma.product.count(), prisma.order.count(),
    prisma.commission.aggregate({ _sum: { amount: true, adjustment: true } })
  ]);
  const commissionTotal = Number(commissions._sum.amount ?? 0) + Number(commissions._sum.adjustment ?? 0);
  return res.json({ buyers, sellers, products, orders, commissionTotal: commissionTotal.toFixed(2) });
});
marketplaceApi.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  console.error('CBAY API request failed', error instanceof Error ? error.message : 'unknown error');
  if (!res.headersSent) res.status(500).json({ error: 'An unexpected error occurred.' });
});
