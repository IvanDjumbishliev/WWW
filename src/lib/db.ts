import { PrismaClient } from '@prisma/client';

const shared = globalThis as typeof globalThis & { pressureDatabase?: PrismaClient };
export const db = shared.pressureDatabase ?? new PrismaClient();
if (process.env.NODE_ENV !== 'production') shared.pressureDatabase = db;
