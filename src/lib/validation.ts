import { z } from 'zod';
export const credentialsSchema = z.object({ email: z.email().max(254).transform((v) => v.toLowerCase()), password: z.string().min(10).max(128), name: z.string().trim().min(2).max(80).optional(), role: z.enum(['BUYER','SELLER']).default('BUYER'), storeName: z.string().trim().min(2).max(60).optional() });
export const productSchema = z.object({ name: z.string().trim().min(2).max(140), description: z.string().trim().min(10).max(5000), price: z.number().positive().max(10000000), stock: z.number().int().min(0).max(1000000), categoryId: z.string().optional(), imageUrl: z.url().optional() });
export const cartSchema = z.object({ productId: z.string().min(1), quantity: z.number().int().min(1).max(99) });
