import "dotenv/config";
import { PrismaClient } from "@prisma/client";

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  throw new Error("DATABASE_URL nao encontrada no .env.");
}

const appUrl = new URL(databaseUrl);
const databaseName = appUrl.pathname.replace(/^\//, "");

if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
  throw new Error(`Nome de banco invalido para criacao automatica: ${databaseName}`);
}

const adminUrl = new URL(databaseUrl);
adminUrl.pathname = "/postgres";
process.env.DATABASE_URL = adminUrl.toString();

const prisma = new PrismaClient();

try {
  const exists = await prisma.$queryRawUnsafe(
    "select 1 from pg_database where datname = $1",
    databaseName,
  );

  if (exists.length > 0) {
    console.log(`Database "${databaseName}" already exists.`);
  } else {
    await prisma.$executeRawUnsafe(`CREATE DATABASE "${databaseName}"`);
    console.log(`Database "${databaseName}" created.`);
  }
} finally {
  await prisma.$disconnect();
}
