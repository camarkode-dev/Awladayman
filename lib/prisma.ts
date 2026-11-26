import { PrismaClient } from '@prisma/client';
import { Pool } from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';

type GlobalPrisma = {
  prisma?: PrismaClient;
  pgPool?: Pool;
};

const globalForPrisma = globalThis as unknown as GlobalPrisma;

function createPool() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error('DATABASE_URL is missing');
  }

  return new Pool({
    connectionString,
    max: 5,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    ssl: { rejectUnauthorized: false },
  });
}

function createPrismaClient() {
  const pool = globalForPrisma.pgPool ?? createPool();
  if (!globalForPrisma.pgPool) globalForPrisma.pgPool = pool;

  const adapter = new PrismaPg(pool);
  const client = new PrismaClient({
    adapter: adapter as never,
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  } as never);

  const retryableActions = new Set([
    'findUnique',
    'findUniqueOrThrow',
    'findFirst',
    'findFirstOrThrow',
    'findMany',
    'count',
    'aggregate',
    'groupBy',
  ]);

  const isRetryableError = (error: unknown) => {
    if (!error || typeof error !== 'object') return false;
    const prismaError = error as { code?: string; message?: string; name?: string };
    const message = prismaError.message || '';
    return (
      prismaError.code === 'P1001' ||
      prismaError.code === 'P1002' ||
      prismaError.code === 'P2024' ||
      prismaError.name === 'PrismaClientInitializationError' ||
      message.includes("Can't reach database server") ||
      message.includes('Error querying the database') ||
      message.includes('Connection refused') ||
      message.includes('Timed out fetching a new connection from the connection pool')
    );
  };

  const withDatabaseConnectionHint = (error: unknown) => {
    if (!error || typeof error !== 'object') return error;
    const prismaError = error as { message?: string; cause?: unknown };
    const message = prismaError.message || '';
    if (!message.includes('tenant/user') || !message.includes('not found')) return error;

    const connectionHint =
      'Supabase could not match this pooler host and database user to a project. Copy the complete Transaction pooler URI from Supabase Dashboard > Connect and replace DATABASE_URL in .env; do not construct the pooler hostname manually. Restart the app after updating it.';
    const wrapped = new Error(`${message}\n\n${connectionHint}`, { cause: error });
    wrapped.name = (error as { name?: string }).name || 'DatabaseConnectionError';
    return wrapped;
  };

  client.$use(async (params, next) => {
    if (!retryableActions.has(params.action)) {
      return next(params);
    }

    let attempt = 0;
    while (true) {
      try {
        return await next(params);
      } catch (error) {
        if (attempt >= 2 || !isRetryableError(error)) {
          throw withDatabaseConnectionHint(error);
        }
        await new Promise((resolve) => setTimeout(resolve, 200 * (attempt + 1)));
        attempt += 1;
      }
    }
  });

  return client;
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
