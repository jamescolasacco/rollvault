import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as typeof globalThis & { prisma?: PrismaClient };

function createClient() {
  // SQLite has a single writer. Queue transactions on one connection so a
  // second upload can't hold the engine waiting for the first to commit.
  const url = process.env.DATABASE_URL;
  if (!url?.startsWith("file:") || /[?&]connection_limit=/.test(url)) {
    return new PrismaClient();
  }
  const separator = url.includes("?") ? "&" : "?";
  return new PrismaClient({ datasourceUrl: url + separator + "connection_limit=1" });
}

export const prisma = globalForPrisma.prisma ??= createClient();
