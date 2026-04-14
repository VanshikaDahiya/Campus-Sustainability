import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL ?? "admin@campus.edu";
  const password = process.env.ADMIN_PASSWORD ?? "Admin@1234";
  const hash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({
    where: { email },
    update: { password: hash, role: "admin", name: "Campus Admin" },
    create: { email, password: hash, role: "admin", name: "Campus Admin" },
  });
}

main()
  .finally(async () => {
    await prisma.$disconnect();
  });
