import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import { prisma } from '@/lib/prisma';
const cookieName = 'cbay_session';
function secret() { const value = process.env.SESSION_SECRET; if (!value || value.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters'); return new TextEncoder().encode(value); }
export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId }).setProtectedHeader({ alg: 'HS256' }).setIssuedAt().setExpirationTime('7d').sign(secret());
  (await cookies()).set(cookieName, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 7 });
}
export async function currentUser() {
  try { const token = (await cookies()).get(cookieName)?.value; if (!token) return null; const { payload } = await jwtVerify(token, secret()); if (!payload.sub) return null; return await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, email: true, name: true, role: true, disabledAt: true } }).then((user) => user?.disabledAt ? null : user); } catch { return null; }
}
export async function requireRole(...roles: Array<'BUYER'|'SELLER'|'ADMIN'>) { const user = await currentUser(); if (!user || !roles.includes(user.role)) return null; return user; }
export async function destroySession() { (await cookies()).delete(cookieName); }
