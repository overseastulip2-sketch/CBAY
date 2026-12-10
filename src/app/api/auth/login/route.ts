import { NextResponse } from 'next/server';
import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { z } from 'zod';
import { createSession } from '@/lib/auth';
import { limited, rateLimit } from '@/lib/rate-limit';
const schema=z.object({email:z.email().transform(v=>v.toLowerCase()),password:z.string().min(1).max(128)});
export async function POST(request:Request){const key=request.headers.get('x-forwarded-for')??'unknown';if(!rateLimit(`login:${key}`,8))return limited();try{const {email,password}=schema.parse(await request.json());const user=await prisma.user.findUnique({where:{email}});if(!user||user.disabledAt||!(await bcrypt.compare(password,user.passwordHash)))return NextResponse.json({error:'Email or password is incorrect.'},{status:401});await createSession(user.id);return NextResponse.json({ok:true});}catch{return NextResponse.json({error:'Invalid sign-in request.'},{status:400});}}
