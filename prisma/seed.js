import bcrypt from "bcryptjs";
import "dotenv/config";
import prisma from "../lib/prisma.js";

// ─────────────────────────────────────────────────────────────
//  SEED DATA
// ─────────────────────────────────────────────────────────────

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
  { name: "javascript",  slug: "javascript"  },
  { name: "nodejs",      slug: "nodejs"      },
  { name: "webdev",      slug: "webdev"      },
  { name: "css",         slug: "css"         },
  { name: "database",    slug: "database"    },
  { name: "api",         slug: "api"         },
  { name: "beginners",   slug: "beginners"   },
  { name: "productivity",slug: "productivity"},
  { name: "career",      slug: "career"      },
  { name: "opensource",  slug: "opensource"  },
  { name: "devops",      slug: "devops"      },
  { name: "ux",          slug: "ux"          },
];

// Sample posts content for seeding
const SAMPLE_POSTS = [
  {
    title: "Getting Started with Node.js",
    content: "<h2>Introduction</h2><p>Node.js is a powerful JavaScript runtime built on Chrome's V8 engine. It lets you run JavaScript on the server side, enabling full-stack development with a single language.</p><p>In this tutorial, we'll cover the basics of setting up a Node.js project and building your first API.</p>",
    categorySlug: "tutorial",
    tags: ["nodejs", "javascript", "beginners"],
  },
  {
    title: "Modern CSS Techniques You Should Know",
    content: "<h2>CSS Has Evolved</h2><p>Modern CSS is more powerful than ever. With features like Grid, Flexbox, custom properties, and container queries, you can build complex layouts without any framework.</p>",
    categorySlug: "design",
    tags: ["css", "webdev", "ux"],
  },
  {
    title: "Building a REST API with Express",
    content: "<h2>What is a REST API?</h2><p>A REST API allows clients to interact with your server using HTTP methods. Express makes it incredibly easy to build one with Node.js.</p>",
    categorySlug: "technology",
    tags: ["nodejs", "api", "javascript"],
  },
  {
    title: "Why Open Source Matters",
    content: "<h2>The Power of Open Source</h2><p>Open source software has transformed how we build technology. From Linux to React, open source projects underpin nearly every modern application.</p>",
    categorySlug: "opinion",
    tags: ["opensource", "career"],
  },
  {
    title: "Developer Productivity Tips",
    content: "<h2>Work Smarter, Not Harder</h2><p>As developers, our most valuable asset is our focus. Here are some practical tips to boost your productivity and keep burnout at bay.</p>",
    categorySlug: "lifestyle",
    tags: ["productivity", "career", "beginners"],
  },
];

// ─────────────────────────────────────────────────────────────
//  MAIN
// ─────────────────────────────────────────────────────────────

async function main() {
  console.log("\n🌱  Starting database seed…\n");

  // ── 1. Seed Categories ─────────────────────────────────────
  console.log("📁  Seeding categories…");
  const categoryMap = {};
  for (const cat of CATEGORIES) {
    const record = await prisma.category.upsert({
      where:  { name: cat.name },
      update: {},
      create: cat,
    });
    categoryMap[cat.slug] = record;
    console.log(`    ✓ ${cat.name}`);
  }

  // ── 2. Seed Tags ───────────────────────────────────────────
  console.log("\n🏷️   Seeding tags…");
  const tagMap = {};
  for (const tag of TAGS) {
    const record = await prisma.tag.upsert({
      where:  { name: tag.name },
      update: {},
      create: tag,
    });
    tagMap[tag.slug] = record;
    console.log(`    ✓ #${tag.name}`);
  }

  // ── 3. Seed Users ──────────────────────────────────────────
  console.log("\n👤  Seeding users…");
  const hashedPassword = await bcrypt.hash("password123", 10);

  const users = [];
  for (let i = 1; i <= 10; i++) {
    const user = await prisma.user.upsert({
      where:  { email: `user${i}@example.com` },
      update: {},
      create: {
        username: `user${i}`,
        email:    `user${i}@example.com`,
        password: hashedPassword,
      },
    });
    users.push(user);
    console.log(`    ✓ ${user.username}`);
  }

  // ── 4. Seed Posts ──────────────────────────────────────────
  console.log("\n📝  Seeding posts…");
  for (let i = 0; i < SAMPLE_POSTS.length; i++) {
    const sample      = SAMPLE_POSTS[i];
    const author      = users[i % users.length];
    const category    = categoryMap[sample.categorySlug];
    const tagRecords  = sample.tags.map(slug => ({ id: tagMap[slug].id }));

    await prisma.post.create({
      data: {
        title:      sample.title,
        content:    sample.content,
        authorId:   author.id,
        categoryId: category?.id ?? null,
        tags:       { connect: tagRecords },
      },
    });
    console.log(`    ✓ "${sample.title}"`);
  }

  console.log("\n✅  Seeding complete!\n");
  console.log(`   ${CATEGORIES.length} categories`);
  console.log(`   ${TAGS.length} tags`);
  console.log(`   ${users.length} users`);
  console.log(`   ${SAMPLE_POSTS.length} posts\n`);
}

main()
  .catch(e => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
