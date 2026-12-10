import { NextResponse } from 'next/server';
import { currentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
export async function GET(){const user=await currentUser();if(!user)return NextResponse.json({error:'Authentication required.'},{status:401});if(user.role!=='ADMIN')return NextResponse.json({error:'Administrator access required.'},{status:403});const [buyers,sellers,products,orders]=await Promise.all([prisma.user.count({where:{role:'BUYER'}}),prisma.sellerProfile.count(),prisma.product.count(),prisma.order.count()]);return NextResponse.json({buyers,sellers,products,orders});}
