/**
 * seedTaxonomy.js
 * ───────────────
 * Seeds only categories and tags (safe to run any time — uses upsert).
 * Does NOT touch users or posts.
 *
 * Run:  npm run seed:taxonomy
 */
import "dotenv/config";
import prisma from "../lib/prisma.js";

const CATEGORIES = [
  { name: "Technology",  slug: "technology"  },
  { name: "Design",      slug: "design"      },
  { name: "Business",    slug: "business"    },
  { name: "Lifestyle",   slug: "lifestyle"   },
  { name: "Tutorial",    slug: "tutorial"    },
  { name: "Opinion",     slug: "opinion"     },
  { name: "Science",     slug: "science"     },
  { name: "Health",      slug: "health"      },
];

const TAGS = [
  { name: "javascript",   slug: "javascript"   },
  { name: "nodejs",       slug: "nodejs"       },
  { name: "webdev",       slug: "webdev"       },
  { name: "css",          slug: "css"          },
  { name: "database",     slug: "database"     },
  { name: "api",          slug: "api"          },
  { name: "beginners",    slug: "beginners"    },
  { name: "productivity", slug: "productivity" },
  { name: "career",       slug: "career"       },
  { name: "opensource",   slug: "opensource"   },
  { name: "devops",       slug: "devops"       },
  { name: "ux",           slug: "ux"           },
];

async function main() {
  console.log("\n🌱  Seeding taxonomy (categories + tags)…\n");

  console.log("📁  Categories:");
  for (const cat of CATEGORIES) {
    await prisma.category.upsert({
      where:  { name: cat.name },
      update: {},
      create: cat,
    });
    console.log(`    ✓ ${cat.name}`);
  }

  console.log("\n🏷️   Tags:");
  for (const tag of TAGS) {
    await prisma.tag.upsert({
      where:  { name: tag.name },
      update: {},
      create: tag,
    });
    console.log(`    ✓ #${tag.name}`);
  }

  console.log(`\n✅  Done — ${CATEGORIES.length} categories, ${TAGS.length} tags seeded.\n`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
