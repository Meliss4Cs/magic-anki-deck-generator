import { prisma } from "../lib/prisma.js";

export async function getOrCreateDefaultUser() {
  const email = process.env.DEFAULT_USER_EMAIL || "demo@magic-anki.local";
  const name = process.env.DEFAULT_USER_NAME || "Demo User";

  return prisma.user.upsert({
    where: { email },
    update: { name },
    create: { email, name },
  });
}
