import { PrismaClient } from "@prisma/client";
import { databaseGuard } from "./isolation";

// Fora de produção a aplicação só abre o banco quando ele foi declarado como próprio do ambiente.
// Durante o build nada é consultado, então a trava só vale em execução.
const blocked = process.env.NEXT_PHASE === "phase-production-build" ? null : databaseGuard();
if (blocked) throw new Error(blocked);

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db =
  globalForPrisma.prisma ??
  new PrismaClient({
    datasourceUrl: process.env.CRM_DATABASE_URL || undefined,
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"] });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;
