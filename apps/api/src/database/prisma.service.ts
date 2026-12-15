import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

function resolveBoundedDatabaseUrl(): string | undefined {
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return undefined;
  // Supabase Session Pooler (port 5432) caps free-tier projects at 15 total clients.
  // Bounding the API runtime pool keeps spare slots for rolling deploys and Prisma CLI.
  if (raw.includes('pooler.supabase.com') && !raw.includes('connection_limit=')) {
    const sep = raw.includes('?') ? '&' : '?';
    return `${raw}${sep}connection_limit=4&pool_timeout=20`;
  }
  return raw;
}

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit, OnModuleDestroy {
  constructor() {
    const boundedUrl = resolveBoundedDatabaseUrl();
    super({
      ...(boundedUrl ? { datasources: { db: { url: boundedUrl } } } : {}),
      log: process.env.NODE_ENV === 'development' ? ['query', 'info', 'warn', 'error'] : ['error'],
    });
  }

  async onModuleInit() {
    await this.$connect();
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
