import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
async function main() {
  for (const [name, slug] of [['Electronics','electronics'],['Home & Living','home-living'],['Fashion','fashion'],['Sports','sports'],['Beauty','beauty']]) {
    await prisma.category.upsert({ where: { slug }, update: {}, create: { name, slug } });
  }
  console.info('CBAY categories seeded. No users, admin accounts, or credentials were created.');
}
main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
