import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { PrivateFileStorageService } from '../common/private-file-storage.service';
import { CacheService } from '../common/cache.service';

@Global()
@Module({
  providers: [PrismaService, PrivateFileStorageService, CacheService],
  exports: [PrismaService, PrivateFileStorageService, CacheService],
})
export class DatabaseModule {}
