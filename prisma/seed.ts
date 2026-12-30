import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

async function seed() {
  for (const role of ["MARKETING", "ADVISOR"] as const) {
    const email = role.toLowerCase() + "@example.edu";
    const data = {
      role,
      name: role === "MARKETING" ? "Maya Chen" : "Alex Reed",
    };
    await db.user.upsert({
      where: { email },
      create: { email, ...data },
      update: data,
    });
  }
}
seed().finally(() => db.$disconnect());
