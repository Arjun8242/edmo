import { PrismaClient } from "@prisma/client";

const globalDb = globalThis as typeof globalThis & { edmo?: PrismaClient };

export const db = (globalDb.edmo ??= new PrismaClient());
