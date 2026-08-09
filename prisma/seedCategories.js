import "dotenv/config";
import prisma from "../lib/prisma.js";

async function main() {
  const cats = [
    { name: 'Technology', slug: 'technology' },
    { name: 'Design',     slug: 'design' },
    { name: 'Business',   slug: 'business' },
    { name: 'Lifestyle',  slug: 'lifestyle' },
    { name: 'Tutorial',   slug: 'tutorial' },
    { name: 'Opinion',    slug: 'opinion' },
  ];

  for (const cat of cats) {
    await prisma.category.upsert({
      where:  { name: cat.name },
      update: {},
      create: cat,
    });
    console.log('seeded category:', cat.name);
  }
  console.log('Done.');
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
