import bcrypt from "bcryptjs";
import "dotenv/config";
import prisma from "../lib/prisma.js";
import { use } from "react";
async function main() {
  console.log("Seeding database with 30 users and 100 posts...");
  await prisma.post.deleteMany();
  await prisma.user.deleteMany();

  const hashedPassword = await bcrypt.hash("password123", 10);

  const users = [];
  // create 30 users
  for (let i = 1; i <= 30; i++) {
    const user = await prisma.user.create({
      data: {
        username: `user${i}`,
        email: `user${i}@example.com`,
        password: hashedPassword,
        phone: `09-4567899${i < 10 ? "0" + i : i}`,
      },
    });
    users.push(user);
  }
  console.log(`Created ${users.length} users.`);

  //   create 100 Posts assigned randomly to the users
  for (let i = 1; i <= 100; i++) {
    const randomUser = users[Math.floor(Math.random() * users.length)];
    await prisma.post.create({
      data: {
        title: `Post Title ${i}`,
        content: `This is the content for post number ${i}.It has some interesting details`,
        authorId: randomUser.id,
      },
    });
  }
  console.log("Created 100 posts");
  console.log("Database seeding completed successfully!");
}
main()
  .catch((e) => {
    console.log(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
