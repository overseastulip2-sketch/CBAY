import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { credentialsSchema } from '@/lib/validation';
import { createSession } from '@/lib/auth';
import { limited, rateLimit } from '@/lib/rate-limit';
export async function POST(request:Request){const key=request.headers.get('x-forwarded-for')??'unknown';if(!rateLimit(`register:${key}`,5))return limited();try{const input=credentialsSchema.parse(await request.json());if(!input.name)return NextResponse.json({error:'Name is required.'},{status:400});if(input.role==='SELLER'&&!input.storeName)return NextResponse.json({error:'Store name is required for seller accounts.'},{status:400});const passwordHash=await bcrypt.hash(input.password,12);const user=await prisma.user.create({data:{email:input.email,name:input.name,passwordHash,role:input.role,buyerProfile:input.role==='BUYER'?{create:{}}:undefined,sellerProfile:input.role==='SELLER'?{create:{storeName:input.storeName!}}:undefined},select:{id:true}});await createSession(user.id);return NextResponse.json({ok:true},{status:201});}catch(error){if(error&&typeof error==='object'&&'code'in error)return NextResponse.json({error:'An account with that email or store name may already exist.'},{status:409});return NextResponse.json({error:'Invalid registration details.'},{status:400});}}
