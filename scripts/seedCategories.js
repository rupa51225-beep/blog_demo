import prisma from './lib/prisma.js';

const cats = ['Technology', 'Design', 'Business', 'Lifestyle', 'Tutorial', 'Opinion'];

for (const name of cats) {
  const slug = name.toLowerCase().replace(/\s+/g, '-');
  await prisma.category.upsert({ where: { name }, update: {}, create: { name, slug } });
  console.log('seeded category:', name);
}

await prisma.$disconnect();
console.log('Done.');

